import { QUESTION_BANK, BANK_VERSION } from './question-bank.mjs';
import { generateQuestions } from './generated-bank.mjs';
import {
  ACHIEVEMENTS, BLUE_TEAM_PATH_IDS, CORE_SKILL_PATH_IDS, LEARNING_MODULES,
  LEARNING_PATHS, LEGACY_PATH_IDS, LEVELS, levelFor
} from './learning-catalog.mjs';
import {
  FAMILIES, DEFAULT_CONFIG, validateQuestion, renderQuestion, makeScope, scoreAnswer, publicMessage,
  revealOf, partsOf, pickQuestions, validateSettings, normalizeConfig, random,
  MODES, modeById, modePool, modeHintPenalty, validateOnboarding
} from './training.mjs';

const LIMIT = 1000;
const TRAINEE_COLS = 'id,display_name,email,department,points,answers,correct,sessions_completed,hints_used,is_demo,deleted,created_at,last_active_at,experience,trained_before,confidence,learning_style';
const SESSION_COLS = 'id,trainee_id,status,items,hints,total,answered,correct_count,score_total,hints_used,hint_penalty,mode,challenge_id,deleted,created_at,completed_at';
const SESSION_LIST_COLS = 'id,trainee_id,status,total,answered,correct_count,score_total,hints_used,mode,challenge_id,created_at,completed_at';
const ANSWER_COLS = 'id,session_id,item_index,question_id,risk,verdict,correct,score,hint_used,indicators_total,indicators_found,false_flags,flagged,results,duration_ms,created_at';
const DEMO_PEOPLE = [
  ['Maya Chen', 'Engineering'], ['Arjun Patel', 'Finance'], ['Sofia Rossi', 'Marketing'], ['Liam O’Connor', 'Sales'],
  ['Amara Okafor', 'HR'], ['Kenji Watanabe', 'IT'], ['Lucía Fernández', 'Operations'], ['Noah Schmidt', 'Customer Support'],
  ['Zara Ahmed', 'Legal'], ['Ethan Brooks', 'Leadership']
];

const json = (data, status = 200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

// index.ts injects the platform database client; this module never sees credentials.
export function application({ db, BackendError, rng = random }) {
  const isUuid = value => typeof value === 'string'
    && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value);
  const fail = (code, status) => { throw new BackendError(code, status); };
  const sensitiveAttempts = new Map();
  const rows = result => {
    if (result.error) fail(result.error.code || 'database_error', result.error.status || 503);
    return Array.isArray(result.data) ? result.data : [];
  };
  const all = queries => Promise.all(queries).then(results => results.map(rows));
  const now = () => new Date().toISOString();

  function requestAddress(request) {
    return request.headers.get('x-real-ip')
      || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || 'unknown';
  }

  function rateLimit(request, action, limit, windowMs) {
    const key = `${action}:${requestAddress(request)}`;
    const stamp = Date.now();
    let entry = sensitiveAttempts.get(key);
    if (!entry || stamp - entry.startedAt >= windowMs) {
      entry = { startedAt: stamp, count: 0 };
      sensitiveAttempts.set(key, entry);
    }
    if (entry.count >= limit) fail('rate_limited', 429);
    entry.count += 1;
    if (sensitiveAttempts.size > 2000) {
      for (const [entryKey, item] of sensitiveAttempts) if (stamp - item.startedAt >= windowMs) sensitiveAttempts.delete(entryKey);
    }
  }

  async function input(request, maxBytes) {
    if (!request.headers.get('content-type')?.startsWith('application/json')) fail('invalid_input', 400);
    const reader = request.body?.getReader();
    if (!reader) fail('invalid_input', 400);
    let size = 0;
    const chunks = [];
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxBytes) {
          await reader.cancel();
          fail('payload_too_large', 413);
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.length;
    }
    let body;
    try {
      body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
      fail('invalid_input', 400);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) fail('invalid_input', 400);
    return body;
  }

  function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string') return false;
    let diff = a.length ^ b.length;
    const size = Math.max(a.length, b.length);
    for (let i = 0; i < size; i += 1) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
    return diff === 0;
  }

  function cleanName(value) {
    if (typeof value !== 'string') fail('invalid_name', 400);
    const name = value.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name || name.length > 40) fail('invalid_name', 400);
    return name;
  }

  function cleanEmail(value) {
    if (typeof value !== 'string') fail('invalid_email', 400);
    const email = value.trim().toLowerCase();
    if (email.length > 120 || !/^[^\s@<>"',;()]+@[^\s@<>"',;()]+\.[a-z]{2,}$/.test(email)) fail('invalid_email', 400);
    return email;
  }

  function cleanDepartment(value, config, current) {
    if (typeof value !== 'string') fail('invalid_department', 400);
    const wanted = value.trim().toLowerCase();
    const match = config.departments.find(name => name.toLowerCase() === wanted);
    if (match) return match;
    if (current && current.toLowerCase() === wanted) return current;
    fail('invalid_department', 400);
  }

  // ---------- configuration and built-in questions ----------

  async function loadConfig(database = db) {
    const found = rows(await database.from('settings').select('id,config').eq('id', 'config').limit(1))[0];
    if (found) return normalizeConfig(found.config);
    const stamp = now();
    rows(await database.from('settings').insertIfAbsent({ id: 'config', config: DEFAULT_CONFIG, updated_at: stamp }, { onConflict: 'id' }).select('id'));
    return normalizeConfig(DEFAULT_CONFIG);
  }

  async function saveConfig(config) {
    rows(await db.from('settings').update({ config, updated_at: now() }).eq('id', 'config').select('id'));
  }

  function questionRow(question, { builtIn, active = true }) {
    const stamp = now();
    return {
      id: question.id, title: question.title, theme: question.theme, risk: question.risk, channel: question.channel,
      difficulty: question.difficulty, content: question, active, built_in: builtIn, deleted: false, created_at: stamp, updated_at: stamp
    };
  }

  let bankReady = 0;
  async function ensureBank() {
    const config = await loadConfig();
    if (bankReady >= BANK_VERSION || config.bankVersion >= BANK_VERSION) {
      bankReady = BANK_VERSION;
      return config;
    }
    const valid = QUESTION_BANK.map(raw => validateQuestion(raw).question).filter(Boolean);
    for (let i = 0; i < valid.length; i += 6) {
      await Promise.all(valid.slice(i, i + 6).map(async question => rows(await db.from('questions')
        .insertIfAbsent(questionRow(question, { builtIn: true }), { onConflict: 'id' }).select('id'))));
    }
    const next = { ...config, bankVersion: BANK_VERSION, sessionLength: Math.max(config.sessionLength, 10) };
    await saveConfig(next);
    bankReady = BANK_VERSION;
    return next;
  }

  async function activeQuestions() {
    return rows(await db.from('questions').select('id,risk,content').eq('deleted', false).eq('active', true).limit(LIMIT));
  }

  // Keeps a stock of freshly built, unseen scenarios so every session can be new.
  async function topUpGenerated(pool, history, need) {
    const unseen = pool.filter(question => question.id.startsWith('gen-') && !history.has(question.id)).length;
    if (unseen >= need) return pool;
    const wanted = Math.max(24, need * 3);
    const valid = generateQuestions({ rng, count: wanted })
      .map(raw => validateQuestion(raw).question)
      .filter(Boolean);
    if (!valid.length) return pool;
    for (let i = 0; i < valid.length; i += 8) {
      await Promise.all(valid.slice(i, i + 8).map(async question => rows(await db.from('questions')
        .insertIfAbsent(questionRow(question, { builtIn: false }), { onConflict: 'id' }).select('id'))));
    }
    return pool.concat(valid.map(question => ({ id: question.id, risk: question.risk, content: question, difficulty: question.difficulty })));
  }

  // ---------- trainees ----------

  async function getTrainee(id, { allowMissing = false } = {}) {
    if (!isUuid(id)) fail('invalid_trainee', 400);
    const found = rows(await db.from('trainees').select(TRAINEE_COLS).eq('id', id).limit(1))[0];
    if (!found) {
      if (allowMissing) return null;
      fail('trainee_not_found', 404);
    }
    if (found.deleted) fail('trainee_removed', 410);
    return found;
  }

  const profileOut = row => ({
    displayName: row.display_name, email: row.email, department: row.department, createdAt: row.created_at,
    experience: row.experience || null, trainedBefore: row.trained_before || null, confidence: Number(row.confidence) || 0,
    learningStyle: row.learning_style || null
  });
  const accuracyOf = row => (row.answers ? row.correct / row.answers : 0);
  const compareTrainees = (a, b) => b.points - a.points || accuracyOf(b) - accuracyOf(a) || b.answers - a.answers
    || String(a.created_at).localeCompare(String(b.created_at));

  // ---------- accounts ----------

  const TOKEN_DAYS = 30;
  const PBKDF2_ITERATIONS = 180000;
  const DUMMY_SALT = 'AAAAAAAAAAAAAAAAAAAAAA==';
  const TOKEN_RE = /^[A-Za-z0-9_-]{32,120}$/;
  const encoder = new TextEncoder();
  const b64 = bytes => btoa(String.fromCharCode(...bytes));
  const unb64 = value => Uint8Array.from(atob(value), ch => ch.charCodeAt(0));

  async function passwordHash(password, salt, iterations) {
    const key = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(salt), iterations, hash: 'SHA-256' }, key, 256);
    return b64(new Uint8Array(bits));
  }

  async function makePassword(password) {
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    return {
      password_hash: await passwordHash(password, salt, PBKDF2_ITERATIONS),
      password_salt: salt,
      password_iterations: PBKDF2_ITERATIONS
    };
  }

  async function sha256(value) {
    const digest = await crypto.subtle.digest('SHA-256', encoder.encode(value));
    return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function issueToken(traineeId, database = db) {
    const token = b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    rows(await database.from('auth_tokens').insertIfAbsent({
      token_hash: await sha256(token), trainee_id: traineeId, created_at: now(),
      expires_at: new Date(Date.now() + TOKEN_DAYS * 864e5).toISOString(), revoked: false
    }, { onConflict: 'token_hash' }).select('token_hash'));
    return token;
  }

  function presentedToken(request, url) {
    const header = (request.headers.get('authorization') || '').trim();
    const bearer = header.match(/^Bearer\s+([A-Za-z0-9_-]+)$/i);
    if (bearer && TOKEN_RE.test(bearer[1])) return bearer[1];
    const custom = (request.headers.get('x-hookline-token') || '').trim();
    if (TOKEN_RE.test(custom)) return custom;
    const query = url?.searchParams?.get('token');
    return query && TOKEN_RE.test(query) ? query : '';
  }

  async function actorFor(request, url) {
    const token = presentedToken(request, url);
    if (!token) fail('auth_required', 401);
    const found = rows(await db.from('auth_tokens').select('token_hash,trainee_id,expires_at,revoked')
      .eq('token_hash', await sha256(token)).limit(1))[0];
    if (!found || found.revoked || new Date(found.expires_at).getTime() <= Date.now()) fail('session_expired', 401);
    return getTrainee(found.trainee_id);
  }

  function cleanPassword(value) {
    const password = typeof value === 'string' ? value.normalize('NFKC') : '';
    if (password.length < 8 || password.length > 128) fail('invalid_password', 400);
    return password;
  }

  const accountJson = (trainee, token) => json({
    token,
    profile: { id: trainee.id, ...profileOut(trainee) }
  });

  async function register(request) {
    rateLimit(request, 'register', 20, 15 * 60 * 1000);
    const body = await input(request, 8192);
    const config = await loadConfig();
    const displayName = cleanName(body.displayName);
    const email = cleanEmail(body.email);
    const department = cleanDepartment(body.department, config);
    const password = cleanPassword(body.password);
    const onboarding = validateOnboarding(body.onboarding);
    const create = async database => {
      // Prevent concurrent registrations from creating duplicate active accounts when a legacy
      // installation has no unique email index yet. The normalized index is installed when safe.
      await database.advisoryLock?.(`hookline:trainee-email:${email}`);
      const duplicate = rows(await database.from('trainees').select(`${TRAINEE_COLS},password_hash,is_demo`)
        .eq('email', email).eq('deleted', false).limit(1))[0];
      if (duplicate?.password_hash || duplicate?.is_demo) fail('email_taken', 409);
      if (duplicate) {
        // Records created before accounts existed are secured by the first registration for their email.
        rows(await database.from('trainees').update({ ...(await makePassword(password)), updated_at: now() }).eq('id', duplicate.id).select('id'));
        return accountJson(duplicate, await issueToken(duplicate.id, database));
      }
      const id = crypto.randomUUID();
      const stamp = now();
      const trainee = {
        id, display_name: displayName, email, department, points: 0, answers: 0, correct: 0, sessions_completed: 0, hints_used: 0,
        is_demo: false, deleted: false, created_at: stamp, updated_at: stamp, last_active_at: null,
        experience: onboarding?.experience || null, trained_before: onboarding?.trainedBefore || null,
        confidence: onboarding?.confidence ?? null, learning_style: onboarding?.learningStyle || null,
        ...(await makePassword(password))
      };
      const inserted = rows(await database.from('trainees').insertIfAbsent(trainee, { onConflict: 'id' }).select(TRAINEE_COLS))[0];
      if (!inserted) fail('email_taken', 409);
      return accountJson(inserted, await issueToken(id, database));
    };
    try {
      return await (db.transaction ? db.transaction(create) : create(db));
    } catch (error) {
      if (error?.code === 'email_taken') throw error;
      if (error?.code === '23505') fail('email_taken', 409);
      throw error;
    }
  }

  async function login(request) {
    const body = await input(request, 4096);
    const email = cleanEmail(body.email);
    rateLimit(request, `login:${email}`, 10, 15 * 60 * 1000);
    const password = typeof body.password === 'string' ? body.password.normalize('NFKC').slice(0, 200) : '';
    const accounts = rows(await db.from('trainees').select(`${TRAINEE_COLS},password_hash,password_salt,password_iterations`)
      .eq('email', email).eq('deleted', false).limit(50));
    const account = accounts.find(row => row.password_hash && row.password_salt);
    const salt = account?.password_salt || DUMMY_SALT;
    const iterations = Number(account?.password_iterations) || PBKDF2_ITERATIONS;
    const hash = await passwordHash(password, salt, iterations);
    if (!account || !password || !safeEqual(hash, account.password_hash)) {
      await sleep(350);
      fail('invalid_credentials', 401);
    }
    sensitiveAttempts.delete(`login:${email}:${requestAddress(request)}`);
    return accountJson(account, await issueToken(account.id));
  }

  async function logout(request) {
    const body = await input(request, 1024);
    const token = typeof body.token === 'string' ? body.token : presentedToken(request);
    if (token && TOKEN_RE.test(token)) {
      rows(await db.from('auth_tokens').update({ revoked: true }).eq('token_hash', await sha256(token)).select('token_hash'));
    }
    return json({ ok: true });
  }

  async function accountSession(request, url) {
    const trainee = await actorFor(request, url);
    return json({ profile: { id: trainee.id, ...profileOut(trainee) } });
  }

  async function refreshTrainee(traineeId, { active = false } = {}) {
    const [answers, sessions] = await all([
      db.from('answers').select('score,correct,hint_used').eq('trainee_id', traineeId).eq('deleted', false).limit(LIMIT),
      db.from('sessions').select('id').eq('trainee_id', traineeId).eq('status', 'completed').eq('deleted', false).limit(LIMIT)
    ]);
    const stats = {
      points: answers.reduce((sum, row) => sum + (Number(row.score) || 0), 0),
      answers: answers.length,
      correct: answers.filter(row => row.correct).length,
      hints_used: answers.filter(row => row.hint_used).length,
      sessions_completed: sessions.length,
      updated_at: now()
    };
    if (active) stats.last_active_at = stats.updated_at;
    rows(await db.from('trainees').update(stats).eq('id', traineeId).select('id'));
    return stats;
  }

  async function saveProfile(request) {
    const body = await input(request, 8192);
    const config = await loadConfig();
    const existing = await actorFor(request);
    const displayName = cleanName(body.displayName);
    const email = cleanEmail(body.email);
    const department = cleanDepartment(body.department, config, existing.department);
    const onboarding = validateOnboarding(body.onboarding);
    const experience = onboarding?.experience || existing.experience || null;
    const trainedBefore = onboarding?.trainedBefore || existing.trained_before || null;
    const confidence = onboarding?.confidence ?? (Number(existing.confidence) || null);
    const learningStyle = onboarding?.learningStyle || existing.learning_style || null;
    const stamp = now();
    return transact(async database => {
      await database.advisoryLock?.(`hookline:trainee-email:${email}`);
      const clash = rows(await database.from('trainees').select('id').eq('email', email).eq('deleted', false).limit(50))
        .find(row => row.id !== existing.id);
      if (clash) fail('email_taken', 409);
      rows(await database.from('trainees').update({
        display_name: displayName, email, department, experience, trained_before: trainedBefore, confidence, learning_style: learningStyle, updated_at: stamp
      }).eq('id', existing.id).select('id'));
      return json({ profile: { id: existing.id, ...profileOut({ ...existing, display_name: displayName, email, department, experience, trained_before: trainedBefore, confidence, learning_style: learningStyle }) } });
    });
  }

  // ---------- sessions ----------

  const sessionSummary = row => ({
    id: row.id, status: row.status, mode: row.mode || 'intermediate', total: row.total, answered: row.answered, correctCount: row.correct_count,
    scoreTotal: row.score_total, avgScore: row.answered ? Math.round(row.score_total / row.answered) : 0,
    hintsUsed: row.hints_used, challengeId: row.challenge_id || null, createdAt: row.created_at, completedAt: row.completed_at || null
  });

  function answerOut(row) {
    const results = Array.isArray(row.results) ? row.results : [];
    const flagged = Array.isArray(row.flagged) ? row.flagged : [];
    return {
      verdict: row.verdict, correct: row.correct, score: row.score, hintUsed: row.hint_used, flagged,
      falseFlags: flagged.filter(target => !results.some(result => result.target === target)),
      indicatorsTotal: row.indicators_total, indicatorsFound: row.indicators_found, results,
      durationMs: row.duration_ms, createdAt: row.created_at
    };
  }

  function itemView(session, index, answerRow, { admin = false } = {}) {
    const item = session.items[index];
    const hintUsed = (Array.isArray(session.hints) ? session.hints : []).includes(index);
    const hintAllowed = modeById(session.mode).hints;
    return {
      index,
      questionId: admin ? item.questionId : undefined,
      message: publicMessage(item.question),
      hintUsed,
      hint: hintAllowed && (hintUsed || answerRow || admin) ? item.question.hint : null,
      answer: answerRow ? answerOut(answerRow) : null,
      reveal: answerRow || admin ? revealOf(item.question) : null
    };
  }

  function sessionView(session, answerRows, options) {
    const byIndex = new Map(answerRows.map(row => [row.item_index, row]));
    return {
      ...sessionSummary(session),
      hintPenalty: session.hint_penalty,
      items: (session.items || []).map((_, index) => itemView(session, index, byIndex.get(index), options))
    };
  }

  async function loadSession(id, traineeId) {
    if (!isUuid(id)) fail('session_not_found', 404);
    const row = rows(await db.from('sessions').select(SESSION_COLS).eq('id', id).limit(1))[0];
    if (!row || row.deleted || (traineeId && row.trainee_id !== traineeId)) fail('session_not_found', 404);
    return row;
  }

  const sessionAnswers = async sessionId => rows(await db.from('answers').select(ANSWER_COLS).eq('session_id', sessionId).eq('deleted', false).limit(50));

  async function closeOtherSessions(traineeId, keepId) {
    const open = rows(await db.from('sessions').select('id,answered').eq('trainee_id', traineeId).eq('status', 'in_progress').eq('deleted', false).limit(20));
    for (const session of open) {
      if (session.id === keepId) continue;
      const change = session.answered ? { status: 'abandoned', updated_at: now() } : { status: 'abandoned', deleted: true, updated_at: now() };
      rows(await db.from('sessions').update(change).eq('id', session.id).select('id'));
    }
  }

  function historyOf(answerRows) {
    const history = new Map();
    for (const row of answerRows) {
      const entry = history.get(row.question_id) || { count: 0, last: '' };
      entry.count += 1;
      if (String(row.created_at) > entry.last) entry.last = String(row.created_at);
      history.set(row.question_id, entry);
    }
    return history;
  }

  function buildItems(chosen, name) {
    return chosen.map(question => ({
      questionId: question.id,
      question: renderQuestion(question.content, makeScope(question.content.vars, { name, rng }))
    }));
  }

  async function createSession(request) {
    const body = await input(request, 2048);
    if (!isUuid(body.sessionId)) fail('invalid_input', 400);
    const challenge = body.challengeId === undefined ? null : LEARNING_PATHS.find(entry => entry.id === body.challengeId && entry.requiresChallengeRoom);
    if (body.challengeId !== undefined && !challenge) fail('invalid_input', 400);
    const modeId = body.mode === undefined ? (challenge?.mode || 'intermediate') : body.mode;
    const mode = MODES.find(entry => entry.id === modeId);
    if (!mode) fail('invalid_mode', 400);
    const trainee = await actorFor(request);
    const config = await ensureBank();
    const existing = rows(await db.from('sessions').select(SESSION_COLS).eq('id', body.sessionId).limit(1))[0];
    if (existing) {
      if (existing.trainee_id !== trainee.id || existing.deleted) fail('session_conflict', 409);
      await closeOtherSessions(trainee.id, existing.id);
      return json({ session: sessionView(existing, await sessionAnswers(existing.id)), duplicate: true });
    }
    const [poolRows, past] = await all([
      db.from('questions').select('id,risk,content,difficulty').eq('deleted', false).eq('active', true).limit(LIMIT),
      db.from('answers').select('question_id,created_at').eq('trainee_id', trainee.id).eq('deleted', false).limit(LIMIT)
    ]);
    const history = historyOf(past);
    const pool = await topUpGenerated(poolRows, history, config.sessionLength + 2);
    if (!pool.length) fail('no_questions', 409);
    const focused = challenge ? pool.filter(question => {
      const families = partsOf(question.content).filter(part => part.flag).map(part => part.flag.family);
      const themeMatches = challenge.focusThemes?.includes(question.content?.theme);
      const familyMatches = challenge.focusFamily && families.includes(challenge.focusFamily);
      return themeMatches || familyMatches;
    }) : [];
    const focusPool = focused.length >= Math.min(3, config.sessionLength) ? focused : pool;
    const preferred = modePool(focusPool, mode);
    const fallback = pool.filter(question => !preferred.some(entry => entry.id === question.id));
    const chosen = pickQuestions(preferred, history, config.sessionLength, rng);
    if (chosen.length < config.sessionLength && fallback.length) {
      chosen.push(...pickQuestions(fallback, history, config.sessionLength - chosen.length, rng));
    }
    if (!chosen.length) fail('no_questions', 409);
    const stamp = now();
    const session = {
      id: body.sessionId, trainee_id: trainee.id, status: 'in_progress', mode: mode.id, challenge_id: challenge?.id || null, question_ids: chosen.map(q => q.id),
      items: buildItems(chosen, trainee.display_name), hints: [], total: chosen.length, answered: 0, correct_count: 0,
      score_total: 0, hints_used: 0, hint_penalty: modeHintPenalty(mode, config.hintPenalty) || 0,
      deleted: false, created_at: stamp, completed_at: null, updated_at: stamp
    };
    const inserted = rows(await db.from('sessions').insertIfAbsent(session, { onConflict: 'id' }).select('id'));
    if (!inserted.length) {
      const winner = await loadSession(body.sessionId, trainee.id);
      return json({ session: sessionView(winner, await sessionAnswers(winner.id)), duplicate: true });
    }
    await closeOtherSessions(trainee.id, session.id);
    return json({ session: sessionView(session, []) }, 201);
  }

  async function getSession(id, request, url) {
    const trainee = await actorFor(request, url);
    const session = await loadSession(id, trainee.id);
    return json({ session: sessionView(session, await sessionAnswers(session.id)) });
  }

  function itemIndex(value, session) {
    if (!Number.isInteger(value) || value < 0 || value >= session.total) fail('invalid_input', 400);
    return value;
  }

  async function useHint(id, request) {
    const body = await input(request, 1024);
    const trainee = await actorFor(request);
    const session = await loadSession(id, trainee.id);
    const index = itemIndex(body.index, session);
    const mode = modeById(session.mode);
    if (!mode.hints) fail('hints_disabled', 409);
    const hints = Array.isArray(session.hints) ? session.hints : [];
    const hint = session.items[index].question.hint;
    if (hints.includes(index)) return json({ index, hint, hintUsed: true, penalty: session.hint_penalty });
    const answered = rows(await db.from('answers').select('id').eq('id', `${session.id}:${index}`).limit(1));
    if (answered.length) return json({ index, hint, hintUsed: false, penalty: 0 });
    if (session.status !== 'in_progress') fail('session_closed', 409);
    const next = [...hints, index].sort((a, b) => a - b);
    rows(await db.from('sessions').update({ hints: next, hints_used: next.length, updated_at: now() }).eq('id', session.id).select('id'));
    return json({ index, hint, hintUsed: true, penalty: session.hint_penalty });
  }

  async function abandonSession(id, request) {
    const body = await input(request, 1024);
    const trainee = await actorFor(request);
    const session = await loadSession(id, trainee.id);
    if (session.status === 'in_progress') {
      rows(await db.from('sessions').update({ status: 'abandoned', updated_at: now() }).eq('id', session.id).select('id'));
    }
    return json({ id: session.id, abandoned: true });
  }

  async function refreshSession(session) {    const list = await sessionAnswers(session.id);
    const stamp = now();
    const change = {
      answered: list.length,
      correct_count: list.filter(row => row.correct).length,
      score_total: list.reduce((sum, row) => sum + (Number(row.score) || 0), 0),
      updated_at: stamp
    };
    if (list.length >= session.total && session.status !== 'completed') {
      change.status = 'completed';
      change.completed_at = stamp;
    }
    rows(await db.from('sessions').update(change).eq('id', session.id).select('id'));
    return { ...session, ...change };
  }

  async function submitAnswer(id, request) {
    const body = await input(request, 4096);
    const trainee = await actorFor(request);
    const session = await loadSession(id, trainee.id);
    const index = itemIndex(body.index, session);
    if (body.verdict !== 'phish' && body.verdict !== 'safe') fail('invalid_input', 400);
    if (!Array.isArray(body.flagged) || body.flagged.length > 30) fail('invalid_input', 400);
    const durationMs = Number.isInteger(body.durationMs) ? Math.min(Math.max(body.durationMs, 0), 3600000) : 0;
    const answerId = `${session.id}:${index}`;
    let row = rows(await db.from('answers').select(ANSWER_COLS).eq('id', answerId).limit(1))[0];
    let duplicate = Boolean(row);
    if (!row) {
      if (session.status !== 'in_progress') fail('session_closed', 409);
      const item = session.items[index];
      const hintUsed = (Array.isArray(session.hints) ? session.hints : []).includes(index);
      const result = scoreAnswer(item.question, body.verdict, body.flagged, { hintUsed, hintPenalty: session.hint_penalty });
      row = {
        id: answerId, session_id: session.id, trainee_id: trainee.id, question_id: item.questionId, item_index: index,
        risk: item.question.risk, verdict: body.verdict, correct: result.correct, score: result.score, hint_used: hintUsed,
        indicators_total: result.indicatorsTotal, indicators_found: result.indicatorsFound, false_flags: result.falseFlags.length,
        flagged: result.flagged, results: result.results, duration_ms: durationMs, deleted: false, created_at: now()
      };
      const inserted = rows(await db.from('answers').insertIfAbsent(row, { onConflict: 'id' }).select('id'));
      if (!inserted.length) {
        row = rows(await db.from('answers').select(ANSWER_COLS).eq('id', answerId).limit(1))[0];
        duplicate = true;
      }
    }
    const updated = await refreshSession(session);
    await refreshTrainee(trainee.id, { active: true });
    await awardAnswerProgress(trainee.id, row, updated);
    return json({ item: itemView(updated, index, row), session: sessionSummary(updated), duplicate }, duplicate ? 200 : 201);
  }

  // ---------- learning progression, XP and achievements ----------

  const transact = work => db.transaction ? db.transaction(work) : work(db);
  let achievementDefinitionsReady = false;

  async function ensureAchievementDefinitions(database = db) {
    if (achievementDefinitionsReady) return;
    for (const achievement of ACHIEVEMENTS) {
      rows(await database.from('achievements').insertIfAbsent({
        id: achievement.id, name: achievement.name, description: achievement.description,
        icon: achievement.icon, xp_reward: achievement.xpReward, active: true, created_at: now(), updated_at: now()
      }, { onConflict: 'id' }).select('id'));
    }
    achievementDefinitionsReady = true;
  }

  async function addXp(database, traineeId, sourceType, sourceId, amount, { dailyCap = 0 } = {}) {
    const requested = Math.max(0, Math.floor(Number(amount) || 0));
    if (!requested) return false;
    let value = requested;
    if (dailyCap > 0) {
      const start = new Date();
      start.setUTCHours(0, 0, 0, 0);
      const earnedToday = Number(rows(await database.from('xp_transactions').sum('amount')
        .eq('trainee_id', traineeId).gte('created_at', start.toISOString()))[0]?.total) || 0;
      value = Math.min(requested, Math.max(0, dailyCap - earnedToday));
    }
    const inserted = rows(await database.from('xp_transactions').insertIfAbsent({
      id: crypto.randomUUID(), trainee_id: traineeId, source_type: sourceType, source_id: String(sourceId), amount: value, created_at: now()
    }, { onConflict: 'trainee_id,source_type,source_id' }).select('id'));
    return inserted.length > 0;
  }

  async function unlockAchievement(database, traineeId, achievementId) {
    const definition = rows(await database.from('achievements').select('id,xp_reward,active').eq('id', achievementId).limit(1))[0];
    if (!definition?.active) return false;
    const inserted = rows(await database.from('trainee_achievements').insertIfAbsent({
      trainee_id: traineeId, achievement_id: achievementId, unlocked_at: now()
    }, { onConflict: 'trainee_id,achievement_id' }).select('achievement_id'));
    if (!inserted.length) return false;
    await addXp(database, traineeId, 'achievement', achievementId, definition.xp_reward);
    return true;
  }

  function streakFrom(answerRows) {
    const dates = new Set(answerRows.map(row => String(row.created_at).slice(0, 10)));
    const cursor = new Date();
    if (!dates.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
    let streak = 0;
    while (dates.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    return streak;
  }

  function completedPathIds(moduleIds, challengeIds = []) {
    const done = new Set(moduleIds);
    const completedChallenges = new Set(challengeIds);
    return LEARNING_PATHS.filter(path => path.modules.every(id => done.has(id))
      && (!path.requiresChallengeRoom || completedChallenges.has(path.id))).map(path => path.id);
  }

  async function evaluateAchievements(database, traineeId) {
    await ensureAchievementDefinitions(database);
    const [answers, sessions, progress, unlockedRows] = await all([
      database.from('answers').select('risk,correct,score,results,created_at').eq('trainee_id', traineeId).eq('deleted', false).limit(LIMIT),
      database.from('sessions').select('id,status,challenge_id').eq('trainee_id', traineeId).eq('deleted', false).limit(LIMIT),
      database.from('learning_progress').select('module_id').eq('trainee_id', traineeId).limit(LIMIT),
      database.from('trainee_achievements').select('achievement_id').eq('trainee_id', traineeId).limit(LIMIT)
    ]);
    const unlocked = new Set(unlockedRows.map(row => row.achievement_id));
    const completedSessions = sessions.filter(session => session.status === 'completed').length;
    const completedChallengeIds = sessions.filter(session => session.status === 'completed' && session.challenge_id).map(session => session.challenge_id);
    const completedPaths = completedPathIds(progress.map(row => row.module_id), completedChallengeIds);
    const completedPathSet = new Set(completedPaths);
    const legacyPaths = LEGACY_PATH_IDS.filter(id => completedPathSet.has(id));
    const corePaths = CORE_SKILL_PATH_IDS.filter(id => completedPathSet.has(id));
    const blueTeamPaths = BLUE_TEAM_PATH_IDS.filter(id => completedPathSet.has(id));
    const correctlySpottedPhish = answers.filter(row => row.risk === 'phish' && row.correct).length;
    const foundLink = answers.some(row => Array.isArray(row.results) && row.results.some(result => result.family === 'links' && result.found));
    const foundAuthoritySignals = answers.reduce((sum, row) => sum + (Array.isArray(row.results) ? row.results.filter(result => result.family === 'authority' && result.found).length : 0), 0);
    const conditions = {
      'first-investigation': answers.length > 0,
      'perfect-score': answers.some(row => Number(row.score) === 100),
      'phishing-spotter': correctlySpottedPhish >= 5,
      'link-detective': foundLink,
      'email-analyst': completedSessions >= 1,
      'social-engineer-hunter': foundAuthoritySignals >= 3,
      'five-challenges': completedSessions >= 5,
      'ten-challenges': completedSessions >= 10,
      'first-module': progress.length >= 1,
      'first-path': completedPaths.length >= 1,
      'seven-day-streak': streakFrom(answers) >= 7,
      'master-investigator': legacyPaths.length >= LEGACY_PATH_IDS.length,
      'core-explorer': corePaths.length >= 3,
      'blue-team-analyst': blueTeamPaths.length >= BLUE_TEAM_PATH_IDS.length,
      'academy-graduate': corePaths.length >= CORE_SKILL_PATH_IDS.length
    };
    for (const achievement of ACHIEVEMENTS) {
      if (conditions[achievement.id] && !unlocked.has(achievement.id)) await unlockAchievement(database, traineeId, achievement.id);
    }
  }

  async function awardAnswerProgress(traineeId, answer, session) {
    await ensureAchievementDefinitions();
    await transact(async database => {
      await database.advisoryLock?.(`hookline:xp:${traineeId}`);
      await addXp(database, traineeId, 'answer', answer.question_id, answer.correct ? 10 : 3, { dailyCap: 250 });
      if (session.status === 'completed') {
        await addXp(database, traineeId, 'session-completed', session.id, 25, { dailyCap: 250 });
        if (session.challenge_id) {
          await addXp(database, traineeId, 'challenge-completed', session.challenge_id, 25);
          const path = LEARNING_PATHS.find(entry => entry.id === session.challenge_id);
          if (path?.requiresChallengeRoom) {
            const modules = rows(await database.from('learning_progress').select('module_id').eq('trainee_id', traineeId).limit(LIMIT));
            const completed = new Set(modules.map(row => row.module_id));
            if (path.modules.every(moduleId => completed.has(moduleId))) await addXp(database, traineeId, 'path-completed', path.id, 50);
          }
        }
      }
      await evaluateAchievements(database, traineeId);
    });
  }

  async function progressionFor(traineeId, database = db) {
    await ensureAchievementDefinitions(database);
    const [transactions, achievementRows, unlockedRows, moduleRows, answerRows, sessionRows] = await all([
      database.from('xp_transactions').sum('amount').eq('trainee_id', traineeId),
      database.from('achievements').select('id,name,description,icon,xp_reward,active').order('id').limit(LIMIT),
      database.from('trainee_achievements').select('achievement_id,unlocked_at').eq('trainee_id', traineeId).limit(LIMIT),
      database.from('learning_progress').select('module_id,completed_at').eq('trainee_id', traineeId).limit(LIMIT),
      database.from('answers').select('risk,correct,score,results,created_at').eq('trainee_id', traineeId).eq('deleted', false).limit(LIMIT),
      database.from('sessions').select('status,challenge_id').eq('trainee_id', traineeId).eq('deleted', false).limit(LIMIT)
    ]);
    const xp = Number(transactions[0]?.total) || 0;
    const level = levelFor(xp);
    const unlockedAt = new Map(unlockedRows.map(row => [row.achievement_id, row.unlocked_at]));
    const completedModules = new Set(moduleRows.map(row => row.module_id));
    const completedSessions = sessionRows.filter(row => row.status === 'completed').length;
    const completedChallengeIds = sessionRows.filter(row => row.status === 'completed' && row.challenge_id).map(row => row.challenge_id);
    const donePaths = new Set(completedPathIds([...completedModules], completedChallengeIds));
    const legacyPaths = LEGACY_PATH_IDS.filter(id => donePaths.has(id));
    const corePaths = CORE_SKILL_PATH_IDS.filter(id => donePaths.has(id));
    const blueTeamPaths = BLUE_TEAM_PATH_IDS.filter(id => donePaths.has(id));
    const progressByAchievement = {
      'first-investigation': { value: Math.min(1, answerRows.length), total: 1 },
      'perfect-score': { value: Math.min(1, answerRows.filter(row => Number(row.score) === 100).length), total: 1 },
      'phishing-spotter': { value: Math.min(5, answerRows.filter(row => row.risk === 'phish' && row.correct).length), total: 5 },
      'link-detective': { value: answerRows.some(row => Array.isArray(row.results) && row.results.some(result => result.family === 'links' && result.found)) ? 1 : 0, total: 1 },
      'email-analyst': { value: Math.min(1, completedSessions), total: 1 },
      'social-engineer-hunter': { value: Math.min(3, answerRows.reduce((sum, row) => sum + (Array.isArray(row.results) ? row.results.filter(result => result.family === 'authority' && result.found).length : 0), 0)), total: 3 },
      'five-challenges': { value: Math.min(5, completedSessions), total: 5 },
      'ten-challenges': { value: Math.min(10, completedSessions), total: 10 },
      'first-module': { value: Math.min(1, completedModules.size), total: 1 },
      'first-path': { value: Math.min(1, donePaths.size), total: 1 },
      'seven-day-streak': { value: Math.min(7, streakFrom(answerRows)), total: 7 },
      'master-investigator': { value: legacyPaths.length, total: LEGACY_PATH_IDS.length },
      'core-explorer': { value: Math.min(3, corePaths.length), total: 3 },
      'blue-team-analyst': { value: blueTeamPaths.length, total: BLUE_TEAM_PATH_IDS.length },
      'academy-graduate': { value: corePaths.length, total: CORE_SKILL_PATH_IDS.length }
    };
    const achievements = achievementRows.map(row => ({
      id: row.id, name: row.name, description: row.description, icon: row.icon, xpReward: Number(row.xp_reward) || 0,
      active: row.active, unlockedAt: unlockedAt.get(row.id) || null,
      progress: progressByAchievement[row.id] || { value: 0, total: 1 }
    }));
    const paths = LEARNING_PATHS.map(path => {
      const completedModulesForPath = path.modules.filter(id => completedModules.has(id)).length;
      const challengeCompleted = completedChallengeIds.includes(path.id);
      const completed = completedModulesForPath + (path.requiresChallengeRoom && challengeCompleted ? 1 : 0);
      return {
        id: path.id, completed, total: path.modules.length + (path.requiresChallengeRoom ? 1 : 0),
        completedModules: completedModulesForPath, challengeCompleted,
        isComplete: donePaths.has(path.id)
      };
    });
    return {
      xp, level, achievements, completedModules: [...completedModules], paths,
      completedPaths: donePaths.size, completedChallenges: completedSessions,
      streak: streakFrom(answerRows)
    };
  }

  function publicLearningModule(module, completed) {
    return {
      id: module.id, title: module.title, description: module.description, completed,
      question: module.question, options: module.options.map(([id, label]) => ({ id, label }))
    };
  }

  async function learningCatalog(request, url) {
    let trainee = null;
    if (presentedToken(request, url)) {
      try { trainee = await actorFor(request, url); } catch { trainee = null; }
    }
    const progression = trainee ? await progressionFor(trainee.id) : null;
    const complete = new Set(progression?.completedModules || []);
    const modules = LEARNING_MODULES.map(module => publicLearningModule(module, complete.has(module.id)));
    const moduleById = new Map(modules.map(module => [module.id, module]));
    const paths = LEARNING_PATHS.map(path => {
      const progress = progression?.paths.find(row => row.id === path.id);
      return {
        ...path,
        modules: path.modules.map(id => moduleById.get(id)),
        completedModules: progress?.completedModules || 0,
        challengeCompleted: Boolean(progress?.challengeCompleted),
        completedTasks: progress?.completed || 0,
        taskCount: progress?.total || path.modules.length + (path.requiresChallengeRoom ? 1 : 0),
        isComplete: Boolean(progress?.isComplete),
        progress: progress ? Math.round(progress.completed / progress.total * 100) : 0
      };
    });
    return json({ paths, modules, levels: LEVELS, progression });
  }

  async function completeLearningModule(request) {
    const body = await input(request, 2048);
    const trainee = await actorFor(request);
    const module = LEARNING_MODULES.find(entry => entry.id === body.moduleId);
    if (!module || typeof body.choiceId !== 'string') fail('invalid_input', 400);
    if (!module.options.some(([id]) => id === body.choiceId)) fail('invalid_input', 400);
    if (body.choiceId !== module.answer) {
      return json({ completed: false, correct: false, explanation: module.explanation });
    }
    await ensureAchievementDefinitions();
    const result = await transact(async database => {
      const inserted = rows(await database.from('learning_progress').insertIfAbsent({
        trainee_id: trainee.id, module_id: module.id, completed_at: now()
      }, { onConflict: 'trainee_id,module_id' }).select('module_id'));
      if (inserted.length) await addXp(database, trainee.id, 'module-completed', module.id, 25);
      const [progress, sessions] = await all([
        database.from('learning_progress').select('module_id').eq('trainee_id', trainee.id).limit(LIMIT),
        database.from('sessions').select('challenge_id,status').eq('trainee_id', trainee.id).eq('deleted', false).limit(LIMIT)
      ]);
      const done = new Set(progress.map(row => row.module_id));
      const completedChallenges = new Set(sessions.filter(session => session.status === 'completed' && session.challenge_id).map(session => session.challenge_id));
       for (const path of LEARNING_PATHS) {
         if (path.modules.every(id => done.has(id)) && (!path.requiresChallengeRoom || completedChallenges.has(path.id))) {
           await addXp(database, trainee.id, 'path-completed', path.id, 50);
         }
       }
      await evaluateAchievements(database, trainee.id);
      return { duplicate: inserted.length === 0 };
    });
    const progression = await progressionFor(trainee.id);
    return json({ completed: true, correct: true, duplicate: result.duplicate, explanation: module.explanation, progression });
  }

  // ---------- record, leaderboard and statistics ----------

  function familyTotals(answerRows) {
    const totals = new Map(FAMILIES.map(family => [family.id, { id: family.id, total: 0, found: 0 }]));
    for (const row of answerRows) {
      for (const result of Array.isArray(row.results) ? row.results : []) {
        const entry = totals.get(result.family);
        if (!entry) continue;
        entry.total += 1;
        if (result.found) entry.found += 1;
      }
    }
    return FAMILIES.map(family => {
      const entry = totals.get(family.id);
      return { id: family.id, label: family.label, color: family.color, total: entry.total, found: entry.found, rate: pct(entry.found, entry.total) };
    });
  }

  function riskSplit(answerRows) {
    const split = { phish: { answers: 0, correct: 0 }, safe: { answers: 0, correct: 0 } };
    for (const row of answerRows) {
      const entry = split[row.risk];
      if (!entry) continue;
      entry.answers += 1;
      if (row.correct) entry.correct += 1;
    }
    for (const entry of Object.values(split)) entry.rate = pct(entry.correct, entry.answers);
    return split;
  }

  function departmentsOf(trainees) {
    const map = new Map();
    for (const row of trainees) {
      const entry = map.get(row.department) || { name: row.department, trainees: 0, answers: 0, correct: 0, points: 0, sessions: 0 };
      entry.trainees += 1;
      entry.answers += row.answers;
      entry.correct += row.correct;
      entry.points += row.points;
      entry.sessions += row.sessions_completed;
      map.set(row.department, entry);
    }
    return [...map.values()]
      .map(entry => ({ ...entry, avgScore: entry.answers ? Math.round(entry.points / entry.answers) : 0, accuracy: pct(entry.correct, entry.answers) }))
      .sort((a, b) => b.avgScore - a.avgScore || b.answers - a.answers || a.name.localeCompare(b.name));
  }

  function themeStats(answerRows, metaById) {
    const map = new Map();
    for (const row of answerRows) {
      const theme = metaById.get(row.question_id)?.theme || 'Other';
      const entry = map.get(theme) || { name: theme, answers: 0, correct: 0, score: 0 };
      entry.answers += 1;
      if (row.correct) entry.correct += 1;
      entry.score += Number(row.score) || 0;
      map.set(theme, entry);
    }
    return [...map.values()]
      .map(entry => ({ name: entry.name, answers: entry.answers, correct: entry.correct, accuracy: pct(entry.correct, entry.answers), avgScore: entry.answers ? Math.round(entry.score / entry.answers) : 0 }))
      .sort((a, b) => a.accuracy - b.accuracy || b.answers - a.answers || a.name.localeCompare(b.name));
  }

  function channelStats(answerRows, metaById) {
    const map = new Map([['email', { channel: 'email', answers: 0, correct: 0 }], ['sms', { channel: 'sms', answers: 0, correct: 0 }]]);
    for (const row of answerRows) {
      const channel = metaById.get(row.question_id)?.channel === 'sms' ? 'sms' : 'email';
      const entry = map.get(channel);
      entry.answers += 1;
      if (row.correct) entry.correct += 1;
    }
    return [...map.values()].map(entry => ({ ...entry, accuracy: pct(entry.correct, entry.answers) }));
  }

  function modeStats(sessions) {
    const map = new Map(MODES.map(mode => [mode.id, { id: mode.id, label: mode.label, sessions: 0, answers: 0, correct: 0, score: 0 }]));
    for (const session of sessions) {
      if (session.status !== 'completed') continue;
      const entry = map.get(session.mode || 'intermediate');
      if (!entry) continue;
      entry.sessions += 1;
      entry.answers += session.total;
      entry.correct += session.correct_count;
      entry.score += session.score_total;
    }
    return [...map.values()].map(entry => ({ ...entry, avgScore: entry.answers ? Math.round(entry.score / entry.answers) : 0, accuracy: pct(entry.correct, entry.answers) })).filter(entry => entry.sessions > 0);
  }

  async function me(request, url) {
    const trainee = await actorFor(request, url);
    const [sessions, answers, everyone, meta] = await all([
      db.from('sessions').select(SESSION_LIST_COLS).eq('trainee_id', trainee.id).eq('deleted', false).order('created_at', { ascending: false }).limit(60),
      db.from('answers').select('question_id,risk,correct,score,hint_used,results,created_at').eq('trainee_id', trainee.id).eq('deleted', false).limit(LIMIT),
      db.from('trainees').select('id,points,answers,correct,created_at').eq('deleted', false).limit(LIMIT),
      db.from('questions').select('id,theme,channel').eq('deleted', false).limit(LIMIT)
    ]);
    const ranked = everyone.filter(row => row.answers > 0).sort(compareTrainees);
    const rankIndex = ranked.findIndex(row => row.id === trainee.id);
    const active = sessions.find(row => row.status === 'in_progress');
    const metaById = new Map(meta.map(row => [row.id, row]));

    const dayKey = value => String(value).slice(0, 10);
    const days = new Set(answers.map(row => dayKey(row.created_at)));
    const cursor = new Date();
    if (!days.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);
    let streak = 0;
    while (days.has(cursor.toISOString().slice(0, 10))) {
      streak += 1;
      cursor.setUTCDate(cursor.getUTCDate() - 1);
    }
    const todayKey = new Date().toISOString().slice(0, 10);
    const today = answers.filter(row => dayKey(row.created_at) === todayKey);

    const progression = await progressionFor(trainee.id);
    return json({
      profile: profileOut(trainee),
      record: {
        points: trainee.points, answers: trainee.answers, correct: trainee.correct, accuracy: pct(trainee.correct, trainee.answers),
        avgScore: trainee.answers ? Math.round(trainee.points / trainee.answers) : 0, sessionsCompleted: trainee.sessions_completed,
        hintsUsed: trainee.hints_used, rank: rankIndex >= 0 ? rankIndex + 1 : null, rankedCount: ranked.length,
        xp: progression.xp, level: progression.level
      },
      families: familyTotals(answers),
      themes: themeStats(answers, metaById),
      channels: channelStats(answers, metaById),
      modes: modeStats(sessions),
      risk: riskSplit(answers),
      streak,
      daily: { answers: today.length, correct: today.filter(row => row.correct).length, goal: 10 },
      activeSession: active ? sessionSummary(active) : null,
      sessions: sessions.map(sessionSummary),
      progression
    });
  }

  async function leaderboard(request, url) {
    let viewer = null;
    if (presentedToken(request, url)) {
      try { viewer = (await actorFor(request, url)).id; } catch { viewer = null; }
    }
    const [list, transactions, answerRows] = await all([
      db.from('trainees').select('id,display_name,department,points,answers,correct,sessions_completed,is_demo,created_at').eq('deleted', false).limit(LIMIT),
      db.from('xp_transactions').sum('amount', 'trainee_id').limit(LIMIT),
      db.from('answers').select('trainee_id,created_at').eq('deleted', false).order('created_at', { ascending: false }).limit(LIMIT)
    ]);
    const xpByTrainee = new Map();
    for (const row of transactions) xpByTrainee.set(row.trainee_id, Number(row.total) || 0);
    const answersByTrainee = new Map();
    for (const row of answerRows) {
      const listForTrainee = answersByTrainee.get(row.trainee_id) || [];
      listForTrainee.push(row);
      answersByTrainee.set(row.trainee_id, listForTrainee);
    }
    const ranked = list.filter(row => row.answers > 0).sort(compareTrainees);
    const person = (row, i) => ({
      rank: i + 1, name: row.display_name, department: row.department, points: row.points, answers: row.answers,
      accuracy: pct(row.correct, row.answers), avgScore: row.answers ? Math.round(row.points / row.answers) : 0,
      sessions: row.sessions_completed, completedChallenges: row.sessions_completed,
      xp: xpByTrainee.get(row.id) || 0,
      level: levelFor(xpByTrainee.get(row.id) || 0).title,
      levelNumber: levelFor(xpByTrainee.get(row.id) || 0).level,
      streak: streakFrom(answersByTrainee.get(row.id) || []),
      demo: row.is_demo, you: isUuid(viewer) && row.id === viewer
    });
    const youIndex = isUuid(viewer) ? ranked.findIndex(row => row.id === viewer) : -1;
    return json({
      people: ranked.slice(0, 25).map(person),
      you: youIndex >= 0 ? person(ranked[youIndex], youIndex) : null,
      departments: departmentsOf(ranked),
      totalRanked: ranked.length,
      demo: ranked.some(row => row.is_demo)
    });
  }

  async function collectStats({ admin = false } = {}) {
    await ensureBank();
    const [trainees, answers, questions, sessions] = await all([
      db.from('trainees').select('id,display_name,email,department,points,answers,correct,sessions_completed,hints_used,is_demo').eq('deleted', false).limit(LIMIT),
      db.from('answers').select('trainee_id,question_id,risk,correct,score,hint_used,results,created_at').eq('deleted', false).order('created_at', { ascending: false }).limit(LIMIT),
      db.from('questions').select('id,title,theme,risk,channel,active').eq('deleted', false).limit(LIMIT),
      db.from('sessions').select('id,mode,status,total,correct_count,score_total').eq('deleted', false).eq('status', 'completed').limit(LIMIT)
    ]);
    const active = trainees.filter(row => row.answers > 0);
    const sum = key => active.reduce((total, row) => total + (Number(row[key]) || 0), 0);
    const answerCount = sum('answers');
    const metaById = new Map(questions.map(row => [row.id, row]));

    const days = new Map();
    const today = new Date();
    for (let i = 13; i >= 0; i -= 1) {
      const date = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i)).toISOString().slice(0, 10);
      days.set(date, { date, answers: 0, correct: 0 });
    }
    const perQuestion = new Map();
    const misses = new Map();
    const deptOf = new Map(trainees.map(row => [row.id, row.department || 'Unassigned']));
    const deptTheme = new Map();
    for (const row of answers) {
      const day = days.get(String(row.created_at).slice(0, 10));
      if (day) {
        day.answers += 1;
        if (row.correct) day.correct += 1;
      }
      const question = metaById.get(row.question_id);
      const department = deptOf.get(row.trainee_id);
      if (question && department) {
        const key = `${department}|${question.theme}`;
        const cell = deptTheme.get(key) || { department, theme: question.theme, answers: 0, correct: 0 };
        cell.answers += 1;
        if (row.correct) cell.correct += 1;
        deptTheme.set(key, cell);
      }
      const entry = perQuestion.get(row.question_id) || { answers: 0, correct: 0, score: 0 };
      entry.answers += 1;
      if (row.correct) entry.correct += 1;
      entry.score += Number(row.score) || 0;
      perQuestion.set(row.question_id, entry);
      for (const result of Array.isArray(row.results) ? row.results : []) {
        if (result.found) continue;
        const key = `${result.family}|${result.label}`;
        const miss = misses.get(key) || { label: result.label, family: result.family, count: 0 };
        miss.count += 1;
        misses.set(key, miss);
      }
    }

    const stats = {
      totals: {
        registered: trainees.length, active: active.length, sessions: sum('sessions_completed'), answers: answerCount,
        avgScore: answerCount ? Math.round(sum('points') / answerCount) : 0, accuracy: pct(sum('correct'), answerCount), hintsUsed: sum('hints_used')
      },
      risk: riskSplit(answers),
      families: familyTotals(answers),
      themes: themeStats(answers, metaById),
      channels: channelStats(answers, metaById),
      modes: modeStats(sessions),
      departments: departmentsOf(active),
      departmentThemes: {
        departments: [...new Set([...deptTheme.values()].map(cell => cell.department))].sort((a, b) => a.localeCompare(b)),
        themes: [...new Set([...deptTheme.values()].map(cell => cell.theme))].sort((a, b) => a.localeCompare(b)),
        cells: [...deptTheme.values()].map(cell => ({ ...cell, accuracy: pct(cell.correct, cell.answers) }))
      },
      daily: [...days.values()].map(day => ({ date: day.date, answers: day.answers, accuracy: pct(day.correct, day.answers) })),
      missed: [...misses.values()].sort((a, b) => b.count - a.count).slice(0, 6),
      questions: { active: questions.filter(row => row.active).length, total: questions.length },
      window: { answers: answers.length, truncated: answers.length >= LIMIT },
      demo: trainees.some(row => row.is_demo),
      generatedAt: now()
    };
    if (admin) {
      const titles = new Map(questions.map(row => [row.id, row]));
      stats.hardest = [...perQuestion.entries()]
        .filter(([id]) => titles.has(id))
        .map(([id, entry]) => ({
          id, title: titles.get(id).title, theme: titles.get(id).theme, risk: titles.get(id).risk, answers: entry.answers,
          accuracy: pct(entry.correct, entry.answers), avgScore: Math.round(entry.score / entry.answers)
        }))
        .sort((a, b) => a.accuracy - b.accuracy || a.avgScore - b.avgScore || b.answers - a.answers)
        .slice(0, 6);
      stats.trainees = trainees;
    }
    return stats;
  }

  async function publicStats() {
    const stats = await collectStats();
    return json(stats);
  }

  async function publicConfig() {
    const config = await ensureBank();
    return json({
      departments: config.departments, sessionLength: config.sessionLength, hintPenalty: config.hintPenalty,
      families: FAMILIES,
      modes: MODES.map(mode => ({
        id: mode.id, label: mode.label, kicker: mode.kicker, blurb: mode.blurb, hints: mode.hints,
        freeHints: Boolean(mode.freeHints), exam: Boolean(mode.exam), passMark: mode.passMark || null, difficulty: mode.difficulty
      }))
    });
  }

  async function health() {
    if (typeof db.health === 'function') await db.health();
    return json({ ok: true });
  }

  // ---------- administration ----------

  async function adminBody(request) {
    const body = await input(request, 65536);
    const expected = (process.env.ADMIN_KEY || globalThis.Deno?.env?.get?.('ADMIN_KEY') || '').trim();
    if (!expected) fail('admin_not_configured', 503);
    const key = typeof body.key === 'string' ? body.key.trim() : '';
    if (!key || !safeEqual(key, expected)) {
      rateLimit(request, 'admin', 8, 15 * 60 * 1000);
      await sleep(250);
      fail('invalid_admin_key', 401);
    }
    sensitiveAttempts.delete(`admin:${requestAddress(request)}`);
    return body;
  }

  const traineeOut = row => ({
    id: row.id, displayName: row.display_name, email: row.email, department: row.department, points: row.points,
    answers: row.answers, accuracy: pct(row.correct, row.answers), avgScore: row.answers ? Math.round(row.points / row.answers) : 0,
    sessions: row.sessions_completed, hintsUsed: row.hints_used, demo: row.is_demo, createdAt: row.created_at, lastActiveAt: row.last_active_at || null,
    experience: row.experience || null, trainedBefore: row.trained_before || null, confidence: Number(row.confidence) || 0,
    learningStyle: row.learning_style || null
  });

  async function removeHistory(traineeId) {
    const stamp = now();
    rows(await db.from('answers').update({ deleted: true }).eq('trainee_id', traineeId).select('id'));
    rows(await db.from('sessions').update({ deleted: true, updated_at: stamp }).eq('trainee_id', traineeId).select('id'));
  }

  async function removeTrainee(traineeId) {
    await removeHistory(traineeId);
    rows(await db.from('trainees').update({
      display_name: 'Removed trainee', email: '', department: '', points: 0, answers: 0, correct: 0, sessions_completed: 0,
      hints_used: 0, deleted: true, updated_at: now()
    }).eq('id', traineeId).select('id'));
  }

  function simulateAnswer(item, index, skill, session, config) {
    const question = item.question;
    const parts = partsOf(question);
    const verdict = rng() < skill ? question.risk : question.risk === 'phish' ? 'safe' : 'phish';
    const flagged = parts.filter(part => part.flag && rng() < skill).map(part => part.target);
    const neutral = parts.filter(part => !part.flag);
    if (neutral.length && rng() > skill + 0.1) flagged.push(neutral[Math.floor(rng() * neutral.length)].target);
    const hintUsed = rng() < 0.15;
    const result = scoreAnswer(question, verdict, flagged, { hintUsed, hintPenalty: config.hintPenalty });
    return {
      id: `${session.id}:${index}`, session_id: session.id, trainee_id: session.trainee_id, question_id: item.questionId,
      item_index: index, risk: question.risk, verdict, correct: result.correct, score: result.score, hint_used: hintUsed,
      indicators_total: result.indicatorsTotal, indicators_found: result.indicatorsFound, false_flags: result.falseFlags.length,
      flagged: result.flagged, results: result.results, duration_ms: 20000 + Math.floor(rng() * 70000), deleted: false,
      created_at: new Date(Date.parse(session.created_at) + (index + 1) * 45000).toISOString()
    };
  }

  async function addDemo() {
    const config = await ensureBank();
    const pool = await activeQuestions();
    if (!pool.length) fail('no_questions', 409);
    const existing = rows(await db.from('trainees').select('id').eq('is_demo', true).eq('deleted', false).limit(LIMIT));
    if (existing.length) return json({ added: 0, existing: existing.length });
    await Promise.all(DEMO_PEOPLE.map(async ([name, wanted], i) => {
      const department = config.departments.find(dept => dept === wanted) || config.departments[i % config.departments.length];
      const traineeId = crypto.randomUUID();
      const joined = new Date(Date.now() - (13 - i) * 86400000).toISOString();
      rows(await db.from('trainees').insertIfAbsent({
        id: traineeId, display_name: name, email: `${name.toLowerCase().normalize('NFD').replace(/[^a-z]+/g, '.').replace(/^\.|\.$/g, '')}@demo.example`,
        department, points: 0, answers: 0, correct: 0, sessions_completed: 0, hints_used: 0, is_demo: true, deleted: false,
        created_at: joined, updated_at: joined, last_active_at: null, experience: 'some', trained_before: 'long_ago', confidence: 3
      }, { onConflict: 'id' }).select('id'));
      const skill = 0.5 + rng() * 0.45;
      const history = new Map();
      const count = 1 + Math.floor(rng() * 3);
      for (let s = 0; s < count; s += 1) {
        const chosen = pickQuestions(pool, history, config.sessionLength, rng);
        const created = new Date(Date.now() - Math.floor(rng() * 13 * 86400000) - 3600000).toISOString();
        const session = {
          id: crypto.randomUUID(), trainee_id: traineeId, status: 'completed', mode: 'intermediate', question_ids: chosen.map(q => q.id),
          items: buildItems(chosen, name), hints: [], total: chosen.length, answered: chosen.length, correct_count: 0, score_total: 0,
          hints_used: 0, hint_penalty: config.hintPenalty, deleted: false, created_at: created, completed_at: null, updated_at: created
        };
        const answers = session.items.map((item, index) => simulateAnswer(item, index, skill, session, config));
        session.hints = answers.filter(row => row.hint_used).map(row => row.item_index);
        session.hints_used = session.hints.length;
        session.correct_count = answers.filter(row => row.correct).length;
        session.score_total = answers.reduce((total, row) => total + row.score, 0);
        session.completed_at = answers[answers.length - 1]?.created_at || created;
        rows(await db.from('sessions').insertIfAbsent(session, { onConflict: 'id' }).select('id'));
        for (const answer of answers) rows(await db.from('answers').insertIfAbsent(answer, { onConflict: 'id' }).select('id'));
        for (const question of chosen) history.set(question.id, { count: (history.get(question.id)?.count || 0) + 1, last: created });
      }
      await refreshTrainee(traineeId);
    }));
    return json({ added: DEMO_PEOPLE.length });
  }

  async function removeDemo() {
    const demo = rows(await db.from('trainees').select('id').eq('is_demo', true).eq('deleted', false).limit(LIMIT));
    for (const row of demo) await removeTrainee(row.id);
    return json({ removed: demo.length });
  }

  const ADMIN = {
    async overview() {
      const stats = await collectStats({ admin: true });
      const recent = rows(await db.from('sessions').select(SESSION_LIST_COLS).eq('deleted', false).order('created_at', { ascending: false }).limit(8));
      const byId = new Map(stats.trainees.map(row => [row.id, row]));
      stats.recent = recent.map(row => ({ ...sessionSummary(row), trainee: byId.has(row.trainee_id) ? traineeOut(byId.get(row.trainee_id)) : null }));
      delete stats.trainees;
      return json(stats);
    },

    async 'questions/list'() {
      await ensureBank();
      const [questions, answers] = await all([
        db.from('questions').select('id,title,theme,risk,channel,difficulty,active,built_in,content,updated_at').eq('deleted', false).limit(LIMIT),
        db.from('answers').select('question_id,correct,score').eq('deleted', false).order('created_at', { ascending: false }).limit(LIMIT)
      ]);
      const perQuestion = new Map();
      for (const row of answers) {
        const entry = perQuestion.get(row.question_id) || { answers: 0, correct: 0, score: 0 };
        entry.answers += 1;
        if (row.correct) entry.correct += 1;
        entry.score += Number(row.score) || 0;
        perQuestion.set(row.question_id, entry);
      }
      const bankIds = new Set(QUESTION_BANK.map(raw => raw.id));
      return json({
        questions: questions.map(row => {
          const entry = perQuestion.get(row.id) || { answers: 0, correct: 0, score: 0 };
          return {
            id: row.id, title: row.title, theme: row.theme, risk: row.risk, channel: row.channel, difficulty: row.difficulty,
            active: row.active, builtIn: row.built_in, updatedAt: row.updated_at,
            flags: partsOf(row.content).filter(part => part.flag).length, hasVariations: Boolean(row.content.vars),
            answers: entry.answers, accuracy: pct(entry.correct, entry.answers), avgScore: entry.answers ? Math.round(entry.score / entry.answers) : 0
          };
        }).sort((a, b) => a.title.localeCompare(b.title)),
        missingBuiltIns: [...bankIds].filter(id => !questions.some(row => row.id === id)).length
      });
    },

    async 'questions/get'(body) {
      const found = rows(await db.from('questions').select('id,content,active,built_in,deleted').eq('id', String(body.id || '')).limit(1))[0];
      if (!found || found.deleted) fail('question_not_found', 404);
      return json({ question: found.content, active: found.active, builtIn: found.built_in });
    },

    async 'questions/preview'(body) {
      const { question, errors } = validateQuestion(body.question);
      if (errors.length) return json({ error: 'invalid_question', details: errors }, 422);
      const rendered = renderQuestion(question, makeScope(question.vars, { name: 'Alex Morgan', rng }));
      return json({ message: publicMessage(rendered), reveal: revealOf(rendered) });
    },

    async 'questions/save'(body) {
      const { question, errors } = validateQuestion(body.question);
      if (errors.length) return json({ error: 'invalid_question', details: errors }, 422);
      const active = body.active !== false;
      const existing = rows(await db.from('questions').select('id,built_in,deleted').eq('id', question.id).limit(1))[0];
      if (existing && !existing.deleted && body.isNew === true) {
        return json({ error: 'question_exists', details: [`id: “${question.id}” is already used by another question`] }, 409);
      }
      if (!existing) {
        const inserted = rows(await db.from('questions').insertIfAbsent(questionRow(question, { builtIn: false, active }), { onConflict: 'id' }).select('id'));
        if (!inserted.length) return json({ error: 'question_exists', details: [`id: “${question.id}” is already used by another question`] }, 409);
        return json({ question, active, builtIn: false }, 201);
      }
      rows(await db.from('questions').update({
        title: question.title, theme: question.theme, risk: question.risk, channel: question.channel, difficulty: question.difficulty,
        content: question, active, deleted: false, updated_at: now()
      }).eq('id', question.id).select('id'));
      return json({ question, active, builtIn: existing.built_in });
    },

    async 'questions/active'(body) {
      if (typeof body.id !== 'string' || typeof body.active !== 'boolean') fail('invalid_input', 400);
      const changed = rows(await db.from('questions').update({ active: body.active, updated_at: now() }).eq('id', body.id).eq('deleted', false).select('id'));
      if (!changed.length) fail('question_not_found', 404);
      return json({ id: body.id, active: body.active });
    },

    async 'questions/delete'(body) {
      if (typeof body.id !== 'string') fail('invalid_input', 400);
      const changed = rows(await db.from('questions').update({ deleted: true, active: false, updated_at: now() }).eq('id', body.id).select('id'));
      if (!changed.length) fail('question_not_found', 404);
      return json({ id: body.id, deleted: true });
    },

    async 'questions/restore'() {
      await ensureBank();
      const existing = rows(await db.from('questions').select('id,deleted').limit(LIMIT));
      const byId = new Map(existing.map(row => [row.id, row]));
      let restored = 0;
      for (const raw of QUESTION_BANK) {
        const { question } = validateQuestion(raw);
        if (!question) continue;
        const found = byId.get(question.id);
        if (!found) {
          rows(await db.from('questions').insertIfAbsent(questionRow(question, { builtIn: true }), { onConflict: 'id' }).select('id'));
          restored += 1;
        } else if (found.deleted) {
          rows(await db.from('questions').update({
            title: question.title, theme: question.theme, risk: question.risk, channel: question.channel, difficulty: question.difficulty,
            content: question, active: true, built_in: true, deleted: false, updated_at: now()
          }).eq('id', question.id).select('id'));
          restored += 1;
        }
      }
      return json({ restored });
    },

    async 'trainees/list'() {
      const list = rows(await db.from('trainees').select(TRAINEE_COLS).eq('deleted', false).limit(LIMIT));
      list.sort((a, b) => String(b.last_active_at || b.created_at).localeCompare(String(a.last_active_at || a.created_at)));
      return json({ trainees: list.map(traineeOut) });
    },

    async 'trainees/save'(body) {
      const trainee = await getTrainee(body.id);
      const config = await loadConfig();
      const change = {
        display_name: cleanName(body.displayName), email: cleanEmail(body.email),
        department: cleanDepartment(body.department, config, trainee.department), updated_at: now()
      };
      await transact(async database => {
        await database.advisoryLock?.(`hookline:trainee-email:${change.email}`);
        const clash = rows(await database.from('trainees').select('id').eq('email', change.email).eq('deleted', false).limit(50))
          .find(row => row.id !== trainee.id);
        if (clash) fail('email_taken', 409);
        rows(await database.from('trainees').update(change).eq('id', trainee.id).select('id'));
      });
      return json({ trainee: traineeOut({ ...trainee, ...change }) });
    },

    async 'trainees/reset'(body) {
      const trainee = await getTrainee(body.id);
      await removeHistory(trainee.id);
      const stats = await refreshTrainee(trainee.id);
      return json({ trainee: traineeOut({ ...trainee, ...stats }) });
    },

    async 'trainees/delete'(body) {
      const trainee = await getTrainee(body.id);
      await removeTrainee(trainee.id);
      return json({ id: trainee.id, deleted: true });
    },

    async 'sessions/list'(body) {
      let query = db.from('sessions').select(SESSION_LIST_COLS).eq('deleted', false);
      if (body.traineeId !== undefined) {
        if (!isUuid(body.traineeId)) fail('invalid_input', 400);
        query = query.eq('trainee_id', body.traineeId);
      }
      const [sessions, trainees] = await all([
        query.order('created_at', { ascending: false }).limit(300),
        db.from('trainees').select('id,display_name,email,department,is_demo').eq('deleted', false).limit(LIMIT)
      ]);
      const byId = new Map(trainees.map(row => [row.id, row]));
      return json({
        sessions: sessions.filter(row => byId.has(row.trainee_id)).map(row => {
          const trainee = byId.get(row.trainee_id);
          return { ...sessionSummary(row), trainee: { id: trainee.id, displayName: trainee.display_name, email: trainee.email, department: trainee.department, demo: trainee.is_demo } };
        })
      });
    },

    async 'sessions/get'(body) {
      const session = await loadSession(body.id);
      const [answers, trainee] = await Promise.all([sessionAnswers(session.id), getTrainee(session.trainee_id).catch(() => null)]);
      return json({ session: sessionView(session, answers, { admin: true }), trainee: trainee ? traineeOut(trainee) : null });
    },

    async 'sessions/delete'(body) {
      const session = await loadSession(body.id);
      rows(await db.from('answers').update({ deleted: true }).eq('session_id', session.id).select('id'));
      rows(await db.from('sessions').update({ deleted: true, updated_at: now() }).eq('id', session.id).select('id'));
      await refreshTrainee(session.trainee_id);
      return json({ id: session.id, deleted: true });
    },

    async 'settings/get'() {
      const config = await ensureBank();
      return json({ settings: { departments: config.departments, sessionLength: config.sessionLength, hintPenalty: config.hintPenalty } });
    },

    async 'settings/save'(body) {
      const { settings, errors } = validateSettings(body.settings);
      if (errors.length) return json({ error: 'invalid_settings', details: errors }, 422);
      const config = await ensureBank();
      await saveConfig({ ...config, ...settings });
      return json({ settings });
    },

    async 'achievements/list'() {
      await ensureAchievementDefinitions();
      const definitions = rows(await db.from('achievements').select('id,name,description,icon,xp_reward,active,updated_at').order('id').limit(100));
      const unlocked = rows(await db.from('trainee_achievements').select('achievement_id').limit(LIMIT));
      const counts = new Map();
      for (const row of unlocked) counts.set(row.achievement_id, (counts.get(row.achievement_id) || 0) + 1);
      return json({ achievements: definitions.map(row => ({
        id: row.id, name: row.name, description: row.description, icon: row.icon,
        xpReward: Number(row.xp_reward) || 0, active: row.active, unlocks: counts.get(row.id) || 0,
        updatedAt: row.updated_at
      })) });
    },

    async 'achievements/save'(body) {
      if (typeof body.id !== 'string' || !ACHIEVEMENTS.some(entry => entry.id === body.id)) fail('invalid_input', 400);
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      const description = typeof body.description === 'string' ? body.description.trim() : '';
      const iconName = typeof body.icon === 'string' ? body.icon.trim() : '';
      const xpReward = Number(body.xpReward);
      if (!name || name.length > 60 || !description || description.length > 220
        || !/^[a-z0-9_-]{1,24}$/i.test(iconName) || !Number.isInteger(xpReward) || xpReward < 0 || xpReward > 500
        || typeof body.active !== 'boolean') {
        return json({ error: 'invalid_achievement', details: ['Check the name, description, icon, XP reward and active state.'] }, 422);
      }
      const changed = rows(await db.from('achievements').update({
        name, description, icon: iconName, xp_reward: xpReward, active: body.active, updated_at: now()
      }).eq('id', body.id).select('id'));
      if (!changed.length) fail('not_found', 404);
      return json({ id: body.id, name, description, icon: iconName, xpReward, active: body.active });
    },

    async export() {
      const [answers, trainees, questions, sessions] = await all([
        db.from('answers').select('session_id,trainee_id,question_id,risk,verdict,correct,score,hint_used,indicators_total,indicators_found,false_flags,duration_ms,created_at')
          .eq('deleted', false).order('created_at', { ascending: false }).limit(LIMIT),
        db.from('trainees').select('id,display_name,email,department,is_demo').eq('deleted', false).limit(LIMIT),
        db.from('questions').select('id,title').limit(LIMIT),
        db.from('sessions').select('id,mode').eq('deleted', false).limit(LIMIT)
      ]);
      const people = new Map(trainees.map(row => [row.id, row]));
      const titles = new Map(questions.map(row => [row.id, row.title]));
      const modes = new Map(sessions.map(row => [row.id, row.mode || 'intermediate']));
      return json({
        rows: answers.filter(row => people.has(row.trainee_id)).map(row => {
          const person = people.get(row.trainee_id);
          return {
            answeredAt: row.created_at, trainee: person.display_name, email: person.email, department: person.department, demo: person.is_demo,
            session: row.session_id, mode: modes.get(row.session_id) || 'intermediate', question: titles.get(row.question_id) || row.question_id,
            actual: row.risk, verdict: row.verdict, correct: row.correct, score: row.score, hintUsed: row.hint_used,
            redFlagsFound: row.indicators_found, redFlagsTotal: row.indicators_total, falseFlags: row.false_flags, seconds: Math.round(row.duration_ms / 1000)
          };
        }),
        truncated: answers.length >= LIMIT
      });
    },

    async demo(body) {
      if (body.action === 'add') return addDemo();
      if (body.action === 'remove') return removeDemo();
      fail('invalid_input', 400);
    }
  };

  // ---------- router ----------

  const ROUTES = {
    '/api/health': { GET: () => health() },
    '/api/config': { GET: () => publicConfig() },
    '/api/auth/register': { POST: request => register(request) },
    '/api/auth/login': { POST: request => login(request) },
    '/api/auth/logout': { POST: request => logout(request) },
    '/api/auth/session': { GET: (request, url) => accountSession(request, url) },
    '/api/profile': { POST: request => saveProfile(request) },
    '/api/me': { GET: (request, url) => me(request, url) },
    '/api/learning': { GET: (request, url) => learningCatalog(request, url) },
    '/api/learning/complete': { POST: request => completeLearningModule(request) },
    '/api/sessions': { POST: request => createSession(request) },
    '/api/leaderboard': { GET: (request, url) => leaderboard(request, url) },
    '/api/stats': { GET: () => publicStats() }
  };

  return async ctx => {
    const request = ctx.request;
    const url = new URL(request.url);
    const match = url.pathname.match(/^\/(?:functions\/v1\/)?(?:app|app-d[0-9a-f]{32})(\/.*)?$/);
    if (!match) fail('not_found', 404);
    const path = (match[1] || '/').replace(/\/+$/, '') || '/';
    const method = request.method;

    const route = ROUTES[path];
    if (route) {
      if (!route[method]) fail('method_not_allowed', 405);
      return route[method](request, url);
    }

    const session = path.match(/^\/api\/sessions\/([^/]+)(?:\/(hint|answer|abandon))?$/);
    if (session) {
      const [, id, action] = session;
      if (!action) {
        if (method !== 'GET') fail('method_not_allowed', 405);
        return getSession(id, request, url);
      }
      if (method !== 'POST') fail('method_not_allowed', 405);
      if (action === 'hint') return useHint(id, request);
      if (action === 'abandon') return abandonSession(id, request);
      return submitAnswer(id, request);
    }

    if (path.startsWith('/api/admin/')) {
      if (method !== 'POST') fail('method_not_allowed', 405);
      const handler = Object.prototype.hasOwnProperty.call(ADMIN, path.slice(11)) ? ADMIN[path.slice(11)] : null;
      if (!handler) fail('not_found', 404);
      const body = await adminBody(request);
      return handler(body);
    }

    fail('not_found', 404);
  };
}
