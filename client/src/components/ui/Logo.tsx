import { Link } from 'react-router-dom';

/** The Connect wordmark: white letters, orange "o", in the logo typeface. */
export function Logo({ to = '/', size = 'md', onDark = true }: { to?: string; size?: 'sm' | 'md' | 'lg'; onDark?: boolean }) {
  const text = { sm: 'text-xl', md: 'text-2xl sm:text-3xl', lg: 'text-4xl' }[size];
  return (
    <Link
      to={to}
      aria-label="Connect home"
      className={`font-logo font-bold tracking-tight ${text} ${onDark ? 'text-white' : 'text-ink'}`}
    >
      C<span className="text-accent">o</span>nnect
    </Link>
  );
}
