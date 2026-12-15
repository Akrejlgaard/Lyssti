import { useCallback, useEffect, useRef, useState } from 'react';
import { GameWorkspace } from './components/GameWorkspace';
import { LANDSCAPES, makeEmptyCell } from './data/landscapes';
import { createInitialRuntime } from './engine/simulation';
import {
  BoardState,
  Direction,
  SparkKind,
  ToolType,
  nextLanternTarget,
  nextSparkKind,
  rotateCW,
} from './types/game';
import { soundEngine } from './utils/sound';

const COMPLETED_STORAGE_KEY = 'lyssti_completed_levels_v1';

const DEFAULT_TOOL_BY_LANDSCAPE: Record<string, ToolType> = {
  'bane-1-foerste-akkord': 'turn',
  'bane-2-farver-og-porte': 'filter',
  'bane-3-samklang-i-mol': 'turn',
  'skiftende-takter': 'toggle',
  forgrening: 'split',
  'vinden-vaelger': 'wind',
  'fem-stemmer': 'filter',
  'fri-sandkasse': 'turn',
};

function loadCompletedLevels(): string[] {
  try {
    const raw = window.localStorage.getItem(COMPLETED_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeLandscapeId, setActiveLandscapeId] = useState<string>(
    LANDSCAPES[0].id
  );
  const [completedLevelIds, setCompletedLevelIds] = useState<string[]>(() =>
    loadCompletedLevels()
  );
  const [levelCompletedNow, setLevelCompletedNow] = useState(false);

  const boardRef = useRef<BoardState>(LANDSCAPES[0].createBoard());
  const runtimeRef = useRef(createInitialRuntime());
  const [boardVersion, setBoardVersion] = useState(0);

  const [isPlaying, setIsPlaying] = useState(true);
  const [speedMs, setSpeedMs] = useState(340);
  const [showTrails, setShowTrails] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ToolType>('turn');
  const [toolDir, setToolDir] = useState<Direction>('E');
  const [toolKind, setToolKind] = useState<SparkKind>('rav');
  const [lanternTarget, setLanternTarget] = useState<SparkKind | undefined>('rav');
  const [stepSignal, setStepSignal] = useState(0);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        COMPLETED_STORAGE_KEY,
        JSON.stringify(completedLevelIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [completedLevelIds]);

  const handleSelectLandscape = useCallback((id: string) => {
    const preset = LANDSCAPES.find((l) => l.id === id) ?? LANDSCAPES[0];
    boardRef.current = preset.createBoard();
    runtimeRef.current = createInitialRuntime();
    setActiveLandscapeId(preset.id);
    setLevelCompletedNow(false);
    setSelectedTool(DEFAULT_TOOL_BY_LANDSCAPE[preset.id] ?? 'turn');
    setToolDir('E');
    if (preset.id === 'bane-2-farver-og-porte') {
      setToolKind('rav');
    } else if (preset.id === 'bane-3-samklang-i-mol') {
      setToolKind('koral');
    }
    setBoardVersion((v) => v + 1);
    setIsPlaying(true);
  }, []);

  const handleNextLandscape = useCallback(() => {
    const idx = LANDSCAPES.findIndex((l) => l.id === activeLandscapeId);
    if (idx >= 0 && idx < LANDSCAPES.length - 1) {
      handleSelectLandscape(LANDSCAPES[idx + 1].id);
    }
  }, [activeLandscapeId, handleSelectLandscape]);

  const handleGoalMet = useCallback(() => {
    setLevelCompletedNow(true);
    setCompletedLevelIds((prev) =>
      prev.includes(activeLandscapeId) ? prev : [...prev, activeLandscapeId]
    );
    soundEngine.playLevelComplete();
  }, [activeLandscapeId]);

  const handleResetBoard = useCallback(() => {
    const preset =
      LANDSCAPES.find((l) => l.id === activeLandscapeId) ?? LANDSCAPES[0];
    boardRef.current = preset.createBoard();
    runtimeRef.current = createInitialRuntime();
    setLevelCompletedNow(false);
    setBoardVersion((v) => v + 1);
    setIsPlaying(true);
  }, [activeLandscapeId]);

  const handleTogglePlay = useCallback(() => {
    soundEngine.unlock();
    setIsPlaying((prev) => !prev);
  }, []);

  const handleStepOnce = useCallback(() => {
    soundEngine.unlock();
    setIsPlaying(false);
    setStepSignal((s) => s + 1);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      soundEngine.muted = next;
      if (!next) soundEngine.unlock();
      return next;
    });
  }, []);

  const handleRotateTool = useCallback(() => {
    setToolDir((d) => rotateCW(d));
  }, []);

  const handleCellInteract = useCallback(
    (x: number, y: number, isRightClick: boolean) => {
      soundEngine.unlock();
      const board = boardRef.current;
      const cell = board.cells[y]?.[x];
      if (!cell) return;

      if (isRightClick || selectedTool === 'erase') {
        if (cell.type !== 'empty' && !cell.locked) {
          board.cells[y][x] = makeEmptyCell();
          soundEngine.playPlace(false);
        }
        return;
      }

      if (cell.type === 'empty') {
        board.cells[y][x] = {
          type: selectedTool,
          dir: toolDir,
          sparkKind: toolKind,
          targetKind: selectedTool === 'lantern' ? lanternTarget : undefined,
          toggleState: false,
          interval: selectedTool === 'source' ? 3 : undefined,
          phase: 0,
          locked: false,
        };
        soundEngine.playPlace(false);
        return;
      }

      if (cell.type === selectedTool && !cell.locked) {
        if (cell.type === 'prism') {
          cell.sparkKind = nextSparkKind(cell.sparkKind);
          soundEngine.playColorPreview(cell.sparkKind);
          return;
        }
        if (cell.type === 'lantern') {
          cell.targetKind = nextLanternTarget(cell.targetKind);
          if (cell.targetKind) {
            soundEngine.playColorPreview(cell.targetKind);
          } else {
            soundEngine.playPlace(true);
          }
          return;
        }
        if (cell.type === 'filter' || cell.type === 'source') {
          if (cell.sparkKind !== toolKind) {
            cell.sparkKind = toolKind;
            soundEngine.playColorPreview(cell.sparkKind);
          } else {
            cell.dir = rotateCW(cell.dir);
            soundEngine.playPlace(true);
          }
          return;
        }
        if (
          cell.type === 'turn' ||
          cell.type === 'toggle' ||
          cell.type === 'split' ||
          cell.type === 'wind' ||
          cell.type === 'resonance'
        ) {
          cell.dir = rotateCW(cell.dir);
          soundEngine.playPlace(true);
          return;
        }
        return;
      }

      // Clicking an existing unlocked stone of another type replaces it cleanly
      if (!cell.locked) {
        board.cells[y][x] = {
          type: selectedTool,
          dir: toolDir,
          sparkKind: toolKind,
          targetKind: selectedTool === 'lantern' ? lanternTarget : undefined,
          toggleState: false,
          interval: selectedTool === 'source' ? 3 : undefined,
          phase: 0,
          locked: false,
        };
        soundEngine.playPlace(false);
      }
    },
    [selectedTool, toolDir, toolKind, lanternTarget]
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8F7] text-[#141A18]">
      <header className="sticky top-0 z-30 border-b border-[#DCE3E0] bg-white/95 backdrop-blur-xs">
        <div className="mx-auto max-w-[1180px] flex items-center justify-between gap-8 px-4 sm:px-6 h-14">
          <span className="font-display text-xl font-semibold tracking-tight text-[#0B524C] whitespace-nowrap shrink-0">
            Lyssti
          </span>

          <button
            type="button"
            onClick={() => handleSelectLandscape('fri-sandkasse')}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeLandscapeId === 'fri-sandkasse'
                ? 'bg-[#EDF4F0] text-[#0B524C] border border-[#0B524C]/35'
                : 'bg-[#0B524C] text-white hover:bg-[#083F3A]'
            }`}
          >
            Fri sandkasse
          </button>
        </div>
      </header>

      <main className="flex-1">
        <GameWorkspace
          boardRef={boardRef}
          runtimeRef={runtimeRef}
          boardVersion={boardVersion}
          activeLandscapeId={activeLandscapeId}
          completedLevelIds={completedLevelIds}
          levelCompletedNow={levelCompletedNow}
          isPlaying={isPlaying}
          speedMs={speedMs}
          showTrails={showTrails}
          isMuted={isMuted}
          selectedTool={selectedTool}
          toolDir={toolDir}
          toolKind={toolKind}
          lanternTarget={lanternTarget}
          stepSignal={stepSignal}
          onSelectLandscape={handleSelectLandscape}
          onNextLandscape={handleNextLandscape}
          onGoalMet={handleGoalMet}
          onTogglePlay={handleTogglePlay}
          onStepOnce={handleStepOnce}
          onChangeSpeed={setSpeedMs}
          onToggleTrails={() => setShowTrails((t) => !t)}
          onToggleMute={handleToggleMute}
          onResetBoard={handleResetBoard}
          onSelectTool={setSelectedTool}
          onRotateTool={handleRotateTool}
          onSelectKind={setToolKind}
          onSelectLanternTarget={setLanternTarget}
          onCellInteract={handleCellInteract}
        />
      </main>
    </div>
  );
}
