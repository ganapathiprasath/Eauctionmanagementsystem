const express = require('express');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const User = require('../models/User');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Notification = require('../models/Notification');
const Transaction = require('../models/Transaction');
const Review = require('../models/Review');
const { protect, signToken } = require('../middleware/auth');
const { upload } = require('../middleware/upload');

const router = express.Router();

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, phone, password, location } = req.body;

    if (!name || !email || !phone || !password) {
      return res.status(400).json({ message: 'Name, email, phone number, and password are required.' });
    }
    if (String(password).length < 6) {
      return res.status(400).json({ message: 'Password must be at least 6 characters long.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ message: 'An account with this email already exists.' });
    }

    const passwordHash = await bcrypt.hash(String(password), 10);
    const user = await User.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone).trim(),
      passwordHash,
      location: location ? String(location).trim() : '',
      role: 'user',
    });

    const token = signToken(user);
    res.status(201).json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select('+passwordHash');
    if (!user) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const isMatch = await bcrypt.compare(String(password), user.passwordHash);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (user.isSuspended) {
      return res.status(403).json({
        message: user.suspensionReason
          ? `Your account is suspended: ${user.suspensionReason}`
          : 'Your account is suspended. Contact an administrator.',
      });
    }

    const token = signToken(user);
    res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password
router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ message: 'Email address is required.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user) {
      // Return generic success to avoid leaking account existence, without token
      return res.json({
        message: 'If an account matches that email, a password reset code has been generated.',
      });
    }

    const resetCode = crypto.randomInt(100000, 999999).toString();
    user.resetToken = await bcrypt.hash(resetCode, 8);
    user.resetTokenExpiry = new Date(Date.now() + 15 * 60 * 1000);
    await user.save();

    res.json({
      message: 'Password reset code generated. Valid for 15 minutes.',
      // Exposed in local/college demo environment so forgot-password can be tested without SMTP
      demoResetCode: resetCode,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password
router.post('/reset-password', async (req, res, next) => {
  try {
    const { email, resetCode, newPassword } = req.body;
    if (!email || !resetCode || !newPassword) {
      return res.status(400).json({ message: 'Email, reset code, and new password are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findOne({ email: String(email).trim().toLowerCase() }).select(
      '+resetToken +resetTokenExpiry'
    );

    if (!user || !user.resetToken || !user.resetTokenExpiry || user.resetTokenExpiry < new Date()) {
      return res.status(400).json({ message: 'Invalid or expired reset code.' });
    }

    const valid = await bcrypt.compare(String(resetCode).trim(), user.resetToken);
    if (!valid) {
      return res.status(400).json({ message: 'Invalid reset code.' });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    user.resetToken = undefined;
    user.resetTokenExpiry = undefined;
    await user.save();

    res.json({ message: 'Password has been reset successfully. You can now log in.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [
      totalAuctionsCreated,
      activeAuctions,
      totalBidsPlaced,
      auctionsWon,
      unreadNotifications,
      pendingPayments,
    ] = await Promise.all([
      Auction.countDocuments({ seller: userId }),
      Auction.countDocuments({ seller: userId, status: 'active' }),
      Bid.countDocuments({ bidder: userId }),
      Auction.countDocuments({ winner: userId, status: 'completed' }),
      Notification.countDocuments({ user: userId, isRead: false }),
      Transaction.countDocuments({ buyer: userId, status: 'Payment Pending' }),
    ]);

    res.json({
      user: req.user.toSafeObject(),
      stats: {
        totalAuctionsCreated,
        activeAuctions,
        totalBidsPlaced,
        auctionsWon,
        unreadNotifications,
        pendingPayments,
      },
    });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/profile
router.put('/profile', protect, upload.single('profilePicture'), async (req, res, next) => {
  try {
    const { name, phone, bio, location } = req.body;
    const updates = {};

    if (name !== undefined) updates.name = String(name).trim();
    if (phone !== undefined) updates.phone = String(phone).trim();
    if (bio !== undefined) updates.bio = String(bio).trim();
    if (location !== undefined) updates.location = String(location).trim();
    if (req.file) {
      updates.profilePicture = `/uploads/${req.file.filename}`;
    }

    const updated = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true, runValidators: true });
    res.json({ user: updated.toSafeObject() });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/change-password
router.put('/change-password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required.' });
    }
    if (String(newPassword).length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters.' });
    }

    const user = await User.findById(req.user._id).select('+passwordHash');
    const valid = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!valid) {
      return res.status(401).json({ message: 'Current password is incorrect.' });
    }

    user.passwordHash = await bcrypt.hash(String(newPassword), 10);
    await user.save();

    res.json({ message: 'Password updated successfully.' });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/users/:id - public profile & reviews
router.get('/users/:id', async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'name profilePicture bio location ratingAvg ratingCount createdAt'
    );
    if (!user) {
      return res.status(404).json({ message: 'User not found.' });
    }

    const [activeListings, wonCount, reviews] = await Promise.all([
      Auction.find({ seller: user._id, status: { $in: ['active', 'upcoming'] } })
        .populate('category', 'name slug')
        .sort({ createdAt: -1 })
        .limit(8),
      Auction.countDocuments({ winner: user._id, status: 'completed' }),
      Review.find({ reviewee: user._id })
        .populate('reviewer', 'name profilePicture')
        .populate('auction', 'title')
        .sort({ createdAt: -1 })
        .limit(20),
    ]);

    res.json({
      profile: user,
      wonCount,
      activeListings,
      reviews,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
