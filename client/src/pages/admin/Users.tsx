import { useEffect, useState } from 'react';
import { Search, ShieldAlert, ShieldCheck, Users as UsersIcon } from 'lucide-react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { useApi, useDebounced } from '@/hooks/useApi';
import { Avatar } from '@/components/chat/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Modal } from '@/components/ui/Modal';
import { Spinner } from '@/components/ui/Spinner';
import { money } from '@/lib/format';
import type { AdminUser, AdminUserDetail, BlockPreview } from '@/types/admin';
import type { Paginated } from '@/types/session';

export default function Users() {
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<AdminUser | null>(null);
  const term = useDebounced(q.trim());
  useEffect(() => setPage(1), [term, role, status]);
  const list = useApi(() => get<Paginated<AdminUser>>('/admin/users', { q: term || undefined, role: role || undefined, status: status || undefined, page, limit: 15 }), `${term}${role}${status}${page}`);

  return (
    <div>
      <h1 className="font-serif text-4xl text-ink">Users</h1>
      <p className="mt-2 text-muted">Find people, see their activity, and block accounts that break the rules.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or email" aria-label="Search users"
            className="h-11 w-full rounded-full border border-line bg-surface pl-11 pr-4 text-ink focus:border-accent focus:outline-none" />
        </div>
        <select value={role} onChange={(e) => setRole(e.target.value)} aria-label="Role" className="h-11 rounded-full border border-line bg-surface px-4 text-sm text-ink">
          <option value="">All roles</option><option value="student">Students</option><option value="instructor">Instructors</option><option value="admin">Admins</option>
        </select>
        <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status" className="h-11 rounded-full border border-line bg-surface px-4 text-sm text-ink">
          <option value="">Any status</option><option value="active">Active</option><option value="blocked">Blocked</option>
        </select>
      </div>

      <ul className="mt-6 space-y-2">
        {list.loading && !list.data ? <Spinner label="Loading users" /> : null}
        {list.data?.items.map((u) => (
          <li key={u._id}>
            <button onClick={() => setOpen(u)} className="flex w-full items-center gap-4 rounded-2xl border border-line bg-surface p-4 text-left shadow-card transition hover:border-accent/50">
              <Avatar name={u.name} src={u.avatarUrl} />
              <span className="min-w-0 flex-1"><span className="block truncate font-semibold text-ink">{u.name}</span><span className="block truncate text-sm text-muted">{u.email}</span></span>
              <span className="hidden rounded-full bg-surface-2 px-3 py-1 text-xs capitalize text-muted sm:block">{u.role}</span>
              {u.isBlocked ? <span className="rounded-full bg-coral/15 px-3 py-1 text-xs font-semibold text-coral">Blocked</span> : null}
            </button>
          </li>
        ))}
      </ul>
      {list.data && list.data.items.length === 0 ? <div className="mt-6"><EmptyState icon={UsersIcon} title="No one matches" text="Try a different name or clear the filters." /></div> : null}
      {list.data && list.data.totalPages > 1 ? (
        <div className="mt-6 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}

      <UserDialog user={open} onClose={() => setOpen(null)} onChanged={() => { setOpen(null); list.reload(); }} />
    </div>
  );
}

function UserDialog({ user, onClose, onChanged }: { user: AdminUser | null; onClose: () => void; onChanged: () => void }) {
  const [detail, setDetail] = useState<AdminUserDetail | null>(null);
  const [preview, setPreview] = useState<BlockPreview | null>(null);
  const [blocking, setBlocking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setDetail(null); setPreview(null); setBlocking(false); setReason('');
    if (user) get<AdminUserDetail>(`/admin/users/${user._id}`).then(setDetail).catch(() => undefined);
  }, [user]);

  const startBlock = async () => {
    if (!user) return;
    setPreview((await get<{ preview: BlockPreview }>(`/admin/users/${user._id}/block-preview`)).preview);
    setBlocking(true);
  };
  const affected = preview ? preview.bookingsToCancel + preview.holdsToRelease : 0;

  const block = async () => {
    if (!user) return;
    setBusy(true);
    try { const r = await post(`/admin/users/${user._id}/block`, { reason, confirm: affected > 0 }); toast.success(r.message ?? 'Account blocked'); onChanged(); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };
  const unblock = async () => {
    if (!user) return;
    setBusy(true);
    try { await post(`/admin/users/${user._id}/unblock`); toast.success('Account unblocked'); onChanged(); }
    catch (e) { toast.error(errorInfo(e).message); } finally { setBusy(false); }
  };

  const u = detail?.user ?? user;
  const s = detail?.stats;
  return (
    <Modal open={Boolean(user)} onClose={onClose} title={u?.name ?? 'User'}>
      {u ? (
        <div className="mt-3 space-y-4 text-sm">
          <p className="text-muted">{u.email} · <span className="capitalize">{u.role}</span> · joined {new Date(u.createdAt).toLocaleDateString()}</p>
          {u.isBlocked ? <p className="rounded-xl border border-coral/40 bg-coral/10 p-3 text-ink"><b>Blocked.</b> {u.blockReason}</p> : null}
          {!detail ? <Spinner label="Loading" /> : s ? (
            <dl className="grid grid-cols-2 gap-3">
              {[['Bookings as student', s.bookingsAsStudent], ['Bookings as instructor', s.bookingsAsInstructor], ['Sessions created', s.sessionsCreated], ['Upcoming bookings', s.upcomingBookings], ['Reports against', s.reportsAgainst], ['Reports filed', s.reportsFiled]].map(([k, v]) => (
                <div key={k as string} className="rounded-xl bg-surface-2 p-3"><dt className="text-xs text-muted">{k}</dt><dd className="text-lg font-semibold text-ink">{v}</dd></div>
              ))}
            </dl>
          ) : null}

          {u.role === 'admin' ? null : u.isBlocked ? (
            <Button className="w-full" loading={busy} onClick={unblock}><ShieldCheck className="size-4" aria-hidden /> Unblock this account</Button>
          ) : blocking && preview ? (
            <div className="space-y-3 border-t border-line pt-4">
              {affected > 0 ? (
                <p role="alert" className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-ink">
                  Blocking cancels <b>{preview.bookingsToCancel}</b> upcoming booking{preview.bookingsToCancel === 1 ? '' : 's'} and releases <b>{preview.holdsToRelease}</b> unpaid seat{preview.holdsToRelease === 1 ? '' : 's'}. Everyone is refunded in full ({money(preview.refundCents, preview.currency)}).
                  {preview.inProgress ? ` ${preview.inProgress} session(s) already in progress will finish.` : ''}
                </p>
              ) : <p className="text-muted">This person has no upcoming bookings, so nothing else is affected.</p>}
              <textarea value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={300} placeholder="Reason (they will see it)" aria-label="Reason for blocking"
                className="w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={() => setBlocking(false)}>Back</Button>
                <Button variant="danger" className="flex-1" disabled={reason.trim().length < 5} loading={busy} onClick={block}>{affected > 0 ? 'Cancel bookings and block' : 'Block account'}</Button>
              </div>
            </div>
          ) : (
            <Button variant="danger" className="w-full" onClick={startBlock}><ShieldAlert className="size-4" aria-hidden /> Block this account</Button>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
