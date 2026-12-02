import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { buildSupportPrompt } from '../config/supportPrompt';
import { AiMessageRole, StatusCodes } from '../constants';
import type { IAiClient } from '../integrations/gemini.client';
import type {
  AiChatSummary,
  AiChatView,
  AiMessageView,
  AiRatingItem,
  AiRatingSummary,
  IAiChat,
  IAiMessage,
} from '../interfaces/ai.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { IAiChatRepository } from '../repositories/interfaces/IAiChatRepository';
import type { IAiRatingRepository } from '../repositories/interfaces/IAiRatingRepository';
import type {
  ListAiRatingsQuery,
  RateAnswerDto,
  SendAiMessageDto,
} from '../validators/ai.validator';
import type { AiReply, IAiService } from './interfaces/IAiService';

/** How many earlier messages are sent along, so the assistant keeps the thread. */
const HISTORY_TURNS = 10;
const MAX_MESSAGES_PER_CHAT = 60;
/** Keeps one person from using up the shared free-tier quota. */
const RATE_LIMIT = 12;
const RATE_WINDOW_MS = 5 * 60 * 1000;

const toView = (m: IAiMessage): AiMessageView => ({
  _id: String(m._id),
  role: m.role,
  text: m.text,
  rating: m.rating,
  createdAt: m.createdAt,
});

const summaryOf = (chat: HydratedDocument<IAiChat>): AiChatSummary => ({
  _id: chat.id,
  title: chat.title,
  messageCount: chat.messages.length,
  lastMessageAt: chat.lastMessageAt,
});

const titleFrom = (text: string) => (text.length > 50 ? `${text.slice(0, 47)}...` : text);

export class AiService implements IAiService {
  /** userId -> when they sent their recent questions */
  private readonly recent = new Map<string, number[]>();

  constructor(
    private readonly chats: IAiChatRepository,
    private readonly ratings: IAiRatingRepository,
    private readonly client: IAiClient
  ) {}

  async ask(userId: string, dto: SendAiMessageDto): Promise<AiReply> {
    this.assertWithinRateLimit(userId);

    let chat: HydratedDocument<IAiChat> | null = null;
    if (dto.chatId) {
      chat = await this.chats.findOwned(dto.chatId, userId);
      if (!chat) throw ApiError.notFound('Chat not found');
      if (chat.messages.length >= MAX_MESSAGES_PER_CHAT) {
        throw ApiError.conflict('This chat is full. Please start a new one', 'CHAT_FULL');
      }
    }

    const history = (chat?.messages ?? []).slice(-HISTORY_TURNS).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    // Ask first, save afterwards: a failed call leaves no half-finished question behind.
    const text = await this.client.generate({
      systemPrompt: buildSupportPrompt(),
      history,
      message: dto.text,
    });

    const now = new Date();
    const question: IAiMessage = {
      _id: new Types.ObjectId(),
      role: AiMessageRole.USER,
      text: dto.text,
      createdAt: now,
    };
    const answer: IAiMessage = {
      _id: new Types.ObjectId(),
      role: AiMessageRole.MODEL,
      text,
      createdAt: new Date(now.getTime() + 1),
    };

    if (chat) {
      await this.chats.appendMessages(chat.id, [question, answer]);
      chat.messages.push(question, answer);
    } else {
      chat = await this.chats.create({
        userId: new Types.ObjectId(userId),
        title: titleFrom(dto.text),
        messages: [question, answer],
        lastMessageAt: now,
      });
    }

    return { chat: summaryOf(chat), question: toView(question), answer: toView(answer) };
  }

  list(userId: string, page: number, limit: number): Promise<PaginatedResult<AiChatSummary>> {
    return this.chats.listSummaries(userId, page, limit);
  }

  async get(userId: string, chatId: string): Promise<AiChatView> {
    const chat = await this.chats.findOwned(chatId, userId);
    if (!chat) throw ApiError.notFound('Chat not found');
    return { ...summaryOf(chat), messages: chat.messages.map(toView) };
  }

  async remove(userId: string, chatId: string): Promise<void> {
    if (!(await this.chats.deleteOwned(chatId, userId))) throw ApiError.notFound('Chat not found');
  }

  async rate(userId: string, chatId: string, messageId: string, dto: RateAnswerDto): Promise<void> {
    const chat = await this.chats.findOwned(chatId, userId);
    if (!chat) throw ApiError.notFound('Chat not found');

    const index = chat.messages.findIndex((m) => String(m._id) === messageId);
    const answer = chat.messages[index];
    if (!answer || answer.role !== AiMessageRole.MODEL) {
      throw ApiError.badRequest("Only the assistant's answers can be rated", 'NOT_AN_ANSWER');
    }
    // the question is the message just before the answer
    const question = chat.messages[index - 1];

    await this.ratings.upsertRating({
      userId: new Types.ObjectId(userId),
      chatId: chat._id,
      messageId: answer._id,
      question: question?.text ?? '',
      answer: answer.text,
      score: dto.score,
      comment: dto.comment,
    });
    await this.chats.setMessageRating(chat.id, messageId, dto.score);
  }

  async listRatings(
    query: ListAiRatingsQuery
  ): Promise<PaginatedResult<AiRatingItem> & { summary: AiRatingSummary }> {
    const [page, summary] = await Promise.all([
      this.ratings.listForAdmin(query.score, query.page, query.limit),
      this.ratings.summary(),
    ]);
    return { ...page, summary };
  }

  private assertWithinRateLimit(userId: string): void {
    const now = Date.now();
    const sent = (this.recent.get(userId) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
    if (sent.length >= RATE_LIMIT) {
      throw new ApiError(
        StatusCodes.TOO_MANY_REQUESTS,
        'You have asked a lot of questions in a short time. Please wait a few minutes',
        'RATE_LIMITED'
      );
    }
    sent.push(now);
    this.recent.set(userId, sent);
  }
}
