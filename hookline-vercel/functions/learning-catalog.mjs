// Server-owned learning curriculum. Quiz answers never leave the backend catalog.
export const LEGACY_PATH_IDS = [
  'fundamentals', 'phishing', 'email-investigation', 'social-engineering',
  'links-domains', 'credential-theft', 'malware-awareness', 'advanced-investigation'
];

export const CORE_SKILL_PATH_IDS = [
  'network-foundations', 'linux-essentials', 'web-security',
  'defensive-operations', 'digital-forensics', 'cloud-security', 'cryptography-privacy'
];

export const BLUE_TEAM_PATH_IDS = ['defensive-operations', 'digital-forensics', 'cloud-security'];

export const LEARNING_PATHS = [
  {
    id: 'fundamentals', title: 'Cybersecurity Fundamentals', difficulty: 'Beginner', minutes: 18,
    description: 'Build the everyday habits that protect accounts, devices and the people around you.',
    category: 'Human defense', icon: 'shield', requiresChallengeRoom: true,
    objectives: ['Verify identity before acting', 'Report suspicious messages safely'],
    studyGuide: [
      { heading: 'Trust is a claim, not proof', body: 'Names, logos and signatures are easy to copy. Judge a request using its full sender address, the action it asks for and whether that action fits the normal process.', keyIdeas: ['A familiar display name does not authenticate a sender.', 'Unexpected requests deserve a pause, even when they look routine.'] },
      { heading: 'Pause, verify, report', body: 'Use a channel you already trust—not contact details supplied by a suspicious message. If something feels wrong, preserve it and use your organization’s approved reporting route.', keyIdeas: ['Verify identity independently before acting.', 'Never send passwords or one-time codes in a message.'] }
    ],
    modules: ['verify-identity', 'safe-reporting'], mode: 'easy', focusFamily: 'sender'
  },
  {
    id: 'phishing', title: 'Phishing Fundamentals', difficulty: 'Beginner', minutes: 20,
    description: 'Recognize the pressure, pretext and action behind common phishing messages.',
    category: 'Human defense', icon: 'eye', requiresChallengeRoom: true,
    objectives: ['Spot urgency and emotional pressure', 'Identify the action a message wants'],
    studyGuide: [
      { heading: 'Find the pressure', body: 'Phishing uses urgency, fear, authority, curiosity or secrecy to shorten the time you spend checking. These are reasons to slow down—not proof by themselves.', keyIdeas: ['Deadlines and threats should be checked through a known route.', 'A polished message can still contain a risky request.'] },
      { heading: 'Name the requested action', body: 'Look for the next step the sender wants: sign in, pay, approve, scan, download, reply or share data. Assess the action and process, not only the message’s appearance.', keyIdeas: ['Unexpected payment or account changes need independent verification.', 'Open services through a bookmark or known address.'] }
    ],
    modules: ['pressure-signals', 'pretext-check'], mode: 'easy', focusFamily: 'urgency'
  },
  {
    id: 'email-investigation', title: 'Email Investigation', difficulty: 'Intermediate', minutes: 24,
    description: 'Inspect the sender, headers and message details before deciding what to trust.',
    category: 'Human defense', icon: 'mail', requiresChallengeRoom: true,
    objectives: ['Compare sender and reply-to', 'Inspect message parts and destinations'],
    studyGuide: [
      { heading: 'Read the sender fields', body: 'Compare the visible name, full From address and Reply-To. A mismatch may be legitimate, but it changes where a reply goes and should be explained before you respond.', keyIdeas: ['Display names are not identity checks.', 'Unexpected sender or reply-to changes deserve a second channel check.'] },
      { heading: 'Inspect the request and destination', body: 'Treat visible button text and branding as clues, not guarantees. Preview a destination without opening it, and compare the request with the service’s normal workflow.', keyIdeas: ['The hostname—not the link label—controls the destination.', 'Use the official portal or a saved bookmark for sign-in.'] }
    ],
    modules: ['sender-header', 'message-content'], mode: 'intermediate', focusFamily: 'sender'
  },
  {
    id: 'social-engineering', title: 'Social Engineering', difficulty: 'Intermediate', minutes: 22,
    description: 'Counter impersonation, authority pressure and requests that bypass normal process.',
    category: 'Human defense', icon: 'users', requiresChallengeRoom: true,
    objectives: ['Challenge unusual authority requests', 'Verify through an independent channel'],
    studyGuide: [
      { heading: 'Recognize the pretext', body: 'An attacker may impersonate a leader, colleague, supplier or support agent. Urgency, secrecy and an unusual favor can be more important signals than spelling or tone.', keyIdeas: ['Authority never replaces required approval controls.', 'A familiar voice or name is not enough to verify a high-risk request.'] },
      { heading: 'Verify out of band', body: 'End the message-driven interaction and contact the person using a saved number, known address or approved directory. Follow the normal process even when the request claims to be an exception.', keyIdeas: ['Choose the verification channel yourself.', 'Do not use new contact details supplied in the request.'] }
    ],
    modules: ['authority-requests', 'out-of-band'], mode: 'intermediate', focusFamily: 'authority'
  },
  {
    id: 'links-domains', title: 'Suspicious Links & Domains', difficulty: 'Intermediate', minutes: 24,
    description: 'Read the real destination in links and QR codes without opening them.',
    category: 'Human defense', icon: 'link', requiresChallengeRoom: true,
    objectives: ['Read a URL from its registrable domain', 'Preview QR destinations safely'],
    studyGuide: [
      { heading: 'Read a URL from the right', body: 'In a hostname, the registered domain is near the end, before the path. Extra words to its left can be subdomains; a familiar brand name there does not control the destination.', keyIdeas: ['Check the hostname carefully, character by character.', 'HTTPS encrypts a connection; it does not prove a site is trustworthy.'] },
      { heading: 'Preview before opening', body: 'Use a safe link-preview feature or your organization’s approved tools to inspect a destination. QR codes can hide URLs, so preview them before opening and signing in.', keyIdeas: ['Do not scan-to-sign-in when a known portal is available.', 'If unsure, navigate to the service using its official address.'] }
    ],
    modules: ['url-anatomy', 'qr-review'], mode: 'intermediate', focusFamily: 'links'
  },
  {
    id: 'credential-theft', title: 'Credential Theft', difficulty: 'Intermediate', minutes: 22,
    description: 'Protect passwords, recovery flows and multi-factor approvals from account takeover.',
    category: 'Human defense', icon: 'lock', requiresChallengeRoom: true,
    objectives: ['Recognize credential bait', 'Respond to unexpected MFA prompts'],
    studyGuide: [
      { heading: 'Protect sign-in secrets', body: 'Passwords, recovery codes and one-time codes can grant access to an account. Keep them private, use unique passwords and reach sign-in pages through a trusted route.', keyIdeas: ['Legitimate support should not ask you to disclose a one-time code.', 'A password manager can help prevent reuse across services.'] },
      { heading: 'Treat unexpected prompts as an alert', body: 'Deny sign-in approvals you did not initiate. Secure the account through its official service, review active sessions and report the event using your organization’s process.', keyIdeas: ['Do not approve a prompt just to make notifications stop.', 'Report quickly if you entered credentials on an unexpected page.'] }
    ],
    modules: ['credential-bait', 'mfa-fatigue'], mode: 'hard', focusFamily: 'data'
  },
  {
    id: 'malware-awareness', title: 'Malware Awareness', difficulty: 'Intermediate', minutes: 26,
    description: 'Assess unexpected files and take the right first steps after a risky click.',
    category: 'Human defense', icon: 'file', requiresChallengeRoom: true,
    objectives: ['Recognize risky attachment types', 'Report and contain a suspected incident'],
    studyGuide: [
      { heading: 'Treat unexpected files carefully', body: 'File names and icons can be misleading. Executables, scripts and macro-enabled documents can perform actions when opened; changing a file extension does not make it safe.', keyIdeas: ['Do not enable macros or bypass security warnings for an unexpected file.', 'Verify a file through a known sender channel.'] },
      { heading: 'Report early and preserve context', body: 'If you opened a suspicious attachment or entered credentials, contact IT/security promptly. Share what happened and when; follow the response team’s instructions rather than trying ad-hoc cleanup.', keyIdeas: ['Fast reporting helps responders limit impact.', 'Do not forward suspicious files to other people.'] }
    ],
    modules: ['file-signals', 'incident-response'], mode: 'hard', focusFamily: 'files'
  },
  {
    id: 'advanced-investigation', title: 'Advanced Phishing Investigation', difficulty: 'Advanced', minutes: 30,
    description: 'Correlate evidence, separate suspicious signals from normal context and explain your decision.',
    category: 'Human defense', icon: 'search', requiresChallengeRoom: true,
    objectives: ['Correlate independent evidence', 'Avoid treating one visual cue as proof'],
    studyGuide: [
      { heading: 'Correlate independent signals', body: 'A decision is stronger when several independent facts agree: sender details, request context, destination, timing and expected workflow. Record what you observed before drawing a conclusion.', keyIdeas: ['A single typo, link or logo is not a verdict.', 'Separate observable facts from assumptions.'] },
      { heading: 'Account for legitimate context', body: 'Security investigation is not “everything is phishing.” Check whether the sender, request and destination match a known process, and use a trusted portal when the evidence is incomplete.', keyIdeas: ['Avoid both false alarms and rushed trust.', 'Escalate uncertainty through the approved reporting channel.'] }
    ],
    modules: ['evidence-correlation', 'legitimate-context'], mode: 'hard', focusThemes: ['Payments and invoices', 'HR and payroll', 'Documents and collaboration']
  },
  {
    id: 'network-foundations', title: 'Networks & the Internet', difficulty: 'Beginner', minutes: 18,
    description: 'Understand how devices find services, exchange data and use secure connections.',
    category: 'Core skills', icon: 'network', requiresChallengeRoom: false,
    objectives: ['Follow a request from device to service', 'Explain what DNS and HTTPS do'],
    studyGuide: [
      { heading: 'How a request travels', body: 'Applications send data over networks using agreed protocols. Data is carried in packets with addressing and control information; routers help move those packets between networks.', keyIdeas: ['A packet is one part of a larger exchange.', 'Client and service roles describe who starts and answers a request.'] },
      { heading: 'DNS finds; TLS protects', body: 'DNS helps resolve a domain name to network addresses. HTTPS uses TLS to protect data in transit and authenticate a server certificate; neither guarantees that the service itself is honest.', keyIdeas: ['DNS is not encryption.', 'A valid HTTPS connection does not prove a site is safe.'] }
    ],
    modules: ['network-packets', 'dns-and-https'], mode: 'easy'
  },
  {
    id: 'linux-essentials', title: 'Linux & Command Line', difficulty: 'Beginner', minutes: 20,
    description: 'Learn the filesystem, safe navigation and the permissions that protect shared systems.',
    category: 'Core skills', icon: 'terminal', requiresChallengeRoom: false,
    objectives: ['Navigate files and directories safely', 'Apply the principle of least privilege'],
    studyGuide: [
      { heading: 'Know where you are', body: 'A shell accepts commands that work with the operating system. Start with read-only inspection: `pwd` prints the current directory and `ls` lists directory contents.', keyIdeas: ['Understand a command before running it.', 'Prefer read-only exploration in unfamiliar environments.'] },
      { heading: 'Permissions limit impact', body: 'File permissions control who can read, write or execute an item. Least privilege means each account receives only the access required for its task.', keyIdeas: ['Avoid using administrator privileges for routine work.', 'Restrict write access to the people and services that need it.'] }
    ],
    modules: ['linux-files', 'linux-permissions'], mode: 'easy'
  },
  {
    id: 'web-security', title: 'Web & Application Security', difficulty: 'Intermediate', minutes: 22,
    description: 'Build a defender’s mental model of input validation, sessions and secure-by-default design.',
    category: 'Core skills', icon: 'code', requiresChallengeRoom: false,
    objectives: ['Treat all input as untrusted', 'Protect sessions and authentication'],
    studyGuide: [
      { heading: 'Validate on the server', body: 'Browsers can improve usability with client-side checks, but requests can be changed before they reach an application. Validate data at the server boundary and encode output for its display context.', keyIdeas: ['Treat every external input as untrusted.', 'Validation and output encoding solve related but different problems.'] },
      { heading: 'Protect session tokens', body: 'A session token represents an authenticated user. Use HTTPS and appropriate cookie controls such as Secure, HttpOnly and SameSite; rotate or expire sessions when risk changes.', keyIdeas: ['Do not put session tokens in URLs.', 'Use established frameworks and secure defaults instead of custom crypto.'] }
    ],
    modules: ['web-inputs', 'web-sessions'], mode: 'intermediate'
  },
  {
    id: 'defensive-operations', title: 'Security Operations', difficulty: 'Intermediate', minutes: 22,
    description: 'Read security signals carefully, investigate alerts and choose a safe first response.',
    category: 'Blue team', icon: 'shield', requiresChallengeRoom: false,
    objectives: ['Correlate events from trusted logs', 'Triage without destroying evidence'],
    studyGuide: [
      { heading: 'Build a timeline from trusted logs', body: 'Logs describe events recorded by systems. Compare timestamps, identities, sources, devices and outcomes across reliable sources; note time zones and gaps before deciding what happened.', keyIdeas: ['Keep original records available for responders.', 'A single alert is a lead to investigate, not a complete conclusion.'] },
      { heading: 'Triage safely', body: 'Confirm scope and business impact, document what you observe, and follow the incident playbook. Choose proportionate containment with the response team rather than disabling controls or erasing evidence.', keyIdeas: ['Record actions and reasons as you work.', 'Escalate uncertain or high-impact events promptly.'] }
    ],
    modules: ['log-triage', 'alert-triage'], mode: 'intermediate'
  },
  {
    id: 'digital-forensics', title: 'Digital Forensics & Response', difficulty: 'Intermediate', minutes: 24,
    description: 'Preserve evidence, document your actions and reason from a reliable incident timeline.',
    category: 'Blue team', icon: 'search', requiresChallengeRoom: false,
    objectives: ['Preserve original evidence', 'Use hashes to check integrity'],
    studyGuide: [
      { heading: 'Preserve before analysis', body: 'Follow the approved evidence-handling process. Keep originals intact, record who handled them and when, and work from a verified copy where possible.', keyIdeas: ['Document custody and every action.', 'Avoid cleanup tools or changes that overwrite evidence.'] },
      { heading: 'Use hashes for integrity checks', body: 'A cryptographic hash creates a digest of data. Matching hashes support that two copies have the same contents; a hash does not encrypt a file or prove it is harmless.', keyIdeas: ['Record the algorithm and the values used.', 'Interpret a hash alongside other evidence.'] }
    ],
    modules: ['evidence-preservation', 'hash-integrity'], mode: 'intermediate'
  },
  {
    id: 'cloud-security', title: 'Cloud Security Basics', difficulty: 'Intermediate', minutes: 22,
    description: 'Protect cloud accounts and data with narrow permissions and secure defaults.',
    category: 'Blue team', icon: 'cloud', requiresChallengeRoom: false,
    objectives: ['Limit identities to required access', 'Keep storage private by default'],
    studyGuide: [
      { heading: 'Make identity the control plane', body: 'Cloud access is granted to identities, roles and services. Use named identities, strong authentication and narrowly scoped permissions, then review access as responsibilities change.', keyIdeas: ['Give a service account only the permissions it needs.', 'Separate routine accounts from administrative access.'] },
      { heading: 'Keep data private by default', body: 'Start with storage and services restricted. Grant access to authorized identities, monitor changes and remove permissions that are no longer required.', keyIdeas: ['An unlisted link is still shareable access.', 'Review public exposure and logs as part of normal operations.'] }
    ],
    modules: ['cloud-identity', 'cloud-storage'], mode: 'intermediate'
  },
  {
    id: 'cryptography-privacy', title: 'Cryptography & Privacy', difficulty: 'Beginner', minutes: 18,
    description: 'Know what encryption and hashes can—and cannot—protect in everyday systems.',
    category: 'Core skills', icon: 'lock', requiresChallengeRoom: false,
    objectives: ['Distinguish encryption from hashing', 'Reduce unnecessary data exposure'],
    studyGuide: [
      { heading: 'Encryption and hashing do different jobs', body: 'Encryption protects confidentiality and can be reversed with the right key. A cryptographic hash is designed as a one-way digest, useful for checks such as integrity and password verification when used appropriately.', keyIdeas: ['Never invent your own encryption algorithm.', 'A matching hash does not prove that data is safe or secret.'] },
      { heading: 'Collect less data', body: 'Privacy improves when systems collect only information needed for a clear purpose, protect it appropriately and delete it when no longer required.', keyIdeas: ['Minimize fields and retention.', 'Explain why required information is needed and who can access it.'] }
    ],
    modules: ['crypto-hashing', 'privacy-minimization'], mode: 'easy'
  }
];

export const LEARNING_MODULES = [
  {
    id: 'verify-identity', title: 'Verify the identity', description: 'Names and logos are easy to copy; inspect the full sender address.',
    question: 'A message shows a familiar company logo and display name. What is the strongest next check?',
    options: [['display', 'Trust the display name because the logo is correct'], ['domain', 'Inspect the full sender domain and verify independently'], ['reply', 'Reply to the message and ask if it is genuine']],
    answer: 'domain', explanation: 'Display names and logos can be copied. Check the actual domain and use a channel you already trust.'
  },
  {
    id: 'safe-reporting', title: 'Report safely', description: 'Use your organization’s reporting route rather than spreading a suspicious message.',
    question: 'You receive a suspicious email at school. What is the safest next step?',
    options: [['forward', 'Forward it to classmates so they can inspect it'], ['report', 'Use the official report-phishing process or contact IT'], ['click', 'Open its link in a private browser window']],
    answer: 'report', explanation: 'Report through the approved channel. Forwarding can spread harmful content and opening links increases exposure.'
  },
  {
    id: 'pressure-signals', title: 'Read the pressure', description: 'Urgency, fear and secrecy are reasons to pause and verify.',
    question: 'A message says your account closes in five minutes unless you sign in. What should you do?',
    options: [['rush', 'Use the link quickly to avoid losing access'], ['pause', 'Pause and check the account through its official app or known address'], ['reply', 'Reply asking for more time']],
    answer: 'pause', explanation: 'Artificial deadlines are designed to interrupt careful decisions. Open the service yourself using a known route.'
  },
  {
    id: 'pretext-check', title: 'Test the pretext', description: 'Look at the request and the process it asks you to bypass.',
    question: 'A supplier emails new bank details and asks you to pay today. Which response is best?',
    options: [['pay', 'Pay the invoice because the supplier name is familiar'], ['thread', 'Reply to the email thread to confirm the change'], ['verify', 'Verify the change with a known contact using a separate channel']],
    answer: 'verify', explanation: 'Payment changes need independent verification using contact details you already know.'
  },
  {
    id: 'sender-header', title: 'Inspect sender details', description: 'Compare sender, reply-to and expected communication patterns.',
    question: 'The display name says “Campus IT” but reply-to points to an unrelated domain. What does this suggest?',
    options: [['proof', 'It proves the message is safe because reply-to is visible'], ['mismatch', 'It is a mismatch to investigate before responding'], ['format', 'It is normal and can be ignored']],
    answer: 'mismatch', explanation: 'A sender/reply-to mismatch can redirect replies. Verify through the official support portal or a known contact.'
  },
  {
    id: 'message-content', title: 'Inspect message content', description: 'Visible link text does not prove where a link leads.',
    question: 'A button says “Open the university portal.” Which detail matters most before using it?',
    options: [['label', 'The button wording'], ['color', 'The button color and familiar layout'], ['destination', 'The actual destination domain, checked without opening it']],
    answer: 'destination', explanation: 'Displayed text can differ from the destination. Inspect the URL and use a bookmark or type the known address yourself.'
  },
  {
    id: 'authority-requests', title: 'Challenge authority pressure', description: 'Authority does not replace normal approval and payment controls.',
    question: 'A senior leader asks you to buy gift cards urgently and keep it confidential. What should you do?',
    options: [['follow', 'Follow the request because it came from leadership'], ['verify', 'Verify with the leader through a known channel and follow payment policy'], ['search', 'Search for a similar request online']],
    answer: 'verify', explanation: 'Urgency plus secrecy and an unusual payment request are strong social-engineering signals. Confirm independently.'
  },
  {
    id: 'out-of-band', title: 'Verify out of band', description: 'Choose the verification channel yourself, not from the suspicious message.',
    question: 'Which channel is best for confirming a surprising request from a colleague?',
    options: [['same', 'The phone number included in that message'], ['known', 'A known number, saved contact or in-person check'], ['reply', 'Reply to the same thread and trust the response']],
    answer: 'known', explanation: 'A separate, pre-existing contact route is independent of the message and harder for an impersonator to control.'
  },
  {
    id: 'url-anatomy', title: 'Read URL anatomy', description: 'Identify the domain that actually controls the destination.',
    question: 'In `https://portal.school.example.login-check.example/sign-in`, which is the destination domain?',
    options: [['school', 'school.example'], ['login-check', 'login-check.example'], ['sign-in', 'sign-in']],
    answer: 'login-check', explanation: 'Read the hostname from right to left. The registered-looking host is login-check.example; school.example is only a subdomain label.'
  },
  {
    id: 'qr-review', title: 'Review QR codes', description: 'A QR code hides the destination until a device previews it.',
    question: 'A printed QR code asks you to sign in to view a document. What is the safe approach?',
    options: [['scan', 'Scan it and sign in if the page looks polished'], ['preview', 'Preview the destination first and use a known service address instead'], ['share', 'Send the QR image to a friend to open']],
    answer: 'preview', explanation: 'Preview the destination before opening it. A familiar-looking page does not prove its domain is genuine.'
  },
  {
    id: 'credential-bait', title: 'Protect credentials', description: 'Passwords and one-time codes should never be sent in a message.',
    question: 'A support agent asks you to read them a one-time sign-in code. What should you do?',
    options: [['share', 'Share it if they know your name'], ['deny', 'Do not share it; end the exchange and contact support independently'], ['delay', 'Send it after asking why they need it']],
    answer: 'deny', explanation: 'A one-time code can authorize account access. Legitimate support should not ask you to disclose it.'
  },
  {
    id: 'mfa-fatigue', title: 'Handle unexpected MFA prompts', description: 'Unexpected approval prompts may mean someone has your password.',
    question: 'You receive several MFA approval requests you did not initiate. What is the right response?',
    options: [['approve', 'Approve one to stop the notifications'], ['ignore', 'Deny them, change your password through the official service and report it'], ['wait', 'Wait to see if the requests stop']],
    answer: 'ignore', explanation: 'Deny unexpected prompts and report them. Use the official service to secure the account because the password may be exposed.'
  },
  {
    id: 'file-signals', title: 'Assess attachments', description: 'Unexpected executable or macro-enabled files deserve extra scrutiny.',
    question: 'An unexpected “invoice” arrives as a `.docm` file asking you to enable macros. What should you do?',
    options: [['enable', 'Enable macros so the invoice renders'], ['confirm', 'Do not open it; verify with the sender via a known channel and report it'], ['rename', 'Rename it to `.pdf` before opening']],
    answer: 'confirm', explanation: 'Macro-enabled files can execute code. Do not open unexpected attachments or try to transform them.'
  },
  {
    id: 'incident-response', title: 'Respond to a mistake', description: 'Fast reporting helps security teams limit impact.',
    question: 'You entered your password on a page reached from an unexpected message. What should happen first?',
    options: [['hide', 'Wait and see if anything changes'], ['report', 'Tell IT/security immediately and change the password through the official service'], ['reply', 'Reply to the sender asking them to delete it']],
    answer: 'report', explanation: 'Report promptly so the organization can contain the incident. Change credentials from a trusted route and follow security guidance.'
  },
  {
    id: 'evidence-correlation', title: 'Correlate evidence', description: 'Combine independent indicators rather than relying on one visual cue.',
    question: 'A message has a familiar logo, an unexpected reply-to and a mismatched link domain. How should you decide?',
    options: [['logo', 'Trust it because the logo is familiar'], ['evidence', 'Treat the combined mismatches as evidence and verify independently'], ['grammar', 'Ignore the domains unless spelling is poor']],
    answer: 'evidence', explanation: 'Multiple independent mismatches outweigh copied branding. Preserve the message and verify/report through a trusted route.'
  },
  {
    id: 'legitimate-context', title: 'Respect legitimate context', description: 'Avoid treating every link or polished message as malicious.',
    question: 'A routine course announcement comes from the university’s verified domain and links to the portal you normally use. What is the best assessment?',
    options: [['phish', 'It must be phishing because it contains a link'], ['context', 'The evidence supports legitimacy; use your normal portal route if unsure'], ['ignore', 'Ignore every message with a link']],
    answer: 'context', explanation: 'A link alone does not prove phishing. Assess sender, request and context together, and use the known portal route when in doubt.'
  },
  {
    id: 'network-packets', title: 'How networks move data', description: 'A network request is split into addressed packets that travel between devices and services.',
    question: 'When your browser requests a page, what is a packet?',
    options: [['whole', 'The entire website stored as one file on your device'], ['piece', 'A small addressed piece of data that can travel across the network'], ['password', 'A password that identifies the website']],
    answer: 'piece', explanation: 'Network data is carried in packets. They include addressing and control information so devices can route and reassemble the communication.'
  },
  {
    id: 'dns-and-https', title: 'DNS and HTTPS', description: 'DNS helps find a service; HTTPS protects the connection to the service you reached.',
    question: 'Which statement best describes how a browser finds and securely contacts a website?',
    options: [['reverse', 'DNS encrypts the page and HTTPS converts the domain into an IP address'], ['dns-tls', 'DNS helps resolve a domain; HTTPS uses TLS to protect the connection'], ['trust', 'DNS proves the site is safe and HTTPS makes your browsing anonymous']],
    answer: 'dns-tls', explanation: 'DNS helps resolve a name to a network address. HTTPS uses TLS to protect data in transit and authenticate the server certificate; neither guarantees that a site is trustworthy.'
  },
  {
    id: 'linux-files', title: 'Navigate a Linux filesystem', description: 'Use safe, read-only commands to understand where you are and what is in a directory.',
    question: 'You are learning in a terminal and want to see your current directory without changing or modifying files. Which command is designed for that?',
    options: [['pwd', '`pwd` prints the current working directory'], ['rm', '`rm` prints the current directory'], ['sudo', '`sudo` lists the current directory']],
    answer: 'pwd', explanation: '`pwd` means “print working directory.” It reports your location and does not modify files or grant extra permissions.'
  },
  {
    id: 'linux-permissions', title: 'Permissions and least privilege', description: 'Give each account only the access required for its role.',
    question: 'A shared training file contains no secrets, but every account can edit it. What is the best security improvement?',
    options: [['everyone', 'Keep broad access so nobody is blocked'], ['least', 'Limit write access to the people who maintain the file'], ['admin', 'Give every learner administrator access']],
    answer: 'least', explanation: 'Least privilege reduces accidental changes and limits the impact of a compromised account. Grant only the access each role needs.'
  },
  {
    id: 'web-inputs', title: 'Handle untrusted input', description: 'Input validation and context-aware output encoding reduce common web risks.',
    question: 'A web form accepts comments that are later shown to other visitors. What should a secure application do?',
    options: [['browser', 'Trust the browser to remove anything unsafe'], ['validate', 'Validate input on the server and safely encode it when displayed'], ['hide', 'Hide the comment field but accept the same data in the request']],
    answer: 'validate', explanation: 'Client-side checks improve usability but can be bypassed. Validate on the server and encode output for its display context.'
  },
  {
    id: 'web-sessions', title: 'Authentication and sessions', description: 'Protect session cookies and make it harder for stolen credentials to become account access.',
    question: 'Which choice best protects a web session cookie?',
    options: [['script', 'Make the cookie readable to every page script'], ['secure', 'Use Secure, HttpOnly and appropriate SameSite settings over HTTPS'], ['url', 'Put the session token in the page URL']],
    answer: 'secure', explanation: 'Secure and HttpOnly reduce exposure to network and script access. SameSite helps limit cross-site sending; tokens should not be placed in URLs.'
  },
  {
    id: 'log-triage', title: 'Read security logs', description: 'Use timestamps, sources and outcomes to build a reliable picture of an event.',
    question: 'An account reports an unexpected sign-in. Which evidence is most useful to correlate first?',
    options: [['guess', 'A guess based on the user’s job title'], ['events', 'Time, account, source, device and authentication outcome from trusted logs'], ['delete', 'Delete the sign-in record so it cannot be misused']],
    answer: 'events', explanation: 'Correlate trusted records with timestamps and relevant identifiers. Preserve logs so responders can establish scope and sequence.'
  },
  {
    id: 'alert-triage', title: 'Triage an alert safely', description: 'Validate alert context and preserve the evidence before taking action.',
    question: 'A security alert flags a workstation, but the evidence is incomplete. What is a sound first step?',
    options: [['disable', 'Disable all security tools to see if the alert returns'], ['preserve', 'Record the alert details, preserve relevant evidence and follow the response process'], ['wipe', 'Erase the device immediately without documenting it']],
    answer: 'preserve', explanation: 'Capture the alert context, document actions and follow the incident playbook. Avoid destroying evidence or disabling safeguards.'
  },
  {
    id: 'evidence-preservation', title: 'Preserve digital evidence', description: 'Keep the original intact and document who handled it and when.',
    question: 'You are asked to review a device that may be involved in an incident. What is the safest general approach?',
    options: [['edit', 'Open and reorganize the original files before recording anything'], ['copy', 'Follow the approved process, document custody and analyze a verified copy'], ['clean', 'Run cleanup tools to remove anything suspicious']],
    answer: 'copy', explanation: 'Preserve the source, record custody and actions, and analyze a verified working copy using the approved process.'
  },
  {
    id: 'hash-integrity', title: 'Hashes and integrity', description: 'A cryptographic hash can help detect whether data changed.',
    question: 'A file’s SHA-256 hash is recorded before and after transfer. What can a matching value support?',
    options: [['secret', 'It proves the file is encrypted and confidential'], ['same', 'It supports that the file contents have not changed'], ['safe', 'It proves the file contains no malware']],
    answer: 'same', explanation: 'A matching cryptographic hash is an integrity check. It does not encrypt the file or prove that its contents are safe.'
  },
  {
    id: 'cloud-identity', title: 'Cloud identity and access', description: 'Use named identities, strong sign-in controls and role-based access.',
    question: 'A service account only needs to read one report. Which policy is safest?',
    options: [['admin', 'Give it full account administrator access'], ['broad', 'Give it read access to every storage location'], ['narrow', 'Grant only the required read permission to that report']],
    answer: 'narrow', explanation: 'Use least privilege: grant the narrowest permissions required and review them as the service’s role changes.'
  },
  {
    id: 'cloud-storage', title: 'Secure cloud storage', description: 'Keep data private by default and grant access intentionally.',
    question: 'A team uploads internal notes to a new cloud storage location. What is a safe default?',
    options: [['public', 'Make it public so teammates can find it'], ['private', 'Keep it private and grant access to named, authorized users'], ['link', 'Use an unlisted public link as the only access control']],
    answer: 'private', explanation: 'Default to private, grant access by role or named identity, and review permissions. Unlisted links can still be shared.'
  },
  {
    id: 'crypto-hashing', title: 'Encryption versus hashing', description: 'Encryption is reversible with a key; hashing is designed as a one-way digest.',
    question: 'Which tool is intended to recover the original data when an authorized key is available?',
    options: [['hash', 'A cryptographic hash'], ['encrypt', 'Encryption'], ['checksum', 'Any checksum']],
    answer: 'encrypt', explanation: 'Encryption can be reversed with the correct key. Hashing produces a digest for checks such as integrity and is not a way to recover the input.'
  },
  {
    id: 'privacy-minimization', title: 'Data minimization', description: 'Collect and share only what is needed for a clear purpose.',
    question: 'A sign-up form asks for a learner’s date of birth, home address and phone number, none of which is needed for the course. What is the better design?',
    options: [['keep', 'Collect everything in case it is useful later'], ['minimize', 'Remove unnecessary fields and explain any data that is required'], ['public', 'Show the answers to other learners']],
    answer: 'minimize', explanation: 'Data minimization reduces exposure if information is misused or breached. Collect only what the service needs and explain why.'
  }
];

export const LEVELS = [
  { level: 1, title: 'Beginner', xp: 0 },
  { level: 2, title: 'Explorer', xp: 100 },
  { level: 3, title: 'Investigator', xp: 300 },
  { level: 4, title: 'Analyst', xp: 650 },
  { level: 5, title: 'Defender', xp: 1100 },
  { level: 6, title: 'Specialist', xp: 1750 },
  { level: 7, title: 'Expert', xp: 2600 }
];

export const ACHIEVEMENTS = [
  { id: 'first-investigation', name: 'First Investigation', description: 'Submit your first message investigation.', icon: 'search', xpReward: 20 },
  { id: 'perfect-score', name: 'First Perfect Score', description: 'Earn a perfect score on an investigated message.', icon: 'target', xpReward: 25 },
  { id: 'phishing-spotter', name: 'Phishing Spotter', description: 'Correctly identify five phishing messages.', icon: 'flag', xpReward: 40 },
  { id: 'link-detective', name: 'Link Detective', description: 'Find a planted suspicious link indicator.', icon: 'link', xpReward: 30 },
  { id: 'email-analyst', name: 'Email Analyst', description: 'Complete your first training session.', icon: 'mail', xpReward: 25 },
  { id: 'social-engineer-hunter', name: 'Social Engineer Hunter', description: 'Correctly identify three authority or impersonation signals.', icon: 'eye', xpReward: 35 },
  { id: 'five-challenges', name: 'Five Challenges', description: 'Complete five training sessions.', icon: 'trophy', xpReward: 60 },
  { id: 'ten-challenges', name: 'Ten Challenges', description: 'Complete ten training sessions.', icon: 'award', xpReward: 100 },
  { id: 'first-module', name: 'Knowledge Checked', description: 'Pass a learning module knowledge check.', icon: 'book', xpReward: 20 },
  { id: 'first-path', name: 'Pathfinder', description: 'Complete your first learning path.', icon: 'route', xpReward: 50 },
  { id: 'seven-day-streak', name: 'Seven-Day Streak', description: 'Investigate messages on seven consecutive days.', icon: 'spark', xpReward: 100 },
  { id: 'master-investigator', name: 'Master Investigator', description: 'Complete all eight human-defense investigation paths.', icon: 'shield', xpReward: 200 },
  { id: 'core-explorer', name: 'Cyber Generalist', description: 'Complete three core cybersecurity learning paths.', icon: 'network', xpReward: 75 },
  { id: 'blue-team-analyst', name: 'Blue Team Analyst', description: 'Complete the operations, forensics and cloud security paths.', icon: 'shield', xpReward: 100 },
  { id: 'academy-graduate', name: 'Academy Graduate', description: 'Complete all seven core cybersecurity learning paths.', icon: 'award', xpReward: 200 }
];

export function levelFor(xp) {
  const points = Math.max(0, Number(xp) || 0);
  let current = LEVELS[0];
  let next = null;
  for (let i = 0; i < LEVELS.length; i += 1) {
    if (points >= LEVELS[i].xp) current = LEVELS[i];
    else { next = LEVELS[i]; break; }
  }
  const progress = next
    ? Math.round(((points - current.xp) / (next.xp - current.xp)) * 100)
    : 100;
  return { ...current, currentXp: points, nextLevelXp: next?.xp ?? null, nextLevel: next?.level ?? null, progress };
}
