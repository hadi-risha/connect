import { Link } from 'react-router-dom';
import { Clock, Users } from 'lucide-react';
import { thumb } from '@/lib/upload';
import { categoryGradient, duration, initials, money, sessionKind } from '@/lib/format';
import type { SessionListItem } from '@/types/session';

export function SessionCard({ session: s }: { session: SessionListItem }) {
  return (
    <Link
      to={`/sessions/${s._id}`}
      className="group flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card transition hover:-translate-y-1 hover:border-accent/50"
    >
      <div className="relative aspect-[16/9] overflow-hidden" style={{ background: categoryGradient(s.category) }}>
        {s.thumbnailUrl ? (
          <img src={thumb(s.thumbnailUrl, 640)} alt="" loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-105" />
        ) : (
          <span className="absolute -bottom-4 -right-2 select-none font-serif text-[7rem] leading-none text-white/15" aria-hidden>
            {s.category.charAt(0)}
          </span>
        )}
        <span className="absolute left-3 top-3 rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-white backdrop-blur">
          {s.category}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="line-clamp-2 font-serif text-lg leading-snug text-ink">{s.title}</h3>
        <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-muted">{s.description}</p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-1.5"><Clock className="size-3.5" aria-hidden />{duration(s.durationMinutes)}</span>
          <span className="inline-flex items-center gap-1.5"><Users className="size-3.5" aria-hidden />{sessionKind(s.maxParticipants)}</span>
        </div>
        <div className="mt-auto flex items-center justify-between border-t border-line pt-4">
          <span className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">
              {initials(s.instructor.name)}
            </span>
            <span className="truncate text-sm font-medium text-ink">{s.instructor.name}</span>
          </span>
          <span className="text-lg font-semibold text-ink">{money(s.priceCents, s.currency)}</span>
        </div>
      </div>
    </Link>
  );
}

export function SessionCardSkeleton() {
  return (
    <div className="animate-pulse overflow-hidden rounded-3xl border border-line bg-surface">
      <div className="aspect-[16/9] bg-surface-2" />
      <div className="space-y-3 p-5">
        <div className="h-5 w-4/5 rounded bg-surface-2" />
        <div className="h-4 w-full rounded bg-surface-2" />
        <div className="h-4 w-2/3 rounded bg-surface-2" />
        <div className="mt-6 h-8 rounded bg-surface-2" />
      </div>
    </div>
  );
}
