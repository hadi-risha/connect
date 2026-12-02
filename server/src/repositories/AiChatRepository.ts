import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';
import type { AiChatSummary, IAiChat, IAiMessage } from '../interfaces/ai.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { AiChatModel } from '../models/AiChat.model';
import { BaseRepository } from './BaseRepository';
import type { IAiChatRepository } from './interfaces/IAiChatRepository';

export class AiChatRepository extends BaseRepository<IAiChat> implements IAiChatRepository {
  constructor() {
    super(AiChatModel);
  }

  async listSummaries(
    userId: string,
    page: number,
    limit: number
  ): Promise<PaginatedResult<AiChatSummary>> {
    const [result] = await this.model.aggregate<{
      items: AiChatSummary[];
      total: { n: number }[];
    }>([
      { $match: { userId: new Types.ObjectId(userId) } },
      { $sort: { lastMessageAt: -1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            {
              $project: {
                _id: { $toString: '$_id' },
                title: 1,
                lastMessageAt: 1,
                messageCount: { $size: '$messages' },
              },
            },
          ],
          total: [{ $count: 'n' }],
        },
      },
    ]);

    const total = result.total[0]?.n ?? 0;
    return {
      items: result.items,
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  findOwned(chatId: string, userId: string): Promise<HydratedDocument<IAiChat> | null> {
    if (!Types.ObjectId.isValid(chatId)) return Promise.resolve(null);
    return this.model.findOne({ _id: chatId, userId }).exec();
  }

  async appendMessages(chatId: string, messages: IAiMessage[]): Promise<void> {
    await this.model
      .updateOne(
        { _id: chatId },
        { $push: { messages: { $each: messages } }, $set: { lastMessageAt: new Date() } }
      )
      .exec();
  }

  async deleteOwned(chatId: string, userId: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(chatId)) return false;
    const res = await this.model.deleteOne({ _id: chatId, userId }).exec();
    return res.deletedCount === 1;
  }

  async setMessageRating(chatId: string, messageId: string, score: number): Promise<void> {
    await this.model
      .updateOne(
        { _id: chatId },
        { $set: { 'messages.$[m].rating': score } },
        { arrayFilters: [{ 'm._id': new Types.ObjectId(messageId) }] }
      )
      .exec();
  }
}
