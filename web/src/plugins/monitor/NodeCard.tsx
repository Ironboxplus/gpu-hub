import React, { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Check,
  ChevronRight,
  CircuitBoard,
  Copy,
  Cpu,
  Laptop,
  MemoryStick,
  Monitor,
  Moon,
  Server,
  TriangleAlert,
} from "lucide-react";
import { MetricBar } from "../../components/MetricBar";
import { Beacon } from "../../components/ui/Beacon";
import { Button } from "../../components/ui/Button";
import { Pill } from "../../components/ui/Pill";
import { formatBytesGiB, percentOf } from "../../lib/format";
import { spring } from "../../lib/motion";
import { PluginSlot, type AppRuntimeContext, type NodeSlotProps } from "../../lib/plugin-registry";
import { cn, copyText } from "../../lib/utils";
import type { NodeSnapshot } from "../../types";
import { GpuRow } from "./GpuRow";
import {
  deriveNodeStatus,
  isGpuBusy,
  isMuted,
  isStreamFrozen,
  sortedGpus,
  type NodeStatus,
} from "./node-state";

interface NodeCardProps {
  node: NodeSnapshot;
  now: number;
  ctx: AppRuntimeContext;
  onSelect: (node: NodeSnapshot) => void;
}

/** Where the node is collected from: local runner, SSH alias, or user@host. */
export function nodeTarget(node: NodeSnapshot): { label: string; local: boolean } {
  if (node.ssh?.local) return { label: "本机直采", local: true };
  if (node.ssh?.alias) return { label: node.ssh.alias, local: false };
  if (node.ssh?.host) {
    return { label: `${node.ssh.user ? `${node.ssh.user}@` : ""}${node.ssh.host}`, local: false };
  }
  return { label: node.provider, local: false };
}

export function canCopySsh(node: NodeSnapshot): boolean {
  const hint = node.ssh?.commandHint;
  return Boolean(hint) && !node.ssh?.local && hint !== "local";
}

const STATUS_BORDER: Partial<Record<NodeStatus["state"], string>> = {
  error: "border-crit/35 hover:border-crit/55",
  stale: "border-warn/28 hover:border-warn/45",
  reconnecting: "border-warn/28 hover:border-warn/45",
};

export const NodeCard: React.FC<NodeCardProps> = ({ node, now, ctx, onSelect }) => {
  const [copied, setCopied] = useState(false);
  const status = deriveNodeStatus(node, now, isStreamFrozen(ctx));
  const muted = isMuted(status);
  const gpus = sortedGpus(node);
  const busy = gpus.filter(isGpuBusy).length;
  const target = nodeTarget(node);
  const cpuPct = percentOf(node.cpu?.usedCores, node.cpu?.cores);
  const memPct = percentOf(node.cpu?.memUsedBytes, node.cpu?.memTotalBytes);
  const cpuErr = node.channels?.cpu?.error;
  const gpuErr = node.channels?.gpu?.error;
  const StatusIcon = status.icon;
  const OsIcon = node.os === "windows" ? Monitor : Server;

  const handleCopy = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const cmd = node.ssh?.commandHint;
    if (!cmd) return;
    if (await copyText(cmd)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  return (
    <article
      data-testid="node-card"
      data-state={status.state}
      onClick={() => onSelect(node)}
      className={cn(
        "panel group relative flex h-full cursor-pointer flex-col rounded-2xl border border-line p-4 transition-[border-color] duration-200 hover:border-line-bright",
        STATUS_BORDER[status.state]
      )}
    >
      {/* ── Header ─────────────────────────────────────────── */}
      <header className="flex items-start gap-3">
        <span className="mt-[6px]">
          <Beacon tone={status.beacon} />
        </span>
        <div className="min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect(node);
            }}
            className="group/name flex max-w-full items-center gap-1 rounded text-left text-[14px] font-semibold tracking-[-0.01em] text-ink outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            title={`查看 ${node.name} 的趋势与详情`}
          >
            <span className="truncate">{node.name}</span>
            <ChevronRight className="size-3.5 shrink-0 text-ink-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-ink-2" />
          </button>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-3">
            <span className="inline-flex min-w-0 items-center gap-1">
              {target.local ? (
                <Laptop className="size-3 shrink-0 text-accent/80" />
              ) : (
                <Server className="size-3 shrink-0 text-ink-4" />
              )}
              <span className={cn("truncate", !target.local && "font-mono")}>{target.label}</span>
            </span>
            <span className="text-ink-4">·</span>
            <span className="inline-flex items-center gap-1">
              <OsIcon className="size-3 text-ink-4" />
              {node.os === "windows" ? "Windows" : "Linux"}
            </span>
            {node.region && (
              <>
                <span className="text-ink-4">·</span>
                <span>{node.region}</span>
              </>
            )}
          </div>
        </div>

        <div className="-mr-1 -mt-1 flex shrink-0 items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
          {canCopySsh(node) && (
            <Button
              size="icon-sm"
              variant="ghost"
              icon={copied ? Check : Copy}
              iconClassName={copied ? "text-ok" : undefined}
              onClick={handleCopy}
              title={copied ? "已复制" : `复制 ${node.ssh?.commandHint ?? ""}`}
              aria-label="复制 SSH 命令"
            />
          )}
          {/* Plugin slot: power / restart / release actions */}
          <PluginSlot<NodeSlotProps> name="node-card-actions" ctx={ctx} props={{ node }} />
        </div>
      </header>

      {/* ── Badges ─────────────────────────────────────────── */}
      <div className="mt-2.5 flex min-h-5 flex-wrap items-center gap-1.5">
        <AnimatePresence initial={false} mode="popLayout">
          {status.state !== "live" && (
            <motion.span
              key={status.state}
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              transition={spring.pop}
            >
              <Pill
                tone={status.pill}
                icon={StatusIcon}
                iconClassName={status.state === "reconnecting" ? "animate-spin" : undefined}
                title={status.detail}
              >
                {status.label}
              </Pill>
            </motion.span>
          )}
        </AnimatePresence>
        {node.noGpu && (
          <Pill tone="neutral" icon={CircuitBoard}>
            无卡
          </Pill>
        )}
        {/* Plugin slot: e.g. health inspection badge */}
        <PluginSlot<NodeSlotProps> name="node-card-badges" ctx={ctx} props={{ node }} />
        {node.tags.slice(0, 3).map((tag) => (
          <span key={tag} className="rounded-md px-1.5 py-0.5 text-[10.5px] text-ink-3 ring-1 ring-inset ring-line">
            {tag}
          </span>
        ))}
        {node.tags.length > 3 && (
          <span className="text-[10.5px] text-ink-4" title={node.tags.slice(3).join(", ")}>
            +{node.tags.length - 3}
          </span>
        )}
      </div>

      {/* Alert detail lives on the object, not in a page banner */}
      {status.alert && status.detail && (
        <p
          className={cn(
            "mt-2 line-clamp-2 break-all font-mono text-[10.5px] leading-relaxed",
            status.state === "error" ? "text-rose-300/90" : "text-amber-200/80"
          )}
        >
          {status.detail}
        </p>
      )}

      {/* ── Host CPU / memory ──────────────────────────────── */}
      <div className="mt-3 rounded-xl border border-line bg-canvas/40 px-3 py-2">
        {node.cpu ? (
          <div className="grid grid-cols-2 gap-x-4">
            <div className="min-w-0">
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[10.5px]">
                <span className="inline-flex items-center gap-1 text-ink-3" title={`1 分钟负载 ${node.cpu.load1}`}>
                  <Cpu className="size-3 text-ink-4" />
                  CPU{node.cpu.isContainer ? "·容器" : ""}
                </span>
                <span className={cn("truncate font-mono tabular-nums", muted ? "text-ink-3" : "text-ink-2")}>
                  {node.cpu.usedCores.toFixed(1)}
                  <span className="text-ink-4">/{Number(node.cpu.cores.toFixed(1))}核</span>
                </span>
              </div>
              <MetricBar percent={cpuPct} tone="util" heightClass="h-1" frozen={muted} label="CPU 占用" />
            </div>
            <div className="min-w-0">
              <div className="mb-1 flex items-baseline justify-between gap-2 text-[10.5px]">
                <span className="inline-flex items-center gap-1 text-ink-3">
                  <MemoryStick className="size-3 text-ink-4" />
                  内存
                </span>
                <span className={cn("truncate font-mono tabular-nums", muted ? "text-ink-3" : "text-ink-2")}>
                  {formatBytesGiB(node.cpu.memUsedBytes)}
                  <span className="text-ink-4">/{formatBytesGiB(node.cpu.memTotalBytes)}G</span>
                </span>
              </div>
              <MetricBar percent={memPct} tone="auto" heightClass="h-1" frozen={muted} label="内存占用" />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 text-[10.5px] text-ink-3">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="size-3 text-ink-4" />
              CPU / 内存
            </span>
            <span className="truncate font-mono text-ink-4">
              {cpuErr || (status.state === "standby" ? "待机中" : "等待数据…")}
            </span>
          </div>
        )}
      </div>

      {/* ── GPUs ───────────────────────────────────────────── */}
      {node.noGpu ? (
        <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-3">
          <CircuitBoard className="size-3.5 text-ink-4" />
          无 GPU 节点 · 仅采集 CPU / 内存
        </div>
      ) : gpus.length > 0 ? (
        <section className="mt-3" aria-label="GPU 列表">
          <div className="mb-0.5 flex items-center justify-between text-[10.5px] text-ink-3">
            <span>
              GPU <span className="font-mono tabular-nums">× {gpus.length}</span>
            </span>
            <span className="font-mono tabular-nums">
              {busy}/{gpus.length} <span className="font-sans">忙碌</span>
            </span>
          </div>
          <div className="divide-y divide-line">
            {gpus.map((g, i) => (
              <GpuRow
                key={g.uuid || `${node.id}-${g.index}`}
                gpu={g}
                slot={i}
                sparkline={node.sparkline}
                now={now}
                muted={muted}
              />
            ))}
          </div>
        </section>
      ) : (
        <div
          className={cn(
            "relative mt-3 flex items-center gap-2 overflow-hidden rounded-xl border border-dashed px-3 py-3 text-[11px]",
            status.state === "error" ? "border-crit/35 text-rose-200/90" : "border-line text-ink-3"
          )}
        >
          {status.state === "error" ? (
            <>
              <TriangleAlert className="size-3.5 shrink-0 text-crit" />
              <span className="line-clamp-2 break-all font-mono">{gpuErr || status.detail}</span>
            </>
          ) : status.state === "standby" || status.state === "frozen" ? (
            <>
              <Moon className="size-3.5 shrink-0 text-standby" />
              <span>待机中 · 恢复采集后自动刷新 GPU 读数</span>
            </>
          ) : (
            <>
              <span className="pointer-events-none absolute inset-0 overflow-hidden">
                <span className="absolute inset-y-0 w-1/2 animate-shimmer bg-linear-to-r from-transparent via-white/[0.04] to-transparent" />
              </span>
              <span className="relative font-mono">{gpuErr || "等待 GPU 遥测数据接入…"}</span>
            </>
          )}
        </div>
      )}
    </article>
  );
};
