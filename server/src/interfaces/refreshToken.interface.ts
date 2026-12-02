import type { Types } from 'mongoose';

export interface IRefreshToken {
  userId: Types.ObjectId;
  tokenHash: string;
  userAgent?: string;
  expiresAt: Date;
}
