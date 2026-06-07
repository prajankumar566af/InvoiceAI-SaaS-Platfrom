// src/utils/format.ts

/**
 * Format number as Indian Rupees
 */
export function formatINR(amount: number | string): string {
  const n = Number(amount) || 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(n);
}

/**
 * Format number with Indian comma system (1,00,000)
 */
export function formatNumber(n: number | string): string {
  return Number(n || 0).toLocaleString('en-IN');
}

/**
 * Compact format: 1,20,000 → ₹1.2L, 12,00,000 → ₹1.2Cr
 */
export function formatCompactINR(amount: number | string): string {
  const n = Number(amount) || 0;
  if (n >= 1_00_00_000) return `₹${(n / 1_00_00_000).toFixed(1)}Cr`;
  if (n >= 1_00_000)    return `₹${(n / 1_00_000).toFixed(1)}L`;
  if (n >= 1_000)       return `₹${(n / 1_000).toFixed(1)}K`;
  return formatINR(n);
}

/**
 * Format date as "12 May 2025"
 */
export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Format date as "12 May 2025, 2:30 PM"
 */
export function formatDateTime(date: string | Date): string {
  return new Date(date).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/**
 * Relative time: "2 hours ago", "in 3 days"
 */
export function formatRelative(date: string | Date): string {
  const diff = Date.now() - new Date(date).getTime();
  const absDiff = Math.abs(diff);
  const future = diff < 0;
  const prefix = future ? 'in ' : '';
  const suffix = future ? '' : ' ago';

  const mins = Math.floor(absDiff / 60000);
  const hrs  = Math.floor(absDiff / 3600000);
  const days = Math.floor(absDiff / 86400000);

  if (mins < 1)   return 'just now';
  if (mins < 60)  return `${prefix}${mins}m${suffix}`;
  if (hrs < 24)   return `${prefix}${hrs}h${suffix}`;
  if (days < 30)  return `${prefix}${days}d${suffix}`;
  return formatDate(date);
}

/**
 * Days until/since due date
 */
export function getDueDays(dueDate: string | Date): { days: number; label: string; color: string } {
  const days = Math.floor((new Date(dueDate).getTime() - Date.now()) / 86400000);
  if (days > 7)  return { days, label: `Due in ${days}d`,    color: 'text-gray-500' };
  if (days > 0)  return { days, label: `Due in ${days}d`,    color: 'text-yellow-600' };
  if (days === 0)return { days, label: 'Due today',           color: 'text-orange-500' };
  return           { days, label: `${Math.abs(days)}d overdue`, color: 'text-red-600' };
}

/**
 * Get user initials
 */
export function getInitials(firstName: string, lastName: string): string {
  return `${firstName?.[0] || ''}${lastName?.[0] || ''}`.toUpperCase();
}

/**
 * Truncate text
 */
export function truncate(text: string, maxLen = 40): string {
  return text.length > maxLen ? text.slice(0, maxLen) + '…' : text;
}

/**
 * cn — conditional classnames helper
 */
export function cn(...classes: (string | undefined | null | false)[]): string {
  return classes.filter(Boolean).join(' ');
}
