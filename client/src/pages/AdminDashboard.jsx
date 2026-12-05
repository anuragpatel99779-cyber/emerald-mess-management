import { useCallback, useEffect, useState } from 'react';
import {
  IndianRupee,
  Users,
  CalendarOff,
  Receipt,
  Sun,
  Moon,
  Clock,
  RefreshCw,
  Utensils,
  X,
  Mail,
} from 'lucide-react';
import { apiFetch } from '../services/api';
import { StatCard, StatusBadge, LoadingState, ErrorBanner, EmptyState } from '../components/UiHelpers';

export default function AdminDashboard() {
  const [foodCount, setFoodCount] = useState(null);
  const [selectedDay, setSelectedDay] = useState('today'); // 'today' | 'tomorrow'
  const [lastUpdated, setLastUpdated] = useState(null);
  const [refreshingFood, setRefreshingFood] = useState(false);
  const [offModalMeal, setOffModalMeal] = useState(null); // { mealLabel, date, students }

  const [stats, setStats] = useState(null);
  const [bills, setBills] = useState([]);
  const [billingMonth, setBillingMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');

  const loadFoodCounts = useCallback(async (silent = false) => {
    if (!silent) setRefreshingFood(true);
    try {
      const fcData = await apiFetch('/admin/food-count');
      setFoodCount(fcData);
      setLastUpdated(
        new Date(fcData.generated_at || Date.now()).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } finally {
      if (!silent) setRefreshingFood(false);
    }
  }, []);

  const loadAll = useCallback(async () => {
    setError('');
    try {
      const [fcData, sData, bData] = await Promise.all([
        apiFetch('/admin/food-count'),
        apiFetch('/admin/dashboard'),
        apiFetch('/bills'),
      ]);
      setFoodCount(fcData);
      setLastUpdated(
        new Date(fcData.generated_at || Date.now()).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setStats(sData);
      setBills(bData.bills || []);
    } catch (err) {
      setError(err.message || 'Failed to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => {
      loadFoodCounts(true).catch(() => {});
    }, 60000);
    return () => clearInterval(timer);
  }, [loadAll, loadFoodCounts]);

  async function handleGenerateBills() {
    setMsg('');
    setError('');
    try {
      const res = await apiFetch('/bills/generate', {
        method: 'POST',
        body: JSON.stringify({ billing_month: billingMonth }),
      });
      setMsg(res.message);
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not generate bills.');
    }
  }

  async function handleVerifyPayment(billId, status) {
    setError('');
    try {
      await apiFetch(`/bills/${billId}/pay`, {
        method: 'PATCH',
        body: JSON.stringify({ payment_status: status, payment_method: 'cash' }),
      });
      await loadAll();
    } catch (err) {
      setError(err.message || 'Could not verify payment.');
    }
  }

  if (loading) {
    return <LoadingState message="Loading Admin Dashboard & Kitchen Food Counts..." />;
  }

  const activeDayData = foodCount ? foodCount[selectedDay] : null;
  const mealCards = [
    {
      key: 'lunch',
      label: 'Lunch',
      timing: '12:30 PM – 2:30 PM',
      icon: Sun,
      iconStyle: 'bg-amber-100 text-amber-700',
      borderAccent: 'border-amber-200/80',
      data: activeDayData?.lunch || { total_active: 0, off_count: 0, to_prepare: 0, off_students: [] },
    },
    {
      key: 'dinner',
      label: 'Dinner',
      timing: '7:45 PM – 9:45 PM',
      icon: Moon,
      iconStyle: 'bg-emerald-100 text-emerald-700',
      borderAccent: 'border-emerald-200/80',
      data: activeDayData?.dinner || { total_active: 0, off_count: 0, to_prepare: 0, off_students: [] },
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
            Admin &amp; Kitchen Control
          </h1>
          <p className="text-sm text-stone-500 mt-1">
            Live meal preparation counts, monthly billing, and payment verification.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={billingMonth}
            onChange={(e) => setBillingMonth(e.target.value)}
            className="px-3 py-2 rounded-xl border border-stone-300 text-sm bg-white focus:ring-2 focus:ring-emerald-600 outline-none"
          />
          <button
            type="button"
            onClick={handleGenerateBills}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold shadow-sm transition focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            Generate Bills
          </button>
        </div>
      </div>

      <ErrorBanner message={error} onRetry={loadAll} />

      {msg && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm font-medium">
          {msg}
        </div>
      )}

      {/* TOP SECTION: Today's Food Count */}
      <section className="bg-white rounded-2xl border border-stone-200/90 p-5 sm:p-6 shadow-sm space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60 shrink-0">
              <Utensils className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-stone-900">
                {selectedDay === 'today' ? "Today's Food Count" : "Tomorrow's Food Count"}
              </h2>
              <p className="text-xs sm:text-sm text-stone-500">
                {activeDayData?.date || '—'} (IST) • Kitchen headcount auto-refreshes every 60s
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Today / Tomorrow Tabs */}
            <div className="inline-flex rounded-xl bg-stone-100 p-1 border border-stone-200">
              <button
                type="button"
                onClick={() => setSelectedDay('today')}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  selectedDay === 'today'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Today
              </button>
              <button
                type="button"
                onClick={() => setSelectedDay('tomorrow')}
                className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition ${
                  selectedDay === 'tomorrow'
                    ? 'bg-emerald-700 text-white shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Tomorrow
              </button>
            </div>

            {/* Last Updated + Manual Refresh */}
            <div className="flex items-center gap-2 text-xs text-stone-600 bg-[#fafaf7] px-3 py-1.5 rounded-xl border border-stone-200">
              <Clock className="w-3.5 h-3.5 text-stone-400" />
              <span>Updated {lastUpdated ? `${lastUpdated} IST` : '—'}</span>
              <button
                type="button"
                aria-label="Refresh food counts"
                onClick={() => loadFoodCounts(false)}
                className="p-1 rounded-md hover:bg-stone-200/70 text-stone-600 transition"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshingFood ? 'animate-spin text-emerald-700' : ''}`} />
              </button>
            </div>
          </div>
        </div>

        {/* Two Large Meal Cards: Lunch & Dinner */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {mealCards.map(({ key, label, timing, icon: MealIcon, iconStyle, borderAccent, data }) => (
            <div
              key={key}
              className={`rounded-2xl border ${borderAccent} bg-[#fafaf7] p-5 sm:p-6 flex flex-col justify-between gap-5`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className={`p-3 rounded-xl ${iconStyle}`}>
                    <MealIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-stone-900">{label}</h3>
                    <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      {timing}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-white border border-stone-200 text-stone-700">
                  {selectedDay === 'today' ? 'Today' : 'Tomorrow'}
                </span>
              </div>

              {/* Biggest Number: Food to prepare */}
              <div className="bg-white rounded-2xl border border-stone-200/90 p-5 text-center shadow-xs">
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Food to Prepare
                </p>
                <p className="mt-1 text-5xl font-extrabold text-stone-900 tracking-tight">
                  {data.to_prepare}
                </p>
                <p className="mt-1 text-xs text-stone-500">plates / servings</p>
              </div>

              {/* Bottom Breakdown: Total Active vs Marked Off (Clickable) */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-white border border-stone-200/80">
                  <p className="text-xs font-medium text-stone-500">Total Active Students</p>
                  <p className="mt-1 text-xl font-bold text-stone-900">{data.total_active}</p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setOffModalMeal({
                      mealLabel: label,
                      date: activeDayData?.date || '',
                      students: data.off_students || [],
                    })
                  }
                  className="p-3.5 rounded-xl bg-white border border-amber-200 hover:border-amber-400 hover:bg-amber-50/50 text-left transition group focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <div className="flex items-center justify-between gap-1">
                    <p className="text-xs font-medium text-amber-900">Marked Off</p>
                    <span className="text-[11px] font-semibold text-amber-700 group-hover:underline">
                      View list
                    </span>
                  </div>
                  <p className="mt-1 text-xl font-bold text-amber-700">{data.off_count}</p>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Billing & General Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Students"
          value={stats?.headcount?.total_students ?? 0}
          subtitle={`${stats?.headcount?.expected_diners ?? 0} dining (non-holiday)`}
          icon={Users}
          accent="blue"
        />
        <StatCard
          title="Collected Revenue"
          value={`₹${stats?.billing?.total_collected ?? 0}`}
          subtitle="Verified paid invoices"
          icon={IndianRupee}
          accent="emerald"
        />
        <StatCard
          title="Pending Dues"
          value={`₹${stats?.billing?.total_pending ?? 0}`}
          subtitle="Unpaid or awaiting verification"
          icon={Receipt}
          accent="rose"
        />
        <StatCard
          title="Total Rebates Issued"
          value={`₹${stats?.billing?.total_rebates ?? 0}`}
          subtitle="Deducted for holidays & meal offs"
          icon={CalendarOff}
          accent="amber"
        />
      </div>

      <div className="bg-white rounded-2xl border border-stone-200/90 p-6 shadow-sm">
        <h2 className="text-lg font-bold text-stone-900 mb-4">Student Monthly Bills</h2>
        {bills.length === 0 ? (
          <p className="text-sm text-stone-500 py-6 text-center">
            No bills generated yet. Select a month above and click &quot;Generate Bills&quot;.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="text-xs text-stone-500 uppercase bg-[#fafaf7] border-b border-stone-200">
                <tr>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Month</th>
                  <th className="px-4 py-3">Base</th>
                  <th className="px-4 py-3">Rebate</th>
                  <th className="px-4 py-3">Final</th>
                  <th className="px-4 py-3">Method &amp; Payment ID</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {bills.map((b) => {
                  const isPaid = b.payment_status === 'paid';
                  const paymentId = b.razorpay_payment_id || b.payment_reference;
                  const methodLabel =
                    b.payment_method === 'razorpay'
                      ? 'Razorpay'
                      : b.payment_method === 'cash'
                      ? 'Cash'
                      : null;

                  return (
                    <tr key={b.id} className="hover:bg-[#fafaf7]">
                      <td className="px-4 py-3">
                        <p className="font-semibold text-stone-900">{b.student_name}</p>
                        <p className="text-xs text-stone-500">{b.roll_number}</p>
                      </td>
                      <td className="px-4 py-3 font-medium">{b.billing_month}</td>
                      <td className="px-4 py-3">₹{b.base_amount}</td>
                      <td className="px-4 py-3 text-emerald-700">
                        −₹{b.rebate_deduction} ({b.holiday_days}d)
                      </td>
                      <td className="px-4 py-3 font-bold">₹{b.final_amount}</td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        {isPaid ? (
                          <div className="space-y-0.5">
                            <span className="inline-block px-2 py-0.5 rounded-md bg-stone-100 text-stone-800 font-semibold">
                              {methodLabel || 'Paid'}
                            </span>
                            {paymentId && (
                              <p className="font-mono text-[11px] text-stone-500">{paymentId}</p>
                            )}
                          </div>
                        ) : (
                          <span className="text-stone-400">{paymentId || '—'}</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={b.payment_status} />
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {!isPaid && (
                          <button
                            type="button"
                            onClick={() => handleVerifyPayment(b.id, 'paid')}
                            className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold transition"
                          >
                            Mark Cash Paid
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Off Students List Modal */}
      {offModalMeal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl border border-stone-200 p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-stone-900">
                  Students Off — {offModalMeal.mealLabel} ({offModalMeal.date})
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  {offModalMeal.students.length} student(s) off via Today Off or Approved Holiday
                </p>
              </div>
              <button
                type="button"
                aria-label="Close list"
                onClick={() => setOffModalMeal(null)}
                className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {offModalMeal.students.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No students marked off"
                description={`All active students on ${offModalMeal.mealLabel} are expected to dine.`}
              />
            ) : (
              <div className="max-h-80 overflow-y-auto divide-y divide-stone-100 border border-stone-200 rounded-xl">
                {offModalMeal.students.map((s) => (
                  <div key={s.id} className="p-3.5 flex items-center justify-between gap-3 bg-white">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-stone-900 truncate">
                        {s.name}{' '}
                        {s.roll_number && (
                          <span className="text-xs font-normal text-stone-500">({s.roll_number})</span>
                        )}
                      </p>
                      <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5 truncate">
                        <Mail className="w-3 h-3 shrink-0" />
                        {s.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1 justify-end shrink-0">
                      {(s.reasons || []).map((r) => (
                        <span
                          key={r}
                          className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setOffModalMeal(null)}
                className="px-4 py-2 rounded-xl bg-emerald-950 hover:bg-emerald-900 text-white text-sm font-semibold transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
