import type { HydratedDocument } from 'mongoose';
import { Types } from 'mongoose';
import { ApiError } from '../common/errors/ApiError';
import { ChatType, GroupRole, MessageType, Role } from '../constants';
import type { IRealtimeGateway } from '../integrations/realtime.gateway';
import type { AuthUser } from '../interfaces/auth.interface';
import type {
  ChatSearchResult,
  ChatUser,
  ConversationView,
  IConversation,
  IConversationMember,
  InvitePreview,
  MemberView,
} from '../interfaces/chat.interface';
import type { IUser } from '../interfaces/user.interface';
import { toChatUser, toConversationView, toMessageView } from '../mappers/chat.mapper';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { IConversationRepository } from '../repositories/interfaces/IConversationRepository';
import type { IMessageRepository } from '../repositories/interfaces/IMessageRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import { randomToken } from '../utils/crypto';
import type { CreateGroupDto, UpdateGroupDto } from '../validators/chat.validator';
import type { ConversationBroadcaster } from './ConversationBroadcaster';
import type { AddMembersResult, IConversationService } from './interfaces/IConversationService';

const MAX_GROUP_MEMBERS = 200;
const LIST_LIMIT = 100;
const CHAT_ROLES = [Role.STUDENT, Role.INSTRUCTOR];

type ConversationDoc = HydratedDocument<IConversation>;
type UserDoc = HydratedDocument<IUser>;

const dmKeyOf = (a: string, b: string) => [a, b].sort().join('_');

export class ConversationService implements IConversationService {
  constructor(
    private readonly conversations: IConversationRepository,
    private readonly messages: IMessageRepository,
    private readonly users: IUserRepository,
    private readonly bookings: IBookingRepository,
    private readonly realtime: IRealtimeGateway,
    private readonly broadcaster: ConversationBroadcaster
  ) {}

  // ------------------------------------------------------------------ reads

  async list(userId: string): Promise<ConversationView[]> {
    const convs = await this.conversations.listForUser(userId, LIST_LIMIT);
    const visible = convs.filter((c) => this.isVisibleTo(c, userId));
    const users = await this.usersFor(visible);
    return visible.map((c) => toConversationView(c, userId, users));
  }

  async get(userId: string, conversationId: string): Promise<ConversationView> {
    const conv = await this.getAsMember(userId, conversationId);
    return this.viewFor(conv, userId);
  }

  async search(actor: AuthUser, text: string): Promise<ChatSearchResult[]> {
    let found: UserDoc[];
    if (actor.role === Role.STUDENT) {
      found = await this.users.searchActiveByName([Role.INSTRUCTOR], text, 10);
    } else if (actor.role === Role.INSTRUCTOR) {
      // instructors can only reach students who have booked with them
      const studentIds = await this.bookings.findStudentIdsOf(actor.id);
      found = studentIds.length
        ? await this.users.searchActiveByName([Role.STUDENT], text, 10, studentIds)
        : [];
    } else {
      found = [];
    }

    const existing = new Map<string, string>();
    for (const c of await this.conversations.listForUser(actor.id, LIST_LIMIT)) {
      if (c.type !== ChatType.ONE_TO_ONE) continue;
      const other = c.members.find((m) => m.userId.toString() !== actor.id);
      if (other) existing.set(other.userId.toString(), c.id);
    }

    return found
      .filter((u) => u.id !== actor.id)
      .map((u) => ({ ...toChatUser(u), conversationId: existing.get(u.id) }));
  }

  unreadTotal(userId: string): Promise<number> {
    return this.conversations.unreadTotal(userId);
  }

  // ----------------------------------------------------------- one-to-one

  async startDirect(actor: AuthUser, otherUserId: string): Promise<ConversationView> {
    if (otherUserId === actor.id) throw ApiError.badRequest('You cannot chat with yourself');

    const other = await this.users.findById(otherUserId);
    if (!other || other.isBlocked || !other.isVerified || !CHAT_ROLES.includes(other.role)) {
      throw ApiError.notFound('User not found');
    }

    const key = dmKeyOf(actor.id, otherUserId);
    let conv = await this.conversations.findDirect(key);

    if (!conv) {
      await this.assertMayStartChat(actor, other);
      conv = await this.conversations.create({
        type: ChatType.ONE_TO_ONE,
        dmKey: key,
        createdBy: new Types.ObjectId(actor.id),
        members: [this.member(actor.id), this.member(otherUserId)],
        blockedBy: [],
        lastMessageAt: new Date(),
      });
    }
    return this.viewFor(conv, actor.id);
  }

  async clearForMe(userId: string, conversationId: string): Promise<void> {
    await this.getAsMember(userId, conversationId);
    await this.conversations.clearForUser(conversationId, userId, new Date());
    // gone from their list until a new message arrives
    this.realtime.emitToUser(userId, 'conversation:removed', { conversationId });
  }

  block(userId: string, conversationId: string): Promise<ConversationView> {
    return this.setBlocked(userId, conversationId, true);
  }

  unblock(userId: string, conversationId: string): Promise<ConversationView> {
    return this.setBlocked(userId, conversationId, false);
  }

  // ---------------------------------------------------------------- groups

  async createGroup(userId: string, dto: CreateGroupDto): Promise<ConversationView> {
    const creator = await this.mustFindUser(userId);
    const { found, unknown } = await this.resolveEmails(dto.memberEmails, [userId]);
    if (unknown.length) {
      throw ApiError.badRequest(
        `No Connect account found for: ${unknown.join(', ')}`,
        'UNKNOWN_EMAILS',
        { unknown }
      );
    }
    if (found.length + 1 > MAX_GROUP_MEMBERS) {
      throw ApiError.badRequest(`A group can have at most ${MAX_GROUP_MEMBERS} members`);
    }

    const conv = await this.conversations.create({
      type: ChatType.GROUP,
      name: dto.name,
      bio: dto.bio,
      imageUrl: dto.imageUrl,
      inviteToken: randomToken(16),
      createdBy: new Types.ObjectId(userId),
      members: [this.member(userId, GroupRole.ADMIN), ...found.map((u) => this.member(u.id))],
      blockedBy: [],
      lastMessageAt: new Date(),
    });

    await this.postSystem(conv, creator, `${creator.name} created the group "${dto.name}"`);
    return this.viewFor(await this.reload(conv.id), userId);
  }

  async updateGroup(
    userId: string,
    conversationId: string,
    dto: UpdateGroupDto
  ): Promise<ConversationView> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    const actor = await this.mustFindUser(userId);
    const renamed = dto.name !== undefined && dto.name !== conv.name;

    if (dto.name !== undefined) conv.name = dto.name;
    if (dto.bio !== undefined) conv.bio = dto.bio;
    if (dto.imageUrl === null) conv.imageUrl = undefined;
    else if (dto.imageUrl !== undefined) conv.imageUrl = dto.imageUrl;
    await conv.save();

    if (renamed)
      await this.postSystem(conv, actor, `${actor.name} renamed the group to "${conv.name}"`);
    await this.broadcaster.broadcast(conv.id);
    return this.viewFor(await this.reload(conv.id), userId);
  }

  async members(userId: string, conversationId: string): Promise<MemberView[]> {
    const conv = await this.getAsMember(userId, conversationId);
    const users = await this.users.findByIds(conv.members.map((m) => m.userId.toString()));
    const byId = new Map(users.map((u) => [u.id, toChatUser(u)]));
    return conv.members.map((m) => ({
      user: byId.get(m.userId.toString()) ?? { _id: m.userId.toString(), name: 'Deleted user' },
      role: m.role,
      joinedAt: m.joinedAt,
    }));
  }

  async addMembers(
    userId: string,
    conversationId: string,
    emails: string[]
  ): Promise<AddMembersResult> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    const actor = await this.mustFindUser(userId);

    const existingIds = new Set(conv.members.map((m) => m.userId.toString()));
    const { found, unknown } = await this.resolveEmails(emails, []);
    const alreadyMembers = found.filter((u) => existingIds.has(u.id));
    const toAdd = found.filter((u) => !existingIds.has(u.id));

    if (conv.members.length + toAdd.length > MAX_GROUP_MEMBERS) {
      throw ApiError.badRequest(`A group can have at most ${MAX_GROUP_MEMBERS} members`);
    }
    if (toAdd.length === 0 && unknown.length === emails.length) {
      throw ApiError.notFound(
        `No Connect account found for: ${unknown.join(', ')}`,
        'UNKNOWN_EMAILS'
      );
    }

    if (toAdd.length) {
      await this.conversations.addMembers(
        conv.id,
        toAdd.map((u) => this.member(u.id))
      );
      await this.postSystem(
        conv,
        actor,
        `${actor.name} added ${toAdd.map((u) => u.name).join(', ')}`
      );
      await this.broadcaster.broadcast(conv.id);
    }

    return {
      added: toAdd.map(toChatUser),
      alreadyMembers: alreadyMembers.map((u) => u.email),
      unknown,
    };
  }

  async removeMember(userId: string, conversationId: string, memberId: string): Promise<void> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    if (memberId === userId) {
      throw ApiError.badRequest('Use "Leave group" to remove yourself', 'USE_LEAVE');
    }
    const target = conv.members.find((m) => m.userId.toString() === memberId);
    if (!target) throw ApiError.notFound('That person is not in this group');

    const [actor, removed] = await Promise.all([
      this.mustFindUser(userId),
      this.users.findById(memberId),
    ]);
    await this.conversations.removeMember(conv.id, memberId);
    this.realtime.emitToUser(memberId, 'conversation:removed', { conversationId: conv.id });
    await this.postSystem(conv, actor, `${actor.name} removed ${removed?.name ?? 'a member'}`, [
      memberId,
    ]);
    await this.broadcaster.broadcast(conv.id);
  }

  async setMemberRole(
    userId: string,
    conversationId: string,
    memberId: string,
    role: GroupRole
  ): Promise<void> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    const target = conv.members.find((m) => m.userId.toString() === memberId);
    if (!target) throw ApiError.notFound('That person is not in this group');

    const admins = conv.members.filter((m) => m.role === GroupRole.ADMIN).length;
    if (role === GroupRole.MEMBER && target.role === GroupRole.ADMIN && admins === 1) {
      throw ApiError.conflict(
        'A group needs at least one admin. Make someone else admin first',
        'LAST_ADMIN'
      );
    }

    await this.conversations.setMemberRole(conv.id, memberId, role);
    await this.broadcaster.broadcast(conv.id);
  }

  async leave(userId: string, conversationId: string): Promise<void> {
    const conv = await this.getAsMember(userId, conversationId);
    if (conv.type !== ChatType.GROUP) {
      throw ApiError.badRequest('Use "Delete chat" for one-to-one chats');
    }
    const actor = await this.mustFindUser(userId);

    await this.conversations.removeMember(conv.id, userId);
    this.realtime.emitToUser(userId, 'conversation:removed', { conversationId: conv.id });

    const left = (await this.reload(conv.id)).members;
    if (left.length === 0) {
      // nobody is left, so the group and its messages are not needed any more
      await this.messages.deleteByConversation(conv.id);
      await this.conversations.deleteById(conv.id);
      return;
    }

    if (!left.some((m) => m.role === GroupRole.ADMIN)) {
      const oldest = [...left].sort((a, b) => a.joinedAt.getTime() - b.joinedAt.getTime())[0];
      await this.conversations.setMemberRole(conv.id, oldest.userId.toString(), GroupRole.ADMIN);
    }

    await this.postSystem(conv, actor, `${actor.name} left`, [userId]);
    await this.broadcaster.broadcast(conv.id);
  }

  // --------------------------------------------------------------- invites

  async resetInvite(userId: string, conversationId: string): Promise<ConversationView> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    await this.conversations.setInviteToken(conv.id, randomToken(16));
    return this.viewFor(await this.reload(conv.id), userId);
  }

  async disableInvite(userId: string, conversationId: string): Promise<ConversationView> {
    const conv = await this.getGroupAsAdmin(userId, conversationId);
    await this.conversations.setInviteToken(conv.id, null);
    return this.viewFor(await this.reload(conv.id), userId);
  }

  async previewInvite(token: string): Promise<InvitePreview> {
    const conv = await this.conversations.findByInviteToken(token);
    if (!conv) throw ApiError.notFound('This invite link is not valid any more', 'INVITE_INVALID');
    return {
      name: conv.name ?? 'Group',
      bio: conv.bio,
      imageUrl: conv.imageUrl,
      memberCount: conv.members.length,
    };
  }

  async joinByInvite(userId: string, token: string): Promise<ConversationView> {
    const conv = await this.conversations.findByInviteToken(token);
    if (!conv) throw ApiError.notFound('This invite link is not valid any more', 'INVITE_INVALID');

    if (conv.members.some((m) => m.userId.toString() === userId)) {
      return this.viewFor(conv, userId); // already in, just open it
    }
    if (conv.members.length >= MAX_GROUP_MEMBERS) {
      throw ApiError.conflict('This group is full', 'GROUP_FULL');
    }

    const user = await this.mustFindUser(userId);
    await this.conversations.addMembers(conv.id, [this.member(userId)]);
    await this.postSystem(conv, user, `${user.name} joined using the invite link`);
    await this.broadcaster.broadcast(conv.id);
    return this.viewFor(await this.reload(conv.id), userId);
  }

  // --------------------------------------------------------------- helpers

  private member(userId: string, role = GroupRole.MEMBER): IConversationMember {
    return { userId: new Types.ObjectId(userId), role, joinedAt: new Date(), unreadCount: 0 };
  }

  /** Hidden if the user deleted the chat and nothing new has arrived, or a one-to-one has no messages yet. */
  private isVisibleTo(conv: ConversationDoc, userId: string): boolean {
    const me = conv.members.find((m) => m.userId.toString() === userId);
    if (!me) return false;
    if (me.clearedAt && conv.lastMessageAt <= me.clearedAt) return false;
    // Mongoose gives nested fields an empty object, so look for a real value
    if (conv.type === ChatType.ONE_TO_ONE && !conv.lastMessage?.createdAt) return false;
    return true;
  }

  private async getAsMember(userId: string, conversationId: string): Promise<ConversationDoc> {
    const conv = await this.conversations.findForMember(conversationId, userId);
    // 404 rather than 403, so ids of other people's chats are not revealed
    if (!conv) throw ApiError.notFound('Conversation not found');
    return conv;
  }

  private async getGroupAsAdmin(userId: string, conversationId: string): Promise<ConversationDoc> {
    const conv = await this.getAsMember(userId, conversationId);
    if (conv.type !== ChatType.GROUP) throw ApiError.badRequest('This is not a group chat');
    const me = conv.members.find((m) => m.userId.toString() === userId);
    if (me?.role !== GroupRole.ADMIN) {
      throw ApiError.forbidden('Only group admins can do this', 'NOT_GROUP_ADMIN');
    }
    return conv;
  }

  private async mustFindUser(userId: string): Promise<UserDoc> {
    const user = await this.users.findById(userId);
    if (!user) throw ApiError.unauthorized('Please sign in again');
    return user;
  }

  private async reload(conversationId: string): Promise<ConversationDoc> {
    const conv = await this.conversations.findById(conversationId);
    if (!conv) throw ApiError.notFound('Conversation not found');
    return conv;
  }

  private async assertMayStartChat(actor: AuthUser, other: UserDoc): Promise<void> {
    if (actor.role === Role.STUDENT && other.role === Role.INSTRUCTOR) return;

    if (actor.role === Role.INSTRUCTOR && other.role === Role.STUDENT) {
      const students = await this.bookings.findStudentIdsOf(actor.id);
      if (students.includes(other.id)) return;
      throw ApiError.forbidden(
        'You can message students once they have booked a session with you',
        'CHAT_NOT_ALLOWED'
      );
    }
    throw ApiError.forbidden(
      'You can chat one-to-one with an instructor. For everyone else, create a group',
      'CHAT_NOT_ALLOWED'
    );
  }

  private async setBlocked(
    userId: string,
    conversationId: string,
    blocked: boolean
  ): Promise<ConversationView> {
    const conv = await this.getAsMember(userId, conversationId);
    if (conv.type !== ChatType.ONE_TO_ONE) {
      throw ApiError.badRequest(
        'Only one-to-one chats can be blocked. You can leave a group instead'
      );
    }
    await this.conversations.setBlocked(conv.id, userId, blocked);
    await this.broadcaster.broadcast(conv.id);
    return this.viewFor(await this.reload(conv.id), userId);
  }

  /** Looks up accounts by email. Blocked, unverified and admin accounts count as "unknown". */
  private async resolveEmails(
    emails: string[],
    excludeIds: string[]
  ): Promise<{ found: UserDoc[]; unknown: string[] }> {
    const unique = [...new Set(emails.map((e) => e.toLowerCase()))];
    const found: UserDoc[] = [];
    const unknown: string[] = [];

    for (const email of unique) {
      const user = await this.users.findByEmail(email);
      const usable = user && user.isVerified && !user.isBlocked && CHAT_ROLES.includes(user.role);
      if (!usable) unknown.push(email);
      else if (!excludeIds.includes(user.id)) found.push(user);
    }
    return { found, unknown };
  }

  private async usersFor(convs: ConversationDoc[]): Promise<Map<string, ChatUser>> {
    const ids = new Set<string>();
    for (const c of convs) {
      if (c.type === ChatType.ONE_TO_ONE) c.members.forEach((m) => ids.add(m.userId.toString()));
    }
    if (ids.size === 0) return new Map();
    return new Map((await this.users.findByIds([...ids])).map((u) => [u.id, toChatUser(u)]));
  }

  private async viewFor(conv: ConversationDoc, viewerId: string): Promise<ConversationView> {
    return toConversationView(conv, viewerId, await this.usersFor([conv]));
  }

  /** A line in the thread such as "Sam added Priya". `alsoTell` reaches people who just left. */
  private async postSystem(
    conv: ConversationDoc,
    actor: UserDoc,
    text: string,
    alsoTell: string[] = []
  ): Promise<void> {
    const message = await this.messages.create({
      conversationId: conv._id,
      senderId: actor._id,
      type: MessageType.SYSTEM,
      text,
      reactions: [],
    });
    await this.conversations.registerMessage(conv.id, actor.id, {
      type: MessageType.SYSTEM,
      text,
      senderId: actor._id,
      senderName: actor.name,
      createdAt: message.createdAt,
    });

    const view = toMessageView(message, new Map([[actor.id, toChatUser(actor)]]));
    const recipients = new Set([...conv.members.map((m) => m.userId.toString()), ...alsoTell]);
    this.realtime.emitToUsers([...recipients], 'message:new', view);
  }
}
