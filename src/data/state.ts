import { initialSchedulerState, newProgress, type QuestionProgress, type SchedulerState } from '../domain';

export const SCHEMA_VERSION = 1;

export type ThemeSetting = 'system' | 'light' | 'dark';

export interface Settings {
  readonly theme: ThemeSetting;
  readonly shuffleOptions: boolean;
}

export interface Streaks {
  readonly current: number;
  readonly best: number;
  /** Consecutive correct answers since the last joke (or last failure). */
  readonly jokeStreak: number;
}

/** Question in progress: displayed option order and the answer already given (if any). */
export interface CurrentQuestion {
  readonly questionId: number;
  /** Permutation of 0..3: displayed position -> original option index. */
  readonly optionOrder: readonly number[];
  readonly answeredIndex: number | null; // displayed position chosen
}

export interface AppState {
  readonly progress: Readonly<Record<number, QuestionProgress>>;
  readonly scheduler: SchedulerState;
  readonly current: CurrentQuestion | null;
  readonly streaks: Streaks;
  readonly jokesShown: readonly number[];
  /** Id of a joke picked and not yet dismissed (survives reloads). */
  readonly pendingJoke: number | null;
  readonly settings: Settings;
  /** User chose "No volver a mostrar" on the install guide. */
  readonly installGuideHidden: boolean;
}

export const defaultSettings = (): Settings => ({ theme: 'system', shuffleOptions: true });
export const defaultStreaks = (): Streaks => ({ current: 0, best: 0, jokeStreak: 0 });

export const defaultState = (): AppState => ({
  progress: {},
  scheduler: initialSchedulerState(),
  current: null,
  streaks: defaultStreaks(),
  jokesShown: [],
  pendingJoke: null,
  settings: defaultSettings(),
  installGuideHidden: false,
});

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);
const isInt = (v: unknown, min = 0): v is number => typeof v === 'number' && Number.isInteger(v) && v >= min;
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const intOr = (v: unknown, d: number, min = 0): number => (isInt(v, min) ? v : d);
const numOrNull = (v: unknown): number | null => (isNum(v) ? v : null);

export function sanitizeProgressEntry(v: unknown, fallbackId?: number): QuestionProgress | null {
  if (!isRec(v)) return null;
  const id = isInt(v.questionId, 1) ? v.questionId : fallbackId;
  if (id === undefined || !isInt(id, 1)) return null;
  return newProgress(id, {
    timesSeen: intOr(v.timesSeen, 0),
    correctCount: intOr(v.correctCount, 0),
    wrongCount: intOr(v.wrongCount, 0),
    lastAnsweredAt: numOrNull(v.lastAnsweredAt),
    streak: intOr(v.streak, 0),
    reviewStep: intOr(v.reviewStep, -1, -1),
    dueAtMillis: numOrNull(v.dueAtMillis),
    dueAtAnswerCount: numOrNull(v.dueAtAnswerCount),
  });
}

export function sanitizeProgress(v: unknown): Record<number, QuestionProgress> {
  const out: Record<number, QuestionProgress> = {};
  if (!isRec(v)) return out;
  for (const [k, raw] of Object.entries(v)) {
    const p = sanitizeProgressEntry(raw, Number(k));
    if (p) out[p.questionId] = p;
  }
  return out;
}

const uniqueInts = (v: unknown, min = 0): number[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is number => isInt(x, min)))] : [];

export function sanitizeScheduler(v: unknown): SchedulerState {
  const d = initialSchedulerState();
  if (!isRec(v)) return d;
  return {
    cycle: intOr(v.cycle, d.cycle, 1),
    seenInCycle: uniqueInts(v.seenInCycle, 1),
    answeredCount: intOr(v.answeredCount, 0),
    lastQuestionId: isInt(v.lastQuestionId, 1) ? v.lastQuestionId : null,
  };
}

export function sanitizeCurrent(v: unknown): CurrentQuestion | null {
  if (!isRec(v) || !isInt(v.questionId, 1)) return null;
  const order = v.optionOrder;
  if (!Array.isArray(order) || order.length !== 4 || ![...order].sort().every((x, i) => x === i)) return null;
  const answered = v.answeredIndex;
  return {
    questionId: v.questionId,
    optionOrder: order as number[],
    answeredIndex: isInt(answered) && answered < 4 ? answered : null,
  };
}

export function sanitizeStreaks(v: unknown): Streaks {
  if (!isRec(v)) return defaultStreaks();
  const current = intOr(v.current, 0);
  return { current, best: Math.max(intOr(v.best, 0), current), jokeStreak: intOr(v.jokeStreak, 0) };
}

export const sanitizeJokesShown = (v: unknown): number[] => uniqueInts(v, 0);

export const sanitizePendingJoke = (v: unknown): number | null => (isInt(v, 0) ? v : null);

export function sanitizeSettings(v: unknown): Settings {
  const d = defaultSettings();
  if (!isRec(v)) return d;
  return {
    theme: v.theme === 'light' || v.theme === 'dark' || v.theme === 'system' ? v.theme : d.theme,
    shuffleOptions: typeof v.shuffleOptions === 'boolean' ? v.shuffleOptions : d.shuffleOptions,
  };
}

export const sanitizeInstallGuideHidden = (v: unknown): boolean => v === true;
