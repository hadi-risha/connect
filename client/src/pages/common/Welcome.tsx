import { useLocation } from 'react-router-dom';
import { CalendarCheck, MessagesSquare, Search, Sparkles } from 'lucide-react';
import { useAppSelector } from '@/hooks/redux';
import { LinkButton } from '@/components/ui/Button';

/** Temporary signed-in home. Each role gets its real home as its phase is built. */
export default function Welcome() {
  const user = useAppSelector((s) => s.auth.user);
  const first = (useLocation().state as { first?: boolean } | null)?.first;
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wider text-accent">{user?.role}</p>
      <h1 className="mt-2 font-serif text-4xl text-ink sm:text-5xl">
        {first ? 'Welcome to Connect' : 'Welcome back'}, {user?.name.split(' ')[0]}
      </h1>
      <p className="mt-3 max-w-xl text-muted">You are signed in. Your home page is being built, and here is what is coming up.</p>
      <ul className="mt-10 grid gap-4 sm:grid-cols-3">
        {[
          { icon: Search, t: 'Browse sessions' },
          { icon: CalendarCheck, t: 'Book a time' },
          { icon: MessagesSquare, t: 'Chat with instructors' },
        ].map(({ icon: Icon, t }) => (
          <li key={t} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-5 shadow-card">
            <Icon className="size-5 text-accent" aria-hidden /> <span className="font-medium text-ink">{t}</span>
          </li>
        ))}
      </ul>
      <div className="mt-10"><LinkButton to="/sessions" variant="mint"><Sparkles className="size-4" aria-hidden /> Explore sessions</LinkButton></div>
    </div>
  );
}
