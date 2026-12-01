import { esc, qrSvg, initialsOf, icon } from './core.js';

const BRAND_TILES = [
  [/microsoft|m365|office 365/i, 'M', '#0f6cbd', '#ffffff'],
  [/google|gmail/i, 'G', '#ffffff', '#4285f4'],
  [/paypal/i, 'P', '#003087', '#ffffff'],
  [/docusign/i, 'D', '#ffcc00', '#1b1b1b'],
  [/linkedin/i, 'in', '#0a66c2', '#ffffff'],
  [/amazon/i, 'a', '#232f3e', '#ff9900'],
  [/apple|icloud/i, 'A', '#f5f5f7', '#111111'],
  [/netflix/i, 'N', '#e50914', '#ffffff'],
  [/zoom/i, 'Z', '#2d8cff', '#ffffff'],
  [/dropbox/i, 'D', '#0061ff', '#ffffff'],
  [/adobe/i, 'A', '#fa0f00', '#ffffff'],
  [/shopify/i, 'S', '#95bf47', '#16260d'],
  [/stripe/i, 'S', '#635bff', '#ffffff'],
  [/xero/i, 'X', '#13b5ea', '#ffffff'],
  [/hsbc/i, 'H', '#db0011', '#ffffff'],
  [/chase/i, 'C', '#117aca', '#ffffff'],
  [/barclays/i, 'B', '#00aeef', '#ffffff'],
  [/workday/i, 'W', '#0875e1', '#ffffff'],
  [/slack/i, '#', '#611f69', '#ffffff'],
  [/salesforce/i, 'sf', '#00a1e0', '#ffffff'],
  [/dhl/i, 'DHL', '#ffcc00', '#d40511'],
  [/fedex/i, 'FX', '#4d148c', '#ff6600'],
  [/evri|hermes/i, 'E', '#0d9a48', '#ffffff'],
  [/royal mail/i, 'RM', '#da291c', '#ffffff'],
  [/acme works|acme-works/i, 'AW', '#0e7490', '#aef6ff'],
  [/contoso/i, 'C', '#7c3aed', '#ffffff']
];

// Decorative sender tile — mimics the logo/letter avatar an inbox shows.
// Known brands get their colours; anyone else gets initials, like a real mail client.
export function brandMark(name, className = '') {
  const key = String(name || '');
  const known = BRAND_TILES.find(([match]) => match.test(key));
  const [mark, bg, ink] = known
    ? [known[1], known[2], known[3]]
    : [initialsOf(key) || '?', 'linear-gradient(135deg, #14405c, #0a3550)', '#bde9ff'];
  return `<span class="brand-mark ${className}" style="--brand-bg:${bg};--brand-ink:${ink}" aria-hidden="true">${esc(mark)}</span>`;
}

const KIND = {
  sender: { label: 'Sender', icon: 'at' },
  replyto: { label: 'Reply-to', icon: 'reply' },
  subject: { label: 'Subject line', icon: 'subject' },
  p: { label: 'Body text', icon: 'subject' },
  button: { label: 'Button', icon: 'link' },
  link: { label: 'Link', icon: 'link' },
  signature: { label: 'Signature', icon: 'subject' },
  qr: { label: 'QR code', icon: 'qr' },
  attachment: { label: 'Attachment', icon: 'file' }
};

export function partsOf(message) {
  const parts = [{ target: 'sender', kind: 'sender' }];
  if (message.replyTo) parts.push({ target: 'replyto', kind: 'replyto' });
  if (message.subject) parts.push({ target: 'subject', kind: 'subject' });
  message.body.forEach((block, index) => parts.push({ target: `b${index}`, kind: block.type }));
  (message.attachments || []).forEach((file, index) => parts.push({ target: `a${index}`, kind: 'attachment' }));
  return parts;
}

export function partInfo(message, target) {
  const meta = (kind, detail, extra = {}) => ({ kind, label: KIND[kind]?.label || 'Part', icon: KIND[kind]?.icon || 'info', detail, ...extra });
  if (target === 'sender') {
    return meta('sender', message.channel === 'sms' ? `Sender ID “${message.from.name}”` : message.from.address, { excerpt: message.from.name });
  }
  if (target === 'replyto') return meta('replyto', message.replyTo?.address || '');
  if (target === 'subject') return meta('subject', message.subject || '', { excerpt: message.subject || '' });
  const bodyMatch = /^b(\d+)$/.exec(target);
  if (bodyMatch) {
    const block = message.body[Number(bodyMatch[1])];
    if (!block) return meta('p', '');
    if (block.type === 'button') return meta('button', block.url, { excerpt: block.label });
    if (block.type === 'link') return meta('link', block.url, { excerpt: block.text });
    if (block.type === 'qr') return meta('qr', 'QR code — the destination is hidden until you answer', { excerpt: block.caption });
    if (block.type === 'signature') return meta('signature', 'Signature block', { excerpt: block.lines.join(' · ') });
    return meta('p', 'Plain text', { excerpt: block.text });
  }
  const fileMatch = /^a(\d+)$/.exec(target);
  if (fileMatch) {
    const file = (message.attachments || [])[Number(fileMatch[1])];
    return file ? meta('attachment', `${file.name}${file.size ? ` · ${file.size}` : ''}`, { excerpt: file.name }) : meta('attachment', '');
  }
  return meta('p', '');
}

const partClass = (target, view) => {
  const classes = ['part'];
  if (view.selected === target) classes.push('is-selected');
  if (view.flagged?.has(target)) classes.push('is-flagged');
  const mark = view.marks?.[target];
  if (mark === 'found') classes.push('is-found');
  else if (mark === 'missed') classes.push('is-missed');
  else if (mark === 'false') classes.push('is-false');
  if (view.focus === target) classes.push('is-focus');
  return classes.join(' ');
};

const attrs = (target, view, extra = '') => `data-part="${target}" class="${partClass(target, view)}${extra ? ` ${extra}` : ''}"${view.locked ? '' : ' tabindex="0" role="button"'}`;

function annotation(target, view, reveal) {
  if (!view.marks || !reveal) return '';
  const mark = view.marks[target];
  const flag = reveal.flags?.[target];
  if (mark === 'found') return `<span class="part-note note-found">${icon('check')} Flagged${flag ? `: ${esc(flag.label)}` : ''}</span>`;
  if (mark === 'missed') return `<span class="part-note note-missed">${icon('flag')} Missed${flag ? `: ${esc(flag.label)}` : ''}</span>`;
  if (mark === 'false') return `<span class="part-note note-false">${icon('cross')} Not a red flag</span>`;
  return '';
}

function renderBlock(block, index, message, view, reveal) {
  const target = `b${index}`;
  const wrap = (inner, extra = '') => `<div ${attrs(target, view, extra)}>${inner}${annotation(target, view, reveal)}</div>`;
  switch (block.type) {
    case 'button':
      return wrap(`<span class="fake-button">${esc(block.label)}${icon('arrowRight', 'fake-button-ico')}</span><span class="fake-url">${esc(block.url)}</span>`);
    case 'link':
      return wrap(`<span class="fake-link">${esc(block.text)}</span><span class="fake-url">${esc(block.url)}</span>`);
    case 'qr': {
      const url = reveal?.qr?.[target];
      return wrap(`<span class="qr-box">${qrSvg(`${message.channel}:${index}:${block.caption}`)}</span><span class="qr-caption">${esc(block.caption)}</span>${url ? `<span class="fake-url">${esc(url)}</span>` : ''}`, 'part-qr');
    }
    case 'signature':
      return wrap(`<span class="sig-lines">${block.lines.map(line => `<span>${esc(line)}</span>`).join('')}</span>`, 'part-sig');
    default:
      return wrap(`<p>${esc(block.text)}</p>`, 'part-p');
  }
}

export function renderMessage(message, view = {}) {
  const reveal = view.reveal || null;
  const body = message.body.map((block, index) => renderBlock(block, index, message, view, reveal)).join('');
  const files = (message.attachments || []).length
    ? `<div class="mail-files">${message.attachments.map((file, index) => `
        <div ${attrs(`a${index}`, view, "part-file")}>
          <span class="file-ico">${icon('file')}</span>
          <span class="file-meta"><b>${esc(file.name)}</b><small>${esc(file.size || 'attachment')}</small></span>
          ${annotation(`a${index}`, view, reveal)}
        </div>`).join('')}</div>`
    : '';

  if (message.channel === 'sms') {
    const bubbles = message.body.map((block, index) => {
      const target = `b${index}`;
      const inner = block.type === 'link'
        ? `<span class="fake-link">${esc(block.text)}</span><span class="fake-url">${esc(block.url)}</span>`
        : `<p>${esc(block.text)}</p>`;
      return `<div ${attrs(target, view, "sms-bubble")}>${inner}${annotation(target, view, reveal)}</div>`;
    }).join('');
    return `<article class="sms" aria-label="Simulated text message">
      <div class="sms-frame">
        <div class="sms-status"><span>${esc(message.date)}</span><span class="sms-signal">●●●</span></div>
        <div ${attrs('sender', view, "sms-sender")}>
          ${brandMark(message.from.name, 'sms-avatar')}
          <span class="sms-name">${esc(message.from.name)}<small>Simulated sender ID</small></span>
          ${annotation('sender', view, reveal)}
        </div>
        <div class="sms-thread">${bubbles}</div>
        <div class="sms-foot">Nothing in this thread is real and no link opens.</div>
      </div>
    </article>`;
  }

  return `<article class="mail" aria-label="Simulated email">
    <header ${attrs('sender', view, "mail-head")}>
      ${brandMark(message.from.name, 'mail-avatar')}
      <span class="mail-ident">
        <span class="mail-from"><b>${esc(message.from.name)}</b><span class="mail-addr">&lt;${esc(message.from.address)}&gt;</span></span>
        <span class="mail-meta">to ${esc(message.to)} · ${esc(message.date)}</span>
        ${annotation('sender', view, reveal)}
      </span>
      <span class="mail-badge">${icon('mail')} Simulated</span>
    </header>
    ${message.replyTo ? `<div ${attrs('replyto', view, "mail-reply")}>
      <span class="mail-reply-label">${icon('reply')} Reply-to</span>
      <span class="mail-addr">${esc(message.replyTo.address)}</span>
      ${annotation('replyto', view, reveal)}
    </div>` : ''}
    ${message.subject ? `<div ${attrs('subject', view, "mail-subject")}>
      <h2>${esc(message.subject)}</h2>
      ${annotation('subject', view, reveal)}
    </div>` : ''}
    <div class="mail-body">${body}</div>
    ${files}
  </article>`;
}
