import {
  BOARD_COLS,
  BOARD_ROWS,
  BoardState,
  Direction,
  LandscapePreset,
  SparkKind,
  TileCell,
  TileType,
} from '../types/game';

export function makeEmptyCell(): TileCell {
  return {
    type: 'empty',
    dir: 'E',
    sparkKind: 'rav',
  };
}

export function createEmptyBoard(cols = BOARD_COLS, rows = BOARD_ROWS): BoardState {
  const cells: TileCell[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => makeEmptyCell())
  );
  return { cols, rows, cells };
}

function setTile(
  board: BoardState,
  x: number,
  y: number,
  type: TileType,
  opts?: {
    dir?: Direction;
    sparkKind?: SparkKind;
    targetKind?: SparkKind;
    toggleState?: boolean;
    interval?: number;
    phase?: number;
    locked?: boolean;
  }
) {
  if (y < 0 || y >= board.rows || x < 0 || x >= board.cols) return;
  board.cells[y][x] = {
    type,
    dir: opts?.dir ?? 'E',
    sparkKind: opts?.sparkKind ?? 'rav',
    targetKind: opts?.targetKind,
    toggleState: opts?.toggleState ?? false,
    interval: opts?.interval,
    phase: opts?.phase,
    locked: opts?.locked ?? false,
  };
}

export const LANDSCAPES: LandscapePreset[] = [
  // ======================== 3 GUIDED INTRO LEVELS ========================
  {
    id: 'bane-1-foerste-akkord',
    name: 'Bane 1 · Første akkord',
    subtitle: 'Lær at dreje og placere vendesten mod et farvet mål',
    category: 'intro',
    goal: {
      prompt: 'Led rav-cirklen uden om muren og ind i rav-lanternen.',
      hint: 'Klik på vendestenen på brættet for at dreje den opad, og placer en ny vendesten på række 2 mod højre.',
      requireAllTargetLanterns: true,
    },
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 4, 'source', {
        dir: 'E',
        sparkKind: 'rav',
        interval: 3,
        phase: 0,
        locked: true,
      });
      // Starter stone pointing down so player discovers click-to-rotate immediately
      setTile(b, 3, 4, 'turn', { dir: 'S' });
      setTile(b, 5, 4, 'wall', { locked: true });
      setTile(b, 5, 3, 'wall', { locked: true });
      setTile(b, 7, 2, 'lantern', { targetKind: 'rav', locked: true });
      return b;
    },
  },
  {
    id: 'bane-2-farver-og-porte',
    name: 'Bane 2 · Farver & porte',
    subtitle: 'Lær at sortere farver og former til hver sin lanterne',
    category: 'intro',
    goal: {
      prompt: 'Tænd både rav-lanternen og hav-lanternen samtidig.',
      hint: 'Brug en Farveport på den fælles sti — så fortsætter den valgte form ligeud, mens andre drejer til siden.',
      requireAllTargetLanterns: true,
    },
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 2, 'source', {
        dir: 'E',
        sparkKind: 'rav',
        interval: 4,
        phase: 0,
        locked: true,
      });
      setTile(b, 1, 4, 'source', {
        dir: 'E',
        sparkKind: 'hav',
        interval: 4,
        phase: 2,
        locked: true,
      });
      setTile(b, 3, 2, 'turn', { dir: 'S', locked: true });
      setTile(b, 3, 4, 'turn', { dir: 'N', locked: true });
      setTile(b, 3, 3, 'turn', { dir: 'E', locked: true });
      setTile(b, 8, 3, 'lantern', { targetKind: 'rav', locked: true });
      setTile(b, 5, 6, 'lantern', { targetKind: 'hav', locked: true });
      return b;
    },
  },
  {
    id: 'bane-3-samklang-i-mol',
    name: 'Bane 3 · Samklang i mol',
    subtitle: 'Lær resonansstenen at kende — når to stier mødes i samme takt',
    category: 'intro',
    goal: {
      prompt: 'Byg den nederste sti, så to koral-gnister rammer resonansstenen i samme øjeblik og tænder koral-lanternen.',
      hint: 'Resonansstenen spiller en mol-akkord og slipper kun lys videre, når begge veje er lige lange.',
      requireResonance: true,
      requireAllTargetLanterns: true,
    },
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 3, 'source', {
        dir: 'E',
        sparkKind: 'koral',
        interval: 4,
        phase: 0,
        locked: true,
      });
      setTile(b, 2, 3, 'split', { dir: 'E', locked: true });
      // Fixed upper path (length 9 steps from split to resonance)
      setTile(b, 2, 1, 'turn', { dir: 'E', locked: true });
      setTile(b, 7, 1, 'turn', { dir: 'S', locked: true });
      // Subtle wall on row 4 prevents naive short path and encourages noticing timing/symmetry
      setTile(b, 5, 4, 'wall', { locked: true });
      setTile(b, 7, 3, 'resonance', { dir: 'E', locked: true });
      setTile(b, 9, 3, 'lantern', { targetKind: 'koral', locked: true });
      return b;
    },
  },

  // ======================== OPEN DISCOVERY GARDENS ========================
  {
    id: 'skiftende-takter',
    name: 'Skiftende takter',
    subtitle: 'En sten der husker, hvor den sidste gnist gik hen — prøv også med prismer',
    category: 'open',
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 3, 'source', {
        dir: 'E',
        sparkKind: 'rav',
        interval: 3,
        phase: 0,
        locked: true,
      });
      setTile(b, 3, 3, 'toggle', { dir: 'E', toggleState: false });
      setTile(b, 3, 6, 'lantern', { locked: true });
      setTile(b, 6, 6, 'lantern', { locked: true });
      setTile(b, 8, 3, 'lantern', { locked: true });
      return b;
    },
  },
  {
    id: 'forgrening',
    name: 'Forgrening',
    subtitle: 'Én gnist bliver til flere — bland farver og skab dine egne akkordmønstre',
    category: 'open',
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 3, 'source', {
        dir: 'E',
        sparkKind: 'lov',
        interval: 4,
        phase: 0,
        locked: true,
      });
      setTile(b, 3, 3, 'split', { dir: 'E' });
      setTile(b, 5, 3, 'wall', { locked: true });
      setTile(b, 8, 1, 'lantern', { targetKind: 'lov', locked: true });
      setTile(b, 8, 2, 'lantern', { locked: true });
      setTile(b, 8, 4, 'lantern', { locked: true });
      setTile(b, 8, 5, 'lantern', { targetKind: 'violet', locked: true });
      return b;
    },
  },
  {
    id: 'vinden-vaelger',
    name: 'Vinden vælger',
    subtitle: 'Et pust af tilfældighed gennem terrasserne',
    category: 'open',
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 0, 1, 'source', {
        dir: 'E',
        sparkKind: 'hav',
        interval: 2,
        phase: 0,
        locked: true,
      });
      setTile(b, 1, 1, 'wind', { dir: 'E' });
      setTile(b, 2, 1, 'wind', { dir: 'E' });
      setTile(b, 1, 2, 'wind', { dir: 'E' });
      setTile(b, 3, 1, 'wind', { dir: 'E' });
      setTile(b, 2, 2, 'wind', { dir: 'E' });
      setTile(b, 1, 3, 'wind', { dir: 'E' });
      setTile(b, 4, 1, 'wind', { dir: 'E' });
      setTile(b, 3, 2, 'wind', { dir: 'E' });
      setTile(b, 2, 3, 'wind', { dir: 'E' });
      setTile(b, 1, 4, 'wind', { dir: 'E' });
      setTile(b, 5, 1, 'lantern', { locked: true });
      setTile(b, 4, 2, 'lantern', { locked: true });
      setTile(b, 3, 3, 'lantern', { locked: true });
      setTile(b, 2, 4, 'lantern', { locked: true });
      setTile(b, 1, 5, 'lantern', { locked: true });
      return b;
    },
  },
  {
    id: 'fem-stemmer',
    name: 'Fem stemmer',
    subtitle: 'Alle fem geometriske figurer, fem dur-akkorder og fem farvede mål i samme have',
    category: 'open',
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 1, 'source', { dir: 'E', sparkKind: 'rav', interval: 5, phase: 0, locked: true });
      setTile(b, 1, 2, 'source', { dir: 'E', sparkKind: 'hav', interval: 5, phase: 1, locked: true });
      setTile(b, 1, 3, 'source', { dir: 'E', sparkKind: 'lov', interval: 5, phase: 2, locked: true });
      setTile(b, 1, 4, 'source', { dir: 'E', sparkKind: 'koral', interval: 5, phase: 3, locked: true });
      setTile(b, 1, 5, 'source', { dir: 'E', sparkKind: 'violet', interval: 5, phase: 4, locked: true });

      // Scrambled colored lanterns across the right side — invite sorting, prisms, or resonance!
      setTile(b, 8, 1, 'lantern', { targetKind: 'violet', locked: true });
      setTile(b, 8, 2, 'lantern', { targetKind: 'lov', locked: true });
      setTile(b, 8, 3, 'lantern', { targetKind: 'rav', locked: true });
      setTile(b, 8, 4, 'lantern', { targetKind: 'hav', locked: true });
      setTile(b, 8, 5, 'lantern', { targetKind: 'koral', locked: true });
      return b;
    },
  },
  {
    id: 'fri-sandkasse',
    name: 'Fri sandkasse',
    subtitle: 'Byg helt frit med alle sten, kilder, farvede lanterner og resonans-akkorder',
    category: 'open',
    isSandbox: true,
    createBoard: () => {
      const b = createEmptyBoard();
      setTile(b, 1, 3, 'source', { dir: 'E', sparkKind: 'rav', interval: 3, phase: 0 });
      setTile(b, 8, 3, 'lantern', { targetKind: 'rav' });
      return b;
    },
  },
];
