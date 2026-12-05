import { NavLink, useNavigate } from 'react-router-dom';
import {
  UtensilsCrossed,
  LayoutDashboard,
  CalendarOff,
  CalendarDays,
  Receipt,
  ClipboardCheck,
  Settings,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const navByRole = {
    student: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { to: '/holidays', label: 'Holiday / Leave', icon: CalendarOff },
      { to: '/menu', label: 'Weekly Menu & Ratings', icon: CalendarDays },
      { to: '/bills', label: 'Monthly Bills', icon: Receipt },
    ],
    manager: [
      { to: '/manager', label: 'Manager Dashboard', icon: LayoutDashboard },
      { to: '/approvals', label: 'Holiday Approvals', icon: ClipboardCheck },
      { to: '/menu-editor', label: 'Weekly Menu Editor', icon: CalendarDays },
    ],
    admin: [
      { to: '/admin', label: 'Admin & Billing', icon: LayoutDashboard },
      { to: '/approvals', label: 'Holiday Approvals', icon: ClipboardCheck },
      { to: '/menu-editor', label: 'Weekly Menu Editor', icon: CalendarDays },
      { to: '/settings', label: 'Plans & Settings', icon: Settings },
    ],
  };

  const links = navByRole[user?.role] || [];
  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

  function handleLogout() {
    logout();
    navigate('/login');
  }

  return (
    <div className="min-h-screen flex bg-[#fafaf7] text-stone-900">
      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-20 bg-emerald-950/50 backdrop-blur-xs lg:hidden"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Deep Forest-Emerald Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-30 bg-gradient-to-b from-emerald-950 via-emerald-900 to-teal-950 text-emerald-50 flex flex-col justify-between shadow-xl shadow-emerald-950/15 transition-all duration-200 lg:static lg:translate-x-0 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        } ${collapsed ? 'lg:w-20' : 'w-64'}`}
      >
        <div>
          <div className="flex items-center justify-between px-4 py-5 border-b border-emerald-800/60">
            <div className={`flex items-center gap-3 overflow-hidden ${collapsed ? 'lg:justify-center lg:w-full' : ''}`}>
              <div className="p-2 rounded-xl bg-amber-400/15 border border-amber-300/30 text-amber-300 shadow-sm shrink-0">
                <UtensilsCrossed className="w-5 h-5" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <h1 className="font-bold text-sm tracking-wide text-white truncate">Emerald Mess</h1>
                  <p className="text-[11px] text-amber-300/90 font-medium capitalize">{user?.role} Portal</p>
                </div>
              )}
            </div>
            <button
              type="button"
              aria-label="Close navigation menu"
              onClick={() => setMobileOpen(false)}
              className="lg:hidden p-1.5 rounded-lg text-emerald-200 hover:text-white hover:bg-emerald-800/60"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1.5">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                title={collapsed ? label : undefined}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all focus:outline-none focus:ring-2 focus:ring-amber-300 ${
                    collapsed ? 'lg:justify-center lg:px-2' : ''
                  } ${
                    isActive
                      ? 'bg-white/15 text-white shadow-sm ring-1 ring-white/20'
                      : 'text-emerald-100/80 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {!collapsed && <span className="truncate">{label}</span>}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="p-3.5 border-t border-emerald-800/60 bg-emerald-950/40">
          <div className={`flex items-center gap-3 mb-3 ${collapsed ? 'lg:justify-center' : ''}`}>
            <div className="w-9 h-9 rounded-full bg-amber-400/20 border border-amber-300/35 flex items-center justify-center text-amber-200 font-bold text-sm shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            {!collapsed && (
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{user?.name}</p>
                <p className="text-xs text-emerald-200/75 truncate">
                  {user?.roll_number ? `${user.roll_number} • ${user.room_number || 'Hostel'}` : user?.email}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={handleLogout}
            title={collapsed ? 'Sign Out' : undefined}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/10 hover:bg-rose-500/25 hover:text-rose-100 text-emerald-100 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-rose-300"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-10 bg-[#fafaf7]/90 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-8 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl text-stone-600 hover:bg-stone-200/60 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              <Menu className="w-5 h-5" />
            </button>
            <button
              type="button"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              onClick={() => setCollapsed((c) => !c)}
              className="hidden lg:inline-flex p-2 rounded-xl text-stone-500 hover:text-emerald-900 hover:bg-stone-200/60 transition focus:outline-none focus:ring-2 focus:ring-emerald-600"
            >
              {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
            <span className="text-xs font-medium text-stone-600">{todayFormatted}</span>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold capitalize">
              {user?.role}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
