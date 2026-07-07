import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api/axios';
import './Login.css';

function Signup() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('standby');

  const navigate = useNavigate();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setStatus('verifying');

    try {
      await api.post('/signup', { name, email, password });
      setStatus('cleared');
      setTimeout(() => navigate('/login'), 800);
    } catch (err) {
      setStatus('denied');
      setError(err.response?.data?.error || 'Signup failed. Please try again.');
    }
  };

  const statusText = {
    standby: 'STANDBY',
    verifying: 'CREATING ACCOUNT...',
    denied: 'REQUEST FAILED',
    cleared: 'ACCOUNT CREATED',
  };

  return (
    <div className="kavach-login-wrapper">
      <div className="kavach-brand-panel">
        <div className="kavach-eyebrow">SECURE ACCESS PORTAL</div>
        <h1 className="kavach-wordmark">KAVACH</h1>
        <div className="kavach-divider-line"></div>
        <p className="kavach-tagline">
          Prepare with discipline. Track your fitness, your prep, and your progress — one mission at a time.
        </p>
      </div>

      <div className="kavach-form-panel">
        <div className="kavach-form-box">
          <h2 className="kavach-form-title">Request Access</h2>
          <p className="kavach-form-subtitle">CREATE YOUR ACCOUNT TO BEGIN</p>

          <form onSubmit={handleSubmit}>
            <div className="kavach-field">
              <label className="kavach-label">Name</label>
              <input
                type="text"
                className="kavach-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>

            <div className="kavach-field">
              <label className="kavach-label">Email</label>
              <input
                type="email"
                className="kavach-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>

            <div className="kavach-field">
              <label className="kavach-label">Password</label>
              <input
                type="password"
                className="kavach-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>

            <button type="submit" className="kavach-submit-btn" disabled={status === 'verifying'}>
              {status === 'verifying' ? 'Creating...' : 'Create Account'}
            </button>

            <div className="kavach-status-line">
              <span className={`kavach-status-dot ${status}`}></span>
              <span>{statusText[status]}</span>
            </div>

            {error && <p style={{ color: '#B5453D', fontSize: '13px', marginTop: '10px' }}>{error}</p>}
          </form>

          <p className="kavach-footer-link">
            Already have access? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default Signup;