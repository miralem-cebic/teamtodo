import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadInboxRead, useInboxRead } from '../../src/features/inbox/inbox';
import { loadSeen } from '../../src/lib/notifications';
import { StorageDir } from '../../src/data/fs/storageFs';
import { parseEmergencyCopy } from '../../src/data/persister';
import { readPrefs } from '../../src/store/prefs';

// Values in localStorage are untrusted input like the data folder: another version of the app,
// an extension or a person in the developer tools can leave anything there (baseline rule TS-022).

function memoryStorage(entries: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(entries));
  return {
    get length() {
      return items.size;
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => {
      items.delete(key);
    },
    setItem: (key, value) => {
      items.set(key, String(value));
    },
  };
}

let storage: Storage;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('inbox read state', () => {
  const KEY = 'teamtodo.inbox.w1.me';

  it('opens with nothing read when the stored list is not a list', () => {
    storage.setItem(KEY, JSON.stringify({ readBefore: '2026-12-01T00:00:00.000Z', read: 5 }));
    expect(() => loadInboxRead('w1', 'me')).not.toThrow();
    expect(useInboxRead.getState().read).toEqual(new Set());
    expect(useInboxRead.getState().readBefore).toBe('2026-12-01T00:00:00.000Z');
  });

  it('keeps only the string IDs and a string date', () => {
    storage.setItem(KEY, JSON.stringify({ readBefore: 42, read: ['c1', 7, null, 'c2'] }));
    loadInboxRead('w1', 'me');
    expect(useInboxRead.getState().read).toEqual(new Set(['c1', 'c2']));
    expect(useInboxRead.getState().readBefore).toBe('');
  });

  it('ignores a value that is not an object', () => {
    for (const raw of ['null', '"text"', '[1,2]', '{broken']) {
      storage.setItem(KEY, raw);
      loadInboxRead('w1', 'me');
      expect(useInboxRead.getState()).toMatchObject({ key: KEY, readBefore: '', read: new Set() });
    }
  });
});

describe('seen notifications', () => {
  const KEY = 'teamtodo.notified.v1';

  it('keeps only the string keys of the stored list', () => {
    storage.setItem(KEY, JSON.stringify([1, 'assigned:a1', null, 'today:t1:2026-12-03']));
    expect(loadSeen()).toEqual(new Set(['assigned:a1', 'today:t1:2026-12-03']));
  });

  it('starts empty when the stored value is not a list', () => {
    for (const raw of ['"assigned:a1"', '{"0":"x"}', '7', '{broken']) {
      storage.setItem(KEY, raw);
      expect(loadSeen()).toEqual(new Set());
    }
  });
});

describe('test-mode folder in localStorage', () => {
  it('refuses a damaged file entry instead of returning its content', async () => {
    const dir = new StorageDir(storage, 'ns');
    for (const raw of ['null', '{"c":5,"m":1}', '{"c":"x","m":"soon"}', '{broken']) {
      storage.setItem('ns:f:a.json', raw);
      const file = await dir.getFileHandle('a.json');
      await expect(file.getFile()).rejects.toMatchObject({ name: 'NotReadableError' });
    }
  });

  it('overwrites a damaged file entry', async () => {
    const dir = new StorageDir(storage, 'ns');
    storage.setItem('ns:f:a.json', 'null');
    const file = await dir.getFileHandle('a.json');
    const writable = await file.createWritable();
    await writable.write('{"ok":true}');
    await writable.close();
    expect(await (await file.getFile()).text()).toBe('{"ok":true}');
  });
});

describe('emergency copy envelope', () => {
  it('reads a well-formed copy', () => {
    const raw = JSON.stringify({ at: '2026-12-03T10:00:00.000Z', workspaceId: 'w1', tasks: [{ id: 't1' }] });
    expect(parseEmergencyCopy(raw)).toEqual({ workspaceId: 'w1', tasks: [{ id: 't1' }] });
  });

  it('returns null for anything else', () => {
    for (const raw of [null, '{broken', 'null', '[]', '{"workspaceId":1,"tasks":[]}', '{"workspaceId":"w1","tasks":"abc"}', '{"tasks":[]}']) {
      expect(parseEmergencyCopy(raw)).toBeNull();
    }
  });
});

describe('preferences', () => {
  const KEY = 'teamtodo.prefs.v1';

  it('falls back per field when a stored field has the wrong shape', () => {
    storage.setItem(KEY, JSON.stringify({ view: null, layout: null, settings: 5, collapsed: 'x', expanded: [], language: 'xx', palette: 'neon', notifications: 'yes' }));
    expect(readPrefs()).toEqual({ view: { type: 'my' }, layout: {}, settings: {}, collapsed: {}, expanded: {} });
  });

  it('keeps the valid values and drops the invalid ones', () => {
    storage.setItem(
      KEY,
      JSON.stringify({
        view: { type: 'project', id: 'p1' },
        layout: { p1: 'board', my: 'grid' },
        settings: { my: { group: 'tag', sort: 'bogus', status: ['todo', 'later', 'done'], assignee: 'u1', tag: 3 }, p1: 'x' },
        collapsed: { 'my:due': { overdue: true, today: 'yes' }, other: null },
        expanded: { t1: true, t2: 1 },
        showActivity: false,
        inboxUnreadOnly: true,
        language: 'de',
        palette: 'pink',
        notifications: true,
      }),
    );
    expect(readPrefs()).toEqual({
      view: { type: 'project', id: 'p1' },
      layout: { p1: 'board' },
      settings: { my: { group: 'tag', status: ['todo', 'done'], assignee: 'u1' } },
      collapsed: { 'my:due': { overdue: true } },
      expanded: { t1: true },
      showActivity: false,
      inboxUnreadOnly: true,
      language: 'de',
      palette: 'pink',
      notifications: true,
    });
  });

  it('refuses a project view without a valid ID', () => {
    storage.setItem(KEY, JSON.stringify({ view: { type: 'project', id: '__proto__' } }));
    expect(readPrefs().view).toEqual({ type: 'my' });
  });
});
