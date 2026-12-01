const router = require('express').Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const Coupon = require('../models/Coupon');
const Settings = require('../models/Settings');
const Vendor = require('../models/Vendor');
const { restock, releaseStock } = require('../utils/orderStatus');
const asyncHandler = require('../utils/asyncHandler');
const { protect, isAdmin } = require('../middleware/auth');
const { calcTotals, str, MALAYSIAN_STATES, round2 } = require('../utils/helpers');
const { getCart, cartResponse, lineInfo } = require('./cart');
const { PAYMENT_METHODS } = Order;

router.use(protect);

const CUSTOMER_CANCELLABLE = ['Pending', 'Confirmed', 'Packed'];

async function resolveCoupon(res, code, subtotal) {
  if (!code) return { discount: 0, coupon: null };
  const coupon = await Coupon.findOne({ code: String(code).toUpperCase().trim() });
  if (!coupon) {
    res.status(400);
    throw new Error('Invalid coupon code');
  }
  const result = coupon.computeDiscount(subtotal);
  if (result.error) {
    res.status(400);
    throw new Error(result.error);
  }
  return { discount: result.discount, coupon };
}

function resolveAddress(req, res) {
  const addressId = str(req.body.addressId);
  let addr;
  if (addressId) {
    addr = req.user.addresses.id(addressId);
    if (!addr) {
      res.status(400);
      throw new Error('Selected address not found');
    }
    addr = addr.toObject();
  } else if (req.body.shippingAddress && typeof req.body.shippingAddress === 'object') {
    addr = req.body.shippingAddress;
  }
  const required = ['fullName', 'phone', 'line1', 'city', 'state', 'postcode'];
  if (!addr || required.some((k) => !addr[k] || typeof addr[k] !== 'string')) {
    res.status(400);
    throw new Error('A complete shipping address is required');
  }
  if (!MALAYSIAN_STATES.includes(addr.state)) {
    res.status(400);
    throw new Error('We currently deliver only within Malaysia');
  }
  if (!/^\d{5}$/.test(addr.postcode)) {
    res.status(400);
    throw new Error('Postcode must be 5 digits');
  }
  const { fullName, phone, line1, line2 = '', city, state, postcode } = addr;
  return { fullName, phone, line1, line2, city, state, postcode };
}


// Price preview for checkout (shipping depends on state, coupon optional)
router.post(
  '/preview',
  asyncHandler(async (req, res) => {
    const cart = await cartResponse(await getCart(req.user._id));
    const settings = await Settings.getGlobal();
    const { discount } = await resolveCoupon(res, str(req.body.couponCode), cart.subtotal);
    res.json(calcTotals(cart.subtotal, str(req.body.state), settings, discount));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const paymentMethod = str(req.body.paymentMethod);
    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      res.status(400);
      throw new Error(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`);
    }
    const settings = await Settings.getGlobal();
    if (paymentMethod === 'COD' && !settings.codEnabled) {
      res.status(400);
      throw new Error('Cash on Delivery is currently unavailable');
    }
    const shippingAddress = resolveAddress(req, res);

    const cart = await getCart(req.user._id);
    await cart.populate('items.product');
    const lines = cart.items
      .filter((i) => i.product && i.product.isActive && !i.product.vendorSuspended)
      .map((i) => ({ product: i.product, qty: i.qty, variantId: i.variant || null, ...lineInfo(i.product, i.variant) }))
      // drop lines whose colour was removed, or that now need a colour
      .filter((l) => (l.variantId ? !!l.variant : !l.product.variants.length));
    if (!lines.length) {
      res.status(400);
      throw new Error('Your cart is empty');
    }
    const label = (l) => `"${l.product.name}${l.variant ? ` (${l.variant.name})` : ''}"`;
    for (const l of lines) {
      if (l.stock < l.qty) {
        res.status(400);
        throw new Error(`${label(l)} has only ${l.stock} left in stock`);
      }
    }

    // Reserve stock atomically (per colour when chosen); roll back if any line fails (race-safe).
    const reserved = [];
    const release = () => Promise.all(reserved.map((r) => releaseStock(r)));
    for (const l of lines) {
      const base = { _id: l.product._id, isActive: true, vendorSuspended: { $ne: true } };
      // eslint-disable-next-line no-await-in-loop
      const ok = l.variantId
        ? await Product.findOneAndUpdate(
            { ...base, variants: { $elemMatch: { _id: l.variantId, stock: { $gte: l.qty } } } },
            { $inc: { 'variants.$.stock': -l.qty, stock: -l.qty, sold: l.qty } }
          )
        : await Product.findOneAndUpdate({ ...base, stock: { $gte: l.qty } }, { $inc: { stock: -l.qty, sold: l.qty } });
      if (!ok) {
        await release();
        res.status(409);
        throw new Error(`${label(l)} just went out of stock`);
      }
      reserved.push({ product: l.product._id, variant: l.variantId, qty: l.qty });
    }

    try {
      const itemsTotal = round2(lines.reduce((s, l) => s + l.unitPrice * l.qty, 0));
      const { discount, coupon } = await resolveCoupon(res, str(req.body.couponCode), itemsTotal);
      const totals = calcTotals(itemsTotal, shippingAddress.state, settings, discount);
      const online = paymentMethod !== 'COD';
      const vendorIds = [...new Set(lines.map((l) => l.product.vendor).filter(Boolean).map(String))];
      const vendors = await Vendor.find({ _id: { $in: vendorIds } }).select('shopName').lean();
      const vendorName = Object.fromEntries(vendors.map((v) => [String(v._id), v.shopName]));

      const order = await Order.create({
        user: req.user._id,
        items: lines.map((l) => ({
          product: l.product._id,
          name: l.product.name,
          image: l.image,
          price: l.unitPrice,
          variant: l.variantId,
          variantName: l.variant ? l.variant.name : '',
          qty: l.qty,
          vendor: l.product.vendor || null,
          vendorName: l.product.vendor ? vendorName[String(l.product.vendor)] || '' : '',
        })),
        shippingAddress,
        paymentMethod,
        // Online payments are simulated as successful (demo). Plug a real gateway here.
        paymentStatus: online ? 'Paid' : 'Pending',
        paidAt: online ? new Date() : undefined,
        ...totals,
        couponCode: coupon ? coupon.code : undefined,
        status: 'Pending',
        statusHistory: [{ status: 'Pending', note: 'Order placed', by: req.user._id }],
      });
      if (coupon) await Coupon.updateOne({ _id: coupon._id }, { $inc: { usedCount: 1 } });
      cart.items = [];
      await cart.save();
      res.status(201).json(order);
    } catch (err) {
      await release();
      throw err;
    }
  })
);

router.get(
  '/mine',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
    res.json(orders);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) {
      res.status(404);
      throw new Error('Order not found');
    }
    const order = await Order.findById(req.params.id).populate('user', 'name email phone');
    if (!order || (!order.user._id.equals(req.user._id) && !isAdmin(req.user))) {
      res.status(404);
      throw new Error('Order not found');
    }
    res.json(order);
  })
);

router.put(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const order = mongoose.isValidObjectId(req.params.id) ? await Order.findById(req.params.id) : null;
    if (!order || !order.user.equals(req.user._id)) {
      res.status(404);
      throw new Error('Order not found');
    }
    if (!CUSTOMER_CANCELLABLE.includes(order.status)) {
      res.status(400);
      throw new Error(`Order cannot be cancelled once it is ${order.status}`);
    }
    order.status = 'Cancelled';
    order.cancelledAt = new Date();
    order.cancelReason = str(req.body.reason) || 'Cancelled by customer';
    if (order.paymentStatus === 'Paid') order.paymentStatus = 'Refunded';
    order.statusHistory.push({ status: 'Cancelled', note: order.cancelReason, by: req.user._id });
    await order.save();
    await restock(order);
    res.json(order);
  })
);

module.exports = router;
module.exports.restock = restock;
