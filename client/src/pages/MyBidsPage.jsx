import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { formatINR } from '../utils/format';
import CountdownTimer from '../components/CountdownTimer';

export default function MyBidsPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/auctions/my-bids')
      .then((res) => setAuctions(res.data.auctions || []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <h1 className="section-title">My Bids (Buying)</h1>
          <p className="section-subtitle">Track auctions where you have placed bids</p>
        </div>
        <Link to="/auctions" className="btn btn-primary">
          Browse More Auctions
        </Link>
      </div>

      <div className="card">
        {loading ? (
          <div className="card-body">Loading your bids...</div>
        ) : auctions.length === 0 ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            You haven&apos;t placed any bids yet.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Auction</th>
                  <th>Status</th>
                  <th>My Highest Bid</th>
                  <th>Current Bid</th>
                  <th>Standing</th>
                  <th>Time Remaining</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {auctions.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <Link to={`/auctions/${a._id}`} style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {a.title}
                      </Link>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Seller: {a.seller?.name}
                      </div>
                    </td>
                    <td>
                      <span className={`badge badge-${a.status}`}>{a.status}</span>
                    </td>
                    <td className="mono" style={{ fontWeight: 700 }}>
                      {formatINR(a.myHighestBid)}
                    </td>
                    <td className="mono">{formatINR(a.currentBid)}</td>
                    <td>
                      {a.status === 'completed' ? (
                        a.isLeading && a.outcome === 'sold' ? (
                          <span className="badge badge-active">Won</span>
                        ) : (
                          <span className="badge badge-completed">Ended</span>
                        )
                      ) : a.isLeading ? (
                        <span className="badge badge-active">Leading</span>
                      ) : (
                        <span className="badge badge-warning">Outbid</span>
                      )}
                    </td>
                    <td>
                      <CountdownTimer endDate={a.endDate} startDate={a.startDate} status={a.status} compact />
                    </td>
                    <td>
                      <Link to={`/auctions/${a._id}`} className="btn btn-secondary btn-sm">
                        {a.status === 'active' && !a.isLeading ? 'Bid Again' : 'View'}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
