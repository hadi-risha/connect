import type { AiRatingItem, AiRatingSummary, IAiRating } from '../interfaces/ai.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { AiRatingModel } from '../models/AiRating.model';
import { BaseRepository } from './BaseRepository';
import type { IAiRatingRepository } from './interfaces/IAiRatingRepository';

export class AiRatingRepository extends BaseRepository<IAiRating> implements IAiRatingRepository {
  constructor() {
    super(AiRatingModel);
  }

  async upsertRating(data: Omit<IAiRating, 'createdAt' | 'updatedAt'>): Promise<void> {
    await this.model
      .updateOne(
        { messageId: data.messageId, userId: data.userId },
        { $set: data },
        { upsert: true }
      )
      .exec();
  }

  async listForAdmin(
    score: number | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResult<AiRatingItem>> {
    const [result] = await this.model.aggregate<{
      items: AiRatingItem[];
      total: { n: number }[];
    }>([
      { $match: score ? { score } : {} },
      { $sort: { updatedAt: -1 } },
      {
        $facet: {
          items: [
            { $skip: (page - 1) * limit },
            { $limit: limit },
            { $lookup: { from: 'users', localField: 'userId', foreignField: '_id', as: 'u' } },
            { $unwind: { path: '$u', preserveNullAndEmptyArrays: true } },
            {
              $project: {
                _id: { $toString: '$_id' },
                score: 1,
                comment: 1,
                question: 1,
                answer: 1,
                createdAt: '$updatedAt',
                user: {
                  _id: { $toString: '$userId' },
                  name: { $ifNull: ['$u.name', 'Deleted user'] },
                  email: { $ifNull: ['$u.email', ''] },
                },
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

  async summary(): Promise<AiRatingSummary> {
    const rows = await this.model.aggregate<{ _id: number; n: number }>([
      { $group: { _id: '$score', n: { $sum: 1 } } },
    ]);

    const distribution: AiRatingSummary['distribution'] = {
      '1': 0,
      '2': 0,
      '3': 0,
      '4': 0,
      '5': 0,
    };
    let count = 0;
    let sum = 0;
    for (const row of rows) {
      distribution[String(row._id) as keyof typeof distribution] = row.n;
      count += row.n;
      sum += row._id * row.n;
    }
    return { count, average: count ? Math.round((sum / count) * 100) / 100 : 0, distribution };
  }
}
