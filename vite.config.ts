import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';
import { config } from './src/config.ts';

const base = process.env.VITE_BASE || './';

/** Rellena los %TOKENS% de index.html desde src/config.ts (única fuente de verdad). */
const configHtml = (): Plugin => ({
  name: 'config-html',
  transformIndexHtml: (html) =>
    html
      .replaceAll('%TITLE%', config.title)
      .replaceAll('%SHORT_NAME%', config.shortName)
      .replaceAll('%DESCRIPTION%', config.description)
      .replaceAll('%THEME_COLOR%', config.themeColor),
});

export default defineConfig({
  base,
  plugins: [
    preact(),
    configHtml(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: 'auto',
      manifest: {
        name: config.title,
        short_name: config.shortName,
        description: config.description,
        lang: 'es',
        display: 'standalone',
        orientation: 'portrait',
        theme_color: config.themeColor,
        background_color: config.backgroundColor,
        id: './',
        start_url: './',
        scope: './',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,json,png,svg,ico,webmanifest}'],
        navigateFallback: 'index.html',
        cleanupOutdatedCaches: true,
        // Sin skipWaiting/clientsClaim: la versión nueva se activa al cerrar la app, sin recargar a mitad de pregunta.
        skipWaiting: false,
        clientsClaim: false,
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
    exclude: ['tests/e2e/**'],
  },
});
