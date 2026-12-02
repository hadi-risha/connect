import type {
  AiChatSummary,
  AiChatView,
  AiMessageView,
  AiRatingItem,
  AiRatingSummary,
} from '../../interfaces/ai.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type {
  ListAiRatingsQuery,
  RateAnswerDto,
  SendAiMessageDto,
} from '../../validators/ai.validator';

export interface AiReply {
  chat: AiChatSummary;
  question: AiMessageView;
  answer: AiMessageView;
}

export interface IAiService {
  /** Sends a question to the assistant. Starts a new chat when no chatId is given. */
  ask(userId: string, dto: SendAiMessageDto): Promise<AiReply>;
  list(userId: string, page: number, limit: number): Promise<PaginatedResult<AiChatSummary>>;
  get(userId: string, chatId: string): Promise<AiChatView>;
  remove(userId: string, chatId: string): Promise<void>;
  rate(userId: string, chatId: string, messageId: string, dto: RateAnswerDto): Promise<void>;

  // admin
  listRatings(
    query: ListAiRatingsQuery
  ): Promise<PaginatedResult<AiRatingItem> & { summary: AiRatingSummary }>;
}
