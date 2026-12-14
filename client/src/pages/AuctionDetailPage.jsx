import { useEffect, useState, useCallback } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Gavel,
  Heart,
  MapPin,
  Flag,
  Edit3,
  XCircle,
  ShieldAlert,
  Trophy,
  Star,
  Clock,
  Sparkles,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import CountdownTimer from '../components/CountdownTimer';
import { formatDateTime, formatINR, getImageUrl } from '../utils/format';

export default function AuctionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, socket, toggleWatchlist, isWatchlisted } = useAuth();

  const [auction, setAuction] = useState(null);
  const [bids, setBids] = useState([]);
  const [transaction, setTransaction] = useState(null);
  const [activeImg, setActiveImg] = useState(0);
  const [bidAmount, setBidAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Report modal state
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('Misleading Description');
  const [reportDetails, setReportDetails] = useState('');
  const [reportMsg, setReportMsg] = useState('');

  // AI Price & Bid Advisor state
  const [aiInsights, setAiInsights] = useState(null);
  const [aiInsightsMeta, setAiInsightsMeta] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  const handleLoadAIInsights = async () => {
    setAiLoading(true);
    setError('');
    try {
      const { data } = await api.post(`/ai/auction-insights/${id}`);
      setAiInsights(data.insights);
      setAiInsightsMeta({ aiPowered: data.aiPowered, provider: data.provider, notice: data.notice });
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to generate AI auction insights.');
    } finally {
      setAiLoading(false);
    }
  };

  const fetchDetail = useCallback(async () => {
    try {
      const { data } = await api.get(`/auctions/${id}`);
      setAuction(data.auction);
      setBids(data.bids || []);
      setTransaction(data.transaction || null);

      const nextMin =
        data.auction.bidCount === 0
          ? data.auction.startingPrice
          : data.auction.currentBid + data.auction.minimumIncrement;
      setBidAmount(String(nextMin));
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load auction.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchDetail();
  }, [fetchDetail]);

  useEffect(() => {
    if (!socket || !id) return;
    socket.emit('join:auction', id);

    const onBidPlaced = (payload) => {
      if (payload.auctionId !== id) return;
      setAuction((prev) =>
        prev
          ? {
              ...prev,
              currentBid: payload.currentBid,
              bidCount: payload.bidCount,
              highestBidder: payload.highestBidder,
              endDate: payload.endDate,
            }
          : prev
      );
      if (payload.bid) {
        setBids((prev) => {
          if (prev.some((b) => b._id === payload.bid._id)) return prev;
          return [payload.bid, ...prev];
        });
      }
      setBidAmount((prevVal) => {
        const nextMin = payload.currentBid + (auction?.minimumIncrement || 100);
        return Number(prevVal) < nextMin ? String(nextMin) : prevVal;
      });
      if (payload.extended) {
        setSuccessMsg('Anti-sniping protection: Auction extended by 2 minutes!');
      }
    };

    const onAuctionEnded = () => {
      fetchDetail();
    };

    socket.on('bid:placed', onBidPlaced);
    socket.on('auction:ended', onAuctionEnded);
    socket.on('auction:activated', fetchDetail);

    return () => {
      socket.emit('leave:auction', id);
      socket.off('bid:placed', onBidPlaced);
      socket.off('auction:ended', onAuctionEnded);
      socket.off('auction:activated', fetchDetail);
    };
  }, [socket, id, fetchDetail, auction?.minimumIncrement]);

  const handlePlaceBid = async (e) => {
    e.preventDefault();
    if (!user) {
      navigate('/login');
      return;
    }
    setError('');
    setSuccessMsg('');
    setSubmitting(true);

    try {
      const { data } = await api.post('/bids', {
        auctionId: auction._id,
        amount: Number(bidAmount),
      });
      setAuction((prev) => ({ ...prev, ...data.auction }));
      setBids((prev) => {
        if (prev.some((b) => b._id === data.bid._id)) return prev;
        return [data.bid, ...prev];
      });
      const nextMin = data.auction.currentBid + data.auction.minimumIncrement;
      setBidAmount(String(nextMin));
      setSuccessMsg(
        data.extended
          ? `Bid of ${formatINR(data.bid.amount)} placed! Auction extended by 2 minutes (anti-sniping).`
          : `Bid of ${formatINR(data.bid.amount)} placed! You are currently leading.`
      );
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to place bid.');
      if (err.response?.data?.minRequired) {
        setBidAmount(String(err.response.data.minRequired));
      }
      fetchDetail();
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelAuction = async () => {
    if (!window.confirm('Cancel this auction listing? This cannot be undone.')) return;
    try {
      await api.post(`/auctions/${auction._id}/cancel`, { reason: 'Cancelled by seller' });
      fetchDetail();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not cancel auction.');
    }
  };

  const handleSubmitReport = async (e) => {
    e.preventDefault();
    try {
      const { data } = await api.post('/reports', {
        auctionId: auction._id,
        reason: reportReason,
        details: reportDetails,
      });
      setReportMsg(data.message);
      setReportDetails('');
      setTimeout(() => {
        setShowReportModal(false);
        setReportMsg('');
      }, 1500);
    } catch (err) {
      setReportMsg(err.response?.data?.message || 'Failed to submit report.');
    }
  };

  if (loading) {
    return (
      <div className="container page-wrapper" style={{ textAlign: 'center', paddingTop: 70 }}>
        Loading auction details...
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="container page-wrapper">
        <div className="alert alert-error">{error || 'Auction not found.'}</div>
      </div>
    );
  }

  const images = auction.images?.length > 0 ? auction.images : [''];
  const isSeller = user && (auction.seller?._id === user.id || auction.seller?._id === user._id);
  const isLeading =
    user &&
    auction.highestBidder &&
    (auction.highestBidder._id === user.id || auction.highestBidder._id === user._id);
  const isWinner =
    user && auction.winner && (auction.winner._id === user.id || auction.winner._id === user._id);

  const minNextBid =
    auction.bidCount === 0
      ? auction.startingPrice
      : auction.currentBid + auction.minimumIncrement;

  const saved = isWatchlisted(auction._id);

  return (
    <div className="container page-wrapper">
      <div style={{ marginBottom: 16, fontSize: '0.88rem', color: 'var(--text-muted)' }}>
        <Link to="/auctions" style={{ color: 'var(--primary)' }}>
          ← Back to Browse Auctions
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {successMsg && <div className="alert alert-success">{successMsg}</div>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.15fr) minmax(0, 0.85fr)',
          gap: 26,
          alignItems: 'start',
        }}
        className="auction-detail-grid"
      >
        {/* Left: Gallery & Description */}
        <div>
          <div className="card" style={{ overflow: 'hidden', marginBottom: 20 }}>
            <div style={{ height: 400, background: '#e2e8f0', position: 'relative' }}>
              <img
                src={getImageUrl(images[activeImg])}
                alt={auction.title}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
              <span
                className={`badge badge-${auction.status}`}
                style={{ position: 'absolute', top: 14, left: 14, fontSize: '0.82rem' }}
              >
                {auction.status}
              </span>
            </div>

            {images.length > 1 && (
              <div style={{ display: 'flex', gap: 10, padding: 12, overflowX: 'auto' }}>
                {images.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveImg(idx)}
                    style={{
                      width: 72,
                      height: 58,
                      borderRadius: 8,
                      overflow: 'hidden',
                      border: idx === activeImg ? '2px solid var(--primary)' : '1px solid var(--border)',
                      cursor: 'pointer',
                      padding: 0,
                      background: 'none',
                    }}
                  >
                    <img
                      src={getImageUrl(img)}
                      alt={`Thumbnail ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="card card-body" style={{ marginBottom: 20 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 10 }}>Product Description</h2>
            <p style={{ whiteSpace: 'pre-line', color: '#334155', marginBottom: 18 }}>
              {auction.description}
            </p>

            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 6 }}>Terms &amp; Conditions</h3>
            <p style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>
              {auction.termsAndConditions || 'Standard AuctionHub terms apply.'}
            </p>
          </div>

          {/* Bid History */}
          <div className="card card-body">
            <div className="section-header" style={{ marginBottom: 12 }}>
              <h2 style={{ fontSize: '1.15rem', fontWeight: 700 }}>
                Bid History ({auction.bidCount})
              </h2>
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Live updates via Socket.IO
              </span>
            </div>

            {bids.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: '0.92rem' }}>
                No bids placed yet. Be the first bidder!
              </p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Bidder</th>
                      <th>Bid Amount</th>
                      <th>Placed At</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bids.map((b, index) => (
                      <tr key={b._id}>
                        <td style={{ fontWeight: index === 0 ? 700 : 500 }}>
                          {b.bidder?.name || 'User'}
                          {index === 0 && (
                            <span className="badge badge-active" style={{ marginLeft: 8 }}>
                              Highest
                            </span>
                          )}
                        </td>
                        <td className="mono" style={{ fontWeight: 700 }}>
                          {formatINR(b.amount)}
                        </td>
                        <td style={{ color: 'var(--text-muted)' }}>{formatDateTime(b.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Right: Bidding Panel & Seller Info */}
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="card card-body">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
              <span className="badge badge-primary">{auction.category?.name}</span>
              <div style={{ display: 'flex', gap: 8 }}>
                {user && (
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => toggleWatchlist(auction._id)}
                  >
                    <Heart size={15} fill={saved ? '#ef4444' : 'none'} color={saved ? '#ef4444' : 'currentColor'} />
                    {saved ? 'Saved' : 'Watchlist'}
                  </button>
                )}
                {user && !isSeller && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => setShowReportModal(true)}
                    title="Report listing"
                  >
                    <Flag size={15} />
                  </button>
                )}
              </div>
            </div>

            <h1 style={{ fontSize: '1.5rem', fontWeight: 800, marginTop: 10, marginBottom: 8 }}>
              {auction.title}
            </h1>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 16 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={14} />
                {auction.location}
              </span>
              <span>Views: {auction.views}</span>
              {auction.autoExtend && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: 'var(--accent)' }}>
                  <Clock size={14} /> Anti-sniping enabled
                </span>
              )}
            </div>

            <div
              style={{
                background: 'var(--surface-alt)',
                borderRadius: 12,
                padding: 16,
                marginBottom: 16,
                display: 'grid',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {auction.bidCount > 0 ? 'Current Highest Bid' : 'Starting Price'}
                </span>
                <CountdownTimer
                  endDate={auction.endDate}
                  startDate={auction.startDate}
                  status={auction.status}
                />
              </div>

              <div className="mono" style={{ fontSize: '2rem', fontWeight: 800 }}>
                {formatINR(auction.bidCount > 0 ? auction.currentBid : auction.startingPrice)}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                <span>Min Increment: {formatINR(auction.minimumIncrement)}</span>
                <span>Next Minimum Bid: <strong className="mono">{formatINR(minNextBid)}</strong></span>
              </div>

              {auction.hasReserve && (
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: auction.reserveMet ? 'var(--success)' : 'var(--warning)' }}>
                  {auction.reserveMet ? 'Reserve price met' : 'Reserve price not yet met'}
                </div>
              )}

              {auction.highestBidder && (
                <div style={{ fontSize: '0.86rem' }}>
                  Leading Bidder: <strong>{auction.highestBidder.name}</strong>{' '}
                  {isLeading && <span className="badge badge-active">That&apos;s You!</span>}
                </div>
              )}
            </div>

            {/* Completed / Outcome Banner */}
            {auction.status === 'completed' && (
              <div className="alert alert-info">
                <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Trophy size={16} />
                  Auction Closed —{' '}
                  {auction.outcome === 'sold'
                    ? `Won by ${auction.winner?.name} for ${formatINR(auction.winningBid)}`
                    : auction.outcome === 'reserve_not_met'
                    ? 'Reserve Price Not Met (Unsold)'
                    : 'Closed with No Bids'}
                </div>
                {isWinner && transaction && (
                  <div style={{ marginTop: 10 }}>
                    <Link to="/won-auctions" className="btn btn-primary btn-sm">
                      {transaction.status === 'Payment Pending'
                        ? 'Proceed to Payment'
                        : `Transaction: ${transaction.status}`}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {auction.status === 'cancelled' && (
              <div className="alert alert-error">
                <ShieldAlert size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                Auction Cancelled: {auction.cancellationReason || 'Cancelled'}
              </div>
            )}

            {/* Bidding Form (Active auction & not seller) */}
            {auction.status === 'active' && !isSeller && (
              <form onSubmit={handlePlaceBid}>
                <div className="form-group">
                  <label className="form-label">Your Bid Amount (₹)</label>
                  <input
                    type="number"
                    className="form-control mono"
                    min={minNextBid}
                    step={1}
                    value={bidAmount}
                    onChange={(e) => setBidAmount(e.target.value)}
                    required
                  />
                </div>

                <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
                  {[0, auction.minimumIncrement, auction.minimumIncrement * 2].map((extra, i) => {
                    const quickVal = minNextBid + extra;
                    return (
                      <button
                        key={i}
                        type="button"
                        className="btn btn-secondary btn-sm mono"
                        onClick={() => setBidAmount(String(quickVal))}
                      >
                        {formatINR(quickVal)}
                      </button>
                    );
                  })}
                </div>

                <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
                  <Gavel size={17} />
                  {submitting
                    ? 'Placing Atomic Bid...'
                    : user
                    ? `Place Bid (${formatINR(bidAmount)})`
                    : 'Login to Place Bid'}
                </button>
              </form>
            )}

            {/* Seller Controls */}
            {isSeller && (
              <div className="alert alert-info" style={{ marginBottom: 0 }}>
                <div style={{ fontWeight: 700, marginBottom: 6 }}>You are the seller of this item</div>
                <p style={{ fontSize: '0.84rem', marginBottom: 10 }}>
                  Per AuctionHub policy, you cannot bid on your own auction.
                </p>
                {auction.bidCount === 0 && ['upcoming', 'active'].includes(auction.status) && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <Link to={`/auctions/${auction._id}/edit`} className="btn btn-secondary btn-sm">
                      <Edit3 size={14} />
                      Edit Listing
                    </Link>
                    <button type="button" className="btn btn-danger btn-sm" onClick={handleCancelAuction}>
                      <XCircle size={14} />
                      Cancel Auction
                    </button>
                  </div>
                )}
              </div>
            )}

            <div style={{ marginTop: 14, fontSize: '0.82rem', color: 'var(--text-muted)', display: 'grid', gap: 4 }}>
              <div>Start: {formatDateTime(auction.startDate)}</div>
              <div>End: {formatDateTime(auction.endDate)}</div>
            </div>
          </div>

          {/* Seller Card */}
          <div className="card card-body">
            <h3 style={{ fontSize: '1rem', fontWeight: 700, marginBottom: 10 }}>Seller Information</h3>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <div style={{ fontWeight: 700 }}>{auction.seller?.name}</div>
                <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                  {auction.seller?.location || auction.location}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontWeight: 700 }}>
                  <Star size={15} color="#f59e0b" fill="#f59e0b" />
                  {auction.seller?.ratingCount > 0 ? auction.seller.ratingAvg : 'New'}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {auction.seller?.ratingCount || 0} reviews
                </div>
              </div>
            </div>
          </div>

          {/* AI Price & Bid Advisor */}
          <div
            className="card card-body"
            style={{
              background: 'linear-gradient(135deg, #f8fafc, #eff6ff)',
              borderColor: '#bfdbfe',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 7 }}>
                <Sparkles size={17} color="var(--primary)" />
                AI Price &amp; Bid Advisor
              </h3>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleLoadAIInsights}
                disabled={aiLoading}
              >
                {aiLoading ? 'Analyzing...' : aiInsights ? 'Refresh' : 'Analyze'}
              </button>
            </div>

            {!aiInsights ? (
              <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                Get an AI-powered fair value estimate, competition level, and smart bidding tip for this item.
              </p>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>Estimated Fair Value</div>
                    <div className="mono" style={{ fontWeight: 800, fontSize: '1.05rem' }}>
                      {aiInsights.estimatedRangeINR}
                    </div>
                  </div>
                  <span className="badge badge-primary">Competition: {aiInsights.competitionLevel}</span>
                </div>

                <div style={{ fontWeight: 700, fontSize: '0.9rem' }}>{aiInsights.recommendationTitle}</div>
                <p style={{ fontSize: '0.85rem', color: '#334155' }}>{aiInsights.strategyTip}</p>

                {aiInsights.highlights?.length > 0 && (
                  <ul style={{ paddingLeft: 18, fontSize: '0.82rem', color: 'var(--text-muted)', display: 'grid', gap: 4 }}>
                    {aiInsights.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                )}

                {aiInsightsMeta && !aiInsightsMeta.aiPowered && (
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Template mode (add <code>GEMINI_API_KEY</code> in <code>server/.env</code> for live Gemini AI).
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Report Modal */}
      {showReportModal && (
        <div className="modal-backdrop">
          <div className="modal-panel card-body">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 12 }}>Report Auction Listing</h3>
            {reportMsg && <div className="alert alert-info">{reportMsg}</div>}
            <form onSubmit={handleSubmitReport}>
              <div className="form-group">
                <label className="form-label">Reason</label>
                <select
                  className="form-control"
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                >
                  <option>Misleading Description</option>
                  <option>Counterfeit or Fake Item</option>
                  <option>Prohibited Item</option>
                  <option>Shill Bidding / Fraud</option>
                  <option>Inappropriate Content</option>
                  <option>Other</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Details</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={reportDetails}
                  onChange={(e) => setReportDetails(e.target.value)}
                  required
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowReportModal(false)}>
                  Close
                </button>
                <button type="submit" className="btn btn-danger">
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
