# Hookline Vercel migration notes

## What changed
- Original browser app copied to `public/` for static hosting.
- The API remains at `/functions/v1/app` through Vercel rewrites.
- The Qoder-only Deno entry point was replaced by a Node.js Vercel Function.
- `functions/vercel-backend.mjs` implements the database adapter expected by `routes.mjs` using PostgreSQL (`pg`).
- `ADMIN_KEY` is read only from the server environment.
- `db/schema.sql` now creates schema `app` before its tables.

## Required before deployment
1. Create a PostgreSQL database (Neon is a convenient option for Vercel).
2. Run `db/schema.sql` in the database SQL editor.
3. Add `DATABASE_URL` (prefer the pooled connection string) and `ADMIN_KEY` to Vercel Project Settings → Environment Variables.
4. Deploy and test `/functions/v1/app/api/health`, registration, login, sessions, hints, answers, leaderboard and admin.

## Verification completed locally
- `node dev/validate-bank.mjs`: 36 questions, 0 invalid.
- `ADMIN_KEY=test-key node dev/api-test.mjs`: 101/101 API contract checks pass against the included in-memory mock database.
- JavaScript syntax checks pass for the new adapter, routes and Vercel handler.

The real PostgreSQL connection and Vercel deployment still need credentials and a project to complete. The mock API tests do not substitute for a live database integration test.
