import React, { useMemo } from "react";
import { LayoutGroup, motion } from "motion/react";
import { Cpu, Flame, HardDrive, Server, Snowflake, Thermometer, ThermometerSun, Zap, Activity } from "lucide-react";
import { MetricBar, type MetricTone } from "../../components/MetricBar";
import { Pill } from "../../components/ui/Pill";
import { formatInt, formatMiB, formatTime, percentOf, tempLevel } from "../../lib/format";
import { spring } from "../../lib/motion";
import { cn } from "../../lib/utils";
import type { ClusterSummary, NodeSnapshot } from "../../types";
import { shortGpuName } from "./GpuRow";
import { gpuState, sortedGpus, type GpuState, type NodeStatus } from "./node-state";

interface ClusterStripProps {
  nodes: NodeSnapshot[];
  summary: ClusterSummary | undefined;
  statuses: Map<string, NodeStatus>;
  frozen: boolean;
  snapshotTs: number | undefined;
}

const STATE_ORDER: GpuState[] = ["busy", "light", "idle", "offline"];

const STATE_META: Record<GpuState, { label: string; cell: string; hint: string }> = {
  busy: { label: "忙碌", cell: "bg-util", hint: "利用率 ≥ 30% 或有计算进程" },
  light: { label: "低载", cell: "bg-util/40", hint: "有占用但负载较低" },
  idle: { label: "空闲", cell: "bg-idle/10 ring-1 ring-inset ring-idle/55", hint: "无进程且低负载，可直接使用" },
  offline: { label: "离线/待机", cell: "hatch bg-surface-3", hint: "采集中断、数据过期或待机节能" },
};

interface Cell {
  key: string;
  state: GpuState;
  title: string;
}

/** Legend swatch mirrors the cell mark (solid / faded / hollow / hatched) — never color alone. */
function Swatch({ state }: { state: GpuState }) {
  return <span className={cn("inline-block h-2.5 w-2.5 shrink-0 rounded-[3px]", STATE_META[state].cell)} />;
}

interface ReadoutProps {
  icon: React.ComponentType<{ className?: string }>;
  iconClass?: string;
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  meter?: number;
  meterTone?: MetricTone;
  title?: string;
  frozen: boolean;
}

function Readout({ icon: Icon, iconClass, label, value, sub, meter, meterTone = "util", title, frozen }: ReadoutProps) {
  return (
    <div className="min-w-0 bg-surface px-3 py-2.5 sm:px-3.5" title={title}>
      <div className="flex items-center gap-1.5 text-[10.5px] text-ink-3">
        <Icon className={cn("size-3 shrink-0 text-ink-4", iconClass)} />
        <span className="truncate">{label}</span>
      </div>
      <div className="mt-1 flex min-w-0 items-baseline gap-1 font-mono tabular-nums">
        <span className={cn("text-[17px] font-semibold leading-none tracking-tight", frozen ? "text-ink-2" : "text-ink")}>
          {value}
        </span>
        {sub && <span className="truncate text-[10.5px] text-ink-3">{sub}</span>}
      </div>
      {meter !== undefined && (
        <MetricBar percent={meter} tone={meterTone} heightClass="h-[3px]" className="mt-2" frozen={frozen} label={label} />
      )}
    </div>
  );
}

/**
 * Cluster Telemetry Strip — one compact band (area ∝ information weight):
 * a proportional GPU allocation bar on a single baseline + inline live readouts.
 */
export const ClusterStrip: React.FC<ClusterStripProps> = ({ nodes, summary, statuses, frozen, snapshotTs }) => {
  const cells = useMemo<Cell[]>(() => {
    const list: Array<Cell & { order: number }> = [];
    let order = 0;
    for (const node of nodes) {
      const status = statuses.get(node.id);
      if (!status) continue;
      for (const g of sortedGpus(node)) {
        const state = gpuState(g, status);
        list.push({
          key: `${node.id}:${g.index}`,
          state,
          order: order++,
          title: `${node.name} · G${g.index} ${shortGpuName(g.name)} · ${STATE_META[state].label} · 算力 ${Math.round(g.util)}%`,
        });
      }
    }
    return list.sort(
      (a, b) => STATE_ORDER.indexOf(a.state) - STATE_ORDER.indexOf(b.state) || a.order - b.order
    );
  }, [nodes, statuses]);

  const counts = useMemo(() => {
    const c: Record<GpuState, number> = { busy: 0, light: 0, idle: 0, offline: 0 };
    for (const cell of cells) c[cell.state] += 1;
    return c;
  }, [cells]);

  const total = cells.length;
  const useUnits = total > 0 && total <= 72;
  const maxTempC = summary?.maxTempC ?? null;
  const tLevel = tempLevel(maxTempC);
  const TempIcon = tLevel === "hot" ? Flame : tLevel === "warm" ? ThermometerSun : Thermometer;
  const powerPct = percentOf(summary?.totalPowerW, summary?.totalPowerLimitW);

  return (
    <section
      aria-label="集群遥测概览"
      className="panel overflow-hidden rounded-2xl border border-line xl:grid xl:grid-cols-[minmax(20rem,1fr)_auto]"
    >
      {/* ── Allocation bar ─────────────────────────────── */}
      <div className="px-3.5 pb-3 pt-3 sm:px-4 xl:py-3.5">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h2 className="text-[11.5px] font-medium text-ink-2">
            GPU 分配
            <span className="ml-1.5 font-mono text-[10.5px] tabular-nums text-ink-4">{total} 张</span>
          </h2>
          {frozen ? (
            <Pill tone="standby" icon={Snowflake} title="已暂停实时推送，显示最后一次读数">
              读数冻结 <span className="font-mono tabular-nums">{snapshotTs ? formatTime(snapshotTs) : ""}</span>
            </Pill>
          ) : snapshotTs ? (
            <span className="font-mono text-[10.5px] tabular-nums text-ink-4" title="最近一次同步时间">
              {formatTime(snapshotTs)}
            </span>
          ) : null}
        </div>

        <div
          role="img"
          aria-label={`共 ${total} 张 GPU：忙碌 ${counts.busy}，低载 ${counts.light}，空闲 ${counts.idle}，离线或待机 ${counts.offline}`}
          className={cn("transition-[opacity,filter] duration-300", frozen && "opacity-70 saturate-50")}
        >
          {total === 0 ? (
            <div className="h-3 rounded-[3px] border border-dashed border-line" />
          ) : useUnits ? (
            <LayoutGroup id="alloc-cells">
              <div className="flex h-3 gap-[2px]">
                {cells.map((c) => (
                  <motion.span
                    key={c.key}
                    layout="position"
                    transition={spring.layout}
                    title={c.title}
                    className={cn("h-full min-w-[3px] flex-1 rounded-[3px] transition-colors duration-500", STATE_META[c.state].cell)}
                  />
                ))}
              </div>
            </LayoutGroup>
          ) : (
            <div className="flex h-3 gap-[2px]">
              {STATE_ORDER.filter((s) => counts[s] > 0).map((s) => (
                <span
                  key={s}
                  title={`${STATE_META[s].label} ${counts[s]}`}
                  className={cn("h-full rounded-[3px]", STATE_META[s].cell)}
                  style={{ flexGrow: counts[s], flexBasis: 0 }}
                />
              ))}
            </div>
          )}
        </div>

        <ul className="mt-2.5 flex flex-wrap items-center gap-x-3.5 gap-y-1 text-[11px]">
          {STATE_ORDER.filter((s) => s !== "light" || counts.light > 0).map((s) => (
            <li
              key={s}
              title={STATE_META[s].hint}
              className={cn("inline-flex items-center gap-1.5", counts[s] === 0 && "opacity-45")}
            >
              <Swatch state={s} />
              <span className="text-ink-3">{STATE_META[s].label}</span>
              <span className="font-mono font-medium tabular-nums text-ink">{counts[s]}</span>
            </li>
          ))}
        </ul>
      </div>

      {/* ── Inline live readouts (hairline grid) ───────── */}
      <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-3 xl:grid-cols-6 xl:border-l xl:border-t-0">
        <Readout
          icon={Activity}
          label="活跃 GPU"
          value={summary?.activeGpus ?? 0}
          sub={`/ ${summary?.totalGpus ?? 0} 张`}
          meter={percentOf(summary?.activeGpus, summary?.totalGpus)}
          frozen={frozen}
        />
        <Readout
          icon={HardDrive}
          label="显存"
          value={formatMiB(summary?.usedVramMiB ?? 0)}
          sub={`/ ${formatMiB(summary?.totalVramMiB ?? 0, 0)} GiB`}
          meter={percentOf(summary?.usedVramMiB, summary?.totalVramMiB)}
          meterTone="vram"
          frozen={frozen}
        />
        <Readout
          icon={Zap}
          iconClass={powerPct >= 90 ? "text-warn" : undefined}
          label="总功耗"
          value={formatInt(summary?.totalPowerW ?? 0)}
          sub={`/ ${formatInt(summary?.totalPowerLimitW ?? 0)} W`}
          meter={powerPct}
          meterTone="auto"
          frozen={frozen}
        />
        <Readout
          icon={TempIcon}
          iconClass={tLevel === "hot" ? "text-crit" : tLevel === "warm" ? "text-warn" : undefined}
          label="峰值温度"
          value={
            <span className={tLevel === "hot" ? "text-crit" : tLevel === "warm" ? "text-warn" : undefined}>
              {maxTempC !== null ? Math.round(maxTempC) : "-"}
            </span>
          }
          sub={
            <>
              °C
              {tLevel === "hot" && <span className="ml-1 font-sans text-crit">过热</span>}
              {tLevel === "warm" && <span className="ml-1 font-sans text-warn">偏高</span>}
            </>
          }
          frozen={frozen}
        />
        <Readout
          icon={Cpu}
          label="集群 CPU"
          value={(summary?.usedCores ?? 0).toFixed(1)}
          sub={`/ ${formatInt(summary?.totalCores ?? 0)} 核`}
          meter={percentOf(summary?.usedCores, summary?.totalCores)}
          title={`宿主机内存 ${((summary?.usedMemBytes ?? 0) / 2 ** 30).toFixed(0)} / ${((summary?.totalMemBytes ?? 0) / 2 ** 30).toFixed(0)} GiB`}
          frozen={frozen}
        />
        <Readout
          icon={Server}
          label="在线节点"
          value={summary?.onlineNodes ?? 0}
          sub={`/ ${summary?.totalNodes ?? 0} 台`}
          meter={percentOf(summary?.onlineNodes, summary?.totalNodes)}
          meterTone="emerald"
          frozen={frozen}
        />
      </div>
    </section>
  );
};
