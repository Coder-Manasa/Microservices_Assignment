import type { CurrencyCode, ExpiryStatus } from '../types';

export function getDaysUntilExpiry(expiryDate: string): number | null {
  if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) return null;
  const now = new Date();
  const todayUtc = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const [y, m, d] = expiryDate.split('-').map(Number);
  const targetUtc = Date.UTC(y, m - 1, d);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function getExpiryStatus(expiryDate: string): {
  status: ExpiryStatus;
  daysLeft: number | null;
  label: string;
} {
  const daysLeft = getDaysUntilExpiry(expiryDate);
  if (daysLeft === null) {
    return { status: 'none', daysLeft: null, label: 'No expiry' };
  }
  if (daysLeft < 0) {
    return {
      status: 'expired',
      daysLeft,
      label: `Expired ${Math.abs(daysLeft)}d ago`,
    };
  }
  if (daysLeft === 0) {
    return { status: 'expiring', daysLeft: 0, label: 'Expires today' };
  }
  if (daysLeft <= 30) {
    return { status: 'expiring', daysLeft, label: `Expires in ${daysLeft}d` };
  }
  return { status: 'valid', daysLeft, label: `Valid · ${daysLeft}d left` };
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return '—';
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const CURRENCY_SYMBOLS: Record<CurrencyCode, string> = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  INR: '₹',
  AUD: 'A$',
  CAD: 'C$',
};

export function formatCurrency(amount: number, currency: CurrencyCode = 'USD'): string {
  const symbol = CURRENCY_SYMBOLS[currency] || '$';
  const rounded = Math.round(Number(amount) || 0);
  return `${symbol}${rounded.toLocaleString('en-US')}`;
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
