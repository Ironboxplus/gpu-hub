import React, { useEffect, useMemo, useState } from "react";
import { Check, Copy, Cpu, Terminal, X } from "lucide-react";
import { HistoryChart } from "../../components/HistoryChart";
import { api } from "../../lib/api";
import { formatBytesGiB, formatMiB } from "../../lib/format";
import { uiRegistry, type AppRuntimeContext, type NodeSlotProps } from "../../lib/plugin-registry";
import type { HistoryPoint, NodeSnapshot } from "../../types";

const GPU_COLORS = ["#22d3ee", "#34d399", "#fbbf24", "#a78bfa", "#fb7185", "#60a5fa", "#f97316", "#2dd4bf"];

interface NodeDrawerProps {
  node: NodeSnapshot;
  ctx: AppRuntimeContext;
  onClose: () => void;
}

export const NodeDrawer: React.FC<NodeDrawerProps> = ({ node, ctx, onClose }) => {
  const extraTabs = useMemo(() => uiRegistry.getSlotItems<NodeSlotProps>("node-detail-tabs"), []);
  const [activeTab, setActiveTab] = useState<string>("telemetry");
  const [range, setRange] = useState<string>("30m");
  const [history, setHistory] = useState<HistoryPoint[]>(node.sparkline);
  const [loadingHist, setLoadingHist] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoadingHist(true);
    api
      .getNodeHistory(node.id, range)
      .then((res) => {
        if (alive) setHistory(res.points);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoadingHist(false);
      });
    return () => {
      alive = false;
    };
  }, [node.id, range, node.updatedAt]);

  const timestamps = history.map((p) => p.ts);
  const gpuIndices = node.gpus.map((g) => g.index);

  const utilSeries = gpuIndices.map((idx, pos) => ({
    id: `u-${idx}`,
    label: `GPU${idx}`,
    color: GPU_COLORS[pos % GPU_COLORS.length],
    unit: "%",
    values: history.map((p) => p.gpus.find((x) => x.index === idx)?.util ?? null),
  }));

  const memSeries = gpuIndices.map((idx, pos) => ({
    id: `m-${idx}`,
    label: `GPU${idx}`,
    color: GPU_COLORS[pos % GPU_COLORS.length],
    unit: "%",
    values: history.map((p) => p.gpus.find((x) => x.index === idx)?.memPct ?? null),
  }));

  const tempSeries = gpuIndices.map((idx, pos) => ({
    id: `t-${idx}`,
    label: `GPU${idx}`,
    color: GPU_COLORS[pos % GPU_COLORS.length],
    unit: "°C",
    values: history.map((p) => p.gpus.find((x) => x.index === idx)?.temp ?? null),
  }));

  const hostSeries = [
    { id: "cpu", label: "CPU", color: "#22d3ee", unit: "%", values: history.map((p) => p.cpuPct) },
    { id: "mem", label: "内存", color: "#a78bfa", unit: "%", values: history.map((p) => p.memPct) },
  ];

  const allProcesses = node.gpus.flatMap((g) =>
    (g.processes ?? []).map((p) => ({ ...p, gpuIndex: g.index, gpuName: g.name }))
  );

  const copySsh = () => {
    if (!node.ssh?.commandHint) return;
    navigator.clipboard?.writeText(node.ssh.commandHint).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-black/60 backdrop-blur-xs" onClick={onClose}>
      <div
        className="flex h-full w-full max-w-3xl flex-col border-l border-slate-800 bg-[#0A1019] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="truncate text-base font-semibold text-slate-100">{node.name}</h2>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                {node.provider}
              </span>
              <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                {node.os}
              </span>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-slate-500">
              <span>{node.ssh?.commandHint ?? node.id}</span>
              {node.ssh?.commandHint && (
                <button
                  onClick={copySsh}
                  className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900 px-1.5 py-0.5 text-[10px] text-slate-300 hover:border-cyan-500/40"
                >
                  {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  {copied ? "已复制" : "复制 SSH"}
                </button>
              )}
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-slate-100"
            aria-label="关闭详情"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs (core + plugin-injected node-detail-tabs!) */}
        <div className="flex items-center gap-1 border-b border-slate-800/80 px-5 pt-2">
          {[
            { id: "telemetry", label: "实时曲线与进程" },
            ...extraTabs.map((t) => ({ id: t.id, label: t.tabLabel ?? t.id })),
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`border-b-2 px-3 py-2 text-xs font-medium transition ${
                activeTab === tab.id
                  ? "border-cyan-400 text-cyan-200"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {activeTab === "telemetry" ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-400">
                  时间窗口{loadingHist ? " · 加载中…" : ` · ${history.length} 个采样点`}
                </span>
                <div className="inline-flex rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 font-mono text-[11px]">
                  {["15m", "30m", "1h", "6h", "24h"].map((r) => (
                    <button
                      key={r}
                      onClick={() => setRange(r)}
                      className={`rounded-md px-2.5 py-1 transition ${
                        range === r ? "bg-cyan-500/20 text-cyan-200" : "text-slate-400 hover:text-slate-200"
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </div>

              {gpuIndices.length > 0 && (
                <>
                  <HistoryChart title="GPU 算力利用率 (%)" timestamps={timestamps} series={utilSeries} max={100} />
                  <HistoryChart title="GPU 显存占用 (%)" timestamps={timestamps} series={memSeries} max={100} />
                  <HistoryChart title="GPU 核心温度 (°C)" timestamps={timestamps} series={tempSeries} max={100} />
                </>
              )}
              <HistoryChart title="宿主机 CPU & 内存 (%)" timestamps={timestamps} series={hostSeries} max={100} />

              {/* Host CPU summary */}
              {node.cpu && (
                <div className="rounded-xl border border-slate-800/80 bg-[#0B111B] p-3.5 text-xs">
                  <div className="mb-2 flex items-center gap-1.5 font-medium text-slate-300">
                    <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                    主机资源详情
                  </div>
                  <div className="grid grid-cols-2 gap-3 font-mono text-[11px] sm:grid-cols-4">
                    <div>
                      <div className="text-slate-500">CPU 核数</div>
                      <div className="mt-0.5 text-slate-200">
                        {node.cpu.usedCores.toFixed(2)} / {node.cpu.cores}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">物理内存</div>
                      <div className="mt-0.5 text-slate-200">
                        {formatBytesGiB(node.cpu.memUsedBytes)} / {formatBytesGiB(node.cpu.memTotalBytes)} GiB
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-500">Load 1m</div>
                      <div className="mt-0.5 text-slate-200">{node.cpu.load1}</div>
                    </div>
                    <div>
                      <div className="text-slate-500">环境类型</div>
                      <div className="mt-0.5 text-slate-200">{node.cpu.isContainer ? "容器 (cgroup)" : "宿主机"}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Active compute processes */}
              <div className="rounded-xl border border-slate-800/80 bg-[#0B111B] p-3.5">
                <div className="mb-2 flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-slate-300">
                    <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                    GPU 计算进程 ({allProcesses.length})
                  </span>
                  <span className="font-mono text-[10px] text-slate-500">每 10s 轮询</span>
                </div>
                {allProcesses.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-500">当前无运行中的 GPU 计算进程</div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[11px]">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-500">
                          <th className="py-1.5 pr-3">GPU</th>
                          <th className="py-1.5 pr-3">PID</th>
                          <th className="py-1.5 pr-3">进程</th>
                          <th className="py-1.5 text-right">显存</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60">
                        {allProcesses.map((p) => (
                          <tr key={`${p.gpuUuid}-${p.pid}`} className="text-slate-300">
                            <td className="py-1.5 pr-3 text-cyan-300">GPU{p.gpuIndex}</td>
                            <td className="py-1.5 pr-3 text-slate-400">{p.pid}</td>
                            <td className="max-w-[260px] truncate py-1.5 pr-3" title={p.fullName || p.name}>
                              {p.fullName || p.name}
                            </td>
                            <td className="py-1.5 text-right tabular-nums text-slate-200">{formatMiB(p.usedMiB)} GiB</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            extraTabs.find((t) => t.id === activeTab)?.render({ node, ctx })
          )}
        </div>
      </div>
    </div>
  );
};
