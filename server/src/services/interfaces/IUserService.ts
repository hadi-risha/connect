import type { UploadAuth } from '../../integrations/imagekit.service';
import type { PublicUser } from '../../interfaces/user.interface';
import type {
  ChangePasswordDto,
  SwitchRoleDto,
  UpdateProfileDto,
} from '../../validators/user.validator';

export interface IUserService {
  updateProfile(userId: string, dto: UpdateProfileDto): Promise<PublicUser>;
  changePassword(userId: string, dto: ChangePasswordDto): Promise<void>;
  switchRole(userId: string, dto: SwitchRoleDto): Promise<PublicUser>;
  getUploadAuth(): UploadAuth;
}
