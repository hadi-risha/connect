/** Business rules that are not secrets, kept in one place so they are easy to find and change. */
export const BUSINESS = {
  /** A slot cannot be booked if it starts sooner than this. */
  MIN_LEAD_MINUTES: 60,
  /** How long an unpaid booking holds its seat. */
  SEAT_HOLD_MINUTES: 15,

  MIN_DURATION_MINUTES: 30,
  MAX_DURATION_MINUTES: 240,
  DURATION_STEP_MINUTES: 15,
  MAX_PARTICIPANTS: 20,

  MIN_PRICE_CENTS: 100,
  MAX_PRICE_CENTS: 50_000,
  CURRENCY: 'usd',

  DEFAULT_BOOKING_WINDOW_DAYS: 60,
  MAX_BOOKING_WINDOW_DAYS: 180,
  MAX_SLOT_RANGE_DAYS: 31,
} as const;
