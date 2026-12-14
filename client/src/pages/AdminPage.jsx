import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, Users, Package, Gavel, CreditCard, Flag, Tags, Trash2, Ban, CheckCircle } from 'lucide-react';
import api from '../api/client';
import { formatDateTime, formatINR } from '../utils/format';

export default function AdminPage() {
  const [tab, setTab] = useState('overview');
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [auctions, setAuctions] = useState([]);
  const [bids, setBids] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [reports, setReports] = useState([]);
  const [categories, setCategories] = useState([]);
  const [newCat, setNewCat] = useState({ name: '', description: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const loadAll = async () => {
    try {
      const [ov, us, au, bi, tx, rp, cat] = await Promise.all([
        api.get('/admin/overview'),
        api.get('/admin/users'),
        api.get('/admin/auctions'),
        api.get('/admin/bids'),
        api.get('/admin/transactions'),
        api.get('/admin/reports'),
        api.get('/categories?all=true'),
      ]);
      setOverview(ov.data);
      setUsers(us.data.users || []);
      setAuctions(au.data.auctions || []);
      setBids(bi.data.bids || []);
      setTransactions(tx.data.transactions || []);
      setReports(rp.data.reports || []);
      setCategories(cat.data.categories || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load admin data.');
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const toggleSuspend = async (u) => {
    setError('');
    setMsg('');
    const nextState = !u.isSuspended;
    const reason = nextState ? window.prompt('Reason for suspension:', 'Policy violation') || 'Policy violation' : '';
    try {
      await api.patch(`/admin/users/${u._id}/suspend`, { isSuspended: nextState, reason });
      setMsg(`User ${u.name} ${nextState ? 'suspended' : 'reactivated'}.`);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Action failed.');
    }
  };

  const removeAuction = async (id) => {
    const reason = window.prompt('Reason for removing listing:', 'Inappropriate or fraudulent listing');
    if (reason === null) return;
    try {
      await api.delete(`/admin/auctions/${id}`, { data: { reason } });
      setMsg('Auction removed.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not remove auction.');
    }
  };

  const handleCreateCategory = async (e) => {
    e.preventDefault();
    try {
      await api.post('/admin/categories', newCat);
      setNewCat({ name: '', description: '' });
      setMsg('Category added.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not add category.');
    }
  };

  const handleDeleteCategory = async (id) => {
    try {
      const { data } = await api.delete(`/admin/categories/${id}`);
      setMsg(data.message);
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete category.');
    }
  };

  const handleReportAction = async (reportId, status, cancelAuction = false) => {
    try {
      await api.patch(`/admin/reports/${reportId}`, {
        status,
        cancelAuction,
        adminNotes: cancelAuction ? 'Auction removed by admin' : `Marked ${status}`,
      });
      setMsg('Report updated.');
      loadAll();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to update report.');
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview & Analytics', icon: Shield },
    { id: 'users', label: `Users (${users.length})`, icon: Users },
    { id: 'auctions', label: `Auctions (${auctions.length})`, icon: Package },
    { id: 'bids', label: `Bidding Monitor (${bids.length})`, icon: Gavel },
    { id: 'transactions', label: `Transactions (${transactions.length})`, icon: CreditCard },
    { id: 'reports', label: `Reports (${reports.filter((r) => r.status === 'pending').length} pending)`, icon: Flag },
    { id: 'categories', label: `Categories (${categories.length})`, icon: Tags },
  ];

  const m = overview?.metrics || {};

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <span className="badge badge-primary" style={{ marginBottom: 6 }}>
            Administrator Console
          </span>
          <h1 className="section-title">Admin Management</h1>
          <p className="section-subtitle">
            Monitor users, auctions, categories, bids, transactions, and reported listings
          </p>
        </div>
      </div>

      {msg && <div className="alert alert-success">{msg}</div>}
      {error && <div className="alert alert-error">{error}</div>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 22 }}>
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setTab(t.id)}
            >
              <Icon size={15} />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'overview' && (
        <>
          <div className="grid-stats" style={{ marginBottom: 24 }}>
            <div className="card card-body">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Registered Users</div>
              <div className="mono" style={{ fontSize: '1.7rem', fontWeight: 800 }}>{m.totalUsers || 0}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--danger)' }}>{m.suspendedUsers || 0} suspended</div>
            </div>
            <div className="card card-body">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total Auctions</div>
              <div className="mono" style={{ fontSize: '1.7rem', fontWeight: 800 }}>{m.totalAuctions || 0}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--success)' }}>{m.activeAuctions || 0} active now</div>
            </div>
            <div className="card card-body">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Total Bids Placed</div>
              <div className="mono" style={{ fontSize: '1.7rem', fontWeight: 800 }}>{m.totalBids || 0}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.completedAuctions || 0} completed</div>
            </div>
            <div className="card card-body">
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Paid Volume</div>
              <div className="mono" style={{ fontSize: '1.7rem', fontWeight: 800 }}>{formatINR(m.completedVolume)}</div>
              <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>{m.completedPaidOrders || 0} paid orders</div>
            </div>
          </div>

          <div className="card card-body">
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 14 }}>Auctions by Category</h2>
            <div style={{ display: 'grid', gap: 10 }}>
              {(overview?.categoryStats || []).map((c) => {
                const max = Math.max(1, ...(overview?.categoryStats || []).map((x) => x.count));
                return (
                  <div key={c.name} style={{ display: 'grid', gridTemplateColumns: '160px 1fr 50px', gap: 12, alignItems: 'center' }}>
                    <span style={{ fontWeight: 600, fontSize: '0.88rem' }}>{c.name}</span>
                    <div style={{ height: 10, background: 'var(--surface-alt)', borderRadius: 999, overflow: 'hidden' }}>
                      <div
                        style={{
                          width: `${(c.count / max) * 100}%`,
                          height: '100%',
                          background: 'var(--primary)',
                        }}
                      />
                    </div>
                    <span className="mono" style={{ fontSize: '0.85rem', textAlign: 'right' }}>{c.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {tab === 'users' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u._id}>
                  <td style={{ fontWeight: 600 }}>{u.name}</td>
                  <td>{u.email}</td>
                  <td>{u.phone}</td>
                  <td>
                    <span className="badge badge-primary">{u.role === 'admin' ? 'Admin' : 'Buyer + Seller'}</span>
                  </td>
                  <td>
                    {u.isSuspended ? (
                      <span className="badge badge-cancelled">Suspended</span>
                    ) : (
                      <span className="badge badge-active">Active</span>
                    )}
                  </td>
                  <td>{formatDateTime(u.createdAt)}</td>
                  <td>
                    {u.role !== 'admin' && (
                      <button
                        type="button"
                        className={`btn btn-sm ${u.isSuspended ? 'btn-success' : 'btn-danger'}`}
                        onClick={() => toggleSuspend(u)}
                      >
                        {u.isSuspended ? <CheckCircle size={14} /> : <Ban size={14} />}
                        {u.isSuspended ? 'Unsuspend' : 'Suspend'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'auctions' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Seller</th>
                <th>Category</th>
                <th>Current / Start</th>
                <th>Bids</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {auctions.map((a) => (
                <tr key={a._id}>
                  <td>
                    <Link to={`/auctions/${a._id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                      {a.title}
                    </Link>
                  </td>
                  <td>{a.seller?.name}</td>
                  <td>{a.category?.name}</td>
                  <td className="mono">{formatINR(a.bidCount > 0 ? a.currentBid : a.startingPrice)}</td>
                  <td>{a.bidCount}</td>
                  <td>
                    <span className={`badge badge-${a.status}`}>{a.status}</span>
                  </td>
                  <td>
                    {['active', 'upcoming'].includes(a.status) && (
                      <button type="button" className="btn btn-danger btn-sm" onClick={() => removeAuction(a._id)}>
                        <Trash2 size={14} />
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'bids' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Auction</th>
                <th>Bidder</th>
                <th>Amount</th>
                <th>Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {bids.map((b) => (
                <tr key={b._id}>
                  <td>
                    <Link to={`/auctions/${b.auction?._id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                      {b.auction?.title}
                    </Link>
                  </td>
                  <td>{b.bidder?.name} ({b.bidder?.email})</td>
                  <td className="mono" style={{ fontWeight: 700 }}>{formatINR(b.amount)}</td>
                  <td>{formatDateTime(b.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'transactions' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Auction</th>
                <th>Buyer</th>
                <th>Seller</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Ref</th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((t) => (
                <tr key={t._id}>
                  <td>{t.auction?.title}</td>
                  <td>{t.buyer?.name}</td>
                  <td>{t.seller?.name}</td>
                  <td className="mono" style={{ fontWeight: 700 }}>{formatINR(t.amount)}</td>
                  <td><span className="badge badge-primary">{t.status}</span></td>
                  <td className="mono">{t.referenceId || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'reports' && (
        <div className="card table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Auction</th>
                <th>Reporter</th>
                <th>Reason</th>
                <th>Details</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {reports.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    No reported auctions.
                  </td>
                </tr>
              ) : (
                reports.map((r) => (
                  <tr key={r._id}>
                    <td>
                      <Link to={`/auctions/${r.auction?._id}`} style={{ fontWeight: 600, color: 'var(--primary)' }}>
                        {r.auction?.title || 'Deleted'}
                      </Link>
                    </td>
                    <td>{r.reporter?.name}</td>
                    <td>{r.reason}</td>
                    <td>{r.details}</td>
                    <td><span className="badge badge-warning">{r.status}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => handleReportAction(r._id, 'dismissed', false)}
                        >
                          Dismiss
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleReportAction(r._id, 'action_taken', true)}
                        >
                          Remove Auction
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'categories' && (
        <div className="grid-2">
          <form className="card card-body" onSubmit={handleCreateCategory} style={{ alignSelf: 'start' }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, marginBottom: 12 }}>Add Category</h3>
            <div className="form-group">
              <label className="form-label">Category Name</label>
              <input
                className="form-control"
                value={newCat.name}
                onChange={(e) => setNewCat((p) => ({ ...p, name: e.target.value }))}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Description</label>
              <input
                className="form-control"
                value={newCat.description}
                onChange={(e) => setNewCat((p) => ({ ...p, description: e.target.value }))}
              />
            </div>
            <button type="submit" className="btn btn-primary">Add Category</button>
          </form>

          <div className="card table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {categories.map((c) => (
                  <tr key={c._id}>
                    <td style={{ fontWeight: 600 }}>{c.name}</td>
                    <td>
                      <span className={`badge ${c.isActive ? 'badge-active' : 'badge-completed'}`}>
                        {c.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDeleteCategory(c._id)}
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
