import { ChatType } from '../constants';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type { ChatUser } from '../interfaces/chat.interface';
import { toChatUser, toConversationView } from '../mappers/chat.mapper';
import type { IConversationRepository } from '../repositories/interfaces/IConversationRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';

/** Sends each member their own up-to-date copy of a conversation (unread count, blocks, ...). */
export class ConversationBroadcaster {
  constructor(
    private readonly conversations: IConversationRepository,
    private readonly users: IUserRepository,
    private readonly realtime: IRealtimeGateway
  ) {}

  /** `only` limits it to some members, e.g. just the person whose unread count changed. */
  async broadcast(conversationId: string, only?: string[]): Promise<void> {
    const conv = await this.conversations.findById(conversationId);
    if (!conv) return;

    let users = new Map<string, ChatUser>();
    if (conv.type === ChatType.ONE_TO_ONE) {
      const found = await this.users.findByIds(conv.members.map((m) => m.userId.toString()));
      users = new Map(found.map((u) => [u.id, toChatUser(u)]));
    }

    for (const m of conv.members) {
      const id = m.userId.toString();
      if (only && !only.includes(id)) continue;
      this.realtime.emitToUser(id, 'conversation:updated', toConversationView(conv, id, users));
    }
  }
}
