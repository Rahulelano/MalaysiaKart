const router = require('express').Router();
const Category = require('../models/Category');
const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize, optionalAuth, isAdmin } = require('../middleware/auth');
const { slugify, pick, logActivity } = require('../utils/helpers');

const FIELDS = ['name', 'icon', 'image', 'description', 'isActive'];

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const showAll = req.query.all === 'true' && isAdmin(req.user);
    const categories = await Category.find(showAll ? {} : { isActive: true }).sort({ name: 1 }).lean();
    const counts = await Product.aggregate([
      { $match: showAll ? {} : { isActive: true } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]);
    const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
    res.json(categories.map((c) => ({ ...c, productCount: countMap[String(c._id)] || 0 })));
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const data = pick(req.body, FIELDS);
    if (!data.name || typeof data.name !== 'string') {
      res.status(400);
      throw new Error('Category name is required');
    }
    data.slug = slugify(data.name);
    const category = await Category.create(data);
    await logActivity(req.user, 'category.create', category.name);
    res.status(201).json(category);
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) {
      res.status(404);
      throw new Error('Category not found');
    }
    const data = pick(req.body, FIELDS);
    category.set(data);
    if (data.name) category.slug = slugify(data.name);
    await category.save();
    await logActivity(req.user, 'category.update', category.name);
    res.json(category);
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const category = await Category.findById(req.params.id);
    if (!category) {
      res.status(404);
      throw new Error('Category not found');
    }
    const inUse = await Product.countDocuments({ category: category._id });
    if (inUse) {
      res.status(400);
      throw new Error(`Cannot delete: ${inUse} product(s) use this category. Move or delete them first.`);
    }
    await category.deleteOne();
    await logActivity(req.user, 'category.delete', category.name);
    res.json({ message: 'Category deleted' });
  })
);

module.exports = router;
