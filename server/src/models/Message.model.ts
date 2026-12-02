import { Schema, model } from 'mongoose';
import { CHAT_REACTIONS, MessageType } from '../constants';
import type { IMessage } from '../interfaces/chat.interface';

const messageSchema = new Schema<IMessage>(
  {
    conversationId: { type: Schema.Types.ObjectId, ref: 'Conversation', required: true },
    senderId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    type: { type: String, enum: Object.values(MessageType), default: MessageType.TEXT },
    text: { type: String, maxlength: 2000 },
    imageUrl: String,
    reactions: [
      {
        _id: false,
        userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
        emoji: { type: String, enum: CHAT_REACTIONS, required: true },
      },
    ],
    editedAt: Date,
    deletedAt: Date,
  },
  { timestamps: true }
);

messageSchema.index({ conversationId: 1, _id: -1 });

export const MessageModel = model<IMessage>('Message', messageSchema);
