import { useEffect, useState } from 'preact/hooks';
import { config } from '../config';
import { openStore, requestPersistentStorage } from '../data/kv';
import { StateRepository } from '../data/repository';
import { StudySession, type Question } from '../study/session';
import { StudyScreen } from './StudyScreen';

export interface AppDeps {
  repo?: StateRepository;
  questions?: readonly Question[];
}

async function loadQuestions(): Promise<Question[]> {
  const res = await fetch(config.questionsUrl);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as Question[];
}

export function App({ repo: repoProp, questions: questionsProp }: AppDeps = {}) {
  const [session, setSession] = useState<StudySession | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const repo = repoProp ?? new StateRepository(await openStore(config.storageId));
        const [state, questions] = await Promise.all([repo.load(), questionsProp ?? loadQuestions()]);
        void requestPersistentStorage();
        if (alive) setSession(new StudySession(questions, state, repo));
      } catch {
        if (alive) setError('No se han podido cargar las preguntas. Recarga la aplicación.');
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  if (session) return <StudyScreen session={session} />;
  return (
    <main class="screen">
      <div class="logo" aria-hidden="true">{config.logoEmoji}</div>
      <h1>{config.title}</h1>
      <p role={error ? 'alert' : 'status'}>{error ?? config.texts.placeholder}</p>
    </main>
  );
}
