// src/components/ui/StatsCard.tsx
import { ReactNode } from 'react';
import { TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { motion } from 'framer-motion';

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: { value: number; label: string };
  icon?: ReactNode;
  color?: 'blue' | 'green' | 'red' | 'yellow' | 'purple';
  loading?: boolean;
}

const colorMap = {
  blue:   { bg: 'bg-blue-50',   icon: 'bg-blue-100 text-blue-600',   text: 'text-blue-600' },
  green:  { bg: 'bg-green-50',  icon: 'bg-green-100 text-green-600',  text: 'text-green-600' },
  red:    { bg: 'bg-red-50',    icon: 'bg-red-100 text-red-600',      text: 'text-red-600' },
  yellow: { bg: 'bg-yellow-50', icon: 'bg-yellow-100 text-yellow-600',text: 'text-yellow-600' },
  purple: { bg: 'bg-purple-50', icon: 'bg-purple-100 text-purple-600',text: 'text-purple-600' },
};

export function StatsCard({ title, value, subtitle, trend, icon, color = 'blue', loading }: StatsCardProps) {
  const c = colorMap[color];
  if (loading) return (
    <div className="card animate-pulse">
      <div className="h-4 bg-gray-100 rounded w-1/2 mb-3" />
      <div className="h-8 bg-gray-100 rounded w-2/3 mb-2" />
      <div className="h-3 bg-gray-100 rounded w-1/3" />
    </div>
  );
  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="card hover:shadow-card-hover transition-shadow">
      <div className="flex items-start justify-between mb-3">
        <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">{title}</span>
        {icon && <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.icon}`}>{icon}</div>}
      </div>
      <div className={`text-2xl font-bold text-gray-900 mb-1`}>{value}</div>
      {trend && (
        <div className={`flex items-center gap-1 text-xs font-medium ${trend.value > 0 ? 'text-green-600' : trend.value < 0 ? 'text-red-500' : 'text-gray-400'}`}>
          {trend.value > 0 ? <TrendingUp className="w-3 h-3" /> : trend.value < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
          {Math.abs(trend.value)}% {trend.label}
        </div>
      )}
      {subtitle && !trend && <p className="text-xs text-gray-500">{subtitle}</p>}
    </motion.div>
  );
}

// ─── Badge ────────────────────────────────────────────────────
interface BadgeProps { label: string; variant?: 'green' | 'blue' | 'red' | 'yellow' | 'gray' | 'purple'; dot?: boolean; }
export function Badge({ label, variant = 'gray', dot = false }: BadgeProps) {
  const map = { green: 'badge-green', blue: 'badge-blue', red: 'badge-red', yellow: 'badge-yellow', gray: 'badge-gray', purple: 'badge-purple' };
  return (
    <span className={map[variant]}>
      {dot && <span className="w-1.5 h-1.5 rounded-full bg-current" />}
      {label}
    </span>
  );
}

// ─── Invoice Status Badge ─────────────────────────────────────
const statusMap: Record<string, { label: string; variant: BadgeProps['variant'] }> = {
  DRAFT:     { label: 'Draft',     variant: 'gray' },
  SENT:      { label: 'Sent',      variant: 'blue' },
  VIEWED:    { label: 'Viewed',    variant: 'purple' },
  PARTIAL:   { label: 'Partial',   variant: 'yellow' },
  PAID:      { label: 'Paid',      variant: 'green' },
  OVERDUE:   { label: 'Overdue',   variant: 'red' },
  CANCELLED: { label: 'Cancelled', variant: 'gray' },
  DISPUTED:  { label: 'Disputed',  variant: 'red' },
};
export function InvoiceStatusBadge({ status }: { status: string }) {
  const s = statusMap[status] || { label: status, variant: 'gray' as const };
  return <Badge label={s.label} variant={s.variant} dot />;
}

// ─── Risk Badge ───────────────────────────────────────────────
const riskMap: Record<string, BadgeProps['variant']> = { LOW: 'green', MEDIUM: 'yellow', HIGH: 'red', CRITICAL: 'red' };
export function RiskBadge({ level }: { level: string }) {
  return <Badge label={level} variant={riskMap[level] || 'gray'} />;
}

// ─── Spinner ──────────────────────────────────────────────────
export function Spinner({ size = 'md', className = '' }: { size?: 'sm' | 'md' | 'lg'; className?: string }) {
  const sizes = { sm: 'w-4 h-4 border-2', md: 'w-6 h-6 border-2', lg: 'w-10 h-10 border-[3px]' };
  return <div className={`${sizes[size]} border-blue-600 border-t-transparent rounded-full animate-spin ${className}`} />;
}

export function PageLoader() {
  return (
    <div className="flex-1 flex items-center justify-center py-20">
      <div className="flex flex-col items-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm text-gray-400">Loading…</p>
      </div>
    </div>
  );
}

// ─── Empty State ──────────────────────────────────────────────
interface EmptyStateProps { icon: ReactNode; title: string; description: string; action?: ReactNode; }
export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center text-gray-400 mb-4">{icon}</div>
      <h3 className="text-sm font-semibold text-gray-700 mb-1">{title}</h3>
      <p className="text-xs text-gray-500 max-w-xs mb-5">{description}</p>
      {action}
    </div>
  );
}

// ─── Modal ────────────────────────────────────────────────────
import { X } from 'lucide-react';
interface ModalProps { open: boolean; onClose: () => void; title: string; children: ReactNode; size?: 'sm' | 'md' | 'lg'; }
export function Modal({ open, onClose, title, children, size = 'md' }: ModalProps) {
  if (!open) return null;
  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl' };
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} onClick={onClose} className="absolute inset-0 bg-black/30 backdrop-blur-sm" />
      <motion.div initial={{ opacity: 0, scale: 0.96, y: 8 }} animate={{ opacity: 1, scale: 1, y: 0 }} className={`relative bg-white rounded-2xl shadow-modal w-full ${widths[size]} z-10 overflow-hidden`}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 transition-colors"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-6">{children}</div>
      </motion.div>
    </div>
  );
}

// ─── Confirm Modal ────────────────────────────────────────────
interface ConfirmModalProps { open: boolean; onClose: () => void; onConfirm: () => void; title: string; message: string; confirmLabel?: string; danger?: boolean; loading?: boolean; }
export function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel = 'Confirm', danger = false, loading }: ConfirmModalProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-sm text-gray-600 mb-5">{message}</p>
      <div className="flex gap-3 justify-end">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={onConfirm} disabled={loading} className={danger ? 'btn-danger' : 'btn-primary'}>
          {loading ? <Spinner size="sm" /> : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

// ─── Pagination ───────────────────────────────────────────────
interface PaginationProps { page: number; pages: number; total: number; limit: number; onChange: (p: number) => void; }
export function Pagination({ page, pages, total, limit, onChange }: PaginationProps) {
  if (pages <= 1) return null;
  const from = (page - 1) * limit + 1;
  const to   = Math.min(page * limit, total);
  return (
    <div className="flex items-center justify-between pt-4 border-t border-gray-100">
      <p className="text-xs text-gray-500">Showing {from}–{to} of {total}</p>
      <div className="flex gap-1">
        <button onClick={() => onChange(page - 1)} disabled={page === 1} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">Prev</button>
        {Array.from({ length: Math.min(5, pages) }, (_, i) => {
          const p = page <= 3 ? i + 1 : page - 2 + i;
          if (p < 1 || p > pages) return null;
          return (
            <button key={p} onClick={() => onChange(p)} className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${p === page ? 'bg-blue-600 text-white border-blue-600' : 'border-gray-200 hover:bg-gray-50'}`}>{p}</button>
          );
        })}
        <button onClick={() => onChange(page + 1)} disabled={page === pages} className="px-3 py-1.5 rounded-lg text-xs font-medium border border-gray-200 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">Next</button>
      </div>
    </div>
  );
}
