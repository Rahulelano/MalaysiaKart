// Seller dashboard API. Every query is scoped to req.vendor, so a seller can
// only ever see or change their own products and their own order items.
const router = require('express').Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { protect, requireVendor } = require('../middleware/auth');
const { str, escapeRegex, round2, logActivity, pick } = require('../utils/helpers');
const { createProduct, updateProduct, deleteProduct } = require('../utils/productHelpers');
const { changeOrderStatus } = require('../utils/orderStatus');
const { shopFields, assertShopNameFree } = require('./vendors');

router.use(protect, requireVendor);

async function ownProduct(req, res) {
  const product = mongoose.isValidObjectId(req.params.id)
    ? await Product.findOne({ _id: req.params.id, vendor: req.vendor._id })
    : null;
  if (!product) {
    // Same response whether it doesn't exist or belongs to another seller
    res.status(404);
    throw new Error('Product not found');
  }
  return product;
}

// Keep only this seller's lines of an order
function scopeOrder(order, vendorId) {
  const mine = order.items.filter((i) => i.vendor && String(i.vendor) === String(vendorId));
  return {
    _id: order._id,
    orderNumber: order.orderNumber,
    createdAt: order.createdAt,
    status: order.status,
    statusHistory: order.statusHistory,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    shippingAddress: order.shippingAddress,
    customerName: order.user && order.user.name,
    items: mine,
    myTotal: round2(mine.reduce((s, i) => s + i.price * i.qty, 0)),
    // Seller may update status only when every item in the order is theirs
    canManage: mine.length === order.items.length,
  };
}

router.get('/me', (req, res) => res.json(req.vendor));

router.put(
  '/profile',
  asyncHandler(async (req, res) => {
    const fields = shopFields(req, res);
    await assertShopNameFree(res, fields, req.vendor._id);
    req.vendor.set({ ...fields, ...pick(req.body, ['logo']) });
    await req.vendor.save();
    await logActivity(req.user, 'vendor.profile', req.vendor.shopName);
    res.json(req.vendor);
  })
);

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const vid = req.vendor._id;
    const [products, active, lowStock, salesAgg, pendingAgg, recent] = await Promise.all([
      Product.countDocuments({ vendor: vid }),
      Product.countDocuments({ vendor: vid, isActive: true }),
      Product.find({ vendor: vid, stock: { $lte: 5 } }).select('name stock slug').sort({ stock: 1 }).limit(8).lean(),
      Order.aggregate([
        { $match: { 'items.vendor': vid, status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $match: { 'items.vendor': vid } },
        { $group: { _id: null, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } }, units: { $sum: '$items.qty' }, orders: { $addToSet: '$_id' } } },
      ]),
      Order.countDocuments({ 'items.vendor': vid, status: { $in: ['Pending', 'Confirmed', 'Packed'] } }),
      Order.find({ 'items.vendor': vid }).sort({ createdAt: -1 }).limit(6).populate('user', 'name').lean(),
    ]);
    const s = salesAgg[0] || { revenue: 0, units: 0, orders: [] };
    res.json({
      products,
      activeProducts: active,
      lowStock,
      revenue: round2(s.revenue),
      unitsSold: s.units,
      orders: s.orders.length,
      pendingOrders: pendingAgg,
      recentOrders: recent.map((o) => scopeOrder(o, vid)),
    });
  })
);

router.get(
  '/products',
  asyncHandler(async (req, res) => {
    const q = str(req.query.q);
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 15;
    const filter = { vendor: req.vendor._id };
    if (q) filter.name = new RegExp(escapeRegex(q.trim()), 'i');
    if (req.query.lowStock === 'true') filter.stock = { $lte: 5 };
    const [products, total] = await Promise.all([
      Product.find(filter).select('-reviews').populate('category', 'name slug icon').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ products, page, pages: Math.ceil(total / limit), total });
  })
);

router.get(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await ownProduct(req, res);
    await product.populate('category', 'name slug icon');
    res.json(product);
  })
);

router.post(
  '/products',
  asyncHandler(async (req, res) => {
    const product = await createProduct(req, res, { isAdmin: false, vendorId: req.vendor._id });
    await logActivity(req.user, 'vendor.product.create', product.name, { id: product._id, shop: req.vendor.shopName });
    res.status(201).json(product);
  })
);

router.put(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await ownProduct(req, res);
    await updateProduct(product, req, res, { isAdmin: false });
    await logActivity(req.user, 'vendor.product.update', product.name, { id: product._id, shop: req.vendor.shopName });
    res.json(product);
  })
);

router.delete(
  '/products/:id',
  asyncHandler(async (req, res) => {
    const product = await ownProduct(req, res);
    await deleteProduct(product);
    await logActivity(req.user, 'vendor.product.delete', product.name, { id: product._id, shop: req.vendor.shopName });
    res.json({ message: 'Product deleted' });
  })
);

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = str(req.query.status);
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 20;
    const filter = { 'items.vendor': req.vendor._id };
    if (status && Order.ORDER_STATUSES.includes(status)) filter.status = status;
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name').lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ orders: orders.map((o) => scopeOrder(o, req.vendor._id)), page, pages: Math.ceil(total / limit), total });
  })
);

router.put(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const order = mongoose.isValidObjectId(req.params.id)
      ? await Order.findOne({ _id: req.params.id, 'items.vendor': req.vendor._id })
      : null;
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }
    if (order.items.some((i) => !i.vendor || !i.vendor.equals(req.vendor._id))) {
      res.status(403);
      throw new Error('This order has items from other sellers; Malaysia Kart will manage its status');
    }
    await changeOrderStatus(order, str(req.body.status), str(req.body.note) || '', req.user, res);
    await logActivity(req.user, 'vendor.order.status', order.orderNumber, { status: order.status, shop: req.vendor.shopName });
    await order.populate('user', 'name');
    res.json(scopeOrder(order.toObject(), req.vendor._id));
  })
);

module.exports = router;
