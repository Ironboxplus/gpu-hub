import React from "react";
import { motion, type HTMLMotionProps } from "motion/react";
import { press } from "../../lib/motion";
import { cn } from "../../lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "live";
type Size = "xs" | "sm" | "md" | "icon" | "icon-sm";

const VARIANT: Record<Variant, string> = {
  primary:
    "bg-accent/15 text-cyan-100 ring-1 ring-inset ring-accent/35 hover:bg-accent/22 hover:ring-accent/50 disabled:bg-surface-3 disabled:text-ink-4 disabled:ring-line",
  secondary:
    "bg-surface-3/80 text-ink-2 ring-1 ring-inset ring-line-strong hover:bg-surface-4 hover:text-ink hover:ring-line-bright disabled:text-ink-4",
  ghost: "text-ink-3 hover:bg-surface-3/80 hover:text-ink disabled:text-ink-4",
  danger:
    "bg-crit/12 text-rose-100 ring-1 ring-inset ring-crit/35 hover:bg-crit/20 hover:ring-crit/55 disabled:opacity-50",
  live: "bg-ok/12 text-emerald-100 ring-1 ring-inset ring-ok/35 hover:bg-ok/20 hover:ring-ok/55",
};

const SIZE: Record<Size, string> = {
  xs: "h-6 gap-1 rounded-md px-2 text-[11px]",
  sm: "h-8 gap-1.5 rounded-lg px-2.5 text-xs",
  md: "h-9 gap-2 rounded-lg px-3.5 text-[13px]",
  icon: "size-9 rounded-lg",
  "icon-sm": "size-8 rounded-lg",
};

export interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
  variant?: Variant;
  size?: Size;
  icon?: React.ComponentType<{ className?: string }>;
  iconClassName?: string;
  children?: React.ReactNode;
}

/** Tactile button: micro-press on tap, hairline ring, never color-only state. */
export function Button({
  variant = "secondary",
  size = "sm",
  icon: Icon,
  iconClassName,
  className,
  children,
  type = "button",
  disabled,
  ...rest
}: ButtonProps) {
  return (
    <motion.button
      type={type}
      disabled={disabled}
      whileTap={disabled ? undefined : press}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center whitespace-nowrap font-medium transition-colors duration-150",
        VARIANT[variant],
        SIZE[size],
        className
      )}
      {...rest}
    >
      {Icon && <Icon className={cn(size === "xs" ? "size-3" : "size-3.5", "shrink-0", iconClassName)} />}
      {children}
    </motion.button>
  );
}
