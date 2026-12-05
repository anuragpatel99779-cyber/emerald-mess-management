import { useCallback, useEffect, useState } from 'react';
import { Save, CheckCircle2, Sun, Moon } from 'lucide-react';
import { apiFetch } from '../services/api';
import { LoadingState, ErrorBanner } from '../components/UiHelpers';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function MenuEditor() {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState('Monday');
  const [savedMsg, setSavedMsg] = useState('');

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiFetch('/menu');
      setMenu(data.menu || []);
    } catch (err) {
      setError(err.message || 'Failed to load menu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  function handleChange(id, field, value) {
    setMenu((prev) => prev.map((m) => (m.id === id ? { ...m, [field]: value } : m)));
  }

  async function handleSave(item) {
    setSavedMsg('');
    setError('');
    try {
      await apiFetch('/menu', {
        method: 'PUT',
        body: JSON.stringify({
          day_of_week: item.day_of_week,
          meal_type: item.meal_type,
          items_text: item.items_text,
          timing: item.timing,
        }),
      });
      setSavedMsg(`Saved ${item.day_of_week} ${item.meal_type}!`);
    } catch (err) {
      setError(err.message || 'Could not save menu item.');
    }
  }

  const dayItems = menu.filter(
    (m) => m.day_of_week === selectedDay && ['lunch', 'dinner'].includes(m.meal_type)
  );

  if (loading) return <LoadingState message="Loading menu editor..." />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Weekly Menu Editor</h1>
        <p className="text-sm text-stone-500">Update Lunch &amp; Dinner dishes and timings for each day of the week.</p>
      </div>

      <ErrorBanner message={error} onRetry={loadMenu} />

      {savedMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          <span>{savedMsg}</span>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedDay(day)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
              selectedDay === day
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-emerald-50/50'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {dayItems.map((item) => {
          const isLunch = item.meal_type === 'lunch';
          const Icon = isLunch ? Sun : Moon;
          return (
            <div key={item.id} className="bg-white rounded-2xl border border-stone-200 p-5 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  <Icon className="w-4 h-4" />
                  {item.meal_type}
                </span>
                <button
                  type="button"
                  onClick={() => handleSave(item)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition"
                >
                  <Save className="w-3.5 h-3.5" />
                  Save
                </button>
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">Timing</label>
                <input
                  type="text"
                  value={item.timing}
                  onChange={(e) => handleChange(item.id, 'timing', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-500 mb-1">Menu Items</label>
                <textarea
                  rows={3}
                  value={item.items_text}
                  onChange={(e) => handleChange(item.id, 'items_text', e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-stone-300 text-sm focus:ring-2 focus:ring-emerald-600 outline-none"
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
