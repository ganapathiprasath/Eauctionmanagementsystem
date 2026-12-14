require('dotenv').config();
const { connectDB, disconnectDB } = require('../config/db');
const { seedDemoData } = require('./seedData');

(async () => {
  try {
    await connectDB();
    const result = await seedDemoData();
    console.log('[Seed]', result.message);
  } catch (err) {
    console.error('[Seed] Error:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
})();
