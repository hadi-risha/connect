import type { ILock } from '../../interfaces/lock.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface ILockRepository extends IBaseRepository<ILock> {
  /** True if this caller now holds the lock. A lock whose time ran out can be taken over. */
  tryAcquire(key: string, ttlMs: number): Promise<boolean>;
  release(key: string): Promise<void>;
}
