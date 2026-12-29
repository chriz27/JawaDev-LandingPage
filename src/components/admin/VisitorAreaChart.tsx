"use client";

import { useState } from "react";

export interface VisitorBucket {
  label: string;
  count: number;
}

interface VisitorAreaChartProps {
  buckets: VisitorBucket[];
}

export function VisitorAreaChart({ buckets }: VisitorAreaChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (buckets.length === 0) {
    return (
      <div className="flex h-52 items-center justify-center rounded-[14px] border border-outline-variant/60 bg-surface-low text-xs text-on-surface-variant">
        Belum ada data statistik pengunjung.
      </div>
    );
  }

  const width = 760;
  const height = 220;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 34;

  const plotWidth = width - padLeft - padRight;
  const plotHeight = height - padTop - padBottom;

  const maxRaw = Math.max(...buckets.map((b) => b.count), 0);
  // Nice rounded upper bound (3 steps on Y-axis: 0, 1/3, 2/3, max)
  const yStep =
    maxRaw <= 3
      ? 1
      : maxRaw <= 15
        ? 5
        : maxRaw <= 30
          ? 10
          : maxRaw <= 150
            ? 50
            : Math.ceil(maxRaw / 3 / 50) * 50;
  const yMax = Math.max(yStep * 3, Math.ceil(maxRaw / yStep) * yStep);
  const yTicks = [0, Math.round(yMax / 3), Math.round((yMax * 2) / 3), yMax];

  const points = buckets.map((bucket, idx) => {
    const x =
      buckets.length === 1
        ? padLeft + plotWidth / 2
        : padLeft + (idx / (buckets.length - 1)) * plotWidth;
    const y = padTop + plotHeight - (bucket.count / yMax) * plotHeight;
    return { x, y, ...bucket };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const baselineY = padTop + plotHeight;
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${baselineY.toFixed(1)} L ${points[0].x.toFixed(1)} ${baselineY.toFixed(1)} Z`
      : "";

  const activePoint =
    hoveredIdx !== null && points[hoveredIdx] ? points[hoveredIdx] : null;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="Grafik area statistik pengunjung"
        className="h-auto w-full select-none"
      >
        <defs>
          <linearGradient id="jawadevVisitorFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--secondary)" stopOpacity="0.22" />
            <stop offset="100%" stopColor="var(--secondary)" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {/* Horizontal gridlines + Y-axis labels */}
        {yTicks.map((tick) => {
          const y = padTop + plotHeight - (tick / yMax) * plotHeight;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="currentColor"
                strokeOpacity="0.12"
                strokeDasharray={tick === 0 ? undefined : "3 4"}
              />
              <text
                x={padLeft - 10}
                y={y + 4}
                textAnchor="end"
                className="fill-on-surface-variant font-code text-[11px]"
              >
                {tick}
              </text>
            </g>
          );
        })}

        {/* Area Fill */}
        <path d={areaPath} fill="url(#jawadevVisitorFill)" />

        {/* Line Stroke */}
        <path
          d={linePath}
          fill="none"
          stroke="var(--secondary)"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Data Nodes + X-axis Labels */}
        {points.map((p, idx) => {
          const isHovered = hoveredIdx === idx;
          return (
            <g
              key={`${p.label}-${idx}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => setHoveredIdx(idx)}
              className="cursor-pointer"
            >
              {/* Larger invisible hit target */}
              <circle cx={p.x} cy={p.y} r="14" fill="transparent" />
              <circle
                cx={p.x}
                cy={p.y}
                r={isHovered ? "6" : "4.5"}
                fill="var(--surface-card)"
                stroke="var(--secondary)"
                strokeWidth="2.5"
                className="transition-all"
              />
              <text
                x={p.x}
                y={height - 10}
                textAnchor="middle"
                className={`font-body text-[11.5px] ${
                  isHovered
                    ? "fill-secondary font-semibold"
                    : "fill-on-surface-variant"
                }`}
              >
                {p.label}
              </text>
            </g>
          );
        })}

        {/* Interactive Tooltip */}
        {activePoint ? (
          <g
            transform={`translate(${Math.min(
              width - 120,
              Math.max(padLeft, activePoint.x - 52)
            )}, ${Math.max(6, activePoint.y - 40)})`}
            className="pointer-events-none"
          >
            <rect
              width="104"
              height="28"
              rx="8"
              fill="var(--primary)"
              fillOpacity="0.96"
            />
            <text
              x="52"
              y="18"
              textAnchor="middle"
              fill="var(--on-primary)"
              className="font-code text-[11px] font-semibold"
            >
              {activePoint.label}: {activePoint.count}
            </text>
          </g>
        ) : null}
      </svg>
    </div>
  );
}
