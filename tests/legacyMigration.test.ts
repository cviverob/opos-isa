import { describe, expect, it } from 'vitest';
import { StudySession, type Question } from '../src/study/session';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import { defaultState } from '../src/data/state';
import { newProgress, seededRandom } from '../src/domain';

const questions: Question[] = Array.from({ length: 40 }, (_, i) => ({
  id: i + 1, text: `P${i + 1}`, options: ['a', 'b', 'c', 'd'], correctIndex: 0,
}));

describe('legacy review migration in StudySession', () => {
  it('re-dates old time-based reviews with the count schedule and persists them', async () => {
    const repo = new StateRepository(createMemoryStore());
    const base = defaultState();
    const legacy = newProgress(7, {
      timesSeen: 1, wrongCount: 1, reviewStep: 3, dueAtMillis: 123, dueAtAnswerCount: 2,
    });
    const initial = { ...base, progress: { 7: legacy }, scheduler: { ...base.scheduler, answeredCount: 50 } };
    const session = new StudySession(questions, initial, repo, seededRandom(1));
    const p = session.state.progress[7]!;
    expect(p.dueAtMillis).toBeNull();
    expect(p.reviewStep).toBe(2);
    expect(p.dueAtAnswerCount! - 50).toBeGreaterThanOrEqual(60);
    expect(p.dueAtAnswerCount! - 50).toBeLessThanOrEqual(80);
    await repo.flush();
    const loaded = await new StateRepository(repo['store']).load();
    expect(loaded.progress[7]!.dueAtMillis).toBeNull();
  });
});
