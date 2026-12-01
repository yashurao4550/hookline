// Question engine shared by every route: validation, variations, scoring and selection.
// Pure functions only; runs in Deno and in the browser test harness.

export const FAMILIES = [
  { id: 'sender', label: 'Sender & branding', color: '#22e6ff', tip: 'Read the full sender address, not just the display name. Compare the domain letter by letter with the one you know, and treat a Reply-To that points somewhere else as a warning.' },
  { id: 'urgency', label: 'Urgency & pressure', color: '#ffd166', tip: 'Deadlines, threats and “act now” wording are designed to rush you. Slow down: real organisations give you time and never punish you for checking.' },
  { id: 'authority', label: 'Authority & context', color: '#a78bfa', tip: 'When a message leans on a boss, IT, HR or an official to skip the normal process, call them back on a number you already trust.' },
  { id: 'links', label: 'Links & destinations', color: '#5b8cff', tip: 'Hover or long-press to see where a link really goes, type known addresses yourself, and be extra careful with QR codes because they hide their destination.' },
  { id: 'files', label: 'Attachments & files', color: '#2dd4bf', tip: 'Confirm unexpected attachments with the sender before opening them, especially .html, .zip, macro-enabled documents and double extensions.' },
  { id: 'data', label: 'Requests for data', color: '#ff5c8a', tip: 'No real team asks for passwords, one-time codes, gift cards or bank-detail changes by email or text. Verify through a separate, trusted channel.' }
];
export const FAMILY_IDS = FAMILIES.map(family => family.id);

export const DEFAULT_DEPARTMENTS = ['Engineering', 'IT', 'Finance', 'HR', 'Sales', 'Marketing', 'Operations', 'Customer Support', 'Legal', 'Leadership', 'Other'];
export const DEFAULT_CONFIG = { departments: DEFAULT_DEPARTMENTS, sessionLength: 10, hintPenalty: 10, bankVersion: 0 };

export const MODES = [
  {
    id: 'easy', label: 'Easy', kicker: 'Guided', difficulty: [1, 2], hints: true, freeHints: true, penaltyFactor: 0,
    blurb: 'Gentle messages, free hints and a debrief that explains every signal.'
  },
  {
    id: 'intermediate', label: 'Intermediate', kicker: 'Standard', difficulty: [1, 2, 3], hints: true, freeHints: false, penaltyFactor: 1,
    blurb: 'Mixed difficulty. Hints are allowed but cost points, like the default lab.'
  },
  {
    id: 'hard', label: 'Hard', kicker: 'Tough', difficulty: [2, 3], hints: true, freeHints: false, penaltyFactor: 2,
    blurb: 'Harder messages and double the hint penalty. Fewer second chances.'
  },
  {
    id: 'insane', label: 'Insane', kicker: 'No help', difficulty: [2, 3], hints: false, freeHints: false, penaltyFactor: 0,
    blurb: 'No hints and no clues before you answer. Only your own inspection.'
  },
  {
    id: 'exam', label: 'Exam', kicker: 'Test', difficulty: [1, 2, 3], hints: false, freeHints: false, penaltyFactor: 0,
    exam: true, passMark: 70,
    blurb: 'No hints, no debrief until the end. Pass mark is 70 points per question on average.'
  }
];
export const MODE_IDS = MODES.map(mode => mode.id);
export const modeById = id => MODES.find(mode => mode.id === id) || MODES[1];

export function modePool(pool, mode) {
  const difficulties = new Set(mode.difficulty);
  return pool.filter(question => difficulties.has(question.difficulty));
}

export function modeHintPenalty(mode, basePenalty) {
  if (!mode.hints) return null;
  if (mode.freeHints) return 0;
  return Math.max(0, Math.round(basePenalty * (mode.penaltyFactor || 1)));
}

export const EXPERIENCE_LEVELS = ['new', 'some', 'confident'];
export const TRAINING_HISTORY = ['never', 'long_ago', 'recent'];
export const LEARNING_STYLES = ['read', 'watch', 'practice'];
export const EXPERIENCE_LABELS = { new: 'New to this', some: 'Some awareness', confident: 'Confident' };
export const TRAINING_LABELS = { never: 'Never trained', long_ago: 'A while ago', recent: 'Recently trained' };

export function validateOnboarding(raw) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) return null;
  const confidence = Number(raw.confidence);
  return {
    experience: EXPERIENCE_LEVELS.includes(raw.experience) ? raw.experience : null,
    trainedBefore: TRAINING_HISTORY.includes(raw.trainedBefore) ? raw.trainedBefore : null,
    confidence: Number.isInteger(confidence) && confidence >= 1 && confidence <= 5 ? confidence : null,
    learningStyle: LEARNING_STYLES.includes(raw.learningStyle) ? raw.learningStyle : null
  };
}

const GLOBALS = ['first', 'time', 'weekday', 'ref', 'code'];
const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const ID_RE = /^[a-z0-9][a-z0-9-]{2,47}$/;
const VAR_RE = /^[a-z][a-zA-Z0-9]{0,19}$/;
const TOKEN_RE = /\{\{\s*([A-Za-z][A-Za-z0-9]*)(?:\.([A-Za-z][A-Za-z0-9]*))?\s*\}\}/g;
const HOST = '(?:[\\p{L}\\p{N}](?:[\\p{L}\\p{N}-]{0,61}[\\p{L}\\p{N}])?\\.)+example';
const URL_RE = new RegExp(`^https://${HOST}(?::\\d{2,5})?(?:[/?#][^\\s<>"]*)?$`, 'iu');
const EMAIL_RE = new RegExp(`^[\\p{L}\\p{N}._%+-]{1,64}@${HOST}$`, 'iu');
const SMS_RE = /^[A-Za-z0-9+() -]{3,20}$/;
const REAL_DOMAIN_RE = /(?:^|[^\p{L}\p{N}.-])(?:[\p{L}\p{N}-]+\.)+(?:com|net|org|io|co|gov|edu|info|biz|app|dev|me|us|uk|ly|xyz|online|site|top|ru|cn|de|ai|gg|tv|au|ca|fr|nl|br|jp|link|shop|store|live|cloud)(?![\p{L}\p{N}-])/iu;

export const random = () => {
  const value = new Uint32Array(1);
  crypto.getRandomValues(value);
  return value[0] / 4294967296;
};
const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const digits = (count, rng) => Array.from({ length: count }, (_, i) => String(i === 0 ? 1 + Math.floor(rng() * 9) : Math.floor(rng() * 10))).join('');

export function firstName(displayName) {
  const word = String(displayName || '').trim().split(/\s+/)[0] || '';
  const clean = word.replace(/[^\p{L}\p{M}'’-]/gu, '').slice(0, 24);
  return clean || 'there';
}

export function makeScope(vars, { name, rng = random } = {}) {
  const hour = 7 + Math.floor(rng() * 11);
  const minute = String(Math.floor(rng() * 60)).padStart(2, '0');
  const letters = String.fromCharCode(65 + Math.floor(rng() * 26), 65 + Math.floor(rng() * 26));
  const scope = {
    first: firstName(name),
    time: `${hour > 12 ? hour - 12 : hour}:${minute} ${hour >= 12 ? 'PM' : 'AM'}`,
    weekday: pick(WEEKDAYS, rng),
    ref: `${letters}-${digits(5, rng)}`,
    code: digits(6, rng)
  };
  for (const [key, options] of Object.entries(vars || {})) scope[key] = pick(options, rng);
  return scope;
}

function fill(text, scope) {
  return text.replace(TOKEN_RE, (match, name, key) => {
    const value = scope[name];
    if (key) return value && typeof value === 'object' && typeof value[key] === 'string' ? value[key] : match;
    return typeof value === 'string' ? value : match;
  });
}

function mapStrings(value, fn) {
  if (typeof value === 'string') return fn(value);
  if (Array.isArray(value)) return value.map(item => mapStrings(item, fn));
  if (value && typeof value === 'object') {
    const out = {};
    for (const [key, item] of Object.entries(value)) {
      if (key === 'vars') continue;
      out[key] = key === 'id' ? item : mapStrings(item, fn);
    }
    return out;
  }
  return value;
}

export function renderQuestion(question, scope) {
  return mapStrings(question, text => fill(text, scope));
}

function walkStrings(value, path, visit) {
  if (typeof value === 'string') visit(value, path);
  else if (Array.isArray(value)) value.forEach((item, i) => walkStrings(item, `${path}[${i + 1}]`, visit));
  else if (value && typeof value === 'object') {
    for (const [key, item] of Object.entries(value)) {
      if (key === 'vars' || key === 'id') continue;
      walkStrings(item, path ? `${path}.${key}` : key, visit);
    }
  }
}

export function partsOf(question) {
  const parts = [{ target: 'sender', kind: 'sender', flag: question.from.flag || null }];
  if (question.replyTo) parts.push({ target: 'replyto', kind: 'replyto', flag: question.replyTo.flag || null });
  if (question.subject) parts.push({ target: 'subject', kind: 'subject', flag: question.subject.flag || null });
  question.body.forEach((block, i) => parts.push({ target: `b${i}`, kind: block.type, flag: block.flag || null }));
  (question.attachments || []).forEach((file, i) => parts.push({ target: `a${i}`, kind: 'attachment', flag: file.flag || null }));
  return parts;
}

function sampleScopes(vars) {
  const base = { first: 'Alex', time: '9:41 AM', weekday: 'Tuesday', ref: 'QK-48213', code: '482913' };
  const names = Object.keys(vars || {});
  const firsts = Object.fromEntries(names.map(name => [name, vars[name][0]]));
  const scopes = [{ ...base, ...firsts }];
  for (const name of names) {
    for (let i = 1; i < vars[name].length; i += 1) scopes.push({ ...base, ...firsts, [name]: vars[name][i] });
  }
  return scopes;
}

function cleanText(value, multiline) {
  let out = value.replace(/\r\n?/g, '\n');
  if (multiline) {
    out = out.replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, ' ').replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
  } else {
    out = out.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ');
  }
  return out.trim();
}

export function validateQuestion(raw) {
  const errors = [];
  const err = (path, message) => { if (errors.length < 40) errors.push(`${path}: ${message}`); };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { question: null, errors: ['question: must be an object'] };

  const text = (value, path, max, { required = true, multiline = false } = {}) => {
    if (value === undefined || value === null || value === '') {
      if (required) err(path, 'is required');
      return '';
    }
    if (typeof value !== 'string') { err(path, 'must be text'); return ''; }
    const out = cleanText(value, multiline);
    if (!out && required) err(path, 'is required');
    if (out.length > max) err(path, `must be ${max} characters or fewer`);
    return out;
  };
  const addFlag = (target, flag, path) => {
    if (flag === undefined || flag === null || flag === false) return;
    if (typeof flag !== 'object' || Array.isArray(flag)) { err(path, 'must be an object'); return; }
    let family = flag.family;
    if (!FAMILY_IDS.includes(family)) { err(`${path}.family`, `must be one of ${FAMILY_IDS.join(', ')}`); family = 'sender'; }
    target.flag = {
      label: text(flag.label, `${path}.label`, 60),
      family,
      explain: text(flag.explain, `${path}.explain`, 300),
      verify: text(flag.verify, `${path}.verify`, 220)
    };
  };

  const q = {};
  q.id = typeof raw.id === 'string' ? raw.id.trim().toLowerCase() : '';
  if (!ID_RE.test(q.id)) err('id', 'use 3–48 lowercase letters, numbers or dashes, starting with a letter or number');
  q.title = text(raw.title, 'title', 80);
  q.theme = text(raw.theme, 'theme', 40);
  q.channel = raw.channel === 'sms' || raw.channel === 'email' ? raw.channel : (err('channel', 'must be email or sms'), 'email');
  q.difficulty = [1, 2, 3].includes(raw.difficulty) ? raw.difficulty : (err('difficulty', 'must be 1, 2 or 3'), 1);
  q.risk = raw.risk === 'phish' || raw.risk === 'safe' ? raw.risk : (err('risk', 'must be phish or safe'), 'phish');
  const context = text(raw.context, 'context', 240, { required: false, multiline: true });
  if (context) q.context = context;

  const vars = validateVars(raw.vars, err);
  if (vars) q.vars = vars;

  const from = raw.from && typeof raw.from === 'object' ? raw.from : (err('from', 'is required'), {});
  q.from = { name: text(from.name, 'from.name', 80), address: text(from.address, 'from.address', 120) };
  addFlag(q.from, from.flag, 'from.flag');

  q.replyTo = null;
  if (raw.replyTo && (raw.replyTo.address || raw.replyTo.flag)) {
    if (q.channel === 'sms') err('replyTo', 'text messages have no reply-to');
    q.replyTo = { address: text(raw.replyTo.address, 'replyTo.address', 120) };
    addFlag(q.replyTo, raw.replyTo.flag, 'replyTo.flag');
  }

  q.to = text(raw.to, 'to', 80, { required: false }) || (q.channel === 'sms' ? 'You' : 'you@acme-works.example');

  q.subject = null;
  if (raw.subject && (raw.subject.text || raw.subject.flag)) {
    if (q.channel === 'sms') err('subject', 'text messages have no subject');
    q.subject = { text: text(raw.subject.text, 'subject.text', 140) };
    addFlag(q.subject, raw.subject.flag, 'subject.flag');
  } else if (q.channel === 'email') err('subject', 'is required for email');

  q.date = text(raw.date, 'date', 40, { required: false }) || 'Today, {{time}}';

  const body = Array.isArray(raw.body) ? raw.body : (err('body', 'must be a list'), []);
  if (body.length < 1 || body.length > 12) err('body', 'needs between 1 and 12 blocks');
  q.body = body.slice(0, 12).map((block, i) => {
    const path = `body[${i + 1}]`;
    const type = block && typeof block === 'object' ? block.type : undefined;
    let out;
    if (type === 'p') out = { type, text: text(block.text, `${path}.text`, 600, { multiline: true }) };
    else if (type === 'button') out = { type, label: text(block.label, `${path}.label`, 60), url: text(block.url, `${path}.url`, 300) };
    else if (type === 'link') out = { type, text: text(block.text, `${path}.text`, 160), url: text(block.url, `${path}.url`, 300) };
    else if (type === 'signature') {
      const lines = Array.isArray(block.lines) ? block.lines.filter(line => typeof line !== 'string' || line.trim()) : [];
      if (lines.length < 1 || lines.length > 5) err(`${path}.lines`, 'needs 1–5 lines');
      out = { type, lines: lines.slice(0, 5).map((line, j) => text(line, `${path}.lines[${j + 1}]`, 100)) };
    } else if (type === 'qr') out = { type, caption: text(block.caption, `${path}.caption`, 160), url: text(block.url, `${path}.url`, 300) };
    else {
      err(`${path}.type`, 'must be p, button, link, signature or qr');
      out = { type: 'p', text: '' };
    }
    if (q.channel === 'sms' && out.type !== 'p' && out.type !== 'link') err(path, 'text messages can only contain paragraphs and links');
    addFlag(out, block && block.flag, `${path}.flag`);
    return out;
  });

  const attachments = raw.attachments === undefined || raw.attachments === null ? [] : Array.isArray(raw.attachments) ? raw.attachments : (err('attachments', 'must be a list'), []);
  if (attachments.length > 4) err('attachments', 'at most 4 attachments');
  if (q.channel === 'sms' && attachments.length) err('attachments', 'text messages can’t have attachments');
  q.attachments = attachments.slice(0, 4).map((file, i) => {
    const out = { name: text(file && file.name, `attachments[${i + 1}].name`, 80), size: text(file && file.size, `attachments[${i + 1}].size`, 20, { required: false }) };
    addFlag(out, file && file.flag, `attachments[${i + 1}].flag`);
    return out;
  });

  const verified = raw.verified === undefined || raw.verified === null ? [] : Array.isArray(raw.verified) ? raw.verified : (err('verified', 'must be a list'), []);
  q.verified = q.risk === 'safe'
    ? verified.slice(0, 5).map((item, i) => ({ label: text(item && item.label, `verified[${i + 1}].label`, 60), detail: text(item && item.detail, `verified[${i + 1}].detail`, 220) }))
    : [];

  q.hint = text(raw.hint, 'hint', 220);
  q.lesson = text(raw.lesson, 'lesson', 360, { multiline: true });

  const flagCount = partsOf(q).filter(part => part.flag).length;
  if (q.risk === 'phish') {
    if (flagCount < 1) err('red flags', 'a phishing message needs at least one red flag');
    if (flagCount > 8) err('red flags', 'use at most 8 red flags');
  } else {
    if (flagCount) err('red flags', 'a safe message can’t have red flags; remove them or mark it as phishing');
    if (!q.verified.length) err('verified', 'add at least one reason the message is legitimate');
  }

  const declared = q.vars || {};
  walkStrings(q, '', (value, path) => {
    for (const [token, name, key] of value.matchAll(TOKEN_RE)) {
      if (GLOBALS.includes(name)) {
        if (key) err(path, `${token} is not a valid placeholder`);
      } else if (!(name in declared)) {
        err(path, `unknown placeholder ${token}`);
      } else {
        const option = declared[name][0];
        if (typeof option === 'string' && key) err(path, `${token}: {{${name}}} has no fields`);
        if (typeof option === 'object' && !key) err(path, `${token}: pick a field, like {{${name}.${Object.keys(option)[0]}}}`);
        if (typeof option === 'object' && key && !(key in option)) err(path, `${token}: unknown field “${key}”`);
      }
    }
  });

  if (!errors.length) {
    for (const scope of sampleScopes(q.vars)) {
      checkRendered(renderQuestion(q, scope), err);
      if (errors.length) break;
    }
  }
  return { question: errors.length ? null : q, errors };
}

function validateVars(raw, err) {
  if (raw === undefined || raw === null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) { err('vars', 'must be an object'); return null; }
  const names = Object.keys(raw);
  if (names.length > 6) err('vars', 'use at most 6 variables');
  const out = {};
  const clean = (value, path) => {
    if (typeof value !== 'string') { err(path, 'must be text'); return ''; }
    const text = cleanText(value, false);
    if (!text) err(path, 'is required');
    if (text.length > 100) err(path, 'must be 100 characters or fewer');
    return text;
  };
  for (const name of names.slice(0, 6)) {
    if (!VAR_RE.test(name) || GLOBALS.includes(name)) { err(`vars.${name}`, 'invalid or reserved variable name'); continue; }
    const options = raw[name];
    if (!Array.isArray(options) || options.length < 1 || options.length > 8) { err(`vars.${name}`, 'needs 1–8 options'); continue; }
    const first = options[0];
    if (typeof first === 'string') {
      out[name] = options.map((option, i) => clean(option, `vars.${name}[${i + 1}]`));
    } else if (first && typeof first === 'object' && !Array.isArray(first)) {
      const keys = Object.keys(first);
      if (!keys.length || keys.length > 6 || keys.some(key => !VAR_RE.test(key))) { err(`vars.${name}`, 'options need 1–6 simple field names'); continue; }
      out[name] = options.map((option, i) => {
        const path = `vars.${name}[${i + 1}]`;
        if (!option || typeof option !== 'object' || Array.isArray(option) || Object.keys(option).length !== keys.length || keys.some(key => !(key in option))) {
          err(path, `must have exactly the fields ${keys.join(', ')}`);
          return Object.fromEntries(keys.map(key => [key, '']));
        }
        return Object.fromEntries(keys.map(key => [key, clean(option[key], `${path}.${key}`)]));
      });
    } else {
      err(`vars.${name}`, 'options must be text or objects');
    }
  }
  return Object.keys(out).length ? out : null;
}

function checkRendered(q, err) {
  walkStrings(q, '', (value, path) => {
    if (value.includes('{{') || value.includes('}}')) err(path, 'has a broken {{placeholder}}');
    if (!path.startsWith('attachments') && REAL_DOMAIN_RE.test(value)) err(path, 'mentions a real-looking domain; use a .example domain so nothing can reach a real site');
  });
  if (q.channel === 'email') {
    if (!EMAIL_RE.test(q.from.address)) err('from.address', 'must be an email address on a .example domain');
    if (q.replyTo && !EMAIL_RE.test(q.replyTo.address)) err('replyTo.address', 'must be an email address on a .example domain');
  } else if (!SMS_RE.test(q.from.address)) {
    err('from.address', 'must be a phone number, short code or 3–20 character sender id');
  }
  q.body.forEach((block, i) => {
    if ((block.type === 'button' || block.type === 'link' || block.type === 'qr') && !URL_RE.test(block.url)) {
      err(`body[${i + 1}].url`, 'must start with https:// and use a .example domain');
    }
  });
}

export function scoreAnswer(question, verdict, flagged, { hintUsed = false, hintPenalty = 0 } = {}) {
  const parts = partsOf(question);
  const valid = new Set(parts.map(part => part.target));
  const picked = [...new Set((Array.isArray(flagged) ? flagged : []).filter(target => typeof target === 'string' && valid.has(target)))];
  const flags = parts.filter(part => part.flag);
  const flagTargets = new Set(flags.map(part => part.target));
  const found = flags.filter(part => picked.includes(part.target));
  const falseFlags = picked.filter(target => !flagTargets.has(target));
  const correct = verdict === question.risk;
  let score;
  if (question.risk === 'safe' || !flags.length) {
    score = correct ? 100 - Math.min(30, falseFlags.length * 10) : 0;
  } else {
    score = (correct ? 60 : 0) + 40 * (found.length / flags.length) - Math.min(20, falseFlags.length * 10);
  }
  if (hintUsed) score -= hintPenalty;
  score = Math.max(0, Math.min(100, Math.round(score)));
  return {
    correct,
    score,
    flagged: picked,
    falseFlags,
    indicatorsTotal: flags.length,
    indicatorsFound: found.length,
    results: flags.map(part => ({ target: part.target, family: part.flag.family, label: part.flag.label, found: picked.includes(part.target) }))
  };
}

export function publicMessage(question) {
  return {
    channel: question.channel,
    context: question.context || null,
    from: { name: question.from.name, address: question.from.address },
    replyTo: question.replyTo ? { address: question.replyTo.address } : null,
    to: question.to,
    subject: question.subject ? question.subject.text : null,
    date: question.date,
    body: question.body.map(block => {
      if (block.type === 'p') return { type: 'p', text: block.text };
      if (block.type === 'button') return { type: 'button', label: block.label, url: block.url };
      if (block.type === 'link') return { type: 'link', text: block.text, url: block.url };
      if (block.type === 'signature') return { type: 'signature', lines: block.lines };
      return { type: 'qr', caption: block.caption };
    }),
    attachments: (question.attachments || []).map(file => ({ name: file.name, size: file.size || '' }))
  };
}

export function revealOf(question) {
  const flags = {};
  for (const part of partsOf(question)) if (part.flag) flags[part.target] = part.flag;
  const qr = {};
  question.body.forEach((block, i) => { if (block.type === 'qr') qr[`b${i}`] = block.url; });
  return {
    risk: question.risk,
    title: question.title,
    theme: question.theme,
    difficulty: question.difficulty,
    flags,
    verified: question.verified || [],
    lesson: question.lesson,
    hint: question.hint,
    qr
  };
}

function shuffle(list, rng) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Unseen questions first, then the least-practised and least-recent ones; keeps a phish/safe mix.
export function pickQuestions(pool, history, length, rng = random) {
  const ranked = shuffle(pool, rng).sort((a, b) => {
    const ha = history.get(a.id);
    const hb = history.get(b.id);
    if (!ha || !hb) return (ha ? 1 : 0) - (hb ? 1 : 0);
    if (ha.count !== hb.count) return ha.count - hb.count;
    return ha.last < hb.last ? -1 : ha.last > hb.last ? 1 : 0;
  });
  const chosen = ranked.slice(0, length);
  if (chosen.length >= 3) {
    for (const need of ['safe', 'phish']) {
      if (chosen.some(item => item.risk === need)) continue;
      const candidate = ranked.slice(length).find(item => item.risk === need);
      if (candidate) chosen[chosen.length - 1] = candidate;
    }
  }
  return shuffle(chosen, rng);
}

export function validateSettings(raw) {
  const errors = [];
  if (!raw || typeof raw !== 'object') return { settings: null, errors: ['settings: must be an object'] };
  const departments = [];
  if (!Array.isArray(raw.departments)) errors.push('departments: must be a list');
  else {
    for (const value of raw.departments) {
      if (typeof value !== 'string') { errors.push('departments: names must be text'); break; }
      const name = cleanText(value, false);
      if (!name) continue;
      if (name.length > 40) { errors.push(`departments: “${name.slice(0, 20)}…” is longer than 40 characters`); continue; }
      if (!departments.some(existing => existing.toLowerCase() === name.toLowerCase())) departments.push(name);
    }
    if (!departments.length) errors.push('departments: add at least one department');
    if (departments.length > 30) errors.push('departments: use at most 30 departments');
  }
  const sessionLength = Number(raw.sessionLength);
  if (!Number.isInteger(sessionLength) || sessionLength < 3 || sessionLength > 20) errors.push('sessionLength: must be a whole number from 3 to 20');
  const hintPenalty = Number(raw.hintPenalty);
  if (!Number.isInteger(hintPenalty) || hintPenalty < 0 || hintPenalty > 50) errors.push('hintPenalty: must be a whole number from 0 to 50');
  return { settings: errors.length ? null : { departments, sessionLength, hintPenalty }, errors };
}

export function normalizeConfig(raw) {
  const config = raw && typeof raw === 'object' ? raw : {};
  const departments = Array.isArray(config.departments) && config.departments.length
    ? config.departments.filter(name => typeof name === 'string' && name.trim())
    : DEFAULT_DEPARTMENTS;
  return {
    departments: departments.length ? departments : DEFAULT_DEPARTMENTS,
    sessionLength: Number.isInteger(config.sessionLength) ? Math.min(20, Math.max(3, config.sessionLength)) : DEFAULT_CONFIG.sessionLength,
    hintPenalty: Number.isInteger(config.hintPenalty) ? Math.min(50, Math.max(0, config.hintPenalty)) : DEFAULT_CONFIG.hintPenalty,
    bankVersion: Number.isInteger(config.bankVersion) ? config.bankVersion : 0
  };
}
