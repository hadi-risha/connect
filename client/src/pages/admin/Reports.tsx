import { useState } from 'react';
import { Flag } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type { ReportContext, ReportItem } from '@/types/admin';
import type { Paginated } from '@/types/session';

const tabs = ['open', 'resolved', 'dismissed'] as const;

export default function Reports() {
  const [status, setStatus] = useState<(typeof tabs)[number]>('open');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState<string | null>(null);
  const list = useApi(() => get<Paginated<ReportItem>>('/admin/chat/reports', { status, page, limit: 10 }), `${status}${page}`);

  return (
    <div>
      <h1 className="font-serif text-4xl text-ink">Chat reports</h1>
      <p className="mt-2 text-muted">Messages people have reported. Read the conversation around them before deciding.</p>
      <div role="tablist" className="mt-6 flex gap-2">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={status === t} onClick={() => { setStatus(t); setPage(1); }}
            className={`rounded-full px-5 py-2 text-sm font-medium capitalize ${status === t ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-ink hover:bg-surface-2'}`}>{t}</button>
        ))}
      </div>
      <ul className="mt-6 space-y-3">
        {list.loading && !list.data ? <Spinner label="Loading reports" /> : null}
        {list.data?.items.map((r) => (
          <li key={r._id}>
            <button onClick={() => setOpenId(r._id)} className="w-full rounded-2xl border border-line bg-surface p-5 text-left shadow-card transition hover:border-accent/50">
              <span className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-coral/15 px-3 py-1 font-semibold capitalize text-coral">{r.reason}</span>
                {r.reportsAboutReported > 1 ? <span className="rounded-full bg-amber-500/15 px-3 py-1 text-amber-700 dark:text-amber-300">{r.reportsAboutReported} reports about this person</span> : null}
                <span className="ml-auto text-muted">{new Date(r.createdAt).toLocaleDateString()}</span>
              </span>
              <span className="mt-3 block text-sm text-muted"><b className="text-ink">{r.reporter.name}</b> reported <b className="text-ink">{r.reported.name}</b></span>
              {r.messageSnapshot ? <span className="mt-2 block rounded-xl bg-surface-2 p-3 text-sm text-ink">“{r.messageSnapshot}”</span> : null}
            </button>
          </li>
        ))}
      </ul>
      {list.data && list.data.items.length === 0 ? <div className="mt-6"><EmptyState icon={Flag} title={status === 'open' ? 'No open reports' : `No ${status} reports`} text={status === 'open' ? 'Nothing needs your attention right now.' : 'Nothing here yet.'} /></div> : null}
      {list.data && list.data.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
      <ReportDialog id={openId} onClose={() => setOpenId(null)} onDone={() => { setOpenId(null); list.reload(); }} />
    </div>
  );
}

function ReportDialog({ id, onClose, onDone }: { id: string | null; onClose: () => void; onDone: () => void }) {
  const ctx = useApi(() => get<ReportContext>(`/admin/chat/reports/${id}`), id ?? 'none', Boolean(id));
  const [note, setNote] = useState('');
  const [del, setDel] = useState(false);
  const [busy, setBusy] = useState(false);
  const r = id ? ctx.data?.report : null;

  const resolve = async (status: 'resolved' | 'dismissed') => {
    setBusy(true);
    try { await post(`/admin/chat/reports/${id}/resolve`, { status, note, deleteMessage: del && status === 'resolved' }); toast.success('Report updated'); setNote(''); setDel(false); onDone(); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };

  return (
    <Modal open={Boolean(id)} onClose={onClose} title="Report details">
      {!ctx.data ? <Spinner label="Loading conversation" /> : (
        <div className="mt-3 space-y-4 text-sm">
          {r ? <p className="text-muted"><b className="text-ink">{r.reporter.name}</b> reported <b className="text-ink">{r.reported.name}</b> for <b className="capitalize text-ink">{r.reason}</b>.{r.details ? ` “${r.details}”` : ''}</p> : null}
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl bg-surface-2 p-3">
            {ctx.data.messages.map((m) => (
              <p key={m._id} className={`rounded-lg p-2 ${m._id === ctx.data?.reportedMessageId ? 'border border-coral bg-coral/10' : ''}`}>
                <b className="text-ink">{m.sender.name}:</b> <span className="text-muted">{m.deleted ? 'Message deleted' : m.text}</span>
              </p>
            ))}
          </div>
          {r?.status === 'open' ? (
            <>
              <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={500} placeholder="Note about your decision" aria-label="Resolution note"
                className="w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
              {ctx.data.reportedMessageId ? <label className="flex items-center gap-2 text-ink"><input type="checkbox" checked={del} onChange={(e) => setDel(e.target.checked)} className="accent-[var(--accent)]" /> Also remove the reported message for everyone</label> : null}
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" disabled={note.trim().length < 3} loading={busy} onClick={() => resolve('dismissed')}>Dismiss</Button>
                <Button className="flex-1" disabled={note.trim().length < 3} loading={busy} onClick={() => resolve('resolved')}>Resolve</Button>
              </div>
            </>
          ) : r?.resolutionNote ? <p className="rounded-xl bg-surface-2 p-3 text-muted"><b className="text-ink">Decision:</b> {r.resolutionNote}</p> : null}
        </div>
      )}
    </Modal>
  );
}
