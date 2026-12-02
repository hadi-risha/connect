import { configureStore } from '@reduxjs/toolkit';
import auth, { sessionLost, signedIn } from './authSlice';
import { bindAuthEvents } from '@/lib/http';

export const store = configureStore({ reducer: { auth } });

// The HTTP layer reports back when it refreshed the token or lost the session.
bindAuthEvents(
  () => store.dispatch(sessionLost()),
  (p) => store.dispatch(signedIn(p))
);

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
