export const API = '/functions/v1/app';

const PATHS = {
  mail: '<rect x="2.5" y="4.2" width="15" height="11.6" rx="2.2" stroke="currentColor" stroke-width="1.5"/><path d="M3.2 5.6L10 10.3l6.8-4.7" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  sms: '<rect x="5.2" y="2.2" width="9.6" height="15.6" rx="2.4" stroke="currentColor" stroke-width="1.5"/><path d="M8.4 15.2h3.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  flag: '<path d="M5.4 3.2v13.6M5.4 4.2h9.2l-1.9 3.1 1.9 3.1H5.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  check: '<path d="M4 10.6l3.6 3.6L16 5.8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
  cross: '<path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  arrowRight: '<path d="M4 10h11M10.6 5.4L15.2 10l-4.6 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  arrowLeft: '<path d="M16 10H5M9.4 5.4L4.8 10l4.6 4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  shield: '<path d="M10 2.8l5.8 2.1v4.5c0 3.6-2.4 6.4-5.8 7.8-3.4-1.4-5.8-4.2-5.8-7.8V4.9L10 2.8z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  link: '<path d="M8.2 11.8l3.6-3.6M7.3 12.7l-1 1a2.6 2.6 0 0 1-3.7-3.7l2.1-2.1a2.6 2.6 0 0 1 3.7 0M12.7 7.3l1-1a2.6 2.6 0 0 1 3.7 3.7l-2.1 2.1a2.6 2.6 0 0 1-3.7 0" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  file: '<path d="M5.2 2.8h6l3.6 3.6v10.8H5.2V2.8z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M11 2.9v3.8h3.8" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  qr: '<path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3z" stroke="currentColor" stroke-width="1.5"/><path d="M12 12h2v2h-2zM15 15h2v2h-2zM12.5 17h1.5M17 12.5h1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  at: '<circle cx="10" cy="10" r="3" stroke="currentColor" stroke-width="1.5"/><path d="M13 10v1.6a2 2 0 0 0 4 0V10a7 7 0 1 0-2.6 5.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  reply: '<path d="M8.2 5.2L3.4 10l4.8 4.8M3.8 10h6.4c3.2 0 5.8 2.2 5.8 5.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  subject: '<path d="M3.2 5.4h13.6M3.2 10h13.6M3.2 14.6h8.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  search: '<circle cx="8.8" cy="8.8" r="5.2" stroke="currentColor" stroke-width="1.6"/><path d="M12.6 12.6l4 4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  refresh: '<path d="M16.2 9.2A6.4 6.4 0 1 0 16 12.6M16.2 4.6v4.6h-4.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  lock: '<rect x="4.2" y="8.6" width="11.6" height="8.2" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M6.8 8.6V6.8a3.2 3.2 0 0 1 6.4 0v1.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  download: '<path d="M10 3.2v8.4M6.6 8.4L10 11.8l3.4-3.4M4.4 14.4v2.2h11.2v-2.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  info: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M10 9.2v4.4M10 6.6h.01" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
  alert: '<path d="M10 3.2L17.4 16H2.6L10 3.2z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M10 8v3.6M10 13.8h.01" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  clock: '<circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5"/><path d="M10 5.8V10l2.8 1.8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  target: '<circle cx="10" cy="10" r="7" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="3.6" stroke="currentColor" stroke-width="1.5"/><circle cx="10" cy="10" r="1" fill="currentColor"/>',
  users: '<circle cx="7.4" cy="7.2" r="2.8" stroke="currentColor" stroke-width="1.5"/><path d="M2.6 16.2c0-2.7 2.1-4.6 4.8-4.6s4.8 1.9 4.8 4.6M13.4 4.9a2.5 2.5 0 0 1 0 4.8M14.6 11.9c1.7.3 2.9 1.8 2.9 3.9" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  chart: '<path d="M3 16.4V3.6M3 16.4h14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><path d="M6.4 13V9.4M10 13V6.2M13.6 13v-5.4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
  spark: '<path d="M10 3.2l1.7 4.6 4.9.3-3.8 3 1.3 4.7L10 13l-4.1 2.8 1.3-4.7-3.8-3 4.9-.3L10 3.2z" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"/>',
  trophy: '<path d="M6.2 3.4h7.6v4.2a3.8 3.8 0 0 1-7.6 0V3.4z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M6.2 4.6H3.6v1.6a2.6 2.6 0 0 0 2.6 2.6M13.8 4.6h2.6v1.6a2.6 2.6 0 0 1-2.6 2.6M10 11.4V15M7 16.6h6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  card: '<rect x="2.6" y="4.6" width="14.8" height="10.8" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M2.8 8.2h14.4M5.6 12.4h3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  eye: '<path d="M2.4 10S5 5.6 10 5.6 17.6 10 17.6 10 15 14.4 10 14.4 2.4 10 2.4 10z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><circle cx="10" cy="10" r="2.4" stroke="currentColor" stroke-width="1.5"/>',
  plus: '<path d="M10 4v12M4 10h12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  copy: '<rect x="7.2" y="3.4" width="9.4" height="11.2" rx="1.8" stroke="currentColor" stroke-width="1.5"/><path d="M12.8 16.6H5.2a1.8 1.8 0 0 1-1.8-1.8V6.6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  print: '<path d="M6 8V3.6h8V8M6 14.4H4.4A1.8 1.8 0 0 1 2.6 12.6v-2.8A1.8 1.8 0 0 1 4.4 8h11.2a1.8 1.8 0 0 1 1.8 1.8v2.8a1.8 1.8 0 0 1-1.8 1.8H14" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/><rect x="6" y="11.6" width="8" height="5" stroke="currentColor" stroke-width="1.5"/>',
  trash: '<path d="M4.4 6.6h11.2M8 6.6V4.4h4v2.2M6 6.6l.8 9.2h6.4l.8-9.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  edit: '<path d="M12.4 3.8l3.8 3.8M4.2 11.8L3.4 16l4.2-.8 9-9-3.8-3.8-8.6 8.6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  up: '<path d="M10 15.4V4.6M5.6 9L10 4.6 14.4 9" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  down: '<path d="M10 4.6v10.8M5.6 11L10 15.4 14.4 11" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>',
  bold: '<path d="M6 3.6h4.6a3.2 3.2 0 0 1 0 6.4H6zM6 10h5.2a3.2 3.2 0 0 1 0 6.4H6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  award: '<circle cx="10" cy="7.2" r="4.2" stroke="currentColor" stroke-width="1.5"/><path d="M7.2 11l-1 5.7 3.8-2 3.8 2-1-5.7" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  route: '<circle cx="5" cy="5" r="2" stroke="currentColor" stroke-width="1.5"/><circle cx="15" cy="15" r="2" stroke="currentColor" stroke-width="1.5"/><path d="M7 5h3a2 2 0 0 1 2 2v4a2 2 0 0 0 2 2h1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  book: '<path d="M3.2 4.2h4.5a2.3 2.3 0 0 1 2.3 2.3v9.3a2.2 2.2 0 0 0-2.2-2.2H3.2zM16.8 4.2h-4.5A2.3 2.3 0 0 0 10 6.5v9.3a2.2 2.2 0 0 1 2.2-2.2h4.6z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>',
  network: '<circle cx="10" cy="4.2" r="2" stroke="currentColor" stroke-width="1.5"/><circle cx="4.2" cy="14.8" r="2" stroke="currentColor" stroke-width="1.5"/><circle cx="15.8" cy="14.8" r="2" stroke="currentColor" stroke-width="1.5"/><path d="M9 6l-3.8 6.7M11 6l3.8 6.7M6.4 14.8h7.2" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>',
  terminal: '<rect x="2.6" y="3.4" width="14.8" height="13.2" rx="2" stroke="currentColor" stroke-width="1.5"/><path d="M5.5 7l2.1 2-2.1 2M9.6 11h4.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  code: '<path d="M7 5.2L2.8 10 7 14.8M13 5.2l4.2 4.8-4.2 4.8M11.4 3.8l-2.8 12.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>',
  cloud: '<path d="M5.5 15.5h8a3.3 3.3 0 0 0 .5-6.6 4.5 4.5 0 0 0-8.7-1.2 3.9 3.9 0 0 0 .2 7.8z" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>'
};

export const icon = (name, cls = '') => `<svg class="icon ${cls}" viewBox="0 0 20 20" fill="none" aria-hidden="true" focusable="false">${PATHS[name] || ''}</svg>`;
export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

export const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
export const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
export const pct = (part, whole) => (whole ? Math.round((part / whole) * 100) : 0);
export const fmtNumber = value => new Intl.NumberFormat().format(Number(value) || 0);

export class ApiError extends Error {
  constructor(code, status = 0, details = []) {
    super(code);
    this.code = code;
    this.status = status;
    this.details = Array.isArray(details) ? details : [];
  }
}

export function apiMessage(error) {
  const code = error?.code;
  if (code === 'timeout') return 'The server did not answer in time. Check your connection and try again.';
  if (code === 'network') return 'The server could not be reached. Check your connection and try again.';
  if (code === 'trainee_removed') return 'Your training record was removed by an administrator. Create a new account to continue.';
  if (code === 'auth_required') return 'Log in to continue.';
  if (code === 'session_expired') return 'Your session ended. Log in again to continue.';
  if (code === 'invalid_credentials') return 'That email and password did not match an account.';
  if (code === 'email_taken') return 'That email already has an account. Log in instead.';
  if (code === 'database_not_configured') return 'The learning database is not connected yet. Contact your Hookline administrator.';
  if (code === 'database_schema_not_ready') return 'The Hookline database schema needs its included migration. Contact your administrator before retrying.';
  if (code === 'database_unavailable') return 'Hookline could not reach its learning database. Your data was not lost; try again shortly.';
  if (code === 'invalid_password') return 'Use a password of at least 8 characters.';
  if (code === 'invalid_email') return 'Use a valid email address, for example name@gmail.com.';
  if (code === 'invalid_name') return 'Enter a name between 1 and 40 characters.';
  if (code === 'invalid_department') return 'Choose one of the listed departments.';
  if (code === 'payload_too_large') return 'That was too large to save.';
  if (code === 'session_closed') return 'This session is closed. Start a new one from the Train page.';
  if (code === 'session_not_found') return 'That session could not be found.';
  if (code === 'invalid_admin_key') return 'That passcode did not match. Try again.';
  if (code === 'admin_not_configured') return 'The ADMIN_KEY secret is not set for this site. Add it in Site settings, then reload.';
  if (code === 'no_questions') return 'There are no active questions. Enable some in Admin, or restore the built-in set.';
  if (code === 'invalid_question' || code === 'invalid_settings') return 'Some fields need attention. Check the highlighted details.';
  if (code === 'invalid_achievement') return 'Check the achievement name, description, icon and XP reward.';
  if (error?.status === 429) return 'Too many attempts. Wait a moment before trying again.';
  if (error?.status >= 500) return 'The server had a problem. Try again in a moment.';
  return 'Something went wrong. Try again.';
}

export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

export async function api(path, { method = 'GET', body, timeout = 20000 } = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);
  try {
    const init = { method, signal: controller.signal, headers: {} };
    if (state.identity?.token) {
      init.headers.authorization = `Bearer ${state.identity.token}`;
      init.headers['x-hookline-token'] = state.identity.token;
    }
    if (body !== undefined) {
      init.headers['content-type'] = 'application/json';
      init.body = JSON.stringify(body);
    }
    const response = await fetch(`${API}${path}`, init);
    const text = await response.text();
    let data = null;
    if (text) {
      try {
        data = JSON.parse(text);
      } catch {
        throw new ApiError('bad_response', response.status);
      }
    }
    if (!response.ok) throw new ApiError(data?.error || 'request_failed', response.status, data?.details);
    return data;
  } catch (error) {
    if (error.name === 'AbortError') throw new ApiError('timeout', 0);
    if (error instanceof ApiError) throw error;
    throw new ApiError('network', 0);
  } finally {
    clearTimeout(timer);
  }
}

/* ---------------------------------------------------------------- */
/* Identity                                                          */
/* ---------------------------------------------------------------- */

const ID_KEY = 'hookline.session.v1';

function loadIdentity() {
  try {
    localStorage.removeItem('hookline.trainee.v1');
    const raw = localStorage.getItem(ID_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed.id === 'string' && parsed.id.length === 36
      && typeof parsed.token === 'string' && parsed.token.length >= 32) {
      return { id: parsed.id, name: parsed.name || '', token: parsed.token };
    }
  } catch { /* ignore corrupt storage */ }
  return null;
}

export function saveIdentity(identity) {
  state.identity = identity;
  try {
    if (identity) localStorage.setItem(ID_KEY, JSON.stringify(identity));
    else localStorage.removeItem(ID_KEY);
  } catch { /* storage blocked */ }
  paintChip();
}

export function clearIdentity() {
  saveIdentity(null);
  state.me = null;
}

export const newId = () => crypto.randomUUID();

export const state = {
  config: null,
  me: null,
  learning: null,
  identity: loadIdentity(),
  boardTab: 'people',
  play: null,
  admin: {
    key: '',
    tab: 'overview',
    data: null,
    loading: false,
    error: null
  }
};

export function initialsOf(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '–';
  return parts.slice(0, 2).map(part => part[0]).join('').toUpperCase();
}

export function paintChip() {
  const name = state.me?.profile?.displayName || state.identity?.name || '';
  $('#profile-avatar').textContent = name ? initialsOf(name) : '–';
  $('#profile-name').textContent = name || 'Signed out';
  const sub = state.me
    ? `${fmtNumber(state.me.progression?.xp || 0)} XP · ${state.me.progression?.level.title || 'Beginner'}`
    : (state.identity ? 'Open your record' : 'Log in or create an account');
  $('#profile-sub').textContent = sub;
  const chip = $('#profile-chip');
  if (chip) {
    chip.href = state.identity ? '#/profile' : '#/login';
    chip.setAttribute('aria-label', state.identity ? 'Open your training record' : 'Log in or create an account');
  }
  const toggle = $('#account-toggle');
  const menu = $('#account-menu');
  if (toggle) toggle.hidden = !state.identity;
  if (menu && !state.identity) menu.hidden = true;
  const nav = [...document.querySelectorAll('[data-nav]')];
  const current = (location.hash || '#/home').split('/')[1] || 'home';
  for (const link of nav) {
    const target = link.dataset.nav;
    const active = target === current || (current === 'session' && target === 'train')
      || (current === 'records' && target === 'profile') || (current === 'admin' && target === 'admin');
    link.classList.toggle('is-active', active);
    if (active) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

export async function loadConfig() {
  if (state.config) return state.config;
  state.config = await api('/api/config');
  return state.config;
}

export async function refreshMe({ quiet = false } = {}) {
  if (!state.identity) {
    state.me = null;
    paintChip();
    return null;
  }
  try {
    state.me = await api('/api/me');
    saveIdentity({ id: state.identity.id, name: state.me.profile.displayName, token: state.identity.token });
    return state.me;
  } catch (error) {
    if (error.code === 'auth_required' || error.code === 'session_expired') {
      clearIdentity();
      if (!quiet) toast('Please log in to continue.', 'error');
      return null;
    }
    if (error.code === 'trainee_removed' || error.status === 404) {
      clearIdentity();
      if (!quiet) toast('Your account was removed by an administrator. Create a new one to continue.', 'error');
      return null;
    }
    if (!quiet) toast(apiMessage(error), 'error');
    paintChip();
    return null;
  }
}

/* ---------------------------------------------------------------- */
/* Formatting                                                        */
/* ---------------------------------------------------------------- */

export function fmtWhen(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso) {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'just now';
  const min = Math.floor(ms / 60000);
  if (min < 1) return 'just now';
  if (min < 60) return `${min}m ago`;
  const hrs = Math.floor(min / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

export function fmtDay(dateStr) {
  const date = new Date(`${dateStr}T00:00:00Z`);
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

export function fmtDuration(ms) {
  const seconds = Math.round((Number(ms) || 0) / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes}m ${seconds % 60}s`;
}

export function scoreTone(score) {
  if (score >= 80) return 'mint';
  if (score >= 55) return 'blue';
  if (score >= 35) return 'warn';
  return 'coral';
}

export function letterOf(score) {
  if (score >= 90) return 'A';
  if (score >= 80) return 'B';
  if (score >= 70) return 'C';
  if (score >= 60) return 'D';
  return 'E';
}

/* ---------------------------------------------------------------- */
/* Chrome                                                            */
/* ---------------------------------------------------------------- */

export function toast(message, tone = 'info') {
  const node = document.createElement('div');
  node.className = `toast toast-${tone}`;
  node.innerHTML = `${icon(tone === 'error' ? 'alert' : tone === 'success' ? 'check' : 'info')}<span>${esc(message)}</span>`;
  $('#toasts').append(node);
  requestAnimationFrame(() => node.classList.add('is-in'));
  setTimeout(() => {
    node.classList.remove('is-in');
    setTimeout(() => node.remove(), 260);
  }, 4400);
}

export function openModal(html, { label = 'Dialog' } = {}) {
  const dialog = $('#modal');
  dialog.setAttribute('aria-label', label);
  dialog.innerHTML = html;
  if (!dialog.open) dialog.showModal();
  return dialog;
}

export function closeModal() {
  const dialog = $('#modal');
  if (dialog.open) dialog.close();
}

export function confirmDialog({ title, body = '', confirm = 'Continue', cancel = 'Cancel', tone = 'primary' }) {
  return new Promise(resolve => {
    const dialog = openModal(`
      <div class="modal-card">
        <p class="eyebrow">Confirm</p>
        <h2>${esc(title)}</h2>
        ${body ? `<div class="modal-body">${body}</div>` : ''}
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" data-dialog="no">${esc(cancel)}</button>
          <button class="btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}" type="button" data-dialog="yes">${esc(confirm)}</button>
        </div>
      </div>`, { label: title });
    const done = value => {
      dialog.onclick = null;
      dialog.oncancel = null;
      dialog.close();
      resolve(value);
    };
    dialog.onclick = event => {
      const button = event.target.closest('[data-dialog]');
      if (button) done(button.dataset.dialog === 'yes');
    };
    dialog.oncancel = event => {
      event.preventDefault();
      done(false);
    };
  });
}

export function infoDialog({ title, body, kicker = 'Note' }) {
  const dialog = openModal(`
    <div class="modal-card">
      <p class="eyebrow">${esc(kicker)}</p>
      <h2>${esc(title)}</h2>
      <div class="modal-body">${body}</div>
      <div class="modal-actions">
        <button class="btn btn-primary" type="button" data-dialog="no">Close</button>
      </div>
    </div>`, { label: title });
  dialog.onclick = event => {
    if (event.target.closest('[data-dialog]')) dialog.close();
  };
}

export function qrSvg(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i += 1) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  const rand = () => {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
  const N = 21;
  const finder = (x, y, ox, oy) => {
    const dx = x - ox; const dy = y - oy;
    if (dx < 0 || dy < 0 || dx > 6 || dy > 6) return null;
    if (dx === 0 || dx === 6 || dy === 0 || dy === 6) return true;
    if (dx === 1 || dx === 5 || dy === 1 || dy === 5) return false;
    return true;
  };
  let rects = '';
  for (let y = 0; y < N; y += 1) {
    for (let x = 0; x < N; x += 1) {
      let on;
      if (x < 7 && y < 7) on = finder(x, y, 0, 0);
      else if (x >= N - 7 && y < 7) on = finder(x, y, N - 7, 0);
      else if (x < 7 && y >= N - 7) on = finder(x, y, 0, N - 7);
      else on = rand() > 0.52;
      if (on) rects += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }
  }
  return `<svg viewBox="0 0 21 21" shape-rendering="crispEdges" aria-hidden="true" focusable="false"><rect width="21" height="21" rx="2" fill="#f2fbff"/><g fill="#062033">${rects}</g></svg>`;
}

export function emptyState({ iconName = 'spark', title, body, action = '' }) {
  return `<div class="empty">
    <span class="empty-icon">${icon(iconName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(body)}</p>
    ${action}
  </div>`;
}

export function loadingBlock(label = 'Loading') {
  return `<div class="loading"><span class="spinner" aria-hidden="true"></span><span>${esc(label)}…</span></div>`;
}

export function meter(value, tone = 'blue', label = '') {
  return `<div class="meter" role="img" aria-label="${esc(label || `${value}%`)}">
    <span class="meter-fill tone-${tone}" style="width:${clamp(Number(value) || 0, 0, 100)}%"></span>
  </div>`;
}
