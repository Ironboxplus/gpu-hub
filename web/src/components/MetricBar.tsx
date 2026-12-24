import React from "react";

interface MetricBarProps {
  percent: number;
  tone?: "cyan" | "emerald" | "amber" | "rose" | "violet" | "auto";
  heightClass?: string;
}

export const MetricBar: React.FC<MetricBarProps> = ({
  percent,
  tone = "auto",
  heightClass = "h-1.5",
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const fillClass =
    tone === "auto"
      ? clamped >= 80
        ? "bg-emerald-400"
        : clamped >= 30
          ? "bg-amber-400"
          : "bg-slate-500"
      : tone === "cyan"
        ? "bg-cyan-400"
        : tone === "emerald"
          ? "bg-emerald-400"
          : tone === "amber"
            ? "bg-amber-400"
            : tone === "rose"
              ? "bg-rose-400"
              : "bg-violet-400";

  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-800/90 ${heightClass}`}>
      <div
        className={`h-full rounded-full transition-all duration-500 ease-out ${fillClass}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};
