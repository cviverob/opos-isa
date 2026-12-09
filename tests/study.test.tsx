import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { App } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import type { Question } from '../src/study/session';

const questions: Question[] = Array.from({ length: 3 }, (_, i) => ({
  id: i + 1,
  text: `Pregunta número ${i + 1}`,
  options: [`a${i}`, `b${i}`, `c${i}`, `d${i}`],
  correctIndex: 2,
}));

async function setup(store = createMemoryStore(), qs = questions) {
  const repo = new StateRepository(store);
  await repo.saveSettings({ theme: 'system', shuffleOptions: false });
  render(<App repo={repo} questions={qs} />);
  await screen.findByTestId('content');
  return { repo, store };
}

const correctBtn = () => screen.getByTestId('option-2');
const tapLogo = (n: number) => { for (let i = 0; i < n; i++) fireEvent.click(screen.getByTestId('logo')); };

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe('StudyScreen', () => {
  it('shows header with logo and cycle counter, question and 4 options', async () => {
    await setup();
    expect(screen.getByTestId('cycle')).toHaveTextContent('Ciclo 1');
    expect(screen.getByTestId('logo')).toHaveTextContent('🩺');
    expect(screen.getAllByRole('button').filter((b) => b.dataset.testid?.startsWith('option-'))).toHaveLength(4);
    expect(screen.getByTestId('next')).toBeDisabled();
    expect(screen.queryByTestId('feedback')).toBeNull();
  });

  it('gives immediate feedback for a correct answer and enables Siguiente', async () => {
    await setup();
    fireEvent.click(correctBtn());
    expect(screen.getByTestId('feedback')).toHaveTextContent('¡Correcto!');
    expect(correctBtn()).toHaveClass('correct');
    expect(screen.getByTestId('next')).toBeEnabled();
    expect(screen.getByTestId('option-0')).toBeDisabled();
  });

  it('marks a wrong answer and reveals the correct one', async () => {
    await setup();
    fireEvent.click(screen.getByTestId('option-0'));
    expect(screen.getByTestId('option-0')).toHaveClass('wrong');
    expect(correctBtn()).toHaveClass('correct');
    expect(screen.getByTestId('feedback')).toHaveTextContent('Incorrecto. La respuesta correcta es la C.');
  });

  it('Siguiente loads a different question, unanswered', async () => {
    await setup();
    const first = screen.getByRole('heading').textContent;
    fireEvent.click(correctBtn());
    fireEvent.click(screen.getByTestId('next'));
    expect(screen.getByRole('heading').textContent).not.toBe(first);
    expect(screen.queryByTestId('feedback')).toBeNull();
    expect(screen.getByTestId('next')).toBeDisabled();
  });

  it('restores the question in progress with its answer after reload', async () => {
    const { repo, store } = await setup();
    const text = screen.getByRole('heading').textContent;
    fireEvent.click(screen.getByTestId('option-1'));
    await repo.flush();
    cleanup();
    render(<App repo={new StateRepository(store)} questions={questions} />);
    await screen.findByTestId('content');
    expect(screen.getByRole('heading').textContent).toBe(text);
    expect(screen.getByTestId('option-1')).toHaveClass('wrong');
    expect(correctBtn()).toHaveClass('correct');
    expect(screen.getByTestId('next')).toBeEnabled();
  });

  it('restores an unanswered question too', async () => {
    const { repo, store } = await setup();
    const text = screen.getByRole('heading').textContent;
    await repo.flush();
    cleanup();
    render(<App repo={new StateRepository(store)} questions={questions} />);
    await screen.findByTestId('content');
    expect(screen.getByRole('heading').textContent).toBe(text);
    expect(screen.queryByTestId('feedback')).toBeNull();
  });

  it('announces cycle change when the last question of the cycle is answered', async () => {
    await setup();
    for (let i = 0; i < 3; i++) {
      expect(screen.queryByTestId('cycle-notice')).toBeNull();
      fireEvent.click(correctBtn());
      if (i < 2) fireEvent.click(screen.getByTestId('next'));
    }
    expect(screen.getByTestId('cycle-notice')).toHaveTextContent('ciclo 1');
    expect(screen.getByTestId('cycle')).toHaveTextContent('Ciclo 2');
  });

  it('persists streaks and resets the joke streak after 5 correct in a row', async () => {
    const many: Question[] = Array.from({ length: 10 }, (_, i) => ({ ...questions[0]!, id: i + 1 }));
    const { repo, store } = await setup(createMemoryStore(), many);
    for (let i = 0; i < 4; i++) { fireEvent.click(correctBtn()); fireEvent.click(screen.getByTestId('next')); }
    fireEvent.click(correctBtn());
    await repo.flush();
    const st = await new StateRepository(store).load();
    expect(st.streaks).toMatchObject({ current: 5, best: 5, jokeStreak: 0 });
  });
});

describe('hidden triple-tap trick', () => {
  it('3 quick taps on the logo highlight the correct option', async () => {
    await setup();
    tapLogo(3);
    expect(correctBtn()).toHaveClass('hint');
    expect(screen.getByTestId('option-0')).not.toHaveClass('hint');
  });

  it('without the trick nothing is marked', async () => {
    await setup();
    tapLogo(2);
    expect(document.querySelector('.hint')).toBeNull();
    expect(document.querySelector('.correct, .wrong')).toBeNull();
  });

  it('slow taps (>1.5 s) do not trigger it', async () => {
    const dates = vi.spyOn(Date, 'now');
    let t = 1_000_000;
    dates.mockImplementation(() => (t += 1000));
    await setup();
    tapLogo(3);
    expect(document.querySelector('.hint')).toBeNull();
    dates.mockRestore();
  });

  it('gives no visible feedback on the logo itself', async () => {
    await setup();
    const logo = screen.getByTestId('logo');
    const before = logo.outerHTML;
    const header = logo.parentElement!.outerHTML;
    tapLogo(3);
    expect(logo.outerHTML).toBe(before);
    expect(logo.parentElement!.outerHTML.replace(/ class="option[^"]*"/g, '')).toBe(header);
    expect(logo).not.toHaveAttribute('role');
    expect(logo).not.toHaveAttribute('tabindex');
  });

  it('the hint disappears when moving to the next question', async () => {
    await setup();
    tapLogo(3);
    fireEvent.click(correctBtn());
    expect(document.querySelector('.hint')).toBeNull();
    fireEvent.click(screen.getByTestId('next'));
    expect(document.querySelector('.hint')).toBeNull();
  });
});

describe('safe-area', () => {
  it('bottom bar adds the bottom inset and is outside the scrolling content', async () => {
    document.documentElement.style.setProperty('--sab', '34px');
    const css = readFileSync('src/ui/styles.css', 'utf8');
    const style = document.createElement('style');
    style.textContent = css;
    document.head.appendChild(style);
    await setup();
    const bar = screen.getByTestId('bar');
    const content = screen.getByTestId('content');
    // Structure: bar is a flex sibling after the content (cannot overlap it) and holds the button.
    expect(bar.previousElementSibling).toBe(content);
    expect(bar).toContainElement(screen.getByTestId('next'));
    expect(content).not.toContainElement(bar);
    // Stylesheet: padding-bottom of the bar and header top use the inset variables.
    const rule = (sel: string) => new RegExp(`\\${sel}\\s*\\{[^}]*\\}`).exec(css)![0];
    expect(rule('.study-bar')).toMatch(/padding:[^;]*var\(--sab\)/);
    expect(rule('.study-header')).toMatch(/padding:[^;]*var\(--sat\)/);
    expect(css).toMatch(/--sab:\s*env\(safe-area-inset-bottom/);
    expect(css).toMatch(/\.shell\s*\{[^}]*100dvh/);
    expect(document.documentElement.style.getPropertyValue('--sab')).toBe('34px');
    style.remove();
    document.documentElement.style.removeProperty('--sab');
  });

  it('option buttons and Siguiente have tap targets of at least 44px (CSS)', () => {
    const css = readFileSync('src/ui/styles.css', 'utf8');
    for (const sel of ['.option', '.next-btn']) {
      const m = new RegExp(`\\${sel}\\s*\\{[^}]*min-height:\\s*(\\d+)px`).exec(css);
      expect(Number(m?.[1])).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('loading', () => {
  it('shows an error when the bank cannot be loaded', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<App repo={new StateRepository(createMemoryStore())} />);
    await waitFor(() => expect(screen.getByRole('alert')).toBeInTheDocument());
    vi.unstubAllGlobals();
  });
});
