import { io, type Socket } from 'socket.io-client';
import { config } from '@/config';
import { getAccessToken } from '@/lib/http';

let socket: Socket | null = null;

/** One shared connection for chat, notifications and calls. The token is read again on every reconnect. */
export function getSocket(): Socket {
  socket ??= io(config.socketUrl, {
    withCredentials: true,
    auth: (cb) => cb({ token: getAccessToken() }),
  });
  return socket;
}

export function closeSocket() {
  socket?.disconnect();
  socket = null;
}

interface AckReply<T> { ok: boolean; data?: T; message?: string; code?: string }

/** Emit an event and wait for the server's answer. Rejects with the server's message. */
export function request<T = unknown>(event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve, reject) => {
    getSocket().timeout(10_000).emit(event, payload, (err: Error | null, res?: AckReply<T>) => {
      if (err) return reject(new Error('The server took too long to answer. Check your connection.'));
      if (!res?.ok) return reject(new Error(res?.message ?? 'Something went wrong'));
      resolve(res.data as T);
    });
  });
}
