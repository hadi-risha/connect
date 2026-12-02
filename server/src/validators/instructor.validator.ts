import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { InstructorApplicationStatus, SessionCategory } from '../constants';

export const instructorDetailsSchema = z.object({
  headline: z.string().trim().min(10, 'Headline is too short').max(100, 'Headline is too long'),
  bio: z.string().trim().min(50, 'Tell us a bit more (at least 50 characters)').max(1500),
  expertise: z.array(z.enum(SessionCategory)).min(1, 'Pick at least one subject').max(5),
  experienceYears: z.number().int().min(0).max(60),
  languages: z.array(z.string().trim().min(2).max(30)).min(1, 'Add at least one language').max(8),
  education: z.string().trim().max(300).optional(),
});

export const rejectApplicationSchema = z.object({
  reason: z.string().trim().min(5, 'Please give a short reason').max(500),
});

export const listApplicationsQuerySchema = z.object({
  status: z.enum(InstructorApplicationStatus).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const idParamSchema = z.object({
  id: z.string().refine((v) => isValidObjectId(v), 'Invalid id'),
});

export type InstructorDetailsDto = z.infer<typeof instructorDetailsSchema>;
export type RejectApplicationDto = z.infer<typeof rejectApplicationSchema>;
export type ListApplicationsQuery = z.infer<typeof listApplicationsQuerySchema>;
