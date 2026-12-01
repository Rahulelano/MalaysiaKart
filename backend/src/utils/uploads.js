const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

// Uploaded files live in backend/uploads/products and are served at /uploads/products/<file>
const UPLOAD_ROOT = () => process.env.UPLOAD_DIR || path.join(__dirname, '..', '..', 'uploads');
const PRODUCT_DIR = () => path.join(UPLOAD_ROOT(), 'products');
const PUBLIC_PREFIX = '/uploads/products/';

// No SVG: it can carry scripts.
const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};
const MAX_FILE_MB = 5;
const MAX_FILES = 8;

const storage = multer.diskStorage({
  destination(req, file, cb) {
    fs.mkdirSync(PRODUCT_DIR(), { recursive: true });
    cb(null, PRODUCT_DIR());
  },
  filename(req, file, cb) {
    cb(null, `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ALLOWED[file.mimetype]}`);
  },
});

const imageUpload = multer({
  storage,
  limits: { fileSize: MAX_FILE_MB * 1024 * 1024, files: MAX_FILES },
  fileFilter(req, file, cb) {
    if (ALLOWED[file.mimetype]) return cb(null, true);
    const err = new Error('Only JPG, PNG, WEBP or GIF images are allowed');
    err.status = 400;
    return cb(err);
  },
});

// Checks magic bytes so a renamed non-image can't slip through with a fake mimetype.
function looksLikeImage(filePath) {
  const fd = fs.openSync(filePath, 'r');
  const buf = Buffer.alloc(12);
  fs.readSync(fd, buf, 0, 12, 0);
  fs.closeSync(fd);
  const hex = buf.toString('hex');
  return (
    hex.startsWith('ffd8ff') || // jpg
    hex.startsWith('89504e47') || // png
    hex.startsWith('47494638') || // gif
    (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP')
  );
}

// Deletes local upload files (ignores external URLs and anything outside the upload dir).
function removeUploads(urls = []) {
  urls
    .filter((u) => typeof u === 'string' && u.startsWith(PUBLIC_PREFIX))
    .forEach((u) => {
      const name = path.basename(u);
      const full = path.join(PRODUCT_DIR(), name);
      if (path.dirname(full) !== PRODUCT_DIR()) return;
      fs.promises.unlink(full).catch(() => {});
    });
}

module.exports = { imageUpload, looksLikeImage, removeUploads, UPLOAD_ROOT, PUBLIC_PREFIX, MAX_FILES, MAX_FILE_MB };
