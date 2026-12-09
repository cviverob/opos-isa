import { useEffect, useRef } from 'preact/hooks';
import type { Joke } from '../domain';

interface Props {
  joke: Joke;
  onClose: () => void;
}

/** Modal with a big emoji illustration and a joke. Long text scrolls; the button is never covered. */
export function JokeDialog({ joke, onClose }: Props) {
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    btn.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      // Single focusable control: keep focus inside the modal.
      if (e.key === 'Tab') {
        e.preventDefault();
        btn.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, []);

  return (
    <div class="joke-overlay" data-testid="joke-overlay">
      <div class="joke-dialog" role="dialog" aria-modal="true" aria-labelledby="joke-title" data-testid="joke-dialog">
        <div class="joke-body" data-testid="joke-body">
          <div
            class="joke-art"
            aria-hidden="true"
            data-testid="joke-emoji"
            style={{ background: `linear-gradient(135deg, ${joke.colors[0]}, ${joke.colors[1]})` }}
          >
            {joke.emoji}
          </div>
          <h2 id="joke-title" class="joke-title">¡5 seguidas! Toca chiste</h2>
          <p class="joke-text" data-testid="joke-text">{joke.text}</p>
        </div>
        <div class="joke-actions" data-testid="joke-actions">
          <button ref={btn} type="button" class="next-btn" data-testid="joke-close" onClick={onClose}>
            Continuar
          </button>
        </div>
      </div>
    </div>
  );
}
