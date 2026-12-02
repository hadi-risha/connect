import { z } from 'zod';
import { BUSINESS } from '../config/business';
import { SessionCategory, SessionSortOption, SessionStatus } from '../constants';
import { findWeeklySlotProblem } from '../utils/availability';
import { dateString, objectId, ownImageUrl, pagination, timezone } from './common';

const weeklySlot = z.object({
  weekday: z.number().int().min(1).max(7),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use the format HH:mm'),
});

const availability = z.object({
  timezone,
  weeklySlots: z.array(weeklySlot).min(1, 'Add at least one time slot').max(35),
  blockedDates: z.array(dateString).max(120).default([]),
  bookingWindowDays: z
    .number()
    .int()
    .min(7, 'Students must be able to book at least 7 days ahead')
    .max(BUSINESS.MAX_BOOKING_WINDOW_DAYS)
    .default(BUSINESS.DEFAULT_BOOKING_WINDOW_DAYS),
});

export const sessionBodySchema = z
  .object({
    title: z.string().trim().min(5, 'Title is too short').max(100, 'Title is too long'),
    description: z.string().trim().min(20, 'Describe the session in a bit more detail').max(2000),
    category: z.enum(SessionCategory),
    priceCents: z
      .number()
      .int()
      .min(BUSINESS.MIN_PRICE_CENTS, 'Minimum price is $1')
      .max(BUSINESS.MAX_PRICE_CENTS, 'Maximum price is $500'),
    durationMinutes: z
      .number()
      .int()
      .min(BUSINESS.MIN_DURATION_MINUTES)
      .max(BUSINESS.MAX_DURATION_MINUTES)
      .refine((m) => m % BUSINESS.DURATION_STEP_MINUTES === 0, 'Use steps of 15 minutes'),
    maxParticipants: z.number().int().min(1).max(BUSINESS.MAX_PARTICIPANTS),
    thumbnailUrl: ownImageUrl.optional(),
    availability,
  })
  .superRefine((value, ctx) => {
    const problem = findWeeklySlotProblem(value.availability.weeklySlots, value.durationMinutes);
    if (problem) {
      ctx.addIssue({ code: 'custom', path: ['availability', 'weeklySlots'], message: problem });
    }
  });

export const browseSessionsQuerySchema = z
  .object({
    q: z.string().trim().max(100).optional(),
    category: z.enum(SessionCategory).optional(),
    instructorId: objectId.optional(),
    minPriceCents: z.coerce.number().int().min(0).optional(),
    maxPriceCents: z.coerce.number().int().min(0).optional(),
    sort: z.enum(SessionSortOption).default(SessionSortOption.NEWEST),
    // students do not see sessions they already booked, unless they search or switch this off
    hideBooked: z
      .enum(['true', 'false'])
      .default('true')
      .transform((v) => v === 'true'),
    ...pagination,
  })
  .refine(
    (v) =>
      v.minPriceCents === undefined ||
      v.maxPriceCents === undefined ||
      v.minPriceCents <= v.maxPriceCents,
    { message: 'Minimum price is higher than the maximum', path: ['minPriceCents'] }
  );

export const recommendedQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(20).default(8),
});

export const mySessionsQuerySchema = z.object({
  status: z.enum(SessionStatus).optional(),
  ...pagination,
});

export const slotsQuerySchema = z.object({
  from: dateString.optional(),
  to: dateString.optional(),
});

export type SessionBodyDto = z.infer<typeof sessionBodySchema>;
export type BrowseSessionsQueryDto = z.infer<typeof browseSessionsQuerySchema>;
export type MySessionsQueryDto = z.infer<typeof mySessionsQuerySchema>;
export type SlotsQueryDto = z.infer<typeof slotsQuerySchema>;
