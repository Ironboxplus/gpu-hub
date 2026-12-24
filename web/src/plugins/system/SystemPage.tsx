import React, { useEffect, useState } from "react";
import { Blocks, Plus, RefreshCw, Server, Trash2 } from "lucide-react";
import { api } from "../../lib/api";
import type { AppRuntimeContext } from "../../lib/plugin-registry";
import type { FutureProviderBlueprint, PluginEntry, StaticHostConfig } from "../../types";

const EMPTY_FORM: Partial<StaticHostConfig> = {
  id: "",
  name: "",
  group: "局域网 / ET",
  alias: "",
  host: "",
  port: 22,
  user: "root",
  jumpHost: "",
  os: "linux",
  accelerator: "nvidia",
  gpuFilter: "",
  tags: [],
  note: "",
  enabled: true,
};

function statusBadge(status: string) {
  const cls =
    status === "running"
      ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
      : status === "degraded"
        ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
        : status === "error"
          ? "border-rose-500/35 bg-rose-500/10 text-rose-300"
          : "border-slate-700 bg-slate-800/70 text-slate-400";
  return <span className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${cls}`}>{status}</span>;
}

const PluginGroupCard: React.FC<{ title: string; items: PluginEntry[] }> = ({ title, items }) => (
  <div className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-4">
    <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">{title}</h3>
    <div className="space-y-2.5">
      {items.map((p) => (
        <div key={p.id} className="rounded-lg border border-slate-800/70 bg-[#0A1019] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-100">{p.name}</span>
              <span className="font-mono text-[10px] text-slate-500">{p.id}@{p.version}</span>
            </div>
            {statusBadge(p.status)}
          </div>
          <p className="mt-1 text-[11px] text-slate-400">{p.description}</p>
          {p.error && <p className="mt-1 font-mono text-[11px] text-rose-300">{p.error}</p>}
          {p.kind === "provider" && (
            <div className="mt-2 flex flex-wrap gap-1">
              {Object.entries(p.capabilities)
                .filter(([, v]) => v)
                .map(([k]) => (
                  <span
                    key={k}
                    className="rounded bg-cyan-500/10 px-1.5 py-0.5 font-mono text-[10px] text-cyan-300/90"
                  >
                    {k}
                  </span>
                ))}
            </div>
          )}
        </div>
      ))}
    </div>
  </div>
);

export const SystemPage: React.FC<{ ctx: AppRuntimeContext }> = ({ ctx }) => {
  const [hosts, setHosts] = useState<StaticHostConfig[]>([]);
  const [futureProviders, setFutureProviders] = useState<FutureProviderBlueprint[]>([]);
  const [form, setForm] = useState<Partial<StaticHostConfig>>(EMPTY_FORM);
  const [tagsInput, setTagsInput] = useState("");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadHosts = async () => {
    try {
      const res = await api.getStaticHosts();
      setHosts(res.hosts);
      setFutureProviders(res.futureProviders);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    }
  };

  useEffect(() => {
    loadHosts();
  }, []);

  const isAdmin = ctx.user?.role === "admin";

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    setMsg(null);
    try {
      await api.saveStaticHost({
        ...form,
        tags: tagsInput
          .split(/[,，]/)
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setForm(EMPTY_FORM);
      setTagsInput("");
      setMsg("节点已保存并热重载 static-ssh 插件。");
      await loadHosts();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (h: StaticHostConfig) => {
    setForm(h);
    setTagsInput(h.tags.join(", "));
    setMsg(null);
    setErr(null);
  };

  const handleDelete = async (id: string) => {
    setErr(null);
    try {
      await api.deleteStaticHost(id);
      setMsg(`已移除节点 ${id}`);
      await loadHosts();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  };

  const handleReload = async () => {
    try {
      await api.reloadProvider("static-ssh");
      setMsg("已重新加载 static-ssh 节点列表。");
      await ctx.refreshSnapshot();
    } catch (error) {
      setErr(error instanceof Error ? error.message : String(error));
    }
  };

  return (
    <div className="space-y-6">
      {/* LAN / ET Static SSH Hosts Manager */}
      <section className="rounded-xl border border-slate-800/90 bg-[#0E1521]/90 p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-100">
              <Server className="h-4 w-4 text-cyan-400" />
              局域网 / ET 节点配置（static-ssh 插件）
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              修改后直接持久化到 <code className="text-cyan-300">config.json</code> 并热重载 SSH 采集连接，无需重启服务。
            </p>
          </div>
          {isAdmin && (
            <button
              onClick={handleReload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-cyan-500/40 hover:text-cyan-200"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              热重载
            </button>
          )}
        </div>

        {msg && <div className="mb-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">{msg}</div>}
        {err && <div className="mb-3 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">{err}</div>}

        <div className="grid grid-cols-1 gap-5 xl:grid-cols-5">
          {/* Host List */}
          <div className="overflow-x-auto rounded-lg border border-slate-800/80 xl:col-span-3">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#0A1019] font-mono text-[11px] text-slate-500">
                  <th className="px-3 py-2.5">名称 / ID</th>
                  <th className="px-3 py-2.5">SSH 目标</th>
                  <th className="px-3 py-2.5">系统 / 加速器</th>
                  <th className="px-3 py-2.5">状态</th>
                  {isAdmin && <th className="px-3 py-2.5 text-right">操作</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {hosts.map((h) => (
                  <tr key={h.id} className="hover:bg-slate-800/30">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-200">{h.name}</div>
                      <div className="font-mono text-[10px] text-slate-500">{h.id} · {h.group}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-300">
                      {h.alias || `${h.user}@${h.host}:${h.port}`}
                      {h.jumpHost && <div className="text-[10px] text-slate-500">via {h.jumpHost}</div>}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-400">
                      {h.os} / {h.accelerator}
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                          h.enabled ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-800 text-slate-500"
                        }`}
                      >
                        {h.enabled ? "ENABLED" : "DISABLED"}
                      </span>
                    </td>
                    {isAdmin && (
                      <td className="px-3 py-2.5 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            onClick={() => handleEdit(h)}
                            className="rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-cyan-500/40"
                          >
                            编辑
                          </button>
                          <button
                            onClick={() => handleDelete(h.id)}
                            className="rounded border border-slate-800 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-300"
                            title="删除节点"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Add/Edit Form */}
          {isAdmin && (
            <form onSubmit={handleSave} className="space-y-3 rounded-lg border border-slate-800/80 bg-[#0A1019] p-4 xl:col-span-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
                  <Plus className="h-3.5 w-3.5 text-cyan-400" />
                  新增 / 更新局域网节点
                </span>
                {form.id && (
                  <button
                    type="button"
                    onClick={() => { setForm(EMPTY_FORM); setTagsInput(""); }}
                    className="text-[11px] text-slate-500 hover:text-slate-300"
                  >
                    清空表单
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">节点 ID *</span>
                  <input
                    required
                    value={form.id ?? ""}
                    onChange={(e) => setForm({ ...form, id: e.target.value })}
                    placeholder="lan-4090"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-cyan-500/50"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">显示名称</span>
                  <input
                    value={form.name ?? ""}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder=".111 4090机"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none focus:border-cyan-500/50"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">SSH Config Alias（优先）</span>
                  <input
                    value={form.alias ?? ""}
                    onChange={(e) => setForm({ ...form, alias: e.target.value })}
                    placeholder="gpu-node-01"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-cyan-500/50"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">或直连 Host</span>
                  <input
                    value={form.host ?? ""}
                    onChange={(e) => setForm({ ...form, host: e.target.value })}
                    placeholder="10.0.0.50"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none focus:border-cyan-500/50"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">操作系统</span>
                  <select
                    value={form.os ?? "linux"}
                    onChange={(e) => setForm({ ...form, os: e.target.value as "linux" | "windows" })}
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    <option value="linux">Linux</option>
                    <option value="windows">Windows</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">加速卡类型</span>
                  <select
                    value={form.accelerator ?? "nvidia"}
                    onChange={(e) =>
                      setForm({ ...form, accelerator: e.target.value as StaticHostConfig["accelerator"] })
                    }
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  >
                    <option value="nvidia">NVIDIA (nvidia-smi)</option>
                    <option value="none">无卡 (仅 CPU/内存)</option>
                    <option value="dcu">Hygon DCU (预留)</option>
                    <option value="rocm">AMD ROCm (预留)</option>
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">跳板机 (-J 可选)</span>
                  <input
                    value={form.jumpHost ?? ""}
                    onChange={(e) => setForm({ ...form, jumpHost: e.target.value })}
                    placeholder="bastion-host"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 font-mono text-xs text-slate-200 outline-none"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] text-slate-400">标签（逗号分隔）</span>
                  <input
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="ET, 4090"
                    className="w-full rounded-md border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 outline-none"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-300">
                  <input
                    type="checkbox"
                    checked={form.enabled !== false}
                    onChange={(e) => setForm({ ...form, enabled: e.target.checked })}
                    className="rounded border-slate-700 bg-slate-900 text-cyan-400"
                  />
                  立即启用采集
                </label>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-cyan-500/20 px-4 py-1.5 text-xs font-medium text-cyan-200 ring-1 ring-inset ring-cyan-400/30 transition hover:bg-cyan-500/30 disabled:opacity-50"
                >
                  {saving ? "保存中…" : "保存并热重载"}
                </button>
              </div>
            </form>
          )}
        </div>
      </section>

      {/* Active Plugins Matrix */}
      <section>
        <h2 className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-100">
          <Blocks className="h-4 w-4 text-cyan-400" />
          已加载插件运行矩阵（故障隔离架构）
        </h2>
        {ctx.plugins ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <PluginGroupCard title="Providers · 算力发现插件" items={ctx.plugins.providers} />
            <PluginGroupCard title="Collectors · 指标采集探针" items={ctx.plugins.collectors} />
            <PluginGroupCard title="Modules · 业务功能模块" items={ctx.plugins.modules} />
            <PluginGroupCard title="Auth · 认证与内网 OAuth 策略" items={ctx.plugins.auth} />
          </div>
        ) : (
          <div className="text-xs text-slate-500">正在读取插件状态…</div>
        )}
      </section>

      {/* Planned Extensibility Roadmap */}
      {futureProviders.length > 0 && (
        <section className="rounded-xl border border-dashed border-slate-800 bg-[#0B111B]/80 p-4">
          <h3 className="mb-2 text-xs font-semibold text-slate-300">预留多云 Provider 扩展蓝图（Phase 2+ 即插即用）</h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {futureProviders.map((fp) => (
              <div key={fp.id} className="rounded-lg border border-slate-800/70 bg-[#0A1019] p-3">
                <div className="text-xs font-medium text-slate-200">{fp.name}</div>
                <p className="mt-1 text-[11px] text-slate-400">{fp.description}</p>
                <div className="mt-2 flex flex-wrap gap-1">
                  {Object.keys(fp.plannedCapabilities).map((c) => (
                    <span key={c} className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                      {c}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
