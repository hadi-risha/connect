import { Schema, model } from 'mongoose';
import { AnnouncementLevel, NotificationAudience } from '../constants';
import type { IAnnouncement } from '../interfaces/notification.interface';

const announcementSchema = new Schema<IAnnouncement>(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    message: { type: String, required: true, trim: true, maxlength: 600 },
    audience: { type: String, enum: Object.values(NotificationAudience), required: true },
    level: {
      type: String,
      enum: Object.values(AnnouncementLevel),
      default: AnnouncementLevel.INFO,
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    expiresAt: Date,
    recipientCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export const AnnouncementModel = model<IAnnouncement>('Announcement', announcementSchema);
