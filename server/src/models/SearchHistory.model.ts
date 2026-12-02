import { Schema, model } from 'mongoose';
import type { ISearchHistory } from '../interfaces/notification.interface';

const searchHistorySchema = new Schema<ISearchHistory>({
  userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  query: { type: String, required: true, maxlength: 100 },
  lastSearchedAt: { type: Date, required: true },
});

searchHistorySchema.index({ userId: 1, query: 1 }, { unique: true });
searchHistorySchema.index({ userId: 1, lastSearchedAt: -1 });
// searches older than 90 days no longer shape recommendations
searchHistorySchema.index({ lastSearchedAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const SearchHistoryModel = model<ISearchHistory>('SearchHistory', searchHistorySchema);
