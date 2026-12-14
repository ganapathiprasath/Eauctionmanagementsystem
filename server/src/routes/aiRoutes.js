const express = require('express');
const mongoose = require('mongoose');
const Auction = require('../models/Auction');
const Bid = require('../models/Bid');
const Category = require('../models/Category');
const { protect } = require('../middleware/auth');
const { callAI, getAIStatus } = require('../services/aiService');

const router = express.Router();

// GET /api/ai/status
router.get('/status', (_req, res) => {
  res.json(getAIStatus());
});

// POST /api/ai/generate-listing
router.post('/generate-listing', protect, async (req, res, next) => {
  try {
    const { prompt, condition = 'Good' } = req.body;
    if (!prompt || String(prompt).trim().length < 3) {
      return res.status(400).json({ message: 'Please describe your item briefly (at least 3 characters).' });
    }

    const categories = await Category.find({ isActive: true }).select('_id name slug');
    const categoryNames = categories.map((c) => c.name);

    const systemPrompt = `You are an expert e-commerce and auction copywriter for AuctionHub in India (currency INR ₹).
Return a valid JSON object ONLY with keys:
- "title": concise, attractive auction title (max 90 chars)
- "description": clear 3-5 sentence product description highlighting specs, condition, and what is included
- "categoryName": exact match from [${categoryNames.join(', ')}]
- "startingPrice": integer INR number (realistic opening bid)
- "minimumIncrement": integer INR number (sensible bid step like 100, 250, 500, or 1000)
- "reservePrice": integer INR number (0 or slightly above startingPrice)
- "termsAndConditions": short clear terms for pickup/shipping and 48h payment.`;

    const userPrompt = `Item notes: "${String(prompt).trim()}"
Condition: ${String(condition).trim()}`;

    let result;
    try {
      result = await callAI({ systemPrompt, userPrompt, expectJson: true });
    } catch (aiErr) {
      return res.status(502).json({ message: aiErr.message });
    }

    if (result.aiPowered && result.json) {
      const matchedCat =
        categories.find(
          (c) => c.name.toLowerCase() === String(result.json.categoryName || '').toLowerCase()
        ) || categories[0];

      return res.json({
        aiPowered: true,
        provider: result.provider,
        model: result.model,
        listing: {
          title: String(result.json.title || prompt).slice(0, 140),
          description: String(result.json.description || prompt),
          categoryId: matchedCat?._id?.toString() || '',
          categoryName: matchedCat?.name || '',
          startingPrice: Math.max(100, Number(result.json.startingPrice) || 1000),
          minimumIncrement: Math.max(50, Number(result.json.minimumIncrement) || 250),
          reservePrice: Math.max(0, Number(result.json.reservePrice) || 0),
          termsAndConditions:
            String(result.json.termsAndConditions || '').trim() ||
            'Standard AuctionHub terms apply. Winning bidder must complete payment within 48 hours.',
        },
      });
    }

    // Honest local fallback when GEMINI_API_KEY / OPENAI_API_KEY is not set
    const cleanPrompt = String(prompt).trim();
    const lower = cleanPrompt.toLowerCase();
    let matchedCat = categories[categories.length - 1] || categories[0];
    let suggestedPrice = 2500;
    let suggestedInc = 250;

    if (/laptop|macbook|iphone|phone|camera|ipad|monitor|tv|headphone/.test(lower)) {
      matchedCat = categories.find((c) => c.slug === 'electronics') || matchedCat;
      suggestedPrice = /laptop|macbook|camera|iphone/.test(lower) ? 18000 : 8000;
      suggestedInc = 500;
    } else if (/bike|car|scooter|cycle|helmet/.test(lower)) {
      matchedCat = categories.find((c) => c.slug === 'vehicles' || c.slug === 'sports-equipment') || matchedCat;
      suggestedPrice = 12000;
      suggestedInc = 500;
    } else if (/chair|desk|table|sofa|bed/.test(lower)) {
      matchedCat = categories.find((c) => c.slug === 'furniture') || matchedCat;
      suggestedPrice = 4000;
      suggestedInc = 250;
    } else if (/watch|shoe|jacket|bag/.test(lower)) {
      matchedCat = categories.find((c) => c.slug === 'fashion') || matchedCat;
      suggestedPrice = 3500;
      suggestedInc = 250;
    } else if (/book|textbook|novel/.test(lower)) {
      matchedCat = categories.find((c) => c.slug === 'books') || matchedCat;
      suggestedPrice = 400;
      suggestedInc = 50;
    }

    return res.json({
      aiPowered: false,
      provider: 'fallback',
      notice: 'Add GEMINI_API_KEY to server/.env to enable live Gemini AI generation. Showing template suggestion.',
      listing: {
        title: `${cleanPrompt.slice(0, 75)} (${condition} Condition)`,
        description: `${cleanPrompt} in ${condition.toLowerCase()} condition. Inspected and ready for its next owner. Place your competitive bids before the auction closes; includes standard handoff/courier coordination after payment confirmation.`,
        categoryId: matchedCat?._id?.toString() || '',
        categoryName: matchedCat?.name || '',
        startingPrice: suggestedPrice,
        minimumIncrement: suggestedInc,
        reservePrice: Math.round(suggestedPrice * 1.25),
        termsAndConditions:
          'Standard AuctionHub terms apply. Winning bidder must complete payment within 48 hours.',
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/auction-insights/:auctionId
router.post('/auction-insights/:auctionId', async (req, res, next) => {
  try {
    const { auctionId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(auctionId)) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const auction = await Auction.findById(auctionId).populate('category', 'name');
    if (!auction) {
      return res.status(404).json({ message: 'Auction not found.' });
    }

    const recentBids = await Bid.find({ auction: auction._id })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('amount createdAt');

    const currentPrice = auction.bidCount > 0 ? auction.currentBid : auction.startingPrice;
    const hoursLeft = Math.max(0, Math.round((auction.endDate.getTime() - Date.now()) / (1000 * 60 * 60)));

    const systemPrompt = `You are an auction pricing & bidding analyst for AuctionHub (India, INR ₹).
Return a valid JSON object ONLY with keys:
- "estimatedRangeINR": string like "₹16,000 - ₹22,000"
- "competitionLevel": one of "Low", "Moderate", "High"
- "recommendationTitle": short headline (max 60 chars)
- "strategyTip": concise actionable bidding/pricing tip (2 sentences max)
- "highlights": array of 3 short strings (key item takeaways or things a buyer should verify).`;

    const userPrompt = `Auction Title: ${auction.title}
Category: ${auction.category?.name || 'General'}
Description: ${auction.description}
Starting Price: ₹${auction.startingPrice}
Current Highest Bid: ₹${currentPrice}
Total Bids: ${auction.bidCount}
Minimum Increment: ₹${auction.minimumIncrement}
Hours Remaining: ${hoursLeft}
Status: ${auction.status}
Recent Bid Amounts: ${recentBids.map((b) => `₹${b.amount}`).join(', ') || 'None yet'}`;

    let result;
    try {
      result = await callAI({ systemPrompt, userPrompt, expectJson: true });
    } catch (aiErr) {
      return res.status(502).json({ message: aiErr.message });
    }

    if (result.aiPowered && result.json) {
      return res.json({
        aiPowered: true,
        provider: result.provider,
        model: result.model,
        insights: {
          estimatedRangeINR: String(result.json.estimatedRangeINR || `₹${currentPrice} - ₹${Math.round(currentPrice * 1.25)}`),
          competitionLevel: String(result.json.competitionLevel || 'Moderate'),
          recommendationTitle: String(result.json.recommendationTitle || 'Live Auction Analysis'),
          strategyTip: String(result.json.strategyTip || ''),
          highlights: Array.isArray(result.json.highlights) ? result.json.highlights.slice(0, 4) : [],
        },
      });
    }

    const competition = auction.bidCount >= 5 ? 'High' : auction.bidCount >= 2 ? 'Moderate' : 'Low';
    const lowEst = Math.round(currentPrice * 1.05);
    const highEst = Math.round(currentPrice * 1.35);

    return res.json({
      aiPowered: false,
      provider: 'fallback',
      notice: 'Add GEMINI_API_KEY in server/.env for live Gemini AI market insights.',
      insights: {
        estimatedRangeINR: `₹${lowEst.toLocaleString('en-IN')} - ₹${highEst.toLocaleString('en-IN')}`,
        competitionLevel: competition,
        recommendationTitle:
          auction.bidCount === 0
            ? 'Early Bird Opportunity (No Bids Yet)'
            : `${competition} Bidding Activity`,
        strategyTip:
          auction.bidCount === 0
            ? `No bids placed yet — opening at ₹${auction.startingPrice.toLocaleString('en-IN')} gives you first-mover advantage.`
            : `Currently at ₹${currentPrice.toLocaleString('en-IN')} with ${auction.bidCount} bids and ~${hoursLeft}h remaining. Bid in increments of ₹${auction.minimumIncrement.toLocaleString('en-IN')} rather than jumping too high early.`,
        highlights: [
          `Category: ${auction.category?.name || 'General'} • Location: ${auction.location}`,
          `Minimum bid step is ₹${auction.minimumIncrement.toLocaleString('en-IN')}`,
          auction.autoExtend
            ? 'Anti-sniping active: bids in the final 2 minutes extend the timer'
            : 'Fixed closing time — place your final bid before countdown hits zero',
        ],
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/ai/chat
router.post('/chat', async (req, res, next) => {
  try {
    const { message } = req.body;
    if (!message || !String(message).trim()) {
      return res.status(400).json({ message: 'Please enter a question.' });
    }

    const activeAuctions = await Auction.find({ status: { $in: ['active', 'upcoming'] } })
      .populate('category', 'name')
      .sort({ bidCount: -1, createdAt: -1 })
      .limit(15)
      .select('title category startingPrice currentBid bidCount status location endDate');

    const catalogContext = activeAuctions
      .map(
        (a) =>
          `ID=${a._id} | "${a.title}" | Category=${a.category?.name || 'General'} | Status=${a.status} | Price=₹${
            a.bidCount > 0 ? a.currentBid : a.startingPrice
          } | Bids=${a.bidCount} | Location=${a.location}`
      )
      .join('\n');

    const systemPrompt = `You are AuctionHub AI Assistant, helping users buy and sell on AuctionHub.
Key platform rules:
- Every user has ONE unified account to act as both buyer and seller.
- Users cannot bid on their own auctions.
- Bidding is atomic on the backend with anti-sniping protection.
- After an auction ends, winners complete simulated payment in Won Auctions / Transactions.

Live Auctions Catalog:
${catalogContext || 'No active auctions right now.'}

Return a valid JSON object ONLY with keys:
- "reply": helpful, concise answer (2-4 sentences) referencing real auction titles and INR prices when relevant
- "recommendedIds": array of up to 3 matching auction ID strings from the catalog above (empty array if none match).`;

    let result;
    try {
      result = await callAI({
        systemPrompt,
        userPrompt: String(message).trim(),
        expectJson: true,
      });
    } catch (aiErr) {
      return res.status(502).json({ message: aiErr.message });
    }

    if (result.aiPowered && result.json) {
      const recIds = Array.isArray(result.json.recommendedIds) ? result.json.recommendedIds : [];
      const recommendedAuctions = activeAuctions.filter((a) => recIds.includes(a._id.toString()));

      return res.json({
        aiPowered: true,
        provider: result.provider,
        model: result.model,
        reply: String(result.json.reply || result.text || 'Here is what I found.'),
        recommendedAuctions,
      });
    }

    // Smart local keyword fallback
    const q = String(message).toLowerCase();
    const keywords = q.split(/\s+/).filter((w) => w.length > 2);
    const matches = activeAuctions
      .filter((a) => {
        const hay = `${a.title} ${a.category?.name || ''} ${a.location}`.toLowerCase();
        return keywords.some((kw) => hay.includes(kw));
      })
      .slice(0, 3);

    let reply =
      'I can help you find active auctions, suggest starting prices, or explain how AuctionHub bidding works. (Tip: add GEMINI_API_KEY to server/.env for full conversational AI!)';

    if (q.includes('account') || q.includes('role') || q.includes('sell') || q.includes('buy')) {
      reply =
        'On AuctionHub, you only need ONE account for both roles — you can list items under "Sell Item" and bid on other users\' listings from the same login (you just cannot bid on your own auction).';
    } else if (matches.length > 0) {
      reply = `I found ${matches.length} matching live listing(s): ${matches
        .map((m) => `"${m.title}" at ₹${(m.bidCount > 0 ? m.currentBid : m.startingPrice).toLocaleString('en-IN')}`)
        .join(', ')}.`;
    }

    return res.json({
      aiPowered: false,
      provider: 'fallback',
      reply,
      recommendedAuctions: matches,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
