# Registro de peticiones

ConvenciÃ³n: una entrada por peticiÃ³n, aÃ±adida al final del archivo en orden cronolÃ³gico.
Cada entrada lleva fecha ISO, tÃ­tulo corto y tres campos: resumen de la peticiÃ³n,
resumen de la soluciÃ³n/respuesta y tareas derivadas (checklist; `Ninguna` si no hay).
Los archivos de texto usan finales de lÃ­nea LF.

## 2026-11-23 â€” Pantalla en blanco y aviso de CSP en partidas casuales

- **PeticiÃ³n:** al abrir el localhost desde dos navegadores, la partida casual se quedaba en blanco hasta que un jugador abandonaba o agotaba el tiempo; la consola mostraba avisos de `frame-ancestors` ignorado en un `<meta>`.
- **SoluciÃ³n/respuesta:** `ui.js` excluyÃ³ el `<body>` del selector de pantallas (era marcado como `hidden` al cambiar de vista); la CSP completa y `X-Frame-Options: DENY` pasaron a cabeceras HTTP en `server/index.js` y se eliminÃ³ el `<meta>` de `index.html`. Se actualizÃ³ `docs/ui.md` y se aÃ±adiÃ³ un test de regresiÃ³n. `npm test` (38/38) y `npm run check` pasan.
- **Tareas derivadas:**
  - [ ] Probar el emparejamiento real desde dos navegadores y confirmar que el tablero aparece de inmediato y que no quedan avisos de CSP.

## 2026-11-23 â€” ConfiguraciÃ³n de finales de lÃ­nea LF

- **PeticiÃ³n:** aÃ±adir `.gitattributes` con `* text=auto eol=lf` y respetar LF en todos los archivos de texto a partir de entonces, sin conversiones masivas.
- **SoluciÃ³n/respuesta:** se confirmÃ³ que los archivos modificados hasta ese momento ya usaban LF; se registrÃ³ la regla para futuras ediciones. No se modificÃ³ ningÃºn archivo solo por sus finales de lÃ­nea.
- **Tareas derivadas:**
  - [ ] Normalizar `.gitattributes` a LF solo si se solicita explÃ­citamente (actualmente tiene CRLF).

## 2026-11-23 â€” Registro de peticiones y cambios

- **PeticiÃ³n:** crear un documento que registre, tras cada peticiÃ³n, un resumen breve de la peticiÃ³n, de la soluciÃ³n/respuesta y de las tareas derivadas.
- **SoluciÃ³n/respuesta:** se creÃ³ `docs/change-log.md` con esa plantilla y las dos entradas anteriores, y `AGENTS.md` con la regla para mantenerlo actualizado en futuras peticiones, usando LF y sin commits.
- **Tareas derivadas:** Ninguna.

## 2026-11-23 â€” ColocaciÃ³n de paredes con ratÃ³n, tablero mayor y color por jugador

- **PeticiÃ³n:** hacer que las paredes se puedan colocar pasando el cursor entre casillas y haciendo click, sin activar modes ni rotar con teclas; ampliar el tablero y los canales; colorear cada pared con el color de quien la puso.
- **SoluciÃ³n/respuesta:** `board.js` muestra todas las paredes legales H/V como pistas interactivas, elige la mÃ¡s cercana al cursor, previsualiza y coloca con un click; se eliminaron los botones Â«ParedÂ» y Â«RotarÂ» y su estado en `ui.js`/`index.html`. `GameEngine` guarda `playerId` en cada pared, `Room` lo expone en `walls.H/V`, y `board.js` lo mapea al color del jugador para paredes y preview. CSS aumenta `--wall-thickness`, reduce mÃ¡rgenes verticales y ajusta `--board-available`. Se actualizaron `docs/rules.md`, `docs/network.md`, `docs/ui.md` y se aÃ±adiÃ³ un test de regresiÃ³n. `npm test` (39/39), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el hover resalta la pista correcta y que un click coloca la pared sin teclas.
  - [ ] Verificar en partida de dos navegadores que cada pared conserva el color de su autor tras varios turnos y reconnects.

## 2026-11-24 â€” Turnos locales sin confirmaciÃ³n

- **PeticiÃ³n:** quitar la confirmaciÃ³n entre turnos de las partidas jugadas en un Ãºnico dispositivo, incluida la inicial, para dar mÃ¡s ritmo a la partida.
- **SoluciÃ³n/respuesta:** `main.js` sustituye `showLocalTurn()` por `beginLocalTurn()`, que muestra el tablero del jugador activo, mueve el foco, anuncia el turno y reinicia el temporizador sin capas modales. `ui.js` elimina `showHandoff()`/`hideHandoff()` y su estado; se retiran los estilos `.handoff*` y se actualizan `index.html` y `docs/ui.md`. La confirmaciÃ³n al salir de la partida se mantiene y el modo online queda intacto. `npm test` (39/39), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el tablero aparece al empezar y tras cada movimiento o pared, sin overlay ni foco bloqueado.
  - [ ] Comprobar que el temporizador se reinicia por turno, que el auto-move continÃºa sin confirmaciÃ³n y que game over y revancha siguen funcionando.

## 2026-11-24 â€” Metas repartidas por el tablero

- **PeticiÃ³n:** eliminar el sesgo que hacÃ­a aparecer siempre las casillas objetivo en la parte superior del tablero, manteniendo que todos los jugadores tengan su meta a la misma distancia de su spawn y que ninguna meta se repita.
- **SoluciÃ³n/respuesta:** `assignGoals()` en `spawn.js` recibe el mismo `rng` del generador y baraja con Fisher-Yates los candidatos a distancia Manhattan antes del backtracking; se conservan unicidad, equidistancia, exclusiÃ³n de spawns, modos de spawn y determinismo por semilla. `ui.js` usa `goalSideLabel()` para etiquetar metas interiores y `styles.css` aÃ±ade `.board__goal-marker--center`. Se actualizaron `spawns.md`, `network.md`, `ui.md` y `rules.md`, y se aÃ±adiÃ³ un test de distribuciÃ³n con 200 semillas. `npm test` (40/40), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que las metas aparecen repartidas entre bordes e interior y que una meta interior muestra sus coordenadas y marcador discontinuo.
  - [ ] Verificar en online con la misma semilla que dos jugadores reciben exactamente los mismos spawns y goals.

## 2026-11-25 â€” Ajustes visuales en celdas y fichas

- **PeticiÃ³n:** quitar la marca visible de spawn durante la partida, teÃ±ir las celdas objetivo con el color del jugador con transparencia y borde del mismo color, y dar a las fichas una sombra que sugiera relieve 3D sobre la celda.
- **SoluciÃ³n/respuesta:** `board.js` eliminÃ³ `spawnMarks`, el span de spawn y su actualizaciÃ³n; `updateGoalsAndSpawns()` pasÃ³ a `updateGoals()`, que ahora marca la celda objetivo con `.is-goal` y `--player-color`. `styles.css` elimina `.board__spawn-marker`, aÃ±ade el fondo al 22 % y el borde interior del color del jugador en `.board__cell.is-goal .board__cell-face`, y aplica el nuevo token `--shadow-piece-3d` a `.board__piece` y `.board__piece.is-turn`. Se actualizÃ³ `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que no aparece ninguna marca de spawn, que las metas muestran el fondo y borde del color correcto y que las fichas se ven ligeramente elevadas, tambiÃ©n en el turno activo.
  - [ ] Verificar con dos navegadores que cada meta conserva el color de su jugador y que el hover de movimientos legales sigue siendo claro.

## 2026-11-25 â€” Fichas y metas sin inicial ni marcador interior

- **PeticiÃ³n:** eliminar la letra Â«JÂ» que aparece en la ficha y en la casilla objetivo, y quitar tambiÃ©n el cÃ­rculo a rayas dibujado dentro de la casilla objetivo.
- **SoluciÃ³n/respuesta:** `board.js` dejÃ³ de asignar `textContent` a `.board__piece` y eliminÃ³ `.board__goal-marker`, su mapa `goalMarks`, el span decorativo y `updateGoals()`; el teÃ±ido de la celda sigue funcionando desde `updateCells()` con `.is-goal` y `--player-color`. `styles.css` eliminÃ³ todas las reglas `.board__goal-marker*`, incluido el borde discontinuo de las metas interiores. Se actualizÃ³ `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las fichas son discos de color sin texto, que las metas solo muestran fondo y borde del color del jugador y que no queda ningÃºn anillo a rayas.
  - [ ] Verificar que el tooltip de la ficha y el `aria-label` de la celda siguen identificando a cada jugador y su meta.

## 2026-11-25 â€” Fichas planas sin punto blanco

- **PeticiÃ³n:** eliminar el sombreado de las fichas y el pequeÃ±o cÃ­rculo blanco que aparece en la parte inferior de la ficha propia, manteniendo el anillo azul del jugador activo.
- **SoluciÃ³n/respuesta:** `styles.css` quitÃ³ `--shadow-piece-3d`, el `box-shadow` base de `.board__piece` y la regla `.board__piece.is-self::after`; `.board__piece.is-turn` conserva Ãºnicamente los dos anillos de foco blanco y azul. Se actualizÃ³ `docs/ui.md`. `npm test` (40/40), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las fichas no proyectan sombra ni muestran el punto blanco inferior, y que el anillo azul del turno sigue visible.

## 2026-11-25 â€” Paleta ampliada a 20 colores

- **PeticiÃ³n:** aÃ±adir 12 colores mÃ¡s para elegir, hasta 20 en total, sin ampliar el nÃºmero mÃ¡ximo de jugadores.
- **SoluciÃ³n/respuesta:** `state.js` incorporÃ³ `PLAYER_COLOR_NAMES` y ampliÃ³ `PLAYER_COLORS`, `colorVar()` y `colorHex()` a los Ã­ndices 0..19; `ui.js` usa esas listas en el selector local y en su validaciÃ³n. `styles.css` aÃ±adiÃ³ `--color-player-8` a `--color-player-19`, y `src/core/constants.js` sincronizÃ³ nombres, HEX, variantes y el tamaÃ±o de la paleta. Se actualizaron `docs/ui.md` y `docs/network.md`, y se aÃ±adiÃ³ un test de longitud, coherencia y contraste â‰¥ 4.5:1 con blanco. `npm test` (41/41), `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el selector local muestra las 20 opciones con sus nombres y que ficha, avatar y metas usan el color elegido.
  - [ ] Revisar visualmente que los colores nuevos se distinguen suficientemente en partidas de hasta 8 jugadores.

## 2026-11-25 â€” Meta propia resaltada

- **PeticiÃ³n:** destacar la casilla objetivo del usuario frente al resto cuando hay muchos jugadores y colores parecidos, con el mismo tipo de resaltado que la ficha en turno.
- **SoluciÃ³n/respuesta:** `board.js` aÃ±adiÃ³ `.is-my-goal` a la meta de `myId` en `updateCells()`; `styles.css` sube su tinte al 34 % y aplica el anillo blanco y azul de foco, con `z-index` para que no quede tapada por celdas vecinas. Se actualizÃ³ `docs/ui.md`. `npm test` (41/41), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que solo la meta propia lleva el anillo azul y que sigue siendo visible al pasar el cursor sobre un movimiento legal.
  - [ ] Verificar en local y online que el resaltado sigue al jugador correcto al cambiar de turno.

## 2026-11-25 â€” Tablero mÃ¡ximo 16 y radio de pared reducido

- **PeticiÃ³n:** reducir el mÃ¡ximo de casillas del tablero a 16 y disminuir el radio en que el cursor detecta colocaciÃ³n de pared sin reducir el grosor visual de la pared, para poder mover fichas en tableros grandes.
- **SoluciÃ³n/respuesta:** `state.js`, `ui.js`, `index.html`, `constants.js`, `GameEngine.js`, `spawn.js` y `protocol.js` limitan `size` a 8..16; se actualizaron tests y documentaciÃ³n, incluidos los vectores de `spawns.md`. `styles.css` aÃ±adiÃ³ `--wall-hit-radius` (3 px / 4 px en mÃ³vil), reduce el `::after` de anclas a ese radio y pone las pistas en `pointer-events: none`; `board.js` cachea el radio desde CSS y lo usa en `findHintNearPointer()`. `--wall-thickness` y los `span 3` no cambian. `npm test` (41/41), `npm run check`, los `node --check` de los JS modificados, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador 8 Ã— 8 y 16 Ã— 16 que el centro de las celdas mueve la ficha y que las paredes se colocan con el canal resaltado.
  - [ ] Verificar en mÃ³vil el radio de 4 px, el teclado y que no se pierde precisiÃ³n al colocar paredes.
   - [ ] Reiniciar o drenar salas creadas antes del cambio con tamaÃ±o 17-20.

## 2026-11-27 â€” Hover exclusivo entre casilla y pared

- **PeticiÃ³n:** evitar que al pasar el cursor se resalten a la vez la casilla de movimiento y la pared, dejando dudoso quÃ© harÃ¡ un click; en la franja solapada debe ganar la casilla y no mostrarse la pared.
- **SoluciÃ³n/respuesta:** `board.js` decide el hover en `onPointerMove`: si el objetivo es `.board__cell`, marca solo esa celda con `.is-hovered` y oculta pista, preview y ancla; el click trata primero la celda y solo consulta paredes fuera de ella. `findHintNearPointer` aplica el radio solo a lo largo del canal; `hidePreview`, `clearHover`, `render` y `setInteractive` limpian el estado obsoleto, y el foco de ancla comparte el mismo resaltado. `styles.css` sustituye los `:hover` de celda y ancla por `.is-hovered` controlado por JS, hace que el `::after` del ancla no capture eventos y elimina la regla muerta de `:hover` de pista. Se actualizÃ³ `docs/ui.md`. `npm test` (41/41), `npm run check`, `node --check public/js/board.js`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador 8 Ã— 8 y 16 Ã— 16 que al pasar por el borde de una casilla legal solo se resalta la casilla y el click mueve la ficha.
  - [ ] Verificar que el canal sigue colocando paredes con un solo click, tambiÃ©n en mÃ³vil con radio de 4 px, y que H/V en un cruce siguen resolviÃ©ndose por centro mÃ¡s cercano.

## 2026-11-27 â€” Movimiento compartido entre fichas vecinas

- **PeticiÃ³n:** sustituir los saltos en lÃ­nea recta y en L por una regla en la que una ficha adyacente a otra pueda usar tambiÃ©n los movimientos legales de esa ficha, de forma transitiva.
- **SoluciÃ³n/respuesta:** `movement.js` calcula los pasos base de cada ficha activa y cierra transitivamente los movimientos de las fichas vecinas (sin comprobar paredes entre ellas ni camino hasta el destino); se eliminaron el salto recto, la cadena y el salto en L. Los destinos heredados viajan con `kind: 'inherited'`, `via` y `over: []`, y `GameEngine` emite `JUMP` con esos campos. Se actualizaron los tests de saltos por pruebas de herencia directa, transitiva, paredes, fantasmas, destinos ocupados, proveniencia, `simple:true`, meta propia y camping; tambiÃ©n `docs/rules.md`, `docs/ui.md`, `docs/network.md` y el texto de ayuda de `index.html`. `npm test` (45/45), `npm run check`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que las celdas heredadas se resaltan y que un click mueve a la ficha al destino compartido.
  - [ ] Verificar en local y online que el evento `JUMP inherited` llega con `via` correcto y que los fantasmas no aparecen como fuentes de herencia.

## 2026-11-27 â€” Las paredes separan los grupos de herencia

- **PeticiÃ³n:** impedir que se hereden movimientos a travÃ©s de una pared, de modo que los grupos de jugadores queden separados por las paredes que hay entre ellos.
- **SoluciÃ³n/respuesta:** `adjacentPlayers()` en `movement.js` comprueba `isEdgeBlocked` antes de aceptar un vecino, por lo que la herencia solo circula por aristas libres entre fichas activas; si hay otra ruta de fichas alrededor de la pared, el grupo sigue conectado. Se invirtiÃ³ el test de pared directa, se aÃ±adiÃ³ un caso de ruta alternativa con `via` determinista y se actualizaron `docs/rules.md`, `docs/ui.md` y el texto de ayuda de `index.html`. `npm test` (46/46), `npm run check`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que colocar una pared entre dos fichas retira inmediatamente los puntos heredados y que rodear por otras fichas los restaura.
  - [ ] Verificar en partidas de 4 a 8 jugadores que `via` apunta al vecino libre correcto cuando hay varias rutas.

## 2026-11-27 â€” Panel de partida compacto para tablero mÃ¡s grande

- **PeticiÃ³n:** cambiar la interfaz de partida para que el tablero se vea mÃ¡s grande, moviendo al panel lateral el cÃ³digo de sala/local y quitando â€œEn cursoâ€, â€œJugadorâ€ y â€œTurnoâ€, juntando el pie con la lista de jugadores, manteniendo paredes y tiempo en las tarjetas, aÃ±adiendo meta propia, tiempo y salida en el panel y dejando â€œCÃ³mo jugarâ€ en un icono de interrogaciÃ³n.
- **SoluciÃ³n/respuesta:** `index.html` elimina cabecera y pie de partida, deja un botÃ³n flotante â€œJugadoresâ€ en mÃ³vil/tablet y convierte el `aside` en panel Ãºnico con sala/cÃ³digo, conexiÃ³n, temporizador, lista de jugadores y salida. `ui.js` deja de pintar â€œEn curso Â· Turnoâ€¦â€, elimina referencias a self/footer/controles retirados, muestra la meta propia en la tarjeta local y mantiene paredes+tiempo en cada tarjeta; â€œCÃ³mo jugarâ€ se abre desde el icono `?`. `styles.css` pasa el layout a dos Ã¡reas, aumenta la altura Ãºtil del tablero, elimina estilos del header/footer antiguo y adapta el drawer mÃ³vil. Se actualizÃ³ `docs/ui.md`; `npm test` (46/46), `npm run check`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Revisar visualmente en navegador que el tablero aproveche bien la altura en desktop, tablet y mÃ³vil.
  - [ ] Probar el drawer â€œJugadoresâ€ en mÃ³vil/tablet y el cierre con `Ã—`, backdrop y Escape.
  - [ ] Comprobar en partida online y local que sala/`LOCAL`, conexiÃ³n, temporizador, meta propia y â€œCÃ³mo jugarâ€ se muestran correctamente.

## 2026-11-27 â€” Ajustes del panel de partida

- **PeticiÃ³n:** mover el icono de interrogaciÃ³n a la esquina superior izquierda de la pantalla de partida y hacerlo funcionar; eliminar el tiempo duplicado en cada tarjeta de jugador; y mostrar el avatar de cada jugador con el color de su ficha.
- **SoluciÃ³n/respuesta:** el botÃ³n `#game-howto` pasÃ³ al `main` como FAB en la esquina superior izquierda, manteniendo el modal `openHowTo()` ya existente. Se quitÃ³ el tiempo por tarjeta en `ui.js`/CSS, dejando solo la barra de tiempo del panel. Los avatares de las tarjetas reciben `--player-color` para usar el color de la ficha. Se actualizÃ³ `docs/ui.md`; `npm test`, `npm run check`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador que el botÃ³n `?` abre el modal en desktop y mÃ³vil.
  - [ ] Verificar que los avatares mantienen contraste suficiente con los 20 colores de ficha.

## 2026-11-27 â€” Scroll y salida en panel lateral

- **PeticiÃ³n:** arreglar el panel lateral de la partida porque no funciona el scroll ni el botÃ³n para salir de la partida.
- **SoluciÃ³n/respuesta:** `closeAside()` ya solo aplica `inert` en modo drawer (â‰¤1199px), y al entrar en pantalla de partida se limpia `inert` en desktop para que el panel sea interactivo. En el CSS del drawer se mantiene `overflow-y: auto` con `overscroll-behavior: contain`, el backdrop oculto deja de capturar clics con `[hidden]`, y el botÃ³n â€œSalir de la partidaâ€ se marca como `flex: 0 0 auto`. `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador que el panel lateral hace scroll con muchos jugadores y que â€œSalir de la partidaâ€ abre la confirmaciÃ³n en desktop y mÃ³vil.

## 2026-11-27 â€” Estilo de casilla objetivo

- **PeticiÃ³n:** modificar los estilos de la casilla objetivo: sin mÃ¡rgenes salvo cuando sea el turno de ese jugador (sin margen blanco), animaciÃ³n cuando sea su turno, y en la meta propia siempre visible un icono de bandera.
- **SoluciÃ³n/respuesta:** `board.js` marca las celdas con `is-turn-goal` y aÃ±ade un `span.board__goal-flag` (âš‘) en cada celda; el CSS lo muestra solo en `is-my-goal`. Las metas pierden el inset por defecto y solo lo recuperan en `is-turn-goal`, con borde de color del jugador y animaciÃ³n `goal-turn-pulse` (desactivada por `prefers-reduced-motion` ya existente). Se corrigiÃ³ un `ReferenceError: dot is not defined` al reconstruir celdas creando de nuevo `.board__move-dot`, y se cambiÃ³ la visibilidad de la bandera a `hidden` por JS para evitar que el CSS global `[hidden]{display:none!important}` la oculte. Se actualizÃ³ `docs/ui.md`; `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar visualmente que la bandera se ve bien en metas propias con colores claros/oscuros.
  - [ ] Comprobar que al cambiar de turno solo la meta del jugador activo tiene margen y animaciÃ³n.

## 2026-11-28 â€” Bandera visible en la casilla objetivo

- **PeticiÃ³n:** cada jugador debe ver una bandera en su casilla objetivo, pero el icono definido en los estilos no aparecÃ­a.
- **SoluciÃ³n/respuesta:** `decorativeSpan()` en `board.js` ignoraba el segundo argumento, por lo que el `span.board__goal-flag` se creaba vacÃ­o; ahora acepta texto opcional y lo asigna con `textContent`, de modo que `âš‘` se renderiza en la meta propia. Se aÃ±adiÃ³ la bandera al DOM mÃ­nimo documentado en `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que la bandera se ve en la casilla objetivo propia y sigue oculta en las ajenas.

## 2026-11-28 â€” Bandera centrada y ampliada en la meta

- **PeticiÃ³n:** que la bandera de la casilla objetivo aparezca centrada en la celda y sea mÃ¡s grande.
- **SoluciÃ³n/respuesta:** en `styles.css`, `.board__goal-flag` pasa de estar anclada arriba a la derecha a centrarse con `inset-block-start: 50%`, `inset-inline-start: 50%` y `transform: translate(-50%, -50%)`. El tamaÃ±o sube de `clamp(0.55rem, 24% de la celda, 0.85rem)` a `clamp(0.75rem, 60% de la celda, 1.6rem)` y se refuerza el contraste del texto. `npm test` (46/46), `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Revisar en el navegador que la bandera centrada no tapa la ficha cuando un jugador acampa en su meta.

## 2026-11-28 â€” Bandera de las metas al apuntar a una ficha

- **PeticiÃ³n:** al pasar el cursor sobre una ficha, mostrar tambiÃ©n la bandera en la casilla objetivo de ese jugador para distinguir metas de colores parecidos cuando hay muchas fichas.
- **SoluciÃ³n/respuesta:** `board.js` guarda las fichas por celda en `updateCells()` y aÃ±ade `setGoalPreview()`/`clearGoalPreview()`, que muestran u ocultan la bandera de la meta de los ocupantes de la celda apuntada o enfocada. Se llama desde `onPointerMove()` antes de comprobar turno/acciÃ³n pendiente, desde `onFocusIn()`/`onFocusOut()` y desde `clearHover()`, de modo que funciona tambiÃ©n cuando no es el turno del jugador; la meta propia sigue visible siempre. Se actualizÃ³ `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/board.js` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador con varias fichas que al recorrerlas aparece una sola bandera en la meta correcta y que al salir solo queda la propia.

## 2026-11-28 â€” Modo oscuro con botonera ON/OFF

- **PeticiÃ³n:** aÃ±adir en la pantalla de inicio una opciÃ³n para seleccionar el modo oscuro con una botonera ON/OFF y aplicar la elecciÃ³n al resto de pantallas.
- **SoluciÃ³n/respuesta:** `index.html` incorpora en `home` un grupo `role="group"` con botones OFF/ON y `aria-pressed`; `ui.js` enlaza ambos botones con `applyPrefs()`, que fija `data-theme` en `<html>`, actualiza `meta[name="theme-color"]`, sincroniza el estado `aria-pressed` y anuncia el cambio. `state.js` persiste `darkMode` en `quoridor.prefs`, y `styles.css` define la paleta oscura mediante tokens, con ajustes para cabecera, celdas, banderas, pistas y la combinaciÃ³n con alto contraste. Se actualizÃ³ `docs/ui.md`; `npm test`, `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que ON/OFF cambia el tema en inicio, sala, partida y fin de partida, y que la elecciÃ³n sobrevive a una recarga.
  - [ ] Revisar visualmente el contraste del tablero, las fichas y los avisos con modo oscuro, solo y combinado con alto contraste y patrones.

## 2026-11-28 â€” Selector de tema en la cabecera con iconos

- **PeticiÃ³n:** mover la botonera del modo oscuro a la cabecera y sustituir las etiquetas ON/OFF por un icono de sol y otro de luna.
- **SoluciÃ³n/respuesta:** `index.html` sitÃºa el grupo `role="group"` entre la marca y el resumen de identidad, con botones `icon-button` para `â˜€` (modo claro) y `â˜¾` (modo oscuro), cada uno con `aria-label`, `title` y `aria-pressed`. `styles.css` define el grupo compacto en la cabecera y resalta la opciÃ³n activa, eliminando los estilos del antiguo bloque de `home`; los ids `theme-off`/`theme-on` y `ui.applyPrefs()` siguen sin cambios, por lo que la persistencia y la aplicaciÃ³n global del tema se mantienen. Se actualizÃ³ `docs/ui.md`; `npm test`, `npm run check`, `node --check` de los JS modificados y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que los dos iconos son visibles y accionables en todas las pantallas, incluida la partida y el mÃ³vil.
  - [ ] Verificar que el icono activo se distingue y que el cambio sigue persistiendo tras recargar.

## 2026-11-28 â€” Resultado integrado en la pantalla de partida

- **PeticiÃ³n:** sustituir la pantalla de fin de partida por un panel dentro de la pantalla de juego, con el tablero bloqueado y el panel de jugadores convertido en resumen con ganador, paredes restantes, revancha y salida al menÃº.
- **SoluciÃ³n/respuesta:** `index.html` elimina `data-screen="gameover"` y aÃ±ade `#game-over-panel` dentro de `#game-aside`, junto a `#game-live-panel`; `ui.js` mantiene `screen='game'`, alterna ambos bloques, bloquea el tablero, enfoca `#gameover-title` y anuncia el resultado con el `aria-live` global; `board.js` aÃ±ade el estado `finished` sin celdas enfocables ni interacciÃ³n; `main.js` conserva el resumen en `server.gameOver`/`gameState` y hace que â€œSalir al menÃºâ€ vuelva a `home` tambiÃ©n en local; `styles.css` adapta el panel y abre el drawer en tablet/mÃ³vil con el botÃ³n â€œResultadoâ€. Se actualizaron `docs/ui.md` y `SCREENS` en `state.js`. `npm test` (46/46), `npm run check`, `node --check` de los JS modificados, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador una partida local: ganador, paredes restantes, tablero inactivo, revancha y salida al menÃº.
  - [ ] Probar en online el resultado por meta y por abandono, la espera de revancha y la reconexiÃ³n con estado `finished`.
  - [ ] Verificar en tablet/mÃ³vil que el drawer se abre solo, el botÃ³n dice â€œResultadoâ€ y el cierre funciona.

## 2026-11-30 â€” Colores visibles en la elecciÃ³n de jugadores

- **PeticiÃ³n:** que en la elecciÃ³n de colores se vea el color en vez de Ãºnicamente el nombre.
- **SoluciÃ³n/respuesta:** `ui.js` sustituye el `<select>` de nombres por 20 botones radio con muestras circulares del color real (`--swatch-color: colorVar(colorIndex)`); el nombre queda como `title` y etiqueta accesible. Se conservan la interacciÃ³n de intercambio al elegir un color ya usado, la validaciÃ³n de colores distintos y el desactivado durante el envÃ­o; `styles.css` aÃ±ade `.color-picker*` con estado seleccionado, foco y desactivado. Se actualizÃ³ `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/ui.js`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Comprobar en el navegador que las 20 muestras se distinguen, que la seleccionada lleva anillo y que el tooltip muestra el nombre.
  - [ ] Verificar con 2 y 8 jugadores que elegir un color repetido intercambia ambos colores y que el avatar sigue el cambio.

## 2026-11-30 â€” Paleta de jugadores limitada a 8 colores

- **PeticiÃ³n:** limitar los colores de los jugadores a 8 y hacer que se distingan bien entre todos: Rojo, azul claro y oscuro, rosa, naranja, amarillo, verde claro y oscuro.
- **SoluciÃ³n/respuesta:** `state.js` redujo `PLAYER_COLOR_NAMES` y `PLAYER_COLORS` a los 8 colores pedidos (Ã­ndices 0..7) con HEX elegidos para maximizar la distancia perceptual; `src/core/constants.js` sincronizÃ³ nombres, HEX y variantes, y `styles.css` dejÃ³ solo `--color-player-0` a `--color-player-7`. `ui.js` ya deriva el selector local y su validaciÃ³n de esas listas, por lo que muestra 8 muestras sin otros cambios. Se actualizaron `docs/ui.md` y `docs/network.md` (tabla de paleta, contrastes y rangos 0..7), y el test de paleta pasÃ³ a exigir 8 colores, nombres exactos, contraste â‰¥ 4.5:1 con blanco y distancia Lab â‰¥ 20 entre cada par. `npm test` (46/46), `npm run check`, `node --check` de los JS modificados, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Revisar en el navegador las 8 muestras y confirmar que rojo/rosa/naranja/amarillo y los pares azul y verde se distinguen con 2 y 8 jugadores.
  - [ ] Verificar en partida local y online que fichas, avatares, metas, paredes y bordes de turno usan los nuevos colores y conservan contraste en modo claro y oscuro.

## 2026-11-30 - Preferencias de color en inicio y asignacion en partidas

- **Peticiï¿½n:** en la pantalla de inicio aï¿½adir opciï¿½n para elegir color favorito y alternativo; al entrar en partida seleccionar uno de esos dos si estï¿½ disponible, si no uno aleatorio; usar los colores actuales del CSS como fuente de verdad y alinear el resto de documentos/cï¿½digo.
- **Soluciï¿½n/respuesta:** se alinearon src/core/constants.js y public/js/state.js con la paleta canï¿½nica de public/css/styles.css (--color-player-0..7). Se aï¿½adiï¿½ en inicio la selecciï¿½n de favorito/alternativo con persistencia en quoridor.prefs y claves espejo quoridor.favoriteColor/altColor, y se envï¿½an en client.createRoom, client.joinRoom y client.quickPlay. El servidor valida preferencias 0..7, las aplica en Room.resolveColorIndex() con fallback aleatorio entre colores libres, y el matchmaking conserva preferencias por entrada de cola. El modo local usa favorito/alternativo como base inicial al configurar jugadores. Se actualizaron docs/ui.md, docs/network.md y el test de paleta para reflejar la paleta CSS y contraste robusto.
- **Tareas derivadas:**
  - [ ] Verificar manualmente en navegador el flujo home -> crear/unirse/casual con colores ocupados y fallback aleatorio.
  - [ ] Revisar contraste visual de los tonos claros en avatares/fichas en modo claro y oscuro.

## 2026-11-30 - Correccion desplegables de color en inicio

- **Peticiï¿½n:** en la pantalla de selecciï¿½n aparecen color favorito y alternativo, pero en el desplegable no aparece nada.
- **Soluciï¿½n/respuesta:** se aï¿½adieron avorite-color y lt-color al cacheo de elementos en public/js/ui.js; populateColorPreferences() ya generaba las opciones, pero los selects no estaban referenciados, por lo que quedaban vacï¿½os en runtime.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que ambos desplegables muestran los 8 colores y conservan la selecciï¿½n.

## 2026-12-01 â€” Mensaje de fin de partida centrado sobre el tablero

- **PeticiÃ³n:** que al finalizar la partida el texto Â«Partida finalizadaÂ» aparezca en el centro del tablero, con mayor tamaÃ±o y algo de transparencia para seguir viendo el tablero.
- **SoluciÃ³n/respuesta:** `ui.js` aplica la clase `game-message--finished` a `#game-message` solo cuando `status === 'finished'` y la retira en el resto de estados, por lo que el aviso Â«Preparando la partidaâ€¦Â» mantiene su estilo de pÃ­ldora. `styles.css` centra el mensaje sobre `.game-main`, sustituye la pÃ­ldora por texto grande (`clamp(28px, 6vmin, 40px)`), negrita y `opacity: 0.72`, con `pointer-events: none` para no interceptar controles. Se actualizÃ³ `docs/ui.md`. `npm test` queda 45/46 (falla la prueba de timeout del servidor Â«timeout de 30 s con auto-move mantiene el bucle de turnoÂ», ajena a este cambio visual); `npm run check`, `node --check public/js/ui.js`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Verificar en el navegador que el texto aparece centrado sobre el tablero, se lee pese a la transparencia y no tapa los controles.
  - [ ] Revisar el mensaje en partida local y online, con temas claro/oscuro y en mÃ³vil.

## 2026-12-01 â€” Indicadores de turno y movimientos del color del jugador

- **PeticiÃ³n:** que el cÃ­rculo que rodea al jugador en turno y los posibles movimientos usen el color de ese jugador, en vez del azul y verde genÃ©ricos.
- **SoluciÃ³n/respuesta:** `board.js` fija `--turn-color` en `.board` con `colorForPlayer(turnPlayerId)` en cada render; `styles.css` usa ese color para el borde exterior del anillo de la ficha activa, los puntos de movimiento legal, el resaltado de celdas legales y las pistas de pared, con `color-mix` para los halos y `--color-legal`/`--color-legal-hover` definidos en el tablero. Se actualizÃ³ `docs/ui.md`. `npm test` (46/46), `npm run check`, `node --check public/js/board.js`, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el anillo y los puntos cambian de color al cambiar de turno, tambiÃ©n en modo local.
  - [ ] Revisar que las pistas de pared y el hover/foco siguen siendo visibles con colores claros y en tema oscuro.

## 2026-12-01 â€” Spawn central en cuadrado 4x4

- **PeticiÃ³n:** que el modo de spawn `central` cree un cuadrado central de 4x4 y coloque a los jugadores en las casillas centrales de cada lado.
- **SoluciÃ³n/respuesta:** `spawn.js` aÃ±ade `centralSquareBounds()` (`lo = floor((size-4)/2)`, `hi = lo + 3`) y `centralSideCells()`, las ocho casillas centrales de lado recorridas en sentido horario (dos por lado); `CentralSpawnStrategy` muestrea de ese conjunto con el RNG, de modo que con 8 jugadores se usan las 8 y con menos se elige un subconjunto reproducible. Se actualizaron los tests (invariante central, geometrÃ­a 4x4 para `8..16` y determinismo) y `docs/spawns.md`. `npm test` (48/48), `npm run check`, `node --check` de los JS modificados, `git diff --check` y la comprobaciÃ³n LF pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador partidas `central` con 2, 4 y 8 jugadores y tableros pares/impares.
  - [ ] Confirmar si con menos de 8 jugadores se prefiere una regla fija de lados (por ejemplo, priorizar lados opuestos) en lugar del subconjunto elegido por semilla.

## 2026-12-01 â€” Spawn central 5x5 en tableros impares

- **PeticiÃ³n:** cuando el tablero sea impar, el cuadrado del spawn central debe ser 5x5 y los jugadores aparecer en las posiciones 2 y 4 de cada lado.
- **SoluciÃ³n/respuesta:** `centralSquareBounds()` calcula `side = size % 2 === 0 ? 4 : 5`, `lo = floor((size - side) / 2)` y `hi = lo + side - 1`, y devuelve `side`. `centralSideCells()` usa desplazamientos 0-based `1` y `side - 2`: posiciones 2 y 4 en lados de 5, y 2 y 3 en lados de 4. Se ampliÃ³ el test de geometrÃ­a para `8..16` y se ajustaron las tablas, fÃ³rmulas y vectores de `docs/spawns.md`. La primera ejecuciÃ³n de `npm test` fallÃ³ de forma intermitente en `tests/server.test.js:499` con `No se recibiÃ³ el mensaje esperado`; la reejecuciÃ³n pasÃ³ 48/48. TambiÃ©n pasan `npm run check`, `node --check` de los JS modificados, `git diff --check` y la comprobaciÃ³n LF.
- **Tareas derivadas:**
  - [ ] Probar en el navegador tableros impares con 2, 4 y 8 jugadores para verificar visualmente las posiciones 2 y 4.
  - [ ] Revisar si conviene estabilizar el test intermitente de timeout en `tests/server.test.js`.

## 2026-12-01 â€” Spawn de perÃ­metro equiespaciado

- **PeticiÃ³n:** que en `perimeter` las fichas aparezcan en los bordes a distancia equidistante entre todas ellas, para cualquier nÃºmero de jugadores y tamaÃ±o de tablero.
- **SoluciÃ³n/respuesta:** se aÃ±adiÃ³ `perimeterRingCells()` para recorrer en sentido horario el anillo de borde sin esquinas (`4*(size-2)` celdas) y `perimeterSpawnCells()`, que elige `n` Ã­ndices `(offset + round(i*L/n)) mod L`; las separaciones consecutivas son `floor(L/n)` o `ceil(L/n)` (mÃ¡ximo Â±1 celda) y la rotaciÃ³n elegida por el RNG no altera la equidistancia. `PerimeterSpawnStrategy` usa ese helper, con validaciÃ³n de `count` y sin esquinas. Se aÃ±adieron tests de uniformidad para `size=8..16` y `n=2..8`, se actualizÃ³ `docs/spawns.md` (fÃ³rmula, ejemplo y vectores) y se ajustÃ³ el contrato RNG. `npm test` 50/50, `npm run check`, `node --check`, `git diff --check` y LF correctos.
- **Tareas derivadas:**
  - [ ] Probar visualmente en el navegador `perimeter` con 2..8 jugadores y tableros pares/impares.
  - [ ] Decidir si la rotaciÃ³n debe depender de la semilla o ser fija (offset 0) para que dos semillas den el mismo conjunto de spawns.

## 2026-12-02 â€” Turno rÃ¡pido sin paredes y clasificaciÃ³n final por distancia

- **PeticiÃ³n:** al agotar un jugador sus paredes, reducir su tiempo de movimiento a 15 s para agilizar la partida, y aplicar tambiÃ©n 15 s a todos si ya no queda ningÃºn espacio posible para colocar ninguna pared. Al terminar, aÃ±adir en el panel lateral los movimientos que le quedaban a cada jugador para llegar a su meta y clasificarlos en ese orden, sin contar saltos entre fichas.
- **SoluciÃ³n/respuesta:** `GameEngine` aÃ±ade `hasAnyWallPlacement()` y `turnSecondsFor(playerId)` (30 s base, 15 s si el jugador del turno no tiene paredes o el tablero no admite ninguna colocaciÃ³n); `Room` usa ese valor para el deadline, el timeout y `turnSeconds`, y expone `turnSeconds` en el estado y en `server.tick`. `getGameState()` aÃ±ade `distanceToGoal` por jugador usando el BFS de `getDistances()`, que ignora fichas y saltos. El cliente sincroniza la barra y el `aria-valuemax` con `turnSeconds`, tambiÃ©n en local, y el panel de resultado muestra la clasificaciÃ³n final ordenada de menor a mayor `distanceToGoal` con columnas Jugador / Movimientos / Paredes. Se actualizaron `docs/rules.md`, `docs/network.md`, `docs/ui.md` y los tests. `npm test` (53/53), `npm run check` y `node --check` de los JS modificados pasan.
- **Tareas derivadas:**
  - [ ] Probar en el navegador que el temporizador baja a 15 s al quedarse sin paredes o al saturarse el tablero, en online y en local.
  - [ ] Verificar visualmente que el panel de resultado ordena por movimientos restantes y que el caso `last_active`/`no_active` muestra distancias coherentes.

## 2026-12-02 â€” ClasificaciÃ³n final sin scroll y panel lateral mÃ¡s ancho

- **PeticiÃ³n:** al aparecer la clasificaciÃ³n, eliminar el scroll horizontal y vertical del panel lateral y, si hace falta, ensanchar un poco dicho panel.
- **SoluciÃ³n/respuesta:** `--panel-width` pasa de `320px` a `360px` y el drawer mÃ³vil de `min(88vw, 360px)` a `min(92vw, 400px)`. En estado `is-finished`, `#game-aside` usa `overflow: hidden` y `.summary-table-wrap` deja de tener scroll horizontal; la tabla usa `table-layout: fixed` con columnas 54/28/18 %, cabeceras que pueden partirse, nombres con `overflow-wrap: anywhere` y espaciado/tipografÃ­a compactos. En alturas â‰¤660 px se reducen mÃ¡s gaps, paddings y fuentes; a â‰¤560 px se oculta el estado de conexiÃ³n y el eyebrow redundante para que la tabla y las acciones quepan sin barras. Se aÃ±adiÃ³ la clase `summary-player__name` en `public/js/ui.js` y se actualizÃ³ `docs/ui.md`. `npm test` 53/53 y `node --check public/js/ui.js` pasan.
- **Tareas derivadas:**
  - [ ] Verificar visualmente en navegador con 2 y 8 jugadores que no aparecen scrollbars ni en escritorio (incluido zoom 125 %) ni en drawer mÃ³vil.
  - [ ] Confirmar que nombres de 16 caracteres y la columna â€œMovimientosâ€ siguen legibles en anchos de 320 px.

## 2026-12-02 â€” Nueva pantalla inicial con tablero decorativo

- **PeticiÃ³n:** rediseÃ±ar por completo la estÃ©tica de la pantalla inicial, manteniendo las mismas funciones, aÃ±adiendo un tablero con fichas y paredes, quitando texto no esencial y evitando el scroll en una sola pantalla.
- **SoluciÃ³n/respuesta:** `public/index.html` pasa a un layout de panel + ilustraciÃ³n: tÃ­tulo en dos lÃ­neas â€œTraza tu ruta.â€ / â€œCiÃ©rrale el paso.â€, subtÃ­tulo breve, alias, preferencias de color, cuatro acciones en cuadrÃ­cula 2Ã—2, ayuda flotante de â€œCÃ³mo jugarâ€ y un tablero decorativo 9Ã—9 con metas, paredes y fichas (`aria-hidden="true"`). Se retiraron el eyebrow, los textos auxiliares de alias/color y el logo; el botÃ³n local pasa a â€œPartida localâ€ manteniendo `data-home-action="local"`. En `styles.css`, `body[data-screen="home"]` oculta el footer y ajusta `app-main`; hay dos columnas desde 768 px, una columna con tablero reducido en mÃ³vil, ocultaciÃ³n del subtÃ­tulo con altura â‰¤700 px y del tablero en mÃ³vil con altura â‰¤620 px. `#howto-panel` queda como capa flotante con scroll interno. Se actualizÃ³ `docs/ui.md`. `npm test` 53/53, `npm run check`, `git diff --check` y comprobaciÃ³n LF (CR=0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador el encaje sin scroll en 1366 Ã— 768, tablets y mÃ³viles (320 Ã— 568, 390 Ã— 844 y landscape).
  - [ ] Revisar visualmente el tablero decorativo, la capa de â€œCÃ³mo jugarâ€ y los estados de hover/focus en tema claro y oscuro.
  - [ ] Confirmar que alias, preferencias de color, tema y las cuatro acciones siguen funcionando igual.

## 2026-12-02 - Inicio mÃ¡s aireado y ajustes de partida mÃ¡s visuales

- **PeticiÃ³n:** en la pantalla de inicio separar un poco la botonera para que no se vea tan saturada; en la pantalla de ajustes de partida eliminar texto innecesario, como el temporizador por turno cuando no es modificable, y hacer la configuraciÃ³n mÃ¡s visual y prÃ¡ctica, mostrando las paredes de forma vertical una al lado de la otra.
- **SoluciÃ³n/respuesta:** se aumentÃ³ el espacio y el tamaÃ±o tÃ¡ctil de las acciones principales de home en styles.css. En crear/local/lobby se simplificaron etiquetas, se retirÃ³ la ayuda redundante y el bloque no editable de temporizador, y se aÃ±adiÃ³ un selector visual de paredes (.wall-picker) con barras verticales clicables sincronizadas con el rango accesible oculto visualmente. ui.js renderiza y sincroniza los pickers, mantiene validaciÃ³n/envÃ­o existente y reutiliza la lÃ³gica de configuraciÃ³n. Se actualizÃ³ docs/ui.md.
- **Tareas derivadas:**
  - [ ] Verificar visualmente en navegador el espaciado de la home y el selector de paredes en crear/local/lobby, en escritorio y mÃ³vil.

## 2026-12-02 - Pausa en partida local

- **PeticiÃ³n:** en partida local, aÃ±adir la opciÃ³n de pausar la partida.
- **SoluciÃ³n/respuesta:** se aÃ±adiÃ³ el botÃ³n Pausar/Reanudar en el panel lateral solo para modo local (public/index.html, public/js/ui.js). main.js gestiona el estado pausado local, detiene/reanuda el temporizador del turno conservando el tiempo restante, bloquea movimientos/paredes mientras estÃ¡ en pausa y muestra el mensaje "Partida en pausa". Se aÃ±adieron estilos para las acciones del panel en public/css/styles.css.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que pausar/reanudar conserva el tiempo, bloquea acciones y solo aparece en partida local.

## 2026-12-02 - Corrección de pausa en partida local

- **Petición:** el botón pausar no funcionaba bien; hacer la pausa visual y funcional, parando el tiempo y mostrando "partida pausada" en el centro del tablero; además se podía mover y el tiempo se reiniciaba de forma extraña.
- **Solución/respuesta:** en local, ui.js ya no usa RAF para el temporizador ni lo reinicia; updateTimer/pauseTimer/resumeTimer preservan el valor real. main.js mantiene localRemaining, descuenta tiempo solo cuando no está pausado, bloquea movimientos/paredes con aviso, y al pausar/reanudar rerenderiza el tablero con paused y canAct:false. Se añadió overlay central visible Partida en pausa con estilo dedicado en styles.css.
- **Tareas derivadas:**
  - [ ] Verificar manualmente que en pausa no se puede mover/colocar pared, el tiempo queda congelado y al reanudar continúa desde el mismo segundo.

## 2026-12-02 - Overlay de pausa visible y control pause/play

- **Petición:** el overlay de pausa no era visible; reemplazar el botón "Pausar" por icono pause/play ubicado entre el tablero y el panel lateral de jugadores.
- **Solución/respuesta:** se corrigió el overlay Partida en pausa con posicionamiento absoluto real y reglas [hidden] específicas para no quedar oculto por display base (styles.css). Se movió el control al área del tablero como FAB #pause-game con icono CSS que cambia de pausa a play y ria-label/aria-pressed según estado (index.html, ui.js).
- **Tareas derivadas:**
  - [ ] Verificar en navegador que el overlay se ve centrado al pausar y que el FAB entre tablero/panel cambia a play y reanuda correctamente.

## 2026-12-03 - Botón pause/play visible entre tablero y panel

- **Petición:** no aparecía el botón de pausa; debe estar visible como icono pause/play entre el tablero y el panel lateral.
- **Solución/respuesta:** se movió #pause-game fuera de main al grid de .game-layout con área propia pause entre main y side (index.html, styles.css), evitando que quedara recortado/oculto por el layout del tablero. ui.js fuerza su visibilidad en partidas locales no finalizadas y actualiza icono/aria por estado.
- **Tareas derivadas:**
  - [ ] Verificar en navegador desktop que el icono aparece entre tablero y panel lateral, y en móvil como FAB visible.

## 2026-12-03 - Botón de pausa local visible

- **Petición:** el botón de pausar la partida en el modo local no era visible.
- **Solución/respuesta:** el botón #pause-game no existía en el DOM aunque ui.js lo referenciaba; se añadió en public/index.html dentro de .game-layout (área pause, oculto por defecto y controlado por ui.js) con el icono pause/play. Además, main.js ahora reenvía la opción paused a ui.renderGame para que el estado de pausa actualice el botón, el overlay y el bloqueo del tablero. Se corrigió de paso el texto corrupto del botón de salida en ui.js.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que el botón aparece solo en partida local en curso, alterna pausa/play y que el overlay y el bloqueo de acciones reflejan el estado.

## 2026-12-03 - Metas sin alineación con el spawn

- **Petición:** la casilla objetivo de cada jugador no debe estar en la misma fila ni en la misma columna que su spawn.
- **Solución/respuesta:** `candidatesAtDistance` en `src/core/spawn.js` descarta las celdas alineadas horizontal o verticalmente con el spawn antes de barajar, y `generateSpawnsAndGoals` valida la nueva invariante `goal aligned with spawn`. Se añadieron aserciones al test de invariantes y un test exhaustivo para todas las combinaciones `size 8..16`, modos y `playerCount 2..8`. Se actualizaron `docs/spawns.md` (I16, ejemplo resuelto y validación) y `docs/rules.md`. `npm test` pasa 54/54.
- **Tareas derivadas:**
  - Ninguna.

## 2026-12-03 - Paredes mínimas en los ajustes de partida

- **Petición:** modificar los ajustes de partida para que no haya opción a jugar sin ninguna pared.
- **Solución/respuesta:** los tres sliders de paredes (`create`, `local` y `lobby`) pasan de `min="0"` a `min="1"` y el selector visual usa 1 como mínimo por defecto. `LIMITS.walls.min` vale `1` en `src/core/constants.js` y `public/js/state.js`, y `server/protocol.js` rechaza `wallsPerPlayer < 1` con `INVALID_CONFIG`. Se añadieron tests para la validación del núcleo y del servidor, y se actualizaron `docs/network.md`, `docs/rules.md` y `docs/ui.md`. `npm test` pasa 55/55 y `npm run check` pasa.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que los selectores de paredes empiezan en 1 y no permiten seleccionar 0.

## 2026-12-03 - Ajustes locales compactos y sin resumen

- **Petición:** en los ajustes de partida local, eliminar el texto “Pass and play”, reducir el ancho de Tablero, Jugadores y Aparición para que quepan en una línea, mover Restablecer arriba y eliminar el resumen inferior.
- **Solución/respuesta:** se retiró el eyebrow “Pass and play”; el formulario local usa tres columnas en escritorio para Tablero, Jugadores y Aparición y una columna en móvil. El botón “Restablecer” pasa a la cabecera junto al título, se eliminó `#local-summary` del HTML y de `ui.js`, y `updateLocalSummary` se sustituyó por `syncLocalConfig`, que conserva la sincronización del selector de paredes sin pintar resumen. `setLocalPending` sigue deshabilitando el botón de restablecer ahora que está fuera del formulario. `npm test` pasa 55/55, `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador escritorio que Tablero, Jugadores y Aparición quedan en una sola línea y que Restablecer aparece arriba.
  - [ ] Verificar en móvil que los tres selectores se apilan y que Restablecer sigue accesible y deshabilitado mientras se prepara la partida.

## 2026-12-03 - Resultado único y clasificación desplazable

- **Petición:** en el panel lateral de fin de partida aparece dos veces “Resultado”; dejar solo uno. Además, la clasificación no permite scroll y con 8 jugadores no se ven todos.
- **Solución/respuesta:** se eliminó el eyebrow “Resultado” duplicado del panel, manteniendo el título del panel lateral. `.summary-table-wrap` pasa a ocupar el espacio restante del panel con scroll vertical interno, cabecera fija y sin scroll horizontal; los demás bloques del resultado no se comprimen. Se actualizó `docs/ui.md`. `npm test` pasa 55/55, `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador con 8 jugadores que la clasificación completa se puede recorrer con scroll y que la cabecera de la tabla queda visible.
  - [ ] Verificar que en el panel de resultado solo aparece una vez “Resultado”.

## 2026-12-03 - Editor de crear partida alineado con el local

- **Petición:** hacer que el editor de ajustes de crear partida sea igual que el de partida local, salvo el selector de colores; estrechar la botonera, eliminar el resumen de ajustes y mover Restablecer arriba.
- **Solución/respuesta:** la cabecera de `create` usa el mismo layout partido que `local`, con “Restablecer” arriba; se eliminó el eyebrow “Nueva sala”. El formulario usa tres columnas para Tablero, Jugadores y Aparición y una columna en móvil, igual que el local. Se eliminó `#create-summary`, `updateCreateSummary` se sustituyó por `syncCreateConfig` y `setCreatePending` deshabilita el reset ahora que está fuera del formulario. La botonera inferior queda reducida a “Volver” y “Crear sala”. Se actualizó `docs/ui.md`. `npm test` pasa 55/55, `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador escritorio que Tablero, Jugadores y Aparición quedan en una línea, sin resumen y con Restablecer arriba.
  - [ ] Verificar en móvil que los selectores se apilan y que la botonera inferior no se estira más de lo necesario.

## 2026-12-03 - Matchmaking casual de 4 a 8 con espera de 30 s

- **Petición:** la partida casual empieza con dos usuarios; debe esperar a 8. Si no se conectan tantos, cuando entren 4 debe empezar un temporizador de 30 s y, al expirar, iniciar con los jugadores presentes.
- **Solución/respuesta:** `server/matchmaking.js` usa un mínimo casual de 4 jugadores y extrae grupos de 8 de forma inmediata. Con 4-7 jugadores arma un temporizador de 30 s que no se reinicia al entrar más jugadores; al expirar empareja a todos los presentes. Si la cola baja de 4 se cancela el temporizador, y `destroy()` limpia cola y timer al cerrar el servidor. Se añadieron las opciones de test `matchDelayMs` y `helloCapacityPerIp`, se actualizaron los tests de matchmaking (8 inmediato y 4 tras timeout) y `docs/network.md` sección 4.3. `npm test` pasa 56/56, `npm run check` y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que con 4-7 jugadores la cola espera 30 s y arranca sin necesidad de llegar a 8.
  - [ ] Verificar que al entrar el octavo jugador la partida arranca de inmediato y que cancelar hasta quedar menos de 4 no deja timers activos.

## 2026-12-03 - Diagnóstico de matchmaking con servidor antiguo

- **Petición:** la partida casual seguía empezando con el segundo jugador al probar desde localhost.
- **Solución/respuesta:** el proceso que escucha en `localhost:3000` se había arrancado a las 15:33 con `node server/index.js`, antes de modificar el matchmaking a las 17:15; por tanto seguía ejecutando el código antiguo en memoria y localhost no influye. Los tests del código actual confirman que con 2 no hay partida. Hay que reiniciar el servidor (Ctrl+C y `npm start`, o `npm run dev` para recarga automática) y volver a probar.
- **Tareas derivadas:**
  - [ ] Reiniciar el servidor y verificar con 2 y 4 jugadores que no empieza hasta el cuarto.
  - [ ] Verificar con 8 jugadores que la partida arranca inmediatamente.

## 2026-12-10 - Botones de orientación de pared en móvil

- **Petición:** en la pantalla de partida (local, online y personalizadas), añadir solo en móvil dos botones inferiores sin texto, uno con pared horizontal y otro vertical. El selector de orientación debe mantenerse si el jugador falla o pulsa fuera de una zona válida, y solo debe quitarse al pulsar el otro tipo o una casilla de movimiento.
- **Solución/respuesta:** se añadió `#wall-mode-controls` con los botones `#wall-mode-horizontal` y `#wall-mode-vertical` dentro de `#game-main`. `BoardRenderer` incorpora `wallMode`, `setWallOrientation()`, `clearWallMode()` y `getActiveWallOrientation()`: en móvil las pistas y anclas solo se activan para la orientación elegida y el modo persiste hasta cambiar de tipo o mover; al terminar la partida se reinicia. Se amplió el área táctil móvil con canales de `clamp(7px, 2vmin, 11px)` y `--wall-touch-radius: 12px`, manteniendo prioridad para las casillas de movimiento legal. `ui.js` sincroniza `aria-pressed`, deshabilita durante acciones pendientes y oculta los controles en pausa/fin. Se actualizó `docs/ui.md`. `npm test` pasa 56/56, `node --check` de `board.js` y `ui.js`, y `git diff --check` pasan.
- **Tareas derivadas:**
  - [ ] Verificar en móvil (local, online y personalizada) que los botones H/V colocan la orientación correcta, que fallar mantiene el selector y que mover lo desactiva.
  - [ ] Verificar en escritorio que los botones no aparecen y que la interacción de pared sigue igual.

## 2026-12-10 - Pistas de pared completas y botonera móvil mejorada

- **Petición:** mostrar todas las pistas legales de pared en móvil independientemente del botón H/V seleccionado; agrandar la botonera; pintar la pared de los botones con el color de ficha del usuario.
- **Solución/respuesta:** `refreshWallHints()` ya no filtra por orientación ni por modo activo en móvil, así que siempre se ven las pistas H y V legales (la orientación seleccionada solo limita dónde se puede colocar y captar el toque). La botonera usa `--wall-mode-size: 56px` y ajusta la reserva de espacio del tablero. El icono de pared toma `--player-color`, que `renderGame()` sincroniza con el color real del jugador, también en el estado activo. Documentado en `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar en móvil que se ven ambas orientaciones y que solo se coloca la seleccionada.
  - [ ] Verificar que el color del icono coincide con la ficha del jugador en local y online.

## 2026-12-10 - Sin scroll lateral en móvil

- **Petición:** eliminar el ligero scroll lateral que aparece en móvil.
- **Solución/respuesta:** `--board-available` en móvil pasa de `100vw - 2 * var(--space-3)` a `100%`, por lo que el tablero descuenta correctamente el padding de `.board-frame` y deja de desbordar 8 px. Además, `.board-frame` oculta `overflow-x` en móvil como red de seguridad. Documentado en `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar en móvil (9×9 y 16×16) que no hay desplazamiento horizontal y que el tablero se ve completo.

## 2026-12-11 - Animaciones sutiles y temporizador fluido

- **Petición:** hacer el juego más fluido con animaciones al colocar pared, mover ficha, saltar, empezar y finalizar la partida, y suavizar el temporizador.
- **Solución/respuesta:** se completó el suavizado del temporizador con `requestAnimationFrame`/`performance.now()` en `ui.js` y un deadline local en `main.js`, con snap a 0.75 s y `will-change` solo mientras corre. `board.js` anima el movimiento de fichas con FLIP y Web Animations API (deslizamiento corto o arco sutil si el destino está a más de una celda), omitiendo la animación en `rebuild`, entrada de partida o `prefers-reduced-motion`. `ui.js`/`styles.css` añaden una entrada de partida (`is-entering`: tablero y fichas) y animaciones de fin de partida (overlay, panel, ganador y filas). Se actualizó `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar en navegador (local y online) el deslizamiento y el salto de fichas, la colocación de paredes y que no se reaniman en pausa/reanudar.
  - [ ] Verificar la animación de entrada al iniciar y tras revancha, y la de fin de partida con overlay y clasificación.
  - [ ] Verificar que el temporizador es fluido en online/local y que con `prefers-reduced-motion` desaparecen las animaciones.

## 2026-12-11 - Inicio/final más dinámicos y pared que cae

- **Petición:** hacer más dinámicas las animaciones de inicio y final de partida, y añadir un efecto de caída al colocar una pared.
- **Solución/respuesta:** `styles.css` refuerza la entrada de partida (tablero con rebote, fichas cayendo escalonadas por jugador mediante `--enter-delay`, panel lateral entrando desde la derecha en escritorio) y el final (overlay con pop, panel con rebote, ganador con giro/escala, tablero atenuado y reducido). `board.js` asigna el retardo de caída de cada ficha. Las paredes usan ahora `wall-drop-h`/`wall-drop-v`: giro 3D de ~300 ms con rebote, usando el borde superior como bisagra en H y el izquierdo en V. `ui.js` amplía la ventana de entrada a 650 ms. Se actualizó `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar en navegador la entrada de partida (tablero, fichas escalonadas y panel en escritorio) y tras revancha.
  - [ ] Verificar el final de partida (overlay, panel, ganador y filas) en local y online.
  - [ ] Verificar que la pared parece caer en su sitio en H y V, y que con `prefers-reduced-motion` todo aparece de inmediato.

## 2026-12-11 - Caída de fichas más lenta y pulso de turno

- **Petición:** ralentizar un poco la animación de inicio para apreciar mejor la caída de las fichas y sustituir el halo de la ficha del turno por un pulso de zoom.
- **Solución/respuesta:** `styles.css` alarga la entrada (tablero 440 ms, fichas 560 ms, lateral 400 ms) y elimina el `box-shadow` de `.board__piece.is-turn`, que ahora anima `transform` con una escala de 1 a 1.12 y vuelta cada 1.6 s; al perder el turno, una transición de `transform` devuelve la ficha a su tamaño. `board.js` separa más el escalonado (35 ms por jugador) y `ui.js` amplía `is-entering` a ~880 ms para cubrir la caída completa. Se actualizó `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar en navegador la caída escalonada más lenta al iniciar y tras revancha.
  - [ ] Verificar que la ficha del turno pulsa sin halo y que al cambiar de turno vuelve suavemente a escala 1.
  - [ ] Verificar que con `prefers-reduced-motion` no hay pulso y que la entrada aparece de inmediato.

## 2026-12-11 - Pulso de turno centrado

- **Petición:** centrar el ampliado de la ficha en turno, que crecía hacia la esquina superior izquierda.
- **Solución/respuesta:** `piece-turn-pulse` vuelve a usar `transform: translate(-50%, -50%) scale(...)` para que la escala se aplique sobre la ficha ya centrada; `.board__piece` pasa a `transition: transform`. Se actualizó `docs/ui.md`.
- **Tareas derivadas:**
  - [ ] Verificar que la ficha del turno crece y decrece centrada en su celda y vuelve a escala 1 al cambiar de turno.

## 2026-12-04 - Precedencia documental y criterio compartido entre agentes

- **Petición:** hacer que el agente de OpenCode del compañero y el propio trabajen con las mismas reglas; importar su método de trabajo y aclarar qué manda cuando la documentación y el código discrepan.
- **Solución/respuesta:** se recibió un informe del agente del compañero, se contrastó con el código y se descartaron dos falsos positivos: `CAMPING_MUST_MOVE` es el código externo que produce `ENGINE_ERROR_MAP` para `CAMPING_FORCED_MOVE`, y `.gitattributes` tiene 0 CR (no 6). Se añadió a `AGENTS.md` el mapa de precedencia (contrato para motor y spawns, `ENGINE_ERROR_MAP` para protocolo, código para UI), la política de subagentes y el bloque de verificación, y se acotó la regla de registro para modo Plan o petición que prohíba tocar `docs/`. Se corrigieron `docs/network.md` (`WALL_OVERLAP` por arista compartida y `WALL_CROSS` para H y V en la misma ancla), `docs/ui.md` (los módulos de presentación ya existen) y `docs/spawns.md` (I13–I15 ya se cumplen en `src/core/spawn.js`). Se eliminó el archivo temporal `agent-handoff.md`. `npm test` pasa 56/56, `npm run check`, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en una partida real que una H y una V en la misma ancla se rechazan y que dos paredes con arista compartida también.
  - [ ] Revisar si quedan más instantáneas caducadas en `docs/` (estado de módulos, invariantes ya implementadas).

## 2026-12-04 - Distancia de meta configurable y ayuda sin teclado

- **Petición:** quitar la explicación de teclado del panel "Cómo jugar" sin perder la navegación accesible; añadir un selector Corta/Media/Larga junto a las paredes en crear sala, lobby y partida local; recordar la última elección local; persistir la elección en salas y revancha; y corregir el texto obsoleto del temporizador y del camping.
- **Solución/respuesta:** se añadió `goalDistance: 'short' | 'medium' | 'long'` con `medium` por defecto y factores 0,45/0,60/0,80, clamp `2..2*(size-1)`. `spawn.js` mantiene los reintentos de spawns y aplica un fallback direccional (corta solo alarga, larga solo acorta, media simétrico), además de la invariante I17: ninguna meta es alcanzable desde su spawn en un único movimiento legal, incluidos movimientos compartidos y saltos. El servidor valida y conserva el campo en lobby, partida y revancha, y `resetConfig` vuelve a `medium`. La UI añade el selector en las tres configuraciones, divide la fila ancha de paredes en dos grupos que se apilan en móvil y guarda la elección local en `quoridor.prefs.localGoalDistance`. Se eliminó la sección "Teclado" del panel de ayuda (las teclas siguen activas), se corrigieron camping y temporizador, y se actualizaron `rules.md` (incluido el código documentado `INVALID_CONFIG` para configuración inválida), `spawns.md` (fórmula por preset, fallback direccional e I17), `network.md` y `ui.md`. `npm test` pasa 60/60, `npm run check`, `node --check` de los JS tocados, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador escritorio que Paredes y Distancia de meta comparten fila y que el contenedor de paredes conserva todas las barras visibles.
  - [ ] Verificar en móvil que ambos grupos se apilan y que el selector no rompe el ancho del formulario.
  - [ ] Probar en local que la distancia elegida se recuerda al salir y volver a entrar, y en online que se conserva tras revancha.

## 2026-12-11 - Spawn central compacto según el número de jugadores

- **Petición:** en el modo de spawn `central`, usar un cuadrado de 3x3 en tableros impares en vez del perímetro de un 5x5; con 4 jugadores o menos, colocar los spawns en cruz con el centro vacío en impares y en las cuatro casillas centrales en pares.
- **Solución/respuesta:** `centralSquareBounds()` usa lado 3 en impares y 4 en pares. `centralSideCells()` devuelve el perímetro completo del 3x3 (esquinas incluidas) en impares y las ocho celdas laterales del 4x4 en pares. Se añadió `centralCoreCells()` (cruz con centro vacío en impares, bloque 2x2 central en pares) y `centralSpawnCells(size, count)`, que elige el núcleo con `count <= 4` y el anillo con `count >= 5`; `CentralSpawnStrategy` muestrea de ese universo. Se añadieron tests de geometría y de selección del núcleo, se actualizó la invariante I11 y se revisaron las tablas, casos límite y vectores de `docs/spawns.md`. `npm test` pasa 61/61, `npm run check`, `node --check` de los JS tocados, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Probar en navegador partidas `central` en tableros impares con 2, 4, 5 y 8 jugadores y comprobar la cruz, el perímetro 3x3 y el centro vacío.
  - [ ] Probar en tableros pares con 2, 4, 5 y 8 jugadores que con 4 o menos se usan las cuatro casillas centrales y que con 5 o más se mantiene el anillo 4x4.

## 2026-12-11 - Sin pie de página, tablero 8x8 por defecto y botón Aleatorizar

- **Petición:** quitar la barra inferior con el texto “Quoridor Arena · Cliente web sin frameworks · El servidor es la autoridad de la partida”; fijar el tablero por defecto en 8x8 para partidas casuales, crear sala y partida local; y añadir un botón que aleatorice las opciones de configuración (excepto jugadores) en crear sala y partida local.
- **Solución/respuesta:** se eliminó el `<footer class="site-footer">` de `public/index.html`, sus estilos en `public/css/styles.css` y su referencia en `setBackgroundInert()` de `public/js/ui.js`. Los defaults `size` pasan a 8 en `CREATE_DEFAULT_CONFIG`, `LOCAL_DEFAULT_CONFIG` y `SERVER_RESET_CONFIG` de `public/js/state.js`, en `DEFAULT_CONFIG`, `LOCAL_DEFAULT_CONFIG` y `CASUAL_CONFIG` de `src/core/constants.js`, y en `Room.resetConfig()`. Se añadieron los botones `#create-randomize` y `#local-randomize` con estilo `.page-heading__actions`; `randomizeCreateConfig()` conserva `maxPlayers` y `randomizeLocalConfig()` conserva cantidad, nombres y colores de jugadores, mientras ambos aleatorizan tamaño 8–16, paredes 1–20, spawn y distancia de meta. Se deshabilitan durante operaciones pendientes y anuncian el cambio. Se actualizaron `docs/rules.md`, `docs/ui.md` y `docs/network.md`, y se añadió un test que comprueba los defaults 8x8. `npm test` pasa 62/62, `npm run check`, `node --check` de los JS tocados, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en navegador que el pie desaparece en crear, unirse, local, cola y lobby, y que no queda espacio reservado.
  - [ ] Verificar que crear sala y partida local arrancan con tablero 8 y que el lobby vuelve a 8 al restablecer.
  - [ ] Probar “Aleatorizar” repetidamente en ambas pantallas y confirmar que no cambia jugadores, nombres ni colores.

## 2026-12-11 - Paredes más finas en móvil y sin pistas pasivas

- **Petición:** en móvil, hacer las paredes visualmente más estrechas porque ocupaban demasiado y dejaban demasiada separación entre casillas; y dejar de mostrar todas las paredes posibles en el turno, de modo que solo se vea la pared que se está a punto de colocar al pasar el ratón o el dedo.
- **Solución/respuesta:** en la media query móvil de `public/css/styles.css` se reduce `--wall-thickness` a `clamp(4px, 1.1vmin, 7px)` y `--board-gap` a `2px`, con lo que el canal pasa de ≈ 7,8 px a ≈ 4,3 px en un móvil de 390 px y las celdas ganan tamaño. `.board__wall-hint` deja de pintar borde y fondo y se elimina su estado `.is-hovered`; las pistas siguen en el DOM con `pointer-events: none` porque `findHintNearPointer()` usa sus rectángulos, pero en reposo no se ve ninguna. El único indicador es ahora `.board__wall-preview`, que sigue apareciendo con el color del jugador al apuntar, arrastrar el dedo o enfocar un ancla. Se actualizó `docs/ui.md` (interacción de paredes, responsive, tablas de tokens, ejemplos de tamaño de celda y checklist QA), incluida la corrección de los valores documentados de `--board-gap` y del radio de captura móvil. `npm test` pasa 62/62, `npm run check`, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en móvil que el canal de pared y la separación entre casillas se ven más finos, sin perder precisión al tocar.
  - [ ] Verificar que en reposo no aparece ninguna pared coloreada y que el preview solo se muestra al apuntar, arrastrar o enfocar un ancla legal.
  - [ ] Comprobar que colocar paredes sigue funcionando con ratón, táctil y teclado en tableros 8 y 16.

## 2026-12-11 - Botones de inicio sin iconos y panel izquierdo más ordenado

- **Petición:** quitar los iconos de los botones de la pantalla inicial; dejar “Crear partida” y “Unirse a partida” juntos en vertical en la columna derecha; centrar el texto de los botones; y separar mejor alias, colores y botones en la barra izquierda.
- **Solución/respuesta:** se eliminaron los cuatro `<span class="button__icon">` de `public/index.html` y la regla `.button__icon` de `public/css/styles.css`. En `.home__actions` se reordenó el HTML a casual, crear, local y unirse para que la cuadrícula 2×2 deje “Partida casual” y “Partida local” en la columna izquierda y “Crear partida” y “Unirse a partida” juntas en la derecha. Los botones pasan de `justify-content: flex-start`/`text-align: start` a centrado, y el panel gana aire con `--space-4` entre alias y colores (`.color-preferences`) y entre colores y acciones (margen superior de `.home__actions`). Se actualizó `docs/ui.md`. `npm test` pasa 62/62, `npm run check`, `git diff --check` y la comprobación de CR (0) pasan.
- **Tareas derivadas:**
  - [ ] Verificar en escritorio que crear y unirse quedan apilados a la derecha, con casual y local a la izquierda, y el texto centrado.
  - [ ] Verificar en móvil que la cuadrícula 2×2 se mantiene legible y que los nuevos espaciados no obligan a hacer scroll incómodo.
