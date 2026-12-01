import {
  api, apiMessage, $, $$, esc, icon, state, toast, confirmDialog, infoDialog,
  loadConfig, fmtWhen, timeAgo, fmtNumber, pct, meter, openModal, closeModal,
  emptyState, loadingBlock, clamp
} from './core.js';
import { renderMessage } from './message.js';

const TABS = [
  ['overview', 'Overview', 'chart'],
  ['questions', 'Questions', 'subject'],
  ['trainees', 'Trainees', 'users'],
  ['sessions', 'Sessions', 'clock'],
  ['achievements', 'Achievements', 'award'],
  ['settings', 'Settings', 'lock']
];
let editor = null;
let previewTimer = null;

const EXP_LABELS = { new: 'New to this', some: 'Some awareness', confident: 'Confident' };
const HIST_LABELS = { never: 'Never trained', long_ago: 'Trained a while ago', recent: 'Recently trained' };
const STYLE_LABELS = { read: 'Reading', watch: 'Watching', practice: 'Practising' };
const modeName = id => {
  const value = String(id || 'intermediate');
  return value.charAt(0).toUpperCase() + value.slice(1);
};

/* ------------------------------------------------------------------ */
/* Core plumbing                                                       */
/* ------------------------------------------------------------------ */

async function adminCall(action, body = {}) {
  try {
    return await api(`/api/admin/${action}`, { method: 'POST', body: { key: state.admin.key, ...body } });
  } catch (error) {
    if (error.code === 'invalid_admin_key') {
      state.admin.key = '';
      lockScreen('That passcode did not match. Try again.');
    }
    throw error;
  }
}

function note(message, tone = 'error') {
  return `<div class="inline-note is-${tone}">${icon(tone === 'error' ? 'alert' : 'info')} ${esc(message)}</div>`;
}

export async function renderAdmin({ route = 'dashboard', id = null } = {}) {
  if (!state.admin.key) {
    lockScreen();
    return;
  }
  if (route === 'editor') {
    await openEditor(id || 'new');
    return;
  }
  dashboard();
}

/* ------------------------------------------------------------------ */
/* Lock screen                                                         */
/* ------------------------------------------------------------------ */

function lockScreen(message = '') {
  $('#view').innerHTML = `
  <section class="admin-lock">
    <div class="card lock-card">
      <span class="lock-ico">${icon('lock')}</span>
      <p class="eyebrow">Administration</p>
      <h1>Admin console</h1>
      <p class="muted">Enter the site admin passcode. It stays in memory only while this console is unlocked and is sent only to the protected server API.</p>
      ${message ? note(message) : ''}
      <form id="admin-lock-form" class="stack">
        <label class="field has-password-toggle">
          <span>Passcode</span>
          <input name="key" type="password" autocomplete="current-password" required placeholder="ADMIN_KEY" autofocus>
          <button class="password-toggle" type="button" data-admin-password-toggle>Show</button>
        </label>
        <button class="btn btn-primary btn-lg" type="submit">Unlock console${icon('arrowRight')}</button>
      </form>
      <p class="fineprint">Set or rotate the passcode in Site settings → Environment variables under <code>ADMIN_KEY</code>, then reload.</p>
    </div>
  </section>`;

  $('#admin-lock-form').addEventListener('submit', async event => {
    event.preventDefault();
    const key = String(new FormData(event.currentTarget).get('key') || '').trim();
    if (!key) return;
    const button = event.currentTarget.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Checking…';
    try {
      state.admin.key = key;
      state.admin.data = await adminCall('overview');
      state.admin.tab = 'overview';
      toast('Admin console unlocked.', 'success');
      dashboard();
    } catch (error) {
      if (error.code !== 'invalid_admin_key') {
        state.admin.key = '';
        lockScreen(apiMessage(error));
      }
    }
  });
  const keyInput = $('#admin-lock-form input[name="key"]');
  $('[data-admin-password-toggle]')?.addEventListener('click', event => {
    const show = keyInput.type === 'password';
    keyInput.type = show ? 'text' : 'password';
    event.currentTarget.textContent = show ? 'Hide' : 'Show';
    event.currentTarget.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} passcode`);
    keyInput.focus();
  });
}

/* ------------------------------------------------------------------ */
/* Dashboard shell                                                     */
/* ------------------------------------------------------------------ */

async function dashboard() {
  const tab = state.admin.tab || 'overview';
  $('#view').innerHTML = `
  <section class="page-head admin-head">
    <div class="admin-title">
      <div>
        <p class="eyebrow">${icon('lock')} Admin console</p>
        <h1>Everything, editable.</h1>
      </div>
      <button class="btn btn-ghost btn-sm" type="button" id="admin-lock-btn">${icon('lock')} Lock console</button>
    </div>
    <nav class="admin-tabs" aria-label="Admin sections">
      ${TABS.map(([id, label, iconName]) => `
        <button class="admin-tab ${tab === id ? 'is-on' : ''}" type="button" data-admin-tab="${id}">${icon(iconName)}<span>${label}</span></button>`).join('')}
    </nav>
  </section>
  <div id="admin-body">${loadingBlock()}</div>`;

  $('#admin-lock-btn').addEventListener('click', () => {
    state.admin.key = '';
    toast('Console locked.');
    lockScreen();
  });

  for (const button of $$('[data-admin-tab]')) {
    button.addEventListener('click', () => {
      state.admin.tab = button.dataset.adminTab;
      dashboard();
    });
  }

  await loadTab(tab);
}

async function loadTab(tab) {
  const body = $('#admin-body');
  if (!body) return;
  try {
    if (tab === 'overview') await paintOverview(body);
    else if (tab === 'questions') await paintQuestions(body);
    else if (tab === 'trainees') await paintTrainees(body);
    else if (tab === 'sessions') await paintSessions(body);
    else if (tab === 'achievements') await paintAchievements(body);
    else await paintSettings(body);
  } catch (error) {
    if (!state.admin.key) return;
    body.innerHTML = note(apiMessage(error));
  }
}

/* ------------------------------------------------------------------ */
/* Overview                                                            */
/* ------------------------------------------------------------------ */

async function paintOverview(body) {
  const data = await adminCall('overview');
  state.admin.data = data;
  const maxDay = Math.max(1, ...data.daily.map(day => day.answers));

  body.innerHTML = `
  <div class="stat-row wide">
    ${miniStat('Registered', fmtNumber(data.totals.registered))}
    ${miniStat('Active trainees', fmtNumber(data.totals.active))}
    ${miniStat('Sessions', fmtNumber(data.totals.sessions))}
    ${miniStat('Answers', fmtNumber(data.totals.answers))}
    ${miniStat('Avg score', data.totals.avgScore)}
    ${miniStat('Accuracy', `${data.totals.accuracy}%`)}
  </div>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('alert')} Hardest questions</h2><a class="link-quiet" href="#/admin" data-goto="questions">All questions</a></header>
      ${data.hardest.length ? `<ul class="hardest">${data.hardest.map(question => `
        <li>
          <a href="#/admin/question/${encodeURIComponent(question.id)}">
            <b>${esc(question.title)}</b>
            <small>${esc(question.theme)} · ${question.answers} answer${question.answers === 1 ? '' : 's'} · ${question.risk}</small>
          </a>
          <span class="hardest-score">${question.accuracy}%</span>
        </li>`).join('')}</ul>` : '<p class="muted">No answers yet.</p>'}
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('clock')} Recent sessions</h2><a class="link-quiet" href="#/admin" data-goto="sessions">All sessions</a></header>
      ${data.recent.length ? `<ul class="admin-feed">${data.recent.map(session => `
        <li>
          <span class="feed-main"><b>${esc(session.trainee?.displayName || 'Removed trainee')}</b>
          <small>${esc(session.trainee?.department || '—')} · ${esc(timeAgo(session.createdAt))} · ${esc(session.status.replace('_', ' '))}</small></span>
          <span class="chip chip-${session.status === 'completed' ? 'mint' : 'warn'}">${session.status === 'completed' ? `${session.avgScore} pts` : `${session.answered}/${session.total}`}</span>
        </li>`).join('')}</ul>` : '<p class="muted">No sessions yet.</p>'}
    </article>
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('chart')} Daily volume</h2><span class="chip chip-blue">14 days</span></header>
      <div class="day-chart">
        ${data.daily.map(day => `
          <div class="day-bar">
            <span class="day-fill" style="height:${Math.max(2, Math.round((day.answers / maxDay) * 100))}%" title="${esc(fmtWhen(day.date))}: ${day.answers}"></span>
            <span class="day-label">${day.answers || ''}</span>
            <span class="day-date">${esc(fmtWhen(day.date).split(',')[0])}</span>
          </div>`).join('')}
      </div>
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('users')} Demo data &amp; export</h2></header>
      <p class="muted">${data.demo ? 'Demo trainees are currently on the leaderboard and inside these totals.' : 'No demo trainees are present. Adding them fills the leaderboard with realistic practice data.'}</p>
      <div class="button-row">
        <button class="btn btn-ghost" type="button" id="demo-add" ${data.demo ? 'disabled' : ''}>${icon('plus')} Add demo trainees</button>
        <button class="btn btn-ghost" type="button" id="demo-remove" ${data.demo ? '' : 'disabled'}>${icon('trash')} Remove demo data</button>
      </div>
      <hr class="rule">
      <p class="muted">Download every recorded answer as CSV: trainee, email, department, question, verdict, score, flags and duration.</p>
      <button class="btn btn-ghost" type="button" id="export-csv">${icon('download')} Download CSV</button>
    </article>
  </section>

  <section class="card">
    <header class="card-head"><h2>${icon('target')} Signal families across the team</h2></header>
    <ul class="bars">${data.families.map(family => `
      <li>
        <div class="bar-head"><span>${esc(family.label)}</span><span class="mono">${family.found}/${family.total}</span></div>
        ${meter(family.rate, 'cyan', `${family.label}: ${family.rate}% detected`)}
      </li>`).join('')}</ul>
  </section>`;

  for (const link of $$('[data-goto]', body)) {
    link.addEventListener('click', () => { state.admin.tab = link.dataset.goto; dashboard(); });
  }
  $('#demo-add')?.addEventListener('click', () => runDemo('add'));
  $('#demo-remove')?.addEventListener('click', () => runDemo('remove'));
  $('#export-csv')?.addEventListener('click', downloadCsv);
}

function miniStat(label, value) {
  return `<div class="stat-tile"><span class="stat-value">${esc(value)}</span><span class="stat-label">${esc(label)}</span></div>`;
}

async function runDemo(action) {
  const proceed = await confirmDialog({
    title: action === 'add' ? 'Add ten demo trainees?' : 'Remove all demo data?',
    body: action === 'add'
      ? '<p>Ten fictional trainees with realistic session history will join the leaderboard and statistics. They can be removed at any time.</p>'
      : '<p>Every demo trainee and their sessions will be soft-deleted. Real trainees are untouched.</p>',
    confirm: action === 'add' ? 'Add demo trainees' : 'Remove demo data',
    tone: action === 'remove' ? 'danger' : 'primary'
  });
  if (!proceed) return;
  try {
    const result = await adminCall('demo', { action });
    toast(action === 'add' ? `${result.added ?? 0} demo trainees added.` : `${result.removed ?? 0} demo trainees removed.`, 'success');
    dashboard();
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
}

async function downloadCsv() {
  try {
    const data = await adminCall('export');
    const headers = ['answeredAt', 'trainee', 'email', 'department', 'demo', 'session', 'question', 'actual', 'verdict', 'correct', 'score', 'hintUsed', 'redFlagsFound', 'redFlagsTotal', 'falseFlags', 'seconds'];
    const cell = value => `"${String(value ?? '').replace(/"/g, '""')}"`;
    const text = [headers.join(','), ...data.rows.map(row => headers.map(key => cell(row[key])).join(','))].join('\r\n');
    const blob = new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `hookline-export-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    toast(`${data.rows.length} rows exported${data.truncated ? ' (window full)' : ''}.`, 'success');
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
}

/* ------------------------------------------------------------------ */
/* Questions                                                           */
/* ------------------------------------------------------------------ */

async function paintQuestions(body) {
  const data = await adminCall('questions/list');
  const query = (state.admin.q || '').toLowerCase();

  body.innerHTML = `
  <section class="card">
    <header class="admin-toolbar">
      <div class="search">
        ${icon('search')}
        <input id="question-search" type="search" placeholder="Search by title or theme" value="${esc(state.admin.q || '')}" aria-label="Search questions">
      </div>
      <div class="button-row">
        ${data.missingBuiltIns ? `<button class="btn btn-ghost btn-sm" type="button" id="restore-bank">${icon('refresh')} Restore ${data.missingBuiltIns} built-in question${data.missingBuiltIns === 1 ? '' : 's'}</button>` : ''}
        <a class="btn btn-primary btn-sm" href="#/admin/question/new">${icon('plus')} New question</a>
      </div>
    </header>
    <p class="muted table-note">${data.questions.length} questions · ${data.questions.filter(question => question.active).length} active. Inactive questions never appear in sessions.</p>
    <div class="table-wrap">
      <table class="table" id="question-table">
        <thead><tr><th>Question</th><th>Risk</th><th>Channel</th><th>Flags</th><th>Answers</th><th>Accuracy</th><th>Active</th><th></th></tr></thead>
        <tbody>
          ${data.questions.map(question => questionRow(question)).join('') || '<tr><td colspan="8" class="muted">No questions match.</td></tr>'}
        </tbody>
      </table>
    </div>
  </section>`;

  const filter = () => {
    const value = ($('#question-search')?.value || '').toLowerCase();
    state.admin.q = value;
    for (const row of $$('#question-table tbody tr', body)) {
      const haystack = (row.dataset.search || '').toLowerCase();
      row.hidden = value.length > 0 && !haystack.includes(value);
    }
  };
  filter();
  $('#question-search')?.addEventListener('input', filter);

  $('#restore-bank')?.addEventListener('click', async () => {
    const proceed = await confirmDialog({ title: 'Restore built-in questions?', body: '<p>Deleted built-ins return with their original content. Your own questions are untouched.</p>', confirm: 'Restore' });
    if (!proceed) return;
    try {
      const result = await adminCall('questions/restore');
      toast(`${result.restored} question${result.restored === 1 ? '' : 's'} restored.`, 'success');
      loadTab('questions');
    } catch (error) {
      toast(apiMessage(error), 'error');
    }
  });

  body.addEventListener('change', async event => {
    const toggle = event.target.closest('[data-active]');
    if (!toggle) return;
    toggle.disabled = true;
    try {
      await adminCall('questions/active', { id: toggle.dataset.active, active: toggle.checked });
      toast(toggle.checked ? 'Question activated.' : 'Question hidden from sessions.', 'success');
    } catch (error) {
      toggle.checked = !toggle.checked;
      toast(apiMessage(error), 'error');
    } finally {
      toggle.disabled = false;
    }
  });

  body.addEventListener('click', async event => {
    const remove = event.target.closest('[data-delete-question]');
    if (!remove) return;
    const id = remove.dataset.deleteQuestion;
    const proceed = await confirmDialog({
      title: 'Delete this question?',
      body: `<p><code>${esc(id)}</code> stops appearing in new sessions. Past answers keep their record. Use “Restore built-in questions” to bring a deleted built-in back.</p>`,
      confirm: 'Delete question',
      tone: 'danger'
    });
    if (!proceed) return;
    try {
      await adminCall('questions/delete', { id });
      toast('Question deleted.', 'success');
      loadTab('questions');
    } catch (error) {
      toast(apiMessage(error), 'error');
    }
  });
}

function questionRow(question) {
  return `<tr data-search="${esc(`${question.title} ${question.theme} ${question.risk}`)}">
    <td>
      <a class="table-title" href="#/admin/question/${encodeURIComponent(question.id)}">${esc(question.title)}</a>
      <span class="table-sub">${esc(question.theme)}${question.builtIn ? ' · built-in' : ''}${question.hasVariations ? ' · variations' : ''}</span>
    </td>
    <td><span class="chip chip-${question.risk === 'phish' ? 'coral' : 'mint'}">${question.risk}</span></td>
    <td>${esc(question.channel)}</td>
    <td>${question.flags}</td>
    <td>${question.answers}</td>
    <td>${question.answers ? `${question.accuracy}%` : '—'}</td>
    <td><label class="switch" title="Active"><input type="checkbox" data-active="${esc(question.id)}" ${question.active ? 'checked' : ''} aria-label="Active"><span></span></label></td>
    <td class="table-actions">
      <a class="icon-btn" href="#/admin/question/${encodeURIComponent(question.id)}" aria-label="Edit">${icon('edit')}</a>
      <button class="icon-btn icon-danger" type="button" data-delete-question="${esc(question.id)}" aria-label="Delete">${icon('trash')}</button>
    </td>
  </tr>`;
}

/* ------------------------------------------------------------------ */
/* Trainees                                                            */
/* ------------------------------------------------------------------ */

async function paintTrainees(body) {
  const data = await adminCall('trainees/list');
  body.innerHTML = `
  <section class="card">
    <header class="admin-toolbar">
      <div class="search">${icon('search')}<input id="trainee-search" type="search" placeholder="Search name, email or department" aria-label="Search trainees"></div>
      <span class="chip chip-blue">${data.trainees.length} records</span>
    </header>
    <div class="table-wrap">
      <table class="table" id="trainee-table">
        <thead><tr><th>Trainee</th><th>Department</th><th>Points</th><th>Accuracy</th><th>Sessions</th><th>Last active</th><th></th></tr></thead>
        <tbody>
          ${data.trainees.map(trainee => `
            <tr data-search="${esc(`${trainee.displayName} ${trainee.email} ${trainee.department}`.toLowerCase())}">
              <td>
                <span class="table-title">${esc(trainee.displayName)} ${trainee.demo ? '<span class="chip chip-violet">demo</span>' : ''}</span>
                <span class="table-sub">${esc(trainee.email || 'no email')}</span>
              </td>
              <td>${esc(trainee.department || '—')}</td>
              <td>${fmtNumber(trainee.points)}</td>
              <td>${trainee.accuracy}%</td>
              <td>${trainee.sessions}</td>
              <td>${esc(trainee.lastActiveAt ? timeAgo(trainee.lastActiveAt) : timeAgo(trainee.createdAt))}</td>
              <td class="table-actions">
                <button class="icon-btn" type="button" data-edit-trainee="${esc(trainee.id)}" aria-label="Edit">${icon('edit')}</button>
                <button class="icon-btn" type="button" data-reset-trainee="${esc(trainee.id)}" aria-label="Reset progress" title="Reset progress">${icon('refresh')}</button>
                <button class="icon-btn icon-danger" type="button" data-delete-trainee="${esc(trainee.id)}" aria-label="Delete">${icon('trash')}</button>
              </td>
            </tr>`).join('') || '<tr><td colspan="7" class="muted">No trainees yet.</td></tr>'}
        </tbody>
      </table>
    </div>
  </section>`;

  const filter = () => {
    const value = ($('#trainee-search')?.value || '').toLowerCase();
    for (const row of $$('#trainee-table tbody tr', body)) {
      row.hidden = value.length > 0 && !(row.dataset.search || '').includes(value);
    }
  };
  $('#trainee-search')?.addEventListener('input', filter);

  const byId = new Map(data.trainees.map(trainee => [trainee.id, trainee]));

  body.addEventListener('click', async event => {
    const edit = event.target.closest('[data-edit-trainee]');
    if (edit) return editTrainee(byId.get(edit.dataset.editTrainee));
    const reset = event.target.closest('[data-reset-trainee]');
    if (reset) {
      const trainee = byId.get(reset.dataset.resetTrainee);
      const proceed = await confirmDialog({
        title: `Reset ${trainee.displayName}?`,
        body: '<p>All their answers and sessions are soft-deleted and points return to zero. The record and login identity stay.</p>',
        confirm: 'Reset progress',
        tone: 'danger'
      });
      if (!proceed) return;
      try {
        await adminCall('trainees/reset', { id: trainee.id });
        toast('Progress reset.', 'success');
        loadTab('trainees');
      } catch (error) {
        toast(apiMessage(error), 'error');
      }
      return;
    }
    const remove = event.target.closest('[data-delete-trainee]');
    if (remove) {
      const trainee = byId.get(remove.dataset.deleteTrainee);
      const proceed = await confirmDialog({
        title: `Delete ${trainee.displayName}?`,
        body: '<p>The record is scrubbed and marked deleted: name replaced, email cleared, points zeroed. Their browser will need to register again.</p>',
        confirm: 'Delete record',
        tone: 'danger'
      });
      if (!proceed) return;
      try {
        await adminCall('trainees/delete', { id: trainee.id });
        toast('Trainee deleted.', 'success');
        loadTab('trainees');
      } catch (error) {
        toast(apiMessage(error), 'error');
      }
    }
  });
}

function editTrainee(trainee) {
  if (!trainee) return;
  const departments = state.config?.departments || [];
  const dialog = openModal(`
    <div class="modal-card">
      <p class="eyebrow">Edit trainee</p>
      <h2>${esc(trainee.displayName)}</h2>
      <form id="trainee-edit" class="stack">
        <label class="field"><span>Full name</span><input name="displayName" maxlength="40" value="${esc(trainee.displayName)}" required></label>
        <label class="field"><span>Email</span><input name="email" type="email" maxlength="120" value="${esc(trainee.email)}" required></label>
        <label class="field"><span>Department</span>
          <select name="department">${departments.map(name => `<option value="${esc(name)}" ${name === trainee.department ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
        </label>
        ${trainee.experience ? `<div class="detail-stats">
          <span>Starting point <b>${esc(EXP_LABELS[trainee.experience] || trainee.experience)}</b></span>
          <span>${esc(HIST_LABELS[trainee.trainedBefore] || 'No history')}</span>
          <span>Confidence <b>${trainee.confidence || '—'}/5</b></span>
          ${trainee.learningStyle ? `<span>Learns by <b>${esc(STYLE_LABELS[trainee.learningStyle] || trainee.learningStyle)}</b></span>` : ''}
        </div>` : '<p class="fineprint">No onboarding answers yet — the trainee will be asked on their next session.</p>'}
        <div class="modal-actions">
          <button class="btn btn-ghost" type="button" data-close>Cancel</button>
          <button class="btn btn-primary" type="submit">Save changes</button>
        </div>
      </form>
    </div>`, { label: 'Edit trainee' });

  dialog.onclick = async event => {
    if (event.target.closest('[data-close]')) return dialog.close();
    if (event.target.closest('#trainee-edit button[type="submit"]')) {
      event.preventDefault();
      const form = $('#trainee-edit');
      if (!form.reportValidity()) return;
      const data = new FormData(form);
      try {
        await adminCall('trainees/save', {
          id: trainee.id,
          displayName: String(data.get('displayName') || ''),
          email: String(data.get('email') || ''),
          department: String(data.get('department') || '')
        });
        dialog.close();
        toast('Trainee updated.', 'success');
        loadTab('trainees');
      } catch (error) {
        toast(apiMessage(error), 'error');
      }
    }
  };
}

/* ------------------------------------------------------------------ */
/* Sessions                                                            */
/* ------------------------------------------------------------------ */

async function paintSessions(body) {
  const data = await adminCall('sessions/list');
  body.innerHTML = `
  <section class="card">
    <header class="admin-toolbar">
      <div class="search">${icon('search')}<input id="session-search" type="search" placeholder="Search trainee, email or department" aria-label="Search sessions"></div>
      <span class="chip chip-blue">${data.sessions.length} sessions</span>
    </header>
    <div class="table-wrap">
      <table class="table" id="session-table">
        <thead><tr><th>Trainee</th><th>Started</th><th>Level</th><th>Status</th><th>Progress</th><th>Score</th><th></th></tr></thead>
        <tbody>
          ${data.sessions.map(session => `
            <tr data-search="${esc(`${session.trainee.displayName} ${session.trainee.email} ${session.trainee.department} ${session.mode}`.toLowerCase())}">
              <td>
                <span class="table-title">${esc(session.trainee.displayName)}</span>
                <span class="table-sub">${esc(session.trainee.department)}${session.trainee.demo ? ' · demo' : ''}</span>
              </td>
              <td>${esc(fmtWhen(session.createdAt))}<span class="table-sub">${esc(timeAgo(session.createdAt))}</span></td>
              <td><span class="chip chip-violet">${esc(modeName(session.mode))}</span></td>
              <td><span class="chip chip-${session.status === 'completed' ? 'mint' : session.status === 'abandoned' ? 'warn' : 'blue'}">${esc(session.status.replace('_', ' '))}</span></td>
              <td>${session.answered}/${session.total}</td>
              <td>${session.status === 'completed' ? `${session.avgScore} pts` : '—'}</td>
              <td class="table-actions">
                <button class="icon-btn" type="button" data-view-session="${esc(session.id)}" aria-label="Inspect">${icon('eye')}</button>
                <button class="icon-btn icon-danger" type="button" data-delete-session="${esc(session.id)}" aria-label="Delete">${icon('trash')}</button>
              </td>
            </tr>`).join('') || '<tr><td colspan="7" class="muted">No sessions yet.</td></tr>'}
        </tbody>
      </table>
    </div>
  </section>`;

  $('#session-search')?.addEventListener('input', event => {
    const value = event.target.value.toLowerCase();
    for (const row of $$('#session-table tbody tr')) {
      row.hidden = value.length > 0 && !(row.dataset.search || '').includes(value);
    }
  });

  body.addEventListener('click', async event => {
    const viewButton = event.target.closest('[data-view-session]');
    if (viewButton) {
      try {
        const detail = await adminCall('sessions/get', { id: viewButton.dataset.viewSession });
        showSessionDetail(detail);
      } catch (error) {
        toast(apiMessage(error), 'error');
      }
      return;
    }
    const remove = event.target.closest('[data-delete-session]');
    if (remove) {
      const proceed = await confirmDialog({
        title: 'Delete this session?',
        body: '<p>The session and its answers are soft-deleted and the trainee’s totals are recalculated.</p>',
        confirm: 'Delete session',
        tone: 'danger'
      });
      if (!proceed) return;
      try {
        await adminCall('sessions/delete', { id: remove.dataset.deleteSession });
        toast('Session deleted.', 'success');
        loadTab('sessions');
      } catch (error) {
        toast(apiMessage(error), 'error');
      }
    }
  });
}

function showSessionDetail({ session, trainee }) {
  const dialog = openModal(`
    <div class="modal-card modal-wide">
      <p class="eyebrow">Session detail</p>
      <h2>${esc(trainee?.displayName || 'Unknown trainee')}</h2>
      <p class="muted">${esc(trainee?.email || '')} · ${esc(trainee?.department || '')} · ${esc(modeName(session.mode))} · ${esc(fmtWhen(session.createdAt))} · ${esc(session.status)}</p>
      <div class="detail-stats">
        <span><b>${session.answered}/${session.total}</b> answered</span>
        <span><b>${session.correctCount}</b> correct</span>
        <span><b>${session.avgScore}</b> avg score</span>
        <span><b>${session.hintsUsed}</b> hint${session.hintsUsed === 1 ? '' : 's'}</span>
      </div>
      <ol class="detail-items">
        ${session.items.map((item, index) => `
          <li class="${item.answer?.correct ? 'is-correct' : 'is-wrong'}">
            <span class="detail-n">${index + 1}</span>
            <span class="detail-main">
              <b>${esc(item.reveal?.title || 'Question')}</b>
              <small>${esc(item.reveal?.theme || '')} · actually ${esc(item.reveal?.risk || '')}${item.answer ? ` · said ${esc(item.answer.verdict)}` : ' · unanswered'}</small>
            </span>
            <span class="detail-score">${item.answer ? `${item.answer.score} pts` : '—'}</span>
          </li>`).join('')}
      </ol>
      <div class="modal-actions"><button class="btn btn-primary" type="button" data-close>Close</button></div>
    </div>`, { label: 'Session detail' });
  dialog.onclick = event => {
    if (event.target.closest('[data-close]')) dialog.close();
  };
}

async function paintAchievements(body) {
  const data = await adminCall('achievements/list');
  body.innerHTML = `
  <section class="card">
    <header class="card-head"><div><p class="eyebrow">Progression system</p><h2>Achievement definitions</h2></div><span class="chip chip-blue">${data.achievements.length} badges</span></header>
    <p class="muted">Edit the learner-facing badge label and reward. Unlock conditions remain server-verified and cannot be changed from the browser.</p>
    <div class="admin-achievement-list">
      ${data.achievements.map(item => `<form class="admin-achievement" data-achievement-form="${esc(item.id)}">
        <div class="admin-achievement-head"><span class="badge-icon">${icon(item.icon)}</span><div><b>${esc(item.name)}</b><small>${item.unlocks} learner${item.unlocks === 1 ? '' : 's'} unlocked</small></div></div>
        <label class="field"><span>Name</span><input name="name" maxlength="60" value="${esc(item.name)}" required></label>
        <label class="field"><span>Description</span><input name="description" maxlength="220" value="${esc(item.description)}" required></label>
        <div class="field-grid two">
          <label class="field"><span>Icon key</span><input name="icon" maxlength="24" value="${esc(item.icon)}" required></label>
          <label class="field"><span>XP reward</span><input name="xpReward" type="number" min="0" max="500" value="${item.xpReward}" required></label>
        </div>
        <label class="admin-achievement-active"><input name="active" type="checkbox" ${item.active ? 'checked' : ''}><span>Available to learners</span></label>
        <button class="btn btn-ghost btn-sm" type="submit">Save definition</button>
      </form>`).join('')}
    </div>
  </section>`;
  for (const form of $$('[data-achievement-form]', body)) {
    form.addEventListener('submit', async event => {
      event.preventDefault();
      const data = new FormData(form);
      const button = form.querySelector('[type="submit"]');
      button.disabled = true;
      try {
        await adminCall('achievements/save', {
          id: form.dataset.achievementForm, name: String(data.get('name') || ''), description: String(data.get('description') || ''),
          icon: String(data.get('icon') || ''), xpReward: Number(data.get('xpReward')), active: data.get('active') === 'on'
        });
        toast('Achievement definition saved.', 'success');
        await paintAchievements(body);
      } catch (error) {
        toast(apiMessage(error), 'error');
        button.disabled = false;
      }
    });
  }
}

/* ------------------------------------------------------------------ */
/* Settings                                                            */
/* ------------------------------------------------------------------ */

async function paintSettings(body) {
  const { settings } = await adminCall('settings/get');
  body.innerHTML = `
  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('lock')} Training settings</h2></header>
      <form id="settings-form" class="stack">
        <label class="field">
          <span>Departments</span>
          <textarea name="departments" rows="9" spellcheck="false">${esc(settings.departments.join('\n'))}</textarea>
          <small>One per line, 2–40 characters each. Trainees choose from this list.</small>
        </label>
        <div class="field-grid two">
          <label class="field"><span>Questions per session</span><input name="sessionLength" type="number" min="3" max="20" value="${settings.sessionLength}"></label>
          <label class="field"><span>Hint penalty</span><input name="hintPenalty" type="number" min="0" max="50" value="${settings.hintPenalty}"><small>Points removed from an answer when a hint is used.</small></label>
        </div>
        <button class="btn btn-primary" type="submit">Save settings${icon('check')}</button>
      </form>
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('info')} What settings change</h2></header>
      <ul class="plan">
        <li><span>Session length</span><b>${settings.sessionLength} questions</b></li>
        <li><span>Hint penalty</span><b>−${settings.hintPenalty} points</b></li>
        <li><span>Departments</span><b>${settings.departments.length}</b></li>
        <li><span>Applies to</span><b>New sessions only</b></li>
      </ul>
      <p class="fineprint">Changing settings never rewrites past sessions. Existing scores and records stay exactly as they were.</p>
      <hr class="rule">
      <p class="muted">Dataset tools live on the Overview tab: demo trainees and the CSV export.</p>
    </article>
  </section>`;

  $('#settings-form').addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const departments = String(data.get('departments') || '').split('\n').map(line => line.trim()).filter(Boolean);
    const sessionLength = Number(data.get('sessionLength'));
    const hintPenalty = Number(data.get('hintPenalty'));
    try {
      const result = await adminCall('settings/save', { settings: { departments, sessionLength, hintPenalty } });
      state.config = null;
      await loadConfig();
      toast('Settings saved. New sessions use them immediately.', 'success');
      paintSettings(body);
      return result;
    } catch (error) {
      const details = error.details?.length ? error.details : [apiMessage(error)];
      body.querySelector('#settings-form').insertAdjacentHTML('beforeend', `<div class="form-errors"><h3>${icon('alert')} Fix these</h3><ul>${details.map(detail => `<li>${esc(detail)}</li>`).join('')}</ul></div>`);
    }
  });
}

/* ------------------------------------------------------------------ */
/* Question editor                                                     */
/* ------------------------------------------------------------------ */

const BLOCK_TYPES = [
  ['p', 'Paragraph'],
  ['button', 'Button'],
  ['link', 'Link'],
  ['signature', 'Signature'],
  ['qr', 'QR code']
];

function templateQuestion() {
  return {
    id: '',
    title: '',
    theme: '',
    channel: 'email',
    difficulty: 1,
    risk: 'phish',
    context: '',
    date: 'Today, {{time}}',
    to: '',
    from: { name: '', address: '' },
    replyTo: null,
    subject: { text: '' },
    body: [{ type: 'p', text: '' }],
    attachments: [],
    verified: [],
    hint: '',
    lesson: ''
  };
}

async function openEditor(id) {
  $('#view').innerHTML = loadingBlock('Loading question');
  try {
    if (id === 'new') {
      editor = { draft: templateQuestion(), isNew: true, active: true, builtIn: false, varsText: '' };
    } else {
      const data = await adminCall('questions/get', { id });
      const draft = { ...templateQuestion(), ...data.question };
      editor = {
        draft,
        isNew: false,
        active: data.active,
        builtIn: data.builtIn,
        varsText: draft.vars ? JSON.stringify(draft.vars, null, 2) : ''
      };
    }
  } catch (error) {
    $('#view').innerHTML = `<section class="page-head"><h1>Question unavailable</h1><p class="lede">${esc(apiMessage(error))}</p><a class="btn btn-primary" href="#/admin">Back to admin</a></section>`;
    return;
  }
  paintEditor(false);
  schedulePreview(60);
}

function paintEditor(keepScroll = true) {
  const y = window.scrollY;
  const { draft, isNew, builtIn, active } = editor;
  const families = state.config?.families || [];
  const sms = draft.channel === 'sms';

  $('#view').innerHTML = `
  <section class="page-head editor-head">
    <a class="link-quiet" href="#/admin">← Back to all questions</a>
    <div class="editor-title">
      <div>
        <p class="eyebrow">${icon('edit')} ${isNew ? 'New question' : 'Edit question'}${builtIn ? ' · built-in' : ''}</p>
        <h1>${esc(draft.title || 'Untitled question')}</h1>
      </div>
      <div class="editor-actions">
        <label class="switch"><input type="checkbox" id="q-active" ${active ? 'checked' : ''}><span>Active</span></label>
        ${isNew ? '' : `<button class="btn btn-ghost btn-sm" type="button" id="q-delete">${icon('trash')} Delete</button>`}
        <button class="btn btn-primary" type="button" id="q-save">Save question</button>
      </div>
    </div>
  </section>

  <div class="editor-grid">
    <form class="editor-form" id="q-form" novalidate>
      <section class="form-section">
        <h2>Basics</h2>
        <div class="field-grid two">
          <label class="field"><span>ID</span><input data-bind="id" value="${esc(draft.id)}" ${isNew ? '' : 'disabled'} spellcheck="false"><small>Lowercase letters, numbers and dashes. Used in the database.</small></label>
          <label class="field"><span>Title</span><input data-bind="title" value="${esc(draft.title)}" maxlength="80"><small>Shown in your review and notes, never to the trainee before answering.</small></label>
          <label class="field"><span>Theme</span><input data-bind="theme" value="${esc(draft.theme)}" maxlength="40" placeholder="Account alert"></label>
          <label class="field"><span>Difficulty</span><select data-bind="difficulty" data-number>${[1, 2, 3].map(level => `<option value="${level}" ${Number(draft.difficulty) === level ? 'selected' : ''}>${['Easy', 'Medium', 'Hard'][level - 1]}</option>`).join('')}</select></label>
          <label class="field"><span>Verdict</span><select data-bind="risk" id="q-risk">${['phish', 'safe'].map(risk => `<option value="${risk}" ${draft.risk === risk ? 'selected' : ''}>${risk === 'phish' ? 'Phishing' : 'Legitimate'}</option>`).join('')}</select></label>
          <label class="field"><span>Channel</span><select data-bind="channel" id="q-channel">${['email', 'sms'].map(channel => `<option value="${channel}" ${draft.channel === channel ? 'selected' : ''}>${channel === 'email' ? 'Email' : 'Text message'}</option>`).join('')}</select></label>
        </div>
      </section>

      <section class="form-section">
        <h2>${sms ? 'Sender' : 'Sender & routing'}</h2>
        <div class="field-grid two">
          <label class="field"><span>${sms ? 'Sender ID' : 'Sender name'}</span><input data-bind="from.name" value="${esc(draft.from.name)}"></label>
          <label class="field"><span>${sms ? 'Number or short code' : 'Sender address'}</span><input data-bind="from.address" value="${esc(draft.from.address)}" spellcheck="false"><small>${sms ? 'Example: +1 555 0100 or ACME' : 'Must use a .example domain, e.g. help@acme-billing.example'}</small></label>
          <label class="field"><span>Recipient</span><input data-bind="to" value="${esc(draft.to)}" placeholder="${sms ? 'You' : 'you@acme-works.example'}"></label>
          <label class="field"><span>Date line</span><input data-bind="date" value="${esc(draft.date)}" spellcheck="false"><small>Placeholders: {{time}}, {{weekday}}</small></label>
        </div>
        ${flagEditor('from', draft.from, families)}

        ${sms ? '' : `
          <hr class="rule">
          <label class="check"><input type="checkbox" id="q-replyto-toggle" ${draft.replyTo ? 'checked' : ''}> <span>Add a different Reply-To address</span></label>
          ${draft.replyTo ? `
            <div class="field-grid two">
              <label class="field"><span>Reply-To address</span><input data-bind="replyTo.address" value="${esc(draft.replyTo.address)}" spellcheck="false"><small>Must also use a .example domain.</small></label>
            </div>
            ${flagEditor('replyTo', draft.replyTo, families)}
          ` : ''}

          <hr class="rule">
          <label class="field"><span>Subject line</span><input data-bind="subject.text" value="${esc(draft.subject?.text || '')}" maxlength="140"></label>
          ${draft.subject ? flagEditor('subject', draft.subject, families) : ''}
        `}
      </section>

      <section class="form-section">
        <h2>Message body</h2>
        <p class="hint">Every block can carry its own red flag. ${sms ? 'Text messages support paragraphs and links only.' : 'The preview on the right updates as you type.'}</p>
        ${draft.body.map((block, index) => blockEditor(block, index, sms, families)).join('')}
        <div class="button-row add-row">
          ${(sms ? ['p', 'link'] : BLOCK_TYPES.map(([value]) => value)).map(type => `<button class="btn btn-ghost btn-sm" type="button" data-add-block="${type}">${icon('plus')} ${BLOCK_TYPES.find(([value]) => value === type)[1]}</button>`).join('')}
        </div>
      </section>

      ${sms ? '' : `
      <section class="form-section">
        <h2>Attachments</h2>
        ${draft.attachments.map((file, index) => `
          <div class="block-card slim">
            <header><span class="chip">File ${index + 1}</span><button class="icon-btn icon-danger" type="button" data-del-file="${index}" aria-label="Remove">${icon('trash')}</button></header>
            <div class="field-grid two">
              <label class="field"><span>File name</span><input data-bind="attachments.${index}.name" value="${esc(file.name)}" placeholder="Invoice_2291.zip"></label>
              <label class="field"><span>Size label</span><input data-bind="attachments.${index}.size" value="${esc(file.size || '')}" placeholder="84 KB"></label>
            </div>
            ${flagEditor(`attachments.${index}`, file, families)}
          </div>`).join('')}
        ${draft.attachments.length >= 4 ? '' : `<button class="btn btn-ghost btn-sm" type="button" data-add-file>${icon('plus')} Add attachment</button>`}
      </section>`}

      ${draft.risk === 'safe' ? `
      <section class="form-section">
        <h2>Why it is legitimate</h2>
        <p class="hint">Safe messages need at least one reason the trainee could verify. These appear in the debrief.</p>
        ${draft.verified.map((reason, index) => `
          <div class="block-card slim">
            <header><span class="chip">Reason ${index + 1}</span><button class="icon-btn icon-danger" type="button" data-del-verified="${index}" aria-label="Remove">${icon('trash')}</button></header>
            <div class="field-grid two">
              <label class="field"><span>Label</span><input data-bind="verified.${index}.label" value="${esc(reason.label)}" placeholder="Sender domain matches"></label>
              <label class="field"><span>Detail</span><input data-bind="verified.${index}.detail" value="${esc(reason.detail)}" placeholder="The address ends in the reserved .example domain used by this lab."></label>
            </div>
          </div>`).join('')}
        ${draft.verified.length >= 5 ? '' : `<button class="btn btn-ghost btn-sm" type="button" data-add-verified>${icon('plus')} Add reason</button>`}
      </section>` : ''}

      <section class="form-section">
        <h2>Coaching</h2>
        <label class="field"><span>Hint (costs points)</span><textarea data-bind="hint" rows="2" maxlength="220">${esc(draft.hint)}</textarea></label>
        <label class="field"><span>Lesson (shown in every debrief)</span><textarea data-bind="lesson" rows="3" maxlength="360">${esc(draft.lesson)}</textarea></label>
        <label class="field"><span>Scenario context (optional)</span><textarea data-bind="context" rows="2" maxlength="240" placeholder="You were not expecting this message.">${esc(draft.context || '')}</textarea></label>
      </section>

      <section class="form-section">
        <h2>Variations</h2>
        <p class="hint">Optional JSON. Every option is picked at random when the question is generated, so the same scenario reads differently each time. Placeholders look like <code>{{brand}}</code>; object options use <code>{{brand.trap}}</code>.</p>
        <label class="field"><textarea data-vars rows="6" spellcheck="false" placeholder='{"brand": ["Acme Cloud", "Northwind Pay"]}'>${esc(editor.varsText)}</textarea></label>
      </section>
    </form>

    <aside class="editor-preview">
      <div class="preview-head">
        <h2>Live preview</h2>
        <button class="btn btn-ghost btn-sm" type="button" id="q-refresh">${icon('refresh')} Re-render</button>
      </div>
      <div id="q-preview">${loadingBlock('Rendering')}</div>
      <div id="q-errors"></div>
      <p class="fineprint">Green outlines are the red flags a trainee must spot. Placeholders are filled with sample values.</p>
    </aside>
  </div>`;

  bindEditor();
  if (keepScroll) window.scrollTo({ top: y });
}

function flagEditor(path, holder, families) {
  const flag = holder.flag;
  return `<div class="flag-editor">
    <label class="check"><input type="checkbox" data-flag="${path}" ${flag ? 'checked' : ''}> <span>${icon('flag')} Mark this part as a red flag</span></label>
    ${flag ? `<div class="field-grid two flag-fields">
      <label class="field"><span>Flag label</span><input data-bind="${path}.flag.label" value="${esc(flag.label)}" maxlength="60"></label>
      <label class="field"><span>Signal family</span><select data-bind="${path}.flag.family">${families.map(family => `<option value="${family.id}" ${flag.family === family.id ? 'selected' : ''}>${esc(family.label)}</option>`).join('')}</select></label>
      <label class="field span-2"><span>Why it is suspicious</span><textarea data-bind="${path}.flag.explain" rows="2" maxlength="300">${esc(flag.explain)}</textarea></label>
      <label class="field span-2"><span>How to verify</span><input data-bind="${path}.flag.verify" value="${esc(flag.verify)}" maxlength="220"></label>
    </div>` : ''}
  </div>`;
}

function blockEditor(block, index, sms, families) {
  const types = sms ? ['p', 'link'] : BLOCK_TYPES.map(([value]) => value);
  let fields = '';
  if (block.type === 'p') {
    fields = `<label class="field"><span>Text</span><textarea data-bind="body.${index}.text" rows="3" maxlength="600">${esc(block.text || '')}</textarea></label>`;
  } else if (block.type === 'button') {
    fields = `<div class="field-grid two">
      <label class="field"><span>Button label</span><input data-bind="body.${index}.label" value="${esc(block.label || '')}" maxlength="60"></label>
      <label class="field"><span>Destination URL</span><input data-bind="body.${index}.url" value="${esc(block.url || '')}" spellcheck="false" placeholder="https://acme.example/verify"><small>https:// and a .example domain only.</small></label>
    </div>`;
  } else if (block.type === 'link') {
    fields = `<div class="field-grid two">
      <label class="field"><span>Link text</span><input data-bind="body.${index}.text" value="${esc(block.text || '')}" maxlength="160"></label>
      <label class="field"><span>Destination URL</span><input data-bind="body.${index}.url" value="${esc(block.url || '')}" spellcheck="false" placeholder="https://acme.example/track"><small>https:// and a .example domain only.</small></label>
    </div>`;
  } else if (block.type === 'signature') {
    fields = `<label class="field"><span>Signature lines (one per line, max 5)</span><textarea data-bind="body.${index}.lines" rows="3">${esc((block.lines || []).join('\n'))}</textarea></label>`;
  } else if (block.type === 'qr') {
    fields = `<div class="field-grid two">
      <label class="field"><span>Caption</span><input data-bind="body.${index}.caption" value="${esc(block.caption || '')}" maxlength="160"></label>
      <label class="field"><span>Hidden destination</span><input data-bind="body.${index}.url" value="${esc(block.url || '')}" spellcheck="false" placeholder="https://acme.example/pay"><small>Revealed in the debrief after answering.</small></label>
    </div>`;
  }
  return `<div class="block-card">
    <header>
      <span class="chip">Block ${index + 1}</span>
      <select data-block-type="${index}" aria-label="Block type">${types.map(type => `<option value="${type}" ${block.type === type ? 'selected' : ''}>${BLOCK_TYPES.find(([value]) => value === type)[1]}</option>`).join('')}</select>
      <span class="block-tools">
        <button class="icon-btn" type="button" data-move-block="${index}" data-dir="-1" aria-label="Move up" ${index === 0 ? 'disabled' : ''}>${icon('up')}</button>
        <button class="icon-btn" type="button" data-move-block="${index}" data-dir="1" aria-label="Move down">${icon('down')}</button>
        <button class="icon-btn icon-danger" type="button" data-del-block="${index}" aria-label="Remove block">${icon('trash')}</button>
      </span>
    </header>
    ${fields}
    ${flagEditor(`body.${index}`, block, families)}
  </div>`;
}

function setPath(target, path, value) {
  const keys = path.split('.');
  let node = target;
  for (let i = 0; i < keys.length - 1; i += 1) {
    if (node[keys[i]] === undefined) node[keys[i]] = {};
    node = node[keys[i]];
  }
  node[keys[keys.length - 1]] = value;
}

function nodeAt(target, path) {
  return path.split('.').reduce((node, key) => (node ? node[key] : undefined), target);
}

function bindEditor() {
  const form = $('#q-form');

  form.addEventListener('input', event => {
    const input = event.target;
    if (input.dataset.vars !== undefined) {
      editor.varsText = input.value;
      schedulePreview();
      return;
    }
    if (input.dataset.bind) {
      const path = input.dataset.bind;
      let value = input.value;
      if (path.endsWith('.lines')) value = value.split('\n').slice(0, 5);
      else if (input.dataset.number !== undefined) value = Number(value);
      setPath(editor.draft, path, value);
      schedulePreview();
    }
  });

  form.addEventListener('change', event => {
    const target = event.target;

    if (target.dataset.flag !== undefined) {
      const holder = nodeAt(editor.draft, target.dataset.flag);
      if (target.checked) holder.flag = { label: '', family: 'sender', explain: '', verify: '' };
      else delete holder.flag;
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (target.id === 'q-channel') {
      editor.draft.channel = target.value;
      if (target.value === 'sms') {
        editor.draft.replyTo = null;
        delete editor.draft.subject;
        editor.draft.attachments = [];
        editor.draft.verified = [];
        editor.draft.body = editor.draft.body.map(block => (block.type === 'p' || block.type === 'link' ? block : { type: 'p', text: block.text || '' }));
        if (editor.draft.risk === 'safe') editor.draft.verified = [{ label: '', detail: '' }];
      } else if (!editor.draft.subject) {
        editor.draft.subject = { text: '' };
      }
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (target.id === 'q-replyto-toggle') {
      editor.draft.replyTo = target.checked ? { address: '' } : null;
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (target.id === 'q-risk') {
      editor.draft.risk = target.value;
      if (target.value === 'safe' && !editor.draft.verified.length) editor.draft.verified = [{ label: '', detail: '' }];
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (target.dataset.blockType !== undefined) {
      const index = Number(target.dataset.blockType);
      const block = editor.draft.body[index];
      block.type = target.value;
      if (block.type === 'p' && typeof block.text !== 'string') block.text = '';
      if (block.type === 'signature' && !Array.isArray(block.lines)) block.lines = [''];
      if (block.type === 'qr' && typeof block.url !== 'string') block.url = 'https://';
      if ((block.type === 'button' || block.type === 'link' || block.type === 'qr') && typeof block.url !== 'string') block.url = 'https://';
      if (block.type === 'button' && typeof block.label !== 'string') block.label = '';
      if (block.type === 'link' && typeof block.text !== 'string') block.text = '';
      if (block.type === 'qr' && typeof block.caption !== 'string') block.caption = '';
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (target.id === 'q-active') {
      editor.active = target.checked;
    }
  });

  form.addEventListener('click', event => {
    const addBlock = event.target.closest('[data-add-block]');
    if (addBlock) {
      const type = addBlock.dataset.addBlock;
      const block = type === 'p' ? { type, text: '' }
        : type === 'signature' ? { type, lines: [''] }
        : type === 'button' ? { type, label: '', url: 'https://' }
        : type === 'qr' ? { type, caption: '', url: 'https://' }
        : { type, text: '', url: 'https://' };
      editor.draft.body.push(block);
      paintEditor();
      schedulePreview(20);
      return;
    }

    const deleteBlock = event.target.closest('[data-del-block]');
    if (deleteBlock) {
      editor.draft.body.splice(Number(deleteBlock.dataset.delBlock), 1);
      if (!editor.draft.body.length) editor.draft.body.push({ type: 'p', text: '' });
      paintEditor();
      schedulePreview(20);
      return;
    }

    const moveBlock = event.target.closest('[data-move-block]');
    if (moveBlock) {
      const index = Number(moveBlock.dataset.moveBlock);
      const direction = Number(moveBlock.dataset.dir);
      const next = index + direction;
      if (next < 0 || next >= editor.draft.body.length) return;
      [editor.draft.body[index], editor.draft.body[next]] = [editor.draft.body[next], editor.draft.body[index]];
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (event.target.closest('[data-add-file]')) {
      editor.draft.attachments.push({ name: '', size: '' });
      paintEditor();
      schedulePreview(20);
      return;
    }

    const removeFile = event.target.closest('[data-del-file]');
    if (removeFile) {
      editor.draft.attachments.splice(Number(removeFile.dataset.delFile), 1);
      paintEditor();
      schedulePreview(20);
      return;
    }

    if (event.target.closest('[data-add-verified]')) {
      editor.draft.verified.push({ label: '', detail: '' });
      paintEditor();
      schedulePreview(20);
      return;
    }

    const removeVerified = event.target.closest('[data-del-verified]');
    if (removeVerified) {
      editor.draft.verified.splice(Number(removeVerified.dataset.delVerified), 1);
      paintEditor();
      schedulePreview(20);
    }
  });

  $('#q-save').addEventListener('click', saveQuestion);
  $('#q-refresh').addEventListener('click', () => schedulePreview(10));
  $('#q-delete')?.addEventListener('click', deleteQuestion);
}

function payload() {
  const copy = JSON.parse(JSON.stringify(editor.draft));
  if (editor.varsText.trim()) {
    copy.vars = JSON.parse(editor.varsText);
  } else {
    delete copy.vars;
  }
  return copy;
}

function schedulePreview(delay = 800) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(runPreview, delay);
}

async function runPreview() {
  if (!editor) return;
  const box = $('#q-preview');
  if (!box) return;
  let question;
  try {
    question = payload();
  } catch {
    showErrors(['vars: variations must be valid JSON']);
    return;
  }
  try {
    const data = await adminCall('questions/preview', { question });
    if (!editor || !$('#q-preview')) return;
    const marks = Object.fromEntries(Object.keys(data.reveal.flags || {}).map(target => [target, 'found']));
    const flags = Object.values(data.reveal.flags || {});
    box.innerHTML = `
      <div class="preview-message">${renderMessage(data.message, { locked: true, marks, reveal: data.reveal })}</div>
      <div class="preview-reveal">
        <p class="eyebrow">${flags.length ? `${flags.length} red flag${flags.length === 1 ? '' : 's'}` : 'No red flags'}</p>
        ${flags.length ? `<ul>${flags.map(flag => `<li><b>${esc(flag.label)}</b><span>${esc(flag.explain)}</span></li>`).join('')}</ul>` : '<p class="muted">A safe message needs “Why it is legitimate” reasons instead.</p>'}
        <p class="fineprint">Actual verdict: ${esc(data.reveal.risk)} · ${esc(data.reveal.theme)}</p>
      </div>`;
    $('#q-errors').innerHTML = '';
  } catch (error) {
    if (error.details?.length) showErrors(error.details);
    else if ($('#q-preview')) $('#q-preview').innerHTML = `<div class="preview-empty">${icon('alert')} ${esc(apiMessage(error))}</div>`;
  }
}

function showErrors(details) {
  const box = $('#q-errors');
  if (!box) return;
  box.innerHTML = `<div class="form-errors"><h3>${icon('alert')} Fix these</h3><ul>${details.slice(0, 20).map(detail => `<li>${esc(detail)}</li>`).join('')}</ul></div>`;
}

async function saveQuestion() {
  const button = $('#q-save');
  button.disabled = true;
  button.textContent = 'Saving…';
  try {
    const question = payload();
    const wasNew = editor.isNew;
    const result = await adminCall('questions/save', { question, active: editor.active, isNew: wasNew });
    editor.isNew = false;
    editor.draft = { ...templateQuestion(), ...result.question };
    editor.varsText = editor.draft.vars ? JSON.stringify(editor.draft.vars, null, 2) : '';
    toast(editor.active ? 'Question saved and active.' : 'Question saved (inactive).', 'success');
    if (wasNew) {
      editor = null;
      location.hash = `#/admin/question/${encodeURIComponent(result.question.id)}`;
    } else {
      paintEditor();
      schedulePreview(60);
    }
  } catch (error) {
    if (error.details?.length) showErrors(error.details);
    else toast(apiMessage(error), 'error');
  } finally {
    const current = $('#q-save');
    if (current) {
      current.disabled = false;
      current.textContent = 'Save question';
    }
  }
}

async function deleteQuestion() {
  const id = editor.draft.id;
  const proceed = await confirmDialog({
    title: 'Delete this question?',
    body: `<p><code>${esc(id)}</code> stops appearing in new sessions. Past answers keep their record.</p>`,
    confirm: 'Delete question',
    tone: 'danger'
  });
  if (!proceed) return;
  try {
    await adminCall('questions/delete', { id });
    editor = null;
    state.admin.tab = 'questions';
    toast('Question deleted.', 'success');
    location.hash = '#/admin';
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
}
