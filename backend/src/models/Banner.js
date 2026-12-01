const mongoose = require('mongoose');

// Home page hero slide. Image is optional: without one the slide uses a colour gradient.
const bannerSchema = new mongoose.Schema(
  {
    title: { type: String, default: '', trim: true, maxlength: 80 },
    subtitle: { type: String, default: '', trim: true, maxlength: 160 },
    image: { type: String, default: '' },
    mobileImage: { type: String, default: '' },
    link: { type: String, default: '/products', trim: true },
    buttonText: { type: String, default: 'Shop now', trim: true, maxlength: 30 },
    theme: { type: String, enum: ['blue', 'yellow', 'red', 'green', 'dark'], default: 'blue' },
    showText: { type: Boolean, default: true },
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Banner', bannerSchema);
