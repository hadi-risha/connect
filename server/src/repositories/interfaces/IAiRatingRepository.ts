import type { AiRatingItem, AiRatingSummary, IAiRating } from '../../interfaces/ai.interface';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IAiRatingRepository extends IBaseRepository<IAiRating> {
  /** Creates the rating, or replaces this person's earlier rating of the same answer. */
  upsertRating(data: Omit<IAiRating, 'createdAt' | 'updatedAt'>): Promise<void>;
  listForAdmin(
    score: number | undefined,
    page: number,
    limit: number
  ): Promise<PaginatedResult<AiRatingItem>>;
  summary(): Promise<AiRatingSummary>;
}
