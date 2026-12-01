const router = require('express').Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Vendor = require('../models/Vendor');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { MALAYSIAN_STATES, pick } = require('../utils/helpers');

router.use(protect);

const ADDRESS_FIELDS = ['label', 'fullName', 'phone', 'line1', 'line2', 'city', 'state', 'postcode', 'isDefault'];

function validateState(res, state) {
  if (state !== undefined && !MALAYSIAN_STATES.includes(state)) {
    res.status(400);
    throw new Error('Please select a valid Malaysian state');
  }
}

function applyDefault(user, addr) {
  if (addr.isDefault || user.addresses.length === 1) {
    user.addresses.forEach((a) => {
      a.isDefault = a._id.equals(addr._id);
    });
  }
}

// ---- Account dashboard ----
router.get(
  '/dashboard',
  asyncHandler(async (req, res) => {
    const uid = req.user._id;
    const [byStatus, spentAgg, recentOrders, reviewCount, vendor] = await Promise.all([
      Order.aggregate([{ $match: { user: uid } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Order.aggregate([{ $match: { user: uid, status: { $ne: 'Cancelled' } } }, { $group: { _id: null, sum: { $sum: '$total' }, saved: { $sum: '$discount' } } }]),
      Order.find({ user: uid }).sort({ createdAt: -1 }).limit(4).lean(),
      Product.countDocuments({ 'reviews.user': uid }),
      Vendor.findOne({ user: uid }).select('shopName status slug').lean(),
    ]);
    const count = (s) => (byStatus.find((x) => x._id === s) || {}).count || 0;
    const total = byStatus.reduce((s, x) => s + x.count, 0);
    res.json({
      orders: {
        total,
        active: total - count('Delivered') - count('Cancelled'),
        delivered: count('Delivered'),
        cancelled: count('Cancelled'),
      },
      totalSpent: Math.round(((spentAgg[0] || {}).sum || 0) * 100) / 100,
      totalSaved: Math.round(((spentAgg[0] || {}).saved || 0) * 100) / 100,
      wishlistCount: req.user.wishlist.length,
      addressCount: req.user.addresses.length,
      reviewCount,
      recentOrders,
      vendor,
    });
  })
);

// Reviews this user has written
router.get(
  '/reviews',
  asyncHandler(async (req, res) => {
    const uid = req.user._id;
    const products = await Product.find({ 'reviews.user': uid }).select('name slug images reviews category').populate('category', 'icon').lean();
    const reviews = products
      .map((p) => {
        const r = p.reviews.find((x) => String(x.user) === String(uid));
        return { _id: r._id, rating: r.rating, comment: r.comment, createdAt: r.createdAt, product: { _id: p._id, name: p.name, slug: p.slug, images: p.images, category: p.category } };
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    // Delivered items still waiting for a review
    const delivered = await Order.find({ user: uid, status: 'Delivered' }).select('items').lean();
    const reviewed = new Set(products.map((p) => String(p._id)));
    const pending = [];
    delivered.forEach((o) => o.items.forEach((i) => {
      if (!reviewed.has(String(i.product))) {
        reviewed.add(String(i.product));
        pending.push({ productId: i.product, name: i.name });
      }
    }));
    const slugs = await Product.find({ _id: { $in: pending.map((p) => p.productId) } }).select('slug').lean();
    const slugMap = Object.fromEntries(slugs.map((s) => [String(s._id), s.slug]));
    res.json({ reviews, pending: pending.filter((p) => slugMap[String(p.productId)]).map((p) => ({ ...p, slug: slugMap[String(p.productId)] })) });
  })
);

// Notifications = recent status updates on this user's orders
router.get(
  '/notifications',
  asyncHandler(async (req, res) => {
    const orders = await Order.find({ user: req.user._id }).sort({ updatedAt: -1 }).limit(30).select('orderNumber statusHistory items').lean();
    const notes = [];
    orders.forEach((o) => o.statusHistory.forEach((h) => {
      notes.push({
        _id: h._id,
        orderId: o._id,
        orderNumber: o.orderNumber,
        status: h.status,
        note: h.note,
        at: h.at,
        firstItem: o.items[0] && o.items[0].name,
        more: o.items.length - 1,
      });
    }));
    notes.sort((a, b) => new Date(b.at) - new Date(a.at));
    res.json(notes.slice(0, 50));
  })
);

router.get('/addresses', (req, res) => res.json(req.user.addresses));

router.post(
  '/addresses',
  asyncHandler(async (req, res) => {
    const data = pick(req.body, ADDRESS_FIELDS);
    validateState(res, data.state);
    if (!data.state) {
      res.status(400);
      throw new Error('State is required');
    }
    req.user.addresses.push(data);
    const addr = req.user.addresses[req.user.addresses.length - 1];
    applyDefault(req.user, addr);
    await req.user.save();
    res.status(201).json(req.user.addresses);
  })
);

router.put(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const addr = req.user.addresses.id(req.params.id);
    if (!addr) {
      res.status(404);
      throw new Error('Address not found');
    }
    const data = pick(req.body, ADDRESS_FIELDS);
    validateState(res, data.state);
    addr.set(data);
    applyDefault(req.user, addr);
    await req.user.save();
    res.json(req.user.addresses);
  })
);

router.delete(
  '/addresses/:id',
  asyncHandler(async (req, res) => {
    const addr = req.user.addresses.id(req.params.id);
    if (!addr) {
      res.status(404);
      throw new Error('Address not found');
    }
    const wasDefault = addr.isDefault;
    addr.deleteOne();
    if (wasDefault && req.user.addresses.length) req.user.addresses[0].isDefault = true;
    await req.user.save();
    res.json(req.user.addresses);
  })
);

router.get(
  '/wishlist',
  asyncHandler(async (req, res) => {
    await req.user.populate({ path: 'wishlist', match: { isActive: true }, select: '-reviews' });
    res.json(req.user.wishlist.filter(Boolean));
  })
);

router.post(
  '/wishlist/:productId',
  asyncHandler(async (req, res) => {
    const { productId } = req.params;
    if (!mongoose.isValidObjectId(productId) || !(await Product.exists({ _id: productId }))) {
      res.status(404);
      throw new Error('Product not found');
    }
    const idx = req.user.wishlist.findIndex((id) => id.equals(productId));
    let added;
    if (idx >= 0) {
      req.user.wishlist.splice(idx, 1);
      added = false;
    } else {
      req.user.wishlist.push(productId);
      added = true;
    }
    await req.user.save();
    res.json({ added, wishlist: req.user.wishlist });
  })
);

module.exports = router;
