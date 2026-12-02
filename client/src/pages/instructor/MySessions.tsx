import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, Clock, Pencil, Plus, Presentation, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button, LinkButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { categoryGradient, duration, money, sessionKind } from '@/lib/format';
import type { MySession } from '@/types/instructor';
import type { Paginated } from '@/types/session';

export default function MySessions() {
  const [status, setStatus] = useState<'active' | 'archived'>('active');
  const list = useApi(() => get<Paginated<MySession>>('/sessions/mine', { status, limit: 24 }), status);

  const toggle = async (s: MySession) => {
    try {
      await post(`/sessions/${s._id}/${s.status === 'active' ? 'archive' : 'restore'}`);
      toast.success(s.status === 'active' ? 'Archived. Existing bookings are not affected.' : 'Live again');
      list.reload();
    } catch (e) { toast.error(errorInfo(e).message); }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-ink sm:text-5xl">My sessions</h1>
          <p className="mt-2 text-muted">The sessions students can book from you.</p>
        </div>
        <LinkButton to="/instructor/sessions/new"><Plus className="size-4" aria-hidden /> New session</LinkButton>
      </div>

      <div role="tablist" className="mt-8 flex gap-2">
        {(['active', 'archived'] as const).map((s) => (
          <button key={s} role="tab" aria-selected={status === s} onClick={() => setStatus(s)}
            className={`rounded-full px-5 py-2 text-sm font-medium capitalize ${status === s ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-ink hover:bg-surface-2'}`}>{s}</button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {list.loading && !list.data ? <Spinner label="Loading sessions" /> : null}
        {list.data?.items.map((s) => (
          <article key={s._id} className="flex flex-col overflow-hidden rounded-3xl border border-line bg-surface shadow-card sm:flex-row">
            <div className="h-16 shrink-0 sm:h-auto sm:w-32" style={{ background: categoryGradient(s.category) }} />
            <div className="flex flex-1 flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-accent">{s.category}</p>
                <Link to={`/sessions/${s._id}`} className="block truncate font-serif text-xl text-ink hover:text-accent">{s.title}</Link>
                <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
                  <li className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden />{duration(s.durationMinutes)}</li>
                  <li className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden />{sessionKind(s.maxParticipants)}</li>
                  <li>{s.availability.weeklySlots.length} weekly slots</li>
                  <li className="font-semibold text-ink">{money(s.priceCents, s.currency)}</li>
                </ul>
              </div>
              <div className="flex shrink-0 gap-2">
                <LinkButton to={`/instructor/sessions/${s._id}/edit`} variant="outline" size="sm"><Pencil className="size-4" aria-hidden /> Edit</LinkButton>
                <Button variant="ghost" size="sm" onClick={() => toggle(s)}>
                  {s.status === 'active' ? <><Archive className="size-4" aria-hidden /> Archive</> : <><ArchiveRestore className="size-4" aria-hidden /> Restore</>}
                </Button>
              </div>
            </div>
          </article>
        ))}
        {list.data && list.data.items.length === 0 ? (
          <EmptyState icon={Presentation} title={status === 'active' ? 'You have no live sessions' : 'Nothing archived'}
            text={status === 'active' ? 'Create your first session, set the weekly times you are free, and students can start booking.' : 'Sessions you archive are kept here and can be restored.'}
            action={status === 'active' ? <LinkButton to="/instructor/sessions/new">Create a session</LinkButton> : undefined} />
        ) : null}
      </div>
    </div>
  );
}
