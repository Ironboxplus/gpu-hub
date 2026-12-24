import React from "react";
import { motion } from "motion/react";
import { press, spring } from "../../lib/motion";
import { cn } from "../../lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
  /** Optional count shown after the label (tabular, muted). */
  count?: number | null;
  title?: string;
  /** Hide the text label below `sm` and keep only the icon (label stays as aria-label). */
  iconOnlyOnMobile?: boolean;
}

interface SegmentedProps<T extends string> {
  /** Unique id — namespaces the shared-element `layoutId` of the gliding pill. */
  id: string;
  value: T;
  onChange: (value: T) => void;
  options: ReadonlyArray<SegmentedOption<T>>;
  ariaLabel: string;
  size?: "sm" | "md";
  /** Stretch segments to fill the container width (mobile rows). */
  stretch?: boolean;
  className?: string;
}

/**
 * Segmented control with a spring-driven shared-element pill (`layoutId`).
 * Used for every mutually exclusive choice: filters, view toggles, time ranges, form options.
 */
export function Segmented<T extends string>({
  id,
  value,
  onChange,
  options,
  ariaLabel,
  size = "sm",
  stretch = false,
  className,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "relative items-center gap-0.5 rounded-[10px] border border-line bg-canvas/55 p-[3px] shadow-[inset_0_1px_2px_rgb(0_0_0/0.35)]",
        stretch ? "flex w-full" : "inline-flex",
        className
      )}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        const Icon = opt.icon;
        const labelText = typeof opt.label === "string" ? opt.label : undefined;
        return (
          <motion.button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={active}
            aria-label={opt.iconOnlyOnMobile ? labelText : undefined}
            title={opt.title}
            onClick={() => onChange(opt.value)}
            whileTap={press}
            className={cn(
              "relative inline-flex min-w-0 select-none items-center justify-center gap-1.5 whitespace-nowrap rounded-[7px] font-medium transition-colors duration-150",
              size === "sm" ? "h-7 px-2.5 text-[11.5px]" : "h-8 px-3 text-xs",
              stretch && "flex-1",
              active ? "text-ink" : "text-ink-3 hover:text-ink-2"
            )}
          >
            {active && (
              <motion.span
                layoutId={`${id}-pill`}
                transition={spring.pill}
                className="absolute inset-0 rounded-[7px] bg-surface-4 shadow-[inset_0_1px_0_rgb(255_255_255/0.07),0_1px_3px_rgb(0_0_0/0.55)] ring-1 ring-line-strong"
              />
            )}
            <span className="relative z-10 inline-flex min-w-0 items-center gap-1.5">
              {Icon && <Icon className={cn("size-3.5 shrink-0", active ? "text-ink-2" : "text-ink-4")} />}
              <span className={cn("truncate", opt.iconOnlyOnMobile && "sr-only sm:not-sr-only")}>{opt.label}</span>
              {opt.count !== null && opt.count !== undefined && (
                <span
                  className={cn(
                    "font-mono text-[10px] tabular-nums transition-colors",
                    active ? "text-ink-3" : "text-ink-4"
                  )}
                >
                  {opt.count}
                </span>
              )}
            </span>
          </motion.button>
        );
      })}
    </div>
  );
}
