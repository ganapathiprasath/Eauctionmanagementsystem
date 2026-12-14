import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';

export default function NotificationsPage() {
  const { setStats } = useAuth();
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    api
      .get('/notifications')
      .then((res) => {
        setNotifications(res.data.notifications || []);
        setStats((prev) => (prev ? { ...prev, unreadNotifications: res.data.unreadCount } : prev));
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  const markRead = async (id) => {
    const { data } = await api.put(`/notifications/${id}/read`);
    setNotifications((prev) => prev.map((n) => (n._id === id ? { ...n, isRead: true } : n)));
    setStats((prev) => (prev ? { ...prev, unreadNotifications: data.unreadCount } : prev));
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setStats((prev) => (prev ? { ...prev, unreadNotifications: 0 } : prev));
  };

  const remove = async (id) => {
    await api.delete(`/notifications/${id}`);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 860 }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">Notifications</h1>
          <p className="section-subtitle">Real-time updates on bids, auctions, and orders</p>
        </div>
        <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
          <CheckCheck size={15} />
          Mark All Read
        </button>
      </div>

      {loading ? (
        <div className="card card-body">Loading notifications...</div>
      ) : notifications.length === 0 ? (
        <div className="card card-body" style={{ textAlign: 'center', padding: 48, color: 'var(--text-muted)' }}>
          <Bell size={32} style={{ marginBottom: 8, opacity: 0.5 }} />
          <div>No notifications yet.</div>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: 12 }}>
          {notifications.map((n) => (
            <div
              key={n._id}
              className="card card-body"
              style={{
                borderLeft: n.isRead ? '4px solid var(--border)' : '4px solid var(--primary)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{n.title}</div>
                <div style={{ fontSize: '0.9rem', color: '#334155', margin: '4px 0' }}>{n.message}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {formatDateTime(n.createdAt)}
                </div>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexShrink: 0 }}>
                {n.link && (
                  <Link
                    to={n.link}
                    className="btn btn-primary btn-sm"
                    onClick={() => !n.isRead && markRead(n._id)}
                  >
                    Open
                  </Link>
                )}
                {!n.isRead && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => markRead(n._id)}>
                    Mark Read
                  </button>
                )}
                <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(n._id)} title="Delete">
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
