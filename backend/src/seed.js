require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const mongoose = require('mongoose');
const { connectDB } = require('./db');
const { seedDatabase } = require('./seedData');

(async () => {
  try {
    await connectDB(process.env.MONGODB_URI);
    await seedDatabase();
    console.log('Seed complete.');
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
})();
