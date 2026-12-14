const express = require('express');
const User = require('../models/User');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const Report = require('../models/Report');
const { protect, requireAdmin } = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');
const { emitToAuction, emitGlobal } = require('../socket');

const router = express.Router();

router.use(protect, requireAdmin);

// GET /api/admin/overview
router.get('/overview', async (_req, res, next) => {
  try {
    const [
      totalUsers,
      suspendedUsers,
      totalAuctions,
      activeAuctions,
      completedAuctions,
      totalBids,
      totalTransactions,
      pendingReports,
      revenueAgg,
      categoryStats,
    ] = await Promise.all([
      User.countDocuments({ role: 'user' }),
      User.countDocuments({ isSuspended: true }),
      Auction.countDocuments(),
      Auction.countDocuments({ status: 'active' }),
      Auction.countDocuments({ status: 'completed' }),
      Bid.countDocuments(),
      Transaction.countDocuments(),
      Report.countDocuments({ status: 'pending' }),
      Transaction.aggregate([
        { $match: { status: { $in: ['Payment Completed', 'Order Completed'] } } },
        { $group: { _id: null, totalVolume: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Auction.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'categories',
            localField: '_id',
            foreignField: '_id',
            as: 'cat',
          },
        },
        { $unwind: { path: '$cat', preserveNullAndEmptyArrays: true } },
        { $project: { name: { $ifNull: ['$cat.name', 'Unknown'] }, count: 1 } },
        { $sort: { count: -1 } },
      ]),
    ]);

    res.json({
      metrics: {
        totalUsers,
        suspendedUsers,
        totalAuctions,
        activeAuctions,
        completedAuctions,
        totalBids,
        totalTransactions,
        pendingReports,
        completedVolume: revenueAgg[0]?.totalVolume || 0,
        completedPaidOrders: revenueAgg[0]?.count || 0,
      },
      categoryStats,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/users
router.get('/users', async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.json({ users: users.map((u) => u.toSafeObject()) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/users/:id/suspend
router.patch('/users/:id/suspend', async (req, res, next) => {
  try {
    const { isSuspended, reason = '' } = req.body;
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User not found.' });
    }
    if (target.role === 'admin') {
      return res.status(400).json({ message: 'Cannot suspend an administrator account.' });
    }

    target.isSuspended = Boolean(isSuspended);
    target.suspensionReason = target.isSuspended ? String(reason).trim() : '';
    await target.save();

    res.json({ user: target.toSafeObject() });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/auctions
router.get('/auctions', async (_req, res, next) => {
  try {
    const auctions = await Auction.find()
      .populate('category', 'name slug')
      .populate('seller', 'name email')
      .populate('highestBidder', 'name')
      .populate('winner', 'name email')
      .sort({ createdAt: -1 });
    res.json({ auctions });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/auctions/:id - Remove/Cancel inappropriate listing
router.delete('/auctions/:id', async (req, res, next) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const reason = req.body?.reason || 'Removed by administrator for policy violation.';
    auction.status = 'cancelled';
    auction.outcome = 'cancelled';
    auction.cancellationReason = reason;
    await auction.save();

    await createNotification({
      user: auction.seller,
      type: 'admin_notice',
      title: 'Auction removed by Admin',
      message: `Your auction "${auction.title}" was cancelled by an administrator. Reason: ${reason}`,
      link: `/auctions/${auction._id}`,
      relatedAuction: auction._id,
    });

    emitToAuction(auction._id, 'auction:ended', {
      auctionId: auction._id,
      status: 'cancelled',
      outcome: 'cancelled',
    });
    emitGlobal('auction:statusChanged', { auctionId: auction._id, status: 'cancelled' });

    res.json({ message: 'Auction cancelled by administrator.', auction });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/bids
router.get('/bids', async (_req, res, next) => {
  try {
    const bids = await Bid.find()
      .populate('bidder', 'name email')
      .populate('auction', 'title status currentBid')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ bids });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/transactions
router.get('/transactions', async (_req, res, next) => {
  try {
    const transactions = await Transaction.find()
      .populate('auction', 'title')
      .populate('buyer', 'name email')
      .populate('seller', 'name email')
      .sort({ createdAt: -1 });
    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/reports
router.get('/reports', async (_req, res, next) => {
  try {
    const reports = await Report.find()
      .populate('auction', 'title status seller')
      .populate('reporter', 'name email')
      .sort({ createdAt: -1 });
    res.json({ reports });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/reports/:id
router.patch('/reports/:id', async (req, res, next) => {
  try {
    const { status, adminNotes = '', cancelAuction = false } = req.body;
    const report = await Report.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found.' });
    }

    if (status) report.status = status;
    report.adminNotes = String(adminNotes).trim();
    await report.save();

    if (cancelAuction) {
      const auction = await Auction.findById(report.auction);
      if (auction && !['completed', 'cancelled'].includes(auction.status)) {
        auction.status = 'cancelled';
        auction.outcome = 'cancelled';
        auction.cancellationReason = `Removed following report (${report.reason})`;
        await auction.save();

        await createNotification({
          user: auction.seller,
          type: 'admin_notice',
          title: 'Auction removed after report review',
          message: `Your listing "${auction.title}" was removed after administrative review (${report.reason}).`,
          link: `/auctions/${auction._id}`,
          relatedAuction: auction._id,
        });
      }
    }

    const updated = await Report.findById(report._id)
      .populate('auction', 'title status seller')
      .populate('reporter', 'name email');
    res.json({ report: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/admin/categories
router.post('/categories', async (req, res, next) => {
  try {
    const { name, description = '', icon = 'tag' } = req.body;
    if (!name || !String(name).trim()) {
      return res.status(400).json({ message: 'Category name is required.' });
    }
    const cleanName = String(name).trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const existing = await Category.findOne({ $or: [{ slug }, { name: cleanName }] });
    if (existing) {
      return res.status(409).json({ message: 'Category already exists.' });
    }

    const category = await Category.create({
      name: cleanName,
      slug,
      description: String(description).trim(),
      icon: String(icon).trim() || 'tag',
    });

    res.status(201).json({ category });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/admin/categories/:id
router.delete('/categories/:id', async (req, res, next) => {
  try {
    const linkedAuctions = await Auction.countDocuments({ category: req.params.id });
    if (linkedAuctions > 0) {
      const updated = await Category.findByIdAndUpdate(
        req.params.id,
        { $set: { isActive: false } },
        { new: true }
      );
      return res.json({
        message: 'Category has existing auctions, so it was deactivated instead of deleted.',
        category: updated,
      });
    }
    await Category.findByIdAndDelete(req.params.id);
    res.json({ message: 'Category deleted.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
