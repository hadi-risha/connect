import { z } from 'zod';
import { Role } from '../constants';
import { ownImageUrl, timezone } from './common';

export const updateProfileSchema = z
  .object({
    name: z.string().trim().min(2, 'Name is too short').max(60, 'Name is too long'),
    bio: z.string().trim().max(300, 'Bio can be at most 300 characters'),
    timezone,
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

export const switchRoleSchema = z.object({
  role: z.enum([Role.STUDENT, Role.INSTRUCTOR]),
});

export type SwitchRoleDto = z.infer<typeof switchRoleSchema>;
export type UpdateProfileDto = z.infer<typeof updateProfileSchema>;
export type ChangePasswordDto = z.infer<typeof changePasswordSchema>;
