# Hookline

Hookline is a phishing-awareness training lab. Learners inspect fictional email/SMS scenarios, identify signals, receive server-scored feedback, and track progress. The project preserves the original frontend/API contract while moving the backend to a Vercel Node.js Function backed by Neon Postgres.

## What is included

- `public/` — deployable static frontend (Vercel serves this folder)
- `api/app/[...path].js` — Vercel serverless API adapter
- `functions/` — Hookline API, training engine, question bank and PostgreSQL adapter
- `db/schema.sql` — database schema; run this once in the Neon SQL Editor
- `dev/` — mock server and automated validation

## Deploy without a local terminal

1. Upload this project to a GitHub repository named `hookline` (keep the folder contents at the repository root; do not upload the ZIP itself).
2. In Vercel, choose **Add New → Project**, import the `hookline` GitHub repository, and deploy with the detected defaults. The frontend is served from `public/` and the API is handled by `api/`.
3. In Neon, open the `production` branch and use **SQL Editor**. Paste and run the full contents of `db/schema.sql` once.
4. In Vercel → Project → **Settings → Environment Variables**, add:
   - `DATABASE_URL` = Neon pooled connection string (keep the password private)
   - `ADMIN_KEY` = a long, unique secret you create
5. Redeploy from Vercel after adding environment variables.
6. Test the live site: register a learner, log in, start a training session, request a hint, submit an answer, and view the leaderboard.

Never put `DATABASE_URL` or `ADMIN_KEY` in frontend files, GitHub, screenshots, or chat messages. Do not commit `.env.local`.

## Local checks

Requires Node.js 20+ and npm. Run `npm install`, then `npm run build`. The build command checks JavaScript syntax, validates the authored question bank, and runs the API contract suite against the included in-memory mock. These mock tests do **not** prove that Neon or a live Vercel deployment is connected.

For a local frontend/mock preview, run `npm run dev` and open the URL printed by the server.

## Database and Realtime

The existing Hookline application uses normal request/response API calls and PostgreSQL persistence. It does not currently implement a live subscription feature, so Neon Realtime is not falsely presented as integrated. The production app can be deployed with Postgres first; Realtime can be added later when a concrete live-update feature (for example, live leaderboard refresh) is implemented and tested.


## Current deployment notes
- Public learner navigation does not display the Admin link. Authorized operators can still reach the protected admin route directly at `/#/admin`.
- The frontend uses an original dark graphite / midnight design with mint and blue accents.
- The included API tests run against an in-memory mock; a successful build does not prove a live Neon connection.
- Set `DATABASE_URL` and `ADMIN_KEY` in Vercel Project Settings → Environment Variables. Never commit `.env.local`.
- Apply `db/schema.sql` to the Neon `production` database before expecting registration and training data to persist.
