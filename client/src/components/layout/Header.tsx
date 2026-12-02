import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Bell, LogOut, Menu, MessageCircle, X } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { LinkButton } from '@/components/ui/Button';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { logout } from '@/store/authSlice';

const baseLinks = [
  { to: '/sessions', label: 'Browse sessions' },
  { to: '/how-it-works', label: 'How it works' },
];

/** Dark navy bar that stays the same in light and dark mode, like the original site. */
export function Header() {
  const [open, setOpen] = useState(false);
  const user = useAppSelector((s) => s.auth.user);
  const live = useAppSelector((s) => s.live);
  const dispatch = useAppDispatch();
  const navigate = useNavigate();

  const signOut = async () => {
    await dispatch(logout());
    setOpen(false);
    navigate('/');
  };

  const links = user && user.role !== 'admin'
    ? [...baseLinks, { to: `/${user.role}/bookings`, label: 'My bookings' }]
    : baseLinks;

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `rounded-full px-4 py-2 text-sm font-medium transition ${
      isActive ? 'bg-white/10 text-white' : 'text-white/70 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-brand text-white shadow-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Logo />

        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {links.map((l) => (
            <NavLink key={l.to} to={l.to} className={linkClass}>
              {l.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <ThemeToggle />
          {user ? (
            <>
              {user.role !== 'admin' ? <Badge to="/chat" label="Chat" count={live.chat}><MessageCircle className="size-5" /></Badge> : null}
              <Badge to="/notifications" label="Notifications" count={live.notifications}><Bell className="size-5" /></Badge>
              <Link
                to={`/${user.role}/home`}
                className="flex items-center gap-2 rounded-full bg-white/10 py-1.5 pl-1.5 pr-4 text-sm font-medium hover:bg-white/15"
              >
                <span className="grid size-7 place-items-center rounded-full bg-accent text-xs font-bold text-accent-ink">
                  {user.name.charAt(0).toUpperCase()}
                </span>
                {user.name.split(' ')[0]}
              </Link>
              <button
                onClick={signOut}
                aria-label="Log out"
                className="grid size-10 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
              >
                <LogOut className="size-5" />
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="rounded-full px-4 py-2 text-sm font-medium text-white/80 hover:text-white">
                Log in
              </Link>
              <LinkButton to="/signup" size="sm">
                Sign up free
              </LinkButton>
            </>
          )}
        </div>

        <div className="flex items-center gap-1 md:hidden">
          <ThemeToggle />
          <button
            onClick={() => setOpen((o) => !o)}
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
            className="grid size-10 place-items-center rounded-full hover:bg-white/10"
          >
            {open ? <X className="size-6" /> : <Menu className="size-6" />}
          </button>
        </div>
      </div>

      {open ? (
        <div className="border-t border-white/10 px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {links.map((l) => (
              <NavLink key={l.to} to={l.to} className={linkClass} onClick={() => setOpen(false)}>
                {l.label}
              </NavLink>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2">
            {user ? (
              <>
                <LinkButton to={`/${user.role}/home`} onClick={() => setOpen(false)}>
                  Go to my home
                </LinkButton>
                <button onClick={signOut} className="h-11 rounded-full border border-white/20 text-sm font-medium">
                  Log out
                </button>
              </>
            ) : (
              <>
                <LinkButton to="/signup" onClick={() => setOpen(false)}>
                  Sign up free
                </LinkButton>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="grid h-11 place-items-center rounded-full border border-white/20 text-sm font-medium"
                >
                  Log in
                </Link>
              </>
            )}
          </div>
        </div>
      ) : null}
    </header>
  );
}

function Badge({ to, label, count, children }: { to: string; label: string; count: number; children: React.ReactNode }) {
  return (
    <Link to={to} aria-label={count ? `${label}, ${count} unread` : label}
      className="relative grid size-10 place-items-center rounded-full text-white/75 hover:bg-white/10 hover:text-white">
      {children}
      {count > 0 ? (
        <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-accent px-1 text-[10px] font-bold leading-4 text-accent-ink">{count > 9 ? '9+' : count}</span>
      ) : null}
    </Link>
  );
}
