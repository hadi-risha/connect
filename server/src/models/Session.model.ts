import { Schema, model } from 'mongoose';
import { SessionCategory, SessionStatus } from '../constants';
import type { ISession } from '../interfaces/session.interface';

const sessionSchema = new Schema<ISession>(
  {
    instructorId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 100 },
    description: { type: String, required: true, trim: true, maxlength: 2000 },
    category: { type: String, enum: Object.values(SessionCategory), required: true, index: true },
    priceCents: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: 'usd' },
    durationMinutes: { type: Number, required: true },
    maxParticipants: { type: Number, required: true, min: 1 },
    thumbnailUrl: String,
    availability: {
      timezone: { type: String, required: true },
      weeklySlots: [
        {
          _id: false,
          weekday: { type: Number, required: true, min: 1, max: 7 },
          startTime: { type: String, required: true },
        },
      ],
      blockedDates: { type: [String], default: [] },
      bookingWindowDays: { type: Number, required: true },
    },
    status: {
      type: String,
      enum: Object.values(SessionStatus),
      default: SessionStatus.ACTIVE,
      index: true,
    },
  },
  { timestamps: true }
);

export const SessionModel = model<ISession>('Session', sessionSchema);
