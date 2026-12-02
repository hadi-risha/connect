import type { HydratedDocument } from 'mongoose';
import type { Role } from '../../constants';
import type { IUser } from '../../interfaces/user.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IUserRepository extends IBaseRepository<IUser> {
  findByEmail(email: string): Promise<HydratedDocument<IUser> | null>;
  /** Same as findByEmail but includes the password hash (needed for login). */
  findByEmailWithPassword(email: string): Promise<HydratedDocument<IUser> | null>;
  findByIdWithPassword(id: string): Promise<HydratedDocument<IUser> | null>;
  /** Ids of verified, unblocked accounts that have one of these roles. */
  findActiveIdsByRoles(roles: Role[]): Promise<string[]>;
  findByGoogleId(googleId: string): Promise<HydratedDocument<IUser> | null>;
}
