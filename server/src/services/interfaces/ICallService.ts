import type {
  CallAccess,
  CallJoinInfo,
  IceServer,
  MediaState,
  PublicPeer,
} from '../../interfaces/call.interface';
import type { ChatUser } from '../../interfaces/chat.interface';

export interface JoinResult {
  /** Everyone already in the room (the newcomer connects to each of them) */
  peers: PublicPeer[];
  me: PublicPeer;
  /** This person's older connection, which has just been replaced by the new one */
  replacedSocketId?: string;
}

export interface LeaveResult {
  roomKey: string;
  peer: PublicPeer;
}

export interface ICallService {
  /** Can this person join, and if not, why. Never throws for ordinary "no". */
  getJoinInfo(userId: string, roomKey: string): Promise<CallJoinInfo>;
  /** Throws a clear error unless this person is the instructor or a booked student, in the time window. */
  authorizeJoin(userId: string, roomKey: string): Promise<CallAccess>;
  iceServers(): IceServer[];

  // rooms (in memory)
  join(socketId: string, access: CallAccess, user: ChatUser): JoinResult;
  leave(socketId: string): Promise<LeaveResult | null>;
  roomOf(socketId: string): string | null;
  peersIn(roomKey: string): PublicPeer[];
  isInSameRoom(socketId: string, otherSocketId: string): boolean;
  setMedia(socketId: string, media: MediaState): { roomKey: string; peer: PublicPeer } | null;
  /** Instructor only: removes someone and stops them rejoining this call. */
  remove(
    instructorSocketId: string,
    targetSocketId: string
  ): Promise<{ roomKey: string; peer: PublicPeer }>;

  /** Adds the time everyone has spent in calls so far to their bookings. Called every minute. */
  flushAttendance(): Promise<void>;
}
