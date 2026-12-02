import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, SearchX, Search, SlidersHorizontal, X } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi, useDebounced } from '@/hooks/useApi';
import { useAppSelector } from '@/hooks/redux';
import { SessionCard, SessionCardSkeleton } from '@/components/session/SessionCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Role } from '@/types/api';
import type { CategoryCount, Paginated, SessionListItem } from '@/types/session';

const sorts = [
  { value: 'newest', label: 'Newest' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'duration_asc', label: 'Shortest first' },
];

export default function Sessions() {
  const [params, setParams] = useSearchParams();
  const user = useAppSelector((s) => s.auth.user);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const debounced = useDebounced(search);

  const category = params.get('category') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const min = params.get('min') ?? '';
  const max = params.get('max') ?? '';
  const page = Number(params.get('page') ?? 1);
  const hideBooked = params.get('hideBooked') !== 'false';

  const update = (patch: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (resetPage) next.delete('page');
    setParams(next, { replace: true });
  };

  // Keep the URL in step with what was typed (after a short pause).
  useEffect(() => {
    if ((params.get('q') ?? '') !== debounced.trim()) update({ q: debounced.trim() || null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const query = params.toString();
  const list = useApi(
    () =>
      get<Paginated<SessionListItem>>('/sessions', {
        q: params.get('q') || undefined,
        category: category || undefined,
        sort,
        minPriceCents: min ? Math.round(Number(min) * 100) : undefined,
        maxPriceCents: max ? Math.round(Number(max) * 100) : undefined,
        hideBooked: user?.role === Role.STUDENT ? String(hideBooked) : undefined,
        page,
        limit: 12,
      }),
    query + (user?.id ?? '')
  );
  const cats = useApi(() => get<{ categories: CategoryCount[] }>('/sessions/categories'), 'cats');

  const activeFilters = [category, min, max, params.get('q')].filter(Boolean).length;
  const clearAll = () => {
    setSearch('');
    setParams(new URLSearchParams(), { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <header className="max-w-2xl">
        <h1 className="font-serif text-4xl text-ink sm:text-5xl">Find your next session</h1>
        <p className="mt-3 text-muted">Live sessions with real instructors. Search by subject, or browse by category.</p>
      </header>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search sessions, e.g. React, Italian, physics"
            aria-label="Search sessions"
            className="h-12 w-full rounded-full border border-line bg-surface pl-12 pr-11 text-base text-ink placeholder:text-muted/70 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
          />
          {search ? (
            <button onClick={() => setSearch('')} aria-label="Clear search" className="absolute right-3 top-1/2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-surface-2">
              <X className="size-4" />
            </button>
          ) : null}
        </div>
        <select
          value={sort}
          onChange={(e) => update({ sort: e.target.value === 'newest' ? null : e.target.value })}
          aria-label="Sort by"
          className="h-12 rounded-full border border-line bg-surface px-5 text-sm font-medium text-ink focus:border-accent focus:outline-none"
        >
          {sorts.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
        </select>
        <button
          onClick={() => setFiltersOpen((o) => !o)}
          aria-expanded={filtersOpen}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line bg-surface px-5 text-sm font-medium text-ink hover:bg-surface-2 lg:hidden"
        >
          <SlidersHorizontal className="size-4" aria-hidden /> Filters{activeFilters ? ` (${activeFilters})` : ''}
        </button>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[250px_1fr]">
        <aside className={`${filtersOpen ? 'block' : 'hidden'} space-y-7 lg:block`} aria-label="Filters">
          <div>
            <h2 className="text-sm font-semibold text-ink">Category</h2>
            <ul className="mt-3 space-y-1">
              <li>
                <button onClick={() => update({ category: null })} className={chip(!category)}>
                  <span>All subjects</span>
                </button>
              </li>
              {cats.data?.categories.map((c) => (
                <li key={c.category}>
                  <button onClick={() => update({ category: c.category })} className={chip(category === c.category)}>
                    <span>{c.category}</span>
                    <span className="text-xs opacity-60">{c.count}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2 className="text-sm font-semibold text-ink">Price (USD)</h2>
            <div className="mt-3 flex items-center gap-2">
              <PriceBox label="Min" value={min} onCommit={(v) => update({ min: v || null })} />
              <span className="text-muted">to</span>
              <PriceBox label="Max" value={max} onCommit={(v) => update({ max: v || null })} />
            </div>
          </div>
          {user?.role === Role.STUDENT ? (
            <label className="flex cursor-pointer items-start gap-3 text-sm text-ink">
              <input type="checkbox" checked={hideBooked} onChange={(e) => update({ hideBooked: e.target.checked ? null : 'false' })}
                className="mt-0.5 size-4 accent-[var(--accent)]" />
              <span>Hide sessions I have already booked</span>
            </label>
          ) : null}
          {activeFilters ? (
            <Button variant="outline" size="sm" onClick={clearAll} className="w-full">Clear all filters</Button>
          ) : null}
        </aside>

        <section aria-live="polite">
          {list.error ? (
            <EmptyState icon={SearchX} title="Could not load sessions" text={list.error}
              action={<Button onClick={list.reload}>Try again</Button>} />
          ) : list.loading && !list.data ? (
            <Grid>{Array.from({ length: 6 }, (_, i) => <SessionCardSkeleton key={i} />)}</Grid>
          ) : list.data && list.data.items.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={activeFilters ? 'No sessions match' : 'No sessions yet'}
              text={activeFilters ? 'Try a different word, or remove a filter to see more.' : 'Instructors are adding sessions. Check back soon.'}
              action={activeFilters ? <Button onClick={clearAll}>Clear filters</Button> : undefined}
            />
          ) : list.data ? (
            <>
              <p className="mb-4 text-sm text-muted">
                {list.data.total} session{list.data.total === 1 ? '' : 's'}{category ? ` in ${category}` : ''}
              </p>
              <Grid>{list.data.items.map((s) => <SessionCard key={s._id} session={s} />)}</Grid>
              {list.data.totalPages > 1 ? (
                <nav className="mt-10 flex items-center justify-center gap-3" aria-label="Pages">
                  <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update({ page: String(page - 1) }, false)}>
                    <ChevronLeft className="size-4" aria-hidden /> Previous
                  </Button>
                  <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
                  <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => update({ page: String(page + 1) }, false)}>
                    Next <ChevronRight className="size-4" aria-hidden />
                  </Button>
                </nav>
              ) : null}
            </>
          ) : null}
        </section>
      </div>
    </div>
  );
}

const chip = (active: boolean) =>
  `flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm transition ${
    active ? 'bg-accent font-semibold text-accent-ink' : 'text-ink hover:bg-surface-2'
  }`;

const Grid = ({ children }: { children: React.ReactNode }) => (
  <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">{children}</div>
);

function PriceBox({ label, value, onCommit }: { label: string; value: string; onCommit: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <input
      type="number" min={0} inputMode="decimal" aria-label={`${label} price`} placeholder={label} value={v}
      onChange={(e) => setV(e.target.value)} onBlur={() => v !== value && onCommit(v)}
      onKeyDown={(e) => e.key === 'Enter' && onCommit(v)}
      className="h-10 w-full min-w-0 rounded-xl border border-line bg-surface px-3 text-sm text-ink focus:border-accent focus:outline-none"
    />
  );
}
