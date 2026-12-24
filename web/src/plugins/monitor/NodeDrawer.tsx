import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Check,
  Copy,
  Cpu,
  History,
  Laptop,
  MemoryStick,
  Monitor,
  Play,
  Radio,
  RefreshCw,
  Server,
  Terminal,
  X,
} from "lucide-react";
import { HistoryChart, type ChartSeries } from "../../components/HistoryChart";
import { MetricBar } from "../../components/MetricBar";
import { Beacon } from "../../components/ui/Beacon";
import { Button } from "../../components/ui/Button";
import { Pill } from "../../components/ui/Pill";
import { Segmented } from "../../components/ui/Segmented";
import { api } from "../../lib/api";
import { formatBytesGiB, formatMiB, formatTime, percentOf, TEMP_HOT_C } from "../../lib/format";
import {
  downsample,
  HISTORY_RANGES,
  LIVE_WINDOW_MS,
  mergeHistory,
  RANGE_LABEL,
  RANGE_MS,
  type HistoryRange,
} from "../../lib/history";
import { press, spring } from "../../lib/motion";
import { gpuColor, MEASURE } from "../../lib/palette";
import { uiRegistry, type AppRuntimeContext, type NodeSlotProps } from "../../lib/plugin-registry";
import { cn, copyText } from "../../lib/utils";
import type { HistoryPoint, NodeSnapshot } from "../../types";
import { canCopySsh, nodeTarget } from "./NodeCard";
import { deriveNodeStatus, isStreamFrozen, sortedGpus } from "./node-state";

interface NodeDrawerProps {
  node: NodeSnapshot;
  ctx: AppRuntimeContext;
  onClose: () => void;
}

type ViewMode = "live" | "history";

const MAX_CHART_POINTS = 720;

interface HistoryWindow {
  range: HistoryRange;
  points: HistoryPoint[];
  fetchedAt: number;
}

export const NodeDrawer: React.FC<NodeDrawerProps> = ({ node, ctx, onClose }) => {
  const titleId = useId();
  const extraTabs = useMemo(() => uiRegistry.getSlotItems<NodeSlotProps>("node-detail-tabs"), []);
  const tabs = useMemo(
    () => [{ id: "telemetry", label: "实时趋势" }, ...extraTabs.map((t) => ({ id: t.id, label: t.tabLabel ?? t.id }))],
    [extraTabs]
  );
  const [activeTab, setActiveTab] = useState<string>("telemetry");
  const [copied, setCopied] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  const frozen = isStreamFrozen(ctx);
  const status = deriveNodeStatus(node, Date.now(), frozen);
  const target = nodeTarget(node);
  const gpus = sortedGpus(node);

  // ── Escape to close, body scroll lock, focus management (mount-only; SSE ticks must not re-run it) ──
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const prevFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
      prevFocus?.focus({ preventScroll: true });
    };
  }, []);

  // ── Live follow: seed once from the 15 min ring buffer, then merge every SSE tick ──
  const [mode, setMode] = useState<ViewMode>("live");
  const [range, setRange] = useState<HistoryRange>("1h");
  const [livePoints, setLivePoints] = useState<HistoryPoint[]>(() => node.sparkline);
  const [seeded, setSeeded] = useState(false);
  const [historyWin, setHistoryWin] = useState<HistoryWindow | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyNonce, setHistoryNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    setSeeded(false);
    api
      .getNodeHistory(node.id, "15m")
      .then((res) => {
        if (!alive) return;
        setLivePoints((prev) => mergeHistory(res.points, prev, LIVE_WINDOW_MS));
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setSeeded(true);
      });
    return () => {
      alive = false;
    };
  }, [node.id]);

  useEffect(() => {
    setLivePoints((prev) => mergeHistory(prev, node.sparkline, LIVE_WINDOW_MS));
  }, [node.sparkline]);

  // ── History (look-back) mode: fetched once per range; the window is frozen ──
  useEffect(() => {
    if (mode !== "history") return;
    let alive = true;
    setHistoryLoading(true);
    setHistoryError(null);
    api
      .getNodeHistory(node.id, range)
      .then((res) => {
        if (!alive) return;
        setHistoryWin({ range, points: downsample(res.points, MAX_CHART_POINTS), fetchedAt: Date.now() });
      })
      .catch((err: unknown) => {
        if (alive) setHistoryError(err instanceof Error ? err.message : String(err));
      })
      .finally(() => {
        if (alive) setHistoryLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [mode, range, node.id, historyNonce]);

  const points = mode === "live" ? livePoints : (historyWin?.points ?? []);
  const timestamps = useMemo(() => points.map((p) => p.ts), [points]);
  const liveEnd = livePoints[livePoints.length - 1]?.ts ?? node.updatedAt ?? Date.now();
  const domain: [number, number] =
    mode === "live"
      ? [liveEnd - LIVE_WINDOW_MS, liveEnd]
      : historyWin
        ? [historyWin.fetchedAt - RANGE_MS[historyWin.range], historyWin.fetchedAt]
        : [Date.now() - RANGE_MS[range], Date.now()];
  const endLabel = mode === "live" ? (frozen ? `${formatTime(liveEnd)} 冻结` : "现在") : formatTime(domain[1]);

  const charts = useMemo(() => {
    const gpuSeries = (pick: (g: HistoryPoint["gpus"][number]) => number | null, unit: string): ChartSeries[] =>
      gpus.map((g, pos) => ({
        id: `${unit}-${g.index}`,
        label: `GPU${g.index}`,
        color: gpuColor(pos),
        unit,
        values: points.map((p) => {
          const row = p.gpus.find((x) => x.index === g.index);
          return row ? pick(row) : null;
        }),
      }));
    return {
      util: gpuSeries((r) => r.util, "%"),
      mem: gpuSeries((r) => r.memPct, "%"),
      temp: gpuSeries((r) => r.temp, "°C"),
      power: gpuSeries((r) => r.power, "W"),
      host: [
        { id: "cpu", label: "CPU", color: MEASURE.cpu, unit: "%", values: points.map((p) => p.cpuPct) },
        { id: "mem", label: "内存", color: MEASURE.mem, unit: "%", values: points.map((p) => p.memPct) },
      ] satisfies ChartSeries[],
    };
  }, [gpus, points]);

  const allProcesses = gpus.flatMap((g, pos) =>
    (g.processes ?? []).map((p) => ({ ...p, gpuIndex: g.index, slot: pos, gpuTotalMiB: g.memTotalMiB }))
  );

  const hasPower = gpus.some((g) => g.powerW !== null);
  const chartLoading = mode === "history" ? historyLoading : !seeded && livePoints.length < 2;
  const emptyText = chartLoading
    ? "正在加载…"
    : mode === "history"
      ? "该时间范围内暂无数据（待机期间不记录）"
      : undefined;

  const handleCopy = async () => {
    const cmd = node.ssh?.commandHint;
    if (!cmd) return;
    if (await copyText(cmd)) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    }
  };

  const OsIcon = node.os === "windows" ? Monitor : Server;
  const activeExtra = extraTabs.find((t) => t.id === activeTab);

  // Portal to <body>: transformed ancestors (layout-animated cards, page fades) must not trap the sheet.
  return createPortal(
    <>
      {/* Blurred backdrop — click outside to close */}
      <motion.div
        key="drawer-backdrop"
        className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[3px]"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.2 }}
        onClick={onClose}
        aria-hidden="true"
      />

      <motion.aside
        key="drawer-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        layoutRoot
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[880px] flex-col border-l border-line-strong bg-surface shadow-[-24px_0_64px_-24px_rgb(0_0_0/0.85)]"
        initial={{ x: "100%" }}
        animate={{ x: 0 }}
        exit={{ x: "100%" }}
        transition={spring.sheet}
      >
        {/* Top light */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-linear-to-b from-sky-400/[0.05] to-transparent" />

        {/* ── Header ───────────────────────────────────────── */}
        <header className="relative flex items-start gap-3 border-b border-line px-4 pb-3 pt-4 sm:px-5">
          <span className="mt-[7px]">
            <Beacon tone={status.beacon} />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="truncate text-[15px] font-semibold tracking-[-0.01em] text-ink">
              {node.name}
            </h2>
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
              {status.state !== "live" && (
                <Pill tone={status.pill} icon={status.icon} title={status.detail}>
                  {status.label}
                </Pill>
              )}
              {target.local ? (
                <Pill tone="accent" icon={Laptop} title="由 GPU-Hub 所在主机直接执行采集命令，无需 SSH">
                  本机直采
                </Pill>
              ) : (
                <Pill tone="neutral" icon={Server} mono>
                  {target.label}
                </Pill>
              )}
              <Pill tone="neutral" icon={OsIcon}>
                {node.os === "windows" ? "Windows" : "Linux"}
              </Pill>
              <Pill tone="neutral" mono>
                {node.provider}
              </Pill>
              {node.group && <Pill tone="neutral">{node.group}</Pill>}
            </div>
            {canCopySsh(node) && (
              <div className="mt-2 flex min-w-0 items-center gap-2">
                <code className="min-w-0 truncate rounded-md bg-canvas/60 px-2 py-1 font-mono text-[11px] text-ink-2 ring-1 ring-inset ring-line">
                  {node.ssh?.commandHint}
                </code>
                <Button
                  size="xs"
                  variant="secondary"
                  icon={copied ? Check : Copy}
                  iconClassName={copied ? "text-ok" : undefined}
                  onClick={handleCopy}
                >
                  {copied ? "已复制" : "复制"}
                </Button>
              </div>
            )}
          </div>
          <Button
            ref={closeRef}
            size="icon"
            variant="ghost"
            icon={X}
            iconClassName="size-[18px]"
            onClick={onClose}
            aria-label="关闭详情（Esc）"
            title="关闭（Esc）"
            className="-mr-1.5 -mt-1"
          />
        </header>

        {/* ── Tabs (core + plugin node-detail-tabs) ────────── */}
        <LayoutGroup id="drawer-tabs">
          <nav
            role="tablist"
            aria-label="节点详情"
            className="scrollbar-none relative flex shrink-0 items-center gap-1 overflow-x-auto border-b border-line px-3 sm:px-4"
          >
            {tabs.map((tab) => {
              const active = tab.id === activeTab;
              return (
                <motion.button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  whileTap={press}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "relative whitespace-nowrap px-3 py-2.5 text-[12.5px] font-medium transition-colors",
                    active ? "text-ink" : "text-ink-3 hover:text-ink-2"
                  )}
                >
                  {tab.label}
                  {active && (
                    <motion.span
                      layoutId="drawer-tab-indicator"
                      transition={spring.pill}
                      className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-accent shadow-[0_0_10px_rgb(34_211_238/0.6)]"
                    />
                  )}
                </motion.button>
              );
            })}
          </nav>
        </LayoutGroup>

        {/* ── Body ─────────────────────────────────────────── */}
        <div className="relative flex-1 overflow-y-auto overscroll-contain">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: "easeOut" }}
              className="space-y-3.5 p-4 sm:p-5"
            >
              {activeTab === "telemetry" || !activeExtra ? (
                <>
                  {/* Mode controls: one row above the charts */}
                  <div className="flex flex-wrap items-center gap-2">
                    <Segmented<ViewMode>
                      id="drawer-mode"
                      ariaLabel="查看模式"
                      value={mode}
                      onChange={setMode}
                      options={[
                        { value: "live", label: "实时跟随", icon: Radio },
                        { value: "history", label: "历史回看", icon: History },
                      ]}
                    />
                    <AnimatePresence mode="popLayout" initial={false}>
                      {mode === "history" ? (
                        <motion.div
                          key="ranges"
                          initial={{ opacity: 0, x: -6 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -6 }}
                          transition={spring.pop}
                          className="max-w-full"
                        >
                          <Segmented<HistoryRange>
                            id="drawer-range"
                            ariaLabel="回看时间范围"
                            value={range}
                            onChange={setRange}
                            options={HISTORY_RANGES.map((r) => ({ value: r, label: r }))}
                            className="font-mono"
                          />
                        </motion.div>
                      ) : (
                        <motion.span
                          key="live-hint"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="inline-flex items-center gap-1.5 text-[11px] text-ink-3"
                        >
                          <Beacon tone={frozen ? "standby" : "live"} size="xs" />
                          最近 15 分钟 · 约每 2 秒更新
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Mode banner: explicit "you are looking at the past" + one click back to live */}
                  <AnimatePresence initial={false}>
                    {(mode === "history" || frozen) && (
                      <motion.div
                        key={mode === "history" ? "hist" : "frozen"}
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                      >
                        {mode === "history" ? (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-idle/25 bg-idle/[0.06] px-3 py-2 text-[11.5px] text-sky-100/90">
                            <History className="size-3.5 shrink-0 text-idle" />
                            <span className="min-w-0 flex-1">
                              正在回看 <b className="font-medium text-ink">{RANGE_LABEL[range]}</b>
                              {historyWin && (
                                <span className="text-ink-3">
                                  {" "}
                                  · 截至 <span className="font-mono tabular-nums">{formatTime(historyWin.fetchedAt)}</span> ·
                                  窗口已冻结
                                </span>
                              )}
                            </span>
                            <Button
                              size="xs"
                              variant="ghost"
                              icon={RefreshCw}
                              iconClassName={historyLoading ? "animate-spin" : undefined}
                              onClick={() => setHistoryNonce((n) => n + 1)}
                              disabled={historyLoading}
                              title="重新拉取此窗口（截至当前时刻）"
                            >
                              刷新窗口
                            </Button>
                            <Button size="xs" variant="live" icon={Radio} onClick={() => setMode("live")}>
                              回到实时
                            </Button>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-standby/20 bg-standby/[0.05] px-3 py-2 text-[11.5px] text-ink-2">
                            <Beacon tone="standby" size="xs" />
                            <span className="min-w-0 flex-1">
                              采集已暂停 · 曲线停在{" "}
                              <span className="font-mono tabular-nums">{formatTime(liveEnd)}</span>
                            </span>
                            {ctx.stream && (
                              <Button size="xs" variant="live" icon={Play} onClick={ctx.stream.resume}>
                                恢复采集
                              </Button>
                            )}
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {historyError && mode === "history" && (
                    <div className="rounded-xl border border-crit/30 bg-crit/[0.06] px-3 py-2 text-[11.5px] text-rose-200">
                      历史数据读取失败：{historyError}
                    </div>
                  )}

                  {/* Charts */}
                  <div className="space-y-3">
                    {gpus.length > 0 && (
                      <>
                        <HistoryChart
                          title="GPU 算力利用率 (%)"
                          timestamps={timestamps}
                          series={charts.util}
                          max={100}
                          domain={domain}
                          endLabel={endLabel}
                          loading={chartLoading} emptyText={emptyText}
                        />
                        <HistoryChart
                          title="GPU 显存占用 (%)"
                          timestamps={timestamps}
                          series={charts.mem}
                          max={100}
                          domain={domain}
                          endLabel={endLabel}
                          loading={chartLoading} emptyText={emptyText}
                        />
                        <HistoryChart
                          title="GPU 核心温度 (°C)"
                          timestamps={timestamps}
                          series={charts.temp}
                          max={100}
                          domain={domain}
                          endLabel={endLabel}
                          thresholds={[{ value: TEMP_HOT_C, label: `过热 ${TEMP_HOT_C}°C`, tone: "crit" }]}
                          loading={chartLoading} emptyText={emptyText}
                        />
                        {hasPower && (
                          <HistoryChart
                            title="GPU 功耗 (W)"
                            timestamps={timestamps}
                            series={charts.power}
                            domain={domain}
                            endLabel={endLabel}
                            loading={chartLoading} emptyText={emptyText}
                          />
                        )}
                      </>
                    )}
                    <HistoryChart
                      title="宿主机 CPU / 内存 (%)"
                      timestamps={timestamps}
                      series={charts.host}
                      max={100}
                      domain={domain}
                      endLabel={endLabel}
                      loading={chartLoading} emptyText={emptyText}
                    />
                  </div>

                  {/* Host resources */}
                  {node.cpu && (
                    <section className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                      <h3 className="mb-2.5 flex items-center gap-1.5 text-xs font-medium text-ink-2">
                        <Cpu className="size-3.5 text-ink-4" />
                        主机资源
                      </h3>
                      <div className="grid grid-cols-2 gap-x-5 gap-y-3 sm:grid-cols-4">
                        <div className="min-w-0">
                          <div className="text-[10.5px] text-ink-3">CPU</div>
                          <div className="mt-0.5 font-mono text-[13px] tabular-nums text-ink">
                            {node.cpu.usedCores.toFixed(2)}
                            <span className="text-ink-3"> / {node.cpu.cores} 核</span>
                          </div>
                          <MetricBar
                            percent={percentOf(node.cpu.usedCores, node.cpu.cores)}
                            tone="util"
                            heightClass="h-1"
                            className="mt-1.5"
                            label="CPU 占用"
                          />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1 text-[10.5px] text-ink-3">
                            <MemoryStick className="size-3 text-ink-4" />
                            物理内存
                          </div>
                          <div className="mt-0.5 font-mono text-[13px] tabular-nums text-ink">
                            {formatBytesGiB(node.cpu.memUsedBytes)}
                            <span className="text-ink-3"> / {formatBytesGiB(node.cpu.memTotalBytes)} GiB</span>
                          </div>
                          <MetricBar
                            percent={percentOf(node.cpu.memUsedBytes, node.cpu.memTotalBytes)}
                            tone="auto"
                            heightClass="h-1"
                            className="mt-1.5"
                            label="内存占用"
                          />
                        </div>
                        <div>
                          <div className="text-[10.5px] text-ink-3">1 分钟负载</div>
                          <div className="mt-0.5 font-mono text-[13px] tabular-nums text-ink">{node.cpu.load1}</div>
                        </div>
                        <div>
                          <div className="text-[10.5px] text-ink-3">运行环境</div>
                          <div className="mt-0.5 text-[13px] text-ink">
                            {node.cpu.isContainer ? "容器 (cgroup)" : "宿主机"}
                          </div>
                        </div>
                      </div>
                    </section>
                  )}

                  {/* GPU compute processes — rows, not a wide table */}
                  <section className="rounded-xl border border-line bg-surface-2/60 p-3.5">
                    <div className="mb-2.5 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-1.5 text-xs font-medium text-ink-2">
                        <Terminal className="size-3.5 text-ink-4" />
                        GPU 计算进程
                        <span className="font-mono tabular-nums text-ink-3">{allProcesses.length}</span>
                      </h3>
                      <span className="text-[10.5px] text-ink-4">约每 10 秒刷新</span>
                    </div>
                    {allProcesses.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-line py-5 text-center text-[11.5px] text-ink-3">
                        当前没有运行中的 GPU 计算进程
                      </div>
                    ) : (
                      <ul className="divide-y divide-line">
                        {allProcesses.map((p) => (
                          <li
                            key={`${p.gpuUuid}-${p.pid}`}
                            className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2 sm:grid-cols-[3rem_minmax(0,1fr)_4.5rem_8rem]"
                          >
                            <span className="inline-flex h-5 w-fit items-center gap-1.5 rounded-md bg-surface-3 pl-1 pr-1.5 font-mono text-[10.5px] font-semibold text-ink-2 ring-1 ring-inset ring-line">
                              <span className="h-3 w-[3px] rounded-full" style={{ backgroundColor: gpuColor(p.slot) }} />
                              G{p.gpuIndex}
                            </span>
                            <div className="min-w-0">
                              <div className="truncate font-mono text-[12px] text-ink">{p.name}</div>
                              {p.fullName && p.fullName !== p.name && (
                                <div className="truncate font-mono text-[10.5px] text-ink-4" title={p.fullName}>
                                  {p.fullName}
                                </div>
                              )}
                            </div>
                            <span className="text-right font-mono text-[11px] tabular-nums text-ink-3 sm:text-left">
                              PID {p.pid}
                            </span>
                            <div className="col-span-3 sm:col-span-1">
                              <div className="mb-1 text-right font-mono text-[11px] tabular-nums text-ink">
                                {formatMiB(p.usedMiB)} <span className="text-ink-3">GiB</span>
                              </div>
                              <MetricBar
                                percent={percentOf(p.usedMiB, p.gpuTotalMiB)}
                                tone="vram"
                                heightClass="h-1"
                                label={`${p.name} 显存占比`}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </>
              ) : (
                activeExtra.render({ node, ctx })
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.aside>
    </>,
    document.body
  );
};
