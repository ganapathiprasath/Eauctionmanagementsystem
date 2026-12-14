const mongoose = require('mongoose');

const reportSchema = new mongoose.Schema(
  {
    auction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Auction',
      required: true,
      index: true,
    },
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reason: {
      type: String,
      enum: [
        'Counterfeit or Fake Item',
        'Misleading Description',
        'Prohibited Item',
        'Shill Bidding / Fraud',
        'Inappropriate Content',
        'Other',
      ],
      required: true,
    },
    details: {
      type: String,
      required: [true, 'Please provide report details'],
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ['pending', 'reviewed', 'dismissed', 'action_taken'],
      default: 'pending',
    },
    adminNotes: {
      type: String,
      default: '',
      maxlength: 500,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Report', reportSchema);
