// @vitest-environment node
import { describe, it, expect, beforeAll } from 'vitest';
import { build } from 'vite';
import { existsSync, readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { config } from '../src/config';

const root = resolve(__dirname, '..');
const bases = ['./', '/opos-isa/'];

async function buildWith(base: string, outDir: string) {
  const prev = process.env.VITE_BASE;
  process.env.VITE_BASE = base;
  try {
    await build({ root, configFile: resolve(root, 'vite.config.ts'), logLevel: 'silent', build: { outDir, emptyOutDir: true } });
  } finally {
    if (prev === undefined) delete process.env.VITE_BASE; else process.env.VITE_BASE = prev;
  }
}

describe.each(bases)('build con VITE_BASE=%s', (base) => {
  let dir = '';
  beforeAll(async () => {
    dir = mkdtempSync(join(tmpdir(), 'opos-dist-'));
    await buildWith(base, dir);
    return () => rmSync(dir, { recursive: true, force: true });
  }, 120_000);

  const read = (f: string) => readFileSync(join(dir, f), 'utf8');

  it('contiene los ficheros esenciales', () => {
    for (const f of ['index.html', 'sw.js', 'manifest.webmanifest', 'questions.json', 'jokes.json',
      'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png']) {
      expect(existsSync(join(dir, f)), f).toBe(true);
    }
    expect(readdirSync(join(dir, 'splash')).length).toBeGreaterThanOrEqual(10);
  });

  it('manifest correcto y con rutas relativas existentes', () => {
    const m = JSON.parse(read('manifest.webmanifest'));
    expect(m.name).toBe('Opos Isa');
    expect(m.display).toBe('standalone');
    expect(m.lang).toBe('es');
    expect(m.theme_color).toBe(config.themeColor);
    expect(m.background_color).toBe(config.backgroundColor);
    expect(m.start_url).toBe('./');
    expect(m.scope).toBe('./');
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true);
    for (const i of m.icons) expect(existsSync(join(dir, i.src)), i.src).toBe(true);
  });

  it('index.html: meta iOS, iconos, splash y assets resolubles con la base', () => {
    const html = read('index.html');
    expect(html).toContain('apple-mobile-web-app-capable');
    expect(html).toContain('viewport-fit=cover');
    expect(html).toContain('rel="apple-touch-icon"');
    expect(html).toContain('apple-touch-startup-image');
    expect(html.match(/rel="manifest"/g)).toHaveLength(1);
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1] as string);
    expect(refs.length).toBeGreaterThan(10);
    for (const r of refs) {
      expect(r.startsWith('/') && !r.startsWith(base), `${r} fuera de la base`).toBe(false);
      const rel = r.startsWith(base) ? r.slice(base.length) : r.replace(/^\.\//, '');
      expect(existsSync(join(dir, rel)), r).toBe(true);
    }
  });

  it('el SW precachea preguntas, chistes, iconos, splash y shell, sin skipWaiting automático', () => {
    const sw = read('sw.js');
    for (const f of ['index.html', 'questions.json', 'jokes.json', 'manifest.webmanifest', 'icons/icon-192.png',
      'icons/apple-touch-icon.png', 'icons/icon-maskable-512.png', 'splash/splash-1170x2532.png']) {
      expect(sw, f).toContain(`"${f}"`);
    }
    expect(sw).toMatch(/assets\/index-[\w-]+\.js/);
    // skipWaiting sólo bajo mensaje explícito; sin clientsClaim ni skipWaiting incondicional
    expect(sw).toContain('SKIP_WAITING');
    expect(sw).not.toMatch(/clientsClaim/);
    expect(sw).not.toMatch(/install[^;]{0,40}skipWaiting/);
    expect(sw).toContain('cleanupOutdatedCaches');
    expect(sw).toContain('index.html');
  });

  it('el registro del SW usa la base', () => {
    const reg = read('registerSW.js');
    expect(reg).toContain(`'${base}sw.js'`);
    expect(reg).toContain(`scope: '${base}'`);
  });
});
