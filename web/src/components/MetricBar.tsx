import React from "react";
import { motion } from "motion/react";
import { spring } from "../lib/motion";
import { cn } from "../lib/utils";

export type MetricTone = "auto" | "util" | "vram" | "cyan" | "emerald" | "amber" | "rose" | "violet" | "slate";

interface MetricBarProps {
  percent: number;
  /**
   * `auto` is a severity meter (accent → warning → critical at 85 % / 95 %).
   * Other tones are fixed measure colors; the unfilled track is a lighter step of the same hue.
   */
  tone?: MetricTone;
  heightClass?: string;
  className?: string;
  /** Muted rendering for frozen (paused / standby) readings. */
  frozen?: boolean;
  /** Accessible name, e.g. "GPU 0 算力". */
  label?: string;
}

type FixedTone = Exclude<MetricTone, "auto">;

const FILL: Record<FixedTone, string> = {
  util: "bg-util",
  vram: "bg-vram",
  cyan: "bg-cyan-400",
  emerald: "bg-ok",
  amber: "bg-warn",
  rose: "bg-crit",
  violet: "bg-vram",
  slate: "bg-slate-400",
};

const TRACK: Record<FixedTone, string> = {
  util: "bg-util/15",
  vram: "bg-vram/15",
  cyan: "bg-cyan-400/12",
  emerald: "bg-ok/12",
  amber: "bg-warn/14",
  rose: "bg-crit/14",
  violet: "bg-vram/15",
  slate: "bg-slate-400/12",
};

function resolveTone(tone: MetricTone, pct: number): FixedTone {
  if (tone !== "auto") return tone;
  if (pct >= 95) return "rose";
  if (pct >= 85) return "amber";
  return "util";
}

/**
 * Spring-driven meter. The fill is a full-width rounded bar translated on the X axis
 * (GPU-composited transform — no width/layout animation, and the rounded data-end never distorts).
 */
export const MetricBar: React.FC<MetricBarProps> = ({
  percent,
  tone = "auto",
  heightClass = "h-1.5",
  className,
  frozen = false,
  label,
}) => {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(percent) ? percent : 0));
  const resolved = resolveTone(tone, clamped);

  return (
    <div
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn("relative w-full overflow-hidden rounded-full", TRACK[resolved], heightClass, className)}
    >
      <motion.div
        className={cn(
          "absolute inset-0 rounded-full transition-[background-color,opacity,filter] duration-300",
          FILL[resolved],
          frozen && "opacity-50 saturate-[.35]"
        )}
        initial={{ x: "-100%" }}
        animate={{ x: `${clamped - 100}%` }}
        transition={spring.meter}
      />
    </div>
  );
};
