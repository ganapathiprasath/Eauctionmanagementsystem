import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PlusCircle,
  Search,
  Gavel,
  Trophy,
  Package,
  Bell,
  CreditCard,
  Heart,
  User as UserIcon,
} from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime, formatINR } from '../utils/format';

export default function DashboardPage() {
  const { user, stats, refreshMe } = useAuth();
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [recentTransactions, setRecentTransactions] = useState([]);

  useEffect(() => {
    refreshMe();
    Promise.all([api.get('/notifications'), api.get('/transactions')])
      .then(([notifRes, txRes]) => {
        setRecentNotifications((notifRes.data.notifications || []).slice(0, 5));
        setRecentTransactions((txRes.data.transactions || []).slice(0, 5));
      })
      .catch(() => {});
  }, [refreshMe]);

  const statCards = [
    {
      label: 'Total Auctions Created',
      value: stats?.totalAuctionsCreated ?? 0,
      icon: Package,
      color: '#2563eb',
      link: '/my-auctions',
    },
    {
      label: 'Active Selling Listings',
      value: stats?.activeAuctions ?? 0,
      icon: Gavel,
      color: '#0f766e',
      link: '/my-auctions',
    },
    {
      label: 'Total Bids Placed',
      value: stats?.totalBidsPlaced ?? 0,
      icon: Search,
      color: '#7c3aed',
      link: '/my-bids',
    },
    {
      label: 'Auctions Won',
      value: stats?.auctionsWon ?? 0,
      icon: Trophy,
      color: '#d97706',
      link: '/won-auctions',
    },
  ];

  const quickLinks = [
    { to: '/create-auction', label: 'Create Auction (Sell)', icon: PlusCircle, desc: 'List an item for bidding' },
    { to: '/auctions', label: 'Browse Auctions (Buy)', icon: Search, desc: 'Explore active listings' },
    { to: '/my-auctions', label: 'My Auctions', icon: Package, desc: 'Manage items you sell' },
    { to: '/my-bids', label: 'My Bids', icon: Gavel, desc: 'Track your active bids' },
    { to: '/won-auctions', label: 'Won Auctions', icon: Trophy, desc: 'View items you won' },
    { to: '/transactions', label: 'Transactions', icon: CreditCard, desc: 'Payments & order status' },
    { to: '/watchlist', label: 'Watchlist', icon: Heart, desc: 'Saved favourite items' },
    { to: '/profile', label: 'My Profile', icon: UserIcon, desc: 'Update account details' },
  ];

  return (
    <div className="container page-wrapper">
      <div className="section-header">
        <div>
          <span className="badge badge-primary" style={{ marginBottom: 6 }}>
            Unified Buyer &amp; Seller Dashboard
          </span>
          <h1 className="section-title">Welcome back, {user?.name}</h1>
          <p className="section-subtitle">
            Manage both your selling listings and buying bids from one unified account.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <Link to="/auctions" className="btn btn-secondary">
            <Search size={16} />
            Explore Auctions
          </Link>
          <Link to="/create-auction" className="btn btn-primary">
            <PlusCircle size={16} />
            Create Auction
          </Link>
        </div>
      </div>

      {stats?.pendingPayments > 0 && (
        <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            You have <strong>{stats.pendingPayments}</strong> won auction(s) awaiting simulated payment confirmation.
          </span>
          <Link to="/won-auctions" className="btn btn-primary btn-sm">
            Complete Payment
          </Link>
        </div>
      )}

      <div className="grid-stats" style={{ marginBottom: 28 }}>
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.label} to={card.link} className="card card-body" style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 12,
                  background: `${card.color}18`,
                  color: card.color,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Icon size={22} />
              </div>
              <div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{card.label}</div>
                <div className="mono" style={{ fontSize: '1.65rem', fontWeight: 800 }}>
                  {card.value}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Dashboard Sections</h2>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
          gap: 14,
          marginBottom: 32,
        }}
      >
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className="card card-body" style={{ padding: 18 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                <Icon size={18} color="var(--primary)" />
                <span style={{ fontWeight: 700, fontSize: '0.95rem' }}>{item.label}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{item.desc}</div>
            </Link>
          );
        })}
      </div>

      <div className="grid-2">
        <div className="card card-body">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={18} color="var(--primary)" />
              Recent Notifications
            </h3>
            <Link to="/notifications" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
              View all →
            </Link>
          </div>
          {recentNotifications.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>No notifications yet.</p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentNotifications.map((n) => (
                <Link
                  key={n._id}
                  to={n.link || '/notifications'}
                  style={{
                    padding: 12,
                    borderRadius: 10,
                    background: n.isRead ? 'var(--surface-alt)' : 'var(--primary-soft)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{n.title}</div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>{n.message}</div>
                </Link>
              ))}
            </div>
          )}
        </div>

        <div className="card card-body">
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h3 style={{ fontSize: '1.05rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8 }}>
              <CreditCard size={18} color="var(--accent)" />
              Recent Transactions
            </h3>
            <Link to="/transactions" style={{ fontSize: '0.84rem', color: 'var(--primary)', fontWeight: 600 }}>
              History →
            </Link>
          </div>
          {recentTransactions.length === 0 ? (
            <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem' }}>
              No completed auction transactions yet.
            </p>
          ) : (
            <div style={{ display: 'grid', gap: 10 }}>
              {recentTransactions.map((tx) => {
                const isBuyer = tx.buyer?._id === user?.id || tx.buyer?._id === user?._id;
                return (
                  <div
                    key={tx._id}
                    style={{
                      padding: 12,
                      borderRadius: 10,
                      background: 'var(--surface-alt)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{tx.auction?.title}</div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                        Role: {isBuyer ? 'Buyer' : 'Seller'} • {formatDateTime(tx.createdAt)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div className="mono" style={{ fontWeight: 700 }}>{formatINR(tx.amount)}</div>
                      <span className="badge badge-primary" style={{ fontSize: '0.7rem' }}>{tx.status}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
