import { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import './Dashboard.css';
import './AiTutor.css';

function AiTutor() {
  const { user, logout } = useAuth();
  const [activeTab, setActiveTab] = useState('chat'); // chat | plan
  const [messages, setMessages] = useState([]);
  const [inputText, setInputText] = useState('');
  const [sending, setSending] = useState(false);
  const chatEndRef = useRef(null);

  const [examDate, setExamDate] = useState('');
  const [generatingPlan, setGeneratingPlan] = useState(false);
  const [studyPlan, setStudyPlan] = useState(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const userMsg = inputText;
    setMessages((prev) => [...prev, { role: 'user', text: userMsg }]);
    setInputText('');
    setSending(true);

    try {
      const res = await api.post('/ai/ask', { message: userMsg });
      setMessages((prev) => [...prev, { role: 'ai', text: res.data.data.response }]);
    } catch (err) {
      setMessages((prev) => [...prev, { role: 'ai', text: 'Connection error. Please try again.' }]);
    } finally {
      setSending(false);
    }
  };

  const generatePlan = async (e) => {
    e.preventDefault();
    setGeneratingPlan(true);
    setStudyPlan(null);

    try {
      const res = await api.post('/ai/study-plan', { target_exam_date: examDate || null });
      setStudyPlan(res.data.data);
    } catch (err) {
      setStudyPlan({ study_plan: 'Failed to generate plan. Please try again.', based_on_weak_topics: [] });
    } finally {
      setGeneratingPlan(false);
    }
  };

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
          <span className="kdash-operator-info">OPERATOR: <b>{user?.name?.toUpperCase()}</b></span>
          <button className="hud-logout-btn" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="ai-content">
        <div className="ai-header-row">
          <div>
            <h1 className="kdash-greeting" style={{ fontSize: '24px' }}>MOD-04 // AI COMMAND</h1>
            <p className="kdash-subgreeting">TACTICAL ADVISORY SYSTEM</p>
          </div>
          <a href="/dashboard" className="fit-back-link">← BACK TO DASHBOARD</a>
        </div>

        <div className="ai-tabs">
          <div className={`ai-tab ${activeTab === 'chat' ? 'active' : ''}`} onClick={() => setActiveTab('chat')}>Ask a Doubt</div>
          <div className={`ai-tab ${activeTab === 'plan' ? 'active' : ''}`} onClick={() => setActiveTab('plan')}>Generate Study Plan</div>
        </div>

        {activeTab === 'chat' && (
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Tutor Uplink</div>

            <div className="ai-chat-window">
              {messages.length === 0 && (
                <div className="ai-empty-chat">NO ACTIVE TRANSMISSION<br />ASK YOUR FIRST QUESTION BELOW</div>
              )}
              {messages.map((m, i) => (
                <div className={`ai-msg-row ${m.role}`} key={i}>
                  <span className="ai-msg-tag">{m.role === 'user' ? 'YOU' : 'AI TUTOR'}</span>
                  <div className="ai-msg-bubble">{m.text}</div>
                </div>
              ))}
              {sending && (
                <div className="ai-msg-row ai">
                  <span className="ai-msg-tag">AI TUTOR</span>
                  <div className="ai-msg-bubble ai-typing-indicator">
                    <span className="ai-typing-dot"></span>
                    <span className="ai-typing-dot"></span>
                    <span className="ai-typing-dot"></span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef}></div>
            </div>

            <form className="ai-input-row" onSubmit={sendMessage}>
              <input
                type="text"
                className="ai-chat-input"
                placeholder="Ask anything about your CDS prep..."
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
              />
              <button type="submit" className="ai-send-btn" disabled={sending}>SEND</button>
            </form>
          </div>
        )}

        {activeTab === 'plan' && (
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Mission Brief Generator</div>

            <div className="ai-plan-generate-box">
              <p className="hud-empty-state" style={{ fontStyle: 'normal' }}>
                Generate a personalized study plan based on your real quiz performance.
              </p>
              <form onSubmit={generatePlan} className="ai-plan-date-field">
                <label className="fit-label">Target Exam Date (optional)</label>
                <input type="date" className="fit-input" value={examDate} onChange={(e) => setExamDate(e.target.value)} />
              </form>
              <button className="ai-send-btn" onClick={generatePlan} disabled={generatingPlan} style={{ marginTop: '16px' }}>
                {generatingPlan ? 'GENERATING...' : 'GENERATE PLAN'}
              </button>

              {studyPlan && (
                <>
                  <div className="ai-plan-output">{studyPlan.study_plan}</div>
                  {studyPlan.based_on_weak_topics?.length > 0 && (
                    <div className="ai-plan-based-on">
                      <div className="ai-plan-based-on-title">BASED ON THESE WEAK TOPICS:</div>
                      {studyPlan.based_on_weak_topics.map((t, i) => (
                        <div key={i} className="quiz-analytics-row" style={{ borderBottom: 'none', padding: '4px 0' }}>
                          <span>{t.subject} — {t.topic}</span>
                          <span style={{ color: 'var(--cyan)', fontFamily: "'IBM Plex Mono', monospace" }}>{t.accuracy_percent}%</span>
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AiTutor;