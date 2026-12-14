import { useState } from 'react';
import { Save, KeyRound, Star } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDateTime } from '../utils/format';

export default function ProfilePage() {
  const { user, setUser } = useAuth();

  const [form, setForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    location: user?.location || '',
    bio: user?.bio || '',
  });
  const [avatarFile, setAvatarFile] = useState(null);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const handleProfileSave = async (e) => {
    e.preventDefault();
    setProfileMsg('');
    setProfileErr('');
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('phone', form.phone);
      fd.append('location', form.location);
      fd.append('bio', form.bio);
      if (avatarFile) fd.append('profilePicture', avatarFile);

      const { data } = await api.put('/auth/profile', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setUser(data.user);
      setProfileMsg('Profile updated successfully.');
    } catch (err) {
      setProfileErr(err.response?.data?.message || 'Failed to update profile.');
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwMsg('');
    setPwErr('');
    try {
      const { data } = await api.put('/auth/change-password', pwForm);
      setPwMsg(data.message);
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err) {
      setPwErr(err.response?.data?.message || 'Failed to change password.');
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 900 }}>
      <div className="section-header">
        <div>
          <h1 className="section-title">My Profile</h1>
          <p className="section-subtitle">
            Unified Account • Registered {formatDateTime(user?.createdAt)}
          </p>
        </div>
        <div className="card card-body" style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Star size={16} color="#f59e0b" fill="#f59e0b" />
          <strong>{user?.ratingCount > 0 ? user.ratingAvg : 'No ratings yet'}</strong>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            ({user?.ratingCount || 0} reviews)
          </span>
        </div>
      </div>

      <div className="grid-2">
        <form className="card card-body" onSubmit={handleProfileSave}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Account Details</h2>
          {profileMsg && <div className="alert alert-success">{profileMsg}</div>}
          {profileErr && <div className="alert alert-error">{profileErr}</div>}

          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="form-control"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Email Address</label>
            <input className="form-control" value={user?.email || ''} disabled />
          </div>

          <div className="form-group">
            <label className="form-label">Phone Number</label>
            <input
              className="form-control"
              value={form.phone}
              onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Location</label>
            <input
              className="form-control"
              value={form.location}
              onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Bio</label>
            <textarea
              className="form-control"
              rows={3}
              value={form.bio}
              onChange={(e) => setForm((p) => ({ ...p, bio: e.target.value }))}
            />
          </div>

          <div className="form-group">
            <label className="form-label">Profile Picture</label>
            <input
              type="file"
              className="form-control"
              accept="image/*"
              onChange={(e) => setAvatarFile(e.target.files?.[0] || null)}
            />
          </div>

          <button type="submit" className="btn btn-primary">
            <Save size={16} />
            Update Profile
          </button>
        </form>

        <form className="card card-body" onSubmit={handlePasswordChange} style={{ alignSelf: 'start' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, marginBottom: 14 }}>Security &amp; Password</h2>
          {pwMsg && <div className="alert alert-success">{pwMsg}</div>}
          {pwErr && <div className="alert alert-error">{pwErr}</div>}

          <div className="form-group">
            <label className="form-label">Current Password</label>
            <input
              type="password"
              className="form-control"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, currentPassword: e.target.value }))}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">New Password</label>
            <input
              type="password"
              className="form-control"
              minLength={6}
              value={pwForm.newPassword}
              onChange={(e) => setPwForm((p) => ({ ...p, newPassword: e.target.value }))}
              required
            />
          </div>

          <button type="submit" className="btn btn-secondary">
            <KeyRound size={16} />
            Change Password
          </button>
        </form>
      </div>
    </div>
  );
}
