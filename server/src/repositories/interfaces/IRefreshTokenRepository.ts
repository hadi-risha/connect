import type { HydratedDocument } from 'mongoose';
import type { IRefreshToken } from '../../interfaces/refreshToken.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IRefreshTokenRepository extends IBaseRepository<IRefreshToken> {
  findByHash(tokenHash: string): Promise<HydratedDocument<IRefreshToken> | null>;
  deleteByHash(tokenHash: string): Promise<void>;
  /** Signs the user out of every device. */
  deleteAllForUser(userId: string): Promise<void>;
}
