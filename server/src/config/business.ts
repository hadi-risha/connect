/** Business rules that are not secrets, kept in one place so they are easy to find and change. */
export const BUSINESS = {
  /** A slot cannot be booked if it starts sooner than this. */
  MIN_LEAD_MINUTES: 60,
  /** How long an unpaid booking holds its seat. */
  SEAT_HOLD_MINUTES: 15,

  /** Student cancels at least this many hours before the start: full refund. */
  FULL_REFUND_HOURS: 24,
  /** Between this and the full-refund cut-off: partial refund. Closer than this: none. */
  PARTIAL_REFUND_HOURS: 2,
  PARTIAL_REFUND_PERCENT: 50,
  /** A student counts as attended after being in the call for this share of the session. */
  ATTENDANCE_THRESHOLD: 0.5,

  MIN_DURATION_MINUTES: 30,
  MAX_DURATION_MINUTES: 240,
  DURATION_STEP_MINUTES: 15,
  /** Students per group session. Video is peer-to-peer, so the call fits about 6 people. */
  MAX_PARTICIPANTS: 5,

  MIN_PRICE_CENTS: 100,
  MAX_PRICE_CENTS: 50_000,
  CURRENCY: 'usd',

  DEFAULT_BOOKING_WINDOW_DAYS: 60,
  MAX_BOOKING_WINDOW_DAYS: 180,
  MAX_SLOT_RANGE_DAYS: 31,

  /** The video room opens this long before the session starts. */
  CALL_OPENS_MINUTES_BEFORE: 10,
  /** The instructor plus the students: everyone sends video to everyone else. */
  CALL_MAX_PEERS: 6,
} as const;
