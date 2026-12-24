import {
  CircleDashed,
  LoaderCircle,
  Moon,
  Radio,
  Snowflake,
  TimerOff,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { BeaconTone } from "../../components/ui/Beacon";
import type { PillTone } from "../../components/ui/Pill";
import { formatDuration, isNodeStale } from "../../lib/format";
import type { AppRuntimeContext } from "../../lib/plugin-registry";
import type { GpuMetric, NodeSnapshot } from "../../types";

/** True while this browser is not receiving live pushes (manual pause or auto-standby). */
export function isStreamFrozen(ctx: AppRuntimeContext): boolean {
  const s = ctx.stream?.status;
  return s === "paused" || s === "standby";
}

export type NodeState =
  | "live"
  | "standby" // backend released collectors (channel state "idle") — calm, expected
  | "frozen" // this browser paused / auto-standby: readings are the last ones received
  | "stale"
  | "connecting"
  | "reconnecting"
  | "error";

export interface NodeStatus {
  state: NodeState;
  label: string;
  /** Optional detail line (error text, stale age). */
  detail: string;
  beacon: BeaconTone;
  pill: PillTone;
  icon: LucideIcon;
  /** Counts as an alert for the "异常" filter. */
  alert: boolean;
}

/**
 * Single source of truth for a node's live state, shared by cards, list rows, filters, the
 * cluster strip and the drawer — so every surface tells the same story.
 */
export function deriveNodeStatus(node: NodeSnapshot, now: number, streamFrozen: boolean): NodeStatus {
  const channels = Object.values(node.channels ?? {});
  const errored = channels.find((c) => c.state === "error" || c.state === "nvml-error");

  if (streamFrozen) {
    return {
      state: "frozen",
      label: "读数冻结",
      detail: "采集已暂停，显示最后一次读数",
      beacon: "standby",
      pill: "standby",
      icon: Snowflake,
      alert: false,
    };
  }

  if (errored) {
    return {
      state: "error",
      label: errored.state === "nvml-error" ? "NVML 异常" : "采集异常",
      detail: errored.error || "采集通道报告错误",
      beacon: "crit",
      pill: "crit",
      icon: TriangleAlert,
      alert: true,
    };
  }

  if (channels.some((c) => c.state === "reconnecting")) {
    const err = channels.find((c) => c.state === "reconnecting" && c.error)?.error ?? "";
    return {
      state: "reconnecting",
      label: "重连中",
      detail: err || "SSH 连接中断，正在自动重连",
      beacon: "warn",
      pill: "warn",
      icon: LoaderCircle,
      alert: true,
    };
  }

  const connected = channels.some((c) => c.state === "connected");
  if (!connected && channels.length > 0 && channels.every((c) => c.state === "idle")) {
    return {
      state: "standby",
      label: "待机节能",
      detail: "无人查看时已释放 SSH 采集，有人打开看板即自动唤醒",
      beacon: "standby",
      pill: "standby",
      icon: Moon,
      alert: false,
    };
  }

  if (!connected) {
    return {
      state: "connecting",
      label: "连接中",
      detail: "正在建立采集通道…",
      beacon: "off",
      pill: "neutral",
      icon: CircleDashed,
      alert: false,
    };
  }

  if (isNodeStale(node.updatedAt, now)) {
    return {
      state: "stale",
      label: "数据过期",
      detail: `已 ${formatDuration(now - node.updatedAt)} 未收到新读数`,
      beacon: "warn",
      pill: "warn",
      icon: TimerOff,
      alert: true,
    };
  }

  return {
    state: "live",
    label: "实时",
    detail: "",
    beacon: "live",
    pill: "ok",
    icon: Radio,
    alert: false,
  };
}

/** Readings that should render muted (not current). */
export function isMuted(status: NodeStatus): boolean {
  return status.state === "frozen" || status.state === "standby" || status.state === "stale";
}

export type GpuState = "busy" | "light" | "idle" | "offline";

/** Same rules as the backend summary: busy = util ≥ 30 % or has processes; idle = idleSince set. */
export function gpuState(g: GpuMetric, nodeStatus: NodeStatus): GpuState {
  if (nodeStatus.state === "error" || nodeStatus.state === "standby" || nodeStatus.state === "reconnecting" || nodeStatus.state === "connecting" || nodeStatus.state === "stale") {
    return "offline";
  }
  if ((g.util ?? 0) >= 30 || (g.processes?.length ?? 0) > 0) return "busy";
  if (g.idleSince !== null) return "idle";
  return "light";
}

export function isGpuBusy(g: GpuMetric): boolean {
  return (g.util ?? 0) >= 30 || (g.processes?.length ?? 0) > 0;
}

/** GPUs sorted by index; identity color slot = position in this list. */
export function sortedGpus(node: NodeSnapshot): GpuMetric[] {
  return [...node.gpus].sort((a, b) => a.index - b.index);
}
