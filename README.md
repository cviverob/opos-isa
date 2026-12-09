# Opos Isa

PWA para estudiar las oposiciones de **Celador/a (SCS Canarias, estabilización 2022)** con 300 preguntas tipo test. Funciona sin conexión, sin cuentas y sin servidor: todo el progreso se guarda en el propio dispositivo.

## Desarrollo

```bash
npm ci --include=dev   # (el entorno puede tener NODE_ENV=production)
npm run dev            # servidor de desarrollo
npm test               # tests unitarios y de UI (Vitest)
npm run test:e2e       # E2E con Playwright (Chromium, emulación iPhone)
npm run build          # dist/
npm run preview        # sirve dist/ en http://localhost:4173
```

Todo lo específico de la oposición está en `src/config.ts`.

## Despliegue en GitHub Pages

1. Crea un repositorio en GitHub y sube el código a la rama `main`.
2. En **Settings › Pages › Source** elige **GitHub Actions**.
3. El workflow `.github/workflows/deploy.yml` ejecuta los tests, compila con `VITE_BASE=/<nombre-del-repo>/` y publica `dist/`. Se lanza con cada push a `main` o a mano (Actions › Run workflow).
4. La app queda en `https://<usuario>.github.io/<repo>/`.

Para probar en local con la misma ruta base: `VITE_BASE=/mi-repo/ npm run build && npx vite preview` y abre `http://localhost:4173/mi-repo/`.

## Instalación en iPhone

1. Abre la dirección de la app **en Safari** (otros navegadores no permiten instalarla).
2. Pulsa **Compartir** (cuadrado con flecha).
3. Elige **Añadir a pantalla de inicio** y confirma con **Añadir**.
4. Abre «Opos Isa» desde el icono: se ejecuta a pantalla completa.

## Cómo funciona el offline

Un service worker (Workbox) guarda en caché toda la app (código, preguntas, chistes, iconos) en la primera visita; después abre sin red. Cuando hay una versión nueva se descarga en segundo plano y se activa al cerrar y volver a abrir la app, nunca a mitad de una pregunta. El progreso vive en IndexedDB (con respaldo en localStorage); si borras los datos del sitio en Safari, se pierde.

## Otra oposición

Consulta «Cómo crear otra oposición» en `CLAUDE.md`.
