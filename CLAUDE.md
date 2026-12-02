# Connect project notes

- Monorepo: `server/` (Express, MongoDB, TypeScript) and `client/` (React, Vite, Tailwind).
- Before searching code, run `graphify query "<question>"` (graph lives in `graphify-out/`, kept local).
  After changing code, run `graphify update .`.
- Server layering: route -> controller -> service -> repository -> model.
  Every repository extends `BaseRepository<T>` and has an `I...Repository` interface.
- Constants (roles, statuses, categories, status codes) are TypeScript enums in `server/src/constants`.
- Prefer interfaces for service/repository contracts and payload shapes. No `any`.
- Never commit `.env` files. Add new keys to `server/.env.example`.
- Free-tier services only (Atlas M0, Render, Vercel, ImageKit, Brevo, Stripe test mode, Gemini free).
- Commits: one small plain line, pushed to `main` right after each feature.
