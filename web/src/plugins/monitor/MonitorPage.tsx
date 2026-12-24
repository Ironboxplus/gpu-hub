import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import {
  Blocks,
  CircleDot,
  Hourglass,
  LayoutGrid,
  Rows3,
  Search,
  SearchX,
  TriangleAlert,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Segmented, type SegmentedOption } from "../../components/ui/Segmented";
import { spring } from "../../lib/motion";
import type { AppRuntimeContext } from "../../lib/plugin-registry";
import { cn } from "../../lib/utils";
import type { NodeSnapshot } from "../../types";
import { ClusterStrip } from "./ClusterStrip";
import { NodeCard } from "./NodeCard";
import { NodeDrawer } from "./NodeDrawer";
import { NodeListItem } from "./NodeListItem";
import { deriveNodeStatus, isGpuBusy, isStreamFrozen, type NodeStatus } from "./node-state";

type StatusFilter = "all" | "busy" | "idle" | "alert";
type ViewMode = "cards" | "list";

const ALL_GROUPS = "__all__";

function matchesStatus(node: NodeSnapshot, status: NodeStatus, filter: StatusFilter): boolean {
  if (filter === "busy") return node.gpus.some(isGpuBusy);
  if (filter === "idle") return node.gpus.some((g) => g.idleSince !== null);
  if (filter === "alert") return status.alert;
  return true;
}

export const MonitorPage: React.FC<{ ctx: AppRuntimeContext }> = ({ ctx }) => {
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState<string>(ALL_GROUPS);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [viewMode, setViewMode] = useState<ViewMode>("cards");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 5000);
    return () => window.clearInterval(t);
  }, []);

  // "/" focuses search (unless already typing somewhere)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
      e.preventDefault();
      searchRef.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const nodes = useMemo(() => ctx.snapshot?.nodes ?? [], [ctx.snapshot]);
  const summary = ctx.snapshot?.summary;
  const frozen = isStreamFrozen(ctx);

  const statuses = useMemo(() => {
    const map = new Map<string, NodeStatus>();
    for (const n of nodes) map.set(n.id, deriveNodeStatus(n, now, frozen));
    return map;
  }, [nodes, now, frozen]);

  const groups = useMemo(() => [...new Set(nodes.map((n) => n.group).filter(Boolean))], [nodes]);

  // Keep the group filter valid if groups change underneath it.
  useEffect(() => {
    if (groupFilter !== ALL_GROUPS && !groups.includes(groupFilter)) setGroupFilter(ALL_GROUPS);
  }, [groups, groupFilter]);

  const inGroup = useMemo(
    () => (groupFilter === ALL_GROUPS ? nodes : nodes.filter((n) => n.group === groupFilter)),
    [nodes, groupFilter]
  );

  const statusCounts = useMemo(() => {
    const c: Record<StatusFilter, number> = { all: inGroup.length, busy: 0, idle: 0, alert: 0 };
    for (const n of inGroup) {
      const st = statuses.get(n.id);
      if (!st) continue;
      if (matchesStatus(n, st, "busy")) c.busy += 1;
      if (matchesStatus(n, st, "idle")) c.idle += 1;
      if (matchesStatus(n, st, "alert")) c.alert += 1;
    }
    return c;
  }, [inGroup, statuses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return inGroup.filter((n) => {
      const st = statuses.get(n.id);
      if (!st || !matchesStatus(n, st, statusFilter)) return false;
      if (!q) return true;
      const hay = [
        n.name,
        n.id,
        n.group,
        n.region,
        n.provider,
        n.ssh?.alias ?? "",
        n.ssh?.host ?? "",
        n.ssh?.local ? "local 本机" : "",
        ...n.tags,
        ...n.gpus.map((g) => g.name),
        ...n.gpus.flatMap((g) => (g.processes ?? []).map((p) => p.name)),
      ]
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [inGroup, statuses, statusFilter, search]);

  const selectedNode = useMemo(
    () => (selectedNodeId ? (nodes.find((n) => n.id === selectedNodeId) ?? null) : null),
    [nodes, selectedNodeId]
  );

  const openNode = useCallback((n: NodeSnapshot) => setSelectedNodeId(n.id), []);
  const closeDrawer = useCallback(() => setSelectedNodeId(null), []);

  const hasFilters = search.trim() !== "" || statusFilter !== "all" || groupFilter !== ALL_GROUPS;
  const clearFilters = () => {
    setSearch("");
    setStatusFilter("all");
    setGroupFilter(ALL_GROUPS);
  };

  const statusOptions: SegmentedOption<StatusFilter>[] = [
    { value: "all", label: "全部", icon: CircleDot, count: statusCounts.all },
    { value: "busy", label: "忙碌", icon: Zap, count: statusCounts.busy, title: "有 GPU 利用率 ≥ 30% 或有计算进程" },
    { value: "idle", label: "空闲", icon: Hourglass, count: statusCounts.idle, title: "至少有一张 GPU 处于空闲" },
    {
      value: "alert",
      label: "异常",
      icon: TriangleAlert,
      count: statusCounts.alert,
      title: "采集异常、重连中或数据过期（待机节能不算异常）",
    },
  ];

  return (
    <div className="space-y-4">
      <ClusterStrip
        nodes={nodes}
        summary={summary}
        statuses={statuses}
        frozen={frozen}
        snapshotTs={ctx.snapshot?.ts}
      />

      {/* ── Filters: one row above the content they scope ───────── */}
      <section aria-label="筛选" className="flex flex-col gap-2.5 lg:flex-row lg:flex-wrap lg:items-center">
        <div className="relative w-full lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-4" />
          <input
            ref={searchRef}
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setSearch("");
                e.currentTarget.blur();
              }
            }}
            placeholder="搜索主机、显卡型号、进程、标签…"
            aria-label="搜索节点"
            className="h-9 w-full rounded-[10px] border border-line bg-canvas/55 pl-8 pr-16 text-[12.5px] text-ink shadow-[inset_0_1px_2px_rgb(0_0_0/0.35)] outline-none transition-colors placeholder:text-ink-4 focus:border-accent/45 focus:bg-canvas/80 [&::-webkit-search-cancel-button]:hidden"
          />
          <div className="absolute right-1.5 top-1/2 flex -translate-y-1/2 items-center gap-1">
            <AnimatePresence initial={false} mode="popLayout">
              {search ? (
                <motion.button
                  key="clear"
                  type="button"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.8 }}
                  transition={spring.pop}
                  onClick={() => {
                    setSearch("");
                    searchRef.current?.focus();
                  }}
                  aria-label="清除搜索"
                  className="grid size-6 place-items-center rounded-md text-ink-3 hover:bg-surface-3 hover:text-ink"
                >
                  <X className="size-3.5" />
                </motion.button>
              ) : (
                <motion.kbd
                  key="kbd"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="hidden h-5 items-center rounded border border-line px-1.5 font-mono text-[10px] text-ink-4 sm:inline-flex"
                >
                  /
                </motion.kbd>
              )}
            </AnimatePresence>
          </div>
        </div>

        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <Segmented<StatusFilter>
            id="status-filter"
            ariaLabel="按状态筛选"
            value={statusFilter}
            onChange={setStatusFilter}
            options={statusOptions}
            className="max-w-full"
          />
          {groups.length > 1 && (
            <Segmented<string>
              id="group-filter"
              ariaLabel="按分组筛选"
              value={groupFilter}
              onChange={setGroupFilter}
              options={[
                { value: ALL_GROUPS, label: "全部分组", icon: Users },
                ...groups.map((g) => ({ value: g, label: g })),
              ]}
              className="max-w-full flex-wrap"
            />
          )}
        </div>

        <div className="flex items-center gap-2 lg:ml-auto">
          <AnimatePresence initial={false}>
            {hasFilters && (
              <motion.div
                key="clear-filters"
                initial={{ opacity: 0, x: 6 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 6 }}
                transition={spring.pop}
              >
                <Button size="sm" variant="ghost" icon={X} onClick={clearFilters}>
                  清除筛选
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
          <span className="font-mono text-[11px] tabular-nums text-ink-4 lg:hidden">
            {filtered.length}/{nodes.length} 台
          </span>
          <Segmented<ViewMode>
            id="view-toggle"
            ariaLabel="视图"
            value={viewMode}
            onChange={setViewMode}
            className="ml-auto lg:ml-0"
            options={[
              { value: "cards", label: "卡片", icon: LayoutGrid, iconOnlyOnMobile: true },
              { value: "list", label: "列表", icon: Rows3, iconOnlyOnMobile: true },
            ]}
          />
        </div>
      </section>

      {/* ── Nodes ───────────────────────────────────────────────── */}
      {nodes.length === 0 ? (
        <EmptyState
          icon={Blocks}
          title={ctx.snapshot ? "还没有接入任何节点" : "正在读取集群快照…"}
          body={ctx.snapshot ? "在「插件与节点」页面添加一台 SSH 主机，或启用本机直采。" : undefined}
          action={
            ctx.snapshot ? (
              <Button variant="primary" size="sm" onClick={() => ctx.setActiveRoute("system")}>
                前往添加节点
              </Button>
            ) : null
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="没有符合条件的节点"
          body="换个关键词，或清除筛选查看全部节点。"
          action={
            <Button variant="secondary" size="sm" icon={X} onClick={clearFilters}>
              清除筛选
            </Button>
          }
        />
      ) : (
        <LayoutGroup id="node-grid">
          <section
            aria-label="节点"
            className={cn(
              "relative grid gap-3.5",
              viewMode === "cards" ? "grid-cols-1 xl:grid-cols-2 min-[1760px]:grid-cols-3" : "grid-cols-1"
            )}
          >
            <AnimatePresence mode="popLayout" initial={false}>
              {filtered.map((node) => (
                <motion.div
                  key={`${viewMode}:${node.id}`}
                  layout="position"
                  initial={{ opacity: 0, scale: 0.985, y: 8 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.985, transition: { duration: 0.14 } }}
                  transition={spring.layout}
                  className="min-w-0"
                >
                  {viewMode === "cards" ? (
                    <NodeCard node={node} now={now} ctx={ctx} onSelect={openNode} />
                  ) : (
                    <NodeListItem
                      node={node}
                      status={statuses.get(node.id) ?? deriveNodeStatus(node, now, frozen)}
                      now={now}
                      ctx={ctx}
                      onSelect={openNode}
                    />
                  )}
                </motion.div>
              ))}
            </AnimatePresence>
          </section>
        </LayoutGroup>
      )}

      {/* ── Detail slide-over ───────────────────────────────────── */}
      <AnimatePresence>
        {selectedNode && <NodeDrawer key="node-drawer" node={selectedNode} ctx={ctx} onClose={closeDrawer} />}
      </AnimatePresence>
    </div>
  );
};

function EmptyState({
  icon: Icon,
  title,
  body,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  body?: string;
  action?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface/40 px-6 py-14 text-center"
    >
      <span className="grid size-10 place-items-center rounded-xl bg-surface-3 ring-1 ring-inset ring-line">
        <Icon className="size-5 text-ink-3" />
      </span>
      <div>
        <div className="text-[13.5px] font-medium text-ink">{title}</div>
        {body && <p className="mt-1 text-[12px] text-ink-3">{body}</p>}
      </div>
      {action}
    </motion.div>
  );
}
