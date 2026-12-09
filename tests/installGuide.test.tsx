import { render, screen, fireEvent, cleanup } from '@testing-library/preact';
import { App } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore } from '../src/data/kv';
import type { Question } from '../src/study/session';

const questions: Question[] = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1, text: `Pregunta ${i + 1}`, options: ['a', 'b', 'c', 'd'], correctIndex: 0,
}));

function mockStandalone(on: boolean, legacy = false) {
  window.matchMedia = ((q: string) => ({
    matches: !legacy && on && q.includes('standalone'), media: q, addEventListener() {}, removeEventListener() {},
    addListener() {}, removeListener() {}, onchange: null, dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
  Object.defineProperty(navigator, 'standalone', { value: legacy && on ? true : undefined, configurable: true });
}

afterEach(() => {
  cleanup();
  document.documentElement.style.removeProperty('--sab');
  mockStandalone(false);
});

async function open(repo = new StateRepository(createMemoryStore())) {
  document.documentElement.style.setProperty('--sab', '34px');
  render(<App repo={repo} questions={questions} jokes={[]} />);
  await screen.findByTestId('tabbar');
  return repo;
}

describe('install guide', () => {
  it('shows in a normal browser with the 4 steps and the Safari warning', async () => {
    mockStandalone(false);
    await open();
    expect(screen.getByTestId('install-guide')).toBeInTheDocument();
    expect(screen.getByTestId('install-warning')).toHaveTextContent('Safari');
    expect(screen.getByText(/Pulsa Compartir/)).toBeInTheDocument();
    expect(screen.getByText(/Añadir a pantalla de inicio/)).toBeInTheDocument();
    expect(screen.getByText(/Pulsa «Añadir»/)).toBeInTheDocument();
  });

  it.each([false, true])('does not show when already installed (legacy=%s)', async (legacy) => {
    mockStandalone(true, legacy);
    await open();
    expect(screen.queryByTestId('install-guide')).toBeNull();
  });

  it('"Entendido" closes it but it comes back next launch', async () => {
    const repo = await open();
    fireEvent.click(screen.getByTestId('install-ok'));
    expect(screen.queryByTestId('install-guide')).toBeNull();
    await repo.flush();
    cleanup();
    await open(repo);
    expect(screen.getByTestId('install-guide')).toBeInTheDocument();
  });

  it('"No volver a mostrar" persists across launches', async () => {
    const repo = await open();
    fireEvent.click(screen.getByTestId('install-never'));
    expect(screen.queryByTestId('install-guide')).toBeNull();
    await repo.flush();
    expect((await repo.load()).installGuideHidden).toBe(true);
    cleanup();
    await open(repo);
    expect(screen.queryByTestId('install-guide')).toBeNull();
  });

  it('can be reopened from Settings even after being hidden, and reset keeps the choice', async () => {
    const repo = await open();
    fireEvent.click(screen.getByTestId('install-never'));
    await repo.flush();
    fireEvent.click(screen.getByTestId('tab-settings'));
    fireEvent.click(screen.getByTestId('install-guide-button'));
    expect(screen.getByTestId('install-guide')).toBeInTheDocument();
    fireEvent.click(screen.getByTestId('install-ok'));
    fireEvent.click(screen.getByTestId('reset-button'));
    fireEvent.click(screen.getByTestId('reset-confirm'));
    await repo.flush();
    expect((await repo.load()).installGuideHidden).toBe(true);
  });

  it('respects the bottom safe-area inset', async () => {
    await open();
    const css = (await import('node:fs')).readFileSync('src/ui/styles.css', 'utf8');
    expect(css).toMatch(/\.install-overlay\s*{[^}]*padding:[^;]*var\(--sab\)/);
    expect(screen.getByTestId('install-body')).toBeInTheDocument();
    expect(screen.getByTestId('install-ok')).toBeInTheDocument();
    expect(document.documentElement.style.getPropertyValue('--sab')).toBe('34px');
  });
});
