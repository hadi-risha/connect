import type { Server as HttpServer } from 'http';
import { Server, type Socket } from 'socket.io';
import type { ZodType } from 'zod';
import { ZodError } from 'zod';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';
import { env } from '../config/env';
import { presenceRoom, userRoom, type SocketGateway } from '../integrations/realtime.gateway';
import type { AuthUser } from '../interfaces/auth.interface';
import type { IConversationRepository } from '../repositories/interfaces/IConversationRepository';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { IMessageService } from '../services/interfaces/IMessageService';
import { verifyAccessToken } from '../utils/jwt';
import {
  conversationIdSchema,
  editMessageSchema,
  messageIdSchema,
  reactSchema,
  sendMessageSchema,
  typingSchema,
  watchSchema,
} from '../validators/chat.validator';

interface SocketDeps {
  gateway: SocketGateway;
  messages: IMessageService;
  users: IUserRepository;
  conversations: IConversationRepository;
}

interface Ack {
  (response: { ok: boolean; data?: unknown; message?: string; code?: string }): void;
}

const SEND_LIMIT = 15; // messages
const SEND_WINDOW_MS = 10_000;

/** Turns any error into the answer the client gets for a failed action. */
function errorAck(err: unknown) {
  if (err instanceof ZodError) {
    return {
      ok: false,
      code: 'VALIDATION_ERROR',
      message: err.issues[0]?.message ?? 'Invalid data',
    };
  }
  if (err instanceof ApiError) return { ok: false, code: err.code, message: err.message };
  logger.error('Socket handler failed', err);
  return { ok: false, code: 'INTERNAL_ERROR', message: 'Something went wrong' };
}

export function initSocketServer(httpServer: HttpServer, deps: SocketDeps): Server {
  const io = new Server(httpServer, {
    cors: { origin: env.CLIENT_URL, credentials: true },
  });
  deps.gateway.attach(io);

  // ---- who is connecting? (same checks as the REST API) ----
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== 'string') return next(new Error('UNAUTHORIZED'));

      const payload = verifyAccessToken(token);
      const user = await deps.users.findById(payload.sub);
      if (!user) return next(new Error('UNAUTHORIZED'));
      if (user.isBlocked) return next(new Error('ACCOUNT_BLOCKED'));

      socket.data.user = { id: user.id, role: user.role } satisfies AuthUser;
      next();
    } catch {
      next(new Error('UNAUTHORIZED'));
    }
  });

  io.on('connection', (socket) => {
    const me = socket.data.user as AuthUser;
    void socket.join(userRoom(me.id));

    if (deps.gateway.connected(me.id)) deps.gateway.broadcastPresence(me.id, true);

    /** Runs a handler with validation and a uniform {ok, data | message} answer. */
    const on = <T>(event: string, schema: ZodType<T>, run: (data: T) => Promise<unknown>) => {
      socket.on(event, async (raw: unknown, ack?: Ack) => {
        try {
          const data = await run(schema.parse(raw));
          ack?.({ ok: true, data });
        } catch (err) {
          ack?.(errorAck(err));
        }
      });
    };

    let sentAt: number[] = [];
    on('message:send', sendMessageSchema, async (dto) => {
      const now = Date.now();
      sentAt = sentAt.filter((t) => now - t < SEND_WINDOW_MS);
      if (sentAt.length >= SEND_LIMIT) {
        throw new ApiError(429, 'You are sending messages too fast', 'RATE_LIMITED');
      }
      sentAt.push(now);
      return { message: await deps.messages.send(me.id, dto) };
    });

    on('message:edit', editMessageSchema, async (d) => ({
      message: await deps.messages.edit(me.id, d.messageId, d.text),
    }));
    on('message:delete', messageIdSchema, async (d) => ({
      message: await deps.messages.remove(me.id, d.messageId),
    }));
    on('message:react', reactSchema, async (d) => ({
      message: await deps.messages.react(me.id, d.messageId, d.emoji),
    }));
    on('conversation:read', conversationIdSchema, async (d) => {
      await deps.messages.markRead(me.id, d.conversationId);
      return {};
    });
    on('typing', typingSchema, async (d) => {
      await deps.messages.typing(me.id, d.conversationId, d.isTyping);
      return {};
    });

    // Online status is only shared between people who chat with each other.
    on('presence:watch', watchSchema, async ({ userIds }) => {
      const allowed = new Set(await deps.conversations.sharedMemberIds(me.id));
      const ids = userIds.filter((id) => allowed.has(id));
      await socket.join(ids.map(presenceRoom));

      const found = await deps.users.findByIds(ids);
      const status: Record<string, { online: boolean; lastSeenAt?: Date }> = {};
      for (const u of found) {
        status[u.id] = { online: deps.gateway.isOnline(u.id), lastSeenAt: u.lastSeenAt };
      }
      return { status };
    });

    socket.on('disconnect', async () => {
      if (!deps.gateway.disconnected(me.id)) return;
      const at = new Date();
      await deps.users.setLastSeen(me.id, at).catch(() => undefined);
      deps.gateway.broadcastPresence(me.id, false, at);
    });
  });

  return io;
}

export type { Socket };
