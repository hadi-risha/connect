import type { HydratedDocument } from 'mongoose';
import type { GroupRole } from '../../constants';
import type {
  IConversation,
  IConversationMember,
  ILastMessage,
} from '../../interfaces/chat.interface';
import type { IBaseRepository } from './IBaseRepository';

export interface IConversationRepository extends IBaseRepository<IConversation> {
  findDirect(dmKey: string): Promise<HydratedDocument<IConversation> | null>;
  findByInviteToken(token: string): Promise<HydratedDocument<IConversation> | null>;
  /** The conversation, only if this user is a member of it. */
  findForMember(
    conversationId: string,
    userId: string
  ): Promise<HydratedDocument<IConversation> | null>;
  /** Most recently active first. Hidden-for-me filtering is done by the caller. */
  listForUser(userId: string, limit: number): Promise<HydratedDocument<IConversation>[]>;
  /** Everyone this user shares at least one conversation with. */
  sharedMemberIds(userId: string): Promise<string[]>;
  /** Total unread across all conversations, for the badge. */
  unreadTotal(userId: string): Promise<number>;

  addMembers(conversationId: string, members: IConversationMember[]): Promise<void>;
  removeMember(conversationId: string, userId: string): Promise<void>;
  setMemberRole(conversationId: string, userId: string, role: GroupRole): Promise<void>;

  /** Records a new message and adds one unread for every member except the sender. */
  registerMessage(
    conversationId: string,
    senderId: string,
    lastMessage: ILastMessage
  ): Promise<void>;
  setLastMessage(conversationId: string, lastMessage: ILastMessage | null): Promise<void>;
  markRead(conversationId: string, userId: string, at: Date): Promise<void>;
  clearForUser(conversationId: string, userId: string, at: Date): Promise<void>;
  setBlocked(conversationId: string, userId: string, blocked: boolean): Promise<void>;
  setInviteToken(conversationId: string, token: string | null): Promise<void>;
}
