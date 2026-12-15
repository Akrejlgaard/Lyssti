import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { LANDSCAPES } from '../data/landscapes';
import { SimRuntime } from '../engine/simulation';
import {
  BoardState,
  Direction,
  LevelGoal,
  SPARK_KINDS,
  SPARK_STYLE,
  SparkKind,
  ToolType,
} from '../types/game';
import { soundEngine } from '../utils/sound';
import { GameBoard } from './GameBoard';
import { TileGlyph } from './TileGlyph';

interface GameWorkspaceProps {
  boardRef: React.MutableRefObject<BoardState>;
  runtimeRef: React.MutableRefObject<SimRuntime>;
  boardVersion: number;
  activeLandscapeId: string;
  completedLevelIds: string[];
  levelCompletedNow: boolean;
  isPlaying: boolean;
  speedMs: number;
  showTrails: boolean;
  isMuted: boolean;
  selectedTool: ToolType;
  toolDir: Direction;
  toolKind: SparkKind;
  lanternTarget: SparkKind | undefined;
  stepSignal: number;
  onSelectLandscape: (id: string) => void;
  onNextLandscape: () => void;
  onGoalMet: () => void;
  onTogglePlay: () => void;
  onStepOnce: () => void;
  onChangeSpeed: (ms: number) => void;
  onToggleTrails: () => void;
  onToggleMute: () => void;
  onResetBoard: () => void;
  onSelectTool: (tool: ToolType) => void;
  onRotateTool: () => void;
  onSelectKind: (kind: SparkKind) => void;
  onSelectLanternTarget: (kind: SparkKind | undefined) => void;
  onCellInteract: (x: number, y: number, isRightClick: boolean) => void;
}

const CORE_STONES: { id: ToolType; label: string }[] = [
  { id: 'turn', label: 'Vendesten' },
  { id: 'toggle', label: 'Skiftesten' },
  { id: 'split', label: 'Kløversten' },
  { id: 'prism', label: 'Prisme' },
  { id: 'filter', label: 'Farveport' },
  { id: 'wind', label: 'Vindsten' },
  { id: 'resonance', label: 'Resonans' },
];

const SANDBOX_ELEMENTS: { id: ToolType; label: string }[] = [
  { id: 'source', label: 'Kilde' },
  { id: 'lantern', label: 'Lanterne' },
  { id: 'wall', label: 'Mursten' },
];

const SPEED_OPTIONS: { label: string; ms: number }[] = [
  { label: 'Rolig', ms: 560 },
  { label: 'Normal', ms: 340 },
  { label: 'Hurtig', ms: 190 },
];

export const GameWorkspace: React.FC<GameWorkspaceProps> = ({
  boardRef,
  runtimeRef,
  boardVersion,
  activeLandscapeId,
  completedLevelIds,
  levelCompletedNow,
  isPlaying,
  speedMs,
  showTrails,
  isMuted,
  selectedTool,
  toolDir,
  toolKind,
  lanternTarget,
  stepSignal,
  onSelectLandscape,
  onNextLandscape,
  onGoalMet,
  onTogglePlay,
  onStepOnce,
  onChangeSpeed,
  onToggleTrails,
  onToggleMute,
  onResetBoard,
  onSelectTool,
  onRotateTool,
  onSelectKind,
  onSelectLanternTarget,
  onCellInteract,
}) => {
  const [showHint, setShowHint] = useState(false);

  const activeLandscape =
    LANDSCAPES.find((l) => l.id === activeLandscapeId) ?? LANDSCAPES[0];

  const introPresets = LANDSCAPES.filter((l) => l.category === 'intro');
  const openPresets = LANDSCAPES.filter((l) => l.category === 'open');

  // Close hint when switching landscapes
  useEffect(() => {
    setShowHint(false);
  }, [activeLandscapeId]);

  const showKindPicker =
    selectedTool === 'prism' ||
    selectedTool === 'filter' ||
    selectedTool === 'source';

  const showLanternTargetPicker = selectedTool === 'lantern';

  const showRotateControl =
    selectedTool !== 'erase' &&
    selectedTool !== 'prism' &&
    selectedTool !== 'lantern' &&
    selectedTool !== 'wall';

  // Keyboard shortcuts: R to rotate selected stone, Space to play/pause
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        onRotateTool();
      } else if (e.code === 'Space') {
        e.preventDefault();
        onTogglePlay();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onRotateTool, onTogglePlay]);

  const goal: LevelGoal | undefined = activeLandscape.goal;
  const activeIndex = LANDSCAPES.findIndex((l) => l.id === activeLandscapeId);
  const nextLandscape =
    activeIndex >= 0 && activeIndex < LANDSCAPES.length - 1
      ? LANDSCAPES[activeIndex + 1]
      : null;

  return (
    <div className="mx-auto max-w-[1180px] px-4 sm:px-6 py-5">
      <div className="space-y-4">
        {/* Landscape Selector Strip — Intro Levels + Open Gardens */}
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {introPresets.map((preset) => {
              const active = preset.id === activeLandscapeId;
              const isDone = completedLevelIds.includes(preset.id);
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectLandscape(preset.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0B524C] text-white'
                      : 'bg-white text-[#3D4B47] border border-[#DCE3E0] hover:bg-[#EDF4F0] hover:text-[#141A18]'
                  }`}
                >
                  {isDone && (
                    <Check
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-[#DDF2E8]' : 'text-[#0B524C]'
                      }`}
                    />
                  )}
                  {preset.name}
                </button>
              );
            })}

            <span
              className="mx-1 h-5 w-px bg-[#DCE3E0] shrink-0"
              aria-hidden="true"
            />

            {openPresets.map((preset) => {
              const active = preset.id === activeLandscapeId;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectLandscape(preset.id)}
                  className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#0B524C] text-white'
                      : 'bg-white text-[#3D4B47] border border-[#DCE3E0] hover:bg-[#EDF4F0] hover:text-[#141A18]'
                  }`}
                >
                  {preset.name}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl sm:text-2xl font-semibold text-[#141A18]">
                {activeLandscape.name}
              </h1>
              <p className="text-xs sm:text-sm text-[#52605C]">
                {activeLandscape.subtitle}
              </p>
            </div>

            {/* Playback & Sensory Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onTogglePlay}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B524C] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#083F3A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isPlaying ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    Pause
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Afspil
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onStepOnce}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-white px-3 py-2 text-xs font-semibold text-[#141A18] hover:bg-[#EDF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Gå ét skridt frem"
              >
                <SkipForward className="w-3.5 h-3.5" />
                1 skridt
              </button>

              <div
                className="inline-flex items-center rounded-lg bg-[#EDF4F0] p-0.5"
                role="group"
                aria-label="Hastighed"
              >
                {SPEED_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => onChangeSpeed(opt.ms)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      speedMs === opt.ms
                        ? 'bg-white text-[#0B524C] shadow-xs'
                        : 'text-[#52605C] hover:text-[#141A18]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={onToggleTrails}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showTrails
                    ? 'border-[#0B524C]/40 bg-[#EDF4F0] text-[#0B524C]'
                    : 'border-[#DCE3E0] bg-white text-[#52605C] hover:text-[#141A18]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                Lysspor
              </button>

              <button
                type="button"
                onClick={onToggleMute}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-white px-3 py-2 text-xs font-medium text-[#3D4B47] hover:bg-[#EDF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                aria-label={isMuted ? 'Slå lyd til' : 'Slå lyd fra'}
              >
                {isMuted ? (
                  <>
                    <VolumeX className="w-3.5 h-3.5" />
                    Lyd fra
                  </>
                ) : (
                  <>
                    <Volume2 className="w-3.5 h-3.5" />
                    Lyd til
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={onResetBoard}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-white px-3 py-2 text-xs font-medium text-[#3D4B47] hover:bg-[#EDF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Nulstil
              </button>
            </div>
          </div>
        </div>

        {/* Guided Level Goal / Completion Strip (only shown on the 3 intro levels) */}
        {goal && (
          <div
            className={`rounded-xl border px-4 py-3 flex flex-wrap items-center justify-between gap-3 transition-colors ${
              levelCompletedNow
                ? 'border-[#0B524C]/35 bg-[#DDF2E8]'
                : 'border-[#DCE3E0] bg-white'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              {levelCompletedNow ? (
                <p className="text-sm font-semibold text-[#083F3A] flex items-center gap-2">
                  <Check className="w-4 h-4 shrink-0" />
                  Bane gennemført — prøv gerne videre, eller fortsæt til næste bane.
                </p>
              ) : (
                <>
                  <p className="text-sm font-medium text-[#141A18]">
                    {goal.prompt}
                  </p>
                  {showHint && (
                    <p className="text-xs text-[#52605C] pt-0.5">{goal.hint}</p>
                  )}
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {!levelCompletedNow && (
                <button
                  type="button"
                  onClick={() => setShowHint((h) => !h)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-[#F6F8F7] px-3 py-1.5 text-xs font-medium text-[#3D4B47] hover:bg-[#EDF4F0] transition-colors whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  {showHint ? 'Skjul tip' : 'Vis tip'}
                </button>
              )}

              {levelCompletedNow && nextLandscape && (
                <button
                  type="button"
                  onClick={onNextLandscape}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B524C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#083F3A] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Næste: {nextLandscape.name}
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Central Tactile Canvas Board — Focal Anchor */}
        <GameBoard
          boardRef={boardRef}
          runtimeRef={runtimeRef}
          boardVersion={boardVersion}
          isPlaying={isPlaying}
          speedMs={speedMs}
          showTrails={showTrails}
          selectedTool={selectedTool}
          toolDir={toolDir}
          toolKind={toolKind}
          lanternTarget={lanternTarget}
          stepSignal={stepSignal}
          levelGoal={goal}
          levelCompleted={levelCompletedNow}
          onGoalMet={onGoalMet}
          onCellInteract={onCellInteract}
        />

        {/* Tactile Stone Palette */}
        <div className="rounded-xl border border-[#DCE3E0] bg-white p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {CORE_STONES.map((stone) => {
                const active = selectedTool === stone.id;
                return (
                  <button
                    key={stone.id}
                    type="button"
                    onClick={() => onSelectTool(stone.id)}
                    className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-[#0B524C] bg-[#EDF4F0] text-[#0B524C]'
                        : 'border-[#DCE3E0] bg-white text-[#141A18] hover:bg-[#F6F8F7]'
                    }`}
                  >
                    <TileGlyph
                      tool={stone.id}
                      dir={toolDir}
                      sparkKind={toolKind}
                      size={22}
                    />
                    {stone.label}
                  </button>
                );
              })}

              {activeLandscape.isSandbox &&
                SANDBOX_ELEMENTS.map((el) => {
                  const active = selectedTool === el.id;
                  return (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => onSelectTool(el.id)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'border-[#0B524C] bg-[#EDF4F0] text-[#0B524C]'
                          : 'border-[#DCE3E0] bg-white text-[#141A18] hover:bg-[#F6F8F7]'
                      }`}
                    >
                      <TileGlyph
                        tool={el.id}
                        dir={toolDir}
                        sparkKind={toolKind}
                        lanternTarget={lanternTarget}
                        size={22}
                      />
                      {el.label}
                    </button>
                  );
                })}

              <button
                type="button"
                onClick={() => onSelectTool('erase')}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selectedTool === 'erase'
                    ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#B91C1C]'
                    : 'border-[#DCE3E0] bg-white text-[#52605C] hover:bg-[#F6F8F7] hover:text-[#141A18]'
                }`}
              >
                <TileGlyph tool="erase" size={20} />
                Fjern
              </button>
            </div>

            {/* Contextual Orientation & 5-Shape/Color Controls */}
            <div className="flex flex-wrap items-center gap-2">
              {showKindPicker && (
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EDF4F0] p-1"
                  role="group"
                  aria-label="Vælg gnistens form, farve og akkord"
                >
                  {SPARK_KINDS.map((k) => {
                    const st = SPARK_STYLE[k];
                    const active = toolKind === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          onSelectKind(k);
                          soundEngine.playColorPreview(k);
                        }}
                        title={`${st.label} (${st.shapeLabel}) — ${st.chordLabel} / Resonans: ${st.minorChordLabel}`}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#141A18] shadow-xs'
                            : 'text-[#52605C] hover:text-[#141A18]'
                        }`}
                      >
                        <span
                          className="inline-block text-[12px] leading-none"
                          style={{ color: st.hex }}
                          aria-hidden="true"
                        >
                          {st.symbol}
                        </span>
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {showLanternTargetPicker && (
                <div
                  className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#EDF4F0] p-1"
                  role="group"
                  aria-label="Vælg lanternens målfarve"
                >
                  <button
                    type="button"
                    onClick={() => onSelectLanternTarget(undefined)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      lanternTarget === undefined
                        ? 'bg-white text-[#141A18] shadow-xs'
                        : 'text-[#52605C] hover:text-[#141A18]'
                    }`}
                  >
                    Åben
                  </button>
                  {SPARK_KINDS.map((k) => {
                    const st = SPARK_STYLE[k];
                    const active = lanternTarget === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => {
                          onSelectLanternTarget(k);
                          soundEngine.playColorPreview(k);
                        }}
                        title={`${st.label} mål (${st.shapeLabel}) — ${st.chordLabel}`}
                        className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-white text-[#141A18] shadow-xs'
                            : 'text-[#52605C] hover:text-[#141A18]'
                        }`}
                      >
                        <span
                          className="inline-block text-[12px] leading-none"
                          style={{ color: st.hex }}
                          aria-hidden="true"
                        >
                          {st.symbol}
                        </span>
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {showRotateControl && (
                <button
                  type="button"
                  onClick={onRotateTool}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE3E0] bg-white px-3 py-2 text-xs font-semibold text-[#141A18] hover:bg-[#EDF4F0] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Drej brik (genvej: R)"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                  Drej brik
                </button>
              )}
            </div>
          </div>

          {/* Quiet Unboxed Harmonic Legend + Interaction Hint */}
          <div className="pt-2 border-t border-[#EDF1EF] flex flex-wrap items-center justify-between gap-x-6 gap-y-1.5 text-xs text-[#52605C]">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {SPARK_KINDS.map((k, idx) => {
                const st = SPARK_STYLE[k];
                return (
                  <button
                    key={k}
                    type="button"
                    onClick={() => soundEngine.playColorPreview(k)}
                    className="inline-flex items-center gap-1 hover:text-[#141A18] transition-colors cursor-pointer"
                    title={`Lyt til ${st.chordLabel} (${st.label})`}
                  >
                    <span style={{ color: st.hex }} aria-hidden="true">
                      {st.symbol}
                    </span>
                    <span>
                      {st.label} {st.chordLabel}
                    </span>
                    {idx < SPARK_KINDS.length - 1 && (
                      <span className="ml-2 text-[#C2CECA]" aria-hidden="true">
                        ·
                      </span>
                    )}
                  </button>
                );
              })}
              <span className="text-[#C2CECA]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#3D4B47] font-medium">
                Resonans spiller mol
              </span>
            </div>

            <span>
              Klik for at placere eller dreje · højreklik fjerner · mellemrum pauser
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
