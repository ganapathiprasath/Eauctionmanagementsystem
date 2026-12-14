import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { PlusCircle, Save, Sparkles } from 'lucide-react';
import api from '../api/client';

function toLocalInputValue(date) {
  const d = new Date(date);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(
    d.getMinutes()
  )}`;
}

export default function CreateAuctionPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState([]);
  const [files, setFiles] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // AI Listing Assistant state
  const [aiPrompt, setAiPrompt] = useState('');
  const [aiCondition, setAiCondition] = useState('Good');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiNotice, setAiNotice] = useState('');

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: '',
    startingPrice: '',
    minimumIncrement: '500',
    reservePrice: '',
    startDate: toLocalInputValue(new Date()),
    endDate: toLocalInputValue(new Date(Date.now() + 72 * 60 * 60 * 1000)),
    location: '',
    termsAndConditions:
      'Standard AuctionHub terms apply. Winning bidder must complete payment within 48 hours.',
    imageUrls: '',
    autoExtend: true,
  });

  useEffect(() => {
    api.get('/categories').then((res) => {
      const cats = res.data.categories || [];
      setCategories(cats);
      if (!isEdit && cats.length > 0) {
        setForm((prev) => ({ ...prev, category: cats[0]._id }));
      }
    });
  }, [isEdit]);

  useEffect(() => {
    if (!isEdit) return;
    api
      .get(`/auctions/${id}`)
      .then((res) => {
        const a = res.data.auction;
        setForm({
          title: a.title,
          description: a.description,
          category: a.category?._id || a.category,
          startingPrice: String(a.startingPrice),
          minimumIncrement: String(a.minimumIncrement),
          reservePrice: a.reservePrice ? String(a.reservePrice) : '',
          startDate: toLocalInputValue(a.startDate),
          endDate: toLocalInputValue(a.endDate),
          location: a.location,
          termsAndConditions: a.termsAndConditions || '',
          imageUrls: (a.images || []).join(', '),
          autoExtend: Boolean(a.autoExtend),
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Unable to load auction for editing.'));
  }, [id, isEdit]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm((prev) => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleGenerateWithAI = async () => {
    if (!aiPrompt.trim()) {
      setError('Enter a short description of your item first to generate with AI.');
      return;
    }
    setError('');
    setAiNotice('');
    setAiLoading(true);
    try {
      const { data } = await api.post('/ai/generate-listing', {
        prompt: aiPrompt,
        condition: aiCondition,
      });
      const s = data.listing;
      setForm((prev) => ({
        ...prev,
        title: s.title || prev.title,
        description: s.description || prev.description,
        category: s.categoryId || prev.category,
        startingPrice: String(s.startingPrice || prev.startingPrice),
        minimumIncrement: String(s.minimumIncrement || prev.minimumIncrement),
        reservePrice: s.reservePrice ? String(s.reservePrice) : prev.reservePrice,
        termsAndConditions: s.termsAndConditions || prev.termsAndConditions,
      }));
      setAiNotice(
        data.aiPowered
          ? `Generated with ${data.provider.toUpperCase()} (${data.model})! Review and adjust any fields below.`
          : data.notice || 'Auto-filled with smart template suggestion.'
      );
    } catch (err) {
      setError(err.response?.data?.message || 'AI generation failed.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const fd = new FormData();
      fd.append('title', form.title);
      fd.append('description', form.description);
      fd.append('category', form.category);
      fd.append('startingPrice', form.startingPrice);
      fd.append('minimumIncrement', form.minimumIncrement);
      if (form.reservePrice !== '') fd.append('reservePrice', form.reservePrice);
      fd.append('startDate', new Date(form.startDate).toISOString());
      fd.append('endDate', new Date(form.endDate).toISOString());
      fd.append('location', form.location);
      fd.append('termsAndConditions', form.termsAndConditions);
      fd.append('autoExtend', String(form.autoExtend));

      const urls = form.imageUrls
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      if (urls.length > 0) {
        fd.append('imageUrls', JSON.stringify(urls));
      }

      for (const file of files) {
        fd.append('images', file);
      }

      if (isEdit) {
        await api.put(`/auctions/${id}`, fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        navigate(`/auctions/${id}`);
      } else {
        const { data } = await api.post('/auctions', fd, {
          headers: { 'Content-Type': 'multipart/form-data' },
        });
        navigate(`/auctions/${data.auction._id}`);
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save auction.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 820 }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">{isEdit ? 'Edit Auction' : 'Create New Auction'}</h1>
          <p className="section-subtitle">
            List your product for competitive bidding using your unified AuctionHub account.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {aiNotice && <div className="alert alert-info">{aiNotice}</div>}

      {!isEdit && (
        <div
          className="card card-body"
          style={{
            marginBottom: 20,
            background: 'linear-gradient(135deg, #eff6ff, #f8fafc)',
            borderColor: '#bfdbfe',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, marginBottom: 8 }}>
            <Sparkles size={18} color="var(--primary)" />
            <span>AI Listing Assistant</span>
          </div>
          <p style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginBottom: 12 }}>
            Describe your item in one line and let AI draft the title, description, category, and pricing.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <input
              className="form-control"
              style={{ flex: '1 1 280px' }}
              placeholder="e.g., Dell Inspiron 15 i7 16GB RAM 512GB SSD with charger"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
            />
            <select
              className="form-control"
              style={{ width: 150 }}
              value={aiCondition}
              onChange={(e) => setAiCondition(e.target.value)}
            >
              <option value="Like New">Like New</option>
              <option value="Good">Good</option>
              <option value="Fair">Fair</option>
            </select>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleGenerateWithAI}
              disabled={aiLoading}
            >
              <Sparkles size={16} />
              {aiLoading ? 'Generating...' : 'Auto-Fill with AI'}
            </button>
          </div>
        </div>
      )}

      <form className="card card-body" onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Auction Title *</label>
          <input
            name="title"
            className="form-control"
            placeholder="e.g., Dell Inspiron 15 Laptop"
            value={form.title}
            onChange={handleChange}
            required
          />
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Product Category *</label>
            <select
              name="category"
              className="form-control"
              value={form.category}
              onChange={handleChange}
              required
            >
              {categories.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label className="form-label">Product Location *</label>
            <input
              name="location"
              className="form-control"
              placeholder="e.g., Chennai, Tamil Nadu"
              value={form.location}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Product Description *</label>
          <textarea
            name="description"
            className="form-control"
            rows={4}
            placeholder="Provide detailed specifications, condition, accessories included..."
            value={form.description}
            onChange={handleChange}
            required
          />
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Starting Price (₹) *</label>
            <input
              type="number"
              name="startingPrice"
              className="form-control mono"
              min="1"
              value={form.startingPrice}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Minimum Bid Increment (₹) *</label>
            <input
              type="number"
              name="minimumIncrement"
              className="form-control mono"
              min="1"
              value={form.minimumIncrement}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Reserve Price (₹, Optional)</label>
            <input
              type="number"
              name="reservePrice"
              className="form-control mono"
              min="0"
              placeholder="Leave blank or 0 for no reserve"
              value={form.reservePrice}
              onChange={handleChange}
            />
          </div>

          <div className="form-group" style={{ justifyContent: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', marginTop: 18 }}>
              <input
                type="checkbox"
                name="autoExtend"
                checked={form.autoExtend}
                onChange={handleChange}
              />
              <span className="form-label" style={{ marginBottom: 0 }}>
                Enable Anti-Sniping (extend 2 min on last-minute bids)
              </span>
            </label>
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Start Date &amp; Time *</label>
            <input
              type="datetime-local"
              name="startDate"
              className="form-control"
              value={form.startDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">End Date &amp; Time *</label>
            <input
              type="datetime-local"
              name="endDate"
              className="form-control"
              value={form.endDate}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div className="grid-2">
          <div className="form-group">
            <label className="form-label">Upload Product Images (Max 5)</label>
            <input
              type="file"
              className="form-control"
              accept="image/*"
              multiple
              onChange={(e) => setFiles(Array.from(e.target.files || []))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Or Image URLs (comma-separated)</label>
            <input
              name="imageUrls"
              className="form-control"
              placeholder="https://example.com/photo.jpg"
              value={form.imageUrls}
              onChange={handleChange}
            />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Terms and Conditions</label>
          <textarea
            name="termsAndConditions"
            className="form-control"
            rows={2}
            value={form.termsAndConditions}
            onChange={handleChange}
          />
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
          <button type="button" className="btn btn-secondary" onClick={() => navigate(-1)}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {isEdit ? <Save size={17} /> : <PlusCircle size={17} />}
            {submitting ? 'Publishing...' : isEdit ? 'Save Changes' : 'Publish Auction'}
          </button>
        </div>
      </form>
    </div>
  );
}
