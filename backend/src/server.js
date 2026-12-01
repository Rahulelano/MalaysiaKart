require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const app = require('./app');
const { connectDB, ensureSuperAdmin } = require('./db');

const PORT = process.env.PORT || 5000;

(async () => {
  try {
    await connectDB(process.env.MONGODB_URI);
    await ensureSuperAdmin();
    app.listen(PORT, () => console.log(`Malaysia Kart API running on http://localhost:${PORT}`));
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
})();
