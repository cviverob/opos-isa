import { useState } from 'preact/hooks';
import type { StudySession } from '../study/session';
import type { ThemeSetting } from '../data/state';
import { THEME_LABELS, applyTheme } from './theme';

const THEMES: ThemeSetting[] = ['system', 'light', 'dark'];

export function SettingsScreen({ session, onReset, onShowInstallGuide }: { session: StudySession; onReset?: () => void; onShowInstallGuide?: () => void }) {
  const [settings, setSettings] = useState(session.state.settings);
  const [confirming, setConfirming] = useState(false);
  const [done, setDone] = useState(false);

  const update = (patch: Partial<typeof settings>) => {
    session.updateSettings(patch);
    setSettings(session.state.settings);
    if (patch.theme) applyTheme(patch.theme);
  };

  const doReset = async () => {
    await session.resetProgress();
    setConfirming(false);
    setDone(true);
    onReset?.();
  };

  return (
    <div class="panel">
      <header class="panel-header"><h1>Ajustes</h1></header>
      <main class="panel-content" data-testid="content">
        <section class="setting" aria-labelledby="theme-label">
          <h2 id="theme-label">Tema</h2>
          <div class="segmented" role="radiogroup" aria-labelledby="theme-label">
            {THEMES.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={settings.theme === t}
                class={settings.theme === t ? 'seg active' : 'seg'}
                data-testid={`theme-${t}`}
                onClick={() => update({ theme: t })}
              >
                {THEME_LABELS[t]}
              </button>
            ))}
          </div>
        </section>

        <section class="setting">
          <label class="switch-row">
            <span>
              <strong>Mezclar opciones</strong>
              <small>Cambia el orden de las respuestas en cada pregunta.</small>
            </span>
            <input
              type="checkbox"
              role="switch"
              data-testid="shuffle-switch"
              checked={settings.shuffleOptions}
              onChange={(e) => update({ shuffleOptions: (e.currentTarget as HTMLInputElement).checked })}
            />
          </label>
        </section>

        <section class="setting">
          <h2>Instalación</h2>
          <p>Cómo añadir la app a la pantalla de inicio del iPhone.</p>
          <button type="button" class="secondary" data-testid="install-guide-button" onClick={onShowInstallGuide}>
            Cómo instalar la app
          </button>
        </section>

        <section class="setting">
          <h2>Progreso</h2>
          <p>Borra el historial, las rachas y el ciclo. Los ajustes se conservan.</p>
          <button type="button" class="danger" data-testid="reset-button" onClick={() => { setDone(false); setConfirming(true); }}>
            Reiniciar progreso
          </button>
          {done && <p role="status" data-testid="reset-done">Progreso reiniciado.</p>}
        </section>
      </main>

      {confirming && (
        <div class="confirm-overlay" data-testid="confirm-overlay">
          <div class="confirm-dialog" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title" aria-describedby="confirm-desc">
            <h2 id="confirm-title">¿Reiniciar el progreso?</h2>
            <p id="confirm-desc">Se perderán el historial de preguntas, las rachas y el ciclo. No se puede deshacer.</p>
            <div class="confirm-actions">
              <button type="button" class="secondary" data-testid="reset-cancel" onClick={() => setConfirming(false)}>Cancelar</button>
              <button type="button" class="danger" data-testid="reset-confirm" onClick={doReset}>Reiniciar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
