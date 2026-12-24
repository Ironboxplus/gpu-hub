import type { NodeSlotProps, UiPlugin } from "../../lib/plugin-registry";
import { HealthTab } from "./HealthTab";

// Demonstrates true plugin decoupling: registers into Monitor's UI slots with zero changes to Monitor.
export const healthUiPlugin: UiPlugin = {
  id: "health",
  name: "GPU Health Inspector",
  slots: [
    {
      id: "health-card-badge",
      slot: "node-card-badges",
      order: 20,
      render: ({ node }: NodeSlotProps) => {
        if (!node.health) return null;
        const map = {
          healthy: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
          warn: "bg-amber-500/15 text-amber-300 border-amber-500/30",
          critical: "bg-rose-500/15 text-rose-300 border-rose-500/35",
        }[node.health.status];
        const label = { healthy: "健康", warn: "健康警告", critical: "硬件异常" }[node.health.status];
        return <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${map}`}>{label}</span>;
      },
    },
    {
      id: "health-detail-tab",
      slot: "node-detail-tabs",
      order: 20,
      tabLabel: "健康体检",
      render: ({ node }: NodeSlotProps) => <HealthTab node={node} />,
    },
  ],
};
