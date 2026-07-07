import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import './Dashboard.css';

function ReadinessGauge({ value }) {
  const [animatedValue, setAnimatedValue] = useState(0);
  const radius = 80;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const timer = setTimeout(() => setAnimatedValue(value), 100);
    return () => clearTimeout(timer);
  }, [value]);

  const offset = circumference - (animatedValue / 100) * circumference;

  return (
    <div className="readiness-gauge">
      <svg width="200" height="200" viewBox="0 0 200 200">
        <circle cx="100" cy="100" r={radius} className="gauge-track" />
        <circle
          cx="100" cy="100" r={radius}
          className="gauge-fill"
          style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
        />
      </svg>
      <div className="gauge-center">
        <span className="gauge-number">{animatedValue}</span>
        <span className="gauge-percent">%</span>
      </div>
    </div>
  );
}

function getReadinessStatus(value) {
  if (value >= 75) return { label: 'OPTIMAL', color: '#4ADE80' };
  if (value >= 50) return { label: 'STABLE', color: '#C9A227' };
  return { label: 'ATTENTION REQUIRED', color: '#FF6B6B' };
}

function HudPanel({ moduleTag, title, children }) {
  return (
    <div className="hud-panel">
      <span className="hud-corner tl"></span>
      <span className="hud-corner tr"></span>
      <span className="hud-corner bl"></span>
      <span className="hud-corner br"></span>
      <div className="hud-panel-header">
        <span className="hud-module-tag">{moduleTag}</span>
        <span className="hud-live-dot"></span>
      </div>
      <div className="hud-panel-title">{title}</div>
      {children}
    </div>
  );
}

function Dashboard() {
  const { user, logout } = useAuth();
  const [workouts, setWorkouts] = useState([]);
  const [nutrition, setNutrition] = useState(null);
  const [weakTopics, setWeakTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [time, setTime] = useState(new Date());

  // Live clock - ticks every second
  useEffect(() => {
    const interval = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    async function fetchDashboardData() {
      const today = new Date().toISOString().split('T')[0];
      try {
        const [workoutsRes, nutritionRes, analyticsRes] = await Promise.all([
          api.get('/workouts'),
          api.get(`/meals?date=${today}`),
          api.get('/quiz/analytics'),
        ]);
        setWorkouts(workoutsRes.data.data.slice(0, 3));
        setNutrition(nutritionRes.data.data.totals);
        setWeakTopics(analyticsRes.data.data.slice(0, 3));
      } catch (err) {
        console.error('Dashboard fetch error:', err);
      } finally {
        setLoading(false);
      }
    }
    fetchDashboardData();
  }, []);

  // Simple composite readiness score - each factor contributes equally for now
  const fitnessScore = workouts.length > 0 ? 100 : 0;
  const nutritionScore = nutrition && nutrition.total_calories > 0 ? 100 : 0;
  const avgAccuracy = weakTopics.length > 0
    ? Math.round(weakTopics.reduce((sum, t) => sum + parseFloat(t.accuracy_percent), 0) / weakTopics.length)
    : 50;
  const readinessScore = loading ? 0 : Math.round((fitnessScore + nutritionScore + avgAccuracy) / 3);
  const readinessStatus = getReadinessStatus(readinessScore);

  return (
    <div className="kdash-wrapper">
      <div className="hud-scanline"></div>

      <div className="kdash-topbar">
        <div className="kdash-brand-group">
          <span className="kdash-topbar-brand">KAVACH</span>
          <span className="kdash-online-dot"></span>
          <span className="kdash-online-label">SYSTEM ONLINE</span>
        </div>
        <div className="kdash-topbar-right">
          <span className="kdash-clock">{time.toLocaleTimeString()}</span>
          <span className="kdash-operator-info">
            OPERATOR: <b>{user?.name?.toUpperCase()}</b><br />
            CLEARANCE: {user?.role?.toUpperCase()}
          </span>
          <button className="hud-logout-btn" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="kdash-content">
        {loading ? (
          <div className="kdash-loading">ESTABLISHING UPLINK...</div>
        ) : (
          <>
            <div className="kdash-hero">
              <div className="kdash-hero-text">
                <h1 className="kdash-greeting">Welcome back, {user?.name?.split(' ')[0]}</h1>
                <p className="kdash-subgreeting">MISSION STATUS — {new Date().toDateString().toUpperCase()}</p>
              </div>
              <div>
                <ReadinessGauge value={readinessScore} />
                <div className="readiness-status-label" style={{ color: readinessStatus.color }}>
                  {readinessStatus.label}
                </div>
              </div>
            </div>

            <div className="kdash-grid">
              <HudPanel moduleTag="MOD-01 // FITNESS" title="Recent Workouts">
                {workouts.length > 0 ? (
                  workouts.map((w) => (
                    <div className="hud-list-item" key={w.id}>
                      <span>{w.session_type || 'Workout'}</span>
                      <span>{new Date(w.date).toLocaleDateString()}</span>
                    </div>
                  ))
                ) : (
                  <p className="hud-empty-state">No workouts logged yet.</p>
                )}
                <a href="/fitness" className="hud-action-btn">Log a Workout</a>
              </HudPanel>

              <HudPanel moduleTag="MOD-02 // NUTRITION" title="Today's Nutrition">
                {nutrition ? (
                  <>
                    <div className="hud-stat-row"><span>Calories</span><span className="hud-stat-value">{nutrition.total_calories}</span></div>
                    <div className="hud-stat-row"><span>Protein</span><span className="hud-stat-value">{nutrition.total_protein}g</span></div>
                  </>
                ) : (
                  <p className="hud-empty-state">No meals logged today yet.</p>
                )}
                <a href="/nutrition" className="hud-action-btn">Log a Meal</a>
              </HudPanel>

              <HudPanel moduleTag="MOD-03 // INTEL" title="Weakest Topics">
                {weakTopics.length > 0 ? (
                  weakTopics.map((t, i) => (
                    <div className="hud-weak-topic" key={i}>
                      <span>{t.subject} — {t.topic}</span>
                      <span className={`hud-accuracy-badge ${t.accuracy_percent < 50 ? 'hud-accuracy-low' : 'hud-accuracy-high'}`}>
                        {t.accuracy_percent}%
                      </span>
                    </div>
                  ))
                ) : (
                  <p className="hud-empty-state">No quiz attempts yet.</p>
                )}
                <a href="/quiz" className="hud-action-btn">Practice Now</a>
              </HudPanel>

              <HudPanel moduleTag="MOD-04 // AI COMMAND" title="AI Study Assistant">
                <p className="hud-empty-state" style={{ fontStyle: 'normal', marginBottom: '4px' }}>
                  Get a personalized study plan or ask a doubt.
                </p>
                <a href="/ai-tutor" className="hud-action-btn">Open AI Tutor</a>
              </HudPanel>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default Dashboard;