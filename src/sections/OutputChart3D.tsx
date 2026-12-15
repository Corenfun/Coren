import { useEffect, useRef, useState } from 'react';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import type { OutputBarDatum } from '@/lib/data';

export type OutputPeriod = 'Week' | 'Month' | 'Year';

export interface OutputChart3DProps {
  series: Record<OutputPeriod, { bars: readonly OutputBarDatum[]; axisLabels: readonly string[] }>;
}

const fmt = (n: number): string => n.toFixed(1);

export function OutputChart3D({ series }: OutputChart3DProps) {
  const [period, setPeriod] = useState<OutputPeriod>('Week');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [grown, setGrown] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) {
      setGrown(true);
      return;
    }
    const el = wrapRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setGrown(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setGrown(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
    };
  }, [reducedMotion]);

  const current = series[period];
  const chartW = 540;
  const chartH = 190;
  const padL = 34;
  const padR = 24;
  const padT = 18;
  const padB = 28;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;
  const baselineY = padT + plotH;

  const barWidth = 44;
  const depthDx = 12;
  const depthDy = -8;
  const slotW = plotW / current.bars.length;
  const hoveredBar = hoveredIdx !== null ? (current.bars[hoveredIdx] ?? null) : null;

  return (
    <div ref={wrapRef} className="surface-card rounded-lg p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-medium tracking-tight text-ink">Output</h3>
        <SegmentedControl
          ariaLabel="Output period"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'Week', label: 'Week' },
            { value: 'Month', label: 'Month' },
            { value: 'Year', label: 'Year' },
          ]}
        />
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${String(chartW)} ${String(chartH)}`}
          className="block w-full overflow-visible"
          role="img"
          aria-label={`Output chart (${period})`}
        >
          <defs>
            <linearGradient id="corenBarFront" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#f7e6c4" />
              <stop offset="35%" stopColor="#e7bd64" />
              <stop offset="100%" stopColor="#a56e36" />
            </linearGradient>
            <linearGradient id="corenBarSide" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#c8913f" />
              <stop offset="100%" stopColor="#6e4723" />
            </linearGradient>
          </defs>

          {[25, 50, 75, 100].map((pct) => {
            const y = baselineY - (pct / 100) * plotH;
            return (
              <g key={pct}>
                <line
                  x1={padL}
                  y1={y}
                  x2={chartW - padR}
                  y2={y}
                  stroke="rgba(231, 189, 100, 0.08)"
                  strokeWidth="1"
                />
                <text
                  x={padL - 8}
                  y={y + 3}
                  textAnchor="end"
                  fill="rgba(245, 244, 247, 0.52)"
                  fontSize="9"
                  fontFamily="var(--font-mono)"
                >
                  {pct}%
                </text>
              </g>
            );
          })}

          <line
            x1={padL}
            y1={baselineY}
            x2={chartW - padR}
            y2={baselineY}
            stroke="rgba(231, 189, 100, 0.14)"
            strokeWidth="1"
          />

          {current.bars.map((bar, idx) => {
            const x = padL + idx * slotW + (slotW - barWidth) * 0.5;
            const h = grown ? Math.max(8, (bar.valuePct / 100) * plotH) : 2;
            const y = baselineY - h;
            const r = Math.min(8, h * 0.45);
            const isHovered = hoveredIdx === idx;
            const delayMs = reducedMotion ? 0 : idx * 60;

            const frontPath = [
              `M ${fmt(x)} ${fmt(baselineY)}`,
              `L ${fmt(x)} ${fmt(y + r)}`,
              `Q ${fmt(x)} ${fmt(y)} ${fmt(x + r)} ${fmt(y)}`,
              `L ${fmt(x + barWidth - r)} ${fmt(y)}`,
              `Q ${fmt(x + barWidth)} ${fmt(y)} ${fmt(x + barWidth)} ${fmt(y + r)}`,
              `L ${fmt(x + barWidth)} ${fmt(baselineY)} Z`,
            ].join(' ');

            const topBevel = [
              `${fmt(x + r)},${fmt(y)}`,
              `${fmt(x + r + depthDx)},${fmt(y + depthDy)}`,
              `${fmt(x + barWidth + depthDx)},${fmt(y + depthDy)}`,
              `${fmt(x + barWidth)},${fmt(y)}`,
            ].join(' ');

            const rightSide = [
              `${fmt(x + barWidth)},${fmt(y + r * 0.4)}`,
              `${fmt(x + barWidth + depthDx)},${fmt(y + depthDy)}`,
              `${fmt(x + barWidth + depthDx)},${fmt(baselineY + depthDy)}`,
              `${fmt(x + barWidth)},${fmt(baselineY)}`,
            ].join(' ');

            return (
              <g
                key={bar.label}
                onMouseEnter={() => {
                  setHoveredIdx(idx);
                }}
                onMouseLeave={() => {
                  setHoveredIdx(null);
                }}
                className="cursor-pointer"
                style={{
                  opacity: isHovered ? 1 : 0.92,
                  filter: isHovered ? 'brightness(1.14)' : 'none',
                  transition: `all 700ms cubic-bezier(0.22, 1, 0.36, 1) ${String(delayMs)}ms`,
                }}
              >
                <polygon points={rightSide} fill="url(#corenBarSide)" />
                <polygon points={topBevel} fill="#f7e6c4" fillOpacity="0.9" />
                <path d={frontPath} fill="url(#corenBarFront)" />
              </g>
            );
          })}

          {current.axisLabels.map((lbl, idx) => {
            const x = padL + (idx / Math.max(1, current.axisLabels.length - 1)) * plotW;
            return (
              <text
                key={lbl}
                x={x}
                y={chartH - 6}
                textAnchor="middle"
                fill="rgba(245, 244, 247, 0.52)"
                fontSize="9"
                fontFamily="var(--font-mono)"
              >
                {lbl}
              </text>
            );
          })}
        </svg>

        {hoveredBar ? (
          <div
            role="status"
            className="surface-card pointer-events-none absolute right-2 top-1 rounded-sm px-2.5 py-1 text-[11px] text-ink"
          >
            <span className="type-mono text-gold">
              {hoveredBar.label}: {hoveredBar.valuePct}% · {hoveredBar.mwh.toLocaleString()} MWh
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
