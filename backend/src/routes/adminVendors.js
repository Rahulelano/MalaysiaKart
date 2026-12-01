// Admin: seller verification (approve / reject) and suspension.
const router = require('express').Router();
const mongoose = require('mongoose');
const Vendor = require('../models/Vendor');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { str, escapeRegex, round2, logActivity } = require('../utils/helpers');

const { VENDOR_STATUSES } = Vendor;

router.use(protect, authorize('admin'));

async function loadVendor(req, res) {
  const vendor = mongoose.isValidObjectId(req.params.id) ? await Vendor.findById(req.params.id) : null;
  if (!vendor) {
    res.status(404);
    throw new Error('Seller not found');
  }
  return vendor;
}

function requireStatus(res, vendor, allowed, action) {
  if (!allowed.includes(vendor.status)) {
    res.status(400);
    throw new Error(`Cannot ${action} a seller that is ${vendor.status}`);
  }
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const status = str(req.query.status);
    const q = str(req.query.q);
    const filter = {};
    if (status && VENDOR_STATUSES.includes(status)) filter.status = status;
    if (q) filter.shopName = new RegExp(escapeRegex(q.trim()), 'i');
    const vendors = await Vendor.find(filter).populate('user', 'name email phone isActive').sort({ createdAt: -1 }).lean();
    const counts = await Product.aggregate([
      { $match: { vendor: { $in: vendors.map((v) => v._id) } } },
      { $group: { _id: '$vendor', count: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
    const byStatus = await Vendor.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]);
    res.json({
      vendors: vendors.map((v) => ({ ...v, productCount: map[String(v._id)] || 0 })),
      counts: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const vendor = await loadVendor(req, res);
    await vendor.populate('user', 'name email phone isActive createdAt');
    const [productCount, sales] = await Promise.all([
      Product.countDocuments({ vendor: vendor._id }),
      Order.aggregate([
        { $match: { 'items.vendor': vendor._id, status: { $ne: 'Cancelled' } } },
        { $unwind: '$items' },
        { $match: { 'items.vendor': vendor._id } },
        { $group: { _id: null, revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } }, units: { $sum: '$items.qty' } } },
      ]),
    ]);
    res.json({ ...vendor.toObject(), productCount, revenue: round2((sales[0] || {}).revenue || 0), unitsSold: (sales[0] || {}).units || 0 });
  })
);

router.put(
  '/:id/approve',
  asyncHandler(async (req, res) => {
    const vendor = await loadVendor(req, res);
    requireStatus(res, vendor, ['pending', 'rejected'], 'approve');
    vendor.set({ status: 'approved', rejectionReason: '', reviewedBy: req.user._id, reviewedAt: new Date(), approvedAt: new Date() });
    await vendor.save();
    await User.updateOne({ _id: vendor.user, role: 'customer' }, { role: 'vendor' });
    await Product.updateMany({ vendor: vendor._id }, { vendorSuspended: false });
    await logActivity(req.user, 'vendor.approve', vendor.shopName);
    res.json(vendor);
  })
);

router.put(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const reason = str(req.body.reason) && req.body.reason.trim();
    if (!reason) {
      res.status(400);
      throw new Error('Please give a reason for rejection');
    }
    const vendor = await loadVendor(req, res);
    requireStatus(res, vendor, ['pending'], 'reject');
    vendor.set({ status: 'rejected', rejectionReason: reason, reviewedBy: req.user._id, reviewedAt: new Date() });
    await vendor.save();
    await logActivity(req.user, 'vendor.reject', vendor.shopName, { reason });
    res.json(vendor);
  })
);

router.put(
  '/:id/suspend',
  asyncHandler(async (req, res) => {
    const vendor = await loadVendor(req, res);
    requireStatus(res, vendor, ['approved'], 'suspend');
    vendor.set({ status: 'suspended', rejectionReason: str(req.body.reason) || '', reviewedBy: req.user._id, reviewedAt: new Date() });
    await vendor.save();
    await Product.updateMany({ vendor: vendor._id }, { vendorSuspended: true });
    await logActivity(req.user, 'vendor.suspend', vendor.shopName);
    res.json(vendor);
  })
);

router.put(
  '/:id/reactivate',
  asyncHandler(async (req, res) => {
    const vendor = await loadVendor(req, res);
    requireStatus(res, vendor, ['suspended'], 'reactivate');
    vendor.set({ status: 'approved', rejectionReason: '', reviewedBy: req.user._id, reviewedAt: new Date() });
    await vendor.save();
    await Product.updateMany({ vendor: vendor._id }, { vendorSuspended: false });
    await logActivity(req.user, 'vendor.reactivate', vendor.shopName);
    res.json(vendor);
  })
);

module.exports = router;
