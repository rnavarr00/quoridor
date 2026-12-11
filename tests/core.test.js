import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GameEngine,
  computeLegalMoves,
  hasPath,
  wallsCross,
  mulberry32,
  generateSpawnsAndGoals,
  centralCoreCells,
  centralSideCells,
  centralSpawnCells,
  centralSquareBounds,
  perimeterRingCells,
  perimeterSpawnCells,
  sampleWithoutReplacement,
  goalDistance,
  DEFAULT_CONFIG,
  DEFAULT_MAX_ATTEMPTS,
  DEFAULT_NODE_BUDGET,
  CASUAL_CONFIG,
  LOCAL_DEFAULT_CONFIG as CORE_LOCAL_DEFAULT_CONFIG,
  SPAWN_MODES,
  manhattan,
  cellKey,
  validateConfig,
  PLAYER_COLORS as CORE_PLAYER_COLORS,
} from '../src/core/index.js';
import {
  colorHex,
  colorVar,
  configSummary,
  CREATE_DEFAULT_CONFIG,
  LOCAL_DEFAULT_CONFIG as UI_LOCAL_DEFAULT_CONFIG,
  PLAYER_COLORS,
  PLAYER_COLOR_NAMES,
  sanitizeConfig,
  SERVER_RESET_CONFIG,
} from '../public/js/state.js';

const CONFIG = {
  size: 8,
  maxPlayers: 2,
  wallsPerPlayer: 10,
  spawnMode: 'random',
  goalDistance: 'medium',
  turnSeconds: 30,
};

function engineWith(players, config = CONFIG) {
  return GameEngine.create(
    config,
    players.map((player, index) => ({ id: player.id, name: player.id.toUpperCase(), colorIndex: index })),
    {
      spawns: players.map((player) => player.spawn),
      goals: players.map((player) => player.goal),
    },
    123,
  );
}

function twoPlayers(overrides = {}) {
  return [
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 }, ...overrides.a },
    { id: 'b', spawn: { r: 6, c: 6 }, goal: { r: 7, c: 7 }, ...overrides.b },
  ];
}

test('movimiento simple y cambio de turno', () => {
  const engine = engineWith(twoPlayers());
  const result = engine.move('a', { r: 2, c: 3 });
  assert.equal(result.ok, true);
  assert.equal(result.events[0].type, 'MOVE');
  assert.equal(result.events.at(-1).type, 'TURN_CHANGED');
  assert.deepEqual(engine.getPlayer('a').pos, { r: 2, c: 3 });
  assert.equal(engine.getState().turnPlayerId, 'b');
});

test('no se puede mover fuera de turno ni a casilla ocupada', () => {
  const engine = engineWith(twoPlayers({ a: { spawn: { r: 3, c: 3 } }, b: { spawn: { r: 3, c: 4 } } }));
  assert.equal(engine.move('b', { r: 2, c: 4 }).error, 'NOT_YOUR_TURN');
  assert.equal(engine.move('a', { r: 3, c: 4 }).error, 'CELL_OCCUPIED');
  assert.equal(engine.move('a', { r: 9, c: 9 }).error, 'OUT_OF_BOARD');
  assert.deepEqual(engine.getPlayer('a').pos, { r: 3, c: 3 });
});

test('j1 hereda los movimientos de j2 cuando son adyacentes', () => {
  const engine = engineWith(twoPlayers({ b: { spawn: { r: 3, c: 4 } } }));
  const moves = computeLegalMoves(engine.getState(), 'a');
  const inherited = moves.find((move) => move.kind === 'inherited' && move.to.r === 3 && move.to.c === 5);
  assert.ok(inherited);
  assert.equal(inherited.via, 'b');
  assert.deepEqual(inherited.over, []);
  assert.ok(moves.some((move) => move.kind === 'step' && move.to.r === 2 && move.to.c === 3));
  const result = engine.move('a', { r: 3, c: 5 });
  assert.equal(result.ok, true);
  assert.equal(result.events[0].type, 'JUMP');
  assert.equal(result.events[0].kind, 'inherited');
  assert.equal(result.events[0].via, 'b');
  assert.deepEqual(result.events[0].over, []);
});

test('la herencia es transitiva a través de varios vecinos', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 7, c: 7 } },
    { id: 'c', spawn: { r: 3, c: 5 }, goal: { r: 0, c: 7 } },
  ]);
  const moves = computeLegalMoves(engine.getState(), 'a');
  const inherited = moves.find((move) => move.to.r === 3 && move.to.c === 6);
  assert.ok(inherited);
  assert.equal(inherited.kind, 'inherited');
  assert.equal(inherited.via, 'b');
  assert.equal(engine.move('a', { r: 3, c: 6 }).ok, true);
});

test('una pared entre j1 y j2 separa sus grupos', () => {
  const engine = engineWith(twoPlayers({ b: { spawn: { r: 3, c: 4 } } }));
  engine.state.walls.push({ orientation: 'V', x: 3, y: 3 });
  const moves = computeLegalMoves(engine.getState(), 'a');
  assert.ok(!moves.some((move) => move.to.r === 3 && move.to.c === 5));
  assert.equal(engine.move('a', { r: 3, c: 5 }).error, 'NOT_ADJACENT');
  assert.ok(moves.some((move) => move.kind === 'step' && move.to.r === 2 && move.to.c === 3));
});

test('la herencia puede rodear una pared por otra ruta de fichas', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 7, c: 7 } },
    { id: 'c', spawn: { r: 2, c: 3 }, goal: { r: 0, c: 7 } },
    { id: 'd', spawn: { r: 2, c: 4 }, goal: { r: 7, c: 0 } },
  ]);
  engine.state.walls.push({ orientation: 'V', x: 3, y: 3 });
  const moves = computeLegalMoves(engine.getState(), 'a');
  const inherited = moves.find((move) => move.to.r === 3 && move.to.c === 5);
  assert.ok(inherited);
  assert.equal(inherited.kind, 'inherited');
  assert.equal(inherited.via, 'c');
});

test('los fantasmas no transmiten movimientos pero sí sirven de destino', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 4, c: 3 }, goal: { r: 7, c: 7 } },
    { id: 'g', spawn: { r: 3, c: 4 }, goal: { r: 0, c: 7 } },
  ]);
  engine.setGhost('g', true);
  const moves = computeLegalMoves(engine.getState(), 'a');
  assert.ok(moves.some((move) => move.kind === 'step' && move.to.r === 3 && move.to.c === 4));
  assert.ok(moves.some((move) => move.kind === 'inherited' && move.via === 'b'));
  assert.ok(!moves.some((move) => move.via === 'g'));
});

test('los destinos ocupados por fichas activas nunca se heredan', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 7, c: 7 } },
    { id: 'c', spawn: { r: 3, c: 5 }, goal: { r: 0, c: 7 } },
  ]);
  const moves = computeLegalMoves(engine.getState(), 'a');
  assert.ok(!moves.some((move) => move.to.r === 3 && (move.to.c === 4 || move.to.c === 5)));
});

test('simple:true devuelve solo pasos locales', () => {
  const engine = engineWith(twoPlayers({ b: { spawn: { r: 3, c: 4 } } }));
  const simple = computeLegalMoves(engine.getState(), 'a', { simple: true });
  assert.ok(simple.length > 0);
  assert.ok(simple.every((move) => move.kind === 'step'));
  assert.ok(!simple.some((move) => move.to.r === 3 && move.to.c === 5));
});

test('la proveniencia es determinista cuando hay dos rutas', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 2 }, goal: { r: 7, c: 7 } },
    { id: 'c', spawn: { r: 2, c: 3 }, goal: { r: 0, c: 7 } },
  ]);
  const moves = computeLegalMoves(engine.getState(), 'a');
  const shared = moves.find((move) => move.to.r === 2 && move.to.c === 2);
  assert.ok(shared);
  assert.equal(shared.via, 'c');
});

test('meta propia y meta ajena se alcanzan con movimientos heredados', () => {
  const win = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 3, c: 5 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 7, c: 7 } },
  ]);
  const won = win.move('a', { r: 3, c: 5 });
  assert.equal(won.ok, true);
  assert.equal(won.events[0].type, 'JUMP');
  assert.ok(won.events.some((event) => event.type === 'PLAYER_WON'));

  const camping = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 3, c: 5 } },
  ]);
  const entered = camping.move('a', { r: 3, c: 5 });
  assert.ok(entered.events.some((event) => event.type === 'CAMPING_ENTERED'));
  assert.deepEqual(camping.getPlayer('a').camping, { goalOwnerId: 'b', turnsOnGoal: 1 });
});

test('meta propia termina la partida', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 0, c: 1 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 7, c: 7 }, goal: { r: 7, c: 6 } },
  ]);
  const result = engine.move('a', { r: 0, c: 0 });
  assert.equal(result.ok, true);
  assert.equal(result.events.at(-1).type, 'PLAYER_WON');
  assert.equal(engine.isFinished(), true);
  assert.equal(engine.getWinner(), 'a');
});

test('camping en meta ajena obliga a salir y prohíbe pared', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 5 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 6, c: 6 }, goal: { r: 3, c: 6 } },
  ]);
  const enter = engine.move('a', { r: 3, c: 6 });
  assert.equal(enter.ok, true);
  assert.equal(enter.events.some((event) => event.type === 'CAMPING_ENTERED'), true);
  assert.deepEqual(engine.getPlayer('a').camping, { goalOwnerId: 'b', turnsOnGoal: 1 });

  engine.autoMove('b', () => 0);
  assert.equal(engine.getState().turnPlayerId, 'a');
  assert.equal(engine.placeWall('a', 'H', 0, 0).error, 'CAMPING_NO_WALL');
  assert.equal(engine.move('a', { r: 3, c: 6 }).error, 'CAMPING_FORCED_MOVE');
  const exit = engine.move('a', { r: 2, c: 6 });
  assert.equal(exit.ok, true);
  assert.equal(engine.getPlayer('a').camping, null);
});

test('anti-encierro rechaza la pared que deja sin camino', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 0, c: 0 }, goal: { r: 7, c: 7 } },
    { id: 'b', spawn: { r: 7, c: 0 }, goal: { r: 0, c: 7 } },
  ]);
  assert.equal(engine.placeWall('a', 'H', 0, 0).ok, true);
  engine.state.turnPlayerId = 'a';
  assert.equal(engine.wallError({ orientation: 'V', x: 1, y: 0 }), 'NO_PATH');
  assert.equal(hasPath({ r: 0, c: 0 }, { r: 7, c: 7 }, [{ orientation: 'H', x: 0, y: 0 }, { orientation: 'V', x: 1, y: 0 }], 8), false);
});

test('la pared conserva el jugador que la colocó', () => {
  const engine = engineWith(twoPlayers());
  const result = engine.placeWall('a', 'H', 0, 0);
  assert.equal(result.ok, true);
  assert.deepEqual(engine.getState().walls[0], { orientation: 'H', x: 0, y: 0, playerId: 'a' });
  assert.deepEqual(result.events[0].wall, { orientation: 'H', x: 0, y: 0, playerId: 'a' });
});

test('colisiones de paredes: solape, L permitida y cruce', () => {
  const engine = engineWith(twoPlayers());
  engine.state.walls.push({ orientation: 'H', x: 2, y: 2 });
  assert.equal(engine.wallError({ orientation: 'H', x: 3, y: 2 }), 'WALL_OVERLAP');
  assert.equal(engine.wallError({ orientation: 'V', x: 2, y: 2 }), 'WALL_CROSS');
  assert.equal(engine.wallError({ orientation: 'V', x: 3, y: 2 }), null);
  assert.equal(engine.wallError({ orientation: 'H', x: 1, y: 3 }), null);
  engine.state.walls.push({ orientation: 'V', x: 2, y: 1 });
  assert.equal(engine.wallError({ orientation: 'V', x: 2, y: 1 }), 'WALL_OVERLAP');
  engine.state.walls.length = 0;
  engine.state.walls.push({ orientation: 'H', x: 1, y: 1 });
  assert.equal(engine.wallError({ orientation: 'V', x: 2, y: 0 }), null);
  assert.equal(engine.wallError({ orientation: 'V', x: 1, y: 1 }), 'WALL_CROSS');
});

test('autopase por timeout mueve y avanza turno', () => {
  const engine = engineWith(twoPlayers());
  const result = engine.autoMove('a', () => 0);
  assert.equal(result.ok, true);
  assert.ok(result.events.some((event) => event.type === 'MOVE' || event.type === 'TURN_CHANGED'));
  assert.equal(engine.getState().turnPlayerId, 'b');
});

test('desconexión convierte en fantasma y declara ganador al último activo', () => {
  const engine = engineWith(twoPlayers());
  const result = engine.setGhost('b', true);
  assert.equal(result.ok, true);
  assert.equal(engine.isFinished(), true);
  assert.equal(engine.getWinner(), 'a');
  assert.equal(engine.getPlayer('b').ghost, true);
});

test('reconexión reubica si la celda está ocupada', () => {
  const engine = engineWith(twoPlayers({ b: { spawn: { r: 3, c: 4 } } }));
  const bPlayer = engine.getPlayer('b');
  bPlayer.ghost = true;
  bPlayer.connected = false;
  assert.equal(engine.move('a', { r: 3, c: 4 }).ok, true);
  engine.setGhost('b', false);
  const b = engine.getPlayer('b');
  assert.equal(b.ghost, false);
  assert.ok(b.pos.r !== 3 || b.pos.c !== 4);
  assert.ok(!engine.getState().players.some((player) => player.id !== 'b' && !player.ghost && player.pos.r === b.pos.r && player.pos.c === b.pos.c));
});

test('generación de spawns invariantes en todos los tamaños y modos', () => {
  for (const size of [8, 9, 12, 16]) {
    for (const mode of SPAWN_MODES) {
      for (const playerCount of [2, 4, 8]) {
        const rng = mulberry32(size * 1000 + playerCount * 10 + mode.length);
        const result = generateSpawnsAndGoals({ size, playerCount, mode, rng, seed: 7 });
        assert.equal(result.spawns.length, playerCount);
        assert.equal(result.goals.length, playerCount);
        assert.equal(new Set(result.spawns.map(cellKey)).size, playerCount);
        assert.equal(new Set(result.goals.map(cellKey)).size, playerCount);
        const spawnKeys = new Set(result.spawns.map(cellKey));
        assert.ok(result.goals.every((goal) => !spawnKeys.has(cellKey(goal))));
        assert.ok(result.meta.goalDistance >= 2 && result.meta.goalDistance <= 2 * (size - 1));
        assert.equal(result.meta.relaxed, result.meta.goalDistance !== goalDistance(size));
        for (let i = 0; i < playerCount; i += 1) {
          assert.equal(manhattan(result.spawns[i], result.goals[i]), result.meta.goalDistance);
          assert.notEqual(result.goals[i].r, result.spawns[i].r);
          assert.notEqual(result.goals[i].c, result.spawns[i].c);
          if (mode === 'perimeter') {
            const cell = result.spawns[i];
            const border = cell.r === 0 || cell.c === 0 || cell.r === size - 1 || cell.c === size - 1;
            const corner = (cell.r === 0 || cell.r === size - 1) && (cell.c === 0 || cell.c === size - 1);
            assert.ok(border && !corner);
          }
          if (mode === 'central') {
            const sideCells = new Set(centralSpawnCells(size, playerCount).map(cellKey));
            assert.ok(sideCells.has(cellKey(result.spawns[i])));
          }
        }
      }
    }
  }
});

test('distancia de meta: presets corta, media y larga', () => {
  const expected = {
    short: [4, 4, 5, 5, 5, 6, 6, 7, 7],
    medium: [5, 5, 6, 7, 7, 8, 8, 9, 10],
    long: [6, 7, 8, 9, 10, 10, 11, 12, 13],
  };
  for (const [preset, values] of Object.entries(expected)) {
    values.forEach((value, index) => {
      assert.equal(goalDistance(8 + index, preset), value);
    });
  }
  assert.equal(goalDistance(9), 5);
  assert.throws(() => goalDistance(9, 'huge'), /UNKNOWN_GOAL_DISTANCE/);
});

test('spawns respetan la distancia elegida y bloquean la victoria en el primer movimiento', () => {
  for (const preset of ['short', 'medium', 'long']) {
    for (const size of [8, 9, 12, 16]) {
      for (const mode of SPAWN_MODES) {
        for (const playerCount of [2, 4, 8]) {
          const seed = size * 10000 + playerCount * 100 + mode.length * 10 + preset.length;
          const result = generateSpawnsAndGoals({
            size,
            playerCount,
            mode,
            goalDistance: preset,
            rng: mulberry32(seed),
            seed,
            maxAttempts: 64,
            nodeBudget: 50000,
          });
          const base = goalDistance(size, preset);
          if (preset === 'short') assert.ok(result.meta.goalDistance >= base);
          if (preset === 'long') assert.ok(result.meta.goalDistance <= base);
          assert.equal(result.meta.relaxed, result.meta.goalDistance !== base);
          assert.equal(new Set(result.goals.map(cellKey)).size, playerCount);
          assert.equal(new Set(result.spawns.map(cellKey)).size, playerCount);

          const state = {
            config: { size },
            walls: [],
            players: result.spawns.map((pos, index) => ({
              id: `spawn-${index}`,
              pos,
              colorIndex: index,
              ghost: false,
              connected: true,
            })),
            status: 'playing',
            turnPlayerId: null,
          };
          for (let index = 0; index < playerCount; index += 1) {
            const goalKey = cellKey(result.goals[index]);
            assert.equal(manhattan(result.spawns[index], result.goals[index]), result.meta.goalDistance);
            assert.ok(
              !computeLegalMoves(state, `spawn-${index}`).some((move) => cellKey(move.to) === goalKey),
              `${preset}/${size}/${mode}/${playerCount}: la meta ${index} es alcanzable en el primer movimiento`,
            );
          }
        }
      }
    }
  }
});

test('el estado del cliente normaliza y resume la distancia de meta', () => {
  assert.equal(sanitizeConfig({ goalDistance: 'short' }).goalDistance, 'short');
  assert.equal(sanitizeConfig({ goalDistance: 'huge' }).goalDistance, 'medium');
  assert.match(
    configSummary({ size: 9, maxPlayers: 2, wallsPerPlayer: 10, spawnMode: 'random', goalDistance: 'long' }),
    /Meta Larga/,
  );
});

test('central usa el perímetro 3x3 en impares y las posiciones laterales del 4x4 en pares', () => {
  for (let size = 8; size <= 16; size += 1) {
    const { lo, hi, side } = centralSquareBounds(size);
    const cells = centralSideCells(size);
    const keys = cells.map(cellKey);
    assert.equal(side, size % 2 === 0 ? 4 : 3);
    assert.equal(hi - lo, side - 1);
    assert.equal(keys.length, 8);
    assert.equal(new Set(keys).size, 8);
    assert.ok(cells.every((cell) => cell.r >= lo && cell.r <= hi && cell.c >= lo && cell.c <= hi));

    if (size % 2 === 0) {
      const expected = [lo + 1, lo + 2];
      assert.deepEqual(
        cells.filter((cell) => cell.r === lo).map((cell) => cell.c).sort((a, b) => a - b),
        expected,
      );
      assert.deepEqual(
        cells.filter((cell) => cell.r === hi).map((cell) => cell.c).sort((a, b) => a - b),
        expected,
      );
      assert.deepEqual(
        cells.filter((cell) => cell.c === lo).map((cell) => cell.r).sort((a, b) => a - b),
        expected,
      );
      assert.deepEqual(
        cells.filter((cell) => cell.c === hi).map((cell) => cell.r).sort((a, b) => a - b),
        expected,
      );
    } else {
      const perimeter = [];
      for (let c = lo; c <= hi; c += 1) perimeter.push({ r: lo, c });
      for (let r = lo + 1; r <= hi; r += 1) perimeter.push({ r, c: hi });
      for (let c = hi - 1; c >= lo; c -= 1) perimeter.push({ r: hi, c });
      for (let r = hi - 1; r > lo; r -= 1) perimeter.push({ r, c: lo });
      assert.deepEqual(new Set(keys), new Set(perimeter.map(cellKey)));
      assert.ok(cells.some((cell) => cell.r === lo && cell.c === lo));
      assert.ok(cells.some((cell) => cell.r === hi && cell.c === hi));
    }
  }
});

test('central con 4 jugadores o menos usa la cruz en impares y el 2x2 central en pares', () => {
  for (let size = 8; size <= 16; size += 1) {
    const core = centralCoreCells(size);
    assert.equal(core.length, 4);
    assert.equal(new Set(core.map(cellKey)).size, 4);
    assert.deepEqual(centralSpawnCells(size, 2), core);
    assert.deepEqual(centralSpawnCells(size, 4), core);
    assert.deepEqual(centralSpawnCells(size, 5), centralSideCells(size));
    assert.deepEqual(centralSpawnCells(size, 8), centralSideCells(size));

    if (size % 2 === 0) {
      const a = size / 2 - 1;
      const b = size / 2;
      assert.deepEqual(core, [
        { r: a, c: a },
        { r: a, c: b },
        { r: b, c: a },
        { r: b, c: b },
      ]);
    } else {
      const center = (size - 1) / 2;
      assert.ok(!core.some((cell) => cell.r === center && cell.c === center));
      for (const cell of core) {
        assert.equal(Math.abs(cell.r - center) + Math.abs(cell.c - center), 1);
      }
    }
  }
});

test('perimeter reparte los spawns de forma uniforme por el anillo de borde', () => {
  for (let size = 8; size <= 16; size += 1) {
    const ring = perimeterRingCells(size);
    const ringIndex = new Map(ring.map((cell, index) => [cellKey(cell), index]));
    assert.equal(ring.length, 4 * (size - 2));
    for (let count = 2; count <= 8; count += 1) {
      const cells = perimeterSpawnCells(size, count, mulberry32(size * 100 + count));
      const indices = cells.map((cell) => ringIndex.get(cellKey(cell)));
      assert.equal(indices.length, count);
      assert.equal(new Set(indices).size, count);
      const gaps = indices.map((index, i) => (
        indices[(i + 1) % count] - index + ring.length
      ) % ring.length);
      assert.ok(gaps.every((gap) => gap >= Math.floor(ring.length / count)));
      assert.ok(gaps.every((gap) => gap <= Math.ceil(ring.length / count)));
      assert.ok(Math.max(...gaps) - Math.min(...gaps) <= 1);
    }
  }
});

test('perimeter valida el número de spawns contra el anillo', () => {
  const rng = mulberry32(1);
  assert.throws(() => perimeterSpawnCells(8, -1, rng), /INSUFFICIENT_CANDIDATES/);
  assert.throws(() => perimeterSpawnCells(8, 1.5, rng), /INSUFFICIENT_CANDIDATES/);
  assert.throws(
    () => perimeterSpawnCells(8, perimeterRingCells(8).length + 1, rng),
    /INSUFFICIENT_CANDIDATES/,
  );
  assert.deepEqual(perimeterSpawnCells(8, 0, rng), []);
});

test('spawns centrales deterministas con la misma semilla', () => {
  const options = { size: 12, playerCount: 8, mode: 'central', seed: 123 };
  const first = generateSpawnsAndGoals({ ...options, rng: mulberry32(123) });
  const second = generateSpawnsAndGoals({ ...options, rng: mulberry32(123) });
  assert.deepEqual(first, second);
});

test('spawns deterministas con la misma semilla', () => {
  const options = { size: 12, playerCount: 5, mode: 'random', seed: 99 };
  const first = generateSpawnsAndGoals({ ...options, rng: mulberry32(99) });
  const second = generateSpawnsAndGoals({ ...options, rng: mulberry32(99) });
  assert.deepEqual(first, second);
});

test('metas repartidas por el tablero en generaciones con semillas distintas', () => {
  const size = 12;
  const playerCount = 4;
  const rows = new Array(size).fill(0);
  const cols = new Array(size).fill(0);
  const sides = { top: 0, bottom: 0, left: 0, right: 0, interior: 0 };
  let total = 0;

  for (let seed = 1; seed <= 200; seed += 1) {
    const result = generateSpawnsAndGoals({ size, playerCount, mode: 'random', rng: mulberry32(seed), seed });
    const spawnKeys = new Set(result.spawns.map(cellKey));
    assert.equal(new Set(result.goals.map(cellKey)).size, playerCount);
    for (let i = 0; i < playerCount; i += 1) {
      const goal = result.goals[i];
      assert.ok(!spawnKeys.has(cellKey(goal)));
      assert.equal(manhattan(result.spawns[i], goal), result.meta.goalDistance);
      rows[goal.r] += 1;
      cols[goal.c] += 1;
      if (goal.r === 0) sides.top += 1;
      else if (goal.r === size - 1) sides.bottom += 1;
      else if (goal.c === 0) sides.left += 1;
      else if (goal.c === size - 1) sides.right += 1;
      else sides.interior += 1;
      total += 1;
    }
  }

  assert.ok(rows.every((count) => count > 0), `filas sin metas: ${rows}`);
  assert.ok(cols.every((count) => count > 0), `columnas sin metas: ${cols}`);
  assert.ok(Math.max(...rows) < total * 0.4, `sesgo vertical: ${rows}`);
  assert.ok(Object.values(sides).every((count) => count > 0), JSON.stringify(sides));
  assert.ok(sides.interior > total * 0.25, JSON.stringify(sides));
});

test('las metas no comparten fila ni columna con su spawn', () => {
  for (let size = 8; size <= 16; size += 1) {
    for (const mode of SPAWN_MODES) {
      for (let playerCount = 2; playerCount <= 8; playerCount += 1) {
        const seed = size * 100000 + playerCount * 100 + mode.length * 7;
        const result = generateSpawnsAndGoals({
          size,
          playerCount,
          mode,
          rng: mulberry32(seed),
          seed,
        });
        for (let i = 0; i < playerCount; i += 1) {
          assert.notEqual(
            result.goals[i].r,
            result.spawns[i].r,
            `meta en la misma fila (${mode}, size ${size}, ${playerCount} jugadores, índice ${i})`,
          );
          assert.notEqual(
            result.goals[i].c,
            result.spawns[i].c,
            `meta en la misma columna (${mode}, size ${size}, ${playerCount} jugadores, índice ${i})`,
          );
        }
      }
    }
  }
});

test('errores de configuración del generador', () => {
  assert.throws(() => generateSpawnsAndGoals({ size: 7, playerCount: 2 }), /INVALID_SIZE/);
  assert.throws(() => generateSpawnsAndGoals({ size: 17, playerCount: 2 }), /INVALID_SIZE/);
  assert.throws(() => generateSpawnsAndGoals({ size: 9, playerCount: 1 }), /INVALID_PLAYER_COUNT/);
  assert.throws(() => generateSpawnsAndGoals({ size: 9, playerCount: 2, mode: 'diagonal' }), /UNKNOWN_MODE/);
});

test('cruce de paredes solo con el mismo ancla', () => {
  const diagonal = { orientation: 'V', x: 2, y: 0 };
  const anchor = { orientation: 'H', x: 1, y: 1 };
  assert.equal(wallsCross(anchor, diagonal), false);
  assert.equal(wallsCross(anchor, { orientation: 'V', x: 1, y: 1 }), true);

  const engine = engineWith(twoPlayers());
  engine.state.walls.push({ orientation: 'H', x: 0, y: 0 });
  assert.equal(engine.wallError({ orientation: 'V', x: 0, y: 0 }), 'WALL_CROSS');
  assert.equal(engine.wallError({ orientation: 'V', x: 2, y: 0 }), null);
});

test('una pared no crea destinos heredados más allá de la ficha', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 3, c: 3 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 3, c: 4 }, goal: { r: 7, c: 7 } },
    { id: 'c', spawn: { r: 3, c: 5 }, goal: { r: 0, c: 7 } },
  ]);
  engine.state.walls.push({ orientation: 'V', x: 5, y: 3 });
  const moves = computeLegalMoves(engine.getState(), 'a');
  assert.ok(!moves.some((move) => move.to.r === 3 && move.to.c === 6));
});

test('setGhost no muta una partida terminada', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 0, c: 1 }, goal: { r: 0, c: 0 } },
    { id: 'b', spawn: { r: 7, c: 7 }, goal: { r: 7, c: 6 } },
  ]);
  assert.equal(engine.move('a', { r: 0, c: 0 }).ok, true);
  const before = engine.getState();
  assert.equal(engine.setGhost('b', true).error, 'GAME_FINISHED');
  assert.equal(engine.setGhost('a', false).error, 'GAME_FINISHED');
  assert.deepEqual(engine.getState(), before);
});

test('getDistances calcula la distancia BFS con paredes', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 0, c: 0 }, goal: { r: 0, c: 1 } },
    { id: 'b', spawn: { r: 7, c: 7 }, goal: { r: 7, c: 6 } },
  ]);
  assert.deepEqual(engine.getDistances(), [
    { id: 'a', distance: 1 },
    { id: 'b', distance: 1 },
  ]);
  engine.state.walls.push({ orientation: 'V', x: 0, y: 0 });
  assert.deepEqual(engine.getDistances(), [
    { id: 'a', distance: 5 },
    { id: 'b', distance: 1 },
  ]);
  engine.state.walls.push({ orientation: 'H', x: 0, y: 0 });
  assert.deepEqual(engine.getDistances(), [
    { id: 'a', distance: null },
    { id: 'b', distance: 1 },
  ]);
});

test('hasAnyWallPlacement y turnSecondsFor reducen el turno a 15 s', () => {
  const engine = engineWith(twoPlayers());
  assert.equal(engine.hasAnyWallPlacement(), true);
  assert.equal(engine.turnSecondsFor('a'), 30);
  assert.equal(engine.turnSecondsFor('b'), 30);
  engine.getPlayer('a').wallsLeft = 0;
  assert.equal(engine.turnSecondsFor('a'), 15);
  assert.equal(engine.turnSecondsFor('b'), 30);
  engine.getPlayer('a').wallsLeft = 10;
  const size = engine.state.config.size;
  for (let y = 0; y < size - 1; y += 1) {
    for (let x = 0; x < size - 1; x += 1) {
      engine.state.walls.push({ orientation: 'H', x, y });
      engine.state.walls.push({ orientation: 'V', x, y });
    }
  }
  assert.equal(engine.hasAnyWallPlacement(), false);
  assert.equal(engine.turnSecondsFor('a'), 15);
  assert.equal(engine.turnSecondsFor('b'), 15);
  assert.equal(engine.turnSecondsFor('missing'), 30);
});

test('getDistances ignora fichas y saltos intermedios', () => {
  const engine = engineWith([
    { id: 'a', spawn: { r: 0, c: 0 }, goal: { r: 0, c: 2 } },
    { id: 'b', spawn: { r: 0, c: 1 }, goal: { r: 7, c: 7 } },
  ]);
  assert.deepEqual(engine.getDistances(), [
    { id: 'a', distance: 2 },
    { id: 'b', distance: 13 },
  ]);
});

test('ocho jugadores completan un ciclo de turnos', () => {
  const players = Array.from({ length: 8 }, (_, index) => ({
    id: `p${index}`,
    spawn: { r: 0, c: index },
    goal: { r: 7, c: index },
  }));
  const engine = engineWith(players, { ...CONFIG, maxPlayers: 8 });
  const seen = [];
  for (let i = 0; i < 8; i += 1) {
    const id = engine.getState().turnPlayerId;
    seen.push(id);
    const result = engine.autoMove(id, () => 0);
    assert.equal(result.ok, true);
    assert.equal(result.events.at(-1).type, 'TURN_CHANGED');
  }
  assert.deepEqual(seen, players.map((player) => player.id));
  assert.equal(engine.getState().turnNumber, 9);
  assert.equal(engine.getState().turnPlayerId, 'p0');
});

test('partidas con la misma semilla y secuencia son idénticas', () => {
  const build = () => {
    const spawn = generateSpawnsAndGoals({
      size: 8,
      playerCount: 4,
      mode: 'perimeter',
      rng: mulberry32(2026),
      seed: 2026,
    });
    const players = spawn.spawns.map((cell, index) => ({
      id: `p${index}`,
      spawn: { r: cell.r, c: cell.c },
      goal: { r: spawn.goals[index].r, c: spawn.goals[index].c },
    }));
    return engineWith(players, { ...CONFIG, maxPlayers: 4 });
  };
  const first = build();
  const second = build();
  for (let i = 0; i < 3; i += 1) {
    const id = first.getState().turnPlayerId;
    assert.equal(id, second.getState().turnPlayerId);
    assert.equal(first.autoMove(id, mulberry32(500 + i)).ok, true);
    assert.equal(second.autoMove(id, mulberry32(500 + i)).ok, true);
  }
  assert.deepEqual(first.getState(), second.getState());
});

test('sampleWithoutReplacement valida count y acota el índice del RNG', () => {
  const universe = [{ r: 0, c: 0 }, { r: 0, c: 1 }, { r: 0, c: 2 }];
  let calls = 0;
  const counting = () => {
    calls += 1;
    return 1;
  };
  for (const count of [-1, 1.5, NaN, undefined]) {
    assert.throws(
      () => sampleWithoutReplacement(universe, count, counting),
      (error) => error.code === 'INSUFFICIENT_CANDIDATES',
    );
  }
  assert.equal(calls, 0);
  assert.deepEqual(sampleWithoutReplacement(universe, 0, counting), []);
  assert.equal(calls, 0);
  const sampled = sampleWithoutReplacement(universe, 3, counting);
  assert.equal(sampled.length, 3);
  assert.equal(new Set(sampled.map(cellKey)).size, 3);
  assert.equal(calls, 3);
});

test('presupuestos por defecto y normalización sin INVALID_ATTEMPTS', () => {
  assert.equal(DEFAULT_MAX_ATTEMPTS, 32);
  assert.equal(DEFAULT_NODE_BUDGET, 20000);
  const options = { size: 8, playerCount: 2, mode: 'random' };
  const base = generateSpawnsAndGoals({ ...options, rng: mulberry32(1) });
  const normalized = generateSpawnsAndGoals({
    ...options,
    rng: mulberry32(1),
    maxAttempts: -3,
    nodeBudget: 1.5,
  });
  assert.deepEqual(base, normalized);
});

test('los valores por defecto usan un tablero 8x8', () => {
  assert.equal(DEFAULT_CONFIG.size, 8);
  assert.equal(CORE_LOCAL_DEFAULT_CONFIG.size, 8);
  assert.equal(CASUAL_CONFIG.size, 8);
  assert.equal(CREATE_DEFAULT_CONFIG.size, 8);
  assert.equal(UI_LOCAL_DEFAULT_CONFIG.size, 8);
  assert.equal(SERVER_RESET_CONFIG.size, 8);
});

test('la configuración exige al menos una pared por jugador', () => {
  const base = {
    size: 9,
    maxPlayers: 2,
    wallsPerPlayer: 1,
    spawnMode: 'random',
    goalDistance: 'medium',
    turnSeconds: 30,
  };
  assert.equal(validateConfig(base).ok, true);
  const result = validateConfig({ ...base, wallsPerPlayer: 0 });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'INVALID_CONFIG');
  assert.match(result.message, /entre 1 y 20/);
});

test('la configuración valida la distancia de meta', () => {
  assert.equal(validateConfig({ ...CONFIG, goalDistance: 'short' }).ok, true);
  assert.equal(validateConfig({ ...CONFIG, goalDistance: 'long' }).ok, true);
  const result = validateConfig({ ...CONFIG, goalDistance: 'huge' });
  assert.equal(result.ok, false);
  assert.equal(result.code, 'INVALID_CONFIG');
});

test('paleta de jugadores ofrece 8 colores diferenciados y accesibles', () => {
  const linear = (hex) => [1, 3, 5].map((start) => {
    const value = parseInt(hex.slice(start, start + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  const luminance = (hex) => {
    const [r, g, b] = linear(hex);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const toLab = (hex) => {
    const [r, g, b] = linear(hex);
    const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
    const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
    const f = (value) => (value > 0.008856 ? Math.cbrt(value) : 7.787 * value + 16 / 116);
    return [116 * f(y) - 16, 500 * (f(x) - f(y)), 200 * (f(y) - f(z))];
  };

  assert.equal(PLAYER_COLORS.length, 8);
  assert.deepEqual(PLAYER_COLOR_NAMES, [
    'Rojo',
    'Azul claro',
    'Azul oscuro',
    'Rosa',
    'Naranja',
    'Amarillo',
    'Verde claro',
    'Verde oscuro',
  ]);
  assert.equal(CORE_PLAYER_COLORS.length, PLAYER_COLORS.length);
  const contrast = (hex, other) => {
    const l1 = luminance(hex);
    const l2 = luminance(other);
    const [hi, lo] = l1 > l2 ? [l1, l2] : [l2, l1];
    return (hi + 0.05) / (lo + 0.05);
  };
  for (const [index, hex] of PLAYER_COLORS.entries()) {
    assert.match(hex, /^#[0-9A-F]{6}$/);
    assert.equal(CORE_PLAYER_COLORS[index].hex, hex);
    assert.equal(CORE_PLAYER_COLORS[index].name, PLAYER_COLOR_NAMES[index]);
    assert.ok(Math.max(contrast(hex, '#FFFFFF'), contrast(hex, '#000000')) >= 4.5, `${hex} no alcanza contraste 4.5:1`);
  }
  for (let first = 0; first < PLAYER_COLORS.length; first += 1) {
    for (let second = first + 1; second < PLAYER_COLORS.length; second += 1) {
      const a = toLab(PLAYER_COLORS[first]);
      const b = toLab(PLAYER_COLORS[second]);
      const distance = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      assert.ok(distance >= 20, `${PLAYER_COLORS[first]} y ${PLAYER_COLORS[second]} son demasiado parecidos (${distance.toFixed(1)})`);
    }
  }
  assert.equal(colorVar(0), 'var(--color-player-0)');
  assert.equal(colorVar(7), 'var(--color-player-7)');
  assert.equal(colorHex(7), PLAYER_COLORS[7]);
  assert.equal(colorVar(8), 'var(--color-player-0)');
  assert.equal(colorHex(-1), PLAYER_COLORS[0]);
});
