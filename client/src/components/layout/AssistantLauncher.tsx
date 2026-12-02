import { Link, useLocation } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useAppSelector } from '@/hooks/redux';

/** A round button, bottom right, that opens the support assistant. Hidden where it would be in the way. */
export function AssistantLauncher() {
  const user = useAppSelector((s) => s.auth.user);
  const { pathname } = useLocation();
  if (!user || user.role === 'admin') return null;
  if (pathname.startsWith('/assistant') || pathname.startsWith('/chat') || pathname.startsWith('/call')) return null;
  return (
    <Link to="/assistant" aria-label="Ask Connect, the support assistant"
      className="fixed bottom-5 right-5 z-30 inline-flex h-14 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-accent-ink shadow-card transition hover:brightness-110 sm:bottom-7 sm:right-7">
      <Sparkles className="size-5" aria-hidden /> <span className="hidden sm:inline">Ask Connect</span>
    </Link>
  );
}
