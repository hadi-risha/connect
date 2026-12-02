import { useState } from 'react';
import { Bot, Star } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import type { AiRating } from '@/types/admin';
import type { Paginated } from '@/types/session';

type Res = Paginated<AiRating> & { summary: { count: number; average: number; distribution: Record<string, number> } };

export default function AiRatings() {
  const [score, setScore] = useState('');
  const [page, setPage] = useState(1);
  const q = useApi(() => get<Res>('/admin/ai-ratings', { score: score || undefined, page, limit: 10 }), `${score}${page}`);
  const s = q.data?.summary;
  const max = s ? Math.max(1, ...Object.values(s.distribution)) : 1;

  return (
    <div>
      <h1 className="font-serif text-4xl text-ink">AI ratings</h1>
      <p className="mt-2 text-muted">How people rate the support assistant's answers.</p>

      {s ? (
        <section className="mt-6 grid gap-6 rounded-3xl border border-line bg-surface p-6 shadow-card sm:grid-cols-[180px_1fr]">
          <div><p className="text-5xl font-semibold text-ink">{s.count ? s.average.toFixed(1) : '–'}</p>
            <p className="mt-1 flex items-center gap-1 text-sm text-muted"><Star className="size-4 fill-amber-400 text-amber-400" aria-hidden /> from {s.count} rating{s.count === 1 ? '' : 's'}</p></div>
          <ul className="space-y-2" aria-label="Ratings by stars">
            {[5, 4, 3, 2, 1].map((n) => (
              <li key={n} className="flex items-center gap-3 text-sm">
                <span className="w-10 text-muted">{n} ★</span>
                <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-surface-2"><span className="block h-full rounded-full bg-accent" style={{ width: `${((s.distribution[String(n)] ?? 0) / max) * 100}%` }} /></span>
                <span className="w-8 text-right text-ink">{s.distribution[String(n)] ?? 0}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="mt-6 flex items-center gap-3">
        <label htmlFor="sc" className="text-sm text-muted">Show</label>
        <select id="sc" value={score} onChange={(e) => { setScore(e.target.value); setPage(1); }} className="h-10 rounded-full border border-line bg-surface px-4 text-sm text-ink">
          <option value="">All ratings</option>{[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n} star{n === 1 ? '' : 's'}</option>)}
        </select>
      </div>

      <ul className="mt-4 space-y-3">
        {q.loading && !q.data ? <Spinner label="Loading ratings" /> : null}
        {q.data?.items.map((r) => (
          <li key={r._id} className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <p className="flex items-center justify-between text-sm"><span className="text-amber-500" aria-label={`${r.score} stars`}>{'★'.repeat(r.score)}<span className="text-line">{'★'.repeat(5 - r.score)}</span></span>
              <span className="text-muted">{r.user.name} · {new Date(r.createdAt).toLocaleDateString()}</span></p>
            <p className="mt-3 text-sm"><b className="text-ink">Asked:</b> <span className="text-muted">{r.question}</span></p>
            <p className="mt-2 line-clamp-4 text-sm"><b className="text-ink">Answer:</b> <span className="text-muted">{r.answer}</span></p>
            {r.comment ? <p className="mt-3 rounded-xl bg-surface-2 p-3 text-sm text-ink">“{r.comment}”</p> : null}
          </li>
        ))}
      </ul>
      {q.data && q.data.items.length === 0 ? <div className="mt-4"><EmptyState icon={Bot} title="No ratings yet" text="When people rate the assistant's answers, you will see them here." /></div> : null}
      {q.data && q.data.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page} of {q.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= q.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
    </div>
  );
}
