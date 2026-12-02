import { z } from 'zod';
import { ReportStatus, Role } from '../constants';
import { pagination } from './common';

export const listUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  role: z.enum(Role).optional(),
  status: z.enum(['active', 'blocked']).optional(),
  sort: z.enum(['newest', 'oldest', 'name']).default('newest'),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const blockUserSchema = z.object({
  reason: z.string().trim().min(5, 'Please give a short reason').max(300),
  /** Must be true to go ahead when the person has upcoming sessions that would be cancelled */
  confirm: z.boolean().default(false),
});

export const listReportsQuerySchema = z.object({
  status: z.enum(ReportStatus).optional(),
  ...pagination,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const resolveReportSchema = z.object({
  status: z.enum([ReportStatus.RESOLVED, ReportStatus.DISMISSED]),
  note: z.string().trim().min(3, 'Add a short note').max(500),
  /** Also remove the reported message from the chat for everyone */
  deleteMessage: z.boolean().default(false),
});

export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
export type BlockUserDto = z.infer<typeof blockUserSchema>;
export type ListReportsQuery = z.infer<typeof listReportsQuerySchema>;
export type ResolveReportDto = z.infer<typeof resolveReportSchema>;
