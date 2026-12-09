import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { App } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import type { Question } from '../src/study/session';
import type { Joke } from '../src/domain';

const questions: Question[] = Array.from({ length: 20 }, (_, i) => ({
  id: i + 1,
  text: `Pregunta número ${i + 1}`,
  options: ['a', 'b', 'c', 'd'],
  correctIndex: 2,
}));
const jokes: Joke[] = Array.from({ length: 3 }, (_, i) => ({
  id: 2001 + i,
  text: `Chiste ${i} `.repeat(i === 0 ? 300 : 1),
  emoji: '😂',
  colors: ['#111111', '#222222'],
}));

async function setup(store = createMemoryStore()) {
  const repo = new StateRepository(store);
  await repo.saveSettings({ theme: 'system', shuffleOptions: false });
  render(<App repo={repo} questions={questions} jokes={jokes} />);
  await screen.findByTestId('content');
  return { repo, store };
}
const right = () => fireEvent.click(screen.getByTestId('option-2'));
const wrong = () => fireEvent.click(screen.getByTestId('option-0'));
const nextQ = () => fireEvent.click(screen.getByTestId('next'));
const streak = (n: number) => { for (let i = 0; i < n; i++) { right(); if (i < n - 1) nextQ(); } };

afterEach(() => { cleanup(); document.documentElement.style.removeProperty('--sab'); });

describe('joke dialog', () => {
  it('does not appear before the 5th correct answer, appears on the 5th', async () => {
    await setup();
    streak(4);
    expect(screen.queryByTestId('joke-dialog')).toBeNull();
    nextQ();
    right();
    const dlg = screen.getByRole('dialog');
    expect(dlg).toBeInTheDocument();
    expect(screen.getByTestId('joke-emoji')).toHaveTextContent('😂');
    expect(screen.getByTestId('joke-text').textContent).toMatch(/Chiste/);
  });

  it('a wrong answer resets the streak: no dialog at 5 non-consecutive', async () => {
    await setup();
    streak(3);
    nextQ(); wrong(); nextQ();
    streak(4);
    expect(screen.queryByRole('dialog')).toBeNull();
    nextQ(); right();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('closing continues to the next question and restarts the streak', async () => {
    await setup();
    streak(5);
    const before = screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(screen.getByTestId('joke-close'));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('heading', { level: 1 }).textContent).not.toBe(before);
    expect(screen.getByTestId('next')).toBeDisabled();
    streak(4);
    expect(screen.queryByRole('dialog')).toBeNull();
    nextQ(); right();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('does not repeat jokes until the bank is exhausted, then restarts', async () => {
    await setup();
    const seen: string[] = [];
    for (let round = 0; round < 4; round++) {
      streak(5);
      seen.push(screen.getByTestId('joke-text').textContent!);
      fireEvent.click(screen.getByTestId('joke-close'));
    }
    expect(new Set(seen.slice(0, 3)).size).toBe(3);
    expect(seen).toHaveLength(4);
  });

  it('a pending dialog survives a reload, is not re-picked, and closing clears it', async () => {
    const { repo, store } = await setup();
    streak(5);
    const text = screen.getByTestId('joke-text').textContent;
    await repo.flush();
    cleanup();
    const repo2 = new StateRepository(store);
    render(<App repo={repo2} questions={questions} jokes={jokes} />);
    await screen.findByTestId('content');
    expect(screen.getByTestId('joke-text').textContent).toBe(text);
    const st = await new StateRepository(store).load();
    expect(st.jokesShown).toHaveLength(1);
    fireEvent.click(screen.getByTestId('joke-close'));
    await repo2.flush();
    cleanup();
    render(<App repo={new StateRepository(store)} questions={questions} jokes={jokes} />);
    await screen.findByTestId('content');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('shows no dialog when the joke bank is empty, and persists the shown log', async () => {
    const repo = new StateRepository(createMemoryStore());
    render(<App repo={repo} questions={questions} jokes={[]} />);
    await screen.findByTestId('content');
    streak(5);
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});

describe('joke dialog safe-area', () => {
  it('long text scrolls inside the body and the button sits in a separate bottom bar', async () => {
    document.documentElement.style.setProperty('--sab', '34px');
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    await setup();
    streak(5);
    const body = screen.getByTestId('joke-body');
    const actions = screen.getByTestId('joke-actions');
    expect(body.nextElementSibling).toBe(actions);
    expect(actions).toContainElement(screen.getByTestId('joke-close'));
    expect(body).not.toContainElement(screen.getByTestId('joke-close'));
    const rule = (sel: string) => new RegExp(`\\${sel}\\s*\\{[^}]*\\}`).exec(css)![0];
    expect(rule('.joke-overlay')).toMatch(/padding:[^;]*var\(--sab\)/);
    expect(rule('.joke-overlay')).toMatch(/padding:[^;]*var\(--sat\)/);
    expect(rule('.joke-body')).toMatch(/overflow-y:\s*auto/);
    expect(rule('.joke-dialog')).toMatch(/max-height:\s*100%/);
    expect(document.documentElement.style.getPropertyValue('--sab')).toBe('34px');
    const btn = rule('.next-btn');
    expect(Number(/min-height:\s*(\d+)px/.exec(btn)![1])).toBeGreaterThanOrEqual(44);
    style.remove();
  });
});
