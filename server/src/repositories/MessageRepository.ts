import type { HydratedDocument, UpdateWithAggregationPipeline } from 'mongoose';
import { Types } from 'mongoose';
import type { ChatReaction } from '../constants';
import type { IMessage } from '../interfaces/chat.interface';
import { MessageModel } from '../models/Message.model';
import { BaseRepository } from './BaseRepository';
import type { IMessageRepository, MessagePageQuery } from './interfaces/IMessageRepository';

export class MessageRepository extends BaseRepository<IMessage> implements IMessageRepository {
  constructor() {
    super(MessageModel);
  }

  listBefore(
    conversationId: string,
    query: MessagePageQuery
  ): Promise<HydratedDocument<IMessage>[]> {
    return this.model
      .find({
        conversationId,
        ...(query.before && Types.ObjectId.isValid(query.before) && { _id: { $lt: query.before } }),
        ...(query.since && { createdAt: { $gt: query.since } }),
      })
      .sort({ _id: -1 })
      .limit(query.limit)
      .exec();
  }

  latest(conversationId: string): Promise<HydratedDocument<IMessage> | null> {
    return this.model.findOne({ conversationId }).sort({ _id: -1 }).exec();
  }

  edit(messageId: string, text: string): Promise<HydratedDocument<IMessage> | null> {
    return this.model
      .findOneAndUpdate(
        { _id: messageId, deletedAt: { $exists: false } },
        { $set: { text, editedAt: new Date() } },
        { new: true }
      )
      .exec();
  }

  softDelete(messageId: string): Promise<HydratedDocument<IMessage> | null> {
    return this.model
      .findOneAndUpdate(
        { _id: messageId },
        { $set: { deletedAt: new Date(), reactions: [] }, $unset: { text: 1, imageUrl: 1 } },
        { new: true }
      )
      .exec();
  }

  setReaction(
    messageId: string,
    userId: string,
    emoji: ChatReaction | null
  ): Promise<HydratedDocument<IMessage> | null> {
    const user = new Types.ObjectId(userId);
    // One reaction per person: drop their old one, then add the new one (if any), in one step.
    const pipeline: UpdateWithAggregationPipeline = [
      {
        $set: {
          reactions: {
            $concatArrays: [
              {
                $filter: {
                  input: { $ifNull: ['$reactions', []] },
                  as: 'r',
                  cond: { $ne: ['$$r.userId', user] },
                },
              },
              emoji ? [{ userId: user, emoji }] : [],
            ],
          },
        },
      },
    ];
    return this.model
      .findOneAndUpdate({ _id: messageId, deletedAt: { $exists: false } }, pipeline, {
        new: true,
        updatePipeline: true,
      })
      .exec();
  }

  async deleteByConversation(conversationId: string): Promise<void> {
    await this.model.deleteMany({ conversationId }).exec();
  }

  async listAround(
    conversationId: string,
    messageId: string,
    before: number,
    after: number
  ): Promise<HydratedDocument<IMessage>[]> {
    const [older, center, newer] = await Promise.all([
      this.model
        .find({ conversationId, _id: { $lt: messageId } })
        .sort({ _id: -1 })
        .limit(before)
        .exec(),
      this.model.findById(messageId).exec(),
      this.model
        .find({ conversationId, _id: { $gt: messageId } })
        .sort({ _id: 1 })
        .limit(after)
        .exec(),
    ]);
    return [...older.reverse(), ...(center ? [center] : []), ...newer];
  }
}
