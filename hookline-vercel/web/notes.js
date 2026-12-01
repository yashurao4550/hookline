const VERDICT = { phish: 'phishing', safe: 'legitimate' };

const BANDS = [
  { min: 90, tone: 'mint', title: 'Sharp eye', line: 'You read the message rather than the name. Keep inspecting the sender and the destination and this becomes automatic.' },
  { min: 75, tone: 'blue', title: 'Solid session', line: 'The pattern is there. A little more inspection on the parts you skipped will turn recognition into habit.' },
  { min: 60, tone: 'warn', title: 'Getting there', line: 'You caught the big picture but missed details. Slow down on the sender, the destination and what the message asks for.' },
  { min: 0, tone: 'coral', title: 'Worth another pass', line: 'This is exactly why the lab exists. Read the debrief below, then run another session while it is fresh.' }
];

export function buildNotes({ me, session, families = [] }) {
  const items = (session.items || []).filter(item => item.answer);
  const answers = items.map(item => item.answer);
  const score = answers.length ? Math.round(answers.reduce((sum, a) => sum + a.score, 0) / answers.length) : 0;
  const caught = answers.filter(a => a.correct).length;
  const found = answers.reduce((sum, a) => sum + a.indicatorsFound, 0);
  const total = answers.reduce((sum, a) => sum + a.indicatorsTotal, 0);
  const falseFlags = answers.reduce((sum, a) => sum + a.falseFlags.length, 0);
  const hints = answers.filter(a => a.hintUsed).length;
  const band = BANDS.find(entry => score >= entry.min);

  const familyStats = new Map();
  for (const item of items) {
    for (const result of item.answer.results) {
      const entry = familyStats.get(result.family) || { id: result.family, total: 0, found: 0 };
      entry.total += 1;
      if (result.found) entry.found += 1;
      familyStats.set(result.family, entry);
    }
  }
  const familyInfo = id => families.find(family => family.id === id) || { label: id, tip: '' };
  const weak = [...familyStats.values()]
    .filter(entry => entry.total > 0 && entry.found / entry.total < 0.6)
    .sort((a, b) => a.found / a.total - b.found / b.total)
    .slice(0, 3)
    .map(entry => ({ ...entry, ...familyInfo(entry.id), rate: Math.round((entry.found / entry.total) * 100) }));

  const wrong = items.filter(item => !item.answer.correct).map(item => {
    const answer = item.answer;
    const reveal = item.reveal || {};
    const missed = answer.results.filter(result => !result.found).map(result => {
      const flag = reveal.flags?.[result.target];
      return {
        label: result.label,
        family: familyInfo(result.family).label,
        explain: flag?.explain || '',
        verify: flag?.verify || ''
      };
    });
    return {
      title: reveal.title || 'Question',
      theme: reveal.theme || '',
      actual: VERDICT[reveal.risk] || reveal.risk,
      chosen: VERDICT[answer.verdict] || answer.verdict,
      missed,
      lesson: reveal.lesson || '',
      risk: reveal.risk
    };
  });

  const foundFlags = [];
  for (const item of items) {
    const reveal = item.reveal || {};
    for (const result of item.answer.results) {
      if (result.found) foundFlags.push({ label: result.label, family: familyInfo(result.family).label, target: result.target, title: reveal.title });
    }
  }

  const checklist = [];
  const weakIds = new Set(weak.map(entry => entry.id));
  if (weakIds.has('sender')) checklist.push('Read the domain in the address, not the display name. A borrowed name is the easiest thing to fake.');
  if (weakIds.has('links')) checklist.push('Treat every button and QR code as a link. Open the destination from your own bookmark instead.');
  if (weakIds.has('urgency')) checklist.push('Treat deadlines and lockout threats as a signal to slow down, never to hurry.');
  if (weakIds.has('files')) checklist.push('Check the file type before opening. An invoice is not a ZIP and voicemail is not HTML.');
  if (weakIds.has('data')) checklist.push('Ask what data is being collected. Payments and credentials never belong in a reply.');
  if (weakIds.has('authority')) checklist.push('Verify unusual instructions on a channel you chose, using a number you already have.');
  if (checklist.length < 3) checklist.push('Name the one part of a message you can always check: the real destination of a link.');
  if (checklist.length < 3) checklist.push('When something feels rushed or secret, that feeling is evidence — pause and verify.');
  checklist.push('If you are still unsure, report the message instead of answering it.');
  const finalChecklist = checklist.slice(0, 5);

  const sections = [
    {
      heading: 'How this session went',
      paragraphs: [
        `${band.title}. You averaged ${score} points across ${items.length} questions, read the verdict correctly ${caught} of ${items.length} times, and found ${found} of ${total} planted signals.`
      ]
    }
  ];

  if (foundFlags.length) {
    sections.push({
      heading: 'What you spotted',
      paragraphs: [],
      bullets: foundFlags.map(flag => `${flag.label} — ${flag.family}${flag.title ? ` (${flag.title})` : ''}`)
    });
  }

  if (wrong.length) {
    sections.push({
      heading: 'Questions to revisit',
      paragraphs: [],
      items: wrong.map(entry => ({
        title: entry.title,
        lines: [
          `You chose “${entry.chosen}”; this message was ${entry.actual}.`,
          ...entry.missed.map(missed => `Missed: ${missed.label} (${missed.family}). ${missed.explain}${missed.verify ? ` Check: ${missed.verify}` : ''}`),
          entry.missed.length ? '' : entry.risk === 'safe'
            ? 'This message carried no planted signals. Read what it is asking for: this one asked for nothing, so there was nothing to act on.'
            : 'You found the red flags but chose the wrong verdict: when the signals are there, trust what they add up to.',
          entry.lesson ? `Takeaway: ${entry.lesson}` : ''
        ].filter(Boolean)
      }))
    });
  } else {
    sections.push({ heading: 'Questions to revisit', paragraphs: ['Nothing to revisit — every verdict was correct. Try a longer session or raise the difficulty in Admin.'] });
  }

  if (weak.length) {
    sections.push({
      heading: 'Patterns that still catch you',
      paragraphs: [],
      bullets: weak.map(entry => `${entry.label} — found ${entry.found} of ${entry.total}. ${entry.tip || 'Keep inspecting this part before you decide.'}`)
    });
  }

  if (falseFlags) {
    sections.push({
      heading: 'False alarms',
      paragraphs: [`You flagged ${falseFlags} part${falseFlags === 1 ? '' : 's'} that carried no planted signal. That is not a failure — it is how you learn which details are normal for a message. In a real inbox, over-flagging costs you a report someone has to read.`]
    });
  }

  if (hints) {
    sections.push({
      heading: 'Hints',
      paragraphs: [`You used ${hints} hint${hints === 1 ? '' : 's'}. Hints are free of judgement here, but try the next session without one: the point is to build the reflex, not to find the answer.`]
    });
  }

  sections.push({ heading: 'Your checklist for next time', paragraphs: [], bullets: finalChecklist });

  return {
    score,
    tone: band.tone,
    title: `${band.title} · ${score} points`,
    sections,
    meta: { caught, total: items.length, found, flags: total, falseFlags, hints }
  };
}

export function notesToText(notes, profile, when) {
  const lines = [`Hookline session notes`, `${profile?.displayName || 'Trainee'}${profile?.department ? ` · ${profile.department}` : ''}`, when, '', notes.title, ''];
  for (const section of notes.sections) {
    lines.push(section.heading.toUpperCase());
    for (const paragraph of section.paragraphs || []) lines.push(paragraph);
    for (const bullet of section.bullets || []) lines.push(`• ${bullet}`);
    for (const item of section.items || []) {
      lines.push(`• ${item.title}`);
      for (const line of item.lines) lines.push(`  ${line}`);
    }
    lines.push('');
  }
  lines.push('Safe training sandbox: every message in this lab is fictional and uses reserved .example domains.');
  return lines.join('\n');
}
