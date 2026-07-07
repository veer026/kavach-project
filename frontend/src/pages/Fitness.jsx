import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import './Dashboard.css';
import './Fitness.css';

function Fitness() {
  const { user, logout } = useAuth();
  const [exercises, setExercises] = useState([]);
  const [workouts, setWorkouts] = useState([]);
  const [selectedWorkout, setSelectedWorkout] = useState(null);
  const [loadingList, setLoadingList] = useState(true);

  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [sessionType, setSessionType] = useState('');
  const [notes, setNotes] = useState('');
  const [sets, setSets] = useState([{ exercise_id: '', reps: '', weight_kg: '', duration_seconds: '', distance_km: '' }]);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    async function fetchInitial() {
      try {
        const [exRes, workoutsRes] = await Promise.all([
          api.get('/exercises'),
          api.get('/workouts'),
        ]);
        setExercises(exRes.data.data);
        setWorkouts(workoutsRes.data.data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingList(false);
      }
    }
    fetchInitial();
  }, []);

  const getExerciseCategory = (exerciseId) => {
    const ex = exercises.find((e) => e.id === parseInt(exerciseId));
    return ex ? ex.category : null;
  };

  const updateSet = (index, field, value) => {
    const newSets = [...sets];
    newSets[index][field] = value;
    setSets(newSets);
  };

  const addSetRow = () => {
    setSets([...sets, { exercise_id: '', reps: '', weight_kg: '', duration_seconds: '', distance_km: '' }]);
  };

  const removeSetRow = (index) => {
    setSets(sets.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);

    const cleanedSets = sets
      .filter((s) => s.exercise_id)
      .map((s) => ({
        exercise_id: parseInt(s.exercise_id),
        reps: s.reps ? parseInt(s.reps) : null,
        weight_kg: s.weight_kg ? parseFloat(s.weight_kg) : null,
        duration_seconds: s.duration_seconds ? parseInt(s.duration_seconds) : null,
        distance_km: s.distance_km ? parseFloat(s.distance_km) : null,
      }));

    if (cleanedSets.length === 0) {
      setStatusMsg({ type: 'error', text: 'ERROR: Select at least one exercise' });
      setSubmitting(false);
      return;
    }

    try {
      await api.post('/workouts', { date, session_type: sessionType, notes, sets: cleanedSets });
      setStatusMsg({ type: 'success', text: 'MISSION LOGGED SUCCESSFULLY' });
      setSessionType('');
      setNotes('');
      setSets([{ exercise_id: '', reps: '', weight_kg: '', duration_seconds: '', distance_km: '' }]);

      const workoutsRes = await api.get('/workouts');
      setWorkouts(workoutsRes.data.data);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.response?.data?.error || 'FAILED TO LOG WORKOUT' });
    } finally {
      setSubmitting(false);
    }
  };

  const openWorkoutDetail = async (id) => {
    try {
      const res = await api.get(`/workouts/${id}`);
      setSelectedWorkout(res.data.data);
    } catch (err) {
      console.error(err);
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
          <span className="kdash-operator-info">
            OPERATOR: <b>{user?.name?.toUpperCase()}</b>
          </span>
          <button className="hud-logout-btn" onClick={logout}>Logout</button>
        </div>
      </div>

      <div className="fit-content">
        <div className="fit-header-row">
          <div>
            <h1 className="kdash-greeting" style={{ fontSize: '24px' }}>MOD-01 // FITNESS LOG</h1>
            <p className="kdash-subgreeting">FILE A MISSION REPORT</p>
          </div>
          <a href="/dashboard" className="fit-back-link">← BACK TO DASHBOARD</a>
        </div>

        <div className="fit-layout">
          {/* LOG NEW WORKOUT FORM */}
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">New Workout Entry</div>

            <form onSubmit={handleSubmit}>
              <div className="fit-field">
                <label className="fit-label">Date</label>
                <input type="date" className="fit-input" value={date} onChange={(e) => setDate(e.target.value)} required />
              </div>

              <div className="fit-field">
                <label className="fit-label">Session Type</label>
                <input type="text" className="fit-input" placeholder="e.g. Chest Day, Morning Run" value={sessionType} onChange={(e) => setSessionType(e.target.value)} />
              </div>

              {sets.map((set, index) => {
                const category = getExerciseCategory(set.exercise_id);
                return (
                  <div className="fit-set-row" key={index}>
                    <span className="fit-set-number">SET {index + 1}</span>

                    <select className="fit-select" value={set.exercise_id} onChange={(e) => updateSet(index, 'exercise_id', e.target.value)} required>
                      <option value="">Select exercise</option>
                      {exercises.map((ex) => (
                        <option key={ex.id} value={ex.id}>{ex.name}</option>
                      ))}
                    </select>

                    {category === 'cardio' ? (
                      <>
                        <input type="number" className="fit-input" placeholder="Duration (sec)" value={set.duration_seconds} onChange={(e) => updateSet(index, 'duration_seconds', e.target.value)} />
                        <input type="number" className="fit-input" placeholder="Distance (km)" step="0.1" value={set.distance_km} onChange={(e) => updateSet(index, 'distance_km', e.target.value)} />
                      </>
                    ) : (
                      <>
                        <input type="number" className="fit-input" placeholder="Reps" value={set.reps} onChange={(e) => updateSet(index, 'reps', e.target.value)} />
                        <input type="number" className="fit-input" placeholder="Weight (kg)" step="0.5" value={set.weight_kg} onChange={(e) => updateSet(index, 'weight_kg', e.target.value)} />
                      </>
                    )}

                    {sets.length > 1 && (
                      <button type="button" className="fit-remove-set" onClick={() => removeSetRow(index)}>×</button>
                    )}
                  </div>
                );
              })}

              <button type="button" className="fit-add-set-btn" onClick={addSetRow}>+ ADD ANOTHER SET</button>

              <div className="fit-field">
                <label className="fit-label">Notes</label>
                <textarea className="fit-textarea" rows="2" value={notes} onChange={(e) => setNotes(e.target.value)}></textarea>
              </div>

              <button type="submit" className="fit-submit-btn" disabled={submitting}>
                {submitting ? 'LOGGING...' : 'SUBMIT REPORT'}
              </button>

              {statusMsg && (
                <p className={`fit-status-msg ${statusMsg.type === 'success' ? 'fit-status-success' : 'fit-status-error'}`}>
                  {statusMsg.text}
                </p>
              )}
            </form>
          </div>

          {/* WORKOUT HISTORY + DETAIL */}
          <div>
            <div className="hud-panel" style={{ marginBottom: '20px' }}>
              <span className="hud-corner tl"></span>
              <span className="hud-corner tr"></span>
              <span className="hud-corner bl"></span>
              <span className="hud-corner br"></span>
              <div className="hud-panel-title">Mission Archive</div>

              {loadingList ? (
                <p className="hud-empty-state">Loading archive...</p>
              ) : workouts.length === 0 ? (
                <p className="hud-empty-state">No missions logged yet.</p>
              ) : (
                workouts.map((w) => (
                  <div
                    key={w.id}
                    className={`fit-log-item ${selectedWorkout?.id === w.id ? 'active' : ''}`}
                    onClick={() => openWorkoutDetail(w.id)}
                  >
                    <div className="fit-log-item-top">
                      <span>{w.session_type || 'Workout'}</span>
                      <span className="fit-log-item-date">{new Date(w.date).toLocaleDateString()}</span>
                    </div>
                    {w.notes && <div className="fit-log-item-notes">"{w.notes}"</div>}
                  </div>
                ))
              )}
            </div>

            {selectedWorkout && (
              <div className="hud-panel">
                <span className="hud-corner tl"></span>
                <span className="hud-corner tr"></span>
                <span className="hud-corner bl"></span>
                <span className="hud-corner br"></span>
                <div className="hud-panel-title">Report Detail — {selectedWorkout.session_type}</div>

                {selectedWorkout.sets.map((s) => (
                  <div className="fit-detail-set" key={s.id}>
                    <span className="fit-detail-set-name">{s.exercise_name}</span>
                    <span>
                      {s.category === 'cardio'
                        ? `${s.duration_seconds || '-'}s / ${s.distance_km || '-'}km`
                        : `${s.reps || '-'} reps @ ${s.weight_kg || '-'}kg`}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Fitness;