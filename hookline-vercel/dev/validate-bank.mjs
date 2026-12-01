import { QUESTION_BANK, BANK_VERSION } from '../functions/question-bank.mjs';
import { validateQuestion, renderQuestion, makeScope, scoreAnswer, publicMessage, revealOf, partsOf } from '../functions/training.mjs';

let bad = 0;
const ids = new Set();
const spread = { 1: 0, 2: 0, 3: 0 };
const risks = { phish: 0, safe: 0 };
const channels = { email: 0, sms: 0 };
let varCount = 0;

for (const raw of QUESTION_BANK) {
  const { question, errors } = validateQuestion(raw);
  if (ids.has(raw.id)) console.log(`DUPLICATE id ${raw.id}`);
  ids.add(raw.id);
  if (errors.length) {
    bad += 1;
    console.log(`\n✗ ${raw.id}`);
    for (const error of errors) console.log(`   ${error}`);
    continue;
  }
  spread[question.difficulty] += 1;
  risks[question.risk] += 1;
  channels[question.channel] += 1;
  if (question.vars) varCount += 1;

  const flags = partsOf(question).filter(part => part.flag).length;
  const neutral = partsOf(question).filter(part => !part.flag).length;
  if (question.risk === 'phish' && neutral < 1) console.log(`! ${question.id}: no unflagged part`);
  if (question.risk === 'phish' && (flags < 2 || flags > 5)) console.log(`! ${question.id}: ${flags} flags`);

  // Render with a fixed scope and check the full scoring round trip.
  const scope = makeScope(question.vars, { name: 'Alex Morgan', rng: () => 0.5 });
  const rendered = renderQuestion(question, scope);
  const message = publicMessage(rendered);
  const reveal = revealOf(rendered);
  const text = JSON.stringify(message);
  if (text.includes('{{')) console.log(`✗ ${question.id}: unrendered placeholder`);
  if (!message.body.length) console.log(`✗ ${question.id}: empty body`);

  const good = scoreAnswer(rendered, question.risk, partsOf(rendered).filter(p => p.flag).map(p => p.target), {});
  if (!good.correct || good.score !== 100) console.log(`✗ ${question.id}: perfect answer scored ${good.score}`);
  const wrong = scoreAnswer(rendered, question.risk === 'phish' ? 'safe' : 'phish', [], {});
  if (wrong.correct || wrong.score !== 0) console.log(`✗ ${question.id}: wrong answer scored ${wrong.score}`);
  const hinted = scoreAnswer(rendered, question.risk, [], { hintUsed: true, hintPenalty: 10 });
  if (question.risk === 'phish' && hinted.score >= good.score) console.log(`! ${question.id}: hint penalty not applied`);
  if (!reveal.flags || (question.risk === 'safe' && Object.keys(reveal.flags).length)) console.log(`✗ ${question.id}: reveal flags wrong`);
}

console.log(`\nBANK_VERSION ${BANK_VERSION} · ${QUESTION_BANK.length} questions · ${bad} invalid`);
console.log(`risk ${JSON.stringify(risks)} · difficulty ${JSON.stringify(spread)} · channel ${JSON.stringify(channels)} · with vars ${varCount}`);
if (risks.phish !== 24 || risks.safe !== 12) console.log('! expected 24 phish and 12 safe');
process.exitCode = bad ? 1 : 0;
