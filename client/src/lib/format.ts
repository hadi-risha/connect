import type { Category } from '@/types/session';

export const money = (cents: number, currency = 'usd') =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  }).format(cents / 100);

export const duration = (minutes: number) => {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return [h ? `${h} h` : '', m ? `${m} min` : ''].filter(Boolean).join(' ');
};

export const timeOf = (iso: string) =>
  new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export const dayOf = (iso: string, style: 'long' | 'short' = 'long') =>
  new Intl.DateTimeFormat(undefined, {
    weekday: style,
    month: style,
    day: 'numeric',
  }).format(new Date(iso));

/** Local calendar day as YYYY-MM-DD, used to group slots. */
export const dayKey = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const sessionKind = (max: number) => (max === 1 ? 'One to one' : `Group of up to ${max}`);

/** Each subject gets its own colour pair so cards without a photo still look distinct. */
const palette: Record<Category, [string, string]> = {
  Science: ['#0ea5a4', '#064e4b'],
  Technology: ['#6366f1', '#1e1b4b'],
  Mathematics: ['#f59e0b', '#78350f'],
  History: ['#b45309', '#451a03'],
  Languages: ['#ec4899', '#500724'],
  Business: ['#0284c7', '#082f49'],
  Finance: ['#16a34a', '#052e16'],
  'Personal development': ['#ff5a1f', '#431407'],
  Arts: ['#a855f7', '#3b0764'],
};
export const categoryGradient = (c: Category) => {
  const [a, b] = palette[c] ?? ['#ff5a1f', '#051e30'];
  return `linear-gradient(135deg, ${a}, ${b})`;
};

export const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
