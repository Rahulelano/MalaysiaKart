const mongoose = require('mongoose');

const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: [true, 'Coupon code is required'], unique: true, uppercase: true, trim: true },
    description: { type: String, default: '' },
    type: { type: String, enum: ['percent', 'flat'], required: true },
    value: { type: Number, required: true, min: 0 },
    minOrder: { type: Number, default: 0 },
    maxDiscount: { type: Number, default: 0 }, // 0 = no cap
    expiresAt: Date,
    usageLimit: { type: Number, default: 0 }, // 0 = unlimited
    usedCount: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

couponSchema.methods.computeDiscount = function computeDiscount(subtotal) {
  if (!this.isActive) return { error: 'Coupon is not active' };
  if (this.expiresAt && this.expiresAt < new Date()) return { error: 'Coupon has expired' };
  if (this.usageLimit && this.usedCount >= this.usageLimit) return { error: 'Coupon usage limit reached' };
  if (subtotal < this.minOrder) return { error: `Minimum order RM ${this.minOrder.toFixed(2)} required for this coupon` };
  let discount = this.type === 'percent' ? (subtotal * this.value) / 100 : this.value;
  if (this.maxDiscount) discount = Math.min(discount, this.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { discount: Math.round(discount * 100) / 100 };
};

module.exports = mongoose.model('Coupon', couponSchema);
