import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarOff, Info, Trash2, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../services/api';
import { StatusBadge, LoadingState, ErrorBanner, EmptyState } from '../components/UiHelpers';

export default function StudentHolidays() {
  const { user } = useAuth();
  const [holidays, setHolidays] = useState([]);
  const [rules, setRules] = useState({ cutoff_hours: 12, min_rebate_days: 2, auto_approve_holidays: false });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState({ type: '', text: '' });
  const [submitting, setSubmitting] = useState(false);

  const loadHolidays = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const data = await apiFetch('/holidays/my');
      setHolidays(data.holidays || []);
      if (data.rules) setRules(data.rules);
    } catch (err) {
      setLoadError(err.message || 'Failed to load holiday history.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHolidays();
  }, [loadHolidays]);

  const preview = useMemo(() => {
    if (!startDate || !endDate) return null;
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (e < s) return { days: 0, rebate: 0, eligible: false, invalidRange: true };
    const days = Math.floor((e - s) / (1000 * 60 * 60 * 24)) + 1;
    const eligible = days >= rules.min_rebate_days;
    const rate = user?.subscription?.daily_rebate_rate || 0;
    return {
      days,
      eligible,
      rebate: eligible ? days * rate : 0,
      invalidRange: false,
    };
  }, [startDate, endDate, rules.min_rebate_days, user]);

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage({ type: '', text: '' });
    setSubmitting(true);
    try {
      const res = await apiFetch('/holidays', {
        method: 'POST',
        body: JSON.stringify({ start_date: startDate, end_date: endDate, reason }),
      });
      setMessage({ type: 'success', text: res.message });
      setStartDate('');
      setEndDate('');
      setReason('');
      await loadHolidays();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancel(id) {
    setMessage({ type: '', text: '' });
    try {
      const res = await apiFetch(`/holidays/${id}/cancel`, { method: 'PATCH' });
      setMessage({ type: 'success', text: res.message });
      await loadHolidays();
    } catch (err) {
      setMessage({ type: 'error', text: err.message });
    }
  }

  if (loading) {
    return <LoadingState message="Loading holiday & leave portal..." />;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
          Mess Holiday / Leave Application
        </h1>
        <p className="text-sm text-stone-600 mt-1">
          Going home or out of station? Apply for mess leave in advance to get an automatic bill rebate.
        </p>
      </div>

      <ErrorBanner message={loadError} onRetry={loadHolidays} />

      {/* Rules Banner */}
      <div className="p-4 sm:p-5 rounded-2xl bg-amber-50/90 border border-amber-200 flex items-start gap-3">
        <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
        <div className="text-sm text-amber-950 space-y-1">
          <p className="font-bold">Holiday &amp; Rebate Policy</p>
          <ul className="space-y-0.5 text-xs sm:text-sm text-amber-900">
            <li>
              • Must be applied at least <strong>{rules.cutoff_hours} hours</strong> before the start date.
            </li>
            <li>
              • Minimum <strong>{rules.min_rebate_days} consecutive days</strong> required to qualify for the{' '}
              <strong>₹{user?.subscription?.daily_rebate_rate || 0}/day</strong> rebate.
            </li>
            <li>
              • Approval mode:{' '}
              <strong>{Number(rules.auto_approve_holidays) ? 'Auto-Approved' : 'Mess Manager Review'}</strong>.
            </li>
          </ul>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Apply Form */}
        <div className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-sm h-fit">
          <h2 className="text-lg font-bold text-stone-900 mb-4 flex items-center gap-2">
            <CalendarOff className="w-5 h-5 text-emerald-700" />
            Apply for Holiday
          </h2>

          {message.text && (
            <div
              className={`mb-4 p-3.5 rounded-xl text-sm border flex items-start gap-2 ${
                message.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {message.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
              <span>{message.text}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">From Date</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">To Date</label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1.5">Reason</label>
              <textarea
                rows={3}
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g., Going home for family function"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 outline-none transition"
              />
            </div>

            {preview?.invalidRange && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                To Date cannot be earlier than From Date.
              </div>
            )}

            {preview && !preview.invalidRange && (
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-sm space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Leave Days:</span>
                  <span className="font-semibold text-slate-900">{preview.days} day(s)</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Estimated Rebate:</span>
                  <span className={`font-bold ${preview.eligible ? 'text-emerald-700' : 'text-amber-700'}`}>
                    {preview.eligible
                      ? `₹${preview.rebate}`
                      : `₹0 (min ${rules.min_rebate_days} days required)`}
                  </span>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || preview?.invalidRange}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Holiday Request'}
            </button>
          </form>
        </div>

        {/* History Table */}
        <div className="lg:col-span-2 bg-white rounded-2xl border border-stone-200/90 p-6 shadow-sm">
          <h2 className="text-lg font-bold text-stone-900 mb-4">My Holiday History</h2>
          {holidays.length === 0 ? (
            <EmptyState
              icon={CalendarOff}
              title="No holiday requests yet"
              description="Use the form on the left to submit your first mess leave request and preview your rebate."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-stone-500 uppercase bg-[#fafaf7] border-b border-stone-200">
                  <tr>
                    <th className="px-4 py-3">Dates</th>
                    <th className="px-4 py-3">Days</th>
                    <th className="px-4 py-3">Reason</th>
                    <th className="px-4 py-3">Rebate</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {holidays.map((h) => (
                    <tr key={h.id} className="hover:bg-[#fafaf7] transition">
                      <td className="px-4 py-3 font-semibold text-stone-800 whitespace-nowrap">
                        {h.start_date} → {h.end_date}
                      </td>
                      <td className="px-4 py-3 text-stone-700">{h.total_days}</td>
                      <td className="px-4 py-3 text-stone-600 max-w-xs truncate">{h.reason}</td>
                      <td className="px-4 py-3 font-semibold text-emerald-700">₹{h.rebate_amount}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={h.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {['pending', 'approved'].includes(h.status) && (
                          <button
                            type="button"
                            onClick={() => handleCancel(h.id)}
                            title="Cancel Holiday"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-600 hover:bg-rose-50 transition focus:outline-none focus:ring-2 focus:ring-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
