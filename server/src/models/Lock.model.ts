import { Schema, model } from 'mongoose';
import type { ILock } from '../interfaces/lock.interface';

// _id is the lock key (a string), so documents are written through the raw collection.
const lockSchema = new Schema<ILock>({ expiresAt: { type: Date, required: true } }, { _id: false });

// Mongo removes expired locks on its own (checks about once a minute).
lockSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const LockModel = model<ILock>('Lock', lockSchema);
