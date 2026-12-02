import { Schema, model } from 'mongoose';
import { AiMessageRole } from '../constants';
import type { IAiChat } from '../interfaces/ai.interface';

const aiChatSchema = new Schema<IAiChat>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    title: { type: String, required: true, maxlength: 80 },
    messages: [
      {
        role: { type: String, enum: Object.values(AiMessageRole), required: true },
        text: { type: String, required: true, maxlength: 6000 },
        rating: { type: Number, min: 1, max: 5 },
        createdAt: { type: Date, default: Date.now },
      },
    ],
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

aiChatSchema.index({ userId: 1, lastMessageAt: -1 });

export const AiChatModel = model<IAiChat>('AiChat', aiChatSchema);
