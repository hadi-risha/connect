import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

export interface Tip { icon: LucideIcon; title: string; text: string; to: string; cta: string }

/** A short "getting started" card for first-time users. It can be dismissed and stays dismissed. */
export function GettingStarted({ storageKey, title, tips }: { storageKey: string; title: string; tips: Tip[] }) {
  const key = `connect-tips-${storageKey}`;
  const [hidden, setHidden] = useState(() => {
    try { return localStorage.getItem(key) === '1'; } catch { return false; }
  });
  if (hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try { localStorage.setItem(key, '1'); } catch { /* not remembered in private mode */ }
  };

  return (
    <section aria-label={title} className="relative rounded-3xl border border-accent/30 bg-surface p-6 shadow-card sm:p-8">
      <button onClick={dismiss} aria-label="Dismiss tips" className="absolute right-4 top-4 grid size-8 place-items-center rounded-full text-muted hover:bg-surface-2">
        <X className="size-4" />
      </button>
      <h2 className="font-serif text-2xl text-ink">{title}</h2>
      <ul className="mt-5 grid gap-4 md:grid-cols-3">
        {tips.map(({ icon: Icon, title: t, text, to, cta }, i) => (
          <li key={t} className="rounded-2xl bg-surface-2 p-5">
            <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-accent">
              <Icon className="size-4" aria-hidden /> Step {i + 1}
            </span>
            <h3 className="mt-3 font-semibold text-ink">{t}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
            <Link to={to} className="mt-3 inline-block text-sm font-semibold text-accent hover:underline">{cta}</Link>
          </li>
        ))}
      </ul>
      <button onClick={dismiss} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-ink">
        <Check className="size-4" aria-hidden /> Got it, do not show again
      </button>
    </section>
  );
}
