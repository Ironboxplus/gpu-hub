import React, { useId } from "react";
import { CHART } from "../lib/palette";

interface SparklineProps {
  values: number[];
  max?: number;
  width?: number;
  height?: number;
  color?: string;
  className?: string;
  /** Hide the live end-dot (e.g. while readings are frozen). */
  frozen?: boolean;
}

/** Compact trend line with a 10 % area wash and a ringed end-dot marking "now". */
export const Sparkline: React.FC<SparklineProps> = ({
  values,
  max = 100,
  width = 88,
  height = 22,
  color = "#338ced",
  className = "",
  frozen = false,
}) => {
  const gradId = `spark-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (values.length < 2) {
    return (
      <svg width={width} height={height} className={className} aria-hidden="true">
        <line x1={0} y1={height - 2} x2={width} y2={height - 2} stroke={CHART.grid} strokeWidth={1} />
      </svg>
    );
  }

  const padY = 3;
  const padR = 3;
  const usableW = width - padR;
  const usableH = height - padY * 2;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * usableW;
    const clamped = Math.max(0, Math.min(max, v));
    const y = padY + usableH - (clamped / max) * usableH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });

  const lineD = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const [lastX, lastY] = pts[pts.length - 1];
  const areaD = `${lineD} L${lastX},${height} L${pts[0][0]},${height} Z`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className={`overflow-visible ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={frozen ? 0.08 : 0.22} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path
        d={lineD}
        fill="none"
        stroke={color}
        strokeOpacity={frozen ? 0.45 : 1}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      {!frozen && <circle cx={lastX} cy={lastY} r={2.5} fill={color} stroke={CHART.surface} strokeWidth={1.5} />}
    </svg>
  );
};
