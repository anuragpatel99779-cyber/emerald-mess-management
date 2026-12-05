import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarOff,
  ArrowRight,
  Sun,
  Moon,
  Clock,
  CalendarDays,
  CheckCircle2,
  RotateCcw,
  Ban,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import {
  StatusBadge,
  LoadingState,
  ErrorBanner,
  EmptyState,
  ConfirmModal,
} from '../components/UiHelpers';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function getMealPhase(now = new Date()) {
  const mins = now.getHours() * 60 + now.getMinutes();
  const lunchStart = 12 * 60 + 30;
  const lunchEnd = 14 * 60 + 30;
  const dinnerStart = 19 * 60 + 45;
  const dinnerEnd = 21 * 60 + 45;

  if (mins < lunchStart) return { active: 'lunch', labels: { lunch: 'Up Next', dinner: 'Tonight' } };
  if (mins <= lunchEnd) return { active: 'lunch', labels: { lunch: 'Serving Now', dinner: 'Tonight' } };
  if (mins < dinnerStart) return { active: 'dinner', labels: { lunch: 'Served', dinner: 'Up Next' } };
  if (mins <= dinnerEnd) return { active: 'dinner', labels: { lunch: 'Served', dinner: 'Serving Now' } };
  return { active: null, labels: { lunch: 'Served', dinner: 'Served' } };
}

export default function StudentDashboard() {
  const { user } = useAuth();
  const [menu, setMenu] = useState([]);
  const [holidays, setHolidays] = useState([]);
  const [mealOffs, setMealOffs] = useState([]);
  const [mealWindows, setMealWindows] = useState({
    lunch: { allowed: true, status: 'open', reason: null, cutoffLabel: '10:30 AM' },
    dinner: { allowed: true, status: 'open', reason: null, cutoffLabel: '5:45 PM' },
  });
  const [mealRebateAmount, setMealRebateAmount] = useState(0);
  const [onApprovedHolidayToday, setOnApprovedHolidayToday] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMsg, setActionMsg] = useState('');
  const [confirmMeal, setConfirmMeal] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [undoingId, setUndoingId] = useState(null);

  const todayIdx = new Date().getDay();
  const todayName = DAYS[todayIdx];
  const tomorrowName = DAYS[(todayIdx + 1) % 7];

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [menuRes, holRes, offRes] = await Promise.all([
        apiFetch('/menu'),
        apiFetch('/holidays/my'),
        apiFetch('/meal-offs/my'),
      ]);
      setMenu(menuRes.menu || []);
      setHolidays(holRes.holidays || []);
      setMealOffs(offRes.mealOffs || []);
      if (offRes.windows) setMealWindows(offRes.windows);
      setMealRebateAmount(offRes.mealRebateAmount ?? 0);
      setOnApprovedHolidayToday(Boolean(offRes.onApprovedHolidayToday));
    } catch (err) {
      setError(err.message || 'Failed to load dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const { active: highlightedMeal, labels: phaseLabels } = useMemo(() => getMealPhase(), []);

  const todayLunch = menu.find((m) => m.day_of_week === todayName && m.meal_type === 'lunch');
  const todayDinner = menu.find((m) => m.day_of_week === todayName && m.meal_type === 'dinner');
  const tomorrowLunch = menu.find((m) => m.day_of_week === tomorrowName && m.meal_type === 'lunch');
  const tomorrowDinner = menu.find((m) => m.day_of_week === tomorrowName && m.meal_type === 'dinner');

  const upcomingHolidays = holidays.filter((h) => ['pending', 'approved'].includes(h.status)).slice(0, 3);

  async function handleConfirmOff() {
    if (!confirmMeal) return;
    setSubmitting(true);
    setError('');
    setActionMsg('');
    try {
      const res = await apiFetch('/meal-offs', {
        method: 'POST',
        body: JSON.stringify({ meal_type: confirmMeal }),
      });
      setActionMsg(res.message || `Marked today's ${confirmMeal} off.`);
      setConfirmMeal(null);
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Could not mark meal off.');
      setConfirmMeal(null);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUndo(offId) {
    setUndoingId(offId);
    setError('');
    setActionMsg('');
    try {
      const res = await apiFetch(`/meal-offs/${offId}/undo`, { method: 'PATCH' });
      setActionMsg(res.message || 'Meal restored.');
      await loadDashboard();
    } catch (err) {
      setError(err.message || 'Could not undo meal off.');
    } finally {
      setUndoingId(null);
    }
  }

  if (loading) {
    return <LoadingState message="Loading today's meals..." />;
  }

  const todayCards = [
    {
      key: 'lunch',
      label: "Today's Lunch",
      shortLabel: 'Lunch',
      timing: todayLunch?.timing || '12:30 PM – 2:30 PM',
      items: todayLunch?.items_text,
      cutoffText: 'Mark off before 10:30 AM',
      icon: Sun,
      iconStyle: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/80',
    },
    {
      key: 'dinner',
      label: "Today's Dinner",
      shortLabel: 'Dinner',
      timing: todayDinner?.timing || '7:45 PM – 9:45 PM',
      items: todayDinner?.items_text,
      cutoffText: 'Mark off before 5:45 PM',
      icon: Moon,
      iconStyle: 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
            Welcome back, {user?.name}
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            {todayName}&apos;s Meals • Mark a meal off if you&apos;re skipping today
          </p>
        </div>
        <Link
          to="/holidays"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3.5 sm:py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-base sm:text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
        >
          <CalendarOff className="w-4 h-4" />
          Apply for Holiday / Leave
        </Link>
      </div>

      <ErrorBanner message={error} onRetry={loadDashboard} />

      {actionMsg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>{actionMsg}</span>
        </div>
      )}

      {/* Primary Action: Today's Lunch & Dinner Large Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {todayCards.map(({ key, label, shortLabel, timing, items, cutoffText, icon: MealIcon, iconStyle }) => {
          const offRecord = mealOffs.find((o) => o.meal_type === key && o.status === 'off');
          const win = mealWindows[key] || { allowed: false, reason: 'Unavailable' };
          const isHighlighted = highlightedMeal === key && !offRecord;
          const phaseLabel = phaseLabels[key];

          let disabledReason = null;
          if (onApprovedHolidayToday) {
            disabledReason = 'Covered by approved multi-day holiday';
          } else if (!win.allowed) {
            disabledReason = win.reason;
          }

          return (
            <div
              key={key}
              className={`rounded-2xl bg-white border p-6 shadow-sm flex flex-col justify-between gap-5 transition-all ${
                offRecord
                  ? 'border-amber-300 bg-amber-50/25'
                  : isHighlighted
                  ? 'border-emerald-500 ring-2 ring-emerald-600/15'
                  : 'border-stone-200/90 hover:border-stone-300'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div className="flex items-center gap-3.5">
                    <div className={`p-3 rounded-xl shrink-0 ${iconStyle}`}>
                      <MealIcon className="w-6 h-6" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-stone-900">{label}</h2>
                      <p className="text-xs sm:text-sm text-stone-500 flex items-center gap-1.5 mt-0.5">
                        <Clock className="w-3.5 h-3.5" />
                        {timing}
                      </p>
                    </div>
                  </div>

                  {offRecord ? (
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300 shrink-0">
                      Off marked
                    </span>
                  ) : (
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-semibold border shrink-0 ${
                        phaseLabel === 'Serving Now'
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : phaseLabel === 'Up Next'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-stone-100 text-stone-600 border-stone-200'
                      }`}
                    >
                      {phaseLabel}
                    </span>
                  )}
                </div>

                <div className="p-4 rounded-xl bg-[#fafaf7] border border-stone-200/80">
                  <p className="text-xs font-semibold uppercase tracking-wider text-stone-400 mb-1">
                    Menu
                  </p>
                  <p className="text-sm sm:text-base text-stone-800 leading-relaxed">
                    {items || 'Menu not updated for today yet.'}
                  </p>
                </div>
              </div>

              <div className="pt-1">
                {offRecord ? (
                  <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-amber-950 flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                        Off marked for {shortLabel}
                      </p>
                      <p className="text-xs text-amber-800 mt-0.5">
                        ₹{offRecord.rebate_amount} rebate applied to this month&apos;s bill
                        {!win.allowed ? ` • ${win.reason}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!win.allowed || undoingId === offRecord.id}
                      onClick={() => handleUndo(offRecord.id)}
                      className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 sm:py-2 rounded-xl border border-amber-300 bg-white hover:bg-amber-100 text-amber-900 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-amber-500 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <RotateCcw className="w-4 h-4" />
                      {undoingId === offRecord.id ? 'Undoing...' : 'Undo'}
                    </button>
                  </div>
                ) : disabledReason ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled
                      className="w-full py-3.5 px-4 rounded-xl bg-stone-100 text-stone-400 border border-stone-200 text-base sm:text-sm font-semibold cursor-not-allowed flex items-center justify-center gap-2"
                    >
                      <Ban className="w-4 h-4" />
                      Today Off
                    </button>
                    <p className="text-xs text-stone-500 text-center font-medium">
                      Unavailable: {disabledReason}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={() => setConfirmMeal(key)}
                      className="w-full py-3.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-base sm:text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2"
                    >
                      Today Off (Save ₹{mealRebateAmount})
                    </button>
                    <p className="text-xs text-stone-500 text-center">{cutoffText}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Tomorrow's Menu & Holiday Requests */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-700">
                <CalendarDays className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-bold text-stone-900">Tomorrow&apos;s Menu ({tomorrowName})</h2>
                <p className="text-xs text-stone-500">Preview tomorrow&apos;s Lunch &amp; Dinner</p>
              </div>
            </div>
            <Link
              to="/menu"
              className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 hover:underline"
            >
              Full Week <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#fafaf7] border border-stone-200/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-700">
                  <Sun className="w-3.5 h-3.5" /> Lunch
                </span>
                <span className="text-[11px] text-stone-500">12:30 PM – 2:30 PM</span>
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {tomorrowLunch?.items_text || 'Menu coming soon.'}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#fafaf7] border border-stone-200/80">
              <div className="flex items-center justify-between mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800">
                  <Moon className="w-3.5 h-3.5" /> Dinner
                </span>
                <span className="text-[11px] text-stone-500">7:45 PM – 9:45 PM</span>
              </div>
              <p className="text-sm text-stone-700 leading-relaxed">
                {tomorrowDinner?.items_text || 'Menu coming soon.'}
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-bold text-stone-900">Holiday Requests</h2>
              <p className="text-xs text-stone-500">Multi-day leave applications (2+ days)</p>
            </div>
            <Link to="/holidays" className="text-xs text-emerald-700 font-semibold hover:underline">
              View All
            </Link>
          </div>

          {upcomingHolidays.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title="No active holiday requests"
              description="Planning a trip for 2 or more days? Apply for multi-day holiday leave."
              action={
                <Link
                  to="/holidays"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 sm:py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm transition"
                >
                  <CalendarOff className="w-4 h-4" />
                  Apply for Holiday / Leave
                </Link>
              }
            />
          ) : (
            <div className="space-y-3">
              {upcomingHolidays.map((h) => (
                <div
                  key={h.id}
                  className="p-3.5 rounded-xl bg-[#fafaf7] border border-stone-200/80 flex items-center justify-between gap-3 hover:border-stone-300 transition"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-stone-800">
                      {h.start_date} → {h.end_date}
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5">
                      {h.total_days} day(s) • Est. Rebate ₹{h.rebate_amount}
                    </p>
                  </div>
                  <StatusBadge status={h.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal */}
      <ConfirmModal
        open={Boolean(confirmMeal)}
        title={`Mark Today's ${confirmMeal === 'lunch' ? 'Lunch' : 'Dinner'} Off?`}
        description="Your meal will be skipped for today and your rebate will be deducted automatically."
        confirmLabel="Yes, Mark Off"
        loading={submitting}
        onCancel={() => setConfirmMeal(null)}
        onConfirm={handleConfirmOff}
      >
        {confirmMeal && (
          <div className="p-4 rounded-xl bg-[#fafaf7] border border-stone-200 space-y-2 text-sm">
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Meal:</span>
              <span className="font-semibold text-stone-900 capitalize">Today&apos;s {confirmMeal}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Timing:</span>
              <span className="font-medium text-stone-700">
                {confirmMeal === 'lunch' ? '12:30 PM – 2:30 PM' : '7:45 PM – 9:45 PM'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-stone-500">Undo Deadline:</span>
              <span className="font-medium text-stone-700">
                Before {confirmMeal === 'lunch' ? '10:30 AM' : '5:45 PM'} today
              </span>
            </div>
            <div className="flex justify-between gap-2 pt-2 border-t border-stone-200">
              <span className="text-stone-500">Single-Meal Rebate:</span>
              <span className="font-bold text-emerald-700">₹{mealRebateAmount}</span>
            </div>
          </div>
        )}
      </ConfirmModal>
    </div>
  );
}
