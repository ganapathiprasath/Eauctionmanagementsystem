import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, CreditCard } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatINR } from '../utils/format';

export default function TransactionsPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api
      .get('/transactions')
      .then((res) => setTransactions(res.data.transactions || []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const handleConfirmOrder = async (txId) => {
    setError('');
    setMsg('');
    try {
      await api.post(`/transactions/${txId}/confirm-order`);
      setMsg('Order marked as Order Completed.');
      load();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not confirm order.');
    }
  };

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <h1 className="section-title">Transaction History</h1>
          <p className="section-subtitle">
            Complete record of your completed auctions as both buyer and seller
          </p>
        </div>
        <Link to="/won-auctions" className="btn btn-primary btn-sm">
          <CreditCard size={15} />
          Pending Buyer Payments
        </Link>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="card-body">Loading transactions...</div>
        ) : transactions.length === 0 ? (
          <div className="card-body" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
            No transactions recorded yet.
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Auction</th>
                  <th>My Role</th>
                  <th>Counterparty</th>
                  <th>Amount</th>
                  <th>Method / Ref</th>
                  <th>Status</th>
                  <th>Date</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((tx) => {
                  const isBuyer = tx.buyer?._id === user?.id || tx.buyer?._id === user?._id;
                  const counterparty = isBuyer ? tx.seller : tx.buyer;
                  return (
                    <tr key={tx._id}>
                      <td>
                        <Link to={`/auctions/${tx.auction?._id}`} style={{ fontWeight: 700, color: 'var(--primary)' }}>
                          {tx.auction?.title}
                        </Link>
                      </td>
                      <td>
                        <span className="badge badge-primary">{isBuyer ? 'Buyer' : 'Seller'}</span>
                      </td>
                      <td>
                        <div>{counterparty?.name}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{counterparty?.email}</div>
                      </td>
                      <td className="mono" style={{ fontWeight: 700 }}>
                        {formatINR(tx.amount)}
                      </td>
                      <td>
                        <div>{tx.paymentMethod}</div>
                        {tx.referenceId && (
                          <div className="mono" style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {tx.referenceId}
                          </div>
                        )}
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            tx.status === 'Order Completed' || tx.status === 'Payment Completed'
                              ? 'badge-active'
                              : tx.status === 'Payment Failed'
                              ? 'badge-cancelled'
                              : 'badge-warning'
                          }`}
                        >
                          {tx.status}
                        </span>
                      </td>
                      <td>{formatDateTime(tx.createdAt)}</td>
                      <td>
                        {tx.status === 'Payment Completed' ? (
                          <button
                            type="button"
                            className="btn btn-success btn-sm"
                            onClick={() => handleConfirmOrder(tx._id)}
                          >
                            <CheckCircle size={14} />
                            Confirm Order
                          </button>
                        ) : isBuyer && (tx.status === 'Payment Pending' || tx.status === 'Payment Failed') ? (
                          <Link to="/won-auctions" className="btn btn-primary btn-sm">
                            Pay Now
                          </Link>
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
