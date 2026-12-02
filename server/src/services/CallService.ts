import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { BUSINESS } from '../config/business';
import { env } from '../config/env';
import { Role, StatusCodes } from '../constants';
import type {
  CallAccess,
  CallJoinInfo,
  IceServer,
  MediaState,
  PublicPeer,
} from '../interfaces/call.interface';
import type { ChatUser } from '../interfaces/chat.interface';
import type { IBookingRepository } from '../repositories/interfaces/IBookingRepository';
import type { ISessionRepository } from '../repositories/interfaces/ISessionRepository';
import { makeRoomKey, parseRoomKey } from '../utils/callRoom';
import type { ICallService, JoinResult, LeaveResult } from './interfaces/ICallService';

const MINUTE_MS = 60_000;

/** A connection inside a room, with what is needed to count its time. */
interface Peer extends PublicPeer {
  userId: string;
  roomKey: string;
  bookingId?: string;
  startAt: Date;
  endAt: Date;
  /** Time up to here has already been added to the booking */
  countedUntil: Date;
}

const toPublic = (p: Peer): PublicPeer => ({
  socketId: p.socketId,
  user: p.user,
  role: p.role,
  mic: p.mic,
  cam: p.cam,
  screen: p.screen,
  joinedAt: p.joinedAt,
});

export class CallService implements ICallService {
  /** roomKey -> socketId -> peer. Rooms live only while someone is in them. */
  private readonly rooms = new Map<string, Map<string, Peer>>();
  private readonly roomOfSocket = new Map<string, string>();
  /** roomKey -> people the instructor removed from that call */
  private readonly removed = new Map<string, Set<string>>();

  constructor(
    private readonly bookings: IBookingRepository,
    private readonly sessions: ISessionRepository
  ) {}

  // ------------------------------------------------------------ who may join

  async getJoinInfo(userId: string, roomKey: string): Promise<CallJoinInfo> {
    try {
      const access = await this.authorizeJoin(userId, roomKey);
      return {
        canJoin: true,
        roomKey,
        role: access.role,
        opensAt: access.opensAt,
        closesAt: access.endAt,
        iceServers: this.iceServers(),
      };
    } catch (err) {
      if (!(err instanceof ApiError)) throw err;
      const details = err.details as { opensAt?: Date; closesAt?: Date } | undefined;
      return {
        canJoin: false,
        code: err.code,
        message: err.message,
        opensAt: details?.opensAt,
        closesAt: details?.closesAt,
      };
    }
  }

  async authorizeJoin(userId: string, roomKey: string): Promise<CallAccess> {
    const parsed = parseRoomKey(roomKey);
    if (!parsed) throw ApiError.badRequest('This is not a valid call link', 'ROOM_INVALID');

    const session = await this.sessions.findById(parsed.sessionId);
    if (!session) throw ApiError.notFound('Session not found', 'ROOM_NOT_FOUND');

    let role: CallAccess['role'];
    let bookingId: string | undefined;
    let endAt: Date;

    if (session.instructorId.toString() === userId) {
      // the instructor may open the room only if somebody actually booked this time
      const booked = await this.bookings.findAttendableForSlot(session.id, parsed.startAt);
      if (booked.length === 0) {
        throw ApiError.notFound('Nobody has booked this time', 'ROOM_NOT_FOUND');
      }
      role = Role.INSTRUCTOR;
      endAt = booked[0].endAt;
    } else {
      const booking = await this.bookings.findAttendableForStudentSlot(
        session.id,
        parsed.startAt,
        userId
      );
      // same answer for "no such booking" and "someone else's session": nothing is revealed
      if (!booking) {
        throw ApiError.forbidden('You do not have a booking for this session', 'NOT_A_PARTICIPANT');
      }
      role = Role.STUDENT;
      bookingId = booking.id;
      endAt = booking.endAt;
    }

    const opensAt = new Date(
      parsed.startAt.getTime() - BUSINESS.CALL_OPENS_MINUTES_BEFORE * MINUTE_MS
    );
    const now = Date.now();
    if (now < opensAt.getTime()) {
      throw new ApiError(StatusCodes.CONFLICT, 'The video room is not open yet', 'TOO_EARLY', {
        opensAt,
        closesAt: endAt,
      });
    }
    if (now >= endAt.getTime()) {
      throw new ApiError(StatusCodes.CONFLICT, 'This session has ended', 'CALL_ENDED', {
        opensAt,
        closesAt: endAt,
      });
    }

    return {
      roomKey: makeRoomKey(session.id, parsed.startAt),
      sessionId: session.id,
      title: session.title,
      role,
      bookingId,
      startAt: parsed.startAt,
      endAt,
      opensAt,
    };
  }

  /** STUN for discovering addresses, TURN to relay media when a direct connection is impossible. */
  iceServers(): IceServer[] {
    const turn = { username: env.TURN_USERNAME, credential: env.TURN_CREDENTIAL };
    return [
      { urls: 'stun:stun.relay.metered.ca:80' },
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'turn:global.relay.metered.ca:80', ...turn },
      { urls: 'turn:global.relay.metered.ca:80?transport=tcp', ...turn },
      { urls: 'turn:global.relay.metered.ca:443', ...turn },
      { urls: 'turns:global.relay.metered.ca:443?transport=tcp', ...turn },
    ];
  }

  // ------------------------------------------------------------------ rooms

  join(socketId: string, access: CallAccess, user: ChatUser): JoinResult {
    if (this.removed.get(access.roomKey)?.has(user._id)) {
      throw ApiError.forbidden('You were removed from this call', 'REMOVED_FROM_CALL');
    }

    const room = this.rooms.get(access.roomKey) ?? new Map<string, Peer>();

    // Same person opening a second tab: the newer connection wins.
    let replacedSocketId: string | undefined;
    for (const existing of room.values()) {
      if (existing.userId === user._id && existing.socketId !== socketId) {
        replacedSocketId = existing.socketId;
      }
    }
    const others = [...room.values()].filter((p) => p.socketId !== replacedSocketId);
    if (others.length >= BUSINESS.CALL_MAX_PEERS) {
      throw ApiError.conflict('The call is full', 'ROOM_FULL');
    }

    if (replacedSocketId) {
      void this.drop(replacedSocketId); // counts its time, then removes it
    }

    const now = new Date();
    const peer: Peer = {
      socketId,
      userId: user._id,
      roomKey: access.roomKey,
      user,
      role: access.role,
      bookingId: access.bookingId,
      startAt: access.startAt,
      endAt: access.endAt,
      mic: true,
      cam: true,
      screen: false,
      joinedAt: now,
      countedUntil: now,
    };
    const live = this.rooms.get(access.roomKey) ?? room;
    live.set(socketId, peer);
    this.rooms.set(access.roomKey, live);
    this.roomOfSocket.set(socketId, access.roomKey);

    return { peers: others.map(toPublic), me: toPublic(peer), replacedSocketId };
  }

  async leave(socketId: string): Promise<LeaveResult | null> {
    return this.drop(socketId);
  }

  roomOf(socketId: string): string | null {
    return this.roomOfSocket.get(socketId) ?? null;
  }

  peersIn(roomKey: string): PublicPeer[] {
    return [...(this.rooms.get(roomKey)?.values() ?? [])].map(toPublic);
  }

  isInSameRoom(socketId: string, otherSocketId: string): boolean {
    const a = this.roomOfSocket.get(socketId);
    return a !== undefined && a === this.roomOfSocket.get(otherSocketId);
  }

  setMedia(socketId: string, media: MediaState) {
    const peer = this.find(socketId);
    if (!peer) return null;
    Object.assign(peer, media);
    return { roomKey: peer.roomKey, peer: toPublic(peer) };
  }

  async remove(instructorSocketId: string, targetSocketId: string) {
    const instructor = this.find(instructorSocketId);
    const target = this.find(targetSocketId);

    if (!instructor || instructor.role !== Role.INSTRUCTOR) {
      throw ApiError.forbidden('Only the instructor can remove people', 'NOT_INSTRUCTOR');
    }
    if (!target || target.roomKey !== instructor.roomKey || target.userId === instructor.userId) {
      throw ApiError.notFound('That person is not in this call');
    }

    const set = this.removed.get(target.roomKey) ?? new Set<string>();
    set.add(target.userId);
    this.removed.set(target.roomKey, set);

    const left = await this.drop(targetSocketId);
    return { roomKey: target.roomKey, peer: left?.peer ?? toPublic(target) };
  }

  // ------------------------------------------------------------- attendance

  async flushAttendance(): Promise<void> {
    const now = new Date();
    for (const room of this.rooms.values()) {
      for (const peer of room.values()) {
        await this.count(peer, now);
      }
    }
  }

  /** Adds the time since the last count, but only the part inside the scheduled session. */
  private async count(peer: Peer, now: Date): Promise<void> {
    const from = Math.max(peer.countedUntil.getTime(), peer.startAt.getTime());
    const to = Math.min(now.getTime(), peer.endAt.getTime());
    peer.countedUntil = now;

    const seconds = Math.floor((to - from) / 1000);
    if (peer.role !== Role.STUDENT || !peer.bookingId || seconds <= 0) return;
    try {
      await this.bookings.addAttendance(peer.bookingId, seconds);
    } catch (err) {
      logger.error(`Could not record attendance for booking ${peer.bookingId}`, err);
    }
  }

  // ---------------------------------------------------------------- helpers

  private find(socketId: string): Peer | undefined {
    const roomKey = this.roomOfSocket.get(socketId);
    return roomKey ? this.rooms.get(roomKey)?.get(socketId) : undefined;
  }

  private async drop(socketId: string): Promise<LeaveResult | null> {
    const peer = this.find(socketId);
    if (!peer) return null;

    // take it out first, so a flush that runs while we count cannot count it twice
    const room = this.rooms.get(peer.roomKey);
    room?.delete(socketId);
    this.roomOfSocket.delete(socketId);
    if (room && room.size === 0) {
      this.rooms.delete(peer.roomKey);
      this.removed.delete(peer.roomKey);
    }

    await this.count(peer, new Date());
    return { roomKey: peer.roomKey, peer: toPublic(peer) };
  }
}
