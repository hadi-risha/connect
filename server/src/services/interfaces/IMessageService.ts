import type { ChatReaction } from '../../constants';
import type { MessageView } from '../../interfaces/chat.interface';
import type { HistoryQueryDto, SendMessageDto } from '../../validators/chat.validator';

export interface MessagePage {
  /** Oldest first, ready to show */
  messages: MessageView[];
  /** True when there are older messages to load */
  hasMore: boolean;
}

export interface IMessageService {
  send(userId: string, dto: SendMessageDto): Promise<MessageView>;
  edit(userId: string, messageId: string, text: string): Promise<MessageView>;
  /** Deletes for everyone. The sender can; so can a group admin in their group. */
  remove(userId: string, messageId: string): Promise<MessageView>;
  /** An admin removes a message from any chat (after a report). */
  adminRemove(messageId: string): Promise<MessageView>;
  /** Pass null to remove your reaction. */
  react(userId: string, messageId: string, emoji: ChatReaction | null): Promise<MessageView>;
  history(userId: string, conversationId: string, query: HistoryQueryDto): Promise<MessagePage>;
  markRead(userId: string, conversationId: string): Promise<void>;
  /** Tells the other members this person is typing. Never throws for ordinary misuse. */
  typing(userId: string, conversationId: string, isTyping: boolean): Promise<void>;
}
