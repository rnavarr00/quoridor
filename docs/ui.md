# Documento de interfaz de usuario (UI)

**Proyecto:** juego web tipo Quoridor, 2–8 jugadores  
**Ámbito:** capa de presentación, pantallas, componentes, accesibilidad y responsive  
**Stack:** HTML5 + CSS3 + JavaScript ES modules vanilla, sin frameworks  
**Arquitectura:** cliente de un servidor autoritativo Node.js + WebSockets  
**Versión:** 1.0  
**Estado:** contrato implementable

## Contrato con el código (v1)

Resumen normativo para los subagentes de UI y CSS. Si el resto del documento entra en conflicto con esta sección, prevalece el código.

- **Pantallas reales:** `home`, `create`, `join`, `local`, `queue`, `lobby`, `game` (`SCREENS` en `public/js/state.js` y `data-screen` en `public/index.html`). El resultado al final de la partida es un panel dentro de `game`, no una pantalla propia.
- **Paleta canónica:** `PLAYER_COLORS` en `state.js` tiene 8 colores (índices 0..7, tabla completa en §10.1): Rojo, Azul claro, Azul oscuro, Rosa, Naranja, Amarillo, Verde claro y Verde oscuro; se exponen como `--color-player-0` a `--color-player-7` y se aplican con `colorVar(colorIndex)`.
- **Grid real:** 2n + 1 pistas por eje con canal de pared al inicio y al final; celdas en pistas pares y paredes/anclas en impares (ver §7.4).
- **Alias:** 2–16 code points, solo letras Unicode, números, espacio, `_` y `-`; sin emojis.
- **Capa de presentación:** `public/css/styles.css` y `public/js/main.js` son los dos módulos que la completan.
- **Ámbito v1:** todo requisito que no exista en `public/index.html` se etiqueta como **Fuera de v1 (opcional)** y no bloquea la implementación; se conserva solo como guía posterior.

Este documento es el contrato de la capa de presentación. No redefine el protocolo ni las reglas:

- Protocolo, mensajes, estados de sala, reconexión y errores: [`docs/network.md`](./network.md).
- Reglas de movimiento, movimientos heredados, paredes y camping: [`docs/rules.md`](./rules.md).
- Spawns y metas: [`docs/spawns.md`](./spawns.md).

> **Regla de oro:** la UI no implementa reglas. Renderiza estado, captura intenciones y delega.
> La legalidad de movimientos y paredes se consulta a `src/core` para las ayudas visuales
> (modo local y sugerencias del modo online) y **siempre** la revalida el servidor.

---

## 1. Principios y stack

### 1.1 Stack y límites

- **HTML5 semántico:** `header`, `main`, `aside`, `nav`, `section`, `dialog` cuando aplique. Un solo `h1` por pantalla y jerarquía de encabezados sin saltos.
- **CSS3:**
  - Variables CSS para todos los tokens de diseño (§10).
  - CSS Grid para el tablero y para el layout de la partida.
  - Flexbox solo para alineaciones internas simples.
  - Sin preprocesadores ni utilidades externas.
- **JavaScript ES modules vanilla:**
  - Sin React, Vue, Svelte, jQuery ni librerías de UI.
  - Sin paso de build obligatorio.
  - Estado de vista explícito, funciones pequeñas y renderizado incremental.
- **Sin lógica de reglas en la UI:**
  - La UI no calcula adyacencia, herencia de movimientos, caminos, solapamientos ni `PATH_BLOCKED`.
  - Las ayudas visuales se obtienen llamando a `src/core` con el último snapshot autoritativo.
  - Cualquier acción enviada al servidor es una intención; el servidor decide.
- **Separación estricta de módulos:**

```text
┌──────────────────────────────────────────────────────────────┐
│ UI                                                           │
│  pantallas · componentes · estado de vista · render          │
│  no conoce WebSocket ni reglas                               │
└───────────────┬───────────────────────────┬──────────────────┘
                │ eventos de vista          │ estado/sugerencias
                ▼                           ▼
┌──────────────────────────┐     ┌─────────────────────────────┐
│ net                      │     │ core                        │
│  WebSocket · protocolo   │     │  motor puro de reglas       │
│  hello · reconexión      │     │  local/pass-and-play        │
│  mapea server.* → UI     │     │  hints de legalidad online  │
└───────────────┬──────────┘     └─────────────────────────────┘
                │ JSON
                ▼
        Servidor autoritativo
```

Reglas de dependencia:

- `net` no importa componentes de UI ni manipula el DOM.
- `core` es puro: no usa red, sockets, timers, `localStorage` ni DOM.
- La UI no importa el servidor; solo `net` y `core`.
- El estado autoritativo online es el último `server.gameState` / `server.roomUpdate` recibido.
- El estado local de pass-and-play es el que devuelve `src/core`.
- Los timers y el estado local **nunca** son autoridad.

### 1.2 Estado de vista

Cada pantalla mantiene un estado de vista mínimo y serializable:

| Campo | Valores | Uso |
|---|---|---|
| `screen` | `home`, `create`, `join`, `local`, `queue`, `lobby`, `game` | Pantalla activa. |
| `mode` | `online`, `local` | Origen del estado de partida. |
| `connection` | `online`, `offline`, `reconnecting` | Banner y bloqueo de acciones. |
| `room` | snapshot público o `null` | Lobby/sala. |
| `game` | snapshot público o estado local | Partida. |
| `pending` | `null` o `{ action, requestId, since }` | Evita duplicados. |
| `overlay` | `none`, `reconnecting`, `spectator`, `waiting` | Capa modal/estado. |
| `prefs` | alias, patrones, alto contraste, modo oscuro, sonido | Persistencia local segura. |

No se persisten snapshots de partida en `localStorage`. Solo alias, identidad de sesión, preferencias y, como máximo, el código de sala para reconexión.

### 1.3 Accesibilidad

Obligatorio en todas las pantallas:

- **Foco visible:** anillo de 2 px (`--color-focus`) con `outline-offset: 2px`. Nunca `outline: none` sin sustituto.
- **Navegación completa por teclado:**
  - Tab/Shift+Tab entre regiones y controles.
  - Tablero con `tabindex` móvil (roving tabindex): flechas para celdas, `Home`/`End` para extremos de fila, `Enter`/`Espacio` para actuar.
  - Paredes: anclas legales con foco, flechas para desplazarse, `R` para rotar (teclado), `Enter` para colocar, `Escape` para ocultar el preview.
- **Etiquetas ARIA en español** y nombres accesibles que incluyan coordenada, ocupante y estado.
- **Color no es el único indicador:** inicial en la ficha, patrón de fantasma, textos “Tú”, “Host”, “Turno”, “Desconectado”, iconos con texto.
- **Contraste:** texto normal ≥ 4.5:1; texto grande ≥ 3:1; componentes y bordes de foco ≥ 3:1.
- **Movimiento reducido:** respetar `prefers-reduced-motion: reduce`; desactivar pulsos, confeti, desplazamientos y animaciones de pared.
- **Zoom:** soportar zoom de navegador al 200 % sin pérdida de contenido ni scroll horizontal involuntario.
- **Regiones vivas:** `aria-live="polite"` para turno, toasts informativos y timer; `assertive` solo para errores críticos. No anunciar cada segundo.
- **Formularios:** `label` asociado, `aria-invalid`, `aria-describedby` para el error, mensaje inline y foco al primer campo inválido al enviar.
- **Modales:** foco atrapado, `aria-modal="true"`, cierre con `Escape`, clic fuera, retorno de foco al disparador y fondo `inert`.
- **Objetivos táctiles:** mínimo 44 × 44 px en móvil; en escritorio, mínimo 32 × 32 px.
- **Idioma:** `<html lang="es">`; textos de interfaz en español, nombres de usuario sin traducir.

### 1.4 Responsive

- Desktop ancho (≥ 1200 px): tablero centrado + panel lateral fijo.
- Tablet (768–1199 px): panel lateral más estrecho y colapsable.
- Móvil (< 768 px): una columna; panel lateral como cajón; tablero a ancho completo. Sin pie de página.
- El panel lateral tiene scroll interno propio; el tablero no debe provocar scroll vertical en 1366 × 768.
- Tamaño mínimo de celda: 14 px en desktop/tablet y 12 px en móvil. Si el viewport es menor que el mínimo, permitir scroll del contenedor del tablero, nunca recortarlo.
- No bloquear el zoom: usar `width=device-width, initial-scale=1`, sin `maximum-scale=1` ni `user-scalable=no`.
- Evitar zoom accidental: inputs a 16 px en móvil, `touch-action: manipulation` y objetivos táctiles separados.

---

## 2. Flujo de pantallas y máquina de estados

### 2.1 Pantallas

| Pantalla | Propósito | Entrada principal | Salida principal |
|---|---|---|---|
| `home` | Identidad y elección de modo. | Carga inicial, “Salir al inicio”. | Crear, unirse, casual, local. |
| `create` | Formulario previo de creación de sala. | Botón “Crear partida”. | `lobby` host al recibir `server.roomCreated`; `home` al cancelar. |
| `join` | Introducir código y unirse. | Botón “Unirse a partida”. Deep-link `?room=CODE`: **Fuera de v1**. | `lobby` al recibir `server.roomJoined`; `home`. |
| `local` | Configuración de pass-and-play. | Botón “Partida local”. | `game` local al empezar; `home`. |
| `queue` | Cola de matchmaking casual. | Botón “Partida casual”. | `game` al recibir `server.matchFound` + `server.gameStarted`; `home` al cancelar. |
| `lobby` | Sala de espera host o invitado. | `roomCreated`, `roomJoined`, `rematchLobby`. | `game` al `server.gameStarted`; `home` al salir. |
| `game` | Partida online o local; al terminar, el lateral muestra resultado y revancha. | `gameStarted` o inicio local. | `lobby` al `server.rematchLobby`; `home` al salir del resultado; reconexión. |

El fin de partida no crea una pantalla nueva: `app.screen` sigue siendo `game`, el tablero queda bloqueado y `#game-aside` sustituye los controles en vivo por `#game-over-panel`.

`create` es el formulario previo. Al crear la sala se entra en `lobby` con rol de host, que reutiliza los mismos controles de configuración en modo “en vivo”. El código de sala, la lista de jugadores y el botón “Empezar partida” existen solo en `lobby`.

### 2.2 Diagrama ASCII de navegación

```text
                         ┌──────────────────────────────┐
                         │            home              │
                         │ alias + 4 acciones           │
                         └───┬───────┬───────┬───────┬──┘
                    casual   │ crear │ unir  │ local │
                             ▼       ▼       ▼       ▼
                     ┌────────────┐ ┌──────────┐ ┌──────────┐
                     │   queue    │ │  create  │ │   join   │
                     └─────┬──────┘ └────┬─────┘ └────┬─────┘
                          │             │ roomCreated│ roomJoined
                          │             ▼            ▼
                          │        ┌─────────────────────┐
                          │        │        lobby        │
                          │        │ host / invitado     │
                          │        └──────┬──────┬───────┘
                          │               │      │ leaveRoom
                          │               │      └──────────────► home
                          │               │ gameStarted
                          │               ▼
                           │        ┌─────────────────────┐
                           └───────►│        game         │
                      matchFound    │ online / local      │
                                    │ al terminar:        │
                                    │ resultado en lateral│
                                    └──────┬──────┬───────┘
                           server.gameOver │      │ leaveRoom / salida local
                           o fin local     │      └──────────────► home
                                           │ rematchLobby
                                           ▼
                                    ┌─────────────────────┐
                                    │        lobby        │
                                    └─────────────────────┘

Reconexión (en cualquier pantalla de sala):
  socket cerrado → overlay reconnecting → client.hello
  → server.welcome(resumed:true) → lobby | game (finished también en game)
  → server.welcome(resumed:false) → home + toast informativo
```

### 2.3 Transiciones permitidas y prohibidas

| Desde | Hacia | Disparador | ¿Permitida? |
|---|---|---|---|
| `home` | `create` | Clic en “Crear partida” con alias válido. | Sí. |
| `home` | `join` | Clic en “Unirse a partida”. `?room=CODE`: **Fuera de v1**. | Sí. |
| `home` | `local` | Clic en “Partida local”. | Sí. |
| `home` | `queue` | Clic en “Partida casual”. | Sí. |
| `create` | `lobby` | `server.roomCreated`. | Sí. |
| `create` | `home` | Cancelar o error de creación. | Sí. |
| `join` | `lobby` | `server.roomJoined`. | Sí. |
| `join` | `home` | Volver. | Sí. |
| `local` | `game` | Inicio local con `src/core`. | Sí. |
| `local` | `home` | Volver. | Sí. |
| `queue` | `game` | `server.matchFound` + `server.gameStarted`. | Sí. |
| `queue` | `home` | Cancelar cola o error. | Sí. |
| `lobby` | `game` | `server.gameStarted`. | Sí. |
| `lobby` | `home` | `server.leftRoom` o sala vacía/borrada. | Sí. |
| `game` | `game` | `server.gameOver` o fin local. | Sí: se bloquea el tablero y el lateral pasa a resultado. |
| `game` | `lobby` | `server.rematchLobby` tras el resultado. | Sí. |
| `game` | `home` | `client.leaveRoom` desde el resultado o salida local. | Sí. |
| Cualquier pantalla de sala | `home` | `ROOM_EXPIRED`, `SESSION_INVALID` con recuperación segura. | Solo por recuperación. |
| `home` | `lobby` | — | No. |
| `home` | `game` | — | No. |
| `create` | `game` | — | No; falta `roomCreated` y `gameStarted`. |
| `join` | `game` | — | No; falta `roomJoined` y `gameStarted`. |
| `lobby` | `home` | Botón atrás sin `client.leaveRoom`. | No; primero hay que salir. |
| `game` | `home` | Botón atrás o cierre de pestaña durante la partida. | No; primero confirmar y usar `client.leaveGame`; seguirá como fantasma. Desde el resultado sí se permite `home`. |
| `local` | `lobby` | — | No. |
| `queue` | `lobby` | — | No; el matchmaking crea sala y va directo a `game`. |

### 2.4 Historial, botón atrás, recarga, deep-link y reconexión

- **Historial (Fuera de v1):** usar `history.pushState` por pantalla lógica. No guardar snapshots ni `sessionToken` en la URL.
- **Botón atrás:**
  - En `home`, `create`, `join`, `local`, `queue`: comportamiento normal (v1).
  - En `lobby`: **Fuera de v1**; interceptar `popstate`, abrir confirmación “¿Salir de la sala?” y, si se confirma, enviar `client.leaveRoom`.
  - En `game`/`local`: **Fuera de v1**; interceptar, abrir confirmación “¿Abandonar la partida?”; en online enviar `client.leaveGame` (el jugador pasa a fantasma) y quedarse en modo espectador; en local volver a `local`.
   - En el resultado dentro de `game`: **Fuera de v1**; permitir volver a `lobby` solo con `client.rematch`; “Salir al menú” usa `client.leaveRoom` (o vuelve a `home` en local).
- **Recarga:**
  1. Leer alias, `playerId`, `sessionToken` y preferencias persistidas.
  2. Si existen identidad y token, abrir WebSocket y enviar `client.hello`.
   3. `server.welcome` con `resumed:true` determina la pantalla: `playing`/`finished` → `game` (con resultado en `finished`); `lobby` → `lobby`.
  4. Si `resumed:false`, ir a `home` con toast informativo; no recrear salas automáticamente.
  5. **Fuera de v1:** si la URL contiene `?room=CODE`, precargar `join` solo cuando no haya sesión reanudable.
- **Deep-link `?room=CODE` (Fuera de v1, opcional):** este flujo, incluido el manejo de `popstate`, no forma parte de v1 y no debe bloquear la implementación.
  - Normalizar el código con el mismo algoritmo que el formulario (§5.1).
  - Si el alias ya es válido, precargar el campo y permitir “Unirse”; no enviar `client.joinRoom` automáticamente más de una vez.
  - Si no hay alias válido, mostrar `home` con el código guardado en memoria y un aviso “Introduce tu alias para unirte a la sala CODE”.
  - Un código inválido muestra error inline; no se conserva en la URL.
  - La URL nunca es autoridad: la sala y la partida las decide el servidor.
- **Reconexión:** ver §12.7. El overlay de reconexión no destruye la pantalla; al volver `server.welcome` + snapshot se rehidrata el estado y se restaura el foco donde estaba.
- **Recuperación de join ambiguo:** si un `client.joinRoom` queda sin respuesta por timeout, no reenviarlo a ciegas (podría devolver `ALREADY_IN_ROOM`). Reconectar, enviar `client.hello` y usar el `welcome`/snapshot para saber si ya se entró; si no, ofrecer reintento manual.

---

## 3. Pantalla Home

### 3.1 Layout

Una sola vista, sin scroll en escritorio y tablet ancha:

- **Izquierda (≈55–60 %):** título en dos líneas, subtítulo breve, alias, preferencias de color y cuatro acciones en cuadrícula 2×2; “Partida casual” y “Partida local” quedan en la columna izquierda, y “Crear partida” y “Unirse a partida” juntas en la derecha.
- **Derecha (≈40–45 %):** ilustración decorativa de tablero (`aria-hidden="true"`), sin interacción ni estado de partida.
- `body[data-screen="home"]` oculta el pie y ajusta `app-main` para que el contenido quepa en el viewport.
- ≥768 px: dos columnas; <768 px: una columna con el tablero arriba y reducido. Con altura ≤700 px se oculta el subtítulo; si además el ancho es <768 px y la altura ≤620 px, se oculta el tablero.
- `#howto-panel` es un desplegable flotante dentro de `.home__help`; no reserva espacio en el layout y se pinta por encima del contenido.
- Los textos auxiliares de alias y de color se han retirado; la validación de alias se muestra solo en `#alias-error`.
- El panel izquierdo respira: `.color-preferences` separa el alias de los colores con `--space-4`, y `.home__actions` añade `--space-4` por encima de la cuadrícula de acciones.

```html
<main id="main-content" class="app-main">
  <section class="screen screen--home" data-screen="home" aria-labelledby="home-title">
    <div class="home">
      <div class="home__panel">
        <div class="home__intro">
          <h1 id="home-title" class="home__title">Traza tu ruta.<span>Ciérrale el paso.</span></h1>
          <p class="home__lead">Mueve, bloquea y llega a tu meta antes que nadie.</p>
        </div>

        <form id="alias-form" class="field alias-form" novalidate>
          <label class="field__label" for="alias">Tu alias</label>
          <input id="alias" class="field__input" name="alias" type="text"
                 inputmode="text" autocomplete="nickname" maxlength="16"
                 placeholder="Escribe tu alias" aria-describedby="alias-error" required>
          <p id="alias-error" class="field__error" role="alert" hidden></p>

          <div class="color-preferences">
            <div class="color-preferences__field">
              <span id="favorite-color-label" class="field__label">Color favorito</span>
              <div id="favorite-color" class="color-picker" role="radiogroup"
                   aria-labelledby="favorite-color-label"></div>
            </div>
            <div class="color-preferences__field">
              <span id="alt-color-label" class="field__label">Color alternativo</span>
              <div id="alt-color" class="color-picker" role="radiogroup"
                   aria-labelledby="alt-color-label"></div>
            </div>
          </div>
        </form>

        <div class="home__actions" role="group" aria-label="Acciones principales">
          <button class="button button--primary" type="button" data-home-action="casual" disabled>Partida casual</button>
          <button class="button button--secondary" type="button" data-home-action="create" disabled>Crear partida</button>
          <button class="button button--ghost" type="button" data-home-action="local" disabled>Partida local</button>
          <button class="button button--secondary" type="button" data-home-action="join" disabled>Unirse a partida</button>
        </div>

        <div class="home__help">
          <button id="howto-toggle" class="disclosure home__howto-toggle" type="button"
                  aria-expanded="false" aria-controls="howto-panel">
            <span id="howto-title">Cómo jugar</span>
            <span class="disclosure__chevron" aria-hidden="true">⌄</span>
          </button>
          <div id="howto-panel" class="howto home__howto" hidden>...</div>
          <p id="home-connection-hint" class="field__help" role="status"></p>
        </div>
      </div>

      <div class="home__visual" aria-hidden="true">
        <div class="home-board">
          <div class="home-board__surface">...</div>
        </div>
      </div>
    </div>
  </section>
</main>
```

El bloque resume la estructura real. Los botones incluyen `type="button"`, el alias usa `#alias-form` y el panel es un `div#howto-panel`. Los botones de acción no llevan icono; el logo SVG es **Fuera de v1** y el tablero de la derecha es puramente decorativo.

El selector de tema vive en la cabecera (`<header class="site-header">`), disponible en todas las pantallas, con dos botones icono: `☀` para modo claro y `☾` para modo oscuro. El grupo lleva `role="group"` y `aria-label="Tema de color"`; cada botón tiene su propio `aria-label`, `title` y `aria-pressed`, y el seleccionado se resalta con `.theme-setting .icon-button[aria-pressed="true"]`. `ui.applyPrefs()` aplica `data-theme="dark"|"light"` en `<html>` y actualiza el `meta[name="theme-color"]`, de modo que el tema elegido se mantiene tras recargar.

### 3.2 Alias obligatorio

Validación en cliente. Fuente canónica: `LIMITS.alias` y `validateAlias()` en `public/js/state.js`.

1. Normalizar a NFC, colapsar espacios y aplicar `trim()`.
2. Longitud entre **2 y 16 code points** (no unidades UTF-16).
3. Caracteres permitidos:
   - Letras Unicode (`\p{L}`), incluidos acentos y alfabetos no latinos.
   - Números Unicode (`\p{N}`).
   - Espacio simple, `_` y `-`.
   - El primer y el último carácter deben ser letra o número.
   - Prohibidos caracteres de control, tabuladores, saltos de línea, `<`, `>` y secuencias que parezcan HTML.
   - **Sin emojis:** los emojis no son `\p{L}` ni `\p{N}` y la regex con bandera `u` los rechaza.
4. Regex canónica, idéntica a la de `state.js` (validar además longitud por code points):

```text
/^[\p{L}\p{N}](?:[\p{L}\p{N} _-]{0,14}[\p{L}\p{N}])?$/u
```

5. No permitir alias formado solo por espacios ni duplicar espacios internos consecutivos; colapsarlos a uno al normalizar.
6. Comparación de duplicados en sala: el servidor aplica sufijos; la UI muestra el nombre efectivo recibido.

Notas de compatibilidad:

- El límite de la UI es **2–16 code points sin emojis**, el mismo que aplica `state.js`. `docs/network.md` describe límites de servidor más amplios; la UI nunca envía un alias fuera de este rango.
- El alias se envía en `client.hello` o en `client.createRoom` / `client.joinRoom`.
- No se puede cambiar durante la partida; en lobby hay que salir y volver a entrar.
- Persistencia: guardar el alias válido en `localStorage` con clave `quoridor.alias`, con debounce de 250 ms. Si el valor guardado no es válido, eliminarlo.
- Seguridad: renderizar siempre con `textContent`; nunca `innerHTML`.

Comportamiento:

- Validar al salir del campo (`blur`) y, tras el primer error, en cada `input`.
- Mientras el alias sea inválido: los 4 botones permanecen deshabilitados, con el motivo visible en `#alias-error` y en un texto auxiliar.
- Error inline:
  - Vacío: “Escribe un alias para continuar.”
  - Longitud: “El alias debe tener entre 2 y 16 caracteres.”
  - Caracteres: “Usa letras, números, espacios, guion o guion bajo.”
  - Formato: “El alias debe empezar y terminar con letra o número.”
- `aria-invalid="true"` en el input y foco devuelto al campo cuando se intenta enviar con Enter.
- El alias local es también el nombre inicial del jugador 1 en pass-and-play y puede editarse allí.

### 3.3 Cuatro acciones

| Botón | Texto | Jerarquía visual | Estado |
|---|---|---|---|
| Casual | “Partida casual” | Primario relleno (`--color-accent`). | Habilitado solo con alias válido. |
| Crear | “Crear partida” | Secundario con borde de acento. | Habilitado solo con alias válido. |
| Local | “Partida local” | Terciario/texto. | Habilitado solo con alias válido. |
| Unirse | “Unirse a partida” | Secundario neutro. | Habilitado solo con alias válido. |

- Todos: altura mínima 44 px, ancho completo de su celda en la cuadrícula 2×2, texto centrado y sin icono, `:hover`, `:focus-visible`, `:active`.
- La cuadrícula 2×2 coloca “Partida casual” y “Partida local” en la columna izquierda, y “Crear partida” y “Unirse a partida” juntas en la derecha.
- Deshabilitados: `disabled`, opacidad 0.55, cursor `not-allowed`, sin sombra; el motivo se explica una sola vez bajo el campo.
- Al pulsar Enter en el alias válido, el foco pasa al primer botón habilitado; no se envía ninguna acción automáticamente.
- No usar emojis ni glifos decorativos dentro de los botones de acción.

### 3.4 Preferencias de color

- La pantalla de inicio incluye dos selectores visuales: `Color favorito` y `Color alternativo`.
- UI: usan la misma paleta de muestras circulares que el modo local (`.color-picker` con radios y `--swatch-color`), mostrando el color real; el nombre queda como tooltip/etiqueta accesible.
- Opciones canónicas: los 8 colores de `PLAYER_COLORS`/`PLAYER_COLOR_NAMES` (`state.js`), en el mismo orden de índices 0..7.
- Persistencia local: se guardan junto a preferencias en `quoridor.prefs` y se reflejan en claves espejo `quoridor.favoriteColor`/`quoridor.altColor`. La distancia de meta del modo local se guarda como `quoridor.prefs.localGoalDistance`.
- Validación cliente: índices 0..7; el favorito y alternativo no pueden ser iguales (al cambiar uno, el otro se ajusta automáticamente).
- Uso al entrar en partida: se envían en `client.createRoom`, `client.joinRoom` y `client.quickPlay`. El servidor intenta favorito, luego alternativo; si ambos están ocupados, asigna un color libre aleatorio.
- Modo local: al resetear/renderizar la configuración local, el primer jugador toma por defecto el color favorito y el segundo el alternativo (si está libre), manteniendo la posibilidad de intercambio manual existente.

### 3.5 “Cómo jugar”

El HTML implementa el desplegable accesible con `#howto-toggle` y `#howto-panel`. En `home`, el panel aparece como capa flotante dentro de `.home__help`, con scroll interno si hace falta, y no reserva espacio en el layout. La variante modal (`<dialog>` o contenedor con `role="dialog"`) es **Fuera de v1 (opcional)**.

Contenido mínimo:

| Bloque | Resumen |
|---|---|
| Objetivo | Alcanzar tu celda meta asignada antes que los demás; puede estar en cualquier casilla, también en el interior del tablero. |
| Turno | En cada turno se elige **una** acción: mover la ficha o colocar una pared. |
| Movimiento | Movimiento ortogonal a una celda adyacente libre. |
| Movimientos heredados | Si tu ficha toca a otra sin una pared entre ellas, puedes usar también sus movimientos y los de las fichas conectadas a ella; las reglas completas están en `docs/rules.md`. |
| Paredes | Bloquean el paso; no pueden dejar a un jugador activo sin camino a su meta. Se alternan H/V. |
| Camping | Si aterrizas en la meta de otro jugador, entras en camping: en tu siguiente turno debes moverte y no puedes colocar paredes hasta salir. El servidor rechaza `CAMPING_MUST_MOVE`. |
| Temporizador | 30 s por turno; baja a 15 s si el jugador del turno no tiene paredes o ya no queda ninguna colocación posible. Al expirar, el servidor mueve automáticamente si es posible. |
| Desconexiones | El jugador pasa a fantasma: su ficha no bloquea, sus paredes permanecen, sus turnos se omiten y puede reconectar. |
| Revancha | Al terminar, la sala puede volver al lobby para una nueva partida. |

El panel no enumera atajos de teclado: las teclas siguen funcionando para la navegación accesible del tablero y las paredes, pero no se presentan como contenido de ayuda.

Comportamiento del modal:

- `role="dialog"`, `aria-modal="true"`, `aria-labelledby` y `aria-describedby`.
- Foco inicial en el título o en el botón de cierre; foco atrapado dentro.
- Cerrar con `Escape`, con clic en el fondo y con el botón “Cerrar”.
- Guardar el elemento que abrió el modal y devolverle el foco.
- Fondo `inert` mientras está abierto; bloquear scroll del `body`.
- En modo desplegable (`aria-expanded`), el contenido no atrapa foco; se cierra con `Escape` y se anuncia el cambio.

---

## 4. Pantalla Crear partida y lobby host

### 4.1 Formulario y valores por defecto

Valores iniciales de la pantalla `create`:

| Campo | Default UI | Rango / valores | Control | Validación |
|---|---:|---|---|---|
| `size` | **8** | 8–16, entero | `<select>` o stepper | Entero, dentro de rango. |
| `maxPlayers` | **2** | 2–8, entero | Stepper `− / +` | No puede ser menor que los jugadores actuales en lobby. |
| `wallsPerPlayer` | **10** | 1–20, entero | `<input type="range">` + número | Entero, dentro de rango; mínimo 1. |
| `spawnMode` | **`random`** | `random`, `central`, `perimeter` | `<select>` | Valor exacto. |
| `goalDistance` | **`medium`** | `short`, `medium`, `long` | `<select>` | Valor exacto; se muestra como Corta / Media / Larga. |
| `turnSeconds` | 30 | fijo (base) | Solo lectura | No editable; el límite efectivo puede bajar a 15 s durante la partida. |
| Nombre de sala | vacío | 0–24 caracteres | `<input type="text">` | **Fuera de v1**: no está en el HTML ni en el protocolo; solo etiqueta local. |

> **Compatibilidad con el servidor:** el default de `client.createRoom` en `docs/network.md` es `size:8`, `maxPlayers:4`, `wallsPerPlayer:10`, `spawnMode:"random"`, `goalDistance:"medium"`. Este contrato de UI exige que el formulario inicial muestre 8 / 2 / 10 / random / medium y que el cliente envíe explícitamente esos valores al crear la sala. `client.resetConfig` restablece en el servidor 8 / 4 / 10 / random / medium (o el número actual de jugadores si hay más de 4). La UI debe reflejar el `server.roomUpdate` efectivo, no inventar valores locales.

> **Nombre de sala (Fuera de v1):** el protocolo no transporta un nombre y `public/index.html` no incluye el campo. Se conserva como idea de UX, no se implementa en v1; el identificador es el código de 6 caracteres.

Validación:

- Todos los campos se validan de forma atómica; si uno falla, no se envía configuración parcial.
- Los valores se envían como enteros/strings exactos, nunca como números en texto.
- La configuración de una sala existente solo se puede editar en `lobby` y solo por el host; el formulario previo de `create` es estado local.
- Mientras la sala está `playing`/`finished`, los controles se muestran deshabilitados con el texto “La configuración está bloqueada durante la partida”.
- Los selectores Tablero, Jugadores y Aparición comparten una misma fila en escritorio; en móvil se apilan.
- La fila ancha de Paredes se divide en dos: el selector de paredes a la izquierda (contenedor flexible) y Distancia de meta a la derecha; en móvil se apilan.
- Sin resumen de configuración bajo el formulario.
- Las acciones inferiores se alinean a la derecha y solo contienen “Volver” y “Crear sala”.

Aplicación de cambios:

- `create` (antes de crear): los cambios son estado local; no se envían.
- `lobby` host: selectores y stepper envían `client.updateConfig` inmediatamente; el rango de paredes se envía con debounce de 200 ms al soltar/terminar.
- Mientras hay una actualización pendiente, mostrar “Guardando…” y no enviar otra hasta recibir `server.roomUpdate` o `server.error`.
- Si el servidor rechaza (`INVALID_CONFIG`, `NOT_HOST`, `GAME_STARTED`), revertir al último snapshot y mostrar el error inline.

### 4.2 Aleatorizar y restablecer

- Botones “Aleatorizar” y “Restablecer” en la cabecera del formulario `create`; en `lobby`, solo “Restablecer”, visible únicamente para el host.
- “Aleatorizar” en `create` elige al azar `size` (8–16), `wallsPerPlayer` (1–20), `spawnMode` y `goalDistance`. No modifica `maxPlayers` y no envía mensajes al servidor.
- “Restablecer” en `create` (antes de crear) restablece localmente a 8 / 2 / 10 / random / medium.
- En `lobby` host, “Restablecer” emite `client.resetConfig`.
- La UI aplica el `server.roomUpdate` resultante. En v1 el servidor fija 8 / 4 / 10 / random / medium (o el número actual de jugadores si hay más de 4).
- Confirmar visualmente con un toast o anuncio: “Configuración aleatorizada” o “Configuración restablecida”.
- No salir de la sala, no perder jugadores, no reiniciar la partida.

### 4.3 Código de sala y copiar

- Código exacto de **6 caracteres** del alfabeto `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (sin `I`, `O`, `0`, `1`, `L`).
- Mostrar en mayúsculas, con espaciado de letras y fuente monoespaciada/tabular.
- `aria-label`: “Código de sala AB12CD”.
- Botón “Copiar código” adyacente:
  - Usar Clipboard API; si falla, seleccionar el texto en un input de solo lectura como fallback.
  - Feedback visible y accesible “Copiado” durante 2 s en una región `aria-live="polite"`.
  - Error: “No se pudo copiar. Selecciona el código y cópialo manualmente.”
  - No copiar nada más que el código.
- Al entrar en `lobby` invitado, el código también es visible y copiable.

### 4.4 Lista de jugadores en tiempo real

```html
<section class="players" aria-labelledby="players-title">
  <h2 id="players-title" class="players__title">Jugadores <span class="badge">3/4</span></h2>
  <ul class="players__list">
    <li class="player-row player-row--host player-row--self" style="--player-color: var(--color-player-0)">
      <span class="avatar" aria-hidden="true">A</span>
      <span class="player-row__name">Ana</span>
      <span class="badge badge--host">Host</span>
      <span class="badge badge--self">Tú</span>
      <span class="player-row__state" aria-label="Conectado">●</span>
    </li>
    <li class="player-row player-row--ghost" style="--player-color: var(--color-player-1)">
      <span class="avatar" aria-hidden="true">L</span>
      <span class="player-row__name">Luis</span>
      <span class="badge badge--ghost">Fantasma</span>
      <span class="player-row__state">Desconectado</span>
    </li>
  </ul>
</section>
```

- Orden fijo: `colorIndex` ascendente (0..7). Los fantasmas permanecen en su posición, atenuados y con patrón.
- Cada fila muestra avatar con inicial, nombre, color de jugador, badges “Host”, “Tú”, “Conectado”/“Fantasma”/“Desconectado”.
- El color se aplica desde un mapa `colorIndex → token`; nunca como cadena libre del servidor.
- `server.roomUpdate` y `server.roomJoined` actualizan la lista completa; no reconstruir filas idénticas.
- Al salir el host, `server.hostChanged` mueve el badge “Host” al nuevo host y `server.roomUpdate` confirma.
- Entrada/salida de jugadores: anuncio `aria-live="polite"` breve, por ejemplo “Luis se ha unido” o “Luis ha salido”.
- Si el jugador local es host, se muestra el panel de configuración editable; si no, solo lectura.

### 4.5 Empezar partida

- Botón “Empezar partida” visible solo para el host.
- **Bloqueado obligatoriamente** si hay menos de 2 jugadores conectados y no fantasmas (`connected && !ghost`).
- Motivo visible junto al botón: “Necesitas al menos 2 jugadores conectados para empezar.”
- También se bloquea si:
  - La configuración está pendiente de guardar.
  - Hay una petición `client.startGame` en curso.
  - La conexión está caída o reconectando.
  - La sala no está en `lobby`.
- Al pulsar: deshabilitar, mostrar spinner y texto “Empezando…”, enviar `client.startGame`.
- Errores visibles:
  - `NOT_ENOUGH_PLAYERS`: “Faltan jugadores conectados.”
  - `INVALID_CONFIG`: “La configuración no es válida; revísala.”
  - `NOT_HOST`: “Solo el host puede empezar la partida.”
  - `WRONG_STATE` / `GAME_STARTED`: “La sala ya no está en lobby.”
- Si llega `server.gameStarted`, navegar a `game` inmediatamente y anunciar “Empieza la partida”.
- Si el host sale en lobby:
  - La UI envía `client.leaveRoom` y espera `server.hostChanged`/`server.roomUpdate`.
  - El nuevo host es el jugador conectado con menor `colorIndex`; recibe los controles.
  - Mostrar toast “Ahora eres el host” al nuevo host y “El host ha salido” al resto.
  - Si no queda nadie, la sala se borra y todos vuelven a `home`.
- El invitado ve la misma lista y configuración en solo lectura, con el estado “Esperando al host…”.

### 4.6 Estados de carga y error

- `create` pendiente: formulario deshabilitado y texto “Creando sala…”; skeleton del código: **Fuera de v1**.
- Error de creación: mensaje inline, botón “Reintentar” y “Volver” a `home`.
- `lobby` pendiente de actualización: controles deshabilitados con “Guardando…”.
- Error de red: banner global (no modal) y reintento; no perder la configuración escrita.
- Nunca mostrar datos de una sala anterior si `server.roomCreated`/`roomJoined` no ha llegado.

---

## 5. Pantalla Unirse a partida

### 5.1 Entrada y normalización del código

```html
<form class="code-form" novalidate>
  <label class="field__label" for="room-code">Código de sala</label>
  <div class="code-form__row">
    <input
      id="room-code"
      class="field__input field__input--code"
      type="text"
      inputmode="text"
      autocomplete="off"
      autocapitalize="characters"
      spellcheck="false"
      maxlength="12"
      aria-describedby="room-code-help room-code-error"
      placeholder="AB12CD">
    <button type="button" class="button button--secondary" data-home-action="paste">Pegar</button>
  </div>
  <p id="room-code-help" class="field__help">6 caracteres. No se usan 0, O, 1, I ni L.</p>
  <p id="room-code-error" class="field__error" role="alert" hidden></p>
  <button type="submit" class="button button--primary">Unirse</button>
</form>
```

Normalización:

1. Convertir a mayúsculas.
2. Eliminar espacios, tabuladores y guiones de separación.
3. Recortar a 6 caracteres visibles; si el resultado no mide 6 o no cumple la regex canónica, mostrar `INVALID_CODE` antes de enviar.
4. Regex canónica: `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$`.
5. Mostrar el código normalizado en el input mientras se escribe o al pegar.
6. Botón “Pegar”: leer el portapapeles, normalizar y colocar el resultado; si se deniega el permiso, enfocar el input y mostrar “Pega el código manualmente”.

### 5.2 Errores de unión

| Código recibido | Mensaje UI | Acción |
|---|---|---|
| `INVALID_CODE` | “El código debe tener 6 caracteres válidos.” | Quedarse en `join`, foco en el input. |
| `ROOM_NOT_FOUND` | “No existe ninguna sala con ese código.” | Limpiar selección; permitir corregir. |
| `ROOM_FULL` | “La sala está completa.” | Quedarse; ofrecer otro código. |
| `GAME_STARTED` (UI: `GAME_ALREADY_STARTED`) | “La partida ya ha empezado.” | No ofrecer reintento; volver o probar otro código. |
| `ROOM_EXPIRED` | “La sala ha caducado.” | Volver a `home`. |
| `ALREADY_IN_ROOM` | “Ya estás en una sala.” | Reconectar y rehidratar; no reintentar join. |
| `SESSION_INVALID` | “Tu sesión no es válida. Vuelve a empezar.” | Limpiar sesión de sala y volver a `home`. |
| Timeout de red | “No se pudo comprobar la sala. Reintentar.” | Botón manual; no bucle automático. |

> El protocolo usa `GAME_STARTED`; la UI puede mapearlo internamente al estado de error `GAME_ALREADY_STARTED` para el mensaje. No enviar mensajes nuevos al servidor para traducir errores.

### 5.3 Sala de espera (invitado)

- Al recibir `server.roomJoined`, pasar a `lobby` en modo invitado.
- Mostrar:
  - Código de sala copiable.
  - Lista de jugadores en tiempo real.
  - Configuración en solo lectura.
  - Estado “Esperando a que el host empiece la partida…”.
  - Botón “Salir de la sala” (`client.leaveRoom`) con confirmación.
- Si entra un nuevo jugador, actualizar lista y anunciar.
- Si el host cambia, actualizar badge y, si el jugador local pasa a ser host, habilitar controles.
- Si el host empieza, `server.gameStarted` navega a `game`.
- Si el host sale y no queda host, la UI se apoya en `server.roomUpdate`/`hostChanged`; si la sala se borra, volver a `home` con toast.

### 5.4 Reintento y timeout

- Un único `client.joinRoom` en vuelo; botón deshabilitado y texto “Uniéndose…”.
- Timeout de UI: 10 s. Al expirar:
  - No reenviar automáticamente (evita duplicados y `ALREADY_IN_ROOM`).
  - Mostrar “No se pudo comprobar la sala” con botón “Reintentar”.
  - Reintentar solo tras acción explícita; si hay duda, reconectar y usar `client.hello`.
- Backoff de reconexión general en §12.7.
- No mostrar el código ni el alias en logs de consola.

---

## 6. Pantalla Jugar en un mismo dispositivo (local pass-and-play)

### 6.1 Configuración

- Sin red: no se abre WebSocket ni se envían mensajes `client.*`.
- Valores iniciales: tamaño 8, jugadores 2, paredes 10, spawn `random`, distancia de meta `medium` (o la última elegida y guardada en `quoridor.prefs`).
- Botones “Aleatorizar” y “Restablecer” en la cabecera, junto al título. “Aleatorizar” cambia tamaño, paredes, spawn y distancia de meta, pero conserva el número de jugadores, sus nombres y sus colores. “Restablecer” vuelve a los valores iniciales en local, sin llamar a `client.resetConfig`.
- Los selectores Tablero, Jugadores y Aparición comparten una misma fila en escritorio; en móvil se apilan.
- La fila ancha de Paredes se divide en dos: el selector de paredes a la izquierda y Distancia de meta a la derecha; en móvil se apilan.
- Selector **exacto** de número de jugadores locales: 2–8. No es un máximo; se crean exactamente esos jugadores.
- Tamaño 8–16; paredes 1–20; spawn `random` / `central` / `perimeter`; distancia de meta `short` / `medium` / `long`.
- La distancia elegida se guarda en `quoridor.prefs` (`localGoalDistance`) y se reutiliza al volver a abrir el formulario local.
- Nombres automáticos editables: “Jugador 1”, “Jugador 2”, …; máximo 16 caracteres; sin duplicados normalizados.
- Colores automáticos por `colorIndex` 0..n-1; editables mediante 8 muestras circulares del color real (botones radio), con el nombre del color como tooltip y etiqueta accesible, sin repetir color entre jugadores. Al elegir un color ya usado se intercambian los colores de ambos jugadores.
- Avatar con inicial y color. Si se cambia el nombre, actualizar la inicial.
- Sin resumen de configuración bajo el formulario.
- El botón “Empezar” valida nombres, colores y configuración; luego llama a `src/core` para crear la partida local.

### 6.2 Flujo pass-and-play

Estados internos:

1. `setup`: configuración y jugadores.
2. `playing`: tablero visible y acciones del jugador del turno; el jugador activo se indica con `isTurn`.
3. `result`: estado local dentro de `game`; tablero bloqueado y panel lateral con el resumen.

Reglas de flujo:

- Al iniciar la partida y **cada vez que cambia el turno**, renderizar el tablero de inmediato con el jugador activo, mover el foco al tablero y anunciar “Turno de `<nombre>`. Elige movimiento o pared.” de forma no insistente.
- No mostrar pantallas de confirmación ni ocultar el tablero entre jugadores: la capa opaca y el botón “Continuar” se eliminan.
- Al terminar una acción válida, pasar directamente al turno siguiente; el temporizador local se reinicia para cada turno.
- El temporizador agotado ejecuta `engine.autoMove(turnPlayerId)` y continúa con el mismo flujo inmediato.
- Salir desde los controles de la partida mantiene la confirmación “¿Seguro que quieres salir de la partida? Esta acción no se puede deshacer.” y vuelve a `setup`.

### 6.3 Uso del motor local y renderizador

- La UI importa `src/core`, crea la partida local y aplica las acciones exclusivamente a través del motor.
- No duplicar reglas en la UI: para movimientos y paredes legales se usan las funciones del core.
- La UI mantiene un snapshot local equivalente al público; el renderizador es el **mismo** componente que en online.
- No hay `server.tick`, `server.gameState` ni reconexión.
- Temporizador local de 30 segundos (o 15 s si el jugador del turno no tiene paredes o no queda ninguna colocación posible):
  - Se reinicia al comenzar cada turno y no se pausa.
  - Al agotarse ejecuta `engine.autoMove(turnPlayerId)`; no expulsa a nadie.
- Al terminar, el panel de resultado permanece en `game` con ganador, motivo “meta”, clasificación por movimientos restantes hasta la meta y resumen de paredes; “Revancha” reinicia la misma configuración y “Salir al menú” vuelve a `home`.
- Los toasts locales usan el mismo componente, sin `aria-live` agresivo.
- La pantalla debe ser operable solo con teclado y con lector de pantalla.

---

## 7. Pantalla de partida

### 7.1 Layout general

CSS Grid de una fila y dos columnas:

- `main`: tablero centrado y botón flotante “Jugadores” en tablet/móvil.
- `aside`: panel lateral derecho con sala/código, conexión, tiempo, jugadores y acciones.
- No hay cabecera ni pie de partida: el tablero usa toda la altura disponible.

```css
.game-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--panel-width);
  grid-template-rows: minmax(0, 1fr);
  grid-template-areas: "main aside";
  gap: var(--space-3);
  block-size: calc(100dvh - var(--site-header-height) - 2 * var(--space-2));
  min-block-size: 480px;
}

.game-main   { grid-area: main; position: relative; min-inline-size: 0; min-block-size: 0; }
.game-aside  { grid-area: aside; min-block-size: 0; overflow-y: auto; overscroll-behavior: contain; }
.players-fab { position: absolute; inset-block-start: var(--space-2); inset-inline-end: var(--space-2); display: none; }
```

```html
<div class="game-layout">
  <main class="game-main" aria-label="Tablero de juego">
    <button id="game-howto" class="icon-button game-help-fab" type="button" aria-label="Cómo jugar">?</button>
    <button id="players-drawer-toggle" class="players-fab" type="button" aria-controls="game-aside" aria-expanded="false">Jugadores</button>
    <div class="board-frame">
      <div class="board" role="group" aria-label="Tablero de 9 por 9" data-size="9">...</div>
    </div>
  </main>

  <aside class="game-aside" aria-labelledby="players-panel-title">
    <div class="game-aside__room">
      <span class="game-aside__label">Sala</span>
      <strong id="game-room-code" class="room-code">AB12CD</strong>
      <button id="game-copy-code" type="button">Copiar</button>
    </div>
    <p id="game-status" class="game-aside__status" aria-live="polite">
      <span id="game-connection-dot" class="connection-dot" aria-hidden="true"></span>
      <span id="game-status-text">En línea</span>
    </p>
    <section class="timer" id="game-timer">...</section>
    <div class="game-aside__header">
      <h2 id="players-panel-title">Jugadores</h2>
      <button id="close-aside" class="icon-button" type="button" aria-label="Cerrar panel de jugadores">×</button>
    </div>
    <div id="game-players" class="player-cards">...</div>
    <button id="leave-game" class="button button--danger">Salir de la partida</button>
  </aside>
</div>
```

- En desktop, el tablero debe caber sin scroll vertical en 1366 × 768; el `aside` puede tener scroll interno.
- En tablet/móvil, el `aside` es un drawer y el botón flotante “Jugadores” lo abre y cierra.
- El texto “En curso”, “Turno N” y el nombre del jugador en turno no aparecen en la pantalla de partida; el turno se identifica en la tarjeta activa.
- El estado de conexión se muestra con icono + texto (no solo color): “En línea”, “Conectando”, “Reconectando…”, “Sin conexión” o “Partida local”.

### 7.2 Panel lateral de partida

Contenido, en orden:

1. Sala: etiqueta “Sala”, código de 6 caracteres o `LOCAL` en partida local y botón “Copiar” (oculto en local).
2. Estado de conexión con icono y texto; nunca “En curso”, “Turno N” ni nombre del jugador.
3. Tiempo restante con barra + número.
4. Título “Jugadores” y, en móvil/tablet, botón `×` para cerrar el drawer. El botón `?` de “Cómo jugar” queda en la esquina superior izquierda del tablero.
5. Lista de tarjetas de jugador ordenadas por `colorIndex`.
6. Botón “Salir de la partida” al final, separado visualmente.

Cada tarjeta incluye:

- Avatar circular con color del jugador e inicial.
- Nombre (truncado a una línea) y badges “Host”, “Tú”.
- Paredes restantes con número (`wallsLeft`).
- Indicador de turno activo:
  - Barra/borde izquierdo del color del jugador.
  - Texto “Turno” visible, no solo color.
  - `aria-current="true"` en la tarjeta del jugador activo.
- En la tarjeta propia, línea adicional con `Meta: lado superior` (o el lado/celda correspondiente).
- Estado fantasma/desconectado:
  - Tarjeta atenuada y con patrón diagonal.
  - Badge “Fantasma” y texto “Desconectado”.

Interacción:

- Las tarjetas no son botones; si se añade inspección, usar un botón interno con `aria-expanded` y no anidar controles.
- El hover no debe mover el layout: usar `background-color`, `border-color` y `box-shadow`.
- La lista debe ser navegable con Tab solo si contiene acciones; si no, es contenido estático.

Botón “Salir de la partida”:

- Estilo destructivo secundario (borde/rojo), no primario.
- Abre confirmación destructiva: “¿Salir de la partida? Pasarás a fantasma y se omitirán tus turnos.”
- Confirmar envía `client.leaveGame`; cancelar devuelve el foco al botón.
- Tras confirmar, pasar a modo espectador/fantasma; no volver a `home` mientras la partida siga.
- Si el jugador ya es fantasma, el botón se sustituye por el estado “Estás fuera de la partida” y no se ofrece otra acción de salida.

### 7.3 Cómo jugar y preferencias

- El botón icono `?` en la esquina superior izquierda del tablero abre el mismo modal de “Cómo jugar” con `aria-label="Cómo jugar"`; el cierre devuelve el foco al icono.
- El modo oscuro se elige en la cabecera con los iconos de sol y luna, disponibles en cualquier pantalla; el tema se aplica a todo el documento, incluidas las partidas, y se guarda en `localStorage` junto al resto de preferencias.
- No hay controles de “Patrones de color”, “Alto contraste”, “Modo oscuro” ni “Pantalla completa” en la pantalla de partida.
- Las preferencias guardadas en `localStorage` se siguen aplicando al tablero, pero no se anuncian ni se pueden cambiar desde la partida.
- El tiempo debe ser legible a distancia: número ≥ 24 px en desktop, ≥ 20 px en móvil.

### 7.4 Tablero

#### 7.4.1 Pistas y coordenadas

- Tablero cuadrado de `size × size` celdas, `8 ≤ size ≤ 16`.
- CSS Grid de `size * 2 + 1` pistas por eje, con canal de pared al inicio y al final; esta es la estructura real de `board.js`.
  - Pistas pares en base 1 (2, 4, 6, …): celdas. La celda `(x, y)` usa `grid-column: 2x + 2` y `grid-row: 2y + 2`.
  - Pistas impares (1, 3, 5, …): canales de pared. El ancla `(x, y)` usa `grid-column: 2x + 3` y `grid-row: 2y + 3`.
- Origen `(0,0)` arriba a la izquierda; `x` = columna, `y` = fila.
- Celdas cuadradas con `aspect-ratio: 1`, bordes redondeados y separación visual (gap) de `--board-gap`.
- Para no romper el cálculo de pistas, el gap se implementa con `inset` en la cara de la celda, no con la propiedad `gap` del grid. El resultado visual es un gap uniforme.
- El tablero se construye una sola vez por partida/tamaño; ver §13 y la plantilla de §7.4.4.

#### 7.4.2 DOM mínimo de celda

```html
<button
  type="button"
  class="board__cell"
  tabindex="-1"
  style="grid-column: 4; grid-row: 6"
  data-x="1" data-y="2"
  aria-label="B3, libre">
  <span class="board__cell-face" aria-hidden="true"></span>
  <span class="board__goal-flag" aria-hidden="true">⚑</span>
  <span class="board__move-dot" aria-hidden="true"></span>
</button>
```

- La ficha se inserta dentro de la celda como `.board__piece`, con `--player-color: var(--color-player-N)`; la celda objetivo recibe `.is-goal` y el mismo `--player-color`, y la propia recibe además `.is-my-goal`.
- La celda es un botón nativo dentro de un contenedor `role="group"`; mantiene foco y activación por teclado.
- `tabindex="-1"` en todas salvo la celda activa, que usa `tabindex="0"` (roving tabindex).
- No usar `role="grid"` con celdas planas sin `role="row"`: si se desea semántica de grid, envolver cada fila en un `role="row"` y cada celda en `role="gridcell"` sin romper el CSS Grid. La opción recomendada es `role="group"` + botones etiquetados.
- `aria-label` incluye coordenada, ocupante y estado: “C4, ficha de Ana”, “C5, meta de Luis”, “D4, libre”.
- La ficha es `aria-hidden` porque el nombre accesible de la celda ya lo describe.
- `data-x`/`data-y` son numéricos validados; nunca se interpolan como HTML.

#### 7.4.3 Objetivos, fichas, spawns y fantasmas

- **Objetivo/meta:** la celda completa se tiñe con el 22 % del color del jugador, sin márgenes exteriores. En la meta propia siempre aparece un icono de bandera en el color de su ficha. Al apuntar o enfocar una celda ocupada, `board.js` muestra también la bandera en la meta de esa ficha, tanto si es el turno del jugador como si no; al salir, se oculta de nuevo salvo en la meta propia. Cuando es el turno del dueño de esa meta, la celda recupera el margen normal, resalta el borde con el color del jugador (sin anillo blanco) y aplica una animación sutil.
- **Ficha:** disco del color del jugador, sin texto ni sombra, tamaño ~70 % de la celda.
- **Spawn:** no se muestra ninguna marca visible durante la partida.
- **Fantasma:** opacidad 0.45, patrón diagonal, borde discontinuo, filtro de saturación reducido y badge “Fantasma” en el panel. La celda sigue siendo transitable; el `aria-label` indica “fantasma, celda transitable”.
- **Turno activo:** la ficha pulsa con una escala en `transform` (1 → 1.12 → 1, 1.6 s, infinito), sin halo ni anillo sobre la propia ficha; la meta propia resalta con el color de su dueño. Con `prefers-reduced-motion` no pulsa.
- No usar el color como único identificador: nombre en panel, avatares con inicial y patrones opcionales.

#### 7.4.4 CSS Grid del tablero

```html
<div
  class="board"
  role="group"
  aria-label="Tablero de 9 por 9"
  data-size="9"
  style="--board-size: 9; --grid-template: var(--wall-thickness) repeat(8, 1fr var(--wall-thickness)) 1fr var(--wall-thickness)">
  ...
</div>
```

```css
.board {
  display: grid;
  grid-template-columns: var(--grid-template);
  grid-template-rows: var(--grid-template);
  inline-size: max-content;
  block-size: max-content;
  background: var(--color-board);
  border-radius: var(--radius-lg);
  padding: 0;
  touch-action: manipulation;
}

.board__cell {
  aspect-ratio: 1;
  min-inline-size: 0;
  min-block-size: 0;
  border: 0;
  padding: 0;
  background: transparent;
  position: relative;
  display: grid;
  place-items: center;
}

.board__cell-face {
  position: absolute;
  inset: calc(var(--board-gap) / 2);
  border-radius: var(--radius-sm);
  background: var(--color-cell);
  box-shadow: inset 0 0 0 1px var(--color-cell-border);
}

.board__piece {
  inline-size: 70%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: var(--player-color, var(--color-accent));
  color: #fff;
  display: grid;
  place-items: center;
  font-weight: 700;
  position: relative;
  z-index: var(--z-piece);
}
```

> `board.js` genera la plantilla en `gridTemplate(size)`: `var(--wall-thickness) repeat(size - 1, 1fr var(--wall-thickness)) 1fr var(--wall-thickness)`. Son `2 * size + 1` pistas: `size + 1` canales de pared y `size` celdas `1fr`. El renderer la asigna directamente a `style.gridTemplateColumns` y `style.gridTemplateRows`; `--grid-template` en el ejemplo es solo notación. No hardcodear 8 salvo en el ejemplo de 9 × 9.

Posicionamiento exacto de paredes (coordenadas 1-based de CSS Grid, según `board.js`):

- Ancla `(x, y)`, con `0 ≤ x,y ≤ size-2`: `grid-row: 2y+3; grid-column: 2x+3;`.
- Pared **H** colocada: `grid-row: 2y+3; grid-column: 2x+2 / span 3;` (canal horizontal entre las filas `y` e `y+1`, a lo largo de las columnas `x` y `x+1`).
- Pared **V** colocada: `grid-column: 2x+3; grid-row: 2y+2 / span 3;` (canal vertical entre las columnas `x` y `x+1`, a lo largo de las filas `y` e `y+1`).
- El botón `.board__anchor`, el preview `.board__wall-preview` y las pistas legales `.board__wall-hint` usan esas mismas coordenadas; el preview se extiende una celda a cada lado según la orientación.
- Una H y una V pueden compartir ancla y cruzarse; solo se consideran solapadas si coinciden orientación y ancla.

### 7.5 Puntos de movimiento legales

- Se muestran **solo** si:
  - La partida está `playing`.
  - El jugador local es el jugador del turno (`turnPlayerId === playerId`).
  - El jugador local está activo (`connected && !ghost`).
  - No hay reconexión, overlay bloqueante ni acción pendiente.
- La lista de destinos se obtiene de `src/core` a partir del último snapshot autoritativo. La UI no calcula adyacencia, herencia de movimientos ni bloqueos.
- Representación:
  - Punto centrado de 28–32 % del tamaño de la celda, color del jugador en turno.
  - Hover: halo/anillo; foco: anillo de foco visible; click: envía `client.move`.
  - `board.js` marca la celda apuntada con `.is-hovered`; el cursor sobre una celda gana siempre sobre la pared y oculta pista, preview y ancla, para que solo se vea la acción que se ejecutará.
  - La celda destino recibe `data-legal="true"` y `aria-label` “Movimiento legal a D4”.
  - La ficha actual no muestra punto.
- Teclado:
  - El tablero entra en modo movimiento por defecto al recibir el turno.
  - Flechas mueven el foco entre celdas; `Enter`/`Espacio` envía el movimiento si la celda enfocada es legal.
  - Si la celda no es legal, anunciar “Movimiento no permitido” sin enviar nada.
  - `Escape` cancela la selección de pared y vuelve al modo movimiento.
- Al enviar un movimiento:
  - Deshabilitar nuevas acciones de juego hasta `server.gameState` o error/timeout.
  - Mantener los puntos visibles con opacidad reducida y `aria-busy="true"` hasta recibir el estado.
  - No mover la ficha de forma optimista; el servidor es la autoridad.
- Si no hay movimientos legales, mostrar un texto discreto “Sin movimientos legales” y mantener las paredes disponibles; no inventar un pase.
- Anuncio de turno: “Tu turno. `<n>` movimientos legales.” una vez por turno, no en cada render.

### 7.6 Paredes

#### 7.6.1 Anclas e interacción

- Anclas válidas: `x` e `y` de 0 a `size - 2`.
- Cada ancla es una intersección entre celdas; puede alojar una pared H, V o ambas cruzadas.
- Se renderiza un botón de ancla por intersección para teclado; las anclas legales reciben `data-legal="true"` y un único `tabIndex` móvil (roving).
- El ratón **no necesita modo ni atajo** (escritorio):
  - Las paredes legales no se pintan en reposo: `board.js` mantiene una pista invisible por pared legal (`.board__wall-hint`, `pointer-events: none`) solo para calcular la más cercana al puntero.
  - Si el cursor está sobre una celda, gana la celda: se ocultan preview y ancla, y el click mueve la ficha si el destino es legal; en esa zona nunca se coloca una pared.
  - Solo al estar en un canal (fuera de las celdas) se muestra el preview de la pared legal más cercana con el color del jugador.
  - Un click en el canal dentro del radio de esa pista coloca la pared inmediatamente.
  - Si H y V se solapan, gana la pista cuyo centro esté más cerca del cursor.
  - El radio de captura `--wall-hit-radius` (3 px en escritorio, 5 px en móvil) se aplica solo a lo largo del canal; no entra en las filas ni columnas de celdas. El `::after` del ancla es solo visual (`pointer-events: none`) y usa el mismo radio sin ampliar `--wall-thickness`.
- En móvil, la pantalla de partida muestra dos botones inferiores sin texto: pared horizontal y pared vertical (`#wall-mode-horizontal`, `#wall-mode-vertical`).
  - No se pinta ninguna pista en reposo: el preview aparece solo al tocar o arrastrar sobre un canal de la orientación activa.
  - Al pulsar un botón se activa ese tipo de pared (`aria-pressed="true"`) y se habilitan sus canales; el otro tipo deja de ser colocable.
  - Fallar o pulsar fuera de una zona válida no desactiva el selector.
  - El selector solo se desactiva al pulsar el otro tipo de pared o al pulsar una casilla de movimiento legal; en ese caso se mueve y se limpia el modo.
  - El modo activo se conserva entre renders y turnos hasta que el usuario lo cambie o mueva la ficha. Al terminar la partida se reinicia.
  - Con el modo activo se usa `--wall-touch-radius` (12 px en móvil) para ampliar la captura alrededor de la pista; las casillas de movimiento legal siempre tienen prioridad y nunca colocan pared.
  - Los botones miden `--wall-mode-size` (56 px en móvil) y el icono de pared usa el color de ficha del usuario (`--player-color`).
- Teclado:
  - `H` por defecto; `R` alterna la orientación del ancla enfocada y se anuncia.
  - Flechas navegan entre anclas legales de la orientación actual; `Enter`/`Espacio` coloca; `Escape` oculta el preview.
- Los botones H/V solo existen en móvil (< 768 px); en escritorio se mantiene la interacción libre sin selector.
- No mostrar previews de paredes ilegales, sin paredes restantes, fuera de turno o durante reconexión.
- Contador de paredes restantes visible en la tarjeta del jugador y en el panel lateral; no descontar hasta `server.gameState`.
- Al colocar:
  - Enviar `client.placeWall` con `{ orientation, x, y }`.
  - Deshabilitar acciones de juego hasta respuesta.
  - Mostrar animación breve de colocación solo si no hay `prefers-reduced-motion`.
- Si el servidor rechaza (`INVALID_WALL`, `PATH_BLOCKED`, `NO_WALLS_LEFT`, `NOT_YOUR_TURN`, `PLAYER_GHOST`):
  - Quitar el preview/pending.
  - Mantener el estado autoritativo anterior.
  - Mostrar toast de aviso/error y volver a calcular anclas legales con `src/core` sobre el último snapshot.

#### 7.6.2 Representación

- **Preview:** usa `--wall-color` con el color del jugador que va a colocar (fallback `--color-wall-preview`), opacidad 0.85, sin sombra fuerte; H ocupa el canal horizontal y V el vertical. La longitud visual abarca dos celdas.
- **Pared colocada:** usa `--wall-color` derivado de `walls[H|V][].playerId` → `players[].colorIndex` (fallback `--color-wall`), con el mismo relieve, extremos redondeados y `z-index: var(--z-wall)`.
- **Atribución:** el color identifica al autor, pero no es el único indicador: la tarjeta de cada jugador y su ficha usan el mismo color y las paredes conservan su `aria-label`.
- **Animación:** caída al sitio de ~300 ms con un giro 3D sutil y rebote (H cae sobre su borde superior, V sobre el izquierdo); en `prefers-reduced-motion`, aparición inmediata.
- **Relación con celdas:** las paredes no deben tapar fichas ni puntos de movimiento; las fichas tienen `z-index` superior.
- **Accesibilidad:** `aria-label` “Pared horizontal entre C4 y C5” / “Pared vertical entre D4 y E4”; las paredes colocadas son contenido estático, no botones.
- **Responsive:** en pantallas estrechas el canal de pared se reduce a `clamp(4px, 1.1vmin, 7px)` y `--board-gap` a 2 px para ganar tamaño de celda; no se pinta ninguna pista en reposo y los botones H/V inferiores fijan qué orientación se puede colocar. Los botones miden 56 px y usan el color de ficha del usuario. El área táctil se amplía con `--wall-touch-radius` sin tapar las casillas de movimiento, y el tablero se ajusta al ancho del contenedor sin scroll lateral.

### 7.7 Temporizador dinámico (30 s / 15 s)

- El servidor es la autoridad. La UI solo muestra `remainingSeconds` de `server.gameState`/`server.tick`.
- Sincronización:
  - En cada `server.tick`, guardar `remainingSeconds` y el instante local de recepción.
  - Suavizar la cuenta atrás con `requestAnimationFrame` y `performance.now()`; no usar `setInterval` para animar.
  - Si la diferencia entre la estimación local y un tick nuevo supera 0.75 s, o cambia `turnSeconds`, hacer snap al valor del servidor.
  - En local, el auto-move lo decide `main.js` con su propio deadline; el temporizador visual usa RAF y no anuncia “Esperando al servidor”.
  - Al volver de una pestaña oculta, descartar la estimación local y esperar el siguiente tick/estado.
- Visual:
  - Aro o barra en la tarjeta activa + número entero de segundos.
  - Barra en el panel lateral con `transform: scaleX(remaining / duration)` y `transform-origin: left`, donde `duration` es `turnSeconds` (30 o 15).
  - Últimos 5 s: color `--color-danger`, texto “Quedan `<n>` segundos”; sin pulsos si `prefers-reduced-motion`.
- Accesibilidad:
  - Contenedor con `role="timer"` y texto actualizado; o `role="progressbar"` con `aria-valuemin="0"`, `aria-valuemax` igual a `turnSeconds` (30 o 15), `aria-valuenow` y `aria-valuetext`.
  - Anunciar solo a 10 s, 5 s y 0 s mediante `aria-live="polite"`; no cada segundo.
  - El número no debe depender solo del color.
- Si llega a 0 localmente:
  - No enviar ninguna acción ni declarar timeout.
  - Mostrar “Esperando al servidor…”, deshabilitar acciones y esperar `server.gameState`/`server.tick`.
- El temporizador no se reinicia por acciones locales no confirmadas; solo cambia con el estado del servidor.
- El límite base es 30 s; baja a 15 s cuando el jugador del turno no tiene paredes o no queda ninguna colocación válida en el tablero. No mostrar controles para cambiarlo.

### 7.8 Toasts

- Región fija en la esquina superior derecha (desktop) o superior centrada (móvil), con `aria-live`:
  - `polite` para `info` y `success`.
  - `assertive` para `warning` y `error`.
- Cada toast:
  - Icono + color + texto; nunca solo color.
  - Botón “Cerrar” accesible.
  - Pausa del temporizador al hover/focus.
- Cola:
  - Máximo 3 visibles.
  - Los demás esperan en FIFO.
  - Deduplicar el mismo `code`/mensaje dentro de 2 s.
  - No apilar errores idénticos de red.
- Duraciones:
  - `success`: 3 s.
  - `info`: 4 s.
  - `warning`: 6 s.
  - `error`: 8 s o persistente hasta cierre si requiere acción.
- No usar toasts para información crítica que deba permanecer (por ejemplo, “Tu turno”): eso va en el panel lateral.
- Ejemplos:

| Nivel | Ejemplo | Origen |
|---|---|---|
| `info` | “Luis se ha reconectado.” | `server.playerReconnected`. |
| `info` | “Turno omitido por timeout.” | `server.toast` `TURN_TIMEOUT`. |
| `warning` | “Acción inválida. Si vuelve a ocurrir, pasarás a fantasma.” | `server.actionRejected` con `warning:true`. |
| `warning` | “Te has quedado en la misma casilla. Debes moverte.” | `CAMPING_MUST_MOVE`. |
| `warning` | “Luis se ha desconectado; jugará como fantasma.” | `server.playerDisconnected` o `server.toast`. |
| `error` | “No se pudo colocar la pared: dejaría a un jugador sin camino.” | `PATH_BLOCKED`. |
| `error` | “Se ha perdido la conexión. Reintentando…” | Error de WebSocket. |
| `success` | “Código copiado.” | Acción local. |
| `success` | “Te has reconectado.” | `welcome resumed:true` tras reconexión. |

### 7.9 Estados de espera, desconexión, reconexión y fantasmas

| Estado | Señal visual | Comportamiento |
|---|---|---|
| Esperando inicio | Overlay “Preparando la partida…” con spinner. | Bloquear tablero; no enviar acciones. |
| Reconectando | Banner superior persistente “Reconectando…” + overlay semitransparente. | Mantener tablero visible pero `inert`; deshabilitar acciones; backoff §12.7. |
| Sin conexión | Banner “Sin conexión. Reintentando en `<n>` s”. | No acciones; no spamear toasts; reintentar al volver `online`. |
| Otro jugador desconectado | Tarjeta con badge “Fantasma” + toast informativo. | La partida continúa; no bloquear. |
| Yo fantasma por `leaveGame` | Overlay “Estás fuera de la partida” / “Modo espectador”. | Observar; no acciones; esperar fin o reconexión permitida. |
| Yo fantasma por AFK/desconexión | Igual que el anterior + motivo. | Si el socket se cerró, intentar reconectar; si `leaveGame`, no reconectar automáticamente. |
| Turno de otro | Panel lateral “Turno de `<nombre>`”; sin puntos legales. | Deshabilitar movimiento/pared; timer activo en su tarjeta. |
| Fin de partida | «Partida finalizada» centrado y semitransparente sobre el tablero; el lateral de `game` pasa a resultado y el tablero se bloquea. | Cancelar animaciones y timers locales. |

Reconexión:

- Mostrar overlay no destructivo; conservar el tablero y el último estado.
- Al reconectar con `welcome resumed:true`:
  - Reemplazar el snapshot por el completo recibido.
  - Cerrar overlay, mostrar toast “Te has reconectado” y restaurar foco en el tablero o en el último control.
- Si `resumed:false` o la sala ya no existe:
  - Cerrar overlay, limpiar estado de sala y volver a `home` con toast “La partida ya no está disponible”.
- Si el jugador estaba en su turno y el servidor ya lo omitió, aceptar el nuevo turno recibido; no reclamar el anterior.

---

## 8. Resultado al final de partida (dentro de `game`)

### 8.1 Contenido

Al recibir `server.gameOver` o al terminar una partida local, `app.screen` sigue siendo `game`. Se oculta `#game-live-panel` y `#game-over-panel` pasa a ocupar `#game-aside`. `#game-message` muestra «Partida finalizada» centrado sobre el tablero, con tipografía grande y semitransparente, sin interceptar punteros. El tablero conserva el último snapshot, queda sin celdas enfocables ni preview y rechaza clics, movimientos con teclado y colocación de paredes; `canAct` y `pending` se fuerzan a `false`. El código de sala sigue visible y se puede copiar.

- **Ganador:** avatar con color del jugador, inicial y nombre en `.winner-card`.
- **Motivo:**
  - “Meta alcanzada” si el ganador llegó a su celda meta.
  - “Último jugador activo” si el resto son fantasmas.
  - “Partida abandonada” si el servidor cierra por ausencia total.
  - Mostrar el texto del servidor si no encaja en estos casos, sin interpretar reglas en la UI.
  - Se añade el número total de turnos (`turnNumber`).
- **Resumen:** tabla semántica con avatar/nombre de cada jugador (badge “Tú” en la fila propia), movimientos restantes hasta la meta (`distanceToGoal`, sin contar fichas ni saltos) y paredes restantes. Las filas se ordenan de menor a mayor distancia para mostrar quién estaba más cerca; la fila ganadora se marca con texto/negrita además de color.
- **Acciones:**
  - **Revancha** (primario): envía `client.rematch`; al pulsar, deshabilitar y mostrar “Esperando revancha…”.
  - **Salir al menú** (secundario): en online envía `client.leaveRoom` y va a `home`; en local limpia la partida y también va a `home`.
- **Estado de espera de rematch:** no permitir doble envío; al recibir `server.rematchLobby`, navegar a `lobby` con el nuevo snapshot.
- **Si el host sale:** `server.hostChanged` actualiza el badge “Host”; “Revancha” sigue disponible para cualquier jugador conectado según `docs/network.md`.
- **Reconexión:** `server.gameState` con `status: 'finished'` reconstruye el panel desde el snapshot sin limpiar `app.gameOver`; `server.welcome` con `resumed:true` rehidrata `game`, también cuando el estado es `finished`.
- **Local:** “Revancha” reinicia la misma configuración; no hay `client.rematch` ni sala.
- **Tablet/móvil:** el drawer del lateral se abre automáticamente, `#players-panel-title` y `#players-drawer-toggle` muestran “Resultado”, y `#close-aside` permite cerrarlo.
- **Clasificación con scroll:** `#game-aside.is-finished` mantiene `overflow: hidden`; `.summary-table-wrap` ocupa el espacio restante y tiene scroll vertical interno con cabecera fija, sin scroll horizontal. La tabla usa `table-layout: fixed` y columnas proporcionadas. El panel lateral se ensancha a `--panel-width: 360px` (drawer móvil hasta 400px). En alturas reducidas se compactan espacios y tipografía, y se oculta el estado de conexión por debajo de 560 px.

### 8.2 Accesibilidad y foco

- Al entrar por primera vez, enfocar `#gameover-title` (`tabindex="-1"`) dentro del panel ya visible.
- Anunciar “Gana `<nombre>` por `<motivo>` en el turno `<n>`” mediante `ui.announce(..., true)` (región `aria-live="assertive"` global, sin duplicar una región oculta).
- La tabla de resumen es semántica y no depende solo del color.
- No hay confeti en v1; cualquier animación decorativa sería `aria-hidden` y respetaría `prefers-reduced-motion`.
- El foco no vuelve al tablero bloqueado; al salir o empezar la revancha se restablece el panel en vivo.

---

## 9. Modales y componentes reutilizables

### 9.1 Convenciones BEM y ARIA

- Bloques: `modal`, `dialog`, `toast`, `tooltip`, `avatar`, `badge`, `timebar`, `wall-picker`, `player-card`, `board`, `button`, `field`.
- Elementos: `block__element`.
- Modificadores: `block--modifier` o `block__element--modifier`.
- Estados: `is-open`, `is-active`, `is-disabled`, `is-pending`, `is-urgent`, `is-ghost`.
- No usar selectores dependientes de la estructura del servidor; usar `data-*` estables.
- Atributos ARIA mínimos por componente; no añadir roles que dupliquen semántica nativa.

### 9.2 Componentes

Los componentes marcados como **Fuera de v1** no tienen marcado en `public/index.html`; se conservan como guía y no bloquean la implementación. El HTML aporta `#toast-region`, `#modal-root` y `#overlay-root`, además de los controles reales `#wall-toggle` y `#wall-rotate`.

| Componente | DOM mínimo | Clases | ARIA / comportamiento |
|---|---|---|---|
| Modal base (**Fuera de v1**) | backdrop + panel + header + body + actions | `.modal`, `.modal__backdrop`, `.modal__panel`, `.modal__header`, `.modal__body`, `.modal__actions` | `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, `aria-describedby`; foco atrapado; Escape/click fuera; restaurar foco. |
| Confirmación destructiva (**Fuera de v1**) | título, texto, botón cancelar, botón destructivo | `.confirm`, `.confirm__title`, `.confirm__actions` | Foco inicial en “Cancelar”; `aria-describedby`; el botón destructivo no recibe foco inicial; Enter no confirma por accidente. |
| “Cómo jugar” | desplegable con secciones | `.howto`, `.howto__section` | `aria-expanded`/`aria-controls` en el disparador; variante modal con foco atrapado: **Fuera de v1**. |
| Selector de pared (**Fuera de v1**) | segmento H/V, preview, contador, colocar/cancelar | `.wall-picker`, `.wall-picker__orientation`, `.wall-picker__preview` | `role="group"`, `aria-label="Colocar pared"`; botones con `aria-pressed`; `R` rota; móvil en bottom sheet. En v1 se usan `#wall-toggle`, `#wall-rotate` y `.board__anchor`. |
| Toast | icono, mensaje, cierre | `.toast`, `.toast--info`, `.toast--warning`, `.toast--error`, `.toast--success` | `role="status"` (info/success) o `role="alert"` (warning/error); `aria-live` en la región; cierre accesible. |
| Tooltip (**Fuera de v1**) | texto no interactivo | `.tooltip` | `role="tooltip"`, `aria-describedby`; hover/focus; Escape; no es la única fuente de información; en táctil, alternativa visible. |
| Avatar | inicial + color | `.avatar`, `.avatar--ghost` | Texto alternativo si no hay nombre adyacente; `aria-hidden="true"` si el nombre ya está en el mismo contenedor accesible. |
| Badge | texto e icono | `.badge`, `.badge--host`, `.badge--self`, `.badge--ghost` | Texto siempre visible; no solo color; `aria-label` si abrevia. |
| Barra de tiempo | pista + relleno + número | `.timebar`, `.timebar__fill`, `.timebar__value` | `role="progressbar"` o `role="timer"`; `aria-valuemin/max/now/text`; urgente con texto además de color. |
| Tarjeta de jugador | avatar, nombre, badges, paredes, tiempo | `.player-card` | `aria-current="true"` si es el turno; etiqueta completa; no anidar botones. |
| Botón | icono opcional + texto | `.button`, `.button--primary`, `.button--secondary`, `.button--ghost`, `.button--danger` | Altura ≥ 44 px; `aria-pressed` para toggles; `aria-busy` durante pending; `disabled` real. |
| Campo | label + input + help + error | `.field`, `.field__label`, `.field__input`, `.field__help`, `.field__error` | `for`/`id`, `aria-invalid`, `aria-describedby`, error inline. |

### 9.3 Modal base: DOM ilustrativo (Fuera de v1)

```html
<div class="modal is-open" role="dialog" aria-modal="true"
     aria-labelledby="modal-title" aria-describedby="modal-desc">
  <div class="modal__backdrop" data-close="true"></div>
  <div class="modal__panel">
    <header class="modal__header">
      <h2 id="modal-title" class="modal__title">Salir de la partida</h2>
      <button class="icon-button" data-close="true" aria-label="Cerrar">×</button>
    </header>
    <div class="modal__body">
      <p id="modal-desc">Pasarás a fantasma y se omitirán tus turnos.</p>
    </div>
    <footer class="modal__actions">
      <button class="button button--secondary" data-close="true">Cancelar</button>
      <button class="button button--danger">Salir de la partida</button>
    </footer>
  </div>
</div>
```

Reglas:

- El backdrop no debe ser un botón con texto; usar `data-close` y capturar clic.
- No cerrar modales críticos con click fuera si la acción es destructiva; en ese caso, exigir “Cancelar” o Escape.
- Deshabilitar scroll del fondo y aplicar `inert` a la pantalla subyacente.
- Al cerrar, restaurar foco al disparador; si ya no existe, al `main` o al `h1`.
- El modal de “Cómo jugar” puede tener scroll interno; el foco no debe escapar.
- En móvil, el panel ocupa el ancho disponible menos 24 px y puede ocupar el alto completo con `max-block-size: 90dvh`.

---

## 10. Diseño visual y tokens

### 10.1 Paleta de jugadores

Esta es la paleta canónica y única: `PLAYER_COLORS` y `PLAYER_COLOR_NAMES` en `public/js/state.js`, expuesta en CSS como `--color-player-0` a `--color-player-7` y aplicada por `colorVar(colorIndex)`; `colorHex(colorIndex)` devuelve el HEX. El selector local muestra cada color como una muestra circular con `--swatch-color: colorVar(colorIndex)` y usa el nombre solo como tooltip y etiqueta accesible. No se acepta un color arbitrario del servidor ni HEX alternativos. Los colores están definidos por el CSS y son distinguibles entre sí (distancia Lab ≥ 20 en el test de paleta); la UI usa texto blanco/contraste alto en avatares y badges según el componente.

| Índice | Variable CSS | Nombre | HEX | Texto | Contraste con blanco | Uso |
|---|---:|---|---|---|---:|---|
| 0 | `--color-player-0` | Rojo | `#990303` | `#FFFFFF` | 9.1:1 | Ficha, avatar, meta, borde de turno. |
| 1 | `--color-player-1` | Azul claro | `#3B9FD4` | `#FFFFFF` | 3.0:1 | Ficha, avatar, meta, borde de turno. |
| 2 | `--color-player-2` | Azul oscuro | `#1E3A8A` | `#FFFFFF` | 10.4:1 | Ficha, avatar, meta, borde de turno. |
| 3 | `--color-player-3` | Rosa | `#D93579` | `#FFFFFF` | 4.4:1 | Ficha, avatar, meta, borde de turno. |
| 4 | `--color-player-4` | Naranja | `#EA7617` | `#FFFFFF` | 3.0:1 | Ficha, avatar, meta, borde de turno. |
| 5 | `--color-player-5` | Amarillo | `#C9D128` | `#FFFFFF` | 1.7:1 | Ficha, avatar, meta, borde de turno. |
| 6 | `--color-player-6` | Verde claro | `#30DD70` | `#FFFFFF` | 1.8:1 | Ficha, avatar, meta, borde de turno. |
| 7 | `--color-player-7` | Verde oscuro | `#064E3B` | `#FFFFFF` | 9.7:1 | Ficha, avatar, meta, borde de turno. |


Notas:

- El contraste indicado es con texto blanco calculado con luminancia relativa WCAG; la paleta CSS es la fuente canónica y algunos tonos claros requieren refuerzo de borde/icono/patrón, no depender solo del color.
- No usar estos colores como fondo de texto largo; son para fichas, avatares, metas, bordes y acentos pequeños.
- Para daltonismo, activar “Patrones de color”: añadir textura/patrón distinto por jugador y mantener siempre la inicial y el nombre.
- En avatares/fichas la UI usa texto blanco y borde/sombra para legibilidad; si se cambia un componente, verificar contraste real.

### 10.2 Colores de UI

| Token | HEX / valor | Uso | Contraste / nota |
|---|---|---|---|
| `--color-bg` | `#F8FAFC` | Fondo general. | — |
| `--color-surface` | `#FFFFFF` | Tarjetas, paneles, modales. | — |
| `--color-surface-2` | `#F1F5F9` | Filas alternas, fondo de tablero. | — |
| `--color-text` | `#0F172A` | Texto principal. | 17:1 sobre `#F8FAFC`. |
| `--color-text-muted` | `#475569` | Texto secundario. | 7:1 sobre `#F8FAFC`. |
| `--color-border` | `#CBD5E1` | Bordes normales. | 3:1 sobre superficies claras. |
| `--color-cell` | `#FFFFFF` | Cara de celda. | — |
| `--color-cell-border` | `#E2E8F0` | Borde interno de celda. | — |
| `--color-board` | `#E2E8F0` | Fondo del tablero/canales. | — |
| `--color-wall` | `#334155` | Color de fallback de paredes sin `playerId`. | 10:1 sobre blanco. |
| `--color-wall-preview` | `#94A3B8` | Preview de pared. | 3:1 sobre blanco. |
| `--color-accent` | `#0F766E` | Acción primaria. | Blanco 5.5:1. |
| `--color-accent-strong` | `#115E59` | Hover/active primario. | Blanco 6.9:1. |
| `--color-focus` | `#2563EB` | Anillo de foco. | 4.5:1 sobre blanco. |
| `--color-danger` | `#B91C1C` | Error, salir, tiempo crítico. | Blanco 6.5:1. |
| `--color-warning` | `#B45309` | Avisos. | Blanco 4.8:1. |
| `--color-success` | `#15803D` | Éxito. | Blanco 4.8:1. |
| `--color-info` | `#1D4ED8` | Información. | Blanco 6.7:1. |
| `--color-overlay` | `rgba(15, 23, 42, 0.65)` | Fondo de modal/overlay. | Texto blanco encima. |
| `--color-legal` | `var(--turn-color, #0F766E)` | Puntos de movimiento legal. | `--turn-color` se fija en `.board` con el color del jugador en turno. |

### 10.3 Tipografía

- Familia: `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
- Números de tiempo/código: `ui-monospace, SFMono-Regular, Consolas, "Liberation Mono", monospace` con `font-variant-numeric: tabular-nums`.

| Token | Tamaño / línea | Peso | Uso |
|---|---|---|---|
| `--font-size-xs` | 12 px / 16 px | 500 | Badges, ayudas. |
| `--font-size-sm` | 14 px / 20 px | 400 | Texto secundario, tablas. |
| `--font-size-md` | 16 px / 24 px | 400 | Texto base, inputs. |
| `--font-size-lg` | 20 px / 28 px | 600 | Títulos de panel. |
| `--font-size-xl` | 28 px / 36 px | 700 | Títulos de pantalla. |
| `--font-size-2xl` | 40 px / 48 px | 700 | Título home/ganador. |
| `--font-weight-regular` | — | 400 | Texto. |
| `--font-weight-medium` | — | 500 | Controles. |
| `--font-weight-bold` | — | 700 | Énfasis, fichas. |

### 10.4 Espaciado, radios, sombras y capas

| Token | Valor | Uso |
|---|---:|---|
| `--space-1` | 4 px | Separaciones mínimas. |
| `--space-2` | 8 px | Gap de layout, padding compacto. |
| `--space-3` | 12 px | Padding de tarjetas. |
| `--space-4` | 16 px | Padding estándar. |
| `--space-5` | 24 px | Separación de secciones. |
| `--space-6` | 32 px | Márgenes de pantalla. |
| `--space-7` | 48 px | Bloques grandes. |
| `--space-8` | 64 px | Home desktop. |
| `--radius-sm` | 6 px | Celdas, badges. |
| `--radius-md` | 10 px | Botones, tarjetas. |
| `--radius-lg` | 16 px | Tablero, modales. |
| `--radius-pill` | 999 px | Avatares, pills. |
| `--shadow-sm` | `0 1px 2px rgba(15,23,42,.08)` | Reposo. |
| `--shadow-md` | `0 4px 12px rgba(15,23,42,.12)` | Tarjetas/modales. |
| `--shadow-lg` | `0 16px 40px rgba(15,23,42,.18)` | Modal. |
| `--z-board` | 1 | Tablero. |
| `--z-piece` | 10 | Fichas. |
| `--z-wall` | 20 | Paredes colocadas. |
| `--z-preview` | 30 | Preview de pared. |
| `--z-header` | 100 | Header. |
| `--z-drawer` | 200 | Cajón lateral móvil. |
| `--z-modal` | 300 | Modales. |
| `--z-toast` | 400 | Toasts. |
| `--z-tooltip` | 500 | Tooltips. |

### 10.5 Movimiento

| Token | Valor | Uso |
|---|---:|---|
| `--transition-fast` | 120 ms ease-out | Hover, foco, colores. |
| `--transition-base` | 180 ms ease-out | Aparición de toasts, paredes. |
| `--transition-slow` | 240 ms ease-in-out | Modales, overlays. |

```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
```

### 10.6 Tamaños de layout

| Token | Valor | Uso |
|---|---:|---|
| `--panel-width` | 360 px | Aside desktop. |
| `--control-min` | 44 px | Altura mínima de controles. |
| `--touch-min` | 44 px | Objetivo táctil mínimo. |
| `--board-gap` | 4 px / 2 px en móvil | Gap visual entre celdas. |
| `--wall-thickness` | `clamp(6px, 1vmin, 10px)` / `clamp(4px, 1.1vmin, 7px)` en móvil | Grosor de canales y paredes. |
| `--wall-hit-radius` | `3px` / `5px` en móvil | Radio extra de captura de pistas y anclas. |
| `--wall-touch-radius` | `0px` / `12px` en móvil | Captura táctil ampliada alrededor de la pista con modo pared activo. |
| `--wall-mode-size` | `—` / `56px` en móvil | Tamaño de los botones H/V de orientación de pared. |
| `--cell-size` | fórmula §10.7 | Lado de celda. |
| `--board-size` | 8..16 | Número de celdas por lado. |

### 10.7 Fórmula de tamaño del tablero

El tablero debe caber sin scroll en 1366 × 768 con el panel lateral, y escalar en móvil.

Dimensiones de referencia desktop:

- Ancho disponible: el del área `main` (depende del panel lateral).
- Alto disponible: `100dvh - site-header(64px) - padding(16px) - board-frame(8px) = 100dvh - 88px`.
- `--board-available = min(ancho, alto)`.

```css
:root {
  --panel-width: 360px;
  --site-header-height: 64px;
  --wall-thickness: clamp(6px, 1vmin, 10px);
  --board-available: min(
    100%,
    calc(100dvh - var(--site-header-height) - 2 * var(--space-2) - 2 * var(--space-1))
  );
  --cell-size: clamp(
    14px,
    calc((var(--board-available) - (var(--board-size) + 1) * var(--wall-thickness)) / var(--board-size)),
    72px
  );
}

@media (max-width: 767px) {
  :root {
    --board-gap: 2px;
    --wall-thickness: clamp(4px, 1.1vmin, 7px);
    --wall-hit-radius: 5px;
    --wall-touch-radius: 12px;
    --wall-mode-size: 56px;
  }
  .board {
    --board-available: min(
      100%,
      calc(100dvh - var(--site-header-height) - 2 * var(--space-2) - 2 * var(--space-1) - var(--wall-mode-size) - var(--space-4))
    );
    --cell-size: clamp(
      12px,
      calc((var(--board-available) - (var(--board-size) + 1) * var(--wall-thickness)) / var(--board-size)),
      44px
    );
  }
}
```

Notas de implementación:

- La división por una variable CSS puede no estar soportada en navegadores antiguos. El renderer mide el contenedor con `ResizeObserver` y fija `--cell-size` en píxeles como fallback; la fórmula `clamp()` sigue siendo el valor de referencia.
- El tablero ocupa `size * cell-size + (size + 1) * wall-thickness`: los canales inicial y final ya están incluidos en las `2n + 1` pistas, así que no se añade padding extra.
- En 1366 × 768, con `aside` de 320 px, gap 12 px y paddings: `--board-available` ≈ 680 px. Con `--wall-thickness` ≈ 7.7 px:
  - size 8: celda ≈ 56.7 px, tablero ≈ 512 px.
  - size 12: celda ≈ 35.1 px, tablero ≈ 512 px.
  - size 16: celda ≈ 23.8 px, tablero ≈ 512 px.
- En móvil de 390 px: `--board-available` ≈ 358 px (`100%` del contenido de `.board-frame`, ya descontados los paddings). Con pared de ≈ 4.3 px:
  - size 16: celda ≈ 17.8 px, tablero ≈ 358 px.
  - size 8: celda ≈ 39.9 px, tablero ≈ 358 px.
- En móvil el tablero se ajusta al `100%` del contenedor y `overflow-x` queda oculto en `.board-frame`, de modo que no aparece scroll lateral.
- El `aside` nunca reduce la celda por debajo del mínimo; en ese caso, el panel se colapsa (tablet/móvil) antes que encoger el tablero.

### 10.8 Tabla de tokens CSS

| Token | Valor inicial | Categoría |
|---|---|---|
| `--color-bg` | `#F8FAFC` | Color. |
| `--color-surface` | `#FFFFFF` | Color. |
| `--color-surface-2` | `#F1F5F9` | Color. |
| `--color-text` | `#0F172A` | Color. |
| `--color-text-muted` | `#475569` | Color. |
| `--color-border` | `#CBD5E1` | Color. |
| `--color-accent` | `#0F766E` | Color. |
| `--color-accent-strong` | `#115E59` | Color. |
| `--color-focus` | `#2563EB` | Color. |
| `--color-danger` | `#B91C1C` | Color. |
| `--color-warning` | `#B45309` | Color. |
| `--color-success` | `#15803D` | Color. |
| `--color-info` | `#1D4ED8` | Color. |
| `--color-overlay` | `rgba(15,23,42,.65)` | Color. |
| `--color-board` | `#E2E8F0` | Tablero. |
| `--color-cell` | `#FFFFFF` | Tablero. |
| `--color-cell-border` | `#E2E8F0` | Tablero. |
| `--color-wall` | `#334155` | Tablero. |
| `--color-wall-preview` | `#94A3B8` | Tablero. |
| `--color-player-0` | `#B91C1C` | Jugador. |
| `--color-player-1` | `#1D4ED8` | Jugador. |
| `--color-player-2` | `#166534` | Jugador. |
| `--color-player-3` | `#A16207` | Jugador. |
| `--color-player-4` | `#6D28D9` | Jugador. |
| `--color-player-5` | `#C2410C` | Jugador. |
| `--color-player-6` | `#0F766E` | Jugador. |
| `--color-player-7` | `#9D174D` | Jugador. |
| `--font-sans` | `system-ui, ...` | Tipografía. |
| `--font-mono` | `ui-monospace, ...` | Tipografía. |
| `--font-size-xs` | `12px` | Tipografía. |
| `--font-size-sm` | `14px` | Tipografía. |
| `--font-size-md` | `16px` | Tipografía. |
| `--font-size-lg` | `20px` | Tipografía. |
| `--font-size-xl` | `28px` | Tipografía. |
| `--font-size-2xl` | `40px` | Tipografía. |
| `--space-1` | `4px` | Espaciado. |
| `--space-2` | `8px` | Espaciado. |
| `--space-3` | `12px` | Espaciado. |
| `--space-4` | `16px` | Espaciado. |
| `--space-5` | `24px` | Espaciado. |
| `--space-6` | `32px` | Espaciado. |
| `--space-7` | `48px` | Espaciado. |
| `--space-8` | `64px` | Espaciado. |
| `--radius-sm` | `6px` | Radio. |
| `--radius-md` | `10px` | Radio. |
| `--radius-lg` | `16px` | Radio. |
| `--radius-pill` | `999px` | Radio. |
| `--shadow-sm` | `0 1px 2px rgba(15,23,42,.08)` | Sombra. |
| `--shadow-md` | `0 4px 12px rgba(15,23,42,.12)` | Sombra. |
| `--shadow-lg` | `0 16px 40px rgba(15,23,42,.18)` | Sombra. |
| `--z-board` | `1` | z-index. |
| `--z-piece` | `10` | z-index. |
| `--z-wall` | `20` | z-index. |
| `--z-preview` | `30` | z-index. |
| `--z-header` | `100` | z-index. |
| `--z-drawer` | `200` | z-index. |
| `--z-modal` | `300` | z-index. |
| `--z-toast` | `400` | z-index. |
| `--z-tooltip` | `500` | z-index. |
| `--transition-fast` | `120ms ease-out` | Movimiento. |
| `--transition-base` | `180ms ease-out` | Movimiento. |
| `--transition-slow` | `240ms ease-in-out` | Movimiento. |
| `--panel-width` | `360px` | Layout. |
| `--control-min` | `44px` | Tamaño. |
| `--touch-min` | `44px` | Tamaño. |
| `--board-gap` | `4px` / `2px` en móvil | Tablero. |
| `--wall-thickness` | `clamp(6px, 1vmin, 10px)` / `clamp(4px, 1.1vmin, 7px)` en móvil | Tablero. |
| `--wall-hit-radius` | `3px` / `5px` en móvil | Radio extra de captura de paredes. |
| `--wall-touch-radius` | `0px` / `12px` en móvil | Captura táctil ampliada con modo pared. |
| `--wall-mode-size` | `—` / `56px` en móvil | Botones H/V de pared. |
| `--cell-size` | fórmula §10.7 | Tablero. |
| `--board-size` | `8..16` | Tablero. |
| `--player-color` | `var(--color-player-N)` | Contexto local. |

---

## 11. Responsive y móvil

### 11.1 Breakpoints

| Breakpoint | Rango | Layout |
|---|---|---|
| Desktop | ≥ 1200 px | Grid `main + aside`; aside 320 px; tablero centrado. |
| Tablet | 768–1199 px | Grid `main + aside`; aside 280 px y colapsable; header 56 px. |
| Móvil | < 768 px | Una columna; aside como cajón; tablero a ancho completo. |

### 11.2 Reordenación de paneles

- **Desktop:** header, main (izquierda) y aside (derecha), sin pie de página.
- **Tablet:** aside visible pero colapsable mediante botón “Jugadores (`n`)” en el header; al colapsar, el tablero ocupa el ancho.
- **Móvil:**
  - Header compacto: código, estado y botón “Jugadores”.
  - Tablero primero, centrado y sin panel lateral permanente.
  - Toasts en la parte superior, por debajo del header.
- El orden del DOM debe ser lógico: header → main (tablero) → aside. En móvil, el aside se convierte en diálogo/cajón y no debe quedar antes del tablero en el orden de tabulación.

### 11.3 Panel lateral colapsable

- Botón “Jugadores (`n`)” con `aria-expanded` y `aria-controls`.
- En tablet/móvil, abre un cajón (`dialog` no modal o modal con backdrop) desde la derecha.
- Foco:
  - Al abrir, foco al título o al primer control.
  - `Escape` cierra y devuelve el foco al botón.
  - Si es modal, fondo `inert` y foco atrapado; si no, no atrapar.
- Scroll interno del cajón; `overscroll-behavior: contain`.
- No cerrar el cajón al recibir un tick; sí actualizar contadores.
- Persistir el estado abierto/cerrado solo en desktop/tablet; en móvil, cerrar al navegar.

### 11.4 Controles táctiles y móvil

- Objetivos táctiles ≥ 44 × 44 px; separación ≥ 8 px entre acciones destructivas y normales.
- Botones de acción a ancho completo en formularios móviles.
- Inputs con `font-size: 16px` para evitar zoom automático en iOS.
- `touch-action: manipulation` en tablero, botones y anclas; evitar doble tap zoom accidental.
- No usar hover como único mecanismo:
  - Tooltips también por foco o tap.
  - Preview de pared por tap + confirmación.
  - Estados de turno con texto visible.
- Paredes en táctil:
  - Primer tap selecciona ancla/orientación.
   - Segundo tap confirma; botón “Colocar” en el selector: **Fuera de v1**.
  - “Rotar” siempre visible, junto al selector.
- Tablero:
  - Evitar gestos de arrastre que interfieran con scroll.
  - Si el tablero no cabe al tamaño mínimo, contenedor con `overflow: auto` y sombra/fade para indicar scroll.
- Orientación:
  - Portrait: tablero centrado, panel como cajón.
  - Landscape: header compacto; tablero al máximo; panel como cajón para no robar ancho.
- No bloquear zoom: no `maximum-scale=1` ni `user-scalable=no`; permitir zoom de texto y pellizco.
- En pantallas muy pequeñas, priorizar legibilidad sobre mostrar todos los paneles; nunca reducir una celda por debajo de 12 px.

---

## 12. Interacción y estados

### 12.1 Eventos UI → mensajes `client.*`

Referencia completa del protocolo: [`docs/network.md`](./network.md) §5.2.

| Evento UI | Condición | Mensaje | Payload | Efecto UI |
|---|---|---|---|---|
| Conectar/recargar | Hay identidad persistida. | `client.hello` | `{ playerId, sessionToken, alias? }` | Esperar `server.welcome`; overlay de conexión. |
| Crear sala | Alias válido, sin sala. | `client.createRoom` | `{ config: { size, maxPlayers, wallsPerPlayer, spawnMode }, alias }` | Pending; pasar a `lobby` solo con `roomCreated`. |
| Unirse | Código válido, alias válido. | `client.joinRoom` | `{ code, alias }` | Pending; pasar a `lobby` solo con `roomJoined`. |
| Editar configuración | Host, lobby. | `client.updateConfig` | `{ config: Partial<Config> }` | Pending “Guardando…”; aplicar `roomUpdate`. |
| Restablecer | Host, lobby. | `client.resetConfig` | `{}` | Pending; aplicar `roomUpdate`. |
| Empezar | Host, lobby, ≥2 activos. | `client.startGame` | `{}` | Pending; navegar con `gameStarted`. |
| Mover | Tu turno, activo, celda legal. | `client.move` | `{ to: { x, y } }` | Pending; no mover optimistamente; esperar `gameState`. |
| Colocar pared | Tu turno, activo, ancla legal. | `client.placeWall` | `{ orientation: "H"\|"V", x, y }` | Pending; preview; esperar `gameState`. |
| Salir de partida | Confirmación. | `client.leaveGame` | `{}` | Modo espectador/fantasma; no volver a `home`. |
| Salir de lobby/finished | Confirmación si procede. | `client.leaveRoom` | `{}` | Navegar a `home` al recibir `leftRoom`. |
| Revancha | Resultado dentro de `game`, conectado. | `client.rematch` | `{}` | Pending “Esperando…”; navegar con `rematchLobby`. |
| Casual | Alias válido, sin sala/cola. | `client.quickPlay` | `{}` | Ir a `queue`; esperar `matchSearching`. |
| Cancelar casual | En cola. | `client.cancelQuickPlay` | `{}` | Volver a `home` con `matchCancelled`. |
| Ping | Conectado. | `client.ping` | `{ t }` | Estimar offset; no bloquear UI. |
| Copiar código | — | Ninguno | — | Feedback local; no mensaje de red. |

Reglas:

- Un solo mensaje de acción de juego en vuelo. No encolar movimientos ni paredes.
- Enviar `requestId` cuando la petición espere respuesta directa; guardar `pending`.
- No enviar `client.updateConfig` en cada píxel del range; debounce 200 ms.
- `client.hello` se envía exactamente una vez por socket, como primer mensaje útil.
- `client.ping` cada 20–25 s y al volver de `visibilitychange`; no sustituye el heartbeat del servidor.

### 12.2 Mensajes `server.*` → cambios de UI

| Mensaje | Cambio de UI |
|---|---|
| `server.welcome` | Si `resumed:true`, rehidratar `lobby`/`game` (con resultado si `finished`) y cerrar overlay. Si `false`, limpiar sesión de sala y volver a `home` con toast. |
| `server.roomCreated` | Navegar a `lobby` host; renderizar código, config y lista. |
| `server.roomJoined` | Navegar a `lobby` invitado; renderizar snapshot completo. |
| `server.roomUpdate` | Actualizar código, host, config y lista de jugadores sin recrear la pantalla. |
| `server.gameStarted` | Navegar a `game`; construir tablero con `state`; iniciar timer visual. |
| `server.gameState` | Reemplazar snapshot autoritativo; mover fichas, paredes, turno, paredes restantes y timer; recalcular ayudas con core. |
| `server.tick` | Actualizar solo temporizador (texto/barra) y sincronizar reloj; no re-renderizar tablero. |
| `server.gameOver` | Permanecer en `game`; bloquear tablero, mostrar ganador/motivo/resumen en el lateral; detener timers locales. |
| `server.toast` | Encolar toast con el nivel/código; mostrar mensaje seguro. |
| `server.error` | Mostrar error inline o toast según contexto; si es de acción pendiente, limpiar pending y reactivar controles. |
| `server.rematchLobby` | Navegar a `lobby`; actualizar snapshot; quitar estado de espera. |
| `server.actionRejected` | Quitar pending/preview; toast de aviso/error; si `warning:true`, mostrar advertencia AFK; si `ghosted:true`, pasar a estado fantasma. |
| `server.playerDisconnected` | Marcar tarjeta como fantasma/desconectado; toast informativo; no bloquear. |
| `server.playerReconnected` | Marcar conectado; toast “`<nombre>` se ha reconectado”; actualizar host si aplica. |
| `server.hostChanged` | Mover badge “Host”; habilitar/deshabilitar controles; toast. |
| `server.leftRoom` | Limpiar sala y navegar a `home`. |
| `server.matchSearching` | Mostrar posición/cola en `queue`; botón cancelar. |
| `server.matchFound` | Mostrar “Partida encontrada”; esperar `gameStarted`. |
| `server.matchCancelled` | Volver a `home`; toast “Búsqueda cancelada”. |
| `server.pong` | Calcular offset de reloj; no mostrar nada. |
| `server.welcome` con `resumed:false` | No asumir sala; ofrecer home/join. |

### 12.3 Deshabilitar acciones

| Condición | Movimiento | Pared | Empezar | Config | Revancha | Salir |
|---|---|---|---|---|---|---|
| No es tu turno | No | No | — | — | — | Sí (confirmar) |
| Acción pendiente | No | No | No | No | No | No |
| Reconectando/offline | No | No | No | No | No | No |
| Partida `finished` | No | No | — | — | Sí | Sí |
| Jugador fantasma | No | No | — | — | Sí (si conectado) | Modo espectador |
| Sin paredes restantes | — | No | — | — | — | — |
| Config inválida | — | — | No | Corregir | — | — |
| < 2 conectados activos | — | — | No | — | — | — |
| Alias inválido | — | — | — | — | — | — |

- El estado `disabled` debe ser real (`disabled`) y además reflejarse con `aria-disabled` cuando se use un contenedor no nativo.
- Mantener el motivo visible o accesible: no dejar un botón deshabilitado sin explicación.
- Al terminar una acción, reactivar solo tras `gameState`, `roomUpdate`, `error` o timeout controlado.

### 12.4 Idempotencia, doble clic y debounce

- Al hacer clic en una acción de red:
  - Deshabilitar el control inmediatamente.
  - Guardar `pending = { action, requestId, since }`.
  - Ignorar clics adicionales mientras `pending` esté activo.
- Doble clic en una celda legal: un solo `client.move`; el segundo clic se ignora hasta `gameState`.
- Doble clic en “Colocar pared”: un solo `client.placeWall`; no colocar dos paredes.
- Tras `gameState`/`error`, limpiar pending y reactivar.
- Timeout de acción: 10 s. Al expirar, mostrar “La acción no se confirmó” y permitir reintento manual; no reenviar automáticamente acciones de juego.
- Debounce:
  - Configuración tipo range: 200 ms.
  - Alias en `localStorage`: 250 ms.
  - Ping: 20–25 s; no enviar en cada interacción.
- Copiar código: sin red; feedback 2 s; clics repetidos reinician el feedback, no duplican toasts.
- Toasts deduplicados por código/mensaje en 2 s.
- No usar `setInterval` para enviar acciones repetidas.

### 12.5 Errores de red

- Distinguir:
  - `navigator.onLine === false`: banner “Sin conexión”; esperar evento `online`.
  - WebSocket cerrado con red disponible: reconectar con backoff.
  - Error de protocolo/`server.error`: no reconectar; mostrar error de la acción.
- Al cerrar el socket:
  - No borrar el estado de la partida.
  - Mostrar overlay/banner “Reconectando…”.
  - Deshabilitar acciones.
  - Iniciar backoff.
- No mostrar un toast por cada intento fallido; actualizar el banner con la cuenta atrás.
- Si el servidor cierra con `4003` (fantasma por AFK), mostrar el estado de fantasma y no reconectar automáticamente en bucle; ofrecer reconexión manual si el protocolo lo permite.
- Si el servidor cierra con `1008`/`1009`/`4002`, mostrar error y no reintentar en bucle; volver a `home` con explicación.
- Si `server.welcome resumed:false` tras reconectar, limpiar sala y volver a `home`.

### 12.6 Banner y overlay de conexión

- **Banner** (no modal) para estados transitorios:
  - “Sin conexión. Reintentando en 4 s…”
  - “Reconectando…”
  - “Conexión restablecida.”
- **Overlay** para bloqueo real:
  - “Preparando la partida…”
  - “Reconectando… No cierres esta pestaña.”
  - “Estás fuera de la partida (fantasma).”
- El overlay tiene `role="status"` o `role="alert"` según urgencia, `aria-live`, y no roba el foco si solo informa.
- Si bloquea interacción, aplicar `inert` al tablero/paneles y devolver el foco al cerrar.
- No usar el overlay para toasts informativos.

### 12.7 Reconexión con backoff

1. Detectar cierre de WebSocket o error.
2. Pasar `connection = reconnecting`; mostrar banner/overlay; deshabilitar acciones.
3. Reintentar con backoff exponencial + jitter:
   - 1 s, 2 s, 4 s, 8 s, 16 s, 30 s máximo.
   - Jitter de ±20 % para evitar tormentas.
4. Al abrir el socket:
   - Enviar `client.hello` con `playerId` y `sessionToken` persistidos.
   - Esperar `server.welcome`.
5. Si `resumed:true`:
   - Recibir snapshot completo (`gameState`, `roomUpdate`, etc.).
   - Rehidratar la pantalla correspondiente.
   - Cerrar overlay; toast “Te has reconectado”.
6. Si `resumed:false`:
   - Limpiar sala; volver a `home`; toast “La partida ya no está disponible”.
7. Si el navegador está offline, no intentar sockets; esperar `online`.
8. Cancelar timers de backoff al cerrar la pestaña o al salir voluntariamente.
9. No reconectar si el usuario está en `home` sin sesión de sala.

---

## 13. Rendimiento

### 13.1 Presupuesto

- Presupuesto por frame: **16 ms** (60 fps). Cualquier actualización visual debe mantenerse por debajo.
- Las actualizaciones de tablero y timer deben ser independientes:
  - Tick del timer: solo texto/transform.
  - `gameState`: solo cambios de celdas/fichas/paredes.
- Tamaño máximo: 16 × 16 = 256 celdas + 225 anclas; no se necesita virtualización.
- Evitar recrear el tablero completo en cada `server.tick` o `gameState`.

### 13.2 Render incremental

- Construir el tablero una vez por partida y tamaño con `DocumentFragment`.
- Guardar mapas:
  - `cellByKey = Map<"x,y", HTMLElement>`.
  - `wallByKey = Map<"H:x,y" | "V:x,y", HTMLElement>`.
  - `pieceByPlayerId = Map<playerId, HTMLElement>`.
- En `gameState`:
  - Comparar posiciones y mover solo las fichas que cambiaron (actualizar `grid-column`/`grid-row` o `transform`).
  - Añadir/quitar paredes nuevas por clave.
  - Actualizar clases de turno/legal/ghost solo en las celdas afectadas.
  - Actualizar contadores y textos del panel.
- No usar `innerHTML` para reconstruir listas de jugadores; actualizar filas existentes o reemplazar solo las que cambiaron.
- Delegación de eventos en el tablero (`click`, `keydown`, `pointerover`), no un listener por celda.
- Para previews, usar un único elemento de preview reutilizado, no crear/eliminar nodos en cada `mousemove`.
- Limpiar listeners y mapas al salir de `game` o cambiar de partida; el resultado comparte el ciclo de vida del panel lateral.

### 13.3 Timer y animaciones

- Usar `requestAnimationFrame` para la barra/aro del temporizador.
- Guardar `lastTick = { remaining, receivedAt }`; estimar con `performance.now()`.
- No usar `setInterval` para animar; el tick del servidor solo ancla el valor.
- En pestaña oculta, `requestAnimationFrame` se pausa; al volver, sincronizar con el siguiente tick y no acumular deuda.
- Animaciones de pared con `transform`/`opacity`; evitar animar `width`, `height`, `top`, `left` o `box-shadow` en cada frame.
- Fichas: al mover, `board.js` compara la posición anterior con la nueva y anima con FLIP + Web Animations API (`transform` desde el delta hasta su centro). Los desplazamientos de más de una celda se tratan como salto y usan un arco sutil con escala. No se anima en `rebuild`, al entrar en partida ni con `prefers-reduced-motion`.
- Entrada de partida: al pasar a `game` o al reiniciar tras el resultado se añade `is-entering` a la pantalla durante ~880 ms; el tablero entra con fundido, escala y un pequeño rebote, las fichas caen desde arriba durante ~560 ms escalonadas por jugador y el panel lateral entra desde la derecha en escritorio. Las paredes no reaniman su colocación en ese momento.
- Fin de partida: el overlay “Partida finalizada” hace fundido con pop, el panel de resultado sube con rebote, la tarjeta del ganador aparece con giro/escala y las filas de clasificación entran escalonadas. El tablero se atenúa y reduce ligeramente.
- En `prefers-reduced-motion`, eliminar animaciones no esenciales (se neutralizan duración y retardo).

### 13.4 Evitar layout thrashing

- No leer `getBoundingClientRect()`, `offsetWidth` o `scrollTop` dentro de bucles de escritura.
- Medir el contenedor una vez con `ResizeObserver` y escribir `--cell-size`.
- Agrupar lecturas y escrituras; usar `requestAnimationFrame` para el lote de escritura.
- Aplicar `contain: layout paint` al tablero y `contain: content` a tarjetas/toasts.
- Evitar `will-change` permanente; usarlo solo durante una animación concreta.
- No provocar reflow al actualizar cientos de `style` en el mismo frame; usar clases y transformaciones.

### 13.5 Medición

- Instrumentar con Performance API:
  - `performance.mark("gameState:start")` / `performance.measure(...)`.
  - Medir tiempo de render de `gameState`, `tick` y cambio de turno.
- Registrar long tasks con `PerformanceObserver` en desarrollo.
- Presupuesto:
  - Render de `gameState`: < 8 ms.
  - Tick del timer: < 2 ms.
  - Cambio de pantalla: < 50 ms percibido; evitar bloqueo del hilo principal.
- Probar con 8 jugadores, tablero 16 × 16, 30 s de ticks, reconexión y múltiples toasts.
- No incluir logs de depuración en producción.

---

## 14. Seguridad en cliente

### 14.1 Renderizado seguro

- **Nunca** usar `innerHTML` con datos del servidor ni con alias, nombres de sala, códigos, mensajes de error o textos de toast.
- Usar `textContent`, `document.createElement`, `append` y atributos de una lista blanca.
- Los alias y nombres pueden contener Unicode y tildes, pero no emojis en el alias; se muestran tal cual, sin interpretar HTML.
- Truncar visualmente con CSS (`text-overflow: ellipsis`) y mantener el texto completo en un `title`/tooltip accesible, no con HTML.
- Los `aria-label` también se construyen con texto plano, no con `innerHTML`.
- No interpolar datos del servidor en `style`; aplicar color solo desde el mapa `colorIndex → var(--color-player-N)`.
- Validar `colorIndex` como entero 0..7; si es inválido, usar un color neutro y registrar el error de protocolo, sin inyectar el valor.

### 14.2 Validación de entradas y URLs

- Código de sala: normalizar y validar contra `^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$` antes de mostrar, copiar o enviar.
- `x`, `y`, `size`, `maxPlayers`, `wallsPerPlayer`, `remainingSeconds` y `turnNumber`: validar tipo y rango; no usarlos como HTML ni como selectores CSS.
- Deep-link `?room=CODE` (**Fuera de v1**): si se habilita, mostrar solo si cumple la regex; no ejecutar redirecciones ni `location =` con valores no validados.
- No guardar `sessionToken` ni `playerId` en la URL, en logs, en mensajes de error visibles ni en analítica.
- `localStorage`:
  - Guardar alias, `playerId`, `sessionToken` (necesario para reconexión) y preferencias.
  - No guardar historiales de partida ni datos de otros jugadores.
  - Asumir que `localStorage` es legible por XSS; por eso la CSP y el renderizado seguro son obligatorios.
- No usar `eval`, `new Function`, `setTimeout(string)` ni `javascript:`.

### 14.3 CSP

La CSP se sirve como cabecera HTTP `Content-Security-Policy` desde `server/index.js`; no se usa `<meta http-equiv>` porque los navegadores ignoran `frame-ancestors` cuando se entrega en un elemento `<meta>`.

```text
default-src 'self';
connect-src 'self' wss:;
img-src 'self' data:;
style-src 'self' 'unsafe-inline';
script-src 'self';
object-src 'none';
base-uri 'none';
form-action 'self';
frame-ancestors 'none';
```

Notas:

- `style-src 'unsafe-inline'` puede ser necesario para variables de jugador y posiciones generadas; si se puede, usar nonce/hash y evitar estilos inline.
- Servir siempre por HTTPS/WSS en producción; redirigir HTTP a HTTPS.
- No cargar scripts, fuentes ni imágenes de terceros.
- Configurar cabeceras `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` y `Permissions-Policy` restrictiva.
- Evitar `target="_blank"` sin `rel="noopener noreferrer"` si se añaden enlaces externos.

### 14.4 Confianza y autoridad

- No confiar en timers, estado local, movimientos calculados por la UI ni en el `remainingSeconds` estimado.
- Las ayudas de `src/core` son solo para la interfaz; el servidor revalida y puede rechazar.
- No mostrar información de otros jugadores que no venga en el snapshot público.
- No permitir acciones si el estado local no está confirmado; esperar `gameState`/`roomUpdate`.
- No abrir un canal de “debug” que permita inyectar estado o mensajes arbitrarios en producción.
- Limitar la frecuencia de mensajes desde la UI (debounce, un pending) para no provocar `RATE_LIMITED`.

---

## 15. Criterios de aceptación visuales y checklist QA

### 15.1 Criterios visuales

- La pantalla de partida cabe sin scroll vertical en 1366 × 768 con header y aside; el aside tiene scroll propio.
- El tablero mantiene celdas cuadradas, gap uniforme, metas legibles y fichas centradas en 8 × 8, 12 × 12 y 16 × 16.
- Ningún texto o control se solapa; los nombres largos se truncan sin romper filas.
- Los 8 colores de jugador disponibles son distinguibles entre sí y su texto blanco cumple contraste.
- El estado de turno, fantasma y conexión se entiende sin depender solo del color.
- Los estados hover, focus, active, disabled, pending y error son visualmente distintos.
- En móvil, el tablero y el cajón de jugadores son usables con una mano y sin zoom accidental.
- Los modales y overlays no dejan el foco atrapado al cerrarse ni permiten interactuar con el fondo.
- Las animaciones son sutiles y desaparecen con `prefers-reduced-motion`.

### 15.2 Checklist QA

- [ ] Home: dos columnas en ≥768 px y una columna en móvil; sin scroll en 1366 × 768 ni desbordamientos.
- [ ] Home: alias vacío, de 1 carácter, de 17 caracteres o con caracteres prohibidos deshabilita las 4 acciones y muestra error inline.
- [ ] Home: alias de 2–16 caracteres con acentos se persiste y se muestra con `textContent`; emoji, 1 carácter y 17 caracteres se rechazan.
- [ ] Home: “Cómo jugar” cierra con Escape, clic fuera y botón; el foco se restaura.
- [ ] Crear: defaults 8 / 2 / 10 / random visibles y enviados al crear la sala.
- [ ] Crear: “Aleatorizar” cambia tamaño, paredes, spawn y distancia de meta sin tocar `maxPlayers`; “Restablecer” vuelve a 8 / 2 / 10 / random / medium.
- [ ] Crear: límites 8–16, 2–8, 1–20; no se puede bajar `maxPlayers` por debajo de los jugadores actuales.
- [ ] Lobby host: cambios de configuración se envían con debounce y se reflejan tras `roomUpdate`.
- [ ] Lobby host: “Restablecer” emite `client.resetConfig` y muestra el snapshot efectivo del servidor.
- [ ] Lobby: código de 6 caracteres sin ambiguos; copiar muestra “Copiado” y funciona el fallback.
- [ ] Lobby: lista en tiempo real por `colorIndex`, con Host, Tú, Conectado/Fantasma y orden estable.
- [ ] Lobby: “Empezar” deshabilitado con <2 conectados no fantasmas y motivo visible.
- [ ] Lobby: al salir el host se transfiere el rol y se actualiza la UI sin recargar.
- [ ] Unirse: normalización a mayúsculas y eliminación de espacios/guiones; “Pegar” funciona.
- [ ] Unirse: errores `ROOM_NOT_FOUND`, `ROOM_FULL` y `GAME_ALREADY_STARTED` (mapeado de `GAME_STARTED`) muestran mensajes claros.
- [ ] Unirse: timeout no reenvía a ciegas; el reintento es manual y no duplica la entrada.
- [ ] Local: selector exacto 2–8, nombres/colores editables sin duplicados, reset local.
- [ ] Local: “Aleatorizar” cambia tamaño, paredes, spawn y distancia de meta sin tocar jugadores, nombres ni colores.
- [ ] Local: el tablero pasa al siguiente jugador sin pantalla de turno; foco, anuncio y temporizador se reinician.
- [ ] Local: salir de la partida pide confirmación y vuelve a la configuración; revancha funciona.
- [ ] Partida 2 jugadores / tablero 8: layout, turnos, metas y paredes correctos.
- [ ] Partida 8 jugadores / tablero 16: panel con scroll, fichas legibles y sin solapamientos.
- [ ] Tablero: `size * 2 + 1` pistas con canal de pared inicial y final, celdas en pistas pares, anclas en impares, celdas cuadradas, gap, metas con banda de color y fichas sin inicial.
- [ ] Movimiento: puntos solo en tu turno, en celdas legales; click y teclado envían una sola intención.
- [ ] Paredes: en reposo no se muestra ninguna pared posible; el preview aparece solo al apuntar o tocar un ancla legal, la rotación con R/botón funciona, el click coloca, el contador es correcto y no hay previews ilegales.
- [ ] Paredes: radio de captura de 3 px/5 px móvil; el centro de la celda mueve la ficha y no coloca pared en tablero 16.
- [ ] Paredes: `PATH_BLOCKED`, `WALL_OVERLAP` y `NO_WALLS_LEFT` muestran toast y no alteran el estado local.
- [ ] Timer: sincronizado con `server.tick`, últimos 5 s en rojo, sin autoridad local; a 0 espera al servidor.
- [ ] Toasts: info/aviso/error/éxito, cola máxima, deduplicación, `aria-live` y pausa al hover/focus.
- [ ] Desconexión propia: banner/overlay, backoff, reconexión con snapshot y restauración de foco.
- [ ] Desconexión ajena: tarjeta fantasma, turnos omitidos, paredes permanentes y sin bloqueo de la partida.
- [ ] AFK: primera acción inválida muestra advertencia; la segunda convierte en fantasma.
- [ ] Camping: intento de quedarse en la misma celda recibe `CAMPING_MUST_MOVE` y toast explicativo.
- [ ] Timeout: el servidor mueve automáticamente; la UI no declara el timeout por su cuenta.
- [ ] Fin de partida: tablero bloqueado, resultado en el lateral con ganador, motivo, clasificación por movimientos restantes, paredes restantes, revancha y salida al menú.
- [ ] Rematch: espera visible, `rematchLobby` vuelve al lobby y el host actualizado se refleja.
- [ ] Host sale durante el resultado: se actualiza el host y no se rompe el panel.
- [ ] Modales: foco atrapado, Escape, clic fuera, retorno de foco y fondo `inert`.
- [ ] Accesibilidad: navegación completa por teclado en home, lobby, tablero, paredes y modales.
- [ ] Accesibilidad: contraste ≥4.5:1, foco visible, nombres accesibles y estados no solo por color.
- [ ] Accesibilidad: `prefers-reduced-motion` elimina pulsos/confeti/animaciones de pared.
- [ ] Responsive: 1366 × 768 sin scroll; tablet 1024 × 768; móvil 390 × 844 y 320 × 568; landscape.
- [ ] Móvil: inputs a 16 px, zoom permitido, objetivos táctiles ≥44 px, cajón de jugadores usable.
- [ ] Recarga: reconexión con `hello` y `welcome resumed:true`; no se duplica la sala.
- [ ] **Fuera de v1:** deep-link `?room=CODE`: precarga, valida y no entra dos veces; código inválido no rompe.
- [ ] **Fuera de v1:** botón atrás con `popstate`: confirma salida de lobby/partida; no abandona silenciosamente.
- [ ] Doble clic: no duplica movimientos, paredes, configuración, revancha ni unión.
- [ ] Red: errores y reconexión con backoff; sin bucles infinitos ni toasts duplicados.
- [ ] Seguridad: ningún dato del servidor pasa por `innerHTML`; CSP activa; nombres escapados.
- [ ] Rendimiento: `gameState` no recrea 256 celdas; tick solo actualiza timer; <16 ms por frame.
- [ ] Sin errores en consola; sin recursos 404; sin logs de tokens o datos sensibles.

---

## 16. Referencias cruzadas

- [`docs/network.md`](./network.md): protocolo, estados de conexión y sala, mensajes `client.*`/`server.*`, errores, reconexión, fantasmas, timeout, revancha y forma exacta del estado público.
- [`docs/rules.md`](./rules.md): reglas de movimiento, movimientos heredados, paredes, caminos, metas, camping y condiciones de victoria. La UI no las reimplementa.
- [`docs/spawns.md`](./spawns.md): generación de spawns y metas, modos `random`/`central`/`perimeter`, distancias y asignación. La UI solo renderiza `spawn` y `goal`.
- `src/core`: motor puro usado para pass-and-play y para obtener sugerencias de legalidad en online; nunca sustituye la autoridad del servidor.
- `src/net`: transporte WebSocket y mapeo del protocolo; no contiene DOM ni reglas.

Fin del contrato de UI.
