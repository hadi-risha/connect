/** The only reactions a message can get. One per person per message. */
export const CHAT_REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'] as const;
export type ChatReaction = (typeof CHAT_REACTIONS)[number];
