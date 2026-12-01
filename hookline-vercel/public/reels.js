import { esc, icon } from './core.js';

/* ------------------------------------------------------------------ */
/* Reel lab — animated micro-lessons built by the site itself          */
/* Each reel is a short scene list rendered with CSS animation only.   */
/* Nothing is fetched, nothing plays sound, no video files are used.   */
/* ------------------------------------------------------------------ */

const FAMILY_LABELS = { sender: 'sender', urgency: 'urgency', authority: 'authority', links: 'links', files: 'files', data: 'data' };
const familyName = id => FAMILY_LABELS[id] || id;

const urlArt = (before, hit, after, note) => `
  <div class="reel-url">
    <span class="reel-lock">${icon('lock')}</span>
    <span class="reel-url-text">https://${esc(before)}<mark>${esc(hit)}</mark>${esc(after)}</span>
  </div>
  ${note ? `<div class="reel-note">${esc(note)}</div>` : ''}`;

const senderArt = (name, address, note) => `
  <div class="reel-mail">
    <div class="reel-mail-row"><span>From</span><b>${esc(name)}</b></div>
    <div class="reel-mail-row"><span>Address</span><b class="mono">${esc(address)}</b></div>
    ${note ? `<div class="reel-mail-row reel-row-bad"><span>Look</span><b>${esc(note)}</b></div>` : ''}
  </div>`;

const checklistArt = (items, tone = 'good') => `
  <ul class="reel-check ${tone}">
    ${items.map(item => `<li>${icon(tone === 'bad' ? 'cross' : 'check')}<span>${esc(item)}</span></li>`).join('')}
  </ul>`;

export const REELS = [
  {
    id: 'domain',
    title: 'Read the domain from the right',
    hook: 'Two links that look identical. One of them is not your workspace.',
    seconds: '22 sec',
    families: ['links', 'sender'],
    themes: ['Account and sign-in', 'Documents and collaboration', 'Payments and invoices'],
    scenes: [
      {
        tone: 'bad',
        title: 'It reads like your workspace',
        art: urlArt('acme-works.example.', 'verify-login', '.example/identity/reset', 'You recognise “acme-works”. That is the trick.'),
        caption: 'Attackers put a real name in front of the domain you trust, then own everything after it.'
      },
      {
        tone: 'warn',
        title: 'Find the first single slash',
        art: urlArt('acme-works.example.', 'verify-login.example', '/identity/reset', 'The real domain ends right before the first slash.'),
        caption: 'Everything before the first slash can be a subdomain the attacker controls. Read the domain from the right.'
      },
      {
        tone: 'good',
        title: 'The real destination',
        art: urlArt('', 'acme-works.example', '/identity/signin', 'Owned by Acme Works — the only domain that should ever ask for your password.'),
        caption: 'Bookmarked once, trusted forever. A bookmark cannot be swapped for a lookalike.'
      }
    ]
  },
  {
    id: 'sender',
    title: 'Display names are free',
    hook: '“Microsoft 365 Support” is a line of text anyone can type.',
    seconds: '18 sec',
    families: ['sender', 'authority'],
    themes: ['Account and sign-in', 'IT support', 'Requests for help'],
    scenes: [
      {
        tone: 'bad',
        title: 'A familiar name',
        art: senderArt('Microsoft 365 Support', 'support@micros0ft-verify.example', 'support@ micros0ft-verify'),
        caption: 'The display name is whatever the sender typed. The address is the part the provider actually checks.'
      },
      {
        tone: 'warn',
        title: 'One character is wrong',
        art: senderArt('Microsoft 365 Support', 'support@micros0ft-verify.example', 'zero instead of “o”, plus a domain Microsoft does not own'),
        caption: 'Lookalike letters — 0 for o, rn for m, extra words like “-verify” — pass a quick glance and fail a careful one.'
      },
      {
        tone: 'bad',
        title: 'And the reply goes elsewhere',
        art: senderArt('IT Helpdesk', 'it-helpdesk@acme-works.example', 'Reply-to: it-helpdesk@outlook-secure.example'),
        caption: 'A reply-to on a different domain means your answer is intercepted. Check it before you reply.'
      },
      {
        tone: 'good',
        title: 'The safe habit',
        art: checklistArt(['Compare the domain after the @ with the real service', 'Check reply-to in the full header', 'Never sign in through a message — open the app yourself']),
        caption: 'Names and logos prove nothing. Domains do.'
      }
    ]
  },
  {
    id: 'urgency',
    title: 'The deadline is manufactured',
    hook: 'A clock is there to stop you thinking. Remove it and the message gets weak.',
    seconds: '16 sec',
    families: ['urgency', 'authority'],
    themes: ['Account and sign-in', 'Payments and invoices', 'Delivery and parcels'],
    scenes: [
      {
        tone: 'bad',
        title: '30 minutes to lose everything',
        art: `<div class="reel-count"><span class="reel-count-clock">${icon('clock')}</span><b>29:59</b><span>minutes before your account closes</span></div>
          <div class="reel-inbox"><b>Final notice: verify now</b><span>Failure to act will permanently disable your mailbox.</span></div>`,
        caption: 'Urgency is the most common signal in phishing, because it works on everybody.'
      },
      {
        tone: 'warn',
        title: 'Real deadlines survive a phone call',
        art: `<div class="reel-bubble">“Call me back when you can — the payment run is on Friday.”</div>
          <div class="reel-note">A genuine request is still true ten minutes later.</div>`,
        caption: 'Open the service yourself, or ask the person on a number you already have. If the story collapses, it was bait.'
      },
      {
        tone: 'good',
        title: 'Slow is a skill',
        art: checklistArt(['Notice the countdown or threat', 'Close the message', 'Open the app or call a known number', 'Report it if the check fails']),
        caption: 'You have never once regretted verifying. Attackers rely on the opposite.'
      }
    ]
  },
  {
    id: 'money',
    title: 'Money changes need a second channel',
    hook: 'The most expensive email in the world is a bank-details change.',
    seconds: '20 sec',
    families: ['data', 'authority'],
    themes: ['Finance', 'Money and refunds', 'Payments and invoices', 'HR and payroll'],
    scenes: [
      {
        tone: 'bad',
        title: 'A small, boring update',
        art: `<div class="reel-mail">
            <div class="reel-mail-row"><span>From</span><b>Priya Shah · Finance Director</b></div>
            <div class="reel-mail-row"><span>Subject</span><b>Updated supplier account</b></div>
            <div class="reel-mail-row reel-row-bad"><span>Ask</span><b>“Switch the invoice to this new account. Keep it quiet for now.”</b></div>
          </div>`,
        caption: 'Authority plus secrecy plus a payment change is the classic invoice-fraud recipe.'
      },
      {
        tone: 'warn',
        title: 'Verification is not replying',
        art: `<div class="reel-chat">
            <div class="reel-chat-in">Is this really your new account?</div>
            <div class="reel-chat-out">Yes, go ahead. — sent from the same fake thread</div>
            <div class="reel-note">Replying in the thread reaches the attacker, not Priya.</div>
          </div>`,
        caption: 'Second confirmation means a channel you chose: a saved number, a walk to the desk, the supplier portal.'
      },
      {
        tone: 'good',
        title: 'Two people, one number',
        art: `<div class="reel-stamp">${icon('shield')} Second approver required</div>
          ${checklistArt(['Call the number on file, not the one in the message', 'Confirm the full account and sort code', 'Record who verified it and when'])}`,
        caption: 'Any payment or bank-detail change gets a second, independent confirmation. Every time, no exceptions.'
      }
    ]
  },
  {
    id: 'file',
    title: 'The attachment that is a web page',
    hook: '.html is not an invoice. .docm is not a document you should enable.',
    seconds: '17 sec',
    families: ['files'],
    themes: ['Attachments and files', 'Payments and invoices', 'Account and sign-in'],
    scenes: [
      {
        tone: 'bad',
        title: 'An invoice that opens a login',
        art: `<div class="reel-file"><span class="reel-file-ico">${icon('file')}</span><span class="reel-file-meta"><b>Invoice-8841.html</b><small>14 KB</small></span></div>
          <div class="reel-note">HTML attachments render a web page — usually a fake sign-in form.</div>`,
        caption: 'An invoice is a PDF in a known portal. A downloadable web page is a login page that steals what you type.'
      },
      {
        tone: 'warn',
        title: 'And the macro document',
        art: `<div class="reel-file"><span class="reel-file-ico">${icon('file')}</span><span class="reel-file-meta"><b>Remittance_Aug.docm</b><small>Enable editing to view content</small></span></div>
          <div class="reel-note">.docm and “enable editing/content” are how macros get permission.</div>`,
        caption: 'Macro-enabled documents and password-protected archives are classic malware carriers.'
      },
      {
        tone: 'good',
        title: 'Open it where it lives',
        art: checklistArt(['Unexpected attachment? Do not open it', 'Go to the supplier portal or ask on a known number', 'Report the message — your colleague got it too']),
        caption: 'If a document matters, it will still be there after you verify. Malware only works if you open it.'
      }
    ]
  },
  {
    id: 'mfa',
    title: 'Never approve a login you did not start',
    hook: 'Your password may already be gone. Your “Approve” tap is the last door.',
    seconds: '19 sec',
    families: ['data'],
    themes: ['Account and sign-in', 'IT support'],
    scenes: [
      {
        tone: 'bad',
        title: 'A sign-in you did not make',
        art: `<div class="reel-phone">
            <div class="reel-phone-head">Approve sign-in?</div>
            <div class="reel-phone-body">Chrome · Manila, PH<br><small>Requested 3 seconds ago</small></div>
            <div class="reel-phone-actions"><span class="is-deny">Deny</span><span class="is-approve">Approve</span></div>
          </div>`,
        caption: 'MFA fatigue: an attacker with your password sends prompts until you tap Approve to make it stop.'
      },
      {
        tone: 'warn',
        title: 'Matching numbers exist for a reason',
        art: `<div class="reel-match"><b>42</b><span>shown on the login screen</span><b>42</b><span>shown in the app</span></div>
          <div class="reel-note">No matching number? Do not approve.</div>`,
        caption: 'Number matching makes blind approval useless. If the numbers differ, someone else is signing in.'
      },
      {
        tone: 'good',
        title: 'Deny, then report',
        art: checklistArt(['Tap Deny', 'Change your password from a trusted device', 'Sign out other sessions and tell IT', 'Watch for reset emails and new prompts']),
        caption: 'A prompt you did not start means your password is compromised. Approving it hands over the account.'
      }
    ]
  }
];

export function reelById(id) {
  return REELS.find(reel => reel.id === id) || REELS[0];
}

/* ------------------------------------------------------------------ */
/* Markup                                                              */
/* ------------------------------------------------------------------ */

export function reelStageHtml(reel, index, playing, seen) {
  const scene = reel.scenes[index] || reel.scenes[0];
  return `<div class="reel-stage tone-${scene.tone}" data-scene="${index}">
      <div class="reel-scene">${scene.art}</div>
      <span class="reel-scan" aria-hidden="true"></span>
    </div>
    <div class="reel-caption">
      <span class="reel-step">Scene ${index + 1} of ${reel.scenes.length}</span>
      <b>${esc(scene.title)}</b>
      <p>${esc(scene.caption)}</p>
    </div>
    <div class="reel-controls">
      <button class="icon-btn" type="button" data-reel-prev aria-label="Previous scene">${icon('arrowLeft')}</button>
      <button class="btn btn-ghost btn-sm" type="button" data-reel-toggle>${playing ? 'Pause' : 'Play'}</button>
      <button class="icon-btn" type="button" data-reel-next aria-label="Next scene">${icon('arrowRight')}</button>
      <div class="reel-dots" role="tablist" aria-label="Scenes">
        ${reel.scenes.map((_, dot) => `<button class="reel-dot ${dot === index ? 'is-on' : ''} ${seen ? 'is-seen' : ''}" type="button" data-reel-dot="${dot}" role="tab" aria-selected="${dot === index}" aria-label="Scene ${dot + 1}"></button>`).join('')}
      </div>
    </div>
    <div class="reel-bar" aria-hidden="true"><span style="width:${Math.round(((index + 1) / reel.scenes.length) * 100)}%"></span></div>`;
}

export function reelsSectionHtml({ selected = REELS[0].id, seen = [], recommended = null } = {}) {
  const reel = reelById(selected);
  const seenSet = new Set(seen);
  return `<section class="learn-reels" id="learn-reels">
    <header class="card-head">
      <div>
        <p class="eyebrow">${icon('eye')} Reel lab</p>
        <h2>Animated lessons, made here</h2>
      </div>
      <span class="chip chip-cyan" data-reel-count>${REELS.filter(item => seenSet.has(item.id)).length} of ${REELS.length} watched</span>
    </header>
    <p class="muted">Short scenes that show one trick at a time. Built by the site itself — no external video, no tracking, nothing to install.</p>
    <div class="reel-layout">
      <div class="reel-list" role="tablist" aria-label="Mini lessons">
        ${REELS.map((item, index) => `
          <button class="reel-pick ${item.id === reel.id ? 'is-on' : ''}" type="button" data-reel="${item.id}" role="tab" aria-selected="${item.id === reel.id}">
            <span class="reel-thumb">${seenSet.has(item.id) ? icon('check') : String(index + 1).padStart(2, '0')}</span>
            <span class="reel-pick-copy">
              <b>${esc(item.title)}</b>
              <small>${esc(item.seconds)} · ${esc(item.families.map(familyName).join(' · '))}</small>
            </span>
            ${item.id === recommended ? '<span class="reel-for">For you</span>' : ''}
          </button>`).join('')}
      </div>
      <div class="reel-player" id="reel-player">${reelStageHtml(reel, 0, false, seenSet.has(reel.id))}</div>
    </div>
  </section>`;
}
