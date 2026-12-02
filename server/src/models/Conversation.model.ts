import { Schema, model } from 'mongoose';
import { ChatType, GroupRole, MessageType } from '../constants';
import type { IConversation } from '../interfaces/chat.interface';

const memberSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    role: { type: String, enum: Object.values(GroupRole), default: GroupRole.MEMBER },
    joinedAt: { type: Date, default: Date.now },
    lastReadAt: Date,
    unreadCount: { type: Number, default: 0, min: 0 },
    clearedAt: Date,
  },
  { _id: false }
);

const conversationSchema = new Schema<IConversation>(
  {
    type: { type: String, enum: Object.values(ChatType), required: true },
    dmKey: String,
    name: { type: String, trim: true, maxlength: 60 },
    bio: { type: String, trim: true, maxlength: 300 },
    imageUrl: String,
    inviteToken: String,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    members: { type: [memberSchema], default: [] },
    blockedBy: { type: [Schema.Types.ObjectId], default: [] },
    lastMessage: {
      _id: false,
      type: { type: String, enum: Object.values(MessageType) },
      text: String,
      senderId: Schema.Types.ObjectId,
      senderName: String,
      createdAt: Date,
      deleted: Boolean,
    },
    lastMessageAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

conversationSchema.index({ 'members.userId': 1, lastMessageAt: -1 });
conversationSchema.index({ dmKey: 1 }, { unique: true, sparse: true });
conversationSchema.index({ inviteToken: 1 }, { unique: true, sparse: true });

export const ConversationModel = model<IConversation>('Conversation', conversationSchema);
