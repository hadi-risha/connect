import { Link } from 'react-router-dom';
import { CalendarCheck, CalendarClock, MessagesSquare, Plus, Presentation, Wallet } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useAppSelector } from '@/hooks/redux';
import { GettingStarted } from '@/components/ui/Onboarding';
import { LinkButton } from '@/components/ui/Button';
import { BookingCard } from '@/components/booking/BookingCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { money } from '@/lib/format';
import type { Booking } from '@/types/booking';
import type { Earnings } from '@/types/instructor';
import type { Paginated } from '@/types/session';

export default function InstructorHome() {
  const user = useAppSelector((s) => s.auth.user)!;
  const earnings = useApi(() => get<{ earnings: Earnings }>('/bookings/instructor/earnings').then((r) => r.earnings), user.id);
  const next = useApi(() => get<Paginated<Booking>>('/bookings/instructor', { tab: 'upcoming', limit: 3 }), user.id);
  const e = earnings.data;

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
      <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-accent">Instructor</p>
          <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">Hello, {user.name.split(' ')[0]}</h1>
          <p className="mt-2 text-muted">Here is how your teaching is going.</p>
        </div>
        <LinkButton to="/instructor/sessions/new" size="lg"><Plus className="size-4" aria-hidden /> New session</LinkButton>
      </header>

      <GettingStarted storageKey="instructor" title="Get your first booking"
        tips={[
          { icon: Presentation, title: 'Create a session', text: 'Pick a subject, a price and how long it lasts.', to: '/instructor/sessions/new', cta: 'Create a session' },
          { icon: CalendarClock, title: 'Set your weekly hours', text: 'Add the times you are free. Students can only book those.', to: '/instructor/sessions', cta: 'See my sessions' },
          { icon: MessagesSquare, title: 'Say hello', text: 'Students who book can chat with you before the session.', to: '/chat', cta: 'Open chat' },
        ]} />

      <ul className="grid gap-5 sm:grid-cols-3">
        {[
          { icon: Wallet, label: 'Earned', value: e ? money(e.earnedCents, e.currency) : '–', to: '/instructor/earnings' },
          { icon: CalendarCheck, label: 'Upcoming bookings', value: e ? String(e.upcomingCount) : '–', to: '/instructor/bookings' },
          { icon: Presentation, label: 'Finished sessions', value: e ? String(e.completedCount) : '–', to: '/instructor/bookings?tab=completed' },
        ].map(({ icon: Icon, label, value, to }) => (
          <li key={label}>
            <Link to={to} className="block rounded-3xl border border-line bg-surface p-6 shadow-card transition hover:border-accent/50">
              <Icon className="size-6 text-accent" aria-hidden />
              <p className="mt-4 text-sm text-muted">{label}</p>
              <p className="mt-1 text-3xl font-semibold text-ink">{value}</p>
            </Link>
          </li>
        ))}
      </ul>

      <section>
        <div className="flex items-end justify-between">
          <h2 className="font-serif text-2xl text-ink">Next up</h2>
          <Link to="/instructor/bookings" className="text-sm font-semibold text-accent hover:underline">All bookings</Link>
        </div>
        <div className="mt-5 space-y-4">
          {next.data?.items.map((b) => <BookingCard key={b._id} booking={b} asInstructor onCancel={() => undefined} />)}
          {next.data && next.data.items.length === 0 ? (
            <EmptyState icon={CalendarCheck} title="No upcoming bookings" text="When a student books one of your sessions, it shows up here." />
          ) : null}
        </div>
      </section>
    </div>
  );
}
