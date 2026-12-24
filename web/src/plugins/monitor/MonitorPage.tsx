import React, { useEffect, useMemo, useState } from "react";
import {
  Cpu,
  Flame,
  HardDrive,
  LayoutGrid,
  Search,
  Server,
  Table2,
  Zap,
} from "lucide-react";
import { MetricBar } from "../../components/MetricBar";
import { formatBytesGiB, formatDuration, formatMiB, tempClass } from "../../lib/format";
import type { AppRuntimeContext } from "../../lib/plugin-registry";
import type { NodeSnapshot } from "../../types";
import { NodeCard } from "./NodeCard";
import { NodeDrawer } from "./NodeDrawer";

export const MonitorPage: React.FC<{ ctx: AppRuntimeContext }> = ({ ctx }) => {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("ALL");
  const [statusFilter, setStatusFilter] = useState<"all" | "busy" | "idle" | "alert">("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(t);
  }, []);

  const nodes = ctx.snapshot?.nodes ?? [];
  const summary = ctx.snapshot?.summary;

  const groups = useMemo(
    () => ["ALL", ...new Set(nodes.map((n) => n.group))],
    [nodes]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return nodes.filter((n) => {
      if (groupFilter !== "ALL" && n.group !== groupFilter) return false;
      if (statusFilter === "busy" && !n.gpus.some((g) => g.util >= 30 || (g.processes?.length ?? 0) > 0)) return false;
      if (statusFilter === "idle" && !n.gpus.some((g) => g.idleSince !== null)) return false;
      if (
        statusFilter === "alert" &&
        !Object.values(n.channels ?? {}).some((c) => c.state === "error" || c.state === "nvml-error" || c.state === "reconnecting")
      ) {
        return false;
      }
      if (!q) return true;
      const hay = [
        n.name,
        n.id,
        n.group,
        n.region,
        n.ssh?.alias ?? "",
        n.ssh?.host ?? "",
        ...n.tags,
        ...n.gpus.map((g) => g.name),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [nodes, groupFilter, statusFilter, search]);

  const selectedNode: NodeSnapshot | null = useMemo(
    () => (selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) ?? null : null),
    [nodes, selectedNodeId]
  );

  const vramPct = summary?.totalVramMiB ? (summary.usedVramMiB / summary.totalVramMiB) * 100 : 0;
  const cpuPct = summary?.totalCores ? (summary.usedCores / summary.totalCores) * 100 : 0;

  return (
    <div className="space-y-5">
      {/* Global KPI Telemetry Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>在线节点</span>
            <Server className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-100">
            {summary?.onlineNodes ?? 0}
            <span className="text-sm font-normal text-slate-500"> / {summary?.totalNodes ?? 0}</span>
          </div>
          <div className="mt-1 text-[11px] text-slate-500">SSH 长连接遥测</div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>GPU 活跃 / 空闲</span>
            <Zap className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2 font-mono text-2xl font-semibold tabular-nums">
            <span className="text-emerald-300">{summary?.activeGpus ?? 0}</span>
            <span className="text-sm font-normal text-slate-500">/ {summary?.totalGpus ?? 0} 卡</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            空闲 <span className="text-cyan-300">{summary?.idleGpus ?? 0}</span> 张
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>总显存占用</span>
            <HardDrive className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-100">
            {formatMiB(summary?.usedVramMiB ?? 0)}
            <span className="text-sm font-normal text-slate-500">
              {" "}
              / {formatMiB(summary?.totalVramMiB ?? 0, 0)} GiB
            </span>
          </div>
          <div className="mt-2">
            <MetricBar percent={vramPct} tone="cyan" heightClass="h-1" />
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>总功耗 / 峰值温度</span>
            <Flame className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-xl font-semibold tabular-nums text-slate-100">
            {Math.round(summary?.totalPowerW ?? 0)}W
            <span className="text-xs font-normal text-slate-500">
              {" "}
              / {Math.round(summary?.totalPowerLimitW ?? 0)}W
            </span>
          </div>
          <div className={`mt-1 font-mono text-[11px] ${tempClass(summary?.maxTempC ?? null)}`}>
            最高温度 {summary?.maxTempC !== null && summary?.maxTempC !== undefined ? `${Math.round(summary.maxTempC)}°C` : "-"}
          </div>
        </div>

        <div className="col-span-2 rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-3.5 lg:col-span-1">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>宿主机 CPU / 内存</span>
            <Cpu className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-lg font-semibold tabular-nums text-slate-100">
            {(summary?.usedCores ?? 0).toFixed(1)}
            <span className="text-xs font-normal text-slate-500"> / {(summary?.totalCores ?? 0).toFixed(0)} 核</span>
          </div>
          <div className="mt-1 flex items-center justify-between font-mono text-[11px] text-slate-400">
            <span>内存 {formatBytesGiB(summary?.usedMemBytes ?? 0)}/{formatBytesGiB(summary?.totalMemBytes ?? 0)}G</span>
            <span>{Math.round(cpuPct)}%</span>
          </div>
        </div>
      </section>

      {/* Toolbar: Search, Group & Status Filter, View Switcher */}
      <section className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索主机、IP、显卡型号、标签…"
              className="w-60 rounded-lg border border-slate-800 bg-[#0D1420] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-cyan-500/50"
            />
          </div>

          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0D1420] p-0.5 text-xs">
            {groups.map((g) => (
              <button
                key={g}
                onClick={() => setGroupFilter(g)}
                className={`rounded-md px-2.5 py-1 transition ${
                  groupFilter === g ? "bg-slate-800 text-cyan-200" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {g === "ALL" ? "全部分组" : g}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0D1420] p-0.5 text-xs">
            {(
              [
                ["all", "全部"],
                ["busy", "忙碌"],
                ["idle", "含空闲"],
                ["alert", "异常"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                onClick={() => setStatusFilter(k)}
                className={`rounded-md px-2.5 py-1 transition ${
                  statusFilter === k ? "bg-slate-800 text-cyan-200" : "text-slate-400 hover:text-slate-200"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="inline-flex rounded-lg border border-slate-800 bg-[#0D1420] p-0.5">
          <button
            onClick={() => setViewMode("cards")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs ${
              viewMode === "cards" ? "bg-cyan-500/15 text-cyan-200" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            卡片
          </button>
          <button
            onClick={() => setViewMode("table")}
            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs ${
              viewMode === "table" ? "bg-cyan-500/15 text-cyan-200" : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Table2 className="h-3.5 w-3.5" />
            表格
          </button>
        </div>
      </section>

      {/* Nodes Content */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-800 bg-[#0B111B]/70 p-12 text-center text-sm text-slate-400">
          {nodes.length === 0
            ? "暂无节点。可在左侧「插件与节点」页面添加局域网主机或检查配置。"
            : "当前筛选条件下没有匹配的节点。"}
        </div>
      ) : viewMode === "cards" ? (
        <section className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
          {filtered.map((node) => (
            <NodeCard
              key={node.id}
              node={node}
              now={now}
              ctx={ctx}
              onSelect={(n) => setSelectedNodeId(n.id)}
            />
          ))}
        </section>
      ) : (
        <section className="overflow-x-auto rounded-xl border border-slate-800/90 bg-[#0E1521]/90">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] text-slate-500">
                <th className="px-4 py-3">节点</th>
                <th className="px-3 py-3">GPU</th>
                <th className="px-3 py-3">算力</th>
                <th className="px-3 py-3">显存</th>
                <th className="px-3 py-3">功耗</th>
                <th className="px-3 py-3">温度</th>
                <th className="px-3 py-3">进程 / 状态</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.flatMap((n) =>
                n.gpus.length > 0
                  ? n.gpus.map((g, i) => (
                      <tr
                        key={`${n.id}-${g.index}`}
                        onClick={() => setSelectedNodeId(n.id)}
                        className="cursor-pointer transition hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-200">
                          {i === 0 ? (
                            <div>
                              <div>{n.name}</div>
                              <div className="font-mono text-[10px] text-slate-500">{n.ssh?.alias ?? n.ssh?.host}</div>
                            </div>
                          ) : (
                            <span className="text-slate-600">↳</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-slate-300">
                          <span className="mr-1.5 text-cyan-300">G{g.index}</span>
                          {g.name}
                        </td>
                        <td className="w-32 px-3 py-2.5 font-mono tabular-nums">
                          <div className="mb-1 text-[11px]">{Math.round(g.util)}%</div>
                          <MetricBar percent={g.util} />
                        </td>
                        <td className="w-36 px-3 py-2.5 font-mono tabular-nums">
                          <div className="mb-1 text-[11px]">
                            {formatMiB(g.memUsedMiB)}/{formatMiB(g.memTotalMiB, 0)}G
                          </div>
                          <MetricBar percent={g.memTotalMiB ? (g.memUsedMiB / g.memTotalMiB) * 100 : 0} tone="cyan" />
                        </td>
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-300">
                          {g.powerW !== null ? `${Math.round(g.powerW)}W` : "-"}
                        </td>
                        <td className={`px-3 py-2.5 font-mono tabular-nums ${tempClass(g.tempC)}`}>
                          {g.tempC !== null ? `${Math.round(g.tempC)}°C` : "-"}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                          {g.processes?.length
                            ? g.processes.map((p) => `${p.name}(${formatMiB(p.usedMiB)}G)`).join(", ")
                            : g.idleSince
                              ? `空闲 ${formatDuration(now - g.idleSince)}`
                              : "-"}
                        </td>
                      </tr>
                    ))
                  : [
                      <tr
                        key={n.id}
                        onClick={() => setSelectedNodeId(n.id)}
                        className="cursor-pointer transition hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-2.5 font-medium text-slate-200">{n.name}</td>
                        <td colSpan={6} className="px-3 py-2.5 font-mono text-[11px] text-amber-300/80">
                          {n.channels?.gpu?.error || (n.noGpu ? "无卡节点" : "连接中…")}
                        </td>
                      </tr>,
                    ]
              )}
            </tbody>
          </table>
        </section>
      )}

      {selectedNode && (
        <NodeDrawer node={selectedNode} ctx={ctx} onClose={() => setSelectedNodeId(null)} />
      )}
    </div>
  );
};
