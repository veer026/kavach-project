import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import './Dashboard.css';
import './Nutrition.css';

function Nutrition() {
  const { user, logout } = useAuth();
  const [foods, setFoods] = useState([]);
  const [meals, setMeals] = useState([]);
  const [totals, setTotals] = useState({ total_calories: 0, total_protein: 0 });
  const [loadingMeals, setLoadingMeals] = useState(true);

  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [foodId, setFoodId] = useState('');
  const [mealType, setMealType] = useState('breakfast');
  const [quantity, setQuantity] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    async function fetchFoods() {
      try {
        const res = await api.get('/foods');
        setFoods(res.data.data);
      } catch (err) {
        console.error(err);
      }
    }
    fetchFoods();
  }, []);

  useEffect(() => {
    fetchMealsForDate(selectedDate);
  }, [selectedDate]);

  const fetchMealsForDate = async (date) => {
    setLoadingMeals(true);
    try {
      const res = await api.get(`/meals?date=${date}`);
      setMeals(res.data.data.meals);
      setTotals(res.data.data.totals);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingMeals(false);
    }
  };

  const changeDate = (deltaDays) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + deltaDays);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  const selectedFood = foods.find((f) => f.id === parseInt(foodId));
  const previewCalories = selectedFood && quantity ? Math.round((selectedFood.calories_per_100g * quantity) / 100) : null;
  const previewProtein = selectedFood && quantity ? Math.round((selectedFood.protein_per_100g * quantity) / 100 * 10) / 10 : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setStatusMsg(null);

    try {
      await api.post('/meals', {
        food_id: parseInt(foodId),
        meal_type: mealType,
        quantity_grams: parseFloat(quantity),
        date: selectedDate,
      });
      setStatusMsg({ type: 'success', text: 'MEAL LOGGED SUCCESSFULLY' });
      setFoodId('');
      setQuantity('');
      fetchMealsForDate(selectedDate);
    } catch (err) {
      setStatusMsg({ type: 'error', text: err.response?.data?.error || 'FAILED TO LOG MEAL' });
    } finally {
      setSubmitting(false);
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

      <div className="nut-content">
        <div className="nut-header-row">
          <div>
            <h1 className="kdash-greeting" style={{ fontSize: '24px' }}>MOD-02 // NUTRITION LOG</h1>
            <p className="kdash-subgreeting">FUEL SUPPLY TRACKING</p>
          </div>
          <a href="/dashboard" className="fit-back-link">← BACK TO DASHBOARD</a>
        </div>

        <div className="nut-layout">
          {/* LOG MEAL FORM */}
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Log New Meal</div>

            <form onSubmit={handleSubmit}>
              <div className="nut-field">
                <label className="fit-label">Meal Type</label>
                <select className="fit-select" value={mealType} onChange={(e) => setMealType(e.target.value)}>
                  <option value="breakfast">Breakfast</option>
                  <option value="lunch">Lunch</option>
                  <option value="dinner">Dinner</option>
                  <option value="snack">Snack</option>
                </select>
              </div>

              <div className="nut-field">
                <label className="fit-label">Food Item</label>
                <select className="fit-select" value={foodId} onChange={(e) => setFoodId(e.target.value)} required>
                  <option value="">Select food</option>
                  {foods.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div className="nut-field">
                <label className="fit-label">Quantity (grams)</label>
                <input type="number" className="fit-input" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
              </div>

              {previewCalories !== null && (
                <div className="nut-preview-box">
                  This portion ≈ <b>{previewCalories} kcal</b> / <b>{previewProtein}g protein</b>
                </div>
              )}

              <button type="submit" className="nut-submit-btn" disabled={submitting}>
                {submitting ? 'LOGGING...' : 'LOG MEAL'}
              </button>

              {statusMsg && (
                <p className={`nut-status-msg ${statusMsg.type === 'success' ? 'nut-status-success' : 'nut-status-error'}`}>
                  {statusMsg.text}
                </p>
              )}
            </form>
          </div>

          {/* MEALS LIST + TOTALS */}
          <div className="hud-panel">
            <span className="hud-corner tl"></span>
            <span className="hud-corner tr"></span>
            <span className="hud-corner bl"></span>
            <span className="hud-corner br"></span>
            <div className="hud-panel-title">Daily Supply Report</div>

            <div className="nut-date-nav">
              <button className="nut-date-btn" onClick={() => changeDate(-1)}>‹</button>
              <span className="nut-date-display">{new Date(selectedDate).toDateString().toUpperCase()}</span>
              <button className="nut-date-btn" onClick={() => changeDate(1)}>›</button>
            </div>

            <div className="nut-totals-row">
              <div className="nut-totals-box">
                <div className="nut-totals-value">{totals.total_calories || 0}</div>
                <div className="nut-totals-label">CALORIES</div>
              </div>
              <div className="nut-totals-box">
                <div className="nut-totals-value">{totals.total_protein || 0}g</div>
                <div className="nut-totals-label">PROTEIN</div>
              </div>
            </div>

            {loadingMeals ? (
              <p className="hud-empty-state">Loading...</p>
            ) : meals.length === 0 ? (
              <p className="hud-empty-state">No meals logged for this date.</p>
            ) : (
              meals.map((m) => (
                <div className="nut-meal-item" key={m.id}>
                  <div className="nut-meal-info">
                    <span className="nut-meal-name">{m.food_name}</span>
                    <span className="nut-meal-meta">{m.quantity_grams}g</span>
                  </div>
                  <span className="nut-meal-type-tag">{m.meal_type}</span>
                  <div className="nut-meal-macros">
                    {m.actual_calories} kcal
                    <span className="nut-meal-macros-sub">{m.actual_protein}g protein</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default Nutrition;