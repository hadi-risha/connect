import type { HydratedDocument } from 'mongoose';
import type { SessionCategory, SessionSortOption } from '../../constants';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type {
  CategoryCount,
  ISession,
  SessionDetail,
  SessionListItem,
} from '../../interfaces/session.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface BrowseSessionsQuery {
  q?: string;
  category?: SessionCategory;
  instructorId?: string;
  minPriceCents?: number;
  maxPriceCents?: number;
  sort: SessionSortOption;
  page: number;
  limit: number;
  /** Sessions to leave out (for example ones the student already booked) */
  excludeIds?: string[];
}

export interface RecommendQuery {
  categories: SessionCategory[];
  /** Recent search words, matched against title and description */
  terms: string[];
  excludeIds?: string[];
  limit: number;
}

export interface ISessionRepository extends IBaseRepository<ISession> {
  /** Public listing: active sessions whose instructor is currently an active instructor. */
  browse(query: BrowseSessionsQuery): Promise<PaginatedResult<SessionListItem>>;
  /** Sessions matching the given categories or search words, newest first. */
  recommend(query: RecommendQuery): Promise<SessionListItem[]>;
  findDetail(id: string): Promise<SessionDetail | null>;
  findActiveByInstructor(
    instructorId: string,
    excludeSessionId?: string
  ): Promise<HydratedDocument<ISession>[]>;
  categoryCounts(): Promise<CategoryCount[]>;
}
