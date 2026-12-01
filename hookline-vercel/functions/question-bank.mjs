// Built-in training questions. Every domain is under .example so nothing can reach a real site,
// and every phishing message contains at least one unflagged part so flags must be chosen, not blanket-applied.
export const BANK_VERSION = 2;

const secureVerify = 'Open the portal from a bookmark you saved yourself and compare the address bar before typing anything.';
const urgencyVerify = 'Pause and open the system directly; a genuine deadline survives a few minutes of checking.';

export const QUESTION_BANK = [
  {
    id: 'acme-signin-alert',
    title: 'Unusual sign-in blocked on your account',
    theme: 'Account and sign-in',
    channel: 'email',
    difficulty: 1,
    risk: 'phish',
    context: 'You made no account changes today and you sign in to Acme Works every morning.',
    vars: {
      brand: [
        { name: 'Acme Works', url: 'portal.acme-works.example' },
        { name: 'Acme Works Mail', url: 'mail.acme-works.example' },
        { name: 'Acme Works Cloud', url: 'cloud.acme-works.example' }
      ],
      trap: ['acme-works-secure.example', 'acme-works-login.example', 'acme-signin-check.example'],
      city: ['Lagos', 'Manila', 'São Paulo', 'Warsaw']
    },
    from: {
      name: '{{brand.name}} Security',
      address: 'security@{{trap}}',
      flag: {
        label: 'Look-alike sender domain',
        family: 'sender',
        explain: 'The display name says {{brand.name}}, but the address sits on {{trap}} — a domain built to look almost right at a glance.',
        verify: 'Compare the domain with a real Acme Works email, and reach {{brand.url}} from your own bookmark.'
      }
    },
    subject: {
      text: 'Sign-in blocked: confirm your {{brand.name}} account',
      flag: {
        label: 'Alarm in the subject',
        family: 'urgency',
        explain: '“Blocked” in the subject pushes you to react before you look at who really sent it.',
        verify: 'Check your sign-in history in the real portal; a blocked sign-in would already be visible there.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'We blocked a sign-in to your account from an unrecognised device in {{city}}.' },
      {
        type: 'p',
        text: 'If this was not you, sign in within 24 hours or your account will be suspended.',
        flag: {
          label: '24-hour deadline and a threat',
          family: 'urgency',
          explain: 'A tight deadline plus the threat of suspension is designed to stop you reading carefully.',
          verify: urgencyVerify
        }
      },
      {
        type: 'button',
        label: 'Secure my account',
        url: 'https://{{trap}}/signin?ref={{ref}}',
        flag: {
          label: 'Button leads off-site',
          family: 'links',
          explain: 'The button goes to {{trap}}, not to {{brand.url}}. The visible label tells you nothing about the destination.',
          verify: secureVerify
        }
      },
      { type: 'p', text: 'Acme Works Security · case {{ref}}' },
      { type: 'signature', lines: ['Acme Works Security', 'Sent automatically; replies are not read.'] }
    ],
    hint: 'Compare the sender domain and the button destination with the address you type when you sign in normally.',
    lesson: 'Security alerts are a favourite disguise because they make a login page feel expected. Your own bookmark, not the email, is the safe way in.'
  },

  {
    id: 'ceo-wire',
    title: 'Urgent transfer before the board meeting',
    theme: 'Payments and invoices',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'Your director has never emailed you about a payment, and you have no way to check a voice call right now.',
    vars: {
      ceo: [
        { name: 'Priya Raman', title: 'Chief Financial Officer' },
        { name: 'Daniel Osei', title: 'Chief Executive Officer' },
        { name: 'Hannah Weiss', title: 'Managing Director' }
      ],
      sum: ['$48,500', '$19,750', '$86,200']
    },
    from: {
      name: '{{ceo.name}}',
      address: 'office.assistant@acme-works-group.example',
      flag: {
        label: 'Sender name is borrowed',
        family: 'sender',
        explain: 'Anyone can set a display name to {{ceo.name}}. The address is a group mailbox on a domain that is not your company domain.',
        verify: 'Look the person up in the staff directory and check the address there.'
      }
    },
    replyTo: {
      address: 'payments.desk@acme-works-group.example',
      flag: {
        label: 'Replies go to a different mailbox',
        family: 'sender',
        explain: 'Replying would reach a desk that has nothing to do with {{ceo.name}} — a classic way to keep the conversation away from real colleagues.',
        verify: 'Hover over reply-to and confirm it matches the sender address you already trust.'
      }
    },
    subject: {
      text: 'Confidential — need this done quietly',
      flag: {
        label: 'Secrecy in the subject',
        family: 'authority',
        explain: 'Asking for quiet before you know what the request is isolates you from the people who could confirm it.',
        verify: 'Urgent, secret payment requests should always be verified by a call to a number you already have.'
      }
    },
    body: [
      { type: 'p', text: 'Hi {{first}}, I am in the board meeting and cannot take calls.' },
      { type: 'p', text: 'We are closing an acquisition today and I need {{sum}} sent to our settlement partner within the hour. Accounts will complete the paperwork later.' },
      {
        type: 'p',
        text: 'Keep this between us until it is announced — the deal is not public yet.',
        flag: {
          label: 'Request for secrecy',
          family: 'authority',
          explain: 'Secrecy prevents you from asking a colleague. Real approvals do not depend on nobody else knowing.',
          verify: 'Check your payment approval policy; every transfer has a documented second pair of eyes.'
        }
      },
      { type: 'p', text: 'Reply here with the receipt so I can forward it.' },
      { type: 'signature', lines: ['Sent from my phone'] }
    ],
    hint: 'Authority plus urgency plus a payment is the pattern to slow down on. Where would the money actually go, and who else would normally approve it?',
    lesson: 'Business email compromise works by removing your second opinion. Any payment request that arrives with urgency and secrecy gets verified by a phone call to a known number.'
  },

  {
    id: 'invoice-attach',
    title: 'Overdue invoice with documents attached',
    theme: 'Attachments and files',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You pay this supplier monthly and their invoices normally arrive as a single PDF.',
    vars: {
      vendor: [
        { name: 'Northwind Supply', mail: 'northwind-supply.example' },
        { name: 'Bluepine Logistics', mail: 'bluepine-logistics.example' },
        { name: 'Kestrel Components', mail: 'kestrel-components.example' }
      ],
      amount: ['$3,840.00', '$12,275.50', '$947.20']
    },
    from: {
      name: '{{vendor.name}} Accounts',
      address: 'billing@{{vendor.mail}}',
      flag: {
        label: 'Unfamiliar billing address',
        family: 'sender',
        explain: 'Real invoices from {{vendor.name}} come from the contact in your supplier records; this one uses a billing mailbox you have never seen.',
        verify: 'Search your mailbox for earlier invoices and compare the sending address.'
      }
    },
    subject: { text: 'Invoice {{ref}} for {{amount}} still unpaid' },
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: 'Dear accounts team,' },
      { type: 'p', text: 'Our records show invoice {{ref}} for {{amount}} is still due. A copy of the invoice and the updated statement are attached.' },
      {
        type: 'p',
        text: 'Please arrange payment today to avoid a late fee and a hold on future orders.',
        flag: {
          label: 'Same-day payment pressure',
          family: 'urgency',
          explain: 'A sudden same-day deadline turns a routine invoice into something that feels too risky to question.',
          verify: 'Check the payment terms on your purchase order — overdue invoices rarely demand payment by the hour.'
        }
      },
      { type: 'p', text: 'Kind regards, Accounts Receivable' }
    ],
    attachments: [
      {
        name: 'Invoice-{{ref}}.zip',
        size: '2.4 MB',
        flag: {
          label: 'Invoice is a ZIP archive',
          family: 'files',
          explain: 'Invoices are documents, not archives. A ZIP can carry an executable or a script that runs when opened.',
          verify: 'Open the invoice only from your supplier portal, where the file type is shown before download.'
        }
      }
    ],
    hint: 'Ask what the attachment actually is, and whether the amount and payment terms match anything in your records.',
    lesson: 'The file type is part of the message. If the format does not match what the sender normally sends, that mismatch is the warning.'
  },

  {
    id: 'hr-portal',
    title: 'Confirm your benefits before enrolment closes',
    theme: 'HR and payroll',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'Open enrolment closed last week and you already confirmed your selections.',
    vars: {
      plan: ['health', 'dental', 'life insurance'],
      day: ['Friday', 'Thursday'],
      trap: ['benefits-acme-enrol.example', 'acme-benefits-confirm.example', 'acme-works-benefits.example']
    },
    from: {
      name: 'Acme Works Benefits',
      address: 'benefits@{{trap}}',
      flag: {
        label: 'Benefits mailbox on an outside domain',
        family: 'sender',
        explain: 'The People Team writes from the company domain. This address belongs to a separately registered look-alike.',
        verify: 'Find the enrolment link in the intranet instead of using the one in this email.'
      }
    },
    subject: {
      text: 'Action needed: confirm your {{plan}} selection by {{day}}',
      flag: {
        label: 'Deadline in the subject',
        family: 'urgency',
        explain: 'A closing window in the subject makes you act before you check whether the deadline is real.',
        verify: 'Check the enrolment calendar on the intranet; closed enrolment would not reopen by email.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Our records show you have not confirmed your {{plan}} elections for next year.' },
      {
        type: 'p',
        text: 'If you do not confirm by {{day}}, your current coverage will be cancelled.',
        flag: {
          label: 'Threat of losing cover',
          family: 'urgency',
          explain: 'Losing insurance is a frightening outcome, and fear is exactly what the message is counting on.',
          verify: 'Call the People Team on the number in the staff directory and ask whether anything is outstanding.'
        }
      },
      {
        type: 'button',
        label: 'Confirm selections',
        url: 'https://{{trap}}/enrol?token={{code}}',
        flag: {
          label: 'Enrolment form outside the intranet',
          family: 'links',
          explain: 'The button opens a sign-in form on {{trap}}. Credentials entered there go to whoever registered that domain.',
          verify: 'Start from the intranet benefits page and log in there.'
        }
      },
      { type: 'p', text: 'Acme Works People Team' },
      { type: 'signature', lines: ['Benefits Administration', 'Acme Works'] }
    ],
    hint: 'Ask whether this message matches anything a real HR process would do, and where its button actually takes you.',
    lesson: 'HR themes work because payroll and benefits are genuinely time-limited. Verify through the intranet, never through the link in the message.'
  },

  {
    id: 'parcel-sms',
    title: 'Parcel held at the depot',
    theme: 'Delivery and parcels',
    channel: 'sms',
    difficulty: 1,
    risk: 'phish',
    context: 'You are expecting a parcel, but the tracking page in the carrier app shows no problem.',
    vars: {
      track: ['SP-4471-QK', 'SP-9902-LM', 'SP-2213-ZX'],
      fee: ['£1.99', '£2.45', '€1.75'],
      trap: ['swiftparcel-redelivery.example', 'swiftparcel-pay.example', 'swiftparcel-help.example']
    },
    from: { name: 'SwiftParcel', address: 'SwiftParcel' },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: 'SwiftParcel: parcel {{track}} is held at our local depot because the delivery fee was not paid.' },
      {
        type: 'link',
        text: 'Pay {{fee}} and reschedule',
        url: 'https://{{trap}}/pay/{{track}}',
        flag: {
          label: 'Small fee for a link you did not expect',
          family: 'links',
          explain: 'A tiny fee is deliberately unthreatening. The real destination is {{trap}}, not the carrier your app talks to.',
          verify: 'Open the carrier app you installed yourself and check the parcel status there.'
        }
      },
      {
        type: 'p',
        text: 'Unpaid items are returned to the sender after 24 hours.',
        flag: {
          label: 'Return deadline',
          family: 'urgency',
          explain: 'The short deadline gives you no time to open the real app and compare.',
          verify: 'Track the parcel in your own app; a genuine hold is listed with the same reference.'
        }
      }
    ],
    hint: 'The carrier name proves nothing, and the link is the only real piece of evidence here.',
    lesson: 'Missed-delivery texts are one of the most common smishing patterns. Always check delivery status in the carrier app you installed, never through a link in a text.'
  },

  {
    id: 'mfa-qr',
    title: 'Re-enrol your authenticator this week',
    theme: 'Account and sign-in',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'You set up your authenticator with your team lead and nobody has mentioned a migration.',
    vars: {
      deadline: ['this Friday', 'tomorrow morning', 'before Monday'],
      trap: ['acme-id-migrate.example', 'acme-sso-move.example', 'acme-login-update.example']
    },
    from: {
      name: 'Acme Works Identity',
      address: 'identity@{{trap}}',
      flag: {
        label: 'Identity team writing from elsewhere',
        family: 'sender',
        explain: 'The Identity team uses the company domain. A migration notice from {{trap}} was never part of that system.',
        verify: 'Ask your team lead or search the intranet for an announced SSO migration.'
      }
    },
    subject: {
      text: 'All staff: move your authenticator to the new system',
      flag: {
        label: 'Speaks for everyone at once',
        family: 'authority',
        explain: '“All staff” implies an official instruction, but a broadcast is exactly what an attacker would imitate.',
        verify: 'Check the intranet announcements for the same message.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      {
        type: 'p',
        text: 'We are upgrading single sign-on. Every account must re-enrol its authenticator app {{deadline}}.',
        flag: {
          label: 'Forced migration deadline',
          family: 'urgency',
          explain: 'A deadline you have never heard of elsewhere makes re-enrolling feel mandatory rather than optional.',
          verify: urgencyVerify
        }
      },
      { type: 'p', text: 'Scan the code below with your phone camera to move your account to the new system.' },
      {
        type: 'qr',
        caption: 'Scan to migrate your account',
        url: 'https://{{trap}}/migrate/{{code}}',
        flag: {
          label: 'QR code hides its destination',
          family: 'links',
          explain: 'A QR code cannot be checked at a glance. This one opens {{trap}}, where your sign-in would be replayed later.',
          verify: 'Treat QR codes in email as links: reach the setup page from the intranet instead.'
        }
      },
      { type: 'p', text: 'Hardware key users do not need to do anything.' },
      { type: 'signature', lines: ['Acme Works Identity', 'Do not reply to this message.'] }
    ],
    hint: 'Re-enrolling an authenticator hands over your second factor. Who would really ask you to scan a code from an email?',
    lesson: 'QR codes are links you cannot read. Anything that moves your second factor belongs in a page you opened yourself, never in a message.'
  },

  {
    id: 'gift-card',
    title: 'Pick up a few gift cards for the team',
    theme: 'Requests for help',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You know this manager well and normally message them on chat.',
    vars: {
      boss: [
        { name: 'Rachel Kim', role: 'Head of Operations' },
        { name: 'Marcus Bell', role: 'Regional Manager' },
        { name: 'Aisha Rahman', role: 'Office Director' }
      ],
      store: ['Aurora Gifts', 'Beacon Cards', 'Meridian Vouchers'],
      count: ['four', 'five', 'six']
    },
    from: {
      name: '{{boss.name}}',
      address: 'operations.office@acme-works-mail.example',
      flag: {
        label: 'Borrowed name, shared mailbox',
        family: 'sender',
        explain: 'The name is {{boss.name}}, but the address is a generic office mailbox on a look-alike domain — not the address you message on chat.',
        verify: 'Message the person on the chat app you normally use and ask about the request.'
      }
    },
    subject: { text: 'Quick favour before the client visit' },
    body: [
      { type: 'p', text: 'Hi {{first}}, I am stuck in the client visit and need a hand.' },
      { type: 'p', text: 'Can you pick up {{count}} {{store}} gift cards at $100 each for the awards? I will reimburse you this afternoon.' },
      {
        type: 'p',
        text: 'Send me a photo of the codes here as soon as you have them.',
        flag: {
          label: 'Codes are the money',
          family: 'data',
          explain: 'Once you send the codes, the balance is gone. Nobody legitimate needs a photo of the numbers.',
          verify: 'Call the person. Gift-card requests are a known scam even when the name looks right.'
        }
      },
      {
        type: 'p',
        text: 'Keep this off the shared channel — it is meant to be a surprise.',
        flag: {
          label: 'Secrecy keeps you quiet',
          family: 'authority',
          explain: 'The excuse sounds reasonable, and it stops you asking a colleague who would spot the problem immediately.',
          verify: 'A surprise is not a reason to bypass purchase approvals.'
        }
      }
    ],
    hint: 'Gift cards are cash. Ask whether the name on the message matches the address, and whether you would buy them this way normally.',
    lesson: 'Gift-card requests combine a trusted name, a small urgent favour and a payment method that cannot be reversed. Verify by voice on a number you already have.'
  },

  {
    id: 'shared-doc',
    title: 'A document was shared with you',
    theme: 'Documents and collaboration',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You were not expecting a file, and you do not recognise the sharing domain.',
    vars: {
      doc: ['Q4 Budget Review', 'Team Offsite Plan', 'Supplier Shortlist'],
      owner: ['Nadia Haddad', 'Tom Okafor', 'Grace Lim'],
      trap: ['docs-acme-share.example', 'acme-docs-view.example', 'share-acme-doc.example']
    },
    from: {
      name: '{{owner}} via Acme Docs',
      address: 'notify@{{trap}}',
      flag: {
        label: 'Sharing notification from a look-alike',
        family: 'sender',
        explain: 'Acme Docs sends from its own domain. This notice comes from {{trap}} and borrows {{owner}}’s name for credibility.',
        verify: 'Open the document from your files list; a real share appears there.'
      }
    },
    subject: { text: '{{owner}} shared a document with you: “{{doc}}”' },
    body: [
      { type: 'p', text: '{{owner}} has invited you to view “{{doc}}”.' },
      {
        type: 'p',
        text: 'This link is valid for 12 hours.',
        flag: {
          label: 'Artificial expiry',
          family: 'urgency',
          explain: 'A short validity window makes opening the link feel time-critical, and closing it lowers your guard.',
          verify: 'Check your files list: shared documents stay available there regardless of email links.'
        }
      },
      {
        type: 'button',
        label: 'Open document',
        url: 'https://{{trap}}/d/{{ref}}',
        flag: {
          label: 'Sign-in wall behind the button',
          family: 'links',
          explain: 'The destination asks for your work sign-in, which is the point of the whole message.',
          verify: 'Open the document through the app you already use and skip the email entirely.'
        }
      },
      { type: 'signature', lines: ['Acme Docs', 'You received this because a file was shared with you.'] }
    ],
    hint: 'Where does the notification come from, and would a real shared file need you to sign in again?',
    lesson: 'Collaboration notices are effective because they are boring. Check the domain on the share notice, and open files from your own files list.'
  },

  {
    id: 'payroll-change',
    title: 'Update your salary account details',
    theme: 'HR and payroll',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'Payroll has never asked you for bank details by email.',
    vars: {
      bank: ['Northbank', 'Lakeside Credit Union', 'Harbor Savings'],
      trap: ['acme-payroll-portal.example', 'acme-works-payroll.example', 'acme-salary-confirm.example']
    },
    from: {
      name: 'Acme Works Payroll',
      address: 'payroll@{{trap}}',
      flag: {
        label: 'Payroll writing from another domain',
        family: 'sender',
        explain: 'The payroll system runs inside the company domain. A separate domain cannot hold your salary records.',
        verify: 'Log in to the payroll system from the intranet and check whether any alert exists there.'
      }
    },
    subject: {
      text: 'Action required: verify your salary account',
      flag: {
        label: '“Action required” from an unverified source',
        family: 'urgency',
        explain: 'The subject frames a data request as a task you owe, so you act before questioning it.',
        verify: 'Your payroll system shows any required action when you sign in normally.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Our bank partner {{bank}} is changing routing numbers. Confirm your account so your next salary is paid on time.' },
      {
        type: 'p',
        text: 'You will need your account number, sort code and a recent payslip.',
        flag: {
          label: 'Asks for banking details and a payslip',
          family: 'data',
          explain: 'A payslip carries your salary, tax and bank information. No routing change needs all three, and certainly not by email.',
          verify: 'Call payroll on the internal extension and ask whether anything is changing.'
        }
      },
      {
        type: 'button',
        label: 'Confirm bank details',
        url: 'https://{{trap}}/verify',
        flag: {
          label: 'Payment details collected off-system',
          family: 'links',
          explain: 'The form on {{trap}} is built to capture account numbers and the payslip you are told to have ready.',
          verify: 'Only change bank details inside the payroll system you reached yourself.'
        }
      },
      { type: 'p', text: 'This mailbox is not monitored.' },
      { type: 'signature', lines: ['Acme Works Payroll', 'People Operations'] }
    ],
    hint: 'Which details is the message after, and would a routing change really require them by email?',
    lesson: 'Salary and bank details are worth stealing directly. Change them only inside the system where you can see your own record.'
  },

  {
    id: 'mfa-fatigue-sms',
    title: 'Approve the sign-in prompt',
    theme: 'Account and sign-in',
    channel: 'sms',
    difficulty: 2,
    risk: 'phish',
    context: 'You are not signing in anywhere, yet a prompt appears on your phone at the same moment.',
    vars: {
      where: ['the finance laptop', 'the shared kiosk', 'a new phone']
    },
    from: {
      name: 'Acme Works',
      address: 'ACME',
      flag: {
        label: 'Sender ID proves nothing',
        family: 'sender',
        explain: 'A sender name is set by whoever sends the message, so “ACME” says nothing about who is really asking you to approve.',
        verify: 'Check your sign-in history in the account settings instead of trusting the text.'
      }
    },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      {
        type: 'p',
        text: 'Acme Works: approve the sign-in request from {{where}} to finish setting up your new profile. Code {{code}}.',
        flag: {
          label: 'Approves a sign-in you never started',
          family: 'data',
          explain: 'Approving a prompt you did not trigger authorises the attacker’s sign-in. The code is just decoration to look official.',
          verify: 'Never approve a prompt you did not start; report it to IT and change your password.'
        }
      },
      { type: 'p', text: 'If you did not request this, ignore the prompt and do not share the code.' }
    ],
    hint: 'The calm second line is part of the design. What would approving this message actually do?',
    lesson: 'MFA fatigue relies on repetition and confusion. The rule is simple: approve only the prompt you just caused, and nothing else.'
  },

  {
    id: 'tech-support-callback',
    title: 'Your security agent has not checked in',
    theme: 'IT support',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'Your laptop is working normally and the service desk has not mentioned any problem.',
    vars: {
      agent: ['Sentinel Agent', 'ShieldGuard', 'SecureDesk'],
      ext: ['4417', '2290', '5531'],
      days: ['9', '12', '6']
    },
    from: {
      name: 'Acme Works Service Desk',
      address: 'support@acme-servicedesk-help.example',
      flag: {
        label: 'Helpdesk on a look-alike domain',
        family: 'sender',
        explain: 'The real service desk uses the company domain. This one mimics the name on a domain of its own and hopes the display name is enough.',
        verify: 'Find the service desk number on the intranet and call it yourself.'
      }
    },
    subject: { text: 'Security agent out of date on your laptop' },
    body: [
      { type: 'p', text: 'Hello {{first}}, our console shows your laptop has not checked in for {{days}} days.' },
      {
        type: 'p',
        text: 'Call the service desk on 555-0142 extension {{ext}} and quote {{ref}} so we can repair it remotely.',
        flag: {
          label: 'Number that is not on the intranet',
          family: 'authority',
          explain: 'A callback number in the email lets the sender answer as “IT”. The extension is the only route they control.',
          verify: 'Use the number published on the intranet contact page instead.'
        }
      },
      {
        type: 'p',
        text: 'Please stay on the line while the agent installs a remote support tool.',
        flag: {
          label: 'Remote access to your machine',
          family: 'data',
          explain: 'Remote control means the caller can read files and open your mail. It is a serious request that never starts with an unexpected email.',
          verify: 'Remote support is booked through a ticket that you can see in the service desk queue.'
        }
      },
      { type: 'signature', lines: ['{{agent}} console notice', 'Acme Works Service Desk'] }
    ],
    hint: 'The message wants you to dial a number it supplies. Where would you find the real support number?',
    lesson: 'IT impersonation moves you to a channel the attacker controls. Look support contacts up yourself instead of dialling what the message provides.'
  },

  {
    id: 'oauth-consent',
    title: 'A new app wants access to your mailbox',
    theme: 'Third-party apps',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'You have not requested any new app, and your admin has announced nothing.',
    vars: {
      app: [
        { name: 'CalSync', mail: 'calsync-hq.example' },
        { name: 'MeetingWizard', mail: 'meetingwizard-team.example' },
        { name: 'TaskBridge', mail: 'taskbridge-support.example' }
      ]
    },
    from: {
      name: '{{app.name}} for Acme Works',
      address: 'hello@{{app.mail}}',
      flag: {
        label: 'An outside app writing as your company',
        family: 'sender',
        explain: 'The display name claims an Acme Works connection, but the message comes from {{app.mail}} — an external vendor domain.',
        verify: 'Ask IT whether the app is approved before granting anything.'
      }
    },
    subject: { text: 'Finish setup: connect {{app.name}} to your calendar' },
    body: [
      { type: 'p', text: 'Hi {{first}},' },
      {
        type: 'p',
        text: 'Your admin approved {{app.name}} for the whole team. One more step: grant it access to your mailbox and calendar.',
        flag: {
          label: 'Approval you cannot see anywhere',
          family: 'authority',
          explain: 'An approval that exists only in the message cannot be checked. Real approvals appear in your admin console.',
          verify: 'Look for the app in the approved list in your account settings.'
        }
      },
      {
        type: 'p',
        text: 'The app needs to read your email, send mail on your behalf and view your files.',
        flag: {
          label: 'Permissions far beyond the job',
          family: 'data',
          explain: 'A calendar tool needs your calendar, not your mailbox and the right to send mail as you.',
          verify: 'Read the permission list on a consent screen and decline anything unrelated to the task.'
        }
      },
      {
        type: 'button',
        label: 'Grant access',
        url: 'https://{{app.mail}}/consent?client={{code}}',
        flag: {
          label: 'Consent granted to a vendor domain',
          family: 'links',
          explain: 'Clicking approves a token that keeps working after you change your password.',
          verify: 'Revoke unknown app access in your account settings and review it monthly.'
        }
      },
      { type: 'p', text: 'You can revoke access at any time.' }
    ],
    hint: 'Look at what is actually being granted, not what the app is called. Would a calendar tool need to send mail as you?',
    lesson: 'Consent phishing steals access rather than passwords. Permissions are the indicator: if they exceed the job, the request is wrong.'
  },

  {
    id: 'vendor-bank-change',
    title: 'New remittance details for future invoices',
    theme: 'Payments and invoices',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'The supplier relationship is real and the invoices you receive are genuine.',
    vars: {
      vendor: [
        { name: 'Bluepine Logistics', mail: 'bluepine-logistics.example' },
        { name: 'Kestrel Components', mail: 'kestrel-parts.example' }
      ],
      bank: ['Meridian Bank', 'Crescent Trust', 'Alpine Commercial']
    },
    from: {
      name: '{{vendor.name}} Finance',
      address: 'finance@{{vendor.mail}}'
    },
    replyTo: {
      address: 'accounts@vendor-payments-update.example',
      flag: {
        label: 'Replies leave the supplier domain',
        family: 'sender',
        explain: 'The sender looks right, but replies go to a completely different domain — a mailbox registered for this conversation.',
        verify: 'Hover over reply-to and confirm it matches the sender before answering.'
      }
    },
    subject: { text: 'Change of bank account — please update your records' },
    body: [
      { type: 'p', text: 'Dear Acme Works accounts team,' },
      { type: 'p', text: 'Please update our remittance details from next month. Our new account is with {{bank}}.' },
      {
        type: 'p',
        text: 'Bank changes are only ever confirmed by email, so the signed letter from our director is attached.',
        flag: {
          label: 'Change announced only by email',
          family: 'data',
          explain: 'A policy that rules out a phone call is convenient for the sender and removes your best check.',
          verify: 'Ring the supplier on the number in your records and speak to accounts payable.'
        }
      },
      {
        type: 'p',
        text: 'To keep things moving, the next invoice should be paid to the new account.',
        flag: {
          label: 'Rush on the first payment',
          family: 'urgency',
          explain: 'The first invoice to a new account is exactly the payment an attacker wants to divert.',
          verify: 'Hold payment until the change is confirmed by a call to a known number.'
        }
      }
    ],
    attachments: [{ name: 'Bank-details-letter.pdf', size: '184 KB' }],
    hint: 'One part of this message is entirely normal. Find the parts that are not, starting with where a reply would go.',
    lesson: 'Invoice fraud changes nothing visible except the bank details. A phone call to the number you already have is the only check that works.'
  },

  {
    id: 'tax-refund-sms',
    title: 'You have an unclaimed refund',
    theme: 'Money and refunds',
    channel: 'sms',
    difficulty: 1,
    risk: 'phish',
    context: 'You handle your own tax and have received nothing by post.',
    vars: {
      amount: ['$286.40', '$412.00', '$95.75'],
      office: ['Revenue Service', 'Tax Collection Office', 'National Tax Board'],
      trap: ['revenue-refund-claim.example', 'tax-refund-portal.example', 'refund-tax-help.example']
    },
    from: { name: '{{office}}', address: 'TAXREFUND' },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: '{{office}}: you are eligible for a refund of {{amount}}. Claim it within 48 hours.' },
      {
        type: 'link',
        text: 'Claim refund',
        url: 'https://{{trap}}/claim/{{ref}}',
        flag: {
          label: 'Refund claimed through a link',
          family: 'links',
          explain: 'The refund is the bait. {{trap}} exists to collect card or bank details from people who want the money.',
          verify: 'Reach the tax office through its official website and your own account, not this link.'
        }
      },
      {
        type: 'p',
        text: 'Unclaimed refunds are returned to the treasury after two business days.',
        flag: {
          label: 'Short expiry on free money',
          family: 'urgency',
          explain: 'An expiring refund is a classic urgency device; tax offices do not text deadlines like this.',
          verify: 'Check your tax account online; genuine refunds sit there until claimed.'
        }
      }
    ],
    hint: 'Money arriving is exciting, which is why it is used as bait. Would a tax office ask you to claim a refund through a text link?',
    lesson: 'Refund and rebate texts invert the incentive: they make you feel lucky, then ask for details. Government business never starts with a link in a text.'
  },

  {
    id: 'voicemail-html',
    title: 'New voicemail from an external caller',
    theme: 'Attachments and files',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'Your phone shows no missed calls, and your voicemail arrives by notification only.',
    vars: {
      caller: ['an unknown number', 'a hidden caller', 'an international number'],
      trap: ['acme-works-voicemail.example', 'acme-voice-mailbox.example']
    },
    from: {
      name: 'Acme Works Voice Mail',
      address: 'voicemail@{{trap}}',
      flag: {
        label: 'Voicemail notice from a separate domain',
        family: 'sender',
        explain: 'Your phone system lives on the company domain. A notice from {{trap}} is an imitation of a familiar service.',
        verify: 'Dial your voicemail from your phone; a real message is waiting there.'
      }
    },
    subject: { text: 'Voicemail from {{caller}} — 0:47' },
    body: [
      { type: 'p', text: 'You have a new voicemail message.' },
      { type: 'p', text: 'Play the message to hear the details. The audio is attached as an HTML file.' },
      {
        type: 'p',
        text: 'Messages are deleted after 7 days.',
        flag: {
          label: 'Expiry to encourage opening',
          family: 'urgency',
          explain: 'The deadline exists to make you open the file before you wonder why audio is HTML.',
          verify: 'Check voicemail on your phone, where nothing disappears after a week.'
        }
      }
    ],
    attachments: [
      {
        name: 'Voicemail-{{ref}}.html',
        size: '86 KB',
        flag: {
          label: 'Audio delivered as HTML',
          family: 'files',
          explain: 'HTML files open in a browser and can run scripts or show a fake sign-in page. Sound cannot be an HTML document.',
          verify: 'Never open HTML attachments; listen to voicemail through the phone service.'
        }
      }
    ],
    hint: 'Ask what kind of file a voicemail should be, then look at where the notice came from.',
    lesson: 'File extensions are the tell. If the format cannot hold the content it claims to be, opening it is the attack.'
  },

  {
    id: 'it-password-expiry',
    title: 'Keep your current password',
    theme: 'Account and sign-in',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'Your password was changed last month.',
    vars: {
      deadline: ['today at noon', 'in two hours', 'before 5 PM'],
      trap: ['acme-password-keep.example', 'acme-works-pass.example', 'acme-keep-password.example']
    },
    from: {
      name: 'Acme Works IT',
      address: 'it-helpdesk@{{trap}}',
      flag: {
        label: 'IT department on a non-company domain',
        family: 'sender',
        explain: 'The helpdesk address you have used before is on the company domain. This one comes from {{trap}}.',
        verify: 'Open the intranet and use the password change page linked there.'
      }
    },
    subject: {
      text: 'Your password expires {{deadline}}',
      flag: {
        label: 'Countdown in the subject',
        family: 'urgency',
        explain: 'A countdown is designed to make clicking feel safer than thinking.',
        verify: 'Your account settings show the real expiry date when you sign in normally.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Your network password expires {{deadline}}. Use the button below to keep your current password and stay signed in.' },
      {
        type: 'button',
        label: 'Keep my password',
        url: 'https://{{trap}}/password/keep?u={{first}}',
        flag: {
          label: 'Password link, not a password change',
          family: 'links',
          explain: 'No system lets you “keep” a password through a link. The page simply asks for your old password.',
          verify: 'Change your password from the intranet page and type your current one only there.'
        }
      },
      {
        type: 'p',
        text: 'If you ignore this message your account will be locked at midnight.',
        flag: {
          label: 'Lockout threat',
          family: 'urgency',
          explain: 'The threat turns a harmless-looking reminder into something that feels risky to ignore.',
          verify: urgencyVerify
        }
      }
    ],
    hint: 'Read the request again: what would “keeping” a password actually mean, and who would offer it?',
    lesson: 'Password expiry emails are common because everyone has experienced a real one. The button, not the wording, tells you who is asking.'
  },

  {
    id: 'newsletter-legit',
    title: 'Monthly news from the people team',
    theme: 'Internal communication',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'This newsletter arrives at the start of every month.',
    vars: {
      month: ['November', 'October', 'September'],
      starters: ['14', '9', '17']
    },
    from: { name: 'Acme Works People Team', address: 'people-news@acme-works.example' },
    subject: { text: '{{month}} newsletter: new starters, awards and the winter party' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'This month we welcome {{starters}} new starters and celebrate five long-service awards.' },
      { type: 'link', text: 'Read the full newsletter', url: 'https://intranet.acme-works.example/people/{{month}}' },
      { type: 'signature', lines: ['People Team', 'Acme Works', 'Reply to this email to add a story.'] }
    ],
    verified: [
      { label: 'Company domain in the sender', detail: 'people-news@acme-works.example is on the same domain as all your internal mail.' },
      { label: 'Link stays on the intranet', detail: 'The only link opens the intranet, which you can also reach from your bookmarks.' },
      { label: 'Nothing is requested', detail: 'There is no deadline, no attachment and no request for a password, payment or personal detail.' }
    ],
    hint: 'Check the sender domain, the only link and whether anything is being asked of you.',
    lesson: 'Safe messages share a pattern: a known domain, a link you could have typed yourself, and no request for anything valuable.'
  },

  {
    id: 'password-reset-legit',
    title: 'Reset link for the request you started',
    theme: 'Account and sign-in',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'You clicked “forgot password” a minute ago.',
    vars: {
      app: ['Acme Works Mail', 'Acme Works Files', 'Acme Works Chat']
    },
    from: { name: '{{app}}', address: 'no-reply@acme-works.example' },
    subject: { text: 'Reset your {{app}} password' },
    body: [
      { type: 'p', text: 'We received a request to reset the password for your {{app}} account.' },
      { type: 'p', text: 'Use the button below within 30 minutes. If you did not ask for this, you can ignore this message and your password will not change.' },
      { type: 'button', label: 'Choose a new password', url: 'https://login.acme-works.example/reset?token={{code}}' },
      { type: 'signature', lines: ['Acme Works Identity', 'This link can be used once.'] }
    ],
    verified: [
      { label: 'You started this yourself', detail: 'You requested the reset moments ago and the message answered that request.' },
      { label: 'Domain matches the real sign-in', detail: 'The button points to login.acme-works.example, the host you use every day.' },
      { label: 'Ignoring it is safe', detail: 'The message says the password will not change if you do nothing, which protects you if the mail was unexpected.' }
    ],
    hint: 'You caused this message. Check that the link host matches your usual login host, and that doing nothing is harmless.',
    lesson: 'A reset link you requested is normal. The two checks are the host name and whether ignoring the message is safe.'
  },

  {
    id: 'it-maintenance',
    title: 'Planned maintenance this weekend',
    theme: 'IT support',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'Maintenance notices appear on the intranet calendar as well.',
    vars: {
      window: ['Saturday 02:00 to 06:00', 'Sunday 01:00 to 05:00', 'Saturday 22:00 to 02:00'],
      service: ['the finance portal', 'the HR portal', 'the print service']
    },
    from: { name: 'Acme Works IT Operations', address: 'it-operations@acme-works.example' },
    subject: { text: '{{service}} unavailable during maintenance' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: '{{service}} will be offline during {{window}} for planned maintenance. Save your work before then.' },
      { type: 'p', text: 'No action is needed. We will post an update on the status page when the work is finished.' },
      { type: 'link', text: 'Service status', url: 'https://status.acme-works.example' }
    ],
    verified: [
      { label: 'Matches the published schedule', detail: 'The same window is listed on the intranet maintenance calendar.' },
      { label: 'No action and no attachment', detail: 'It asks you to do nothing and carries no file or sign-in form.' },
      { label: 'Status page on the company domain', detail: 'status.acme-works.example is the page linked from the intranet.' }
    ],
    hint: 'A maintenance notice is safe when it matches a published schedule and asks nothing of you.',
    lesson: 'Notices that only inform are harmless. The risk comes back when a “notice” asks you to act, sign in or open a file.'
  },

  {
    id: 'expense-approved',
    title: 'Your expense claim was approved',
    theme: 'Finance',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'You submitted the claim last week.',
    vars: {
      amount: ['£84.20', '£212.60', '£46.00'],
      trip: ['the Berlin trip', 'the Leeds visit', 'the supplier day']
    },
    from: { name: 'Acme Works Expenses', address: 'expenses@acme-works.example' },
    subject: { text: 'Claim {{ref}} approved' },
    body: [
      { type: 'p', text: 'Hi {{first}},' },
      { type: 'p', text: 'Your claim of {{amount}} for {{trip}} has been approved and will be paid with next month’s salary.' },
      { type: 'p', text: 'No further action is needed from you.' },
      { type: 'link', text: 'View claim', url: 'https://expenses.acme-works.example/claims/{{ref}}' }
    ],
    verified: [
      { label: 'Refers to a claim you submitted', detail: 'The reference and amount match the claim in your own expenses history.' },
      { label: 'Nothing requested', detail: 'Payment details are not mentioned and no action is needed.' },
      { label: 'Company domain and link', detail: 'Both the sender and the link are on the expenses system you already use.' }
    ],
    hint: 'Compare the claim reference with your own records, then check whether the message asks you to do anything.',
    lesson: 'A notification that matches your own record and requests nothing is safe. Payment systems never ask for bank details by email.'
  },

  {
    id: 'delivery-sms-legit',
    title: 'Your parcel arrives this afternoon',
    theme: 'Delivery and parcels',
    channel: 'sms',
    difficulty: 2,
    risk: 'safe',
    context: 'You placed the order two days ago and the carrier app shows the same parcel.',
    vars: {
      window: ['12:00 to 14:00', '14:00 to 16:00', 'between 3 and 5 PM']
    },
    from: { name: 'SwiftParcel', address: 'SwiftParcel' },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: 'SwiftParcel: your parcel is out for delivery today, {{window}}.' },
      { type: 'p', text: 'No action is needed. The courier will leave it with reception if you are out.' }
    ],
    verified: [
      { label: 'Matches your own order', detail: 'The carrier and delivery day match the tracking page in the app you installed.' },
      { label: 'No link and no fee', detail: 'There is no link to open and no payment is requested.' },
      { label: 'Delivery fits the app', detail: 'The app shows the same delivery window, so the message adds information rather than replacing it.' }
    ],
    hint: 'Compare the message with the tracking page in your own app, and look for anything it asks you to do.',
    lesson: 'Delivery texts are safe when they match your own tracking and ask for nothing. Anything asking for a fee or a link is a different message entirely.'
  },

  {
    id: 'meeting-invite-legit',
    title: 'Invitation: supplier review',
    theme: 'Meetings',
    channel: 'email',
    difficulty: 2,
    risk: 'safe',
    context: 'The meeting appears in your calendar and the agenda is in a folder you can browse.',
    vars: {
      when: ['Tuesday at 10:00', 'Wednesday at 14:30', 'Thursday at 09:15'],
      person: ['Nadia Haddad', 'Tom Okafor', 'Grace Lim']
    },
    from: { name: 'Acme Works Calendar', address: 'calendar@acme-works.example' },
    subject: { text: 'Invitation: supplier review with {{person}}' },
    body: [
      { type: 'p', text: '{{person}} invited you to a supplier review on {{when}}.' },
      { type: 'p', text: 'The agenda is in the shared folder.' },
      { type: 'link', text: 'Open agenda', url: 'https://docs.acme-works.example/agenda/{{ref}}' },
      { type: 'signature', lines: ['Acme Works Calendar', 'You are receiving this because you were invited.'] }
    ],
    verified: [
      { label: 'Calendar entry already exists', detail: 'The same meeting is in your calendar with the same organiser.' },
      { label: 'Internal link only', detail: 'The agenda opens from the document system you use daily.' },
      { label: 'No sign-in or file request', detail: 'Nothing asks for credentials and there is no attachment to enable.' }
    ],
    hint: 'A meeting invite is safe when it matches an existing calendar entry and links to a system you already use.',
    lesson: 'Invitations are ordinary. The check is whether the meeting exists in your calendar and where the agenda link points.'
  },

  {
    id: 'mfa-code-sms-legit',
    title: 'The sign-in code you requested',
    theme: 'Account and sign-in',
    channel: 'sms',
    difficulty: 1,
    risk: 'safe',
    context: 'You are halfway through signing in on your laptop right now.',
    vars: null,
    from: { name: 'Acme Works', address: 'ACMEWORKS' },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: 'Acme Works: your sign-in code is {{code}}. It expires in 10 minutes.' },
      { type: 'p', text: 'If you did not try to sign in, change your password from the intranet and tell IT.' }
    ],
    verified: [
      { label: 'You caused it', detail: 'You are signing in with your own password at this moment, so the code is expected.' },
      { label: 'Code, not a link', detail: 'The message contains no link and asks you to enter nothing into a website from the text.' },
      { label: 'Tells you how to report a mistake', detail: 'It points to the intranet for a password change instead of offering a shortcut link.' }
    ],
    hint: 'A code arriving during your own sign-in is expected. Check whether the message is asking you to do anything beyond typing it.',
    lesson: 'One-time codes are safe when you started the sign-in. Their danger is only in being shared with someone who asks for them.'
  },

  {
    id: 'benefits-enrolment-legit',
    title: 'Benefits enrolment opens next week',
    theme: 'HR and payroll',
    channel: 'email',
    difficulty: 2,
    risk: 'safe',
    context: 'The same dates are on the HR calendar and nothing is due today.',
    vars: {
      day: ['Monday', 'Tuesday', 'Wednesday']
    },
    from: { name: 'Acme Works People Team', address: 'benefits@acme-works.example' },
    subject: { text: 'Benefits enrolment opens {{day}}' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Enrolment for next year’s benefits opens {{day}}. You can review your current elections now; nothing changes unless you log in and confirm.' },
      { type: 'p', text: 'We will never ask for your password or bank details by email.' },
      { type: 'link', text: 'Preview your elections', url: 'https://hr.acme-works.example/benefits' }
    ],
    verified: [
      { label: 'Internal domain and link', detail: 'The sender and the link are both on the HR system used for every other people message.' },
      { label: 'No deadline pressure', detail: 'Enrolment opens rather than closes, and nothing is requested today.' },
      { label: 'States what it will never ask', detail: 'The message reminds you that passwords and bank details are never collected by email.' }
    ],
    hint: 'Look at timing, domain and what the message actually asks for. This one informs rather than demands.',
    lesson: 'Safe HR mail informs early and requests nothing urgent. Requests for credentials or payment details are the line that is never crossed.'
  },

  {
    id: 'payroll-bonus-sms',
    title: 'Bonus released — confirm your bank account',
    theme: 'HR and payroll',
    channel: 'sms',
    difficulty: 1,
    risk: 'phish',
    context: 'Payroll messages from Acme Works arrive through the HR app, never as a link asking for bank details.',
    vars: {
      amount: ['$640', '$412', '$905']
    },
    from: { name: 'Payroll Desk', address: 'ACME-PAY' },
    subject: null,
    date: 'Today, {{time}}',
    body: [
      { type: 'p', text: 'Acme Works: your performance bonus of {{amount}} is waiting to be released.' },
      {
        type: 'p',
        text: 'Confirm your bank account within 24 hours or the payment is cancelled.',
        flag: {
          label: '24-hour deadline on money',
          family: 'urgency',
          explain: 'A deadline attached to money is designed to make you tap before you check. Payroll never cancels a bonus because a link was ignored.',
          verify: 'Open the HR app or payroll portal yourself and look for the payment there.'
        }
      },
      {
        type: 'link',
        text: 'Confirm bank details',
        url: 'https://acme-payroll-portal.example/bonus?ref={{ref}}',
        flag: {
          label: 'Bank details requested by text',
          family: 'data',
          explain: 'No payroll team collects bank details through a texted link. This page would capture whatever account you type in.',
          verify: 'Check your bank details inside the payroll system you already use, or call payroll on the internal number.'
        }
      },
      { type: 'p', text: 'Payroll Desk · ref {{ref}}' }
    ],
    hint: 'Payroll already knows your bank account. Ask what this link would actually collect.',
    lesson: 'Money messages are bait. A real bonus appears in your payroll account; it never needs your bank details again by text.'
  },

  {
    id: 'benefits-portal-link',
    title: 'Benefits enrolment closes Friday',
    theme: 'HR and payroll',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You completed your benefits elections last week and received a confirmation.',
    vars: {
      day: ['Friday', 'Thursday', 'Monday']
    },
    from: {
      name: 'Acme Works Benefits',
      address: 'benefits@acme-works-hr.example',
      flag: {
        label: 'Extra words in the domain',
        family: 'sender',
        explain: 'The real people team writes from acme-works.example. This address adds “-hr” to the company name so it reads correctly at a glance.',
        verify: 'Compare the address with any earlier benefits email, or open the HR portal from your intranet.'
      }
    },
    subject: {
      text: 'Action required: benefits enrolment closes {{day}}',
      flag: {
        label: 'Deadline before you can think',
        family: 'urgency',
        explain: '“Action required” plus a closing date assumes you have something left to do — even though you finished last week.',
        verify: 'Open the HR portal and confirm your elections are already recorded.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Our records show your enrolment is incomplete. Please finish your selections before {{day}}.' },
      {
        type: 'button',
        label: 'Finish enrolment',
        url: 'https://benefits.acme-works-hr.example/start?ref={{ref}}',
        flag: {
          label: 'Enrolment page on a look-alike site',
          family: 'links',
          explain: 'The button leads to a benefits page hosted on the extra-word domain — built to look like the HR portal while collecting your sign-in.',
          verify: 'Reach benefits through the intranet menu instead of the button.'
        }
      },
      { type: 'p', text: 'HR Shared Services · case {{ref}}' },
      { type: 'signature', lines: ['Acme Works People Team', 'Automated message.'] }
    ],
    hint: 'You already enrolled. Compare the domain with the HR system in your intranet and decide what “incomplete” would actually look like.',
    lesson: 'Benefits phishing borrows a deadline you vaguely remember. Your own confirmation is better evidence than any “action required” email.'
  },

  {
    id: 'travel-booking-cancel',
    title: 'Your booking is cancelled — rebook within 24 hours',
    theme: 'Travel',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You booked a flight with Skyline Travels last month and paid in full.',
    vars: {
      route: ['Lagos–London', 'Manila–Singapore', 'Warsaw–Frankfurt'],
      amount: ['$212', '$348', '$127']
    },
    from: { name: 'Skyline Travels', address: 'bookings@skyline-travels.example' },
    subject: {
      text: 'Booking cancelled — rebook within 24 hours',
      flag: {
        label: 'Threat in the subject',
        family: 'urgency',
        explain: 'Cancellation is alarming enough that most people click before checking the sender’s links or their own booking.',
        verify: 'Open your booking in the travel app and see whether it is still confirmed.'
      }
    },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'We could not validate the payment for your {{route}} flight, so the booking has been cancelled.' },
      { type: 'p', text: 'Rebook within 24 hours to keep the fare. A rebooking fee of {{amount}} applies.' },
      {
        type: 'button',
        label: 'Keep my booking',
        url: 'https://skyline-travels-secure.example/rebook?ref={{ref}}',
        flag: {
          label: 'Rebooking page on another domain',
          family: 'links',
          explain: 'The real booking site is skyline-travels.example. Adding “-secure” is a common way to make a fake payment page feel safer.',
          verify: 'Open the airline or travel app directly and check the booking status there.'
        }
      },
      { type: 'p', text: 'Reference {{ref}}' },
      { type: 'signature', lines: ['Skyline Travels', 'This inbox is not monitored.'] }
    ],
    hint: 'A cancellation you did not ask for is checkable in one place: your own booking. Where does the button really point?',
    lesson: 'Travel phishing sells panic. Your booking lives in the app or the airline site — never in a link that arrives with a new fee.'
  },

  {
    id: 'qr-invoice-notice',
    title: 'Invoice ready — scan to pay',
    theme: 'Payments and invoices',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'Northwind Supply invoices normally arrive as a PDF from northwind-supply.example.',
    vars: {
      amount: ['$1,480', '$930', '$2,115']
    },
    from: {
      name: 'Northwind Accounts',
      address: 'accounts@northwind-billing.example',
      flag: {
        label: 'Billing domain is not the supplier',
        family: 'sender',
        explain: 'Every genuine Northwind invoice has come from northwind-supply.example. A separate “billing” domain is a new identity for the same name.',
        verify: 'Search your inbox for the last real invoice and compare the domain.'
      }
    },
    subject: { text: 'Invoice {{ref}} ready for payment' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Your invoice of {{amount}} is ready. Please scan the code below with your phone to view and pay it.' },
      {
        type: 'qr',
        caption: 'Scan to pay invoice {{ref}}',
        url: 'https://northwind-billing-pay.example/qr/{{ref}}',
        flag: {
          label: 'QR code hides the destination',
          family: 'links',
          explain: 'A printed QR code gives no preview. This one opens a payment page on a domain that is not Northwind’s.',
          verify: 'Pay only from the supplier portal you already use, and never scan a payment code from an unexpected email.'
        }
      },
      {
        type: 'p',
        text: 'Payment is due today to avoid a late fee.',
        flag: {
          label: 'Same-day payment pressure',
          family: 'urgency',
          explain: 'A late fee turns a routine invoice into an emergency and discourages checking the supplier’s real details.',
          verify: 'Match the invoice number and amount against the purchase order in your finance system.'
        }
      },
      { type: 'p', text: 'Northwind Supply · accounts team' },
      { type: 'signature', lines: ['Northwind Supply', 'Payment queries: accounts@northwind-billing.example'] }
    ],
    hint: 'Scanning is clicking with your eyes closed. Compare the sender domain and the QR destination with the supplier you already pay.',
    lesson: 'Quishing works because a code cannot be read at a glance. Treat every payment QR like a link from a stranger and pay from your own portal.'
  },

  {
    id: 'recruiter-docs',
    title: 'Next step: send your ID documents',
    theme: 'Recruitment',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You applied for a role last month but never sent identity documents by email.',
    vars: {
      role: ['Data Analyst', 'Operations Coordinator', 'Product Designer']
    },
    from: { name: 'Meridian Talent', address: 'screening@meridian-talent.example' },
    subject: {
      text: 'Offer stage — documents needed within 48 hours',
      flag: {
        label: 'Pressure around an offer',
        family: 'urgency',
        explain: 'A short deadline attached to a job offer discourages you from asking why documents are needed by email.',
        verify: 'Contact the recruiter through the number on their original advert and confirm the request.'
      }
    },
    body: [
      { type: 'p', text: 'Hi {{first}},' },
      { type: 'p', text: 'Congratulations — you are through to the final stage for the {{role}} role.' },
      {
        type: 'p',
        text: 'Reply with a scan of your passport, your home address and your bank details so we can prepare the contract.',
        flag: {
          label: 'Identity and bank details by email',
          family: 'data',
          explain: 'Legitimate background checks run through a secure portal, not a reply asking for a passport scan and bank account together.',
          verify: 'Confirm the request with the employer’s HR team using contact details from their official site.'
        }
      },
      { type: 'p', text: 'We cannot hold the offer beyond 48 hours.' },
      { type: 'signature', lines: ['Meridian Talent', 'Recruitment partner'] }
    ],
    hint: 'You did apply, which makes this feel earned. Ask whether a recruiter would collect a passport and bank account in an email reply.',
    lesson: 'Job-offer phishing uses the excitement of being chosen. Identity documents belong in a verified hiring portal, never in an email reply.'
  },

  {
    id: 'charity-drive',
    title: 'Help a colleague — donation link inside',
    theme: 'Requests for help',
    channel: 'email',
    difficulty: 2,
    risk: 'phish',
    context: 'You have not heard about a fire, and the company charity drives are announced on the intranet first.',
    vars: {
      person: ['a member of the warehouse team', 'a colleague in support', 'a member of the night shift']
    },
    from: {
      name: 'Community Team',
      address: 'community@acme-works-help.example',
      flag: {
        label: 'Helpdesk-style domain',
        family: 'sender',
        explain: '“acme-works-help” is not the company domain. It borrows the company name and adds a reassuring word.',
        verify: 'Check the intranet or the people team before donating to anything sent by email.'
      }
    },
    subject: { text: 'Emergency: {{person}} needs our help' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: '{{person}} lost their home in a fire last night. We are collecting for the family today.' },
      {
        type: 'p',
        text: 'Please give whatever you can before the end of the day — the family needs it immediately.',
        flag: {
          label: 'Emotional deadline',
          family: 'urgency',
          explain: 'A tragedy plus an immediate deadline is powerful. It is also the standard shape of a charity scam.',
          verify: 'Donate only through a charity page named on the intranet, and confirm the story with someone you know.'
        }
      },
      {
        type: 'button',
        label: 'Donate securely',
        url: 'https://acme-works-relief.example/give?ref={{ref}}',
        flag: {
          label: 'Donation page outside the company',
          family: 'links',
          explain: 'The collection page sits on a separate domain. Card details entered there go to whoever runs it.',
          verify: 'Use the official intranet link or give through a known charity’s own site.'
        }
      },
      { type: 'p', text: 'Community Team · ref {{ref}}' }
    ],
    hint: 'Real charity drives are verifiable. Compare the domain with the company’s and ask who can confirm the story.',
    lesson: 'Scams exploit generosity. Verify the cause and the destination before giving — urgency is not proof of need.'
  },

  {
    id: 'social-verify',
    title: 'Verify your account to keep posting',
    theme: 'Social media',
    channel: 'email',
    difficulty: 1,
    risk: 'phish',
    context: 'You use a personal social account with the same email and have never been asked to confirm a password.',
    vars: {
      network: [
        { name: 'LinkSpace', url: 'linkspace.example' },
        { name: 'PhotoHive', url: 'photohive.example' }
      ]
    },
    from: {
      name: '{{network.name}} Security',
      address: 'security@linkspace-verify.example',
      flag: {
        label: 'Sender domain is not the network',
        family: 'sender',
        explain: '{{network.name}} writes from {{network.url}}. Adding “-verify” creates a new domain that only looks related.',
        verify: 'Open {{network.url}} by typing it yourself and check the account notice there.'
      }
    },
    subject: {
      text: 'Your account will be limited',
      flag: {
        label: 'Threat of losing access',
        family: 'urgency',
        explain: 'Losing posting access feels urgent, especially for creators — which is why this threat is so common.',
        verify: 'Sign in from the app and look for the same warning in your account settings.'
      }
    },
    body: [
      { type: 'p', text: 'Hi {{first}},' },
      { type: 'p', text: 'We noticed unusual activity and temporarily limited your account for review.' },
      {
        type: 'p',
        text: 'Confirm your password to restore full access.',
        flag: {
          label: 'Password requested in a link flow',
          family: 'data',
          explain: 'A social network never needs your current password to “verify” you. This is a credential-harvesting page in disguise.',
          verify: 'Change your password from the app if concerned, and turn on two-factor authentication.'
        }
      },
      {
        type: 'button',
        label: 'Verify account',
        url: 'https://linkspace-accounts.example/verify?ref={{ref}}',
        flag: {
          label: 'Verification page off-site',
          family: 'links',
          explain: 'The button leaves {{network.url}} entirely. Whatever you type there goes to the attacker, not the network.',
          verify: 'Type {{network.url}} yourself and use the login page you always use.'
        }
      },
      { type: 'signature', lines: ['{{network.name}} Support'] }
    ],
    hint: 'Ask two questions: does the domain match the network, and would a social site ever ask for your current password?',
    lesson: 'Social-media phishing sells fear of losing your audience. Real platforms ask you to sign in from their own pages, not to confirm a password by email.'
  },

  {
    id: 'insurance-renewal',
    title: 'Final notice: policy lapses tonight',
    theme: 'Finance',
    channel: 'email',
    difficulty: 3,
    risk: 'phish',
    context: 'Your company insurance renews through CoverSure Insurance, whose address ends in coversure.example.',
    vars: {
      sum: ['$3,240', '$1,870', '$5,600']
    },
    from: {
      name: 'CoverSure Renewals',
      address: 'renewals@coversure-policy.example',
      flag: {
        label: 'Broker name with a new suffix',
        family: 'sender',
        explain: 'The genuine broker writes from coversure.example. “-policy” is an extra word added to sound official.',
        verify: 'Open your policy through the broker’s site or call the number on last year’s certificate.'
      }
    },
    subject: {
      text: 'Final notice: cover lapses tonight',
      flag: {
        label: 'Same-day lapse threat',
        family: 'urgency',
        explain: 'An expiring policy is genuinely serious, which makes “tonight” almost impossible to ignore — exactly the intent.',
        verify: 'Check the renewal date on the policy document you already hold.'
      }
    },
    body: [
      { type: 'p', text: 'Dear {{first}},' },
      { type: 'p', text: 'Our system shows the renewal payment of {{sum}} has not been received. Cover will lapse tonight unless the attached form is returned.' },
      {
        type: 'p',
        text: 'Open the form and enable editing so the fields can be completed.',
        flag: {
          label: 'Asks you to enable editing',
          family: 'files',
          explain: '“Enable editing” is the instruction that lets a malicious document run its payload.',
          verify: 'Treat any message that needs macros enabled as hostile until the sender is verified by phone.'
        }
      },
      { type: 'signature', lines: ['CoverSure Insurance', 'Renewals department'] }
    ],
    attachments: [
      {
        name: 'CoverSure-renewal.docm',
        size: '184 KB',
        flag: {
          label: 'Macro-enabled document',
          family: 'files',
          explain: 'A .docm file can run macros. An insurer has no reason to send an editable macro document for a renewal.',
          verify: 'Never enable editing or macros on an unexpected document; ask the broker for a PDF or portal link instead.'
        }
      }
    ],
    hint: 'Insurance phishing uses a real deadline. Verify the renewal date, the domain and why an editable document is needed.',
    lesson: 'Macro documents are a delivery method, not paperwork. Renewals belong in a portal or a PDF you requested.'
  },

  {
    id: 'it-onboarding-safe',
    title: 'Your laptop collection slot',
    theme: 'IT support',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'You start next Monday and HR already told you where to collect equipment.',
    vars: {
      day: ['Monday', 'Tuesday', 'Wednesday']
    },
    from: { name: 'Acme Works IT', address: 'it-onboarding@acme-works.example' },
    subject: { text: 'Laptop collection on {{day}}' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Your laptop will be ready at the IT desk on {{day}} between 9:00 and 11:00. Bring your staff card.' },
      { type: 'link', text: 'See the setup checklist', url: 'https://intranet.acme-works.example/it/setup' },
      { type: 'p', text: 'Nothing needs signing in advance; the desk will finish setup with you.' },
      { type: 'signature', lines: ['Acme Works IT', 'Internal message'] }
    ],
    verified: [
      { label: 'Internal sender and link', detail: 'The message comes from the company IT address and links to the intranet you already use.' },
      { label: 'Matches what HR said', detail: 'The collection day matches the start date and instructions you received in person.' },
      { label: 'Nothing to hand over', detail: 'No password, payment or document is requested before the visit.' }
    ],
    hint: 'Onboarding mail is normal. Check that it matches what HR told you and that it asks for nothing in advance.',
    lesson: 'Genuine IT onboarding points to internal systems and asks for nothing before it meets you. Requests for passwords or payment are the signal.'
  },

  {
    id: 'calendar-moved-safe',
    title: 'Moved: weekly finance review',
    theme: 'Meetings',
    channel: 'email',
    difficulty: 1,
    risk: 'safe',
    context: 'The meeting has already moved in your calendar and the organiser mentioned it in the team chat.',
    vars: {
      when: ['Tuesday at 11:00', 'Thursday at 15:00', 'Friday at 09:30']
    },
    from: { name: 'Acme Works Calendar', address: 'calendar@acme-works.example' },
    subject: { text: 'Moved: weekly finance review — {{when}}' },
    body: [
      { type: 'p', text: 'The weekly finance review has moved to {{when}}.' },
      { type: 'p', text: 'Your calendar has been updated automatically. No action is needed.' },
      { type: 'link', text: 'View the calendar entry', url: 'https://calendar.acme-works.example/event/{{ref}}' },
      { type: 'signature', lines: ['Acme Works Calendar', 'Automatic notification'] }
    ],
    verified: [
      { label: 'Calendar already updated', detail: 'The new time is already on your calendar, so the email is only a notification.' },
      { label: 'Matches the team chat', detail: 'The organiser announced the same move in the team chat.' },
      { label: 'No action requested', detail: 'It explicitly says nothing needs doing and asks for no information.' }
    ],
    hint: 'A move is safe when your calendar shows the same change and the message asks for nothing.',
    lesson: 'Meeting updates are ordinary traffic. Cross-check the calendar and look for requests; notifications should not ask you to “confirm” anything.'
  },

  {
    id: 'policy-update-safe',
    title: 'Updated travel policy published',
    theme: 'HR and payroll',
    channel: 'email',
    difficulty: 2,
    risk: 'safe',
    context: 'The policy page is on the intranet and the change was mentioned in the monthly all-hands.',
    vars: {
      version: ['v4.2', 'v5.0', 'v4.7']
    },
    from: { name: 'Acme Works People Team', address: 'policy@acme-works.example' },
    subject: { text: 'Travel policy {{version}} published' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'The travel policy has been updated to {{version}}. The main change is a higher allowance for rail travel.' },
      { type: 'link', text: 'Read the policy', url: 'https://intranet.acme-works.example/policies/travel' },
      { type: 'p', text: 'No action is required; the new rules apply from next month.' },
      { type: 'signature', lines: ['Acme Works People Team'] }
    ],
    verified: [
      { label: 'Internal domain and intranet link', detail: 'The message and the link both use the company intranet.' },
      { label: 'No action and no deadline', detail: 'Nothing is requested and the effective date is next month.' },
      { label: 'Announced elsewhere', detail: 'The same change was described in the all-hands meeting.' }
    ],
    hint: 'Policy notices are safe when they match an announcement, stay on internal systems and ask for nothing.',
    lesson: 'Not every HR email is a test of urgency. Informational policy mail is normal; requests for credentials or payment are not.'
  },

  {
    id: 'travel-itinerary-safe',
    title: 'Your itinerary for {{city}}',
    theme: 'Travel',
    channel: 'email',
    difficulty: 2,
    risk: 'safe',
    context: 'You booked this trip yourself and paid with the company card.',
    vars: {
      city: ['Lisbon', 'Osaka', 'Nairobi'],
      when: ['2 March', '14 June', '7 October']
    },
    from: { name: 'Skyline Travels', address: 'itinerary@skyline-travels.example' },
    subject: { text: 'Itinerary for {{city}} — {{when}}' },
    body: [
      { type: 'p', text: 'Hello {{first}},' },
      { type: 'p', text: 'Here is your itinerary for {{city}} on {{when}}. The booking is confirmed and paid.' },
      { type: 'link', text: 'Open itinerary', url: 'https://skyline-travels.example/trips/{{ref}}' },
      { type: 'p', text: 'No payment is due. Contact the desk if a detail looks wrong.' },
      { type: 'signature', lines: ['Skyline Travels', 'Bookings team'] }
    ],
    verified: [
      { label: 'Matches your own booking', detail: 'The city and date match the trip you booked and paid for.' },
      { label: 'Same domain as the confirmation', detail: 'The link uses the same domain as your original confirmation email.' },
      { label: 'Says no payment is due', detail: 'The message confirms payment and asks for nothing further.' }
    ],
    hint: 'Compare the itinerary with your booking and check whether any payment is requested.',
    lesson: 'Itineraries are safe when they match a booking you made and stay on the booking site. A surprising fee is the warning sign.'
  }
];
