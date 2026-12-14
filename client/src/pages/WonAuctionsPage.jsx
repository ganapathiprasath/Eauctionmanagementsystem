import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trophy, CreditCard, Star } from 'lucide-react';
import api from '../api/client';
import { formatDateTime, formatINR } from '../utils/format';

export default function WonAuctionsPage() {
  const [auctions, setAuctions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [payModal, setPayModal] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('Simulated UPI');
  const [shippingAddress, setShippingAddress] = useState('');
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  // Review state
  const [reviewModal, setReviewModal] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/auctions/won')
      .then((res) => setAuctions(res.data.auctions || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handlePay = async (e) => {
    e.preventDefault();
    setError('');
    setMsg('');
    try {
      await api.post(`/transactions/${payModal._id}/pay`, {
        paymentMethod,
        shippingAddress,
        simulateFailure,
      });
      setMsg('Simulated payment completed successfully!');
      setPayModal(null);
      setShippingAddress('');
      setSimulateFailure(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Payment failed.');
      load();
    }
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/reviews', {
        auctionId: reviewModal._id,
        rating,
        comment,
      });
      setMsg('Thank you! Seller review submitted.');
      setReviewModal(null);
      setComment('');
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to submit review.');
    }
  };

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <h1 className="section-title">Won Auctions</h1>
          <p className="section-subtitle">
            Complete simulated payment and track order confirmation for items you won
          </p>
        </div>
        <Link to="/transactions" className="btn btn-secondary">
          View All Transactions
        </Link>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="card card-body">Loading won auctions...</div>
      ) : auctions.length === 0 ? (
        <div className="card card-body" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          <Trophy size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div>You haven&apos;t won any auctions yet. Keep bidding!</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {auctions.map((a) => {
            const tx = a.transaction;
            const canPay =
              tx && (tx.status === 'Payment Pending' || tx.status === 'Payment Failed');
            return (
              <div
                key={a._id}
                className="card card-body"
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 16,
                }}
              >
                <div>
                  <Link to={`/auctions/${a._id}`} style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--primary)' }}>
                    {a.title}
                  </Link>
                  <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 4 }}>
                    Seller: <strong>{a.seller?.name}</strong> ({a.seller?.email}) • Closed {formatDateTime(a.endDate)}
                  </div>
                  <div style={{ marginTop: 8, display: 'flex', gap: 10, alignItems: 'center' }}>
                    <span className="mono" style={{ fontWeight: 800, fontSize: '1.15rem' }}>
                      Winning Bid: {formatINR(a.winningBid)}
                    </span>
                    {tx && (
                      <span
                        className={`badge ${
                          tx.status === 'Payment Completed' || tx.status === 'Order Completed'
                            ? 'badge-active'
                            : tx.status === 'Payment Failed'
                            ? 'badge-cancelled'
                            : 'badge-warning'
                        }`}
                      >
                        {tx.status}
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  {canPay && (
                    <button type="button" className="btn btn-primary" onClick={() => setPayModal(tx)}>
                      <CreditCard size={16} />
                      {tx.status === 'Payment Failed' ? 'Retry Payment' : 'Pay Now'}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setReviewModal(a)}
                  >
                    <Star size={14} />
                    Rate Seller
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Simulated Payment Modal */}
      {payModal && (
        <div className="modal-backdrop">
          <div className="modal-panel card-body">
            <h3 style={{ fontSize: '1.2rem', fontWeight: 800, marginBottom: 6 }}>
              Simulated Checkout
            </h3>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: 16 }}>
              Amount Due: <strong className="mono">{formatINR(payModal.amount)}</strong>
            </p>

            <form onSubmit={handlePay}>
              <div className="form-group">
                <label className="form-label">Payment Method</label>
                <select
                  className="form-control"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                >
                  <option>Simulated UPI</option>
                  <option>Simulated Card</option>
                  <option>Simulated NetBanking</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Delivery / Pickup Address</label>
                <textarea
                  className="form-control"
                  rows={2}
                  placeholder="Enter delivery address..."
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  required
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, fontSize: '0.85rem' }}>
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                />
                Simulate payment failure (for testing Payment Failed flow)
              </label>

              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setPayModal(null)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-success">
                  Confirm Simulated Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Review Modal */}
      {reviewModal && (
        <div className="modal-backdrop">
          <div className="modal-panel card-body">
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 12 }}>
              Rate Seller: {reviewModal.seller?.name}
            </h3>
            <form onSubmit={handleReviewSubmit}>
              <div className="form-group">
                <label className="form-label">Rating (1 to 5)</label>
                <select className="form-control" value={rating} onChange={(e) => setRating(Number(e.target.value))}>
                  <option value={5}>5 - Excellent</option>
                  <option value={4}>4 - Very Good</option>
                  <option value={3}>3 - Good</option>
                  <option value={2}>2 - Fair</option>
                  <option value={1}>1 - Poor</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Review Comment</label>
                <textarea
                  className="form-control"
                  rows={3}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Share your experience..."
                />
              </div>
              <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setReviewModal(null)}>
                  Close
                </button>
                <button type="submit" className="btn btn-primary">
                  Submit Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
