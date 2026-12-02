import type { HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { Role, StatusCodes } from '../constants';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type {
  AdminUserDetail,
  AdminUserRecord,
  AdminUserView,
  BlockPreview,
} from '../interfaces/admin.interface';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import type { IUser } from '../interfaces/user.interface';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { IChatReportRepository } from '../repositories/interfaces/IChatReportRepository';
import type { IRefreshTokenRepository } from '../repositories/interfaces/IRefreshTokenRepository';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { BlockUserDto, ListUsersQuery } from '../validators/admin.validator';
import type { IAdminUserService, BlockOutcome } from './interfaces/IAdminUserService';
import type { IBookingService } from './interfaces/IBookingService';

const SORTS: Record<ListUsersQuery['sort'], string> = {
  newest: '-createdAt',
  oldest: 'createdAt',
  name: 'name',
};

const toAdminView = (u: AdminUserRecord | HydratedDocument<IUser>): AdminUserView => ({
  _id: String(u._id),
  name: u.name,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatarUrl,
  providers: u.providers,
  isVerified: u.isVerified,
  isBlocked: u.isBlocked,
  blockReason: u.blockReason,
  blockedAt: u.blockedAt,
  instructorApproved: u.instructorApproved,
  lastLoginAt: u.lastLoginAt,
  lastSeenAt: u.lastSeenAt,
  createdAt: u.createdAt,
});

export class AdminUserService implements IAdminUserService {
  constructor(
    private readonly users: IUserRepository,
    private readonly bookings: IBookingRepository,
    private readonly sessions: ISessionRepository,
    private readonly reports: IChatReportRepository,
    private readonly bookingService: IBookingService,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly realtime: IRealtimeGateway
  ) {}

  async list(query: ListUsersQuery): Promise<PaginatedResult<AdminUserView>> {
    const page = await this.users.searchForAdmin({
      text: query.q,
      role: query.role,
      status: query.status,
      page: query.page,
      limit: query.limit,
      sort: SORTS[query.sort],
    });
    return { ...page, items: (page.items as AdminUserRecord[]).map(toAdminView) };
  }

  async detail(userId: string): Promise<AdminUserDetail> {
    const user = await this.mustFind(userId);
    const [asStudent, asInstructor, sessions, against, filed, preview] = await Promise.all([
      this.bookings.count({ studentId: userId }),
      this.bookings.count({ instructorId: userId }),
      this.sessions.count({ instructorId: userId }),
      this.reports.count({ reportedUserId: userId }),
      this.reports.count({ reporterId: userId }),
      this.bookingService.previewCancelAllForUser(userId),
    ]);
    return {
      user: toAdminView(user),
      stats: {
        bookingsAsStudent: asStudent,
        bookingsAsInstructor: asInstructor,
        sessionsCreated: sessions,
        reportsAgainst: against,
        reportsFiled: filed,
        upcomingBookings: preview.bookingsToCancel + preview.holdsToRelease,
      },
    };
  }

  async blockPreview(userId: string): Promise<BlockPreview> {
    await this.mustFind(userId);
    return this.bookingService.previewCancelAllForUser(userId);
  }

  async block(adminId: string, userId: string, dto: BlockUserDto): Promise<BlockOutcome> {
    const user = await this.mustFind(userId);
    if (user.role === Role.ADMIN || userId === adminId) {
      throw ApiError.forbidden('Admin accounts cannot be blocked', 'CANNOT_BLOCK_ADMIN');
    }
    if (user.isBlocked)
      throw ApiError.conflict('This account is already blocked', 'ALREADY_BLOCKED');

    // Show the admin what will happen first, and only go ahead when they agree.
    const preview = await this.bookingService.previewCancelAllForUser(userId);
    const affected = preview.bookingsToCancel + preview.holdsToRelease;
    if (affected > 0 && !dto.confirm) {
      throw new ApiError(
        StatusCodes.CONFLICT,
        `This person has ${affected} upcoming booking${affected === 1 ? '' : 's'}. Blocking will cancel them and refund everyone in full. Confirm to continue`,
        'HAS_UPCOMING_BOOKINGS',
        preview
      );
    }

    const cancelled = await this.bookingService.cancelAllUpcomingForUser(
      adminId,
      userId,
      `This account was suspended: ${dto.reason}`
    );
    if (cancelled.failed.length > 0) {
      // Nothing is lost by stopping here: the bookings that did cancel stay cancelled,
      // and running it again only retries the rest.
      throw new ApiError(
        StatusCodes.BAD_GATEWAY,
        `${cancelled.failed.length} refund(s) did not go through, so the account was not blocked. Please try again`,
        'REFUND_FAILED',
        { failed: cancelled.failed }
      );
    }

    const updated = await this.users.updateById(userId, {
      isBlocked: true,
      blockReason: dto.reason,
      blockedAt: new Date(),
    });
    // Signed out everywhere, right now: no refresh, and any open connection is closed.
    await this.refreshTokens.deleteAllForUser(userId);
    this.realtime.disconnectUser(userId);

    return { user: toAdminView(updated ?? user), cancelled };
  }

  async unblock(userId: string): Promise<AdminUserView> {
    const user = await this.mustFind(userId);
    if (!user.isBlocked) throw ApiError.conflict('This account is not blocked', 'NOT_BLOCKED');

    const updated = await this.users.updateById(userId, {
      isBlocked: false,
      $unset: { blockReason: 1, blockedAt: 1 },
    });
    return toAdminView(updated ?? user);
  }

  private async mustFind(userId: string) {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound('User not found');
    return user;
  }
}
