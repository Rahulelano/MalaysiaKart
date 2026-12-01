const mongoose = require('mongoose');

const VENDOR_STATUSES = ['pending', 'approved', 'rejected', 'suspended'];

const vendorSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    shopName: { type: String, required: [true, 'Shop name is required'], unique: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true },
    phone: { type: String, required: [true, 'Business phone is required'], trim: true },
    businessRegNo: { type: String, default: '', trim: true }, // SSM registration number
    description: { type: String, default: '', maxlength: 2000 },
    logo: { type: String, default: '' },
    address: {
      line1: { type: String, default: '' },
      city: { type: String, default: '' },
      state: { type: String, default: '' },
      postcode: { type: String, default: '' },
    },
    status: { type: String, enum: VENDOR_STATUSES, default: 'pending' },
    rejectionReason: { type: String, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    approvedAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Vendor', vendorSchema);
module.exports.VENDOR_STATUSES = VENDOR_STATUSES;
