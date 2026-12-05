import { useCallback, useEffect, useState } from 'react';
import { Star, Sun, Moon, Clock, CheckCircle2, UtensilsCrossed } from 'lucide-react';
import { apiFetch } from '../services/api';
import { LoadingState, ErrorBanner, EmptyState } from '../components/UiHelpers';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function WeeklyMenu() {
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedDay, setSelectedDay] = useState(() => {
    const idx = new Date().getDay();
    return idx === 0 ? 'Sunday' : DAYS[idx - 1];
  });
  const [mealType, setMealType] = useState('lunch');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [feedbackError, setFeedbackError] = useState('');

  const loadMenu = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const d = await apiFetch('/menu');
      setMenu(d.menu || []);
    } catch (err) {
      setError(err.message || 'Failed to load weekly menu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMenu();
  }, [loadMenu]);

  const dayItems = menu.filter(
    (m) => m.day_of_week === selectedDay && ['lunch', 'dinner'].includes(m.meal_type)
  );

  async function handleFeedback(e) {
    e.preventDefault();
    setStatusMsg('');
    setFeedbackError('');
    setSubmitting(true);
    try {
      const todayStr = new Date().toISOString().slice(0, 10);
      await apiFetch('/menu/feedback', {
        method: 'POST',
        body: JSON.stringify({ meal_date: todayStr, meal_type: mealType, rating, comment }),
      });
      setStatusMsg('Thank you! Your meal rating has been submitted.');
      setComment('');
      setRating(5);
    } catch (err) {
      setFeedbackError(err.message || 'Could not submit rating. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <LoadingState message="Loading weekly menu..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
          Weekly Mess Menu &amp; Ratings
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          Lunch (12:30 PM – 2:30 PM) &amp; Dinner (7:45 PM – 9:45 PM) served daily.
        </p>
      </div>

      <ErrorBanner message={error} onRetry={loadMenu} />

      {/* Day Tabs */}
      <div className="flex flex-wrap gap-2">
        {DAYS.map((day) => (
          <button
            key={day}
            type="button"
            onClick={() => setSelectedDay(day)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-emerald-600 ${
              selectedDay === day
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white border border-stone-200 text-stone-700 hover:bg-emerald-50/60 hover:border-emerald-300'
            }`}
          >
            {day}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Lunch & Dinner Menu Cards */}
        <div className="lg:col-span-2">
          {dayItems.length === 0 ? (
            <EmptyState
              icon={UtensilsCrossed}
              title={`No menu found for ${selectedDay}`}
              description="The mess manager has not published the meals for this day yet."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {dayItems.map((item) => {
                const isLunch = item.meal_type === 'lunch';
                const Icon = isLunch ? Sun : Moon;
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all"
                  >
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2.5 rounded-xl ${
                            isLunch
                              ? 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80'
                              : 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80'
                          }`}
                        >
                          <Icon className="w-5 h-5" />
                        </div>
                        <div>
                          <h2 className="font-bold text-stone-900 capitalize text-base">{item.meal_type}</h2>
                          <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                            <Clock className="w-3.5 h-3.5" />
                            {item.timing}
                          </p>
                        </div>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                        {selectedDay}
                      </span>
                    </div>
                    <p className="text-stone-800 text-sm leading-relaxed">{item.items_text}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Rate Today's Meal */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-stone-900 mb-1">Rate Today&apos;s Meal</h2>
          <p className="text-xs text-stone-500 mb-4">Your feedback helps the kitchen improve quality.</p>

          {statusMsg && (
            <div className="mb-4 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{statusMsg}</span>
            </div>
          )}
          {feedbackError && (
            <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {feedbackError}
            </div>
          )}

          <form onSubmit={handleFeedback} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Meal</label>
              <select
                value={mealType}
                onChange={(e) => setMealType(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              >
                <option value="lunch">Lunch (12:30 PM – 2:30 PM)</option>
                <option value="dinner">Dinner (7:45 PM – 9:45 PM)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Rating</label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`Rate ${n} stars`}
                    onClick={() => setRating(n)}
                    className="p-1.5 rounded-lg hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                  >
                    <Star
                      className={`w-6 h-6 transition ${
                        n <= rating ? 'fill-amber-400 text-amber-400' : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-semibold text-slate-600">{rating}/5</span>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Feedback / Suggestions</label>
              <textarea
                rows={3}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="How was the taste, hygiene, or portion?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Rating'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
