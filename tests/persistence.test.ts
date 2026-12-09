import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it, vi } from 'vitest';
import {
  SCHEMA_VERSION,
  StateRepository,
  createLocalStorageStore,
  createMemoryStore,
  defaultState,
  migrations,
  openIndexedDbStore,
  openStore,
  requestPersistentStorage,
} from '../src/data';
import { afterAnswer, newProgress } from '../src/domain';

const fullState = () => {
  const p = afterAnswer(newProgress(7), false, 1000, 1);
  return {
    progress: p,
    scheduler: { cycle: 2, seenInCycle: [7, 9], answeredCount: 12, lastQuestionId: 7 },
    streaks: { current: 3, best: 8, jokeStreak: 3 },
    current: { questionId: 9, optionOrder: [2, 0, 3, 1], answeredIndex: 1 },
    jokesShown: [4, 5, 6],
  };
};

describe('IndexedDB store + repository', () => {
  it('restores everything after closing and reopening the database', async () => {
    const factory = new IDBFactory();
    const s1 = await openIndexedDbStore('t', factory);
    const repo1 = new StateRepository(s1);
    await repo1.load();
    const f = fullState();
    await repo1.saveAnswer(f);
    await repo1.saveSettings({ theme: 'dark', shuffleOptions: false });
    await repo1.flush();
    s1.close();

    const s2 = await openIndexedDbStore('t', factory);
    const st = await new StateRepository(s2).load();
    expect(st.progress[7]).toEqual(f.progress);
    expect(st.scheduler).toEqual(f.scheduler);
    expect(st.streaks).toEqual(f.streaks);
    expect(st.current).toEqual(f.current);
    expect(st.jokesShown).toEqual([4, 5, 6]);
    expect(st.settings).toEqual({ theme: 'dark', shuffleOptions: false });
  });

  it('accumulates progress for several questions and clears current with null', async () => {
    const store = await openIndexedDbStore('t2', new IDBFactory());
    const repo = new StateRepository(store);
    await repo.load();
    await repo.saveProgress(newProgress(1, { timesSeen: 1 }));
    await repo.saveProgress(newProgress(2, { timesSeen: 2 }));
    await repo.saveCurrent({ questionId: 1, optionOrder: [0, 1, 2, 3], answeredIndex: null });
    await repo.saveCurrent(null);
    const st = await new StateRepository(store).load();
    expect(Object.keys(st.progress)).toEqual(['1', '2']);
    expect(st.current).toBeNull();
  });

  it('resetProgress keeps settings only', async () => {
    const store = createMemoryStore();
    const repo = new StateRepository(store);
    await repo.load();
    await repo.saveAnswer(fullState());
    await repo.saveSettings({ theme: 'light', shuffleOptions: false });
    await repo.resetProgress();
    const st = await new StateRepository(store).load();
    expect(st).toEqual({ ...defaultState(), settings: { theme: 'light', shuffleOptions: false } });
    await repo.saveProgress(newProgress(3));
    expect(Object.keys((await new StateRepository(store).load()).progress)).toEqual(['3']);
  });

  it('keeps last write when saves are issued without awaiting', async () => {
    const store = createMemoryStore();
    const repo = new StateRepository(store);
    void repo.saveStreaks({ current: 1, best: 1, jokeStreak: 1 });
    void repo.saveStreaks({ current: 2, best: 2, jokeStreak: 2 });
    await repo.flush();
    expect((await new StateRepository(store).load()).streaks.current).toBe(2);
  });
});

describe('corrupt data', () => {
  it('returns defaults for an empty store and records the schema version', async () => {
    const store = createMemoryStore();
    expect(await new StateRepository(store).load()).toEqual(defaultState());
    expect(await store.get('schemaVersion')).toBe(SCHEMA_VERSION);
  });

  it('sanitizes garbage per part without crashing', async () => {
    const store = createMemoryStore();
    await store.set('progress', { '5': { timesSeen: 'x', correctCount: -3 }, '6': 'bad', abc: {}, '8': { questionId: 8, timesSeen: 2, correctCount: 1, wrongCount: 1 } });
    await store.set('scheduler', { cycle: 'no', seenInCycle: [1, 1, 'a', -2, 3], answeredCount: 1.5, lastQuestionId: 'z' });
    await store.set('current', { questionId: 3, optionOrder: [0, 0, 1, 2], answeredIndex: 1 });
    await store.set('streaks', { current: 5, best: 2, jokeStreak: -1 });
    await store.set('jokesShown', 'nope');
    await store.set('settings', { theme: 'neon', shuffleOptions: 'yes' });
    const st = await new StateRepository(store).load();
    expect(st.progress[5]).toEqual(newProgress(5));
    expect(st.progress[8]!.timesSeen).toBe(2);
    expect(Object.keys(st.progress).sort()).toEqual(['5', '8']);
    expect(st.scheduler).toEqual({ cycle: 1, seenInCycle: [1, 3], answeredCount: 0, lastQuestionId: null });
    expect(st.current).toBeNull();
    expect(st.streaks).toEqual({ current: 5, best: 5, jokeStreak: 0 });
    expect(st.jokesShown).toEqual([]);
    expect(st.settings).toEqual({ theme: 'system', shuffleOptions: true });
  });

  it('does not crash if the store throws on read or write', async () => {
    const broken = { ...createMemoryStore(), get: async () => { throw new Error('x'); }, set: async () => { throw new Error('y'); } };
    const repo = new StateRepository(broken);
    expect(await repo.load()).toEqual(defaultState());
    await expect(repo.saveStreaks({ current: 1, best: 1, jokeStreak: 0 })).resolves.toBeUndefined();
  });

  it('treats corrupt JSON in localStorage as absent', async () => {
    localStorage.clear();
    localStorage.setItem('c:settings', '{not json');
    localStorage.setItem('c:streaks', JSON.stringify({ current: 4, best: 4, jokeStreak: 1 }));
    const st = await new StateRepository(createLocalStorageStore('c', localStorage)).load();
    expect(st.settings).toEqual(defaultState().settings);
    expect(st.streaks.current).toBe(4);
  });
});

describe('migrations', () => {
  it('runs pending migrations once and stamps the version', async () => {
    const store = createMemoryStore();
    await store.set('streaks', { current: 1, best: 1, jokeStreak: 0 });
    const spy = vi.fn(async () => undefined);
    migrations[0] = spy;
    try {
      await new StateRepository(store).load();
      await new StateRepository(store).load();
      expect(spy).toHaveBeenCalledTimes(1);
    } finally {
      delete migrations[0];
    }
  });

  it('a failing migration does not crash', async () => {
    migrations[0] = async () => { throw new Error('boom'); };
    try {
      expect(await new StateRepository(createMemoryStore()).load()).toEqual(defaultState());
    } finally {
      delete migrations[0];
    }
  });

  it('leaves data written by a newer schema untouched', async () => {
    const store = createMemoryStore();
    await store.set('schemaVersion', SCHEMA_VERSION + 5);
    await new StateRepository(store).load();
    expect(await store.get('schemaVersion')).toBe(SCHEMA_VERSION + 5);
  });
});

describe('openStore and persist', () => {
  it('uses indexeddb when available, localStorage when not, memory as last resort', async () => {
    expect((await openStore('o1', { indexedDB: new IDBFactory(), localStorage })).kind).toBe('indexeddb');
    expect((await openStore('o2', { localStorage })).kind).toBe('localstorage');
    expect((await openStore('o3', {})).kind).toBe('memory');
    const bad = { open: () => { throw new Error('denied'); } } as unknown as IDBFactory;
    expect((await openStore('o4', { indexedDB: bad, localStorage })).kind).toBe('localstorage');
    const fullLs = { ...localStorage, setItem: () => { throw new Error('quota'); }, getItem: () => null, removeItem() {}, key: () => null, length: 0 } as unknown as Storage;
    expect((await openStore('o5', { localStorage: fullLs })).kind).toBe('memory');
  });

  it('localStorage fallback persists across instances', async () => {
    localStorage.clear();
    const a = new StateRepository(createLocalStorageStore('ls', localStorage));
    await a.load();
    await a.saveAnswer(fullState());
    const st = await new StateRepository(createLocalStorageStore('ls', localStorage)).load();
    expect(st.current).toEqual(fullState().current);
    expect(st.scheduler.cycle).toBe(2);
  });

  it('requestPersistentStorage is safe in every environment', async () => {
    expect(await requestPersistentStorage(undefined)).toBe(false);
    expect(await requestPersistentStorage({})).toBe(false);
    expect(await requestPersistentStorage({ storage: { persist: async () => true } })).toBe(true);
    expect(await requestPersistentStorage({ storage: { persist: async () => { throw new Error('x'); } } })).toBe(false);
  });
});
