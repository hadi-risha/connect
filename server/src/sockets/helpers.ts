import type { Socket } from 'socket.io';
import type { ZodType } from 'zod';
import { ZodError } from 'zod';
import { ApiError } from '../common/errors/ApiError';
import { logger } from '../common/utils/logger';

export interface Ack {
  (response: { ok: boolean; data?: unknown; message?: string; code?: string }): void;
}

/** Turns any error into the answer the client gets for a failed action. */
export function errorAck(err: unknown) {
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

/** Registers a socket event whose payload is validated and answered as {ok, data | message}. */
export const makeOn =
  (socket: Socket) =>
  <T>(event: string, schema: ZodType<T>, run: (data: T) => Promise<unknown>) => {
    socket.on(event, async (raw: unknown, ack?: Ack) => {
      try {
        const data = await run(schema.parse(raw));
        ack?.({ ok: true, data });
      } catch (err) {
        ack?.(errorAck(err));
      }
    });
  };
