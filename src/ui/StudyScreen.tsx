import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { TripleTapDetector } from '../domain';
import { config } from '../config';
import { JokeDialog } from './JokeDialog';
import type { StudySession, AnswerOutcome } from '../study/session';

const LETTERS = ['A', 'B', 'C', 'D'];

interface Props {
  session: StudySession;
}

export function StudyScreen({ session }: Props) {
  const [, setTick] = useState(0);
  const rerender = () => setTick((t) => t + 1);
  const [outcome, setOutcome] = useState<AnswerOutcome | null>(null);
  const [hint, setHint] = useState(false);
  const detector = useMemo(() => new TripleTapDetector(), []);
  const lastQuestion = useRef<number | null>(null);

  const q = session.question;
  const content = useRef<HTMLElement>(null);
  useEffect(() => {
    content.current?.scrollTo?.(0, 0); // new question: start at the top
  }, [q?.id]);
  if (q && lastQuestion.current !== q.id) {
    lastQuestion.current = q.id;
    if (hint) setHint(false);
  }

  const answered = session.answeredIndex;
  const options = session.displayedOptions;
  const correctPos = session.correctPosition;

  const onLogoTap = () => {
    // Hidden trick: no visual, haptic or animated feedback of any kind.
    if (detector.onTap() && answered === null) setHint(true);
  };

  const choose = (pos: number) => {
    const res = session.answer(pos);
    if (!res) return;
    setHint(false);
    setOutcome(res);
    rerender();
  };

  const next = () => {
    session.next();
    setOutcome(null);
    setHint(false);
    rerender();
  };

  const closeJoke = () => {
    session.dismissJoke();
    setOutcome(null);
    setHint(false);
    rerender();
  };

  const joke = session.pendingJoke;
  const nextCycle = session.cycle;
  return (
    <div class="study">
      <header class="study-header">
        <div class="study-logo" aria-hidden="true" data-testid="logo" onClick={onLogoTap}>
          {config.logoEmoji}
        </div>
        <div class="study-title">{config.shortName}</div>
        <div class="cycle-badge" data-testid="cycle">Ciclo {nextCycle}</div>
      </header>

      <main class="study-content" data-testid="content" ref={content}>
        {q ? (
          <>
            <p class="question-meta">Pregunta {q.id} de {session.questions.length}</p>
            <h1 class="question-text">{q.text}</h1>
            <ul class="options" role="list">
              {options.map((text, pos) => {
                let cls = 'option';
                if (answered !== null) {
                  if (pos === correctPos) cls += ' correct';
                  else if (pos === answered) cls += ' wrong';
                } else if (hint && pos === correctPos) cls += ' hint';
                return (
                  <li key={pos}>
                    <button
                      type="button"
                      class={cls}
                      data-testid={`option-${pos}`}
                      disabled={answered !== null}
                      aria-label={`${LETTERS[pos]}. ${text}`}
                      aria-pressed={answered === pos}
                      onClick={() => choose(pos)}
                    >
                      <span class="option-letter" aria-hidden="true">{LETTERS[pos]}</span>
                      <span class="option-text">{text}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {answered !== null && (
              <p
                class={`feedback ${answered === correctPos ? 'ok' : 'bad'}`}
                role="status"
                data-testid="feedback"
              >
                {answered === correctPos
                  ? '¡Correcto!'
                  : `Incorrecto. La respuesta correcta es la ${LETTERS[correctPos]}.`}
              </p>
            )}
            {outcome?.cycleCompleted && (
              <p class="cycle-notice" role="status" data-testid="cycle-notice">
                🎉 ¡Has completado el ciclo {nextCycle - 1}! Empieza el ciclo {nextCycle}.
              </p>
            )}
          </>
        ) : (
          <p>No hay preguntas disponibles.</p>
        )}
      </main>

      <footer class="study-bar" data-testid="bar">
        <button type="button" class="next-btn" data-testid="next" disabled={answered === null} onClick={next}>
          Siguiente
        </button>
      </footer>
      {joke && <JokeDialog key={joke.id} joke={joke} onClose={closeJoke} />}
    </div>
  );
}
