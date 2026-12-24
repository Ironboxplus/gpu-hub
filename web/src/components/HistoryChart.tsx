import React, { useState } from "react";
import { formatTime } from "../lib/format";

export interface ChartSeries {
  id: string;
  label: string;
  color: string;
  unit?: string;
  values: Array<number | null>;
}

interface HistoryChartProps {
  timestamps: number[];
  series: ChartSeries[];
  max?: number;
  height?: number;
  title: string;
}

export const HistoryChart: React.FC<HistoryChartProps> = ({
  timestamps,
  series,
  max,
  height = 160,
  title,
}) => {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const width = 620;
  const padL = 36;
  const padR = 12;
  const padT = 12;
  const padB = 22;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const numericMax =
    max ??
    Math.max(
      10,
      ...series.flatMap((s) => s.values.filter((v): v is number => v !== null && Number.isFinite(v)))
    );

  const count = timestamps.length;
  const xAt = (i: number) => (count <= 1 ? padL + innerW : padL + (i / (count - 1)) * innerW);
  const yAt = (v: number) => padT + innerH - (Math.max(0, Math.min(numericMax, v)) / numericMax) * innerH;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="rounded-xl border border-slate-800/80 bg-[#0B111B] p-3.5">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium tracking-wide text-slate-300">{title}</span>
        <div className="flex flex-wrap items-center gap-3 text-[11px]">
          {series.map((s) => {
            const val = hoverIdx !== null ? s.values[hoverIdx] : s.values.at(-1);
            return (
              <span key={s.id} className="inline-flex items-center gap-1.5 font-mono text-slate-300">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: s.color }} />
                <span className="text-slate-400">{s.label}</span>
                <span className="tabular-nums text-slate-100">
                  {val !== null && val !== undefined ? `${Math.round(val * 10) / 10}${s.unit ?? ""}` : "-"}
                </span>
              </span>
            );
          })}
          {hoverIdx !== null && timestamps[hoverIdx] && (
            <span className="font-mono text-slate-500">{formatTime(timestamps[hoverIdx])}</span>
          )}
        </div>
      </div>

      {count < 2 ? (
        <div className="flex h-32 items-center justify-center text-xs text-slate-500">
          采样积累中（至少需要 2 个数据点）…
        </div>
      ) : (
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-40 w-full select-none"
          onMouseLeave={() => setHoverIdx(null)}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * width;
            const ratio = Math.max(0, Math.min(1, (relX - padL) / innerW));
            setHoverIdx(Math.round(ratio * (count - 1)));
          }}
        >
          {gridTicks.map((t) => {
            const y = padT + innerH * (1 - t);
            const label = Math.round(numericMax * t);
            return (
              <g key={t}>
                <line x1={padL} y1={y} x2={width - padR} y2={y} stroke="rgba(148,163,184,0.12)" strokeWidth={1} />
                <text x={padL - 6} y={y + 3} textAnchor="end" className="fill-slate-500 font-mono text-[9px]">
                  {label}
                </text>
              </g>
            );
          })}

          {series.map((s) => {
            let d = "";
            s.values.forEach((v, i) => {
              if (v === null || v === undefined) return;
              const cmd = !d || s.values[i - 1] === null ? "M" : "L";
              d += `${cmd}${xAt(i).toFixed(1)},${yAt(v).toFixed(1)} `;
            });
            return (
              <path
                key={s.id}
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={1.75}
                strokeLinejoin="round"
                strokeLinecap="round"
              />
            );
          })}

          {hoverIdx !== null && (
            <g>
              <line
                x1={xAt(hoverIdx)}
                y1={padT}
                x2={xAt(hoverIdx)}
                y2={padT + innerH}
                stroke="rgba(148,163,184,0.38)"
                strokeWidth={1}
                strokeDasharray="3 3"
              />
              {series.map((s) => {
                const v = s.values[hoverIdx];
                if (v === null || v === undefined) return null;
                return <circle key={s.id} cx={xAt(hoverIdx)} cy={yAt(v)} r={3} fill={s.color} stroke="#0B111B" strokeWidth={1.5} />;
              })}
            </g>
          )}

          {/* Start / mid / end time labels */}
          {[0, Math.floor((count - 1) / 2), count - 1].map((idx) => (
            <text
              key={idx}
              x={xAt(idx)}
              y={height - 4}
              textAnchor={idx === 0 ? "start" : idx === count - 1 ? "end" : "middle"}
              className="fill-slate-500 font-mono text-[9px]"
            >
              {formatTime(timestamps[idx])}
            </text>
          ))}
        </svg>
      )}
    </div>
  );
};
