# Hookline deployment guide

Use the existing GitHub repository `yashurao4550/hookline`, its existing Vercel project, and the existing Neon project/`production` branch. This application is in the repository's `hookline-vercel/` directory; do not create a second repository, Vercel project, or database.

## Before deploying

1. Confirm Vercel's Root Directory is `hookline-vercel`, Framework Preset is Other, Build Command is `npm run build`, and Output Directory is `public`.
2. In Neon Console, select the existing project and `production` branch. Run `db/migrations/001_learning_progress.sql` from the existing repository in the SQL Editor. It is additive and safe to run repeatedly. `db/schema.sql` also contains these table definitions for a fresh or already initialized schema.
3. In the existing Vercel project's Environment Variables, confirm `DATABASE_URL` is the pooled connection string for the Neon `production` branch and `ADMIN_KEY` is set as a server-only secret. Do not print or commit either value.
4. Run `npm install` and `npm run build` from the application directory. The mock API tests validate the route contract and progression rules but are not proof of Neon connectivity.
5. Push the tested branch through the existing GitHub connection and wait for its Vercel preview. Verify that preview before promoting it to production.

If the connected Vercel project or credentials are not available in the current workspace, do not create another project. Complete those integration steps in the existing provider consoles.

## Production verification

Use a clearly marked test learner and remove/soft-delete only that test account after checking persistence. Verify health, registration, duplicate email handling, login, authenticated profile, session creation, hints, answer scoring/persistence, logout/revocation, learning checks, XP idempotency, achievements, leaderboard, and admin rejection/authorization. Do not use an in-memory test as evidence of Neon integration.

The old documented Qoder URL is a separate legacy deployment. Its health endpoint does not verify this Vercel project's build or Neon configuration.

## Realtime

Neon Realtime is provisioned but not connected to the UI. Hookline currently refreshes leaderboard, activity and progress through standard authenticated JSON API requests; the app does not claim a live subscription integration.

## Security and product notes

- Public learner navigation contains no Admin link. Authorized operators can open `/#/admin` directly, but all admin routes still require server-side `ADMIN_KEY` validation.
- All phishing messages, link destinations and QR destinations remain fictional and use reserved `.example` domains.
- The UI uses an original graphite/midnight theme with blue and mint accents and responsive learning-path, badge, profile and investigation views.
