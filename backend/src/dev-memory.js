// Runs the API against a throwaway in-memory MongoDB (no Atlas needed).
// Data is lost when the process stops. Use `npm run dev` with MONGODB_URI for real data.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

process.env.MONGOMS_DOWNLOAD_DIR =
  process.env.MONGOMS_DOWNLOAD_DIR || require('path').join(require('os').homedir(), '.cache', 'mongodb-binaries');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('./app');
const { connectDB, ensureSuperAdmin } = require('./db');
const { seedDatabase } = require('./seedData');

(async () => {
  const mem = await MongoMemoryServer.create();
  await connectDB(mem.getUri('malaysiakart'));
  await ensureSuperAdmin();
  await seedDatabase();
  const PORT = process.env.PORT || 5000;
  app.listen(PORT, () => console.log(`Malaysia Kart API (in-memory DB) on http://localhost:${PORT}`));
})();
