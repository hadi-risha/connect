import type { ISearchHistory } from '../../interfaces/notification.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface ISearchHistoryRepository extends IBaseRepository<ISearchHistory> {
  record(userId: string, query: string): Promise<void>;
  /** Most recent searches first. */
  recent(userId: string, limit: number): Promise<string[]>;
}
