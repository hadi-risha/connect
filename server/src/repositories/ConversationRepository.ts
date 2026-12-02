import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';
import type { GroupRole } from '../constants';
import type {
  IConversation,
  IConversationMember,
  ILastMessage,
} from '../interfaces/chat.interface';
import { ConversationModel } from '../models/Conversation.model';
import { BaseRepository } from './BaseRepository';
import type { IConversationRepository } from './interfaces/IConversationRepository';

export class ConversationRepository
  extends BaseRepository<IConversation>
  implements IConversationRepository
{
  constructor() {
    super(ConversationModel);
  }

  findDirect(dmKey: string): Promise<HydratedDocument<IConversation> | null> {
    return this.model.findOne({ dmKey }).exec();
  }

  findByInviteToken(token: string): Promise<HydratedDocument<IConversation> | null> {
    return this.model.findOne({ inviteToken: token }).exec();
  }

  findForMember(
    conversationId: string,
    userId: string
  ): Promise<HydratedDocument<IConversation> | null> {
    if (!Types.ObjectId.isValid(conversationId)) return Promise.resolve(null);
    return this.model.findOne({ _id: conversationId, 'members.userId': userId }).exec();
  }

  listForUser(userId: string, limit: number): Promise<HydratedDocument<IConversation>[]> {
    return this.model.find({ 'members.userId': userId }).sort('-lastMessageAt').limit(limit).exec();
  }

  async sharedMemberIds(userId: string): Promise<string[]> {
    const ids = await this.model.distinct('members.userId', { 'members.userId': userId }).exec();
    return ids.map(String);
  }

  async unreadTotal(userId: string): Promise<number> {
    const [row] = await this.model.aggregate<{ total: number }>([
      { $match: { 'members.userId': new Types.ObjectId(userId) } },
      { $unwind: '$members' },
      { $match: { 'members.userId': new Types.ObjectId(userId) } },
      { $group: { _id: null, total: { $sum: '$members.unreadCount' } } },
    ]);
    return row?.total ?? 0;
  }

  async addMembers(conversationId: string, members: IConversationMember[]): Promise<void> {
    await this.model.updateOne({ _id: conversationId }, { $push: { members: { $each: members } } });
  }

  async removeMember(conversationId: string, userId: string): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId },
      { $pull: { members: { userId: new Types.ObjectId(userId) } } }
    );
  }

  async setMemberRole(conversationId: string, userId: string, role: GroupRole): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId, 'members.userId': userId },
      { $set: { 'members.$.role': role } }
    );
  }

  async registerMessage(
    conversationId: string,
    senderId: string,
    lastMessage: ILastMessage
  ): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId },
      {
        $set: { lastMessage, lastMessageAt: lastMessage.createdAt },
        $inc: { 'members.$[other].unreadCount': 1 },
      },
      { arrayFilters: [{ 'other.userId': { $ne: new Types.ObjectId(senderId) } }] }
    );
  }

  async setLastMessage(conversationId: string, lastMessage: ILastMessage | null): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId },
      lastMessage ? { $set: { lastMessage } } : { $unset: { lastMessage: 1 } }
    );
  }

  async markRead(conversationId: string, userId: string, at: Date): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId, 'members.userId': userId },
      { $set: { 'members.$.unreadCount': 0, 'members.$.lastReadAt': at } }
    );
  }

  async clearForUser(conversationId: string, userId: string, at: Date): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId, 'members.userId': userId },
      { $set: { 'members.$.clearedAt': at, 'members.$.unreadCount': 0 } }
    );
  }

  async setBlocked(conversationId: string, userId: string, blocked: boolean): Promise<void> {
    const id = new Types.ObjectId(userId);
    await this.model.updateOne(
      { _id: conversationId },
      blocked ? { $addToSet: { blockedBy: id } } : { $pull: { blockedBy: id } }
    );
  }

  async setInviteToken(conversationId: string, token: string | null): Promise<void> {
    await this.model.updateOne(
      { _id: conversationId },
      token ? { $set: { inviteToken: token } } : { $unset: { inviteToken: 1 } }
    );
  }
}
