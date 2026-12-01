const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: '', maxlength: 1000 },
  },
  { timestamps: true }
);

// A colour option with its own photos, stock and (optionally) price
const variantSchema = new mongoose.Schema({
  name: { type: String, required: [true, 'Colour name is required'], trim: true, maxlength: 40 },
  hex: { type: String, default: '', match: [/^(#[0-9a-fA-F]{6})?$/, 'Colour code must look like #1A2B3C'] },
  images: [{ type: String }],
  stock: { type: Number, min: [0, 'Stock cannot be negative'], default: 0 },
  price: { type: Number, min: [0, 'Price cannot be negative'] }, // empty = use product price
});

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Product name is required'], trim: true, maxlength: 200 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: '' },
    brand: { type: String, default: '', trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', required: [true, 'Category is required'] },
    price: { type: Number, required: [true, 'Price is required'], min: [0, 'Price cannot be negative'] },
    mrp: { type: Number, min: 0 },
    images: [{ type: String }],
    stock: { type: Number, required: true, min: [0, 'Stock cannot be negative'], default: 0 },
    highlights: [{ type: String }],
    variants: [variantSchema],
    featured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    rating: { type: Number, default: 0 },
    numReviews: { type: Number, default: 0 },
    reviews: [reviewSchema],
    sold: { type: Number, default: 0 },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    // Marketplace seller (null = sold by Malaysia Kart itself)
    vendor: { type: mongoose.Schema.Types.ObjectId, ref: 'Vendor', default: null, index: true },
    // Set when the seller is suspended so their listings disappear from the store
    vendorSuspended: { type: Boolean, default: false },
  },
  { timestamps: true }
);

productSchema.pre('validate', function mrpDefault(next) {
  if (this.mrp == null || this.mrp < this.price) this.mrp = this.price;
  // With colours, total stock is always the sum of the colour stocks
  if (this.variants && this.variants.length) {
    this.stock = this.variants.reduce((s, v) => s + (v.stock || 0), 0);
  }
  next();
});

productSchema.methods.allImages = function allImages() {
  return [...(this.images || []), ...(this.variants || []).flatMap((v) => v.images || [])];
};

productSchema.methods.recalcRating = function recalcRating() {
  this.numReviews = this.reviews.length;
  this.rating = this.numReviews
    ? Math.round((this.reviews.reduce((s, r) => s + r.rating, 0) / this.numReviews) * 10) / 10
    : 0;
};

module.exports = mongoose.model('Product', productSchema);
