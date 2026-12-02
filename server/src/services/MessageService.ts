import type { HydratedDocument } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { ChatType, GroupRole, MessageType, type ChatReaction } from '../constants';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type { ChatUser, IConversation, IMessage, MessageView } from '../interfaces/chat.interface';
import { toChatUser, toMessageView } from '../mappers/chat.mapper';
import type { IConversationRepository } from '../repositories/interfaces/IConversationRepository';
import type { IMessageRepository } from '../repositories/interfaces/IMessageRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { HistoryQueryDto, SendMessageDto } from '../validators/chat.validator';
import type { ConversationBroadcaster } from './ConversationBroadcaster';
import type { IMessageService, MessagePage } from './interfaces/IMessageService';

type ConversationDoc = HydratedDocument<IConversation>;
type MessageDoc = HydratedDocument<IMessage>;

export class MessageService implements IMessageService {
  constructor(
    private readonly conversations: IConversationRepository,
    private readonly messages: IMessageRepository,
    private readonly users: IUserRepository,
    private readonly realtime: IRealtimeGateway,
    private readonly broadcaster: ConversationBroadcaster
  ) {}

  async send(userId: string, dto: SendMessageDto): Promise<MessageView> {
    const conv = await this.getAsMember(userId, dto.conversationId);
    const sender = await this.users.findById(userId);
    if (!sender) throw ApiError.unauthorized('Please sign in again');
    await this.assertCanWrite(conv, userId);

    const message = await this.messages.create({
      conversationId: conv._id,
      senderId: sender._id,
      type: dto.imageUrl ? MessageType.IMAGE : MessageType.TEXT,
      text: dto.text,
      imageUrl: dto.imageUrl,
      reactions: [],
    });
    await this.conversations.registerMessage(conv.id, userId, {
      type: message.type,
      text: message.text,
      senderId: sender._id,
      senderName: sender.name,
      createdAt: message.createdAt,
    });

    const view = toMessageView(message, new Map([[userId, toChatUser(sender)]]));
    // every member (and the sender's other devices) gets the message, plus a refreshed chat list entry
    this.realtime.emitToUsers(this.memberIds(conv), 'message:new', {
      ...view,
      clientId: dto.clientId,
    });
    await this.broadcaster.broadcast(conv.id);
    return view;
  }

  async edit(userId: string, messageId: string, text: string): Promise<MessageView> {
    const message = await this.findMessage(messageId);
    const conv = await this.getAsMember(userId, message.conversationId.toString());
    if (message.senderId.toString() !== userId) {
      throw ApiError.forbidden('You can only edit your own messages');
    }
    if (message.type !== MessageType.TEXT || message.deletedAt) {
      throw ApiError.badRequest('This message cannot be edited', 'NOT_EDITABLE');
    }
    await this.assertCanWrite(conv, userId);

    const updated = await this.messages.edit(messageId, text);
    if (!updated) throw ApiError.badRequest('This message cannot be edited', 'NOT_EDITABLE');

    if (this.isLast(conv, updated)) {
      await this.conversations.setLastMessage(conv.id, {
        ...conv.lastMessage!,
        text: updated.text,
      });
      await this.broadcaster.broadcast(conv.id);
    }
    return this.publish(conv, updated);
  }

  async remove(userId: string, messageId: string): Promise<MessageView> {
    const message = await this.findMessage(messageId);
    const conv = await this.getAsMember(userId, message.conversationId.toString());

    if (message.type === MessageType.SYSTEM) {
      throw ApiError.badRequest('This message cannot be deleted', 'NOT_DELETABLE');
    }
    const isSender = message.senderId.toString() === userId;
    const me = conv.members.find((m) => m.userId.toString() === userId);
    const isGroupAdmin = conv.type === ChatType.GROUP && me?.role === GroupRole.ADMIN;
    if (!isSender && !isGroupAdmin) {
      throw ApiError.forbidden('You can only delete your own messages');
    }

    const deleted = await this.messages.softDelete(messageId);
    if (!deleted) throw ApiError.notFound('Message not found');

    if (this.isLast(conv, deleted)) {
      await this.conversations.setLastMessage(conv.id, {
        ...conv.lastMessage!,
        text: undefined,
        deleted: true,
      });
      await this.broadcaster.broadcast(conv.id);
    }
    return this.publish(conv, deleted);
  }

  async adminRemove(messageId: string): Promise<MessageView> {
    const message = await this.findMessage(messageId);
    const conv = await this.conversations.findById(message.conversationId.toString());
    if (!conv) throw ApiError.notFound('Conversation not found');
    if (message.type === MessageType.SYSTEM) {
      throw ApiError.badRequest('This message cannot be deleted', 'NOT_DELETABLE');
    }

    const deleted = await this.messages.softDelete(messageId);
    if (!deleted) throw ApiError.notFound('Message not found');
    if (this.isLast(conv, deleted)) {
      await this.conversations.setLastMessage(conv.id, {
        ...conv.lastMessage!,
        text: undefined,
        deleted: true,
      });
      await this.broadcaster.broadcast(conv.id);
    }
    return this.publish(conv, deleted);
  }

  async react(userId: string, messageId: string, emoji: ChatReaction | null): Promise<MessageView> {
    const message = await this.findMessage(messageId);
    const conv = await this.getAsMember(userId, message.conversationId.toString());
    if (message.type === MessageType.SYSTEM || message.deletedAt) {
      throw ApiError.badRequest('You cannot react to this message', 'NOT_REACTABLE');
    }
    await this.assertCanWrite(conv, userId);

    const updated = await this.messages.setReaction(messageId, userId, emoji);
    if (!updated) throw ApiError.badRequest('You cannot react to this message', 'NOT_REACTABLE');
    return this.publish(conv, updated);
  }

  async history(
    userId: string,
    conversationId: string,
    query: HistoryQueryDto
  ): Promise<MessagePage> {
    const conv = await this.getAsMember(userId, conversationId);
    const me = conv.members.find((m) => m.userId.toString() === userId);

    // one extra row tells us whether older messages exist
    const rows = await this.messages.listBefore(conv.id, {
      before: query.before,
      since: me?.clearedAt,
      limit: query.limit + 1,
    });
    const hasMore = rows.length > query.limit;
    const page = rows.slice(0, query.limit).reverse();

    const senders = await this.sendersOf(page);
    return { messages: page.map((m) => toMessageView(m, senders)), hasMore };
  }

  async markRead(userId: string, conversationId: string): Promise<void> {
    const conv = await this.getAsMember(userId, conversationId);
    const at = new Date();
    await this.conversations.markRead(conv.id, userId, at);

    // others see "seen", and this person's other devices clear their badge
    this.realtime.emitToUsers(
      this.memberIds(conv).filter((id) => id !== userId),
      'conversation:read',
      { conversationId: conv.id, userId, at }
    );
    await this.broadcaster.broadcast(conv.id, [userId]);
  }

  async typing(userId: string, conversationId: string, isTyping: boolean): Promise<void> {
    const conv = await this.conversations.findForMember(conversationId, userId);
    if (!conv || conv.blockedBy.length > 0) return;
    this.realtime.emitToUsers(
      this.memberIds(conv).filter((id) => id !== userId),
      'typing',
      { conversationId: conv.id, userId, isTyping }
    );
  }

  // --------------------------------------------------------------- helpers

  private memberIds(conv: ConversationDoc): string[] {
    return conv.members.map((m) => m.userId.toString());
  }

  private isLast(conv: ConversationDoc, message: MessageDoc): boolean {
    return conv.lastMessage?.createdAt?.getTime() === message.createdAt.getTime();
  }

  private async getAsMember(userId: string, conversationId: string): Promise<ConversationDoc> {
    const conv = await this.conversations.findForMember(conversationId, userId);
    if (!conv) throw ApiError.notFound('Conversation not found');
    return conv;
  }

  private async findMessage(messageId: string): Promise<MessageDoc> {
    const message = await this.messages.findById(messageId);
    if (!message) throw ApiError.notFound('Message not found');
    return message;
  }

  /** Blocks, and a one-to-one whose other person is gone or suspended, stop new activity. */
  private async assertCanWrite(conv: ConversationDoc, userId: string): Promise<void> {
    if (conv.type !== ChatType.ONE_TO_ONE) return;

    if (conv.blockedBy.length > 0) {
      const byMe = conv.blockedBy.some((id) => id.toString() === userId);
      throw ApiError.forbidden(
        byMe
          ? 'You blocked this chat. Unblock to send messages'
          : 'You can no longer send messages in this chat',
        'CHAT_BLOCKED'
      );
    }

    const otherId = conv.members.find((m) => m.userId.toString() !== userId)?.userId.toString();
    const other = otherId ? await this.users.findById(otherId) : null;
    if (!other || other.isBlocked) {
      throw ApiError.forbidden('This person is not available right now', 'CHAT_UNAVAILABLE');
    }
  }

  private async sendersOf(messages: MessageDoc[]): Promise<Map<string, ChatUser>> {
    const ids = [...new Set(messages.map((m) => m.senderId.toString()))];
    if (ids.length === 0) return new Map();
    return new Map((await this.users.findByIds(ids)).map((u) => [u.id, toChatUser(u)]));
  }

  /** Builds the view and tells every member the message changed. */
  private async publish(conv: ConversationDoc, message: MessageDoc): Promise<MessageView> {
    const view = toMessageView(message, await this.sendersOf([message]));
    this.realtime.emitToUsers(this.memberIds(conv), 'message:updated', view);
    return view;
  }
}
