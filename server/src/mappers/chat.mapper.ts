import type { HydratedDocument } from 'mongoose';
import { env } from '../config/env';
import { ChatType, GroupRole, MessageType } from '../constants';
import type {
  ChatUser,
  ConversationView,
  IConversation,
  IMessage,
  MessageView,
} from '../interfaces/chat.interface';
import type { IUser } from '../interfaces/user.interface';

export const toChatUser = (user: HydratedDocument<IUser>): ChatUser => ({
  _id: user.id,
  name: user.name,
  avatarUrl: user.avatarUrl,
  role: user.role,
});

export function toMessageView(
  message: HydratedDocument<IMessage>,
  senders: Map<string, ChatUser>
): MessageView {
  const senderId = message.senderId.toString();
  const deleted = Boolean(message.deletedAt);
  return {
    _id: message.id,
    conversationId: message.conversationId.toString(),
    sender: senders.get(senderId) ?? { _id: senderId, name: 'Deleted user' },
    type: message.type,
    // a deleted message keeps its place in the thread but loses its content
    text: deleted ? undefined : message.text,
    imageUrl: deleted ? undefined : message.imageUrl,
    reactions: deleted
      ? []
      : message.reactions.map((r) => ({ userId: r.userId.toString(), emoji: r.emoji })),
    editedAt: message.editedAt,
    deleted,
    createdAt: message.createdAt,
  };
}

/** The conversation as one particular member sees it (unread count, "other person", blocks). */
export function toConversationView(
  conversation: HydratedDocument<IConversation>,
  viewerId: string,
  users: Map<string, ChatUser>
): ConversationView {
  const me = conversation.members.find((m) => m.userId.toString() === viewerId);
  const isDirect = conversation.type === ChatType.ONE_TO_ONE;
  const otherMember = isDirect
    ? conversation.members.find((m) => m.userId.toString() !== viewerId)
    : undefined;
  const otherId = otherMember?.userId.toString();
  const blockedBy = conversation.blockedBy.map(String);
  // an unset nested field comes back as an empty object, so check for a real value
  const last = conversation.lastMessage?.createdAt ? conversation.lastMessage : undefined;
  const isAdmin = me?.role === GroupRole.ADMIN;

  return {
    _id: conversation.id,
    type: conversation.type,
    name: conversation.name,
    bio: conversation.bio,
    imageUrl: conversation.imageUrl,
    other: otherId ? (users.get(otherId) ?? { _id: otherId, name: 'Deleted user' }) : undefined,
    memberCount: conversation.members.length,
    myRole: me?.role ?? GroupRole.MEMBER,
    unreadCount: me?.unreadCount ?? 0,
    lastMessage: last
      ? {
          type: last.type,
          text: last.deleted ? undefined : last.text,
          senderId: last.senderId?.toString(),
          senderName: last.senderName,
          createdAt: last.createdAt,
          deleted: last.deleted,
        }
      : undefined,
    lastMessageAt: conversation.lastMessageAt,
    otherLastReadAt: otherMember?.lastReadAt,
    blocked: isDirect
      ? {
          byMe: blockedBy.includes(viewerId),
          byOther: otherId ? blockedBy.includes(otherId) : false,
        }
      : undefined,
    inviteLink:
      !isDirect && isAdmin && conversation.inviteToken
        ? `${env.CLIENT_URL}/chat/join/${conversation.inviteToken}`
        : undefined,
  };
}

export const isSystemMessage = (type: MessageType) => type === MessageType.SYSTEM;
