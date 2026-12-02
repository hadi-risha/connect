import { z } from 'zod';
import { CHAT_REACTIONS, GroupRole, ReportReason } from '../constants';
import { objectId, ownImageUrl } from './common';

const email = z.string().trim().toLowerCase().email('Enter a valid email address');

export const startDirectSchema = z.object({ userId: objectId });

export const createGroupSchema = z.object({
  name: z.string().trim().min(2, 'Group name is too short').max(60, 'Group name is too long'),
  bio: z.string().trim().max(300).optional(),
  imageUrl: ownImageUrl.optional(),
  memberEmails: z.array(email).max(50).default([]),
});

export const updateGroupSchema = z
  .object({
    name: z.string().trim().min(2).max(60),
    bio: z.string().trim().max(300),
    imageUrl: ownImageUrl.nullable(), // null removes the picture
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

export const addMembersSchema = z.object({ emails: z.array(email).min(1).max(50) });
export const memberRoleSchema = z.object({ role: z.enum(GroupRole) });

export const memberParamsSchema = z.object({ id: objectId, userId: objectId });
export const tokenParamSchema = z.object({ token: z.string().min(16).max(64) });

export const historyQuerySchema = z.object({
  before: objectId.optional(),
  limit: z.coerce.number().int().min(1).max(50).default(30),
});

export const searchQuerySchema = z.object({
  q: z.string().trim().min(2, 'Type at least 2 letters').max(50),
});

export const reportSchema = z.object({
  conversationId: objectId,
  messageId: objectId.optional(),
  reason: z.enum(ReportReason),
  details: z.string().trim().max(500).optional(),
});

// ---- socket event payloads ----

const messageText = z.string().trim().min(1).max(2000);

export const sendMessageSchema = z
  .object({
    conversationId: objectId,
    text: messageText.optional(),
    imageUrl: ownImageUrl.optional(),
    /** Lets the sender match the server's copy to the message it showed instantly */
    clientId: z.string().max(64).optional(),
  })
  .refine((v) => v.text || v.imageUrl, { message: 'Write a message or add an image' });

export const editMessageSchema = z.object({ messageId: objectId, text: messageText });
export const messageIdSchema = z.object({ messageId: objectId });
export const reactSchema = z.object({
  messageId: objectId,
  emoji: z.enum(CHAT_REACTIONS).nullable(), // null removes the reaction
});
export const conversationIdSchema = z.object({ conversationId: objectId });
export const typingSchema = z.object({ conversationId: objectId, isTyping: z.boolean() });
export const watchSchema = z.object({ userIds: z.array(objectId).max(200) });

export type CreateGroupDto = z.infer<typeof createGroupSchema>;
export type UpdateGroupDto = z.infer<typeof updateGroupSchema>;
export type SendMessageDto = z.infer<typeof sendMessageSchema>;
export type ReportDto = z.infer<typeof reportSchema>;
export type HistoryQueryDto = z.infer<typeof historyQuerySchema>;
