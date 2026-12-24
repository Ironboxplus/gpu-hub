# GPU-Hub — 插件化 GPU 资源看板与算力控制平台

独立于已归档的 `grab/`，面向长期演进的插件化 GPU 资源管理平台。

## 架构概览

平台采用 **薄内核 + 四类插件** 设计：

- **Core Kernel**（`server/core/`）：`PluginHost`（生命周期 + 故障隔离）、`EventBus`、`SshRunner`（跨平台 Windows Git SSH / Linux SSH 长连接池 + 指数退避重连）、`TelemetryStore`（2s 内存环形缓冲 + Node 24 内置 `node:sqlite` 1 分钟降采样归档与事件日志）。
- **Auth 插件**（`server/plugins/auth/`）：
  - `none`：本地开发免登录模式
  - `forward-auth`：内网 OAuth 反代透传头鉴权（Nginx `auth_request` / OAuth2 Proxy / Authelia / Authentik）
  - `oidc`：预留原生 OIDC 校验钩子
- **Provider 插件**（`server/plugins/providers/`）：
  - `static-ssh`：一期主力，读取 `config.json` 中局域网 / ET 内网主机列表，支持热重载与 WebUI 在线增删
  - `mock`：模拟多卡节点（默认关闭，离线演示/调试用）
  - 后续即插即用：`autodl`、`scnet`、`mornai`（基于 Capability 能力声明适配差异）
- **Collector 插件**（`server/plugins/collectors/`）：
  - `nvidia-smi`：SSH 长连接 `nvidia-smi -lms` + 10s 计算进程轮询 + 空闲计时 + NVML 异常识别
  - `linux-cpu`：容器 cgroup v1/v2 配额感知与裸机 `/proc`
  - `win-cpu`：Windows PowerShell CIM（适用于 Windows GPU 工作站）
- **按需采集（On-Demand Monitoring，默认开启）**：
  - `monitoring.mode = "on-demand"` 时，无人打开页面默认不建立任何 SSH 长连接、不跑 `nvidia-smi` 轮询；
  - 首个前端页面连上 `/api/stream` 立即唤醒所有采集器；最后一个访客离开并经过 `standbyGraceMs`（默认 15s）后自动释放所有采集进程进入待机节能态。
- **Feature Module 插件**（`server/plugins/modules/` + `web/src/plugins/`）：
  - `monitor`：一期核心 GPU/CPU 实时看板、卡片/表格双视图、Sparkline 与多时间窗历史折线、进程监控
  - `health`：只读硬件体检（NVML / Row Remapper / Page Retirement / ECC / PCIe 链路 / 降频），通过 UI Slot (`node-card-badges`、`node-detail-tabs`) 零侵入注入看板
  - `nodes-admin`：插件运行矩阵与局域网节点配置管理

## 本地开发与构建

```bash
cd gpu-hub
# 1. 安装前端依赖（后端零第三方依赖，需 Node >= 22.13 / 推荐 Node 24）
npm --prefix web install

# 2. 运行后端单元测试
npm test

# 3. 开发模式（分别启动后端与 Vite 前端）
npm run dev:server
npm run dev:web

# 4. 生产构建（产物输出到 web/dist/，可直接由后端托管或部署到 bwh Nginx）
npm run build
npm start
```

首次启动会自动从 `config.example.json` 复制生成 `config.json`（已 gitignore）。如需离线无 SSH 预览看板界面，可将 `config.json` 中 `plugins.providers.mock.enabled` 设为 `true`。

## 部署到内网节点（或配合边缘反向代理 + OAuth）

1. **由 GitHub Actions CI 构建发布包**（本机零编译，复用 npm / Vite / `tsc` 全缓存）：从 Actions Artifact 或 `latest-build` Release 下载 `gpu-hub-<sha>.tar.gz` 并核对 `SHA256SUMS`。
2. **启用内网 OAuth 鉴权**（可选，默认 `none` 供内网/Mesh 直连）：在后端 `config.json` 中切换：
   ```json
   "auth": {
     "strategy": "forward-auth",
     "forwardAuth": {
       "userHeader": "x-auth-request-user",
       "emailHeader": "x-auth-request-email",
       "groupsHeader": "x-auth-request-groups",
       "adminGroups": ["admin", "gpu-admin"]
     }
   }
   ```
3. **运行与反代**：
   - 将发布包解压至 `/opt/gpu-hub`，参考 `deploy/gpu-hub.service` 启动 systemd 服务；
   - 如需公网/SSO 访问，可配合 Traefik ForwardAuth（Authelia / OAuth2 Proxy）或参考 `deploy/nginx-bwh.conf`（`/api/stream` 已配置 `proxy_buffering off` 与 `X-Accel-Buffering: no`）。
