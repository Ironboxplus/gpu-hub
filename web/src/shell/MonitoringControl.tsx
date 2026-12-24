import React from "react";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play } from "lucide-react";
import { Beacon, type BeaconTone } from "../components/ui/Beacon";
import { Button } from "../components/ui/Button";
import { spring } from "../lib/motion";
import type { StreamStatus } from "../lib/plugin-registry";
import { cn } from "../lib/utils";
import type { MonitoringState } from "../types";

interface MonitoringControlProps {
  status: StreamStatus;
  monitoring: MonitoringState | undefined;
  onPause: () => void;
  onResume: () => void;
}

interface Presentation {
  tone: BeaconTone;
  pulse: boolean;
  text: string;
  short: string;
  active: boolean;
}

function present(status: StreamStatus, monitoring: MonitoringState | undefined): Presentation {
  const always = monitoring?.mode === "always";
  const viewers = Math.max(1, monitoring?.viewers ?? 1);
  switch (status) {
    case "live":
      return {
        tone: "live",
        pulse: true,
        text: `${always ? "常驻采集" : "实时采集"} · ${viewers} 人在看`,
        short: `实时 · ${viewers}`,
        active: true,
      };
    case "connecting":
      return { tone: "warn", pulse: true, text: "正在连接实时推送…", short: "连接中", active: true };
    case "reconnecting":
      return { tone: "warn", pulse: true, text: "推送中断 · 自动重连中", short: "重连中", active: true };
    case "paused":
    case "standby":
      return {
        tone: "standby",
        pulse: false,
        text: always ? "已暂停刷新 · 服务端常驻采集" : "待机节能 · 无人查看不刷新",
        short: "待机节能",
        active: false,
      };
  }
}

/**
 * Topbar control for on-demand monitoring: always says what is happening right now and offers
 * the one action that changes it (pause ↔ resume), with the effect timing in the tooltip.
 */
export const MonitoringControl: React.FC<MonitoringControlProps> = ({ status, monitoring, onPause, onResume }) => {
  const p = present(status, monitoring);
  const graceSec = Math.round((monitoring?.standbyGraceMs ?? 15000) / 1000);
  const pauseHint =
    monitoring?.mode === "always"
      ? "断开本页实时推送（服务端为常驻采集模式，不会停止）"
      : `断开本页实时推送；若没有其他人在看，约 ${graceSec} 秒后服务端停止 SSH 采集`;
  const resumeHint = "重新连接推送并唤醒采集，数秒内恢复刷新";

  return (
    <motion.div
      layout
      transition={spring.pill}
      role="status"
      aria-live="polite"
      className={cn(
        "flex h-9 items-center gap-2 rounded-xl border pl-2.5 pr-1 transition-colors duration-300",
        p.active ? "border-ok/20 bg-ok/[0.05]" : "border-line-strong bg-surface-2/70"
      )}
    >
      <Beacon tone={p.tone} pulse={p.pulse} />
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={p.text}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={spring.pop}
          className="whitespace-nowrap text-[12px] font-medium text-ink-2"
        >
          <span className="hidden sm:inline">{p.text}</span>
          <span className="sm:hidden">{p.short}</span>
        </motion.span>
      </AnimatePresence>
      {p.active ? (
        <Button
          size="xs"
          variant="ghost"
          icon={Pause}
          onClick={onPause}
          title={pauseHint}
          aria-label="暂停采集"
          className="h-7 px-2"
        >
          <span className="hidden md:inline">暂停采集</span>
        </Button>
      ) : (
        <Button
          size="xs"
          variant="live"
          icon={Play}
          onClick={onResume}
          title={resumeHint}
          aria-label="恢复采集"
          className="h-7 px-2"
        >
          <span className="hidden min-[420px]:inline">恢复采集</span>
        </Button>
      )}
    </motion.div>
  );
};
