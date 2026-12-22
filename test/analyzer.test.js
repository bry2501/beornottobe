'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { analyze, drafts, ORDER } = require('../analyzer.js');
const { TYPES, SAMPLE } = require('../content.js');

const show = (text, opts) => analyze(text, opts).hits
  .map(h => `${h.text}:${h.category}${h.confidence === 'maybe' ? '?' : ''}`).join(' ');
const table = (name, rows, opts) => test(name, async t => {
  for (const [text, want] of rows) await t.test(text, () => assert.equal(show(text, opts), want));
});

table('spec sentences', [
  ['Our new clinic is the best in the region.', 'is:identity'],
  ['The staff is friendly.', 'is:predication'],
  ['The waiting room is never crowded.', 'is:passive'],
  ['There are three locations.', 'are:existence'],
  ['Each one is open on weekends.', 'is:predication'],
  ['Appointments are booked online.', 'are:passive'],
  ["You're always in control.", "You're:location"],
  ['Dr. Alvarez, who has been practicing for twenty years', 'been:progressive'],
  ['She is a specialist in sports medicine.', 'is:identity'],
  ["She's currently accepting new patients.", "She's:progressive"],
  ['Is it true?', 'Is:predication'],
  ['What is it?', 'is:identity'],
  ['I think, therefore I am.', 'am:existence'],
  ['The report is to be finished by Friday.', 'is:modal be:passive'],
  ['The keys are on the table.', 'are:location'],
  ["It's been a long week.", 'been:identity'],
  ["The company's based in Ohio.", "company's:passive?"],
  ["John's car broke.", ''],
  ["Let's go.", ''],
  ['Better care is waiting for you.', 'is:progressive'],
  ["He isn't here.", "isn't:location"],
  ['Where is it?', 'is:location'],
  ['The meeting is interesting.', 'is:predication'],
  ['You are to report at noon.', 'are:modal'],
  ['data, which are then re-made', 'are:passive'],
  ['text is traditionally engaged', 'is:passive'],
]);
table('stand-ins', [['It seems like the obvious choice.', 'seems:watch']], { watch: true });
table('stand-ins stay off by default', [['It seems like the obvious choice.', '']]);

table('words that only look like "to be"', [
  ['She studies modern art.', ''],
  ['Thou art my friend.', 'art:identity'],
  ['We open at 10 am daily.', ''],
  ['He listens to AM radio.', ''],
  ["Today's meeting ran long.", ''],
  ["Someone's car blocked the drive.", ''],
  ["One's own home matters.", ''],
  ["She's always been kind.", 'been:predication'],
  ["It's become a habit.", ''],
  ["I ain't got time.", ''],
  ['See https://is.example.com/are/be for more.', ''],
]);
table("ambiguous 's and nouns", [
  ["John's ready.", "John's:predication?"],
  ["John's good friend left.", ''],
  ["Everything's fine.", "Everything's:predication"],
  ["Someone's at the door.", "Someone's:location?"],
  ["She's written a book.", "She's:passive?"],
  ['Every human being needs sleep.', 'being:predication?'],
]);
table('spelling variants', [
  ['It isn’t true.', 'isn’t:predication'],
  ['They arent ready.', 'arent:predication'],
  ['’Tis a pity.', 'Tis:identity'],
  ['José is a doctor.', 'is:identity'],
]);
table('existence', [
  ['There will be three sessions.', 'be:existence'],
  ['There really is a problem.', 'is:existence'],
  ["There's a problem.", "There's:existence"],
  ['Are there any seats?', 'Are:existence'],
  ['To be or not to be.', 'be:existence be:existence'],
  ['No, it is not.', 'is:existence'],
]);
table('questions', [
  ['Is the staff friendly?', 'Is:predication'],
  ['Are the keys on the table?', 'Are:location'],
  ['Was the report written?', 'Was:passive'],
  ['Is John a doctor?', 'Is:identity'],
  ['Where is the station?', 'is:location'],
  ['When was the house built?', 'was:passive'],
  ["What's he doing?", "What's:progressive"],
  ['But is it true?', 'is:predication'],
]);
table('complements', [
  ['Whales are mammals.', 'are:identity'],
  ['They are good friends.', 'are:identity'],
  ['The rooms are warm.', 'are:predication'],
  ['The total is 300.', 'is:identity'],
  ['The house is 40 years old.', 'is:identity'],
  ['The bridge is being rebuilt.', 'is:progressive being:passive'],
  ['It is no joke.', 'is:identity'],
  ['The tool is used daily.', 'is:passive'],
]);

test('sentence splitting', async t => {
  const rows = [
    ['Dr. Alvarez left. She waved.', 2], ['J. K. Rowling wrote it.', 1], ['Bring pens, paper, etc. to class.', 1],
    ['Use fruit, e.g. apples. Wash it.', 2], ['He chose plan B. The rest left.', 2], ['One\nTwo', 2],
    ['Wait... what? Yes!', 3], ['', 0], ['I bought No. 5 today.', 1], ['Not only you and I. We all go.', 2],
  ];
  for (const [text, n] of rows) await t.test(text || '(empty)', () => assert.equal(analyze(text).sentences, n));
});

test('hits and ranges point at the right text', () => {
  const text = 'Hello.\n\n- 3 dogs are here. “It is late,” she said.\n';
  const r = analyze(text);
  assert.deepEqual(r.ranges.map(x => text.slice(x.start, x.end)), ['Hello.', '3 dogs are here.', '“It is late,” she said.']);
  for (const h of r.hits) assert.equal(text.slice(h.start, h.end), h.text);
  assert.deepEqual(r.hits.map(h => h.sentence), [1, 2]);
});

test('rewrite drafts', async t => {
  const rows = [
    ['The keys are on the table.', 'The keys sit on the table.'],
    ['The waiting room is never crowded.', 'The waiting room never gets crowded.'],
    ["She's currently accepting new patients.", 'She currently keeps accepting new patients.'],
    ['He has been waiting.', 'He has kept waiting.'],
    ['You are to report at noon.', 'You must report at noon.'],
    ["I'm going to call her.", 'I will call her.'],
    ['There are three options.', 'There exist three options.'],
    ['Our clinic is the best.', 'Our clinic counts as the best.'],
    ['Is it true?', undefined], ["He isn't here.", undefined], ['It is not true.', undefined], ['What is it?', undefined],
  ];
  for (const [text, want] of rows) await t.test(text, () => {
    const r = analyze(text), d = drafts(text, r, r.hits[0]);
    assert.equal(d[0] && d[0].sentence, want);
  });
  await t.test('every draft for the sample removes a violation', () => {
    const r = analyze(SAMPLE);
    for (const h of r.hits) for (const d of drafts(SAMPLE, r, h)) {
      const before = r.hits.filter(x => x.sentence === h.sentence).length;
      assert.equal(analyze(d.sentence).hits.length, before - 1, d.sentence);
    }
  });
});

test('help examples follow E-Prime themselves', () => {
  assert.deepEqual(Object.keys(TYPES), ORDER);
  for (const type of Object.values(TYPES)) {
    for (const after of [type.example[1], ...type.rewrites.map(r => r[3])]) {
      const unquoted = after.replace(/“[^”]*”/g, 'it'); // “to be” mentioned, not used
      assert.equal(show(unquoted), '', after);
    }
  }
});

test('long text stays fast', () => {
  const text = (SAMPLE + '\n\n').repeat(500); // about 65,000 words
  const t0 = performance.now();
  analyze(text);
  assert.ok(performance.now() - t0 < 3000);
});
