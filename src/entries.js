const journalEntries = (() => {
  'use strict';

  function search(entries, world, query, formatDate) {
    const needle = query.trim().toLowerCase();
    return entries.filter(item => !item.parent &&
      (world === 'mirror' || world === item.world) &&
      [item.title, item.notes, item.question, formatDate(item.created)]
        .join(' ').toLowerCase().includes(needle));
  }

  function isAnswerLocked(entry, now) {
    return entry?.due > now;
  }

  function create({ world, parent, title, notes, question, seconds, due, created, newId }) {
    const questionText = parent ? '' : question.trim();
    return {
      id: parent ? 'reply-' + parent.id : newId(),
      world: parent?.world ?? world,
      parent: parent?.id ?? null,
      title: title.trim(),
      question: questionText,
      notes: notes.trim(),
      created,
      seconds: questionText && seconds !== '' ? Number(seconds) : null,
      due: questionText && due ? new Date(due).getTime() : null
    };
  }

  return { search, isAnswerLocked, create };
})();
