import { Link, Outlet } from 'react-router-dom';
import { ArrowLeft, CalendarCheck, MessagesSquare, Video } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const points = [
  { icon: CalendarCheck, text: 'Pick a time that suits you and book in a minute' },
  { icon: Video, text: 'Meet live, one to one or in a small group' },
  { icon: MessagesSquare, text: 'Keep talking with your instructor in chat' },
];

/** Split screen: brand panel on the left (hidden on small screens), the form on the right. */
export function AuthLayout() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1fr_minmax(0,560px)]">
      <aside className="relative hidden overflow-hidden bg-brand p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-30" aria-hidden />
        <div className="relative"><Logo size="lg" /></div>
        <div className="relative max-w-md">
          <h2 className="font-serif text-5xl leading-[1.1]">
            Learn from people who{' '}
            <span className="underline decoration-accent decoration-4 underline-offset-8">do</span> the work.
          </h2>
          <ul className="mt-10 space-y-4">
            {points.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-4 text-white/80">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-white/10 text-mint">
                  <Icon className="size-5" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-sm text-white/50">Live sessions with expert instructors.</p>
      </aside>

      <div className="flex flex-col bg-bg">
        <div className="flex items-center justify-between px-5 py-4 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink">
            <ArrowLeft className="size-4" aria-hidden /> Back to home
          </Link>
          <div className="flex items-center gap-1">
            <span className="lg:hidden"><Logo size="sm" onDark={false} /></span>
            <ThemeToggle className="!text-ink/70 hover:!bg-surface-2 hover:!text-ink" />
          </div>
        </div>
        <div className="flex flex-1 items-center justify-center px-5 pb-12 sm:px-8">
          <div className="rise w-full max-w-md">
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  );
}
