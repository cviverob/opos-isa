import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { App } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import { isPositionalOption, newProgress, optionOrderFor, referencesOtherOptions, seededRandom } from '../src/domain';
import { resolveTheme } from '../src/ui/theme';
import type { Question } from '../src/study/session';

const questions: Question[] = Array.from({ length: 10 }, (_, i) => ({
  id: i + 1, text: `Pregunta ${i + 1}`, options: ['a', 'b', 'c', 'd'], correctIndex: 2,
}));

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty('--sab');
  document.documentElement.removeAttribute('data-theme');
});

async function setup(repo = new StateRepository(createMemoryStore())) {
  document.documentElement.style.setProperty('--sab', '34px');
  render(<App repo={repo} questions={questions} jokes={[]} />);
  await screen.findByTestId('content');
  fireEvent.click(screen.getByTestId('tab-settings'));
  return repo;
}

describe('settings: theme', () => {
  it('resolves system theme from the OS preference', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('light', true)).toBe('light');
  });

  it('applies and persists the theme, updating data-theme and theme-color', async () => {
    const meta = document.createElement('meta');
    meta.name = 'theme-color'; meta.content = '#0f766e';
    document.head.appendChild(meta);
    const repo = await setup();
    fireEvent.click(screen.getByTestId('theme-dark'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(meta.content).toBe('#0d1b1a');
    fireEvent.click(screen.getByTestId('theme-light'));
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(meta.content).toBe('#0f766e');
    fireEvent.click(screen.getByTestId('theme-system'));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
    fireEvent.click(screen.getByTestId('theme-dark'));
    await repo.flush();
    expect((await repo.load()).settings.theme).toBe('dark');
    meta.remove();
  });

  it('restores the saved theme on start', async () => {
    const repo = new StateRepository(createMemoryStore());
    await repo.saveSettings({ theme: 'dark', shuffleOptions: false });
    await setup(repo);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(screen.getByTestId('theme-dark')).toHaveAttribute('aria-checked', 'true');
  });
});

describe('settings: shuffle', () => {
  it('toggle persists', async () => {
    const repo = await setup();
    const sw = screen.getByTestId('shuffle-switch') as HTMLInputElement;
    expect(sw.checked).toBe(true);
    fireEvent.click(sw);
    await repo.flush();
    expect((await repo.load()).settings.shuffleOptions).toBe(false);
  });

  it('with shuffle off the displayed order is the original one', async () => {
    const repo = new StateRepository(createMemoryStore());
    await repo.saveSettings({ theme: 'system', shuffleOptions: false });
    render(<App repo={repo} questions={questions} jokes={[]} />);
    await screen.findByTestId('content');
    await repo.flush();
    expect((await repo.load()).current!.optionOrder).toEqual([0, 1, 2, 3]);
  });
});

describe('OptionOrder with the real bank', () => {
  const bank = JSON.parse(readFileSync('public/questions.json', 'utf8')) as Question[];
  it('is always a permutation, identity when disabled, wildcards last, no reorder with letter references', () => {
    let shuffled = 0, wildcard = 0, referenced = 0;
    bank.forEach((q, i) => {
      const o = optionOrderFor(q.options, true, seededRandom(i + 1));
      expect([...o].sort()).toEqual([0, 1, 2, 3]);
      expect(optionOrderFor(q.options, false, seededRandom(i + 1))).toEqual([0, 1, 2, 3]);
      // The correct option stays reachable.
      expect(q.options[o[o.indexOf(q.correctIndex)]!]).toBe(q.options[q.correctIndex]);
      const wild = q.options.map((t, k) => (isPositionalOption(t) ? k : -1)).filter((k) => k >= 0);
      if (wild.length && !referencesOtherOptions(q.options)) {
        wildcard++;
        // wildcard options never move before the ordinary ones
        const pos = wild.map((k) => o.indexOf(k));
        expect(Math.min(...pos)).toBeGreaterThanOrEqual(4 - wild.length);
      }
      if (referencesOtherOptions(q.options)) {
        referenced++;
        expect(o).toEqual([0, 1, 2, 3]);
      }
      if (o.some((v, k) => v !== k)) shuffled++;
    });
    expect(shuffled).toBeGreaterThan(bank.length / 2);
    expect(wildcard).toBeGreaterThan(0);
    expect(referenced).toBeGreaterThan(0);
  });
});

describe('settings: reset progress', () => {
  it('asks for confirmation, cancel keeps data, confirm clears progress but keeps settings', async () => {
    const repo = new StateRepository(createMemoryStore());
    await repo.saveProgress(newProgress(1, { timesSeen: 3, correctCount: 3, streak: 3 }));
    await repo.saveStreaks({ current: 3, best: 9, jokeStreak: 3 });
    await repo.saveSettings({ theme: 'dark', shuffleOptions: false });
    await setup(repo);

    fireEvent.click(screen.getByTestId('reset-button'));
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('reset-cancel'));
    expect(screen.queryByRole('alertdialog')).toBeNull();
    await repo.flush();
    expect((await repo.load()).streaks.best).toBe(9);

    fireEvent.click(screen.getByTestId('reset-button'));
    fireEvent.click(screen.getByTestId('reset-confirm'));
    await screen.findByTestId('reset-done');
    await repo.flush();
    const s = await repo.load();
    expect(Object.keys(s.progress)).toHaveLength(0);
    expect(s.streaks).toEqual({ current: 0, best: 0, jokeStreak: 0 });
    expect(s.scheduler.cycle).toBe(1);
    expect(s.settings).toEqual({ theme: 'dark', shuffleOptions: false });
    expect(s.current).not.toBeNull();

    fireEvent.click(screen.getByTestId('tab-stats'));
    await waitFor(() => expect(screen.getByTestId('stat-best-value').textContent).toBe('0'));
  });
});

describe('settings: safe area', () => {
  it('last control sits in scrollable content above the tab bar that owns the bottom inset; dialog adds insets', async () => {
    await setup();
    const bar = screen.getByTestId('tabbar');
    const main = bar.previousElementSibling!;
    expect(main).toContainElement(screen.getByTestId('reset-button'));
    expect(main).not.toContainElement(bar);
    expect(bar.nextElementSibling).toBeNull();
    expect(document.documentElement.style.getPropertyValue('--sab')).toBe('34px');
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const rule = (sel: string) => css.match(new RegExp(`${sel.replace('.', '\\.')}\\s*\\{([^}]*)\\}`))![1]!;
    expect(rule('.tab-bar')).toMatch(/var\(--sab\)/);
    expect(rule('.confirm-overlay')).toMatch(/var\(--sab\)/);
    expect(rule('.panel-header')).toMatch(/var\(--sat\)/);
    expect(rule('.seg')).toMatch(/min-height:\s*(4[4-9]|[5-9]\d)px/);
    expect(rule('.danger, .secondary')).toMatch(/min-height:\s*(4[4-9]|[5-9]\d)px/);
    fireEvent.click(screen.getByTestId('reset-button'));
    expect(screen.getByTestId('confirm-overlay')).toBeInTheDocument();
  });
});
