import {
  BoardState,
  DIR_VECTORS,
  LevelGoal,
  PulseEffect,
  Spark,
  SparkKind,
  TrailSegment,
  rotateCCW,
  rotateCW,
} from '../types/game';
import { soundEngine } from '../utils/sound';

const MAX_SPARKS = 60;
const MAX_TRAILS = 180;

export interface SimRuntime {
  tick: number;
  nextSparkId: number;
  sparks: Spark[];
  trails: TrailSegment[];
  pulses: PulseEffect[];
  /** Lantern visual warmth map keyed by "x,y", values 0..1 */
  lanternWarmth: Record<string, number>;
  /** Lantern recent hit timestamp for immediate bloom animation, keyed by "x,y" */
  lanternFlash: Record<string, number>;
  /** Last spark color that lit an open lantern, keyed by "x,y" */
  lanternLastColor: Record<string, SparkKind>;
  /** Last tick a matching spark reached each lantern, keyed by "x,y" */
  lanternLastMatchTick: Record<string, number>;
  /** Last tick any resonance stone successfully harmonized two sparks */
  lastResonanceTick: number;
}

export function createInitialRuntime(): SimRuntime {
  return {
    tick: 0,
    nextSparkId: 1,
    sparks: [],
    trails: [],
    pulses: [],
    lanternWarmth: {},
    lanternFlash: {},
    lanternLastColor: {},
    lanternLastMatchTick: {},
    lastResonanceTick: -1,
  };
}

/**
 * Checks whether the active guided level's musical/logical condition is currently fulfilled.
 */
export function checkLevelGoalMet(
  board: BoardState,
  runtime: SimRuntime,
  goal: LevelGoal | undefined
): boolean {
  if (!goal) return false;

  if (goal.requireResonance) {
    if (
      runtime.lastResonanceTick < 0 ||
      runtime.tick - runtime.lastResonanceTick > 16
    ) {
      return false;
    }
  }

  const targetKeys: string[] = [];
  const allLanternKeys: string[] = [];

  for (let y = 0; y < board.rows; y++) {
    for (let x = 0; x < board.cols; x++) {
      const cell = board.cells[y][x];
      if (cell.type === 'lantern') {
        const key = `${x},${y}`;
        allLanternKeys.push(key);
        if (cell.targetKind) {
          targetKeys.push(key);
        }
      }
    }
  }

  const requiredKeys = targetKeys.length > 0 ? targetKeys : allLanternKeys;
  if (requiredKeys.length === 0) return false;

  for (const key of requiredKeys) {
    const lastMatch = runtime.lanternLastMatchTick[key];
    if (lastMatch === undefined) return false;
    if (runtime.tick - lastMatch > 14) return false;
  }

  return true;
}

/**
 * Advances the simulation by exactly one discrete logical step.
 */
export function advanceSimulationTick(
  board: BoardState,
  runtime: SimRuntime,
  nowMs: number
): void {
  const { cols, rows, cells } = board;

  // Gently decay persistent lantern warmth over time so distributions & activity remain legible
  for (const key of Object.keys(runtime.lanternWarmth)) {
    const nextVal = runtime.lanternWarmth[key] * 0.96;
    if (nextVal < 0.01) {
      delete runtime.lanternWarmth[key];
    } else {
      runtime.lanternWarmth[key] = nextVal;
    }
  }

  const cellGroups = new Map<string, Spark[]>();
  for (const s of runtime.sparks) {
    if (s.x < 0 || s.x >= cols || s.y < 0 || s.y >= rows) continue;
    const key = `${s.x},${s.y}`;
    const list = cellGroups.get(key);
    if (list) {
      list.push(s);
    } else {
      cellGroups.set(key, [s]);
    }
  }

  const nextSparks: Spark[] = [];
  const spawnSpark = (
    fromX: number,
    fromY: number,
    dir: Spark['dir'],
    kind: Spark['kind'],
    age: number
  ) => {
    const vec = DIR_VECTORS[dir];
    const nx = fromX + vec.dx;
    const ny = fromY + vec.dy;
    nextSparks.push({
      id: runtime.nextSparkId++,
      fromX,
      fromY,
      x: nx,
      y: ny,
      dir,
      kind,
      age,
    });
    runtime.trails.push({
      x1: fromX,
      y1: fromY,
      x2: nx,
      y2: ny,
      kind,
      createdAt: nowMs,
    });
  };

  let playedToggleThisTick = false;
  let playedMismatchThisTick = false;

  for (const [key, group] of cellGroups.entries()) {
    const [cx, cy] = key.split(',').map(Number);
    const cell = cells[cy][cx];

    if (cell.type === 'wall') {
      runtime.pulses.push({ x: cx, y: cy, kind: 'miss', createdAt: nowMs });
      continue;
    }

    if (cell.type === 'lantern') {
      const target = cell.targetKind;
      const matching = target
        ? group.filter((s) => s.kind === target)
        : group;
      const rejected = target
        ? group.filter((s) => s.kind !== target)
        : [];

      if (matching.length > 0) {
        const hitKind = matching[0].kind;
        const prevWarmth = runtime.lanternWarmth[key] ?? 0;
        runtime.lanternWarmth[key] = Math.min(
          1,
          prevWarmth + 0.22 * matching.length
        );
        runtime.lanternFlash[key] = nowMs;
        runtime.lanternLastColor[key] = hitKind;
        runtime.lanternLastMatchTick[key] = runtime.tick;
        runtime.pulses.push({
          x: cx,
          y: cy,
          kind: hitKind,
          createdAt: nowMs,
        });
        soundEngine.playLanternChord(hitKind, cx, cy);
      }

      if (rejected.length > 0) {
        runtime.pulses.push({
          x: cx,
          y: cy,
          kind: 'mismatch',
          sparkKind: rejected[0].kind,
          createdAt: nowMs,
        });
        if (!playedMismatchThisTick && matching.length === 0) {
          soundEngine.playMismatch();
          playedMismatchThisTick = true;
        }
      }
      continue;
    }

    if (cell.type === 'resonance') {
      if (group.length >= 2) {
        // Two or more sparks arrive simultaneously -> lush minor chord + unified release
        const combinedKind = group[0].kind;
        spawnSpark(cx, cy, cell.dir, combinedKind, 0);
        runtime.lastResonanceTick = runtime.tick;
        runtime.pulses.push({
          x: cx,
          y: cy,
          kind: 'resonance',
          sparkKind: combinedKind,
          createdAt: nowMs,
        });
        soundEngine.playResonanceMinorChord(combinedKind);
      } else {
        runtime.pulses.push({
          x: cx,
          y: cy,
          kind: 'miss',
          createdAt: nowMs,
        });
      }
      continue;
    }

    for (const s of group) {
      if (s.age > 80) continue;

      switch (cell.type) {
        case 'empty':
        case 'source':
          spawnSpark(cx, cy, s.dir, s.kind, s.age + 1);
          break;

        case 'turn':
          spawnSpark(cx, cy, cell.dir, s.kind, s.age + 1);
          break;

        case 'toggle': {
          const outDir = cell.toggleState ? rotateCW(cell.dir) : cell.dir;
          cell.toggleState = !cell.toggleState;
          spawnSpark(cx, cy, outDir, s.kind, s.age + 1);
          if (!playedToggleThisTick) {
            soundEngine.playToggle();
            playedToggleThisTick = true;
          }
          break;
        }

        case 'split': {
          const leftDir = rotateCCW(cell.dir);
          const rightDir = rotateCW(cell.dir);
          spawnSpark(cx, cy, leftDir, s.kind, s.age + 1);
          spawnSpark(cx, cy, rightDir, s.kind, s.age + 1);
          break;
        }

        case 'prism':
          spawnSpark(cx, cy, s.dir, cell.sparkKind, s.age + 1);
          break;

        case 'filter': {
          const matches = s.kind === cell.sparkKind;
          const outDir = matches ? cell.dir : rotateCW(cell.dir);
          spawnSpark(cx, cy, outDir, s.kind, s.age + 1);
          break;
        }

        case 'wind': {
          const goTurn = Math.random() < 0.5;
          const outDir = goTurn ? rotateCW(cell.dir) : cell.dir;
          spawnSpark(cx, cy, outDir, s.kind, s.age + 1);
          runtime.pulses.push({
            x: cx,
            y: cy,
            kind: 'wind',
            createdAt: nowMs,
          });
          break;
        }
      }
    }
  }

  // Emit new sparks from every source tile on its rhythmic beat
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cell = cells[y][x];
      if (cell.type === 'source') {
        const interval = cell.interval ?? 3;
        const phase = cell.phase ?? 0;
        if (runtime.tick >= phase && (runtime.tick - phase) % interval === 0) {
          spawnSpark(x, y, cell.dir, cell.sparkKind, 0);
        }
      }
    }
  }

  runtime.sparks =
    nextSparks.length > MAX_SPARKS
      ? nextSparks.slice(nextSparks.length - MAX_SPARKS)
      : nextSparks;

  if (runtime.trails.length > MAX_TRAILS) {
    runtime.trails = runtime.trails.slice(runtime.trails.length - MAX_TRAILS);
  }

  runtime.pulses = runtime.pulses.filter((p) => nowMs - p.createdAt < 950);

  runtime.tick += 1;
}
