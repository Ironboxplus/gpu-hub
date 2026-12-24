import React, { useId } from "react";

interface SparklineProps {
  values: number[];
  max?: number;
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}

export const Sparkline: React.FC<SparklineProps> = ({
  values,
  max = 100,
  width = 88,
  height = 22,
  color = "#22d3ee",
  className = "",
}) => {
  const gradId = useId();
  if (!values.length) {
    return (
      <svg width={width} height={height} className={className} aria-hidden="true">
        <line x1={0} y1={height - 2} x2={width} y2={height - 2} stroke="rgba(148,163,184,0.2)" strokeWidth={1} strokeDasharray="2 2" />
      </svg>
    );
  }

  const padY = 2;
  const usableH = height - padY * 2;
  const pts = values.map((v, i) => {
    const x = values.length === 1 ? width : (i / (values.length - 1)) * width;
    const clamped = Math.max(0, Math.min(max, v));
    const y = padY + usableH - (clamped / max) * usableH;
    return [Number(x.toFixed(1)), Number(y.toFixed(1))] as const;
  });

  const lineD = pts.map(([x, y], i) => `${i === 0 ? "M" : "L"}${x},${y}`).join(" ");
  const areaD = `${lineD} L${pts[pts.length - 1][0]},${height} L${pts[0][0]},${height} Z`;
  const [lastX, lastY] = pts[pts.length - 1];

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`overflow-visible ${className}`}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.32" />
          <stop offset="100%" stopColor={color} stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={areaD} fill={`url(#${gradId})`} />
      <path d={lineD} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lastX} cy={lastY} r={2} fill={color} />
    </svg>
  );
};
