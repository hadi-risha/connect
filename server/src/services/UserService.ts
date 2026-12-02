import { ApiError } from '../common/errors/ApiError';
import { Role } from '../constants';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { IImageKitService, UploadAuth } from '../integrations/imagekit.service';
import { toPublicUser } from '../mappers/user.mapper';
import type { PublicUser } from '../interfaces/user.interface';
import type { IRefreshTokenRepository } from '../repositories/interfaces/IRefreshTokenRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { comparePassword, hashPassword } from '../utils/password';
import type {
  ChangePasswordDto,
  SwitchRoleDto,
  UpdateProfileDto,
} from '../validators/user.validator';
import type { IUserService } from './interfaces/IUserService';

export class UserService implements IUserService {
  constructor(
    private readonly users: IUserRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly imageKit: IImageKitService,
    private readonly bookings: IBookingRepository
  ) {}

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const { avatarUrl, ...rest } = dto;
    const update = {
      ...rest,
      ...(avatarUrl === null ? { $unset: { avatarUrl: 1 } } : {}),
      ...(typeof avatarUrl === 'string' ? { avatarUrl } : {}),
    };

    const user = await this.users.updateById(userId, update);
    if (!user) throw ApiError.notFound('Account not found');
    return toPublicUser(user);
  }

  async changePassword(userId: string, dto: ChangePasswordDto): Promise<void> {
    const user = await this.users.findByIdWithPassword(userId);
    if (!user) throw ApiError.notFound('Account not found');

    if (!user.password) {
      throw ApiError.badRequest(
        'Your account signs in with Google and has no password yet. Use "Forgot password" on the sign-in page to set one.',
        'NO_PASSWORD_SET'
      );
    }
    if (!(await comparePassword(dto.currentPassword, user.password))) {
      throw ApiError.badRequest('Your current password is not correct', 'WRONG_PASSWORD');
    }

    user.password = await hashPassword(dto.newPassword);
    await user.save();
    // Sign out every device; the client sends the user back to the login page.
    await this.refreshTokens.deleteAllForUser(userId);
  }

  async switchRole(userId: string, dto: SwitchRoleDto): Promise<PublicUser> {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.notFound('Account not found');

    if (user.role === Role.ADMIN) throw ApiError.forbidden('Admins cannot switch roles');
    if (user.role === dto.role) {
      throw ApiError.badRequest(`You are already a ${dto.role}`, 'ALREADY_IN_ROLE');
    }

    if (dto.role === Role.INSTRUCTOR && !user.instructorApproved) {
      throw ApiError.forbidden(
        'Apply to become an instructor first. An admin needs to approve you',
        'INSTRUCTOR_NOT_APPROVED'
      );
    }

    if (
      dto.role === Role.STUDENT &&
      (await this.bookings.hasUpcomingActiveForUser('instructor', userId))
    ) {
      throw ApiError.conflict(
        'You still have upcoming sessions with students. Finish or cancel them before switching to student',
        'HAS_UPCOMING_SESSIONS'
      );
    }

    user.role = dto.role;
    await user.save();
    return toPublicUser(user);
  }

  getUploadAuth(): UploadAuth {
    return this.imageKit.getUploadAuth();
  }
}
