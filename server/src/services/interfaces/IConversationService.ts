import type { GroupRole } from '../../constants';
import type { AuthUser } from '../../interfaces/auth.interface';
import type {
  ChatSearchResult,
  ChatUser,
  ConversationView,
  InvitePreview,
  MemberView,
} from '../../interfaces/chat.interface';
import type { CreateGroupDto, UpdateGroupDto } from '../../validators/chat.validator';

export interface AddMembersResult {
  added: ChatUser[];
  alreadyMembers: string[];
  unknown: string[];
}

export interface IConversationService {
  list(userId: string): Promise<ConversationView[]>;
  get(userId: string, conversationId: string): Promise<ConversationView>;
  search(actor: AuthUser, text: string): Promise<ChatSearchResult[]>;
  unreadTotal(userId: string): Promise<number>;

  startDirect(actor: AuthUser, otherUserId: string): Promise<ConversationView>;
  clearForMe(userId: string, conversationId: string): Promise<void>;
  block(userId: string, conversationId: string): Promise<ConversationView>;
  unblock(userId: string, conversationId: string): Promise<ConversationView>;

  createGroup(userId: string, dto: CreateGroupDto): Promise<ConversationView>;
  updateGroup(
    userId: string,
    conversationId: string,
    dto: UpdateGroupDto
  ): Promise<ConversationView>;
  members(userId: string, conversationId: string): Promise<MemberView[]>;
  addMembers(userId: string, conversationId: string, emails: string[]): Promise<AddMembersResult>;
  removeMember(userId: string, conversationId: string, memberId: string): Promise<void>;
  setMemberRole(
    userId: string,
    conversationId: string,
    memberId: string,
    role: GroupRole
  ): Promise<void>;
  leave(userId: string, conversationId: string): Promise<void>;

  resetInvite(userId: string, conversationId: string): Promise<ConversationView>;
  disableInvite(userId: string, conversationId: string): Promise<ConversationView>;
  previewInvite(token: string): Promise<InvitePreview>;
  joinByInvite(userId: string, token: string): Promise<ConversationView>;
}
