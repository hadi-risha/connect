import type { Server } from 'socket.io';

/**
 * The only way the rest of the app talks to connected browsers.
 * Services depend on this interface, not on Socket.IO, so they stay easy to test and to move.
 */
export interface IRealtimeGateway {
  emitToUser(userId: string, event: string, payload: unknown): void;
  emitToUsers(userIds: string[], event: string, payload: unknown): void;
  isOnline(userId: string): boolean;
  /** Closes every connection of this user (used when an account is blocked). */
  disconnectUser(userId: string): void;
}

const userRoom = (userId: string) => `user:${userId}`;
export const presenceRoom = (userId: string) => `presence:${userId}`;

/**
 * Socket.IO backed gateway. It is created before the HTTP server exists, so it does nothing
 * until `attach` is called. Online status is kept in memory, which is right for one server
 * instance (the free tier). More than one instance would need the Redis adapter.
 */
export class SocketGateway implements IRealtimeGateway {
  private io: Server | null = null;
  private readonly connections = new Map<string, number>();

  attach(io: Server) {
    this.io = io;
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.io?.to(userRoom(userId)).emit(event, payload);
  }

  emitToUsers(userIds: string[], event: string, payload: unknown): void {
    if (!this.io || userIds.length === 0) return;
    this.io.to(userIds.map(userRoom)).emit(event, payload);
  }

  isOnline(userId: string): boolean {
    return (this.connections.get(userId) ?? 0) > 0;
  }

  disconnectUser(userId: string): void {
    this.io?.in(userRoom(userId)).disconnectSockets(true);
  }

  // ---- used by the socket server only ----

  joinUserRoom(socketId: string, userId: string) {
    this.io?.in(socketId).socketsJoin(userRoom(userId));
  }

  /** Returns true when this was the user's first open connection (they just came online). */
  connected(userId: string): boolean {
    const next = (this.connections.get(userId) ?? 0) + 1;
    this.connections.set(userId, next);
    return next === 1;
  }

  /** Returns true when that was the user's last open connection (they just went offline). */
  disconnected(userId: string): boolean {
    const next = (this.connections.get(userId) ?? 0) - 1;
    if (next <= 0) {
      this.connections.delete(userId);
      return true;
    }
    this.connections.set(userId, next);
    return false;
  }

  broadcastPresence(userId: string, online: boolean, lastSeenAt?: Date) {
    this.io?.to(presenceRoom(userId)).emit('presence:update', { userId, online, lastSeenAt });
  }
}
