import type { AuthProvider, Role } from '../constants';

export interface IUser {
  name: string;
  email: string;
  password?: string;
  role: Role;
  providers: AuthProvider[];
  googleId?: string;
  avatarUrl?: string;
  isVerified: boolean;
  isBlocked: boolean;
  timezone: string;
  lastLoginAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

/** What the API is allowed to send to the browser. */
export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  avatarUrl?: string;
  isVerified: boolean;
  timezone: string;
  providers: AuthProvider[];
}
