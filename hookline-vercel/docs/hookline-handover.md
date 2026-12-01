# Hookline — full handover (code, data, backend, how to edit)

This is the complete map of the Hookline project: what each file does, every API route and its
request/response shape, every database table, how the backend runs, how to run it locally, how to
change it safely, how to republish it, and how to hand the code to another tool or AI without
breaking it.

Hookline is a phishing-awareness training lab. The site shows fictional emails and texts (all
`*.example` domains), the visitor decides *phish* or *safe* and flags the red flags, and the server
scores the answer, explains every signal, and stores it for the leaderboard, stats and admin console.

> **Deployment status:** Section 1 below records the legacy Qoder deployment and is not proof of the current Vercel project or Neon connection. The maintained Vercel application is the `hookline-vercel/` directory in `yashurao4550/hookline`; use `README.md`, `DEPLOYMENT_GUIDE.md`, and `VERCEL_MIGRATION.md` for its current configuration. The Vercel migration adds persistent learning paths, XP, levels, achievements, and challenge-room tracking while preserving the existing API routes. The original 101 API checks remain and the current local suite has 123 checks.

---

## 1. Live deployment facts

| Thing | Value |
| --- | --- |
| Live site | `https://hookline-11161j8yvds.qoder.website` |
| Hosting | Qoder Sites (static `web/` + one Edge Function + function-owned Postgres) |
| Project id | `01a1f3db-af97-7678-b708-2e3c7866d766` |
| Site id | `01a1f3db-af98-77aa-b835-7007b0eeee59` |
| Function name | `app` (public path `/functions/v1/app`) |
| Admin passcode | `ADMIN_KEY` environment variable, set in **Site settings → Environment variables**. It is **never** stored in the repo or documented here. |
| Database | Function backend (Postgres), schema in `db/schema.sql`, access policy `[]` (no direct client access — only the Function touches it) |

The browser talks to the same origin, so the frontend constant is just:

```js
// web/core.js
export const API = '/functions/v1/app';
```

Everything below that starts with `/api/...` is relative to that base. In production the gateway
also exposes an internal alias `/functions/v1/app-d<32 hex>`, but you should always use `/functions/v1/app`.

---

## 2. Architecture and file map

```
Browser (static SPA, hash router, no build step)
  web/index.html      shell: header, nav, <main id="view">, dialogs, toasts
  web/app.js          hash router + all page views (home, learn, train, session, records, board, stats, admin)
  web/admin.js        admin console view (uses the admin API with the passcode)
  web/learn.js        Learn centre (lessons)
  web/core.js         api() fetch wrapper, state, auth token storage, UI helpers (toast, modal, meter, esc)
  web/reels.js        animated scenario cards on the home page
  web/message.js      renders an email / SMS message from the server's message model
  web/notes.js        "field notes" helper content
  web/styles.css      all styling, design tokens, motion
        │
        │  fetch('/functions/v1/app/api/...', { headers: { 'x-hookline-token': ... } })
        ▼
Edge Function (Deno)
  functions/index.ts        boot: createDatabaseClient(), createSiteContext(), Deno.serve()
  functions/routes.mjs      THE backend: router, auth, sessions, scoring, stats, admin API (all logic)
  functions/training.mjs    question model, validation, rendering, scoring, MODES, settings validation
  functions/question-bank.mjs   36 authored scenarios
  functions/generated-bank.mjs  procedural scenario generator (fresh rounds)
        │
        ▼
Function-owned Postgres (tables in db/schema.sql, all in schema "app")

Local dev only
  dev/server.mjs        Node mock server: in-memory MockDb + serves web/ (no deploy needed)
  dev/api-test.mjs      123 API checks (including the original 101; run before every publish)
  dev/validate-bank.mjs validates the authored question bank
```

Important: `functions/_qoder/backend.mjs` (the `createDatabaseClient`, `createSiteContext`,
`errorResponse`, `BackendError` implementation) is **injected by the Qoder platform at
deploy time**. It is not in this repo and must not be recreated. Run locally through
`dev/server.mjs`, which supplies its own mock of it.

Size reference (lines): `web/app.js` 1840, `web/admin.js` 1207, `web/learn.js` 656,
`web/core.js` 412, `web/styles.css` 1751, `functions/routes.mjs` 1193,
`functions/question-bank.mjs` 1659, `functions/training.mjs` 503. ~11k lines total, zero libraries.

---

## 3. How a request flows

1. The SPA calls `api(path, { method, body, token })` → `fetch(API + path)`.
2. `functions/index.ts` calls `createSiteContext(request)` (adds `requestId`, request metadata)
   and passes the context to the handler created by `application({ db, BackendError })`.
3. The router strips the function prefix with
   `/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/`, then matches:
   - a static route in `ROUTES`,
   - a dynamic session route `/api/sessions/:id` and `/api/sessions/:id/(hint|answer|abandon)`,
   - or `/api/admin/<name>` (POST only, gated by `ADMIN_KEY`).
4. JSON bodies are read by `input(request, maxBytes)` — it enforces
   `Content-Type: application/json`, a byte cap, strict UTF-8 and a JSON object.
5. Handlers use `db.from(table).select/eq/order/limit/insert/insertIfAbsent/update`.
6. Errors are thrown as `new BackendError(code, status)`; `errorResponse` turns them into
   `{"error":"<code>"}` with the matching HTTP status.

---

## 4. Database schema (function backend, schema `app`)

```sql
app.trainees (id uuid PK, display_name, email, department,
  points int, answers int, correct int, sessions_completed int, hints_used int,
  is_demo bool, deleted bool, last_active_at ts, created_at ts, updated_at ts,
  experience text, trained_before text, confidence int, learning_style text,
  password_hash text, password_salt text, password_iterations int)
  index: (email)

app.auth_tokens (token_hash text PK, trainee_id uuid, created_at ts, expires_at ts, revoked bool)
  index: (trainee_id)

app.sessions (id uuid PK, trainee_id uuid, status text, question_ids jsonb, items jsonb,
  hints jsonb, total int, hint_penalty int, answered int, correct_count int, score_total int,
  hints_used int, deleted bool, created_at ts, completed_at ts, updated_at ts, mode text)
  indexes: (trainee_id, created_at), (created_at)

app.answers (id text PK,            -- id is "<sessionId>:<itemIndex>"
  session_id uuid, trainee_id uuid, question_id text, item_index int,
  risk text,                         -- 'phish' | 'safe' (the truth)
  verdict text,                      -- what the user chose
  correct bool, score int, hint_used bool,
  indicators_total int, indicators_found int, false_flags int,
  flagged jsonb,                     -- array of flagged targets (part ids)
  results jsonb,                     -- per-part {target,label,family,flag,found}
  duration_ms int, deleted bool, created_at ts)
  indexes: (trainee_id, created_at), (session_id), (created_at), (question_id)

app.questions (id text PK, title, theme, risk, channel, difficulty int,
  content jsonb, active bool, built_in bool, deleted bool, created_at ts, updated_at ts)

app.settings (id text PK, config jsonb, updated_at ts)
  -- one row: id = 'config', config = { departments[], sessionLength, hintPenalty, bankVersion }

app.attempts (legacy table from the first prototype; current code uses app.answers)
```

Soft delete everywhere (`deleted = true`). Nothing is hard-deleted except stale auth token rows.

DB client API (the only methods the backend uses):

```js
db.from('sessions').select('id,status').eq('deleted', false).order('created_at', { ascending: false }).limit(1000)
db.from('trainees').insert({ ...row })                       // returns { data, error }
db.from('trainees').insertIfAbsent(row, { onConflict: 'id' }) // idempotent insert
db.from('trainees').update({ points: 10 }).eq('id', id)
```

`rows(result)` unwraps `result.data` and throws on `result.error`. Caps: `LIMIT = 1000` rows per
query; sessions are 10 questions by default (3–20 configurable); all list endpoints therefore
report a `window.truncated`/`truncated` flag when they hit 1000.

---

## 5. Auth model

- Passwords: PBKDF2-SHA256, **180,000 iterations**, 16-byte random salt, 256-bit derived key,
  stored as `password_hash` / `password_salt` / `password_iterations`. Password must be 8–128 chars.
- Tokens: 32 random bytes, base64url. The server stores only `SHA-256(token)` in
  `app.auth_tokens`, with a 30-day expiry. Logout sets `revoked = true`.
- The token is sent in the **`x-hookline-token`** header. The live gateway strips `Authorization`,
  so that header is the primary one; `Authorization: Bearer <token>` and `?token=` are also
  accepted (used by dev and by email/preview links).
- Cross-account access to a session returns **404**, not 403 (no existence leak).
- Registration for an email that already has legacy password-less records "claims" that history
  and sets the password. Demo accounts can never be logged into.

Regenerate tokens only through the API. Never put a token in the repo.

---

## 6. Public API reference

Base: `https://hookline-11161j8yvds.qoder.website/functions/v1/app`

Common headers:

```
Content-Type: application/json          (all POSTs)
x-hookline-token: <token>               (anything under /api/me, /api/sessions, /api/profile)
```

### GET /api/health → `{ "ok": true }`

### GET /api/config

```json
{
  "departments": ["Engineering", "Finance", "..."],
  "sessionLength": 10,
  "hintPenalty": 10,
  "families": [ { "id": "...", "label": "...", "color": "..." } ],
  "modes": [ { "id": "easy", "label": "Easy", "kicker": "Guided", "blurb": "...",
               "hints": true, "freeHints": true, "exam": false,
               "passMark": null, "difficulty": 1 } ]
}
```

### POST /api/auth/register  (cap 8 KB)

```json
{
  "displayName": "Alex Morgan",
  "email": "alex@example.com",
  "department": "Engineering",
  "password": "at-least-8-chars",
  "onboarding": { "experience": "some", "trainedBefore": "long_ago",
                  "confidence": 3, "learningStyle": "read" }
}
```

`onboarding` is optional. Allowed values:
`experience`: `new|some|confident` · `trainedBefore`: `never|long_ago|recent` ·
`confidence`: integer 1–5 · `learningStyle`: `read|watch|practice`.

Response `201` (or `200` when claiming legacy history):

```json
{ "token": "<token>", "profile": { "id": "<uuid>", "displayName": "...", "email": "...",
  "department": "...", "createdAt": "...", "experience": "some", "trainedBefore": "long_ago",
  "confidence": 3, "learningStyle": "read" } }
```

### POST /api/auth/login  (cap 4 KB)

```json
{ "email": "alex@example.com", "password": "..." }
```

Same response shape as register.

### POST /api/auth/logout  (cap 1 KB)

```json
{ "token": "<token>" }
```

`token` is optional if the header is present. → `{ "ok": true }`

### GET /api/auth/session → `{ "profile": { ... } }`

### POST /api/profile  (cap 8 KB)

```json
{ "displayName": "Alex", "email": "alex@example.com",
  "department": "Engineering", "onboarding": { ... } }
```

→ `{ "profile": { ... } }`

### POST /api/sessions  (cap 2 KB) — start a round

```json
{ "sessionId": "<client-generated uuid v4>", "mode": "intermediate" }
```

`mode` is optional (default `intermediate`). The client generates the uuid so retries are safe:
repeating the same `sessionId` returns the existing round with `"duplicate": true`.

Response `201`:

```json
{
  "session": {
    "id": "<uuid>", "status": "in_progress", "mode": "intermediate",
    "total": 10, "answered": 0, "correctCount": 0, "scoreTotal": 0, "avgScore": 0,
    "hintsUsed": 0, "createdAt": "...", "completedAt": null,
    "hintPenalty": 10,
    "items": [
      {
        "index": 0,
        "message": { "...": "safe render of the email/SMS, no answer data" },
        "hintUsed": false,
        "hint": null,
        "answer": null,
        "reveal": null
      }
    ]
  }
}
```

`reveal` (truth, red flags, debrief) is only filled after that item is answered (or in admin
views). The client cannot see answers before submitting.

### GET /api/sessions/:id

→ `{ "session": { ...same shape, items include submitted answers } }`

### POST /api/sessions/:id/hint  (cap 1 KB)

```json
{ "index": 3 }
```

→ `{ "index": 3, "hint": "Look at the sender domain.", "hintUsed": true, "penalty": 10 }`

Hints are free on `easy` (penalty 0), disabled on `insane`/`exam` (`409 hints_disabled`).

### POST /api/sessions/:id/answer  (cap 4 KB)

```json
{ "index": 3, "verdict": "phish", "flagged": ["sender-domain", "link-href"], "durationMs": 27000 }
```

- `verdict`: `"phish"` or `"safe"`.
- `flagged`: array of part ids the user clicked (max 30).
- `durationMs`: optional, clamped 0–3,600,000.

Response `201` (`200` with `"duplicate": true` on resubmit):

```json
{
  "item": {
    "index": 3,
    "message": { "...": "..." },
    "hintUsed": false,
    "hint": "Look at the sender domain.",
    "answer": {
      "verdict": "phish", "correct": true, "score": 87,
      "hintUsed": false, "flagged": ["sender-domain"],
      "falseFlags": [],
      "indicatorsTotal": 4, "indicatorsFound": 3,
      "results": [ { "target": "sender-domain", "label": "Look-alike domain",
                     "family": "sender", "flag": true, "found": true } ],
      "durationMs": 27000, "createdAt": "..."
    },
    "reveal": { "...": "full debrief: what was real, what was fake, why" }
  },
  "session": { "id": "...", "status": "completed", "answered": 4, "correctCount": 3,
               "scoreTotal": 331, "avgScore": 83, "hintsUsed": 0, "completedAt": "..." },
  "duplicate": false
}
```

### POST /api/sessions/:id/abandon  (cap 1 KB)

```json
{}
```

→ `{ "id": "<uuid>", "abandoned": true }`

### GET /api/me — the "Your record" page payload

```json
{
  "profile": { "...": "same as auth profile" },
  "record": { "points": 420, "answers": 30, "correct": 24, "accuracy": 80, "avgScore": 70,
              "sessionsCompleted": 3, "hintsUsed": 4, "rank": 5, "rankedCount": 13 },
  "families": [ { "id": "...", "label": "...", "color": "...", "total": 12, "found": 9, "rate": 75 } ],
  "themes":   [ { "name": "Urgency", "answers": 5, "correct": 3, "accuracy": 60, "avgScore": 55 } ],
  "channels": [ { "channel": "email", "answers": 20, "correct": 16, "accuracy": 80 },
                { "channel": "sms",   "answers": 10, "correct": 8,  "accuracy": 80 } ],
  "modes":    [ { "id": "...", "label": "...", "sessions": 2, "answers": 20,
                  "correct": 15, "score": 1400, "avgScore": 70, "accuracy": 75 } ],
  "risk":     { "phish": { "answers": 15, "correct": 12, "rate": 80 },
                "safe":  { "answers": 15, "correct": 13, "rate": 87 } },
  "streak": 3,
  "daily": { "answers": 4, "correct": 3, "goal": 10 },
  "activeSession": { "...": "session summary or null" },
  "sessions": [ { "id": "...", "status": "completed", "mode": "hard", "total": 10,
                  "answered": 10, "correctCount": 8, "scoreTotal": 640, "avgScore": 64,
                  "hintsUsed": 1, "createdAt": "...", "completedAt": "..." } ]
}
```

### GET /api/leaderboard

Optional token header → the response marks the caller's row with `"you": true`.

```json
{
  "people": [ { "rank": 1, "name": "Maya Chen", "department": "Engineering", "points": 980,
                "answers": 40, "accuracy": 85, "avgScore": 24, "sessions": 4,
                "demo": true, "you": false } ],
  "you": { "...": "same row shape or null" },
  "departments": [ { "name": "Engineering", "trainees": 3, "answers": 40, "correct": 34,
                     "points": 980, "sessions": 4, "avgScore": 24, "accuracy": 85 } ],
  "totalRanked": 13,
  "demo": true
}
```

Ranking: points desc, then accuracy, then answers, then earliest registration. Only trainees with
`answers > 0` appear; top 25 are listed.

### GET /api/stats — public analytics

```json
{
  "totals": { "registered": 13, "active": 13, "sessions": 26, "answers": 260,
              "avgScore": 61, "accuracy": 72, "hintsUsed": 12 },
  "risk": { "...": "as above" },
  "families": [ "..." ],
  "themes": [ "..." ],
  "channels": [ "..." ],
  "modes": [ "..." ],
  "departments": [ "..." ],
  "departmentThemes": { "departments": ["..."], "themes": ["..."],
                        "cells": [ { "department": "...", "theme": "...", "answers": 8,
                                     "correct": 5, "accuracy": 63 } ] },
  "daily": [ { "date": "2026-11-17", "answers": 20, "accuracy": 70 } ],
  "missed": [ { "label": "Look-alike domain", "family": "sender", "count": 14 } ],
  "questions": { "active": 40, "total": 67 },
  "window": { "answers": 260, "truncated": false },
  "demo": true,
  "generatedAt": "..."
}
```

`daily` is the last 14 UTC days. `missed` is the top 6 red flags people failed to spot.

---

## 7. Admin API

Every admin call is **POST** to `/api/admin/<name>` with a JSON body that includes the passcode:

```json
{ "key": "<ADMIN_KEY value from Site settings>", "...": "handler-specific fields" }
```

The key is compared with a constant-time check against `Deno.env.get('ADMIN_KEY')`
(trailing spaces trimmed). Wrong key → `250 ms` delay, `401 {"error":"invalid_admin_key"}`.
Key not configured → `503 {"error":"admin_not_configured"}`. Body cap 64 KB. GET → `405`.

| Endpoint | Body fields | Returns |
| --- | --- | --- |
| `overview` | `{ key }` | Full stats object + `hardest` (6 questions) + `recent` (8 sessions with trainee) |
| `questions/list` | `{ key }` | `{ questions: [{id,title,theme,risk,channel,difficulty,active,builtIn,updatedAt,flags,hasVariations,answers,accuracy,avgScore}], missingBuiltIns }` |
| `questions/get` | `{ key, id }` | `{ question, active, builtIn }` |
| `questions/preview` | `{ key, question }` | `{ message, reveal }` rendered with a sample name (no save) |
| `questions/save` | `{ key, question, active?, isNew? }` | `201` new / `200` updated; `422 {error:"invalid_question",details}`; `409 question_exists` |
| `questions/active` | `{ key, id, active: true\|false }` | `{ id, active }` |
| `questions/delete` | `{ key, id }` | `{ id, deleted: true }` (soft) |
| `questions/restore` | `{ key }` | Re-seeds any missing/deleted built-in scenarios → `{ restored }` |
| `trainees/list` | `{ key }` | `{ trainees: [traineeOut...] }` |
| `trainees/save` | `{ key, id, displayName, email, department }` | `{ trainee }` |
| `trainees/reset` | `{ key, id }` | Wipes that trainee's sessions+answers, recomputes → `{ trainee }` |
| `trainees/delete` | `{ key, id }` | Soft delete + anonymise → `{ id, deleted: true }` |
| `sessions/list` | `{ key, traineeId? }` | Up to 300 sessions with trainee info |
| `sessions/get` | `{ key, id }` | Full session incl. hidden answers (`itemView admin:true`) + trainee |
| `sessions/delete` | `{ key, id }` | Soft deletes the session and its answers, recomputes trainee |
| `settings/get` | `{ key }` | `{ settings: { departments, sessionLength, hintPenalty } }` |
| `settings/save` | `{ key, settings }` | Validated: sessionLength 3–20, hintPenalty 0–50, departments non-empty → `{ settings }` |
| `export` | `{ key }` | `{ rows: [{answeredAt,trainee,email,department,demo,session,mode,question,actual,verdict,correct,score,hintUsed,redFlagsFound,redFlagsTotal,falseFlags,seconds}], truncated }` |
| `demo` | `{ key, action: "add"\|"remove" }` | Seeds/removes 10 demo trainees with simulated history |

`traineeOut` shape: `{ id, displayName, email, department, points, answers, accuracy, avgScore,
sessions, hintsUsed, demo, createdAt, lastActiveAt, experience, trainedBefore, confidence,
learningStyle }`.

Example (bash). Keep the key out of shell history in real use — read it from an env var:

```bash
KEY="$HOOKLINE_ADMIN_KEY"
curl -s https://hookline-11161j8yvds.qoder.website/functions/v1/app/api/admin/overview \
  -H 'Content-Type: application/json' \
  -d "{\"key\":\"$KEY\"}"
```

---

## 8. Question engine and modes

A question (`functions/training.mjs` + `question-bank.mjs`) is data:

```json
{
  "id": "email-urgency-01",
  "title": "Payroll update",
  "theme": "Urgency",
  "risk": "phish",
  "channel": "email",
  "difficulty": 2,
  "vars": { "name": "{{first}}", "ref": "..." },
  "message": { "from": "...", "subject": "...", "body": "...", "links": [...] },
  "hint": "...",
  "reveal": "...",
  "parts": [ { "target": "sender-domain", "label": "Look-alike domain",
               "family": "sender", "flag": true, "text": "..." } ]
}
```

- `renderQuestion()` fills `{{name}}`, `{{first}}`, `{{time}}`, `{{weekday}}`, `{{ref}}`, `{{code}}`.
- `publicMessage()` returns only what the visitor may see (no `parts`/`reveal`).
- `scoreAnswer(question, verdict, flagged, { hintUsed, hintPenalty })` returns
  `{ correct, score, indicatorsTotal, indicatorsFound, falseFlags, flagged, results }`.
- All links/emails in scenarios must use reserved `*.example` domains; `validateQuestion`
  enforces that. `dev/validate-bank.mjs` checks the authored bank; admin `questions/preview`
  and `questions/save` validate any new scenario.
- `generated-bank.mjs` builds extra unseen scenarios on demand (`gen-...` ids), so rounds stay fresh.

Modes (`functions/training.mjs` `MODES`):

| id | hints | free hints | penalty factor | difficulty pool | notes |
| --- | --- | --- | --- | --- | --- |
| `easy` | yes | yes | 0 | 1–2 | gentle, free hints |
| `intermediate` | yes | no | 1 | 1–3 | default |
| `hard` | yes | no | 2 | 2–3 | hints cost double |
| `insane` | no | – | 0 | 2–3 | no hints at all |
| `exam` | no | – | 0 | 1–3 | pass mark, no hints |

Hint penalty = `config.hintPenalty × penaltyFactor`. Settings (`app.settings` row `'config'`):
`{ departments, sessionLength (3–20), hintPenalty (0–50) }`; defaults `10` questions, `10` points.
Every session gets a fresh set, preferring questions the trainee has not seen recently
(`historyOf` / `pickQuestions`).

Error codes (all bodies are `{"error":"<code>"}`):
`invalid_input 400`, `invalid_name/email/department/password 400`, `invalid_mode 400`,
`invalid_trainee 400`, `auth_required 401`, `session_expired 401`, `invalid_credentials 401`,
`invalid_admin_key 401`, `not_found 404`, `session_not_found 404`, `question_not_found 404`,
`trainee_not_found 404`, `method_not_allowed 405`, `email_taken 409`, `session_conflict 409`,
`session_closed 409`, `hints_disabled 409`, `no_questions 409`, `trainee_removed 410`,
`payload_too_large 413`, `admin_not_configured 503`.

---

## 9. Frontend map (edit the UI)

`web/app.js` is a tiny hash router — add a page by appending to `ROUTES` (around line 1747):

```js
const ROUTES = [
  [/^#\/home$/, homeView],
  [/^#\/login$/, authView],
  [/^#\/register$/, authView],
  [/^#\/learn$/, learnView],
  [/^#\/train$/, trainView],
  [/^#\/session\/([^/]+)\/summary$/, summaryView],
  [/^#\/session\/([^/]+)$/, sessionView],
  [/^#\/records$/, recordsView],
  [/^#\/leaderboard$/, leaderboardView],
  [/^#\/stats$/, statsView],
  [/^#\/admin\/question\/(.+)$/, questionEditorView],
  [/^#\/admin$/, adminView]
];
```

Each view is `async (el, ...params) => { el.innerHTML = ... }` writing into `<main id="view">`.
After the innerHTML, the router calls `playViewEnter()` (page transition) and `window.scrollTo`.

`web/core.js` helpers you will reuse:

- `state` — in-memory session; `state.identity = { token, profile }` persisted in
  `localStorage['hookline.session.v1']`.
- `api(path, opts)` — fetch wrapper; injects the token header, parses JSON, throws on `error`.
- `toast(msg, kind)`, `openModal(html)`, `confirmDialog(opts)`, `emptyState(...)`,
  `loadingBlock()`, `meter(value)`, `qrSvg(text)`, `icon(name)`, `esc(text)`.

**Always pass any user-supplied or server-supplied text through `esc()`** before inserting HTML.
The UI is hand-written CSS; design tokens are CSS custom properties at the top of `styles.css`
(colors, `--radius`, `--space*`, type scale, `--site-motion`). Motion is gated by
`prefers-reduced-motion` — keep that override.

---

## 10. Run it locally (no cloud needed)

Local Node has no PATH entry for `node` on this machine; run the bundled Node via Qoder:

```bash
cd C:/Users/Siya/Documents/Qoder/2026-11-19/4b8f937a

# start the mock API + static server (in-memory DB, resets per run)
ELECTRON_RUN_AS_NODE=1 "C:/Users/Siya/AppData/Local/Programs/Qoder/Qoder.exe" dev/server.mjs
# → http://localhost:8123   (PORT=8125 ... to change)

# in a second shell: run all API checks
ELECTRON_RUN_AS_NODE=1 "C:/Users/Siya/AppData/Local/Programs/Qoder/Qoder.exe" dev/api-test.mjs
# expect: 123 checks passing

# validate the authored question bank
ELECTRON_RUN_AS_NODE=1 "C:/Users/Siya/AppData/Local/Programs/Qoder/Qoder.exe" dev/validate-bank.mjs
```

Dev-only facts: the mock admin passcode is `test-key` (dev server only — the live one is
`ADMIN_KEY` in Site settings). The mock DB is in memory: every restart starts clean. The dev
server forwards both `authorization` and `x-hookline-token`. Syntax check a file with
`--check`: `... Qoder.exe --check web/app.js`.

Notes learned the hard way:

- Use a port that is free; if you see `EADDRINUSE`, pick another `PORT=`.
- Browser testing works well with the in-app browser tools; if a tab is hidden, CSS animations
  freeze — run `document.getAnimations().forEach(a => a.finish())` to see the end state.
- The judge pack `docs/hookline-judges.html` prints to 3 A4 pages — re-check page count after
  editing it (headless Chrome `--print-to-pdf`, then count `/Count`).

---

## 11. Editing rules (read before changing anything)

1. **Never commit secrets.** `ADMIN_KEY` lives only in Site settings → Environment variables.
   No `.env` files, no keys in JS.
2. **Keep the simulation safe.** Every email/link/QR must use reserved `*.example` domains and
   never actually navigate, download or transmit. `validateQuestion` enforces this — keep it.
3. **Escape output.** Use `esc()` for anything dynamic in `innerHTML`.
4. **Auth by token only.** Read the token via `presentedToken()`; never accept a `traineeId`
   from the client as identity. Cross-account lookups must stay 404.
5. **Add API routes in three places:** handler function → `ROUTES` table (or `ADMIN` object) →
   a test in `dev/api-test.mjs`. Bump nothing else; the router does the rest.
6. **Change the DB only via `db/schema.sql`.** Add a column/table there, keep it additive, and
   update the `*_COLS` constants in `routes.mjs` if you select the new fields. The function
   backend applies the schema from this file at deploy time.
7. **Respect caps.** Public bodies: hint/abandon 1 KB, sessions 2 KB, answer 4 KB, login 4 KB,
   register/profile 8 KB, admin 64 KB. Raise `input(request, N)` deliberately if you need more.
8. **Keep `LIMIT = 1000`** unless you also change the `truncated` reporting; the DB client
   returns at most 1000 rows per select.
9. **Stay build-free.** Plain ES modules only — no bundler, no npm packages, no CDN scripts.
   This keeps the static site tiny and deployable as-is.
10. **Run `dev/api-test.mjs` after backend edits** and smoke the UI in a browser after frontend
    edits (golden path + one edge case).

---

## 12. Publishing updates (Qoder Sites)

The project root holds a generated `.Hookline.qoder.site` descriptor — do not hand-edit it.
Publish through the Sites tools in this order (a fresh schema reference is required each time):

1. `get_site` (confirm ids) → `get_database_schema` with `refresh: true` + a new `requestId`.
2. `get_operation(requestId)` until done, then re-read `get_database_schema` for the new
   `schemaRef`.
3. `prepare_site({ actionId, projectId, projectRoot, webDirectory: "web", spa: true,
   functionDirectory: "functions", databaseAccess: "read_write",
   secretNames: ["ADMIN_KEY"], schemaRef })`.
4. Poll the verification operation; if the descriptor is not `"written"`, retry `prepare_site`
   with the identical inputs.
5. `publish_site({ actionId })` → `get_operation` → `get_publish_status` until published.
6. Smoke the live URL (`/api/health`, `/api/config`, the home page) and then call
   `show_publish_confirmation({ actionId })`; report the delivery link it returns.

Only the Site settings UI can change `ADMIN_KEY` or other environment variables.

---

## 13. Handing the code to another tool or AI

Everything needed is text: HTML, CSS, plain ES modules, SQL. There is no lockfile, no build
config, no dependency tree. A useful brief for any assistant:

> This is "Hookline", a static hash-router SPA in `web/` talking to a single Deno Edge Function
> in `functions/` (`index.ts` → `routes.mjs`) backed by Postgres (`db/schema.sql`, schema `app`).
> The API base is `/functions/v1/app`; auth uses the `x-hookline-token` header. All backend logic
> lives in `functions/routes.mjs`; the question engine is `functions/training.mjs` +
> `question-bank.mjs` + `generated-bank.mjs`. No frameworks, no bundler, no npm packages.
> Do not add secrets; the admin passcode is the server env var `ADMIN_KEY`. Keep every simulated
> URL/email on reserved `*.example` domains. Escape all dynamic HTML with `esc()` from `core.js`.
> Add routes to the `ROUTES` table and cover them in `dev/api-test.mjs`. Verify changes with
> `dev/server.mjs`, `dev/api-test.mjs` (123 current checks) and `dev/validate-bank.mjs`.

Files to give an AI for a typical change:

- UI only: `web/index.html`, `web/core.js`, the relevant view (e.g. `web/app.js` section or
  `web/admin.js`), `web/styles.css`.
- Backend feature: `functions/routes.mjs`, `functions/training.mjs`, `db/schema.sql`,
  `dev/server.mjs`, `dev/api-test.mjs`.
- New scenarios: `functions/question-bank.mjs` + `functions/training.mjs` (model) and
  `dev/validate-bank.mjs`.

Keep `.Hookline.qoder.site` out of AI edits — it is generated publication data.

---

## 14. Limits, constraints and gotchas

- The live gateway strips the standard `Authorization` header; send `x-hookline-token`.
- Only one Edge Function (`app`) is deployed; all routes share it. Path prefix is optional
  (`/api/...` also works when called through the function base).
- Tokens last 30 days; revoking is per-token (logout), there is no "log out everywhere" yet.
- All reads are capped at 1000 rows; stats/export cover the most recent window and say so.
- Soft deletes mean removed trainees/sessions/questions stay in the tables with `deleted = true`.
- The leaderboard includes seeded demo people until an admin removes them (`demo` action).
- `app.attempts` is a leftover from the prototype and is unused by current code; you can drop it
  in a later schema change if you want.
- Passwords are never logged or returned; `traineeOut` and `profileOut` omit hash/salt.
- The admin console has no separate login: it asks for the passcode and sends it as `key` on each
  call. Treat that passcode like a root password.

---

## 15. Quick recipes

**Add a public route**

```js
// functions/routes.mjs
async function pingBoard() { return json({ ok: true, at: now() }); }

const ROUTES = {
  ...,
  '/api/board-ping': { GET: () => pingBoard() }
};
```

**Add a scenario** — append an object to `QUESTION_BANK` with a unique `id`, `risk`
(`phish`/`safe`), `channel` (`email`/`sms`), `difficulty` 1–3, `message`, `hint`, `reveal`, and
`parts[]` where red flags are `flag: true`; run `dev/validate-bank.mjs`. New scenarios can also be
created live through `admin questions/save` and previewed with `admin questions/preview`.

**Change session length / hint cost** — admin `settings/save`
`{ settings: { sessionLength: 12, hintPenalty: 8 } }`, or edit the row in `app.settings`.

**Reset a trainee** — admin `trainees/reset { id }` (keeps the account, clears history).

**Export analytics** — admin `export`; the rows are CSV-ready (plain array of flat objects).
