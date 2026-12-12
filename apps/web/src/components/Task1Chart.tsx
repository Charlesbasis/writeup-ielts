"use client";

import type { MapChange, Task1ChartDatum, Task1Type } from "@/lib/api";

interface Task1ChartProps {
  title: string;
  task1Type?: Task1Type;
  data?: Task1ChartDatum[];
  tableHeaders?: string[];
  tableRows?: string[][];
  processSteps?: string[];
  mapChanges?: MapChange[];
}

const PIE_COLORS = ["#1CB0F6", "#58CC02", "#FF9600", "#CE82FF", "#FF4B4B", "#2B70C9"];

function BarChartSvg({ data }: { data: Task1ChartDatum[] }) {
  const maxAbs = Math.max(20, ...data.map((d) => Math.abs(d.value)));
  const zeroY = 92;
  const scale = 64 / maxAbs;

  return (
    <svg viewBox="0 0 360 155" className="h-40 w-full">
      <line x1="20" y1={zeroY} x2="340" y2={zeroY} stroke="#CBD5E1" strokeWidth="1.5" />
      {data.map((d, idx) => {
        const barWidth = 42;
        const gap = (300 - data.length * barWidth) / (data.length + 1);
        const x = 30 + gap + idx * (barWidth + gap);
        const barHeight = Math.max(6, Math.abs(d.value) * scale);
        const y = d.value >= 0 ? zeroY - barHeight : zeroY;
        const fill = d.value >= 0 ? "#1CB0F6" : "#FF4B4B";

        return (
          <g key={d.label}>
            <rect x={x} y={y} width={barWidth} height={barHeight} rx="6" fill={fill} />
            <text
              x={x + barWidth / 2}
              y={d.value >= 0 ? y - 6 : y + barHeight + 13}
              textAnchor="middle"
              className="fill-slate-700 text-[11px] font-bold"
            >
              {d.value > 0 ? `+${d.value}%` : `${d.value}%`}
            </text>
            <text
              x={x + barWidth / 2}
              y={146}
              textAnchor="middle"
              className="fill-slate-500 text-[10px] font-semibold"
            >
              {d.label.length > 11 ? `${d.label.slice(0, 10)}…` : d.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function LineChartSvg({ data }: { data: Task1ChartDatum[] }) {
  const values = data.map((d) => d.value);
  const minVal = Math.min(0, ...values);
  const maxVal = Math.max(10, ...values);
  const range = Math.max(1, maxVal - minVal);
  const width = 300;
  const startX = 35;
  const topY = 24;
  const height = 96;

  const points = data.map((d, idx) => {
    const x =
      data.length === 1
        ? startX + width / 2
        : startX + (idx * width) / (data.length - 1);
    const y = topY + height - ((d.value - minVal) / range) * height;
    return { x, y, ...d };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(" ");

  return (
    <svg viewBox="0 0 360 155" className="h-40 w-full">
      <line x1="25" y1={topY + height} x2="345" y2={topY + height} stroke="#CBD5E1" strokeWidth="1.5" />
      <polyline
        fill="none"
        stroke="#1CB0F6"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={polyline}
      />
      {points.map((p) => (
        <g key={p.label}>
          <circle cx={p.x} cy={p.y} r="5.5" fill="#FFFFFF" stroke="#1CB0F6" strokeWidth="3" />
          <text
            x={p.x}
            y={p.y - 10}
            textAnchor="middle"
            className="fill-slate-700 text-[11px] font-bold"
          >
            {p.value}
          </text>
          <text
            x={p.x}
            y={144}
            textAnchor="middle"
            className="fill-slate-500 text-[10px] font-semibold"
          >
            {p.label.length > 10 ? `${p.label.slice(0, 9)}…` : p.label}
          </text>
        </g>
      ))}
    </svg>
  );
}

function PieChartSvg({ data }: { data: Task1ChartDatum[] }) {
  const total = Math.max(1, data.reduce((sum, d) => sum + Math.max(0, d.value), 0));
  const cx = 74;
  const cy = 74;
  const r = 56;
  let currentAngle = -Math.PI / 2;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <svg viewBox="0 0 148 148" className="h-36 w-36 shrink-0">
        {data.map((d, idx) => {
          const sliceAngle = (Math.max(0, d.value) / total) * Math.PI * 2;
          const x1 = cx + r * Math.cos(currentAngle);
          const y1 = cy + r * Math.sin(currentAngle);
          const nextAngle = currentAngle + sliceAngle;
          const x2 = cx + r * Math.cos(nextAngle);
          const y2 = cy + r * Math.sin(nextAngle);
          const largeArc = sliceAngle > Math.PI ? 1 : 0;
          const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`;
          currentAngle = nextAngle;
          return (
            <path
              key={d.label}
              d={path}
              fill={PIE_COLORS[idx % PIE_COLORS.length]}
              stroke="#FFFFFF"
              strokeWidth="2"
            />
          );
        })}
      </svg>
      <div className="grid w-full grid-cols-1 gap-1.5 text-xs">
        {data.map((d, idx) => (
          <div key={d.label} className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span
                className="h-3 w-3 rounded-sm"
                style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
              />
              <span className="font-semibold text-slate-700">{d.label}</span>
            </div>
            <span className="font-bold text-slate-900">{d.value}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function Task1Chart({
  title,
  task1Type = "bar",
  data = [],
  tableHeaders = [],
  tableRows = [],
  processSteps = [],
  mapChanges = [],
}: Task1ChartProps) {
  return (
    <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          {title}
        </p>
        <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-sky-700">
          {task1Type}
        </span>
      </div>

      {task1Type === "bar" && data.length > 0 && <BarChartSvg data={data} />}
      {task1Type === "line" && data.length > 0 && <LineChartSvg data={data} />}
      {task1Type === "pie" && data.length > 0 && <PieChartSvg data={data} />}

      {task1Type === "table" && tableHeaders.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                {tableHeaders.map((h) => (
                  <th key={h} className="px-3 py-2 font-bold">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableRows.map((row, idx) => (
                <tr key={idx}>
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className={`px-3 py-2 ${cIdx === 0 ? "font-bold text-slate-800" : "text-slate-600"}`}
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {task1Type === "process" && processSteps.length > 0 && (
        <div className="space-y-3">
          <svg
            viewBox={`0 0 640 ${Math.ceil(processSteps.length / 3) * 92 + 16}`}
            className="w-full rounded-lg border border-slate-200 bg-white p-2"
            role="img"
            aria-label="Process diagram"
          >
            <defs>
              <marker
                id="process-arrow"
                viewBox="0 0 10 10"
                refX="8"
                refY="5"
                markerWidth="6"
                markerHeight="6"
                orient="auto-start-reverse"
              >
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#0284c7" />
              </marker>
            </defs>
            {processSteps.map((step, idx) => {
              const col = idx % 3;
              const row = Math.floor(idx / 3);
              const x = 16 + col * 212;
              const y = 16 + row * 92;
              const hasNextInRow = idx < processSteps.length - 1 && col < 2;
              const hasNextRow = idx < processSteps.length - 1 && col === 2;
              const shortLabel =
                step.length > 26 ? `${step.slice(0, 24)}…` : step;

              return (
                <g key={idx}>
                  <rect
                    x={x}
                    y={y}
                    width={176}
                    height={56}
                    rx={12}
                    fill="#f0f9ff"
                    stroke="#38bdf8"
                    strokeWidth={1.5}
                  />
                  <circle cx={x + 22} cy={y + 28} r={11} fill="#0284c7" />
                  <text
                    x={x + 22}
                    y={y + 32}
                    textAnchor="middle"
                    className="fill-white text-[11px] font-bold"
                  >
                    {idx + 1}
                  </text>
                  <text
                    x={x + 42}
                    y={y + 32}
                    className="fill-slate-800 text-[10px] font-semibold"
                  >
                    {shortLabel}
                  </text>
                  {hasNextInRow && (
                    <line
                      x1={x + 178}
                      y1={y + 28}
                      x2={x + 208}
                      y2={y + 28}
                      stroke="#0284c7"
                      strokeWidth={2}
                      markerEnd="url(#process-arrow)"
                    />
                  )}
                  {hasNextRow && (
                    <path
                      d={`M ${x + 88} ${y + 58} L ${x + 88} ${y + 74} L 104 ${y + 74} L 104 ${y + 90}`}
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={2}
                      markerEnd="url(#process-arrow)"
                    />
                  )}
                </g>
              );
            })}
          </svg>
        </div>
      )}

      {task1Type === "map" && mapChanges.length > 0 && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(["before", "after"] as const).map((phase) => (
              <div
                key={phase}
                className="rounded-lg border border-slate-200 bg-white p-2.5"
              >
                <p
                  className={`mb-1.5 text-[11px] font-extrabold uppercase tracking-wide ${
                    phase === "before" ? "text-slate-500" : "text-emerald-600"
                  }`}
                >
                  {phase === "before" ? "Before (Original)" : "After (Redeveloped)"}
                </p>
                <svg
                  viewBox="0 0 280 160"
                  className="w-full rounded border border-slate-100 bg-slate-50"
                  role="img"
                  aria-label={`Map ${phase}`}
                >
                  <line x1="0" y1="80" x2="280" y2="80" stroke="#cbd5e1" strokeWidth="6" />
                  <line x1="140" y1="0" x2="140" y2="160" stroke="#cbd5e1" strokeWidth="6" />
                  <text x="262" y="16" className="fill-slate-400 text-[9px] font-bold">
                    N ↑
                  </text>
                  {mapChanges.slice(0, 4).map((change, idx) => {
                    const col = idx % 2;
                    const row = Math.floor(idx / 2);
                    const x = 14 + col * 136;
                    const y = 14 + row * 76;
                    const raw = phase === "before" ? change.before : change.after;
                    const label = raw.length > 20 ? `${raw.slice(0, 18)}…` : raw;
                    return (
                      <g key={idx}>
                        <rect
                          x={x}
                          y={y}
                          width={116}
                          height={56}
                          rx={8}
                          fill={phase === "before" ? "#f1f5f9" : "#ecfdf5"}
                          stroke={phase === "before" ? "#94a3b8" : "#10b981"}
                          strokeWidth={1.5}
                        />
                        <text
                          x={x + 58}
                          y={y + 32}
                          textAnchor="middle"
                          className={`text-[9px] font-bold ${
                            phase === "before" ? "fill-slate-700" : "fill-emerald-800"
                          }`}
                        >
                          {label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
