import type { HydratedDocument, QueryFilter } from 'mongoose';
import { Role } from '../constants';
import type { PaginatedResult } from '../interfaces/pagination.interface';
import { escapeRegex } from '../utils/regex';
import { UserModel } from '../models/User.model';
import type { IUser } from '../interfaces/user.interface';
import { BaseRepository } from './BaseRepository';
import type { AdminUserSearch, IUserRepository } from './interfaces/IUserRepository';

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

  findByIds(ids: string[]): Promise<HydratedDocument<IUser>[]> {
    return this.model.find({ _id: { $in: ids } }).exec();
  }

  searchActiveByName(
    roles: Role[],
    text: string,
    limit: number,
    onlyIds?: string[]
  ): Promise<HydratedDocument<IUser>[]> {
    const escaped = text.replace(/[.*+?^${}()|[\]\\]/g, (c) => `\\${c}`);
    return this.model
      .find({
        role: { $in: roles },
        isBlocked: false,
        isVerified: true,
        name: new RegExp(escaped, 'i'),
        ...(onlyIds && { _id: { $in: onlyIds } }),
      })
      .limit(limit)
      .exec();
  }

  async setLastSeen(userId: string, at: Date): Promise<void> {
    await this.model.updateOne({ _id: userId }, { $set: { lastSeenAt: at } }).exec();
  }

  searchForAdmin(params: AdminUserSearch): Promise<PaginatedResult<IUser>> {
    const filter: QueryFilter<IUser> = {};
    if (params.role) filter.role = params.role;
    if (params.status) filter.isBlocked = params.status === 'blocked';
    if (params.text) {
      const rx = new RegExp(escapeRegex(params.text), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }
    return this.findPaginated(filter, {
      page: params.page,
      limit: params.limit,
      sort: params.sort ?? '-createdAt',
    });
  }

  async countSummary(since: Date) {
    const [total, students, instructors, blocked, newSince] = await Promise.all([
      this.model.countDocuments({ role: { $ne: Role.ADMIN } }),
      this.model.countDocuments({ role: Role.STUDENT }),
      this.model.countDocuments({ role: Role.INSTRUCTOR }),
      this.model.countDocuments({ isBlocked: true }),
      this.model.countDocuments({ role: { $ne: Role.ADMIN }, createdAt: { $gte: since } }),
    ]);
    return { total, students, instructors, blocked, newSince };
  }
}
