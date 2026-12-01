const router = require('express').Router();
const Coupon = require('../models/Coupon');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { pick, str, logActivity } = require('../utils/helpers');
const { getCart, cartResponse } = require('./cart');

const FIELDS = ['code', 'description', 'type', 'value', 'minOrder', 'maxDiscount', 'expiresAt', 'usageLimit', 'isActive'];

router.use(protect);

// Customer: check a coupon against the current cart
router.post(
  '/validate',
  asyncHandler(async (req, res) => {
    const code = str(req.body.code);
    const coupon = code && (await Coupon.findOne({ code: code.toUpperCase().trim() }));
    if (!coupon) {
      res.status(400);
      throw new Error('Invalid coupon code');
    }
    const cart = await cartResponse(await getCart(req.user._id));
    const result = coupon.computeDiscount(cart.subtotal);
    if (result.error) {
      res.status(400);
      throw new Error(result.error);
    }
    res.json({ code: coupon.code, description: coupon.description, discount: result.discount });
  })
);

// Public list of active offers (shown on checkout)
router.get(
  '/available',
  asyncHandler(async (req, res) => {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: now } }],
    })
      .select('code description type value minOrder maxDiscount')
      .lean();
    res.json(coupons);
  })
);

router.get(
  '/',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    res.json(await Coupon.find().sort({ createdAt: -1 }));
  })
);

router.post(
  '/',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, FIELDS);
    if (data.type === 'percent' && Number(data.value) > 100) {
      res.status(400);
      throw new Error('Percentage discount cannot exceed 100');
    }
    const coupon = await Coupon.create(data);
    await logActivity(req.user, 'coupon.create', coupon.code);
    res.status(201).json(coupon);
  })
);

router.put(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findById(req.params.id);
    if (!coupon) {
      res.status(404);
      throw new Error('Coupon not found');
    }
    coupon.set(pick(req.body, FIELDS));
    if (coupon.type === 'percent' && coupon.value > 100) {
      res.status(400);
      throw new Error('Percentage discount cannot exceed 100');
    }
    await coupon.save();
    await logActivity(req.user, 'coupon.update', coupon.code);
    res.json(coupon);
  })
);

router.delete(
  '/:id',
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const coupon = await Coupon.findByIdAndDelete(req.params.id);
    if (!coupon) {
      res.status(404);
      throw new Error('Coupon not found');
    }
    await logActivity(req.user, 'coupon.delete', coupon.code);
    res.json({ message: 'Coupon deleted' });
  })
);

module.exports = router;
