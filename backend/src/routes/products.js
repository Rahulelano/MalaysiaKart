const router = require('express').Router();
const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const Vendor = require('../models/Vendor');
const Order = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize, optionalAuth, isAdmin } = require('../middleware/auth');
const { str, escapeRegex, logActivity } = require('../utils/helpers');
const { createProduct, updateProduct, deleteProduct } = require('../utils/productHelpers');

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  rating: { rating: -1, numReviews: -1 },
  popular: { sold: -1 },
};

// What shoppers may see: active listings from active sellers
const PUBLIC = { isActive: true, vendorSuspended: { $ne: true } };

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const q = str(req.query.q);
    const category = str(req.query.category);
    const brand = str(req.query.brand);
    const shop = str(req.query.shop);
    const minPrice = Number(str(req.query.minPrice));
    const maxPrice = Number(str(req.query.maxPrice));
    const minRating = Number(str(req.query.rating));
    const page = Math.max(1, parseInt(str(req.query.page), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(str(req.query.limit), 10) || 12));
    const showAll = req.query.all === 'true' && isAdmin(req.user);
    const empty = { products: [], page, pages: 0, total: 0 };

    const filter = showAll ? {} : { ...PUBLIC };
    if (q) {
      const rx = new RegExp(escapeRegex(q.trim()), 'i');
      filter.$or = [{ name: rx }, { brand: rx }, { description: rx }];
    }
    if (category) {
      const cat = mongoose.isValidObjectId(category)
        ? await Category.findById(category)
        : await Category.findOne({ slug: category.toLowerCase() });
      if (!cat) return res.json(empty);
      filter.category = cat._id;
    }
    if (shop) {
      const v = await Vendor.findOne({ slug: shop.toLowerCase(), ...(showAll ? {} : { status: 'approved' }) });
      if (!v) return res.json(empty);
      filter.vendor = v._id;
    }
    if (showAll && str(req.query.vendor)) {
      const v = str(req.query.vendor);
      if (v === 'house') filter.vendor = null;
      else if (mongoose.isValidObjectId(v)) filter.vendor = v;
    }
    if (brand) filter.brand = { $in: brand.split(',').map((b) => b.trim()) };
    if (!Number.isNaN(minPrice) && str(req.query.minPrice)) filter.price = { ...filter.price, $gte: minPrice };
    if (!Number.isNaN(maxPrice) && str(req.query.maxPrice)) filter.price = { ...filter.price, $lte: maxPrice };
    if (!Number.isNaN(minRating) && minRating > 0) filter.rating = { $gte: minRating };
    if (req.query.featured === 'true') filter.featured = true;
    if (req.query.inStock === 'true') filter.stock = { $gt: 0 };
    if (showAll && req.query.lowStock === 'true') filter.stock = { $lte: 5 };

    const sort = SORTS[str(req.query.sort)] || SORTS.newest;
    const [products, total] = await Promise.all([
      Product.find(filter)
        .select('-reviews')
        .populate('category', 'name slug icon')
        .populate('vendor', 'shopName slug status')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Product.countDocuments(filter),
    ]);
    res.json({ products, page, pages: Math.ceil(total / limit), total });
  })
);

router.get(
  '/brands',
  asyncHandler(async (req, res) => {
    const filter = { ...PUBLIC, brand: { $ne: '' } };
    const category = str(req.query.category);
    if (category) {
      const cat = await Category.findOne({ slug: category.toLowerCase() });
      if (cat) filter.category = cat._id;
    }
    const brands = await Product.distinct('brand', filter);
    res.json(brands.sort());
  })
);

router.get(
  '/:idOrSlug',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { idOrSlug } = req.params;
    const query = mongoose.isValidObjectId(idOrSlug) ? { _id: idOrSlug } : { slug: idOrSlug.toLowerCase() };
    const product = await Product.findOne(query)
      .populate('category', 'name slug icon')
      .populate('vendor', 'shopName slug logo status createdAt')
      .lean();
    if (!product || ((!product.isActive || product.vendorSuspended) && !isAdmin(req.user))) {
      res.status(404);
      throw new Error('Product not found');
    }
    product.reviews = (product.reviews || []).sort((a, b) => b.createdAt - a.createdAt);
    const related = await Product.find({ ...PUBLIC, category: product.category._id, _id: { $ne: product._id } })
      .select('-reviews')
      .limit(6)
      .lean();
    res.json({ ...product, related });
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const vendorId = req.body.vendor && mongoose.isValidObjectId(req.body.vendor) ? req.body.vendor : null;
    const product = await createProduct(req, res, { isAdmin: true, vendorId });
    await logActivity(req.user, 'product.create', product.name, { id: product._id });
    res.status(201).json(product);
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }
    await updateProduct(product, req, res, { isAdmin: true });
    await logActivity(req.user, 'product.update', product.name, { id: product._id });
    res.json(product);
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    if (!product) {
      res.status(404);
      throw new Error('Product not found');
    }
    await deleteProduct(product);
    await logActivity(req.user, 'product.delete', product.name, { id: product._id });
    res.json({ message: 'Product deleted' });
  })
);

// Verified-purchase reviews: only customers with a delivered order for this product.
router.post(
  '/:id/reviews',
  protect,
  asyncHandler(async (req, res) => {
    const rating = Number(req.body.rating);
    const comment = str(req.body.comment) || '';
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400);
      throw new Error('Rating must be a whole number from 1 to 5');
    }
    const product = await Product.findById(req.params.id);
    if (!product || !product.isActive) {
      res.status(404);
      throw new Error('Product not found');
    }
    const purchased = await Order.exists({ user: req.user._id, status: 'Delivered', 'items.product': product._id });
    if (!purchased) {
      res.status(403);
      throw new Error('You can review only products you have purchased and received');
    }
    const existing = product.reviews.find((r) => r.user.equals(req.user._id));
    if (existing) {
      existing.rating = rating;
      existing.comment = comment;
    } else {
      product.reviews.push({ user: req.user._id, name: req.user.name, rating, comment });
    }
    product.recalcRating();
    await product.save();
    res.status(existing ? 200 : 201).json({ rating: product.rating, numReviews: product.numReviews, reviews: product.reviews });
  })
);

router.delete(
  '/:id/reviews/:reviewId',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const product = await Product.findById(req.params.id);
    const review = product && product.reviews.id(req.params.reviewId);
    if (!review) {
      res.status(404);
      throw new Error('Review not found');
    }
    review.deleteOne();
    product.recalcRating();
    await product.save();
    await logActivity(req.user, 'review.delete', product.name);
    res.json({ message: 'Review removed' });
  })
);

module.exports = router;
module.exports.PUBLIC = PUBLIC;
