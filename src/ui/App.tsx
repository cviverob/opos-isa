import { useEffect, useState } from 'preact/hooks';
import { config } from '../config';
import { openStore, requestPersistentStorage } from '../data/kv';
import { StateRepository } from '../data/repository';
import { parseJokes, type Joke } from '../domain';
import { StudySession, type Question } from '../study/session';
import { StudyScreen } from './StudyScreen';
import { StatsScreen } from './StatsScreen';
import { SettingsScreen } from './SettingsScreen';
import { applyTheme, watchSystemTheme } from './theme';
import { InstallGuide, isStandalone } from './InstallGuide';
import { TabBar, type Tab } from './TabBar';

export interface AppDeps {
  repo?: StateRepository;
  questions?: readonly Question[];
  jokes?: readonly Joke[];
}

export function parseQuestions(data: unknown): Question[] {
  if (!Array.isArray(data) || data.length === 0) throw new Error('empty question bank');
  for (const q of data as Partial<Question>[]) {
    if (
      !q || typeof q.id !== 'number' || typeof q.text !== 'string' || !Array.isArray(q.options) ||
      q.options.length < 2 || typeof q.correctIndex !== 'number' || !q.options[q.correctIndex]
    ) {
      throw new Error('invalid question');
    }
  }
  return data as Question[];
}

async function loadQuestions(): Promise<Question[]> {
  const res = await fetch(config.questionsUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return parseQuestions(await res.json());
}

async function loadJokes(): Promise<Joke[]> {
  try {
    const res = await fetch(config.jokesUrl);
    return res.ok ? parseJokes(await res.json()) : [];
  } catch {
    return []; // jokes are optional: studying must work without them
  }
}

export function App({ repo: repoProp, questions: questionsProp, jokes: jokesProp }: AppDeps = {}) {
  const [session, setSession] = useState<StudySession | null>(null);
  const [tab, setTab] = useState<Tab>('study');
  const [repo, setRepo] = useState<StateRepository | null>(null);
  const [guide, setGuide] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const repo = repoProp ?? new StateRepository(await openStore(config.storageId));
        const [state, questions, jokes] = await Promise.all([
          repo.load(),
          questionsProp ?? loadQuestions(),
          jokesProp ?? loadJokes(),
        ]);
        void requestPersistentStorage();
        if (alive) {
          setRepo(repo);
          setStorageWarning(repo.storageKind === 'memory');
          setGuide(!state.installGuideHidden && !isStandalone());
        }
        applyTheme(state.settings.theme);
        if (alive) setSession(new StudySession(questions, state, repo, undefined, undefined, jokes));
      } catch {
        if (alive) setError('No se han podido cargar las preguntas. Comprueba la conexión y vuelve a intentarlo.');
      }
    })();
    return () => {
      alive = false;
    };
  }, [attempt]);

  useEffect(() => {
    if (!session) return;
    return watchSystemTheme(() => session.state.settings.theme);
  }, [session]);

  if (session) {
    return (
      <div class="shell">
        {storageWarning && (
          <div class="storage-warning" role="alert" data-testid="storage-warning">
            <span>Tu navegador no permite guardar datos (¿modo privado?). El progreso se perderá al cerrar la app.</span>
            <button type="button" class="secondary" onClick={() => setStorageWarning(false)}>Entendido</button>
          </div>
        )}
        <div class="shell-main">
          {tab === 'study' && <StudyScreen session={session} />}
          {tab === 'stats' && <StatsScreen session={session} />}
          {tab === 'settings' && <SettingsScreen session={session} onShowInstallGuide={() => setGuide(true)} />}
        </div>
        <TabBar tab={tab} onChange={setTab} />
        {guide && (
          <InstallGuide
            onClose={() => setGuide(false)}
            onNeverShow={() => {
              void repo?.saveInstallGuideHidden(true);
              setGuide(false);
            }}
          />
        )}
      </div>
    );
  }
  return (
    <main class="screen">
      <div class="logo" aria-hidden="true">{config.logoEmoji}</div>
      <h1>{config.title}</h1>
      <p role={error ? 'alert' : 'status'}>{error ?? config.texts.placeholder}</p>
      {error && (
        <button
          type="button"
          class="next-btn retry-btn"
          data-testid="retry"
          onClick={() => {
            setError(null);
            setAttempt((n) => n + 1);
          }}
        >
          Reintentar
        </button>
      )}
    </main>
  );
}
