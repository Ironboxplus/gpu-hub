import { cn } from "../../lib/utils";

export type BeaconTone = "live" | "warn" | "crit" | "standby" | "idle" | "off";

const CORE: Record<BeaconTone, string> = {
  live: "bg-ok shadow-[0_0_10px_rgb(52_211_153/0.65)]",
  warn: "bg-warn shadow-[0_0_10px_rgb(251_191_36/0.55)]",
  crit: "bg-crit shadow-[0_0_10px_rgb(251_113_133/0.6)]",
  standby: "bg-standby/70",
  idle: "bg-idle shadow-[0_0_8px_rgb(125_211_252/0.45)]",
  off: "bg-ink-4",
};

const RING: Record<BeaconTone, string> = {
  live: "bg-ok",
  warn: "bg-warn",
  crit: "bg-crit",
  standby: "bg-standby",
  idle: "bg-idle",
  off: "bg-ink-4",
};

interface BeaconProps {
  tone: BeaconTone;
  /** Pulsing halo; defaults to on for `live`. Pure CSS transform/opacity, disabled for reduced motion. */
  pulse?: boolean;
  size?: "xs" | "sm" | "md";
  className?: string;
}

/** Telemetry beacon: a status dot with an optional composited pulse halo. */
export function Beacon({ tone, pulse, size = "sm", className }: BeaconProps) {
  const pulsing = pulse ?? tone === "live";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0",
        size === "xs" ? "size-1.5" : size === "sm" ? "size-2" : "size-2.5",
        className
      )}
    >
      {pulsing && <span className={cn("absolute inset-0 rounded-full animate-beacon", RING[tone])} />}
      <span className={cn("relative inline-flex size-full rounded-full", CORE[tone])} />
    </span>
  );
}
