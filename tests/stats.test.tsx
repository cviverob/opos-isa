import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { App } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import { computeStats, newProgress } from '../src/domain';
import type { Question } from '../src/study/session';

const questions: Question[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1, text: `Pregunta ${i + 1}`, options: ['a', 'b', 'c', 'd'], correctIndex: 2,
}));

afterEach(() => { cleanup(); document.documentElement.style.removeProperty('--sab'); });

describe('computeStats', () => {
  it('counts seen, mastered, pending and accuracy', () => {
    const progress = {
      1: newProgress(1, { timesSeen: 4, correctCount: 4, streak: 4 }),
      2: newProgress(2, { timesSeen: 2, correctCount: 1, wrongCount: 1 }),
      3: newProgress(3),
    };
    const s = computeStats([1, 2, 3, 4], progress);
    expect(s).toMatchObject({ total: 4, seen: 2, neverSeen: 2, totalAnswers: 6, correctAnswers: 5, accuracyPct: 83 });
    expect(s.mastered + s.pending).toBe(4);
  });
  it('accuracy is null with no answers', () => {
    expect(computeStats([1], {}).accuracyPct).toBeNull();
  });
});

async function setup() {
  const repo = new StateRepository(createMemoryStore());
  await repo.saveProgress(newProgress(1, { timesSeen: 4, correctCount: 3, wrongCount: 1, streak: 3 }));
  await repo.saveProgress(newProgress(2, { timesSeen: 1, correctCount: 1, streak: 1 }));
  await repo.saveStreaks({ current: 3, best: 7, jokeStreak: 3 });
  document.documentElement.style.setProperty('--sab', '34px');
  render(<App repo={repo} questions={questions} jokes={[]} />);
  await screen.findByTestId('content');
}
const val = (k: string) => screen.getByTestId(`stat-${k}-value`).textContent;

describe('stats screen and navigation', () => {
  it('shows known data', async () => {
    await setup();
    fireEvent.click(screen.getByTestId('tab-stats'));
    expect(screen.getByRole('heading', { name: 'Estadísticas' })).toBeInTheDocument();
    expect(val('seen')).toBe('2 / 10');
    expect(val('streak')).toBe('3');
    expect(val('best')).toBe('7');
    expect(val('accuracy')).toBe('80 %');
    expect(val('cycle')).toBe('1');
    expect(Number(val('mastered')) + Number(val('pending'))).toBe(10);
  });

  it('navigates between the three tabs and keeps the study question', async () => {
    await setup();
    const q = screen.getByRole('heading').textContent;
    fireEvent.click(screen.getByTestId('tab-settings'));
    expect(screen.getByRole('heading', { name: 'Ajustes' })).toBeInTheDocument();
    expect(screen.getByTestId('tab-settings')).toHaveAttribute('aria-current', 'page');
    fireEvent.click(screen.getByTestId('tab-study'));
    expect(screen.getByRole('heading').textContent).toBe(q);
  });

  it('tab bar is last, holds 3 buttons and adds the bottom inset (not covered)', async () => {
    await setup();
    for (const t of ['study', 'stats', 'settings']) {
      fireEvent.click(screen.getByTestId(`tab-${t}`));
      const bar = screen.getByTestId('tabbar');
      expect(bar.querySelectorAll('button')).toHaveLength(3);
      const main = bar.previousElementSibling!;
      expect(main).toContainElement(screen.getByTestId('content'));
      expect(main).not.toContainElement(bar);
      expect(bar.nextElementSibling).toBeNull();
    }
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const rule = (sel: string) => css.match(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`))![1]!;
    expect(rule('.tab-bar')).toMatch(/padding:[^;]*var\(--sab\)/);
    expect(rule('.tab')).toMatch(/min-height:\s*(4[4-9]|[5-9]\d)px/);
    expect(rule('.panel-header')).toMatch(/var\(--sat\)/);
    expect(document.documentElement.style.getPropertyValue('--sab')).toBe('34px');
  });
});
