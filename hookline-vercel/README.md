# Hookline

Hookline is a cybersecurity learning academy with guided paths in core security, networking, Linux, web security, cloud, digital forensics, defensive operations and human defense. Learners can pass server-verified knowledge checks, earn persistent XP and achievement badges, and practise message investigations in a safe fictional lab. The project preserves the existing frontend/API architecture and uses a Vercel Node.js Function backed by Neon Postgres.

## What is included

- `public/` — deployable static frontend (Vercel serves this folder)
- `api/app/[...path].js` — Vercel serverless API adapter
- `functions/` — Hookline API, training engine, question bank and PostgreSQL adapter
- `functions/learning-catalog.mjs` — server-owned learning paths, quiz answers, level thresholds and achievement rules
- `db/schema.sql` — database schema; run this once in the Neon SQL Editor
- `dev/` — mock server and automated validation

## Existing repository and deployment

The connected GitHub repository is [`yashurao4550/hookline`](https://github.com/yashurao4550/hookline). The Vercel application lives in its `hookline-vercel/` directory. Keep using that repository and the existing Vercel project; do not upload a replacement project or create a second project. Confirm Vercel's Root Directory is `hookline-vercel` and its output directory is `public`.

Before deploying a backend change, apply the additive SQL in `db/migrations/001_learning_progress.sql` to the existing Neon `production` branch. `db/schema.sql` includes the same idempotent migration for a fresh database and can be run safely on an existing installation. The migration preserves trainee/session records and adds unique keys for verified progression rewards. Existing duplicate legacy emails are preserved; registration serializes on a normalized email and the unique index is added when legacy data permits it.

The existing Vercel project must have server-only `DATABASE_URL` (Neon pooled URL for `production`) and `ADMIN_KEY` environment variables. If either is missing, the API returns a stable configuration error; neither value belongs in frontend files, GitHub, screenshots, or chat. Redeploy through the existing Git connection after applying the migration and confirming the environment settings.

The old documented Qoder URL is not the Vercel deployment. Do not treat its health check as proof that Vercel or Neon is connected.

## Local checks

Requires Node.js 20+ and npm. Run `npm install`, then `npm run build`. The build command checks JavaScript syntax, validates all 36 authored scenarios, and runs the API contract suite against the included in-memory mock, including progression reward/idempotency checks. These mock tests do **not** prove that Neon or a live Vercel deployment is connected.

For a local frontend/mock preview, run `npm run dev` and open the URL printed by the server.

## Database and Realtime

The application uses normal request/response API calls and PostgreSQL persistence. Neon Realtime is provisioned but is not currently integrated; the leaderboard and activity views refresh through normal API requests.


## Current deployment notes
- Public learner navigation does not display the Admin link. Authorized operators can still reach the protected admin route directly at `/#/admin`.
- The frontend uses an original dark graphite / midnight design with mint and blue accents.
- The included API tests run against an in-memory mock; a successful build does not prove a live Neon connection.
- Set `DATABASE_URL` and `ADMIN_KEY` in Vercel Project Settings → Environment Variables. Never commit `.env.local`.
- Apply `db/schema.sql` to the Neon `production` database before expecting registration and training data to persist.
