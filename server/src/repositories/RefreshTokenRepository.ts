import type { HydratedDocument } from 'mongoose';
import type { IRefreshToken } from '../interfaces/refreshToken.interface';
import { RefreshTokenModel } from '../models/RefreshToken.model';
import { BaseRepository } from './BaseRepository';
import type { IRefreshTokenRepository } from './interfaces/IRefreshTokenRepository';

export class RefreshTokenRepository
  extends BaseRepository<IRefreshToken>
  implements IRefreshTokenRepository
{
  constructor() {
    super(RefreshTokenModel);
  }

  findByHash(tokenHash: string): Promise<HydratedDocument<IRefreshToken> | null> {
    return this.model.findOne({ tokenHash }).exec();
  }

  async deleteByHash(tokenHash: string) {
    await this.model.deleteOne({ tokenHash }).exec();
  }

  async deleteAllForUser(userId: string) {
    await this.model.deleteMany({ userId }).exec();
  }
}
