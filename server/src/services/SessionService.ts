import { Types, type HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { BUSINESS } from '../config/business';
import { Role, SessionCategory, SessionStatus } from '../constants';
import type { AuthUser } from '../interfaces/auth.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type {
  CategoryCount,
  ISession,
  SessionDetail,
  SessionListItem,
  SessionSlot,
} from '../interfaces/session.interface';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { ISearchHistoryRepository } from '../repositories/interfaces/ISearchHistoryRepository';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import { weeklySlotsOverlap } from '../utils/availability';
import { formatTime12, utcToLocal, WEEKDAY_NAMES } from '../utils/time';
import type {
  BrowseSessionsQueryDto,
  MySessionsQueryDto,
  SessionBodyDto,
  SlotsQueryDto,
} from '../validators/session.validator';
import type { ISessionService } from './interfaces/ISessionService';
import type { ISlotService } from './interfaces/ISlotService';

const RECENT_SEARCHES = 5;
const TOP_CATEGORIES = 3;

export class SessionService implements ISessionService {
  constructor(
    private readonly sessions: ISessionRepository,
    private readonly bookings: IBookingRepository,
    private readonly slots: ISlotService,
    private readonly searches: ISearchHistoryRepository
  ) {}

  // ---- instructor ----

  async create(instructorId: string, dto: SessionBodyDto): Promise<SessionDetail> {
    await this.assertNoOwnOverlap(instructorId, dto);

    const session = await this.sessions.create({
      ...dto,
      instructorId: new Types.ObjectId(instructorId),
      currency: BUSINESS.CURRENCY,
      status: SessionStatus.ACTIVE,
      availability: this.cleanAvailability(dto),
    });
    return this.detailOrThrow(session.id);
  }

  async update(
    instructorId: string,
    sessionId: string,
    dto: SessionBodyDto
  ): Promise<SessionDetail> {
    const session = await this.getOwned(instructorId, sessionId);
    if (session.status === SessionStatus.ARCHIVED) {
      throw ApiError.conflict('Restore this session before editing it', 'SESSION_ARCHIVED');
    }

    await this.assertNoOwnOverlap(instructorId, dto, sessionId);
    await this.assertCompatibleWithBookings(session, dto);

    // thumbnailUrl is set explicitly so leaving it out removes the picture
    Object.assign(session, dto, {
      thumbnailUrl: dto.thumbnailUrl,
      availability: this.cleanAvailability(dto),
    });
    await session.save();
    return this.detailOrThrow(sessionId);
  }

  async archive(instructorId: string, sessionId: string): Promise<void> {
    // Existing bookings stay valid; archiving only stops new ones.
    const session = await this.getOwned(instructorId, sessionId);
    session.status = SessionStatus.ARCHIVED;
    await session.save();
  }

  async restore(instructorId: string, sessionId: string): Promise<void> {
    const session = await this.getOwned(instructorId, sessionId);
    await this.assertNoOwnOverlap(instructorId, session, sessionId);
    session.status = SessionStatus.ACTIVE;
    await session.save();
  }

  listMine(instructorId: string, query: MySessionsQueryDto): Promise<PaginatedResult<ISession>> {
    return this.sessions.findPaginated(
      { instructorId, ...(query.status && { status: query.status }) },
      { page: query.page, limit: query.limit }
    );
  }

  // ---- everyone ----

  async browse(
    query: BrowseSessionsQueryDto,
    viewer?: AuthUser
  ): Promise<PaginatedResult<SessionListItem>> {
    let excludeIds: string[] | undefined;
    // Already-booked sessions are hidden from the list, but a search still finds them.
    if (viewer?.role === Role.STUDENT && query.hideBooked && !query.q) {
      excludeIds = await this.bookings.findUpcomingSessionIdsForStudent(viewer.id);
    }
    // Remember what students look for. It feeds their recommendations, and a failure here
    // must never break the search itself.
    if (viewer?.role === Role.STUDENT && query.q && query.page === 1) {
      this.searches
        .record(viewer.id, query.q)
        .catch((err) => logger.warn(`Could not save search: ${String(err)}`));
    }

    return this.sessions.browse({ ...query, excludeIds });
  }

  async recommended(viewer: AuthUser, limit: number): Promise<SessionListItem[]> {
    const [booked, searched, alreadyBooked] = await Promise.all([
      this.bookings.categoryCountsForStudent(viewer.id),
      this.searches.recent(viewer.id, RECENT_SEARCHES),
      this.bookings.findUpcomingSessionIdsForStudent(viewer.id),
    ]);

    const picks = await this.sessions.recommend({
      categories: booked.slice(0, TOP_CATEGORIES).map((c) => c.category),
      terms: searched,
      excludeIds: alreadyBooked,
      limit,
    });
    if (picks.length >= limit) return picks;

    // Not enough matches (or a brand new student): fill the rest with the newest sessions.
    const filler = await this.sessions.recommend({
      categories: [],
      terms: [],
      excludeIds: [...alreadyBooked, ...picks.map((s) => s._id)],
      limit: limit - picks.length,
    });
    return [...picks, ...filler];
  }

  async getDetail(sessionId: string, viewer?: AuthUser): Promise<SessionDetail> {
    const detail = await this.detailOrThrow(sessionId);
    if (detail.status === SessionStatus.ARCHIVED) {
      const isOwner = viewer?.id === detail.instructor._id;
      if (!isOwner && viewer?.role !== Role.ADMIN) throw ApiError.notFound('Session not found');
    }
    return detail;
  }

  async getSlots(
    sessionId: string,
    range: SlotsQueryDto,
    viewer?: AuthUser
  ): Promise<SessionSlot[]> {
    const session = await this.sessions.findById(sessionId);
    if (!session || session.status !== SessionStatus.ACTIVE) {
      throw ApiError.notFound('Session not found');
    }
    const viewerId = viewer?.role === Role.STUDENT ? viewer.id : undefined;
    return this.slots.generateSlots(session, range, viewerId);
  }

  async categories(): Promise<CategoryCount[]> {
    const counts = new Map(
      (await this.sessions.categoryCounts()).map((c) => [c.category, c.count])
    );
    // every category is listed, even the empty ones, so the filter UI is stable
    return Object.values(SessionCategory).map((category) => ({
      category,
      count: counts.get(category) ?? 0,
    }));
  }

  // ---- helpers ----

  private async getOwned(instructorId: string, sessionId: string) {
    const session = await this.sessions.findById(sessionId);
    // 404 (not 403) so other instructors cannot probe for ids
    if (!session || session.instructorId.toString() !== instructorId) {
      throw ApiError.notFound('Session not found');
    }
    return session;
  }

  private async detailOrThrow(sessionId: string): Promise<SessionDetail> {
    const detail = await this.sessions.findDetail(sessionId);
    if (!detail) throw ApiError.notFound('Session not found');
    return detail;
  }

  private cleanAvailability(dto: Pick<SessionBodyDto, 'availability'>) {
    return {
      ...dto.availability,
      blockedDates: [...new Set(dto.availability.blockedDates)].sort(),
    };
  }

  /** An instructor cannot teach two sessions at the same weekly time. */
  private async assertNoOwnOverlap(
    instructorId: string,
    candidate: Pick<SessionBodyDto, 'availability' | 'durationMinutes'>,
    excludeSessionId?: string
  ) {
    const others = await this.sessions.findActiveByInstructor(instructorId, excludeSessionId);

    for (const other of others) {
      // comparing wall-clock times only makes sense inside one time zone
      if (other.availability.timezone !== candidate.availability.timezone) continue;

      for (const mine of candidate.availability.weeklySlots) {
        for (const theirs of other.availability.weeklySlots) {
          if (weeklySlotsOverlap(mine, candidate.durationMinutes, theirs, other.durationMinutes)) {
            throw ApiError.conflict(
              `${WEEKDAY_NAMES[mine.weekday]} ${formatTime12(mine.startTime)} clashes with your session "${other.title}"`,
              'SESSION_TIME_CLASH'
            );
          }
        }
      }
    }
  }

  /** Edits must not break bookings students have already paid for. */
  private async assertCompatibleWithBookings(
    session: HydratedDocument<ISession>,
    dto: SessionBodyDto
  ) {
    const upcoming = await this.bookings.findUpcomingActiveBySession(session.id);
    if (upcoming.length === 0) return;

    if (dto.durationMinutes !== session.durationMinutes) {
      throw ApiError.conflict(
        'The duration cannot change while students have upcoming bookings',
        'HAS_UPCOMING_BOOKINGS'
      );
    }
    if (dto.availability.timezone !== session.availability.timezone) {
      throw ApiError.conflict(
        'The time zone cannot change while students have upcoming bookings',
        'HAS_UPCOMING_BOOKINGS'
      );
    }

    const perSlot = new Map<number, number>();
    for (const b of upcoming) {
      perSlot.set(b.startAt.getTime(), (perSlot.get(b.startAt.getTime()) ?? 0) + 1);
    }
    if (Math.max(...perSlot.values()) > dto.maxParticipants) {
      throw ApiError.conflict(
        'There are more students booked on one slot than the new seat limit allows',
        'HAS_UPCOMING_BOOKINGS'
      );
    }

    const blocked = new Set(dto.availability.blockedDates);
    for (const b of upcoming) {
      const local = utcToLocal(b.startAt, dto.availability.timezone);
      const stillOffered = dto.availability.weeklySlots.some(
        (s) => s.weekday === local.weekday && s.startTime === local.time
      );
      if (!stillOffered || blocked.has(local.date)) {
        throw ApiError.conflict(
          `${local.date} at ${formatTime12(local.time)} already has a booking, so it cannot be removed or blocked`,
          'HAS_UPCOMING_BOOKINGS'
        );
      }
    }
  }
}
