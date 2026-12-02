import { z } from 'zod';
import { objectId } from './common';

export const roomKeySchema = z
  .string()
  .regex(/^[a-f0-9]{24}:\d{10,14}$/, 'This is not a valid call link');

export const joinCallSchema = z.object({ roomKey: roomKeySchema });

const iceCandidate = z.object({
  candidate: z.string().max(2000),
  sdpMid: z.string().max(64).nullable().optional(),
  sdpMLineIndex: z.number().int().nullable().optional(),
  usernameFragment: z.string().max(64).nullable().optional(),
});

/** What peers pass to each other to set up a connection. The server only relays it. */
export const signalSchema = z.object({
  to: z.string().min(1).max(64),
  data: z.object({
    type: z.enum(['offer', 'answer', 'candidate']),
    sdp: z.string().max(30_000).optional(),
    candidate: iceCandidate.nullable().optional(),
  }),
});

export const mediaStateSchema = z.object({
  mic: z.boolean(),
  cam: z.boolean(),
  screen: z.boolean(),
});

export const removePeerSchema = z.object({ socketId: z.string().min(1).max(64) });

export const joinInfoQuerySchema = z.object({
  sessionId: objectId,
  startAt: z
    .string()
    .datetime({ message: 'Use an ISO date and time' })
    .transform((v) => new Date(v)),
});
