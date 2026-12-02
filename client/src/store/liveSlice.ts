import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { get } from '@/lib/http';

interface LiveState {
  notifications: number;
  chat: number;
}

export const loadCounts = createAsyncThunk('live/counts', async (chatToo: boolean) => {
  const [n, c] = await Promise.all([
    get<{ count: number }>('/notifications/unread-count'),
    chatToo ? get<{ count: number }>('/chat/unread-count') : Promise.resolve({ count: 0 }),
  ]);
  return { notifications: n.count, chat: c.count };
});

const slice = createSlice({
  name: 'live',
  initialState: { notifications: 0, chat: 0 } as LiveState,
  reducers: {
    setNotifications(s, a: PayloadAction<number>) { s.notifications = Math.max(0, a.payload); },
    setChat(s, a: PayloadAction<number>) { s.chat = Math.max(0, a.payload); },
    reset() { return { notifications: 0, chat: 0 }; },
  },
  extraReducers: (b) => {
    b.addCase(loadCounts.fulfilled, (_s, a) => a.payload);
  },
});

export const { setNotifications, setChat, reset } = slice.actions;
export default slice.reducer;
