import { Link } from 'react-router-dom';
import { Heart, MapPin, Gavel } from 'lucide-react';
import CountdownTimer from './CountdownTimer';
import { formatINR, getImageUrl } from '../utils/format';
import { useAuth } from '../context/AuthContext';

export default function AuctionCard({ auction }) {
  const { user, toggleWatchlist, isWatchlisted } = useAuth();
  const saved = isWatchlisted(auction._id);

  const displayPrice = auction.bidCount > 0 ? auction.currentBid : auction.startingPrice;
  const priceLabel = auction.bidCount > 0 ? 'Current Bid' : 'Starting Price';

  const handleWatchlist = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await toggleWatchlist(auction._id);
  };

  return (
    <Link to={`/auctions/${auction._id}`} className="auction-card">
      <div className="auction-card-media">
        <img src={getImageUrl(auction.images?.[0])} alt={auction.title} loading="lazy" />
        <div className="auction-card-top-badges">
          <span className={`badge badge-${auction.status}`}>{auction.status}</span>
          {user && (
            <button
              type="button"
              className={`watchlist-btn ${saved ? 'saved' : ''}`}
              onClick={handleWatchlist}
              title={saved ? 'Remove from watchlist' : 'Save to watchlist'}
            >
              <Heart size={16} fill={saved ? 'currentColor' : 'none'} />
            </button>
          )}
        </div>
      </div>

      <div className="auction-card-body">
        <div className="auction-card-meta">
          <span style={{ fontWeight: 600, color: 'var(--primary)' }}>
            {auction.category?.name || 'General'}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <MapPin size={12} />
            {auction.location}
          </span>
        </div>

        <h3 className="auction-card-title">{auction.title}</h3>

        <div className="auction-card-meta">
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Gavel size={13} />
            {auction.bidCount} {auction.bidCount === 1 ? 'bid' : 'bids'}
          </span>
          <CountdownTimer
            endDate={auction.endDate}
            startDate={auction.startDate}
            status={auction.status}
            compact
          />
        </div>

        <div className="auction-card-price-row">
          <div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
              {priceLabel}
            </div>
            <div className="mono" style={{ fontSize: '1.15rem', fontWeight: 700, color: 'var(--text)' }}>
              {formatINR(displayPrice)}
            </div>
          </div>
          <span className="btn btn-primary btn-sm">View Auction</span>
        </div>
      </div>
    </Link>
  );
}
