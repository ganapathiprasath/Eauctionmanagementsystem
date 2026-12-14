require('dotenv').config();
const http = require('http');
const { createApp } = require('./app');
const { connectDB, isUsingMemoryDB } = require('./config/db');
const { initSocket } = require('./socket');
const { ensureDefaultCategoriesAndAdmin, seedDemoData } = require('./utils/seedData');
const { startAuctionScheduler, processAuctionLifecycles } = require('./services/auctionLifecycle');

const PORT = process.env.PORT || 5000;

async function startServer() {
  await connectDB();
  await ensureDefaultCategoriesAndAdmin();

  if (process.env.AUTO_SEED === 'true' || isUsingMemoryDB()) {
    const seedRes = await seedDemoData();
    console.log('[Seed]', seedRes.message);
  }

  await processAuctionLifecycles();

  const app = createApp();
  const server = http.createServer(app);
  initSocket(server);
  startAuctionScheduler(5000);

  server.listen(PORT, () => {
    console.log(`[Server] AuctionHub API & Socket.IO listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[Server] Failed to start:', err);
  process.exit(1);
});
