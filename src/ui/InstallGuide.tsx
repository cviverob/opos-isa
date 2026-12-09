import { useEffect, useRef } from 'preact/hooks';
import { config } from '../config';

/** True when the app already runs from the home screen (iOS `navigator.standalone` or display-mode). */
export function isStandalone(): boolean {
  try {
    if ((navigator as Navigator & { standalone?: boolean }).standalone === true) return true;
    return typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches;
  } catch {
    return false;
  }
}

const ShareIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M8 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5H16" />
    <path d="M12 15V3" />
    <path d="m8.5 6.5 3.5-3.5 3.5 3.5" />
  </svg>
);
const SafariIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9.5" />
    <path d="m15.5 8.5-2 5-5 2 2-5z" />
  </svg>
);
const AddIcon = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
    <path d="M12 8v8M8 12h8" />
  </svg>
);

interface Props {
  onClose: () => void;
  onNeverShow: () => void;
}

export function InstallGuide({ onClose, onNeverShow }: Props) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div class="install-overlay" data-testid="install-guide">
      <div class="install-sheet" role="dialog" aria-modal="true" aria-labelledby="install-title">
        <div class="install-body" data-testid="install-body">
          <div class="install-logo" aria-hidden="true">{config.logoEmoji}</div>
          <h2 id="install-title">Instala {config.shortName} en tu iPhone</h2>
          <p class="install-lead">Así la tendrás como una app más en la pantalla de inicio y funcionará sin conexión.</p>
          <p class="install-warn" data-testid="install-warning">
            <strong>Importante:</strong> en iPhone esto sólo se puede hacer desde <strong>Safari</strong>, no desde Chrome ni otros navegadores.
          </p>
          <ol class="install-steps">
            <li>
              <span class="step-icon"><SafariIcon /></span>
              <span class="step-text"><strong>1. Abre la app en Safari.</strong> Entra en esta dirección con Safari.</span>
            </li>
            <li>
              <span class="step-icon"><ShareIcon /></span>
              <span class="step-text"><strong>2. Pulsa Compartir.</strong> Es el icono del cuadrado con una flecha hacia arriba, abajo en el centro de la pantalla.</span>
            </li>
            <li>
              <span class="step-icon"><AddIcon /></span>
              <span class="step-text"><strong>3. Elige «Añadir a pantalla de inicio».</strong> Desliza el menú hacia arriba si no la ves.</span>
            </li>
            <li>
              <span class="step-icon step-add">Añadir</span>
              <span class="step-text"><strong>4. Pulsa «Añadir» arriba a la derecha.</strong> ¡Listo! Ábrela desde su icono.</span>
            </li>
          </ol>
        </div>
        <div class="install-actions">
          <button type="button" class="primary" ref={ref} data-testid="install-ok" onClick={onClose}>Entendido</button>
          <button type="button" class="secondary" data-testid="install-never" onClick={onNeverShow}>No volver a mostrar</button>
        </div>
      </div>
    </div>
  );
}
