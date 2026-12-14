import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import api, { API_ORIGIN } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [socket, setSocket] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((title, message, type = 'info') => {
    setToast({ id: Date.now(), title, message, type });
    setTimeout(() => {
      setToast((prev) => (prev && Date.now() - prev.id >= 4500 ? null : prev));
    }, 4800);
  }, []);

  const refreshMe = useCallback(async () => {
    const token = localStorage.getItem('auctionhub_token');
    if (!token) {
      setUser(null);
      setStats(null);
      setLoading(false);
      return null;
    }

    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setStats(data.stats);
      return data.user;
    } catch (_err) {
      localStorage.removeItem('auctionhub_token');
      setUser(null);
      setStats(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  useEffect(() => {
    const token = localStorage.getItem('auctionhub_token');
    const newSocket = io(API_ORIGIN || '/', {
      auth: token ? { token } : {},
      transports: ['websocket', 'polling'],
    });

    newSocket.on('notification:new', (notif) => {
      setStats((prev) =>
        prev ? { ...prev, unreadNotifications: (prev.unreadNotifications || 0) + 1 } : prev
      );
      showToast(notif.title, notif.message, notif.type === 'outbid' ? 'warning' : 'info');
    });

    setSocket(newSocket);
    return () => {
      newSocket.disconnect();
    };
  }, [user?.id, showToast]);

  const login = async (email, password) => {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('auctionhub_token', data.token);
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    localStorage.setItem('auctionhub_token', data.token);
    setUser(data.user);
    await refreshMe();
    return data.user;
  };

  const logout = () => {
    localStorage.removeItem('auctionhub_token');
    setUser(null);
    setStats(null);
  };

  const toggleWatchlist = async (auctionId) => {
    if (!user) return false;
    const { data } = await api.post(`/auctions/${auctionId}/watchlist`);
    setUser((prev) => (prev ? { ...prev, watchlist: data.watchlist } : prev));
    return data.inWatchlist;
  };

  const isWatchlisted = (auctionId) => {
    if (!user?.watchlist) return false;
    return user.watchlist.some((id) => (id?._id || id) === auctionId);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        stats,
        setStats,
        loading,
        socket,
        login,
        register,
        logout,
        refreshMe,
        toggleWatchlist,
        isWatchlisted,
        showToast,
      }}
    >
      {children}
      {toast && (
        <div
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 200,
            maxWidth: 360,
            background: '#0f172a',
            color: '#fff',
            padding: '14px 18px',
            borderRadius: 12,
            boxShadow: '0 14px 30px rgba(15, 23, 42, 0.25)',
            borderLeft: `4px solid ${toast.type === 'warning' ? '#f59e0b' : '#3b82f6'}`,
          }}
        >
          <div style={{ fontWeight: 700, fontSize: '0.92rem', marginBottom: 4 }}>{toast.title}</div>
          <div style={{ fontSize: '0.84rem', color: '#cbd5e1' }}>{toast.message}</div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
