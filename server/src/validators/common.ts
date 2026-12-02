import { isValidObjectId } from 'mongoose';
import { z } from 'zod';
import { env } from '../config/env';
import { isValidDateString, isValidTimezone } from '../utils/time';

export const objectId = z.string().refine((v) => isValidObjectId(v), 'Invalid id');

export const timezone = z.string().refine(isValidTimezone, 'Unknown time zone');

/** "YYYY-MM-DD" */
export const dateString = z.string().refine(isValidDateString, 'Use the format YYYY-MM-DD');

/** Only images uploaded to our own ImageKit account are accepted. */
export const ownImageUrl = z
  .string()
  .url()
  .refine((u) => u.startsWith(`${env.IMAGEKIT_URL_ENDPOINT.replace(/\/+$/, '')}/`), {
    message: 'Image must be uploaded through Connect',
  });

export const pagination = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
};
