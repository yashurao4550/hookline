import {
  api, apiMessage, $, $$, esc, icon, state, toast, confirmDialog, infoDialog,
  loadConfig, refreshMe, saveIdentity, clearIdentity, newId, paintChip, initialsOf,
  fmtWhen, timeAgo, fmtDay, fmtNumber, pct, scoreTone, letterOf, fmtDuration,
  emptyState, loadingBlock, meter, clamp
} from './core.js';
import { renderMessage, partInfo } from './message.js';
import { buildNotes, notesToText } from './notes.js';
import { renderAdmin } from './admin.js';
import { learnView, learnProgress, recommendFor } from './learn.js';

const view = $('#view');
let painted = 'home';
let play = null;

/* ------------------------------------------------------------------ */
/* Small pieces                                                        */
/* ------------------------------------------------------------------ */

const ring = (value, tone = 'cyan', suffix = '%') => `
  <div class="ring ring-${tone}" style="--v:${clamp(Number(value) || 0, 0, 100)}" aria-hidden="true">
    <div class="ring-in"><b>${Math.round(Number(value) || 0)}</b><span>${suffix}</span></div>
  </div>`;

const familyMeta = id => state.config?.families?.find(family => family.id === id) || { label: id, color: '#8fb3c9', tip: '' };
const firstNameOf = name => String(name || '').split(' ')[0] || 'there';
const sessionLink = summary => (summary.status === 'in_progress' ? `#/session/${summary.id}` : `#/session/${summary.id}/summary`);

function statTile({ label, value, sub = '', iconName = 'chart', tone = 'cyan' }) {
  return `<div class="stat-tile tone-${tone}">
    <span class="stat-ico">${icon(iconName)}</span>
    <span class="stat-value">${esc(value)}</span>
    <span class="stat-label">${esc(label)}</span>
    ${sub ? `<span class="stat-sub">${esc(sub)}</span>` : ''}
  </div>`;
}

function homeJourney(learning) {
  const categoryOrder = { 'Core skills': 0, 'Blue team': 1, 'Human defense': 2 };
  const paths = [...(learning?.paths || [])]
    .sort((a, b) => (categoryOrder[a.category] ?? 3) - (categoryOrder[b.category] ?? 3))
    .slice(0, 3);
  return `<section class="journey-preview">
    <div class="home-path-preview">
      <header class="card-head"><div><p class="eyebrow">Cyber Academy</p><h2>Pick a skill. Build it step by step.</h2></div><a class="link-quiet" href="#/learn">All ${learning?.paths?.length || 15} paths${icon('arrowRight')}</a></header>
      <div class="home-path-list">${paths.map(path => `<a class="home-path-item" href="#/learn"><span><b>${esc(path.title)}</b><small>${esc(path.category)} · ${esc(path.difficulty)} · ${path.minutes} min</small></span><span class="home-path-progress">${meter(path.progress, path.isComplete ? 'mint' : 'cyan', `${path.title}: ${path.progress}%`)}<small>${path.progress}%</small></span></a>`).join('') || '<p class="muted">Explore safe, guided cybersecurity paths in the academy.</p>'}</div>
    </div>
    <article class="challenge-preview">
      <p class="eyebrow">${icon('target')} Learn · practise · level up</p>
      <h2>A full cyber-learning loop.</h2>
      <ul class="academy-loop">
        <li><span>01</span><b>Choose a learning path</b><small>Networking, Linux, web security and more.</small></li>
        <li><span>02</span><b>Pass a verified check</b><small>Earn XP for what you actually know.</small></li>
        <li><span>03</span><b>Grow your rank</b><small>Build streaks and unlock achievement badges.</small></li>
      </ul>
      <div class="challenge-preview-actions"><a class="btn btn-primary btn-sm" href="#/learn">Explore the academy${icon('arrowRight')}</a><a class="link-quiet" href="#/train">Try the message lab</a></div>
    </article>
  </section>`;
}

function sparkline(daily) {
  const max = Math.max(1, ...daily.map(day => day.answers));
  return `<div class="spark" role="img" aria-label="Answers over the last 14 days">
    ${daily.map(day => `<span class="spark-col" style="--h:${Math.max(3, Math.round((day.answers / max) * 100))}%" title="${esc(fmtDay(day.date))}: ${day.answers} answers"></span>`).join('')}
  </div>`;
}

function familyBars(families) {
  const rows = families.filter(family => family.total > 0);
  if (!rows.length) return '<p class="muted">No answers yet. Your detection rates will appear here.</p>';
  return `<ul class="bars">${rows.map(family => `
    <li>
      <div class="bar-head"><span>${esc(family.label)}</span><span class="mono">${family.found}/${family.total}</span></div>
      ${meter(family.rate, 'auto', `${family.label}: ${family.rate}% detected`).replace('tone-auto', `tone-${family.id === 'sender' ? 'cyan' : family.id === 'urgency' ? 'warn' : family.id === 'authority' ? 'violet' : family.id === 'links' ? 'blue' : family.id === 'files' ? 'aqua' : 'coral'}`)}
    </li>`).join('')}</ul>`;
}

function verdictName(risk) {
  return risk === 'phish' ? 'phishing' : 'legitimate';
}

const modeOf = id => state.config?.modes?.find(mode => mode.id === id) || {
  id: id || 'intermediate', label: String(id || 'intermediate'), kicker: 'Standard', hints: true, freeHints: false, exam: false, difficulty: [1, 2, 3]
};

const difficultyLabel = mode => {
  const levels = Array.isArray(mode.difficulty) ? mode.difficulty : [1, 2, 3];
  return levels.length === 1 ? `Level ${levels[0]}` : `Levels ${levels[0]}–${levels[levels.length - 1]}`;
};

const hintLabel = mode => (!mode.hints ? 'No hints' : mode.freeHints ? 'Hints free' : 'Hints cost points');

const rateTone = rate => (rate >= 80 ? 'mint' : rate >= 60 ? 'blue' : rate >= 40 ? 'warn' : 'coral');

function suggestedModeFor(profile) {
  if (profile?.experience === 'confident') return 'hard';
  if (profile?.experience === 'new' || profile?.trainedBefore === 'never') return 'easy';
  return 'intermediate';
}

const EXPERIENCE_OPTIONS = [
  ['new', 'New to this', 'I could not describe phishing yet'],
  ['some', 'Some awareness', 'I know the basics, I miss details'],
  ['confident', 'Confident', 'I check messages carefully already']
];
const HISTORY_OPTIONS = [
  ['never', 'Never trained', 'This is my first awareness training'],
  ['long_ago', 'A while ago', 'More than a year ago or I cannot remember'],
  ['recent', 'Recently trained', 'Within the last year']
];
const STYLE_OPTIONS = [
  ['read', 'Read it', 'Short written explanations I can skim'],
  ['watch', 'Watch it', 'Animated scenes, then a quick check'],
  ['practice', 'Practise it', 'Drop me into messages and explain after']
];

function onboardingFields(profile = {}) {
  const experience = profile.experience || 'some';
  const history = profile.trainedBefore || 'never';
  const confidence = Number(profile.confidence) || 3;
  const style = profile.learningStyle || 'read';
  return `
  <fieldset class="onboarding">
    <legend><span class="step-badge">2</span> Where are you starting from?</legend>
    <p class="fineprint">One-time calibration. It suggests a starting level and is shown to administrators — never on the leaderboard.</p>
    <div class="field">
      <span>Your experience with phishing</span>
      <div class="pick-row">
        ${EXPERIENCE_OPTIONS.map(([value, label, hint]) => `
          <label class="pick">
            <input type="radio" name="experience" value="${value}" ${value === experience ? 'checked' : ''}>
            <span><b>${esc(label)}</b><small>${esc(hint)}</small></span>
          </label>`).join('')}
      </div>
    </div>
    <div class="field">
      <span>Previous awareness training</span>
      <div class="pick-row">
        ${HISTORY_OPTIONS.map(([value, label, hint]) => `
          <label class="pick">
            <input type="radio" name="trainedBefore" value="${value}" ${value === history ? 'checked' : ''}>
            <span><b>${esc(label)}</b><small>${esc(hint)}</small></span>
          </label>`).join('')}
      </div>
    </div>
    <label class="field">
      <span>How confident do you feel spotting a phishing message? <b class="mono">${confidence}/5</b></span>
      <input type="range" name="confidence" min="1" max="5" step="1" value="${confidence}" class="range" data-confidence>
      <small>1 = not confident at all · 5 = I check every message carefully. You can change this later.</small>
    </label>
    <div class="field">
      <span>How do you learn best?</span>
      <div class="pick-row">
        ${STYLE_OPTIONS.map(([value, label, hint]) => `
          <label class="pick">
            <input type="radio" name="learningStyle" value="${value}" ${value === style ? 'checked' : ''}>
            <span><b>${esc(label)}</b><small>${esc(hint)}</small></span>
          </label>`).join('')}
      </div>
      <small>Sets the order of your coach plan: read first, watch first, or practise first. You can change it any time.</small>
    </div>
  </fieldset>`;
}

function readOnboarding(data) {
  const experience = String(data.get('experience') || '');
  const trainedBefore = String(data.get('trainedBefore') || '');
  const confidence = Number(data.get('confidence'));
  const learningStyle = String(data.get('learningStyle') || '');
  const onboarding = {};
  if (EXPERIENCE_OPTIONS.some(([value]) => value === experience)) onboarding.experience = experience;
  if (HISTORY_OPTIONS.some(([value]) => value === trainedBefore)) onboarding.trainedBefore = trainedBefore;
  if (Number.isInteger(confidence) && confidence >= 1 && confidence <= 5) onboarding.confidence = confidence;
  if (STYLE_OPTIONS.some(([value]) => value === learningStyle)) onboarding.learningStyle = learningStyle;
  return onboarding;
}

function bindRange(input) {
  if (!input) return;
  const output = input.closest('.field')?.querySelector('.mono');
  input.addEventListener('input', () => {
    if (output) output.textContent = `${input.value}/5`;
  });
}

function mountPasswordToggles(root = view) {
  for (const input of $$('input[type="password"]', root)) {
    if (input.dataset.visibilityControl) continue;
    input.dataset.visibilityControl = 'true';
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'password-toggle';
    button.textContent = 'Show';
    button.setAttribute('aria-label', 'Show password');
    input.insertAdjacentElement('afterend', button);
    input.closest('.field')?.classList.add('has-password-toggle');
    button.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Hide' : 'Show';
      button.setAttribute('aria-label', `${show ? 'Hide' : 'Show'} password`);
      input.focus();
    });
  }
}

function themeBars(themes, { empty = 'No themed answers yet.', limit = 0 } = {}) {
  const rows = themes.filter(theme => theme.answers > 0).slice(0, limit || themes.length);
  if (!rows.length) return `<p class="muted">${esc(empty)}</p>`;
  return `<ul class="bars theme-bars">${rows.map((theme, index) => `
    <li>
      <div class="bar-head">
        <span>${esc(theme.name)}${index === 0 && rows.length > 1 ? ' <span class="chip chip-coral">weakest</span>' : ''}</span>
        <span class="mono">${theme.correct}/${theme.answers} · ${theme.accuracy}%</span>
      </div>
      ${meter(theme.accuracy, rateTone(theme.accuracy), `${theme.name}: ${theme.accuracy}% correct`)}
    </li>`).join('')}</ul>`;
}

function modeRows(modes) {
  if (!modes.length) return '<p class="muted">No completed sessions yet.</p>';
  return `<ul class="mode-stats">${modes.map(entry => {
    const mode = modeOf(entry.id);
    return `<li>
      <span class="mode-stat-name"><b>${esc(mode.label)}</b><small>${entry.sessions} session${entry.sessions === 1 ? '' : 's'} · ${entry.answers} answers</small></span>
      <span class="mode-stat-meter">${meter(entry.accuracy, rateTone(entry.accuracy), `${mode.label}: ${entry.accuracy}% verdict accuracy`)}</span>
      <span class="mode-stat-score">${entry.accuracy}%<small>verdicts</small></span>
      <span class="mode-stat-score">${entry.avgScore}<small>avg pts</small></span>
    </li>`;
  }).join('')}</ul>`;
}

function channelSplit(channels) {
  return `<div class="channel-split">${channels.map(entry => `
    <div class="channel-card">
      <span class="stat-ico tone-blue">${icon(entry.channel === 'sms' ? 'sms' : 'mail')}</span>
      <div>
        <b>${entry.channel === 'sms' ? 'Text messages' : 'Email'}</b>
        <span class="mono">${entry.correct}/${entry.answers} · ${entry.accuracy}%</span>
      </div>
      <b class="channel-rate">${entry.answers ? `${entry.accuracy}%` : '—'}</b>
    </div>`).join('')}</div>`;
}

const heatTone = rate => (rate >= 85 ? 'h5' : rate >= 70 ? 'h4' : rate >= 55 ? 'h3' : rate >= 40 ? 'h2' : 'h1');

function heatmap(data) {
  if (!data || !Array.isArray(data.cells) || !data.cells.length) return '<p class="muted">No department answers yet. This grid fills as teams train.</p>';
  const cells = new Map(data.cells.map(cell => [`${cell.department}|${cell.theme}`, cell]));
  return `<div class="heat-scroll">
    <div class="heatmap" style="--cols:${data.themes.length}" role="table" aria-label="Department accuracy by phishing type">
      <div class="heat-row heat-head" role="row">
        <span role="columnheader">Department</span>
        ${data.themes.map(theme => `<span role="columnheader">${esc(theme)}</span>`).join('')}
      </div>
      ${data.departments.map(department => `
        <div class="heat-row" role="row">
          <b role="rowheader">${esc(department)}</b>
          ${data.themes.map(theme => {
            const cell = cells.get(`${department}|${theme}`);
            if (!cell) return `<span class="heat-cell h0" role="cell" title="${esc(department)} · ${esc(theme)}: no answers yet">—</span>`;
            return `<span class="heat-cell ${heatTone(cell.accuracy)}" role="cell" title="${esc(department)} · ${esc(theme)}: ${cell.correct}/${cell.answers} correct (${cell.accuracy}%)">${cell.accuracy}%</span>`;
          }).join('')}
        </div>`).join('')}
    </div>
  </div>
  <div class="heat-legend" aria-hidden="true">
    <span><i class="heat-key h1"></i> under 40%</span>
    <span><i class="heat-key h2"></i> 40–54%</span>
    <span><i class="heat-key h3"></i> 55–69%</span>
    <span><i class="heat-key h4"></i> 70–84%</span>
    <span><i class="heat-key h5"></i> 85%+</span>
    <span><i class="heat-key h0"></i> no data</span>
  </div>`;
}

function learnNudge(current) {
  if (current.nudgeOff) return '';
  const answered = current.session.items.filter(entry => entry.answer);
  const wrong = answered.filter(entry => !entry.answer.correct).length;
  if (answered.length < 3 || wrong < 2 || wrong * 2 < answered.length) return '';
  return `<div class="learn-nudge">
    <span class="learn-nudge-ico">${icon('eye')}</span>
    <div>
      <b>${wrong} of ${answered.length} verdicts missed.</b>
      <p>If this is starting to feel like guesswork, stop here and learn the patterns from zero. The Learn centre covers what phishing is, how it works and every type — then you can come back fresh.</p>
    </div>
    <div class="learn-nudge-actions">
      <button class="btn btn-primary btn-sm" type="button" data-action="quit-learn">Quit &amp; learn</button>
      <button class="btn btn-ghost btn-sm" type="button" data-action="keep-going">Keep going</button>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ */
/* Home                                                                */
/* ------------------------------------------------------------------ */

async function homeView() {
  painted = 'home';
  const me = state.me;
  const [board, stats, learning] = await Promise.all([
    api(`/api/leaderboard`).catch(() => null),
    api('/api/stats').catch(() => null),
    api('/api/learning').catch(() => null)
  ]);
  if (learning) state.learning = learning;
  const record = me?.record;
  const active = me?.activeSession;
  const top = board?.people?.slice(0, 5) || [];
  const lesson = learnProgress();
  const pathCount = learning?.paths?.length || me?.progression?.paths?.length || 15;
  const lessonPercent = Math.round((lesson.done / lesson.total) * 100);
  const unlockedBadges = me?.progression?.achievements?.filter(badge => badge.unlockedAt).slice(0, 3) || [];
  const suggestion = suggestedModeFor(me?.profile);
  const rec = recommendFor(me);
  const goal = me?.daily?.goal || 10;
  const today = me?.daily?.answers || 0;
  const remaining = Math.max(0, goal - today);
  const goalMet = today >= goal;
  const goalPercent = Math.min(100, Math.round((today / goal) * 100));
  const capabilityStrip = `
  <div class="academy-capabilities" aria-label="Cybersecurity learning topics">
    <span class="brand-strip-label">One academy · many ways to get cyber-ready</span>
    <div class="academy-capability-row">
      <a href="#/learn"><span>${icon('network')}</span>Networks</a>
      <a href="#/learn"><span>${icon('terminal')}</span>Linux</a>
      <a href="#/learn"><span>${icon('code')}</span>Web security</a>
      <a href="#/learn"><span>${icon('shield')}</span>Blue team</a>
      <a href="#/learn"><span>${icon('search')}</span>Forensics</a>
      <a href="#/learn"><span>${icon('eye')}</span>Human defense</a>
    </div>
  </div>`;

  view.innerHTML = `
  <section class="hero">
    <img class="hero-art hero-network" src="./assets/cyber-network.jfif" alt="" aria-hidden="true" fetchpriority="low">
    <div class="hero-logo-stage" aria-hidden="true">
      <span class="hero-logo-orbit"></span>
      <div class="hero-logo-float">
        <span class="hero-logo-halo"></span>
        <div class="hero-logo-spin">
          <div class="hero-logo-face hero-logo-front">
            <picture>
              <source srcset="./assets/hookline-3d-logo.webp" type="image/webp">
              <img src="./assets/hookline-3d-logo.png" alt="" width="900" height="900" fetchpriority="high" decoding="async">
            </picture>
          </div>
          <div class="hero-logo-face hero-logo-back">
            <picture>
              <source srcset="./assets/hookline-3d-logo.webp" type="image/webp">
              <img src="./assets/hookline-3d-logo.png" alt="" width="900" height="900" loading="lazy" decoding="async">
            </picture>
          </div>
        </div>
      </div>
    </div>
    <div class="hero-copy">
      <p class="eyebrow">${icon('spark')} Hookline · Cybersecurity Academy</p>
      <h1>Learn cyber security.<br>Level up for real.</h1>
      <p class="lede">${me?.profile?.experience === 'new' || me?.profile?.trainedBefore === 'never' ? `Start from the fundamentals, then explore networking, Linux, web security, digital forensics and more. Learn at your own pace, earn XP for verified progress, and practise safely.` : `Build skills across digital safety, networks, Linux, application security, cloud and defensive operations. Earn XP, climb levels, unlock badges and practise in safe, fictional labs.`}</p>
      <div class="hero-actions">
        <a class="btn btn-primary btn-lg" href="#/learn">${icon('route')} Explore the academy${lesson.done ? ` · ${lesson.done}/${lesson.total}` : ''}${icon('arrowRight')}</a>
        <a class="btn btn-ghost btn-lg" href="${me ? '#/train' : '#/login'}">${icon('target')} ${active ? 'Resume your lab' : me ? 'Try a practice lab' : 'Log in to practice'}</a>
      </div>
      <div class="hero-steps">
        <span><b>1</b>Learn new skills</span>
        <span><b>2</b>Practice safely</span>
        <span><b>3</b>Earn XP &amp; badges</span>
      </div>
    </div>
    <div class="hero-panel">
      ${me ? `
        <div class="hero-ring">
          ${ring(record.accuracy, 'cyan')}
          <div>
            <p class="eyebrow">Investigation accuracy</p>
            <p class="hero-ring-name">${esc(me.profile.displayName)}</p>
            <p class="muted">${esc(me.progression?.level.title || 'Beginner')} · ${fmtNumber(me.progression?.xp || 0)} XP</p>
          </div>
        </div>
        <div class="hero-lines">
          <div><span>Daily goal</span><b>${today} of ${goal} answers</b></div>
          <div><span>Streak</span><b>${me.streak} day${me.streak === 1 ? '' : 's'}</b></div>
          <div><span>Team rank</span><b>${record.rank ? `#${record.rank} of ${record.rankedCount}` : 'Unranked'}</b></div>
          <div><span>Academy paths</span><b>${me.progression?.completedPaths || 0} of ${pathCount} complete</b></div>
        </div>
        ${active ? `<a class="resume-strip" href="#/session/${active.id}">
          <span class="resume-dot"></span>
          <span><b>Session in progress · ${esc(modeOf(active.mode).label)}</b><small>${active.answered} of ${active.total} answered</small></span>
          ${icon('arrowRight')}
        </a>` : ''}
      ` : `
        <div class="hero-guest">
          <span class="hero-guest-ico">${icon('shield')}</span>
          <h2>Your cyber journey starts here.</h2>
          <p>Browse every learning path, then create a free learner profile to save verified progress, earn XP, build levels and collect achievements across devices.</p>
          <a class="btn btn-primary" href="#/register">Join the academy${icon('arrowRight')}</a>
          <a class="link-inline" href="#/login">I already have an account</a>
        </div>
      `}
    </div>
  </section>

  ${capabilityStrip}

  ${homeJourney(learning)}

  <section class="overview">
    <article class="card">
      <header class="card-head">
        <h2>${icon('target')} Your training record</h2>
        <a class="link-quiet" href="${me ? '#/records' : '#/login'}">${me ? 'Open record' : 'Log in'}</a>
      </header>
      ${me ? `
        <div class="stat-row">
          ${statTile({ label: 'Points', value: fmtNumber(record.points), iconName: 'spark', tone: 'cyan' })}
          ${statTile({ label: 'XP', value: fmtNumber(me.progression?.xp || 0), sub: me.progression?.level.title || 'Beginner', iconName: 'award', tone: 'violet' })}
          ${statTile({ label: 'Accuracy', value: `${record.accuracy}%`, iconName: 'target', tone: 'mint' })}
          ${statTile({ label: 'Sessions', value: record.sessionsCompleted, iconName: 'check', tone: 'blue' })}
        </div>
        <ul class="mini-list">
          ${(me.sessions || []).slice(0, 3).map(session => `
            <li>
              <a href="${sessionLink(session)}">
                <span class="mini-when">${esc(timeAgo(session.createdAt))}</span>
                <span class="mini-main">${session.status === 'completed' ? `${session.correctCount} of ${session.total} correct` : `${session.answered} of ${session.total} answered`}</span>
                <span class="chip chip-${session.status === 'completed' ? 'mint' : 'warn'}">${session.status === 'completed' ? `${session.avgScore} pts` : 'in progress'}</span>
              </a>
            </li>`).join('') || '<li class="muted">No sessions yet — the first one takes about three minutes.</li>'}
        </ul>
      ` : emptyState({ iconName: 'users', title: 'No record yet', body: 'Create an account with your name, email and department, then every session is saved to your record.', action: '<a class="btn btn-primary" href="#/register">Create an account</a>' })}
    </article>

    ${me ? `<article class="card streak-card">
      <header class="card-head">
        <h2>${icon('spark')} Daily rhythm</h2>
        <span class="chip chip-${goalMet ? 'mint' : 'warn'}">${goalMet ? 'Goal met' : `${today} of ${goal}`}</span>
      </header>
      <div class="streak-hero">
        <div class="streak-days">
          <span class="streak-mark">${icon('spark')}</span>
          <b>${me.streak}</b>
          <small>day${me.streak === 1 ? '' : 's'} in a row</small>
        </div>
        <div class="streak-goal">
          ${ring(goalPercent, goalMet ? 'mint' : 'warn')}
          <div>
            <b>${today} of ${goal}</b>
            <small>${goalMet ? `${me.daily.correct} correct today — come back tomorrow` : `${remaining} more to keep the streak alive`}</small>
          </div>
        </div>
      </div>
      <p class="muted">${me.streak ? 'Ten answers a day keeps the streak counting. Correct calls and full debriefs count the same.' : 'Answer your first message today to start a streak. Ten answers a day is the goal.'}</p>
      <a class="btn btn-primary btn-sm" href="#/train">${goalMet ? 'Bonus session' : 'Keep the streak'}${icon('arrowRight')}</a>
    </article>` : ''}

    <article class="card">
      <header class="card-head">
        <h2>${icon('trophy')} Leaderboard</h2>
        <a class="link-quiet" href="#/leaderboard">All rankings</a>
      </header>
      ${top.length ? `
        <ol class="board-mini">
        ${top.map(person => `
            <li class="${person.you ? 'is-you' : ''}">
              <span class="rank">${person.rank}</span>
              <span class="board-name">${esc(person.name)}<small>${esc(person.department)}</small></span>
              <span class="board-pts">${fmtNumber(person.points)}<small>pts</small></span>
            </li>`).join('')}
        </ol>
        ${board.demo ? '<p class="fineprint">Demo trainees are included in these rankings.</p>' : ''}
        ${board.you && board.you.rank > 5 ? `<p class="board-you">You are #${board.you.rank} with ${fmtNumber(board.you.points)} points.</p>` : ''}
      ` : emptyState({ iconName: 'trophy', title: 'The board is open', body: 'Finish a session to put your name on it.', action: '<a class="btn btn-primary" href="#/train">Start training</a>' })}
    </article>

    <article class="card">
      <header class="card-head">
        <h2>${icon('chart')} Team pulse</h2>
        <a class="link-quiet" href="#/stats">All statistics</a>
      </header>
      ${stats ? `
        <div class="stat-row">
          ${statTile({ label: 'Trainees', value: fmtNumber(stats.totals.registered), iconName: 'users', tone: 'blue' })}
          ${statTile({ label: 'Answers', value: fmtNumber(stats.totals.answers), iconName: 'check', tone: 'aqua' })}
          ${statTile({ label: 'Avg score', value: stats.totals.avgScore, iconName: 'chart', tone: 'violet' })}
        </div>
        ${stats.demo ? '<p class="fineprint">Demo training records are included in these totals.</p>' : ''}
        <p class="chart-label">Answers over the last 14 days</p>
        ${sparkline(stats.daily)}
      ` : '<p class="muted">Statistics are unavailable right now.</p>'}
    </article>

    <article class="card coach-home">
      <header class="card-head">
        <h2>${icon('spark')} Your coach</h2>
        <span class="chip chip-${rec.known ? 'cyan' : 'blue'}">${rec.known ? 'Tuned to your answers' : 'Starting path'}</span>
      </header>
      <p class="muted">${esc(rec.reason)}</p>
      <ul class="coach-mini">
        <li><span>Read</span><b>${esc(rec.module.title)}</b></li>
        <li><span>Watch</span><b>${esc(rec.reel.title)}</b></li>
        <li><span>Train</span><b>${esc(modeOf(rec.mode).label)}</b></li>
      </ul>
      <div class="learn-mini">
        ${meter(lessonPercent, 'cyan', `Course ${lessonPercent}% complete`)}
        <span class="mono">${lesson.done}/${lesson.total} paths</span>
      </div>
      ${me ? `<div class="home-badge-preview"><div><b>Achievements</b><a href="#/progress">${me.progression.achievements.filter(badge => badge.unlockedAt).length}/${me.progression.achievements.length} earned</a></div>${unlockedBadges.length ? unlockedBadges.map(badge => `<span class="badge-icon" title="${esc(badge.name)}">${icon(badge.icon)}</span>`).join('') : `<span class="home-badge-next">First badge · ${esc(me.progression.achievements.find(badge => !badge.unlockedAt)?.name || 'First Investigation')}</span>`}</div>` : ''}
      <a class="btn btn-primary btn-sm" href="#/learn">${icon('eye')} Open your plan${icon('arrowRight')}</a>
    </article>

    ${me ? `<article class="card">
      <header class="card-head">
        <h2>${icon('alert')} Where you slip</h2>
        <a class="link-quiet" href="#/records">Full record</a>
      </header>
      ${me.themes.length ? `<p class="chart-label">Verdict accuracy by phishing type</p>${themeBars(me.themes, { limit: 3, empty: 'Answer a few questions and your weakest types appear here.' })}` : '<p class="muted">Answer a session and your weakest phishing types appear here.</p>'}
    </article>` : ''}
  </section>`;
  bindHeroLogo();
}

/* ------------------------------------------------------------------ */
/* Train                                                               */
/* ------------------------------------------------------------------ */

async function trainView() {
  painted = 'train';
  const config = await loadConfig();
  if (!state.identity) {
    location.replace('#/login');
    return;
  }
  const me = await refreshMe();
  if (!me) {
    location.replace('#/login');
    return;
  }
  state.learning = await api('/api/learning').catch(() => state.learning);
  const trainingPath = state.learning?.paths?.find(path => path.id === state.trainChallenge) || null;
  const active = me.activeSession;
  const modes = config.modes || [];
  const suggestion = suggestedModeFor(me.profile);
  if (!state.trainMode || !modes.some(mode => mode.id === state.trainMode)) state.trainMode = suggestion;
  const selected = modeOf(state.trainMode);
  const lesson = learnProgress();
  const onboarded = Boolean(me.profile.experience);

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('eye')} Safe practice lab</p>
    <h1>Good to see you, ${esc(firstNameOf(me.profile.displayName))}.</h1>
    <p class="lede">This lab focuses on investigating fictional email and text messages: inspect the clues, make a call and learn from the debrief. For networking, Linux, web security, forensics and more, explore the verified paths in the <a class="link-inline" href="#/learn">Cyber Academy</a>.</p>
  </section>

  ${trainingPath ? `<section class="challenge-room card">
    <header class="card-head"><div><p class="eyebrow">${icon('route')} Guided challenge room</p><h2>${esc(trainingPath.title)}</h2></div><span class="chip chip-${trainingPath.challengeCompleted ? 'mint' : 'blue'}">${trainingPath.challengeCompleted ? 'Room complete · replayable' : `${esc(trainingPath.difficulty)} room`}</span></header>
    <p class="muted">${esc(trainingPath.description)}</p>
    <div class="challenge-room-grid">
      <section class="challenge-room-scene"><p class="eyebrow">Scenario</p><h3>Investigate a fictional message in the Hookline lab.</h3><p>Messages are selected from the authored scenario bank to emphasize this path’s skill. No link opens and all destinations remain on reserved .example domains.</p></section>
      <section><p class="eyebrow">Objectives</p><ul class="path-objectives">${trainingPath.objectives.map(objective => `<li>${icon('check')} ${esc(objective)}</li>`).join('')}</ul></section>
    </div>
    <ol class="challenge-steps"><li><b>Inspect</b><span>Examine sender, content, links and attachments.</span></li><li><b>Decide</b><span>Flag signals, choose a verdict and submit.</span></li><li><b>Debrief</b><span>Review what you found, what you missed and why.</span></li></ol>
    <p class="fineprint">${trainingPath.challengeCompleted ? 'Your completion is saved. Replay for practice; rewards are granted only once.' : 'Complete the session to record this room. Server-verified XP and challenge rewards cannot be repeated for farming.'}</p>
  </section>` : ''}

  ${onboarded ? '' : `
  <section class="card calibrate">
    <header class="card-head"><h2>${icon('info')} Quick calibration</h2><span class="chip chip-warn">One time</span></header>
    <p class="muted">Before your first new-format session, tell us where you are starting from. It only sets your suggested level.</p>
    <form id="calibrate" novalidate>
      <div class="calibrate-grid">
        <div class="field">
          <span>Your experience</span>
          <select name="experience">${EXPERIENCE_OPTIONS.map(([value, label]) => `<option value="${value}" ${value === 'some' ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>
        </div>
        <div class="field">
          <span>Previous training</span>
          <select name="trainedBefore">${HISTORY_OPTIONS.map(([value, label]) => `<option value="${value}">${esc(label)}</option>`).join('')}</select>
        </div>
        <label class="field">
          <span>Confidence <b class="mono">3/5</b></span>
          <input type="range" name="confidence" min="1" max="5" step="1" value="3" class="range" data-confidence>
        </label>
        <div class="field">
          <span>Learning style</span>
          <select name="learningStyle">${STYLE_OPTIONS.map(([value, label]) => `<option value="${value}" ${value === 'read' ? 'selected' : ''}>${esc(label)}</option>`).join('')}</select>
        </div>
      </div>
      <button class="btn btn-primary" type="submit" id="calibrate-save">Save and suggest a level</button>
    </form>
  </section>`}

  ${active ? `
  <section class="card resume-card">
    <div class="resume-main">
      <p class="eyebrow">Session in progress · ${esc(modeOf(active.mode).label)}</p>
      <h2>${active.answered} of ${active.total} answered</h2>
      ${meter(Math.round((active.answered / active.total) * 100), 'cyan', 'Session progress')}
      <p class="muted">Started ${esc(timeAgo(active.createdAt))}. Your answers are saved as you go.</p>
    </div>
    <a class="btn btn-primary btn-lg" href="#/session/${active.id}">Continue${icon('arrowRight')}</a>
  </section>` : ''}

  <section class="card mode-picker">
    <header class="card-head">
      <h2>${icon('target')} Choose your difficulty</h2>
      <span class="chip chip-cyan">${esc(modeOf(suggestion).label)} suggested</span>
    </header>
    <p class="muted">Easy to Insane changes difficulty, hints and penalties. The exam is a timed-feel test with no hints and a ${modeOf('exam').passMark || 70}% pass mark; explanations unlock at the end.</p>
    <div class="mode-grid" role="group" aria-label="Training difficulty">
      ${modes.map(mode => `
        <button class="mode-card ${mode.id === selected.id ? 'is-on' : ''}" type="button" data-mode="${esc(mode.id)}" aria-pressed="${mode.id === selected.id}">
          <span class="mode-top"><b>${esc(mode.label)}</b><span class="mode-kicker">${esc(mode.kicker)}</span></span>
          <span class="mode-blurb">${esc(mode.blurb)}</span>
          <span class="mode-meta">
            <span>${esc(difficultyLabel(mode))}</span>
            <span>${esc(hintLabel(mode))}</span>
            ${mode.exam ? `<span>Pass ${mode.passMark}%</span>` : ''}
          </span>
          ${mode.id === suggestion ? '<span class="mode-badge">Suggested for you</span>' : ''}
        </button>`).join('')}
    </div>
    <div class="mode-summary" id="mode-summary">${modeSummary(selected, config)}</div>
    <div class="mode-start">
      <button class="btn btn-primary btn-lg" type="button" id="start-session">Start ${esc(selected.label)} session${icon('arrowRight')}</button>
      <a class="btn btn-ghost" href="#/learn">${icon('eye')} Learn the patterns first${lesson.done ? ` · ${lesson.done}/${lesson.total}` : ''}</a>
    </div>
  </section>

  <section class="train-grid">
    <article class="card learn-banner">
      <header class="card-head"><h2>${icon('route')} Cyber Academy</h2><span class="chip chip-blue">${lesson.done}/${lesson.total} paths</span></header>
      <p class="muted">Explore ${state.learning?.paths?.length || lesson.total} guided paths across core cyber skills, defensive security and human defense. Pass server-verified knowledge checks to save progress and earn XP.</p>
      ${meter(Math.round((lesson.done / lesson.total) * 100), 'cyan', 'Course progress')}
      <a class="btn btn-primary" href="#/learn">${lesson.done ? 'Continue learning' : 'Explore the academy'}${icon('arrowRight')}</a>
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('info')} How a question works</h2></header>
      <ol class="how">
        <li><span class="how-n">1</span><div><b>Tap the parts</b><p>Sender, subject, links, QR codes and files all open in the inspector.</p></div></li>
        <li><span class="how-n">2</span><div><b>Flag what is suspicious</b><p>Flag the parts you distrust. Flagging neutral text costs points, so choose deliberately.</p></div></li>
        <li><span class="how-n">3</span><div><b>Call it, then read the debrief</b><p>${selected.exam ? 'In Exam mode the verdicts are recorded silently; full explanations unlock on the results screen.' : 'The message is annotated with what you found and what you missed, and why it matters.'}</p></div></li>
        <li><span class="how-n">4</span><div><b>Learn as you go</b><p>After a rough start, a “Quit &amp; learn” option appears — your progress stays saved.</p></div></li>
      </ol>
    </article>
  </section>`;

  for (const button of $$('.mode-card', view)) {
    button.addEventListener('click', () => {
      state.trainMode = button.dataset.mode;
      const mode = modeOf(state.trainMode);
      for (const node of $$('.mode-card', view)) {
        const on = node.dataset.mode === state.trainMode;
        node.classList.toggle('is-on', on);
        node.setAttribute('aria-pressed', String(on));
      }
      $('#mode-summary').innerHTML = modeSummary(mode, config);
      $('#start-session').innerHTML = `Start ${esc(mode.label)} session${icon('arrowRight')}`;
    });
  }

  const calibration = $('#calibrate');
  if (calibration) {
    bindRange($('[data-confidence]', calibration));
    calibration.addEventListener('submit', async event => {
      event.preventDefault();
      const data = new FormData(calibration);
      const onboarding = readOnboarding(data);
      const button = $('#calibrate-save');
      button.disabled = true;
      button.textContent = 'Saving…';
      try {
        await api('/api/profile', {
          method: 'POST',
          body: { displayName: me.profile.displayName, email: me.profile.email, department: me.profile.department, onboarding }
        });
        const next = await refreshMe({ quiet: true });
        if (next) state.trainMode = suggestedModeFor(next.profile);
        toast(`Saved. We suggest starting in ${modeOf(state.trainMode).label}.`, 'success');
        trainView();
      } catch (error) {
        toast(apiMessage(error), 'error');
        button.disabled = false;
        button.textContent = 'Save and suggest a level';
      }
    });
  }

  $('#start-session').addEventListener('click', async event => {
    const button = event.currentTarget;
    const mode = modeOf(state.trainMode);
    if (active) {
      const proceed = await confirmDialog({
        title: `Start a new ${mode.label} session?`,
        body: `<p>Your current session (${active.answered} of ${active.total} answered) will be closed. Questions you already answered stay in your record.</p>`,
        confirm: 'Start new'
      });
      if (!proceed) return;
    }
    if (mode.exam) {
      const proceed = await confirmDialog({
        title: 'Begin the exam?',
        body: `<p>${state.config?.sessionLength || 10} questions, no hints, and no feedback until you submit the last answer. You pass at <b>${mode.passMark}%</b> average. Your session is saved as you go.</p>`,
        confirm: 'Begin exam',
        cancel: 'Not yet'
      });
      if (!proceed) return;
    }
    button.disabled = true;
    button.innerHTML = 'Building your session…';
    try {
      const sessionBody = { sessionId: newId(), mode: mode.id };
      if (state.trainChallenge) sessionBody.challengeId = state.trainChallenge;
      const data = await api('/api/sessions', { method: 'POST', body: sessionBody });
      await refreshMe({ quiet: true });
      state.trainChallenge = null;
      location.hash = `#/session/${data.session.id}`;
    } catch (error) {
      toast(apiMessage(error), 'error');
      button.disabled = false;
      button.innerHTML = `Try again${icon('arrowRight')}`;
    }
  });
}

function modeSummary(mode, config) {
  return `
    <div>
      <p class="eyebrow">${icon('info')} ${esc(mode.kicker)} mode</p>
      <h3>${esc(mode.label)} · ${esc(difficultyLabel(mode))}</h3>
      <p class="muted">${esc(mode.blurb)}</p>
    </div>
    <ul class="plan">
      <li><span>Questions</span><b>${config.sessionLength}</b></li>
      <li><span>Hints</span><b>${mode.hints ? (mode.freeHints ? 'Free' : `−${config.hintPenalty} points`) : 'Not available'}</b></li>
      <li><span>Explanations</span><b>${mode.exam ? 'After the exam' : 'After every question'}</b></li>
      <li><span>Messages</span><b>Built fresh for every session</b></li>
    </ul>`;
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

async function authView() {
  painted = 'auth';
  if (state.identity) {
    location.replace('#/home');
    return;
  }
  await loadConfig().catch(() => null);
  const config = state.config || { departments: ['Other'] };
  const mode = location.hash.startsWith('#/register') ? 'register' : 'login';
  const departments = (config.departments || ['Other'])
    .map(name => `<option value="${esc(name)}">${esc(name)}</option>`).join('');

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('shield')} ${mode === 'register' ? 'Create an account' : 'Welcome back'}</p>
    <h1>${mode === 'register' ? 'Make this record yours.' : 'Log in to your lab.'}</h1>
    <p class="lede">${mode === 'register'
      ? 'One account keeps your sessions, points, notes and streak together — log in from any browser and pick up where you left off.'
      : 'Your sessions, points and coach plan are waiting. Use the email and password you signed up with.'}</p>
  </section>
  <div class="tabs auth-tabs" role="tablist">
    <a class="tab ${mode === 'login' ? 'is-on' : ''}" href="#/login" role="tab" aria-selected="${mode === 'login'}">Log in</a>
    <a class="tab ${mode === 'register' ? 'is-on' : ''}" href="#/register" role="tab" aria-selected="${mode === 'register'}">Create account</a>
  </div>
  <form class="card form-card auth-card" id="auth-form" novalidate>
    ${mode === 'register' ? `
      <fieldset class="onboarding identity-step">
        <legend><span class="step-badge">1</span> Who you are</legend>
        <div class="field-grid">
          <label class="field">
            <span>Full name</span>
            <input name="displayName" maxlength="40" autocomplete="name" placeholder="Alex Morgan" required>
            <small>Shown on the leaderboard, so use the name your team knows.</small>
          </label>
          <label class="field">
            <span>Email address</span>
            <input name="email" type="email" maxlength="120" autocomplete="email" placeholder="name@gmail.com" required>
            <small>This is your login. It is never shown on the leaderboard. If this email already has a record from the old version, this sign-up adds its password.</small>
          </label>
          <label class="field">
            <span>Department</span>
            <select name="department" required>${departments}</select>
            <small>Departments can be edited by an administrator in Admin → Settings.</small>
          </label>
        </div>
      </fieldset>
      <fieldset class="onboarding identity-step">
        <legend><span class="step-badge">2</span> Choose a password</legend>
        <div class="field-grid two">
          <label class="field">
            <span>Password</span>
            <input name="password" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="At least 8 characters" required>
          </label>
          <label class="field">
            <span>Repeat password</span>
            <input name="confirm" type="password" minlength="8" maxlength="128" autocomplete="new-password" placeholder="Type it again" required>
          </label>
        </div>
        <small>Hashed with PBKDF2 before it is stored — the site never keeps the plain password.</small>
      </fieldset>
      ${onboardingFields({ experience: 'some', trainedBefore: 'never', confidence: 3 })}
      <button class="btn btn-primary btn-lg" type="submit" id="auth-submit">Create my account${icon('arrowRight')}</button>
      <p class="fineprint">Already registered? <a class="link-inline" href="#/login">Log in</a>. You can log out and switch accounts at any time.</p>
    ` : `
      <div class="field-grid">
        <label class="field">
          <span>Email address</span>
          <input name="email" type="email" maxlength="120" autocomplete="email" placeholder="name@gmail.com" required>
        </label>
        <label class="field">
          <span>Password</span>
          <input name="password" type="password" maxlength="128" autocomplete="current-password" required>
        </label>
      </div>
      <button class="btn btn-primary btn-lg" type="submit" id="auth-submit">Log in${icon('arrowRight')}</button>
      <p class="fineprint">New here? <a class="link-inline" href="#/register">Create an account</a>. This lab has no password-reset email — if you forget your password, create a new account.</p>
    `}
  </form>`;

  const form = $('#auth-form');
  mountPasswordToggles(form);
  if (mode === 'register') bindRange($('[data-confidence]', view));
  form.addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(form);
    const button = $('#auth-submit');
    const email = String(data.get('email') || '').trim();
    const password = String(data.get('password') || '');
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) return toast('Enter a valid email address, for example name@gmail.com.', 'error');
    let body = { email, password };
    if (mode === 'register') {
      const displayName = String(data.get('displayName') || '').trim();
      if (displayName.length < 2) return toast('Enter your name (at least 2 characters).', 'error');
      if (password !== String(data.get('confirm') || '')) return toast('The two passwords do not match.', 'error');
      if (password.length < 8) return toast('Use a password of at least 8 characters.', 'error');
      body = { displayName, email, password, department: String(data.get('department') || ''), onboarding: readOnboarding(data) };
    }
    button.disabled = true;
    button.textContent = mode === 'register' ? 'Creating…' : 'Logging in…';
    try {
      const result = await api(mode === 'register' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body });
      saveIdentity({ id: result.profile.id, name: result.profile.displayName, token: result.token });
      await refreshMe({ quiet: true });
      paintChip();
      state.trainMode = suggestedModeFor(state.me?.profile);
      toast(mode === 'register' ? 'Account created — welcome to Hookline.' : `Welcome back, ${firstNameOf(result.profile.displayName)}.`, 'success');
      location.hash = mode === 'register' ? '#/train' : '#/home';
    } catch (error) {
      toast(apiMessage(error), 'error');
      button.disabled = false;
      button.innerHTML = `${mode === 'register' ? 'Create my account' : 'Log in'}${icon('arrowRight')}`;
    }
  });
}

function signOut() {
  play = null;
  state.me = null;
  clearIdentity();
  toast('Signed out. Your progress stays on your account.', 'success');
  if (location.hash === '#/login') route();
  else location.hash = '#/login';
}

function bindAccountMenu() {
  const toggle = $('#account-toggle');
  const menu = $('#account-menu');
  if (!toggle || !menu) return;
  const close = () => {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', event => {
    event.stopPropagation();
    const open = menu.hidden;
    menu.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('#account')) close();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') close();
  });
  const logout = $('#account-logout');
  logout.addEventListener('click', async () => {
    close();
    try {
      await api('/api/auth/logout', { method: 'POST', body: {} });
    } catch { /* sign out locally even if the request fails */ }
    signOut();
  });
}

/* ------------------------------------------------------------------ */
/* Session player                                                      */
/* ------------------------------------------------------------------ */

function playFor(session) {
  if (play && play.session.id === session.id) {
    play.session = session;
    return play;
  }
  const firstOpen = session.items.findIndex(item => !item.answer);
  play = {
    session,
    index: firstOpen === -1 ? session.items.length - 1 : firstOpen,
    selected: null,
    flagged: new Set(),
    verdict: null,
    busy: false,
    focus: null,
    startedAt: Date.now()
  };
  return play;
}

async function sessionView(match) {
  painted = 'session';
  const id = match[1];
  if (!state.identity) {
    location.replace('#/login');
    return;
  }
  await loadConfig();
  let data;
  try {
    data = await api(`/api/sessions/${id}`);
  } catch (error) {
    view.innerHTML = `<section class="page-head"><p class="eyebrow">${icon('alert')} Not available</p><h1>That session could not be opened.</h1><p class="lede">${esc(apiMessage(error))}</p><a class="btn btn-primary" href="#/train">Back to training</a></section>`;
    return;
  }
  if (data.session.status === 'completed') {
    location.replace(`#/session/${id}/summary`);
    return;
  }
  if (data.session.status === 'abandoned') {
    view.innerHTML = `<section class="page-head"><p class="eyebrow">${icon('clock')} Session closed</p><h1>This session was left early.</h1><p class="lede">Your answered questions are still in your record. Start fresh at a level that fits, or read the Learn centre first.</p><div class="hero-actions"><a class="btn btn-primary" href="#/train">Pick a level${icon('arrowRight')}</a><a class="btn btn-ghost" href="#/learn">${icon('eye')} Learn centre</a></div></section>`;
    return;
  }
  if (data.session.challengeId) state.learning = await api('/api/learning').catch(() => state.learning);
  paintSession(playFor(data.session));
}

function hintControl(session, item, mode) {
  if (!mode.hints) return `<span class="play-lock">${icon('lock')} No hints in ${esc(mode.label)}</span>`;
  return `<button class="btn btn-ghost btn-sm" type="button" data-action="hint">
    ${icon('card')} Hint ${item.hintUsed ? '<span class="cost is-used">used</span>' : `<span class="cost">${session.hintPenalty > 0 ? `−${session.hintPenalty}` : 'free'}</span>`}
  </button>`;
}

function paintSession(current) {
  const { session } = current;
  const item = session.items[current.index];
  const debrief = Boolean(item.answer);
  const mode = modeOf(session.mode);
  const isExam = Boolean(mode.exam);
  const progress = Math.round((session.items.filter(entry => entry.answer).length / session.total) * 100);
  const families = state.config?.families || [];
  const challenge = state.learning?.paths?.find(path => path.id === session.challengeId);

  let viewState = { selected: current.selected, flagged: current.flagged, locked: debrief };
  if (debrief) {
    if (isExam) {
      viewState = { locked: true };
    } else {
      const marks = {};
      for (const part of ['sender', 'replyto', 'subject', ...item.message.body.map((_, i) => `b${i}`), ...(item.message.attachments || []).map((_, i) => `a${i}`)]) {
        if (item.answer.falseFlags.includes(part)) marks[part] = 'false';
      }
      for (const result of item.answer.results) marks[result.target] = result.found ? 'found' : 'missed';
      viewState = { marks, locked: true, focus: current.focus, flags: item.reveal?.flags };
    }
  }

  const instruction = isExam
    ? (debrief ? 'Answer recorded. Correctness and explanations stay hidden until the exam ends.' : 'Exam in progress. Read carefully — no hints, and no feedback until you submit the final answer.')
    : (debrief ? 'Your debrief is on the card. Amber marks show signals you missed.' : 'Take your time. Tap any part of the message to inspect it, then flag what you do not trust.');

  view.innerHTML = `
  <section class="play" id="play">
    <header class="play-head">
      <div class="play-progress">
        <div class="play-count">
          <span class="chip chip-cyan">${esc(mode.label)}</span>
          ${challenge ? `<span class="chip chip-violet">${esc(challenge.title)} room</span>` : ''}
          <span class="chip chip-blue">Question ${current.index + 1} of ${session.total}</span>
          <span class="muted">${session.items.filter(entry => entry.answer).length} answered</span>
        </div>
        ${meter(progress, 'cyan', 'Session progress')}
      </div>
      <div class="play-actions">
        ${hintControl(session, item, mode)}
        <a class="btn btn-ghost btn-sm" href="#/home">Save &amp; exit</a>
      </div>
    </header>

    <p class="instruction">${esc(instruction)}</p>

    <div class="message-wrap">${renderMessage(item.message, viewState)}</div>

    <div class="console" id="console">
      ${debrief ? (isExam ? examPanel(item, current) : debriefPanel(item, current, families)) : questionConsole(item, current, families)}
    </div>
  </section>`;

  const root = $('#play');
  root.addEventListener('click', event => onPlayClick(event, item, current));
  root.addEventListener('keydown', event => {
    if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('[data-part]')) {
      event.preventDefault();
      event.target.closest('[data-part]').click();
    }
  });
}

function examPanel(item, current) {
  const answered = current.session.items.filter(entry => entry.answer).length;
  const isLast = current.index >= current.session.items.length - 1;
  return `
    <div class="debrief exam-locked">
      <header class="debrief-head">
        <span class="debrief-mark is-neutral">${icon('lock')}</span>
        <div class="debrief-title">
          <h2>${isLast ? 'Exam complete' : 'Answer recorded'}</h2>
          <p>${answered} of ${current.session.total} answered. Exam mode hides correctness and explanations until the end.</p>
        </div>
      </header>
      <div class="debrief-stats">
        <span>${icon('lock')} No hints in this mode</span>
        <span>${icon('eye')} Full explanations on your results screen</span>
      </div>
      ${learnNudge(current)}
      <footer class="debrief-actions">
        <button class="btn btn-ghost" type="button" data-action="prev" ${current.index === 0 ? 'disabled' : ''}>${icon('arrowLeft')} Previous</button>
        <button class="btn btn-primary" type="button" data-action="next">${isLast ? 'Submit and see results' : 'Next question'}${icon('arrowRight')}</button>
      </footer>
    </div>`;
}

function questionConsole(item, current, families) {
  const selected = current.selected;
  const flagged = selected ? current.flagged.has(selected) : false;
  const info = selected ? partInfo(item.message, selected) : null;
  const family = info ? families.find(entry => entry.id === info.family) : null;
  const count = current.flagged.size;
  return `
    <div class="inspect ${selected ? 'is-open' : ''}" id="inspect">
      ${selected ? `
        <span class="inspect-ico">${icon(info.icon)}</span>
        <div class="inspect-copy">
          <b>${esc(info.label)}</b>
          <span class="inspect-detail">${esc(info.detail)}</span>
          ${info.excerpt ? `<span class="inspect-excerpt">${esc(info.excerpt)}</span>` : ''}
        </div>
        <button class="btn btn-sm ${flagged ? 'btn-danger' : 'btn-ghost'}" type="button" data-action="flag" data-target="${esc(selected)}">
          ${icon('flag')} ${flagged ? 'Remove flag' : 'Flag as suspicious'}
        </button>
      ` : `
        <span class="inspect-ico">${icon('search')}</span>
        <div class="inspect-copy">
          <b>Inspector</b>
          <span class="inspect-detail">Tap the sender, the subject, a link, a QR code or a file to see exactly what it is.</span>
        </div>
      `}
    </div>
    <div class="console-row">
      <div class="verdicts" role="group" aria-label="Your verdict">
        <button class="verdict ${current.verdict === 'safe' ? 'is-on' : ''}" type="button" data-verdict="safe" aria-pressed="${current.verdict === 'safe'}">
          ${icon('shield')}<span>Looks safe</span>
        </button>
        <button class="verdict verdict-phish ${current.verdict === 'phish' ? 'is-on' : ''}" type="button" data-verdict="phish" aria-pressed="${current.verdict === 'phish'}">
          ${icon('flag')}<span>It’s phishing</span>
        </button>
      </div>
      <button class="btn btn-primary" type="button" data-action="check" ${current.verdict ? '' : 'disabled'}>
        Check answer ${count ? `<span class="btn-count">${count} flagged</span>` : ''}
      </button>
    </div>
    <p class="console-note">${family ? esc(family.label) : `${count} part${count === 1 ? '' : 's'} flagged`} · flagging neutral text costs points, so flag deliberately.</p>`;
}

function debriefPanel(item, current, families) {
  const answer = item.answer;
  const reveal = item.reveal || {};
  const familyOf = id => families.find(entry => entry.id === id) || { label: id, color: '#8fb3c9' };
  const isLast = current.index >= current.session.items.length - 1;
  const missed = answer.results.filter(result => !result.found).length;
  return `
    <div class="debrief ${answer.correct ? 'is-correct' : 'is-wrong'}">
      <header class="debrief-head">
        <span class="debrief-mark">${icon(answer.correct ? 'check' : 'cross')}</span>
        <div class="debrief-title">
          <h2>${answer.correct ? 'Correct call' : 'Not this time'}</h2>
          <p>${esc(reveal.title || '')} · you chose ${esc(verdictName(answer.verdict))}, it was ${esc(verdictName(reveal.risk))}.</p>
        </div>
        <div class="debrief-score">
          <b>${answer.score}</b><small>points</small>
        </div>
      </header>

      <div class="debrief-stats">
        <span>${icon('target')} ${answer.indicatorsTotal ? `${answer.indicatorsFound} of ${answer.indicatorsTotal} signals found` : 'No planted signals'}</span>
        <span>${icon('alert')} ${answer.falseFlags.length} false flag${answer.falseFlags.length === 1 ? '' : 's'}</span>
        <span>${icon('card')} ${answer.hintUsed ? 'Hint used' : 'No hint'}</span>
        <span>${icon('clock')} ${esc(fmtDuration(answer.durationMs))}</span>
      </div>

      ${answer.results.length ? `
      <ul class="signals">
        ${answer.results.map(result => {
          const flag = reveal.flags?.[result.target];
          const family = familyOf(result.family);
          return `<li class="signal ${result.found ? 'is-found' : 'is-missed'} ${current.focus === result.target ? 'is-focus' : ''}" data-action="focus" data-target="${esc(result.target)}" tabindex="0" role="button">
            <span class="signal-dot" style="background:${esc(family.color)}"></span>
            <span class="signal-body">
              <b>${esc(result.label)}</b>
              <span class="signal-family">${esc(family.label)} · ${result.found ? 'you found this' : 'you missed this'}</span>
              ${flag ? `<span class="signal-explain">${esc(flag.explain)}</span><span class="signal-verify">${icon('check')} ${esc(flag.verify)}</span>` : ''}
            </span>
            <span class="signal-tag">${result.found ? 'Spotted' : 'Missed'}</span>
          </li>`;
        }).join('')}
      </ul>` : '<p class="muted">This message carried no planted red flags — the right call was to trust it, and flagging parts of it would cost points.</p>'}

      ${(reveal.verified || []).length ? `
        <div class="verified">
          <h3>Why it was legitimate</h3>
          <ul>${reveal.verified.map(entry => `<li><b>${esc(entry.label)}</b><span>${esc(entry.detail)}</span></li>`).join('')}</ul>
        </div>` : ''}

      <p class="lesson"><b>Takeaway.</b> ${esc(reveal.lesson || '')}</p>
      ${missed ? `<p class="debrief-hint">${icon('info')} ${missed} signal${missed === 1 ? '' : 's'} stayed missed. Tap a signal above to see where it lives in the message.</p>` : ''}

      ${learnNudge(current)}

      <footer class="debrief-actions">
        <button class="btn btn-ghost" type="button" data-action="prev" ${current.index === 0 ? 'disabled' : ''}>${icon('arrowLeft')} Previous</button>
        <button class="btn btn-primary" type="button" data-action="next">${isLast ? 'See my results' : 'Next question'}${icon('arrowRight')}</button>
      </footer>
    </div>`;
}

function onPlayClick(event, item, current) {
  const part = event.target.closest('[data-part]');
  if (part && !item.answer) {
    const target = part.dataset.part;
    current.selected = current.selected === target ? null : target;
    for (const node of $$('[data-part]', view)) node.classList.toggle('is-selected', node.dataset.part === current.selected);
    $('#console').innerHTML = questionConsole(item, current, state.config?.families || []);
    if (current.selected) {
      const wrap = $('.message-wrap');
      const rect = part.getBoundingClientRect();
      if (rect.bottom > window.innerHeight - 120) window.scrollBy({ top: Math.min(rect.height + 24, 160), behavior: 'smooth' });
    }
    return;
  }

  const verdictButton = event.target.closest('[data-verdict]');
  if (verdictButton && !item.answer) {
    current.verdict = verdictButton.dataset.verdict;
    $('#console').innerHTML = questionConsole(item, current, state.config?.families || []);
    return;
  }

  const action = event.target.closest('[data-action]');
  if (!action) return;
  const name = action.dataset.action;

  if (name === 'flag') {
    const target = action.dataset.target;
    if (!target) return;
    if (current.flagged.has(target)) current.flagged.delete(target);
    else current.flagged.add(target);
    for (const node of $$('[data-part]', view)) node.classList.toggle('is-flagged', current.flagged.has(node.dataset.part));
    $('#console').innerHTML = questionConsole(item, current, state.config?.families || []);
    return;
  }

  if (name === 'check') { submitAnswer(current); return; }
  if (name === 'hint') { openHint(current); return; }
  if (name === 'quit-learn') { quitToLearn(current); return; }
  if (name === 'keep-going') { current.nudgeOff = true; paintSession(current); return; }
  if (name === 'next') {
    if (current.index >= current.session.items.length - 1) {
      location.hash = `#/session/${current.session.id}/summary`;
    } else {
      current.index += 1;
      current.selected = null;
      current.verdict = null;
      current.flagged = new Set();
      current.focus = null;
      current.startedAt = Date.now();
      window.scrollTo({ top: 0, behavior: 'smooth' });
      paintSession(current);
    }
    return;
  }
  if (name === 'prev') {
    if (current.index === 0) return;
    current.index -= 1;
    current.selected = null;
    current.verdict = null;
    current.flagged = new Set();
    current.focus = null;
    current.startedAt = Date.now();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    paintSession(current);
    return;
  }
  if (name === 'focus') {
    current.focus = current.focus === action.dataset.target ? null : action.dataset.target;
    for (const node of $$('[data-part]', view)) node.classList.toggle('is-focus', node.dataset.part === current.focus);
    for (const node of $$('.signal', view)) node.classList.toggle('is-focus', node.dataset.target === current.focus);
  }
}

async function quitToLearn(current) {
  const answered = current.session.items.filter(item => item.answer).length;
  const proceed = await confirmDialog({
    title: 'Quit and learn?',
    body: `<p>You answered ${answered} of ${current.session.total}. Those answers stay in your record. The Learn centre starts from zero — what phishing is, how an attack works, every type — then you can come back at an easier level.</p>`,
    confirm: 'Quit & learn',
    cancel: 'Stay in session'
  });
  if (!proceed) return;
  try {
    await api(`/api/sessions/${current.session.id}/abandon`, { method: 'POST', body: {} });
    await refreshMe({ quiet: true });
    play = null;
    toast('Session saved. The Learn centre is open.', 'success');
    location.hash = '#/learn';
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
}

async function submitAnswer(current) {
  if (current.busy) return;
  if (!current.verdict) {
    toast('Choose “Looks safe” or “It’s phishing” first.', 'error');
    return;
  }
  current.busy = true;
  const button = $('[data-action="check"]');
  if (button) {
    button.disabled = true;
    button.textContent = 'Checking…';
  }
  try {
    const data = await api(`/api/sessions/${current.session.id}/answer`, {
      method: 'POST',
      body: {
        index: current.index,
        verdict: current.verdict,
        flagged: [...current.flagged],
        durationMs: Date.now() - current.startedAt
      }
    });
    const item = current.session.items[current.index];
    item.answer = data.item.answer;
    item.reveal = data.item.reveal;
    current.session.answered = data.session.answered;
    current.session.correctCount = data.session.correctCount;
    current.session.scoreTotal = data.session.scoreTotal;
    current.session.status = data.session.status;
    current.verdict = null;
    current.selected = null;
    current.flagged = new Set();
    current.focus = null;
    current.busy = false;
    paintSession(current);
    refreshMe({ quiet: true });
  } catch (error) {
    current.busy = false;
    toast(apiMessage(error), 'error');
    if (button) {
      button.disabled = false;
      button.innerHTML = `Check answer${current.flagged.size ? `<span class="btn-count">${current.flagged.size} flagged</span>` : ''}`;
    }
  }
}

async function openHint(current) {
  const item = current.session.items[current.index];
  if (item.hint) return showHintCard(item.hint, 0);
  if (item.hintUsed) return;
  const proceed = await confirmDialog({
    title: 'Turn over the hint card?',
    body: current.session.hintPenalty > 0
      ? `<p>This hint costs <b>${current.session.hintPenalty} points</b> on this answer. The full explanation after you answer is always free.</p>`
      : `<p>Hints are <b>free in ${esc(modeOf(current.session.mode).label)} mode</b>. The full explanation after you answer is always free too.</p>`,
    confirm: 'Show the hint',
    cancel: 'I’ll try without it'
  });
  if (!proceed) return;
  const firstUse = !item.hintUsed;
  try {
    const data = await api(`/api/sessions/${current.session.id}/hint`, { method: 'POST', body: { index: current.index } });
    item.hint = data.hint;
    item.hintUsed = data.hintUsed;
    current.session.hintsUsed = Math.max(current.session.hintsUsed || 0, 1);
    const freeFirst = firstUse && !data.penalty;
    showHintCard(data.hint, data.hintUsed ? data.penalty : 0, freeFirst ? 'Free hint in this level' : '');
    const hintButton = $('[data-action="hint"]');
    if (hintButton) hintButton.innerHTML = `${icon('card')} Hint <span class="cost is-used">used</span>`;
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
}

function showHintCard(text, cost, note = '') {
  const dialog = $('#hint');
  $('#hint-text').textContent = text;
  $('#hint-cost').textContent = note || (cost ? `−${cost} points on this answer` : 'Reopened — no extra cost');
  const card = $('#flip-card');
  card.classList.remove('is-revealed');
  dialog.showModal();
  setTimeout(() => card.classList.add('is-revealed'), 40);
}

/* ------------------------------------------------------------------ */
/* Summary                                                             */
/* ------------------------------------------------------------------ */

async function summaryView(match) {
  painted = 'summary';
  const id = match[1];
  if (!state.identity) {
    location.replace('#/login');
    return;
  }
  await loadConfig();
  view.innerHTML = loadingBlock('Loading your results');
  let data;
  try {
    data = await api(`/api/sessions/${id}`);
  } catch (error) {
    view.innerHTML = `<section class="page-head"><h1>Results unavailable</h1><p class="lede">${esc(apiMessage(error))}</p><a class="btn btn-primary" href="#/train">Back to training</a></section>`;
    return;
  }
  const session = data.session;
  await refreshMe({ quiet: true });
  if (session.challengeId) state.learning = await api('/api/learning').catch(() => state.learning);
  const challenge = state.learning?.paths?.find(path => path.id === session.challengeId);
  if (session.status === 'abandoned') {
    view.innerHTML = `
      <section class="page-head"><p class="eyebrow">${icon('clock')} Session closed</p><h1>You left this session early.</h1>
      <p class="lede">${session.answered} of ${session.total} questions were answered and stay in your record. Read the Learn centre, then try a level that fits.</p>
      <div class="hero-actions"><a class="btn btn-primary btn-lg" href="#/learn">${icon('eye')} Open the Learn centre</a><a class="btn btn-ghost btn-lg" href="#/train">Pick a level</a></div></section>`;
    return;
  }
  if (session.status !== 'completed') {
    view.innerHTML = `
      <section class="page-head"><p class="eyebrow">${icon('clock')} Still open</p><h1>This session is not finished.</h1>
      <p class="lede">${session.answered} of ${session.total} questions answered. Your notes are written once every question has a verdict.</p>
      <a class="btn btn-primary btn-lg" href="#/session/${session.id}">Continue session${icon('arrowRight')}</a></section>`;
    return;
  }

  const mode = modeOf(session.mode);

  const answered = session.items.filter(item => item.answer);
  const score = Math.round(answered.reduce((sum, item) => sum + item.answer.score, 0) / (answered.length || 1));
  const caught = answered.filter(item => item.answer.correct).length;
  const found = answered.reduce((sum, item) => sum + item.answer.indicatorsFound, 0);
  const totalFlags = answered.reduce((sum, item) => sum + item.answer.indicatorsTotal, 0);
  const hints = answered.filter(item => item.answer.hintUsed).length;
  const tone = scoreTone(score);
  const examPass = mode.exam ? score >= (mode.passMark || 70) : null;

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('check')} ${esc(mode.label)} ${challenge ? `· ${esc(challenge.title)} room` : ''} session complete</p>
    <h1>${mode.exam ? (examPass ? 'Exam passed.' : 'Exam not passed — yet.') : score >= 80 ? 'Strong session.' : score >= 55 ? 'Session complete.' : 'Session reviewed.'}</h1>
    <p class="lede">${caught} of ${session.total} verdicts correct, ${found} of ${totalFlags} signals found${hints ? `, ${hints} hint${hints === 1 ? '' : 's'} used` : ''}.${mode.exam ? ` Pass mark ${mode.passMark}%; you scored ${score}.` : ''}</p>
  </section>

  ${mode.exam ? `
  <section class="exam-result ${examPass ? 'is-pass' : 'is-fail'}">
    <span class="exam-result-ico">${icon(examPass ? 'check' : 'alert')}</span>
    <div>
      <p class="eyebrow">${icon('target')} Exam result</p>
      <h2>${examPass ? 'You passed.' : 'Not this time.'}</h2>
      <p class="muted">Average ${score}% against a ${mode.passMark}% pass mark. Every question below is fully explained, including the signals that stayed hidden during the exam.</p>
    </div>
    <a class="btn btn-ghost" href="#/learn">${icon('eye')} Learn centre</a>
  </section>` : ''}

  <section class="scorecard">
    <div class="scorecard-ring">
      ${ring(score, tone, '')}
      <span class="scorecard-letter">Grade ${letterOf(score)}</span>
    </div>
    <div class="scorecard-grid">
      ${statTile({ label: 'Average score', value: score, sub: 'out of 100', iconName: 'chart', tone })}
      ${statTile({ label: 'Verdicts correct', value: `${caught}/${session.total}`, iconName: 'check', tone: 'mint' })}
      ${statTile({ label: 'Points earned', value: session.scoreTotal, iconName: 'spark', tone: 'cyan' })}
      ${mode.exam
        ? statTile({ label: 'Pass mark', value: `${mode.passMark}%`, iconName: 'target', tone: examPass ? 'mint' : 'coral' })
        : statTile({ label: 'Hints used', value: hints, iconName: 'card', tone: 'warn' })}
    </div>
  </section>

  <section class="card">
    <header class="card-head"><h2>${icon('eye')} Question review &amp; explanations</h2><span class="chip chip-blue">${session.total} questions</span></header>
    <div class="review-list">
      ${session.items.map((item, index) => `
        <details class="review ${item.answer.correct ? 'is-correct' : 'is-wrong'}">
          <summary>
            <span class="review-n">${index + 1}</span>
            <span class="review-main">
              <b>${esc(item.reveal?.title || 'Question')}</b>
              <small>${esc(item.reveal?.theme || '')} · you said ${esc(verdictName(item.answer.verdict))}</small>
            </span>
            <span class="review-score">${item.answer.score}</span>
            ${icon('down', 'review-caret')}
          </summary>
          <div class="review-body">
            <p class="review-verdict">${item.answer.correct ? 'Correct verdict.' : `This was ${esc(verdictName(item.reveal?.risk))}.`} ${item.answer.indicatorsFound} of ${item.answer.indicatorsTotal} signals found${item.answer.falseFlags.length ? `, ${item.answer.falseFlags.length} false flag${item.answer.falseFlags.length === 1 ? '' : 's'}` : ''}${item.answer.hintUsed ? ', hint used' : ''}.</p>
            ${item.answer.results.length ? `<ul class="signals compact">${item.answer.results.map(result => {
              const family = familyMeta(result.family);
              const flag = item.reveal?.flags?.[result.target];
              return `<li class="signal ${result.found ? 'is-found' : 'is-missed'}">
                <span class="signal-dot" style="background:${esc(family.color)}"></span>
                <span class="signal-body">
                  <b>${esc(result.label)}</b>
                  <span class="signal-family">${esc(family.label)} · ${result.found ? 'you found this' : 'you missed this'}</span>
                  ${flag ? `<span class="signal-explain">${esc(flag.explain)}</span><span class="signal-verify">${icon('check')} ${esc(flag.verify)}</span>` : ''}
                </span>
                <span class="signal-tag">${result.found ? 'Spotted' : 'Missed'}</span>
              </li>`;
            }).join('')}</ul>` : '<p class="muted">No planted signals: the right call was to trust this message.</p>'}
            <p class="lesson"><b>Takeaway.</b> ${esc(item.reveal?.lesson || '')}</p>
          </div>
        </details>`).join('')}
    </div>
  </section>

  <section class="notes-cta" id="notes-cta">
    <div>
      <p class="eyebrow">${icon('spark')} Personal notes</p>
      <h2>Turn this session into notes you keep.</h2>
      <p class="muted">A performance summary, an explanation for every wrong answer, the patterns that still catch you and a checklist for next time.</p>
    </div>
    <button class="btn btn-primary btn-lg" type="button" id="make-notes">Create my notes${icon('arrowRight')}</button>
  </section>

  <div id="notes-panel"></div>

  ${score < 60 ? `<section class="learn-nudge">
    <span class="learn-nudge-ico">${icon('eye')}</span>
    <div>
      <b>${mode.exam ? 'Want another attempt with the theory behind it?' : 'Want the theory behind these misses?'}</b>
      <p>Follow a guided path and pass its knowledge checks, then come back sharper for another investigation.</p>
    </div>
    <div class="learn-nudge-actions"><a class="btn btn-primary btn-sm" href="#/learn">Learn the patterns</a></div>
  </section>` : ''}

  <section class="next-actions">
    <a class="btn btn-ghost btn-lg" href="#/records">${icon('chart')} View my record</a>
    <a class="btn btn-ghost btn-lg" href="#/learn">${icon('eye')} Learn centre</a>
    <a class="btn btn-primary btn-lg" href="#/train">${mode.exam && !examPass ? 'Retry the exam' : 'Train again'}${icon('arrowRight')}</a>
  </section>`;

  $('#make-notes').addEventListener('click', async event => {
    const button = event.currentTarget;
    button.disabled = true;
    const notes = buildNotes({ me: state.me, session, families: state.config?.families || [] });
    const text = notesToText(notes, state.me?.profile, fmtWhen(session.completedAt || session.createdAt));
    $('#notes-panel').innerHTML = `
      <article class="card notes" id="notes">
        <header class="card-head">
          <div><p class="eyebrow">${icon('spark')} Session notes</p><h2>${esc(notes.title)}</h2></div>
          <div class="notes-tools">
            <button class="btn btn-ghost btn-sm" type="button" data-note-action="copy">${icon('copy')} Copy</button>
            <button class="btn btn-ghost btn-sm" type="button" data-note-action="download">${icon('download')} Download</button>
            <button class="btn btn-ghost btn-sm" type="button" data-note-action="print">${icon('print')} Print</button>
          </div>
        </header>
        ${notes.sections.map(section => `
          <section class="note-section">
            <h3>${esc(section.heading)}</h3>
            ${(section.paragraphs || []).map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}
            ${(section.bullets || []).length ? `<ul>${section.bullets.map(bullet => `<li>${esc(bullet)}</li>`).join('')}</ul>` : ''}
            ${(section.items || []).map(item => `
              <div class="note-question">
                <h4>${esc(item.title)}</h4>
                ${item.lines.map(line => `<p>${esc(line)}</p>`).join('')}
              </div>`).join('')}
          </section>`).join('')}
        <p class="fineprint">Generated ${esc(fmtWhen(new Date().toISOString()))} from your answers in this session.</p>
      </article>`;

    $('#notes-panel').addEventListener('click', async noteEvent => {
      const action = noteEvent.target.closest('[data-note-action]')?.dataset.noteAction;
      if (!action) return;
      if (action === 'copy') {
        try {
          await navigator.clipboard.writeText(text);
          toast('Notes copied to the clipboard.', 'success');
        } catch {
          infoDialog({ title: 'Copy by hand', body: `<pre class="pre">${esc(text)}</pre>`, kicker: 'Clipboard blocked' });
        }
      } else if (action === 'download') {
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `hookline-notes-${new Date().toISOString().slice(0, 10)}.txt`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        toast('Notes downloaded.', 'success');
      } else if (action === 'print') {
        window.print();
      }
    });

    button.disabled = false;
    button.innerHTML = `${icon('refresh')} Regenerate notes`;
    $('#notes').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

/* ------------------------------------------------------------------ */
/* Records                                                             */
/* ------------------------------------------------------------------ */

async function recordsView() {
  painted = 'records';
  const config = await loadConfig();
  if (!state.identity) {
    location.replace('#/login');
    return;
  }
  const me = await refreshMe();
  if (!me) {
    location.replace('#/login');
    return;
  }
  const { profile, record } = me;

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('users')} Learner profile</p>
    <h1>${esc(profile.displayName)}</h1>
    <p class="lede">${esc(profile.department)} · joined ${esc(fmtWhen(profile.createdAt))}${record.rank ? ` · ranked #${record.rank} of ${record.rankedCount}` : ''}</p>
  </section>

  <section class="progression-banner">
    <div class="progression-rank"><span class="badge-icon">${icon('award')}</span><div><small>Current level</small><b>${esc(me.progression.level.title)}</b><span>Level ${me.progression.level.level}</span></div></div>
    <div class="progression-track"><div class="progression-track-head"><b>${fmtNumber(me.progression.xp)} XP</b><span>${me.progression.level.nextLevelXp ? `${fmtNumber(me.progression.level.nextLevelXp - me.progression.xp)} XP to next level` : 'Maximum level reached'}</span></div>${meter(me.progression.level.progress, 'cyan', `Level progress ${me.progression.level.progress}%`)}</div>
    <a class="btn btn-ghost" href="#/progress">Achievements &amp; progress${icon('arrowRight')}</a>
  </section>

  <section class="stat-row wide">
    ${statTile({ label: 'Points', value: fmtNumber(record.points), iconName: 'spark', tone: 'cyan' })}
    ${statTile({ label: 'XP', value: fmtNumber(me.progression.xp), iconName: 'award', tone: 'violet' })}
    ${statTile({ label: 'Accuracy', value: `${record.accuracy}%`, iconName: 'target', tone: 'mint' })}
    ${statTile({ label: 'Avg per answer', value: record.avgScore, iconName: 'chart', tone: 'blue' })}
    ${statTile({ label: 'Sessions', value: record.sessionsCompleted, iconName: 'check', tone: 'aqua' })}
    ${statTile({ label: 'Hints used', value: record.hintsUsed, iconName: 'card', tone: 'warn' })}
    ${statTile({ label: 'Day streak', value: me.streak, iconName: 'spark', tone: 'coral' })}
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('target')} Accuracy by phishing type</h2><span class="chip chip-blue">${me.themes.length} types</span></header>
      <p class="muted">Which kinds of messages still catch you. The weakest type is listed first.</p>
      ${themeBars(me.themes, { empty: 'Answer a session and your accuracy per phishing type appears here.' })}
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('chart')} Channel and level</h2></header>
      ${channelSplit(me.channels)}
      <p class="chart-label">Completed sessions by level</p>
      ${modeRows(me.modes)}
      <p class="fineprint">Levels change difficulty, hint cost and whether explanations wait until the end of an exam.</p>
    </article>
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('target')} Detection by signal family</h2></header>
      ${familyBars(me.families)}
      <div class="risk-split">
        <div><span>Phishing verdicts</span><b>${me.risk.phish.rate}%</b><small>${me.risk.phish.correct}/${me.risk.phish.answers}</small></div>
        <div><span>Legitimate verdicts</span><b>${me.risk.safe.rate}%</b><small>${me.risk.safe.correct}/${me.risk.safe.answers}</small></div>
      </div>
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('users')} Profile &amp; starting point</h2><a class="link-quiet" href="#/learn">${icon('eye')} Learn centre</a></header>
      <form id="profile-form" class="stack">
        <label class="field"><span>Full name</span><input name="displayName" maxlength="40" value="${esc(profile.displayName)}" required></label>
        <label class="field"><span>Email</span><input name="email" type="email" maxlength="120" value="${esc(profile.email)}" required></label>
        <label class="field"><span>Department</span>
          <select name="department">${config.departments.map(name => `<option value="${esc(name)}" ${name === profile.department ? 'selected' : ''}>${esc(name)}</option>`).join('')}</select>
        </label>
        ${onboardingFields(profile)}
        <button class="btn btn-primary" type="submit">Save profile</button>
      </form>
      <p class="fineprint">Changing your name updates the leaderboard. Your email is visible to administrators only.</p>
    </article>
  </section>

  <section class="card">
    <header class="card-head"><h2>${icon('clock')} All sessions</h2><span class="chip chip-blue">${me.sessions.length}</span></header>
    ${me.sessions.length ? `<ul class="session-list">${me.sessions.map(session => `
      <li>
        <a href="${sessionLink(session)}">
          <span class="session-date"><b>${esc(fmtWhen(session.createdAt))}</b><small>${esc(timeAgo(session.createdAt))} · ${esc(modeOf(session.mode).label)}</small></span>
          <span class="session-status chip chip-${session.status === 'completed' ? 'mint' : session.status === 'abandoned' ? 'warn' : 'blue'}">${session.status.replace('_', ' ')}</span>
          <span class="session-score">${session.status === 'completed' ? `${session.avgScore} pts` : `${session.answered}/${session.total}`}</span>
          ${icon('arrowRight')}
        </a>
      </li>`).join('')}</ul>` : '<p class="muted">No sessions yet. Your first one takes about three minutes.</p>'}
  </section>`;

  bindRange($('[data-confidence]', view));
  $('#profile-form').addEventListener('submit', async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const displayName = String(data.get('displayName') || '').trim();
    const email = String(data.get('email') || '').trim();
    const department = String(data.get('department') || '');
    const onboarding = readOnboarding(data);
    if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(email)) return toast('Enter a valid email address.', 'error');
    try {
      const result = await api('/api/profile', { method: 'POST', body: { displayName, email, department, onboarding } });
      saveIdentity({ id: state.identity.id, name: result.profile.displayName, token: state.identity.token });
      await refreshMe({ quiet: true });
      state.trainMode = suggestedModeFor(state.me?.profile);
      toast('Profile saved.', 'success');
      recordsView();
    } catch (error) {
      toast(apiMessage(error), 'error');
    }
  });
}

async function progressView() {
  painted = 'progress';
  if (!state.identity) {
    location.replace('#/login');
    return;
  }
  const me = await refreshMe();
  if (!me) {
    location.replace('#/login');
    return;
  }
  const learning = await api('/api/learning').catch(() => null);
  if (learning) state.learning = learning;
  const progression = me.progression;
  const unlocked = progression.achievements.filter(achievement => achievement.unlockedAt);
  const recent = [...unlocked].sort((a, b) => String(b.unlockedAt).localeCompare(String(a.unlockedAt))).slice(0, 4);
  const paths = learning?.paths || [];
  const completedLearningPaths = paths.filter(path => path.isComplete);
  const graduateBadge = progression.achievements.find(achievement => achievement.id === 'academy-graduate');
  const completePercent = Math.round((unlocked.length / Math.max(1, progression.achievements.length)) * 100);

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('award')} Progress &amp; achievements</p>
    <h1>Your learning has momentum.</h1>
    <p class="lede">XP and badges are awarded by Hookline after it verifies your saved investigations and knowledge checks.</p>
  </section>

  <section class="progression-banner progression-banner-large">
    <div class="progression-rank"><span class="badge-icon">${icon('award')}</span><div><small>Level ${progression.level.level}</small><b>${esc(progression.level.title)}</b><span>${fmtNumber(progression.xp)} total XP</span></div></div>
    <div class="progression-track"><div class="progression-track-head"><b>${progression.level.nextLevelXp ? `${fmtNumber(progression.level.nextLevelXp - progression.xp)} XP to ${esc(learning?.levels?.find(level => level.level === progression.level.nextLevel)?.title || 'next level')}` : 'Highest level'}</b><span>${progression.level.progress}%</span></div>${meter(progression.level.progress, 'cyan', `Level ${progression.level.level} progress`)}</div>
    <div class="progression-stats"><span><b>${progression.completedChallenges}</b><small>sessions</small></span><span><b>${progression.completedPaths}/${progression.paths.length}</b><small>paths</small></span><span><b>${progression.streak}</b><small>day streak</small></span></div>
  </section>

  <section class="two-col progress-overview">
    <article class="card">
      <header class="card-head"><div><p class="eyebrow">Badge cabinet</p><h2>${unlocked.length} of ${progression.achievements.length} achievements</h2></div><span class="chip chip-cyan">${completePercent}%</span></header>
      ${meter(completePercent, 'cyan', `Achievements ${completePercent}% unlocked`)}
      <div class="recent-badges">${recent.length ? recent.map(badge => `<span class="recent-badge"><span class="badge-icon">${icon(badge.icon)}</span><span><b>${esc(badge.name)}</b><small>Unlocked ${esc(timeAgo(badge.unlockedAt))}</small></span></span>`).join('') : '<p class="muted">Your first achievement unlocks when you complete a verified investigation.</p>'}</div>
    </article>
    <article class="card">
      <header class="card-head"><div><p class="eyebrow">Current rhythm</p><h2>Keep your practice consistent.</h2></div>${icon('spark')}</header>
      <div class="streak-hero"><div class="streak-days"><span class="streak-mark">${icon('spark')}</span><b>${progression.streak}</b><small>day${progression.streak === 1 ? '' : 's'} in a row</small></div><div class="streak-goal"><div><b>${progression.completedChallenges} completed sessions</b><small>Seven active learning days unlock the streak badge.</small></div></div></div>
      <a class="btn btn-primary btn-sm" href="#/train">Start an investigation${icon('arrowRight')}</a>
    </article>
  </section>

  <section class="card path-progress-card">
    <header class="card-head"><div><p class="eyebrow">Learning paths</p><h2>Progress is saved after a knowledge check.</h2></div><a class="link-quiet" href="#/learn">Open all paths${icon('arrowRight')}</a></header>
    ${paths.length ? `<div class="path-progress-list">${paths.map(path => `<div class="path-progress-row ${path.isComplete ? 'is-complete' : ''}"><span class="path-progress-mark">${icon(path.isComplete ? 'check' : 'route')}</span><span><b>${esc(path.title)}</b><small>${path.completedModules} of ${path.modules.length} verified modules · ${esc(path.difficulty)}</small></span><span class="path-progress-meter">${meter(path.progress, path.isComplete ? 'mint' : 'cyan', `${path.title}: ${path.progress}%`)}</span><strong>${path.progress}%</strong><a class="btn btn-ghost btn-sm" href="#/learn">${path.isComplete ? 'Review' : 'Continue'}</a></div>`).join('')}</div>` : '<p class="muted">Learning path progress is unavailable right now.</p>'}
  </section>

  <section class="card certificate-cabinet">
    <header class="card-head"><div><p class="eyebrow">${icon('award')} Certificate vault</p><h2>Turn verified progress into a certificate.</h2></div><span class="chip chip-cyan">${completedLearningPaths.length + (graduateBadge?.unlockedAt ? 1 : 0)} earned</span></header>
    <p class="certificate-note">Certificates unlock from server-verified path completion. Open one to print it or save a PDF. Hookline certificates recognize course completion; they are not professional licenses or third-party accreditation.</p>
    <div class="certificate-grid">
      ${completedLearningPaths.length ? completedLearningPaths.map(path => `<article class="certificate-card is-earned">
        <span class="certificate-emblem">${icon(path.icon || 'award')}</span>
        <span class="certificate-copy"><small>COURSE CERTIFICATE</small><b>${esc(path.title)}</b><span>Verified path complete · ${esc(path.difficulty)}</span></span>
        <button class="btn btn-primary btn-sm" type="button" data-print-certificate="${esc(path.id)}">${icon('print')} View / print</button>
      </article>`).join('') : `<div class="certificate-empty"><span class="certificate-emblem">${icon('lock')}</span><span><b>Your first certificate is waiting.</b><small>Complete any learning path to unlock a printable certificate here.</small></span><a class="btn btn-ghost btn-sm" href="#/learn">Choose a path${icon('arrowRight')}</a></div>`}
      <article class="certificate-card certificate-graduate ${graduateBadge?.unlockedAt ? 'is-earned' : 'is-locked'}">
        <span class="certificate-emblem">${icon(graduateBadge?.unlockedAt ? 'award' : 'lock')}</span>
        <span class="certificate-copy"><small>ACADEMY MILESTONE</small><b>Cybersecurity Academy Graduate</b><span>${graduateBadge?.unlockedAt ? 'All seven core skill paths verified' : `${graduateBadge?.progress?.value || 0} of 7 core skill paths complete`}</span></span>
        ${graduateBadge?.unlockedAt ? `<button class="btn btn-primary btn-sm" type="button" data-print-certificate="academy-graduate">${icon('print')} View / print</button>` : `<span class="certificate-lock-note">${icon('lock')} Keep learning</span>`}
      </article>
    </div>
  </section>

  <section class="card badge-cabinet">
    <header class="card-head"><div><p class="eyebrow">Achievements</p><h2>Earned through verified activity</h2></div><span class="chip chip-blue">${progression.achievements.length} badges</span></header>
    <div class="achievement-grid">
      ${progression.achievements.map(badge => {
        const current = badge.progress?.value || 0;
        const total = badge.progress?.total || 1;
        const percent = Math.round((current / total) * 100);
        return `<article class="achievement-card ${badge.unlockedAt ? 'is-unlocked' : 'is-locked'} ${badge.active ? '' : 'is-inactive'}">
          <span class="badge-icon">${icon(badge.icon || 'award')}</span>
          <div class="achievement-copy"><div class="achievement-title"><h3>${esc(badge.name)}</h3><span>${badge.unlockedAt ? 'Unlocked' : badge.active ? 'Locked' : 'Unavailable'}</span></div><p>${esc(badge.description)}</p>
            ${badge.unlockedAt ? `<small>Unlocked ${esc(fmtWhen(badge.unlockedAt))} · +${badge.xpReward} XP</small>` : `<div class="achievement-progress">${meter(percent, 'blue', `${badge.name}: ${percent}% progress`)}<small>${current}/${total} progress · +${badge.xpReward} XP</small></div>`}
          </div>
        </article>`;
      }).join('')}
    </div>
  </section>

  <section class="card">
    <header class="card-head"><h2>${icon('clock')} Recent activity</h2><a class="link-quiet" href="#/profile">Full training history${icon('arrowRight')}</a></header>
    ${me.sessions.length ? `<ul class="session-list">${me.sessions.slice(0, 5).map(session => `<li><a href="${sessionLink(session)}"><span class="session-date"><b>${esc(fmtWhen(session.createdAt))}</b><small>${esc(timeAgo(session.createdAt))} · ${esc(modeOf(session.mode).label)}</small></span><span class="session-status chip chip-${session.status === 'completed' ? 'mint' : session.status === 'abandoned' ? 'warn' : 'blue'}">${session.status.replace('_', ' ')}</span><span class="session-score">${session.status === 'completed' ? `${session.avgScore} pts` : `${session.answered}/${session.total}`}</span>${icon('arrowRight')}</a></li>`).join('')}</ul>` : '<p class="muted">Your first completed investigation will appear here.</p>'}
  </section>`;

  for (const button of $$('[data-print-certificate]', view)) {
    button.addEventListener('click', () => {
      const certificateId = button.dataset.printCertificate;
      const path = completedLearningPaths.find(item => item.id === certificateId);
      if (path) {
        openCompletionCertificate(me.profile.displayName, path.title, path.difficulty);
      } else if (certificateId === 'academy-graduate' && graduateBadge?.unlockedAt) {
        openCompletionCertificate(me.profile.displayName, 'Cybersecurity Academy Graduate', 'All seven core skill paths');
      } else {
        toast('That certificate is not unlocked yet.', 'info');
      }
    });
  }
}

function openCompletionCertificate(learnerName, courseName, detail) {
  const certificateWindow = window.open('', '_blank', 'popup,width=1100,height=780');
  if (!certificateWindow) {
    toast('Allow pop-ups to open your certificate, then try again.', 'info');
    return;
  }
  certificateWindow.opener = null;
  const issued = new Intl.DateTimeFormat('en', { dateStyle: 'long' }).format(new Date());
  const serial = `HL-${newId().replaceAll('-', '').slice(0, 10).toUpperCase()}`;
  const completionText = detail.startsWith('All seven')
    ? 'for completing all seven verified core skill paths'
    : 'for successfully completing the verified Hookline learning path';
  certificateWindow.document.open();
  certificateWindow.document.write(`<!doctype html>
    <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>Hookline Certificate — ${esc(courseName)}</title>
    <style>
      *{box-sizing:border-box}html{background:#080807;color:#f7f2e8;font-family:Inter,"Segoe UI",system-ui,sans-serif}
      body{margin:0;min-height:100vh;padding:38px 18px 80px;background:radial-gradient(ellipse at 50% 0%,rgba(216,165,74,.16),transparent 62%),#080807}
      .certificate{position:relative;display:flex;flex-direction:column;align-items:center;justify-content:center;isolation:isolate;overflow:hidden;width:min(1120px,100%);min-height:650px;margin:0 auto;padding:65px 8%;text-align:center;border:1px solid #8d6a32;background:radial-gradient(ellipse at 50% 45%,rgba(194,146,65,.10),transparent 57%),linear-gradient(145deg,#15130e,#0b0a08 72%);box-shadow:0 32px 90px #000}
      .certificate:before,.certificate:after{content:"";position:absolute;inset:16px;z-index:-1;border:1px solid rgba(226,188,112,.38);pointer-events:none}
      .certificate:after{inset:25px;border-color:rgba(226,188,112,.12)}
      .seal{display:grid;place-items:center;width:58px;height:58px;margin-bottom:22px;border:1px solid #c9a45e;border-radius:50%;color:#f0ce8b;font:700 1rem Georgia,serif;letter-spacing:.12em;box-shadow:0 0 38px rgba(220,171,79,.18)}
      .brand{color:#d8b673;font-size:.72rem;font-weight:750;letter-spacing:.24em;text-transform:uppercase}
      h1{margin:19px 0 10px;color:#f5dfb1;font:500 clamp(2.5rem,6vw,4.4rem)/1.05 Georgia,"Times New Roman",serif;letter-spacing:-.035em}
      .eyebrow{margin-top:22px;color:#a99d83;font-size:.72rem;letter-spacing:.24em;text-transform:uppercase}
      .learner{margin:14px 0 10px;color:#fff8e9;font:500 clamp(1.8rem,4vw,3rem) Georgia,"Times New Roman",serif}
      .statement{max-width:650px;color:#c8c0b1;font-size:1rem;line-height:1.8}
      .course{margin:22px 0 4px;color:#e9c879;font-size:clamp(1.1rem,2.6vw,1.65rem);font-weight:650}
      .detail{color:#a69d8c;font-size:.82rem}
      .signature-row{display:flex;justify-content:center;gap:80px;width:min(650px,100%);margin-top:54px}
      .signature{min-width:190px;padding-top:10px;border-top:1px solid rgba(222,188,122,.5);color:#b8ad98;font-size:.72rem;letter-spacing:.08em;text-transform:uppercase}
      .serial{position:absolute;right:38px;bottom:31px;color:#7e7668;font: .64rem ui-monospace,monospace;letter-spacing:.08em}
      .toolbar{position:fixed;left:0;right:0;bottom:0;display:flex;justify-content:center;padding:13px;background:rgba(8,8,7,.88);backdrop-filter:blur(12px)}
      .toolbar button{padding:11px 20px;border:1px solid #d3ad64;border-radius:9px;color:#191307;background:linear-gradient(135deg,#f2d48f,#c89842);font:700 .85rem/1.2 Inter,"Segoe UI",system-ui,sans-serif;cursor:pointer}
      .toolbar button:hover{filter:brightness(1.08)}
      @media print{@page{size:A4 landscape;margin:0}html,body{width:297mm;height:210mm;min-height:0;padding:0;background:#080807!important;-webkit-print-color-adjust:exact;print-color-adjust:exact}.certificate{width:297mm;height:210mm;min-height:0;margin:0;border:0;box-shadow:none}.toolbar{display:none}.serial{bottom:25px}}
      @media(max-width:620px){.certificate{min-height:600px;padding:58px 9%}.signature-row{gap:22px}.signature{min-width:0;flex:1}.serial{right:28px}}
    </style></head><body>
    <main class="certificate">
      <span class="seal">HL</span><span class="brand">Hookline · Cybersecurity Academy</span>
      <p class="eyebrow">Certificate of completion</p>
      <p class="statement">This certificate is presented to</p><h1 class="learner">${esc(learnerName)}</h1>
      <p class="statement">${esc(completionText)}</p>
      <p class="course">${esc(courseName)}</p><p class="detail">${esc(detail)} · Study material and knowledge checks</p>
      <div class="signature-row"><span class="signature">Issued ${esc(issued)}</span><span class="signature">Hookline Academy</span></div>
      <span class="serial">${esc(serial)}</span>
    </main>
    <div class="toolbar"><button type="button" onclick="window.print()">Print / save as PDF</button></div>
    </body></html>`);
  certificateWindow.document.close();
}

/* ------------------------------------------------------------------ */
/* Leaderboard                                                         */
/* ------------------------------------------------------------------ */

async function leaderboardView() {
  painted = 'leaderboard';
  const board = await api('/api/leaderboard').catch(() => null);
  if (!board) {
    view.innerHTML = `<section class="page-head"><h1>Leaderboard unavailable</h1><p class="lede">Try again in a moment.</p></section>`;
    return;
  }
  const tab = state.boardTab;
  const people = board.people;
  const podium = people.slice(0, 3);
  const rest = people.slice(3);

  view.innerHTML = `
  <section class="page-head with-tabs">
    <div>
      <p class="eyebrow">${icon('trophy')} Leaderboard</p>
      <h1>${tab === 'people' ? 'Learners in the lead' : 'Departments'}</h1>
      <p class="lede">${tab === 'people' ? 'Real learner records ranked by training points and accuracy. XP, level, completed sessions and streaks show learning momentum.' : 'Ranked by average score per answer across each department.'}</p>
    </div>
    <div class="tabs" role="tablist">
      <button class="tab ${tab === 'people' ? 'is-on' : ''}" type="button" data-tab="people" role="tab" aria-selected="${tab === 'people'}">People</button>
      <button class="tab ${tab === 'departments' ? 'is-on' : ''}" type="button" data-tab="departments" role="tab" aria-selected="${tab === 'departments'}">Departments</button>
    </div>
  </section>
  ${board.demo ? `<p class="demo-note">${icon('info')} Demo trainees are on the board. An administrator can remove them in Admin → Settings.</p>` : ''}
  ${tab === 'people' ? `
    ${people.length ? `
      <section class="podium">
        ${podium.map(person => `
          <article class="podium-card place-${person.rank} ${person.you ? 'is-you' : ''}">
            <span class="podium-rank">${person.rank === 1 ? icon('trophy') : `#${person.rank}`}</span>
            <span class="podium-avatar">${esc(initialsOf(person.name))}</span>
            <h3>${esc(person.name)}</h3>
            <p class="muted">${esc(person.department)}</p>
            <p class="podium-points">${fmtNumber(person.points)}<small>points</small></p>
            <p class="podium-sub">${esc(person.level)} · ${fmtNumber(person.xp)} XP · ${person.streak} day streak</p>
            <p class="podium-sub">${person.accuracy}% accuracy · ${person.completedChallenges} completed</p>
          </article>`).join('')}
      </section>
      <section class="card">
        <ul class="board">
          ${rest.length ? rest.map(person => `
            <li class="${person.you ? 'is-you' : ''}">
              <span class="rank">${person.rank}</span>
              <span class="board-avatar">${esc(initialsOf(person.name))}</span>
               <span class="board-name">${esc(person.name)}<small>${esc(person.department)} · ${esc(person.level)} (Level ${person.levelNumber})</small></span>
               <span class="board-acc">${fmtNumber(person.xp)}<small>XP · ${person.streak}d streak</small></span>
              <span class="board-pts">${fmtNumber(person.points)}<small>points</small></span>
            </li>`).join('') : '<li class="muted">No further trainees yet.</li>'}
        </ul>
      </section>
      ${board.you && board.you.rank > 25 ? `<section class="card your-row"><span class="rank">${board.you.rank}</span><span class="board-name">${esc(board.you.name)}<small>${esc(board.you.department)} · ${esc(board.you.level)}</small></span><span class="board-acc">${fmtNumber(board.you.xp)}<small>XP</small></span><span class="board-pts">${fmtNumber(board.you.points)}<small>points</small></span></section>` : ''}
    ` : emptyState({ iconName: 'trophy', title: 'Nobody is ranked yet', body: 'Finish a session and the board opens with your name.', action: '<a class="btn btn-primary" href="#/train">Start training</a>' })}
  ` : `
    ${board.departments.length ? `
      <section class="card">
        <ul class="dept-list">
          ${board.departments.map((dept, index) => `
            <li>
              <span class="rank">${index + 1}</span>
              <span class="dept-name"><b>${esc(dept.name)}</b><small>${dept.trainees} trainee${dept.trainees === 1 ? '' : 's'} · ${fmtNumber(dept.answers)} answers</small></span>
              <span class="dept-meter">${meter(dept.avgScore, dept.avgScore >= 75 ? 'mint' : dept.avgScore >= 50 ? 'blue' : 'warn', `${dept.name} average ${dept.avgScore}`)}</span>
              <span class="dept-score">${dept.avgScore}<small>avg</small></span>
              <span class="dept-acc">${dept.accuracy}%<small>accuracy</small></span>
            </li>`).join('')}
        </ul>
      </section>` : emptyState({ iconName: 'users', title: 'No department data yet', body: 'Departments appear once trainees start answering.' })}
  `}`;

  for (const button of $$('[data-tab]', view)) {
    button.addEventListener('click', () => {
      state.boardTab = button.dataset.tab;
      leaderboardView();
    });
  }
}

/* ------------------------------------------------------------------ */
/* Statistics                                                          */
/* ------------------------------------------------------------------ */

async function statsView() {
  painted = 'stats';
  const stats = await api('/api/stats').catch(() => null);
  if (!stats) {
    view.innerHTML = `<section class="page-head"><h1>Statistics unavailable</h1><p class="lede">Try again in a moment.</p></section>`;
    return;
  }
  const maxDay = Math.max(1, ...stats.daily.map(day => day.answers));
  const families = stats.families.filter(family => family.total > 0);

  view.innerHTML = `
  <section class="page-head">
    <p class="eyebrow">${icon('chart')} Statistics</p>
    <h1>Everything the lab has learned.</h1>
    <p class="lede">Aggregated across every trainee, refreshed with each answer. Based on the most recent ${fmtNumber(stats.window.answers)} answers${stats.window.truncated ? ' (window full)' : ''}.</p>
  </section>
  ${stats.demo ? `<p class="demo-note">${icon('info')} Demo trainees are included in these totals.</p>` : ''}

  <section class="stat-row wide">
    ${statTile({ label: 'Registered', value: fmtNumber(stats.totals.registered), iconName: 'users', tone: 'blue' })}
    ${statTile({ label: 'Active trainees', value: fmtNumber(stats.totals.active), iconName: 'target', tone: 'cyan' })}
    ${statTile({ label: 'Sessions', value: fmtNumber(stats.totals.sessions), iconName: 'check', tone: 'aqua' })}
    ${statTile({ label: 'Answers', value: fmtNumber(stats.totals.answers), iconName: 'chart', tone: 'violet' })}
    ${statTile({ label: 'Avg score', value: stats.totals.avgScore, iconName: 'spark', tone: 'mint' })}
    ${statTile({ label: 'Verdict accuracy', value: `${stats.totals.accuracy}%`, iconName: 'target', tone: 'warn' })}
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('chart')} Last 14 days</h2><span class="chip chip-blue">${fmtNumber(stats.daily.reduce((sum, day) => sum + day.answers, 0))} answers</span></header>
      <div class="day-chart" role="img" aria-label="Daily answer volume for the last 14 days">
        ${stats.daily.map(day => `
          <div class="day-bar">
            <span class="day-fill" style="height:${Math.max(2, Math.round((day.answers / maxDay) * 100))}%" title="${esc(fmtDay(day.date))}: ${day.answers} answers, ${day.accuracy}% accuracy"></span>
            <span class="day-label">${day.answers ? day.answers : ''}</span>
            <span class="day-date">${esc(fmtDay(day.date).split(' ')[1])}</span>
          </div>`).join('')}
      </div>
      <div class="risk-split">
        <div><span>Phishing caught</span><b>${stats.risk.phish.rate}%</b><small>${stats.risk.phish.correct}/${stats.risk.phish.answers} answers</small></div>
        <div><span>Legitimate respected</span><b>${stats.risk.safe.rate}%</b><small>${stats.risk.safe.correct}/${stats.risk.safe.answers} answers</small></div>
      </div>
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('target')} Signal families</h2></header>
      ${families.length ? `<ul class="bars">${families.map(family => `
        <li>
          <div class="bar-head"><span>${esc(family.label)}</span><span class="mono">${family.found}/${family.total}</span></div>
          ${meter(family.rate, 'cyan', `${family.label}: ${family.rate}% detected`)}
        </li>`).join('')}</ul>` : '<p class="muted">No data yet.</p>'}
    </article>
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('target')} Accuracy by phishing type</h2><span class="chip chip-blue">${stats.themes.length} types</span></header>
      <p class="muted">Every verdict across the whole lab, grouped by the kind of message. Weakest type first.</p>
      ${themeBars(stats.themes, { empty: 'No themed answers yet.' })}
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('chart')} Channel and level</h2></header>
      ${channelSplit(stats.channels)}
      <p class="chart-label">Completed sessions by level</p>
      ${modeRows(stats.modes)}
      <p class="fineprint">Insane and Exam disable hints; Easy makes them free; Hard doubles the hint penalty.</p>
    </article>
  </section>

  <section class="card">
    <header class="card-head"><h2>${icon('users')} Departments × phishing type</h2><span class="chip chip-blue">${stats.departmentThemes.cells.length} cells</span></header>
    <p class="muted">Verdict accuracy per department and message type. Red cells are where a team loses the most verdicts — useful for targeted training.</p>
    ${heatmap(stats.departmentThemes)}
  </section>

  <section class="two-col">
    <article class="card">
      <header class="card-head"><h2>${icon('users')} Departments</h2></header>
      ${stats.departments.length ? `<ul class="dept-list compact">${stats.departments.map((dept, index) => `
        <li>
          <span class="rank">${index + 1}</span>
          <span class="dept-name"><b>${esc(dept.name)}</b><small>${dept.trainees} trainee${dept.trainees === 1 ? '' : 's'}</small></span>
          <span class="dept-meter">${meter(dept.avgScore, dept.avgScore >= 75 ? 'mint' : dept.avgScore >= 50 ? 'blue' : 'warn', `${dept.name}: ${dept.avgScore}`)}</span>
          <span class="dept-score">${dept.avgScore}<small>avg</small></span>
        </li>`).join('')}</ul>` : '<p class="muted">No departments with answers yet.</p>'}
    </article>

    <article class="card">
      <header class="card-head"><h2>${icon('alert')} Most-missed signals</h2></header>
      ${stats.missed.length ? `<ul class="missed">${stats.missed.map(entry => `
        <li>
          <span class="missed-dot" style="background:${esc(familyMeta(entry.family).color)}"></span>
          <span class="missed-name">${esc(entry.label)}<small>${esc(familyMeta(entry.family).label)}</small></span>
          <span class="missed-count">${entry.count}×</span>
        </li>`).join('')}</ul>` : '<p class="muted">No missed signals recorded yet.</p>'}
      <p class="fineprint">Counts every planted signal a trainee did not flag, across the recent answer window.</p>
    </article>
  </section>

  <section class="card stat-foot">
    <p>${stats.window.truncated ? 'The window is full, so these totals describe the most recent answers only.' : 'These totals describe every answer recorded so far.'} Statistics show aggregate counts and never list personal emails.</p>
    <p class="fineprint">Generated ${esc(fmtWhen(stats.generatedAt))} · ${stats.questions.active} active questions out of ${stats.questions.total}</p>
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Admin routes                                                        */
/* ------------------------------------------------------------------ */

async function adminView() {
  painted = 'admin';
  await renderAdmin({ route: 'dashboard' });
}

async function questionEditorView(match) {
  painted = 'admin';
  await renderAdmin({ route: 'editor', id: decodeURIComponent(match[1]) });
}

/* ------------------------------------------------------------------ */
/* Router                                                              */
/* ------------------------------------------------------------------ */

const ROUTES = [
  [/^#\/home$/, homeView],
  [/^#\/login$/, authView],
  [/^#\/register$/, authView],
  [/^#\/learn$/, learnView],
  [/^#\/train$/, trainView],
  [/^#\/session\/([^/]+)\/summary$/, summaryView],
  [/^#\/session\/([^/]+)$/, sessionView],
  [/^#\/records$/, recordsView],
  [/^#\/profile$/, recordsView],
  [/^#\/progress$/, progressView],
  [/^#\/leaderboard$/, leaderboardView],
  [/^#\/stats$/, statsView],
  [/^#\/admin\/question\/(.+)$/, questionEditorView],
  [/^#\/admin$/, adminView]
];

function errorScreen(error) {
  return `<section class="page-head">
    <p class="eyebrow">${icon('alert')} Something went wrong</p>
    <h1>That page could not load.</h1>
    <p class="lede">${esc(apiMessage(error))}</p>
    <button class="btn btn-primary" type="button" onclick="location.reload()">Reload</button>
  </section>`;
}

function playViewEnter() {
  view.classList.remove('is-enter');
  void view.offsetWidth;
  view.classList.add('is-enter');
}

async function route() {
  const hash = location.hash || '#/home';
  if (hash === '#' || hash === '#/' || hash === '') {
    location.replace('#/home');
    return;
  }
  paintChip();
  const handler = ROUTES.find(([pattern]) => pattern.test(hash));
  if (!handler) {
    paintChip();
    view.innerHTML = `<section class="page-head"><p class="eyebrow">${icon('search')} Not found</p><h1>That link leads nowhere.</h1><p class="lede">The page you asked for does not exist.</p><a class="btn btn-primary" href="#/home">Back home</a></section>`;
    playViewEnter();
    return;
  }
  if (painted !== 'session' && !hash.startsWith('#/session/')) play = null;
  closeActionDialogs();
  const match = hash.match(handler[0]);
  try {
    view.innerHTML = loadingBlock();
    await handler[1](match);
  } catch (error) {
    console.error(error);
    view.innerHTML = errorScreen(error);
  }
  paintChip();
  window.scrollTo({ top: 0 });
  playViewEnter();
}

function closeActionDialogs() {
  const modal = $('#modal');
  if (modal?.open) modal.close();
  const hint = $('#hint');
  if (hint?.open) hint.close();
}

function bindBackdropParallax() {
  const artwork = document.querySelector('.sea-art');
  const root = document.documentElement;
  const updateViewportGutters = () => {
    const viewportWidth = root.clientWidth;
    const pageGutter = Math.max(0, (viewportWidth - 1320) / 2)
      + Math.max(18, Math.min(42, window.innerWidth * 0.03));
    const scrollbarHalf = Math.max(0, (window.innerWidth - viewportWidth) / 2);
    root.style.setProperty('--topbar-gutter', `${pageGutter}px`);
    root.style.setProperty('--topbar-scrollbar-half', `${scrollbarHalf}px`);
  };
  updateViewportGutters();
  window.addEventListener('resize', updateViewportGutters, { passive: true });
  if ('ResizeObserver' in window) {
    const viewportObserver = new ResizeObserver(updateViewportGutters);
    viewportObserver.observe(root);
  }
  if (!artwork || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  let frame = 0;
  const update = () => {
    frame = 0;
    const distance = Math.max(0, window.scrollY || 0);
    root.style.setProperty('--network-scroll-offset', `${Math.min(distance * 0.14, 360)}px`);
    root.style.setProperty('--emblem-scroll-offset', `${Math.min(distance * 0.02, 36)}px`);
  };
  window.addEventListener('scroll', () => {
    if (!frame) frame = window.requestAnimationFrame(update);
  }, { passive: true });
  update();
}

function bindHeroLogo() {
  const stage = document.querySelector('.hero-logo-stage');
  if (!stage || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const spin = stage.querySelector('.hero-logo-spin');
  if (!spin) return;

  let attempts = 0;
  const attach = () => {
    const animation = spin.getAnimations?.().find(item => item.animationName === 'hero-logo-turn');
    if (!animation) {
      if (attempts++ < 4) window.requestAnimationFrame(attach);
      return;
    }
    const rate = value => {
      if (typeof animation.updatePlaybackRate === 'function') animation.updatePlaybackRate(value);
      else animation.playbackRate = value;
    };
    stage.addEventListener('mouseenter', () => rate(0.16));
    stage.addEventListener('mouseleave', () => rate(1));
    stage.addEventListener('pointerdown', () => rate(0.16));
    stage.addEventListener('pointerup', () => rate(1));
    stage.addEventListener('pointercancel', () => rate(1));
  };
  window.requestAnimationFrame(attach);
}

/* ------------------------------------------------------------------ */
/* Start                                                               */
/* ------------------------------------------------------------------ */

async function boot() {
  document.addEventListener('click', event => {
    if (event.target.closest('[data-close-hint]')) {
      $('#hint').close();
    }
  });
  $('#hint').addEventListener('close', () => {
    $('#flip-card').classList.remove('is-revealed');
  });
  bindBackdropParallax();
  window.addEventListener('hashchange', route);
  window.addEventListener('online', () => toast('Back online.', 'success'));
  bindAccountMenu();
  paintChip();
  try {
    await loadConfig();
  } catch (error) {
    toast(apiMessage(error), 'error');
  }
  await refreshMe({ quiet: true });
  if (!location.hash || location.hash === '#' || location.hash === '#/') location.replace('#/home');
  await route();
}

boot();
