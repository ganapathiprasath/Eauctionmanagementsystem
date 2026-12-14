import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <div
        className="container"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}
      >
        <div>
          <strong style={{ color: 'var(--text)' }}>AuctionHub</strong> — Unified Single-Account Online Auction Management System (MERN Stack)
        </div>
        <div style={{ display: 'flex', gap: 16 }}>
          <Link to="/auctions">Browse Auctions</Link>
          <Link to="/create-auction">Sell an Item</Link>
          <Link to="/dashboard">Dashboard</Link>
        </div>
      </div>
    </footer>
  );
}
