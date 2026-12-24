import React, { useEffect, useMemo, useState } from "react";
import { Activity, Radio, RefreshCw, ShieldCheck, User } from "lucide-react";
import { api } from "../lib/api";
import { PluginSlot, uiRegistry, type AppRuntimeContext } from "../lib/plugin-registry";
import type { AuthUser, MonitorSnapshot, PluginStatuses } from "../types";

export const AppShell: React.FC = () => {
  const navItems = useMemo(() => uiRegistry.getNavItems(), []);
  const [activeRoute, setActiveRoute] = useState<string>(() => navItems[0]?.id ?? "monitor");
  const [snapshot, setSnapshot] = useState<MonitorSnapshot | null>(null);
  const [plugins, setPlugins] = useState<PluginStatuses | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authStrategy, setAuthStrategy] = useState<string>("none");
  const [sseState, setSseState] = useState<"connecting" | "live" | "reconnecting">("connecting");
  const [authError, setAuthError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const refreshSnapshot = async () => {
    setRefreshing(true);
    try {
      const [snap, plg] = await Promise.all([api.getSnapshot(), api.getPlugins()]);
      setSnapshot(snap);
      setPlugins(plg);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const me = await api.getMe();
        if (!alive) return;
        setUser(me.user);
        setAuthStrategy(me.authStrategy);
        setAuthError(null);
      } catch (err) {
        if (!alive) return;
        setAuthError(err instanceof Error ? err.message : "Authentication required");
      }
    })();

    const es = new EventSource(api.streamUrl, { withCredentials: true });
    es.onopen = () => {
      if (alive) setSseState("live");
    };
    es.addEventListener("snapshot", (ev) => {
      if (!alive) return;
      try {
        setSnapshot(JSON.parse((ev as MessageEvent).data));
        setSseState("live");
        setAuthError(null);
      } catch {}
    });
    es.addEventListener("plugins", (ev) => {
      if (!alive) return;
      try {
        setPlugins(JSON.parse((ev as MessageEvent).data));
      } catch {}
    });
    es.onerror = () => {
      if (alive) setSseState("reconnecting");
    };

    return () => {
      alive = false;
      es.close();
    };
  }, []);

  const ctx: AppRuntimeContext = {
    snapshot,
    plugins,
    user,
    sseState,
    activeRoute,
    setActiveRoute,
    refreshSnapshot,
  };

  const currentNav = navItems.find((n) => n.id === activeRoute) ?? navItems[0];

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* Left Navigation Rail */}
      <aside className="flex w-full shrink-0 flex-row items-center justify-between border-b border-slate-800/80 bg-[#0A1019]/95 px-4 py-3 backdrop-blur lg:w-60 lg:flex-col lg:items-stretch lg:justify-start lg:border-b-0 lg:border-r lg:px-3.5 lg:py-5">
        <div className="flex items-center gap-2.5 lg:mb-6 lg:px-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/10 text-cyan-300 shadow-[0_0_20px_rgba(34,211,238,0.12)]">
            <Activity className="h-4 w-4" />
          </div>
          <div>
            <div className="text-sm font-semibold tracking-wide text-slate-100">GPU-Hub</div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
              Telemetry Plane
            </div>
          </div>
        </div>

        <nav className="flex flex-row gap-1 lg:flex-col">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = item.id === currentNav?.id;
            const badge = item.badge?.(ctx);
            return (
              <button
                key={item.id}
                onClick={() => setActiveRoute(item.id)}
                className={`group flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? "bg-cyan-500/12 text-cyan-200 ring-1 ring-inset ring-cyan-400/25"
                    : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 ${active ? "text-cyan-300" : "text-slate-500 group-hover:text-slate-300"}`} />
                  <span>{item.label}</span>
                </span>
                {badge !== null && badge !== undefined && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      active ? "bg-cyan-400/20 text-cyan-200" : "bg-slate-800 text-slate-400"
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom runtime summary (desktop) */}
        <div className="mt-auto hidden space-y-2 border-t border-slate-800/70 pt-4 text-[11px] lg:block">
          <div className="flex items-center justify-between px-2 text-slate-400">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-slate-500" />
              认证模式
            </span>
            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[10px] text-slate-300">
              {authStrategy}
            </span>
          </div>
          {user && (
            <div className="flex items-center justify-between px-2 text-slate-400">
              <span className="flex items-center gap-1.5 truncate">
                <User className="h-3.5 w-3.5 text-slate-500" />
                <span className="truncate">{user.name}</span>
              </span>
              <span className="font-mono text-[10px] uppercase text-cyan-400/80">{user.role}</span>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#080C12]/85 px-5 py-3 backdrop-blur-md">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold text-slate-100">{currentNav?.label ?? "GPU-Hub"}</h1>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 font-mono text-[11px] ${
                sseState === "live"
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : sseState === "reconnecting"
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                    : "border-slate-700 bg-slate-800/60 text-slate-400"
              }`}
            >
              <Radio className={`h-3 w-3 ${sseState === "live" ? "animate-pulse" : ""}`} />
              {sseState === "live" ? "LIVE" : sseState === "reconnecting" ? "RECONNECTING" : "CONNECTING"}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            {/* Extension point for future billing/alert topbar widgets */}
            <PluginSlot name="topbar-widgets" ctx={ctx} props={{}} />

            {snapshot?.ts && (
              <span className="hidden font-mono text-[11px] tabular-nums text-slate-500 sm:inline">
                同步 {new Date(snapshot.ts).toLocaleTimeString("zh-CN", { hour12: false })}
              </span>
            )}
            <button
              onClick={refreshSnapshot}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-slate-600 hover:text-white disabled:opacity-50"
              title="手动刷新快照"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">刷新</span>
            </button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1680px] flex-1 p-4 sm:p-5">
          {authError && (
            <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
              接口访问受限或服务不可达：{authError}
            </div>
          )}
          {currentNav?.renderPage(ctx)}
        </main>
      </div>
    </div>
  );
};
