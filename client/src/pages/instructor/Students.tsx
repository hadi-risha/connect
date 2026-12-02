import { useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, UsersRound } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { Avatar } from '@/components/chat/Avatar';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import type { StudentOverview } from '@/types/instructor';
import type { Paginated } from '@/types/session';

export default function Students() {
  const [page, setPage] = useState(1);
  const list = useApi(() => get<Paginated<StudentOverview>>('/bookings/instructor/students', { page, limit: 12 }), String(page));
  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <h1 className="font-serif text-4xl text-ink sm:text-5xl">Students</h1>
      <p className="mt-2 text-muted">Everyone who has booked one of your sessions.</p>
      <div className="mt-8 space-y-3">
        {list.loading && !list.data ? <Spinner label="Loading students" /> : null}
        {list.data?.items.map((s) => (
          <article key={s.student._id} className="flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 shadow-card">
            <Avatar name={s.student.name} src={s.student.avatarUrl} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-ink">{s.student.name}</p>
              <p className="text-sm text-muted">{s.bookings} booking{s.bookings === 1 ? '' : 's'} · last {new Date(s.lastSessionAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</p>
            </div>
            <Link to="/chat" className="inline-flex items-center gap-2 text-sm font-semibold text-accent hover:underline"><MessageCircle className="size-4" aria-hidden /> Chat</Link>
          </article>
        ))}
        {list.data && list.data.items.length === 0 ? (
          <EmptyState icon={UsersRound} title="No students yet" text="When someone books your session, they appear here and you can start a chat with them." />
        ) : null}
      </div>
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
