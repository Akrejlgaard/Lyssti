import React from 'react';
import {
  Direction,
  SPARK_STYLE,
  SparkKind,
  ToolType,
} from '../types/game';

interface TileGlyphProps {
  tool: ToolType;
  dir?: Direction;
  sparkKind?: SparkKind;
  lanternTarget?: SparkKind;
  size?: number;
  className?: string;
}

const DIR_ANGLE: Record<Direction, number> = {
  E: 0,
  S: 90,
  W: 180,
  N: 270,
};

function renderShapeSvg(
  kind: SparkKind,
  cx: number,
  cy: number,
  r: number,
  fill: string,
  stroke?: string,
  fillOpacity = 1
) {
  const strokeWidth = stroke ? 1.8 : 0;
  if (kind === 'rav') {
    return (
      <circle
        cx={cx}
        cy={cy}
        r={r}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  if (kind === 'hav') {
    const h = r * 1.15;
    const pts = `${cx},${cy - h} ${cx + h * 0.95},${cy + h * 0.8} ${cx - h * 0.95},${cy + h * 0.8}`;
    return (
      <polygon
        points={pts}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'lov') {
    const d = r * 1.18;
    const pts = `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`;
    return (
      <polygon
        points={pts}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
    );
  }
  if (kind === 'koral') {
    const s = r * 0.95;
    return (
      <rect
        x={cx - s}
        y={cy - s}
        width={s * 2}
        height={s * 2}
        rx={1.5}
        fill={fill}
        fillOpacity={fillOpacity}
        stroke={stroke}
        strokeWidth={strokeWidth}
      />
    );
  }
  // violet -> hexagon
  const hexR = r * 1.12;
  const pts = Array.from({ length: 6 }, (_, i) => {
    const a = (Math.PI / 3) * i - Math.PI / 2;
    return `${(cx + hexR * Math.cos(a)).toFixed(1)},${(cy + hexR * Math.sin(a)).toFixed(1)}`;
  }).join(' ');
  return (
    <polygon
      points={pts}
      fill={fill}
      fillOpacity={fillOpacity}
      stroke={stroke}
      strokeWidth={strokeWidth}
      strokeLinejoin="round"
    />
  );
}

export const TileGlyph: React.FC<TileGlyphProps> = ({
  tool,
  dir = 'E',
  sparkKind = 'rav',
  lanternTarget,
  size = 24,
  className = '',
}) => {
  const angle = DIR_ANGLE[dir];
  const accent = SPARK_STYLE[sparkKind].hex;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {tool === 'erase' && (
        <>
          <path
            d="M8 22L16.5 10.5C17.3 9.4 18.9 9.2 19.9 10L24 13.2C25 14 25.2 15.5 24.4 16.6L17.5 25H9.5L8 22Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <path
            d="M13 15.5L21 21.5M7 25H25"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </>
      )}

      {tool === 'turn' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#597A73"
            strokeWidth="1.5"
          />
          <path
            d="M10 16H22M17.5 11.5L22 16L17.5 20.5"
            stroke="#E7F3EE"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {tool === 'toggle' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#6C8B84"
            strokeWidth="1.5"
          />
          <path
            d="M16 16V23M13 20.5L16 23.5L19 20.5"
            stroke="#73938B"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11 16H23M19 12.5L23 16L19 19.5"
            stroke="#F59E0B"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="15" cy="16" r="2.6" fill="#F59E0B" />
        </g>
      )}

      {tool === 'split' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#597A73"
            strokeWidth="1.5"
          />
          <path
            d="M16 9V23M12.5 12L16 8.5L19.5 12M12.5 20L16 23.5L19.5 20"
            stroke="#34D399"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="2.2" fill="#DDF2E8" />
        </g>
      )}

      {tool === 'prism' && (
        <g>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke={accent}
            strokeWidth="1.5"
          />
          {renderShapeSvg(sparkKind, 16, 16, 5.5, accent, accent, 0.28)}
        </g>
      )}

      {tool === 'filter' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#597A73"
            strokeWidth="1.5"
          />
          <path
            d="M15 16V23M12.5 20.5L15 23.5L17.5 20.5"
            stroke="#8BA59F"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M16 16H23.5M20.5 13L23.5 16L20.5 19"
            stroke={accent}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {renderShapeSvg(sparkKind, 11.5, 13, 3.2, accent)}
        </g>
      )}

      {tool === 'wind' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#4B8090"
            strokeWidth="1.5"
          />
          <path
            d="M10 13.5C13 13.5 14 11 17 11C19 11 20.5 12.2 20.5 13.8C20.5 15.3 19.2 16 17.5 16H22"
            stroke="#38BDF8"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          <path
            d="M12 18.5C14.5 18.5 16 19.8 16 22.5"
            stroke="#7DD3FC"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </g>
      )}

      {tool === 'resonance' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <rect
            x="4"
            y="4"
            width="24"
            height="24"
            rx="6"
            fill="#243733"
            stroke="#D4A359"
            strokeWidth="1.5"
          />
          <circle
            cx="14.5"
            cy="16"
            r="5"
            stroke="#F59E0B"
            strokeWidth="1.6"
            strokeDasharray="3 2"
          />
          <circle cx="14.5" cy="16" r="2" fill="#FDE68A" />
          <path
            d="M19.5 16H24M21.5 13.5L24 16L21.5 18.5"
            stroke="#FDE68A"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {tool === 'source' && (
        <g transform={`rotate(${angle} 16 16)`}>
          <circle
            cx="16"
            cy="16"
            r="10.5"
            fill="#1C312D"
            stroke={accent}
            strokeWidth="1.8"
          />
          {renderShapeSvg(sparkKind, 15, 16, 4.2, accent)}
          <path
            d="M21 16H26M23.5 13.5L26 16L23.5 18.5"
            stroke={accent}
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
      )}

      {tool === 'lantern' && (
        <g>
          <circle
            cx="16"
            cy="16"
            r="10"
            fill="#253530"
            stroke={lanternTarget ? SPARK_STYLE[lanternTarget].hex : '#E7F3EE'}
            strokeWidth="1.7"
            strokeDasharray={lanternTarget ? undefined : '3 2.5'}
          />
          {lanternTarget ? (
            renderShapeSvg(
              lanternTarget,
              16,
              16,
              4.6,
              SPARK_STYLE[lanternTarget].hex,
              SPARK_STYLE[lanternTarget].softHex,
              0.85
            )
          ) : (
            <circle cx="16" cy="16" r="4.5" fill="#FDE68A" fillOpacity="0.85" />
          )}
        </g>
      )}

      {tool === 'wall' && (
        <rect
          x="5"
          y="5"
          width="22"
          height="22"
          rx="5"
          fill="#33433F"
          stroke="#4F635E"
          strokeWidth="1.6"
        />
      )}
    </svg>
  );
};
