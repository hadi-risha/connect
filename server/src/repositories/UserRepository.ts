import type { HydratedDocument } from 'mongoose';
import type { Role } from '../constants';
import { UserModel } from '../models/User.model';
import type { IUser } from '../interfaces/user.interface';
import { BaseRepository } from './BaseRepository';
import type { IUserRepository } from './interfaces/IUserRepository';

export class UserRepository extends BaseRepository<IUser> implements IUserRepository {
  constructor() {
    super(UserModel);
  }

  findByEmail(email: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findOne({ email: email.toLowerCase() }).exec();
  }

  findByEmailWithPassword(email: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findOne({ email: email.toLowerCase() }).select('+password').exec();
  }

  findByIdWithPassword(id: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findById(id).select('+password').exec();
  }

  findByGoogleId(googleId: string): Promise<HydratedDocument<IUser> | null> {
    return this.model.findOne({ googleId }).exec();
  }

  async findActiveIdsByRoles(roles: Role[]): Promise<string[]> {
    const rows = await this.model
      .find({ role: { $in: roles }, isBlocked: false, isVerified: true }, '_id')
      .lean()
      .exec();
    return rows.map((r) => String(r._id));
  }
}
