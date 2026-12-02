import type { Socket } from 'socket.io';
import { ApiError } from '../common/errors/ApiError';
import type { AuthUser } from '../interfaces/auth.interface';
import { toChatUser } from '../mappers/chat.mapper';
import type { IUserRepository } from '../repositories/interfaces/IUserRepository';
import type { ICallService } from '../services/interfaces/ICallService';
import { roomChannel } from '../utils/callRoom';
import {
  joinCallSchema,
  mediaStateSchema,
  removePeerSchema,
  signalSchema,
} from '../validators/call.validator';
import { makeOn } from './helpers';

/**
 * WebRTC signalling. The server never touches the video or audio: browsers connect to each
 * other directly (or through the TURN relay). The server only
 *   - decides who may be in the room,
 *   - passes the "offer / answer / ICE candidate" messages between two browsers,
 *   - tells everyone who joined, left, or changed their mic or camera.
 *
 * Everyone who joins sends an offer to each person already in the room, so every pair of
 * people ends up connected exactly once.
 */
export function registerCallHandlers(
  socket: Socket,
  deps: { calls: ICallService; users: IUserRepository }
) {
  const me = socket.data.user as AuthUser;
  const on = makeOn(socket);

  on('call:join', joinCallSchema, async ({ roomKey }) => {
    // leave any call this connection is already in (one call per connection)
    await leaveCurrent();

    const access = await deps.calls.authorizeJoin(me.id, roomKey);
    const user = await deps.users.findById(me.id);
    if (!user) throw ApiError.unauthorized('Please sign in again');

    const {
      peers,
      me: self,
      replacedSocketId,
    } = deps.calls.join(socket.id, access, toChatUser(user));
    const channel = roomChannel(access.roomKey);

    if (replacedSocketId) {
      socket.nsp.to(replacedSocketId).emit('call:replaced', {
        reason: 'You joined this call from another tab or device',
      });
      socket.nsp.in(replacedSocketId).socketsLeave(channel);
      socket.to(channel).emit('call:peer-left', { socketId: replacedSocketId, userId: me.id });
    }

    await socket.join(channel);
    socket.to(channel).emit('call:peer-joined', self);

    return {
      you: self,
      role: access.role,
      title: access.title,
      startsAt: access.startAt,
      endsAt: access.endAt,
      peers,
      iceServers: deps.calls.iceServers(),
    };
  });

  on('call:signal', signalSchema, async ({ to, data }) => {
    // only between two people in the same call
    if (!deps.calls.isInSameRoom(socket.id, to)) {
      throw ApiError.forbidden('That person is not in your call', 'NOT_IN_CALL');
    }
    socket.nsp.to(to).emit('call:signal', { from: socket.id, data });
    return {};
  });

  on('call:media', mediaStateSchema, async (media) => {
    const updated = deps.calls.setMedia(socket.id, media);
    if (!updated) throw ApiError.badRequest('Join the call first', 'NOT_IN_CALL');
    socket.to(roomChannel(updated.roomKey)).emit('call:peer-updated', updated.peer);
    return {};
  });

  on('call:remove', removePeerSchema, async ({ socketId }) => {
    const { roomKey, peer } = await deps.calls.remove(socket.id, socketId);
    const channel = roomChannel(roomKey);

    socket.nsp
      .to(socketId)
      .emit('call:removed', { reason: 'The instructor removed you from the call' });
    socket.nsp.in(socketId).socketsLeave(channel);
    socket.to(channel).emit('call:peer-left', { socketId, userId: peer.user._id, removed: true });
    return {};
  });

  on('call:leave', joinCallSchema.partial(), async () => {
    await leaveCurrent();
    return {};
  });

  // closing the tab or losing the connection is the same as leaving
  socket.on('disconnect', () => void leaveCurrent());

  async function leaveCurrent() {
    const left = await deps.calls.leave(socket.id);
    if (!left) return;
    const channel = roomChannel(left.roomKey);
    await socket.leave(channel);
    socket.to(channel).emit('call:peer-left', { socketId: socket.id, userId: me.id });
  }
}
