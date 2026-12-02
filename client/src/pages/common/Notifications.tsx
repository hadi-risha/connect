import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarCheck, CalendarX, CheckCheck, Megaphone, MessageSquare, RotateCcw, Trash2, UserCheck, Clock, Flag } from 'lucide-react';
import { del, get, post } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useAppDispatch, useAppSelector } from '@/hooks/redux';
import { loadCounts } from '@/store/liveSlice';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { Role } from '@/types/api';
import type { AppNotification, NotificationKind } from '@/types/chat';
import type { Paginated } from '@/types/session';

const icons: Record<NotificationKind, typeof Bell> = {
  booking_confirmed: CalendarCheck, booking_cancelled: CalendarX, session_reminder: Clock, refund_issued: RotateCcw,
  instructor_application: UserCheck, new_message: MessageSquare, system_announcement: Megaphone, report_update: Flag,
};

const ago = (iso: string) => {
  const m = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (m < 1) return 'Just now';
  if (m < 60) return `${m} min ago`;
  if (m < 1440) return `${Math.round(m / 60)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
};

export default function Notifications() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const user = useAppSelector((s) => s.auth.user)!;
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const list = useApi(() => get<Paginated<AppNotification>>('/notifications', { page, limit: 15, unread: String(unreadOnly) }), `${page}${unreadOnly}`);
  const refreshCount = () => dispatch(loadCounts(user.role !== Role.ADMIN));

  const open = async (n: AppNotification) => {
    if (!n.isRead) { await post(`/notifications/${n._id}/read`).catch(() => undefined); refreshCount(); }
    if (n.meta?.bookingId && user.role !== Role.ADMIN) navigate(`/${user.role}/bookings`);
    else if (n.type === 'new_message') navigate('/chat');
    else list.reload();
  };
  const readAll = async () => { await post('/notifications/read-all'); refreshCount(); list.reload(); };
  const remove = async (id: string) => { await del(`/notifications/${id}`); refreshCount(); list.reload(); };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-4xl text-ink sm:text-5xl">Notifications</h1>
          <p className="mt-2 text-muted">Bookings, reminders, refunds and news from the Connect team.</p>
        </div>
        <Button variant="outline" size="sm" onClick={readAll}><CheckCheck className="size-4" aria-hidden /> Mark all read</Button>
      </div>

      <div className="mt-6 flex gap-2" role="tablist">
        {[['All', false], ['Unread', true]].map(([label, v]) => (
          <button key={String(label)} role="tab" aria-selected={unreadOnly === v} onClick={() => { setUnreadOnly(v as boolean); setPage(1); }}
            className={`rounded-full px-5 py-2 text-sm font-medium ${unreadOnly === v ? 'bg-accent text-accent-ink' : 'border border-line bg-surface text-ink hover:bg-surface-2'}`}>{label as string}</button>
        ))}
      </div>

      <ul className="mt-6 space-y-3" aria-live="polite">
        {list.loading && !list.data ? <Spinner label="Loading notifications" /> : null}
        {list.data?.items.map((n) => {
          const Icon = icons[n.type] ?? Bell;
          return (
            <li key={n._id} className={`flex items-start gap-4 rounded-2xl border p-4 transition ${n.isRead ? 'border-line bg-surface' : 'border-accent/40 bg-surface-2'}`}>
              <button onClick={() => open(n)} className="flex min-w-0 flex-1 items-start gap-4 text-left">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface text-accent"><Icon className="size-5" aria-hidden /></span>
                <span className="min-w-0">
                  <span className="flex items-center gap-2 font-semibold text-ink">{n.title}{!n.isRead ? <span className="size-2 rounded-full bg-accent" aria-label="Unread" /> : null}</span>
                  <span className="mt-0.5 block text-sm text-muted">{n.message}</span>
                  <span className="mt-1 block text-xs text-muted/80">{ago(n.createdAt)}</span>
                </span>
              </button>
              <button onClick={() => remove(n._id)} aria-label="Delete notification" className="grid size-8 shrink-0 place-items-center rounded-full text-muted hover:bg-surface hover:text-coral"><Trash2 className="size-4" /></button>
            </li>
          );
        })}
      </ul>
      {list.data && list.data.items.length === 0 ? (
        <EmptyState icon={Bell} title={unreadOnly ? 'You are all caught up' : 'No notifications yet'}
          text={unreadOnly ? 'There is nothing new to read.' : 'When you book a session or get a message, it will show up here.'} />
      ) : null}
      {list.data && list.data.totalPages > 1 ? (
        <div className="mt-8 flex items-center justify-center gap-3">
          <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
          <span className="text-sm text-muted">Page {page} of {list.data.totalPages}</span>
          <Button variant="outline" size="sm" disabled={page >= list.data.totalPages} onClick={() => setPage(page + 1)}>Next</Button>
        </div>
      ) : null}
    </div>
  );
}
