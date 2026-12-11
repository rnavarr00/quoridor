import { InvalidConfigError, SpawnGenerationError, invariant } from './errors.js';
import { cellKey, inBounds, manhattan } from './board.js';
import { GOAL_DISTANCE_MODES, SPAWN_MODES } from './constants.js';
import { computeLegalMoves } from './movement.js';

export const DEFAULT_MAX_ATTEMPTS = 32;
export const DEFAULT_NODE_BUDGET = 20000;

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const GOAL_DISTANCE_FACTORS = Object.freeze({
  short: 0.45,
  medium: 0.6,
  long: 0.8,
});

export function goalDistance(size, preset = 'medium') {
  const factor = GOAL_DISTANCE_FACTORS[preset];
  if (factor === undefined) throw new InvalidConfigError('UNKNOWN_GOAL_DISTANCE', { preset });
  return Math.min(2 * (size - 1), Math.max(2, Math.round(factor * size)));
}

function firstTurnReachableByPlayer(spawns, size) {
  const state = {
    config: { size },
    walls: [],
    players: spawns.map((pos, index) => ({
      id: `spawn-${index}`,
      pos,
      colorIndex: index,
      ghost: false,
      connected: true,
    })),
    status: 'playing',
    turnPlayerId: null,
  };
  return spawns.map((_, index) => new Set(
    computeLegalMoves(state, `spawn-${index}`).map((move) => cellKey(move.to)),
  ));
}

export function sampleWithoutReplacement(universe, count, rng) {
  if (!Number.isInteger(count) || count < 0) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', { count });
  }
  if (count > universe.length) {
    throw new SpawnGenerationError('INSUFFICIENT_CANDIDATES', {
      requested: count,
      available: universe.length,
    });
  }
  const pool = universe.slice();
  for (let i = 0; i < count; i += 1) {
    const span = pool.length - i;
    const j = i + Math.min(span - 1, Math.floor(rng() * span));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, count);
}

function allCells(size) {
  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) cells.push({ r, c });
  }
  return cells;
}

export class RandomSpawnStrategy {
  constructor() {
    this.mode = 'random';
  }

  generateCandidates(size, count, rng) {
    return sampleWithoutReplacement(allCells(size), count, rng);
  }
}

export function centralSquareBounds(size) {
  const side = size % 2 === 0 ? 4 : 3;
  const lo = Math.floor((size - side) / 2);
  return { lo, hi: lo + side - 1, side };
}

export function centralSideCells(size) {
  const { lo, hi, side } = centralSquareBounds(size);
  if (side === 3) {
    return [
      { r: lo, c: lo },
      { r: lo, c: lo + 1 },
      { r: lo, c: hi },
      { r: lo + 1, c: hi },
      { r: hi, c: hi },
      { r: hi, c: lo + 1 },
      { r: hi, c: lo },
      { r: lo + 1, c: lo },
    ];
  }
  const first = 1;
  const second = side - 2;
  return [
    { r: lo, c: lo + first },
    { r: lo, c: lo + second },
    { r: lo + first, c: hi },
    { r: lo + second, c: hi },
    { r: hi, c: lo + second },
    { r: hi, c: lo + first },
    { r: lo + second, c: lo },
    { r: lo + first, c: lo },
  ];
}

export function centralCoreCells(size) {
  if (size % 2 === 0) {
    const a = size / 2 - 1;
    const b = size / 2;
    return [
      { r: a, c: a },
      { r: a, c: b },
      { r: b, c: a },
      { r: b, c: b },
    ];
  }
  const { lo, hi } = centralSquareBounds(size);
  const mid = lo + 1;
  return [
    { r: lo, c: mid },
    { r: mid, c: hi },
    { r: hi, c: mid },
    { r: mid, c: lo },
  ];
}

export function centralSpawnCells(size, count) {
  return count <= 4 ? centralCoreCells(size) : centralSideCells(size);
}

export class CentralSpawnStrategy {
  constructor() {
    this.mode = 'central';
  }

  generateCandidates(size, count, rng) {
    return sampleWithoutReplacement(centralSpawnCells(size, count), count, rng);
  }
}

export function perimeterRingCells(size) {
  const cells = [];
  for (let c = 1; c <= size - 2; c += 1) cells.push({ r: 0, c });
  for (let r = 1; r <= size - 2; r += 1) cells.push({ r, c: size - 1 });
  for (let c = size - 2; c >= 1; c -= 1) cells.push({ r: size - 1, c });
  for (let r = size - 2; r >= 1; r -= 1) cells.push({ r, c: 0 });
  return cells;
}

export function perimeterSpawnCells(size, count, rng = Math.random) {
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
  const spawns = [];
  for (let i = 0; i < count; i += 1) {
    const index = (offset + Math.round((i * ring.length) / count)) % ring.length;
    spawns.push(ring[index]);
  }
  return spawns;
}

export class PerimeterSpawnStrategy {
  constructor() {
    this.mode = 'perimeter';
  }

  generateCandidates(size, count, rng) {
    return perimeterSpawnCells(size, count, rng);
  }
}

const STRATEGIES = new Map([
  ['random', new RandomSpawnStrategy()],
  ['central', new CentralSpawnStrategy()],
  ['perimeter', new PerimeterSpawnStrategy()],
]);

export function getSpawnStrategy(mode) {
  const strategy = STRATEGIES.get(mode);
  if (!strategy) throw new InvalidConfigError('UNKNOWN_MODE', { mode });
  return strategy;
}

export function registerSpawnStrategy(mode, strategy) {
  if (typeof mode !== 'string' || !strategy || typeof strategy.generateCandidates !== 'function') {
    throw new InvalidConfigError('INVALID_STRATEGY', { mode });
  }
  STRATEGIES.set(mode, strategy);
}

function validDistanceOrder(size, base, preset) {
  const max = 2 * (size - 1);
  if (preset === 'short') {
    const order = [];
    for (let distance = base; distance <= max; distance += 1) order.push(distance);
    return order;
  }
  if (preset === 'long') {
    const order = [];
    for (let distance = base; distance >= 2; distance -= 1) order.push(distance);
    return order;
  }
  const order = [base];
  for (let delta = 1; delta <= max; delta += 1) {
    const lower = base - delta;
    const upper = base + delta;
    if (lower >= 2) order.push(lower);
    if (upper <= max) order.push(upper);
  }
  return [...new Set(order)];
}

function candidatesAtDistance(spawn, distance, size, spawnSet, forbidden) {
  const cells = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const candidate = { r, c };
      if (!inBounds(candidate, size)) continue;
      if (candidate.r === spawn.r || candidate.c === spawn.c) continue;
      if (manhattan(spawn, candidate) !== distance) continue;
      const key = cellKey(candidate);
      if (spawnSet.has(key) || forbidden.has(key)) continue;
      cells.push(candidate);
    }
  }
  return cells;
}

function assignGoals(spawns, distance, size, nodeBudget, rng, forbiddenByPlayer) {
  const spawnSet = new Set(spawns.map(cellKey));
  const candidates = spawns.map((spawn, index) => {
    const options = candidatesAtDistance(spawn, distance, size, spawnSet, forbiddenByPlayer[index]);
    return sampleWithoutReplacement(options, options.length, rng);
  });
  if (candidates.some((list) => list.length === 0)) return null;

  const goals = new Array(spawns.length).fill(null);
  const used = new Set();
  let nodes = 0;
  let exhausted = false;

  function search(remaining) {
    if (!remaining.length) return true;
    nodes += 1;
    if (nodes > nodeBudget) {
      exhausted = true;
      return false;
    }

    let chosenIndex = -1;
    let chosenOptions = null;
    for (const index of remaining) {
      const options = candidates[index].filter((goal) => !used.has(cellKey(goal)));
      if (options.length === 0) return false;
      if (!chosenOptions || options.length < chosenOptions.length) {
        chosenIndex = index;
        chosenOptions = options;
      }
    }

    const nextRemaining = remaining.filter((index) => index !== chosenIndex);
    for (const option of chosenOptions) {
      const key = cellKey(option);
      used.add(key);
      goals[chosenIndex] = option;
      if (search(nextRemaining)) return true;
      goals[chosenIndex] = null;
      used.delete(key);
      if (exhausted) return false;
    }
    return false;
  }

  const indices = spawns.map((_, index) => index);
  const ok = search(indices);
  return ok && !exhausted ? goals : null;
}

export function generateSpawnsAndGoals(options = {}) {
  const {
    size,
    playerCount,
    mode = 'random',
    goalDistance: preset = 'medium',
    rng = Math.random,
    seed = null,
  } = options;
  const maxAttempts = Number.isInteger(options.maxAttempts) && options.maxAttempts > 0
    ? options.maxAttempts
    : DEFAULT_MAX_ATTEMPTS;
  const nodeBudget = Number.isInteger(options.nodeBudget) && options.nodeBudget > 0
    ? options.nodeBudget
    : DEFAULT_NODE_BUDGET;

  if (!Number.isInteger(size) || size < 8 || size > 16) {
    throw new InvalidConfigError('INVALID_SIZE', { size });
  }
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 8) {
    throw new InvalidConfigError('INVALID_PLAYER_COUNT', { playerCount });
  }
  if (!SPAWN_MODES.includes(mode)) {
    throw new InvalidConfigError('UNKNOWN_MODE', { mode });
  }
  if (!GOAL_DISTANCE_MODES.includes(preset)) {
    throw new InvalidConfigError('UNKNOWN_GOAL_DISTANCE', { preset });
  }
  if (typeof rng !== 'function') {
    throw new InvalidConfigError('INVALID_RNG');
  }
  const strategy = getSpawnStrategy(mode);
  const baseDistance = goalDistance(size, preset);
  const distanceOrder = validDistanceOrder(size, baseDistance, preset);
  let attempts = 0;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    attempts = attempt;
    const spawns = strategy.generateCandidates(size, playerCount, rng);
    invariant(new Set(spawns.map(cellKey)).size === spawns.length, 'duplicate spawn generated');
    invariant(spawns.every((spawn) => inBounds(spawn, size)), 'spawn out of bounds');
    const firstTurnReachable = firstTurnReachableByPlayer(spawns, size);

    for (const distance of distanceOrder) {
      const goals = assignGoals(spawns, distance, size, nodeBudget, rng, firstTurnReachable);
      if (!goals) continue;

      const spawnSet = new Set(spawns.map(cellKey));
      const goalSet = new Set(goals.map(cellKey));
      invariant(spawnSet.size === spawns.length, 'duplicate spawn');
      invariant(goalSet.size === goals.length, 'duplicate goal');
      invariant(![...goalSet].some((key) => spawnSet.has(key)), 'goal collides with spawn');
      invariant(goals.every((goal, index) => manhattan(spawns[index], goal) === distance), 'distance mismatch');
      invariant(
        goals.every((goal, index) => goal.r !== spawns[index].r && goal.c !== spawns[index].c),
        'goal aligned with spawn',
      );
      invariant(
        goals.every((goal, index) => !firstTurnReachable[index].has(cellKey(goal))),
        'goal reachable on first turn',
      );

      return {
        spawns,
        goals,
        meta: {
          mode,
          seed,
          goalDistance: distance,
          attempts,
          relaxed: distance !== baseDistance,
        },
      };
    }
  }

  throw new SpawnGenerationError('RETRY_EXHAUSTED', {
    size,
    playerCount,
    mode,
    maxAttempts,
    baseDistance,
  });
}

export function attachSpawnsToPlayers(players, result) {
  return players.map((player, index) => ({
    ...player,
    spawn: result.spawns[index],
    goal: result.goals[index],
  }));
}
