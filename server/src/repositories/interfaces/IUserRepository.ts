import type { HydratedDocument } from 'mongoose';
import type { IUser } from '../../interfaces/user.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IUserRepository extends IBaseRepository<IUser> {
  findByEmail(email: string): Promise<HydratedDocument<IUser> | null>;
  /** Same as findByEmail but includes the password hash (needed for login). */
  findByEmailWithPassword(email: string): Promise<HydratedDocument<IUser> | null>;
  findByIdWithPassword(id: string): Promise<HydratedDocument<IUser> | null>;
  findByGoogleId(googleId: string): Promise<HydratedDocument<IUser> | null>;
}
