import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronDown,
  Fan,
  Flame,
  Gauge,
  Hourglass,
  Terminal,
  Thermometer,
  ThermometerSun,
  TriangleAlert,
  Zap,
} from "lucide-react";
import { MetricBar } from "../../components/MetricBar";
import { Sparkline } from "../../components/Sparkline";
import { Pill } from "../../components/ui/Pill";
import { formatDuration, formatMiB, percentOf, tempLevel } from "../../lib/format";
import { collapse, press } from "../../lib/motion";
import { gpuColor } from "../../lib/palette";
import { cn } from "../../lib/utils";
import type { GpuMetric, HistoryPoint } from "../../types";

/** Shorten vendor prefixes for the row title; the full name stays in the tooltip. */
export function shortGpuName(name: string): string {
  return name.replace(/^NVIDIA\s+/i, "").replace(/^GeForce\s+/i, "").trim() || name;
}

export const VRAM_WARN_PCT = 88;
export const VRAM_CRIT_PCT = 96;

export function vramTone(pct: number): "vram" | "amber" | "rose" {
  if (pct >= VRAM_CRIT_PCT) return "rose";
  if (pct >= VRAM_WARN_PCT) return "amber";
  return "vram";
}

interface VitalProps {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  tone?: "normal" | "warn" | "crit";
  muted?: boolean;
  children: React.ReactNode;
}

/** One vital sign: icon + value. Severity changes the icon shape AND the color. */
export function Vital({ icon: Icon, title, tone = "normal", muted, children }: VitalProps) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap font-mono text-[11px] tabular-nums",
        tone === "crit" ? "font-semibold text-crit" : tone === "warn" ? "text-warn" : "text-ink-2",
        muted && "opacity-60"
      )}
    >
      <Icon
        className={cn(
          "size-3.5 shrink-0",
          tone === "crit" ? "text-crit" : tone === "warn" ? "text-warn" : "text-ink-4"
        )}
      />
      {children}
    </span>
  );
}

export function TempVital({ tempC, muted }: { tempC: number | null; muted?: boolean }) {
  const level = tempLevel(tempC);
  const icon = level === "hot" ? Flame : level === "warm" ? ThermometerSun : Thermometer;
  return (
    <Vital
      icon={icon}
      title={level === "hot" ? "核心温度 · 过热" : level === "warm" ? "核心温度 · 偏高" : "核心温度"}
      tone={level === "hot" ? "crit" : level === "warm" ? "warn" : "normal"}
      muted={muted}
    >
      {tempC !== null ? `${Math.round(tempC)}°C` : "-"}
      {level === "hot" && <span className="sr-only">过热</span>}
    </Vital>
  );
}

export function PowerVital({
  powerW,
  limitW,
  muted,
}: {
  powerW: number | null;
  limitW: number | null;
  muted?: boolean;
}) {
  if (powerW === null) return null;
  const nearCap = limitW ? powerW / limitW >= 0.95 : false;
  return (
    <Vital icon={Zap} title={nearCap ? "实时功耗 · 接近功耗墙" : "实时功耗 / 功耗上限"} tone={nearCap ? "warn" : "normal"} muted={muted}>
      {Math.round(powerW)}
      <span className="text-ink-4">{limitW ? `/${Math.round(limitW)}W` : "W"}</span>
    </Vital>
  );
}

interface GpuRowProps {
  gpu: GpuMetric;
  /** Identity slot (position inside the node) — fixed color across card, list and drawer charts. */
  slot: number;
  sparkline: HistoryPoint[];
  now: number;
  muted: boolean;
}

/**
 * One GPU on a shared baseline: utilization + VRAM dual track (values right-aligned so rows
 * compare vertically), vitals with icon + color encoding, process chips and idle duration.
 */
export const GpuRow: React.FC<GpuRowProps> = ({ gpu, slot, sparkline, now, muted }) => {
  const [procOpen, setProcOpen] = useState(false);
  const color = gpuColor(slot);
  const memPct = percentOf(gpu.memUsedMiB, gpu.memTotalMiB);
  const vTone = vramTone(memPct);
  const idleMs = gpu.idleSince ? Math.max(0, now - gpu.idleSince) : 0;
  const procs = gpu.processes ?? [];
  const extraProcs = procs.length - 2;

  const sparkVals = sparkline
    .map((p) => p.gpus.find((x) => x.index === gpu.index)?.util)
    .filter((v): v is number => v !== undefined);

  return (
    <div className="py-2.5 first:pt-1 last:pb-0">
      {/* Identity + name + idle + trend */}
      <div className="flex min-w-0 items-center gap-2">
        <span className="inline-flex h-5 shrink-0 items-center gap-1.5 rounded-md bg-surface-3 pl-1 pr-1.5 font-mono text-[10.5px] font-semibold text-ink-2 ring-1 ring-inset ring-line">
          <span className="h-3 w-[3px] rounded-full" style={{ backgroundColor: color }} />
          G{gpu.index}
        </span>
        <span className="min-w-0 truncate text-[12.5px] font-medium text-ink" title={gpu.name}>
          {shortGpuName(gpu.name)}
        </span>
        <AnimatePresence initial={false}>
          {gpu.idleSince !== null && idleMs >= 60_000 && (
            <motion.span
              key="idle"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="shrink-0"
            >
              <Pill tone="idle" icon={Hourglass} title="连续空闲时长（无进程且低负载）">
                空闲 <span className="font-mono tabular-nums">{formatDuration(idleMs)}</span>
              </Pill>
            </motion.span>
          )}
        </AnimatePresence>
        <Sparkline
          values={sparkVals}
          width={72}
          height={20}
          color={color}
          frozen={muted}
          className="ml-auto hidden shrink-0 sm:block"
        />
      </div>

      {/* Dual-track meter on a shared baseline */}
      <div className="mt-2 grid grid-cols-[2rem_minmax(0,1fr)_minmax(4.75rem,auto)] items-center gap-x-2.5 gap-y-1.5">
        <span className="text-[10.5px] text-ink-3">算力</span>
        <MetricBar percent={gpu.util} tone="util" heightClass="h-1.5" frozen={muted} label={`GPU ${gpu.index} 算力利用率`} />
        <span
          className={cn(
            "text-right font-mono text-[11.5px] font-medium tabular-nums",
            muted ? "text-ink-3" : "text-ink"
          )}
        >
          {Math.round(gpu.util)}%
        </span>

        <span className="text-[10.5px] text-ink-3">显存</span>
        <MetricBar percent={memPct} tone={vTone} heightClass="h-1.5" frozen={muted} label={`GPU ${gpu.index} 显存占用`} />
        <span
          className={cn(
            "inline-flex items-center justify-end gap-1 text-right font-mono text-[11.5px] tabular-nums",
            vTone === "rose" ? "text-crit" : vTone === "amber" ? "text-warn" : muted ? "text-ink-3" : "text-ink-2"
          )}
          title={vTone !== "vram" ? "显存接近占满，新任务可能 OOM" : "已用 / 总显存 (GiB)"}
        >
          {vTone !== "vram" && <TriangleAlert className="size-3 shrink-0" />}
          {formatMiB(gpu.memUsedMiB)}
          <span className="text-ink-4">/{formatMiB(gpu.memTotalMiB, 0)}G</span>
        </span>
      </div>

      {/* Vitals */}
      <div className="mt-2 flex flex-wrap items-center gap-x-3.5 gap-y-1">
        <TempVital tempC={gpu.tempC} muted={muted} />
        <PowerVital powerW={gpu.powerW} limitW={gpu.powerLimitW} muted={muted} />
        {gpu.clockGrMHz !== null && (
          <Vital icon={Gauge} title="图形核心频率" muted={muted}>
            {Math.round(gpu.clockGrMHz)}
            <span className="text-ink-4">MHz</span>
          </Vital>
        )}
        {gpu.fanPct !== null && (
          <Vital icon={Fan} title="风扇转速" muted={muted}>
            {Math.round(gpu.fanPct)}%
          </Vital>
        )}
      </div>

      {/* Processes: two inline chips, the rest behind an explicit toggle */}
      {procs.length > 0 && (
        <div className="mt-2 flex min-w-0 flex-wrap items-center gap-1.5">
          {procs.slice(0, 2).map((p) => (
            <span
              key={`${p.pid}-${p.name}`}
              title={`${p.fullName || p.name} · PID ${p.pid}`}
              className="inline-flex h-5 max-w-[12rem] items-center gap-1 rounded-md bg-surface-3/80 px-1.5 font-mono text-[10.5px] text-ink-2 ring-1 ring-inset ring-line"
            >
              <Terminal className="size-3 shrink-0 text-ink-4" />
              <span className="truncate">{p.name}</span>
              <span className="shrink-0 text-ink-3">{formatMiB(p.usedMiB)}G</span>
            </span>
          ))}
          {extraProcs > 0 && (
            <motion.button
              type="button"
              whileTap={press}
              aria-expanded={procOpen}
              onClick={(e) => {
                e.stopPropagation();
                setProcOpen((o) => !o);
              }}
              className="inline-flex h-5 items-center gap-0.5 rounded-md px-1.5 text-[10.5px] font-medium text-ink-3 ring-1 ring-inset ring-line transition-colors hover:bg-surface-3 hover:text-ink"
            >
              {procOpen ? "收起" : `+${extraProcs} 个进程`}
              <ChevronDown className={cn("size-3 transition-transform duration-200", procOpen && "rotate-180")} />
            </motion.button>
          )}
        </div>
      )}
      <AnimatePresence initial={false}>
        {procOpen && extraProcs > 0 && (
          <motion.div
            key="procs"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={collapse}
            className="overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <ul className="mt-1.5 space-y-1 rounded-lg border border-line bg-canvas/40 p-1.5">
              {procs.map((p) => (
                <li
                  key={`${p.pid}-${p.name}-full`}
                  className="grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-center gap-2 px-1 font-mono text-[10.5px] tabular-nums"
                >
                  <span className="text-ink-4">{p.pid}</span>
                  <span className="truncate text-ink-2" title={p.fullName || p.name}>
                    {p.fullName || p.name}
                  </span>
                  <span className="text-ink">{formatMiB(p.usedMiB)} GiB</span>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
