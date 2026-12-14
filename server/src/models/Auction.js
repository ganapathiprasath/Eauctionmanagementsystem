const mongoose = require('mongoose');

const auctionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Auction title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Product description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [4000, 'Description cannot exceed 4000 characters'],
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Product category is required'],
    },
    images: {
      type: [String],
      default: [],
    },
    startingPrice: {
      type: Number,
      required: [true, 'Starting price is required'],
      min: [1, 'Starting price must be at least 1'],
    },
    minimumIncrement: {
      type: Number,
      required: [true, 'Minimum bid increment is required'],
      min: [1, 'Minimum bid increment must be at least 1'],
    },
    reservePrice: {
      type: Number,
      default: 0,
      min: [0, 'Reserve price cannot be negative'],
    },
    currentBid: {
      type: Number,
      default: 0,
    },
    bidCount: {
      type: Number,
      default: 0,
    },
    highestBidder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    winner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    winningBid: {
      type: Number,
      default: 0,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    location: {
      type: String,
      required: [true, 'Product location is required'],
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters'],
    },
    termsAndConditions: {
      type: String,
      default: 'Standard AuctionHub terms apply. Winning bidder must complete payment within 48 hours.',
      maxlength: [2000, 'Terms cannot exceed 2000 characters'],
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'completed', 'cancelled'],
      default: 'active',
    },
    outcome: {
      type: String,
      enum: ['pending', 'sold', 'no_bids', 'reserve_not_met', 'cancelled'],
      default: 'pending',
    },
    autoExtend: {
      type: Boolean,
      default: true,
    },
    extensionCount: {
      type: Number,
      default: 0,
    },
    views: {
      type: Number,
      default: 0,
    },
    cancellationReason: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

auctionSchema.index({ status: 1, endDate: 1 });
auctionSchema.index({ category: 1, status: 1 });
auctionSchema.index({ seller: 1, createdAt: -1 });
auctionSchema.index({ title: 'text', description: 'text', location: 'text' });

module.exports = mongoose.model('Auction', auctionSchema);
