// Home page hero banners: public list + admin management.
const router = require('express').Router();
const mongoose = require('mongoose');
const Banner = require('../models/Banner');
const asyncHandler = require('../utils/asyncHandler');
const { protect, authorize } = require('../middleware/auth');
const { pick, logActivity } = require('../utils/helpers');
const { removeUploads } = require('../utils/uploads');

const FIELDS = ['title', 'subtitle', 'image', 'mobileImage', 'link', 'buttonText', 'theme', 'showText', 'isActive', 'sortOrder'];
const IMAGE_RX = /^(https?:\/\/|\/uploads\/)/i;

function clean(req, res) {
  const data = pick(req.body, FIELDS);
  ['image', 'mobileImage'].forEach((k) => {
    if (data[k] !== undefined) {
      data[k] = String(data[k] || '').trim();
      if (data[k] && !IMAGE_RX.test(data[k])) {
        res.status(400);
        throw new Error('Banner image must be an uploaded file or an http(s) URL');
      }
    }
  });
  // Links must stay on this site or be plain http(s) — never javascript: etc.
  if (data.link !== undefined) {
    data.link = String(data.link || '').trim() || '/products';
    if (!/^(\/(?!\/)|https?:\/\/)/i.test(data.link)) {
      res.status(400);
      throw new Error('Link must start with / (a page on this site) or http(s)://');
    }
  }
  return data;
}

async function load(req, res) {
  const b = mongoose.isValidObjectId(req.params.id) ? await Banner.findById(req.params.id) : null;
  if (!b) {
    res.status(404);
    throw new Error('Banner not found');
  }
  return b;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).lean());
  })
);

router.get(
  '/all',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    res.json(await Banner.find().sort({ sortOrder: 1, createdAt: 1 }).lean());
  })
);

router.post(
  '/',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const data = clean(req, res);
    if (!data.image && !data.title) {
      res.status(400);
      throw new Error('Add a banner image or a title');
    }
    if (data.sortOrder === undefined) {
      const last = await Banner.findOne().sort({ sortOrder: -1 });
      data.sortOrder = last ? last.sortOrder + 1 : 0;
    }
    const banner = await Banner.create(data);
    await logActivity(req.user, 'banner.create', banner.title || 'image banner');
    res.status(201).json(banner);
  })
);

router.put(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const banner = await load(req, res);
    const old = [banner.image, banner.mobileImage];
    banner.set(clean(req, res));
    if (!banner.image && !banner.title) {
      res.status(400);
      throw new Error('Add a banner image or a title');
    }
    await banner.save();
    removeUploads(old.filter((u) => u && u !== banner.image && u !== banner.mobileImage));
    await logActivity(req.user, 'banner.update', banner.title || 'image banner');
    res.json(banner);
  })
);

router.delete(
  '/:id',
  protect,
  authorize('admin'),
  asyncHandler(async (req, res) => {
    const banner = await load(req, res);
    await banner.deleteOne();
    removeUploads([banner.image, banner.mobileImage]);
    await logActivity(req.user, 'banner.delete', banner.title || 'image banner');
    res.json({ message: 'Banner deleted' });
  })
);

module.exports = router;
