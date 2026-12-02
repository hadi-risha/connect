import { z } from 'zod';
import { BookingTab } from '../constants';
import { objectId, pagination } from './common';

export const createBookingSchema = z.object({
  sessionId: objectId,
  startAt: z
    .string()
    .datetime({ message: 'Use an ISO date and time, e.g. 2026-12-10T04:30:00.000Z' })
    .transform((v) => new Date(v)),
});

export const listBookingsQuerySchema = z.object({
  tab: z.enum(BookingTab).default(BookingTab.UPCOMING),
  ...pagination,
});

export const listStudentsQuerySchema = z.object(pagination);

export const cancelBookingSchema = z.object({
  reason: z.string().trim().min(5, 'Please give a short reason').max(500).optional(),
});

export type CreateBookingDto = z.infer<typeof createBookingSchema>;
export type ListBookingsQueryDto = z.infer<typeof listBookingsQuerySchema>;
export type CancelBookingDto = z.infer<typeof cancelBookingSchema>;
