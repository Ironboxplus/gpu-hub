// Mock provider for offline UI development, visual QA, and plugin isolation testing.
// Disabled by default in config.example.json.
export function createMockProvider() {
  let timer = null;
  const ids = ["mock-4090x2", "mock-v100", "mock-win99"];
  let tick = 0;

  return {
    id: "mock",
    name: "Mock Simulator",
    version: "0.1.0",
    description: "模拟多卡 Linux / Windows 节点与实时遥测波动（仅用于离线演示与前端联调）。",
    capabilities: {
      listInstances: true,
      telemetryGpu: true,
      telemetryCpu: true,
      healthCheck: false,
    },
    start(ctx) {
      const intervalMs = ctx.getPluginConfig()?.intervalMs ?? 2000;
      const defs = [
        {
          id: "mock-4090x2",
          name: "Node-01 · 2×4090 + 2×5090 (Mock)",
          group: "模拟演示",
          region: "Mesh",
          os: "linux",
          accelerator: "nvidia",
          ssh: null,
          tags: ["Mock", "Ada", "Blackwell"],
        },
        {
          id: "mock-v100",
          name: "Node-02 · 8×3090 NVLink (Mock)",
          group: "模拟演示",
          region: "Mesh",
          os: "linux",
          accelerator: "nvidia",
          ssh: null,
          tags: ["Mock", "NVLink", "3090"],
        },
        {
          id: "mock-win99",
          name: "Node-03 · Win11 Workstation (Mock)",
          group: "模拟演示",
          region: "LAN",
          os: "windows",
          accelerator: "nvidia",
          ssh: null,
          tags: ["Mock", "Windows"],
        },
      ];

      for (const d of defs) {
        ctx.upsertNode({ ...d, provider: "mock", status: "running", capabilities: this.capabilities });
        ctx.store.setChannelStatus(d.id, "gpu", { state: "connected", error: "", at: Date.now() });
        ctx.store.setChannelStatus(d.id, "cpu", { state: "connected", error: "", at: Date.now() });
      }

      const emit = () => {
        tick += 1;
        const wave = (phase, base, amp) =>
          Math.max(0, Math.min(100, Math.round(base + Math.sin((tick + phase) * 0.35) * amp)));

        ctx.store.updateProcesses("mock-4090x2", [
          { gpuUuid: "GPU-MOCK-4090-0", pid: 41820, name: "python3", usedMiB: 19840 },
          { gpuUuid: "GPU-MOCK-4090-1", pid: 41821, name: "vllm.worker", usedMiB: 21504 },
        ]);
        ctx.store.updateGpus("mock-4090x2", [
          {
            index: 0,
            uuid: "GPU-MOCK-4090-0",
            name: "RTX 4090",
            util: wave(0, 86, 11),
            memUsedMiB: 20120,
            memTotalMiB: 24564,
            powerW: 365 + (tick % 18),
            powerLimitW: 450,
            tempC: 71 + (tick % 4),
            fanPct: 68,
            clockGrMHz: 2640,
          },
          {
            index: 1,
            uuid: "GPU-MOCK-4090-1",
            name: "RTX 4090",
            util: wave(3, 74, 15),
            memUsedMiB: 21800,
            memTotalMiB: 24564,
            powerW: 340 + (tick % 14),
            powerLimitW: 450,
            tempC: 69 + (tick % 3),
            fanPct: 64,
            clockGrMHz: 2610,
          },
        ]);
        ctx.store.updateCpu("mock-4090x2", {
          usedCores: Number((9.2 + Math.sin(tick * 0.25) * 3.1).toFixed(2)),
          cores: 32,
          memUsedBytes: 58 * 2 ** 30,
          memTotalBytes: 128 * 2 ** 30,
          load1: "8.42",
          isContainer: false,
        });

        ctx.store.updateProcesses("mock-v100", []);
        ctx.store.updateGpus("mock-v100", [
          {
            index: 0,
            uuid: "GPU-MOCK-V100-0",
            name: "Tesla V100-SXM2-32GB",
            util: 0,
            memUsedMiB: 4,
            memTotalMiB: 32768,
            powerW: 42,
            powerLimitW: 300,
            tempC: 36,
            fanPct: null,
            clockGrMHz: 135,
          },
          {
            index: 1,
            uuid: "GPU-MOCK-V100-1",
            name: "Tesla V100-SXM2-32GB",
            util: wave(1, 55, 22),
            memUsedMiB: 16200,
            memTotalMiB: 32768,
            powerW: 218,
            powerLimitW: 300,
            tempC: 62,
            fanPct: null,
            clockGrMHz: 1455,
          },
        ]);
        ctx.store.updateCpu("mock-v100", {
          usedCores: 4.5,
          cores: 40,
          memUsedBytes: 34 * 2 ** 30,
          memTotalBytes: 256 * 2 ** 30,
          load1: "3.15",
          isContainer: false,
        });

        ctx.store.updateProcesses("mock-win99", [
          { gpuUuid: "GPU-MOCK-WIN-0", pid: 9412, name: "ollama.exe", usedMiB: 8420 },
        ]);
        ctx.store.updateGpus("mock-win99", [
          {
            index: 0,
            uuid: "GPU-MOCK-WIN-0",
            name: "RTX 4090 D",
            util: wave(5, 34, 18),
            memUsedMiB: 9120,
            memTotalMiB: 24564,
            powerW: 155,
            powerLimitW: 425,
            tempC: 54,
            fanPct: 42,
            clockGrMHz: 2520,
          },
        ]);
        ctx.store.updateCpu("mock-win99", {
          usedCores: 5.4,
          cores: 24,
          memUsedBytes: 28.4 * 2 ** 30,
          memTotalBytes: 64 * 2 ** 30,
          load1: "-",
          isContainer: false,
        });
      };

      emit();
      timer = setInterval(emit, intervalMs);
      timer.unref?.();
    },
    stop(ctx) {
      if (timer) clearInterval(timer);
      timer = null;
      for (const id of ids) ctx.removeNode(id);
    },
  };
}
