# Connect

An e-learning platform where students book live sessions with instructors, one to one or in small groups.
Built with the MERN stack and TypeScript.

**Live demo:** https://connect-elearning.vercel.app
(API: https://connect-zwd1.onrender.com). Payments run in Stripe test mode, so use the test card `4242 4242 4242 4242`
with any future date and any CVC. The server is on a free plan and sleeps when idle, so the first request after a
quiet spell can take up to a minute.

Students browse sessions, pick a time slot and pay by card. Instructors set their weekly hours and teach in a
built-in video room. Everyone can chat, and an AI assistant answers questions about using the platform.

## What is in it

| Area | What you can do |
| --- | --- |
| Public | Landing page, how it works, browse sessions (search, filters, sort, pages), session and instructor pages |
| Accounts | Sign up with an emailed code, log in, Google sign-in, forgot and reset password |
| Students | Book a time slot, pay with Stripe, my bookings (upcoming, unpaid, done, cancelled), cancel with a refund preview, recommendations |
| Instructors | Apply to teach, create and edit sessions with weekly slots and days off, bookings, students, earnings, teaching profile |
| Video | Peer to peer WebRTC room with mic, camera and screen share, Socket.IO signalling, attendance tracking |
| Chat | One to one and group chat, live messages, typing, reactions, edit and delete, invite links, reports |
| Notifications | In-app and email, session reminders, admin announcements shown as a banner |
| Admin | Dashboard, users and the block flow (cancels and refunds upcoming bookings), instructor applications, chat reports, announcements, AI ratings |
| Assistant | Gemini-powered support bot that only answers questions about Connect, with answer ratings |
| Everywhere | Light and dark mode, responsive layout, empty states and first-time tips on every page, privacy policy and terms pages |

## Rules the platform follows

- A slot is bookable if it fits the instructor's weekly hours, starts at least 60 minutes from now, has a free seat and does not clash for either side.
- An unpaid booking holds its seat for 15 minutes.
- A student cancelling gets 100% back more than 24 hours before the start, 50% between 24 and 2 hours, and nothing under 2 hours. If an instructor or admin cancels, the student always gets everything back.
- A student counts as attending after being in the call for at least half of the session.
- Group sessions hold up to 5 students, because video is peer to peer.
- Blocking a user first cancels and refunds their upcoming sessions.

## Structure

```
connect/
  server/   Express + MongoDB API, Socket.IO       (route -> controller -> service -> repository -> model)
  client/   React + Vite + Tailwind + Redux Toolkit
```

## Stack

- **Server:** Node 20+, Express 5, TypeScript, MongoDB (Mongoose), Zod, Socket.IO, Stripe, node-cron
- **Client:** React 19, Vite, Tailwind CSS 4, Redux Toolkit, React Router, Recharts, Stripe Elements
- **Services (all with free tiers):** MongoDB Atlas, Stripe test mode, Brevo (email), Google OAuth, Gemini, ImageKit, Metered (TURN relay), Render and Vercel for hosting

## Run it locally

You need Node 20 or newer and a MongoDB database (an Atlas free cluster works).

```bash
# 1. server
cd server
cp .env.example .env        # fill it in, see below
npm install
npm run dev                 # http://localhost:3001

# 2. client (in another terminal)
cd client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

### Server environment

| Variable | What it is |
| --- | --- |
| `MONGO_URI` | Your MongoDB connection string |
| `CLIENT_URL` | Where the client runs, for CORS and links in emails. `http://localhost:5173` locally |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | Long random strings |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL` | Google OAuth. The callback is `<server>/api/auth/google/callback` |
| `BREVO_API_KEY`, `EMAIL_FROM` | Sends the sign-up codes and booking emails. Without it people cannot verify new accounts |
| `IMAGEKIT_*` | Image uploads for avatars and session thumbnails |
| `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET` | Stripe test keys, and the signing secret of the webhook |
| `GEMINI_API_KEY`, `GEMINI_MODEL` | The support assistant |
| `ADMIN_EMAIL`, `ADMIN_PASS` | The admin account, created on startup |
| `TURN_USERNAME`, `TURN_CREDENTIAL` | Metered relay credentials so video works across strict networks |

The client only needs `VITE_API_URL` and `VITE_SOCKET_URL`. The Stripe publishable key is fetched from the server.

### Payments on your machine

Stripe confirms a payment by calling a webhook, so forward Stripe's events to your local server:

```bash
stripe listen --forward-to localhost:3001/api/webhooks/stripe
```

Put the `whsec_...` secret it prints into `STRIPE_WEBHOOK_SECRET`. Test card: `4242 4242 4242 4242`, any future date, any CVC.

## Scripts

| Where | Command | Does |
| --- | --- | --- |
| server | `npm run dev` | Start with reload |
| server | `npm run build` / `npm start` | Compile and run |
| server | `npm run typecheck`, `npm run lint` | Checks |
| client | `npm run dev` | Start with reload |
| client | `npm run build` | Type check and production build |
| client | `npm run typecheck` | Type check only |

## Deploying

1. **Database:** a MongoDB Atlas cluster. Allow the server's outbound IPs, or all addresses on the free tier.
2. **Server on Render:** a Web Service from the `server` folder. Build `npm install --include=dev && npm run build`, start `npm start`. Add every variable above, but do not add `PORT` (Render sets it; an empty value makes the server pick a random port). Set `CLIENT_URL` to the Vercel address with no trailing slash.
3. **Client on Vercel:** import the `client` folder. Set `VITE_API_URL` to `<render address>/api` and `VITE_SOCKET_URL` to `<render address>`. `vercel.json` already sends every path to the app.
4. **Stripe:** add a webhook endpoint `<render address>/api/webhooks/stripe` for the payment events, and copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
5. **Google:** add the Render callback address to the OAuth client's authorised redirect URIs. Under Branding, set the home page to the Vercel address, the privacy policy to `/privacy` and the terms to `/terms`, and add the Vercel domain to the authorised domains. Publish the app on the Audience page so anyone can sign in with Google (while it is in testing only listed test users can).
6. **Cookies:** in production the refresh cookie is `SameSite=None; Secure`, which needs both sites on HTTPS.

Rooms and online presence are kept in memory, so run the server as a single instance.
