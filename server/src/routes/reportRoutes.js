const express = require('express');
const Auction = require('../models/Auction');
const Report = require('../models/Report');
const { protect } = require('../middleware/auth');

const router = express.Router();

// POST /api/reports
router.post('/', protect, async (req, res, next) => {
  try {
    const { auctionId, reason, details } = req.body;
    if (!auctionId || !reason || !details) {
      return res.status(400).json({ message: 'Auction, reason, and details are required.' });
    }

    const auction = await Auction.findById(auctionId);
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    if (auction.seller.toString() === req.user._id.toString()) {
      return res.status(400).json({ message: 'You cannot report your own auction.' });
    }

    const report = await Report.create({
      auction: auction._id,
      reporter: req.user._id,
      reason,
      details: String(details).trim(),
    });

    res.status(201).json({ report, message: 'Report submitted for administrator review.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
