const express = require('express');
const Auction = require('../models/Auction');
const Review = require('../models/Review');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/reviews - Rate & review counterparty after completed sold auction
router.post('/', protect, async (req, res, next) => {
  try {
    const { auctionId, rating, comment } = req.body;
    const ratingNum = Number(rating);

    if (!auctionId || !Number.isFinite(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      return res.status(400).json({ message: 'Auction ID and rating (1-5) are required.' });
    }

    const auction = await Auction.findById(auctionId);
    if (!auction || auction.status !== 'completed' || auction.outcome !== 'sold') {
      return res.status(400).json({ message: 'Reviews are allowed only for completed sold auctions.' });
    }

    const isBuyer = auction.winner && auction.winner.toString() === req.user._id.toString();
    const isSeller = auction.seller.toString() === req.user._id.toString();
    if (!isBuyer && !isSeller) {
      return res.status(403).json({ message: 'Only the buyer or seller of this auction can leave a review.' });
    }

    const revieweeId = isBuyer ? auction.seller : auction.winner;

    const existing = await Review.findOne({ auction: auction._id, reviewer: req.user._id });
    if (existing) {
      return res.status(409).json({ message: 'You have already reviewed this transaction.' });
    }

    const review = await Review.create({
      auction: auction._id,
      reviewer: req.user._id,
      reviewee: revieweeId,
      rating: Math.round(ratingNum),
      comment: comment ? String(comment).trim() : '',
    });

    // Recompute reviewee aggregate rating
    const stats = await Review.aggregate([
      { $match: { reviewee: revieweeId } },
      { $group: { _id: '$reviewee', avg: { $avg: '$rating' }, count: { $sum: 1 } } },
    ]);
    if (stats.length > 0) {
      await User.findByIdAndUpdate(revieweeId, {
        $set: {
          ratingAvg: Math.round(stats[0].avg * 10) / 10,
          ratingCount: stats[0].count,
        },
      });
    }

    const populated = await Review.findById(review._id).populate('reviewer', 'name profilePicture');
    res.status(201).json({ review: populated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
