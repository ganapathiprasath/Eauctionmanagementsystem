import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Zap, Users, Gavel } from 'lucide-react';
import api from '../api/client';
import AuctionCard from '../components/AuctionCard';
import { useAuth } from '../context/AuthContext';

export default function HomePage() {
  const { user } = useAuth();
  const [featured, setFeatured] = useState([]);
  const [endingSoon, setEndingSoon] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    Promise.all([
      api.get('/auctions?status=active&sort=newest&limit=4'),
      api.get('/auctions?status=active&sort=endingSoon&limit=4'),
      api.get('/categories'),
    ])
      .then(([featRes, endRes, catRes]) => {
        setFeatured(featRes.data.auctions || []);
        setEndingSoon(endRes.data.auctions || []);
        setCategories(catRes.data.categories || []);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="container page-wrapper">
      <section className="hero">
        <div>
          <span
            className="badge"
            style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', marginBottom: 14 }}
          >
            Unified Single-Account Auction Platform
          </span>
          <h1 style={{ fontSize: '2.4rem', fontWeight: 800, lineHeight: 1.15, marginBottom: 14 }}>
            Buy, Sell &amp; Bid Seamlessly from One Account
          </h1>
          <p style={{ color: '#dbeafe', fontSize: '1.02rem', marginBottom: 26, maxWidth: 560 }}>
            AuctionHub removes separate buyer and seller barriers. List your products for competitive
            bidding and participate in live auctions across India — all with real-time Socket.IO updates.
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <Link to="/auctions" className="btn" style={{ background: '#fff', color: '#1e3a8a' }}>
              Explore Live Auctions
              <ArrowRight size={17} />
            </Link>
            <Link
              to={user ? '/create-auction' : '/register'}
              className="btn"
              style={{ background: 'rgba(255,255,255,0.14)', color: '#fff', borderColor: 'rgba(255,255,255,0.28)' }}
            >
              {user ? 'Create an Auction' : 'Create Single Account'}
            </Link>
          </div>
        </div>

        <div
          style={{
            background: 'rgba(255,255,255,0.1)',
            border: '1px solid rgba(255,255,255,0.18)',
            borderRadius: 16,
            padding: 22,
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Users size={22} color="#93c5fd" />
            <div>
              <div style={{ fontWeight: 700 }}>One Account, Dual Roles</div>
              <div style={{ fontSize: '0.85rem', color: '#dbeafe' }}>
                Switch between creating auctions and placing bids without separate registrations.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <Zap size={22} color="#fde047" />
            <div>
              <div style={{ fontWeight: 700 }}>Atomic Real-Time Bidding</div>
              <div style={{ fontSize: '0.85rem', color: '#dbeafe' }}>
                Instant Socket.IO bid feeds with concurrency-safe atomic updates and anti-sniping protection.
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
            <ShieldCheck size={22} color="#86efac" />
            <div>
              <div style={{ fontWeight: 700 }}>Automatic Winner Selection</div>
              <div style={{ fontSize: '0.85rem', color: '#dbeafe' }}>
                Reserve price validation, automatic auction closing, and transparent transaction tracking.
              </div>
            </div>
          </div>
        </div>
      </section>

      {categories.length > 0 && (
        <section style={{ marginBottom: 38 }}>
          <div className="section-header" style={{ marginBottom: 14 }}>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700 }}>Browse by Category</h2>
            <Link to="/auctions" style={{ color: 'var(--primary)', fontWeight: 600, fontSize: '0.9rem' }}>
              View all →
            </Link>
          </div>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <Link
                key={cat._id}
                to={`/auctions?category=${cat.slug}`}
                className="btn btn-secondary btn-sm"
                style={{ borderRadius: 999 }}
              >
                {cat.name}
              </Link>
            ))}
          </div>
        </section>
      )}

      <section style={{ marginBottom: 42 }}>
        <div className="section-header">
          <div>
            <h2 className="section-title">Ending Soon</h2>
            <p className="section-subtitle">Don&apos;t miss these active auctions closing shortly</p>
          </div>
          <Link to="/auctions?sort=endingSoon" className="btn btn-secondary btn-sm">
            See All Ending Soon
          </Link>
        </div>
        {endingSoon.length === 0 ? (
          <div className="card card-body" style={{ color: 'var(--text-muted)' }}>
            No active auctions right now. Be the first to create one!
          </div>
        ) : (
          <div className="grid-auctions">
            {endingSoon.map((auction) => (
              <AuctionCard key={auction._id} auction={auction} />
            ))}
          </div>
        )}
      </section>

      <section>
        <div className="section-header">
          <div>
            <h2 className="section-title">Newest Auctions</h2>
            <p className="section-subtitle">Recently listed items from AuctionHub members</p>
          </div>
          <Link to="/auctions?sort=newest" className="btn btn-secondary btn-sm">
            <Gavel size={15} />
            Browse All
          </Link>
        </div>
        {featured.length === 0 ? (
          <div className="card card-body" style={{ color: 'var(--text-muted)' }}>
            No auctions listed yet.
          </div>
        ) : (
          <div className="grid-auctions">
            {featured.map((auction) => (
              <AuctionCard key={auction._id} auction={auction} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
