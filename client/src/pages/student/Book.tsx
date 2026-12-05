import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ShieldCheck, Timer } from 'lucide-react';
import { get, post, errorInfo } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { BookingSummary } from '@/components/booking/Summary';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { EmptyState } from '@/components/ui/EmptyState';
import type { Booking } from '@/types/booking';
import type { SessionDetail } from '@/types/session';
import { CalendarX } from 'lucide-react';

/** Step 1 of 2: look over the booking. The seat is only held once the student continues to payment. */
export default function Book() {
  const { sessionId = '' } = useParams();
  const [params] = useSearchParams();
  const start = params.get('start');
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const session = useApi(() => get<{ session: SessionDetail }>(`/sessions/${sessionId}`), sessionId);

  if (!start || Number.isNaN(Date.parse(start))) return <Navigate to={`/sessions/${sessionId}`} replace />;
  if (session.loading && !session.data) return <Spinner label="Loading" />;
  if (!session.data) return <Navigate to="/sessions" replace />;

  const s = session.data.session;
  const end = new Date(Date.parse(start) + s.durationMinutes * 60_000).toISOString();

  const hold = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await post<{ booking: Booking }>('/bookings', { sessionId, startAt: start });
      navigate(`/pay/${res.data.booking._id}`, { replace: true });
    } catch (err) {
      setError(errorInfo(err).message);
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Steps current={1} />
      <h1 className="mt-6 font-serif text-3xl text-ink sm:text-4xl">Review your booking</h1>
      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_380px]">
        <div className="space-y-5">
          {error ? (
            <EmptyState icon={CalendarX} title="This time is not available" text={error}
              action={<Link to={`/sessions/${sessionId}`} className="font-semibold text-accent hover:underline">Pick another time</Link>} />
          ) : (
            <>
              <ul className="space-y-4 rounded-3xl border border-line bg-surface p-6 text-sm">
                <li className="flex gap-3"><Timer className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                  <span><b className="text-ink">Your seat is held for 15 minutes</b><br /><span className="text-muted">Once you continue, you have 15 minutes to pay. After that the seat is released.</span></span></li>
                <li className="flex gap-3"><ShieldCheck className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                  <span><b className="text-ink">Free cancellation up to 24 hours before</b><br /><span className="text-muted">Cancel later for a partial or no refund. If your instructor cancels, you always get everything back.</span></span></li>
              </ul>
              <Button size="lg" className="w-full md:w-auto" loading={busy} onClick={hold}>Continue to payment</Button>
            </>
          )}
        </div>
        <BookingSummary title={s.title} category={s.category} instructor={s.instructor.name} startAt={start} endAt={end}
          minutes={s.durationMinutes} max={s.maxParticipants} amountCents={s.priceCents} currency={s.currency} />
      </div>
    </div>
  );
}

export function Steps({ current }: { current: 1 | 2 | 3 }) {
  const items = ['Review', 'Payment', 'Confirmed'];
  return (
    <ol className="flex items-center gap-2 text-sm sm:gap-3" aria-label="Booking steps">
      {items.map((label, i) => (
        <li key={label} className="flex items-center gap-2 sm:gap-3" aria-current={current === i + 1 ? 'step' : undefined}>
          <span className={`grid size-7 place-items-center rounded-full text-xs font-bold ${current >= i + 1 ? 'bg-accent text-accent-ink' : 'bg-surface-2 text-muted'}`}>{i + 1}</span>
          <span className={`${current === i + 1 ? 'font-semibold text-ink' : 'hidden text-muted sm:inline'}`}>{label}</span>
          {i < items.length - 1 ? <span className="h-px w-6 bg-line sm:w-10" aria-hidden /> : null}
        </li>
      ))}
    </ol>
  );
}
