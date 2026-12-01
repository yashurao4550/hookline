# Rebuild Hookline from scratch (with another AI, or another stack)

This is the build spec. Give it to another AI together with:

- `docs/hookline-source.md` — the **complete** source (all 20 files, ~12k lines) in one paste-ready file, or
- `docs/hookline-backend.md` — backend only (`functions/`, `db/schema.sql`, `dev/`), ~4.6k lines, if the AI only needs to rebuild the server,
- the files directly from the repo, if the AI can read a workspace.

> **Historical specification:** this document predates the Vercel/Neon adapter and persistent learning progression. The current app remains a vanilla ES-module SPA, but deployment details are in `README.md`/`DEPLOYMENT_GUIDE.md`, PostgreSQL behavior is in `functions/vercel-backend.mjs`, and the current additive progression migration is `db/migrations/001_learning_progress.sql`. Preserve the live API contract described here while accounting for the added `/api/learning` endpoints and `challengeId` session metadata.

The original API contract is defined by `dev/api-test.mjs` (101 checks); the current suite retains those checks and adds progression/room coverage (123 total). A rebuild is "done" when those
checks pass against the new backend and the frontend works unchanged against it.

---

## 1. What must stay identical

The frontend is already written against a fixed contract. Any rebuild must preserve:

1. **Base URL:** the SPA calls `API = '/functions/v1/app'` (`web/core.js:1`). Every REST path below
   hangs off that. When self-hosting, either keep this prefix or change one line in `core.js`.
2. **Auth header:** `x-hookline-token: <token>`. (`Authorization: Bearer` and `?token=` are accepted
   too, but the browser sends the custom header because the Qoder gateway strips `Authorization`.)
3. **JSON envelope:** success is the object described below; errors are `{ "error": "<code>" }`
   with the matching HTTP status.
4. **Content-Type:** every POST must be `application/json`; the server rejects anything else.
5. **Camel-case API fields** (`displayName`, `redFlagsFound`, `sessionId` …) even if your DB uses
   snake_case. Do the mapping in the serializer.
6. **Safe simulation:** every address, link and QR points at reserved `*.example` domains and is
   never followed. `validateQuestion` enforces it — keep that check.
7. **No secret in the client.** The admin passcode is the server env var `ADMIN_KEY`.

---

## 2. The 30-second architecture

```
static SPA (web/) ──fetch JSON──▶ one backend app (functions/)
                                     ├─ router
                                     ├─ auth  (PBKDF2 password, opaque token)
                                     ├─ sessions (create round, hint, answer, abandon)
                                     ├─ scoring (deterministic, server-side)
                                     ├─ read models (me, leaderboard, stats, config)
                                     └─ admin (passcode-gated JSON endpoints)
                                          │
                                          ▼
                                     Postgres (schema "app", 6 live tables)
```

Two processes at build time only: the mock server (`dev/server.mjs`) and the test suite
(`dev/api-test.mjs`). No bundler, no npm dependencies, no build step.

---

## 3. Backend build order (do it in this sequence)

### Step 0 — files and folders

```
functions/
  index.ts               entry point (≈14 lines)
  routes.mjs             all backend logic (≈1.2k lines) — copy verbatim if possible
  training.mjs           question engine + modes + settings validation
  question-bank.mjs      seed scenarios (36)
  generated-bank.mjs     procedural scenarios
db/schema.sql            tables
dev/server.mjs           local mock server (in-memory DB)
dev/api-test.mjs         the contract tests
dev/validate-bank.mjs    seed-bank validator
```

On Qoder Sites, `functions/index.ts` imports `./_qoder/backend.mjs`, which the platform injects at
deploy. On any other host you write that module yourself (Step 2).

### Step 1 — database schema

Run `db/schema.sql`. Six live tables plus one legacy:

| Table | Purpose | Key columns |
| --- | --- | --- |
| `app.trainees` | accounts + aggregated stats | `id uuid`, `email`, `password_hash/salt/iterations`, counters, `is_demo`, `deleted` |
| `app.auth_tokens` | sessions | `token_hash text PK`, `trainee_id`, `expires_at`, `revoked` |
| `app.sessions` | one training round | `id uuid`, `trainee_id`, `status` (`in_progress/completed/abandoned`), `mode`, `items jsonb`, `hints jsonb`, totals |
| `app.answers` | one answered item | `id text` = `"<sessionId>:<index>"`, `verdict`, `correct`, `score`, `flagged jsonb`, `results jsonb` |
| `app.questions` | scenario bank (seeded + generated) | `id text`, `content jsonb`, `active`, `built_in`, `deleted` |
| `app.settings` | one row `id='config'` | `config jsonb` = `{ departments[], sessionLength, hintPenalty, bankVersion }` |
| `app.attempts` | legacy, unused | can be omitted in a rebuild |

Rules to preserve: **soft delete** via `deleted boolean`; `answers.id` is a composite string so an
answer is idempotent; JSON columns hold `items`, `hints`, `flagged`, `results`, `content`, `config`.

Portable SQL note: `CREATE SCHEMA app;` then keep `app.` prefixes, or drop the prefixes everywhere
if your host gives you a single schema. The backend code does **not** hardcode `app.` — the table
names are bare (`db.from('trainees')`); the client is configured with the schema.

### Step 2 — platform adapter (`_qoder/backend.mjs` equivalent)

`functions/routes.mjs` only uses this surface. Implement it on any stack:

```js
export class BackendError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

export function createDatabaseClient() {
  return {
    from(table) {
      return {
        select(cols) { /* cols is a comma string or '*' */ },
        eq(col, value) { /* chainable */ },
        order(col, { ascending }) { /* chainable */ },
        limit(n) { /* chainable, cap 1000 */ },
        insert(row) { /* row or rows; return { data, error } */ },
        insertIfAbsent(row, { onConflict }) { /* ON CONFLICT (col) DO NOTHING */ },
        update(patch) { /* returns { data, error } with id(s) */ }
      };
    }
  };
  // every call resolves to { data: array|null, error: { code, status } | null }
}

export function createSiteContext(request) { return { request, requestId: crypto.randomUUID() }; }
export function errorResponse(error, requestId) { /* → Response.json({ error: error.code }, { status: error.status || 500 }) */ }
```

`routes.mjs` wraps every result in `rows()`: if `result.error` it throws, otherwise it uses
`result.data`. Keep that shape exactly or every handler breaks.

Mapping to common stacks:

| Concern | Node/Express + `pg` | Cloudflare Workers + Postgres | Supabase |
| --- | --- | --- | --- |
| DB client | `pg.Pool`, build SQL with parameterized values | `pg` over `connect()` / Hyperdrive | `createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY)` — **service role only**, never expose it |
| Entry | `app.all('/functions/v1/app/*', …)` | `fetch(request, env)` | Edge Function with the same route table |
| `insertIfAbsent` | `INSERT … ON CONFLICT (id) DO NOTHING RETURNING id` | same | `.upsert(row, { onConflict, ignoreDuplicates: true })` |
| Crypto | `node:crypto` `pbkdf2Sync` / `randomBytes` / `createHash` | Web Crypto (same calls as the existing code) | Web Crypto / `crypto` in Deno |
| Env | `process.env.ADMIN_KEY` | `env.ADMIN_KEY` | secret `ADMIN_KEY` |

**Never** expose the service role key, DB URL or `ADMIN_KEY` to the browser. The SPA only ever
talks to your backend route.

### Step 3 — request plumbing

`routes.mjs` already contains the router; reuse it. The essentials:

- Strip the function prefix:
  `/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/` → route path.
- `input(request, maxBytes)`: require `application/json`, stream the body, reject over the cap
  with `413 payload_too_large`, strict UTF-8, JSON object only. Caps: hint/abandon/logout **1 KB**,
  sessions **2 KB**, answer/login **4 KB**, register/profile **8 KB**, admin **64 KB**.
- Static `ROUTES` table (`method → handler`), dynamic `/api/sessions/:id` family, admin
  `/api/admin/<name>` POST-only.
- `json(data, status)` sets `cache-control: no-store`.

### Step 4 — accounts and tokens

- Register: validate name (≤40 chars, control chars stripped), email (≤120, normalised
  lowercase), department (must be in config, case-insensitive), password 8–128.
  `409 email_taken` if the email already has a password or is a demo account. If a password-less
  legacy record exists for the email, "claim" it by setting the password and return `200`.
- Password: **PBKDF2-SHA256, 180,000 iterations, 16-byte salt, 32-byte key**, base64.
- Login: always compute a hash (dummy salt when the account doesn't exist) and fail with
  `401 invalid_credentials` after a 350 ms delay.
- Token: 32 random bytes → base64url. Store only `sha256(token)` with a 30-day expiry. Logout
  revokes the row. Read it via `presentedToken()` (custom header → bearer → query).
- `actorFor()` returns the trainee or throws `401 auth_required` / `401 session_expired`.
  Cross-account session access is `404 session_not_found`.

### Step 5 — rounds and scoring (the core)

**Create round** `POST /api/sessions` `{ sessionId, mode? }` cap 2 KB:

- `sessionId` must be a client-generated UUID (idempotent retries).
- Pick `config.sessionLength` questions preferring the mode's difficulty pool and questions the
  trainee hasn't seen recently; top up from the generator when the pool is thin.
- Render each question with the trainee's first name into `items[]` (server-side; the client only
  ever receives `publicMessage`, never `parts`/`reveal`).
- Store `items`, `hints: []`, `hint_penalty = config.hintPenalty × mode.penaltyFactor`.
- Close other open rounds for that trainee (`abandoned`; delete if untouched).
- Response `201 { session }`, or `200 { session, duplicate: true }` if the id exists.

**Score** (copy exactly — the UI text depends on these numbers):

```
flags      = parts where flag !== null
picked     = user targets ∩ valid targets, de-duplicated
found      = flags ∩ picked
falseFlags = picked − flag targets

if risk === 'safe' or there are no flags:
    score = correct ? 100 − min(30, falseFlags × 10) : 0
else:
    score = (correct ? 60 : 0) + 40 × found/flags − min(20, falseFlags × 10)

if hintUsed: score −= hintPenalty
score = clamp(round(score), 0, 100)
```

- `correct` = `verdict === risk`.
- Answer id = `"<sessionId>:<index>"`; duplicates return the stored row with `duplicate: true`.
- After each answer, recompute the session (`answered`, `correct_count`, `score_total`; mark
  `completed` when `answered === total`) and the trainee aggregates (points, answers, correct,
  hints_used, sessions_completed, last_active_at).

**Hint** `POST /api/sessions/:id/hint { index }`: `409 hints_disabled` when the mode disallows;
no charge beyond the stored penalty; repeat calls are free and return the same hint.
**Abandon** sets `status = 'abandoned'`.
**GET session** returns items with `answer` and `reveal` only for answered items.

### Step 6 — read models

- `GET /api/config`: departments, sessionLength, hintPenalty, families, modes (public subset).
- `GET /api/me`: profile, record (+rank), families, themes, channels, modes, risk split, streak,
  today's goal, active session, last 60 sessions.
- `GET /api/leaderboard`: ranked people (points → accuracy → answers → earliest), top 25,
  departments rollup, `you`, `totalRanked`, `demo` flag. Optional token marks `you: true`.
- `GET /api/stats`: totals, risk, families, themes, channels, modes, departments,
  department×theme grid, 14-day daily series, top 6 missed flags, question counts, window flags.
- All reads cap at 1000 rows and report `truncated` when they hit the cap.

### Step 7 — admin API

`POST /api/admin/<name>` with JSON `{ key, ... }`; compare `key` to `env.ADMIN_KEY` with a
constant-time check (trim); wrong → 250 ms delay + `401 invalid_admin_key`; unset →
`503 admin_not_configured`. Handlers: `overview`, `questions/list|get|preview|save|active|delete|restore`,
`trainees/list|save|reset|delete`, `sessions/list|get|delete`, `settings/get|save`, `export`,
`demo`. Codes `422` for validation details, `409 question_exists`, `404 question_not_found`.
`export` returns flat rows ready for CSV: `answeredAt, trainee, email, department, demo, session,
mode, question, actual, verdict, correct, score, hintUsed, redFlagsFound, redFlagsTotal,
falseFlags, seconds`.

### Step 8 — seed the bank

On first boot, insert (`insertIfAbsent`) every valid question from `question-bank.mjs` into
`questions` with `built_in: true`, and create the `settings` row from `DEFAULT_CONFIG`
(departments, sessionLength 10, hintPenalty 10). Generated questions are inserted lazily, 8 at a
time, as `built_in: false`. `admin questions/restore` re-seeds missing/deleted built-ins.

### Step 9 — local harness (do this before deploying)

- `dev/server.mjs` implements the adapter with an in-memory `MockDb`, serves `web/` statically,
  forwards both auth headers, uses admin key `test-key` **in dev only**.
- `dev/api-test.mjs` is the contract: the original 101 checks covering auth, sessions, scoring, stats, admin,
  caps and error codes. Port these to your stack — they are cheaper to port than to rewrite.
- `dev/validate-bank.mjs` must print `36 questions · 0 invalid` and no `✗` lines.

### Step 10 — deploy

On Qoder Sites follow `docs/hookline-handover.md` §12 (schema refresh → `prepare_site` →
`publish_site` → verify). On another host: deploy the static `web/` folder and mount the backend
at `/functions/v1/app` (or change `API` in `core.js`), set `ADMIN_KEY` as a server secret, run
`db/schema.sql`, then replay `dev/api-test.mjs` against the public URL.

---

## 4. Data shapes the frontend consumes

Only these shapes matter to keep the UI working (full JSON examples in
`docs/hookline-handover.md` §6):

```jsonc
// session summary
{ "id", "status", "mode", "total", "answered", "correctCount", "scoreTotal", "avgScore",
  "hintsUsed", "createdAt", "completedAt" }

// session detail adds:
"hintPenalty": 10,
"items": [{
  "index", "message",          // safe render: channel, context, from{name,address}, replyTo,
                               // to, subject, date, body[{type:p|button|link|signature|qr,...}],
                               // attachments[{name,size}]
  "hintUsed", "hint",          // hint only after use/answer
  "answer": { "verdict","correct","score","hintUsed","flagged",
              "falseFlags","indicatorsTotal","indicatorsFound",
              "results":[{target,label,family,found}],
              "durationMs","createdAt" } | null,
  "reveal": { "risk","title","theme","difficulty","flags":{target:label},
              "verified":[...],"lesson","hint","qr":{...} } | null
}]

// config modes
{ "id","label","kicker","blurb","hints","freeHints","exam","passMark","difficulty" }
```

Modes (must match): `easy` (free hints, penalty ×0), `intermediate` (×1, default), `hard` (×2),
`insane` (no hints), `exam` (no hints, pass mark).

---

## 5. Prompt pack (copy-paste for the other AI)

**A. Rebuild the whole app on Qoder Sites**

> You are rebuilding "Hookline", a phishing-awareness lab. I am giving you `hookline-source.md`,
> which contains the complete working source file-by-file. Recreate the exact same project:
> `web/` (static hash-router SPA, no frameworks, no build step), `functions/` (one backend app:
> `index.ts` entry + `routes.mjs` router + `training.mjs` engine + seed/generator banks), and
> `db/schema.sql` (Postgres, schema `app`, soft deletes). Keep the API contract identical: base
> `/functions/v1/app`, auth via `x-hookline-token`, JSON bodies capped 1/2/4/8/64 KB, errors
> `{error:"code"}`, deterministic server-side scoring exactly as in `scoreAnswer`. The admin
> passcode is the server env var `ADMIN_KEY`; never hardcode or print it. Every simulated
> address/link must use reserved `*.example` domains. Escape all dynamic HTML with `esc()`.
> Acceptance: `dev/api-test.mjs` passes all 123 current checks and `dev/validate-bank.mjs` reports 36 questions,
> 0 invalid.

**B. Backend only, same contract**

> Here is `hookline-backend.md` — the backend source and its original 101-check contract. Preserve those checks and the current 123-check suite. Rebuild the
> backend on <stack> preserving every route, request/response shape, status code, body cap,
> scoring formula, token model (PBKDF2 180k + opaque token stored as SHA-256, 30-day expiry),
> admin passcode gate (`ADMIN_KEY` env, constant-time compare, 250 ms delay, 401/503) and
> soft-delete behaviour. Port `dev/api-test.mjs` first and make it pass against your server
> before touching anything else. Do not change the JSON field names — the existing SPA depends
> on them.

**C. Keep the backend, redesign the UI**

> The backend contract is fixed (see `hookline-handover.md` §6). Rebuild only `web/` as a cleaner
> SPA. Rules: preserve `API = '/functions/v1/app'`, send `x-hookline-token`, keep the hash routes
> (`#/home`, `#/login`, `#/register`, `#/learn`, `#/train`, `#/session/:id`, `#/session/:id/summary`,
> `#/records`, `#/leaderboard`, `#/stats`, `#/admin`, `#/admin/question/:id`), use `esc()` for all
> dynamic text, and keep reduced-motion support. No secrets in the client.

---

## 6. Acceptance checklist

- [ ] `dev/validate-bank.mjs` → `36 questions · 0 invalid`, no `!`/`✗` lines.
- [ ] `dev/api-test.mjs` → `123/123 passing` (including the original 101 checks).
- [ ] Register → start a round in every mode → hint rules per mode → answer right/wrong →
      summary and totals correct.
- [ ] Duplicate `sessionId` and duplicate answer both return the stored result (`duplicate: true`).
- [ ] Cross-account session GET returns 404.
- [ ] Leaderboard/stats include the new account; `/api/me` rank matches the board.
- [ ] Admin call without/wrong key → 401; GET on an admin path → 405; unset key → 503.
- [ ] Oversized bodies → 413; non-JSON POST → 400; unknown path → 404.
- [ ] Logout revokes the token; the old token then gets 401 `session_expired`.
- [ ] Every scenario address/link/QR is on `*.example` and nothing is fetched.
- [ ] No secret anywhere in `web/`, no secret in git.
