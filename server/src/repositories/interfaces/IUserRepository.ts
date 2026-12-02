import type { HydratedDocument } from 'mongoose';
import type { Role } from '../../constants';
import type { PaginatedResult } from '../../interfaces/pagination.interface';
import type { IUser } from '../../interfaces/user.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface AdminUserSearch {
  text?: string;
  role?: Role;
  status?: 'active' | 'blocked';
  page: number;
  limit: number;
  sort?: string;
}

export interface IUserRepository extends IBaseRepository<IUser> {
  findByEmail(email: string): Promise<HydratedDocument<IUser> | null>;
  /** Same as findByEmail but includes the password hash (needed for login). */
  findByEmailWithPassword(email: string): Promise<HydratedDocument<IUser> | null>;
  findByIdWithPassword(id: string): Promise<HydratedDocument<IUser> | null>;
  /** Ids of verified, unblocked accounts that have one of these roles. */
  findActiveIdsByRoles(roles: Role[]): Promise<string[]>;
  findByIds(ids: string[]): Promise<HydratedDocument<IUser>[]>;
  /** Verified, unblocked accounts whose name contains the text, optionally limited to some ids. */
  searchActiveByName(
    roles: Role[],
    text: string,
    limit: number,
    onlyIds?: string[]
  ): Promise<HydratedDocument<IUser>[]>;
  setLastSeen(userId: string, at: Date): Promise<void>;
  searchForAdmin(params: AdminUserSearch): Promise<PaginatedResult<IUser>>;
  /** Accounts per role, how many are blocked and how many joined recently. */
  countSummary(since: Date): Promise<{
    total: number;
    students: number;
    instructors: number;
    blocked: number;
    newSince: number;
  }>;
  findByGoogleId(googleId: string): Promise<HydratedDocument<IUser> | null>;
}
