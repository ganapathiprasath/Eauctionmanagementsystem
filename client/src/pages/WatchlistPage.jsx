import { useEffect, useState } from 'react';
import api from '../api/client';
import AuctionCard from '../components/AuctionCard';

export default function WatchlistPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/auctions/watchlist')
      .then((res) => setAuctions(res.data.auctions || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <h1 className="section-title">My Watchlist</h1>
          <p className="section-subtitle">Favourite auctions you are monitoring</p>
        </div>
      </div>

      {loading ? (
        <div className="card card-body">Loading watchlist...</div>
      ) : auctions.length === 0 ? (
        <div className="card card-body" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          Your watchlist is empty. Click the heart icon on any auction to save it here.
        </div>
      ) : (
        <div className="grid-auctions">
          {auctions.map((a) => (
            <AuctionCard key={a._id} auction={a} />
          ))}
        </div>
      )}
    </div>
  );
}
