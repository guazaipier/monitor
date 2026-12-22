const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const script = readFileSync(path.join(__dirname, '../src/entries.js'), 'utf8');
const entries = vm.runInNewContext(script + '\njournalEntries');

test('searches original records by world, text, and date', () => {
  const records = [
    { id: 'past', world: 'past', title: 'Morning', notes: '散步', created: 1 },
    { id: 'future', world: 'future', title: '晚间记录', question: '散步吗？', created: 2 },
    { id: 'reply-past', world: 'past', parent: 'past', title: '散步的回答', created: 3 }
  ];
  const formatDate = time => 'date-' + time;
  const searchIds = (world, query) =>
    Array.from(entries.search(records, world, query, formatDate), entry => entry.id);

  assert.deepEqual(searchIds('mirror', ' 散步 '), ['past', 'future']);
  assert.deepEqual(searchIds('past', 'MORNING'), ['past']);
  assert.deepEqual(searchIds('future', 'date-2'), ['future']);
  assert.deepEqual(searchIds('past', 'date-2'), []);
  assert.deepEqual(searchIds('mirror', ''), ['past', 'future']);
});

test('preserves recording metadata and opens an answer at the scheduled time', () => {
  const due = '2026-12-14T18:00';
  const deadline = new Date(due).getTime();
  const input = {
    world: 'past',
    title: ' 记录 ',
    notes: ' 反思 ',
    question: ' 还记得吗？ ',
    seconds: '0',
    due,
    created: deadline - 60000,
    newId: () => 'entry-id'
  };
  const original = entries.create(input);
  assert.deepEqual({ ...original }, {
    id: 'entry-id',
    world: 'past',
    parent: null,
    title: '记录',
    question: '还记得吗？',
    notes: '反思',
    created: input.created,
    seconds: 0,
    due: deadline
  });

  assert.equal(entries.isAnswerLocked(original, deadline - 1), true);
  assert.equal(entries.isAnswerLocked(original, deadline), false);

  const reply = entries.create({
    ...input, world: 'mirror', parent: original, title: ' 回答 ', created: deadline
  });
  assert.deepEqual({ ...reply }, {
    id: 'reply-entry-id',
    world: 'past',
    parent: 'entry-id',
    title: '回答',
    question: '',
    notes: '反思',
    created: deadline,
    seconds: null,
    due: null
  });
  assert.equal(entries.isAnswerLocked(reply, deadline), false);

  const unprompted = entries.create({ ...input, question: ' ' });
  assert.equal(unprompted.seconds, null);
  assert.equal(unprompted.due, null);
});
