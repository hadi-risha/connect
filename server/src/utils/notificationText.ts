import { CancellationBy } from '../constants';

export const formatMoney = (cents: number, currency = 'usd'): string =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(
    cents / 100
  );

interface Text {
  title: string;
  message: string;
}

// Times are not written into these messages on purpose: each user's own time zone is applied by
// the client, using the startAt value sent along in the notification's meta.

export const bookingConfirmedForStudent = (sessionTitle: string): Text => ({
  title: 'Booking confirmed',
  message: `You are booked for "${sessionTitle}". We will remind you before it starts.`,
});

export const newBookingForInstructor = (sessionTitle: string, studentName: string): Text => ({
  title: 'New booking',
  message: `${studentName} booked "${sessionTitle}".`,
});

export const cancelledForStudent = (
  sessionTitle: string,
  by: CancellationBy,
  refundCents: number,
  currency: string,
  reason?: string
): Text => {
  const who =
    by === CancellationBy.INSTRUCTOR
      ? 'The instructor cancelled'
      : by === CancellationBy.STUDENT
        ? 'You cancelled'
        : 'Connect cancelled';
  const refund =
    refundCents > 0
      ? ` ${formatMoney(refundCents, currency)} is being refunded to your card.`
      : ' This booking is not eligible for a refund.';
  const why = reason && by !== CancellationBy.STUDENT ? ` Reason: ${reason}.` : '';
  return {
    title: 'Booking cancelled',
    message: `${who} "${sessionTitle}".${why}${refund}`,
  };
};

export const cancelledForInstructor = (
  sessionTitle: string,
  studentName: string,
  by: CancellationBy,
  keptCents: number,
  currency: string
): Text => {
  const kept =
    by === CancellationBy.STUDENT && keptCents > 0
      ? ` You keep ${formatMoney(keptCents, currency)} for the late cancellation.`
      : '';
  return {
    title: 'Booking cancelled',
    message:
      by === CancellationBy.STUDENT
        ? `${studentName} cancelled "${sessionTitle}".${kept}`
        : `"${sessionTitle}" with ${studentName} was cancelled.`,
  };
};

export const refundIssued = (
  sessionTitle: string,
  refundCents: number,
  currency: string
): Text => ({
  title: 'Refund issued',
  message: `${formatMoney(refundCents, currency)} for "${sessionTitle}" has been refunded. It can take a few days to show on your statement.`,
});

export const reminder = (sessionTitle: string, when: '24h' | '15m'): Text => ({
  title: 'Session reminder',
  message:
    when === '24h'
      ? `"${sessionTitle}" starts in about 24 hours.`
      : `"${sessionTitle}" starts in 15 minutes. Get ready to join.`,
});

export const applicationApproved = (): Text => ({
  title: 'You are now an instructor',
  message:
    'Your application was approved. You can switch to the instructor view and create sessions.',
});

export const applicationRejected = (reason: string): Text => ({
  title: 'Instructor application update',
  message: `Your application was not approved this time. Reason: ${reason}. You can update your details and apply again.`,
});
