import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Edit3, XCircle, Eye } from 'lucide-react';
import api from '../api/client';
import { formatDateTime, formatINR } from '../utils/format';

export default function MyAuctionsPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/auctions/my-auctions')
      .then((res) => setAuctions(res.data.auctions || []))
      .catch(() => setError('Failed to load your auctions.'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCancel = async (id) => {
    if (!window.confirm('Cancel this auction?')) return;
    try {
      await api.post(`/auctions/${id}/cancel`, { reason: 'Cancelled by seller' });
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel auction.');
    }
  };

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <h1 className="section-title">My Auctions (Selling)</h1>
          <p className="section-subtitle">Manage items you have listed on AuctionHub</p>
        </div>
        <Link to="/create-auction" className="btn btn-primary">
          <PlusCircle size={17} />
          Create Auction
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="card-body">Loading your listings...</div>
        ) : auctions.length === 0 ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            You haven&apos;t created any auctions yet.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Status</th>
                  <th>Starting / Current Bid</th>
                  <th>Bids</th>
                  <th>End Date</th>
                  <th>Winner / Outcome</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {auctions.map((a) => (
                  <tr key={a._id}>
                    <td>
                      <Link to={`/auctions/${a._id}`} style={{ fontWeight: 700, color: 'var(--primary)' }}>
                        {a.title}
                      </Link>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{a.category?.name}</div>
                    </td>
                    <td>
                      <span className={`badge badge-${a.status}`}>{a.status}</span>
                    </td>
                    <td className="mono">
                      {formatINR(a.bidCount > 0 ? a.currentBid : a.startingPrice)}
                    </td>
                    <td>{a.bidCount}</td>
                    <td>{formatDateTime(a.endDate)}</td>
                    <td>
                      {a.status === 'completed'
                        ? a.outcome === 'sold'
                          ? `${a.winner?.name} (${formatINR(a.winningBid)})`
                          : a.outcome.replace(/_/g, ' ')
                        : '—'}
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <Link to={`/auctions/${a._id}`} className="btn btn-secondary btn-sm" title="View">
                          <Eye size={14} />
                        </Link>
                        {a.bidCount === 0 && ['upcoming', 'active'].includes(a.status) && (
                          <>
                            <Link to={`/auctions/${a._id}/edit`} className="btn btn-secondary btn-sm" title="Edit">
                              <Edit3 size={14} />
                            </Link>
                            <button
                              type="button"
                              className="btn btn-danger btn-sm"
                              onClick={() => handleCancel(a._id)}
                              title="Cancel"
                            >
                              <XCircle size={14} />
                            </button>
                          </>
                        )}
                      </div>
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
