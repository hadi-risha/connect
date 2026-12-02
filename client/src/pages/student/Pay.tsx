import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CheckCircle2, Clock, CreditCard, TimerOff } from 'lucide-react';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { get } from '@/lib/http';
import { useApi } from '@/hooks/useApi';
import { useTheme } from '@/hooks/useTheme';
import { BookingSummary } from '@/components/booking/Summary';
import { Button, LinkButton } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Spinner } from '@/components/ui/Spinner';
import { Steps } from '@/pages/student/Book';
import { dayOf, timeOf } from '@/lib/format';
import type { Booking } from '@/types/booking';

let stripePromise: Promise<Stripe | null> | null = null;
const getStripe = async () => {
  stripePromise ??= get<{ publishableKey: string }>('/bookings/payment-config').then((c) => loadStripe(c.publishableKey));
  return stripePromise;
};

const mmss = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

/** Step 2 of 2: pay. Confirmation arrives from Stripe by webhook, so after paying we wait for the booking to flip. */
export default function Pay() {
  const { bookingId = '' } = useParams();
  const { theme } = useTheme();
  const booking = useApi(() => get<{ booking: Booking }>(`/bookings/${bookingId}`).then((r) => r.booking), bookingId);
  const [paid, setPaid] = useState(false);
  const stripe = useMemo(() => getStripe(), []);

  // After paying: poll until the webhook has confirmed the booking (about a second or two).
  useEffect(() => {
    if (!paid) return;
    const t = setInterval(booking.reload, 1500);
    return () => clearInterval(t);
  }, [paid]); // eslint-disable-line react-hooks/exhaustive-deps

  const b = booking.data;
  if (booking.loading && !b) return <Spinner label="Loading your booking" />;
  if (!b) {
    return (
      <div className="px-4 py-20">
        <EmptyState icon={CreditCard} title="Booking not found" text={booking.error || 'This booking does not exist or is not yours.'}
          action={<LinkButton to="/sessions">Browse sessions</LinkButton>} />
      </div>
    );
  }

  const summary = (
    <BookingSummary title={b.session.title} category={b.session.category} instructor={b.instructor.name}
      startAt={b.startAt} endAt={b.endAt} minutes={b.session.durationMinutes} max={b.session.maxParticipants}
      amountCents={b.amountCents} currency={b.currency} />
  );

  if (b.status === 'confirmed' || b.status === 'completed') {
    return (
      <Shell step={3} aside={summary}>
        <div className="rounded-3xl border border-mint/50 bg-surface p-8 shadow-card">
          <CheckCircle2 className="size-12 text-mint" aria-hidden />
          <h1 className="mt-4 font-serif text-3xl text-ink">You are booked!</h1>
          <p className="mt-3 text-muted">
            {b.instructor.name} is expecting you on <b className="text-ink">{dayOf(b.startAt)}</b> at <b className="text-ink">{timeOf(b.startAt)}</b>.
            We emailed you the details, and a reminder will follow the day before.
          </p>
          <ul className="mt-6 space-y-2 text-sm text-muted">
            <li>The video room opens 10 minutes before the start. Join from My bookings.</li>
            <li>You can say hello to your instructor in Chat before the session.</li>
          </ul>
          <div className="mt-8 flex flex-wrap gap-3">
            <LinkButton to="/student/bookings">View my bookings</LinkButton>
            <LinkButton to="/sessions" variant="outline">Keep browsing</LinkButton>
          </div>
        </div>
      </Shell>
    );
  }

  if (b.status === 'cancelled' || !b.clientSecret) {
    return (
      <Shell step={2} aside={summary}>
        <EmptyState icon={TimerOff} title="This seat was released"
          text={b.status === 'cancelled' ? 'This booking was cancelled.' : 'The 15 minutes to pay ran out, so we released the seat for others.'}
          action={<LinkButton to={`/sessions/${b.session._id}`}>Pick a time again</LinkButton>} />
      </Shell>
    );
  }

  if (paid) {
    return (
      <Shell step={2} aside={summary}>
        <div className="rounded-3xl border border-line bg-surface p-8 text-center shadow-card">
          <Spinner label="Payment received. Confirming your booking" />
          <p className="text-sm text-muted">This usually takes a few seconds. Please do not close the page.</p>
        </div>
      </Shell>
    );
  }

  return (
    <Shell step={2} aside={summary}>
      <h1 className="font-serif text-3xl text-ink sm:text-4xl">Pay to confirm</h1>
      <Countdown until={b.holdExpiresAt} onEnd={booking.reload} />
      <div className="mt-6 rounded-3xl border border-line bg-surface p-6 shadow-card">
        <Elements stripe={stripe} options={{ clientSecret: b.clientSecret, appearance: {
          theme: theme === 'dark' ? 'night' : 'stripe',
          variables: { colorPrimary: '#ff5a1f', borderRadius: '12px', fontFamily: 'Inter, system-ui, sans-serif' } } }}>
          <PayForm amount={`${(b.amountCents / 100).toFixed(2)} ${b.currency.toUpperCase()}`} onPaid={() => setPaid(true)} />
        </Elements>
      </div>
      <p className="mt-4 text-sm text-muted">Test mode: use card 4242 4242 4242 4242, any future date and any CVC.</p>
      <Link to={`/sessions/${b.session._id}`} className="mt-2 inline-block text-sm text-muted hover:text-ink">Choose a different time</Link>
    </Shell>
  );
}

function Shell({ step, aside, children }: { step: 1 | 2 | 3; aside: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <Steps current={step} />
      <div className="mt-8 grid gap-8 md:grid-cols-[1fr_380px]">
        <div>{children}</div>
        {aside}
      </div>
    </div>
  );
}

function Countdown({ until, onEnd }: { until?: string; onEnd: () => void }) {
  const end = until ? Date.parse(until) : 0;
  const [left, setLeft] = useState(end - Date.now());
  const fired = useRef(false);
  useEffect(() => {
    const t = setInterval(() => {
      const l = end - Date.now();
      setLeft(l);
      if (l <= 0 && !fired.current) { fired.current = true; onEnd(); }
    }, 1000);
    return () => clearInterval(t);
  }, [end]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <p className={`mt-3 inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-medium ${left < 120_000 ? 'bg-coral/15 text-coral' : 'bg-surface-2 text-ink'}`} role="timer">
      <Clock className="size-4" aria-hidden /> Seat held for {mmss(left)}
    </p>
  );
}

function PayForm({ amount, onPaid }: { amount: string; onPaid: () => void }) {
  const stripe = useStripe();
  const elements = useElements();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!stripe || !elements) return;
    setBusy(true);
    setError('');
    const { error: err } = await stripe.confirmPayment({ elements, redirect: 'if_required' });
    if (err) {
      setError(err.message ?? 'The payment did not go through. Please try again.');
      setBusy(false);
    } else {
      onPaid();
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <PaymentElement />
      {error ? <p role="alert" className="rounded-xl border border-coral/40 bg-coral/10 px-4 py-3 text-sm text-ink">{error}</p> : null}
      <Button type="submit" size="lg" loading={busy} disabled={!stripe} className="w-full">Pay {amount}</Button>
    </form>
  );
}
