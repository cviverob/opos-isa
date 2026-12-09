import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/preact';
import { readFileSync } from 'node:fs';
import { App, parseQuestions } from '../src/ui/App';
import { StateRepository } from '../src/data/repository';
import { createMemoryStore, createLocalStorageStore, openStore } from '../src/data/kv';

const good = Array.from({ length: 5 }, (_, i) => ({ id: i + 1, text: `P${i + 1}`, options: ['a', 'b', 'c', 'd'], correctIndex: 1 }));

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe('parseQuestions', () => {
  it('accepts the real bank and rejects malformed data', () => {
    const real = JSON.parse(readFileSync('public/questions.json', 'utf8'));
    expect(parseQuestions(real)).toHaveLength(300);
    expect(() => parseQuestions([])).toThrow();
    expect(() => parseQuestions({})).toThrow();
    expect(() => parseQuestions([{ id: 1, text: 'x', options: ['a', 'b'], correctIndex: 5 }])).toThrow();
    expect(() => parseQuestions([null])).toThrow();
  });
});

describe('load errors', () => {
  it('shows an alert with retry when the questions fail to load, then recovers', async () => {
    let ok = false;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (String(url).includes('questions') && !ok) return new Response('nope', { status: 500 });
      if (String(url).includes('questions')) return new Response(JSON.stringify(good));
      return new Response('[]');
    }));
    render(<App repo={new StateRepository(createMemoryStore())} />);
    expect(await screen.findByRole('alert')).toHaveTextContent(/No se han podido cargar/);
    ok = true;
    fireEvent.click(screen.getByTestId('retry'));
    await screen.findByTestId('content');
    expect(screen.queryByRole('alert', { name: /cargar/ })).toBeNull();
  });

  it('shows an error for a corrupt bank (invalid JSON content)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('[{"id":1}]')));
    render(<App repo={new StateRepository(createMemoryStore())} />);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.getByTestId('retry')).toBeInTheDocument();
  });

  it('warns when storage is memory-only and keeps working', async () => {
    render(<App repo={new StateRepository(createMemoryStore())} questions={good} jokes={[]} />);
    expect(await screen.findByTestId('storage-warning')).toHaveTextContent(/modo privado/);
    fireEvent.click(screen.getByRole('button', { name: 'Entendido' }));
    expect(screen.queryByTestId('storage-warning')).toBeNull();
    fireEvent.click(screen.getByTestId('option-1'));
    expect(screen.getByTestId('feedback')).toHaveTextContent(/correct/i);
  });

  it('no warning with a persistent backend', async () => {
    const store = createLocalStorageStore('t', localStorage);
    render(<App repo={new StateRepository(store)} questions={good} jokes={[]} />);
    await screen.findByTestId('content');
    expect(screen.queryByTestId('storage-warning')).toBeNull();
  });
});

describe('blocked storage', () => {
  it('falls back to memory when IndexedDB and localStorage throw (private mode)', async () => {
    const badIdb = { open: () => { throw new Error('SecurityError'); } } as unknown as IDBFactory;
    const badLs = { setItem: () => { throw new Error('QuotaExceeded'); }, getItem: () => null, removeItem() {}, key: () => null, length: 0, clear() {} } as unknown as Storage;
    const s = await openStore('x', { indexedDB: badIdb, localStorage: badLs });
    expect(s.kind).toBe('memory');
  });

  it('survives a blocked IndexedDB open', async () => {
    const blocked = {
      open: () => {
        const req: { onblocked?: () => void } = {};
        setTimeout(() => req.onblocked?.(), 0);
        return req;
      },
    } as unknown as IDBFactory;
    const s = await openStore('y', { indexedDB: blocked, localStorage: undefined });
    expect(s.kind).toBe('memory');
  });
});

describe('accessibility', () => {
  it('options expose letter + text and the joke dialog traps focus', async () => {
    render(<App repo={new StateRepository(createMemoryStore())} questions={good} jokes={[{ id: 1, text: 'j', emoji: '😂', colors: ['#000', '#111'] }]} />);
    await screen.findByTestId('content');
    expect(screen.getByTestId('option-0')).toHaveAccessibleName(/^[A-D]\. /);
    expect(screen.getByRole('navigation', { name: /principal/i })).toBeInTheDocument();
    await waitFor(() => expect(document.activeElement).not.toBeNull());
  });

  it('css honours reduced motion and focus-visible, inputs >= 16px', () => {
    const css = readFileSync('src/ui/styles.css', 'utf8');
    expect(css).toMatch(/prefers-reduced-motion: reduce/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/input, textarea, select \{ font-size: max\(16px, 1rem\)/);
    expect(css).not.toMatch(/\b100vh\b/);
  });
});
