import { BUSINESS } from '../config/business';
import { CancellationBy, RefundTier } from '../constants';

export interface RefundDecision {
  tier: RefundTier;
  percent: number;
  refundCents: number;
  /** Stays with the instructor */
  retainedCents: number;
}

const HOUR_MS = 60 * 60 * 1000;

/**
 * Who cancels decides the rule:
 * - instructor, admin or system: always a full refund
 * - student: full more than 24h before the start, 50% between 2h and 24h, nothing under 2h
 */
export function calculateRefund(input: {
  by: CancellationBy;
  amountCents: number;
  startAt: Date;
  now?: Date;
}): RefundDecision {
  const { by, amountCents, startAt, now = new Date() } = input;

  const decide = (tier: RefundTier, percent: number): RefundDecision => {
    const refundCents = Math.round((amountCents * percent) / 100);
    return { tier, percent, refundCents, retainedCents: amountCents - refundCents };
  };

  if (by !== CancellationBy.STUDENT) return decide(RefundTier.FULL, 100);

  const hoursLeft = (startAt.getTime() - now.getTime()) / HOUR_MS;
  if (hoursLeft >= BUSINESS.FULL_REFUND_HOURS) return decide(RefundTier.FULL, 100);
  if (hoursLeft >= BUSINESS.PARTIAL_REFUND_HOURS) {
    return decide(RefundTier.PARTIAL, BUSINESS.PARTIAL_REFUND_PERCENT);
  }
  return decide(RefundTier.NONE, 0);
}
