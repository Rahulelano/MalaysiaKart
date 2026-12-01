const jwt = require('jsonwebtoken');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev_secret_change_me';

function signToken(user) {
  return jwt.sign({ id: user._id.toString(), role: user.role }, JWT_SECRET(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

async function userFromHeader(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const decoded = jwt.verify(header.slice(7), JWT_SECRET());
    return await User.findById(decoded.id);
  } catch {
    return null;
  }
}

const protect = asyncHandler(async (req, res, next) => {
  const user = await userFromHeader(req);
  if (!user) {
    res.status(401);
    throw new Error('Not authorised, please login');
  }
  if (!user.isActive) {
    res.status(403);
    throw new Error('Your account has been blocked. Contact support.');
  }
  req.user = user;
  next();
});

// Role hierarchy: superadmin can do everything an admin can.
const authorize = (...roles) => (req, res, next) => {
  const allowed = new Set(roles);
  if (allowed.has('admin')) allowed.add('superadmin');
  if (!req.user || !allowed.has(req.user.role)) {
    res.status(403);
    return next(new Error('You do not have permission to perform this action'));
  }
  next();
};

// Attaches req.user when a valid token is present, never rejects.
const optionalAuth = asyncHandler(async (req, res, next) => {
  const user = await userFromHeader(req);
  if (user && user.isActive) req.user = user;
  next();
});

const isAdmin = (user) => !!user && (user.role === 'admin' || user.role === 'superadmin');

// Seller routes: the logged-in user must own an APPROVED shop. Attaches req.vendor.
const requireVendor = asyncHandler(async (req, res, next) => {
  // Lazy require avoids a circular import at load time
  // eslint-disable-next-line global-require
  const Vendor = require('../models/Vendor');
  const vendor = await Vendor.findOne({ user: req.user._id });
  if (!vendor) {
    res.status(403);
    throw new Error('You do not have a seller account. Apply to become a seller first.');
  }
  if (vendor.status !== 'approved') {
    res.status(403);
    const msg = {
      pending: 'Your seller application is still under review',
      rejected: 'Your seller application was rejected',
      suspended: 'Your seller account is suspended. Contact support.',
    };
    throw new Error(msg[vendor.status]);
  }
  req.vendor = vendor;
  next();
});

module.exports = { protect, authorize, optionalAuth, signToken, isAdmin, requireVendor };
