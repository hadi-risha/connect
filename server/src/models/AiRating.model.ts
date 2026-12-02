import { Schema, model } from 'mongoose';
import type { IAiRating } from '../interfaces/ai.interface';

const aiRatingSchema = new Schema<IAiRating>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    chatId: { type: Schema.Types.ObjectId, ref: 'AiChat', required: true },
    messageId: { type: Schema.Types.ObjectId, required: true },
    question: { type: String, required: true, maxlength: 6000 },
    answer: { type: String, required: true, maxlength: 6000 },
    score: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, maxlength: 500 },
  },
  { timestamps: true }
);

// one rating per person per answer; rating again replaces it
aiRatingSchema.index({ messageId: 1, userId: 1 }, { unique: true });
aiRatingSchema.index({ score: 1, createdAt: -1 });

export const AiRatingModel = model<IAiRating>('AiRating', aiRatingSchema);
