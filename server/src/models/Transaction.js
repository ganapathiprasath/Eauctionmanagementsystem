const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    auction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Auction',
      required: true,
      unique: true,
    },
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, 'Transaction amount must be positive'],
    },
    status: {
      type: String,
      enum: ['Payment Pending', 'Payment Completed', 'Payment Failed', 'Order Completed'],
      default: 'Payment Pending',
    },
    paymentMethod: {
      type: String,
      enum: ['Simulated UPI', 'Simulated Card', 'Simulated NetBanking', 'Unpaid'],
      default: 'Unpaid',
    },
    referenceId: {
      type: String,
      default: '',
    },
    shippingAddress: {
      type: String,
      default: '',
      maxlength: 400,
    },
    notes: {
      type: String,
      default: '',
      maxlength: 400,
    },
    paidAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Transaction', transactionSchema);
