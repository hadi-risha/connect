import { z } from 'zod';
import { env } from '../config/env';

const isValidTimezone = (tz: string) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
};

const ownImageUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith(`${env.IMAGEKIT_URL_ENDPOINT.replace(/\/+$/, '')}/`), {
    message: 'Image must be uploaded through Connect',
  });

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is too short').max(60, 'Name is too long'),
    bio: z.string().trim().max(300, 'Bio can be at most 300 characters'),
    timezone: z.string().refine(isValidTimezone, 'Unknown time zone'),
    avatarUrl: ownImageUrl.nullable(), // null removes the picture
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password'),
    newPassword: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .max(72, 'Password is too long')
      .regex(/[A-Za-z]/, 'Password needs at least one letter')
      .regex(/\d/, 'Password needs at least one number'),
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    message: 'New password must be different from the current one',
    path: ['newPassword'],
  });

export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
