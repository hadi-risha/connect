import type { ISearchHistory } from '../interfaces/notification.interface';
import { SearchHistoryModel } from '../models/SearchHistory.model';
import { BaseRepository } from './BaseRepository';
import type { ISearchHistoryRepository } from './interfaces/ISearchHistoryRepository';

export class SearchHistoryRepository
  extends BaseRepository<ISearchHistory>
  implements ISearchHistoryRepository
{
  constructor() {
    super(SearchHistoryModel);
  }

  async record(userId: string, query: string): Promise<void> {
    await this.model
      .updateOne(
        { userId, query: query.toLowerCase() },
        { $set: { lastSearchedAt: new Date() } },
        { upsert: true }
      )
      .exec();
  }

  async recent(userId: string, limit: number): Promise<string[]> {
    const rows = await this.model
      .find({ userId })
      .sort('-lastSearchedAt')
      .limit(limit)
      .lean()
      .exec();
    return rows.map((r) => r.query);
  }
}
