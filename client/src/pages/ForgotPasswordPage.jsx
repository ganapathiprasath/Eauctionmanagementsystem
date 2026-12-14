import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function ForgotPasswordPage() {
  const [step, setStep] = useState(1);
  const [email, setEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [demoCode, setDemoCode] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleRequestCode = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/auth/forgot-password', { email });
      setMessage(data.message);
      if (data.demoResetCode) {
        setDemoCode(data.demoResetCode);
      }
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to process request.');
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');
    try {
      const { data } = await api.post('/auth/reset-password', { email, resetCode, newPassword });
      setMessage(data.message);
      setStep(3);
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed.');
    }
  };

  return (
    <div className="container page-wrapper" style={{ maxWidth: 460 }}>
      <div className="card card-body" style={{ padding: 28 }}>
        <h1 style={{ fontSize: '1.45rem', fontWeight: 800, marginBottom: 6 }}>Reset Password</h1>
        <p style={{ color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: 18 }}>
          Recover access to your AuctionHub account.
        </p>

        {error && <div className="alert alert-error">{error}</div>}
        {message && <div className="alert alert-success">{message}</div>}

        {demoCode && step === 2 && (
          <div className="alert alert-info">
            Demo Reset Code: <strong className="mono">{demoCode}</strong>
          </div>
        )}

        {step === 1 && (
          <form onSubmit={handleRequestCode}>
            <div className="form-group">
              <label className="form-label">Registered Email</label>
              <input
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Send Reset Code
            </button>
          </form>
        )}

        {step === 2 && (
          <form onSubmit={handleReset}>
            <div className="form-group">
              <label className="form-label">6-Digit Reset Code</label>
              <input
                className="form-control mono"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">New Password</label>
              <input
                type="password"
                className="form-control"
                minLength={6}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%' }}>
              Reset Password
            </button>
          </form>
        )}

        {step === 3 && (
          <Link to="/login" className="btn btn-primary" style={{ width: '100%' }}>
            Go to Login
          </Link>
        )}
      </div>
    </div>
  );
}
