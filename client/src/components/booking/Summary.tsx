import { CalendarDays, Clock, Users } from 'lucide-react';
import { categoryGradient, dayOf, duration, initials, money, sessionKind, timeOf } from '@/lib/format';
import type { Category } from '@/types/session';

/** The "what you are booking" card shown on the book and pay pages. */
export function BookingSummary({ title, category, instructor, startAt, endAt, minutes, max, amountCents, currency }: {
  title: string; category: string; instructor: string; startAt: string; endAt: string;
  minutes: number; max: number; amountCents: number; currency: string;
}) {
  return (
    <div className="overflow-hidden rounded-3xl border border-line bg-surface shadow-card">
      <div className="h-24" style={{ background: categoryGradient(category as Category) }} />
      <div className="p-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">{category}</p>
        <h2 className="mt-1 font-serif text-xl leading-snug text-ink">{title}</h2>
        <p className="mt-4 flex items-center gap-3 text-sm text-ink">
          <span className="grid size-8 place-items-center rounded-full bg-brand text-xs font-bold text-white">{initials(instructor)}</span>
          {instructor}
        </p>
        <ul className="mt-5 space-y-2.5 border-t border-line pt-5 text-sm text-muted">
          <li className="flex items-center gap-3"><CalendarDays className="size-4 shrink-0" aria-hidden /><span className="text-ink">{dayOf(startAt)}</span></li>
          <li className="flex items-center gap-3"><Clock className="size-4 shrink-0" aria-hidden /><span className="text-ink">{timeOf(startAt)} to {timeOf(endAt)}</span> ({duration(minutes)})</li>
          <li className="flex items-center gap-3"><Users className="size-4 shrink-0" aria-hidden />{sessionKind(max)}</li>
        </ul>
        <div className="mt-5 flex items-center justify-between border-t border-line pt-5">
          <span className="text-sm text-muted">Total</span>
          <span className="text-2xl font-semibold text-ink">{money(amountCents, currency)}</span>
        </div>
      </div>
    </div>
  );
}
