import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { recoverEmergencyCopy } from '../../src/app/session';
import { EMERGENCY_KEY, LEGACY_EMERGENCY_KEY } from '../../src/data/persister';
import { makeTask } from '../../src/data/schema';
import type { Task } from '../../src/data/types';
import { resetApp, takeTouchedTasks, useApp } from '../../src/store/appStore';
import { memoryStorage } from './memoryStorage';

// LOC-007: unsaved tasks are kept in localStorage when the folder cannot be reached (persister.ts).
// The next time the folder is opened, recoverEmergencyCopy() puts them back without losing newer data.

const W = 'w1';
const T0 = '2026-12-01T08:00:00.000Z';
const T1 = '2026-12-01T09:00:00.000Z';
const T2 = '2026-12-01T10:00:00.000Z';
const T3 = '2026-12-01T11:00:00.000Z';

const task = (id: string, fields: Partial<Task> = {}): Task =>
  makeTask({ id, title: `Task ${id}`, createdBy: 'u1', createdAt: T0, order: 1, ...fields } as Partial<Task> & { createdBy: Task['createdBy'] });

let storage: Storage;

/** The tasks that were loaded from the folder */
function folder(...tasks: Task[]) {
  useApp.setState({ tasks: Object.fromEntries(tasks.map((t) => [t.id, t])) });
  takeTouchedTasks();
}

/** The emergency copy as the persister writes it */
function emergencyCopy(tasks: unknown[], workspaceId = W, key = EMERGENCY_KEY) {
  storage.setItem(key, JSON.stringify({ at: T3, workspaceId, tasks }));
}

const current = (id: string) => useApp.getState().tasks[id];

beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
  resetApp();
  takeTouchedTasks();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('recoverEmergencyCopy', () => {
  it('restores a task that is newer in the copy and marks it for saving', () => {
    folder(task('a', { title: 'Saved', fieldUpdatedAt: { title: T1 } }));
    emergencyCopy([task('a', { title: 'Unsaved', fieldUpdatedAt: { title: T2 } })]);
    recoverEmergencyCopy(W);
    expect(current('a')?.title).toBe('Unsaved');
    expect(takeTouchedTasks()).toEqual(['a']);
    expect(useApp.getState().toast).not.toBeNull();
  });

  it('restores a task that is not in the folder yet', () => {
    folder();
    emergencyCopy([task('b', { title: 'Created offline' })]);
    recoverEmergencyCopy(W);
    expect(current('b')?.title).toBe('Created offline');
  });

  it('skips an invalid task and restores the valid ones', () => {
    folder();
    emergencyCopy([{ ...task('bad'), title: 5 }, { id: '../escape' }, task('good')]);
    recoverEmergencyCopy(W);
    expect(Object.keys(useApp.getState().tasks)).toEqual(['good']);
  });

  it('keeps the newer version from the folder', () => {
    folder(task('a', { title: 'Newer in the folder', fieldUpdatedAt: { title: T3 } }));
    emergencyCopy([task('a', { title: 'Older copy', fieldUpdatedAt: { title: T2 } })]);
    recoverEmergencyCopy(W);
    expect(current('a')?.title).toBe('Newer in the folder');
    expect(takeTouchedTasks()).toEqual([]);
    expect(useApp.getState().toast).toBeNull();
  });

  it('keeps an unsaved change when someone else changed another field later', () => {
    folder(task('a', { title: 'Old', description: 'Theirs', fieldUpdatedAt: { description: T3 } }));
    emergencyCopy([task('a', { title: 'Mine', description: '', fieldUpdatedAt: { title: T2 } })]);
    recoverEmergencyCopy(W);
    expect(current('a')).toMatchObject({ title: 'Mine', description: 'Theirs' });
  });

  it('keeps an unsaved comment', () => {
    const comment = { id: 'c1', userId: 'u1', text: 'Written offline', mentions: [], at: T2 };
    folder(task('a'));
    emergencyCopy([task('a', { comments: [comment] as Task['comments'] })]);
    recoverEmergencyCopy(W);
    expect(current('a')?.comments.map((c) => c.text)).toEqual(['Written offline']);
  });

  it('ignores a copy of another workspace', () => {
    folder();
    emergencyCopy([task('b')], 'other');
    recoverEmergencyCopy(W);
    expect(useApp.getState().tasks).toEqual({});
  });

  it('ignores a damaged copy', () => {
    folder();
    storage.setItem(EMERGENCY_KEY, '{"workspaceId":"w1","tasks":"abc"}');
    expect(() => recoverEmergencyCopy(W)).not.toThrow();
    expect(useApp.getState().tasks).toEqual({});
  });

  it('reads a copy written before the rename to teamtodo', () => {
    folder();
    emergencyCopy([task('b')], W, LEGACY_EMERGENCY_KEY);
    recoverEmergencyCopy(W);
    expect(current('b')).toBeDefined();
  });
});
