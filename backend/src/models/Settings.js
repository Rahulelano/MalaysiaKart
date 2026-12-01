const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'global', unique: true },
    siteName: { type: String, default: 'Malaysia Kart' },
    supportEmail: { type: String, default: 'support@malaysiakart.my' },
    supportPhone: { type: String, default: '+60 3-1234 5678' },
    currency: { type: String, default: 'MYR' },
    taxRate: { type: Number, default: 0, min: 0, max: 100 }, // percent, e.g. SST
    freeShippingThreshold: { type: Number, default: 100, min: 0 },
    shippingFeeWest: { type: Number, default: 8, min: 0 }, // Peninsular Malaysia
    shippingFeeEast: { type: Number, default: 15, min: 0 }, // Sabah, Sarawak, Labuan
    codEnabled: { type: Boolean, default: true },
    announcement: { type: String, default: 'Free shipping on orders above RM 100!' },
    maintenanceMode: { type: Boolean, default: false },
  },
  { timestamps: true }
);

settingsSchema.statics.getGlobal = async function getGlobal() {
  let s = await this.findOne({ key: 'global' });
  if (!s) s = await this.create({ key: 'global' });
  return s;
};

module.exports = mongoose.model('Settings', settingsSchema);
