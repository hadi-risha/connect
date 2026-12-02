import { Link } from 'react-router-dom';
import { ArrowRight, CalendarCheck, MessagesSquare, Search, Sparkles } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useAppSelector } from '@/hooks/redux';
import { GettingStarted } from '@/components/ui/Onboarding';
import { SessionCard, SessionCardSkeleton } from '@/components/session/SessionCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { LinkButton } from '@/components/ui/Button';
import { CATEGORIES, type SessionListItem } from '@/types/session';

export default function StudentHome() {
  const user = useAppSelector((s) => s.auth.user)!;
  const picks = useApi(() => get<{ sessions: SessionListItem[] }>('/sessions/recommended', { limit: 6 }), user.id);

  return (
    <div className="mx-auto max-w-7xl space-y-12 px-4 py-10 sm:px-6">
      <header className="flex flex-col justify-between gap-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-accent">Student</p>
          <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">Hello, {user.name.split(' ')[0]}</h1>
          <p className="mt-2 text-muted">Here is what we picked for you today.</p>
        </div>
        <LinkButton to="/sessions" variant="mint" size="lg"><Search className="size-4" aria-hidden /> Browse all sessions</LinkButton>
      </header>

      <GettingStarted
        storageKey="student"
        title="Getting started on Connect"
        tips={[
          { icon: Search, title: 'Find something to learn', text: 'Search or pick a subject. Each session tells you the length, price and whether it is a group.', to: '/sessions', cta: 'Browse sessions' },
          { icon: CalendarCheck, title: 'Book a time', text: 'Choose a day and a time, then pay. Your seat is held for 15 minutes while you do.', to: '/how-it-works', cta: 'See how booking works' },
          { icon: MessagesSquare, title: 'Say hello', text: 'After you book, you can chat with your instructor before the session starts.', to: '/sessions', cta: 'Find an instructor' },
        ]}
      />

      <section>
        <div className="flex items-end justify-between gap-4">
          <h2 className="flex items-center gap-2 font-serif text-2xl text-ink"><Sparkles className="size-5 text-accent" aria-hidden /> Recommended for you</h2>
          <Link to="/sessions" className="inline-flex items-center gap-1 text-sm font-semibold text-accent hover:underline">See all <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {picks.loading && !picks.data ? Array.from({ length: 3 }, (_, i) => <SessionCardSkeleton key={i} />) : null}
          {picks.data?.sessions.map((s) => <SessionCard key={s._id} session={s} />)}
        </div>
        {picks.data && picks.data.sessions.length === 0 ? (
          <div className="mt-6"><EmptyState icon={Sparkles} title="Nothing to recommend yet" text="Search for a few topics or book a session and we will start suggesting more like it."
            action={<LinkButton to="/sessions">Browse sessions</LinkButton>} /></div>
        ) : null}
      </section>

      <section>
        <h2 className="font-serif text-2xl text-ink">Browse by subject</h2>
        <ul className="mt-5 flex flex-wrap gap-3">
          {CATEGORIES.map((c) => (
            <li key={c}>
              <Link to={`/sessions?category=${encodeURIComponent(c)}`} className="inline-block rounded-full border border-line bg-surface px-5 py-2.5 text-sm font-medium text-ink transition hover:border-accent hover:text-accent">{c}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
