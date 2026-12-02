import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CalendarCheck, CalendarX, CheckCheck, Hourglass, ChevronLeft, ChevronRight } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { BookingCard } from '@/components/booking/BookingCard';
import { CancelDialog } from '@/components/booking/CancelDialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button, LinkButton } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import type { Booking, BookingTab } from '@/types/booking';
import type { Paginated } from '@/types/session';

const tabs: { id: BookingTab; label: string; icon: typeof CalendarCheck; empty: [string, string] }[] = [
  { id: 'upcoming', label: 'Upcoming', icon: CalendarCheck, empty: ['Nothing booked yet', 'When you book a session, it shows up here with a button to join the video room.'] },
  { id: 'pending', label: 'Awaiting payment', icon: Hourglass, empty: ['No unpaid bookings', 'Seats you have started booking but not paid for appear here for 15 minutes.'] },
  { id: 'completed', label: 'Completed', icon: CheckCheck, empty: ['No finished sessions', 'Sessions you have attended will be listed here.'] },
  { id: 'cancelled', label: 'Cancelled', icon: CalendarX, empty: ['No cancellations', 'Cancelled bookings and their refunds are listed here.'] },
];

/** The bookings list for a student, or for an instructor (the same page, a different endpoint). */
export default function Bookings({ asInstructor = false }: { asInstructor?: boolean }) {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as BookingTab) || 'upcoming';
  const page = Number(params.get('page') ?? 1);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const endpoint = asInstructor ? '/bookings/instructor' : '/bookings/mine';

  const list = useApi(() => get<Paginated<Booking>>(endpoint, { tab, page, limit: 8 }), `${endpoint}${tab}${page}`);
  const go = (patch: Record<string, string>) => setParams({ tab, ...(page > 1 ? { page: String(page) } : {}), ...patch }, { replace: true });
  const current = tabs.find((t) => t.id === tab) ?? tabs[0];

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl text-ink sm:text-5xl">{asInstructor ? 'Bookings' : 'My bookings'}</h1>
      <p className="mt-2 text-muted">{asInstructor ? 'Everyone who has booked your sessions.' : 'Join your video rooms, pay for held seats, or cancel if plans change.'}</p>

      <div role="tablist" aria-label="Booking status" className="mt-8 flex gap-2 overflow-x-auto pb-1">
        {tabs.filter((t) => !(asInstructor && t.id === 'pending')).map((t) => (
          <button key={t.id} role="tab" aria-selected={t.id === tab} onClick={() => setParams({ tab: t.id }, { replace: true })}
            className={`inline-flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium transition ${t.id === tab ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-ink hover:bg-surface-2'}`}>
            <t.icon className="size-4" aria-hidden /> {t.label}
          </button>
        ))}
      </div>

      <div className="mt-8 space-y-4" aria-live="polite">
        {list.loading && !list.data ? <Spinner label="Loading bookings" /> : null}
        {list.error ? <EmptyState icon={CalendarX} title="Could not load bookings" text={list.error} action={<Button onClick={list.reload}>Try again</Button>} /> : null}
        {list.data?.items.map((b) => <BookingCard key={b._id} booking={b} asInstructor={asInstructor} onCancel={setCancelling} />)}
        {list.data && list.data.items.length === 0 ? (
          <EmptyState icon={current.icon} title={current.empty[0]} text={current.empty[1]}
            action={!asInstructor && tab === 'upcoming' ? <LinkButton to="/sessions">Browse sessions</LinkButton> : undefined} />
        ) : null}
      </div>

      {list.data && list.data.totalPages > 1 ? (
        <nav className="mt-8 flex items-center justify-center gap-3" aria-label="Pages">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => go({ page: String(page - 1) })}><ChevronLeft className="size-4" aria-hidden /> Previous</Button>
          <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => go({ page: String(page + 1) })}>Next <ChevronRight className="size-4" aria-hidden /></Button>
        </nav>
      ) : null}

      <CancelDialog booking={cancelling} asInstructor={asInstructor} onClose={() => setCancelling(null)}
        onDone={() => { setCancelling(null); list.reload(); }} />
    </div>
  );
}
