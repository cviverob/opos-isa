# Opos Isa

## Visión
PWA instalable en iPhone (Safari > Compartir > Añadir a pantalla de inicio) para estudiar las oposiciones de **Celador/a (SCS Canarias, estabilización 2022)** con 300 preguntas tipo test (A-D, una correcta). Es el equivalente web de la app Android **Opos Juana** (`../opos-juana/`, ver su CLAUDE.md y `app/src/main/java/com/opos/juana/domain/*.kt`): mismo diseño funcional y mismo algoritmo SRS, portado a TypeScript. Usuario único, sin backend, sin cuentas, 100 % offline tras la primera carga. UI en español. Plantilla reutilizable para otras oposiciones.

Fuente: `/var/lib/cacharrin-claude/inputs/opos-isa/preguntas.pdf` (75 págs; certificado + anexo «Listado de preguntas definitivo», preguntas 1..300 con opciones `A)`–`D)` y `Respuesta Correcta: X`; 7 de reserva ya incluidas en 1..300; cabeceras/pies repetidos que ignorar; enunciados que cruzan página).

## Requisitos funcionales
1. `public/questions.json` `[{id,text,options[4],correctIndex}]` extraído del PDF con `tools/extract_questions.py` y validado con `tools/validate_questions.py` (300, 4 opciones, 1 correcta, ids únicos, sin cabeceras/pies colados).
2. Selección de pregunta: (a) falladas con revisión vencida (sólo por nº de preguntas contestadas: objetivo aleatorio 15-20 tras fallar, luego 30-40 y 60-80 tras aciertos en revisión; fallar reinicia al paso 0), (b) nunca vistas, (c) menos dominadas; nunca repetir la inmediata. `Clock` y `Random` inyectables.
3. Historial por pregunta: vistas, aciertos, fallos, última vez, racha, paso de revisión.
4. Ciclos con contador visible.
5. Ajuste «mezclar opciones» (persistente); opciones tipo «Todas/Ninguna/Ambas…» siempre al final; no mezclar preguntas cuyas opciones referencian otras por letra (como Juana).
6. Persistencia total (IndexedDB, fallback localStorage; pedir `navigator.storage.persist()` si existe): progreso, ciclo, vistas, pregunta en curso con su respuesta ya dada, rachas actual/mejor, chistes mostrados, ajustes.
7. Cada 5 aciertos seguidos: diálogo con chiste + emoji/ilustración grande. ≥300 chistes en español, sin repetir, registro persistente, reinicio sólo al agotarse; la racha de chiste se reinicia tras mostrarlo o al fallar. Chistes originales, apropiados, con guiños al mundo celador/hospital.
8. Truco oculto: 3 toques al logo en ≤1,5 s resaltan la respuesta correcta, sin ningún feedback visible de que existe.
9. Estadísticas: vistas, dominadas, pendientes, racha actual/mejor, % aciertos, ciclo.
10. Ajustes: tema sistema/claro/oscuro, mezclar opciones, reiniciar progreso con confirmación.
11. Feedback inmediato al responder y botón Siguiente.
12. Nombre «Opos Isa», UI en español, icono propio (PNG 180/192/512, maskable, apple-touch-icon) y splash coherente.
13. PWA: manifest (standalone, theme-color, lang es), service worker con precache total, meta tags iOS (`apple-mobile-web-app-capable`, `status-bar-style`, `apple-touch-icon`, `viewport-fit=cover`), safe-area (`env(safe-area-inset-*)`) arriba y abajo, tap targets ≥44 px, inputs ≥16 px, sin zoom accidental, sin hover como requisito, sin APIs no soportadas en Safari iOS.
14. `base` configurable (`VITE_BASE`, por defecto `./`) para GitHub Pages bajo `/<repo>/`; rutas relativas.
15. `.github/workflows/deploy.yml` (build + deploy-pages) listo pero NO ejecutado; README breve en español (despliegue en Pages + instalación en iPhone).
16. Todo lo específico de la oposición en `src/config.ts` (título, nombre corto, color de tema, emoji del logo, rutas del banco de preguntas/chistes, textos).

## Stack
Node 24 / npm. Vite + TypeScript estricto + Preact (+ `@preact/preset-vite`), `vite-plugin-pwa` (Workbox generateSW, precache de todo), Vitest + jsdom + `@testing-library/preact` + `fake-indexeddb`, Playwright (Chromium; WebKit si disponible) para E2E. Dominio puro en TS sin DOM.

## Estructura
```
src/config.ts            # única config de la oposición
src/domain/              # SRS, selección, rachas, chistes, mezcla, triple-tap (puro, Clock/Random inyectables)
src/data/                # persistencia (IndexedDB+fallback), repositorios
src/ui/                  # pantallas Preact (Estudio, Estadísticas, Ajustes), componentes, estilos
public/{questions.json,jokes.json,icons/}
tools/                   # extract_questions.py, validate_questions.py, generate_jokes.py, jokes_data.txt, make_icons.py
tests/                   # unit (Vitest) ; e2e/ (Playwright)
.github/workflows/deploy.yml
```

## Toolchains (espacio de usuario, sin sudo)
- Node 24 ya instalado. `npm ci`.
- Python: `~/work/venv/bin/python -I` (pymupdf). Copia del PDF en `~/work/opos-pdf-isa/preguntas.pdf`.
- Playwright: navegadores en `~/.cache/ms-playwright` (chromium-1254/1255). Si falta: `npx playwright install chromium` (o webkit, sin sudo).
- Iconos: generar con Python (Pillow en el venv, o `pip install` en el venv) o con Playwright/Chromium renderizando SVG.

## Comandos
```
npm run dev            # servidor de desarrollo
npm run build          # tsc + vite build -> dist/
npm run preview        # sirve dist/ (puerto 4173)
npm test               # vitest run
npm run test:e2e       # playwright (build + preview)
npm run typecheck
```

## Convenciones
Código en inglés, UI en español. Inmutabilidad en el dominio; el dominio no toca DOM ni almacenamiento. Colores sólo vía variables CSS de tema (claro/oscuro). Toda pantalla respeta safe-area arriba y abajo y `viewport-fit=cover`. `100dvh`, nunca `100vh` puro. Sin commits ni push; sin desplegar.

## Cómo crear otra oposición
1. Copiar el proyecto (sin `node_modules/`, `dist/`, `.git/`) y `npm ci --include=dev`.
2. Editar `src/config.ts`: `title`, `shortName`, `description`, `themeColor`, `backgroundColor`, `logoEmoji`, `storageId` (único por oposición: separa los datos en el mismo dominio), `texts`. `index.html` (título, descripción, theme-color, título iOS) y el manifest se rellenan solos desde la config (plugin `config-html` en `vite.config.ts`, tokens `%TITLE%` etc.).
3. Preguntas: copiar el PDF a `~/work/opos-pdf-<x>/preguntas.pdf`, adaptar `tools/extract_questions.py` si cambia el formato y ejecutar `~/work/venv/bin/python -I tools/extract_questions.py [pdf] [salida]` + `tools/validate_questions.py` (esperan 300 preguntas: ajustar el total en el validador y en `tests/questions.test.ts`).
4. Chistes: editar `tools/jokes_data.txt` (`emoji|texto`) y ejecutar `tools/generate_jokes.py` (≥300, sin duplicados).
5. Iconos y splash: `~/work/venv/bin/python -I tools/make_icons.py` (lee color/emoji/nombre de la config).
6. Colores de la UI: `--primary` y `--hint` en `src/ui/styles.css` (tema claro/oscuro) y `DARK_COLOR` en `src/ui/theme.ts`; alinearlos con `themeColor`.
7. Textos específicos que quedan fuera de config (verificado con grep): la regex de `src/domain/shuffle.ts` menciona «funciones del celador» (heurística de referencias entre opciones; revisar con el nuevo banco), `README.md` (nombre/título), `tests/build.test.ts` (nombre del manifest `Opos Isa` y base `/opos-isa/`).
8. Despliegue: `.github/workflows/deploy.yml` usa `VITE_BASE=/${{ github.event.repository.name }}/` y no necesita cambios. Probar la base con `VITE_BASE=/repo/ npx vite build --outDir /tmp/x && VITE_BASE=/repo/ npx vite preview --outDir /tmp/x` (verificado: `/repo/`, manifest, sw.js, questions.json e iconos responden 200).

## Despliegue (tarea #411)
- `.github/workflows/deploy.yml` (no ejecutado): push a `main`/manual -> `npm ci --include=dev`, `npm test`, `npm run build` con `VITE_BASE=/<repo>/`, `configure-pages`, `upload-pages-artifact` (`dist`) y job `deploy` con `deploy-pages`; permisos `contents: read, pages: write, id-token: write`. Requiere Settings › Pages › Source = GitHub Actions.
- `README.md` en español: desarrollo, Pages, instalación en iPhone, offline.

## Definition of done
Typecheck y build limpios; tests verdes (incluida UI jsdom con safe-area inferior por pantalla); probado en Chromium headless 390x844 (flujo, recarga, offline); capturas revisadas; notas añadidas a este fichero; `.cacharrin/project.json` correcto.

## Notas de entorno (tarea #400)
- El entorno del agente tiene `NODE_ENV=production`, que hace que `npm ci`/`npm i` OMITAN las devDependencies. Instalar con `npm ci --include=dev` (o `NODE_ENV=development npm ci`).
- Versiones: Vite 8, TypeScript 7, Vitest 5, vite-plugin-pwa 2, Preact 11, Playwright 1.65 (usa chromium ya instalado en `~/.cache/ms-playwright`).
- Config de Vitest dentro de `vite.config.ts` (importa `defineConfig` de `vitest/config`); setup en `tests/setup.ts` (jest-dom + `fake-indexeddb/auto`); tests unitarios en `tests/*.test.ts(x)`, E2E en `tests/e2e/*.spec.ts` (excluidos de Vitest).
- `npm run test:e2e` construye y sirve con `vite preview` (4173); emula iPhone 13 en Chromium; capturas en `test-results/`.
- `vite.config.ts` importa `./src/config.ts` (con extensión) para generar el manifest desde la config.
- Los iconos actuales en `public/icons/` son marcadores de posición lisos (se sustituyen en la tarea de iconos; Pillow instalado en el venv).

## Banco de preguntas (tarea #401)
- Regenerar: `~/work/venv/bin/python -I tools/extract_questions.py [pdf] [salida]` (por defecto `~/work/opos-pdf-isa/preguntas.pdf` -> `public/questions.json`) y validar con `~/work/venv/bin/python -I tools/validate_questions.py`.
- El extractor recorre el anexo (desde la página con «Listado de preguntas definitivo»), descarta cabeceras y pies por página, y usa una máquina de estados (id esperado consecutivo) para soportar enunciados/opciones que cruzan página y números pegados al texto (`298. Señale…`).
- `tests/questions.test.ts` valida el JSON (300, 4 opciones distintas, ids únicos, sin texto de cabecera/pie, casos que cruzan página). Distribución de correctas: A 51, B 62, C 105, D 82.

## Dominio SRS (tarea #402)
- `src/domain/` (puro, inmutable, sin DOM): `clock.ts` (`Clock`, `systemClock`), `random.ts` (`Random.nextInt(bound)`, `seededRandom` mulberry32), `schedulerConfig.ts` (`reviewQuestionRanges` [15,20],[30,40],[60,80]; `createSchedulerConfig` valida), `questionProgress.ts` (funciones sobre el interfaz `QuestionProgress`: `newProgress`, `afterAnswer`, `isReviewDue`, `isMastered`, `accuracy`), `schedulerState.ts` (`seenInCycle` es array serializable), `scheduler.ts` (`SpacedRepetitionScheduler.next/recordAnswer`), `tripleTap.ts`. Reexportado desde `src/domain/index.ts`.
- Port 1:1 de Juana: prioridad falladas vencidas (la más atrasada) > nunca vistas > menos dominadas (precisión, racha, más antigua); nunca repite la inmediata salvo que sea la única; ciclo se completa al ver todas. Tests en `tests/scheduler.test.ts` y `tests/tripleTap.test.ts`.
- Las rachas actual/mejor global y la de chistes se implementarán en la capa de datos/UI (no en #402).

## Persistencia (tarea #403)
- `src/data/kv.ts`: `KeyValueStore` async (`get/set/remove/keys/close`) con backends IndexedDB (`openIndexedDbStore`), localStorage (`createLocalStorageStore`, JSON con prefijo) y memoria. `openStore(config.storageId)` elige IndexedDB → localStorage → memoria (con prueba de escritura, por modo privado de Safari). `requestPersistentStorage()` llama a `navigator.storage.persist()` si existe y nunca lanza.
- `src/data/state.ts`: `AppState` (progress, scheduler, current{questionId, optionOrder, answeredIndex}, streaks{current,best,jokeStreak}, jokesShown, settings{theme,shuffleOptions}), defaults y `sanitize*` (validan datos corruptos por parte).
- `src/data/repository.ts`: `StateRepository(store)`: `load()` (migra y sanea; nunca lanza), `saveProgress/saveScheduler/saveStreaks/saveSettings/saveJokesShown/saveCurrent/saveAnswer`, `resetProgress()` (conserva ajustes), `flush()`. Escrituras serializadas en cola; errores de escritura se tragan. Una clave por parte; `schemaVersion` (`SCHEMA_VERSION`=1) y tabla `migrations[fromVersion]`; versión mayor a la conocida no se toca.
- Tests: `tests/persistence.test.ts` (fake-indexeddb, cierre/reapertura, corrupción, migraciones, fallbacks).

## Chistes (tarea #404)
- `tools/jokes_data.txt` (`emoji|texto`, 345 chistes; base de Juana + guiños de celador/hospital) -> `~/work/venv/bin/python -I tools/generate_jokes.py [--check]` -> `public/jokes.json` `[{id,text,emoji,colors:[a,b]}]` (ids desde `ID_BASE`=2001; valida ≥300, 10–150 caracteres, sin duplicados).
- `src/domain/jokes.ts` (puro): `advanceJokeStreak(streak, correct)` (cada 5 aciertos → `jokeDue`, y se reinicia; fallo reinicia), `pickJoke(jokes, shownIds, random)` (sin repetir, ignora ids obsoletos, reinicia el registro sólo al agotarse), `parseJokes`, `JokeRepository` (envoltorio con estado; la persistencia en `AppState.jokesShown`/`streaks.jokeStreak` la hace la capa UI/datos). Tests: `tests/jokes.test.ts`.

## Pantalla de estudio (tarea #405)
- `src/domain/shuffle.ts`: `optionOrderFor(options, shuffle, random)` (posición mostrada -> índice original); las opciones «Todas/Ninguna/Ambas…» van al final y no se mezcla si una opción referencia otra por letra («Las respuestas A y B…»).
- `src/study/session.ts`: `StudySession` (no UI) une scheduler + persistencia: `question`, `displayedOptions`, `correctPosition`, `answer(pos)` -> `{correct, jokeDue, cycleCompleted}`, `next()`; guarda con `repo.saveAnswer/saveCurrent` y actualiza rachas (actual/mejor/chiste). Restaura la pregunta en curso con su respuesta.
- `src/ui/App.tsx` (carga store+preguntas; props `repo`/`questions` inyectables para tests) y `src/ui/StudyScreen.tsx` (cabecera con logo + «Ciclo N», enunciado, opciones, feedback, aviso de ciclo completado, barra inferior con Siguiente). `onJokeDue` queda sin conectar: el diálogo es la tarea #406.
- Truco: 3 toques al logo (`TripleTapDetector`) añade la clase `.hint` (borde discontinuo) a la correcta; el logo no cambia (div sin role/tabindex).
- Safe-area: variables `--sat/--sab/--sal/--sar` (`env(safe-area-inset-*)`) en `:root`; layout `100dvh` header / contenido con scroll / barra inferior (hermana, no solapa). Los tests sobrescriben `--sab`.
- Tests: `tests/study.test.tsx`, `tests/shuffle.test.ts`, E2E `tests/e2e/smoke.spec.ts` (capturas en `test-results/study-*.png`). El Chromium headless no tiene fuente emoji (el logo sale como cuadrado en capturas; en iPhone sí se ve).

## Diálogo de chiste (tarea #406)
- `AppState.pendingJoke` (id | null, clave `pendingJoke`, saneada en `sanitizePendingJoke`; `repo.savePendingJoke`, y `saveAnswer({pendingJoke, jokesShown})`). `StudySession` recibe `jokes` (6.º parámetro) y al 5.º acierto seguido elige con `pickJoke`, guarda `jokesShown` + `pendingJoke` en la misma escritura que la respuesta; `jokeDue` sólo es true si hay chiste (banco vacío => sin diálogo). `session.pendingJoke` / `session.dismissJoke()` (limpia y pasa a la siguiente pregunta). Un id pendiente que ya no está en el banco se descarta.
- `src/ui/JokeDialog.tsx`: modal (`role=dialog`, `aria-modal`, Escape cierra) con ilustración emoji grande sobre degradado `colors`, texto con scroll (`.joke-body`) y barra de acción separada (`.joke-actions`, botón «Continuar» ≥44 px). El overlay suma `--sat/--sab/--sal/--sar`. Recargar con el diálogo abierto lo restaura sin elegir otro chiste.
- `App` carga `jokes.json` (`config.jokesUrl`; fallo => sin chistes, prop `jokes` inyectable en tests).
- Tests: `tests/jokeDialog.test.tsx` (5.º acierto, fallo, cierre, sin repetición, recarga, safe-area), E2E `tests/e2e/joke.spec.ts` (captura `test-results/joke-1-dialog.png`).

## Estadísticas y navegación (tarea #407)
- `src/ui/App.tsx` monta `.shell` (100dvh): `.shell-main` (pantalla activa: Estudio/Estadísticas/Ajustes) + `TabBar` inferior (`src/ui/TabBar.tsx`, `data-testid=tabbar/tab-*`, ≥56 px). La barra de pestañas es dueña del inset inferior (`--sab`); dentro del shell `.study-bar` usa sólo 12 px (regla `.shell-main .study-bar`). `.panel/.panel-header/.panel-content` son el layout de pantallas secundarias (safe-area arriba con `--sat`).
- `src/domain/stats.ts`: `computeStats(ids, progress)` (vistas, dominadas, pendientes = total − dominadas, % aciertos global redondeado o null). `src/ui/StatsScreen.tsx` añade rachas (`state.streaks`) y ciclo. Se vuelve a calcular al entrar en la pestaña.
- `SettingsScreen.tsx` es un marcador («Próximamente»): lo implementa la tarea de Ajustes.
- Tests: `tests/stats.test.tsx` (datos conocidos, navegación, safe-area), E2E `tests/e2e/stats.spec.ts` (capturas `test-results/stats-*.png`).

## Ajustes (tarea #408)
- `src/ui/SettingsScreen.tsx` (props `session`, `onReset?`): tema (radiogroup Sistema/Claro/Oscuro), interruptor «Mezclar opciones», «Reiniciar progreso» con `alertdialog` de confirmación (`.confirm-overlay` suma `--sat/--sab/--sal/--sar`). Los controles están en `.panel-content` (scroll) sobre la `TabBar`, que posee el inset inferior.
- `src/ui/theme.ts`: `applyTheme(theme)` pone `data-theme` en `<html>` (sistema = sin atributo, el CSS usa `prefers-color-scheme`) y actualiza `<meta name="theme-color">` (claro = `config.themeColor`, oscuro `#0d1b1a`); `watchSystemTheme` reaplica si cambia el esquema del SO. Se aplica al cargar el estado en `App`.
- `StudySession.updateSettings(patch)` guarda ajustes (la mezcla afecta a la siguiente pregunta; la en curso conserva su `optionOrder` guardado) y `StudySession.resetProgress()` borra progreso/rachas/ciclo/chiste pendiente conservando ajustes y elige una pregunta nueva.
- Tests: `tests/settings.test.tsx` (tema, mezcla, OptionOrder con el banco real, reinicio, safe-area), E2E `tests/e2e/settings.spec.ts` (capturas `test-results/settings-*.png`).

## Iconos, manifest, splash y SW (tarea #409)
- `~/work/venv/bin/python -I tools/make_icons.py` lee `themeColor/backgroundColor/logoEmoji/shortName` de `src/config.ts` y genera `public/icons/{apple-touch-icon(180),icon-192,icon-512,icon-maskable-512}.png` y 15 pantallas de arranque iOS `public/splash/splash-WxH.png` (logo + nombre sobre `backgroundColor`). Sin fuente emoji en el servidor, dibuja un logo vectorial (cruz médica + latido); con `EMOJI_FONT=/ruta/NotoColorEmoji.ttf` dibuja el emoji de config.
- `index.html` enlaza `apple-touch-startup-image` (media queries por dispositivo; relativas) y meta iOS; el `<link rel=manifest>` lo inyecta vite-plugin-pwa (manifest con `id/start_url/scope` = `./`).
- SW (`registerType: 'prompt'`, Workbox generateSW): precache de todo `dist` (shell, assets, json, iconos, splash), `skipWaiting`/`clientsClaim` desactivados: una versión nueva se instala en segundo plano y se activa al cerrar la app (no recarga a mitad de pregunta). `cleanupOutdatedCaches` activo; navegación con fallback a `index.html`.
- Tests: `tests/build.test.ts` (construye con `VITE_BASE=./` y `/opos-isa/` en tmp e inspecciona manifest, index.html, referencias, precache y registro del SW), E2E `tests/e2e/offline.spec.ts` (SW activo, recarga sin red, captura `offline-1.png`).
- Otra oposición: cambiar config y ejecutar `tools/make_icons.py`.

## Bienvenida / instalar en iPhone (tarea #414)
- `src/ui/InstallGuide.tsx`: hoja a pantalla completa (`role=dialog`, iconos SVG propios) con aviso «sólo desde Safari», 4 pasos y botones «Entendido» (cierra; vuelve en el siguiente arranque) y «No volver a mostrar» (persiste `AppState.installGuideHidden`, clave `installGuideHidden`, `repo.saveInstallGuideHidden`; `resetProgress` NO la borra). `isStandalone()` mira `navigator.standalone` y `matchMedia('(display-mode: standalone)')`; instalada => no se muestra.
- `App` decide al cargar; Ajustes tiene «Cómo instalar la app» (`onShowInstallGuide`) para reabrirla. El overlay suma `--sat/--sab/--sal/--sar`; el cuerpo hace scroll y los botones quedan fijos.
- Tests: `tests/setup.ts` simula `navigator.standalone=true` por defecto (para que la hoja no tape otras pantallas); `tests/installGuide.test.tsx` lo sobrescribe. E2E: `tests/e2e/fixtures.ts` (`test` con standalone simulado; lo usan todos los specs salvo `install.spec.ts`, captura `test-results/install-1.png`).

## E2E completo (tarea #410)
- WebKit no está instalado: los E2E corren en Chromium con emulación iPhone 13 (390x844). `npm run test:e2e` (11 tests, ~10 s).
- `tests/e2e/screens.spec.ts`: capturas de estudio/respondida/estadísticas/ajustes/confirmación/chiste en claro y oscuro (`emulateMedia`) con insets simulados (`--sat` 47 px, `--sab` 34 px), comprobando sin desborde horizontal y que botones/radios no salen del viewport ni quedan bajo el inset inferior; y persistencia de respuesta en curso + ajustes + estadísticas tras recargar. El resto de flujos (chiste, offline con `context.setOffline`, ajustes, instalar) están en sus specs.
- Capturas: `tests/e2e/screenshots/` (ignorada en git; se regenera al ejecutar los E2E). Las de `test-results/` son de los otros specs.

## Pulido UX, accesibilidad y errores (tarea #412)
- Errores: `parseQuestions` (App.tsx) valida el banco (vacío/malformado => error); pantalla de carga con `role=alert` y botón «Reintentar» (`data-testid=retry`, re-ejecuta la carga). `StateRepository.storageKind`; si es `memory` (IndexedDB y localStorage bloqueados, modo privado) se muestra un aviso descartable `storage-warning` y la app sigue funcionando.
- Accesibilidad: `:focus-visible` con contorno propio, opciones con `aria-label` «A. texto», diálogo de chiste con foco atrapado y restaurado al cerrar, scroll al inicio en cada pregunta, contrastes verificados AA (≥4,5) en claro y oscuro (`.danger` oscuro con texto oscuro).
- Movimiento: animaciones sutiles (entrada de pregunta, feedback, diálogos) anuladas con `prefers-reduced-motion: reduce`.
- Táctil: `touch-action: manipulation`, `user-select:none` y `-webkit-touch-callout:none` en botones/UI (el texto de preguntas y chistes sigue siendo seleccionable), inputs 16 px, viewport `maximum-scale=1`.
- Rendimiento: JS 41 kB (15 kB gzip), CSS 2,9 kB gzip, sin dependencias extra.
- Tests: `tests/errors.test.tsx`, E2E `tests/e2e/errors.spec.ts` (capturas `test-results/error-*.png`).

## Revisión final (tarea #413)
- Batería verde: typecheck, build (PWA precache 30 entradas), `npm test` (128 tests, 15 ficheros) y `npm run test:e2e` (15 tests Chromium 390x844).
- Truco: el logo es `div aria-hidden` sin role/tabindex/cursor; sólo añade `.hint` (borde discontinuo) a la correcta tras 3 toques.
- Comodines: `tests/wildcards.test.ts` comprueba con el banco real (ids 85, 99, 119, 142) que «Todas/Ninguna…» quedan siempre al final al mezclar.
- Los 16 requisitos de este fichero están cubiertos por los tests/E2E anteriores; sin pendientes conocidos. `.cacharrin/project.json` correcto (build + preview en `$PORT`).

## Letra grande (tarea #416)
- Escala tipográfica centralizada en variables `--fs-*` de `:root` (`src/ui/styles.css`): base/botones/ajustes/estadísticas/bienvenida/chiste 22 px, enunciado 25 px, opciones 22 px, secundario 18 px (nunca menos), pestañas 17 px, títulos 30 px, valores de estadística 36 px, interlineado `--lh` 1,4; títulos en negrita. Todo en `rem` (raíz 100 %); en iOS `@supports (font: -apple-system-body)` hace que rem siga Dynamic Type. NO poner `font-size` en `html` (rem se rompería): sólo en `body`.
- Botones de confirmación apilados; textos con `overflow-wrap: anywhere`; el contenido largo hace scroll dentro de su panel.
- E2E `tests/e2e/typography.spec.ts` (390x844 y 320x568: sin scroll horizontal, texto ≥16 px, botones ≥44 px, capturas `tests/e2e/screenshots/type-*`). `screens.spec.ts` admite que opciones/contenido desborden en vertical dentro del scroll. Ojo: `npm run test:e2e` reutiliza un preview ya levantado; reconstruir (`npm run build`) si hay CSS cambiado.

## Repaso tras fallo a las 15-20 preguntas (tarea #418)
- `SchedulerConfig.reviewQuestionRanges` (único sitio): rango [mín,máx] de preguntas contestadas por paso; el objetivo se sortea con el `Random` inyectado al registrar la respuesta (`recordAnswer(..., random)` / `afterAnswer(..., config, random)`; sin Random usa el mínimo). Se quitó el vencimiento por tiempo (`dueAtMillis` queda sólo por compatibilidad, siempre null).
- Selección: una fallada no vence antes de su mínimo y no entra en las fases «nuevas/menos dominadas» mientras espera, salvo que el resto del banco sea menor que el mínimo del paso 0 (banco pequeño: no se bloquea). Varias vencidas: la de `dueAtAnswerCount` menor. Nunca la inmediata.
- Migración suave: `migrateLegacyReview` (y `StudySession` al construirse, persistiendo) recalcula las revisiones guardadas con el esquema viejo (las que tienen `dueAtMillis`) con el paso acotado al último nuevo. Tests: `tests/scheduler.test.ts`, `tests/legacyMigration.test.ts`.
