import type { UploadAuth } from '../../integrations/imagekit.service';
import type { PublicUser } from '../../interfaces/user.interface';
import type { ChangePasswordDto, UpdateProfileDto } from '../../validators/user.validator';

export interface IUserService {
  updateProfile(userId: string, dto: UpdateProfileDto): Promise<PublicUser>;
  changePassword(userId: string, dto: ChangePasswordDto): Promise<void>;
  getUploadAuth(): UploadAuth;
}
