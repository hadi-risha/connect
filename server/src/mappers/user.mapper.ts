import type { HydratedDocument } from 'mongoose';
import type { IUser, PublicUser } from '../interfaces/user.interface';

export const toPublicUser = (user: HydratedDocument<IUser>): PublicUser => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role,
  avatarUrl: user.avatarUrl,
  bio: user.bio,
  isVerified: user.isVerified,
  instructorApproved: user.instructorApproved,
  timezone: user.timezone,
  providers: user.providers,
});
