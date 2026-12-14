import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Gavel,
  Bell,
  PlusCircle,
  LayoutDashboard,
  Search,
  Heart,
  Shield,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, stats, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <Link to="/" className="brand">
          <span className="brand-icon">
            <Gavel size={20} />
          </span>
          <span>AuctionHub</span>
        </Link>

        <nav className="nav-links">
          <NavLink to="/auctions" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Search size={16} />
            Browse
          </NavLink>

          {user && (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={16} />
                Dashboard
              </NavLink>
              <NavLink to="/create-auction" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <PlusCircle size={16} />
                Sell Item
              </NavLink>
              <NavLink to="/my-bids" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                My Bids
              </NavLink>
              <NavLink to="/my-auctions" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                My Auctions
              </NavLink>
              <NavLink to="/watchlist" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Heart size={15} />
                Watchlist
              </NavLink>
              {user.role === 'admin' && (
                <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                  <Shield size={15} />
                  Admin
                </NavLink>
              )}
            </>
          )}
        </nav>

        <div className="nav-actions">
          {user ? (
            <>
              <Link
                to="/notifications"
                className="btn btn-secondary btn-sm"
                style={{ position: 'relative', padding: '8px 10px' }}
                title="Notifications"
              >
                <Bell size={17} />
                {stats?.unreadNotifications > 0 && (
                  <span
                    style={{
                      position: 'absolute',
                      top: -5,
                      right: -5,
                      background: 'var(--danger)',
                      color: '#fff',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      borderRadius: 999,
                      minWidth: 18,
                      height: 18,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '0 4px',
                    }}
                  >
                    {stats.unreadNotifications > 9 ? '9+' : stats.unreadNotifications}
                  </span>
                )}
              </Link>

              <Link to="/profile" className="btn btn-secondary btn-sm">
                <UserIcon size={15} />
                <span>{user.name.split(' ')[0]}</span>
              </Link>

              <button type="button" onClick={handleLogout} className="btn btn-ghost btn-sm" title="Logout">
                <LogOut size={16} />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Register
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
