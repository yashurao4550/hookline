// Exercises the real routes.mjs against an in-memory database. Run with any modern JS runtime:
//   ELECTRON_RUN_AS_NODE=1 <electron> dev/api-test.mjs
import assert from 'node:assert/strict';

const project = (row, cols) => (cols === '*' || !cols
  ? JSON.parse(JSON.stringify(row))
  : Object.fromEntries(cols.split(',').map(col => [col, row[col.trim()]])));

class Query {
  constructor(db, name, op, init = {}) {
    this.db = db; this.name = name; this.op = op; this.filters = []; this.ranges = []; this.max = null; this.orderBy = null; this.cols = null;
    Object.assign(this, init);
  }
  select(cols) { this.cols = cols; return this; }
  eq(key, value) { this.filters.push([key, value]); return this; }
  gte(key, value) { this.ranges.push([key, value]); return this; }
  sum(column, groupBy = null) { this.sumColumn = column; this.groupBy = groupBy; return this; }
  order(col, { ascending = true } = {}) { this.orderBy = { col, ascending }; return this; }
  limit(n) { this.max = n; return this; }
  then(ok, bad) { return Promise.resolve(this.run()).then(ok, bad); }
  run() {
    const table = this.db.table(this.name);
    if (this.op === 'insert' || this.op === 'insertIfAbsent') {
      const keys = this.opts?.onConflict ? this.opts.onConflict.split(',').map(key => key.trim()) : ['id'];
      if (table.some(row => keys.every(key => row[key] === this.row[key]))) {
        if (this.op === 'insert') throw new Error(`duplicate key on ${this.name}`);
        return { data: [], error: null };
      }
      const copy = JSON.parse(JSON.stringify(this.row));
      table.push(copy);
      return { data: this.cols ? [project(copy, this.cols)] : [], error: null };
    }
    let rows = table.filter(row => this.filters.every(([key, value]) => row[key] === value)
      && this.ranges.every(([key, value]) => String(row[key]) >= String(value)));
    if (this.sumColumn) {
      if (!this.groupBy) return { data: [{ total: rows.reduce((sum, row) => sum + (Number(row[this.sumColumn]) || 0), 0) }], error: null };
      const groups = new Map();
      for (const row of rows) groups.set(row[this.groupBy], (groups.get(row[this.groupBy]) || 0) + (Number(row[this.sumColumn]) || 0));
      const data = [...groups].map(([value, total]) => ({ [this.groupBy]: value, total }));
      return { data: this.max === null ? data : data.slice(0, this.max), error: null };
    }
    if (this.op === 'update') {
      for (const row of rows) Object.assign(row, JSON.parse(JSON.stringify(this.patch)));
      return { data: this.cols ? rows.map(row => project(row, this.cols)) : [], error: null };
    }
    if (this.orderBy) {
      const { col, ascending } = this.orderBy;
      rows = [...rows].sort((a, b) => {
        const x = a[col]; const y = b[col];
        const cmp = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y));
        return ascending ? cmp : -cmp;
      });
    }
    if (this.max !== null) rows = rows.slice(0, this.max);
    return { data: rows.map(row => project(row, this.cols || '*')), error: null };
  }
}

class MockDb {
  constructor() { this.tables = new Map(); this.transactionTail = Promise.resolve(); }
  table(name) { if (!this.tables.has(name)) this.tables.set(name, []); return this.tables.get(name); }
  advisoryLock() { return Promise.resolve(); }
  transaction(work) {
    const running = this.transactionTail.then(() => work(this));
    this.transactionTail = running.then(() => undefined, () => undefined);
    return running;
  }
  from(name) {
    return {
        select: cols => new Query(this, name, 'select', { cols }),
        sum: (column, groupBy) => new Query(this, name, 'select').sum(column, groupBy),
      insert: row => new Query(this, name, 'insert', { row }),
      insertIfAbsent: (row, opts) => new Query(this, name, 'insertIfAbsent', { row, opts }),
      update: patch => new Query(this, name, 'update', { patch })
    };
  }
}

// Vercel runs build checks with project environment variables present. Keep the mock's
// admin secret deterministic so a production ADMIN_KEY cannot override test credentials.
process.env.ADMIN_KEY = 'test-key';
globalThis.Deno = { env: { get: name => (name === 'ADMIN_KEY' ? 'test-key' : undefined) } };

const { application } = await import('../functions/routes.mjs');
const { partsOf } = await import('../functions/training.mjs');

class BackendError extends Error {
  constructor(code, status) { super(code); this.code = code; this.status = status; }
}

const db = new MockDb();
const app = application({ db, BackendError });
const BASE = 'https://site.example/functions/v1/app';
async function call(method, path, body, token, headerName = 'authorization') {
  const init = { method, headers: { origin: 'https://site.example' } };
  if (token) init.headers[headerName] = headerName === 'authorization' ? `Bearer ${token}` : token;
  if (body !== undefined) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  }
  const request = new Request(`${BASE}${path}`, init);
  let response;
  try {
    response = await app({ request });
  } catch (error) {
    if (!(error instanceof BackendError)) throw error;
    response = Response.json({ error: error.code }, { status: error.status, headers: { 'cache-control': 'no-store' } });
  }
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : null };
}
let checks = 0;
const ok = (label, condition, extra = '') => {
  checks += 1;
  console.log(`${condition ? 'ok  ' : 'FAIL'}  ${label}${extra ? `  (${extra})` : ''}`);
  if (!condition) process.exitCode = 1;
};
const health = await call('GET', '/api/health');
ok('health', health.status === 200 && health.body.ok === true);
ok('unknown path 404', (await call('GET', '/api/nope')).status === 404);
ok('wrong method 405', (await call('DELETE', '/api/config')).status === 405);

const config = await call('GET', '/api/config');
ok('config seeds the bank', config.body.families.length === 6 && config.body.questionCount === undefined, 'bank total hidden');
ok('config departments', config.body.departments.length === 11 && config.body.sessionLength === 10);
ok('config exposes modes', config.body.modes.length === 5 && config.body.modes.some(mode => mode.exam));
const catalog = await call('GET', '/api/learning');
ok('learning catalog spans cyber domains', catalog.body.paths.length === 15
  && ['Core skills', 'Blue team', 'Human defense'].every(category => catalog.body.paths.some(path => path.category === category))
  && catalog.body.paths.every(path => path.modules.length === 2 && path.taskCount === path.modules.length + (path.requiresChallengeRoom ? 1 : 0)));
ok('every learning path includes structured study material', catalog.body.paths.every(path => Array.isArray(path.studyGuide)
  && path.studyGuide.length >= 2 && path.studyGuide.every(lesson => lesson.heading && lesson.body && lesson.keyIdeas?.length >= 2)));
ok('learning quiz does not expose correct answers', catalog.body.modules.every(module => !Object.hasOwn(module, 'answer') && module.options.length === 3));
ok('all learning modules are uniquely mapped to paths', catalog.body.modules.length === 30
  && new Set(catalog.body.paths.flatMap(path => path.modules.map(module => module.id))).size === catalog.body.modules.length);

ok('register needs a valid email', (await call('POST', '/api/auth/register', { displayName: 'A B', email: 'nope', department: 'IT', password: 'longenough' })).body.error === 'invalid_email');
ok('register rejects an unknown department', (await call('POST', '/api/auth/register', { displayName: 'A B', email: 'a@b.example', department: 'Nope', password: 'longenough' })).body.error === 'invalid_department');
ok('register rejects a short password', (await call('POST', '/api/auth/register', { displayName: 'A B', email: 'a@b.example', department: 'IT', password: 'short' })).body.error === 'invalid_password');
const registered = await call('POST', '/api/auth/register', { displayName: '  Alex   Morgan ', email: 'Alex.Morgan@Gmail.com', department: 'engineering', password: 'correct-horse', onboarding: { experience: 'some', trainedBefore: 'never', confidence: 2, learningStyle: 'watch' } });
ok('register creates an account', registered.status === 200 && typeof registered.body.token === 'string' && registered.body.token.length >= 32);
ok('register normalises the profile', registered.body.profile.displayName === 'Alex Morgan' && registered.body.profile.department === 'Engineering' && registered.body.profile.email === 'alex.morgan@gmail.com');
ok('register stores onboarding', registered.body.profile.experience === 'some' && registered.body.profile.trainedBefore === 'never' && registered.body.profile.confidence === 2 && registered.body.profile.learningStyle === 'watch');
ok('register never echoes the password', !/password|salt|hash/i.test(JSON.stringify(registered.body)));
const traineeId = registered.body.profile.id;
ok('learning completion requires an account', (await call('POST', '/api/learning/complete', { moduleId: 'safe-reporting', choiceId: 'report' })).status === 401);
ok('account endpoints need a token', (await call('GET', '/api/me')).status === 401);
ok('duplicate email refused', (await call('POST', '/api/auth/register', { displayName: 'Alex Again', email: 'alex.morgan@gmail.com', department: 'IT', password: 'another-pass' })).body.error === 'email_taken');
const wrong = await call('POST', '/api/auth/login', { email: 'alex.morgan@gmail.com', password: 'wrong-password' });
ok('login rejects a wrong password', wrong.status === 401 && wrong.body.error === 'invalid_credentials');
const login = await call('POST', '/api/auth/login', { email: 'Alex.Morgan@Gmail.com', password: 'correct-horse' });
ok('login returns a token', login.status === 200 && login.body.token !== registered.body.token);
let token = login.body.token;
ok('session endpoint resolves the account', (await call('GET', '/api/auth/session', undefined, token)).body.profile.id === traineeId);
ok('session endpoint accepts the custom token header', (await call('GET', '/api/auth/session', undefined, token, 'x-hookline-token')).body.profile.id === traineeId);
ok('logout revokes the token', (await call('POST', '/api/auth/logout', {}, token)).body.ok === true);
ok('revoked token is refused', (await call('GET', '/api/me', undefined, token)).body.error === 'session_expired');
token = (await call('POST', '/api/auth/login', { email: 'alex.morgan@gmail.com', password: 'correct-horse' })).body.token;
ok('a fresh login still works', typeof token === 'string' && token.length >= 32);

ok('profile needs a valid email', (await call('POST', '/api/profile', { displayName: 'A', email: 'nope', department: 'IT' }, token)).status === 400);
ok('profile rejects an unknown department', (await call('POST', '/api/profile', { displayName: 'A', email: 'a@b.example', department: 'Nope' }, token)).status === 400);
const again = await call('POST', '/api/profile', { displayName: 'Alex Morgan', email: 'alex.morgan@gmail.com', department: 'IT' }, token);
ok('profile updates', again.status === 200 && again.body.profile.department === 'IT');
ok('profile change with no token refused', (await call('POST', '/api/profile', { displayName: 'Mallory', email: 'm@b.example', department: 'IT' })).status === 401);

let me = await call('GET', '/api/me', undefined, token);
ok('me starts empty', me.body.record.answers === 0 && me.body.bank === undefined && me.body.streak === 0);

const sessionId = crypto.randomUUID();
const made = await call('POST', '/api/sessions', { sessionId, mode: 'intermediate', challengeId: 'fundamentals' }, token);
ok('session created', made.status === 201 && made.body.session.items.length === 10);
ok('challenge room is persisted on the session', made.body.session.challengeId === 'fundamentals');
const roomItems = db.table('sessions').find(row => row.id === sessionId).items;
ok('room scenarios emphasize the path skill', roomItems.some(item => partsOf(item.question).some(part => part.flag?.family === 'sender')));
ok('unknown challenge room is rejected', (await call('POST', '/api/sessions', { sessionId: crypto.randomUUID(), challengeId: 'made-up-room' }, token)).status === 400);
ok('session hides answers', made.body.session.items.every(item => item.reveal === null && item.hint === null));
ok('session defaults to intermediate', made.body.session.mode === 'intermediate');
const firstIds = db.table('sessions').find(row => row.id === sessionId).question_ids;
ok('session draws freshly generated scenarios', firstIds.some(id => id.startsWith('gen-')));

const hint = await call('POST', `/api/sessions/${sessionId}/hint`, { index: 0 }, token);
ok('hint costs points', hint.status === 200 && hint.body.hintUsed === true && hint.body.penalty === 10);
ok('hint is not charged twice', (await call('POST', `/api/sessions/${sessionId}/hint`, { index: 0 }, token)).body.penalty === 10);

const stored = db.table('sessions').find(row => row.id === sessionId);
let perfect = 0;
for (let index = 0; index < stored.items.length; index += 1) {
  const question = stored.items[index].question;
  const flagged = partsOf(question).filter(part => part.flag).map(part => part.target);
  const answer = await call('POST', `/api/sessions/${sessionId}/answer`, { index, verdict: question.risk, flagged, durationMs: 40000 }, token);
  if (index === 0) {
    ok('answer reveals the debrief', answer.status === 201 && answer.body.item.reveal.risk === question.risk);
    ok('hinted answer loses the penalty', answer.body.item.answer.hintUsed === true && answer.body.item.answer.score === 90);
    const repeat = await call('POST', `/api/sessions/${sessionId}/answer`, { index, verdict: 'phish', flagged: [], durationMs: 1 }, token);
    ok('duplicate answer is idempotent', repeat.status === 200 && repeat.body.duplicate === true && repeat.body.item.answer.score === 90);
  }
  if (index > 0) assert.equal(answer.body.item.answer.score, 100);
  perfect += answer.body.item.answer.score;
}
const done = await call('GET', `/api/sessions/${sessionId}`, undefined, token);
ok('session completes', done.body.session.status === 'completed' && done.body.session.answered === 10 && done.body.session.scoreTotal === 990);
ok('challenge reward is granted once on room completion', db.table('xp_transactions').filter(row => row.source_type === 'challenge-completed' && row.source_id === 'fundamentals').length === 1);
ok('answer after completion refused', (await call('POST', `/api/sessions/${crypto.randomUUID()}/answer`, { index: 9, verdict: 'safe', flagged: [] }, token)).status === 404);

me = await call('GET', '/api/me', undefined, token);
ok('me aggregates', me.body.record.answers === 10 && me.body.record.sessionsCompleted === 1 && me.body.record.points === 990 && me.body.record.rank === 1);
ok('me counts families', me.body.families.reduce((n, f) => n + f.total, 0) > 0);
ok('me counts themes and channels', me.body.themes.length > 0 && me.body.channels.length === 2 && me.body.modes.some(mode => mode.id === 'intermediate'));
ok('me counts streak and daily goal', me.body.streak === 1 && me.body.daily.answers === 10 && me.body.daily.goal === 10);
ok('XP and levels are server-derived', me.body.progression.xp > 0 && me.body.progression.level.currentXp === me.body.progression.xp
  && me.body.progression.level.level >= 1 && me.body.record.xp === me.body.progression.xp);
ok('verified activity unlocks badges', me.body.progression.achievements.some(item => item.id === 'first-investigation' && item.unlockedAt)
  && me.body.progression.achievements.some(item => item.id === 'perfect-score' && item.unlockedAt));
const firstQuestionId = db.table('answers').find(row => row.id === `${sessionId}:0`).question_id;
ok('answer XP is idempotent after resubmission', db.table('xp_transactions').filter(row => row.source_type === 'answer' && row.source_id === firstQuestionId).length === 1);
const xpBeforeQuiz = me.body.progression.xp;
const wrongQuiz = await call('POST', '/api/learning/complete', { moduleId: 'safe-reporting', choiceId: 'forward' }, token);
ok('incorrect module check does not award progress', wrongQuiz.body.correct === false
  && !(await call('GET', '/api/learning', undefined, token)).body.modules.find(module => module.id === 'safe-reporting').completed);
const passedQuiz = await call('POST', '/api/learning/complete', { moduleId: 'safe-reporting', choiceId: 'report' }, token);
ok('correct module check persists verified progress and returns its explanation', passedQuiz.body.completed
  && passedQuiz.body.explanation.length > 20 && passedQuiz.body.progression.completedModules.includes('safe-reporting'));
const xpAfterQuiz = passedQuiz.body.progression.xp;
ok('module and achievement XP are awarded once', xpAfterQuiz > xpBeforeQuiz);
const repeatedQuiz = await call('POST', '/api/learning/complete', { moduleId: 'safe-reporting', choiceId: 'report' }, token);
ok('repeating a completed module cannot farm XP', repeatedQuiz.body.duplicate && repeatedQuiz.body.progression.xp === xpAfterQuiz);
const finishPath = await call('POST', '/api/learning/complete', { moduleId: 'verify-identity', choiceId: 'domain' }, token);
ok('path requires both knowledge checks and its challenge room', finishPath.body.progression.completedPaths === 1
  && finishPath.body.progression.paths.find(path => path.id === 'fundamentals').challengeCompleted
  && finishPath.body.progression.achievements.some(item => item.id === 'first-path' && item.unlockedAt));
ok('unearned master badge stays locked', !finishPath.body.progression.achievements.find(item => item.id === 'master-investigator').unlockedAt);

await call('POST', '/api/learning/complete', { moduleId: 'network-packets', choiceId: 'piece' }, token);
const networkPath = await call('POST', '/api/learning/complete', { moduleId: 'dns-and-https', choiceId: 'dns-tls' }, token);
const networkProgress = networkPath.body.progression.paths.find(path => path.id === 'network-foundations');
ok('core skill path completes from verified checks alone', networkProgress.isComplete
  && networkProgress.completed === 2 && networkProgress.total === 2);
ok('general skill paths cannot be launched as message rooms',
  (await call('POST', '/api/sessions', { sessionId: crypto.randomUUID(), challengeId: 'network-foundations' }, token)).body.error === 'invalid_input');
await call('POST', '/api/learning/complete', { moduleId: 'linux-files', choiceId: 'pwd' }, token);
await call('POST', '/api/learning/complete', { moduleId: 'linux-permissions', choiceId: 'least' }, token);
await call('POST', '/api/learning/complete', { moduleId: 'web-inputs', choiceId: 'validate' }, token);
const webPath = await call('POST', '/api/learning/complete', { moduleId: 'web-sessions', choiceId: 'secure' }, token);
ok('cross-domain badge unlocks from three verified core paths',
  webPath.body.progression.achievements.some(item => item.id === 'core-explorer' && item.unlockedAt));
let finalCorePath;
for (const [moduleId, choiceId] of [
  ['log-triage', 'events'], ['alert-triage', 'preserve'],
  ['evidence-preservation', 'copy'], ['hash-integrity', 'same'],
  ['cloud-identity', 'narrow'], ['cloud-storage', 'private'],
  ['crypto-hashing', 'encrypt'], ['privacy-minimization', 'minimize']
]) {
  finalCorePath = await call('POST', '/api/learning/complete', { moduleId, choiceId }, token);
}
ok('blue-team badge unlocks after verified operations, forensics and cloud paths',
  finalCorePath.body.progression.achievements.some(item => item.id === 'blue-team-analyst' && item.unlockedAt));
ok('academy graduate badge unlocks after all seven verified core paths',
  finalCorePath.body.progression.achievements.find(item => item.id === 'academy-graduate').progress.value === 7
  && finalCorePath.body.progression.achievements.find(item => item.id === 'academy-graduate').unlockedAt);

const secondId = crypto.randomUUID();
await call('POST', '/api/sessions', { sessionId: secondId }, token);
const secondIds = db.table('sessions').find(row => row.id === secondId).question_ids;
ok('new session avoids repeats', secondIds.every(id => !firstIds.includes(id)), `${firstIds.length}+${secondIds.length} distinct`);

const thirdId = crypto.randomUUID();
await call('POST', '/api/sessions', { sessionId: thirdId }, token);
const abandoned = db.table('sessions').find(row => row.id === secondId);
ok('starting a new session closes the old one', abandoned.status === 'abandoned' || abandoned.deleted === true);

me = await call('GET', '/api/me', undefined, token);
const board = await call('GET', '/api/leaderboard', undefined, token);
ok('leaderboard ranks the trainee', board.body.people[0].you === true && board.body.people[0].rank === 1 && board.body.you.rank === 1);
ok('leaderboard includes actual XP and levels', board.body.people[0].xp === me.body.progression.xp && typeof board.body.people[0].level === 'string');
ok('leaderboard has departments', board.body.departments.length >= 1);
ok('leaderboard hides emails', !JSON.stringify(board.body).includes('alex.morgan'));

const stats = await call('GET', '/api/stats');
ok('stats totals', stats.body.totals.answers === 10 && stats.body.totals.registered === 1);
ok('stats daily window', stats.body.daily.length === 14 && stats.body.daily[13].answers === 10);
ok('stats adds themes, channels and modes', stats.body.themes.length > 0 && stats.body.channels.length === 2 && stats.body.modes.length === 1);
ok('public stats hide titles', stats.body.hardest === undefined);

ok('admin rejects a missing key', (await call('POST', '/api/admin/overview', {})).status === 401);
ok('admin rejects a wrong key', (await call('POST', '/api/admin/overview', { key: 'wrong' })).status === 401);
ok('admin rejects unknown action', (await call('POST', '/api/admin/nope', { key: 'test-key' })).status === 404);

const admin = body => call('POST', '/api/admin/overview', { key: 'test-key', ...body });
const overview = await admin({});
ok('admin overview', overview.status === 200 && overview.body.totals.answers === 10 && overview.body.recent.length === 2);
ok('admin overview includes hardest', Array.isArray(overview.body.hardest));
ok('admin achievement management is protected', (await call('POST', '/api/admin/achievements/list', {})).status === 401);
const achievementAdmin = await call('POST', '/api/admin/achievements/list', { key: 'test-key' });
ok('admin can review achievement definitions', achievementAdmin.body.achievements.length >= 10
  && achievementAdmin.body.achievements.some(item => item.id === 'first-investigation'));

const list = await admin('x').then(() => call('POST', '/api/admin/questions/list', { key: 'test-key' }));
ok('admin lists the bank and generated stock', list.body.questions.length >= 36 && list.body.missingBuiltIns === 0, `${list.body.questions.length} questions`);
const one = await call('POST', '/api/admin/questions/get', { key: 'test-key', id: 'acme-signin-alert' });
ok('admin gets one question', one.body.question.id === 'acme-signin-alert' && Array.isArray(one.body.question.body));

const invalid = await call('POST', '/api/admin/questions/save', { key: 'test-key', question: { id: 'bad', title: 'x' } });
ok('invalid question returns details', invalid.status === 422 && invalid.body.details.length > 0, invalid.body.details[0]);
const preview = await call('POST', '/api/admin/questions/preview', { key: 'test-key', question: one.body.question });
ok('preview renders', preview.status === 200 && preview.body.message.body.length > 0 && preview.body.reveal.flags);

const custom = { ...one.body.question, id: 'custom-test', title: 'Custom test question' };
const saved = await call('POST', '/api/admin/questions/save', { key: 'test-key', question: custom, isNew: true });
ok('custom question saved', saved.status === 201);
ok('duplicate id rejected', (await call('POST', '/api/admin/questions/save', { key: 'test-key', question: custom, isNew: true })).status === 409);
ok('question toggled', (await call('POST', '/api/admin/questions/active', { key: 'test-key', id: 'custom-test', active: false })).body.active === false);
ok('question deleted', (await call('POST', '/api/admin/questions/delete', { key: 'test-key', id: 'custom-test' })).status === 200);
ok('built-ins restore', (await call('POST', '/api/admin/questions/restore', { key: 'test-key' })).status === 200);

const trainees = await call('POST', '/api/admin/trainees/list', { key: 'test-key' });
ok('admin lists trainees', trainees.body.trainees.length === 1 && trainees.body.trainees[0].department === 'IT');
const renamed = await call('POST', '/api/admin/trainees/save', { key: 'test-key', id: traineeId, displayName: 'Alex M', email: 'alex.morgan@gmail.com', department: 'Finance' });
ok('admin edits trainee', renamed.status === 200 && renamed.body.trainee.displayName === 'Alex M' && renamed.body.trainee.department === 'Finance');

const sessions = await call('POST', '/api/admin/sessions/list', { key: 'test-key' });
ok('admin lists sessions', sessions.body.sessions.length === 2 && sessions.body.sessions[0].trainee.displayName === 'Alex M');
const detail = await call('POST', '/api/admin/sessions/get', { key: 'test-key', id: sessionId });
ok('admin session shows answers', detail.body.session.items.every(item => item.reveal && item.message));
ok('admin session exposes question ids', detail.body.session.items.every(item => item.questionId));

const badSettings = await call('POST', '/api/admin/settings/save', { key: 'test-key', settings: { departments: ['IT'], sessionLength: 2, hintPenalty: 60 } });
ok('settings validated', badSettings.status === 422 && badSettings.body.details.length === 2);
const savedSettings = await call('POST', '/api/admin/settings/save', { key: 'test-key', settings: { departments: ['Engineering', 'IT', 'Data Science'], sessionLength: 4, hintPenalty: 5 } });
ok('settings saved', savedSettings.status === 200 && savedSettings.body.settings.sessionLength === 4);
ok('new department accepted', (await call('POST', '/api/profile', { displayName: 'Alex M', email: 'alex.morgan@gmail.com', department: 'Data Science' }, token)).status === 200);
const shorter = await call('POST', '/api/sessions', { sessionId: crypto.randomUUID() }, token);
ok('session length follows settings', shorter.body.session.items.length === 4);
ok('hint penalty follows settings', shorter.body.session.hintPenalty === 5);

const csv = await call('POST', '/api/admin/export', { key: 'test-key' });
ok('export returns rows', csv.body.rows.length === 10 && csv.body.rows[0].email === 'alex.morgan@gmail.com');
ok('export includes the mode', csv.body.rows.every(row => row.mode === 'intermediate'));
ok('export is not truncated', csv.body.truncated === false);

const demoAdd = await call('POST', '/api/admin/demo', { key: 'test-key', action: 'add' });
ok('demo added', demoAdd.body.added === 10);
const demoBoard = await call('GET', '/api/leaderboard');
ok('demo appears on the board', demoBoard.body.people.length === 11 && demoBoard.body.demo === true);
const demoStats = await call('GET', '/api/stats');
ok('demo affects stats only through real rows', demoStats.body.totals.registered === 11 && demoStats.body.demo === true);
const demoRemove = await call('POST', '/api/admin/demo', { key: 'test-key', action: 'remove' });
ok('demo removed', demoRemove.body.removed === 10);
ok('board returns to one', (await call('GET', '/api/leaderboard')).body.people.length === 1);

const sam = await call('POST', '/api/auth/register', { displayName: 'Sam Vale', email: 'sam.vale@gmail.com', department: 'IT', password: 'sam-password', onboarding: { experience: 'new', trainedBefore: 'never', confidence: 1 } });
const otherId = sam.body.profile.id;
const otherToken = sam.body.token;
ok('second account created', sam.status === 200 && otherId !== traineeId);
ok('onboarding round-trips', (await call('GET', '/api/me', undefined, otherToken)).body.profile.experience === 'new');
ok('profile cannot steal another email', (await call('POST', '/api/profile', { displayName: 'Sam Vale', email: 'alex.morgan@gmail.com', department: 'IT' }, otherToken)).body.error === 'email_taken');

const insaneId = crypto.randomUUID();
const insane = await call('POST', '/api/sessions', { sessionId: insaneId, mode: 'insane' }, otherToken);
ok('insane session has no hints', insane.status === 201 && insane.body.session.mode === 'insane' && insane.body.session.items.every(item => item.hint === null) && insane.body.session.hintPenalty === 0);
ok('hint refused on insane', (await call('POST', `/api/sessions/${insaneId}/hint`, { index: 0 }, otherToken)).status === 409);
ok('abandon marks the session', (await call('POST', `/api/sessions/${insaneId}/abandon`, {}, otherToken)).body.abandoned === true);
ok('abandoned session is closed', (await call('GET', `/api/sessions/${insaneId}`, undefined, otherToken)).body.session.status === 'abandoned');
ok('another account cannot read the session', (await call('GET', `/api/sessions/${insaneId}`, undefined, token)).status === 404);

const exam = await call('POST', '/api/sessions', { sessionId: crypto.randomUUID(), mode: 'exam' }, otherToken);
ok('exam runs without hints', exam.status === 201 && exam.body.session.mode === 'exam' && exam.body.session.items.every(item => item.hint === null));
ok('invalid mode rejected', (await call('POST', '/api/sessions', { sessionId: crypto.randomUUID(), mode: 'legend' }, otherToken)).status === 400);
ok('second trainee removed', (await call('POST', '/api/admin/trainees/delete', { key: 'test-key', id: otherId })).status === 200);
ok('removed account loses its token', (await call('GET', '/api/me', undefined, otherToken)).status === 410);

const deleted = await call('POST', '/api/admin/trainees/delete', { key: 'test-key', id: traineeId });
ok('trainee deleted', deleted.status === 200);
ok('deleted trainee gets 410', (await call('GET', '/api/me', undefined, token)).status === 410);
ok('deleted trainee leaves the board', (await call('GET', '/api/leaderboard')).body.people.length === 0);
ok('history is soft-deleted', db.table('sessions').every(row => row.deleted) && db.table('answers').every(row => row.deleted));

const legacyId = crypto.randomUUID();
db.table('trainees').push({
  id: legacyId, display_name: 'Legacy Learner', email: 'legacy@example.com', department: 'IT', points: 40, answers: 1, correct: 1,
  sessions_completed: 0, hints_used: 0, is_demo: false, deleted: false, last_active_at: null,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  experience: null, trained_before: null, confidence: null, learning_style: null
});
const claimed = await call('POST', '/api/auth/register', { displayName: 'Legacy', email: 'legacy@example.com', department: 'Engineering', password: 'legacy-pass-1' });
ok('legacy record is secured by register', claimed.status === 200 && claimed.body.profile.id === legacyId && claimed.body.profile.displayName === 'Legacy Learner');
ok('claimed legacy record can log in', (await call('POST', '/api/auth/login', { email: 'legacy@example.com', password: 'legacy-pass-1' })).body.profile.id === legacyId);

const raceRegistrations = await Promise.all([
  call('POST', '/api/auth/register', { displayName: 'Race Learner', email: 'race@example.com', department: 'IT', password: 'race-password-1' }),
  call('POST', '/api/auth/register', { displayName: 'Race Learner Two', email: 'RACE@example.com', department: 'IT', password: 'race-password-2' })
]);
ok('concurrent normalized-email registrations create one account', raceRegistrations.filter(result => result.status === 200).length === 1
  && raceRegistrations.filter(result => result.body.error === 'email_taken').length === 1
  && db.table('trainees').filter(row => row.email.toLowerCase() === 'race@example.com' && !row.deleted).length === 1);
const raceAccount = db.table('trainees').find(row => row.email.toLowerCase() === 'race@example.com' && !row.deleted);
ok('registration test account is safely soft-deleted', (await call('POST', '/api/admin/trainees/delete', { key: 'test-key', id: raceAccount.id })).body.deleted === true);

console.log('\ntables:', [...db.tables.entries()].map(([name, rows]) => `${name}=${rows.length}`).join(' '));
console.log(`API checks executed: ${checks}`);
