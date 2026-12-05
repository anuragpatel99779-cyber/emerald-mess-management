import { AlertCircle, Loader2, X } from 'lucide-react';

export function StatusBadge({ status }) {
  const styles = {
    pending: 'bg-amber-50 text-amber-800 border-amber-200',
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    rejected: 'bg-rose-50 text-rose-800 border-rose-200',
    cancelled: 'bg-stone-100 text-stone-600 border-stone-200',
    paid: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    unpaid: 'bg-rose-50 text-rose-800 border-rose-200',
    pending_verification: 'bg-amber-50 text-amber-800 border-amber-200',
    active: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  };

  const label = String(status || '').replace(/_/g, ' ');
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border capitalize whitespace-nowrap ${
        styles[status] || 'bg-stone-100 text-stone-700 border-stone-200'
      }`}
    >
      {label}
    </span>
  );
}

export function StatCard({ title, value, subtitle, icon: Icon, accent = 'emerald', className = '' }) {
  const accents = {
    emerald: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70',
    amber: 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
    blue: 'bg-teal-50 text-teal-700 ring-1 ring-teal-200/70',
    rose: 'bg-rose-50 text-rose-700 ring-1 ring-rose-200/70',
  };

  return (
    <div
      className={`bg-white rounded-2xl border border-stone-200/90 p-5 shadow-sm hover:shadow-md transition-all duration-200 ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">{title}</p>
          <p className="mt-2 text-xl sm:text-2xl font-bold text-stone-900 leading-snug break-words">{value}</p>
          {subtitle && <p className="mt-1.5 text-xs text-stone-600 leading-relaxed">{subtitle}</p>}
        </div>
        {Icon && (
          <div className={`p-2.5 rounded-xl shrink-0 ${accents[accent] || accents.emerald}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
    </div>
  );
}

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-stone-500">
      <Loader2 className="w-7 h-7 animate-spin text-emerald-700 mb-3" />
      <p className="text-sm font-medium">{message}</p>
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  if (!message) return null;
  return (
    <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
        <p className="text-sm font-medium">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="px-3.5 py-1.5 rounded-xl bg-white border border-rose-200 hover:bg-rose-100 text-rose-700 text-xs font-semibold transition shrink-0 focus:outline-none focus:ring-2 focus:ring-rose-500"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-8 px-4 rounded-xl bg-[#fafaf7] border border-dashed border-stone-300">
      {Icon && (
        <div className="p-3 rounded-full bg-emerald-50 text-emerald-700 mb-3">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <p className="text-sm font-semibold text-stone-800">{title}</p>
      {description && <p className="text-xs text-stone-500 mt-1 max-w-xs">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  loading = false,
  onConfirm,
  onCancel,
  children,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-stone-200 p-6 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-stone-900">{title}</h3>
            {description && <p className="text-sm text-stone-600 mt-1">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-stone-400 hover:text-stone-600 hover:bg-stone-100 transition focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {children}

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={loading}
            onClick={onCancel}
            className="px-4 py-2 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-stone-400 disabled:opacity-50"
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold transition shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-600 disabled:opacity-50"
          >
            {loading ? 'Updating...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
