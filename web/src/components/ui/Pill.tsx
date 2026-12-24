import React from "react";
import { cn } from "../../lib/utils";

export type PillTone = "neutral" | "ok" | "warn" | "serious" | "crit" | "standby" | "idle" | "accent";

const TONE: Record<PillTone, string> = {
  neutral: "bg-surface-3/80 text-ink-2 ring-line-strong",
  ok: "bg-ok/10 text-emerald-200 ring-ok/25",
  warn: "bg-warn/10 text-amber-200 ring-warn/25",
  serious: "bg-serious/10 text-orange-200 ring-serious/25",
  crit: "bg-crit/10 text-rose-200 ring-crit/30",
  standby: "bg-standby/8 text-slate-300 ring-standby/20",
  idle: "bg-idle/8 text-sky-200 ring-idle/20",
  accent: "bg-accent/10 text-cyan-200 ring-accent/25",
};

const ICON_TONE: Record<PillTone, string> = {
  neutral: "text-ink-3",
  ok: "text-ok",
  warn: "text-warn",
  serious: "text-serious",
  crit: "text-crit",
  standby: "text-standby",
  idle: "text-idle",
  accent: "text-accent",
};

interface PillProps {
  tone?: PillTone;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  mono?: boolean;
  title?: string;
  className?: string;
  children: React.ReactNode;
}

/** Status / metadata pill. Status tones always carry an icon so color is never the only cue. */
export function Pill({ tone = "neutral", icon: Icon, iconClassName, mono, title, className, children }: PillProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex h-5 max-w-full shrink-0 items-center gap-1 rounded-md px-1.5 text-[10.5px] font-medium leading-none ring-1 ring-inset",
        mono && "font-mono tabular-nums",
        TONE[tone],
        className
      )}
    >
      {Icon && <Icon className={cn("size-3 shrink-0", ICON_TONE[tone], iconClassName)} />}
      <span className="truncate">{children}</span>
    </span>
  );
}
