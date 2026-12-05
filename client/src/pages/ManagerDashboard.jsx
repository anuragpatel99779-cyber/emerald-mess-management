import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Users, CalendarOff, ClipboardCheck, Star } from 'lucide-react';
import { apiFetch } from '../services/api';
import { StatCard, StatusBadge } from '../components/UiHelpers';

export default function ManagerDashboard() {
  const [stats, setStats] = useState(null);
  const [pendingHolidays, setPendingHolidays] = useState([]);
  const [feedback, setFeedback] = useState({ averages: [], recent: [] });

  async function loadData() {
    const [sData, hData, fData] = await Promise.all([
      apiFetch('/admin/dashboard'),
      apiFetch('/holidays?status=pending'),
      apiFetch('/menu/feedback/summary'),
    ]);
    setStats(sData);
    setPendingHolidays(hData.holidays || []);
    setFeedback(fData);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function handleDecision(id, status) {
    await apiFetch(`/holidays/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    await loadData();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">Mess Manager Dashboard</h1>
        <p className="text-sm text-stone-500">Monitor daily kitchen headcount, holiday approvals, and meal feedback.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Expected Diners Today"
          value={stats?.headcount?.expected_diners ?? 0}
          subtitle={`Out of ${stats?.headcount?.total_students ?? 0} active students`}
          icon={Users}
          accent="emerald"
        />
        <StatCard
          title="On Holiday Today"
          value={stats?.headcount?.on_holiday ?? 0}
          subtitle="Approved leaves active today"
          icon={CalendarOff}
          accent="amber"
        />
        <StatCard
          title="Pending Approvals"
          value={stats?.pending_holidays ?? 0}
          subtitle="Holiday requests awaiting review"
          icon={ClipboardCheck}
          accent="blue"
        />
        <StatCard
          title="Avg Meal Rating"
          value={`${stats?.avg_rating ?? 0} / 5`}
          subtitle="Across all student reviews"
          icon={Star}
          accent="amber"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Pending Holiday Queue */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-stone-900">Pending Holiday Requests</h2>
            <Link to="/approvals" className="text-sm text-emerald-700 font-semibold hover:underline">
              View All
            </Link>
          </div>
          {pendingHolidays.length === 0 ? (
            <p className="text-sm text-stone-500 py-4">No pending holiday requests.</p>
          ) : (
            <div className="space-y-3">
              {pendingHolidays.slice(0, 5).map((h) => (
                <div key={h.id} className="p-3.5 rounded-xl bg-[#fafaf7] border border-stone-200 flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-stone-900">
                      {h.student_name} <span className="text-xs text-stone-500">({h.roll_number})</span>
                    </p>
                    <p className="text-xs text-stone-600 mt-0.5">
                      {h.start_date} → {h.end_date} ({h.total_days}d • ₹{h.rebate_amount} rebate)
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5">{h.reason}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      onClick={() => handleDecision(h.id, 'approved')}
                      className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecision(h.id, 'rejected')}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Meal Feedback */}
        <div className="bg-white rounded-2xl border border-stone-200 p-6 shadow-sm">
          <h2 className="font-bold text-stone-900 mb-4">Recent Student Meal Feedback</h2>
          {feedback.recent.length === 0 ? (
            <p className="text-sm text-stone-500 py-4">No feedback submitted yet.</p>
          ) : (
            <div className="space-y-3">
              {feedback.recent.slice(0, 6).map((f) => (
                <div key={f.id} className="p-3 rounded-xl bg-[#fafaf7] border border-stone-200">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-emerald-800">
                      {f.meal_type} • {f.meal_date}
                    </span>
                    <span className="text-xs font-semibold text-amber-700">★ {f.rating}/5</span>
                  </div>
                  {f.comment && <p className="text-sm text-stone-700 mt-1">{f.comment}</p>}
                  <p className="text-[11px] text-stone-400 mt-1">— {f.student_name}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
