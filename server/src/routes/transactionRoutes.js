const express = require('express');
const crypto = require('crypto');
const Transaction = require('../models/Transaction');
const { protect } = require('../middleware/auth');
const { createNotification } = require('../services/notificationService');

const router = express.Router();

// GET /api/transactions - all transactions where logged-in user is buyer or seller
router.get('/', protect, async (req, res, next) => {
  try {
    const filter = {
      $or: [{ buyer: req.user._id }, { seller: req.user._id }],
    };

    const transactions = await Transaction.find(filter)
      .populate('auction', 'title images endDate winningBid')
      .populate('buyer', 'name email phone profilePicture')
      .populate('seller', 'name email phone profilePicture')
      .sort({ createdAt: -1 });

    res.json({ transactions });
  } catch (err) {
    next(err);
  }
});

// GET /api/transactions/:id
router.get('/:id', protect, async (req, res, next) => {
  try {
    const tx = await Transaction.findById(req.params.id)
      .populate('auction', 'title images endDate location termsAndConditions')
      .populate('buyer', 'name email phone profilePicture')
      .populate('seller', 'name email phone profilePicture');

    if (!tx) {
      return res.status(404).json({ message: 'Transaction not found.' });
    }

    const isParticipant =
      tx.buyer._id.toString() === req.user._id.toString() ||
      tx.seller._id.toString() === req.user._id.toString() ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Not authorized to view this transaction.' });
    }

    res.json({ transaction: tx });
  } catch (err) {
    next(err);
  }
});

// POST /api/transactions/:id/pay - Simulated payment by winning buyer
router.post('/:id/pay', protect, async (req, res, next) => {
  try {
    const { paymentMethod = 'Simulated UPI', shippingAddress, simulateFailure = false } = req.body;

    const tx = await Transaction.findById(req.params.id).populate('auction', 'title');
    if (!tx) {
      return res.status(404).json({ message: 'Transaction not found.' });
    }

    if (tx.buyer.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: 'Only the winning buyer can complete payment.' });
    }

    if (tx.status === 'Payment Completed' || tx.status === 'Order Completed') {
      return res.status(400).json({ message: 'Payment has already been completed for this auction.' });
    }

    if (!shippingAddress || String(shippingAddress).trim().length < 5) {
      return res.status(400).json({ message: 'Please provide a valid delivery/pickup address.' });
    }

    const allowedMethods = ['Simulated UPI', 'Simulated Card', 'Simulated NetBanking'];
    const method = allowedMethods.includes(paymentMethod) ? paymentMethod : 'Simulated UPI';

    tx.paymentMethod = method;
    tx.shippingAddress = String(shippingAddress).trim();
    tx.referenceId = `TXN-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    if (simulateFailure === true || simulateFailure === 'true') {
      tx.status = 'Payment Failed';
      tx.notes = 'Simulated payment failure triggered for testing.';
      await tx.save();

      await createNotification({
        user: tx.buyer,
        type: 'payment_update',
        title: 'Payment failed',
        message: `Your simulated payment for "${tx.auction?.title}" failed. You can retry anytime.`,
        link: '/transactions',
        relatedAuction: tx.auction?._id,
      });

      return res.status(400).json({
        message: 'Simulated payment failed. Please try again.',
        transaction: tx,
      });
    }

    tx.status = 'Payment Completed';
    tx.paidAt = new Date();
    tx.notes = `Paid via ${method}`;
    await tx.save();

    await Promise.all([
      createNotification({
        user: tx.buyer,
        type: 'payment_update',
        title: 'Payment confirmed',
        message: `Payment of ₹${tx.amount.toLocaleString('en-IN')} for "${tx.auction?.title}" is confirmed (Ref: ${tx.referenceId}).`,
        link: '/transactions',
        relatedAuction: tx.auction?._id,
      }),
      createNotification({
        user: tx.seller,
        type: 'payment_update',
        title: 'Buyer completed payment!',
        message: `Payment of ₹${tx.amount.toLocaleString('en-IN')} received for "${tx.auction?.title}". Please fulfill and confirm order completion.`,
        link: '/transactions',
        relatedAuction: tx.auction?._id,
      }),
    ]);

    const populated = await Transaction.findById(tx._id)
      .populate('auction', 'title images endDate')
      .populate('buyer', 'name email phone')
      .populate('seller', 'name email phone');

    res.json({ transaction: populated });
  } catch (err) {
    next(err);
  }
});

// POST /api/transactions/:id/confirm-order - Mark order completed after delivery/handoff
router.post('/:id/confirm-order', protect, async (req, res, next) => {
  try {
    const tx = await Transaction.findById(req.params.id).populate('auction', 'title');
    if (!tx) {
      return res.status(404).json({ message: 'Transaction not found.' });
    }

    const isBuyerOrSeller =
      tx.buyer.toString() === req.user._id.toString() ||
      tx.seller.toString() === req.user._id.toString();

    if (!isBuyerOrSeller) {
      return res.status(403).json({ message: 'Not authorized to confirm this order.' });
    }

    if (tx.status !== 'Payment Completed') {
      return res.status(400).json({
        message: 'Order can only be marked completed after payment is completed.',
      });
    }

    tx.status = 'Order Completed';
    tx.completedAt = new Date();
    await tx.save();

    const otherParty =
      tx.buyer.toString() === req.user._id.toString() ? tx.seller : tx.buyer;

    await createNotification({
      user: otherParty,
      type: 'payment_update',
      title: 'Order completed',
      message: `Order for "${tx.auction?.title}" has been marked as Order Completed.`,
      link: '/transactions',
      relatedAuction: tx.auction?._id,
    });

    const populated = await Transaction.findById(tx._id)
      .populate('auction', 'title images endDate')
      .populate('buyer', 'name email phone')
      .populate('seller', 'name email phone');

    res.json({ transaction: populated });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
