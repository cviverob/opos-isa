# Release — Opos Isa

## Artefactos publicables
**Ninguno (sin cambios).** Es una PWA web (sin APK). No hay Firebase, `.firebaserc` ni destino de despliegue configurado.
El despliegue a GitHub Pages (`.github/workflows/deploy.yml`) está listo pero se hará más adelante con el usuario
(requiere crear el remoto y activar Settings › Pages › Source = GitHub Actions). Hasta entonces no se publica nada.

## Verificación de release (sin publicar)
```
npm ci --include=dev
npm run typecheck && npm run build && npm test && npm run test:e2e
```
Salida: `dist/` (PWA con precache total). Cuando exista el remoto: push a `main` dispara el workflow y
la URL será `https://<usuario>.github.io/<repo>/`; verificar que `manifest.webmanifest` y `sw.js` responden 200.

## Pendiente (marcado)
- Remoto GitHub y activación de Pages: decisión del usuario.
