import { config } from '../config';
import type { ThemeSetting } from '../data/state';

const DARK_COLOR = '#0d1b1a';

export const THEME_LABELS: Record<ThemeSetting, string> = { system: 'Sistema', light: 'Claro', dark: 'Oscuro' };

/** Resolves the effective scheme for a setting. */
export function resolveTheme(theme: ThemeSetting, prefersDark: boolean): 'light' | 'dark' {
  return theme === 'system' ? (prefersDark ? 'dark' : 'light') : theme;
}

const systemPrefersDark = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;

/** Sets `data-theme` (absent = follow system via prefers-color-scheme) and the theme-color meta. */
export function applyTheme(theme: ThemeSetting): void {
  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  const color = resolveTheme(theme, systemPrefersDark()) === 'dark' ? DARK_COLOR : config.themeColor;
  let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.appendChild(meta);
  }
  meta.content = color;
}

/** Re-applies the theme when the OS scheme changes (matters for «Sistema»). Returns an unsubscribe. */
export function watchSystemTheme(getTheme: () => ThemeSetting): () => void {
  if (typeof matchMedia !== 'function') return () => {};
  const mq = matchMedia('(prefers-color-scheme: dark)');
  const handler = () => applyTheme(getTheme());
  mq.addEventListener?.('change', handler);
  return () => mq.removeEventListener?.('change', handler);
}
