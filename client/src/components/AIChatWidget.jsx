import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, Send, X, MessageSquare } from 'lucide-react';
import api from '../api/client';
import { formatINR } from '../utils/format';

export default function AIChatWidget() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      text: 'Hi! I am AuctionHub AI. Ask me to find live auctions in your budget, suggest bidding strategies, or explain how our unified account works.',
      auctions: [],
    },
  ]);

  const sendMessage = async (e) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setInput('');
    setMessages((prev) => [...prev, { role: 'user', text: trimmed }]);
    setLoading(true);

    try {
      const { data } = await api.post('/ai/chat', { message: trimmed });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.reply,
          auctions: data.recommendedAuctions || [],
          aiPowered: data.aiPowered,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: err.response?.data?.message || 'AI Assistant could not respond right now.',
          auctions: [],
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ position: 'fixed', bottom: 22, left: 22, zIndex: 180 }}>
      {open ? (
        <div
          className="card"
          style={{
            width: 350,
            maxWidth: 'calc(100vw - 44px)',
            height: 460,
            display: 'flex',
            flexDirection: 'column',
            boxShadow: 'var(--shadow-lg)',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              background: 'linear-gradient(135deg, #1e3a8a, #2563eb)',
              color: '#fff',
              padding: '12px 16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
              <Sparkles size={17} />
              <span>AuctionHub AI Assistant</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              style={{
                background: 'transparent',
                border: 'none',
                color: '#fff',
                cursor: 'pointer',
                display: 'flex',
              }}
              aria-label="Close AI assistant"
            >
              <X size={18} />
            </button>
          </div>

          <div
            style={{
              flex: 1,
              overflowY: 'auto',
              padding: 14,
              display: 'flex',
              flexDirection: 'column',
              gap: 10,
              background: 'var(--bg)',
            }}
          >
            {messages.map((m, idx) => (
              <div
                key={idx}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  background: m.role === 'user' ? 'var(--primary)' : 'var(--surface)',
                  color: m.role === 'user' ? '#fff' : 'var(--text)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--border)',
                  borderRadius: 12,
                  padding: '10px 12px',
                  fontSize: '0.86rem',
                }}
              >
                <div>{m.text}</div>
                {m.auctions?.length > 0 && (
                  <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
                    {m.auctions.map((a) => (
                      <Link
                        key={a._id}
                        to={`/auctions/${a._id}`}
                        onClick={() => setOpen(false)}
                        style={{
                          display: 'block',
                          padding: '7px 9px',
                          borderRadius: 8,
                          background: 'var(--primary-soft)',
                          color: 'var(--primary-dark)',
                          fontWeight: 600,
                          fontSize: '0.8rem',
                        }}
                      >
                        {a.title} —{' '}
                        <span className="mono">
                          {formatINR(a.bidCount > 0 ? a.currentBid : a.startingPrice)}
                        </span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {loading && (
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Thinking...
              </div>
            )}
          </div>

          <form
            onSubmit={sendMessage}
            style={{
              padding: 10,
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              display: 'flex',
              gap: 8,
            }}
          >
            <input
              className="form-control"
              placeholder="Ask about laptops, pricing, rules..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              style={{ padding: '8px 10px', fontSize: '0.85rem' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              <Send size={15} />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setOpen(true)}
          style={{
            borderRadius: 999,
            padding: '11px 18px',
            boxShadow: 'var(--shadow-lg)',
          }}
        >
          <MessageSquare size={17} />
          Ask AI
        </button>
      )}
    </div>
  );
}
