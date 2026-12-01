# Hookline — one-time deployment guide (no local terminal required)

This project is already arranged for Vercel. You do not need to run commands on your PC to publish it. Vercel installs the one runtime dependency and runs the included build checks during deployment.

## A. Put the project on GitHub

1. Sign in to GitHub and create a new **private** repository named `hookline` (public is also possible, but private is a safer default).
2. Extract `Hookline_Vercel_Ready.zip` on your computer.
3. Open the new repository on GitHub and choose **Add file → Upload files**.
4. Open the extracted `hookline-vercel` folder and select its contents (folders `api`, `db`, `dev`, `docs`, `functions`, `public`, `web`, and root files such as `package.json` and `vercel.json`).
5. Drag the contents into GitHub's upload area. Upload the contents, not the ZIP file and not an extra enclosing folder.
6. Commit the upload to `main`.

Do not upload `.env`, `.env.local`, database URLs, passwords, or admin secrets.

## B. Create the Vercel project

1. Open https://vercel.com/new and sign in with GitHub.
2. Import the `hookline` repository.
3. Confirm Framework Preset is **Other** and Root Directory is `./`.
4. The `vercel.json` sets the build command and output directory (`public`). Leave the remaining settings at their defaults.
5. Add environment variables before the first production deploy if Vercel offers the Environment Variables section:
   - `DATABASE_URL`: Neon **pooled** connection string for the `production` branch.
   - `ADMIN_KEY`: a long random secret, different from your Neon password.
6. Click Deploy.

If you already deployed before adding variables, open Project → Settings → Environment Variables, add both values for Production (and Preview if wanted), then Deployments → Redeploy.

## C. Initialize Neon once

1. Open Neon Console → project `hookline` → branch `production`.
2. Open **SQL Editor**.
3. Open this project's `db/schema.sql` file and copy its entire contents.
4. Paste into Neon SQL Editor and click **Run** once.
5. In Neon **Connect**, copy the pooled connection string. Add it to Vercel as `DATABASE_URL`. Never paste it into GitHub or chat.

## D. Verify the live deployment

Open the Vercel deployment URL and check:

- Home page loads and navigation works.
- A learner can register and log in.
- A training session starts.
- A hint can be requested (where the selected mode allows it).
- An answer returns its explanation and updates progress.
- Leaderboard and stats load.
- Admin features reject an incorrect passcode and accept the `ADMIN_KEY` only when correctly configured.

The local build suite validates JavaScript syntax, all 36 authored scenarios, and 101 API contract cases against an in-memory mock. It does not claim to validate the live Neon database. The live checks above are still required after deployment.

## E. Realtime

The original Hookline feature set is built around normal API requests and persisted PostgreSQL records. It does not currently require a live subscription channel. The Neon Realtime service is therefore not wired into the app just to claim usage. A real-time leaderboard refresh can be added later as a feature in this same repository, once the initial database-backed site is deployed and verified.


## Visual direction and navigation
The refreshed interface uses an original midnight/graphite visual system with mint and cool-blue accents. Its learning experience takes high-level inspiration from pwn.college's progressive dojo/next-step journey and TryHackMe's guided, hands-on learning paths. CyberMitra was supplied as a visual reference; its page could not be reliably inspected by the automated browser, so no assets or layouts are copied.

The Admin link is intentionally removed from learner navigation. The protected admin route remains available to authorized operators at `/#/admin`; keep `ADMIN_KEY` set only as a server-side Vercel environment variable. Hiding the link is not a substitute for server-side authorization.
