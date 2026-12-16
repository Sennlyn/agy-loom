<p align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="AgyLoom logo" />
</p>

<h1 align="center">AgyLoom</h1>

<p align="center">
  轻量级、零依赖的 <strong>Antigravity</strong> UI 增强插件：无需修改 <code>app.asar</code>，将思考链、工具调用、Skill/MCP 洞察与自适应平滑流式输出重构为清晰的层级视图，并提供原生右侧边栏控制面板与一键切回官方 UI 能力。
</p>

<p align="center">
  <a href="https://github.com/Sennlyn/agy-loom/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Sennlyn/agy-loom?include_prereleases&color=0ea5e9" /></a>
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0%20(Node%20built--ins)-6366f1" />
  <img alt="Node 22+" src="https://img.shields.io/badge/node-%3E%3D22.0.0-22c55e" />
  <img alt="Zero ASAR Modification" src="https://img.shields.io/badge/app.asar-untouched-a855f7" />
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-64748b" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

---

## 为什么选择 AgyLoom？

Antigravity 默认对话时间线会将交错的推理与工具调用折叠在多层开关中。**AgyLoom** 完全通过本地 **Chrome DevTools Protocol (CDP)** 运行时注入，不修改 `app.asar`，也不会破坏客户端签名：

- **零 `app.asar` 改动** — 客户端更新安全，不破坏 macOS / Windows 代码签名。
- **零第三方 npm 依赖** — 仅使用 Node.js `>=22` 原生内置的 `fetch` 与 `WebSocket`。
- **零上下文 Token 开销** — 通过零工具 MCP stdio 进程托管（`tools/list` 返回 `[]`）。
- **即时还原** — 可随时在右侧边栏面板一键切换回官方原生 UI，或直接禁用插件。

---

## 核心特性

- **双行吸顶状态栏**：
  - 分类图标堆叠摘要 + 总工具调用次数与耗时 + `[≡]` 仅看工具筛选 + `Skill` / `MCP` 快捷跳转徽章。
  - 实时任务状态横幅（执行中呈现原生流光动效 `正在执行你的任务`，结束后转为 `已完成`）。
- **清晰的多层级垂直引导线**：
  - 一级渐变主线串联并行思考与工具阶段。
  - 二级引导线结构化渲染思考正文（标题、列表、行内代码）及实时计时（`正在思考 · 主题 · X 秒`）。
  - 超过 500 字符的长思考块自动折叠为独立滚动视口（约 5 行高度），并保持垂直引导线静止对齐。
  - 2.5 级缩进子线隔离当前思考阶段派发的工具调用（退出码、耗时、增删行数、可展开命令/MCP/文件卡片）。
- **按长度自适应的平滑流式输出**：
  - 基于 `requestAnimationFrame` 按文本长度动态控速（100–2400+ 字符约 `1.3s – 3.5s`），并平滑跟随滚动而不抢占手动回看。
- **右侧边栏控制中心（`Sidecar`）**：
  - 直接从 Antigravity 右侧边栏（`+` → `Plugins` → `AgyLoom`）打开。
  - 支持 **AgyLoom 增强视图** 与 **官方原生视图** 实时切换、分项功能开关、Skill/MCP 统计洞察、顶栏版本号徽章及内置 GitHub Releases 检测更新 / 自动更新（支持 `SHA-256` 校验与本地热替换），以及可扩展模块插槽。

---

## 架构概览

```
Antigravity IDE (--remote-debugging-port)
 ├── MCP Host (mcp_config.json -> mcp-entry.mjs, 0 tools)
 │    └── 托管 injector.mjs（CDP 监听 + 热更新 + 断线自愈）
 │         └── 向主工作台与 Swarm 框架注入 agy-loom.css + agy-loom.js
 └── 右侧边栏 Sidecar (sidecars/panel/sidecar.json -> main.mjs)
      └── 读写 runtime-state.json 并通过 CDP 实时推送开关状态
```

---

## 安装与使用

### 环境要求
- **Node.js `>= 22.0.0`**（依赖原生全局 `WebSocket` 与 `fetch`）
- 已开启本地 CDP 调试的 **Antigravity**（存在 `DevToolsActivePort` —— 标准桌面端默认开启，或通过 `--remote-debugging-port=0` 启动）。

### 方式一：从 Release 压缩包安装

1. 前往 [Releases](https://github.com/Sennlyn/agy-loom/releases) 下载 `agy-loom-v0.2.10-a.tar.gz`（或 `.zip`）。
2. 解压并运行安装脚本：

```bash
tar -xzf agy-loom-v0.2.10-a.tar.gz
cd agy-loom
./install-plugin.sh
```

### 方式二：从源码安装

```bash
git clone https://github.com/Sennlyn/agy-loom.git
cd agy-loom
./install-plugin.sh
```

脚本会将插件安装至 `~/.gemini/config/plugins/agy-loom/`，Antigravity 会自动发现并加载：
1. 在右侧边栏打开 **AgyLoom**（`+` → **Plugins** → **AgyLoom**）即可切换视图模式或调整参数。
2. 也可在 Antigravity Customizations 的 **Plugins** 中随时启用或禁用插件。

### 卸载

```bash
./install-plugin.sh --uninstall
```

### 本地开发与热更新

在仓库中修改 `agy-loom.js`、`agy-loom.css` 或 `sidecars/panel/*` 后，重新同步至插件目录：

```bash
./install-plugin.sh
```

或在不安装插件的情况下直接运行独立 CDP 热更新守护进程：

```bash
./agy-loom.sh start   # 启动后台热更新守护进程
./agy-loom.sh status  # 查看运行状态
./agy-loom.sh clean   # 清理已注入的 UI
```

---

## 目录结构

```
agy-loom/
├── .github/                 # CI、自动打包发布工作流与 Issue/PR 模板
├── plugin.json              # Antigravity 插件清单
├── mcp_config.json          # 零工具 MCP 托管入口配置
├── mcp-entry.mjs            # injector.mjs 生命周期守护入口
├── injector.mjs             # CDP 多目标注入与热更新服务
├── agy-loom.js              # Fiber 解析、层级树渲染与流式输出引擎
├── agy-loom.css             # 自适应明暗主题样式与垂直引导线
├── install-plugin.sh        # 插件安装与卸载脚本（~/.gemini/config/plugins/agy-loom）
├── agy-loom.sh              # 独立守护进程辅助脚本
├── CHANGELOG.md             # 版本变更记录
├── CONTRIBUTING.md          # 贡献指南
├── assets/
│   └── logo.svg
└── sidecars/panel/          # 右侧边栏控制面板（SidecarApp）
    ├── sidecar.json
    ├── main.mjs
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## 许可证

[MIT](LICENSE)
