import React, { useState } from "react";
import { AlertCircle, CheckCircle2, RefreshCw, ShieldAlert, Stethoscope } from "lucide-react";
import { api } from "../../lib/api";
import { formatTime } from "../../lib/format";
import type { HealthReport, NodeSnapshot } from "../../types";

export const HealthTab: React.FC<{ node: NodeSnapshot }> = ({ node }) => {
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localReport, setLocalReport] = useState<HealthReport | null>(null);

  const report = localReport ?? node.health;
  const supported = Boolean(node.ssh && !node.noGpu && node.accelerator === "nvidia");

  const runCheck = async () => {
    setRunning(true);
    setError(null);
    try {
      const res = await api.runHealthCheck(node.id);
      setLocalReport(res.report);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B111B] p-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
            <Stethoscope className="h-4 w-4 text-cyan-400" />
            只读 GPU 硬件健康巡检（health 插件注入）
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            检查 NVML、Row Remapper、Page Retirement、ECC、PCIe 链路协商速率与硬件降频标记，零压测不触碰实验进程。
          </p>
        </div>

        <button
          onClick={runCheck}
          disabled={!supported || running}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 px-3 py-1.5 text-xs font-medium text-cyan-200 ring-1 ring-inset ring-cyan-400/30 transition hover:bg-cyan-500/30 disabled:opacity-40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? "animate-spin" : ""}`} />
          {running ? "检查中…" : "立即体检"}
        </button>
      </div>

      {!supported && (
        <div className="rounded-lg border border-slate-800 bg-slate-900/50 p-3 text-xs text-slate-400">
          当前节点未配置 NVIDIA SSH 采集通道（或为模拟节点），无法执行实时健康检查。
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          体检执行失败：{error}
        </div>
      )}

      {report ? (
        <div className="space-y-3">
          <div
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-xs ${
              report.status === "healthy"
                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                : report.status === "warn"
                  ? "border-amber-500/35 bg-amber-500/10 text-amber-200"
                  : "border-rose-500/40 bg-rose-500/10 text-rose-200"
            }`}
          >
            <span className="inline-flex items-center gap-2 font-medium">
              {report.status === "healthy" ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : report.status === "warn" ? (
                <AlertCircle className="h-4 w-4" />
              ) : (
                <ShieldAlert className="h-4 w-4" />
              )}
              {report.status === "healthy"
                ? "显存与链路健康检查通过"
                : report.status === "warn"
                  ? `发现 ${report.findings.length} 项警告`
                  : `发现严重硬件异常 (${report.findings.length} 项)`}
            </span>
            <span className="font-mono text-[11px] opacity-80">检测于 {formatTime(report.checkedAt)}</span>
          </div>

          {report.findings.length > 0 && (
            <div className="space-y-1.5">
              {report.findings.map((f, i) => (
                <div
                  key={i}
                  className={`rounded-lg border px-3 py-2 font-mono text-[11px] ${
                    f.severity === "critical"
                      ? "border-rose-500/35 bg-rose-500/10 text-rose-200"
                      : "border-amber-500/30 bg-amber-500/10 text-amber-200"
                  }`}
                >
                  [{f.severity.toUpperCase()}] {f.gpu} — {f.message}
                </div>
              ))}
            </div>
          )}

          {report.gpus.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0B111B]">
              <table className="w-full text-left font-mono text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-500">
                    <th className="px-3 py-2">GPU</th>
                    <th className="px-3 py-2">PCIe 链路</th>
                    <th className="px-3 py-2">ECC</th>
                    <th className="px-3 py-2">降频掩码</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-slate-300">
                  {report.gpus.map((g) => (
                    <tr key={g.index}>
                      <td className="px-3 py-2">
                        <span className="text-cyan-300">G{g.index}</span> {g.name}
                      </td>
                      <td className="px-3 py-2">
                        Gen{g.pcieGenCur ?? "?"}/{g.pcieGenMax ?? "?"} x{g.pcieWidthCur ?? "?"}/{g.pcieWidthMax ?? "?"}
                      </td>
                      <td className="px-3 py-2">{g.eccMode}</td>
                      <td className="px-3 py-2 text-slate-400">{g.throttleHex || "-"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-800 py-8 text-center text-xs text-slate-500">
          尚未对该节点运行健康检查，点击右上角「立即体检」即可触发。
        </div>
      )}
    </div>
  );
};
