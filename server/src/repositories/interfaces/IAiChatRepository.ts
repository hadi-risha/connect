import type { HydratedDocument } from 'mongoose';
import type { AiChatSummary, IAiChat, IAiMessage } from '../../interfaces/ai.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IAiChatRepository extends IBaseRepository<IAiChat> {
  /** The user's chats, newest activity first, without the messages. */
  listSummaries(
    userId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<AiChatSummary>>;
  /** The chat, only if it belongs to this user. */
  findOwned(chatId: string, userId: string): Promise<HydratedDocument<IAiChat> | null>;
  appendMessages(chatId: string, messages: IAiMessage[]): Promise<void>;
  deleteOwned(chatId: string, userId: string): Promise<boolean>;
  setMessageRating(chatId: string, messageId: string, score: number): Promise<void>;
}
