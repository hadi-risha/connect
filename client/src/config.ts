export const config = {
  apiUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:3001/api',
  socketUrl: import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:3001',
  stripeKey: import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '',
};
