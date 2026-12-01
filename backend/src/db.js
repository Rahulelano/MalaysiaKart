const mongoose = require('mongoose');
const User = require('./models/User');
const Settings = require('./models/Settings');

async function connectDB(uri) {
  if (!uri) throw new Error('MONGODB_URI is not set. Add it to backend/.env');
  mongoose.set('strictQuery', true);
  await mongoose.connect(uri);
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

// Creates the first super admin from env if no super admin exists yet.
async function ensureSuperAdmin() {
  await Settings.getGlobal();
  const exists = await User.exists({ role: 'superadmin' });
  if (exists) return;
  const email = process.env.SUPERADMIN_EMAIL || 'superadmin@malaysiakart.my';
  const password = process.env.SUPERADMIN_PASSWORD || 'SuperAdmin@123';
  const existing = await User.findOne({ email });
  if (existing) {
    existing.role = 'superadmin';
    existing.isActive = true;
    await existing.save();
  } else {
    await User.create({ name: 'Super Admin', email, password, role: 'superadmin' });
  }
  if (process.env.NODE_ENV !== 'test') console.log(`Super admin ready: ${email}`);
}

module.exports = { connectDB, ensureSuperAdmin };
