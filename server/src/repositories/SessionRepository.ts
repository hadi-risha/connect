import type { HydratedDocument, PipelineStage } from 'mongoose';
import { Types } from 'mongoose';
import { Role, SessionSortOption, SessionStatus } from '../constants';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type {
  CategoryCount,
  ISession,
  SessionDetail,
  SessionListItem,
} from '../interfaces/session.interface';
import { SessionModel } from '../models/Session.model';
import { BaseRepository } from './BaseRepository';
import type {
  BrowseSessionsQuery,
  ISessionRepository,
  RecommendQuery,
} from './interfaces/ISessionRepository';

const SORTS: Record<SessionSortOption, Record<string, 1 | -1>> = {
  [SessionSortOption.NEWEST]: { createdAt: -1 },
  [SessionSortOption.PRICE_LOW]: { priceCents: 1, createdAt: -1 },
  [SessionSortOption.PRICE_HIGH]: { priceCents: -1, createdAt: -1 },
  [SessionSortOption.SHORTEST]: { durationMinutes: 1, createdAt: -1 },
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Attach the instructor's name, avatar and headline to each session. */
const joinInstructor: PipelineStage.FacetPipelineStage[] = [
  { $lookup: { from: 'users', localField: 'instructorId', foreignField: '_id', as: 'user' } },
  { $unwind: '$user' },
  {
    $lookup: {
      from: 'instructorprofiles',
      localField: 'instructorId',
      foreignField: 'userId',
      as: 'profile',
    },
  },
  { $unwind: { path: '$profile', preserveNullAndEmptyArrays: true } },
  {
    $addFields: {
      instructor: {
        _id: { $toString: '$user._id' },
        name: '$user.name',
        avatarUrl: '$user.avatarUrl',
        headline: '$profile.headline',
      },
      _id: { $toString: '$_id' },
    },
  },
];

export class SessionRepository extends BaseRepository<ISession> implements ISessionRepository {
  constructor() {
    super(SessionModel);
  }

  async browse(query: BrowseSessionsQuery): Promise<PaginatedResult<SessionListItem>> {
    const match: Record<string, unknown> = { status: SessionStatus.ACTIVE };
    if (query.category) match.category = query.category;
    if (query.instructorId) match.instructorId = new Types.ObjectId(query.instructorId);
    if (query.q) {
      const rx = new RegExp(escapeRegex(query.q), 'i');
      match.$or = [{ title: rx }, { description: rx }];
    }
    if (query.minPriceCents !== undefined || query.maxPriceCents !== undefined) {
      match.priceCents = {
        ...(query.minPriceCents !== undefined && { $gte: query.minPriceCents }),
        ...(query.maxPriceCents !== undefined && { $lte: query.maxPriceCents }),
      };
    }
    if (query.excludeIds?.length) {
      match._id = { $nin: query.excludeIds.map((id) => new Types.ObjectId(id)) };
    }

    return this.listPage(match, SORTS[query.sort], query.page, query.limit);
  }

  async recommend(query: RecommendQuery): Promise<SessionListItem[]> {
    const match: Record<string, unknown> = { status: SessionStatus.ACTIVE };
    if (query.excludeIds?.length) {
      match._id = { $nin: query.excludeIds.map((id) => new Types.ObjectId(id)) };
    }

    const either: Record<string, unknown>[] = [];
    if (query.categories.length) either.push({ category: { $in: query.categories } });
    for (const term of query.terms) {
      const rx = new RegExp(escapeRegex(term), 'i');
      either.push({ title: rx }, { description: rx });
    }
    // nothing to go on yet (new user): fall back to the newest sessions
    if (either.length) match.$or = either;

    const page = await this.listPage(match, SORTS[SessionSortOption.NEWEST], 1, query.limit);
    return page.items;
  }

  /** One page of public session cards for any filter. Hides sessions of non-instructors. */
  private async listPage(
    match: Record<string, unknown>,
    sort: Record<string, 1 | -1>,
    page: number,
    limit: number
  ): Promise<PaginatedResult<SessionListItem>> {
    const skip = (page - 1) * limit;

    const [result] = await this.model.aggregate<{
      items: SessionListItem[];
      total: { n: number }[];
    }>([
      { $match: match },
      { $lookup: { from: 'users', localField: 'instructorId', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
      // someone who switched back to student, or was blocked, is not listed
      { $match: { 'u.role': Role.INSTRUCTOR, 'u.isBlocked': false } },
      { $project: { u: 0 } },
      { $sort: sort },
      {
        $facet: {
          items: [
            { $skip: skip },
            { $limit: limit },
            ...joinInstructor,
            {
              $project: {
                title: 1,
                category: 1,
                priceCents: 1,
                currency: 1,
                durationMinutes: 1,
                maxParticipants: 1,
                thumbnailUrl: 1,
                createdAt: 1,
                instructor: 1,
                description: { $substrCP: ['$description', 0, 180] },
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
      page: page,
      limit: limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    };
  }

  async findDetail(id: string): Promise<SessionDetail | null> {
    if (!Types.ObjectId.isValid(id)) return null;
    const [row] = await this.model.aggregate<SessionDetail>([
      { $match: { _id: new Types.ObjectId(id) } },
      ...joinInstructor,
      { $project: { user: 0, profile: 0, instructorId: 0 } },
    ]);
    return row ?? null;
  }

  findActiveByInstructor(
    instructorId: string,
    excludeSessionId?: string
  ): Promise<HydratedDocument<ISession>[]> {
    return this.model
      .find({
        instructorId,
        status: SessionStatus.ACTIVE,
        ...(excludeSessionId && { _id: { $ne: excludeSessionId } }),
      })
      .exec();
  }

  async categoryCounts(): Promise<CategoryCount[]> {
    const rows = await this.model.aggregate<{ _id: CategoryCount['category']; count: number }>([
      { $match: { status: SessionStatus.ACTIVE } },
      { $lookup: { from: 'users', localField: 'instructorId', foreignField: '_id', as: 'u' } },
      { $unwind: '$u' },
      { $match: { 'u.role': Role.INSTRUCTOR, 'u.isBlocked': false } },
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
    ]);
    return rows.map((r) => ({ category: r._id, count: r.count }));
  }
}
