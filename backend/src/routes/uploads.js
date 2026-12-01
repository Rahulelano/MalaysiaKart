// Image upload for product photos (admins and approved sellers only).
const fs = require('fs');
const router = require('express').Router();
const Vendor = require('../models/Vendor');
const asyncHandler = require('../utils/asyncHandler');
const { protect, isAdmin } = require('../middleware/auth');
const { imageUpload, looksLikeImage, PUBLIC_PREFIX, MAX_FILES } = require('../utils/uploads');

const canUpload = asyncHandler(async (req, res, next) => {
  if (isAdmin(req.user)) return next();
  if (await Vendor.exists({ user: req.user._id, status: 'approved' })) return next();
  res.status(403);
  throw new Error('Only admins and approved sellers can upload images');
});

router.post(
  '/images',
  protect,
  canUpload,
  imageUpload.array('images', MAX_FILES),
  (req, res) => {
    const files = req.files || [];
    if (!files.length) {
      res.status(400);
      throw new Error('No images received (field name must be "images")');
    }
    const bad = files.filter((f) => !looksLikeImage(f.path));
    if (bad.length) {
      files.forEach((f) => fs.promises.unlink(f.path).catch(() => {}));
      res.status(400);
      throw new Error('One or more files are not valid images');
    }
    res.status(201).json({ urls: files.map((f) => PUBLIC_PREFIX + f.filename) });
  }
);

module.exports = router;
