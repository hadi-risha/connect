import { CalendarCheck, CircleDollarSign, Hourglass, RotateCcw, Wallet } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import { LinkButton } from '@/components/ui/Button';
import { money } from '@/lib/format';
import type { Earnings as E } from '@/types/instructor';

export default function Earnings() {
  const e = useApi(() => get<{ earnings: E }>('/bookings/instructor/earnings').then((r) => r.earnings), 'earnings');
  if (e.loading && !e.data) return <Spinner label="Loading earnings" />;
  const d = e.data;
  const cards = d ? [
    { icon: CircleDollarSign, label: 'Earned', value: money(d.earnedCents, d.currency), note: `${d.completedCount} finished session${d.completedCount === 1 ? '' : 's'}`, tone: 'text-mint' },
    { icon: Hourglass, label: 'Coming up', value: money(d.upcomingCents, d.currency), note: `${d.upcomingCount} paid booking${d.upcomingCount === 1 ? '' : 's'} still to teach`, tone: 'text-accent' },
    { icon: RotateCcw, label: 'Refunded', value: money(d.refundedCents, d.currency), note: 'Returned to students', tone: 'text-muted' },
  ] : [];
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl text-ink sm:text-5xl">Earnings</h1>
      <p className="mt-2 text-muted">What you have earned from finished sessions, and what is on its way.</p>
      {d && d.completedCount === 0 && d.upcomingCount === 0 ? (
        <div className="mt-8"><EmptyState icon={Wallet} title="No earnings yet" text="Once students book and you teach your first session, your earnings show up here."
          action={<LinkButton to="/instructor/sessions">Check my sessions</LinkButton>} /></div>
      ) : (
        <ul className="mt-8 grid gap-5 sm:grid-cols-3">
          {cards.map(({ icon: Icon, label, value, note, tone }) => (
            <li key={label} className="rounded-3xl border border-line bg-surface p-6 shadow-card">
              <Icon className={`size-6 ${tone}`} aria-hidden />
              <p className="mt-4 text-sm text-muted">{label}</p>
              <p className="mt-1 text-3xl font-semibold text-ink">{value}</p>
              <p className="mt-2 text-xs text-muted">{note}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-8 flex items-start gap-2 text-sm text-muted"><CalendarCheck className="mt-0.5 size-4 shrink-0" aria-hidden />
        Earnings count once a session is finished, or when a student cancels late and the refund is partial or none.</p>
    </div>
  );
}
