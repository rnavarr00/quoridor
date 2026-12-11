# Spawns y objetivos en Quoridor 2–8 jugadores

## Decisiones canónicas (v1)

Resumen para el subagente de código; las secciones siguientes lo desarrollan.

- `n = playerCount` exacto, en `2..8`; nunca se completa hasta 8.
- Modos de spawn: `random`, `central`, `perimeter`.
- `central`: con `n <= 4`, usa las cuatro celdas centrales en tableros pares y una cruz de cuatro celdas con el centro vacío en impares; con `n >= 5`, usa las ocho celdas laterales de un cuadrado central de 4x4 en pares y el perímetro completo de un cuadrado central de 3x3 en impares.
- `perimeter`: spawns en el borde sin esquinas, repartidos de forma uniforme por el anillo de borde (separaciones consecutivas con diferencia máxima de 1 celda).
- Distancia común según `goalDistance`: `short` usa factor `0.45`, `medium` `0.6` (default) y `long` `0.8`; `D = clamp(round(factor * size), 2, 2*(size-1))`, medida con Manhattan.
- RNG determinista `mulberry32(seed)` inyectado; sin semilla se usa `Math.random` y `seed: null`.
- Exclusión global: `goals ∩ spawns = ∅` y goals distintos entre sí.
- Sin alineación: el goal de cada jugador no comparte fila ni columna con su spawn.
- Sin victoria en el primer movimiento: ninguna meta es alcanzable desde su spawn con un único movimiento legal, incluidos movimientos compartidos y saltos.
- Backtracking con MRV dinámico por nivel; reproducible para una misma `seed`.

Documento de diseño implementable para la generación de posiciones iniciales (`spawns`) y objetivos (`goals`) de una partida de Quoridor de 2 a 8 jugadores sobre un tablero cuadrado.

El generador es independiente de la interfaz, de los colores, de los asientos y del orden de turno. Su única responsabilidad es devolver `n` spawns y `n` goals que cumplan las invariantes de este documento.

Rango soportado:

- `size` entero, `8 <= size <= 16`.
- `playerCount` entero, `2 <= playerCount <= 8`.
- El número de jugadores es exactamente `n = playerCount`; no se genera siempre una partida de 8.

---

## 1. Objetivos, terminología e invariantes

### 1.1 Terminología

| Término | Definición |
|---|---|
| Tablero | Cuadrado de `size × size` celdas. |
| Celda | Par `(r, c)` con `0 <= r < size`, `0 <= c < size`. |
| Spawn | Celda inicial de un jugador. |
| Goal | Celda objetivo de un jugador. |
| `n` | Número exacto de jugadores, `2..8`. |
| `spawn_i` | Spawn del jugador `i`, con `0 <= i < n`. |
| `goal_i` | Goal del jugador `i`, con `0 <= i < n`. |
| `d1(a,b)` | Distancia Manhattan: `|a.r-b.r| + |a.c-b.c|`. |
| `D` | Distancia Manhattan objetivo común a todos los jugadores. |
| `relaxed` | `true` si fue necesario usar un `D' != D` en el fallback. |
| `mode` | Estrategia de generación de spawns: `random`, `central`, `perimeter`. |
| `seed` | Semilla entera usada para construir el RNG determinista, o `null`. |

### 1.2 Invariantes obligatorias

Toda salida válida del generador cumple:

| ID | Invariante |
|---|---|
| I1 | `n` es exactamente `playerCount` y está en `2..8`. |
| I2 | `spawns.length === n` y `goals.length === n`. |
| I3 | Todos los spawns son celdas válidas del tablero. |
| I4 | Todos los goals son celdas válidas del tablero. |
| I5 | Los `n` spawns son distintos entre sí. |
| I6 | Los `n` goals son distintos entre sí. |
| I7 | Ningún goal coincide con ningún spawn de ningún jugador: `goals ∩ spawns = ∅`. |
| I8 | Existe un entero `D` tal que `d1(spawn_i, goal_i) = D` para todo `i`. |
| I9 | `2 <= D <= 2*(size-1)`. |
| I10 | Si `mode = perimeter`, cada spawn está en el borde sin esquina y las separaciones consecutivas en el anillo de borde difieren como máximo en 1 celda. |
| I11 | Si `mode = central`, cada spawn pertenece al universo `centralSpawnCells(size, n)` definido en la sección 4.3: el núcleo de cuatro celdas si `n <= 4`, o el anillo de ocho celdas si `n >= 5`. |
| I12 | Si `mode = random`, los spawns se muestrean uniformemente sin reemplazo de todo el tablero. |
| I13 | `sampleWithoutReplacement` valida `Number.isInteger(count) && count >= 0` antes de cualquier otra comprobación; si falla, lanza `SpawnGenerationError` con código `INSUFFICIENT_CANDIDATES`. |
| I14 | En cada paso del muestreo, `j = i + min(span - 1, floor(rng() * span))` con `span = |pool| - i`, de modo que `i <= j < |pool|` incluso si un RNG a medida devuelve exactamente `1`. |
| I15 | `DEFAULT_MAX_ATTEMPTS = 32` es una constante nombrada y `maxAttempts` toma ese valor por defecto; `nodeBudget` se valida y normaliza a entero `> 0` (por defecto `DEFAULT_NODE_BUDGET = 20000`). La ruta por defecto no lanza `INVALID_ATTEMPTS`. |
| I16 | Ningún goal comparte fila ni columna con su spawn: `goal_i.r != spawn_i.r` y `goal_i.c != spawn_i.c` para todo `i`. |
| I17 | Ningún goal es alcanzable desde su spawn en un único movimiento legal con el tablero sin paredes, incluidos movimientos compartidos y saltos: `goal_i ∉ movimientos_legales(spawn_i)`. |

Las restricciones de modo se aplican a los **spawns**. Los goals solo están sujetos a I4, I6, I7, I8, I16 e I17. Un goal puede estar fuera de la zona central o no pertenecer al perímetro, pero nunca en la misma fila o columna que su spawn ni a un movimiento de él.

### 1.3 Fuera de alcance

El generador no decide:

- colores;
- asientos;
- orden de turno;
- orientación visual del tablero;
- validación de caminos con muros;
- reglas de colocación de muros.

La sección 8 describe cómo el llamador puede asignar esos elementos de forma determinista a partir del resultado.

### 1.4 Invariantes verificables del muestreo y los presupuestos

I13, I14 e I15 son comprobables directamente sobre el código y constituyen el contrato exacto que la implementación debe cumplir; `src/core/spawn.js` ya los satisface:

- Verificación de I13: con `count = -1`, `1.5`, `NaN` o `undefined`, `sampleWithoutReplacement` lanza `INSUFFICIENT_CANDIDATES` sin consumir RNG; con `count = 0` devuelve `[]` sin consumir RNG.
- Verificación de I14: con un RNG que devuelve siempre `1`, el índice calculado es `pool.length - 1` en el primer paso y sigue dentro de `[i, pool.length)` en todos los pasos; no se produce `undefined` ni desbordamiento.
- Verificación de I15: sin `maxAttempts` ni `nodeBudget` en las opciones se usan `32` y `20000`; con valores no enteros o `<= 0` se normaliza a esos mismos valores, sin lanzar `INVALID_ATTEMPTS`.

Estos tres invariantes se comprueban en el helper de muestreo y en la normalización de opciones, no en `validateResult` (sección 6.3).

---

## 2. Distancia objetivo `D`

### 2.1 Fórmula

La distancia Manhattan objetivo base depende del preset `goalDistance`:

```text
D_short  = clamp(round(0.45 * size), 2, 2 * (size - 1))
D_medium = clamp(round(0.60 * size), 2, 2 * (size - 1))
D_long   = clamp(round(0.80 * size), 2, 2 * (size - 1))
```

donde:

```text
clamp(x, lo, hi) = min(hi, max(lo, x))
round(x)         = Math.round(x)   // redondeo al entero más cercano
```

`medium` es el valor por defecto y conserva la fórmula histórica. El clamp inferior y superior se mantiene para que la fórmula sea segura fuera del rango nominal.

`D` debe ser un entero. En el rango `8..16` no aparecen empates exactos de `.5`, por lo que el redondeo es estable.

### 2.2 Tabla para `size = 8..16`

| `size` | `short` (0.45) | `medium` (0.60) | `long` (0.80) | `2*(size-1)` |
|---:|---:|---:|---:|---:|
| 8 | 4 | 5 | 6 | 14 |
| 9 | 4 | 5 | 7 | 16 |
| 10 | 5 | 6 | 8 | 18 |
| 11 | 5 | 7 | 9 | 20 |
| 12 | 5 | 7 | 10 | 22 |
| 13 | 6 | 8 | 10 | 24 |
| 14 | 6 | 8 | 11 | 26 |
| 15 | 7 | 9 | 12 | 28 |
| 16 | 7 | 10 | 13 | 30 |

### 2.3 Propiedades de `D`

- Todos los jugadores comparten el mismo `D` en una generación concreta.
- `D` no depende de `n` ni de `mode`; sí depende de `size` y del preset `goalDistance`.
- El fallback puede cambiar `D` a `D'`, pero nunca deja de ser común a todos los jugadores.
- El fallback es direccional: `short` solo alarga (`D' >= D`), `long` solo acorta (`D' <= D`) y `medium` alterna hacia abajo y hacia arriba.
- `D` se elige antes de asignar goals.

---

## 3. Interfaces, RNG, determinismo y fábrica

### 3.1 Tipos base

```ts
export type Cell = readonly [row: number, col: number];
export type Rng = () => number; // devuelve un número en [0, 1)

export type SpawnMode = 'random' | 'central' | 'perimeter';

export interface SpawnStrategy {
  readonly mode: SpawnMode;
  generateCandidates(size: number, count: number, rng: Rng): Cell[];
}

export interface GoalAssignment {
  status: 'ok' | 'fail' | 'budget';
  goals?: Cell[];
}

export interface GoalAssigner {
  assign(
    spawns: readonly Cell[],
    distance: number,
    size: number,
    rng: Rng
  ): GoalAssignment;
}

export interface SpawnMeta {
  mode: SpawnMode;
  seed: number | null;
  goalDistance: number;
  attempts: number;
  relaxed: boolean;
}

export interface SpawnResult {
  spawns: Cell[];
  goals: Cell[];
  meta: SpawnMeta;
}
```

### 3.2 Contrato de `generateCandidates`

`SpawnStrategy.generateCandidates(size, count, rng)`:

- devuelve exactamente `count` celdas distintas;
- todas las celdas están dentro del tablero;
- el modo decide el universo de candidatos;
- usa exclusivamente `rng` para todas las decisiones aleatorias;
- si el universo tiene menos de `count` celdas, lanza `SpawnGenerationError` con código `INSUFFICIENT_CANDIDATES`;
- no modifica el estado global.

### 3.3 RNG inyectable: `mulberry32`

El RNG por defecto es `Math.random`. Para tests deterministas se inyecta `mulberry32(seed)`.

```ts
export function mulberry32(seed: number): Rng {
  let a = seed >>> 0;
  return function rng(): number {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
```

Propiedades:

- misma semilla y misma secuencia de llamadas producen la misma secuencia de números;
- no usa `Date.now()`, `Math.random()` ni estado externo;
- acepta semillas `0`, negativas y mayores que `2^32` mediante `>>> 0`;
- el generador solo consume números del RNG inyectado.

### 3.4 Determinismo

Una ejecución es determinista si:

1. se fija `size`, `playerCount`, `mode`;
2. se inyecta un RNG determinista, por ejemplo `mulberry32(seed)`;
3. no se introduce ninguna decisión basada en tiempo real;
4. los presupuestos de búsqueda son fijos y no dependen del reloj.

Con esas condiciones, dos llamadas idénticas devuelven exactamente los mismos spawns, goals y meta (`attempts` incluido).

`Math.random` es el RNG por defecto, pero no es determinista entre ejecuciones. En ese caso `meta.seed` debe ser `null`.

### 3.5 Fábrica de estrategias

La fábrica aplica el patrón Estrategia y permite añadir modos futuros sin modificar el generador.

```ts
const STRATEGIES = new Map<SpawnMode, SpawnStrategy>([
  ['random', new RandomSpawnStrategy()],
  ['central', new CentralSpawnStrategy()],
  ['perimeter', new PerimeterSpawnStrategy()],
]);

export function getSpawnStrategy(mode: SpawnMode): SpawnStrategy {
  const strategy = STRATEGIES.get(mode);
  if (!strategy) {
    throw new InvalidConfigError('UNKNOWN_MODE', { mode });
  }
  return strategy;
}

export function registerSpawnStrategy(
  mode: string,
  strategy: SpawnStrategy
): void {
  STRATEGIES.set(mode as SpawnMode, strategy);
}
```

Un modo futuro, por ejemplo `symmetric` o `diagonal`, solo necesita implementar `SpawnStrategy` y registrarse. El asignador de goals, los reintentos, el fallback y la validación se reutilizan.

### 3.6 Meta obligatoria

| Campo | Tipo | Significado |
|---|---|---|
| `mode` | `SpawnMode` | Modo efectivo usado. |
| `seed` | `number \| null` | Semilla registrada, o `null`. |
| `goalDistance` | `number` | `D` efectivo: el base o el del fallback. |
| `attempts` | `number` | Número total de intentos de generación de spawns. |
| `relaxed` | `boolean` | `true` si `goalDistance` proviene del fallback. |

`relaxed === (goalDistance !== D_base)`.

---

## 4. Estrategias de spawn

Las estrategias implementan el patrón Estrategia y solo se responsabilizan de elegir `n` celdas distintas del universo que define su modo. `random` y `central` usan `sampleWithoutReplacement` (sección 4.5); `perimeter` usa un anillo de borde equiespaciado con una rotación elegida por el RNG. El tratamiento de errores es común.

Convención de orden canónico: las celdas de `random` se enumeran en orden fila-columna (`r` ascendente y, para cada `r`, `c` ascendente); las de `central` siguen el orden definido en la sección 4.3 (anillo en sentido horario, núcleo par en fila-columna y cruz impar en sentido horario). `perimeter` las enumera en sentido horario dentro del anillo de borde. Antes de asignar metas, cada lista de candidatos se baraja con el `rng` inyectado (sección 5.2), de modo que el orden de enumeración no sesga las posiciones finales de los goals.

### 4.1 `RandomSpawnStrategy`

Universo: todas las celdas del tablero, `size * size`. Muestreo uniforme sin reemplazo.

```ts
export class RandomSpawnStrategy implements SpawnStrategy {
  readonly mode = 'random' as const;

  generateCandidates(size: number, count: number, rng: Rng): Cell[] {
    const universe: Cell[] = [];
    for (let r = 0; r < size; r++) {
      for (let c = 0; c < size; c++) {
        universe.push([r, c]);
      }
    }
    return sampleWithoutReplacement(universe, count, rng);
  }
}
```

Cumple I12 por construcción: cada subconjunto de `count` celdas tiene la misma probabilidad de ser elegido. El coste es `O(size^2)` en tiempo y espacio, más `O(count)` de muestreo.

### 4.2 `PerimeterSpawnStrategy`

Universo: anillo de borde sin esquinas, `4 * (size - 2)` celdas recorridas en sentido horario. El RNG solo elige una rotación global del anillo; la separación entre spawns no depende de él.

```ts
export function perimeterRingCells(size: number): Cell[] {
  const cells: Cell[] = [];
  for (let c = 1; c <= size - 2; c++) cells.push([0, c]);
  for (let r = 1; r <= size - 2; r++) cells.push([r, size - 1]);
  for (let c = size - 2; c >= 1; c--) cells.push([size - 1, c]);
  for (let r = size - 2; r >= 1; r--) cells.push([r, 0]);
  return cells;
}

export function perimeterSpawnCells(size: number, count: number, rng: Rng): Cell[] {
  const ring = perimeterRingCells(size);
  if (!Number.isInteger(count) || count < 0) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', { count });
  }
  if (count > ring.length) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', {
      requested: count,
      available: ring.length,
    });
  }
  if (count === 0) return [];

  const offset = Math.min(ring.length - 1, Math.floor(rng() * ring.length));
  return Array.from({ length: count }, (_, i) => {
    const index = (offset + Math.round((i * ring.length) / count)) % ring.length;
    return ring[index];
  });
}

export class PerimeterSpawnStrategy implements SpawnStrategy {
  readonly mode = 'perimeter' as const;

  generateCandidates(size: number, count: number, rng: Rng): Cell[] {
    return perimeterSpawnCells(size, count, rng);
  }
}
```

Con `L = 4 * (size - 2)` y `n = count`, los índices elegidos son `(offset + round(i * L / n)) mod L`. Las separaciones consecutivas son `floor(L/n)` o `ceil(L/n)`, así que difieren como máximo en 1 celda; si `L` es divisible entre `n`, son exactamente iguales. La rotación `offset` no altera esas diferencias. Ninguna celda es esquina. Cumple I10. Para `size = 8`, `L = 24`; con 4 jugadores las separaciones son exactamente 6 celdas.

### 4.3 `CentralSpawnStrategy`

El universo depende del tamaño y del número de jugadores:

- `centralSideCells(size)`: ocho celdas del anillo central.
  - Tableros pares: cuadrado central de 4x4, en las posiciones 2 y 3 de cada lado.
  - Tableros impares: perímetro completo de un cuadrado central de 3x3, esquinas incluidas.
- `centralCoreCells(size)`: cuatro celdas centrales.
  - Tableros pares: las cuatro casillas centrales del tablero (bloque 2x2).
  - Tableros impares: cruz alrededor del centro del tablero (arriba, derecha, abajo e izquierda), con el centro vacío.
- `centralSpawnCells(size, count)`: devuelve `centralCoreCells(size)` si `count <= 4` y `centralSideCells(size)` si `count >= 5`.

```text
side = size % 2 === 0 ? 4 : 3
lo = floor((size - side) / 2)
hi = lo + side - 1
```

```ts
export function centralSquareBounds(size: number): { lo: number; hi: number; side: number } {
  const side = size % 2 === 0 ? 4 : 3;
  const lo = Math.floor((size - side) / 2);
  return { lo, hi: lo + side - 1, side };
}

export function centralSideCells(size: number): Cell[] {
  const { lo, hi, side } = centralSquareBounds(size);
  if (side === 3) {
    return [
      [lo, lo], [lo, lo + 1], [lo, hi],
      [lo + 1, hi], [hi, hi], [hi, lo + 1],
      [hi, lo], [lo + 1, lo],
    ];
  }
  const first = 1;
  const second = side - 2;
  return [
    [lo, lo + first], [lo, lo + second],
    [lo + first, hi], [lo + second, hi],
    [hi, lo + second], [hi, lo + first],
    [lo + second, lo], [lo + first, lo],
  ];
}

export function centralCoreCells(size: number): Cell[] {
  if (size % 2 === 0) {
    const a = size / 2 - 1;
    const b = size / 2;
    return [[a, a], [a, b], [b, a], [b, b]];
  }
  const { lo, hi } = centralSquareBounds(size);
  const mid = lo + 1;
  return [[lo, mid], [mid, hi], [hi, mid], [mid, lo]];
}

export function centralSpawnCells(size: number, count: number): Cell[] {
  return count <= 4 ? centralCoreCells(size) : centralSideCells(size);
}

export class CentralSpawnStrategy implements SpawnStrategy {
  readonly mode = 'central' as const;

  generateCandidates(size: number, count: number, rng: Rng): Cell[] {
    return sampleWithoutReplacement(centralSpawnCells(size, count), count, rng);
  }
}
```

El anillo se recorre en sentido horario desde la esquina o celda superior izquierda. En tableros pares, los desplazamientos `first = 1` y `second = side - 2` son 0-based y sitúan los spawns en las posiciones 2 y 3 de cada lado; los del núcleo son las cuatro casillas centrales. En tableros impares, el anillo es el perímetro completo del 3x3 y el núcleo es la cruz de cuatro celdas que rodea al centro, que queda vacío. `count` se muestrea sin reemplazo del universo elegido: con `n <= 4` se usan celdas del núcleo y con `n >= 5` del anillo; con 8 jugadores se usan todas las del anillo. Cada spawn cumple `lo <= r <= hi` y `lo <= c <= hi`. Cumple I11.

### 4.4 Capacidad mínima de candidatos

La capacidad de `random` y `perimeter` depende solo de `size`; la de `central` depende además de `n`. La tabla siguiente compara la capacidad con el máximo `n = 8`; para `central` se indica `8 / 4` (anillo con `n >= 5` / núcleo con `n <= 4`).

| `size` | Celdas tablero | `random` | `perimeter` | `central` (`n >= 5` / `n <= 4`) | Mínimo entre modos | ¿Soporta `n <= 8`? |
|---:|---:|---:|---:|---:|---:|:---:|
| 8 | 64 | 64 | 24 | 8 / 4 | 8 | Sí |
| 9 | 81 | 81 | 28 | 8 / 4 | 8 | Sí |
| 10 | 100 | 100 | 32 | 8 / 4 | 8 | Sí |
| 11 | 121 | 121 | 36 | 8 / 4 | 8 | Sí |
| 12 | 144 | 144 | 40 | 8 / 4 | 8 | Sí |
| 13 | 169 | 169 | 44 | 8 / 4 | 8 | Sí |
| 14 | 196 | 196 | 48 | 8 / 4 | 8 | Sí |
| 15 | 225 | 225 | 52 | 8 / 4 | 8 | Sí |
| 16 | 256 | 256 | 56 | 8 / 4 | 8 | Sí |

Demostración de suficiencia para todo el rango nominal:

- `random`: `size^2 >= 8^2 = 64 >= 8`.
- `perimeter`: `4 * size - 8 >= 4 * 8 - 8 = 24 >= 8`.
- `central`: el anillo aporta 8 celdas y el núcleo 4; por tanto `8 >= n` para `n >= 5` y `4 >= n` para `n <= 4`.

Por tanto, para `size >= 8` y `n <= 8` los tres modos siempre tienen candidatos suficientes. En el rango nominal `INSUFFICIENT_CANDIDATES` no puede ocurrir con las estrategias incluidas; el error existe como defensa para estrategias registradas a medida, modos futuros o parámetros fuera de rango que llegasen a saltarse la validación de entrada.

### 4.5 `sampleWithoutReplacement(universe, count, rng)`

Muestreo uniforme sin reemplazo mediante Fisher-Yates parcial sobre una copia del universo. El RNG solo decide el índice `j` de cada paso.

```ts
export function sampleWithoutReplacement(
  universe: readonly Cell[],
  count: number,
  rng: Rng
): Cell[] {
  if (!Number.isInteger(count) || count < 0) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', { count });
  }
  if (count > universe.length) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', {
      count,
      available: universe.length,
    });
  }

  const pool = universe.slice();
  for (let i = 0; i < count; i++) {
    const span = pool.length - i;
    const j = i + Math.min(span - 1, Math.floor(rng() * span));
    const tmp = pool[i];
    pool[i] = pool[j];
    pool[j] = tmp;
  }
  return pool.slice(0, count);
}
```

Pseudocódigo equivalente:

```text
sampleWithoutReplacement(universe, count, rng):
  si count no es entero >= 0: error INSUFFICIENT_CANDIDATES
  si count > |universe|: error INSUFFICIENT_CANDIDATES
  pool = copia(universe)
  para i = 0 .. count-1:
    span = |pool| - i
    j = i + min(span - 1, floor(rng() * span))
    intercambiar(pool[i], pool[j])
  devolver pool[0 .. count-1]
```

Propiedades:

- uniforme: cada subconjunto de tamaño `count` es igualmente probable;
- sin reemplazo: los `count` resultados son distintos;
- consume exactamente `count` números del RNG (si `count = 0`, ninguno);
- no muta `universe`, porque trabaja sobre una copia;
- I13: `Number.isInteger(count) && count >= 0` se comprueba antes que `count > universe.length`, de modo que un `count` negativo o no entero se rechaza con `INSUFFICIENT_CANDIDATES`;
- I14: `Math.min(span - 1, floor(rng() * span))` garantiza `i <= j < |pool|` aunque un RNG a medida devuelva exactamente `1`; sin el `min`, `j` valdría `|pool|` y se introduciría `undefined`;
- coste temporal `O(|universe| + count)`, espacial `O(|universe|)`.

El contrato de I13 e I14 es verificable y se detalla en la sección 1.4; `src/core/spawn.js` lo cumple.

---

## 5. Asignación de objetivos equidistantes

### 5.1 Definición

Sea `S = {spawn_0, ..., spawn_{n-1}}` el conjunto de spawns y sea `D_eff` la distancia efectiva común. Para cada jugador `i`, el conjunto de goals candidatos es:

```text
G_i = { g celda válida :
        d1(spawn_i, g) = D_eff
        y g.r != spawn_i.r
        y g.c != spawn_i.c
        y g ∉ S
        y g ∉ R_i
        y g no está asignada a otro jugador }
```

`S` es el conjunto global de spawns. `R_i` es el conjunto de celdas alcanzables por el jugador `i` en un único movimiento legal desde su spawn, con el tablero sin paredes y con todos los jugadores en sus spawns; se calcula con la misma función de movimientos compartidos que usa el motor, de modo que incluye herencia y saltos. La condición `g ∉ S` implementa I7 y es global: un goal no puede coincidir con el spawn de ningún jugador, ni siquiera con el de otro. Las condiciones `g.r != spawn_i.r` y `g.c != spawn_i.c` implementan I16 y excluyen las celdas rectas (misma fila o columna) del spawn. La condición `g ∉ R_i` implementa I17. La condición "no asignada a otro jugador" implementa I6 y se controla dinámicamente durante la búsqueda.

El objetivo es encontrar una asignación inyectiva `i -> goal_i ∈ G_i` para todos los jugadores, con el mismo `D_eff`.

### 5.2 Algoritmo con backtracking y MRV

El problema es un matching perfecto en un grafo bipartito entre jugadores y celdas. Se resuelve con backtracking y MRV (*minimum remaining values*) **dinámico por nivel**: en cada nodo de la búsqueda se recalcula cuántos candidatos libres tiene cada jugador aún no asignado, y se elige primero quien tiene menos. No existe un orden inicial fijo calculado una sola vez; la selección se repite después de cada asignación porque el conjunto `used` reduce las opciones de los jugadores restantes. Los empates se rompen por índice de jugador más bajo, ya que `remaining` conserva el orden ascendente y la comparación es estrictamente menor. Los candidatos de cada jugador se generan en orden canónico fila-columna, pero se barajan con Fisher-Yates usando el mismo `rng` del generador antes de la búsqueda; el backtracking recorre ese orden aleatorio. Todo ello hace la búsqueda determinista para una misma `seed`.

```ts
function cellKey([r, c]: Cell): string {
  return `${r},${c}`;
}

function cellsAtDistance(from: Cell, distance: number, size: number): Cell[] {
  const out: Cell[] = [];
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const d = Math.abs(r - from[0]) + Math.abs(c - from[1]);
      if (d === distance) out.push([r, c]);
    }
  }
  return out;
}

function assignGoals(
  spawns: readonly Cell[],
  distance: number,
  size: number,
  nodeBudget: number,
  rng: () => number,
  forbiddenByPlayer: readonly Set<string>[]
): GoalAssignment {
  const n = spawns.length;
  const spawnSet = new Set(spawns.map(cellKey));
  const candidates: Cell[][] = [];

  for (let i = 0; i < n; i++) {
    const cells = cellsAtDistance(spawns[i], distance, size)
      .filter((cell) => cell[0] !== spawns[i][0] && cell[1] !== spawns[i][1])
      .filter((cell) => !spawnSet.has(cellKey(cell)))
      .filter((cell) => !forbiddenByPlayer[i].has(cellKey(cell)));
    if (cells.length === 0) return { status: 'fail' };
    candidates.push(sampleWithoutReplacement(cells, cells.length, rng));
  }

  const goals = new Array<Cell | null>(n).fill(null);
  const used = new Set<string>();
  let nodes = 0;
  let exhausted = false;

  const search = (remaining: number[]): boolean => {
    if (remaining.length === 0) return true;
    if (++nodes > nodeBudget) {
      exhausted = true;
      return false;
    }

    let chosenPlayer = -1;
    let chosenOptions: Cell[] = [];
    for (const player of remaining) {
      const options = candidates[player].filter(
        (cell) => !used.has(cellKey(cell))
      );
      if (options.length === 0) return false;
      if (chosenPlayer === -1 || options.length < chosenOptions.length) {
        chosenPlayer = player;
        chosenOptions = options;
      }
    }

    const nextRemaining = remaining.filter((p) => p !== chosenPlayer);
    for (const cell of chosenOptions) {
      const key = cellKey(cell);
      used.add(key);
      goals[chosenPlayer] = cell;

      if (search(nextRemaining)) return true;

      goals[chosenPlayer] = null;
      used.delete(key);
      if (exhausted) return false;
    }
    return false;
  };

  const allPlayers = spawns.map((_, i) => i);
  if (!search(allPlayers)) {
    return { status: exhausted ? 'budget' : 'fail' };
  }
  return { status: 'ok', goals: goals as Cell[] };
}
```

Detalles:

- El filtro de fila/columna descarta cualquier goal recto respecto a su spawn antes de barajar; así ningún candidato viola I16.
- `spawnSet` excluye todos los spawns antes de empezar; así ningún candidato viola I7.
- `forbiddenByPlayer[i]` contiene las celdas alcanzables en un movimiento legal desde el spawn `i` con el tablero sin paredes; así ningún candidato viola I17.
- `used` garantiza I6 en cada rama y se aplica también al filtrar opciones al recalcular MRV.
- MRV se recalcula en cada llamada a `search` usando `remaining` y `used`; no existe un `order` precalculado. El desempate por índice de `player` más bajo evita ambigüedad.
- Si algún jugador pendiente se queda sin opciones libres, la rama se descarta de inmediato (`return false`).
- El presupuesto `nodeBudget` cuenta llamadas a `search`. Si se agota, se devuelve `status: 'budget'`; el llamador lo trata como intento fallido.
- Consume RNG solo para barajar los candidatos de cada jugador. La búsqueda posterior es determinista para un conjunto de spawns, un `D` y una secuencia de RNG dados.

### 5.3 Fallback de distancia

Si con la `D` base no existe asignación completa (o se agota el presupuesto), se prueban otras distancias comunes manteniendo siempre la misma para todos los jugadores. El orden depende de `goalDistance`:

- `short`: `D`, `D+1`, `D+2`, ... hasta `2*(size-1)`; solo alarga.
- `long`: `D`, `D-1`, `D-2`, ... hasta `2`; solo acorta.
- `medium`: `D`, `D-1`, `D+1`, `D-2`, `D+2`, ... simétrico.

Las distancias fuera de `[2, 2*(size-1)]` se omiten.

```ts
function* distanceOrder(
  base: number,
  size: number,
  preset: GoalDistance
): Generator<number> {
  const lo = 2;
  const hi = 2 * (size - 1);
  yield base;
  if (preset === 'short') {
    for (let d = base + 1; d <= hi; d++) yield d;
    return;
  }
  if (preset === 'long') {
    for (let d = base - 1; d >= lo; d--) yield d;
    return;
  }
  for (let delta = 1; delta <= hi - lo; delta++) {
    const lower = base - delta;
    if (lower >= lo) yield lower;
    const upper = base + delta;
    if (upper <= hi) yield upper;
  }
}

function assignGoalsWithFallback(
  spawns: readonly Cell[],
  baseDistance: number,
  size: number,
  nodeBudget: number,
  preset: GoalDistance,
  rng: () => number,
  forbiddenByPlayer: readonly Set<string>[]
): { goals: Cell[]; goalDistance: number; relaxed: boolean } {
  for (const distance of distanceOrder(baseDistance, size, preset)) {
    const attempt = assignGoals(spawns, distance, size, nodeBudget, rng, forbiddenByPlayer);
    if (attempt.status === 'ok') {
      return {
        goals: attempt.goals!,
        goalDistance: distance,
        relaxed: distance !== baseDistance,
      };
    }
  }
  throw new SpawnGenerationError('GOAL_ASSIGNMENT_FAILED', {
    baseDistance,
    size,
    playerCount: spawns.length,
  });
}
```

`goalDistance` del resultado es siempre la distancia efectiva `D_eff`. `relaxed` es `true` exactamente cuando `D_eff !== D_base`. Si se agotan todas las distancias posibles, se lanza `GOAL_ASSIGNMENT_FAILED` y el generador puede reintentar con nuevos spawns.

### 5.4 Reintentos de spawns

La generación completa se intenta hasta `maxAttempts = 32` veces. Cada intento:

1. muestrea `n` spawns nuevos con la misma instancia de `rng` inyectada (no se reinicia);
2. calcula la `D` base según `goalDistance`;
3. intenta la asignación con fallback direccional;
4. si tiene éxito, valida invariantes y devuelve el primer resultado válido;
5. si la asignación falla, consume el siguiente estado del RNG y prueba otro conjunto de spawns.

```ts
export function generateSpawnsAndGoals({
  size,
  playerCount,
  mode,
  goalDistance = 'medium',
  rng = Math.random,
  seed = null,
  maxAttempts = 32,
  nodeBudget = 20000,
}: GenerateOptions): SpawnResult {
  validateConfig(size, playerCount, mode, goalDistance);
  const strategy = getSpawnStrategy(mode);
  const baseD = baseDistance(size, goalDistance);

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const spawns = strategy.generateCandidates(size, playerCount, rng);
    const forbidden = firstTurnReachableByPlayer(spawns, size);

    try {
      const assignment = assignGoalsWithFallback(
        spawns,
        baseD,
        size,
        nodeBudget,
        goalDistance,
        rng,
        forbidden
      );

      const result: SpawnResult = {
        spawns,
        goals: assignment.goals,
        meta: {
          mode,
          seed,
          goalDistance: assignment.goalDistance,
          attempts: attempt,
          relaxed: assignment.relaxed,
        },
      };

      validateResult(result, size, mode);
      return result;
    } catch (error) {
      if (error instanceof SpawnGenerationError) {
        if (error.code === 'INSUFFICIENT_CANDIDATES') throw error;
        if (error.code === 'GOAL_ASSIGNMENT_FAILED') continue;
      }
      throw error;
    }
  }

  throw new SpawnGenerationError('RETRY_EXHAUSTED', {
    attempts: maxAttempts,
    size,
    playerCount,
    mode,
  });
}
```

`attempts` en `meta` es el número de intento que produjo el resultado, empezando en 1. Como el RNG se reutiliza sin reiniciarse, para una misma semilla la secuencia completa de intentos es reproducible: mismos spawns, mismos goals, mismos `attempts` y mismo `relaxed`.

`INSUFFICIENT_CANDIDATES` no se reintenta porque el tamaño del universo no cambia entre intentos; es un error de configuración/estrategia no recuperable. `GOAL_ASSIGNMENT_FAILED` sí se reintenta porque un nuevo muestreo de spawns puede admitir una asignación.

### 5.5 Ejemplo resuelto: `size = 8`, `n = 4`, modo `perimeter`, `D = 5`

Con `size = 8`, el anillo tiene 24 celdas y 4 jugadores se colocan cada 6 celdas. Con la semilla `123456789` la rotación produce estos spawns (todos en el borde y ninguno en esquina):

```text
Jugador A: spawn (1, 7)
Jugador B: spawn (7, 6)
Jugador C: spawn (6, 0)
Jugador D: spawn (0, 1)
```

`S = {(1,7), (7,6), (6,0), (0,1)}`. Candidatos a distancia Manhattan exactamente 5 que no pertenecen a `S` y que no comparten fila ni columna con su spawn, enumerados en orden fila-columna antes de barajar:

| Jugador | Spawn | Nº candidatos | Candidatos |
|---|---|---|---:|---|
| A | `(1,7)` | 6 | `(0,3)`, `(1,2)`, `(2,3)`, `(3,4)`, `(4,5)`, `(5,6)` |
| B | `(7,6)` | 4 | `(3,5)`, `(4,4)`, `(5,3)`, `(6,2)` |
| C | `(6,0)` | 5 | `(2,1)`, `(3,2)`, `(4,3)`, `(5,4)`, `(7,4)` |
| D | `(0,1)` | 4 | `(1,5)`, `(2,4)`, `(3,3)`, `(4,2)` |

Tras barajar cada lista con el `rng`, MRV recalcula los pendientes en cada nivel y el desempate por índice más bajo resuelve las igualdades. Una posible asignación es:

| Paso | Jugador | Candidato elegido | Estado |
|---:|---|---|---|
| 1 | A | `(5,6)` | primero libre de A tras el barajado |
| 2 | B | `(5,3)` | no usado por A |
| 3 | C | `(4,3)` | no usado por A ni B |
| 4 | D | `(3,3)` | no usado por A, B ni C |

Resultado:

```text
goal_A = (5,6)   d1((1,7),(5,6)) = 4 + 1 = 5
goal_B = (5,3)   d1((7,6),(5,3)) = 2 + 3 = 5
goal_C = (4,3)   d1((6,0),(4,3)) = 2 + 3 = 5
goal_D = (3,3)   d1((0,1),(3,3)) = 3 + 2 = 5
```

Los cuatro goals son distintos entre sí, ninguno coincide con un spawn, ninguno comparte fila o columna con su spawn y el barajado evita concentrarlos en la fila 0. Con otra semilla la rotación y la asignación serán distintas pero seguirán cumpliendo las invariantes. La rama elegida tiene éxito sin retroceso. Si una elección temprana bloquease a un jugador posterior, el backtracking probaría el siguiente candidato de la lista barajada, y así sucesivamente hasta agotar el presupuesto o encontrar matching. En este ejemplo `relaxed = false`, `goalDistance = 5` y `attempts = 1`.

---

## 6. Algoritmo completo y pseudocódigo

### 6.1 Firma y validación de entrada

```ts
export interface GenerateOptions {
  size: number;
  playerCount: number;
  mode: SpawnMode;
  goalDistance?: GoalDistance;
  rng?: Rng;
  seed?: number | null;
  maxAttempts?: number;
  nodeBudget?: number;
}

export type GoalDistance = 'short' | 'medium' | 'long';

const FACTORS: Record<GoalDistance, number> = {
  short: 0.45,
  medium: 0.6,
  long: 0.8,
};

export function baseDistance(size: number, preset: GoalDistance = 'medium'): number {
  return Math.min(
    2 * (size - 1),
    Math.max(2, Math.round(FACTORS[preset] * size))
  );
}

function validateConfig(
  size: number,
  playerCount: number,
  mode: SpawnMode,
  goalDistance: GoalDistance
): void {
  if (!Number.isInteger(size) || size < 8 || size > 16) {
    throw new InvalidConfigError('INVALID_SIZE', { size });
  }
  if (
    !Number.isInteger(playerCount) ||
    playerCount < 2 ||
    playerCount > 8
  ) {
    throw new InvalidConfigError('INVALID_PLAYER_COUNT', { playerCount });
  }
  if (mode !== 'random' && mode !== 'central' && mode !== 'perimeter') {
    throw new InvalidConfigError('UNKNOWN_MODE', { mode });
  }
  if (goalDistance !== 'short' && goalDistance !== 'medium' && goalDistance !== 'long') {
    throw new InvalidConfigError('UNKNOWN_GOAL_DISTANCE', { goalDistance });
  }
}
```

Reglas de normalización de presupuestos (I15):

- `DEFAULT_MAX_ATTEMPTS = 32` es la constante nombrada; `maxAttempts` vale `32` cuando se omite.
- `maxAttempts` se valida como entero `> 0`; si no lo es, se normaliza a `DEFAULT_MAX_ATTEMPTS` en lugar de lanzar `INVALID_ATTEMPTS`.
- `DEFAULT_NODE_BUDGET = 20000` es la constante nombrada; `nodeBudget` vale `20000` cuando se omite.
- `nodeBudget` se valida como entero `> 0`; si no lo es, se normaliza a `DEFAULT_NODE_BUDGET`. Ambos presupuestos son finitos y no dependen del reloj.
- `seed` es solo metadato: el generador no lo usa para construir el RNG. El llamador construye `mulberry32(seed)` y lo inyecta como `rng`.
- Si no se inyecta `rng`, se usa `Math.random` y `seed` debe quedarse en `null`.

La ruta por defecto no lanza `INVALID_ATTEMPTS`; ese código no forma parte del contrato canónico. La verificación de I15 se recoge en la sección 1.4.

### 6.2 Flujo completo

```text
generateSpawnsAndGoals({size, playerCount, mode, goalDistance, rng, seed, maxAttempts, nodeBudget}):
  validar size, playerCount, mode y goalDistance
  strategy = getSpawnStrategy(mode)
  D_base = clamp(round(factor(goalDistance) * size), 2, 2*(size-1))

  para attempt = 1 .. maxAttempts:
    spawns = strategy.generateCandidates(size, playerCount, rng)
    comprobar estructura de spawns (longitud, celdas válidas, unicidad, modo)
    R_i = movimientos legales de cada spawn (tablero sin paredes, movimientos compartidos)

    intentar:
      asignacion = assignGoalsWithFallback(spawns, D_base, size, nodeBudget, goalDistance, rng, R_i)
      resultado = {
        spawns,
        goals: asignacion.goals,
        meta: {
          mode, seed,
          goalDistance: asignacion.goalDistance,
          attempts: attempt,
          relaxed: asignacion.goalDistance != D_base
        }
      }
      validateResult(resultado, size, mode)   // I1-I12, I16-I17; I13-I15 por contrato (ver 1.4)
      devolver resultado
    capturar error:
      si código == INSUFFICIENT_CANDIDATES: propagar
      si código == GOAL_ASSIGNMENT_FAILED: continuar con el siguiente attempt
      en otro caso: propagar

  lanzar RETRY_EXHAUSTED
```

### 6.3 Validación final de invariantes

`validateResult` comprueba la estructura completa antes de devolver nada. Si falla alguna comprobación estructural, lanza `SpawnGenerationError` con código `INVARIANT_VIOLATION` y detalles para diagnóstico.

| ID | Comprobación en `validateResult` |
|---|---|
| I1 | `n === playerCount` y `2 <= n <= 8` (el `playerCount` original se pasa como argumento). |
| I2 | `spawns.length === n` y `goals.length === n`. |
| I3 | Cada spawn es entero y está en `[0, size-1]^2`. |
| I4 | Cada goal es entero y está en `[0, size-1]^2`. |
| I5 | `new Set(spawns).size === n`. |
| I6 | `new Set(goals).size === n`. |
| I7 | `spawnSet` y `goalSet` son disjuntos. |
| I8 | `d1(spawn_i, goal_i) === meta.goalDistance` para todo `i`. |
| I9 | `2 <= meta.goalDistance <= 2*(size-1)`. |
| I10 | Si `mode === 'perimeter'`, cada spawn está en el borde sin esquina y las separaciones consecutivas del anillo difieren como máximo en 1 celda. |
| I11 | Si `mode === 'central'`, cada spawn pertenece a `centralSpawnCells(size, n)`: núcleo de cuatro celdas con `n <= 4` o anillo de ocho celdas con `n >= 5`. |
| I12 | Se garantiza por construcción: la estrategia `random` muestrea uniformemente sobre todo el tablero. No es verificable sobre una sola salida; se cubre con tests estadísticos y de propiedades. |
| I16 | `goals[i].r !== spawns[i].r` y `goals[i].c !== spawns[i].c` para todo `i`. |
| I17 | Con el tablero sin paredes y todos los jugadores en sus spawns, `goal_i` no pertenece a los movimientos legales de `spawn_i` (incluye herencia y saltos). |

I13, I14 e I15 no se comprueban en `validateResult` porque afectan al helper de muestreo y a la normalización de opciones, que ocurren antes de la validación del resultado; se verifican según la sección 1.4. El conjunto completo de invariantes del generador es por tanto I1..I17.

### 6.4 Complejidad

| Fase | Tiempo | Espacio |
|---|---|---|
| Construir universo `random` | `O(size^2)` | `O(size^2)` |
| Construir universo `perimeter` | `O(size)` | `O(size)` |
| Construir universo `central` | `O(1)` | `O(1)` |
| Selección de spawns | `O(size^2 + n)` en `random`; `O(size + n)` en `perimeter`; `O(n)` en `central` | `O(size^2)` en `random`, `O(size)` en `perimeter`, `O(1)` en `central` |
| Movimientos legales por spawn (I17) | `O(n * size^2)` | `O(n * size^2)` |
| Candidatos de goals | `O(n * size^2)` | `O(n * size^2)` |
| Backtracking | `O(nodeBudget * n)` como cota superior | `O(n)` recursión + `O(n * size^2)` listas |
| Por intento | `O(size^2 + n * size^2 + nodeBudget * n)` | `O(n * size^2)` |
| Total con fallback y reintentos | `O(maxAttempts * (2*(size-1)) * (size^2 + n * size^2 + nodeBudget * n))` como cota superior | `O(n * size^2)` |

Los presupuestos están acotados por constantes fijas (`maxAttempts = 32`, `nodeBudget = 20000`), de modo que el peor caso es finito y no depende del reloj. En la práctica, el fallback rara vez prueba más de dos o tres distancias y el primer intento suele bastar.

---

## 7. Errores y contrato

### 7.1 Tipos de error

```ts
export type SpawnErrorCode =
  | 'INSUFFICIENT_CANDIDATES'
  | 'GOAL_ASSIGNMENT_FAILED'
  | 'RETRY_EXHAUSTED'
  | 'INVARIANT_VIOLATION';

export class SpawnGenerationError extends Error {
  readonly code: SpawnErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: SpawnErrorCode, details?: Record<string, unknown>) {
    super(code);
    this.name = 'SpawnGenerationError';
    this.code = code;
    this.details = details;
  }
}

export type InvalidConfigCode =
  | 'INVALID_SIZE'
  | 'INVALID_PLAYER_COUNT'
  | 'UNKNOWN_MODE';

export class InvalidConfigError extends Error {
  readonly code: InvalidConfigCode;
  readonly details?: Record<string, unknown>;

  constructor(code: InvalidConfigCode, details?: Record<string, unknown>) {
    super(code);
    this.name = 'InvalidConfigError';
    this.code = code;
    this.details = details;
  }
}
```

### 7.2 Tabla de errores

| Error | Código | Cuándo se lanza | Qué debe hacer el servidor |
|---|---|---|---|
| `InvalidConfigError` | `INVALID_SIZE` | `size` no entero o fuera de `8..16`. | Rechazar la creación con `400`, toast de validación, no crear sala. |
| `InvalidConfigError` | `INVALID_PLAYER_COUNT` | `playerCount` no entero o fuera de `2..8`. | Rechazar la creación con `400`, toast de validación, no crear sala. |
| `InvalidConfigError` | `UNKNOWN_MODE` | `mode` no registrado en la fábrica. | Rechazar la creación con `400`, toast "modo no soportado", no crear sala. |
| `InvalidConfigError` | `UNKNOWN_GOAL_DISTANCE` | `goalDistance` no es `short`, `medium` ni `long`. | Rechazar la creación con `400`, toast de validación, no crear sala. |
| `SpawnGenerationError` | `INSUFFICIENT_CANDIDATES` | El universo de una estrategia tiene menos de `n` celdas. Defensivo: no ocurre en el rango nominal. | Rechazar con `422`, toast "configuración no soportada", no crear sala ni modificar estado existente. |
| `SpawnGenerationError` | `GOAL_ASSIGNMENT_FAILED` | Ninguna distancia común del fallback produce matching para un conjunto de spawns. Interno de un intento. | Lo captura el generador para reintentar; si se expone, rechazar con `422` y toast. |
| `SpawnGenerationError` | `RETRY_EXHAUSTED` | Se agotaron `maxAttempts` sin un resultado válido. | Rechazar con `422`, toast "no se pudo generar la partida", registrar semilla y modo; permitir reintentar con nueva semilla. |
| `SpawnGenerationError` | `INVARIANT_VIOLATION` | La validación final detecta un fallo interno de I1-I17. | Rechazar con `500`, abortar la creación, alerta de telemetría; nunca publicar estado parcial. |

### 7.3 Contrato de no mutación y RNG

- `generateSpawnsAndGoals` no modifica estado global, ni el registro de estrategias, ni los arrays de entrada.
- Las estrategias crean sus propias listas de candidatos: `random` y `central` usan `sampleWithoutReplacement`, que copia antes de mezclar; `perimeter` construye el anillo y aplica una rotación elegida por el RNG.
- El resultado contiene arrays nuevos; el llamador puede mutarlos sin afectar al generador.
- Si el llamador inyecta `rng`, el generador **no llama** a `Math.random` en ningún punto. `Math.random` es únicamente el valor por defecto cuando no se inyecta RNG.
- El mismo `rng` se usa para elegir spawns (muestreo o rotación del anillo) y para barajar los candidatos de metas; no hay otras fuentes de aleatoriedad.
- El generador no llama a `Date.now()`, `performance.now()` ni temporizadores. Los presupuestos son numéricos y fijos.
- `meta.seed` es un eco del valor recibido. El generador no reconstruye el RNG a partir de la semilla; eso lo hace el llamador con `mulberry32(seed)`.

### 7.4 Creación atómica de partida

El servidor debe generar y validar por completo `SpawnResult` **antes** de crear o modificar la sala. Si cualquier error se propaga:

1. no se escribe nada en el almacén de partidas;
2. no se emite estado público a los clientes;
3. se responde al cliente con el código HTTP adecuado y un toast;
4. se registra el fallo con `{ size, playerCount, mode, seed, code, details }`;
5. si procede, se ofrece reintentar con una semilla nueva.

---

## 8. Integración con el motor y el servidor

### 8.1 Asignación determinista de colores y asientos

El generador no decide colores, asientos ni orden de turno. El servidor deriva un rango determinista a partir de los spawns. La opción recomendada es ordenar los índices de jugador por `(spawn.row, spawn.col)` ascendente; como los spawns son distintos (I5), no hay empates.

```ts
function assignColorIndex(spawns: readonly Cell[]): number[] {
  const order = spawns
    .map((spawn, player) => ({ player, spawn }))
    .sort((a, b) =>
      a.spawn[0] - b.spawn[0] || a.spawn[1] - b.spawn[1]
    );

  const colorIndex = new Array<number>(spawns.length);
  order.forEach(({ player }, rank) => {
    colorIndex[player] = rank;
  });
  return colorIndex;
}
```

Alternativas válidas: usar el orden de unión de los jugadores o el orden de llegada, siempre que el servidor lo fije antes de generar y lo documente. En cualquier caso, el generador no depende de ello y el resultado de spawns/goals no cambia.

`colorIndex` es un índice de paleta `0..n-1`, no un color concreto. La paleta y su representación visual pertenecen a la interfaz.

### 8.2 Paso al `GameEngine` y al estado público

```ts
const result = generateSpawnsAndGoals({
  size,
  playerCount,
  mode,
  rng,
  seed,
  maxAttempts: 32,
  nodeBudget: 20000,
});

const colorIndex = assignColorIndex(result.spawns);

const players = result.spawns.map((spawn, i) => ({
  spawn,
  goal: result.goals[i],
  colorIndex: colorIndex[i],
}));

engine.createGame({
  size,
  players,
  meta: {
    gameId,
    seed,
    spawn: result.meta,
  },
});
```

El estado público expone, como mínimo:

| Campo | Tipo | Origen |
|---|---|---|
| `players[i].spawn` | `Cell` | `result.spawns[i]` |
| `players[i].goal` | `Cell` | `result.goals[i]` |
| `players[i].colorIndex` | `number` | `assignColorIndex(result.spawns)[i]` |

No se expone el RNG. La semilla puede exponerse o mantenerse privada; si se expone, conviene hacerlo solo al finalizar la partida o en herramientas de depuración.

### 8.3 Semilla por partida y rematch

El servidor genera una semilla nueva por partida con `crypto.randomInt` y la registra en `gameId`/meta. Un rematch genera una semilla nueva y, por tanto, spawns y goals nuevos.

```ts
import { randomInt } from 'node:crypto';

const seed = randomInt(0, 2 ** 32);
const rng = mulberry32(seed);
const gameId = `game_${seed.toString(16)}_${randomInt(0, 2 ** 32).toString(16)}`;
```

Recomendaciones:

- guardar `{ seed, mode, goalDistance, attempts, relaxed }` junto a la partida;
- no reutilizar la semilla en un rematch;
- si el cliente solicita reproducir una partida, reconstruir con `mulberry32(seed)` y los mismos parámetros;
- si se usa `Math.random` (solo en entornos sin semilla), registrar `seed: null` y no prometer reproducibilidad.

### 8.4 Ejemplo de llamada y JSON de resultado

```ts
const seed = 123456789;
const result = generateSpawnsAndGoals({
  size: 8,
  playerCount: 4,
  mode: 'perimeter',
  rng: mulberry32(seed),
  seed,
  maxAttempts: 32,
  nodeBudget: 20000,
});
```

Resultado ilustrativo (mismo escenario que la sección 5.5):

```json
{
  "spawns": [[1, 7], [7, 6], [6, 0], [0, 1]],
  "goals": [[5, 6], [5, 3], [4, 3], [3, 3]],
  "meta": {
    "mode": "perimeter",
    "seed": 123456789,
    "goalDistance": 5,
    "attempts": 1,
    "relaxed": false
  }
}
```

A partir de ahí, `assignColorIndex` ordena los spawns por fila y columna. El orden de rangos es `(0,1) -> 0`, `(1,7) -> 1`, `(6,0) -> 2`, `(7,6) -> 3`, así que los jugadores A, B, C y D reciben `colorIndex` 1, 3, 2 y 0 respectivamente.

---

## 9. Casos límite

| Caso | Comportamiento esperado |
|---|---|
| `size = 8`, `n = 8`, `random` | Universo de 64 celdas; 8 spawns únicos; `D = 5`. |
| `size = 8`, `n = 8`, `perimeter` | Anillo de 24 celdas; 8 spawns únicos del borde sin esquinas, separados exactamente por 3 celdas; `D = 5`; nunca `INSUFFICIENT_CANDIDATES`. |
| `size = 8`, `n = 8`, `central` | Cuadrado `2..5`; 8 spawns en posiciones 2 y 3 de cada lado; margen suficiente. |
| `size = 16`, `n = 8` | `D = 10`; perímetro 56 y central 8 celdas de anillo; holgura amplia para goals. |
| Goals en esquinas | Permitido. I7 solo prohíbe que un goal coincida con un spawn, e I16 solo prohíbe alineación con el spawn propio. |
| Goal alineado con su spawn | Prohibido por I16: se descartan los candidatos con `g.r === spawn_i.r` o `g.c === spawn_i.c`. |
| Spawn en esquina | Permitido en `random`; prohibido en `perimeter` (I10), que además reparte los spawns de forma uniforme. `central` no usa esquinas con `n <= 4` (núcleo central o cruz); con `n >= 5` usa el anillo lateral del 4x4 en pares (sin esquinas) y el perímetro completo del 3x3 en impares (con esquinas). |
| `D` cerca del máximo | `D_max = 2*(size-1)` solo lo alcanzan pares de esquinas opuestas. Con `n > 2` no hay matching posible; el fallback baja la distancia y marca `relaxed = true`. En `perimeter`, como los spawns no pueden ser esquinas, `D_max` es directamente inalcanzable y también se relaja. |
| `D` fuera de rango en fallback | `distanceOrder` omite valores `< 2` o `> 2*(size-1)`; nunca se genera un `D_eff` inválido (I9). |
| Spawn y goal del mismo jugador | No pueden coincidir porque `D >= 2`; además I7 lo prohíbe explícitamente e I16 impide que estén en la misma fila o columna. |
| Goal igual a otro spawn | Imposible: todos los candidatos se filtran contra `spawnSet` antes de asignar (I7). |
| Simetría | No se garantiza para los goals. `random` puede producir configuraciones asimétricas; es válido. En `perimeter`, los spawns sí son equiespaciados en el anillo. |
| Tableros impares (`size = 9, 11, ...`) con `n >= 5` | `side = 3`, `lo = floor((size-3)/2)` y `hi = lo + 2`; los spawns ocupan las ocho celdas del perímetro del cuadrado 3x3, esquinas incluidas. |
| Tableros impares con `n <= 4` | Los spawns ocupan la cruz de cuatro celdas alrededor del centro: `(lo, lo+1)`, `(lo+1, hi)`, `(hi, lo+1)` y `(lo+1, lo)`, con `hi = lo + 2`; el centro `(lo+1, lo+1)` queda vacío. |
| Tableros pares con `n <= 4` | Los spawns se muestrean sin reemplazo de las cuatro casillas centrales `(size/2-1, size/2-1)`, `(size/2-1, size/2)`, `(size/2, size/2-1)` y `(size/2, size/2)`. |
| Semilla `0` | `mulberry32(0)` es válido y determinista; `seed >>> 0` produce `0`. |
| Semilla negativa | `mulberry32(-1)` normaliza con `>>> 0`; la secuencia es determinista. `meta.seed` conserva el valor recibido. |
| Semilla `null` con `Math.random` | No hay reproducibilidad; `meta.seed` debe ser `null`. El generador no debe fingir una semilla. |
| `maxAttempts = 1` y fallo de asignación | Se lanza `RETRY_EXHAUSTED` con `attempts: 1`; no se devuelve un resultado parcial. |
| `nodeBudget` muy bajo | La asignación devuelve `status: 'budget'`; se trata como intento fallido y puede acabar en `RETRY_EXHAUSTED`. No se relajan invariantes. |
| Estrategia futura con menos candidatos que `n` | Lanza `INSUFFICIENT_CANDIDATES`; el generador no la reintenta. |
| `n` distinto de 8 | El generador usa exactamente `playerCount`; no completa hasta 8. |

---

## 10. Matriz de pruebas (test vectors)

Todas las filas con `seed` numérica son deterministas. Las celdas marcadas **golden** se rellenan con el valor observado en la primera ejecución de referencia y pasan a ser aserciones exactas de `relaxed` y `attempts`.

| # | `size` | `n` | `mode` | `seed` | `D` base | Propiedades esperadas |
|---:|---:|---:|---|---:|---:|---|
| 1 | 8 | 2 | `random` | `0` | 5 | 2 spawns y 2 goals únicos; `d1 = 5`; sin solape; `relaxed` y `attempts` golden. |
| 2 | 8 | 4 | `perimeter` | `123456789` | 5 | 4/4 equiespaciados en el anillo de borde sin esquinas; `d1 = 5`; sin solape; `relaxed` y `attempts` golden. |
| 3 | 8 | 8 | `perimeter` | `42` | 5 | 8/8 equiespaciados cada 3 celdas del anillo; sin solape; `relaxed` y `attempts` golden. |
| 4 | 8 | 8 | `central` | `1` | 5 | 8/8 dentro de `2..5`; sin solape; `relaxed` y `attempts` golden. |
| 5 | 9 | 3 | `central` | `0xFFFFFFFF` | 5 | 3/3 en la cruz central con el centro vacío; `d1 = 5`; determinista con semilla máxima de 32 bits; `relaxed = false`, `attempts = 1`. |
| 6 | 10 | 5 | `random` | `-1` | 6 | 5/5; semilla negativa normalizada; `d1 = 6`; sin solape. |
| 7 | 12 | 6 | `perimeter` | `987654321` | 7 | 6/6 equiespaciados en un anillo de 40 celdas; `d1 = 7`; sin solape. |
| 8 | 13 | 8 | `central` | `7` | 8 | 8/8 dentro de `5..7`; `d1 = 8`; sin solape; `relaxed = false`, `attempts = 1`. |
| 9 | 15 | 7 | `random` | `555` | 9 | 7/7; `d1 = 9`; sin solape; `relaxed` y `attempts` golden. |
| 10 | 16 | 8 | `random` | `2026` | 10 | 8/8; `d1 = 10`; sin solape; `relaxed` y `attempts` golden. |
| 11 | 16 | 8 | `perimeter` | `9` | 10 | 8/8 equiespaciados en un anillo de 56 celdas; `d1 = 10`; sin solape. |
| 12 | 16 | 8 | `perimeter` | `123` | 10 | 8/8 equiespaciados en un anillo de 56 celdas; `d1 = 10`; sin solape. |
| 13 | 16 | 2 | `central` | `0` | 10 | 2/2 en las cuatro celdas centrales (`7..8`); `d1 = 10`; sin solape; `relaxed = false`, `attempts = 1`. |
| 14 | 8 | 8 | `random` | `1` | 5 | 8/8 desde 64 celdas; `d1 = 5`; uniformidad verificada por propiedades estadísticas, no por una salida única. |
| 15 | 8 | 2 | `central` | `2` | 5 | 2/2 en las cuatro celdas centrales (`3..4`); `d1 = 5`; sin solape; `relaxed = false`, `attempts = 1`. |
| 16 | 12 | 4 | `random` | `1..200` | 7 | 4 goals por semilla con cobertura de filas, columnas, bordes y zona interior; `d1 = 7`; sin solape. |

### 10.1 Propiedades invariantes

Con fast-check o con bucles deterministas sobre semillas fijas, comprobar para toda configuración válida:

```ts
for (const size of range(8, 16)) {
  for (const n of range(2, 8)) {
    for (const mode of ['random', 'central', 'perimeter'] as const) {
      for (const goalDistance of ['short', 'medium', 'long'] as const) {
        const seed = 1000 + size * 100 + n;
        const r1 = generateSpawnsAndGoals({
          size, playerCount: n, mode, goalDistance,
          rng: mulberry32(seed), seed,
        });
        const r2 = generateSpawnsAndGoals({
          size, playerCount: n, mode, goalDistance,
          rng: mulberry32(seed), seed,
        });

        assert.deepEqual(r1, r2);
        assert.equal(r1.spawns.length, n);
        assert.equal(r1.goals.length, n);
        assert.equal(new Set(r1.spawns.map(String)).size, n);
        assert.equal(new Set(r1.goals.map(String)).size, n);

        const spawnSet = new Set(r1.spawns.map(String));
        for (const goal of r1.goals) {
          assert(!spawnSet.has(String(goal)));
        }

        for (let i = 0; i < n; i++) {
          assert.equal(
            dist(r1.spawns[i], r1.goals[i]),
            r1.meta.goalDistance
          );
        }
        assert(r1.meta.goalDistance >= 2);
        assert(r1.meta.goalDistance <= 2 * (size - 1));
        assert.equal(
          r1.meta.relaxed,
          r1.meta.goalDistance !== baseDistance(size, goalDistance)
        );
      }
    }
  }
}
```

Propiedades a cubrir:

1. I1-I17 para todas las combinaciones `size × n × mode × goalDistance` del rango nominal.
2. Misma semilla y mismos parámetros producen resultados profundamente iguales, incluido `meta`.
3. El RNG inyectado es la única fuente de aleatoriedad: sustituir `Math.random` por una función que lance un error y comprobar que la generación con `rng` inyectado sigue funcionando.
4. `seed: null` con `Math.random` simulado produce `meta.seed === null` y resultados reproducibles bajo el mismo mock.
5. No mutación: congelar los arrays de entrada y comprobar que no cambian; comprobar que el resultado no comparte referencias con el universo interno.
6. Modo `perimeter`: todos los spawns en el borde sin esquina y separaciones consecutivas del anillo dentro de `[floor(L/n), ceil(L/n)]`, con diferencia máxima de 1 celda.
7. Modo `central`: todos los spawns en `centralSpawnCells(size, n)` (cruz en impares o 2x2 central en pares con `n <= 4`; perímetro 3x3 en impares o laterales 4x4 en pares con `n >= 5`).
8. Modo `random`: cobertura estadística aproximada de celdas y comprobación de unicidad.
9. Fallback: con spawns fabricados que fallen en `D` base, verificar que `goalDistance` cambia y `relaxed === true`.
10. Presupuesto: `nodeBudget` bajo produce `status: 'budget'` en el asignador y `RETRY_EXHAUSTED` en el generador con `maxAttempts = 1`.
11. I13: `sampleWithoutReplacement` con `count` negativo, no entero o `NaN` lanza `INSUFFICIENT_CANDIDATES` sin consumir RNG; con `count = 0` devuelve `[]`.
12. I14: un RNG que devuelve siempre `1` mantiene el índice en `[i, |pool|)` y produce `count` celdas válidas y distintas.
13. I15: al omitir presupuestos se usan `32` y `20000`; los valores no enteros o `<= 0` se normalizan sin lanzar `INVALID_ATTEMPTS`.
14. Distribución de metas: con semillas fijas, las goals aparecen en varias filas y columnas (incluidas la fila inferior y la zona interior), sin concentrarse en la fila 0; se comprueban además unicidad, equidistancia, ausencia de solape con spawns y que ninguna meta comparte fila ni columna con su spawn (I16).

### 10.2 Pruebas de error

| Entrada | Error esperado |
|---|---|
| `size = 7` | `InvalidConfigError` con `code = 'INVALID_SIZE'`. |
| `size = 17` | `InvalidConfigError` con `code = 'INVALID_SIZE'`. |
| `size = 8.5` | `InvalidConfigError` con `code = 'INVALID_SIZE'`. |
| `n = 1` | `InvalidConfigError` con `code = 'INVALID_PLAYER_COUNT'`. |
| `n = 9` | `InvalidConfigError` con `code = 'INVALID_PLAYER_COUNT'`. |
| `n = 2.5` | `InvalidConfigError` con `code = 'INVALID_PLAYER_COUNT'`. |
| `mode = 'diagonal'` | `InvalidConfigError` con `code = 'UNKNOWN_MODE'`. |
| Estrategia de prueba con universo menor que `n` | `SpawnGenerationError` con `code = 'INSUFFICIENT_CANDIDATES'`. |
| `maxAttempts = 1` con asignación forzada a fallar | `SpawnGenerationError` con `code = 'RETRY_EXHAUSTED'`. |
| Violación inyectada de I7 en un resultado de prueba | `SpawnGenerationError` con `code = 'INVARIANT_VIOLATION'`. |
| Violación inyectada de I16 en un resultado de prueba | `SpawnGenerationError` con `code = 'INVARIANT_VIOLATION'`. |

En todas las pruebas de error se comprueba además que no se ha creado ni modificado ninguna sala, que no se ha emitido estado público y que el error incluye `details` suficiente para diagnosticar la configuración.
