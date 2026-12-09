"use client";

export interface Task1ChartDatum {
  label: string;
  value: number;
}

const DEFAULT_TRANSPORT_DATA: Task1ChartDatum[] = [
  { label: "Metro", value: 40 },
  { label: "Cycling", value: 25 },
  { label: "Bus", value: 15 },
  { label: "Private Car", value: -10 },
];

interface Task1ChartProps {
  title?: string;
  data?: Task1ChartDatum[];
}

const CHART_WIDTH = 520;
const CHART_HEIGHT = 240;
const PADDING_LEFT = 48;
const PADDING_RIGHT = 24;
const PADDING_TOP = 24;
const PADDING_BOTTOM = 44;

const MIN_VAL = -20;
const MAX_VAL = 50;
const VALUE_RANGE = MAX_VAL - MIN_VAL;
const TICKS = [-20, -10, 0, 10, 20, 30, 40, 50];

export function Task1Chart({
  title = "Percentage Change in Urban Transport Usage (2015–2025)",
  data = DEFAULT_TRANSPORT_DATA,
}: Task1ChartProps) {
  const plotWidth = CHART_WIDTH - PADDING_LEFT - PADDING_RIGHT;
  const plotHeight = CHART_HEIGHT - PADDING_TOP - PADDING_BOTTOM;

  const minData = Math.min(0, ...data.map((d) => d.value));
  const maxData = Math.max(0, ...data.map((d) => d.value));
  const minVal = Math.min(MIN_VAL, Math.floor(minData / 10) * 10);
  const maxVal = Math.max(MAX_VAL, Math.ceil(maxData / 10) * 10);
  const valueRange = maxVal - minVal || 1;

  const yForValue = (val: number) =>
    PADDING_TOP + ((maxVal - val) / valueRange) * plotHeight;

  const zeroY = yForValue(0);
  const slotWidth = plotWidth / Math.max(1, data.length);
  const barWidth = Math.min(56, slotWidth * 0.54);

  return (
    <figure className="mt-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4 dark:border-slate-800 dark:bg-slate-900/50">
      <figcaption className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-600 dark:text-slate-300">
        {title}
      </figcaption>
      <svg
        viewBox={`0 0 ${CHART_WIDTH} ${CHART_HEIGHT}`}
        className="h-auto w-full max-w-lg text-slate-700 dark:text-slate-300"
        role="img"
        aria-label={`Bar chart: ${title}`}
      >
        {/* Horizontal grid lines and Y-axis labels */}
        {TICKS.map((tick) => {
          const y = yForValue(tick);
          const isZero = tick === 0;
          return (
            <g key={tick}>
              <line
                x1={PADDING_LEFT}
                y1={y}
                x2={CHART_WIDTH - PADDING_RIGHT}
                y2={y}
                stroke="currentColor"
                strokeOpacity={isZero ? 0.45 : 0.12}
                strokeWidth={isZero ? 1.5 : 1}
              />
              <text
                x={PADDING_LEFT - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-500 text-[11px] dark:fill-slate-400"
              >
                {tick > 0 ? `+${tick}%` : `${tick}%`}
              </text>
            </g>
          );
        })}

        {/* Bars and X-axis labels */}
        {data.map((item, idx) => {
          const centerX = PADDING_LEFT + slotWidth * (idx + 0.5);
          const barX = centerX - barWidth / 2;
          const valY = yForValue(item.value);
          const isPositive = item.value >= 0;
          const barY = isPositive ? valY : zeroY;
          const barHeight = Math.abs(valY - zeroY);
          const labelY = isPositive ? valY - 6 : valY + 14;

          return (
            <g key={item.label}>
              <rect
                x={barX}
                y={barY}
                width={barWidth}
                height={barHeight}
                rx={4}
                className={
                  isPositive
                    ? "fill-indigo-600 dark:fill-indigo-500"
                    : "fill-rose-500 dark:fill-rose-400"
                }
              />
              <text
                x={centerX}
                y={labelY}
                textAnchor="middle"
                className="fill-slate-800 text-[11px] font-semibold dark:fill-slate-100"
              >
                {isPositive ? `+${item.value}%` : `${item.value}%`}
              </text>
              <text
                x={centerX}
                y={CHART_HEIGHT - 12}
                textAnchor="middle"
                className="fill-slate-700 text-[12px] font-medium dark:fill-slate-300"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}
