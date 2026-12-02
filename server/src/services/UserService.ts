import { ApiError } from '../common/errors/ApiError';
import type { IImageKitService, UploadAuth } from '../integrations/imagekit.service';
import { toPublicUser } from '../mappers/user.mapper';
import type { PublicUser } from '../interfaces/user.interface';
import type { IRefreshTokenRepository } from '../repositories/interfaces/IRefreshTokenRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { comparePassword, hashPassword } from '../utils/password';
import type { ChangePasswordDto, UpdateProfileDto } from '../validators/user.validator';
import type { IUserService } from './interfaces/IUserService';

export class UserService implements IUserService {
  constructor(
    private readonly users: IUserRepository,
    private readonly refreshTokens: IRefreshTokenRepository,
    private readonly imageKit: IImageKitService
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

  getUploadAuth(): UploadAuth {
    return this.imageKit.getUploadAuth();
  }
}
