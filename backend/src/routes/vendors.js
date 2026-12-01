// Seller onboarding (apply / status) and public shop pages.
const router = require('express').Router();
const User = require('../models/User');
const Vendor = require('../models/Vendor');
const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');
const { protect, signToken } = require('../middleware/auth');
const { str, slugify, MALAYSIAN_STATES, logActivity } = require('../utils/helpers');

function shopFields(req, res) {
  const b = req.body || {};
  const shopName = str(b.shopName) && b.shopName.trim();
  const phone = str(b.phone) && b.phone.trim();
  if (!shopName || shopName.length < 3) {
    res.status(400);
    throw new Error('Shop name must be at least 3 characters');
  }
  if (!phone) {
    res.status(400);
    throw new Error('Business phone is required');
  }
  const a = b.address && typeof b.address === 'object' ? b.address : {};
  if (a.state && !MALAYSIAN_STATES.includes(a.state)) {
    res.status(400);
    throw new Error('Please select a valid Malaysian state');
  }
  if (a.postcode && !/^\d{5}$/.test(String(a.postcode))) {
    res.status(400);
    throw new Error('Postcode must be 5 digits');
  }
  return {
    shopName,
    slug: slugify(shopName),
    phone,
    businessRegNo: str(b.businessRegNo) || '',
    description: str(b.description) || '',
    address: {
      line1: str(a.line1) || '',
      city: str(a.city) || '',
      state: str(a.state) || '',
      postcode: str(a.postcode) || '',
    },
  };
}

async function assertShopNameFree(res, fields, excludeId) {
  const clash = await Vendor.findOne({
    $or: [{ shopName: new RegExp(`^${fields.shopName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }, { slug: fields.slug }],
    ...(excludeId ? { _id: { $ne: excludeId } } : {}),
  });
  if (clash) {
    res.status(409);
    throw new Error('This shop name is already taken');
  }
}

// New visitor: create account + seller application in one step
router.post(
  '/register',
  asyncHandler(async (req, res) => {
    const name = str(req.body.name);
    const email = str(req.body.email);
    const password = str(req.body.password);
    if (!name || !email || !password || password.length < 6) {
      res.status(400);
      throw new Error('Name, email and a password (min 6 characters) are required');
    }
    if (await User.exists({ email: email.toLowerCase().trim() })) {
      res.status(409);
      throw new Error('An account with this email already exists. Please log in and apply from your account.');
    }
    const fields = shopFields(req, res);
    await assertShopNameFree(res, fields);
    const user = await User.create({ name, email, password, phone: fields.phone, role: 'customer' });
    try {
      const vendor = await Vendor.create({ ...fields, user: user._id });
      await logActivity(user, 'vendor.apply', vendor.shopName);
      res.status(201).json({ token: signToken(user), user: user.toSafeJSON(), vendor });
    } catch (err) {
      await user.deleteOne();
      throw err;
    }
  })
);

// Existing customer applies (or re-applies after rejection)
router.post(
  '/apply',
  protect,
  asyncHandler(async (req, res) => {
    if (['admin', 'superadmin'].includes(req.user.role)) {
      res.status(400);
      throw new Error('Staff accounts cannot apply as sellers');
    }
    const fields = shopFields(req, res);
    let vendor = await Vendor.findOne({ user: req.user._id });
    if (vendor && vendor.status !== 'rejected') {
      res.status(400);
      throw new Error(vendor.status === 'pending' ? 'Your application is already under review' : 'You already have a seller account');
    }
    await assertShopNameFree(res, fields, vendor && vendor._id);
    if (vendor) {
      vendor.set({ ...fields, status: 'pending', rejectionReason: '', reviewedAt: undefined, reviewedBy: undefined });
      await vendor.save();
    } else {
      vendor = await Vendor.create({ ...fields, user: req.user._id });
    }
    await logActivity(req.user, 'vendor.apply', vendor.shopName);
    res.status(201).json(vendor);
  })
);

router.get(
  '/me',
  protect,
  asyncHandler(async (req, res) => {
    res.json(await Vendor.findOne({ user: req.user._id }));
  })
);

// Public shop page header
router.get(
  '/shop/:slug',
  asyncHandler(async (req, res) => {
    const vendor = await Vendor.findOne({ slug: req.params.slug.toLowerCase(), status: 'approved' })
      .select('shopName slug description logo address.state createdAt')
      .lean();
    if (!vendor) {
      res.status(404);
      throw new Error('Shop not found');
    }
    const productCount = await Product.countDocuments({ vendor: vendor._id, isActive: true });
    res.json({ ...vendor, productCount });
  })
);

module.exports = router;
module.exports.shopFields = shopFields;
module.exports.assertShopNameFree = assertShopNameFree;
