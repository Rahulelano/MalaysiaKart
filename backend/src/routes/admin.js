const router = require('express').Router();
const mongoose = require('mongoose');
const Order = require('../models/Order');
const Product = require('../models/Product');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { str, escapeRegex, logActivity } = require('../utils/helpers');
const { changeOrderStatus } = require('../utils/orderStatus');

const { ORDER_STATUSES } = Order;

router.use(protect, authorize('admin'));

router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    since.setDate(since.getDate() - 6);

    const [revenueAgg, totalOrders, customers, products, lowStock, byStatus, daily, recentOrders, topProducts] =
      await Promise.all([
        Order.aggregate([{ $match: { status: { $ne: 'Cancelled' } } }, { $group: { _id: null, sum: { $sum: '$total' } } }]),
        Order.countDocuments(),
        User.countDocuments({ role: 'customer' }),
        Product.countDocuments(),
        Product.find({ stock: { $lte: 5 } }).select('name stock slug').sort({ stock: 1 }).limit(10).lean(),
        Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
        Order.aggregate([
          { $match: { createdAt: { $gte: since }, status: { $ne: 'Cancelled' } } },
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: '+08:00' } },
              revenue: { $sum: '$total' },
              orders: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ]),
        Order.find().sort({ createdAt: -1 }).limit(8).populate('user', 'name email').lean(),
        Product.find({ sold: { $gt: 0 } }).select('name sold price slug').sort({ sold: -1 }).limit(5).lean(),
      ]);

    // Fill in missing days so the chart always has 7 points
    const dayMap = Object.fromEntries(daily.map((d) => [d._id, d]));
    const last7 = [];
    for (let i = 0; i < 7; i += 1) {
      const d = new Date(since.getTime() + i * 86400000 + 8 * 3600000);
      const key = d.toISOString().slice(0, 10);
      last7.push({ date: key, revenue: dayMap[key] ? dayMap[key].revenue : 0, orders: dayMap[key] ? dayMap[key].orders : 0 });
    }

    // eslint-disable-next-line global-require
    const pendingVendors = await require('../models/Vendor').countDocuments({ status: 'pending' });
    res.json({
      pendingVendors,
      revenue: revenueAgg[0] ? Math.round(revenueAgg[0].sum * 100) / 100 : 0,
      totalOrders,
      customers,
      products,
      pendingOrders: (byStatus.find((s) => s._id === 'Pending') || {}).count || 0,
      ordersByStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
      lowStock,
      last7,
      recentOrders,
      topProducts,
    });
  })
);

router.get(
  '/orders',
  asyncHandler(async (req, res) => {
    const status = str(req.query.status);
    const q = str(req.query.q);
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 20;
    const filter = {};
    if (status && ORDER_STATUSES.includes(status)) filter.status = status;
    if (q) filter.orderNumber = new RegExp(escapeRegex(q.trim()), 'i');
    const [orders, total] = await Promise.all([
      Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email').lean(),
      Order.countDocuments(filter),
    ]);
    res.json({ orders, page, pages: Math.ceil(total / limit), total });
  })
);

router.put(
  '/orders/:id/status',
  asyncHandler(async (req, res) => {
    const status = str(req.body.status);
    const note = str(req.body.note) || '';
    const order = mongoose.isValidObjectId(req.params.id) ? await Order.findById(req.params.id) : null;
    if (!order) {
      res.status(404);
      throw new Error('Order not found');
    }
    await changeOrderStatus(order, status, note, req.user, res);
    await logActivity(req.user, 'order.status', order.orderNumber, { status });
    res.json(order);
  })
);

// Admins manage customers; staff accounts are managed by the super admin.
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = str(req.query.q);
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 20;
    const filter = { role: 'customer' };
    if (q) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }, { phone: rx }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).select('-addresses -wishlist').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    const counts = await Order.aggregate([
      { $match: { user: { $in: users.map((u) => u._id) } } },
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: { $cond: [{ $ne: ['$status', 'Cancelled'] }, '$total', 0] } } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c]));
    res.json({
      users: users.map((u) => ({ ...u, orders: (map[u._id] || {}).orders || 0, spent: (map[u._id] || {}).spent || 0 })),
      page,
      pages: Math.ceil(total / limit),
      total,
    });
  })
);

router.put(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const user = mongoose.isValidObjectId(req.params.id) ? await User.findById(req.params.id) : null;
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }
    if (user.role !== 'customer') {
      res.status(403);
      throw new Error('Only the super admin can block staff accounts');
    }
    user.isActive = !!req.body.isActive;
    await user.save();
    await logActivity(req.user, user.isActive ? 'user.unblock' : 'user.block', user.email);
    res.json(user.toSafeJSON());
  })
);

module.exports = router;
