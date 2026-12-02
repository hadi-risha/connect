import { z } from 'zod';
import { AnnouncementLevel, NotificationAudience } from '../constants';

export const listNotificationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  unread: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
});

const title = z.string().trim().min(3, 'Title is too short').max(120, 'Title is too long');
const message = z.string().trim().min(5, 'Message is too short').max(600, 'Message is too long');

const futureDate = z
  .string()
  .datetime({ message: 'Use an ISO date and time' })
  .transform((v) => new Date(v))
  .refine((d) => d.getTime() > Date.now(), 'The end time must be in the future');

export const createAnnouncementSchema = z.object({
  title,
  message,
  audience: z.enum(NotificationAudience),
  level: z.enum(AnnouncementLevel).default(AnnouncementLevel.INFO),
  expiresAt: futureDate.optional(),
});

// the audience of a sent announcement cannot change, because it has already been delivered
export const updateAnnouncementSchema = z
  .object({
    title,
    message,
    level: z.enum(AnnouncementLevel),
    expiresAt: futureDate.nullable(), // null removes the end time
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export type ListNotificationsQuery = z.infer<typeof listNotificationsQuerySchema>;
export type CreateAnnouncementDto = z.infer<typeof createAnnouncementSchema>;
export type UpdateAnnouncementDto = z.infer<typeof updateAnnouncementSchema>;
