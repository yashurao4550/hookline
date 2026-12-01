// Server-owned learning curriculum. Quiz answers never leave the backend catalog.
export const LEARNING_PATHS = [
  {
    id: 'fundamentals', title: 'Cybersecurity Fundamentals', difficulty: 'Beginner', minutes: 18,
    description: 'Build the everyday habits that protect accounts, devices and the people around you.',
    objectives: ['Verify identity before acting', 'Report suspicious messages safely'],
    modules: ['verify-identity', 'safe-reporting'], mode: 'easy', focusFamily: 'sender'
  },
  {
    id: 'phishing', title: 'Phishing Fundamentals', difficulty: 'Beginner', minutes: 20,
    description: 'Recognize the pressure, pretext and action behind common phishing messages.',
    objectives: ['Spot urgency and emotional pressure', 'Identify the action a message wants'],
    modules: ['pressure-signals', 'pretext-check'], mode: 'easy', focusFamily: 'urgency'
  },
  {
    id: 'email-investigation', title: 'Email Investigation', difficulty: 'Intermediate', minutes: 24,
    description: 'Inspect the sender, headers and message details before deciding what to trust.',
    objectives: ['Compare sender and reply-to', 'Inspect message parts and destinations'],
    modules: ['sender-header', 'message-content'], mode: 'intermediate', focusFamily: 'sender'
  },
  {
    id: 'social-engineering', title: 'Social Engineering', difficulty: 'Intermediate', minutes: 22,
    description: 'Counter impersonation, authority pressure and requests that bypass normal process.',
    objectives: ['Challenge unusual authority requests', 'Verify through an independent channel'],
    modules: ['authority-requests', 'out-of-band'], mode: 'intermediate', focusFamily: 'authority'
  },
  {
    id: 'links-domains', title: 'Suspicious Links & Domains', difficulty: 'Intermediate', minutes: 24,
    description: 'Read the real destination in links and QR codes without opening them.',
    objectives: ['Read a URL from its registrable domain', 'Preview QR destinations safely'],
    modules: ['url-anatomy', 'qr-review'], mode: 'intermediate', focusFamily: 'links'
  },
  {
    id: 'credential-theft', title: 'Credential Theft', difficulty: 'Intermediate', minutes: 22,
    description: 'Protect passwords, recovery flows and multi-factor approvals from account takeover.',
    objectives: ['Recognize credential bait', 'Respond to unexpected MFA prompts'],
    modules: ['credential-bait', 'mfa-fatigue'], mode: 'hard', focusFamily: 'data'
  },
  {
    id: 'malware-awareness', title: 'Malware Awareness', difficulty: 'Intermediate', minutes: 26,
    description: 'Assess unexpected files and take the right first steps after a risky click.',
    objectives: ['Recognize risky attachment types', 'Report and contain a suspected incident'],
    modules: ['file-signals', 'incident-response'], mode: 'hard', focusFamily: 'files'
  },
  {
    id: 'advanced-investigation', title: 'Advanced Phishing Investigation', difficulty: 'Advanced', minutes: 30,
    description: 'Correlate evidence, separate suspicious signals from normal context and explain your decision.',
    objectives: ['Correlate independent evidence', 'Avoid treating one visual cue as proof'],
    modules: ['evidence-correlation', 'legitimate-context'], mode: 'hard', focusThemes: ['Payments and invoices', 'HR and payroll', 'Documents and collaboration']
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
  { id: 'master-investigator', name: 'Master Investigator', description: 'Complete all eight Hookline learning paths.', icon: 'shield', xpReward: 200 }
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
