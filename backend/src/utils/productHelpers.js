const mongoose = require('mongoose');
const Product = require('../models/Product');
const Category = require('../models/Category');
const { slugify, pick } = require('./helpers');
const { removeUploads } = require('./uploads');

const PRODUCT_FIELDS = ['name', 'description', 'brand', 'category', 'price', 'mrp', 'images', 'stock', 'highlights', 'isActive', 'variants'];
const ADMIN_ONLY_FIELDS = ['featured'];
const MAX_IMAGES = 10;
const MAX_VARIANTS = 20;
const IMAGE_RX = /^(https?:\/\/|\/uploads\/)/i;

const cleanList = (v) =>
  (Array.isArray(v) ? v : String(v || '').split('\n')).map((s) => String(s).trim()).filter(Boolean);

// Validates the colour list. Existing colours keep their _id so carts pointing at them stay valid.
function cleanVariants(res, raw) {
  if (!Array.isArray(raw)) fail(res, 400, 'Colours must be a list');
  if (raw.length > MAX_VARIANTS) fail(res, 400, `A product can have at most ${MAX_VARIANTS} colours`);
  const seen = new Set();
  return raw.map((v) => {
    if (!v || typeof v !== 'object') fail(res, 400, 'Invalid colour');
    const name = String(v.name || '').trim();
    if (!name) fail(res, 400, 'Every colour needs a name');
    if (seen.has(name.toLowerCase())) fail(res, 400, `Colour "${name}" is listed twice`);
    seen.add(name.toLowerCase());
    const images = cleanList(v.images);
    if (images.length > MAX_IMAGES) fail(res, 400, `Colour "${name}" can have at most ${MAX_IMAGES} images`);
    if (images.some((u) => !IMAGE_RX.test(u))) fail(res, 400, 'Images must be uploaded files or http(s) URLs');
    const stock = Number(v.stock);
    if (!Number.isInteger(stock) || stock < 0) fail(res, 400, `Stock for "${name}" must be a whole number 0 or more`);
    const out = { name, hex: String(v.hex || '').trim(), images, stock };
    if (v.price !== undefined && v.price !== null && v.price !== '') {
      const price = Number(v.price);
      if (Number.isNaN(price) || price < 0) fail(res, 400, `Price for "${name}" is invalid`);
      out.price = price;
    }
    if (v._id && mongoose.isValidObjectId(v._id)) out._id = v._id;
    return out;
  });
}

async function uniqueSlug(name, excludeId) {
  const base = slugify(name) || 'product';
  let slug = base;
  let i = 1;
  // eslint-disable-next-line no-await-in-loop
  while (await Product.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) {
    i += 1;
    slug = `${base}-${i}`;
  }
  return slug;
}

const fail = (res, code, msg) => {
  res.status(code);
  throw new Error(msg);
};

// Normalises a request body into product fields; images/highlights accept arrays or newline text.
async function productData(req, res, { isAdmin, partial }) {
  const data = pick(req.body, isAdmin ? [...PRODUCT_FIELDS, ...ADMIN_ONLY_FIELDS] : PRODUCT_FIELDS);
  ['images', 'highlights'].forEach((k) => {
    if (data[k] !== undefined) data[k] = cleanList(data[k]);
  });
  if (data.images) {
    if (data.images.length > MAX_IMAGES) fail(res, 400, `A product can have at most ${MAX_IMAGES} images`);
    if (data.images.some((u) => !IMAGE_RX.test(u))) fail(res, 400, 'Images must be uploaded files or http(s) URLs');
  }
  if (data.variants !== undefined) data.variants = cleanVariants(res, data.variants);
  if (!partial && (!data.name || typeof data.name !== 'string')) fail(res, 400, 'Product name is required');
  if (data.category !== undefined || !partial) {
    if (!data.category || !mongoose.isValidObjectId(data.category) || !(await Category.exists({ _id: data.category }))) {
      fail(res, 400, 'A valid category is required');
    }
  }
  return data;
}

async function createProduct(req, res, { isAdmin, vendorId }) {
  const data = await productData(req, res, { isAdmin, partial: false });
  data.slug = await uniqueSlug(data.name);
  data.createdBy = req.user._id;
  data.vendor = vendorId || null;
  return Product.create(data);
}

async function updateProduct(product, req, res, { isAdmin }) {
  const data = await productData(req, res, { isAdmin, partial: true });
  const oldImages = product.allImages();
  if (data.name && data.name !== product.name) product.slug = await uniqueSlug(data.name, product._id);
  if (data.price !== undefined && data.mrp === undefined && product.mrp < Number(data.price)) data.mrp = data.price;
  product.set(data);
  await product.save();
  const current = new Set(product.allImages());
  removeUploads(oldImages.filter((u) => !current.has(u)));
  return product;
}

async function deleteProduct(product) {
  await product.deleteOne();
  removeUploads(product.allImages());
}

module.exports = { uniqueSlug, createProduct, updateProduct, deleteProduct, MAX_IMAGES };
