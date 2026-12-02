import { Schema, model } from 'mongoose';
import { NotificationType } from '../constants';
import type { INotification } from '../interfaces/notification.interface';

const notificationSchema = new Schema<INotification>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.values(NotificationType), required: true },
    title: { type: String, required: true, maxlength: 120 },
    message: { type: String, required: true, maxlength: 600 },
    meta: {
      _id: false,
      bookingId: String,
      sessionId: String,
      startAt: String,
    },
    isRead: { type: Boolean, default: false },
    readAt: Date,
    dedupeKey: String,
    announcementId: { type: Schema.Types.ObjectId, ref: 'Announcement' },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ userId: 1, isRead: 1 });
notificationSchema.index({ dedupeKey: 1 }, { unique: true, sparse: true });
notificationSchema.index({ announcementId: 1 }, { sparse: true });
// keep the collection small on the free tier: notifications expire after 90 days
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

export const NotificationModel = model<INotification>('Notification', notificationSchema);
