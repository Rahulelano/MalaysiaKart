const router = require('express').Router();
const mongoose = require('mongoose');
const User = require('../models/User');
const Settings = require('../models/Settings');
const ActivityLog = require('../models/ActivityLog');
const Cart = require('../models/Cart');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { str, escapeRegex, pick, logActivity } = require('../utils/helpers');

const { ROLES } = User;
const SETTINGS_FIELDS = [
  'siteName', 'supportEmail', 'supportPhone', 'taxRate', 'freeShippingThreshold',
  'shippingFeeWest', 'shippingFeeEast', 'codEnabled', 'announcement', 'maintenanceMode',
];

router.use(protect, authorize('superadmin'));

async function findUser(req, res) {
  const user = mongoose.isValidObjectId(req.params.id) ? await User.findById(req.params.id) : null;
  if (!user) {
    res.status(404);
    throw new Error('User not found');
  }
  if (user._id.equals(req.user._id)) {
    res.status(400);
    throw new Error('You cannot change your own account here');
  }
  return user;
}

async function guardLastSuperAdmin(res, user) {
  if (user.role === 'superadmin' && (await User.countDocuments({ role: 'superadmin', isActive: true })) <= 1) {
    res.status(400);
    throw new Error('At least one active super admin must remain');
  }
}

// All users across roles
router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const q = str(req.query.q);
    const role = str(req.query.role);
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 20;
    const filter = {};
    if (role && ROLES.includes(role)) filter.role = role;
    if (q) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    const [users, total] = await Promise.all([
      User.find(filter).select('-addresses -wishlist').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      User.countDocuments(filter),
    ]);
    res.json({ users, page, pages: Math.ceil(total / limit), total });
  })
);

router.get(
  '/admins',
  asyncHandler(async (req, res) => {
    const admins = await User.find({ role: { $in: ['admin', 'superadmin'] } })
      .select('-addresses -wishlist')
      .sort({ role: -1, createdAt: 1 })
      .lean();
    res.json(admins);
  })
);

// Create a brand new admin, or promote an existing account by email
router.post(
  '/admins',
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    const email = str(req.body.email);
    const password = str(req.body.password);
    const role = str(req.body.role) || 'admin';
    if (!['admin', 'superadmin'].includes(role)) {
      res.status(400);
      throw new Error('Role must be admin or superadmin');
    }
    if (!email) {
      res.status(400);
      throw new Error('Email is required');
    }
    let user = await User.findOne({ email: email.toLowerCase().trim() });
    if (user) {
      user.role = role;
      user.isActive = true;
      await user.save();
      await logActivity(req.user, 'staff.promote', user.email, { role });
      return res.json(user.toSafeJSON());
    }
    if (!name || !password || password.length < 6) {
      res.status(400);
      throw new Error('Name and password (min 6 characters) are required for a new account');
    }
    user = await User.create({ name, email, password, role });
    await logActivity(req.user, 'staff.create', user.email, { role });
    res.status(201).json(user.toSafeJSON());
  })
);

router.put(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    const role = str(req.body.role);
    if (!ROLES.includes(role)) {
      res.status(400);
      throw new Error('Invalid role');
    }
    const user = await findUser(req, res);
    if (role !== 'superadmin') await guardLastSuperAdmin(res, user);
    const from = user.role;
    user.role = role;
    await user.save();
    await logActivity(req.user, 'user.role', user.email, { from, to: role });
    res.json(user.toSafeJSON());
  })
);

router.put(
  '/users/:id/status',
  asyncHandler(async (req, res) => {
    const user = await findUser(req, res);
    const isActive = !!req.body.isActive;
    if (!isActive) await guardLastSuperAdmin(res, user);
    user.isActive = isActive;
    await user.save();
    await logActivity(req.user, isActive ? 'user.unblock' : 'user.block', user.email);
    res.json(user.toSafeJSON());
  })
);

router.delete(
  '/users/:id',
  asyncHandler(async (req, res) => {
    const user = await findUser(req, res);
    await guardLastSuperAdmin(res, user);
    if (await Order.exists({ user: user._id })) {
      res.status(400);
      throw new Error('User has orders; block the account instead of deleting it');
    }
    // eslint-disable-next-line global-require
    const Vendor = require('../models/Vendor');
    const vendor = await Vendor.findOne({ user: user._id });
    // eslint-disable-next-line global-require
    if (vendor && (await require('../models/Product').exists({ vendor: vendor._id }))) {
      res.status(400);
      throw new Error('This seller still has products; suspend the seller instead of deleting the account');
    }
    if (vendor) await vendor.deleteOne();
    await Cart.deleteOne({ user: user._id });
    await user.deleteOne();
    await logActivity(req.user, 'user.delete', user.email);
    res.json({ message: 'User deleted' });
  })
);

router.get(
  '/settings',
  asyncHandler(async (req, res) => {
    res.json(await Settings.getGlobal());
  })
);

router.put(
  '/settings',
  asyncHandler(async (req, res) => {
    const s = await Settings.getGlobal();
    s.set(pick(req.body, SETTINGS_FIELDS));
    await s.save();
    await logActivity(req.user, 'settings.update', 'global', pick(req.body, SETTINGS_FIELDS));
    res.json(s);
  })
);

router.get(
  '/activity',
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = 30;
    const [logs, total] = await Promise.all([
      ActivityLog.find().sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
      ActivityLog.countDocuments(),
    ]);
    res.json({ logs, page, pages: Math.ceil(total / limit), total });
  })
);

module.exports = router;
