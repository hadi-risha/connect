import type { Types } from 'mongoose';
import type {
  ChatReaction,
  ChatType,
  GroupRole,
  MessageType,
  ReportReason,
  ReportStatus,
  Role,
} from '../constants';

export interface IConversationMember {
  userId: Types.ObjectId;
  role: GroupRole;
  joinedAt: Date;
  /** Everything up to this time has been read by this member */
  lastReadAt?: Date;
  unreadCount: number;
  /** "Delete chat" for this member only: older messages are hidden from them */
  clearedAt?: Date;
}

export interface ILastMessage {
  type: MessageType;
  text?: string;
  senderId?: Types.ObjectId;
  senderName?: string;
  createdAt: Date;
  deleted?: boolean;
}

export interface IConversation {
  type: ChatType;
  /** One-to-one only: "<smaller id>_<larger id>", so a pair can only ever have one chat */
  dmKey?: string;
  /** Group only */
  name?: string;
  bio?: string;
  imageUrl?: string;
  inviteToken?: string;
  createdBy: Types.ObjectId;
  members: IConversationMember[];
  /** One-to-one only: who has blocked the chat */
  blockedBy: Types.ObjectId[];
  lastMessage?: ILastMessage;
  lastMessageAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IMessageReaction {
  userId: Types.ObjectId;
  emoji: ChatReaction;
}

export interface IMessage {
  conversationId: Types.ObjectId;
  senderId: Types.ObjectId;
  type: MessageType;
  text?: string;
  imageUrl?: string;
  reactions: IMessageReaction[];
  editedAt?: Date;
  /** Deleted for everyone. The content is removed, a placeholder stays in the thread. */
  deletedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChatReport {
  reporterId: Types.ObjectId;
  reportedUserId: Types.ObjectId;
  conversationId: Types.ObjectId;
  messageId?: Types.ObjectId;
  /** A copy of the message text at the time, so evidence survives edits and deletes */
  messageSnapshot?: string;
  reason: ReportReason;
  details?: string;
  status: ReportStatus;
  resolutionNote?: string;
  reviewedBy?: Types.ObjectId;
  reviewedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

// ---------------------------------------------------------------- views

export interface ChatUser {
  _id: string;
  name: string;
  avatarUrl?: string;
  role?: Role;
}

export interface MessageView {
  _id: string;
  conversationId: string;
  sender: ChatUser;
  type: MessageType;
  text?: string;
  imageUrl?: string;
  reactions: { userId: string; emoji: ChatReaction }[];
  editedAt?: Date;
  deleted: boolean;
  createdAt: Date;
}

export interface ConversationView {
  _id: string;
  type: ChatType;
  name?: string;
  bio?: string;
  imageUrl?: string;
  /** One-to-one: the other person */
  other?: ChatUser;
  memberCount: number;
  myRole: GroupRole;
  unreadCount: number;
  lastMessage?: {
    type: MessageType;
    text?: string;
    senderId?: string;
    senderName?: string;
    createdAt: Date;
    deleted?: boolean;
  };
  lastMessageAt: Date;
  /** One-to-one: when the other person last read the chat (for "seen") */
  otherLastReadAt?: Date;
  blocked?: { byMe: boolean; byOther: boolean };
  /** Only for group admins */
  inviteLink?: string;
}

export interface MemberView {
  user: ChatUser;
  role: GroupRole;
  joinedAt: Date;
}

export interface InvitePreview {
  name: string;
  bio?: string;
  imageUrl?: string;
  memberCount: number;
}

export interface ChatSearchResult extends ChatUser {
  headline?: string;
  /** Set when a chat with this person already exists */
  conversationId?: string;
}
