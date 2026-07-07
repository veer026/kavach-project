import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import './Dashboard.css';
import './Quiz.css';

function Quiz() {
  const { user, logout } = useAuth();
  const [view, setView] = useState('subjects'); // subjects | topics | quiz | summary
  const [subjects, setSubjects] = useState([]);
  const [topics, setTopics] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [analytics, setAnalytics] = useState([]);

  const [selectedSubject, setSelectedSubject] = useState(null);
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [answerResult, setAnswerResult] = useState(null);
  const [sessionScore, setSessionScore] = useState({ correct: 0, total: 0 });

  useEffect(() => {
    async function fetchInitial() {
      const [subRes, analyticsRes] = await Promise.all([
        api.get('/subjects'),
        api.get('/quiz/analytics'),
      ]);
      setSubjects(subRes.data.data);
      setAnalytics(analyticsRes.data.data);
    }
    fetchInitial();
  }, []);

  const openSubject = async (subject) => {
    setSelectedSubject(subject);
    const res = await api.get(`/subjects/${subject.id}/topics`);
    setTopics(res.data.data);
    setView('topics');
  };

  const openTopic = async (topic) => {
    setSelectedTopic(topic);
    const res = await api.get(`/topics/${topic.id}/questions`);
    setQuestions(res.data.data);
    setCurrentIndex(0);
    setSelectedOption(null);
    setAnswerResult(null);
    setSessionScore({ correct: 0, total: 0 });
    setView('quiz');
  };

  const selectOption = async (option) => {
    if (answerResult) return; // already answered this question
    setSelectedOption(option);

    const currentQuestion = questions[currentIndex];
    const res = await api.post('/quiz/attempt', {
      question_id: currentQuestion.id,
      selected_option: option,
    });
    const result = res.data.data;
    setAnswerResult(result);
    setSessionScore((prev) => ({
      correct: prev.correct + (result.is_correct ? 1 : 0),
      total: prev.total + 1,
    }));
  };

  const nextQuestion = () => {
    if (currentIndex + 1 < questions.length) {
      setCurrentIndex(currentIndex + 1);
      setSelectedOption(null);
      setAnswerResult(null);
    } else {
      // refresh analytics before showing summary
      api.get('/quiz/analytics').then((res) => setAnalytics(res.data.data));
      setView('summary');
    }
  };

  const getOptionClass = (letter) => {
    if (!answerResult) return selectedOption === letter ? 'selected' : '';
    if (letter === answerResult.correct_option) return 'correct';
    if (letter === selectedOption && !answerResult.is_correct) return 'incorrect';
    return 'disabled';
  };

  const getBarClass = (pct) => {
    if (pct < 50) return 'low';
    if (pct < 80) return 'mid';
    return 'high';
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

      <div className="quiz-content">
        <div className="quiz-header-row">
          <div>
            <h1 className="kdash-greeting" style={{ fontSize: '24px' }}>MOD-03 // TRAINING SIMULATION</h1>
            <p className="kdash-subgreeting">CDS PREP MODULE</p>
          </div>
          <a href="/dashboard" className="fit-back-link">← BACK TO DASHBOARD</a>
        </div>

        {view !== 'subjects' && (
          <div className="quiz-breadcrumb">
            <span onClick={() => setView('subjects')}>SUBJECTS</span>
            {selectedSubject && <> / <span onClick={() => setView('topics')}>{selectedSubject.name.toUpperCase()}</span></>}
            {selectedTopic && view === 'quiz' && <> / {selectedTopic.name.toUpperCase()}</>}
          </div>
        )}

        {/* SUBJECT SELECT */}
        {view === 'subjects' && (
          <div className="quiz-subject-grid">
            {subjects.map((s) => (
              <div className="quiz-select-card" key={s.id} onClick={() => openSubject(s)}>
                <div className="quiz-select-card-title">{s.name}</div>
                <div className="quiz-select-card-sub">SELECT TO VIEW TOPICS</div>
              </div>
            ))}
          </div>
        )}

        {/* TOPIC SELECT */}
        {view === 'topics' && (
          <div className="quiz-topic-grid">
            {topics.map((t) => (
              <div className="quiz-select-card" key={t.id} onClick={() => openTopic(t)}>
                <div className="quiz-select-card-title">{t.name}</div>
                <div className="quiz-select-card-sub">BEGIN TRAINING</div>
              </div>
            ))}
          </div>
        )}

        {/* QUIZ QUESTIONS */}
        {view === 'quiz' && questions.length > 0 && (
          <div className="hud-panel quiz-question-box">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>

            <div className="quiz-progress-label">
              QUESTION {currentIndex + 1} OF {questions.length} — SCORE: {sessionScore.correct}/{sessionScore.total}
            </div>

            <div className="quiz-question-text">{questions[currentIndex].question_text}</div>

            {['A', 'B', 'C', 'D'].map((letter) => (
              <div
                key={letter}
                className={`quiz-option ${getOptionClass(letter)} ${answerResult ? 'disabled' : ''}`}
                onClick={() => selectOption(letter)}
              >
                <span className="quiz-option-letter">{letter}</span>
                <span>{questions[currentIndex][`option_${letter.toLowerCase()}`]}</span>
              </div>
            ))}

            {answerResult && (
              <>
                <div className="quiz-explanation-box">
                  <b>{answerResult.is_correct ? 'CORRECT.' : 'INCORRECT.'}</b> {answerResult.explanation}
                </div>
                <button className="quiz-next-btn" onClick={nextQuestion}>
                  {currentIndex + 1 < questions.length ? 'NEXT QUESTION →' : 'FINISH SESSION'}
                </button>
              </>
            )}
          </div>
        )}

        {/* SESSION SUMMARY */}
        {view === 'summary' && (
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Session Complete</div>
            <div className="quiz-summary-score">
              <div className="quiz-summary-number">{sessionScore.correct}/{sessionScore.total}</div>
              <p className="hud-empty-state" style={{ fontStyle: 'normal', marginTop: '8px' }}>Questions answered correctly</p>
            </div>
            <button className="quiz-next-btn" onClick={() => setView('subjects')}>TRAIN ANOTHER TOPIC</button>
          </div>
        )}

        {/* ANALYTICS PANEL - always visible below, except during active quiz */}
        {view !== 'quiz' && analytics.length > 0 && (
          <div className="hud-panel" style={{ marginTop: '24px' }}>
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Performance Analytics — All Topics</div>
            {analytics.map((a, i) => {
              const pct = parseFloat(a.accuracy_percent);
              return (
                <div className="quiz-analytics-row" key={i}>
                  <span style={{ minWidth: '160px', color: '#C4D3D6' }}>{a.subject} — {a.topic}</span>
                  <div className="quiz-bar-track">
                    <div className={`quiz-bar-fill ${getBarClass(pct)}`} style={{ width: `${pct}%` }}></div>
                  </div>
                  <span style={{ fontFamily: "'IBM Plex Mono', monospace", color: 'var(--cyan)', minWidth: '50px', textAlign: 'right' }}>
                    {a.accuracy_percent}%
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default Quiz;