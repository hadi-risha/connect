import type { AuthProvider, Role } from '../constants';

export interface IUser {
  name: string;
  email: string;
  password?: string;
  role: Role;
  providers: AuthProvider[];
  googleId?: string;
  avatarUrl?: string;
  bio?: string;
  isVerified: boolean;
  isBlocked: boolean;
  /** Set by an admin when the account is blocked */
  blockReason?: string;
  blockedAt?: Date;
  /** Set once an admin approves the instructor application. Lets the user switch roles freely. */
  instructorApproved: boolean;
  timezone: string;
  lastLoginAt?: Date;
  /** Updated when the last chat connection closes */
  lastSeenAt?: Date;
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
  bio?: string;
  isVerified: boolean;
  instructorApproved: boolean;
  timezone: string;
  providers: AuthProvider[];
}
