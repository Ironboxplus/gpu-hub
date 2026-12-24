export function formatMiB(mib: number, decimals = 1): string {
  if (!Number.isFinite(mib)) return "0";
  const gib = mib / 1024;
  return gib >= 100 ? gib.toFixed(0) : gib.toFixed(decimals);
}

export function formatBytesGiB(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0";
  const gib = bytes / 2 ** 30;
  return gib >= 100 ? gib.toFixed(0) : gib.toFixed(1);
}

export function formatDuration(ms: number): string {
  if (ms < 0) return "0s";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  const remMin = min % 60;
  if (hr < 24) return remMin ? `${hr}h ${remMin}m` : `${hr}h`;
  const days = Math.floor(hr / 24);
  return `${days}d ${hr % 24}h`;
}

export function formatTime(ts: number): string {
  if (!ts) return "-";
  return new Date(ts).toLocaleTimeString("zh-CN", { hour12: false });
}

export function utilTone(pct: number): "high" | "mid" | "low" {
  if (pct >= 75) return "high";
  if (pct >= 25) return "mid";
  return "low";
}

export function tempClass(tempC: number | null): string {
  if (tempC === null) return "text-slate-500";
  if (tempC >= 82) return "text-rose-400 font-semibold";
  if (tempC >= 70) return "text-amber-300";
  return "text-emerald-300";
}

export function isNodeStale(updatedAt: number, now: number, staleMs = 12000): boolean {
  return updatedAt > 0 && now - updatedAt > staleMs;
}
