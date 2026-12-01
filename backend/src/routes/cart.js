const router = require('express').Router();
const mongoose = require('mongoose');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const asyncHandler = require('../utils/asyncHandler');
const { protect } = require('../middleware/auth');
const { round2, str } = require('../utils/helpers');

router.use(protect);

async function getCart(userId) {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
}

const sameLine = (item, productId, variantId) =>
  String(item.product._id || item.product) === String(productId) && String(item.variant || '') === String(variantId || '');

// Price/stock/photo for a cart line, taking the chosen colour into account
function lineInfo(product, variantId) {
  const variant = variantId ? product.variants.find((v) => String(v._id) === String(variantId)) : null;
  const unitPrice = variant && variant.price != null ? variant.price : product.price;
  return {
    variant,
    unitPrice,
    stock: variant ? variant.stock : product.stock,
    image: (variant && variant.images && variant.images[0]) || (product.images && product.images[0]) || '',
  };
}

// Builds the cart payload; silently drops lines whose product or colour was removed/disabled.
async function cartResponse(cart) {
  await cart.populate('items.product', 'name slug price mrp images stock isActive brand vendorSuspended variants');
  const before = cart.items.length;
  cart.items = cart.items.filter((i) => {
    if (!i.product || !i.product.isActive || i.product.vendorSuspended) return false;
    if (i.variant) return i.product.variants.some((v) => v._id.equals(i.variant));
    return !i.product.variants.length; // colour now required but none chosen
  });
  if (cart.items.length !== before) await cart.save();
  const items = cart.items.map((i) => {
    const p = i.product;
    const info = lineInfo(p, i.variant);
    return {
      product: { _id: p._id, name: p.name, slug: p.slug, price: p.price, mrp: p.mrp, images: p.images, stock: p.stock, brand: p.brand },
      variant: info.variant ? { _id: info.variant._id, name: info.variant.name, hex: info.variant.hex } : null,
      qty: i.qty,
      unitPrice: info.unitPrice,
      mrp: Math.max(p.mrp || 0, info.unitPrice),
      image: info.image,
      stock: info.stock,
      lineTotal: round2(info.unitPrice * i.qty),
      inStock: info.stock >= i.qty,
    };
  });
  const subtotal = round2(items.reduce((s, i) => s + i.lineTotal, 0));
  const mrpTotal = round2(items.reduce((s, i) => s + i.mrp * i.qty, 0));
  return { items, subtotal, mrpTotal, savings: round2(mrpTotal - subtotal), count: items.reduce((s, i) => s + i.qty, 0) };
}

function parseQty(res, raw, fallback) {
  const qty = raw === undefined ? fallback : Number(raw);
  if (!Number.isInteger(qty) || qty < 1 || qty > 50) {
    res.status(400);
    throw new Error('Quantity must be between 1 and 50');
  }
  return qty;
}

async function loadProduct(res, productId) {
  const product = mongoose.isValidObjectId(productId) ? await Product.findById(productId) : null;
  if (!product || !product.isActive || product.vendorSuspended) {
    res.status(404);
    throw new Error('Product not found');
  }
  return product;
}

// Returns the colour id to use (null for products without colours)
function resolveVariant(res, product, rawVariantId) {
  const variantId = str(rawVariantId) || null;
  if (!product.variants.length) return null;
  if (!variantId) {
    res.status(400);
    throw new Error('Please select a colour');
  }
  if (!product.variants.some((v) => String(v._id) === variantId)) {
    res.status(400);
    throw new Error('Selected colour is not available');
  }
  return variantId;
}

const stockError = (res, stock, variant) => {
  res.status(400);
  const what = variant ? ` in ${variant.name}` : '';
  throw new Error(stock ? `Only ${stock} left in stock${what}` : `Out of stock${what}`);
};

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json(await cartResponse(await getCart(req.user._id)));
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const qty = parseQty(res, req.body.qty, 1);
    const product = await loadProduct(res, req.body.productId);
    const variantId = resolveVariant(res, product, req.body.variantId);
    const { stock, variant } = lineInfo(product, variantId);
    const cart = await getCart(req.user._id);
    const item = cart.items.find((i) => sameLine(i, product._id, variantId));
    const newQty = (item ? item.qty : 0) + qty;
    if (newQty > stock) stockError(res, stock, variant);
    if (item) item.qty = Math.min(newQty, 50);
    else cart.items.push({ product: product._id, variant: variantId, qty });
    await cart.save();
    res.json(await cartResponse(cart));
  })
);

router.put(
  '/:productId',
  asyncHandler(async (req, res) => {
    const qty = parseQty(res, req.body.qty);
    const product = await loadProduct(res, req.params.productId);
    const variantId = str(req.body.variantId) || null;
    const cart = await getCart(req.user._id);
    const item = cart.items.find((i) => sameLine(i, product._id, variantId));
    if (!item) {
      res.status(404);
      throw new Error('Item not in cart');
    }
    const { stock, variant } = lineInfo(product, variantId);
    if (qty > stock) stockError(res, stock, variant);
    item.qty = qty;
    await cart.save();
    res.json(await cartResponse(cart));
  })
);

router.delete(
  '/:productId',
  asyncHandler(async (req, res) => {
    const variantId = str(req.query.variantId) || null;
    const cart = await getCart(req.user._id);
    cart.items = cart.items.filter((i) => !sameLine(i, req.params.productId, variantId));
    await cart.save();
    res.json(await cartResponse(cart));
  })
);

router.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await getCart(req.user._id);
    cart.items = [];
    await cart.save();
    res.json(await cartResponse(cart));
  })
);

module.exports = router;
module.exports.cartResponse = cartResponse;
module.exports.getCart = getCart;
module.exports.lineInfo = lineInfo;
