import React, { useEffect, useRef, useState } from 'react';
import {
  BoardState,
  Direction,
  LevelGoal,
  SPARK_STYLE,
  SparkKind,
  TileCell,
  ToolType,
  rotateCW,
} from '../types/game';
import {
  SimRuntime,
  advanceSimulationTick,
  checkLevelGoalMet,
} from '../engine/simulation';

interface GameBoardProps {
  boardRef: React.MutableRefObject<BoardState>;
  runtimeRef: React.MutableRefObject<SimRuntime>;
  boardVersion: number;
  isPlaying: boolean;
  speedMs: number;
  showTrails: boolean;
  selectedTool: ToolType;
  toolDir: Direction;
  toolKind: SparkKind;
  lanternTarget: SparkKind | undefined;
  stepSignal: number;
  levelGoal?: LevelGoal;
  levelCompleted: boolean;
  onGoalMet: () => void;
  onCellInteract: (x: number, y: number, isRightClick: boolean) => void;
}

const DIR_RAD: Record<Direction, number> = {
  E: 0,
  S: Math.PI / 2,
  W: Math.PI,
  N: (Math.PI * 3) / 2,
};

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawSparkShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  kind: SparkKind,
  fill: string,
  stroke?: string,
  lineWidth = 1.6
) {
  ctx.beginPath();
  if (kind === 'rav') {
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  } else if (kind === 'hav') {
    const h = radius * 1.18;
    ctx.moveTo(cx, cy - h);
    ctx.lineTo(cx + h * 0.94, cy + h * 0.78);
    ctx.lineTo(cx - h * 0.94, cy + h * 0.78);
    ctx.closePath();
  } else if (kind === 'lov') {
    const d = radius * 1.22;
    ctx.moveTo(cx, cy - d);
    ctx.lineTo(cx + d, cy);
    ctx.lineTo(cx, cy + d);
    ctx.lineTo(cx - d, cy);
    ctx.closePath();
  } else if (kind === 'koral') {
    const s = radius * 0.96;
    drawRoundedRect(ctx, cx - s, cy - s, s * 2, s * 2, Math.max(2, radius * 0.22));
  } else {
    // violet -> crisp hexagon
    const hr = radius * 1.15;
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 2;
      const px = cx + hr * Math.cos(a);
      const py = cy + hr * Math.sin(a);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  lineWidth: number,
  headSize = 6
) {
  const angle = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(
    x2 - headSize * Math.cos(angle - Math.PI / 5),
    y2 - headSize * Math.sin(angle - Math.PI / 5)
  );
  ctx.lineTo(x2, y2);
  ctx.lineTo(
    x2 - headSize * Math.cos(angle + Math.PI / 5),
    y2 - headSize * Math.sin(angle + Math.PI / 5)
  );
  ctx.stroke();
  ctx.restore();
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawTileContent(
  ctx: CanvasRenderingContext2D,
  cell: TileCell,
  cx: number,
  cy: number,
  cellSize: number,
  nowMs: number,
  warmth: number,
  flashMs: number | undefined,
  lastColor: SparkKind | undefined,
  alpha = 1
) {
  const pad = cellSize * 0.12;
  const inner = cellSize - pad * 2;
  const r = Math.max(6, cellSize * 0.16);

  ctx.save();
  ctx.globalAlpha = alpha;

  if (cell.type === 'wall') {
    drawRoundedRect(ctx, cx - inner / 2, cy - inner / 2, inner, inner, r);
    ctx.fillStyle = '#31443F';
    ctx.fill();
    ctx.strokeStyle = '#4B635D';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(130, 170, 155, 0.16)';
    ctx.beginPath();
    ctx.arc(cx - inner * 0.16, cy - inner * 0.14, inner * 0.16, 0, Math.PI * 2);
    ctx.arc(cx + inner * 0.18, cy + inner * 0.16, inner * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (cell.type === 'source') {
    const accent = SPARK_STYLE[cell.sparkKind].hex;
    const pulse = 0.5 + 0.5 * Math.sin(nowMs * 0.004);
    ctx.beginPath();
    ctx.arc(cx, cy, inner * (0.43 + pulse * 0.04), 0, Math.PI * 2);
    ctx.fillStyle = '#1B322E';
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[cell.dir]);
    drawArrow(ctx, inner * 0.12, 0, inner * 0.48, 0, accent, 2.2, 5.5);
    ctx.restore();

    drawSparkShape(ctx, cx, cy, inner * 0.18, cell.sparkKind, accent);
    ctx.restore();
    return;
  }

  if (cell.type === 'lantern') {
    const flashElapsed = flashMs ? nowMs - flashMs : 9999;
    const flashBoost = Math.max(0, 1 - flashElapsed / 720);
    const totalGlow = Math.min(1, warmth * 0.85 + flashBoost * 0.75);

    const target = cell.targetKind;
    const displayKind: SparkKind | undefined = target ?? lastColor;
    const accentHex = displayKind ? SPARK_STYLE[displayKind].hex : '#F59E0B';
    const softHex = displayKind ? SPARK_STYLE[displayKind].softHex : '#FDE68A';

    // Ambient halo bloom in the lantern's color
    if (totalGlow > 0.03) {
      const haloR = cellSize * (0.48 + totalGlow * 0.36);
      const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, haloR);
      grad.addColorStop(0, hexToRgba(softHex, 0.45 * totalGlow));
      grad.addColorStop(0.55, hexToRgba(accentHex, 0.25 * totalGlow));
      grad.addColorStop(1, hexToRgba(accentHex, 0));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer stone ring (solid color for colored goal, subtle dashed for open lantern)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.41, 0, Math.PI * 2);
    ctx.fillStyle = '#23332F';
    ctx.fill();
    if (!target) {
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle =
        totalGlow > 0.08
          ? hexToRgba(accentHex, 0.55 + totalGlow * 0.45)
          : 'rgba(218, 232, 226, 0.45)';
    } else {
      ctx.strokeStyle = hexToRgba(accentHex, 0.65 + totalGlow * 0.35);
    }
    ctx.lineWidth = 2 + totalGlow * 1.4;
    ctx.stroke();
    ctx.restore();

    // Inner blooming petals
    const petalCount = 6;
    const petalDist = inner * (0.22 + totalGlow * 0.07);
    const petalR = inner * (0.05 + totalGlow * 0.05);
    ctx.fillStyle = hexToRgba(softHex, 0.18 + totalGlow * 0.72);
    for (let i = 0; i < petalCount; i++) {
      const a = (i / petalCount) * Math.PI * 2 + nowMs * 0.0003;
      ctx.beginPath();
      ctx.arc(
        cx + Math.cos(a) * petalDist,
        cy + Math.sin(a) * petalDist,
        petalR,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }

    // Core: etched geometric shape for colored target lantern, or warm pearl for open lantern
    if (target) {
      const shapeR = inner * (0.17 + flashBoost * 0.05);
      drawSparkShape(
        ctx,
        cx,
        cy,
        shapeR,
        target,
        totalGlow > 0.15 ? accentHex : hexToRgba(accentHex, 0.28),
        totalGlow > 0.25 ? '#FFFFFF' : accentHex,
        1.7
      );
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, inner * (0.13 + flashBoost * 0.08), 0, Math.PI * 2);
      ctx.fillStyle = totalGlow > 0.15 ? softHex : '#C8B998';
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  // Carved garden stone base for interactive tiles
  drawRoundedRect(ctx, cx - inner / 2, cy - inner / 2, inner, inner, r);
  ctx.fillStyle = '#243632';
  ctx.fill();

  const borderColor =
    cell.type === 'prism'
      ? SPARK_STYLE[cell.sparkKind].hex
      : cell.type === 'resonance'
        ? '#D9A755'
        : cell.type === 'wind'
          ? '#4D8EA3'
          : '#55736C';

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  if (cell.type === 'turn') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[cell.dir]);
    drawArrow(ctx, -inner * 0.24, 0, inner * 0.28, 0, '#E8F3EE', 2.4, 7);
    ctx.restore();
  } else if (cell.type === 'toggle') {
    const primaryDir = cell.dir;
    const secondaryDir = rotateCW(cell.dir);
    const activeDir = cell.toggleState ? secondaryDir : primaryDir;
    const inactiveDir = cell.toggleState ? primaryDir : secondaryDir;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[inactiveDir]);
    drawArrow(ctx, 0, 0, inner * 0.34, 0, 'rgba(139, 174, 165, 0.42)', 1.8, 5);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[activeDir]);
    drawArrow(ctx, -inner * 0.08, 0, inner * 0.36, 0, '#F59E0B', 2.6, 6.5);
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, inner * 0.11, 0, Math.PI * 2);
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
  } else if (cell.type === 'split') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[cell.dir]);
    drawArrow(ctx, 0, -inner * 0.04, 0, -inner * 0.36, '#34D399', 2.2, 5.5);
    drawArrow(ctx, 0, inner * 0.04, 0, inner * 0.36, '#34D399', 2.2, 5.5);
    ctx.beginPath();
    ctx.arc(0, 0, inner * 0.1, 0, Math.PI * 2);
    ctx.fillStyle = '#DDF2E8';
    ctx.fill();
    ctx.restore();
  } else if (cell.type === 'prism') {
    const style = SPARK_STYLE[cell.sparkKind];
    drawSparkShape(
      ctx,
      cx,
      cy,
      inner * 0.24,
      cell.sparkKind,
      style.glow,
      style.hex,
      1.8
    );
  } else if (cell.type === 'filter') {
    const style = SPARK_STYLE[cell.sparkKind];
    const deflectDir = rotateCW(cell.dir);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[deflectDir]);
    drawArrow(ctx, 0, 0, inner * 0.35, 0, 'rgba(167, 194, 186, 0.6)', 1.8, 5);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[cell.dir]);
    drawArrow(ctx, 0, 0, inner * 0.36, 0, style.hex, 2.3, 6);
    ctx.restore();

    drawSparkShape(ctx, cx, cy, inner * 0.145, cell.sparkKind, style.hex);
  } else if (cell.type === 'wind') {
    const dirA = cell.dir;
    const dirB = rotateCW(cell.dir);

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[dirA]);
    drawArrow(ctx, -inner * 0.08, 0, inner * 0.34, 0, 'rgba(56, 189, 248, 0.85)', 1.9, 5);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[dirB]);
    drawArrow(ctx, -inner * 0.08, 0, inner * 0.34, 0, 'rgba(125, 211, 252, 0.72)', 1.9, 5);
    ctx.restore();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(nowMs * 0.0018);
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, inner * 0.14, 0, Math.PI * 1.4);
    ctx.stroke();
    ctx.restore();
  } else if (cell.type === 'resonance') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(DIR_RAD[cell.dir]);
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(-inner * 0.05, 0, inner * 0.24, Math.PI * 0.65, Math.PI * 1.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-inner * 0.05, 0, inner * 0.15, Math.PI * 0.6, Math.PI * 1.4);
    ctx.stroke();

    drawArrow(ctx, inner * 0.04, 0, inner * 0.37, 0, '#FDE68A', 2.2, 5.8);
    ctx.beginPath();
    ctx.arc(-inner * 0.02, 0, inner * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#FEF3C7';
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

export const GameBoard: React.FC<GameBoardProps> = ({
  boardRef,
  runtimeRef,
  boardVersion,
  isPlaying,
  speedMs,
  showTrails,
  selectedTool,
  toolDir,
  toolKind,
  lanternTarget,
  stepSignal,
  levelGoal,
  levelCompleted,
  onGoalMet,
  onCellInteract,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number } | null>(null);

  const lastTickTimeRef = useRef<number>(performance.now());
  const prevStepSignalRef = useRef<number>(stepSignal);
  const isPlayingRef = useRef<boolean>(isPlaying);
  const speedMsRef = useRef<number>(speedMs);
  const showTrailsRef = useRef<boolean>(showTrails);
  const hoverRef = useRef<{ x: number; y: number } | null>(hoverCell);
  const goalRef = useRef<LevelGoal | undefined>(levelGoal);
  const completedRef = useRef<boolean>(levelCompleted);
  const onGoalMetRef = useRef<() => void>(onGoalMet);
  const toolRef = useRef<{
    tool: ToolType;
    dir: Direction;
    kind: SparkKind;
    lanternTarget: SparkKind | undefined;
  }>({
    tool: selectedTool,
    dir: toolDir,
    kind: toolKind,
    lanternTarget,
  });

  useEffect(() => {
    isPlayingRef.current = isPlaying;
    if (isPlaying) {
      lastTickTimeRef.current = performance.now();
    }
  }, [isPlaying]);

  useEffect(() => {
    speedMsRef.current = speedMs;
  }, [speedMs]);

  useEffect(() => {
    showTrailsRef.current = showTrails;
  }, [showTrails]);

  useEffect(() => {
    hoverRef.current = hoverCell;
  }, [hoverCell]);

  useEffect(() => {
    goalRef.current = levelGoal;
    completedRef.current = levelCompleted;
    onGoalMetRef.current = onGoalMet;
  }, [levelGoal, levelCompleted, onGoalMet]);

  useEffect(() => {
    toolRef.current = {
      tool: selectedTool,
      dir: toolDir,
      kind: toolKind,
      lanternTarget,
    };
  }, [selectedTool, toolDir, toolKind, lanternTarget]);

  useEffect(() => {
    if (stepSignal !== prevStepSignalRef.current) {
      prevStepSignalRef.current = stepSignal;
      const now = performance.now();
      advanceSimulationTick(boardRef.current, runtimeRef.current, now);
      if (
        !completedRef.current &&
        goalRef.current &&
        checkLevelGoalMet(boardRef.current, runtimeRef.current, goalRef.current)
      ) {
        completedRef.current = true;
        onGoalMetRef.current();
      }
      lastTickTimeRef.current = now;
    }
  }, [stepSignal, boardRef, runtimeRef]);

  useEffect(() => {
    lastTickTimeRef.current = performance.now();
  }, [boardVersion]);

  useEffect(() => {
    let rafId = 0;

    const render = (now: number) => {
      const canvas = canvasRef.current;
      const container = containerRef.current;
      if (!canvas || !container) {
        rafId = requestAnimationFrame(render);
        return;
      }

      const board = boardRef.current;
      const runtime = runtimeRef.current;

      if (isPlayingRef.current) {
        const interval = speedMsRef.current;
        const elapsed = now - lastTickTimeRef.current;
        if (elapsed >= interval) {
          const steps = Math.min(2, Math.floor(elapsed / interval));
          for (let i = 0; i < steps; i++) {
            advanceSimulationTick(board, runtime, now);
            if (
              !completedRef.current &&
              goalRef.current &&
              checkLevelGoalMet(board, runtime, goalRef.current)
            ) {
              completedRef.current = true;
              onGoalMetRef.current();
            }
          }
          lastTickTimeRef.current = now - (elapsed % interval);
        }
      }

      const progress = isPlayingRef.current
        ? Math.min(1, (now - lastTickTimeRef.current) / speedMsRef.current)
        : Math.min(
            1,
            (now - lastTickTimeRef.current) / Math.min(240, speedMsRef.current)
          );

      const rect = container.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cssW = Math.max(320, Math.floor(rect.width));
      const pad = Math.max(12, Math.floor(cssW * 0.022));
      const cellSize = Math.floor((cssW - pad * 2) / board.cols);
      const boardW = cellSize * board.cols;
      const boardH = cellSize * board.rows;
      const cssH = boardH + pad * 2;

      if (
        canvas.width !== Math.floor(cssW * dpr) ||
        canvas.height !== Math.floor(cssH * dpr)
      ) {
        canvas.width = Math.floor(cssW * dpr);
        canvas.height = Math.floor(cssH * dpr);
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) {
        rafId = requestAnimationFrame(render);
        return;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const offsetX = Math.floor((cssW - boardW) / 2);
      const offsetY = pad;

      ctx.fillStyle = '#172220';
      ctx.fillRect(0, 0, cssW, cssH);

      for (let y = 0; y < board.rows; y++) {
        for (let x = 0; x < board.cols; x++) {
          const px = offsetX + x * cellSize;
          const py = offsetY + y * cellSize;
          const gap = Math.max(2, Math.floor(cellSize * 0.045));
          drawRoundedRect(
            ctx,
            px + gap,
            py + gap,
            cellSize - gap * 2,
            cellSize - gap * 2,
            Math.max(5, cellSize * 0.12)
          );
          ctx.fillStyle = '#1D2C29';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.035)';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      if (showTrailsRef.current && runtime.trails.length > 0) {
        ctx.save();
        ctx.lineCap = 'round';
        for (const tr of runtime.trails) {
          const ageMs = now - tr.createdAt;
          if (ageMs > 3000) continue;
          const opacity = Math.max(0, 1 - ageMs / 3000) * 0.34;
          const x1 = offsetX + (tr.x1 + 0.5) * cellSize;
          const y1 = offsetY + (tr.y1 + 0.5) * cellSize;
          const x2 = offsetX + (tr.x2 + 0.5) * cellSize;
          const y2 = offsetY + (tr.y2 + 0.5) * cellSize;
          ctx.strokeStyle = SPARK_STYLE[tr.kind].hex;
          ctx.globalAlpha = opacity;
          ctx.lineWidth = Math.max(2, cellSize * 0.06);
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
        ctx.restore();
      }

      for (let y = 0; y < board.rows; y++) {
        for (let x = 0; x < board.cols; x++) {
          const cell = board.cells[y][x];
          if (cell.type === 'empty') continue;
          const cx = offsetX + (x + 0.5) * cellSize;
          const cy = offsetY + (y + 0.5) * cellSize;
          const key = `${x},${y}`;
          drawTileContent(
            ctx,
            cell,
            cx,
            cy,
            cellSize,
            now,
            runtime.lanternWarmth[key] ?? 0,
            runtime.lanternFlash[key],
            runtime.lanternLastColor[key]
          );
        }
      }

      const hover = hoverRef.current;
      if (
        hover &&
        hover.x >= 0 &&
        hover.x < board.cols &&
        hover.y >= 0 &&
        hover.y < board.rows
      ) {
        const cx = offsetX + (hover.x + 0.5) * cellSize;
        const cy = offsetY + (hover.y + 0.5) * cellSize;
        const existing = board.cells[hover.y][hover.x];
        const { tool, dir, kind, lanternTarget: lt } = toolRef.current;

        ctx.save();
        drawRoundedRect(
          ctx,
          offsetX + hover.x * cellSize + 3,
          offsetY + hover.y * cellSize + 3,
          cellSize - 6,
          cellSize - 6,
          Math.max(5, cellSize * 0.12)
        );
        ctx.strokeStyle =
          tool === 'erase'
            ? 'rgba(248, 113, 113, 0.7)'
            : 'rgba(221, 242, 232, 0.55)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        if (tool !== 'erase' && existing.type === 'empty') {
          drawTileContent(
            ctx,
            {
              type: tool,
              dir,
              sparkKind: kind,
              targetKind: tool === 'lantern' ? lt : undefined,
              toggleState: false,
            },
            cx,
            cy,
            cellSize,
            now,
            0,
            undefined,
            undefined,
            0.44
          );
        }
      }

      for (const p of runtime.pulses) {
        const elapsed = now - p.createdAt;
        if (elapsed > 920) continue;
        const t = elapsed / 920;
        const cx = offsetX + (p.x + 0.5) * cellSize;
        const cy = offsetY + (p.y + 0.5) * cellSize;
        const radius = cellSize * (0.2 + t * 0.52);

        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.78;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);

        if (p.kind === 'resonance') {
          const rColor = p.sparkKind
            ? SPARK_STYLE[p.sparkKind].softHex
            : '#FEF3C7';
          ctx.strokeStyle = rColor;
          ctx.lineWidth = 2.8;
          ctx.stroke();
          // Second inner harmonic ring to visually distinguish minor resonance chord
          ctx.beginPath();
          ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2);
          ctx.strokeStyle = '#FEF3C7';
          ctx.lineWidth = 1.6;
          ctx.stroke();
        } else if (p.kind === 'mismatch') {
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.85)';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (p.kind === 'miss') {
          ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else if (p.kind === 'wind') {
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.55)';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        } else {
          ctx.strokeStyle = SPARK_STYLE[p.kind].hex;
          ctx.lineWidth = 2.4;
          ctx.stroke();
        }
        ctx.restore();
      }

      for (const s of runtime.sparks) {
        const sx = s.fromX + (s.x - s.fromX) * progress;
        const sy = s.fromY + (s.y - s.fromY) * progress;

        const outOfBounds =
          s.x < 0 || s.x >= board.cols || s.y < 0 || s.y >= board.rows;
        const edgeAlpha = outOfBounds ? Math.max(0, 1 - progress * 1.15) : 1;
        if (edgeAlpha <= 0.02) continue;

        const cx = offsetX + (sx + 0.5) * cellSize;
        const cy = offsetY + (sy + 0.5) * cellSize;
        const style = SPARK_STYLE[s.kind];

        ctx.save();
        ctx.globalAlpha = edgeAlpha;

        const aura = ctx.createRadialGradient(
          cx,
          cy,
          1,
          cx,
          cy,
          cellSize * 0.34
        );
        aura.addColorStop(0, style.glow);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.34, 0, Math.PI * 2);
        ctx.fill();

        drawSparkShape(
          ctx,
          cx,
          cy,
          Math.max(5.5, cellSize * 0.145),
          s.kind,
          style.hex,
          '#FFFFFF'
        );
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [boardRef, runtimeRef]);

  const getCellFromPointer = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const board = boardRef.current;
    const rect = canvas.getBoundingClientRect();
    const cssW = rect.width;
    const pad = Math.max(12, Math.floor(cssW * 0.022));
    const cellSize = Math.floor((cssW - pad * 2) / board.cols);
    const boardW = cellSize * board.cols;
    const offsetX = Math.floor((cssW - boardW) / 2);
    const offsetY = pad;

    const gx = Math.floor((clientX - rect.left - offsetX) / cellSize);
    const gy = Math.floor((clientY - rect.top - offsetY) / cellSize);

    if (gx < 0 || gx >= board.cols || gy < 0 || gy >= board.rows) return null;
    return { x: gx, y: gy };
  };

  return (
    <div
      ref={containerRef}
      className="w-full overflow-hidden rounded-xl bg-[#172220] border border-[#243632]"
    >
      <canvas
        ref={canvasRef}
        className="block w-full cursor-pointer touch-none select-none"
        onPointerMove={(e) => {
          setHoverCell(getCellFromPointer(e.clientX, e.clientY));
        }}
        onPointerLeave={() => setHoverCell(null)}
        onPointerDown={(e) => {
          const cell = getCellFromPointer(e.clientX, e.clientY);
          if (!cell) return;
          if (e.button === 2) {
            onCellInteract(cell.x, cell.y, true);
          } else {
            onCellInteract(cell.x, cell.y, false);
          }
        }}
        onContextMenu={(e) => {
          e.preventDefault();
        }}
        aria-label="Lyssti spillebræt — klik for at placere eller dreje stenbrikker"
      />
    </div>
  );
};
