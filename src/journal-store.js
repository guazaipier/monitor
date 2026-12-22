const journalStore = (() => {
  'use strict';

  const db = new Promise((resolve, reject) => {
    const request = indexedDB.open('facing-journal', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('entries', { keyPath: 'id' });
      request.result.createObjectStore('videos');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  async function read(store, key) {
    const connection = await db;
    return new Promise((resolve, reject) => {
      const records = connection.transaction(store).objectStore(store);
      const request = key === undefined ? records.getAll() : records.get(key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function saveRecord(entry, video) {
    const connection = await db;
    return new Promise((resolve, reject) => {
      const transaction = connection.transaction(['entries', 'videos'], 'readwrite');
      transaction.oncomplete = resolve;
      transaction.onabort = () => reject(transaction.error);
      transaction.objectStore('entries').add(entry);
      transaction.objectStore('videos').add(video, entry.id);
    });
  }

  return { readEntries: () => read('entries'), readVideo: id => read('videos', id), saveRecord };
})();
