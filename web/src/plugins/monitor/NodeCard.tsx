import React, { useState } from "react";
import { AlertTriangle, Check, Copy, Cpu, Flame, Monitor, Server, Terminal, Zap } from "lucide-react";
import { MetricBar } from "../../components/MetricBar";
import { Sparkline } from "../../components/Sparkline";
import {
  formatBytesGiB,
  formatDuration,
  formatMiB,
  isNodeStale,
  tempClass,
} from "../../lib/format";
import { PluginSlot, type AppRuntimeContext, type NodeSlotProps } from "../../lib/plugin-registry";
import type { NodeSnapshot } from "../../types";

interface NodeCardProps {
  node: NodeSnapshot;
  now: number;
  ctx: AppRuntimeContext;
  onSelect: (node: NodeSnapshot) => void;
}

export const NodeCard: React.FC<NodeCardProps> = ({ node, now, ctx, onSelect }) => {
  const [copied, setCopied] = useState(false);

  const channels = Object.values(node.channels ?? {});
  const isConnected = channels.some((c) => c.state === "connected");
  const hasNvmlErr = node.channels?.gpu?.state === "nvml-error";
  const stale = isNodeStale(node.updatedAt, now);
  const gpuErr = node.channels?.gpu?.error;
  const cpuErr = node.channels?.cpu?.error;

  const cpuPct = node.cpu?.cores ? (node.cpu.usedCores / node.cpu.cores) * 100 : 0;
  const memPct = node.cpu?.memTotalBytes ? (node.cpu.memUsedBytes / node.cpu.memTotalBytes) * 100 : 0;

  const copySsh = (e: React.MouseEvent) => {
    e.stopPropagation();
    const cmd = node.ssh?.commandHint;
    if (!cmd) return;
    navigator.clipboard?.writeText(cmd).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <article
      onClick={() => onSelect(node)}
      className={`group relative flex cursor-pointer flex-col rounded-xl border bg-[#0E1521]/90 p-4 transition-all hover:border-cyan-500/40 hover:bg-[#111A29] ${
        hasNvmlErr
          ? "border-rose-500/45"
          : stale
            ? "border-amber-500/35"
            : "border-slate-800/90"
      }`}
    >
      {/* Header */}
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                hasNvmlErr
                  ? "bg-rose-400 shadow-[0_0_8px_#fb7185]"
                  : isConnected && !stale
                    ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                    : "bg-amber-400"
              }`}
            />
            <h3 className="truncate text-sm font-semibold text-slate-100 group-hover:text-cyan-200">
              {node.name}
            </h3>
            <span className="inline-flex items-center gap-1 rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              {node.os === "windows" ? <Monitor className="h-2.5 w-2.5" /> : <Server className="h-2.5 w-2.5" />}
              {node.os === "windows" ? "WIN" : "LINUX"}
            </span>
            {node.noGpu && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                无卡
              </span>
            )}
            {stale && (
              <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                数据过期
              </span>
            )}
            {/* Plugin slot: e.g. Health status badge */}
            <PluginSlot<NodeSlotProps> name="node-card-badges" ctx={ctx} props={{ node }} />
          </div>

          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[11px] text-slate-500">
            <span>{node.ssh?.alias ?? node.ssh?.host ?? node.provider}</span>
            {node.region && <span className="text-slate-600">· {node.region}</span>}
            {node.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="rounded bg-slate-800/60 px-1.5 py-0.2 text-[10px] text-slate-400">
                {tag}
              </span>
            ))}
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1" onClick={(e) => e.stopPropagation()}>
          {node.ssh?.commandHint && (
            <button
              onClick={copySsh}
              title={`复制 ${node.ssh.commandHint}`}
              className="inline-flex items-center gap-1 rounded-md border border-slate-800 bg-slate-900/90 px-2 py-1 font-mono text-[10px] text-slate-400 transition hover:border-slate-600 hover:text-cyan-200"
            >
              {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>SSH</span>
            </button>
          )}
          {/* Plugin slot: future power/restart/release action buttons */}
          <PluginSlot<NodeSlotProps> name="node-card-actions" ctx={ctx} props={{ node }} />
        </div>
      </div>

      {/* CPU & Host Memory Bar */}
      <div className="mb-3 rounded-lg border border-slate-800/70 bg-[#0A1019]/80 px-3 py-2">
        {node.cpu ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Cpu className="h-3 w-3 text-cyan-400/80" />
                  CPU{node.cpu.isContainer ? " (cg)" : ""}
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {node.cpu.usedCores.toFixed(1)}/{Number(node.cpu.cores.toFixed(1))}核
                  <span className="ml-1 text-slate-500">({Math.round(cpuPct)}%)</span>
                </span>
              </div>
              <MetricBar percent={cpuPct} tone="cyan" heightClass="h-1" />
            </div>
            <div>
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">
                  内存{node.cpu.load1 !== "-" ? ` · 负载 ${node.cpu.load1}` : ""}
                </span>
                <span className="font-mono tabular-nums text-slate-200">
                  {formatBytesGiB(node.cpu.memUsedBytes)}/{formatBytesGiB(node.cpu.memTotalBytes)}G
                </span>
              </div>
              <MetricBar percent={memPct} tone="violet" heightClass="h-1" />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <Cpu className="h-3 w-3" />
              CPU / 内存
            </span>
            <span className="truncate font-mono text-amber-400/80">{cpuErr || "连接中…"}</span>
          </div>
        )}
      </div>

      {/* GPU Rows */}
      {!node.noGpu && (
        <div className="space-y-2">
          {node.gpus.length > 0 ? (
            node.gpus.map((g) => {
              const memPctGpu = g.memTotalMiB ? (g.memUsedMiB / g.memTotalMiB) * 100 : 0;
              const sparkVals = node.sparkline
                .map((p) => p.gpus.find((x) => x.index === g.index)?.util)
                .filter((v): v is number => v !== undefined);
              const sparkColor = g.util >= 75 ? "#34d399" : g.util >= 25 ? "#fbbf24" : "#38bdf8";
              const idleMs = g.idleSince ? Math.max(0, now - g.idleSince) : 0;

              return (
                <div
                  key={g.index}
                  className="rounded-lg border border-slate-800/60 bg-[#0A0F18]/75 px-3 py-2 transition hover:border-slate-700/80"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-cyan-300">
                        G{g.index}
                      </span>
                      <span className="truncate text-xs font-medium text-slate-200">{g.name}</span>
                      {g.idleSince && idleMs >= 60_000 && (
                        <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                          空闲 {formatDuration(idleMs)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums">
                      <Sparkline values={sparkVals} width={68} height={18} color={sparkColor} className="hidden sm:block" />
                      {g.powerW !== null && (
                        <span className="inline-flex items-center gap-0.5 text-slate-300" title="实时功耗">
                          <Zap className="h-3 w-3 text-amber-400/80" />
                          {Math.round(g.powerW)}
                          {g.powerLimitW ? <span className="text-slate-500">/{Math.round(g.powerLimitW)}W</span> : "W"}
                        </span>
                      )}
                      <span className={`inline-flex items-center gap-0.5 ${tempClass(g.tempC)}`} title="核心温度">
                        <Flame className="h-3 w-3 opacity-80" />
                        {g.tempC !== null ? `${Math.round(g.tempC)}°C` : "-"}
                      </span>
                    </div>
                  </div>

                  {/* Util + VRAM progress bars */}
                  <div className="mt-2 grid grid-cols-2 gap-3">
                    <div>
                      <div className="mb-1 flex justify-between font-mono text-[10px] tabular-nums">
                        <span className="text-slate-500">算力</span>
                        <span className={g.util >= 75 ? "text-emerald-300" : g.util >= 25 ? "text-amber-300" : "text-slate-400"}>
                          {Math.round(g.util)}%
                        </span>
                      </div>
                      <MetricBar percent={g.util} tone="auto" />
                    </div>
                    <div>
                      <div className="mb-1 flex justify-between font-mono text-[10px] tabular-nums">
                        <span className="text-slate-500">显存</span>
                        <span className="text-slate-300">
                          {formatMiB(g.memUsedMiB)}/{formatMiB(g.memTotalMiB, 0)}G
                        </span>
                      </div>
                      <MetricBar percent={memPctGpu} tone={memPctGpu >= 90 ? "rose" : "cyan"} />
                    </div>
                  </div>

                  {/* Running compute processes */}
                  {g.processes && g.processes.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <Terminal className="h-3 w-3 text-slate-500" />
                      {g.processes.slice(0, 3).map((p) => (
                        <span
                          key={`${p.pid}-${p.name}`}
                          className="inline-flex items-center gap-1 rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-200 ring-1 ring-inset ring-cyan-500/20"
                          title={p.fullName || p.name}
                        >
                          <span className="max-w-[110px] truncate">{p.name}</span>
                          <span className="text-cyan-400/70">{formatMiB(p.usedMiB)}G</span>
                        </span>
                      ))}
                      {g.processes.length > 3 && (
                        <span className="font-mono text-[10px] text-slate-500">+{g.processes.length - 3}</span>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-slate-800 px-3 py-3 text-xs text-slate-400">
              {gpuErr ? (
                <>
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                  <span className="truncate font-mono text-[11px] text-amber-300/90">{gpuErr}</span>
                </>
              ) : (
                <span className="font-mono text-[11px] text-slate-500">等待 GPU 遥测数据接入…</span>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
};
