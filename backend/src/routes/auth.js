const router = require('express').Router();
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { protect, signToken } = require('../middleware/auth');
const { str } = require('../utils/helpers');

const authResponse = (user) => ({ token: signToken(user), user: user.toSafeJSON() });

router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    const email = str(req.body.email);
    const password = str(req.body.password);
    const phone = str(req.body.phone) || '';
    if (!name || !email || !password) {
      res.status(400);
      throw new Error('Name, email and password are required');
    }
    if (password.length < 6) {
      res.status(400);
      throw new Error('Password must be at least 6 characters');
    }
    if (await User.exists({ email: email.toLowerCase().trim() })) {
      res.status(409);
      throw new Error('An account with this email already exists');
    }
    // Public registration always creates a customer — roles are granted by super admin only.
    const user = await User.create({ name, email, password, phone, role: 'customer' });
    res.status(201).json(authResponse(user));
  })
);

router.post(
  '/login',
  asyncHandler(async (req, res) => {
    const email = str(req.body.email);
    const password = str(req.body.password);
    if (!email || !password) {
      res.status(400);
      throw new Error('Email and password are required');
    }
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user || !(await user.matchPassword(password))) {
      res.status(401);
      throw new Error('Invalid email or password');
    }
    if (!user.isActive) {
      res.status(403);
      throw new Error('Your account has been blocked. Contact support.');
    }
    user.lastLoginAt = new Date();
    await user.save();
    res.json(authResponse(user));
  })
);

router.get('/me', protect, (req, res) => res.json(req.user.toSafeJSON()));

router.put(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    const phone = str(req.body.phone);
    if (name !== undefined) req.user.name = name;
    if (phone !== undefined) req.user.phone = phone;
    await req.user.save();
    res.json(req.user.toSafeJSON());
  })
);

router.put(
  '/password',
  protect,
  asyncHandler(async (req, res) => {
    const currentPassword = str(req.body.currentPassword);
    const newPassword = str(req.body.newPassword);
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      res.status(400);
      throw new Error('Current password and a new password (min 6 characters) are required');
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!(await user.matchPassword(currentPassword))) {
      res.status(400);
      throw new Error('Current password is incorrect');
    }
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  })
);

module.exports = router;
