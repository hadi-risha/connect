import rateLimit from 'express-rate-limit';

/**
 * Limits one signed-in user, not one IP address. Use it after `authenticate` on endpoints that cost
 * money or send things (the AI assistant, creating bookings, reporting chats).
 */
export function perUserLimit(limit: number, windowMinutes: number) {
  return rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req) => req.user?.id ?? 'anonymous',
    message: {
      success: false,
      message: 'You are doing that too often. Please wait a little and try again.',
      code: 'RATE_LIMITED',
    },
  });
}
