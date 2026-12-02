import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { get, post, refreshSession, setAccessToken } from '@/lib/http';
import type { AuthPayload, User } from '@/types/api';

interface AuthState {
  user: User | null;
  /** True until the first "am I signed in?" check finishes, so guards do not flash the login page. */
  booting: boolean;
}

const initialState: AuthState = { user: null, booting: true };

/** On page load: try the refresh cookie, then fall back to signed out. */
export const bootSession = createAsyncThunk('auth/boot', async () => {
  try {
    return (await refreshSession()).user;
  } catch {
    return null;
  }
});

export const loadMe = createAsyncThunk('auth/me', async () => (await get<{ user: User }>('/auth/me')).user);

export const logout = createAsyncThunk('auth/logout', async () => {
  try {
    await post('/auth/logout');
  } finally {
    setAccessToken(null);
  }
});

const slice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    signedIn(state, a: PayloadAction<AuthPayload>) {
      setAccessToken(a.payload.accessToken);
      state.user = a.payload.user;
      state.booting = false;
    },
    userUpdated(state, a: PayloadAction<User>) {
      state.user = a.payload;
    },
    sessionLost(state) {
      state.user = null;
      state.booting = false;
    },
  },
  extraReducers: (b) => {
    b.addCase(bootSession.fulfilled, (s, a) => {
      s.user = a.payload;
      s.booting = false;
    });
    b.addCase(loadMe.fulfilled, (s, a) => {
      s.user = a.payload;
    });
    b.addCase(logout.fulfilled, (s) => {
      s.user = null;
    });
    b.addCase(logout.rejected, (s) => {
      s.user = null;
    });
  },
});

export const { signedIn, userUpdated, sessionLost } = slice.actions;
export default slice.reducer;
