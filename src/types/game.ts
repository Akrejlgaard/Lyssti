export type Direction = 'N' | 'E' | 'S' | 'W';

export type SparkKind = 'rav' | 'hav' | 'lov' | 'koral' | 'violet';

export const SPARK_KINDS: SparkKind[] = ['rav', 'hav', 'lov', 'koral', 'violet'];

export type TileType =
  | 'empty'
  | 'source'
  | 'lantern'
  | 'wall'
  | 'turn'
  | 'toggle'
  | 'split'
  | 'prism'
  | 'filter'
  | 'wind'
  | 'resonance';

export type ToolType = Exclude<TileType, 'empty'> | 'erase';

export interface TileCell {
  type: TileType;
  dir: Direction;
  sparkKind: SparkKind;
  /** Optional target color/shape for lanterns. Undefined = open lantern accepting any spark */
  targetKind?: SparkKind;
  /** Toggle switch arm: false = tile.dir, true = rightOf(tile.dir) */
  toggleState?: boolean;
  /** Source emission period in ticks */
  interval?: number;
  /** Source phase offset in ticks */
  phase?: number;
  /** True for landscape anchor tiles that shouldn't be erased in guided landscapes */
  locked?: boolean;
}

export interface BoardState {
  cols: number;
  rows: number;
  cells: TileCell[][];
}

export interface Spark {
  id: number;
  fromX: number;
  fromY: number;
  x: number;
  y: number;
  dir: Direction;
  kind: SparkKind;
  age: number;
}

export interface TrailSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: SparkKind;
  createdAt: number;
}

export interface PulseEffect {
  x: number;
  y: number;
  kind: SparkKind | 'resonance' | 'miss' | 'mismatch' | 'wind';
  sparkKind?: SparkKind;
  createdAt: number;
}

export interface LevelGoal {
  prompt: string;
  hint: string;
  requireResonance?: boolean;
  requireAllTargetLanterns?: boolean;
}

export interface LandscapePreset {
  id: string;
  name: string;
  subtitle: string;
  category: 'intro' | 'open';
  isSandbox?: boolean;
  goal?: LevelGoal;
  createBoard: () => BoardState;
}

export const BOARD_COLS = 10;
export const BOARD_ROWS = 7;

export const DIR_VECTORS: Record<Direction, { dx: number; dy: number }> = {
  N: { dx: 0, dy: -1 },
  E: { dx: 1, dy: 0 },
  S: { dx: 0, dy: 1 },
  W: { dx: -1, dy: 0 },
};

export const DIR_ORDER: Direction[] = ['N', 'E', 'S', 'W'];

export function rotateCW(dir: Direction): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + 1) % 4];
}

export function rotateCCW(dir: Direction): Direction {
  const idx = DIR_ORDER.indexOf(dir);
  return DIR_ORDER[(idx + 3) % 4];
}

export function nextSparkKind(kind: SparkKind): SparkKind {
  const idx = SPARK_KINDS.indexOf(kind);
  return SPARK_KINDS[(idx + 1) % SPARK_KINDS.length];
}

export function nextLanternTarget(
  current: SparkKind | undefined
): SparkKind | undefined {
  if (!current) return SPARK_KINDS[0];
  const idx = SPARK_KINDS.indexOf(current);
  if (idx === SPARK_KINDS.length - 1) return undefined;
  return SPARK_KINDS[idx + 1];
}

export const SPARK_STYLE: Record<
  SparkKind,
  {
    label: string;
    shapeLabel: string;
    symbol: string;
    chordLabel: string;
    minorChordLabel: string;
    hex: string;
    softHex: string;
    glow: string;
  }
> = {
  rav: {
    label: 'Rav',
    shapeLabel: 'Cirkel',
    symbol: '●',
    chordLabel: 'C-dur',
    minorChordLabel: 'C-mol',
    hex: '#F59E0B',
    softHex: '#FDE68A',
    glow: 'rgba(245, 158, 11, 0.46)',
  },
  hav: {
    label: 'Hav',
    shapeLabel: 'Trekant',
    symbol: '▲',
    chordLabel: 'F-dur',
    minorChordLabel: 'F-mol',
    hex: '#38BDF8',
    softHex: '#BAE6FD',
    glow: 'rgba(56, 189, 248, 0.46)',
  },
  lov: {
    label: 'Løv',
    shapeLabel: 'Rombe',
    symbol: '◆',
    chordLabel: 'G-dur',
    minorChordLabel: 'G-mol',
    hex: '#34D399',
    softHex: '#A7F3D0',
    glow: 'rgba(52, 211, 153, 0.46)',
  },
  koral: {
    label: 'Koral',
    shapeLabel: 'Kvadrat',
    symbol: '■',
    chordLabel: 'D-dur',
    minorChordLabel: 'D-mol',
    hex: '#FB7185',
    softHex: '#FECDD3',
    glow: 'rgba(251, 113, 133, 0.46)',
  },
  violet: {
    label: 'Ametyst',
    shapeLabel: 'Sekskant',
    symbol: '⬡',
    chordLabel: 'A-dur',
    minorChordLabel: 'A-mol',
    hex: '#A78BFA',
    softHex: '#DDD6FE',
    glow: 'rgba(167, 139, 250, 0.46)',
  },
};
