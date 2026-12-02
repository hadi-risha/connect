import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { get, post, errorInfo } from '@/lib/http';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { Spinner } from '@/components/ui/Spinner';
import { dayOf, money, timeOf } from '@/lib/format';
import type { Booking, RefundDecision } from '@/types/booking';

/** Shows what the cancellation costs before it happens, then cancels. */
export function CancelDialog({ booking, asInstructor, onClose, onDone }: {
  booking: Booking | null; asInstructor?: boolean; onClose: () => void; onDone: () => void;
}) {
  const [refund, setRefund] = useState<RefundDecision | null>(null);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setRefund(null); setReason(''); setError('');
    if (!booking) return;
    get<{ refund: RefundDecision }>(`/bookings/${booking._id}/cancel-preview`).then((r) => setRefund(r.refund)).catch((e) => setError(errorInfo(e).message));
  }, [booking]);

  const needsReason = Boolean(asInstructor);
  const confirm = async () => {
    if (!booking) return;
    if (needsReason && reason.trim().length < 5) return setError('Please give a short reason. Your student will see it.');
    setBusy(true); setError('');
    try {
      const res = await post(`/bookings/${booking._id}/cancel`, { reason: reason.trim() || undefined });
      toast.success(res.message ?? 'Booking cancelled');
      onDone();
    } catch (e) {
      setError(errorInfo(e).message);
    } finally {
      setBusy(false);
    }
  };

  const paid = booking && booking.status === 'confirmed';
  return (
    <Modal open={Boolean(booking)} onClose={onClose} title="Cancel this booking?">
      {booking ? (
        <div className="mt-4 space-y-4 text-sm">
          <p className="text-muted"><b className="text-ink">{booking.session.title}</b><br />{dayOf(booking.startAt)} at {timeOf(booking.startAt)}</p>
          {!refund && !error ? <Spinner label="Checking your refund" /> : null}
          {refund && paid ? (
            <div className={`rounded-2xl border p-4 ${refund.tier === 'none' ? 'border-coral/40 bg-coral/10' : 'border-mint/50 bg-mint/10'}`}>
              <p className="font-semibold text-ink">
                {refund.refundCents > 0 ? `You get ${money(refund.refundCents, booking.currency)} back (${refund.percent}%)` : 'No refund for this one'}
              </p>
              <p className="mt-1 text-muted">
                {asInstructor ? 'When an instructor cancels, the student always gets a full refund.'
                  : refund.tier === 'full' ? 'You are cancelling more than 24 hours ahead, so it is free.'
                  : refund.tier === 'partial' ? 'Between 24 and 2 hours before the start, half is refunded.'
                  : 'Less than 2 hours before the start, sessions cannot be refunded.'}
              </p>
            </div>
          ) : null}
          {!paid && refund ? <p className="text-muted">You have not paid yet, so nothing is charged. The seat is released.</p> : null}
          {needsReason ? (
            <div>
              <label htmlFor="reason" className="mb-1.5 block font-medium text-ink">Reason</label>
              <textarea id="reason" value={reason} onChange={(e) => setReason(e.target.value)} rows={3} maxLength={500}
                className="w-full rounded-xl border border-line bg-surface p-3 text-ink focus:border-accent focus:outline-none" />
            </div>
          ) : null}
          {error ? <p role="alert" className="text-coral">{error}</p> : null}
          <div className="flex gap-3 pt-2">
            <Button variant="outline" className="flex-1" onClick={onClose}>Keep booking</Button>
            <Button variant="danger" className="flex-1" loading={busy} disabled={!refund} onClick={confirm}>Cancel it</Button>
          </div>
        </div>
      ) : null}
    </Modal>
  );
}
