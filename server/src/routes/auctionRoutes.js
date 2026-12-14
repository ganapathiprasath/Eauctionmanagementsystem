const express = require('express');
const mongoose = require('mongoose');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Category = require('../models/Category');
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { protect, optionalAuth } = require('../middleware/auth');
const { upload } = require('../middleware/upload');
const { createNotification } = require('../services/notificationService');
const { finalizeAuction, processAuctionLifecycles } = require('../services/auctionLifecycle');
const { emitGlobal, emitToAuction } = require('../socket');

const router = express.Router();

function parseImagesFromRequest(req) {
  const uploaded = Array.isArray(req.files)
    ? req.files.map((f) => `/uploads/${f.filename}`)
    : [];

  let urlImages = [];
  if (req.body.imageUrls) {
    try {
      const parsed = typeof req.body.imageUrls === 'string' ? JSON.parse(req.body.imageUrls) : req.body.imageUrls;
      if (Array.isArray(parsed)) {
        urlImages = parsed.map((u) => String(u).trim()).filter(Boolean);
      }
    } catch (_err) {
      urlImages = String(req.body.imageUrls)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }

  return [...uploaded, ...urlImages].slice(0, 6);
}

// GET /api/auctions - Browse, search, filter, sort
router.get('/', optionalAuth, async (req, res, next) => {
  try {
    await processAuctionLifecycles();

    const {
      q,
      category,
      status = 'active',
      minPrice,
      maxPrice,
      seller,
      endingSoon,
      sort = 'newest',
      page = 1,
      limit = 12,
    } = req.query;

    const filter = {};

    if (status && status !== 'all') {
      if (status === 'live') {
        filter.status = { $in: ['active', 'upcoming'] };
      } else {
        filter.status = status;
      }
    }

    if (q && String(q).trim()) {
      const regex = new RegExp(String(q).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { description: regex }, { location: regex }];
    }

    if (category && category !== 'all') {
      if (mongoose.Types.ObjectId.isValid(category)) {
        filter.category = category;
      } else {
        const catDoc = await Category.findOne({ slug: String(category).toLowerCase() });
        if (catDoc) {
          filter.category = catDoc._id;
        } else {
          return res.json({ auctions: [], total: 0, page: 1, totalPages: 1 });
        }
      }
    }

    if (seller && mongoose.Types.ObjectId.isValid(seller)) {
      filter.seller = seller;
    }

    if (minPrice !== undefined && minPrice !== '') {
      const min = Number(minPrice);
      if (!Number.isNaN(min)) {
        filter.$and = filter.$and || [];
        filter.$and.push({
          $or: [
            { currentBid: { $gte: min } },
            { bidCount: 0, startingPrice: { $gte: min } },
          ],
        });
      }
    }

    if (maxPrice !== undefined && maxPrice !== '') {
      const max = Number(maxPrice);
      if (!Number.isNaN(max)) {
        filter.$and = filter.$and || [];
        filter.$and.push({
          $or: [
            { bidCount: { $gt: 0 }, currentBid: { $lte: max } },
            { bidCount: 0, startingPrice: { $lte: max } },
          ],
        });
      }
    }

    if (endingSoon === 'true') {
      const now = new Date();
      const in24h = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      filter.status = 'active';
      filter.endDate = { $gt: now, $lte: in24h };
    }

    let sortObj = { createdAt: -1 };
    if (sort === 'highestBid') sortObj = { currentBid: -1, startingPrice: -1 };
    else if (sort === 'endingSoon') sortObj = { endDate: 1 };
    else if (sort === 'mostBids') sortObj = { bidCount: -1, createdAt: -1 };
    else if (sort === 'priceAsc') sortObj = { currentBid: 1, startingPrice: 1 };
    else if (sort === 'priceDesc') sortObj = { currentBid: -1, startingPrice: -1 };

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(48, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const [auctions, total] = await Promise.all([
      Auction.find(filter)
        .populate('category', 'name slug icon')
        .populate('seller', 'name profilePicture ratingAvg ratingCount location')
        .populate('highestBidder', 'name')
        .populate('winner', 'name')
        .sort(sortObj)
        .skip(skip)
        .limit(limitNum),
      Auction.countDocuments(filter),
    ]);

    res.json({
      auctions,
      total,
      page: pageNum,
      totalPages: Math.max(1, Math.ceil(total / limitNum)),
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auctions/my-auctions
router.get('/my-auctions', protect, async (req, res, next) => {
  try {
    await processAuctionLifecycles();
    const auctions = await Auction.find({ seller: req.user._id })
      .populate('category', 'name slug')
      .populate('highestBidder', 'name')
      .populate('winner', 'name email')
      .sort({ createdAt: -1 });
    res.json({ auctions });
  } catch (err) {
    next(err);
  }
});

// GET /api/auctions/my-bids
router.get('/my-bids', protect, async (req, res, next) => {
  try {
    await processAuctionLifecycles();
    const myBids = await Bid.find({ bidder: req.user._id }).sort({ createdAt: -1 });

    const bidMap = new Map();
    for (const bid of myBids) {
      const aid = bid.auction.toString();
      if (!bidMap.has(aid)) {
        bidMap.set(aid, {
          myHighestBid: bid.amount,
          myBidCount: 1,
          latestBidAt: bid.createdAt,
        });
      } else {
        const entry = bidMap.get(aid);
        entry.myHighestBid = Math.max(entry.myHighestBid, bid.amount);
        entry.myBidCount += 1;
      }
    }

    const auctionIds = Array.from(bidMap.keys());
    const auctions = await Auction.find({ _id: { $in: auctionIds } })
      .populate('category', 'name slug')
      .populate('seller', 'name')
      .populate('highestBidder', 'name')
      .populate('winner', 'name')
      .sort({ endDate: 1 });

    const items = auctions.map((a) => {
      const meta = bidMap.get(a._id.toString());
      const isLeading =
        a.highestBidder && a.highestBidder._id.toString() === req.user._id.toString();
      return {
        ...a.toObject(),
        myHighestBid: meta.myHighestBid,
        myBidCount: meta.myBidCount,
        latestBidAt: meta.latestBidAt,
        isLeading,
      };
    });

    res.json({ auctions: items });
  } catch (err) {
    next(err);
  }
});

// GET /api/auctions/won
router.get('/won', protect, async (req, res, next) => {
  try {
    await processAuctionLifecycles();
    const wonAuctions = await Auction.find({ winner: req.user._id, status: 'completed' })
      .populate('category', 'name slug')
      .populate('seller', 'name email phone profilePicture location')
      .sort({ endDate: -1 });

    const auctionIds = wonAuctions.map((a) => a._id);
    const transactions = await Transaction.find({ auction: { $in: auctionIds } });
    const txMap = new Map(transactions.map((t) => [t.auction.toString(), t]));

    const items = wonAuctions.map((a) => ({
      ...a.toObject(),
      transaction: txMap.get(a._id.toString()) || null,
    }));

    res.json({ auctions: items });
  } catch (err) {
    next(err);
  }
});

// GET /api/auctions/watchlist
router.get('/watchlist', protect, async (req, res, next) => {
  try {
    await processAuctionLifecycles();
    const user = await User.findById(req.user._id).populate({
      path: 'watchlist',
      populate: [
        { path: 'category', select: 'name slug' },
        { path: 'seller', select: 'name ratingAvg' },
        { path: 'highestBidder', select: 'name' },
      ],
    });
    res.json({ auctions: (user?.watchlist || []).filter(Boolean) });
  } catch (err) {
    next(err);
  }
});

// POST /api/auctions/:id/watchlist
router.post('/:id/watchlist', protect, async (req, res, next) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const user = await User.findById(req.user._id);
    const exists = user.watchlist.some((id) => id.toString() === auction._id.toString());

    if (exists) {
      user.watchlist = user.watchlist.filter((id) => id.toString() !== auction._id.toString());
    } else {
      user.watchlist.push(auction._id);
    }
    await user.save();

    res.json({
      inWatchlist: !exists,
      watchlist: user.watchlist,
    });
  } catch (err) {
    next(err);
  }
});

// GET /api/auctions/:id
router.get('/:id', optionalAuth, async (req, res, next) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    let auction = await Auction.findById(req.params.id);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const now = new Date();
    if (auction.status === 'upcoming' && auction.startDate <= now && auction.endDate > now) {
      auction.status = 'active';
      await auction.save();
    } else if (['upcoming', 'active'].includes(auction.status) && auction.endDate <= now) {
      await finalizeAuction(auction._id);
    }

    // Increment view count (exclude seller own views)
    if (!req.user || req.user._id.toString() !== auction.seller.toString()) {
      await Auction.updateOne({ _id: auction._id }, { $inc: { views: 1 } });
    }

    auction = await Auction.findById(req.params.id)
      .populate('category', 'name slug icon')
      .populate('seller', 'name email phone profilePicture ratingAvg ratingCount location createdAt')
      .populate('highestBidder', 'name profilePicture')
      .populate('winner', 'name email profilePicture');

    const bids = await Bid.find({ auction: auction._id })
      .populate('bidder', 'name profilePicture')
      .sort({ amount: -1, createdAt: -1 })
      .limit(50);

    let transaction = null;
    if (
      req.user &&
      auction.outcome === 'sold' &&
      (req.user._id.toString() === auction.seller._id.toString() ||
        (auction.winner && req.user._id.toString() === auction.winner._id.toString()) ||
        req.user.role === 'admin')
    ) {
      transaction = await Transaction.findOne({ auction: auction._id });
    }

    // Never expose exact reservePrice to non-sellers; expose whether reserve is configured & met
    const isSeller = req.user && req.user._id.toString() === auction.seller._id.toString();
    const auctionObj = auction.toObject();
    const hasReserve = auctionObj.reservePrice > 0;
    const reserveMet = !hasReserve || auctionObj.currentBid >= auctionObj.reservePrice;
    if (!isSeller && (!req.user || req.user.role !== 'admin')) {
      delete auctionObj.reservePrice;
    }

    res.json({
      auction: {
        ...auctionObj,
        hasReserve,
        reserveMet,
      },
      bids,
      transaction,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auctions
router.post('/', protect, upload.array('images', 5), async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      startingPrice,
      minimumIncrement,
      reservePrice,
      startDate,
      endDate,
      location,
      termsAndConditions,
      autoExtend,
    } = req.body;

    if (!title || !description || !category || !startingPrice || !minimumIncrement || !endDate || !location) {
      return res.status(400).json({ message: 'Please fill in all required auction fields.' });
    }

    const catDoc = mongoose.Types.ObjectId.isValid(category)
      ? await Category.findById(category)
      : await Category.findOne({ slug: String(category).toLowerCase() });

    if (!catDoc) {
      return res.status(400).json({ message: 'Invalid product category.' });
    }

    const start = startDate ? new Date(startDate) : new Date();
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return res.status(400).json({ message: 'Invalid start or end date.' });
    }
    if (end <= start) {
      return res.status(400).json({ message: 'End date must be after the start date.' });
    }
    if (end <= new Date()) {
      return res.status(400).json({ message: 'End date must be in the future.' });
    }

    const startPriceNum = Number(startingPrice);
    const minIncNum = Number(minimumIncrement);
    const reserveNum = reservePrice ? Number(reservePrice) : 0;

    if (startPriceNum < 1 || minIncNum < 1 || reserveNum < 0) {
      return res.status(400).json({ message: 'Invalid pricing values.' });
    }

    const images = parseImagesFromRequest(req);
    const now = new Date();
    const initialStatus = start > now ? 'upcoming' : 'active';

    const auction = await Auction.create({
      title: String(title).trim(),
      description: String(description).trim(),
      category: catDoc._id,
      images,
      startingPrice: startPriceNum,
      minimumIncrement: minIncNum,
      reservePrice: reserveNum,
      startDate: start,
      endDate: end,
      location: String(location).trim(),
      termsAndConditions: termsAndConditions ? String(termsAndConditions).trim() : undefined,
      autoExtend: autoExtend === undefined ? true : autoExtend === true || autoExtend === 'true',
      seller: req.user._id,
      status: initialStatus,
    });

    const populated = await Auction.findById(auction._id)
      .populate('category', 'name slug')
      .populate('seller', 'name profilePicture ratingAvg');

    await createNotification({
      user: req.user._id,
      type: 'auction_created',
      title: 'Auction created successfully',
      message: `Your auction "${populated.title}" is now ${initialStatus === 'active' ? 'live for bidding' : 'scheduled as upcoming'}.`,
      link: `/auctions/${populated._id}`,
      relatedAuction: populated._id,
    });

    emitGlobal('auction:created', populated);

    res.status(201).json({ auction: populated });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auctions/:id - Edit auction (only seller, and only BEFORE bidding begins)
router.put('/:id', protect, upload.array('images', 5), async (req, res, next) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }
    if (auction.seller.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the auction creator can edit this listing.' });
    }
    if (auction.bidCount > 0) {
      return res.status(400).json({
        message: 'Auction cannot be edited after bidding has begun.',
      });
    }
    if (!['upcoming', 'active'].includes(auction.status)) {
      return res.status(400).json({ message: 'Completed or cancelled auctions cannot be edited.' });
    }

    const allowedFields = [
      'title',
      'description',
      'startingPrice',
      'minimumIncrement',
      'reservePrice',
      'startDate',
      'endDate',
      'location',
      'termsAndConditions',
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        if (['startingPrice', 'minimumIncrement', 'reservePrice'].includes(field)) {
          auction[field] = Number(req.body[field]);
        } else if (['startDate', 'endDate'].includes(field)) {
          auction[field] = new Date(req.body[field]);
        } else {
          auction[field] = String(req.body[field]).trim();
        }
      }
    }

    if (req.body.category) {
      const catDoc = mongoose.Types.ObjectId.isValid(req.body.category)
        ? await Category.findById(req.body.category)
        : await Category.findOne({ slug: String(req.body.category).toLowerCase() });
      if (!catDoc) {
        return res.status(400).json({ message: 'Invalid product category.' });
      }
      auction.category = catDoc._id;
    }

    if (req.body.autoExtend !== undefined) {
      auction.autoExtend = req.body.autoExtend === true || req.body.autoExtend === 'true';
    }

    if (auction.endDate <= auction.startDate) {
      return res.status(400).json({ message: 'End date must be after start date.' });
    }

    const newImages = parseImagesFromRequest(req);
    if (req.body.keepExistingImages === 'false') {
      auction.images = newImages;
    } else if (newImages.length > 0) {
      auction.images = [...auction.images, ...newImages].slice(0, 6);
    }

    auction.status = auction.startDate > new Date() ? 'upcoming' : 'active';
    await auction.save();

    const updated = await Auction.findById(auction._id)
      .populate('category', 'name slug')
      .populate('seller', 'name profilePicture ratingAvg');

    emitToAuction(auction._id, 'auction:updated', updated);
    res.json({ auction: updated });
  } catch (err) {
    next(err);
  }
});

// POST /api/auctions/:id/cancel
router.post('/:id/cancel', protect, async (req, res, next) => {
  try {
    const auction = await Auction.findById(req.params.id);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const isOwner = auction.seller.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ message: 'Not authorized to cancel this auction.' });
    }

    if (!isAdmin && auction.bidCount > 0) {
      return res.status(400).json({
        message: 'Cannot cancel an auction once bids have been placed. Contact admin if needed.',
      });
    }

    if (auction.status === 'completed' || auction.status === 'cancelled') {
      return res.status(400).json({ message: `Auction is already ${auction.status}.` });
    }

    auction.status = 'cancelled';
    auction.outcome = 'cancelled';
    auction.cancellationReason = req.body.reason ? String(req.body.reason).trim() : 'Cancelled by seller';
    await auction.save();

    // Notify any bidders if admin cancelled an active auction with bids
    const bidderIds = await Bid.distinct('bidder', { auction: auction._id });
    for (const bidderId of bidderIds) {
      await createNotification({
        user: bidderId,
        type: 'auction_cancelled',
        title: 'Auction cancelled',
        message: `"${auction.title}" has been cancelled. Reason: ${auction.cancellationReason}`,
        link: `/auctions/${auction._id}`,
        relatedAuction: auction._id,
      });
    }

    emitToAuction(auction._id, 'auction:ended', {
      auctionId: auction._id,
      status: 'cancelled',
      outcome: 'cancelled',
    });
    emitGlobal('auction:statusChanged', { auctionId: auction._id, status: 'cancelled' });

    res.json({ auction });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
