import type { QuestionProgress, SchedulerState } from '../domain';
import type { KeyValueStore } from './kv';
import {
  SCHEMA_VERSION,
  defaultState,
  sanitizeCurrent,
  sanitizeInstallGuideHidden,
  sanitizeJokesShown,
  sanitizePendingJoke,
  sanitizeProgress,
  sanitizeScheduler,
  sanitizeSettings,
  sanitizeStreaks,
  type AppState,
  type CurrentQuestion,
  type Settings,
  type Streaks,
} from './state';

const K = {
  version: 'schemaVersion',
  progress: 'progress',
  scheduler: 'scheduler',
  current: 'current',
  streaks: 'streaks',
  jokes: 'jokesShown',
  pendingJoke: 'pendingJoke',
  settings: 'settings',
  installGuide: 'installGuideHidden',
} as const;

/** Migrations: key = version being migrated FROM; each receives the store and upgrades in place. */
export type Migration = (store: KeyValueStore) => Promise<void>;
export const migrations: Record<number, Migration> = {};

async function safeGet(store: KeyValueStore, key: string): Promise<unknown> {
  try {
    return await store.get(key);
  } catch {
    return undefined;
  }
}

/**
 * State repository over a KeyValueStore. Every part lives under its own key, so a corrupt entry
 * only resets that part. Writes are serialized so the last call always wins.
 */
export class StateRepository {
  private queue: Promise<unknown> = Promise.resolve();
  private progressCache: Record<number, QuestionProgress> | null = null;

  constructor(private readonly store: KeyValueStore) {}

  /** Which backend is in use ('memory' means progress will not survive closing the app). */
  get storageKind(): KeyValueStore['kind'] {
    return this.store.kind;
  }

  /** Loads everything (running migrations first). Never throws; falls back to defaults. */
  async load(): Promise<AppState> {
    await this.migrate();
    const [progress, scheduler, current, streaks, jokes, pending, settings, installGuide] = await Promise.all([
      safeGet(this.store, K.progress),
      safeGet(this.store, K.scheduler),
      safeGet(this.store, K.current),
      safeGet(this.store, K.streaks),
      safeGet(this.store, K.jokes),
      safeGet(this.store, K.pendingJoke),
      safeGet(this.store, K.settings),
      safeGet(this.store, K.installGuide),
    ]);
    const state: AppState = {
      ...defaultState(),
      progress: sanitizeProgress(progress),
      scheduler: sanitizeScheduler(scheduler),
      current: sanitizeCurrent(current),
      streaks: sanitizeStreaks(streaks),
      jokesShown: sanitizeJokesShown(jokes),
      pendingJoke: sanitizePendingJoke(pending),
      settings: sanitizeSettings(settings),
      installGuideHidden: sanitizeInstallGuideHidden(installGuide),
    };
    this.progressCache = { ...state.progress };
    return state;
  }

  private async migrate(): Promise<void> {
    try {
      const raw = await safeGet(this.store, K.version);
      let version = typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 ? raw : 0;
      if (version > SCHEMA_VERSION) return; // written by a newer app: read best-effort, don't downgrade
      while (version < SCHEMA_VERSION) {
        await migrations[version]?.(this.store);
        version++;
      }
      if (raw !== SCHEMA_VERSION) await this.store.set(K.version, SCHEMA_VERSION);
    } catch {
      /* migration failure must not crash the app */
    }
  }

  private enqueue(op: () => Promise<void>): Promise<void> {
    const next = this.queue.then(op, op).catch(() => undefined);
    this.queue = next;
    return next;
  }

  private put(key: string, value: unknown): Promise<void> {
    return this.enqueue(() => this.store.set(key, value));
  }

  saveScheduler(s: SchedulerState): Promise<void> {
    return this.put(K.scheduler, s);
  }

  saveStreaks(s: Streaks): Promise<void> {
    return this.put(K.streaks, s);
  }

  saveSettings(s: Settings): Promise<void> {
    return this.put(K.settings, s);
  }

  saveJokesShown(ids: readonly number[]): Promise<void> {
    return this.put(K.jokes, ids);
  }

  /** Persists whether the install guide must stay hidden at startup. */
  saveInstallGuideHidden(hidden: boolean): Promise<void> {
    return this.put(K.installGuide, hidden);
  }

  /** Stores (or clears with null) the joke waiting to be dismissed. */
  savePendingJoke(id: number | null): Promise<void> {
    return id === null ? this.enqueue(() => this.store.remove(K.pendingJoke)) : this.put(K.pendingJoke, id);
  }

  /** Stores (or clears with null) the question in progress, including its given answer. */
  saveCurrent(c: CurrentQuestion | null): Promise<void> {
    return c === null ? this.enqueue(() => this.store.remove(K.current)) : this.put(K.current, c);
  }

  saveProgress(p: QuestionProgress): Promise<void> {
    this.progressCache = { ...(this.progressCache ?? {}), [p.questionId]: p };
    const snapshot = this.progressCache;
    return this.put(K.progress, snapshot);
  }

  /** Persists the outcome of an answer atomically-enough: queued in order. */
  saveAnswer(parts: {
    progress: QuestionProgress;
    scheduler: SchedulerState;
    streaks: Streaks;
    current: CurrentQuestion | null;
    jokesShown?: readonly number[];
    pendingJoke?: number | null;
  }): Promise<void> {
    const writes = [
      this.saveProgress(parts.progress),
      this.saveScheduler(parts.scheduler),
      this.saveStreaks(parts.streaks),
      this.saveCurrent(parts.current),
    ];
    if (parts.jokesShown) writes.push(this.saveJokesShown(parts.jokesShown));
    if (parts.pendingJoke !== undefined) writes.push(this.savePendingJoke(parts.pendingJoke));
    return Promise.all(writes).then(() => undefined);
  }

  /** Clears study progress but keeps settings (theme, shuffle). */
  resetProgress(): Promise<void> {
    this.progressCache = {};
    return this.enqueue(async () => {
      for (const k of [K.progress, K.scheduler, K.current, K.streaks, K.jokes, K.pendingJoke]) await this.store.remove(k);
    });
  }

  /** Waits for all pending writes. */
  flush(): Promise<void> {
    return this.queue.then(() => undefined);
  }
}
