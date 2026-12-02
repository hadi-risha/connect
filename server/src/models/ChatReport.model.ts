import { Schema, model } from 'mongoose';
import { ReportReason, ReportStatus } from '../constants';
import type { IChatReport } from '../interfaces/chat.interface';

const chatReportSchema = new Schema<IChatReport>(
  {
    reporterId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    reportedUserId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    messageId: { type: Schema.Types.ObjectId, ref: 'Message' },
    messageSnapshot: { type: String, maxlength: 2000 },
    reason: { type: String, enum: Object.values(ReportReason), required: true },
    details: { type: String, maxlength: 500 },
    status: { type: String, enum: Object.values(ReportStatus), default: ReportStatus.OPEN },
    resolutionNote: { type: String, maxlength: 500 },
    reviewedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
  },
  { timestamps: true }
);

chatReportSchema.index({ status: 1, createdAt: -1 });
chatReportSchema.index({ reporterId: 1, messageId: 1 });

export const ChatReportModel = model<IChatReport>('ChatReport', chatReportSchema);
