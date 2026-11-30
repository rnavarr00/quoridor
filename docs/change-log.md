# Registro de peticiones

Convención: una entrada por petición, añadida al final del archivo en orden cronológico.
Cada entrada lleva fecha ISO, título corto y tres campos: resumen de la petición,
resumen de la solución/respuesta y tareas derivadas (checklist; `Ninguna` si no hay).
Los archivos de texto usan finales de línea LF.

## 2026-11-23 — Pantalla en blanco y aviso de CSP en partidas casuales

- **Petición:** al abrir el localhost desde dos navegadores, la partida casual se quedaba en blanco hasta que un jugador abandonaba o agotaba el tiempo; la consola mostraba avisos de `frame-ancestors` ignorado en un `<meta>`.
- **Solución/respuesta:** `ui.js` excluyó el `<body>` del selector de pantallas (era marcado como `hidden` al cambiar de vista); la CSP completa y `X-Frame-Options: DENY` pasaron a cabeceras HTTP en `server/index.js` y se eliminó el `<meta>` de `index.html`. Se actualizó `docs/ui.md` y se añadió un test de regresión. `npm test` (38/38) y `npm run check` pasan.
- **Tareas derivadas:**
  - [ ] Probar el emparejamiento real desde dos navegadores y confirmar que el tablero aparece de inmediato y que no quedan avisos de CSP.

## 2026-11-23 — Configuración de finales de línea LF

- **Petición:** añadir `.gitattributes` con `* text=auto eol=lf` y respetar LF en todos los archivos de texto a partir de entonces, sin conversiones masivas.
- **Solución/respuesta:** se confirmó que los archivos modificados hasta ese momento ya usaban LF; se registró la regla para futuras ediciones. No se modificó ningún archivo solo por sus finales de línea.
- **Tareas derivadas:**
  - [ ] Normalizar `.gitattributes` a LF solo si se solicita explícitamente (actualmente tiene CRLF).

## 2026-11-23 — Registro de peticiones y cambios

- **Petición:** crear un documento que registre, tras cada petición, un resumen breve de la petición, de la solución/respuesta y de las tareas derivadas.
- **Solución/respuesta:** se creó `docs/change-log.md` con esa plantilla y las dos entradas anteriores, y `AGENTS.md` con la regla para mantenerlo actualizado en futuras peticiones, usando LF y sin commits.
- **Tareas derivadas:** Ninguna.

## 2026-11-23 — Colocación de paredes con ratón, tablero mayor y color por jugador

- **Petición:** hacer que las paredes se puedan colocar pasando el cursor entre casillas y haciendo click, sin activar modes ni rotar con teclas; ampliar el tablero y los canales; colorear cada pared con el color de quien la puso.
- **Solución/respuesta:** `board.js` muestra todas las paredes legales H/V como pistas interactivas, elige la más cercana al cursor, previsualiza y coloca con un click; se eliminaron los botones «Pared» y «Rotar» y su estado en `ui.js`/`index.html`. `GameEngine` guarda `playerId` en cada pared, `Room` lo expone en `walls.H/V`, y `board.js` lo mapea al color del jugador para paredes y preview. CSS aumenta `--wall-thickness`, reduce márgenes verticales y ajusta `--board-available`. Se actualizaron `docs/rules.md`, `docs/network.md`, `docs/ui.md` y se añadió un test de regresión. `npm test` (39/39), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el hover resalta la pista correcta y que un click coloca la pared sin teclas.
  - [ ] Verificar en partida de dos navegadores que cada pared conserva el color de su autor tras varios turnos y reconnects.

## 2026-11-24 — Turnos locales sin confirmación

- **Petición:** quitar la confirmación entre turnos de las partidas jugadas en un único dispositivo, incluida la inicial, para dar más ritmo a la partida.
- **Solución/respuesta:** `main.js` sustituye `showLocalTurn()` por `beginLocalTurn()`, que muestra el tablero del jugador activo, mueve el foco, anuncia el turno y reinicia el temporizador sin capas modales. `ui.js` elimina `showHandoff()`/`hideHandoff()` y su estado; se retiran los estilos `.handoff*` y se actualizan `index.html` y `docs/ui.md`. La confirmación al salir de la partida se mantiene y el modo online queda intacto. `npm test` (39/39), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el tablero aparece al empezar y tras cada movimiento o pared, sin overlay ni foco bloqueado.
  - [ ] Comprobar que el temporizador se reinicia por turno, que el auto-move continúa sin confirmación y que game over y revancha siguen funcionando.

## 2026-11-24 — Metas repartidas por el tablero

- **Petición:** eliminar el sesgo que hacía aparecer siempre las casillas objetivo en la parte superior del tablero, manteniendo que todos los jugadores tengan su meta a la misma distancia de su spawn y que ninguna meta se repita.
- **Solución/respuesta:** `assignGoals()` en `spawn.js` recibe el mismo `rng` del generador y baraja con Fisher-Yates los candidatos a distancia Manhattan antes del backtracking; se conservan unicidad, equidistancia, exclusión de spawns, modos de spawn y determinismo por semilla. `ui.js` usa `goalSideLabel()` para etiquetar metas interiores y `styles.css` añade `.board__goal-marker--center`. Se actualizaron `spawns.md`, `network.md`, `ui.md` y `rules.md`, y se añadió un test de distribución con 200 semillas. `npm test` (40/40), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que las metas aparecen repartidas entre bordes e interior y que una meta interior muestra sus coordenadas y marcador discontinuo.
  - [ ] Verificar en online con la misma semilla que dos jugadores reciben exactamente los mismos spawns y goals.

## 2026-11-25 — Ajustes visuales en celdas y fichas

- **Petición:** quitar la marca visible de spawn durante la partida, teñir las celdas objetivo con el color del jugador con transparencia y borde del mismo color, y dar a las fichas una sombra que sugiera relieve 3D sobre la celda.
- **Solución/respuesta:** `board.js` eliminó `spawnMarks`, el span de spawn y su actualización; `updateGoalsAndSpawns()` pasó a `updateGoals()`, que ahora marca la celda objetivo con `.is-goal` y `--player-color`. `styles.css` elimina `.board__spawn-marker`, añade el fondo al 22 % y el borde interior del color del jugador en `.board__cell.is-goal .board__cell-face`, y aplica el nuevo token `--shadow-piece-3d` a `.board__piece` y `.board__piece.is-turn`. Se actualizó `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que no aparece ninguna marca de spawn, que las metas muestran el fondo y borde del color correcto y que las fichas se ven ligeramente elevadas, también en el turno activo.
  - [ ] Verificar con dos navegadores que cada meta conserva el color de su jugador y que el hover de movimientos legales sigue siendo claro.

## 2026-11-25 — Fichas y metas sin inicial ni marcador interior

- **Petición:** eliminar la letra «J» que aparece en la ficha y en la casilla objetivo, y quitar también el círculo a rayas dibujado dentro de la casilla objetivo.
- **Solución/respuesta:** `board.js` dejó de asignar `textContent` a `.board__piece` y eliminó `.board__goal-marker`, su mapa `goalMarks`, el span decorativo y `updateGoals()`; el teñido de la celda sigue funcionando desde `updateCells()` con `.is-goal` y `--player-color`. `styles.css` eliminó todas las reglas `.board__goal-marker*`, incluido el borde discontinuo de las metas interiores. Se actualizó `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las fichas son discos de color sin texto, que las metas solo muestran fondo y borde del color del jugador y que no queda ningún anillo a rayas.
  - [ ] Verificar que el tooltip de la ficha y el `aria-label` de la celda siguen identificando a cada jugador y su meta.

## 2026-11-25 — Fichas planas sin punto blanco

- **Petición:** eliminar el sombreado de las fichas y el pequeño círculo blanco que aparece en la parte inferior de la ficha propia, manteniendo el anillo azul del jugador activo.
- **Solución/respuesta:** `styles.css` quitó `--shadow-piece-3d`, el `box-shadow` base de `.board__piece` y la regla `.board__piece.is-self::after`; `.board__piece.is-turn` conserva únicamente los dos anillos de foco blanco y azul. Se actualizó `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las fichas no proyectan sombra ni muestran el punto blanco inferior, y que el anillo azul del turno sigue visible.

## 2026-11-25 — Paleta ampliada a 20 colores

- **Petición:** añadir 12 colores más para elegir, hasta 20 en total, sin ampliar el número máximo de jugadores.
- **Solución/respuesta:** `state.js` incorporó `PLAYER_COLOR_NAMES` y amplió `PLAYER_COLORS`, `colorVar()` y `colorHex()` a los índices 0..19; `ui.js` usa esas listas en el selector local y en su validación. `styles.css` añadió `--color-player-8` a `--color-player-19`, y `src/core/constants.js` sincronizó nombres, HEX, variantes y el tamaño de la paleta. Se actualizaron `docs/ui.md` y `docs/network.md`, y se añadió un test de longitud, coherencia y contraste ≥ 4.5:1 con blanco. `npm test` (41/41), `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el selector local muestra las 20 opciones con sus nombres y que ficha, avatar y metas usan el color elegido.
  - [ ] Revisar visualmente que los colores nuevos se distinguen suficientemente en partidas de hasta 8 jugadores.

## 2026-11-25 — Meta propia resaltada

- **Petición:** destacar la casilla objetivo del usuario frente al resto cuando hay muchos jugadores y colores parecidos, con el mismo tipo de resaltado que la ficha en turno.
- **Solución/respuesta:** `board.js` añadió `.is-my-goal` a la meta de `myId` en `updateCells()`; `styles.css` sube su tinte al 34 % y aplica el anillo blanco y azul de foco, con `z-index` para que no quede tapada por celdas vecinas. Se actualizó `docs/ui.md`. `npm test` (41/41), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que solo la meta propia lleva el anillo azul y que sigue siendo visible al pasar el cursor sobre un movimiento legal.
  - [ ] Verificar en local y online que el resaltado sigue al jugador correcto al cambiar de turno.

## 2026-11-25 — Tablero máximo 16 y radio de pared reducido

- **Petición:** reducir el máximo de casillas del tablero a 16 y disminuir el radio en que el cursor detecta colocación de pared sin reducir el grosor visual de la pared, para poder mover fichas en tableros grandes.
- **Solución/respuesta:** `state.js`, `ui.js`, `index.html`, `constants.js`, `GameEngine.js`, `spawn.js` y `protocol.js` limitan `size` a 8..16; se actualizaron tests y documentación, incluidos los vectores de `spawns.md`. `styles.css` añadió `--wall-hit-radius` (3 px / 4 px en móvil), reduce el `::after` de anclas a ese radio y pone las pistas en `pointer-events: none`; `board.js` cachea el radio desde CSS y lo usa en `findHintNearPointer()`. `--wall-thickness` y los `span 3` no cambian. `npm test` (41/41), `npm run check`, los `node --check` de los JS modificados, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador 8 × 8 y 16 × 16 que el centro de las celdas mueve la ficha y que las paredes se colocan con el canal resaltado.
  - [ ] Verificar en móvil el radio de 4 px, el teclado y que no se pierde precisión al colocar paredes.
   - [ ] Reiniciar o drenar salas creadas antes del cambio con tamaño 17-20.

## 2026-11-27 — Hover exclusivo entre casilla y pared

- **Petición:** evitar que al pasar el cursor se resalten a la vez la casilla de movimiento y la pared, dejando dudoso qué hará un click; en la franja solapada debe ganar la casilla y no mostrarse la pared.
- **Solución/respuesta:** `board.js` decide el hover en `onPointerMove`: si el objetivo es `.board__cell`, marca solo esa celda con `.is-hovered` y oculta pista, preview y ancla; el click trata primero la celda y solo consulta paredes fuera de ella. `findHintNearPointer` aplica el radio solo a lo largo del canal; `hidePreview`, `clearHover`, `render` y `setInteractive` limpian el estado obsoleto, y el foco de ancla comparte el mismo resaltado. `styles.css` sustituye los `:hover` de celda y ancla por `.is-hovered` controlado por JS, hace que el `::after` del ancla no capture eventos y elimina la regla muerta de `:hover` de pista. Se actualizó `docs/ui.md`. `npm test` (41/41), `npm run check`, `node --check public/js/board.js`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador 8 × 8 y 16 × 16 que al pasar por el borde de una casilla legal solo se resalta la casilla y el click mueve la ficha.
  - [ ] Verificar que el canal sigue colocando paredes con un solo click, también en móvil con radio de 4 px, y que H/V en un cruce siguen resolviéndose por centro más cercano.

## 2026-11-27 — Movimiento compartido entre fichas vecinas

- **Petición:** sustituir los saltos en línea recta y en L por una regla en la que una ficha adyacente a otra pueda usar también los movimientos legales de esa ficha, de forma transitiva.
- **Solución/respuesta:** `movement.js` calcula los pasos base de cada ficha activa y cierra transitivamente los movimientos de las fichas vecinas (sin comprobar paredes entre ellas ni camino hasta el destino); se eliminaron el salto recto, la cadena y el salto en L. Los destinos heredados viajan con `kind: 'inherited'`, `via` y `over: []`, y `GameEngine` emite `JUMP` con esos campos. Se actualizaron los tests de saltos por pruebas de herencia directa, transitiva, paredes, fantasmas, destinos ocupados, proveniencia, `simple:true`, meta propia y camping; también `docs/rules.md`, `docs/ui.md`, `docs/network.md` y el texto de ayuda de `index.html`. `npm test` (45/45), `npm run check`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que las celdas heredadas se resaltan y que un click mueve a la ficha al destino compartido.
  - [ ] Verificar en local y online que el evento `JUMP inherited` llega con `via` correcto y que los fantasmas no aparecen como fuentes de herencia.

## 2026-11-27 — Las paredes separan los grupos de herencia

- **Petición:** impedir que se hereden movimientos a través de una pared, de modo que los grupos de jugadores queden separados por las paredes que hay entre ellos.
- **Solución/respuesta:** `adjacentPlayers()` en `movement.js` comprueba `isEdgeBlocked` antes de aceptar un vecino, por lo que la herencia solo circula por aristas libres entre fichas activas; si hay otra ruta de fichas alrededor de la pared, el grupo sigue conectado. Se invirtió el test de pared directa, se añadió un caso de ruta alternativa con `via` determinista y se actualizaron `docs/rules.md`, `docs/ui.md` y el texto de ayuda de `index.html`. `npm test` (46/46), `npm run check`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que colocar una pared entre dos fichas retira inmediatamente los puntos heredados y que rodear por otras fichas los restaura.
  - [ ] Verificar en partidas de 4 a 8 jugadores que `via` apunta al vecino libre correcto cuando hay varias rutas.

## 2026-11-27 — Panel de partida compacto para tablero más grande

- **Petición:** cambiar la interfaz de partida para que el tablero se vea más grande, moviendo al panel lateral el código de sala/local y quitando “En curso”, “Jugador” y “Turno”, juntando el pie con la lista de jugadores, manteniendo paredes y tiempo en las tarjetas, añadiendo meta propia, tiempo y salida en el panel y dejando “Cómo jugar” en un icono de interrogación.
- **Solución/respuesta:** `index.html` elimina cabecera y pie de partida, deja un botón flotante “Jugadores” en móvil/tablet y convierte el `aside` en panel único con sala/código, conexión, temporizador, lista de jugadores y salida. `ui.js` deja de pintar “En curso · Turno…”, elimina referencias a self/footer/controles retirados, muestra la meta propia en la tarjeta local y mantiene paredes+tiempo en cada tarjeta; “Cómo jugar” se abre desde el icono `?`. `styles.css` pasa el layout a dos áreas, aumenta la altura útil del tablero, elimina estilos del header/footer antiguo y adapta el drawer móvil. Se actualizó `docs/ui.md`; `npm test` (46/46), `npm run check`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Revisar visualmente en navegador que el tablero aproveche bien la altura en desktop, tablet y móvil.
  - [ ] Probar el drawer “Jugadores” en móvil/tablet y el cierre con `×`, backdrop y Escape.
  - [ ] Comprobar en partida online y local que sala/`LOCAL`, conexión, temporizador, meta propia y “Cómo jugar” se muestran correctamente.

## 2026-11-27 — Ajustes del panel de partida

- **Petición:** mover el icono de interrogación a la esquina superior izquierda de la pantalla de partida y hacerlo funcionar; eliminar el tiempo duplicado en cada tarjeta de jugador; y mostrar el avatar de cada jugador con el color de su ficha.
- **Solución/respuesta:** el botón `#game-howto` pasó al `main` como FAB en la esquina superior izquierda, manteniendo el modal `openHowTo()` ya existente. Se quitó el tiempo por tarjeta en `ui.js`/CSS, dejando solo la barra de tiempo del panel. Los avatares de las tarjetas reciben `--player-color` para usar el color de la ficha. Se actualizó `docs/ui.md`; `npm test`, `npm run check`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador que el botón `?` abre el modal en desktop y móvil.
  - [ ] Verificar que los avatares mantienen contraste suficiente con los 20 colores de ficha.

## 2026-11-27 — Scroll y salida en panel lateral

- **Petición:** arreglar el panel lateral de la partida porque no funciona el scroll ni el botón para salir de la partida.
- **Solución/respuesta:** `closeAside()` ya solo aplica `inert` en modo drawer (≤1199px), y al entrar en pantalla de partida se limpia `inert` en desktop para que el panel sea interactivo. En el CSS del drawer se mantiene `overflow-y: auto` con `overscroll-behavior: contain`, el backdrop oculto deja de capturar clics con `[hidden]`, y el botón “Salir de la partida” se marca como `flex: 0 0 auto`. `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador que el panel lateral hace scroll con muchos jugadores y que “Salir de la partida” abre la confirmación en desktop y móvil.

## 2026-11-27 — Estilo de casilla objetivo

- **Petición:** modificar los estilos de la casilla objetivo: sin márgenes salvo cuando sea el turno de ese jugador (sin margen blanco), animación cuando sea su turno, y en la meta propia siempre visible un icono de bandera.
- **Solución/respuesta:** `board.js` marca las celdas con `is-turn-goal` y añade un `span.board__goal-flag` (⚑) en cada celda; el CSS lo muestra solo en `is-my-goal`. Las metas pierden el inset por defecto y solo lo recuperan en `is-turn-goal`, con borde de color del jugador y animación `goal-turn-pulse` (desactivada por `prefers-reduced-motion` ya existente). Se corrigió un `ReferenceError: dot is not defined` al reconstruir celdas creando de nuevo `.board__move-dot`, y se cambió la visibilidad de la bandera a `hidden` por JS para evitar que el CSS global `[hidden]{display:none!important}` la oculte. Se actualizó `docs/ui.md`; `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar visualmente que la bandera se ve bien en metas propias con colores claros/oscuros.
  - [ ] Comprobar que al cambiar de turno solo la meta del jugador activo tiene margen y animación.

## 2026-11-28 — Bandera visible en la casilla objetivo

- **Petición:** cada jugador debe ver una bandera en su casilla objetivo, pero el icono definido en los estilos no aparecía.
- **Solución/respuesta:** `decorativeSpan()` en `board.js` ignoraba el segundo argumento, por lo que el `span.board__goal-flag` se creaba vacío; ahora acepta texto opcional y lo asigna con `textContent`, de modo que `⚑` se renderiza en la meta propia. Se añadió la bandera al DOM mínimo documentado en `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que la bandera se ve en la casilla objetivo propia y sigue oculta en las ajenas.

## 2026-11-28 — Bandera centrada y ampliada en la meta

- **Petición:** que la bandera de la casilla objetivo aparezca centrada en la celda y sea más grande.
- **Solución/respuesta:** en `styles.css`, `.board__goal-flag` pasa de estar anclada arriba a la derecha a centrarse con `inset-block-start: 50%`, `inset-inline-start: 50%` y `transform: translate(-50%, -50%)`. El tamaño sube de `clamp(0.55rem, 24% de la celda, 0.85rem)` a `clamp(0.75rem, 60% de la celda, 1.6rem)` y se refuerza el contraste del texto. `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Revisar en el navegador que la bandera centrada no tapa la ficha cuando un jugador acampa en su meta.

## 2026-11-28 — Bandera de las metas al apuntar a una ficha

- **Petición:** al pasar el cursor sobre una ficha, mostrar también la bandera en la casilla objetivo de ese jugador para distinguir metas de colores parecidos cuando hay muchas fichas.
- **Solución/respuesta:** `board.js` guarda las fichas por celda en `updateCells()` y añade `setGoalPreview()`/`clearGoalPreview()`, que muestran u ocultan la bandera de la meta de los ocupantes de la celda apuntada o enfocada. Se llama desde `onPointerMove()` antes de comprobar turno/acción pendiente, desde `onFocusIn()`/`onFocusOut()` y desde `clearHover()`, de modo que funciona también cuando no es el turno del jugador; la meta propia sigue visible siempre. Se actualizó `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador con varias fichas que al recorrerlas aparece una sola bandera en la meta correcta y que al salir solo queda la propia.

## 2026-11-28 — Modo oscuro con botonera ON/OFF

- **Petición:** añadir en la pantalla de inicio una opción para seleccionar el modo oscuro con una botonera ON/OFF y aplicar la elección al resto de pantallas.
- **Solución/respuesta:** `index.html` incorpora en `home` un grupo `role="group"` con botones OFF/ON y `aria-pressed`; `ui.js` enlaza ambos botones con `applyPrefs()`, que fija `data-theme` en `<html>`, actualiza `meta[name="theme-color"]`, sincroniza el estado `aria-pressed` y anuncia el cambio. `state.js` persiste `darkMode` en `quoridor.prefs`, y `styles.css` define la paleta oscura mediante tokens, con ajustes para cabecera, celdas, banderas, pistas y la combinación con alto contraste. Se actualizó `docs/ui.md`; `npm test`, `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que ON/OFF cambia el tema en inicio, sala, partida y fin de partida, y que la elección sobrevive a una recarga.
  - [ ] Revisar visualmente el contraste del tablero, las fichas y los avisos con modo oscuro, solo y combinado con alto contraste y patrones.

## 2026-11-28 — Selector de tema en la cabecera con iconos

- **Petición:** mover la botonera del modo oscuro a la cabecera y sustituir las etiquetas ON/OFF por un icono de sol y otro de luna.
- **Solución/respuesta:** `index.html` sitúa el grupo `role="group"` entre la marca y el resumen de identidad, con botones `icon-button` para `☀` (modo claro) y `☾` (modo oscuro), cada uno con `aria-label`, `title` y `aria-pressed`. `styles.css` define el grupo compacto en la cabecera y resalta la opción activa, eliminando los estilos del antiguo bloque de `home`; los ids `theme-off`/`theme-on` y `ui.applyPrefs()` siguen sin cambios, por lo que la persistencia y la aplicación global del tema se mantienen. Se actualizó `docs/ui.md`; `npm test`, `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que los dos iconos son visibles y accionables en todas las pantallas, incluida la partida y el móvil.
  - [ ] Verificar que el icono activo se distingue y que el cambio sigue persistiendo tras recargar.

## 2026-11-28 — Resultado integrado en la pantalla de partida

- **Petición:** sustituir la pantalla de fin de partida por un panel dentro de la pantalla de juego, con el tablero bloqueado y el panel de jugadores convertido en resumen con ganador, paredes restantes, revancha y salida al menú.
- **Solución/respuesta:** `index.html` elimina `data-screen="gameover"` y añade `#game-over-panel` dentro de `#game-aside`, junto a `#game-live-panel`; `ui.js` mantiene `screen='game'`, alterna ambos bloques, bloquea el tablero, enfoca `#gameover-title` y anuncia el resultado con el `aria-live` global; `board.js` añade el estado `finished` sin celdas enfocables ni interacción; `main.js` conserva el resumen en `server.gameOver`/`gameState` y hace que “Salir al menú” vuelva a `home` también en local; `styles.css` adapta el panel y abre el drawer en tablet/móvil con el botón “Resultado”. Se actualizaron `docs/ui.md` y `SCREENS` en `state.js`. `npm test` (46/46), `npm run check`, `node --check` de los JS modificados, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador una partida local: ganador, paredes restantes, tablero inactivo, revancha y salida al menú.
  - [ ] Probar en online el resultado por meta y por abandono, la espera de revancha y la reconexión con estado `finished`.
  - [ ] Verificar en tablet/móvil que el drawer se abre solo, el botón dice “Resultado” y el cierre funciona.

## 2026-11-30 — Colores visibles en la elección de jugadores

- **Petición:** que en la elección de colores se vea el color en vez de únicamente el nombre.
- **Solución/respuesta:** `ui.js` sustituye el `<select>` de nombres por 20 botones radio con muestras circulares del color real (`--swatch-color: colorVar(colorIndex)`); el nombre queda como `title` y etiqueta accesible. Se conservan la interacción de intercambio al elegir un color ya usado, la validación de colores distintos y el desactivado durante el envío; `styles.css` añade `.color-picker*` con estado seleccionado, foco y desactivado. Se actualizó `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/ui.js`, `git diff --check` y la comprobación LF pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las 20 muestras se distinguen, que la seleccionada lleva anillo y que el tooltip muestra el nombre.
  - [ ] Verificar con 2 y 8 jugadores que elegir un color repetido intercambia ambos colores y que el avatar sigue el cambio.
