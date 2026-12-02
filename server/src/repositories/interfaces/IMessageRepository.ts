import type { HydratedDocument } from 'mongoose';
import type { ChatReaction } from '../../constants';
import type { IMessage } from '../../interfaces/chat.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface MessagePageQuery {
  /** Return messages older than this message id (for "load earlier") */
  before?: string;
  /** Ignore messages up to this time (the user deleted the chat) */
  since?: Date;
  limit: number;
}

export interface IMessageRepository extends IBaseRepository<IMessage> {
  /** Newest first. The caller reverses for display. */
  listBefore(
    conversationId: string,
    query: MessagePageQuery
  ): Promise<HydratedDocument<IMessage>[]>;
  /** A few messages before and after one message, oldest first (for moderation). */
  listAround(
    conversationId: string,
    messageId: string,
    before: number,
    after: number
  ): Promise<HydratedDocument<IMessage>[]>;
  latest(conversationId: string): Promise<HydratedDocument<IMessage> | null>;
  edit(messageId: string, text: string): Promise<HydratedDocument<IMessage> | null>;
  /** Removes the content and reactions, keeps a placeholder. */
  softDelete(messageId: string): Promise<HydratedDocument<IMessage> | null>;
  /** Sets this user's reaction, or removes it when emoji is null. */
  setReaction(
    messageId: string,
    userId: string,
    emoji: ChatReaction | null
  ): Promise<HydratedDocument<IMessage> | null>;
  deleteByConversation(conversationId: string): Promise<void>;
}
