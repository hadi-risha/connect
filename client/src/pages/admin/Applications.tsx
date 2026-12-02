import { useState } from 'react';
import { Check, GraduationCap, X } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import type { AdminApplication } from '@/types/admin';
import type { Paginated } from '@/types/session';

const tabs = ['pending', 'approved', 'rejected'] as const;

export default function Applications() {
  const [status, setStatus] = useState<(typeof tabs)[number]>('pending');
  const [page, setPage] = useState(1);
  const [rejecting, setRejecting] = useState<AdminApplication | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const list = useApi(() => get<Paginated<AdminApplication>>('/admin/instructor-applications', { status, page, limit: 10 }), `${status}${page}`);

  const approve = async (a: AdminApplication) => {
    setBusy(a._id);
    try { await post(`/admin/instructor-applications/${a._id}/approve`); toast.success(`${a.applicant.name} is now an instructor`); list.reload(); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(''); }
  };
  const reject = async () => {
    if (!rejecting) return;
    setBusy(rejecting._id);
    try { await post(`/admin/instructor-applications/${rejecting._id}/reject`, { reason }); toast.success('Application rejected'); setRejecting(null); setReason(''); list.reload(); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(''); }
  };

  return (
    <div>
      <h1 className="font-serif text-4xl text-ink">Instructor applications</h1>
      <p className="mt-2 text-muted">Review who wants to teach. Approving lets them switch to an instructor account.</p>
      <div role="tablist" className="mt-6 flex gap-2">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={status === t} onClick={() => { setStatus(t); setPage(1); }}
            className={`rounded-full px-5 py-2 text-sm font-medium capitalize ${status === t ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-ink hover:bg-surface-2'}`}>{t}</button>
        ))}
      </div>

      <div className="mt-6 space-y-4">
        {list.loading && !list.data ? <Spinner label="Loading applications" /> : null}
        {list.data?.items.map((a) => (
          <article key={a._id} className="rounded-3xl border border-line bg-surface p-6 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <h2 className="font-semibold text-ink">{a.applicant.name}</h2>
                <p className="text-sm text-muted">{a.applicant.email} · applied {new Date(a.createdAt).toLocaleDateString()}</p>
              </div>
              {status === 'pending' ? (
                <div className="flex gap-2">
                  <Button size="sm" loading={busy === a._id} onClick={() => approve(a)}><Check className="size-4" aria-hidden /> Approve</Button>
                  <Button size="sm" variant="outline" onClick={() => setRejecting(a)}><X className="size-4" aria-hidden /> Reject</Button>
                </div>
              ) : null}
            </div>
            <p className="mt-4 font-medium text-ink">{a.headline}</p>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">{a.bio}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-muted">Teaches</dt><dd className="text-ink">{a.expertise.join(', ')}</dd></div>
              <div><dt className="text-muted">Experience</dt><dd className="text-ink">{a.experienceYears} years</dd></div>
              <div><dt className="text-muted">Languages</dt><dd className="text-ink">{a.languages.join(', ')}</dd></div>
              {a.education ? <div className="sm:col-span-3"><dt className="text-muted">Education</dt><dd className="text-ink">{a.education}</dd></div> : null}
              {a.rejectionReason ? <div className="sm:col-span-3"><dt className="text-muted">Rejection reason</dt><dd className="text-ink">{a.rejectionReason}</dd></div> : null}
            </dl>
          </article>
        ))}
        {list.data && list.data.items.length === 0 ? (
          <EmptyState icon={GraduationCap} title={status === 'pending' ? 'No applications waiting' : `No ${status} applications`} text={status === 'pending' ? 'You are all caught up. New applications appear here.' : 'Nothing here yet.'} />
        ) : null}
      </div>
      {list.data && list.data.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}

      <Modal open={Boolean(rejecting)} onClose={() => setRejecting(null)} title="Reject this application">
        <p className="mt-2 text-sm text-muted">The applicant sees this reason and can apply again.</p>
        <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={4} maxLength={500} aria-label="Reason"
          className="mt-4 w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
        <Button variant="danger" className="mt-4 w-full" disabled={reason.trim().length < 5} loading={busy === rejecting?._id} onClick={reject}>Reject application</Button>
      </Modal>
    </div>
  );
}
