# Hookline Vercel migration notes

## What changed
- Original browser app copied to `public/` for static hosting.
- The API remains at `/functions/v1/app` through Vercel rewrites.
- The Qoder-only Deno entry point was replaced by a Node.js Vercel Function.
- `functions/vercel-backend.mjs` implements the database adapter expected by `routes.mjs` using PostgreSQL (`pg`).
- `ADMIN_KEY` is read only from the server environment.
- `db/schema.sql` now creates schema `app` before its tables.

## Required before deployment
1. Keep using the existing `yashurao4550/hookline` repository, existing Vercel project, and existing Neon `production` branch. The Vercel app is in repository directory `hookline-vercel/`; set Root Directory to `hookline-vercel`.
2. Apply `db/migrations/001_learning_progress.sql` to the existing Neon `production` branch before deploying the new routes. It is additive and idempotent; existing learner, session, and answer records are preserved. `db/schema.sql` includes the same progression tables for fresh setup.
3. Confirm the existing Vercel project has server-only `DATABASE_URL` (the pooled Neon `production` URL) and `ADMIN_KEY`. Never put either value in this repository or browser code.
4. Deploy through the existing GitHub/Vercel connection and verify `/functions/v1/app/api/health`, registration, login, sessions, hints, answers, learning progress, XP idempotency, achievements, leaderboard, and protected admin routes.

## Verification completed locally
- `npm run build`: JavaScript syntax checks pass; authored bank validates at 36 questions, 0 invalid; existing API contract checks and added learning/XP/achievement/room coverage pass against the included in-memory mock database.
- The PostgreSQL adapter returns `database_not_configured` when `DATABASE_URL` is absent instead of silently attempting a default local connection.

The real Neon connection and Vercel deployment were not available from the current exported workspace. Mock API tests do not substitute for a live database integration test. Neon Realtime remains provisioned but unused; updates are request/response based.
