import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UtensilsCrossed, CalendarOff, Receipt, Star, ShieldCheck, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role === 'admin') navigate('/admin');
      else if (user.role === 'manager') navigate('/manager');
      else navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail, demoPass) {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  }

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-2 bg-[#fafaf7]">
      {/* Left Brand Showcase */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-emerald-950 via-emerald-900 to-teal-950 text-white p-12 relative overflow-hidden">
        <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-amber-400/10 blur-3xl" />
        <div className="absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-amber-400/15 border border-amber-300/30">
            <UtensilsCrossed className="w-6 h-6 text-amber-300" />
          </div>
          <div>
            <span className="text-lg font-bold tracking-tight">Emerald Hostel Mess</span>
            <p className="text-xs text-emerald-200/80">Smart Campus Dining &amp; Billing</p>
          </div>
        </div>

        <div className="relative z-10 space-y-6 max-w-md">
          <h2 className="text-4xl font-bold leading-tight">
            Zero-hassle mess meals, leave rebates &amp; transparent billing.
          </h2>
          <p className="text-emerald-100/80 text-sm leading-relaxed">
            Built for hostel students, mess managers, and wardens to coordinate daily headcounts,
            student holiday rebates, weekly menus, and monthly invoices in one place.
          </p>

          <div className="grid grid-cols-1 gap-3 pt-2">
            {[
              { icon: CalendarOff, title: 'Instant Today Off & Leave Rebates', desc: 'Skip a meal before cutoff & auto-deduct from bills' },
              { icon: Star, title: 'Live Lunch & Dinner Menu', desc: 'Check daily timings & rate meals directly' },
              { icon: Receipt, title: 'Itemized Monthly Invoices', desc: 'Pay online via Razorpay & download official receipts' },
            ].map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3 p-3.5 rounded-xl bg-white/5 border border-white/10">
                <Icon className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold">{title}</p>
                  <p className="text-xs text-emerald-100/75">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-emerald-200/60">
          Emerald Hostel Mess Management System • 2026
        </p>
      </div>

      {/* Right Sign-in Form */}
      <div className="flex items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl shadow-stone-200/70 border border-stone-200/90 p-8">
          <div className="flex lg:hidden items-center gap-2.5 mb-6">
            <div className="p-2 rounded-lg bg-emerald-800 text-amber-300">
              <UtensilsCrossed className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold text-stone-900">Emerald Hostel Mess</span>
          </div>

          <div className="mb-6">
            <h1 className="text-2xl font-bold text-stone-900">Welcome back</h1>
            <p className="text-sm text-stone-500 mt-1">Sign in to access your mess portal</p>
          </div>

          {error && (
            <div className="mb-4 p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-sm">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Email Address</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@mess.edu"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none text-sm transition"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 outline-none text-sm transition"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm transition shadow-sm flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {loading ? 'Signing in...' : 'Sign In'}
              {!loading && <ArrowRight className="w-4 h-4" />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-stone-200">
            <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-stone-500 uppercase tracking-wider mb-3">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
              Quick Demo Accounts (pw: password123)
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('student@mess.edu', 'password123')}
                className="px-3 py-2 text-xs font-semibold rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 transition"
              >
                Student
              </button>
              <button
                type="button"
                onClick={() => fillDemo('manager@mess.edu', 'password123')}
                className="px-3 py-2 text-xs font-semibold rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 transition"
              >
                Manager
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@mess.edu', 'password123')}
                className="px-3 py-2 text-xs font-semibold rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300/70 transition"
              >
                Admin
              </button>
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-stone-600">
            New student?{' '}
            <Link to="/register" className="text-emerald-700 font-semibold hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
