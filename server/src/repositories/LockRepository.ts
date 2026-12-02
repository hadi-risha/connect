import type { ILock } from '../interfaces/lock.interface';
import { LockModel } from '../models/Lock.model';
import { BaseRepository } from './BaseRepository';
import type { ILockRepository } from './interfaces/ILockRepository';

const DUPLICATE_KEY = 11000;

interface LockDoc extends ILock {
  _id: string;
}

export class LockRepository extends BaseRepository<ILock> implements ILockRepository {
  /** The collection with a string _id, which the Mongoose model type does not allow. */
  private readonly locks = LockModel.db.collection<LockDoc>(LockModel.collection.name);

  constructor() {
    super(LockModel);
  }

  async tryAcquire(key: string, ttlMs: number): Promise<boolean> {
    const expiresAt = new Date(Date.now() + ttlMs);
    try {
      await this.locks.insertOne({ _id: key, expiresAt });
      return true;
    } catch (err) {
      if ((err as { code?: number }).code !== DUPLICATE_KEY) throw err;
    }

    // Someone holds it. Take it over only if theirs has already run out (e.g. a crashed server).
    const taken = await this.locks.updateOne(
      { _id: key, expiresAt: { $lte: new Date() } },
      { $set: { expiresAt } }
    );
    return taken.modifiedCount === 1;
  }

  async release(key: string): Promise<void> {
    await this.locks.deleteOne({ _id: key });
  }
}
