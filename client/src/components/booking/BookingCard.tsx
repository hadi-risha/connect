import { Link } from 'react-router-dom';
import { CalendarDays, Clock, Video } from 'lucide-react';
import { Button, LinkButton } from '@/components/ui/Button';
import { categoryGradient, dayOf, duration, initials, money, timeOf } from '@/lib/format';
import type { Booking } from '@/types/booking';
import type { Category } from '@/types/session';

const badge: Record<string, { text: string; cls: string }> = {
  pending_payment: { text: 'Awaiting payment', cls: 'bg-amber-500/15 text-amber-700 dark:text-amber-300' },
  confirmed: { text: 'Confirmed', cls: 'bg-mint/20 text-[#0b7a55] dark:text-mint' },
  completed: { text: 'Completed', cls: 'bg-surface-2 text-muted' },
  cancelled: { text: 'Cancelled', cls: 'bg-coral/15 text-coral' },
};

export function BookingCard({ booking: b, asInstructor, onCancel }: { booking: Booking; asInstructor?: boolean; onCancel: (b: Booking) => void }) {
  const other = asInstructor ? b.student : b.instructor;
  const status = badge[b.status];
  const group = b.session.maxParticipants > 1;
  return (
    <article className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card sm:flex-row">
      <div className="h-20 shrink-0 sm:h-auto sm:w-40" style={{ background: categoryGradient(b.session.category as Category) }} />
      <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.cls}`}>{status.text}</span>
            {group ? <span className="rounded-full bg-surface-2 px-3 py-1 text-xs text-muted">Group{b.participantCount ? ` · ${b.participantCount} booked` : ''}</span> : null}
          </div>
          <Link to={`/sessions/${b.session._id}`} className="mt-2 block truncate font-serif text-xl text-ink hover:text-accent">{b.session.title}</Link>
          <p className="mt-1 flex items-center gap-2 text-sm text-muted">
            <span className="grid size-6 place-items-center rounded-full bg-brand text-[10px] font-bold text-white">{initials(other.name)}</span>
            {asInstructor ? 'with' : 'by'} {other.name}
          </p>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
            <li className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" aria-hidden />{dayOf(b.startAt, 'short')}</li>
            <li className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{timeOf(b.startAt)} · {duration(b.session.durationMinutes)}</li>
          </ul>
        </div>
        <div className="flex shrink-0 flex-col gap-2 lg:items-end">
          <p className="text-lg font-semibold text-ink">
            {money(b.amountCents, b.currency)}
            {b.refundedCents > 0 ? <span className="ml-2 text-xs font-normal text-muted">{money(b.refundedCents, b.currency)} refunded</span> : null}
          </p>
          <div className="flex flex-wrap gap-2">
            {b.status === 'pending_payment' && !asInstructor ? <LinkButton to={`/pay/${b._id}`} size="sm">Pay now</LinkButton> : null}
            {b.status === 'confirmed' && b.call ? (
              b.call.canJoinNow ? (
                <LinkButton to={`/call/${encodeURIComponent(b.call.roomKey)}`} variant="mint" size="sm"><Video className="size-4" aria-hidden /> Join video room</LinkButton>
              ) : (
                <Button size="sm" variant="outline" disabled title="The room opens 10 minutes before the start">Opens at {timeOf(b.call.opensAt)}</Button>
              )
            ) : null}
            {b.canCancel ? <Button size="sm" variant="ghost" onClick={() => onCancel(b)}>Cancel</Button> : null}
          </div>
        </div>
      </div>
    </article>
  );
}
