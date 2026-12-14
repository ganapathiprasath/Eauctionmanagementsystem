const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

const { createApp } = require('../src/app');
const { ensureDefaultCategoriesAndAdmin } = require('../src/utils/seedData');
const { processAuctionLifecycles } = require('../src/services/auctionLifecycle');
const Category = require('../src/models/Category');
const Auction = require('../src/models/Auction');

let mongod;
let app;

let ganapathiToken;
let ananyaToken;
let rohanToken;
let adminToken;

let electronicsCatId;
let laptopAuctionId;
let reserveAuctionId;

before(async () => {
  mongod = await MongoMemoryServer.create({ instance: { launchTimeout: 30000 } });
  await mongoose.connect(mongod.getUri());
  await ensureDefaultCategoriesAndAdmin();
  app = createApp();

  const cat = await Category.findOne({ slug: 'electronics' });
  electronicsCatId = cat._id.toString();
});

after(async () => {
  await mongoose.disconnect();
  if (mongod) await mongod.stop();
});

describe('AuctionHub Full-Stack API Integration Tests', () => {
  it('registers unified single-account users and logs in admin', async () => {
    const res1 = await request(app).post('/api/auth/register').send({
      name: 'Ganapathi',
      email: 'ganapathi@test.com',
      phone: '+91 9876543210',
      password: 'Password123',
      location: 'Chennai',
    });
    assert.equal(res1.status, 201);
    assert.equal(res1.body.user.role, 'user');
    ganapathiToken = res1.body.token;

    const res2 = await request(app).post('/api/auth/register').send({
      name: 'Ananya',
      email: 'ananya@test.com',
      phone: '+91 9876543211',
      password: 'Password123',
    });
    assert.equal(res2.status, 201);
    ananyaToken = res2.body.token;

    const res3 = await request(app).post('/api/auth/register').send({
      name: 'Rohan',
      email: 'rohan@test.com',
      phone: '+91 9876543212',
      password: 'Password123',
    });
    assert.equal(res3.status, 201);
    rohanToken = res3.body.token;

    const adminRes = await request(app).post('/api/auth/login').send({
      email: 'admin@auctionhub.com',
      password: 'Admin@123',
    });
    assert.equal(adminRes.status, 200);
    assert.equal(adminRes.body.user.role, 'admin');
    adminToken = adminRes.body.token;
  });

  it('supports forgot-password and reset-password flow', async () => {
    const forgot = await request(app).post('/api/auth/forgot-password').send({
      email: 'rohan@test.com',
    });
    assert.equal(forgot.status, 200);
    assert.ok(forgot.body.demoResetCode);

    const reset = await request(app).post('/api/auth/reset-password').send({
      email: 'rohan@test.com',
      resetCode: forgot.body.demoResetCode,
      newPassword: 'NewPassword123',
    });
    assert.equal(reset.status, 200);

    const loginNew = await request(app).post('/api/auth/login').send({
      email: 'rohan@test.com',
      password: 'NewPassword123',
    });
    assert.equal(loginNew.status, 200);
    rohanToken = loginNew.body.token;
  });

  it('allows same account to act as Seller (create auction) and Buyer (bid on another)', async () => {
    const now = Date.now();
    const createLaptop = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Dell Inspiron Laptop',
        description: 'Great condition laptop for college projects',
        category: electronicsCatId,
        startingPrice: 15000,
        minimumIncrement: 500,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(createLaptop.status, 201);
    laptopAuctionId = createLaptop.body.auction._id;

    // Ananya also creates an auction; Ganapathi bids on it using his SAME account
    const createPhone = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({
        title: 'Mobile Phone',
        description: 'Flagship Android smartphone',
        category: electronicsCatId,
        startingPrice: 10000,
        minimumIncrement: 500,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 3600_000).toISOString(),
        location: 'Bengaluru',
      });
    assert.equal(createPhone.status, 201);

    const ganapathiBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ auctionId: createPhone.body.auction._id, amount: 10000 });
    assert.equal(ganapathiBid.status, 201);
  });

  it('prevents seller from bidding on own auction and enforces minimum increments', async () => {
    const selfBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15000 });
    assert.equal(selfBid.status, 400);
    assert.match(selfBid.body.message, /own auction/i);

    const lowBid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ auctionId: laptopAuctionId, amount: 14000 });
    assert.equal(lowBid.status, 400);

    const firstValid = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${ananyaToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15000 });
    assert.equal(firstValid.status, 201);

    const lowInc = await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ auctionId: laptopAuctionId, amount: 15200 });
    assert.equal(lowInc.status, 400);
  });

  it('handles concurrent bids atomically without overwriting each other', async () => {
    // Both Ananya and Rohan simultaneously bid 16000; only one must succeed
    const [r1, r2] = await Promise.all([
      request(app)
        .post('/api/bids')
        .set('Authorization', `Bearer ${ananyaToken}`)
        .send({ auctionId: laptopAuctionId, amount: 16000 }),
      request(app)
        .post('/api/bids')
        .set('Authorization', `Bearer ${rohanToken}`)
        .send({ auctionId: laptopAuctionId, amount: 16000 }),
    ]);

    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [201, 409]);

    const detail = await request(app).get(`/api/auctions/${laptopAuctionId}`);
    assert.equal(detail.body.auction.currentBid, 16000);
    assert.equal(detail.body.auction.bidCount, 2);
  });

  it('prevents editing or cancelling auction after bidding has begun', async () => {
    const editRes = await request(app)
      .put(`/api/auctions/${laptopAuctionId}`)
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ title: 'Edited Title' });
    assert.equal(editRes.status, 400);

    const cancelRes = await request(app)
      .post(`/api/auctions/${laptopAuctionId}/cancel`)
      .set('Authorization', `Bearer ${ganapathiToken}`);
    assert.equal(cancelRes.status, 400);
  });

  it('automatically selects winner, respects reserve price, and manages simulated payments', async () => {
    // 1. Reserve-not-met auction
    const now = Date.now();
    const resAuction = await request(app)
      .post('/api/auctions')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({
        title: 'Vintage Camera',
        description: 'Classic film camera with 50mm lens',
        category: electronicsCatId,
        startingPrice: 5000,
        minimumIncrement: 500,
        reservePrice: 12000,
        startDate: new Date(now - 60_000).toISOString(),
        endDate: new Date(now + 60_000).toISOString(),
        location: 'Chennai',
      });
    assert.equal(resAuction.status, 201);
    reserveAuctionId = resAuction.body.auction._id;

    await request(app)
      .post('/api/bids')
      .set('Authorization', `Bearer ${rohanToken}`)
      .send({ auctionId: reserveAuctionId, amount: 6000 });

    // Expire both auctions in DB and trigger lifecycle processor
    await Auction.updateMany(
      { _id: { $in: [laptopAuctionId, reserveAuctionId] } },
      { $set: { endDate: new Date(Date.now() - 1000) } }
    );
    await processAuctionLifecycles();

    const reserveDetail = await request(app).get(`/api/auctions/${reserveAuctionId}`);
    assert.equal(reserveDetail.body.auction.status, 'completed');
    assert.equal(reserveDetail.body.auction.outcome, 'reserve_not_met');
    assert.equal(reserveDetail.body.auction.winner, null);

    const laptopDetail = await request(app).get(`/api/auctions/${laptopAuctionId}`);
    assert.equal(laptopDetail.body.auction.status, 'completed');
    assert.equal(laptopDetail.body.auction.outcome, 'sold');
    assert.equal(laptopDetail.body.auction.winningBid, 16000);

    // Winner checks transactions (never auto-marked paid)
    const winnerId = laptopDetail.body.auction.winner._id;
    const winnerToken =
      laptopDetail.body.auction.winner.email === 'ananya@test.com' ? ananyaToken : rohanToken;
    assert.ok(winnerId);

    const wonRes = await request(app)
      .get('/api/auctions/won')
      .set('Authorization', `Bearer ${winnerToken}`);
    assert.equal(wonRes.status, 200);
    assert.equal(wonRes.body.auctions.length, 1);
    const txId = wonRes.body.auctions[0].transaction._id;
    assert.equal(wonRes.body.auctions[0].transaction.status, 'Payment Pending');

    // Simulate payment failure then success then order completion
    const failPay = await request(app)
      .post(`/api/transactions/${txId}/pay`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        paymentMethod: 'Simulated UPI',
        shippingAddress: '42 Anna Salai, Chennai',
        simulateFailure: true,
      });
    assert.equal(failPay.status, 400);
    assert.equal(failPay.body.transaction.status, 'Payment Failed');

    const okPay = await request(app)
      .post(`/api/transactions/${txId}/pay`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({
        paymentMethod: 'Simulated UPI',
        shippingAddress: '42 Anna Salai, Chennai',
        simulateFailure: false,
      });
    assert.equal(okPay.status, 200);
    assert.equal(okPay.body.transaction.status, 'Payment Completed');

    const confirmOrder = await request(app)
      .post(`/api/transactions/${txId}/confirm-order`)
      .set('Authorization', `Bearer ${ganapathiToken}`);
    assert.equal(confirmOrder.status, 200);
    assert.equal(confirmOrder.body.transaction.status, 'Order Completed');
  });

  it('supports admin management (users, categories, overview)', async () => {
    const overview = await request(app)
      .get('/api/admin/overview')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(overview.status, 200);
    assert.ok(overview.body.metrics.totalUsers >= 3);
    assert.equal(overview.body.metrics.completedPaidOrders, 1);

    const addCat = await request(app)
      .post('/api/admin/categories')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Musical Instruments', description: 'Guitars, keyboards, drums' });
    assert.equal(addCat.status, 201);
  });

  it('provides AI listing generation, auction insights, and chat assistant endpoints', async () => {
    const statusRes = await request(app).get('/api/ai/status');
    assert.equal(statusRes.status, 200);
    assert.equal(typeof statusRes.body.configured, 'boolean');

    const genRes = await request(app)
      .post('/api/ai/generate-listing')
      .set('Authorization', `Bearer ${ganapathiToken}`)
      .send({ prompt: 'MacBook Pro 14 M2 16GB RAM', condition: 'Like New' });
    assert.equal(genRes.status, 200);
    assert.ok(genRes.body.listing.title);
    assert.ok(genRes.body.listing.startingPrice > 0);

    const insightsRes = await request(app).post(`/api/ai/auction-insights/${laptopAuctionId}`);
    assert.equal(insightsRes.status, 200);
    assert.ok(insightsRes.body.insights.estimatedRangeINR);

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .send({ message: 'How does single account work?' });
    assert.equal(chatRes.status, 200);
    assert.ok(chatRes.body.reply);
  });
});
