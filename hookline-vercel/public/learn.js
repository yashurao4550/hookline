import { $$, esc, icon, state, toast, meter, refreshMe, api, openModal, closeModal, fmtNumber } from './core.js';
import { REELS, reelById, reelStageHtml, reelsSectionHtml } from './reels.js';

/* ------------------------------------------------------------------ */
/* Cyber academy — verified paths plus a focused phishing deep dive    */
/* ------------------------------------------------------------------ */

export const LEARN_MODULES = [
  { id: 'basics', title: 'What phishing is', kicker: 'Start here', icon: 'eye', summary: 'The definition, why it works, and the three questions that defuse almost any message.' },
  { id: 'attack', title: 'How an attack works', kicker: 'The kill chain', icon: 'target', summary: 'Five stages from research to stolen credentials, and where trainees usually get caught.' },
  { id: 'anatomy', title: 'Anatomy of a message', kicker: 'Read the parts', icon: 'mail', summary: 'Sender, reply-to, subject, link, file, QR code — what each one hides and how to inspect it.' },
  { id: 'types', title: 'Types and subtypes', kicker: 'Know the family', icon: 'users', summary: 'Credential phish, invoice fraud, CEO fraud, delivery scams, recruitment and more.' },
  { id: 'playbook', title: 'Your playbook', kicker: 'Defend yourself', icon: 'shield', summary: 'Stop, verify, report, contain — plus what to do in the first ten minutes after a mistake.' }
];

export function learnProgress() {
  const paths = state.learning?.paths || [];
  const done = paths.filter(path => path.isComplete);
  return { done: done.length, total: paths.length || 15, ids: done.map(path => path.id) };
}

function suggestedMode() {
  const profile = state.me?.profile;
  if (profile?.experience === 'confident') return 'hard';
  if (profile?.experience === 'new' || profile?.trainedBefore === 'never') return 'easy';
  return 'intermediate';
}

const modeLabel = id => state.config?.modes?.find(mode => mode.id === id)?.label || id;

/* ------------------------------------------------------------------ */
/* Coach — recommendations from answers, misses and learning style     */
/* ------------------------------------------------------------------ */

const REEL_KEY = 'hookline.reels.v1';
let reelTimer = null;
let reelState = { id: REELS[0].id, index: 0, playing: false };

const THEME_MODULE = [
  [/sign-in|account|third-party/i, 'anatomy'],
  [/attachment|file|document|meeting/i, 'anatomy'],
  [/invoice|payment|finance|money|refund|payroll|hr/i, 'types'],
  [/delivery|parcel|travel|social|recruit/i, 'types'],
  [/support|communication|help/i, 'attack']
];
const FAMILY_MODULE = { sender: 'anatomy', urgency: 'attack', authority: 'attack', links: 'anatomy', files: 'anatomy', data: 'playbook' };
const STYLE_NOTES = {
  read: 'You told us you learn by reading: take the written module first, then confirm it with a session.',
  watch: 'You told us you learn by watching: the reel plays first, and the module fills in the detail.',
  practice: 'You told us you learn by doing: run a short session, then read the debrief for the type you missed.'
};

const moduleOf = id => LEARN_MODULES.find(module => module.id === id) || LEARN_MODULES[0];

export function recommendFor(me) {
  const profile = me?.profile;
  const record = me?.record;
  const answered = record?.answers || 0;
  const themes = (me?.themes || []).filter(theme => theme.answers > 0).sort((a, b) => a.accuracy - b.accuracy || b.answers - a.answers);
  const families = (me?.families || []).filter(family => family.total > 0).sort((a, b) => a.rate - b.rate || b.total - a.total);
  const theme = themes[0] || null;
  const family = families[0] || null;
  const style = profile?.learningStyle || null;

  let moduleId = family ? FAMILY_MODULE[family.id] : null;
  if (theme) {
    const rule = THEME_MODULE.find(([pattern]) => pattern.test(theme.name));
    if (rule) moduleId = rule[1];
  }
  if (!moduleId) moduleId = style === 'practice' ? 'anatomy' : 'basics';
  const module = moduleOf(moduleId);

  const mode = answered
    ? (record.accuracy >= 85 ? 'hard' : record.accuracy >= 60 ? 'intermediate' : 'easy')
    : suggestedMode();

  const scored = REELS.map(reel => ({
    reel,
    score: (family && reel.families.includes(family.id) ? 2 : 0) + (theme && reel.themes.includes(theme.name) ? 2 : 0)
  }));
  const best = scored.reduce((pick, entry) => (entry.score > pick.score ? entry : pick), scored[0]);
  const reel = best.score > 0 ? best.reel : (family?.id === 'files' ? REELS.find(item => item.id === 'file') : REELS[0]);

  const focus = answered && theme
    ? `${theme.name} is your weakest type at ${theme.accuracy}% (${theme.correct}/${theme.answers} correct).`
    : answered && family
      ? `You find ${family.label} signals in ${family.rate}% of the messages that contain them.`
      : 'No answers yet — this plan starts from zero and needs no theory first.';

  const reason = answered
    ? `From ${answered} answer${answered === 1 ? '' : 's'}: ${theme ? `${theme.name.toLowerCase()} is weakest at ${theme.accuracy}%` : 'your record is building'}${family ? `, and ${family.label} signals are found ${family.rate}% of the time` : ''}. The coach rewrites this plan after every session.`
    : 'This plan comes from your onboarding answers. Answer a few messages and it rewrites itself around what you actually miss.';

  const course = {
    easy: 'No hint penalty here: use hints freely and read every debrief.',
    intermediate: 'The standard mix — explanations after every message, hints cost points.',
    hard: 'Tighter messages, hints cost double. This is where the habit gets tested.',
    insane: 'No hints at all. Debrief only after the last message.',
    exam: 'A silent test with a pass mark. Use it once the patterns feel automatic.'
  }[mode] || '';

  return {
    known: answered > 0,
    theme, family, style, mode, module, reel, focus, reason, course,
    moduleNo: String(LEARN_MODULES.findIndex(item => item.id === moduleId) + 1).padStart(2, '0'),
    styleNote: STYLE_NOTES[style] || 'Set a learning style in your profile (read, watch or practise) and this plan reorders itself around it.'
  };
}

function coachHtml(rec) {
  return `<section class="learn-coach" id="learn-coach">
    <header class="card-head">
      <div>
        <p class="eyebrow">${icon('spark')} Coach</p>
        <h2>Recommended for you</h2>
      </div>
      <span class="chip chip-${rec.known ? 'cyan' : 'blue'}">${rec.known ? 'Tuned to your answers' : 'Starting path'}</span>
    </header>
    <p class="muted">${esc(rec.reason)}</p>
    <div class="coach-grid">
      <article class="coach-card">
        <span class="coach-kicker">${icon('target')} ${rec.known ? 'Fix the weak spot' : 'Start with'}</span>
        <h3>${esc(rec.theme ? rec.theme.name : rec.module.title)}</h3>
        <p>${esc(rec.focus)}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-goto="learn-${rec.module.id}">Module ${rec.moduleNo} · ${esc(rec.module.title)}</button>
      </article>
      <article class="coach-card">
        <span class="coach-kicker">${icon('eye')} Watch</span>
        <h3>${esc(rec.reel.title)}</h3>
        <p>${esc(rec.reel.hook)}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-reel-jump="${rec.reel.id}">Play the ${esc(rec.reel.seconds)} reel</button>
      </article>
      <article class="coach-card">
        <span class="coach-kicker">${icon('shield')} Your course</span>
        <h3>${esc(modeLabel(rec.mode))} sessions</h3>
        <p>${esc(rec.course)}</p>
        <button class="btn btn-ghost btn-sm" type="button" data-learn-mode="${esc(rec.mode)}">Train in ${esc(modeLabel(rec.mode))}</button>
      </article>
    </div>
    <p class="fineprint">${icon('info')} ${esc(rec.styleNote)}</p>
  </section>`;
}

/* ------------------------------------------------------------------ */
/* Reel player state                                                   */
/* ------------------------------------------------------------------ */

function clearReelTimer() {
  if (reelTimer) {
    clearInterval(reelTimer);
    reelTimer = null;
  }
}

function readReels() {
  try {
    const parsed = JSON.parse(localStorage.getItem(REEL_KEY) || '{}');
    return Array.isArray(parsed.seen) ? parsed.seen.filter(id => REELS.some(reel => reel.id === id)) : [];
  } catch {
    return [];
  }
}

function markSeen(id) {
  const seen = readReels();
  if (!seen.includes(id)) {
    seen.push(id);
    try {
      localStorage.setItem(REEL_KEY, JSON.stringify({ seen }));
    } catch { /* storage blocked */ }
  }
}

function mountReels(root) {
  const player = root.querySelector('#reel-player');
  const section = root.querySelector('#learn-reels');
  if (!player || !section) return null;
  if (!REELS.some(reel => reel.id === reelState.id)) reelState = { id: REELS[0].id, index: 0, playing: false };
  clearReelTimer();

  const current = () => reelById(reelState.id);
  const paint = () => {
    player.innerHTML = reelStageHtml(current(), reelState.index, reelState.playing, readReels().includes(reelState.id));
  };
  const paintPicks = () => {
    for (const button of $$('.reel-pick', section)) {
      const on = button.dataset.reel === reelState.id;
      button.classList.toggle('is-on', on);
      button.setAttribute('aria-selected', String(on));
    }
  };
  const refreshSeen = () => {
    const seen = readReels();
    for (const button of $$('.reel-pick', section)) {
      const thumb = button.querySelector('.reel-thumb');
      if (thumb && seen.includes(button.dataset.reel)) thumb.innerHTML = icon('check');
    }
    const count = section.querySelector('[data-reel-count]');
    if (count) count.textContent = `${REELS.filter(reel => seen.includes(reel.id)).length} of ${REELS.length} watched`;
  };
  const stop = () => {
    clearReelTimer();
    reelState.playing = false;
  };
  const start = () => {
    clearReelTimer();
    reelTimer = setInterval(() => {
      if (!document.body.contains(player)) { stop(); return; }
      if (!reelState.playing) return;
      const reel = current();
      if (reelState.index >= reel.scenes.length - 1) {
        markSeen(reel.id);
        refreshSeen();
        stop();
        paint();
        return;
      }
      reelState.index += 1;
      if (reelState.index === reel.scenes.length - 1) markSeen(reel.id);
      paint();
      refreshSeen();
    }, 3600);
  };
  const select = (id, autoplay = false) => {
    if (!REELS.some(reel => reel.id === id)) return;
    clearReelTimer();
    reelState = { id, index: 0, playing: autoplay };
    paintPicks();
    paint();
    if (autoplay) start();
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  player.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    const reel = current();
    if (button.hasAttribute('data-reel-toggle')) {
      if (reelState.playing) {
        stop();
      } else {
        if (reelState.index >= reel.scenes.length - 1) reelState.index = 0;
        reelState.playing = true;
        start();
      }
      paint();
      return;
    }
    if (button.hasAttribute('data-reel-prev')) {
      reelState.index = Math.max(0, reelState.index - 1);
      paint();
      return;
    }
    if (button.hasAttribute('data-reel-next')) {
      reelState.index = Math.min(reel.scenes.length - 1, reelState.index + 1);
      if (reelState.index === reel.scenes.length - 1) {
        markSeen(reel.id);
        refreshSeen();
      }
      paint();
      return;
    }
    if (button.hasAttribute('data-reel-dot')) {
      reelState.index = Math.max(0, Math.min(reel.scenes.length - 1, Number(button.dataset.reelDot) || 0));
      paint();
    }
  });

  for (const button of $$('.reel-pick', section)) button.addEventListener('click', () => select(button.dataset.reel));

  paint();
  return { select };
}

/* ------------------------------------------------------------------ */
/* View                                                                */
/* ------------------------------------------------------------------ */

export async function learnView() {
  clearReelTimer();
  let me = state.me;
  if (state.identity) me = (await refreshMe({ quiet: true })) || me;
  state.learning = await api('/api/learning').catch(() => ({ paths: [], modules: [], progression: null, levels: [] }));
  const rec = recommendFor(me);
  reelState = { id: rec.reel.id, index: 0, playing: false };
  const done = new Set();
  const completedPaths = state.learning.paths.filter(path => path.isComplete).length;
  const percent = Math.round((completedPaths / (state.learning.paths.length || 15)) * 100);
  const profile = me?.profile;
  const suggestion = suggestedMode();

  view(`
  <section class="learn-hero">
    <div class="learn-hero-copy">
      <p class="eyebrow">${icon('spark')} Hookline cyber academy</p>
      <h1>Build real cyber skills.<br>One safe mission at a time.</h1>
      <p class="lede">Explore networking, Linux, web security, cloud, forensics, defensive operations and digital safety. Every path is built from short, server-verified knowledge checks; message investigations are one part of a much bigger learning journey.</p>
      <div class="learn-hero-actions">
        <button class="btn btn-primary btn-lg" type="button" data-goto="learn-paths">Explore all ${state.learning.paths.length} paths${icon('arrowRight')}</button>
        <button class="btn btn-ghost btn-lg" type="button" data-goto="learn-reels">${icon('eye')} Try a quick lesson</button>
        <button class="btn btn-ghost btn-lg" type="button" data-learn-mode="${suggestion}">${icon('target')} Open the practice lab</button>
      </div>
      ${profile ? `<p class="learn-personal">${icon('info')} ${profile.experience === 'new' || profile.trainedBefore === 'never' ? 'Start with a beginner path, learn the basics, then build toward hands-on investigations at your own pace.' : profile.experience === 'confident' ? 'Your profile suggests you are ready to explore intermediate paths and tougher investigations.' : 'Choose a path that interests you. Your verified progress and recommended practice update as you learn.'}</p>` : `<p class="learn-personal">${icon('info')} Browse every path without an account. Sign in to save verified progress, XP, levels and achievements.</p>`}
    </div>
    <div class="learn-hero-progress">
      ${me?.progression ? `<div class="academy-rank">
        <span class="badge-icon">${icon('award')}</span>
        <span><small>Current rank</small><b>${esc(me.progression.level.title)}</b></span>
        <strong>${fmtNumber(me.progression.xp)} XP</strong>
      </div>` : `<div class="academy-rank academy-rank-guest"><span class="badge-icon">${icon('route')}</span><span><small>Your next step</small><b>Pick a learning path</b></span><strong>Earn XP</strong></div>`}
      ${meter(percent, 'cyan', `Course ${percent}% complete`)}
      <div class="learn-progress-line">
        <b>${completedPaths} of ${state.learning.paths.length || 15} paths complete</b>
        <span>${percent}%</span>
      </div>
      ${me?.progression ? `<div class="academy-mini-stats">
        <span><b>${fmtNumber(me.progression.streak)}</b><small>day streak</small></span>
        <span><b>${fmtNumber(me.progression.completedChallenges)}</b><small>labs done</small></span>
        <span><b>${me.progression.achievements.filter(badge => badge.unlockedAt).length}</b><small>badges</small></span>
      </div>` : ''}
      <ul class="learn-jump">
        ${LEARN_MODULES.map((module, index) => `
          <li>
            <button class="learn-jump-link" type="button" data-goto="learn-${module.id}">
              <span class="learn-jump-n">${index + 1}</span>
              <span>${esc(module.title)}</span>
            </button>
          </li>`).join('')}
      </ul>
    </div>
  </section>

  ${learningPathsHtml(state.learning)}

  ${coachHtml(rec)}

  ${reelsSectionHtml({ selected: reelState.id, seen: readReels(), recommended: rec.reel.id })}

  <header class="section-heading learn-deep-dive" id="learn-phishing">
    <div><p class="eyebrow">${icon('eye')} Focused skill track · Human defense</p><h2>Investigate messages without the guesswork.</h2><p class="muted">A deeper course on phishing signals, safe verification and incident response. It is one specialty inside the wider Cyber Academy.</p></div>
  </header>

  <section class="learn-module" id="learn-basics">
    <header class="learn-head">
      <span class="learn-num">01</span>
      <div>
        <p class="eyebrow">${icon('eye')} Start here</p>
        <h2>What phishing actually is</h2>
        <p class="muted">Phishing is a message that pretends to be someone you trust so that you do something against your own interest: open a file, follow a link, sign in on the wrong page, approve a login, or send money.</p>
      </div>
    </header>
    <div class="learn-body two-col">
      <div class="learn-copy">
        <p>It is not a virus that breaks in by itself. Phishing attacks <b>you</b> — the person with the password, the mailbox and the authority to approve things. That is why the defence is not only software; it is a habit of checking who really sent a message and what they really want.</p>
        <p><b>Spam vs phishing.</b> Spam is unwanted advertising. Phishing is impersonation with an objective. A message can be both, but only phishing is designed to make you act.</p>
        <h3>Why it works</h3>
        <ul class="learn-list">
          <li><b>Trust.</b> A familiar logo, a colleague’s name, a real supplier — all of it can be copied. Names and logos prove nothing.</li>
          <li><b>Urgency.</b> Deadlines stop you from pausing. Real organisations rarely give you minutes to act.</li>
          <li><b>Authority.</b> A boss, a bank, HR or IT asking feels awkward to question. Attackers rely on that politeness.</li>
          <li><b>Curiosity and fear.</b> “Your parcel”, “a document was shared with you”, “your account will close”. Both emotions skip the check.</li>
          <li><b>A small ask.</b> One click, one code, one updated bank detail. Each step looks harmless on its own.</li>
        </ul>
        <h3>The three questions</h3>
        <ol class="learn-steps">
          <li><b>Who really sent this?</b> Check the full address, not the display name. Compare the reply-to. Look at the domain, not the logo.</li>
          <li><b>What do they want me to do?</b> Open, click, sign in, pay, approve, reply, scan. Name the action, then judge it.</li>
          <li><b>Would this normally happen this way?</b> Would payroll ask for bank details by email? Would a supplier change accounts in a rush? Would IT ask for your password?</li>
        </ol>
        <p class="learn-rule">${icon('lock')} <b>No legitimate service asks for your password, one-time code or MFA approval in a message.</b> Not your bank, not IT, not a delivery company.</p>
      </div>
      <aside class="learn-aside">
        <h3>In one line</h3>
        <p>Phishing attacks your decision, not your computer.</p>
        <hr class="rule">
        <h3>What attackers want</h3>
        <ul class="learn-list tight">
          <li>Passwords and session cookies</li>
          <li>One-time codes and MFA approvals</li>
          <li>Money: payments, payroll, invoices, gift cards</li>
          <li>Data: client lists, contracts, HR files</li>
          <li>A foothold to reach colleagues or suppliers</li>
        </ul>
        <hr class="rule">
        <p class="fineprint">Every module ends with a short practice suggestion. The debrief after each training question repeats the same logic with a real (fictional) message.</p>
      </aside>
    </div>
    ${moduleFooter('basics', done)}
  </section>

  <section class="learn-module" id="learn-attack">
    <header class="learn-head">
      <span class="learn-num">02</span>
      <div>
        <p class="eyebrow">${icon('target')} The kill chain</p>
        <h2>How an attack is built</h2>
        <p class="muted">Almost every campaign follows the same five stages. You see stages two and three; stages four and five are the damage.</p>
      </div>
    </header>
    <ol class="kill-chain">
      <li>
        <span class="kill-n">1</span>
        <div><b>Reconnaissance</b><p>Public profiles, the company website, old data leaks and social media give names, roles, suppliers, software and tone of voice. A good attacker sounds like they already work with you.</p></div>
      </li>
      <li>
        <span class="kill-n">2</span>
        <div><b>Bait</b><p>A reason to open: “overdue invoice”, “parcel held”, “shared document”, “password expires today”, “payroll update”, “interview invitation”, “refund waiting”. Curiosity, fear or money.</p></div>
      </li>
      <li>
        <span class="kill-n">3</span>
        <div><b>Pretext</b><p>The believable story around the bait: who is asking, why now, and why it must be handled quietly or quickly. Authority, familiarity and a deadline are the three levers.</p></div>
      </li>
      <li>
        <span class="kill-n">4</span>
        <div><b>Hook</b><p>The action the message wants: click the link, open the attachment, scan the QR, reply with data, approve a push notification, install “an update”, call the number.</p></div>
      </li>
      <li>
        <span class="kill-n">5</span>
        <div><b>Harvest</b><p>Credentials or session cookies are captured, a payment is redirected, malware is installed, or data is taken. Attacks rarely stop at one person — the first account is used to phish colleagues.</p></div>
      </li>
    </ol>
    <div class="learn-body two-col">
      <div class="learn-copy">
        <h3>Where trainees usually get caught</h3>
        <ul class="learn-list">
          <li><b>The link looked right.</b> Text can say one thing and point somewhere else. The destination is what matters.</li>
          <li><b>The display name was familiar.</b> Display names are free to type. The address and domain are not.</li>
          <li><b>The login page was perfect.</b> Copying a login page takes minutes. A padlock does not prove it is your provider.</li>
          <li><b>The request felt routine.</b> Small, plausible requests are designed to feel too boring to question.</li>
          <li><b>The code worked.</b> A real one-time code can be relayed live by an attacker. Codes are for you, not for anyone on the phone.</li>
        </ul>
        <h3>Shifting the odds</h3>
        <p>You cannot spot every message from memory. You can change the habit: pause when a message creates urgency, verify through a channel you chose, and report what looks wrong. Attackers count on speed; verification breaks the chain at stage four.</p>
      </div>
      <aside class="learn-aside">
        <h3>Signals per stage</h3>
        <div class="chain-signal"><b>Recon</b><span>Unexpected familiarity, your full name and role, real project names.</span></div>
        <div class="chain-signal"><b>Bait</b><span>A reward or a threat you did not expect.</span></div>
        <div class="chain-signal"><b>Pretext</b><span>Authority plus deadline plus secrecy: “don’t discuss this yet”.</span></div>
        <div class="chain-signal"><b>Hook</b><span>Link, file, QR code, reply, payment or MFA prompt.</span></div>
        <div class="chain-signal"><b>Harvest</b><span>The request changes your credentials, money or data — not a conversation.</span></div>
      </aside>
    </div>
    ${moduleFooter('attack', done)}
  </section>

  <section class="learn-module" id="learn-anatomy">
    <header class="learn-head">
      <span class="learn-num">03</span>
      <div>
        <p class="eyebrow">${icon('mail')} Read the parts</p>
        <h2>Anatomy of a message</h2>
        <p class="muted">A phishing message is assembled from parts you can inspect. In training, tapping any part opens the inspector; in real life, hover, long-press or open the full headers.</p>
      </div>
    </header>
    <div class="sample-message" role="img" aria-label="Example phishing email with annotated parts">
      <div class="sample-row"><span>From</span><b>Payroll Team &lt;payroll@contoso-pay.example&gt;</b><small>Display name says “Payroll”; the domain is not your payroll system.</small></div>
      <div class="sample-row"><span>Reply-to</span><b>accounts@secure-box.example</b><small>A different domain in reply-to is a classic interception setup.</small></div>
      <div class="sample-row"><span>Subject</span><b>Action required: verify your bank details by 5:00 PM</b><small>Urgency plus a financial action you did not initiate.</small></div>
      <div class="sample-row"><span>Body</span><b>“Hi Alex, the new payroll run closes today. Please confirm your account in the portal below. Keep this between us for now.”</b><small>Personal detail, deadline, a link, and a request for secrecy.</small></div>
      <div class="sample-row"><span>Link</span><b>hr-portal.example-login.example/verify</b><small>Read the real domain from the right: this is not hr-portal.example.</small></div>
      <div class="sample-row"><span>Attachment</span><b>Payslip-update.docm</b><small>Macro-enabled document. Legitimate payslips are PDFs in a known portal.</small></div>
    </div>
    <div class="learn-body">
      <h3>The six signal families</h3>
      <p class="muted">Every question in Hookline tags the signals in a message with one of these families, so your record shows what you keep missing.</p>
      <div class="family-table">
        ${[
          ['sender', 'Sender & identity', 'Display-name spoofing, lookalike domains, free mail for business, reply-to mismatch, unexpected external sender.', 'Compare the address after the @ with the real service. Open the full header and check reply-to.'],
          ['urgency', 'Urgency & pressure', 'Deadlines in minutes, “final notice”, account closure, “act now or lose access”, threats of legal or financial consequence.', 'Assume urgency is manufactured. Verify later through a channel you choose; a real deadline survives a phone call.'],
          ['authority', 'Authority & familiarity', 'CEO, CFO, HR, IT, bank, police, tax office; “we spoke last week”; a real colleague’s name on a hacked account.', 'Authority is not proof. Confirm with the person on a known number or in person, not in the thread.'],
          ['links', 'Links & domains', 'Lookalike domains, misspellings, long subdomains, URL shorteners, links whose text differs from the destination, login pages on odd hosts.', 'Read the domain from the right of the first slash. Never sign in from a link; open the service yourself.'],
          ['files', 'Files & attachments', 'Macro documents (.docm), HTML attachments that open a fake login, password-protected archives, .exe/.js/.lnk files, “enable editing”.', 'Do not open unexpected attachments. If in doubt, contact the sender through a known channel first.'],
          ['data', 'Data & payment requests', 'Bank-detail changes, gift cards, wire transfers, payroll diversion, client data requests, MFA codes, password confirmations.', 'Payment or credential changes require a second, independent confirmation — every time, no exceptions.']
        ].map(([id, label, tells, move]) => `
          <article class="family-card family-${id}">
            <header><span class="family-dot"></span><h4>${esc(label)}</h4></header>
            <p><b>Looks like</b> ${esc(tells)}</p>
            <p><b>Best move</b> ${esc(move)}</p>
          </article>`).join('')}
      </div>
      <div class="callout">
        <b>${icon('eye')} Link-reading in ten seconds</b>
        <p>Find the <code>@</code> first: everything before it can be ignored. Then find the first single slash after <code>https://</code>; the domain is immediately before it. <code>https://hr-portal.example.verify-login.example/reset</code> belongs to <code>verify-login.example</code>, not to <code>hr-portal.example</code>.</p>
      </div>
    </div>
    ${moduleFooter('anatomy', done)}
  </section>

  <section class="learn-module" id="learn-types">
    <header class="learn-head">
      <span class="learn-num">04</span>
      <div>
        <p class="eyebrow">${icon('users')} Know the family</p>
        <h2>Types and subtypes</h2>
        <p class="muted">Most phishing fits one of these families. Recognising the pattern is faster than checking each sentence.</p>
      </div>
    </header>
    <div class="type-grid">
      ${[
        ['Credential phishing', 'Your login is the prize.', ['Fake sign-in page behind a link', 'Password-reset “confirm your account”', 'MFA fatigue: repeated approval prompts until you tap yes', 'Session-token theft through a reverse proxy'], 'Sign in only by opening the service yourself. Never approve a login you did not start.'],
        ['Invoice & payment fraud', 'Money leaves through finance.', ['Supplier bank-details change', '“Overdue invoice” with an unexpected attachment', 'Payroll diversion: update my salary account', 'Refund or overpayment that must be returned'], 'Verify any payment change on a known phone number. Never reply to the thread to confirm.'],
        ['CEO & authority fraud', 'Bosses do not ask like this.', ['Urgent confidential wire or gift cards', '“I am in a meeting — just handle it”', 'HR asking for personal data in a hurry', 'Legal or tax threats with a deadline'], 'Escalate through a known channel. Secrecy plus urgency is the tell.'],
        ['Account takeover & social', 'A real colleague, a fake request.', ['Hacked mailbox sending a “shared document”', 'Calendar invite from a known contact with a link', 'Chat message asking for a code or a favour', 'Lookalike profile with a similar name'], 'Confirm out-of-band with the person. One message is never enough.'],
        ['Delivery & consumer lures', 'Small amounts, high volume.', ['Parcel held, unpaid fee, missed delivery', 'Subscription renewal or failed payment', 'Tax refund, toll charge, parking fine', 'QR code in an email or on a sticker'], 'Open the retailer or carrier app directly. Never pay a fee from the message.'],
        ['Recruitment & job scams', 'Hope is the hook.', ['Recruiter with an attached “offer”', 'Onboarding documents requesting bank and ID', 'Paid training or crypto tasks up front', 'Interview link to an unknown video portal'], 'Research the employer and recruiter. Real employers do not ask for payment or instant bank details by message.'],
        ['Tech support & malware', 'The “fix” is the infection.', ['Pop-up with a support number', '“Secure message” as an HTML attachment', 'Fake update or browser extension', 'Macro document asking to enable editing'], 'Close it and use the official support site. Never call a number shown in a pop-up.'],
        ['Social media & charity', 'Trust borrowed from a cause.', ['Verification badge or appeal suspension', 'Donation link after a disaster', 'Giveaway or prize with a small fee', 'Romance or friendship building to a request'], 'Donate through the charity’s own site. Badges and follower counts are not identity.']
      ].map(([name, hook, examples, move]) => `
        <article class="type-card">
          <h3>${esc(name)}</h3>
          <p class="type-hook">${esc(hook)}</p>
          <ul>${examples.map(example => `<li>${esc(example)}</li>`).join('')}</ul>
          <p class="type-move">${icon('check')} <b>Best move:</b> ${esc(move)}</p>
        </article>`).join('')}
    </div>
    <div class="learn-body two-col">
      <div class="learn-copy">
        <h3>The channel changes, the trick does not</h3>
        <ul class="learn-list">
          <li><b>Email phishing</b> — the classic: links, attachments and forged senders.</li>
          <li><b>Smishing (SMS)</b> — short messages with short links: parcels, banks, tolls. Numbers are cheap to fake.</li>
          <li><b>Vishing (voice)</b> — a caller who already knows your name, bank and recent activity. Call back on a number you lookup yourself.</li>
          <li><b>Quishing (QR)</b> — a QR code moves the link off your screen so you cannot inspect it. Check the URL preview before opening.</li>
          <li><b>Chat and social DMs</b> — workplace chat, WhatsApp and social profiles borrowing a colleague’s identity.</li>
          <li><b>Multi-channel</b> — an email followed by a phone call “confirming” it. The second channel feels like verification; it is part of the attack.</li>
        </ul>
      </div>
      <aside class="learn-aside">
        <h3>What all types share</h3>
        <p>A trusted identity, a reason to act, a deadline or fear, and a request that moves credentials, money or data.</p>
        <p>If a message has three of those four, slow down even if everything looks normal.</p>
        <hr class="rule">
        <p class="fineprint">Training messages are built fresh from these families, in email and SMS form, and mixed with legitimate lookalikes. Your record shows accuracy by type, so patterns you miss show up by name.</p>
      </aside>
    </div>
    ${moduleFooter('types', done)}
  </section>

  <section class="learn-module" id="learn-playbook">
    <header class="learn-head">
      <span class="learn-num">05</span>
      <div>
        <p class="eyebrow">${icon('shield')} Defend yourself</p>
        <h2>Your playbook</h2>
        <p class="muted">Four moves you can use on any message, and the first ten minutes after a mistake.</p>
      </div>
    </header>
    <div class="play-grid">
      <article class="play-card"><span class="play-n">1</span><h3>Stop</h3><p>Notice the urgency. Deadlines, threats and “confidential” requests are designed to remove thinking time. Nothing bad happens in the next two minutes; a lot happens if you rush.</p></article>
      <article class="play-card"><span class="play-n">2</span><h3>Verify</h3><p>Use a channel you chose: the official app, a saved bookmark, a known phone number, a walk to the next desk. Never verify using the contact details in the message.</p></article>
      <article class="play-card"><span class="play-n">3</span><h3>Report</h3><p>Use the report button or tell security. Reporting helps protect colleagues even when you are unsure. Do not forward the message as an attachment to friends.</p></article>
      <article class="play-card"><span class="play-n">4</span><h3>Contain</h3><p>If you clicked or replied, say so immediately. Speed of reporting shrinks the damage far more than pride protects your reputation.</p></article>
    </div>
    <div class="learn-body two-col">
      <div class="learn-copy">
        <h3>Checklist before you act</h3>
        <ul class="learn-check">
          <li>Is the sender’s domain exactly the one I know?</li>
          <li>Would this person ask me for this, in this way, right now?</li>
          <li>Did I start this request, or did the message start it?</li>
          <li>Does the link’s real destination match the text?</li>
          <li>Am I being asked for a password, code, approval, payment or personal data?</li>
          <li>Does the message want me to keep it quiet?</li>
          <li>Can I verify this independently in under a minute?</li>
          <li>If I am unsure, have I reported it instead of guessing?</li>
        </ul>
        <h3>If you already clicked</h3>
        <ol class="learn-steps">
          <li><b>Disconnect if asked to install something</b> and report to IT or security immediately.</li>
          <li><b>Change the password</b> from a different, trusted device, then sign out other sessions.</li>
          <li><b>Tell security what you entered</b> — password, code, card details, approval — so they can block misuse.</li>
          <li><b>Watch for follow-ups</b>: unexpected MFA prompts, password-reset emails, colleagues receiving messages from your account.</li>
        </ol>
      </div>
      <aside class="learn-aside">
        <h3>Habits that make phishing boring</h3>
        <ul class="learn-list tight">
          <li>A password manager: it only fills the real domain, so a lookalike gets nothing.</li>
          <li>Number-matching MFA. Never approve a prompt you did not start.</li>
          <li>A second confirmation for any payment or bank-detail change.</li>
          <li>Bookmarks for work systems instead of email links.</li>
          <li>A report habit: one click for you, protection for the whole team.</li>
        </ul>
        <hr class="rule">
        <p class="fineprint">You do not need to be certain. “Something is off” is enough reason to verify and report.</p>
      </aside>
    </div>
    ${moduleFooter('playbook', done, true)}
  </section>

  <section class="learn-outro">
    <div>
      <p class="eyebrow">${icon('spark')} Keep exploring</p>
      <h2>Pick your next skill, then prove what you know.</h2>
      <p class="muted">Complete a verified check to earn XP. Build a streak, move through the levels, collect achievement badges and come back to the safe message lab whenever you are ready to practise.</p>
    </div>
    <div class="learn-outro-actions">
      <button class="btn btn-primary btn-lg" type="button" data-goto="learn-paths">Choose another path${icon('arrowRight')}</button>
      <a class="btn btn-ghost btn-lg" href="#/progress">${icon('award')} View levels &amp; badges</a>
    </div>
  </section>`);

  const pathCards = $$('[data-path-category]', viewRoot());
  const pathFilters = $$('[data-path-filter]', viewRoot());
  for (const button of pathFilters) {
    button.addEventListener('click', () => {
      const selected = button.dataset.pathFilter;
      for (const filter of pathFilters) {
        filter.setAttribute('aria-pressed', String(filter === button));
        filter.classList.toggle('is-active', filter === button);
      }
      for (const card of pathCards) {
        card.hidden = selected !== 'all' && card.dataset.pathCategory !== selected;
      }
    });
  }

  for (const button of $$('[data-goto]', viewRoot())) {
    button.addEventListener('click', () => {
      document.getElementById(button.dataset.goto)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  const reelControls = mountReels(viewRoot());
  for (const button of $$('[data-reel-jump]', viewRoot())) {
    button.addEventListener('click', () => reelControls?.select(button.dataset.reelJump, true));
  }

  for (const button of $$('[data-learn-mode]', viewRoot())) {
    button.addEventListener('click', () => {
      state.trainMode = button.dataset.learnMode;
      location.hash = '#/train';
    });
  }

  for (const button of $$('[data-check-module]', viewRoot())) {
    button.addEventListener('click', () => openModuleCheck(button.dataset.checkModule));
  }
  for (const button of $$('[data-path-room]', viewRoot())) {
    button.addEventListener('click', () => {
      const path = state.learning?.paths?.find(entry => entry.id === button.dataset.pathRoom);
      state.trainChallenge = path?.id || null;
      state.trainMode = path?.mode || 'intermediate';
      location.hash = '#/train';
    });
  }
}

function moduleFooter(id, done, last = false) {
  const index = LEARN_MODULES.findIndex(module => module.id === id);
  const next = LEARN_MODULES[index + 1];
  return `<footer class="learn-footer">
    <button class="btn btn-ghost btn-sm" type="button" data-goto="learn-paths">${icon('target')} Take a verified knowledge check</button>
    ${last
      ? `<button class="btn btn-ghost btn-sm" type="button" data-goto="learn-basics">${icon('up')} Back to top</button>`
      : next ? `<button class="btn btn-ghost btn-sm" type="button" data-goto="learn-${next.id}">${esc(next.title)} ${icon('down')}</button>` : ''}
  </footer>`;
}

function learningPathsHtml(catalog) {
  const categoryOrder = { 'Core skills': 0, 'Blue team': 1, 'Human defense': 2 };
  const paths = [...(catalog.paths || [])]
    .sort((a, b) => (categoryOrder[a.category] ?? 3) - (categoryOrder[b.category] ?? 3));
  const categories = [...new Set(paths.map(path => path.category || 'Other'))];
  if (!paths.length) {
    return `<section class="path-section" id="learn-paths"><header class="section-heading"><p class="eyebrow">Guided curriculum</p><h2>Cybersecurity learning paths</h2></header><p class="muted">Learning paths are unavailable right now. Try again in a moment.</p></section>`;
  }
  return `<section class="path-section" id="learn-paths">
    <header class="section-heading">
      <div><p class="eyebrow">${icon('route')} Guided curriculum</p><h2>Choose your next mission.</h2><p class="muted">Start with core skills, explore defensive security, or sharpen your human-defense instincts. Pass a server-checked quiz to earn XP and save progress.</p></div>
      <span class="chip chip-cyan">${paths.filter(path => path.isComplete).length}/${paths.length} complete</span>
    </header>
    <div class="path-filter-row" role="group" aria-label="Filter learning paths">
      <button class="path-filter is-active" type="button" data-path-filter="all" aria-pressed="true">All paths <span>${paths.length}</span></button>
      ${categories.map(category => `<button class="path-filter" type="button" data-path-filter="${esc(category)}" aria-pressed="false">${esc(category)} <span>${paths.filter(path => (path.category || 'Other') === category).length}</span></button>`).join('')}
    </div>
    <div class="learning-path-grid">
      ${paths.map((path, index) => `
        <article class="learning-path-card ${path.isComplete ? 'is-complete' : ''}" data-path-category="${esc(path.category || 'Other')}">
          <header class="learning-path-top">
            <span class="path-index">${icon(path.icon || 'route')} <span>${String(index + 1).padStart(2, '0')}</span></span>
            <span class="chip chip-${path.isComplete ? 'mint' : 'blue'}">${path.isComplete ? 'Complete' : esc(path.difficulty)}</span>
          </header>
          <h3>${esc(path.title)}</h3>
          <p class="muted">${esc(path.description)}</p>
          <div class="path-meta"><span>${icon('clock')} ${path.minutes} min</span><span>${path.completedTasks}/${path.taskCount} steps</span></div>
          ${meter(path.progress, path.isComplete ? 'mint' : 'cyan', `${path.title}: ${path.progress}% complete`)}
          <ul class="path-objectives">${path.objectives.map(objective => `<li>${icon('check')} ${esc(objective)}</li>`).join('')}</ul>
          <details class="path-study">
            <summary><span class="path-study-mark">${icon('book')}</span><span><b>Study guide</b><small>${path.studyGuide.length} short lessons · key takeaways</small></span><span class="path-study-toggle">${icon('down')}</span></summary>
            <div class="path-study-body">
              ${path.studyGuide.map((lesson, lessonIndex) => `<article class="study-lesson">
                <span class="study-lesson-index">${String(lessonIndex + 1).padStart(2, '0')}</span>
                <div><h4>${esc(lesson.heading)}</h4><p>${esc(lesson.body)}</p><ul>${lesson.keyIdeas.map(idea => `<li>${icon('check')}<span>${esc(idea)}</span></li>`).join('')}</ul></div>
              </article>`).join('')}
              <p class="study-guide-footnote">${icon('spark')} Read the notes, then take the knowledge checks below. Explanations appear after every answer.</p>
            </div>
          </details>
          <p class="path-xp-note">${icon('spark')} +25 XP per passed check · +50 XP for the completed path</p>
          <div class="path-tasks" aria-label="${esc(path.title)} modules">
            ${path.modules.map(module => `<div class="path-task ${module.completed ? 'is-done' : ''}">
              <span class="path-task-mark">${module.completed ? icon('check') : icon('book')}</span>
              <span><b>${esc(module.title)}</b><small>${esc(module.description)}</small></span>
              <button class="btn btn-ghost btn-sm" type="button" data-check-module="${esc(module.id)}">${module.completed ? 'Review' : 'Check'}</button>
            </div>`).join('')}
          </div>
          ${path.requiresChallengeRoom ? `<div class="path-task path-room-task ${path.challengeCompleted ? 'is-done' : ''}">
            <span class="path-task-mark">${icon(path.challengeCompleted ? 'check' : 'target')}</span>
            <span><b>Message investigation</b><small>${path.challengeCompleted ? 'Completed · replay any time' : 'Inspect a fictional message, submit a verdict and review the debrief.'}</small></span>
            <button class="btn btn-primary btn-sm" type="button" data-path-room="${esc(path.id)}">${path.challengeCompleted ? 'Replay' : 'Start room'}</button>
          </div>` : ''}
        </article>`).join('')}
    </div>
  </section>`;
}

function openModuleCheck(moduleId) {
  if (!state.identity) {
    toast('Create an account to save knowledge-check progress and XP.', 'info');
    location.hash = '#/register';
    return;
  }
  const module = state.learning?.modules?.find(entry => entry.id === moduleId);
  if (!module) return toast('That knowledge check is unavailable. Reload the learning paths and try again.', 'error');
  const dialog = openModal(`
    <form class="modal-card module-check" id="module-check-form">
      <p class="eyebrow">${icon('target')} Knowledge check</p>
      <h2>${esc(module.title)}</h2>
      <p class="muted">${esc(module.question)}</p>
      <fieldset class="quiz-options">
        <legend class="sr-only">Choose the best answer</legend>
        ${module.options.map(option => `<label class="quiz-option"><input type="radio" name="choiceId" value="${esc(option.id)}" required><span>${esc(option.label)}</span></label>`).join('')}
      </fieldset>
      <p class="quiz-feedback" id="module-check-feedback" role="status" aria-live="polite"></p>
      <div class="modal-actions"><button class="btn btn-ghost" type="button" data-module-cancel>Cancel</button><button class="btn btn-primary" type="submit">Check my answer</button></div>
    </form>`, { label: `Knowledge check: ${module.title}` });
  dialog.querySelector('[data-module-cancel]').addEventListener('click', closeModal);
  dialog.querySelector('#module-check-form').addEventListener('submit', async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const choiceId = new FormData(form).get('choiceId');
    if (!choiceId) return;
    const button = form.querySelector('[type="submit"]');
    const feedback = form.querySelector('#module-check-feedback');
    button.disabled = true;
    button.textContent = 'Checking…';
    feedback.textContent = '';
    try {
      const result = await api('/api/learning/complete', { method: 'POST', body: { moduleId: module.id, choiceId } });
      if (!result.correct) {
        feedback.textContent = `Not quite. ${result.explanation}`;
        form.classList.add('has-feedback');
        button.disabled = false;
        button.textContent = 'Try another answer';
        return;
      }
      state.learning = await api('/api/learning').catch(() => state.learning);
      feedback.textContent = `Correct. ${result.explanation}`;
      form.classList.add('has-feedback', 'is-correct');
      button.disabled = false;
      button.type = 'button';
      button.textContent = 'Continue learning';
      toast(result.duplicate ? 'Knowledge check reviewed.' : 'Knowledge check passed. XP and progress saved.', 'success');
      button.addEventListener('click', async () => {
        closeModal();
        await learnView();
      }, { once: true });
    } catch (error) {
      feedback.textContent = error?.code ? error.code === 'session_expired' ? 'Your login expired. Log in again to save progress.' : 'Progress could not be saved. Please try again.' : 'Progress could not be saved. Please try again.';
      button.disabled = false;
      button.textContent = 'Try again';
    }
  });
}

function viewRoot() {
  return document.getElementById('view');
}

function view(html) {
  const root = viewRoot();
  if (root) root.innerHTML = html;
}
