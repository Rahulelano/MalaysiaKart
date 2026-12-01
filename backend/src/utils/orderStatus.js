const Order = require('../models/Order');
const Product = require('../models/Product');

const { ORDER_STATUSES } = Order;
const FLOW = ORDER_STATUSES.filter((s) => s !== 'Cancelled');

// Puts stock back for one line (to its colour when it had one)
async function releaseStock({ product, variant, qty }) {
  if (variant) {
    const r = await Product.updateOne(
      { _id: product, 'variants._id': variant },
      { $inc: { 'variants.$.stock': qty, stock: qty, sold: -qty } }
    );
    if (r.matchedCount) return;
  }
  // colour deleted since the order (or no colour): return to the product total
  await Product.updateOne({ _id: product }, { $inc: { stock: qty, sold: -qty } });
}

async function restock(order) {
  await Promise.all(order.items.map((i) => releaseStock({ product: i.product, variant: i.variant, qty: i.qty })));
}

// Moves an order forward (or cancels it). Shared by admin and seller dashboards.
async function changeOrderStatus(order, status, note, actor, res) {
  const fail = (msg) => {
    res.status(400);
    throw new Error(msg);
  };
  if (!ORDER_STATUSES.includes(status)) fail('Invalid order status');
  if (['Delivered', 'Cancelled'].includes(order.status)) fail(`Order is already ${order.status} and cannot be changed`);
  if (status !== 'Cancelled' && FLOW.indexOf(status) <= FLOW.indexOf(order.status)) {
    fail(`Cannot move order from ${order.status} back to ${status}`);
  }

  order.status = status;
  order.statusHistory.push({ status, note, by: actor._id });
  if (status === 'Delivered') {
    order.deliveredAt = new Date();
    if (order.paymentMethod === 'COD') {
      order.paymentStatus = 'Paid';
      order.paidAt = new Date();
    }
  }
  if (status === 'Cancelled') {
    order.cancelledAt = new Date();
    order.cancelReason = note || 'Cancelled by seller';
    if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refunded';
  }
  await order.save();
  if (status === 'Cancelled') await restock(order);
  return order;
}

module.exports = { restock, releaseStock, changeOrderStatus, FLOW };
