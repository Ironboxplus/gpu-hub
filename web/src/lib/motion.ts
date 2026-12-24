import type { Transition } from "motion/react";

/**
 * Shared spring presets. Everything animates transform / opacity only, and every
 * preset settles well inside one 2-second SSE tick so live updates never queue up.
 */
export const spring = {
  /** Shared-element indicator pills (nav tabs, filters, drawer tabs). */
  pill: { type: "spring", stiffness: 520, damping: 40, mass: 0.7 },
  /** Layout reflow of cards and list rows. */
  layout: { type: "spring", stiffness: 420, damping: 38, mass: 0.8 },
  /** Slide-over sheets. */
  sheet: { type: "spring", stiffness: 360, damping: 38, mass: 0.9 },
  /** Metric bar fills — calm enough not to twitch on every telemetry tick. */
  meter: { type: "spring", stiffness: 160, damping: 26, mass: 0.7 },
  /** Small enter / exit (badges, banners, chips). */
  pop: { type: "spring", stiffness: 560, damping: 36, mass: 0.6 },
  /** Chart crosshair gliding between samples. */
  crosshair: { type: "spring", stiffness: 900, damping: 60, mass: 0.5 },
} as const satisfies Record<string, Transition>;

/** Collapsible panels (height auto) — tween keeps text from wobbling. */
export const collapse: Transition = { duration: 0.22, ease: [0.2, 0.8, 0.2, 1] };

/** Tactile micro-press for buttons and chips. */
export const press = { scale: 0.96 } as const;
