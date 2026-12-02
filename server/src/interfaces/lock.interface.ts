/** A short-lived lock. The key is the document _id. */
export interface ILock {
  expiresAt: Date;
}
