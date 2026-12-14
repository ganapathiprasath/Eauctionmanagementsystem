const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Transaction = require('../models/Transaction');
const { createNotification } = require('./notificationService');
const { emitToAuction, emitGlobal } = require('../socket');

const endingSoonAlerted = new Set();

function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`;
}

/**
 * Atomically transitions an expired active/upcoming auction to completed,
 * determines the winner (respecting reserve price), creates the pending
 * transaction if sold, and dispatches notifications.
 */
async function finalizeAuction(auctionId) {
  const now = new Date();

  const locked = await Auction.findOneAndUpdate(
    {
      _id: auctionId,
      status: { $in: ['active', 'upcoming'] },
      endDate: { $lte: now },
    },
    {
      $set: { status: 'completed' },
    },
    { new: true }
  );

  if (!locked) {
    return null;
  }

  let outcome = 'no_bids';
  let winner = null;
  let winningBid = 0;

  if (locked.bidCount > 0 && locked.highestBidder) {
    if (locked.reservePrice > 0 && locked.currentBid < locked.reservePrice) {
      outcome = 'reserve_not_met';
    } else {
      outcome = 'sold';
      winner = locked.highestBidder;
      winningBid = locked.currentBid;
    }
  }

  const updated = await Auction.findByIdAndUpdate(
    locked._id,
    {
      $set: {
        outcome,
        winner,
        winningBid,
      },
    },
    { new: true }
  )
    .populate('seller', 'name email phone profilePicture ratingAvg ratingCount')
    .populate('winner', 'name email phone profilePicture')
    .populate('highestBidder', 'name email')
    .populate('category', 'name slug');

  if (outcome === 'sold' && winner) {
    // Create transaction record with Payment Pending status (never assume payment is completed)
    await Transaction.findOneAndUpdate(
      { auction: updated._id },
      {
        $setOnInsert: {
          auction: updated._id,
          buyer: updated.winner._id || updated.winner,
          seller: updated.seller._id || updated.seller,
          amount: winningBid,
          status: 'Payment Pending',
          paymentMethod: 'Unpaid',
        },
      },
      { upsert: true, new: true }
    );

    await Promise.all([
      createNotification({
        user: updated.winner._id || updated.winner,
        type: 'auction_won',
        title: 'Congratulations! You won an auction',
        message: `You won "${updated.title}" with a winning bid of ${formatINR(winningBid)}. Please proceed to complete payment.`,
        link: '/won-auctions',
        relatedAuction: updated._id,
      }),
      createNotification({
        user: updated.seller._id || updated.seller,
        type: 'auction_ended',
        title: 'Your auction has sold!',
        message: `"${updated.title}" ended with a winning bid of ${formatINR(winningBid)} by ${updated.winner.name || 'a buyer'}.`,
        link: '/transactions',
        relatedAuction: updated._id,
      }),
    ]);
  } else if (outcome === 'reserve_not_met') {
    await Promise.all([
      createNotification({
        user: updated.seller._id || updated.seller,
        type: 'auction_ended',
        title: 'Auction ended (reserve not met)',
        message: `"${updated.title}" ended at ${formatINR(updated.currentBid)}, which was below your reserve price of ${formatINR(updated.reservePrice)}.`,
        link: `/auctions/${updated._id}`,
        relatedAuction: updated._id,
      }),
      updated.highestBidder
        ? createNotification({
            user: updated.highestBidder._id || updated.highestBidder,
            type: 'auction_ended',
            title: 'Auction ended (reserve not met)',
            message: `Your highest bid of ${formatINR(updated.currentBid)} on "${updated.title}" did not meet the seller's reserve price.`,
            link: `/auctions/${updated._id}`,
            relatedAuction: updated._id,
          })
        : Promise.resolve(),
    ]);
  } else {
    await createNotification({
      user: updated.seller._id || updated.seller,
      type: 'auction_ended',
      title: 'Auction ended with no bids',
      message: `"${updated.title}" has closed without receiving any bids.`,
      link: `/auctions/${updated._id}`,
      relatedAuction: updated._id,
    });
  }

  emitToAuction(updated._id, 'auction:ended', {
    auctionId: updated._id,
    status: updated.status,
    outcome: updated.outcome,
    winner: updated.winner,
    winningBid: updated.winningBid,
  });

  emitGlobal('auction:statusChanged', {
    auctionId: updated._id,
    status: updated.status,
    outcome: updated.outcome,
  });

  return updated;
}

/**
 * Transitions upcoming -> active and active -> completed as time advances,
 * and sends ending-soon notifications once per auction.
 */
async function processAuctionLifecycles() {
  const now = new Date();

  // 1. Activate upcoming auctions whose startDate has arrived (and endDate hasn't passed)
  const toActivate = await Auction.find({
    status: 'upcoming',
    startDate: { $lte: now },
    endDate: { $gt: now },
  }).select('_id');

  if (toActivate.length > 0) {
    const ids = toActivate.map((a) => a._id);
    await Auction.updateMany({ _id: { $in: ids }, status: 'upcoming' }, { $set: { status: 'active' } });
    ids.forEach((id) => {
      emitToAuction(id, 'auction:activated', { auctionId: id, status: 'active' });
      emitGlobal('auction:statusChanged', { auctionId: id, status: 'active' });
    });
  }

  // 2. Finalize any expired auctions
  const expired = await Auction.find({
    status: { $in: ['upcoming', 'active'] },
    endDate: { $lte: now },
  }).select('_id');

  for (const item of expired) {
    await finalizeAuction(item._id);
  }

  // 3. Ending soon alerts (within 15 minutes)
  const fifteenMinsLater = new Date(now.getTime() + 15 * 60 * 1000);
  const endingSoon = await Auction.find({
    status: 'active',
    endDate: { $gt: now, $lte: fifteenMinsLater },
  }).select('_id title seller');

  for (const auction of endingSoon) {
    const key = auction._id.toString();
    if (endingSoonAlerted.has(key)) continue;
    endingSoonAlerted.add(key);

    await createNotification({
      user: auction.seller,
      type: 'ending_soon',
      title: 'Your auction is ending soon',
      message: `"${auction.title}" closes in less than 15 minutes.`,
      link: `/auctions/${auction._id}`,
      relatedAuction: auction._id,
    });

    const bidderIds = await Bid.distinct('bidder', { auction: auction._id });
    for (const bidderId of bidderIds) {
      if (bidderId.toString() === auction.seller.toString()) continue;
      await createNotification({
        user: bidderId,
        type: 'ending_soon',
        title: 'Auction ending soon!',
        message: `"${auction.title}" that you bid on closes in less than 15 minutes.`,
        link: `/auctions/${auction._id}`,
        relatedAuction: auction._id,
      });
    }
  }
}

let schedulerTimer = null;

function startAuctionScheduler(intervalMs = 5000) {
  if (schedulerTimer) return schedulerTimer;
  schedulerTimer = setInterval(() => {
    processAuctionLifecycles().catch((err) => {
      console.error('[Scheduler] Lifecycle check error:', err.message);
    });
  }, intervalMs);
  return schedulerTimer;
}

function stopAuctionScheduler() {
  if (schedulerTimer) {
    clearInterval(schedulerTimer);
    schedulerTimer = null;
  }
}

module.exports = {
  finalizeAuction,
  processAuctionLifecycles,
  startAuctionScheduler,
  stopAuctionScheduler,
};
