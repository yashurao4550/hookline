// Live question factory: assembles realistic emails and texts impersonating well-known
// services. Every address and link stays on a reserved .example domain, so nothing can
// reach a real site, while display names and wording mirror real-world attacks.

const HEX = '0123456789abcdef';
const any = (list, rng) => list[Math.floor(rng() * list.length)];
const pickN = (list, n, rng) => {
  const copy = [...list];
  const out = [];
  while (copy.length && out.length < n) out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  return out;
};
const int = (min, max, rng) => min + Math.floor(rng() * (max - min + 1));
const hex = (rng, n = 6) => Array.from({ length: n }, () => HEX[Math.floor(rng() * 16)]).join('');
const money = rng => {
  const whole = int(42, 4999, rng);
  return `$${whole.toLocaleString('en-US')}.${String(int(1, 99, rng)).padStart(2, '0')}`;
};
const ref = (prefix, rng) => `${prefix}-${int(10000, 99999, rng)}`;
const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const hours = ['9:00 AM', '10:30 AM', '11:15 AM', '1:45 PM', '3:30 PM', '4:50 PM'];

const BRANDS = [
  { key: 'microsoft', name: 'Microsoft 365', traps: ['micros0ft-verify', 'microsoft-account-check', 'm365-signin-support'], theme: 'Account and sign-in' },
  { key: 'google', name: 'Google Workspace', traps: ['g00gle-security', 'google-workspace-check', 'accounts-g00gle'], theme: 'Account and sign-in' },
  { key: 'paypal', name: 'PayPal', traps: ['paypa1-resolution', 'paypal-payment-review', 'service-paypa1'], theme: 'Payments and invoices' },
  { key: 'docusign', name: 'DocuSign', traps: ['d0cusign-envelope', 'docusign-document-view', 'esign-docusign'], theme: 'Documents and collaboration' },
  { key: 'linkedin', name: 'LinkedIn', traps: ['1inkedin-message', 'linkedin-inbox-alert', 'linkedin-jobs-team'], theme: 'Social media' },
  { key: 'amazon', name: 'Amazon', traps: ['amaz0n-order', 'amazon-delivery-help', 'amazon-prime-check'], theme: 'Delivery and parcels' },
  { key: 'apple', name: 'Apple', traps: ['app1e-id-check', 'apple-support-billing', 'appleid-verify'], theme: 'Account and sign-in' },
  { key: 'netflix', name: 'Netflix', traps: ['netfl1x-billing', 'netflix-payment-center', 'netflix-account-help'], theme: 'Payments and invoices' },
  { key: 'zoom', name: 'Zoom', traps: ['zo0m-meeting', 'zoom-invite-link', 'zoom-cloud-record'], theme: 'Meetings' },
  { key: 'dropbox', name: 'Dropbox', traps: ['dr0pbox-share', 'dropbox-file-review', 'dropbox-storage'], theme: 'Documents and collaboration' },
  { key: 'adobe', name: 'Adobe', traps: ['ad0be-billing', 'adobe-creative-review', 'adobe-licence-check'], theme: 'Payments and invoices' },
  { key: 'shopify', name: 'Shopify', traps: ['shop1fy-payout', 'shopify-store-review', 'shopify-admin-alert'], theme: 'Finance' },
  { key: 'stripe', name: 'Stripe', traps: ['str1pe-payout', 'stripe-dispute-review', 'stripe-verify'], theme: 'Finance' },
  { key: 'xero', name: 'Xero', traps: ['xer0-invoice', 'xero-bill-review', 'xero-accounting'], theme: 'Finance' },
  { key: 'hsbc', name: 'HSBC', traps: ['hsbc-secure-alert', 'hsbc-online-check', 'hsbc-payment-review'], theme: 'Money and refunds' },
  { key: 'chase', name: 'Chase', traps: ['chase-alerts-help', 'chase-card-review', 'chase-secure-check'], theme: 'Money and refunds' },
  { key: 'barclays', name: 'Barclays', traps: ['barclays-secure', 'barclays-payment-help', 'barclays-app-check'], theme: 'Money and refunds' },
  { key: 'workday', name: 'Workday', traps: ['workday-hr-portal', 'workday-benefits-check', 'workday-payroll'], theme: 'HR and payroll' },
  { key: 'slack', name: 'Slack', traps: ['slack-workspace-check', 'slack-invite-review', 'slack-admin-alert'], theme: 'Internal communication' },
  { key: 'salesforce', name: 'Salesforce', traps: ['salesforce-login-check', 'salesforce-record-review', 'salesforce-support'], theme: 'Account and sign-in' }
];

const CARRIERS = [
  { key: 'dhl', name: 'DHL Express', traps: ['dhl-redelivery-portal', 'dhl-customs-fee', 'dhl-parcel-help'] },
  { key: 'fedex', name: 'FedEx', traps: ['fedex-delivery-review', 'fedex-tracking-centre', 'fedex-parcel-fee'] },
  { key: 'evri', name: 'Evri', traps: ['evri-reschedule', 'evri-parcel-support', 'evri-delivery-fee'] },
  { key: 'royalmail', name: 'Royal Mail', traps: ['royalmail-redelivery', 'royalmail-customs', 'royalmail-parcel-review'] }
];

const BANKS = BRANDS.filter(brand => brand.theme === 'Money and refunds');
const PEOPLE = [
  'Priya Raman', 'Daniel Osei', 'Hannah Weiss', 'Marcus Bell', 'Rachel Kim', 'Aisha Rahman',
  'Tomás Silva', 'Elena Petrova', 'Samuel Adeyemi', 'Mina Takahashi', 'Oliver Grant', 'Fatima Noor'
];
const COLLEAGUES = ['Nadia Haddad', 'Ben Carter', 'Iris Vos', 'Kwame Mensah', 'Julia Novak', 'Ravi Iyer'];
const CITIES = ['Lagos', 'Manila', 'São Paulo', 'Warsaw', 'Hanoi', 'Bogotá', 'Casablanca', 'Tbilisi', 'Almaty', 'Tunis'];
const FILES = ['Q4-budget.xlsx', 'Board-pack.pdf', 'Contract-final.docx', 'Salary-review.xlsx', 'Forecast-v3.xlsx', 'Merger-draft.pdf'];
const VENDORS = [
  { name: 'Northwind Supply', domain: 'northwind-supply.example' },
  { name: 'Bluepine Logistics', domain: 'bluepine-logistics.example' },
  { name: 'Kestrel Components', domain: 'kestrel-components.example' }
];
const COMPANY = { mail: 'acme-works.example', identity: 'identity.acme-works.example', intranet: 'intranet.acme-works.example', hr: 'hr.acme-works.example', it: 'it.acme-works.example' };

const person = rng => any(PEOPLE, rng);
const colleague = rng => any(COLLEAGUES, rng);

const senderFlag = (label, explain, verify) => ({ label, family: 'sender', explain, verify });
const urgencyFlag = (label, explain, verify) => ({ label, family: 'urgency', explain, verify });
const linksFlag = (label, explain, verify) => ({ label, family: 'links', explain, verify });
const filesFlag = (label, explain, verify) => ({ label, family: 'files', explain, verify });
const dataFlag = (label, explain, verify) => ({ label, family: 'data', explain, verify });
const authorityFlag = (label, explain, verify) => ({ label, family: 'authority', explain, verify });

const VERIFY_SENDER = 'Compare the domain letter for letter with the one you use when you open the service yourself.';
const VERIFY_PAUSE = 'Open the service from your own bookmark or app and check whether anything is really waiting.';
const VERIFY_LINK = 'Do not use the link. Start from the app or bookmark you already trust.';

const base = (slug, difficulty, theme, context) => ({ slug, difficulty, theme, risk: 'phish', channel: 'email', context });

/* ------------------------------------------------------------------ */
/* Phishing scenarios                                                  */
/* ------------------------------------------------------------------ */

function signin(brand, rng) {
  const trap = any(brand.traps, rng);
  const city = any(CITIES, rng);
  const device = any(['a Windows laptop', 'an Android phone', 'a Mac in Istanbul', 'an iPhone in Cairo'], rng);
  return {
    ...base('signin', 3, 'Account and sign-in', `You did not start a sign-in, and you normally reach ${brand.name} through the company dashboard.`),
    title: `Unusual sign-in blocked for your ${brand.name} account`,
    from: {
      name: `${brand.name} account team`,
      address: `security@${trap}.example`,
      flag: senderFlag('Look-alike security domain', `The display name is convincing, but ${trap}.example is not the address ${brand.name} uses for alerts.`, VERIFY_SENDER)
    },
    subject: { text: `Unusual sign-in blocked for your ${brand.name} account` },
    body: [
      { type: 'p', text: 'Hello,' },
      { type: 'p', text: `We blocked a sign-in to your ${brand.name} account from ${device} in ${city}.` },
      {
        type: 'p',
        text: `If this was not you, confirm your identity within 12 hours or your account will be restricted.`,
        flag: urgencyFlag('12-hour deadline', 'A short deadline and the threat of restriction are there to stop you checking through a trusted route.', VERIFY_PAUSE)
      },
      {
        type: 'button',
        label: 'Review sign-in',
        url: `https://${trap}.example/signin?ref=${ref('MS', rng)}`,
        flag: linksFlag('Button leads off the service', `The button opens ${trap}.example, not ${brand.name}. Any password typed there is captured.`, VERIFY_LINK)
      },
      { type: 'p', text: `Security reference ${ref('SEC', rng)} · ${brand.name}` },
      { type: 'signature', lines: [`${brand.name} Security`, 'This mailbox is not monitored.'] }
    ],
    hint: 'You know how you normally reach this service. Does the sender address match that, and where does the button really go?',
    lesson: 'A blocked-sign-in alert is the most common phishing disguise. Open the service yourself and check the account activity there; the email is never the source of truth.'
  };
}

function billing(brand, rng) {
  const trap = any(brand.traps, rng);
  const amount = money(rng);
  const plan = any(['Business plan', 'Professional subscription', 'Monthly licence', 'Team plan'], rng);
  return {
    ...base('billing', 2, 'Payments and invoices', `Your card on file was renewed recently and the last payment succeeded.`),
    title: `${brand.name} payment declined`,
    from: {
      name: `${brand.name} Billing`,
      address: `billing@${trap}.example`,
      flag: senderFlag('Billing mailbox on a look-alike domain', `Everything reads like ${brand.name}, but the domain is not the one that sends your receipts.`, VERIFY_SENDER)
    },
    subject: { text: `Action needed: payment declined for your ${plan}` },
    body: [
      { type: 'p', text: 'Hello,' },
      { type: 'p', text: `We could not charge ${amount} for your ${plan}. Your services will be paused after the next retry.` },
      {
        type: 'p',
        text: `Update your payment method today to avoid losing access.`,
        flag: urgencyFlag('Same-day payment pressure', 'A same-day retry threat is designed to make a payment page feel routine.', VERIFY_PAUSE)
      },
      {
        type: 'button',
        label: 'Update payment method',
        url: `https://${trap}.example/billing?acct=${ref('BL', rng)}`,
        flag: linksFlag('Payment form outside the service', 'The card form is hosted on the look-alike domain, so the details would go to the attacker, not the real billing system.', VERIFY_LINK)
      },
      { type: 'p', text: `Invoice reference ${ref('INV', rng)}` },
      { type: 'signature', lines: [`${brand.name} Accounts`, 'Automated billing notification.'] }
    ],
    hint: 'Real billing messages rarely need your card details again. Compare the domain with your last receipt.',
    lesson: 'Billing lures work because payments are routine. Check the domain and pay only inside the service you opened yourself.'
  };
}

function sharedDoc(brand, rng) {
  const trap = any(brand.traps, rng);
  const who = colleague(rng);
  const file = any(FILES, rng);
  return {
    ...base('shared-doc', 3, 'Documents and collaboration', `You are not working on a document with ${who} right now.`),
    title: `${who} shared “${file}” with you`,
    from: {
      name: `${who} via ${brand.name}`,
      address: `share-notification@${trap}.example`,
      flag: senderFlag('A colleague’s name on an outside domain', `${brand.name} share notices do not come from ${trap}.example. The name is only the display name, and anyone can type it.`, 'Search your conversations with this colleague, then open the file from the shared drive itself.')
    },
    subject: { text: `${who} shared “${file}” with you` },
    body: [
      { type: 'p', text: 'Hello,' },
      { type: 'p', text: `${who} shared a document with you and left a comment: “Can you check the numbers before the review?”` },
      {
        type: 'button',
        label: 'View document',
        url: `https://${trap}.example/view/${hex(rng, 10)}`,
        flag: linksFlag('Document link opens a sign-in page', 'The “view document” button asks you to sign in with your work account on a domain that is not the collaboration suite.', 'Ask the colleague in chat whether they shared anything, then open it from the drive app.')
      },
      { type: 'p', text: `Shared with you · ${brand.name}` },
      { type: 'signature', lines: [`${brand.name}`, 'You are receiving this because a document was shared.'] }
    ],
    hint: 'Would a real share notice use a different domain? Check with the person on a channel you already trust.',
    lesson: 'Shared-document notices exploit a familiar name and a routine action. Confirm with the person, then open the document from the app.'
  };
}

function payrollChange(brand, rng) {
  const trap = any(brand.traps, rng);
  const name = person(rng);
  return {
    ...base('payroll', 3, 'HR and payroll', `You have not changed anything in ${brand.name} this month.`),
    title: `Payroll record needs confirmation`,
    from: {
      name: `${brand.name} Payroll`,
      address: `payroll@${trap}.example`,
      flag: senderFlag('Payroll notice from an outside domain', `A payroll change notice from ${trap}.example is not part of your company payroll system.`, 'Open the payroll app you use every month and check your record there.')
    },
    replyTo: {
      address: `support@${trap}.example`,
      flag: senderFlag('Replies leave the payroll system', 'Replying reaches an outside mailbox that has nothing to do with your employer.' , 'Check the reply address before you answer any payroll message.')
    },
    subject: { text: `Your bank details could not be verified — ${name}` },
    body: [
      { type: 'p', text: 'Hello,' },
      { type: 'p', text: 'Our records show your salary account details could not be verified for this month’s run.' },
      {
        type: 'p',
        text: 'To make sure you are paid on time, confirm your bank details before payroll closes on Friday.',
        flag: urgencyFlag('Payroll deadline pressure', 'Missing payroll is frightening, which is exactly why this request asks you to act without checking.', 'Contact the payroll team through the number in the staff directory.')
      },
      {
        type: 'button',
        label: 'Confirm bank details',
        url: `https://${trap}.example/payroll/confirm`,
        flag: dataFlag('Bank details requested by message', 'Payroll changes are made inside the HR system after identity checks. A form in an email is how salaries get redirected.', 'Change bank details only inside the HR system, never from a link.')
      },
      { type: 'signature', lines: [`${brand.name} Payroll`, 'Reference ' + ref('PR', rng)] }
    ],
    hint: 'Who would really ask for bank details in an email, and how would you normally confirm a payroll change?',
    lesson: 'Payroll-diversion fraud redirects salaries through urgency. Bank-detail changes belong inside the verified HR system.'
  };
}

function parcel(carrier, rng) {
  const trap = any(carrier.traps, rng);
  const fee = any(['£1.45', '£2.20', '€1.90', '$2.75'], rng);
  return {
    ...base('parcel', 2, 'Delivery and parcels', 'You are expecting a parcel, but the carrier app shows it in transit.'),
    title: 'Parcel held at the depot',
    channel: 'sms',
    from: { name: carrier.name, address: carrier.name },
    subject: null,
    body: [
      { type: 'p', text: `${carrier.name}: parcel ${ref('PK', rng)} is held at the local depot because a small fee was not paid.` },
      {
        type: 'link',
        text: `Pay ${fee} and reschedule`,
        url: `https://${trap}.example/pay/${hex(rng, 8)}`,
        flag: linksFlag('Fee link goes to a copycat site', `The link opens ${trap}.example, which only imitates ${carrier.name}. The real app is the place to check a fee.`, 'Open the carrier app you installed and track the parcel there.')
      },
      {
        type: 'p',
        text: 'Unpaid parcels are returned to the sender after 48 hours.',
        flag: urgencyFlag('Return deadline', 'A 48-hour return deadline removes the time you need to compare with the real app.', 'A genuine hold also appears in the app, with the same parcel reference.')
      }
    ],
    hint: 'Small fees are chosen to feel harmless. Who is really asking, and where does the link go?',
    lesson: 'Delivery-fee texts work on tiny amounts. The carrier app you installed yourself is the only reliable place to pay or reschedule.'
  };
}

function voicemail(brand, rng) {
  const trap = any(brand.traps, rng);
  const caller = person(rng);
  return {
    ...base('voicemail', 2, 'Attachments and files', `You have no missed calls on your phone, and ${brand.name} voicemail is not used at your company.`),
    title: 'New voicemail from an unknown number',
    from: {
      name: `${brand.name} Voicemail`,
      address: `voicemail@${trap}.example`,
      flag: senderFlag('Voicemail notice from a look-alike domain', 'The notification imitates the service, but the address belongs to a look-alike domain.', VERIFY_SENDER)
    },
    subject: { text: `Voicemail from ${caller} · 0:47` },
    body: [
      { type: 'p', text: 'You have a new voicemail from an unknown caller.' },
      { type: 'p', text: `Caller: ${caller}` },
      { type: 'p', text: 'Open the attached file to listen. Voicemails are deleted after 7 days.' },
      { type: 'signature', lines: [`${brand.name} Voicemail`, 'Message notification only.'] }
    ],
    attachments: [{
      name: `Voicemail-${ref('VM', rng)}.html`,
      size: '18 KB',
      flag: filesFlag('Voicemail that is an HTML file', 'Audio does not arrive as .html. This file opens a page that asks for your work password.', 'Listen to voicemail in the phone system, and never open .html attachments.')
    }],
    hint: 'What format does a real voicemail arrive in, and would the notice really come from a different domain?',
    lesson: 'HTML attachments are web pages in disguise, often fake sign-in forms. Voicemail stays inside the phone system.'
  };
}

function qrInvoice(brand, rng) {
  const trap = any(brand.traps, rng);
  return {
    ...base('qr-invoice', 3, 'Payments and invoices', `Your finance team pays this supplier by bank transfer, not by scanning codes.`),
    title: 'Invoice ready for payment',
    from: {
      name: `${brand.name} Invoicing`,
      address: `invoices@${trap}.example`,
      flag: senderFlag('Invoicing mailbox you have never used', `This is not the invoicing address in your supplier records. A look-alike domain is enough to change where money goes.`, 'Compare with the supplier’s address in your finance system.')
    },
    subject: { text: `Invoice ${ref('SO', rng)} due today` },
    body: [
      { type: 'p', text: 'Dear accounts team,' },
      { type: 'p', text: `Invoice ${ref('SO', rng)} for ${money(rng)} is due today. Scan the code below for payment details.` },
      {
        type: 'qr',
        caption: 'Scan to pay this invoice',
        url: `https://${trap}.example/pay/${hex(rng, 8)}`,
        flag: linksFlag('QR code with a hidden destination', 'The code can point anywhere; this one opens a payment page on the look-alike domain.', 'Never scan payment codes from email. Use the bank details already recorded in finance.')
      },
      {
        type: 'p',
        text: 'Payment must arrive today to keep the account in good standing.',
        flag: urgencyFlag('Due-today pressure', 'A same-day deadline discourages checking the bank details against your records.', 'Verify the invoice against the purchase order before paying anything.')
      },
      { type: 'signature', lines: [`${brand.name} Accounts Receivable`, 'Payment reference on request.'] }
    ],
    hint: 'A code inside an email hides where it goes. What do your payment records say the account should be?',
    lesson: 'QR codes are unreadable links. Invoices and bank details must be checked against records you already hold.'
  };
}

function giftCards(rng) {
  const trap = rng() < 0.5 ? 'acme-works-mail.example' : 'northwind-group-mail.example';
  const boss = person(rng);
  const role = any(['Head of Operations', 'Finance Director', 'Managing Director', 'Regional Manager'], rng);
  const store = any(['Aurora Gifts', 'Beacon Cards', 'Meridian Vouchers'], rng);
  return {
    ...base('gift', 2, 'Requests for help', `Your manager normally messages you on chat and has never asked for this.`),
    title: 'Urgent favour before the client visit',
    from: {
      name: boss,
      address: `office.assistant@${trap}`,
      flag: senderFlag('Borrowed name, shared mailbox', `Anyone can set a display name to ${boss}. The address is a mailbox that is not the one your manager uses.`, 'Call the person on the number you already have.')
    },
    subject: { text: 'Quick favour — need this done before 3' },
    body: [
      { type: 'p', text: 'Hi, I’m stuck in a meeting and can’t talk.' },
      { type: 'p', text: `We need ${int(4, 6, rng)} ${store} cards for the client visit at 3. Could you pick them up and send me the codes? I’ll approve the expense afterwards.` },
      {
        type: 'p',
        text: 'Please keep this quiet until the visit is confirmed.',
        flag: authorityFlag('Secrecy from a senior colleague', 'Secrecy isolates you from a colleague who would instantly recognise the request as odd.', 'Urgent requests from leadership are verified by a call to a known number.')
      },
      {
        type: 'p',
        text: 'Just reply here with the card codes so I can hand them over.',
        flag: dataFlag('Codes that work like cash', 'Gift-card codes can be redeemed instantly by whoever receives them, and are almost never recoverable.', 'Never send voucher codes by email or chat.')
      },
      { type: 'signature', lines: [boss, role] }
    ],
    hint: 'A manager in a hurry, a secret, and a request for codes that work like cash. What would your normal approval process be?',
    lesson: 'Gift-card scams borrow authority and urgency. Codes are money; verify the person by phone before anything is bought.'
  };
}

function mfaPrompt(brand, rng) {
  const trap = any(brand.traps, rng);
  const city = any(CITIES, rng);
  return {
    ...base('mfa', 3, 'Account and sign-in', 'You are not signing in anywhere at the moment.'),
    title: 'Sign-in request needs your approval',
    from: {
      name: `${brand.name} Security`,
      address: `no-reply@${trap}.example`,
      flag: senderFlag('Approval prompt from a look-alike domain', `A genuine approval request appears in the ${brand.name} app or notification, not as an email link.`, VERIFY_SENDER)
    },
    subject: { text: 'Approve the sign-in request you started' },
    body: [
      { type: 'p', text: 'We received a sign-in request from ' + city + '.' },
      { type: 'p', text: 'If this was you, approve the request to continue. If not, deny it and secure your account.' },
      {
        type: 'button',
        label: 'Approve sign-in',
        url: `https://${trap}.example/approve?req=${ref('MF', rng)}`,
        flag: dataFlag('Approving a login you did not start', 'Approving here would let someone else into the account. Prompts are approved only inside the real app.', 'Only approve a sign-in you started yourself.')
      },
      {
        type: 'p',
        text: 'The request expires in 15 minutes.',
        flag: urgencyFlag('Short expiry window', 'A 15-minute window gives you no time to ask anyone whether the request is real.', VERIFY_PAUSE)
      },
      { type: 'signature', lines: [`${brand.name} Identity`, 'Security notification.'] }
    ],
    hint: 'Where do real approval prompts appear? If you did not start a sign-in, what is the safe action?',
    lesson: 'MFA fatigue works by making approval feel routine. Never approve a sign-in you did not start, and never approve one from an email link.'
  };
}

function storage(brand, rng) {
  const trap = any(brand.traps, rng);
  const percent = int(96, 99, rng);
  return {
    ...base('storage', 2, 'IT support', 'Your mailbox was upgraded last month and has plenty of room.'),
    title: 'Mailbox almost full',
    from: {
      name: `${brand.name} Storage`,
      address: `admin@${trap}.example`,
      flag: senderFlag('Storage notice from an unknown domain', `A quota notice would come from your own IT service, not from ${trap}.example.`, 'Check your storage inside the service itself.')
    },
    subject: { text: `Mailbox ${percent}% full — incoming mail will bounce` },
    body: [
      { type: 'p', text: `Your mailbox is ${percent}% full. New messages will start bouncing within 24 hours.` },
      {
        type: 'button',
        label: 'Expand my mailbox',
        url: `https://${trap}.example/storage/upgrade`,
        flag: linksFlag('Quota upgrade behind a sign-in form', 'The “upgrade” asks for your password on a domain that does not belong to your provider.', VERIFY_LINK)
      },
      {
        type: 'p',
        text: 'Storage is expanded at no cost for verified accounts.',
        flag: urgencyFlag('Bounce warning', 'Fear of missing mail pushes you to sign in without checking the sender.', VERIFY_PAUSE)
      },
      { type: 'signature', lines: [`${brand.name} Storage`, 'Automatic capacity notice.'] }
    ],
    hint: 'Would your provider really send a capacity notice from a domain you have never seen?',
    lesson: 'Storage warnings are a common credential lure. Check quota inside the service, where the real number is shown.'
  };
}

function recruiter(brand, rng) {
  const trap = any(brand.traps, rng);
  const role = any(['Senior Data Analyst', 'Finance Business Partner', 'Product Manager', 'Security Engineer'], rng);
  const salary = `$${int(90, 160, rng)}k`;
  return {
    ...base('recruiter', 2, 'Recruitment', 'You applied for nothing recently, and this does not come from the company’s careers domain.'),
    title: `Interview invitation — ${role}`,
    from: {
      name: `${brand.name} Talent`,
      address: `careers@${trap}.example`,
      flag: senderFlag('Careers mail from a look-alike domain', `A real interview invitation would come from the company’s careers domain, not ${trap}.example.`, VERIFY_SENDER)
    },
    subject: { text: `Interview invitation: ${role} (${salary})` },
    body: [
      { type: 'p', text: 'Dear candidate,' },
      { type: 'p', text: `Your profile was shortlisted for ${role} at ${brand.name}. Attached is the interview pack, including the video-call details.` },
      {
        type: 'p',
        text: 'Please confirm within 24 hours or the slot will be offered to another candidate.',
        flag: urgencyFlag('Slot offered to someone else', 'A disappearing opportunity stops you checking whether the invitation is genuine.', 'Look the vacancy up on the company’s own careers site.')
      },
      { type: 'signature', lines: ['Talent Acquisition', brand.name] }
    ],
    attachments: [{
      name: 'Interview-Pack.zip',
      size: '3.1 MB',
      flag: filesFlag('Interview pack as a ZIP', 'Documents are sent as PDFs. A ZIP hides an executable or a script that runs when opened.', 'Accept files only from a careers portal you reached yourself.')
    }],
    hint: 'Where would a real interview invitation live, and would it arrive as an archive?',
    lesson: 'Job-offer lures target ambition. Verify the vacancy on the official careers site and never open archives from recruiters.'
  };
}

function refund(brand, rng) {
  const trap = any(brand.traps, rng);
  const amount = money(rng);
  return {
    ...base('refund', 2, 'Money and refunds', 'You have not filed anything that would produce a refund.'),
    title: 'Refund waiting for your confirmation',
    from: {
      name: `${brand.name} Refunds`,
      address: `refunds@${trap}.example`,
      flag: senderFlag('Refund desk on a look-alike domain', `The refund is addressed to you by name, but the domain is not the one connected to your account.`, VERIFY_SENDER)
    },
    subject: { text: `Your refund of ${amount} is waiting` },
    body: [
      { type: 'p', text: 'Good news — a refund has been approved in your name.' },
      { type: 'p', text: `Amount: ${amount}. To release it, confirm the card and account used for the original payment.` },
      {
        type: 'button',
        label: 'Claim refund',
        url: `https://${trap}.example/refund?s=${hex(rng, 9)}`,
        flag: dataFlag('Refund asks for card and account details', 'A genuine refund goes back to the original payment method. Asking you to re-enter details is how cards get stolen.', 'Check refunds inside the service; no card details are needed.')
      },
      {
        type: 'p',
        text: 'Unclaimed refunds expire in 48 hours.',
        flag: urgencyFlag('Expiry on free money', 'The deadline exists to prevent you from checking with the real service.', VERIFY_PAUSE)
      },
      { type: 'signature', lines: [`${brand.name} Customer Care`, 'Refund reference ' + ref('RF', rng)] }
    ],
    hint: 'Money coming to you still needs a reason. Would a real refund ask for card details again?',
    lesson: 'Refund scams invert the usual lure: they offer money instead of demanding it. Refunds never require card details over a link.'
  };
}

/* ------------------------------------------------------------------ */
/* Legitimate messages that still require careful reading              */
/* ------------------------------------------------------------------ */

const safe = (slug, difficulty, theme, context, extra) => ({
  slug, difficulty, theme, risk: 'safe', channel: 'email', context,
  ...extra
});

function meetingSafe(rng) {
  const who = colleague(rng);
  const day = any(days, rng);
  const time = any(hours, rng);
  return safe('meeting-safe', 2, 'Meetings', `You have a standing catch-up with ${who}, and this is how they usually write.`, {
    title: `${who} moved your catch-up`,
    from: { name: who, address: `${who.toLowerCase().replace(/[^a-z]+/g, '.')}@${COMPANY.mail}` },
    subject: { text: `Moved our 1:1 to ${day} ${time}?` },
    body: [
      { type: 'p', text: 'Hi — Finance pulled the budget review forward, so I moved us.' },
      { type: 'p', text: `New slot is ${day} at ${time}. Same meeting room. The agenda is in the shared notes; nothing else changes.` },
      { type: 'p', text: 'No action needed, the calendar invite is already updated.' },
      { type: 'signature', lines: [who, 'Operations'] }
    ],
    verified: [
      { label: 'Sender on the company domain', detail: 'The address is an internal mailbox that matches the person you already work with.' },
      { label: 'No request attached', detail: 'The message changes a meeting and asks for nothing, which is why it can wait for confirmation.' },
      { label: 'Consistent with the calendar', detail: 'The event appears in your calendar with the same new time.' }
    ],
    hint: 'A reschedule can be legitimate. Check the domain, and confirm anything that matters in the calendar.',
    lesson: 'Legitimate messages can still mention money or deadlines. Judge the sender and the ask, not the topic alone.'
  });
}

function itMaintenanceSafe(rng) {
  const day = any(days, rng);
  const window = `${int(9, 11, rng)}:00 PM–${int(11, 12, rng)}:30 PM`;
  return safe('it-safe', 2, 'IT support', 'Your IT team announced this maintenance on the intranet last week.', {
    title: `Planned maintenance ${day} evening`,
    from: { name: 'IT Service Desk', address: `service.desk@${COMPANY.it}` },
    subject: { text: `Planned maintenance ${day}, ${window}` },
    body: [
      { type: 'p', text: 'Hello everyone,' },
      { type: 'p', text: `The finance systems will be unavailable ${day} between ${window}.` },
      { type: 'p', text: 'No action is required. Drafts save automatically. If you are working late, expect a sign-in prompt when the systems return.', flag: undefined },
      { type: 'signature', lines: ['IT Service Desk', 'Internal announcement'] }
    ],
    verified: [
      { label: 'Internal IT address', detail: 'The sender domain is the same internal IT domain used for the intranet announcement.' },
      { label: 'No link or attachment', detail: 'The notice asks for nothing and carries no file, so there is no trap to step into.' },
      { label: 'Matches an announced change', detail: 'The same maintenance window is listed on the intranet calendar.' }
    ],
    hint: 'Maintenance notices can legitimately mention sign-ins. Verify the sender domain rather than the topic.',
    lesson: 'Not every message mentioning a sign-in is phishing. The domain and the ask decide, not the vocabulary.'
  });
}

function supplierSafe(rng) {
  const vendor = any(VENDORS, rng);
  const amount = money(rng);
  return safe('supplier-safe', 2, 'Finance', `You pay ${vendor.name} monthly and their invoices always arrive as a PDF from this address.`, {
    title: `Statement from ${vendor.name}`,
    from: { name: `${vendor.name} Accounts`, address: `billing@${vendor.domain}` },
    subject: { text: `Statement for account ${ref('AC', rng)}` },
    body: [
      { type: 'p', text: 'Dear accounts team,' },
      { type: 'p', text: `Attached is this month’s statement, totalling ${amount}. It matches purchase order ${ref('PO', rng)}.` },
      { type: 'p', text: 'Payment will be taken on the usual terms. Let us know if anything looks different from your records.' },
      { type: 'signature', lines: [`${vendor.name} Accounts Receivable`, 'Questions: use the number on your contract.'] }
    ],
    attachments: [{ name: `Statement-${ref('ST', rng)}.pdf`, size: '412 KB' }],
    verified: [
      { label: 'Known supplier domain', detail: 'The address matches the supplier contact stored in your finance system.' },
      { label: 'Expected file type', detail: 'A PDF statement is what this supplier sends every month.' },
      { label: 'No change of bank details', detail: 'It contains no request to change payment instructions.' }
    ],
    hint: 'An invoice with an attachment can be legitimate. Does the sender match your records and the file type match their habit?',
    lesson: 'Verify invoices against supplier records and expected file types. Legitimate documents still deserve a careful look.'
  });
}

function benefitsSafe(rng) {
  return safe('benefits-safe', 2, 'HR and payroll', 'Open enrolment is running this month and the intranet shows the same dates.', {
    title: 'Open enrolment closes next Friday',
    from: { name: 'People Team', address: `benefits@${COMPANY.hr}` },
    subject: { text: 'Open enrolment closes next Friday' },
    body: [
      { type: 'p', text: 'Hello,' },
      { type: 'p', text: 'This is a reminder that benefits enrolment closes next Friday.' },
      { type: 'p', text: `Make changes on the intranet benefits page. Sign in there — do not follow links from email for this.`, flag: undefined },
      { type: 'signature', lines: ['People Team', 'Internal reminder'] }
    ],
    verified: [
      { label: 'Internal HR domain', detail: 'The message comes from the HR domain used for all People Team mail.' },
      { label: 'Points to the intranet', detail: 'It tells you to use the intranet rather than a link, which is the opposite of a phishing habit.' },
      { label: 'Dates match the intranet', detail: 'The close date is the same one published on the benefits page.' }
    ],
    hint: 'HR reminders are expected this month. Check the domain and whether the route is the usual one.',
    lesson: 'Legitimate HR mail directs you to the intranet. Phishing wants you to use its own link.'
  });
}

function resetSafe(rng) {
  const code = String(int(100000, 999999, rng));
  return safe('reset-safe', 1, 'Account and sign-in', 'You just asked the identity system for a password reset.', {
    title: 'Password reset requested',
    from: { name: 'Identity Service', address: `no-reply@${COMPANY.identity}` },
    subject: { text: 'Your password reset code' },
    body: [
      { type: 'p', text: 'We received a request to reset your company password.' },
      { type: 'p', text: `Your verification code is ${code}. It expires in 15 minutes.` },
      { type: 'p', text: 'If you did not request this, ignore the message and tell the service desk.' },
      { type: 'signature', lines: ['Identity Service', 'Internal system message'] }
    ],
    verified: [
      { label: 'You started the reset', detail: 'The message only arrived because you requested a reset moments earlier.' },
      { label: 'Internal identity domain', detail: 'The sender is the internal identity service, not an outside look-alike.' },
      { label: 'Code is all it asks for', detail: 'You are never asked to send the code to anyone, only to type it yourself.' }
    ],
    hint: 'A code in an email is normal if you asked for it. Does the domain match, and does anyone ask you to forward it?',
    lesson: 'Security codes are legitimate when you requested them and nobody asks you to share them. Forwarding a code is always wrong.'
  });
}

const PHISH_BUILDERS = [signin, billing, sharedDoc, payrollChange, voicemail, qrInvoice, giftCards, mfaPrompt, storage, recruiter, refund];
const SAFE_BUILDERS = [meetingSafe, itMaintenanceSafe, supplierSafe, benefitsSafe, resetSafe];

export function generateQuestions({ rng, count = 24 } = {}) {
  const out = [];
  const signatures = new Set();
  let guard = 0;
  while (out.length < count && guard < count * 8) {
    guard += 1;
    const wantSafe = rng() < 0.24;
    let question;
    if (wantSafe) {
      question = any(SAFE_BUILDERS, rng)(rng);
    } else {
      const builder = any(PHISH_BUILDERS, rng);
      if (builder === parcel) {
        question = parcel(any(CARRIERS, rng), rng);
      } else if (builder === giftCards) {
        question = giftCards(rng);
      } else {
        question = builder(any(BRANDS, rng), rng);
      }
    }
    const signature = `${question.slug}|${question.from.address}|${question.subject?.text || ''}`;
    if (signatures.has(signature)) continue;
    signatures.add(signature);
    question.id = `gen-${question.slug}-${hex(rng, 7)}`;
    delete question.slug;
    out.push(question);
  }
  return out;
}
