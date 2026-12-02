import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CalendarX, Clock, Globe, Users } from 'lucide-react';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useAppSelector } from '@/hooks/redux';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { categoryGradient, dayKey, dayOf, duration, initials, money, sessionKind, timeOf } from '@/lib/format';
import { Role } from '@/types/api';
import { SlotConflict, type SessionDetail as Detail, type SessionSlot } from '@/types/session';
import { NotFound } from '@/pages/common/StatusPage';

const conflictText: Record<SlotConflict, string> = {
  [SlotConflict.ALREADY_BOOKED]: 'You booked this',
  [SlotConflict.STUDENT_BUSY]: 'You have another session',
  [SlotConflict.INSTRUCTOR_BUSY]: 'Instructor is busy',
};

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export default function SessionDetail() {
  const { id = '' } = useParams();
  const user = useAppSelector((s) => s.auth.user);
  const navigate = useNavigate();
  const [picked, setPicked] = useState<string | null>(null);
  const [day, setDay] = useState<string | null>(null);

  const session = useApi(() => get<{ session: Detail }>(`/sessions/${id}`), id + (user?.id ?? ''));
  const slots = useApi(
    () => {
      const from = new Date();
      const to = new Date(Date.now() + 30 * 86_400_000);
      return get<{ slots: SessionSlot[] }>(`/sessions/${id}/slots`, { from: isoDay(from), to: isoDay(to) });
    },
    id + (user?.id ?? '')
  );

  const days = useMemo(() => {
    const map = new Map<string, SessionSlot[]>();
    slots.data?.slots.forEach((s) => {
      const k = dayKey(s.startAt);
      map.set(k, [...(map.get(k) ?? []), s]);
    });
    return [...map.entries()];
  }, [slots.data]);

  if (session.loading && !session.data) return <Spinner label="Loading session" />;
  if (!session.data) return <NotFound />;

  const s = session.data.session;
  const activeDay = day ?? days[0]?.[0] ?? null;
  const daySlots = days.find(([k]) => k === activeDay)?.[1] ?? [];
  const chosen = slots.data?.slots.find((x) => x.startAt === picked);
  const isStudent = user?.role === Role.STUDENT;

  const book = () => {
    if (!chosen) return;
    const target = `/book/${s._id}?start=${encodeURIComponent(chosen.startAt)}`;
    if (!user) navigate('/login', { state: { from: target } });
    else navigate(target);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <nav className="text-sm text-muted" aria-label="Breadcrumb">
        <Link to="/sessions" className="hover:text-ink">Sessions</Link> <span aria-hidden>/</span>{' '}
        <Link to={`/sessions?category=${encodeURIComponent(s.category)}`} className="hover:text-ink">{s.category}</Link>
      </nav>

      <div className="mt-6 grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1fr)_380px]">
        <article className="min-w-0">
          <div className="relative flex aspect-[21/9] items-end overflow-hidden rounded-3xl p-6" style={{ background: categoryGradient(s.category) }}>
            {s.thumbnailUrl ? <img src={s.thumbnailUrl} alt="" className="absolute inset-0 size-full object-cover" /> : null}
            <span className="relative rounded-full bg-black/40 px-3 py-1 text-xs font-medium text-white backdrop-blur">{s.category}</span>
          </div>

          <h1 className="mt-8 font-serif text-3xl leading-tight text-ink sm:text-5xl">{s.title}</h1>
          <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
            <li className="inline-flex items-center gap-2"><Clock className="size-4" aria-hidden />{duration(s.durationMinutes)}</li>
            <li className="inline-flex items-center gap-2"><Users className="size-4" aria-hidden />{sessionKind(s.maxParticipants)}</li>
            <li className="inline-flex items-center gap-2"><Globe className="size-4" aria-hidden />Times shown in your time zone</li>
          </ul>

          <h2 className="mt-10 text-lg font-semibold text-ink">About this session</h2>
          <p className="mt-3 whitespace-pre-line leading-relaxed text-muted">{s.description}</p>

          <h2 className="mt-10 text-lg font-semibold text-ink">Your instructor</h2>
          <Link to={`/instructors/${s.instructor._id}`} className="mt-4 flex items-center gap-4 rounded-2xl border border-line bg-surface p-4 transition hover:border-accent/50">
            <span className="grid size-14 shrink-0 place-items-center rounded-full bg-brand text-lg font-bold text-white">{initials(s.instructor.name)}</span>
            <span>
              <span className="block font-semibold text-ink">{s.instructor.name}</span>
              <span className="text-sm text-muted">{s.instructor.headline}</span>
            </span>
          </Link>
        </article>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-3xl border border-line bg-surface p-6 shadow-card">
            <p className="text-3xl font-semibold text-ink">{money(s.priceCents, s.currency)} <span className="text-sm font-normal text-muted">per seat</span></p>

            <h2 className="mt-6 text-sm font-semibold text-ink">Pick a day</h2>
            {slots.loading && !slots.data ? <Spinner label="Finding times" /> : days.length === 0 ? (
              <div className="mt-3"><EmptyState icon={CalendarX} title="No times open" text="This instructor has nothing bookable in the next 30 days. Check again soon." /></div>
            ) : (
              <>
                <div className="mt-3 flex gap-2 overflow-x-auto pb-2" role="tablist" aria-label="Days">
                  {days.map(([k, list]) => (
                    <button key={k} role="tab" aria-selected={k === activeDay} onClick={() => { setDay(k); setPicked(null); }}
                      className={`shrink-0 rounded-2xl border px-4 py-2 text-center text-sm transition ${k === activeDay ? 'border-accent bg-accent text-accent-ink' : 'border-line text-ink hover:bg-surface-2'}`}>
                      <span className="block font-semibold">{dayOf(list[0].startAt, 'short')}</span>
                    </button>
                  ))}
                </div>
                <h2 className="mt-4 text-sm font-semibold text-ink">Pick a time</h2>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  {daySlots.map((sl) => (
                    <button key={sl.startAt} disabled={!sl.bookable} onClick={() => setPicked(sl.startAt)} aria-pressed={picked === sl.startAt}
                      title={sl.conflict ? conflictText[sl.conflict] : undefined}
                      className={`rounded-xl border px-3 py-2.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-45 ${picked === sl.startAt ? 'border-accent bg-accent/10 font-semibold text-ink ring-2 ring-accent' : 'border-line text-ink hover:border-accent'}`}>
                      <span className="block">{timeOf(sl.startAt)}</span>
                      <span className="block text-xs text-muted">
                        {sl.conflict ? conflictText[sl.conflict] : sl.seatsLeft === 0 ? 'Full' : s.maxParticipants > 1 ? `${sl.seatsLeft} seats left` : 'Open'}
                      </span>
                    </button>
                  ))}
                </div>
              </>
            )}

            {user && !isStudent ? (
              <p className="mt-6 rounded-xl bg-surface-2 p-3 text-sm text-muted">Switch to your student role to book sessions.</p>
            ) : (
              <Button size="lg" className="mt-6 w-full" disabled={!chosen} onClick={book}>
                {chosen ? `Book ${dayOf(chosen.startAt, 'short')}, ${timeOf(chosen.startAt)}` : 'Choose a time to continue'}
              </Button>
            )}
            <p className="mt-3 text-center text-xs text-muted">Free cancellation up to 24 hours before.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
