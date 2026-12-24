import React from "react";
import { ChevronRight, Hourglass, Laptop, Server, Terminal } from "lucide-react";
import { MetricBar } from "../../components/MetricBar";
import { Beacon } from "../../components/ui/Beacon";
import { Pill } from "../../components/ui/Pill";
import { formatDuration, formatMiB, percentOf } from "../../lib/format";
import { gpuColor } from "../../lib/palette";
import { PluginSlot, type AppRuntimeContext, type NodeSlotProps } from "../../lib/plugin-registry";
import { cn } from "../../lib/utils";
import type { GpuMetric, NodeSnapshot } from "../../types";
import { PowerVital, shortGpuName, TempVital, vramTone } from "./GpuRow";
import { nodeTarget } from "./NodeCard";
import { isGpuBusy, isMuted, sortedGpus, type NodeStatus } from "./node-state";

interface NodeListItemProps {
  node: NodeSnapshot;
  status: NodeStatus;
  now: number;
  ctx: AppRuntimeContext;
  onSelect: (node: NodeSnapshot) => void;
}

function GpuLine({ gpu, slot, now, muted }: { gpu: GpuMetric; slot: number; now: number; muted: boolean }) {
  const memPct = percentOf(gpu.memUsedMiB, gpu.memTotalMiB);
  const vTone = vramTone(memPct);
  const procs = gpu.processes ?? [];
  const idleMs = gpu.idleSince ? Math.max(0, now - gpu.idleSince) : 0;

  return (
    <div className="grid grid-cols-[2.75rem_minmax(0,1fr)] items-center gap-x-3 gap-y-2 px-3 py-2.5 md:grid-cols-[2.75rem_minmax(9rem,1fr)_minmax(15rem,2fr)_minmax(9.5rem,auto)] md:py-2">
      <span className="inline-flex h-5 w-fit items-center gap-1.5 rounded-md bg-surface-3 pl-1 pr-1.5 font-mono text-[10.5px] font-semibold text-ink-2 ring-1 ring-inset ring-line">
        <span className="h-3 w-[3px] rounded-full" style={{ backgroundColor: gpuColor(slot) }} />G{gpu.index}
      </span>

      <div className="flex min-w-0 items-center gap-2">
        <span className="min-w-0 truncate text-[12.5px] font-medium text-ink" title={gpu.name}>
          {shortGpuName(gpu.name)}
        </span>
        {procs.length > 0 ? (
          <span
            className="inline-flex min-w-0 items-center gap-1 font-mono text-[10.5px] text-ink-3"
            title={procs.map((p) => `${p.fullName || p.name} (PID ${p.pid}, ${formatMiB(p.usedMiB)} GiB)`).join("\n")}
          >
            <Terminal className="size-3 shrink-0 text-ink-4" />
            <span className="truncate">{procs[0].name}</span>
            {procs.length > 1 && <span className="shrink-0 text-ink-4">+{procs.length - 1}</span>}
          </span>
        ) : gpu.idleSince !== null && idleMs >= 60_000 ? (
          <Pill tone="idle" icon={Hourglass}>
            空闲 <span className="font-mono tabular-nums">{formatDuration(idleMs)}</span>
          </Pill>
        ) : null}
      </div>

      <div className="col-span-2 grid grid-cols-2 gap-3 md:col-span-1">
        <div className="min-w-0">
          <div className="mb-1 flex items-baseline justify-between text-[10.5px]">
            <span className="text-ink-3">算力</span>
            <span className={cn("font-mono tabular-nums", muted ? "text-ink-3" : "text-ink")}>{Math.round(gpu.util)}%</span>
          </div>
          <MetricBar percent={gpu.util} tone="util" heightClass="h-1" frozen={muted} label={`GPU ${gpu.index} 算力`} />
        </div>
        <div className="min-w-0">
          <div className="mb-1 flex items-baseline justify-between gap-2 text-[10.5px]">
            <span className="text-ink-3">显存</span>
            <span
              className={cn(
                "truncate font-mono tabular-nums",
                vTone === "rose" ? "text-crit" : vTone === "amber" ? "text-warn" : muted ? "text-ink-3" : "text-ink-2"
              )}
            >
              {formatMiB(gpu.memUsedMiB)}
              <span className="text-ink-4">/{formatMiB(gpu.memTotalMiB, 0)}G</span>
            </span>
          </div>
          <MetricBar percent={memPct} tone={vTone} heightClass="h-1" frozen={muted} label={`GPU ${gpu.index} 显存`} />
        </div>
      </div>

      <div className="col-span-2 flex flex-wrap items-center gap-x-3.5 gap-y-1 md:col-span-1 md:justify-end">
        <TempVital tempC={gpu.tempC} muted={muted} />
        <PowerVital powerW={gpu.powerW} limitW={gpu.powerLimitW} muted={muted} />
      </div>
    </div>
  );
}

/** Dense list rendering of one node: header line + one aligned line per GPU. */
export const NodeListItem: React.FC<NodeListItemProps> = ({ node, status, now, ctx, onSelect }) => {
  const gpus = sortedGpus(node);
  const muted = isMuted(status);
  const target = nodeTarget(node);
  const busy = gpus.filter(isGpuBusy).length;
  const cpuPct = percentOf(node.cpu?.usedCores, node.cpu?.cores);
  const memPct = percentOf(node.cpu?.memUsedBytes, node.cpu?.memTotalBytes);
  const StatusIcon = status.icon;

  return (
    <article
      data-state={status.state}
      onClick={() => onSelect(node)}
      className={cn(
        "panel cursor-pointer overflow-hidden rounded-xl border border-line transition-[border-color] duration-200 hover:border-line-bright",
        status.state === "error" && "border-crit/35",
        (status.state === "stale" || status.state === "reconnecting") && "border-warn/28"
      )}
    >
      <header className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 border-b border-line bg-surface-2/50 px-3 py-2">
        <Beacon tone={status.beacon} />
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSelect(node);
          }}
          className="group/name inline-flex min-w-0 max-w-full items-center gap-1 rounded text-left text-[13px] font-semibold text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
        >
          <span className="truncate">{node.name}</span>
          <ChevronRight className="size-3.5 shrink-0 text-ink-4 transition-transform group-hover/name:translate-x-0.5" />
        </button>
        <span className="inline-flex min-w-0 items-center gap-1 text-[11px] text-ink-3">
          {target.local ? <Laptop className="size-3 text-accent/80" /> : <Server className="size-3 text-ink-4" />}
          <span className={cn("truncate", !target.local && "font-mono")}>{target.label}</span>
        </span>
        {status.state !== "live" && (
          <Pill
            tone={status.pill}
            icon={StatusIcon}
            iconClassName={status.state === "reconnecting" ? "animate-spin" : undefined}
            title={status.detail}
          >
            {status.label}
          </Pill>
        )}
        <PluginSlot<NodeSlotProps> name="node-card-badges" ctx={ctx} props={{ node }} />
        <div className="ml-auto flex items-center gap-3 font-mono text-[10.5px] tabular-nums text-ink-3">
          {node.cpu && (
            <>
              <span title="CPU 占用">
                CPU <span className="text-ink-2">{Math.round(cpuPct)}%</span>
              </span>
              <span title="内存占用">
                MEM <span className="text-ink-2">{Math.round(memPct)}%</span>
              </span>
            </>
          )}
          {gpus.length > 0 && (
            <span>
              <span className="text-ink-2">{busy}</span>/{gpus.length} <span className="font-sans">忙碌</span>
            </span>
          )}
          <span className="contents" onClick={(e) => e.stopPropagation()}>
            <PluginSlot<NodeSlotProps> name="node-card-actions" ctx={ctx} props={{ node }} />
          </span>
        </div>
      </header>

      {node.noGpu ? (
        <div className="px-3 py-2.5 text-[11px] text-ink-3">无 GPU 节点 · 仅采集 CPU / 内存</div>
      ) : gpus.length > 0 ? (
        <div className="divide-y divide-line">
          {gpus.map((g, i) => (
            <GpuLine key={g.uuid || `${node.id}-${g.index}`} gpu={g} slot={i} now={now} muted={muted} />
          ))}
        </div>
      ) : (
        <div
          className={cn(
            "px-3 py-2.5 font-mono text-[11px]",
            status.state === "error" ? "text-rose-300/90" : "text-ink-3"
          )}
        >
          {status.state === "error"
            ? node.channels?.gpu?.error || status.detail
            : status.state === "standby" || status.state === "frozen"
              ? "待机中 · 恢复采集后自动刷新"
              : "等待 GPU 遥测数据接入…"}
        </div>
      )}
    </article>
  );
};
