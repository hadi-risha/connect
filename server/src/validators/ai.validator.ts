import { z } from 'zod';
import { objectId, pagination } from './common';

export const sendAiMessageSchema = z.object({
  /** Leave out to start a new chat */
  chatId: objectId.optional(),
  text: z
    .string()
    .trim()
    .min(1, 'Type your question')
    .max(1000, 'Please keep it under 1000 characters'),
});

export const rateAnswerSchema = z.object({
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(500).optional(),
});

export const aiMessageParamsSchema = z.object({ id: objectId, messageId: objectId });

export const listAiChatsQuerySchema = z.object(pagination);

export const listAiRatingsQuerySchema = z.object({
  score: z.coerce.number().int().min(1).max(5).optional(),
  page: pagination.page,
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export type SendAiMessageDto = z.infer<typeof sendAiMessageSchema>;
export type RateAnswerDto = z.infer<typeof rateAnswerSchema>;
export type ListAiRatingsQuery = z.infer<typeof listAiRatingsQuerySchema>;
