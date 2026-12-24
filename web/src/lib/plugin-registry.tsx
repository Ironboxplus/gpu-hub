// Frontend Plugin & UI Slot Engine.
// Feature modules register navigation pages AND slot renderers (topbar-widgets, node-card-badges,
// node-card-actions, node-detail-tabs) without modifying the core shell or monitor components.
import React from "react";
import type { AuthUser, MonitorSnapshot, NodeSnapshot, PluginStatuses } from "../types";

export type SlotName =
  | "topbar-widgets"
  | "node-card-badges"
  | "node-card-actions"
  | "node-detail-tabs";

export interface AppRuntimeContext {
  snapshot: MonitorSnapshot | null;
  plugins: PluginStatuses | null;
  user: AuthUser | null;
  sseState: "connecting" | "live" | "reconnecting";
  activeRoute: string;
  setActiveRoute: (route: string) => void;
  refreshSnapshot: () => Promise<void>;
}

export interface NavItemDef {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  order: number;
  badge?: (ctx: AppRuntimeContext) => string | number | null;
  renderPage: (ctx: AppRuntimeContext) => React.ReactNode;
}

export interface SlotContrib<P = Record<string, unknown>> {
  id: string;
  slot: SlotName;
  order?: number;
  /** Optional tab label when slot === 'node-detail-tabs' */
  tabLabel?: string;
  render: (props: P & { ctx: AppRuntimeContext }) => React.ReactNode;
}

export interface UiPlugin {
  id: string;
  name: string;
  navItems?: NavItemDef[];
  slots?: SlotContrib<any>[];
}

class UiPluginRegistry {
  #plugins = new Map<string, UiPlugin>();

  register(plugin: UiPlugin) {
    this.#plugins.set(plugin.id, plugin);
  }

  getNavItems(): NavItemDef[] {
    return [...this.#plugins.values()]
      .flatMap((p) => p.navItems ?? [])
      .sort((a, b) => a.order - b.order);
  }

  getSlotItems<P = Record<string, unknown>>(slot: SlotName): SlotContrib<P>[] {
    return [...this.#plugins.values()]
      .flatMap((p) => p.slots ?? [])
      .filter((s) => s.slot === slot)
      .sort((a, b) => (a.order ?? 100) - (b.order ?? 100)) as SlotContrib<P>[];
  }
}

export const uiRegistry = new UiPluginRegistry();

export function PluginSlot<P extends Record<string, unknown>>({
  name,
  ctx,
  props,
}: {
  name: SlotName;
  ctx: AppRuntimeContext;
  props: P;
}) {
  const items = uiRegistry.getSlotItems<P>(name);
  if (!items.length) return null;
  return (
    <>
      {items.map((item) => (
        <React.Fragment key={item.id}>{item.render({ ...props, ctx })}</React.Fragment>
      ))}
    </>
  );
}

export interface NodeSlotProps {
  node: NodeSnapshot;
}
