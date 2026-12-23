<p align="center">
  <img src="assets/logo.svg" width="68" height="68" alt="AgyLoom logo" />
</p>

<h1 align="center">AgyLoom</h1>

<p align="center">
  <strong>把 Antigravity 折叠杂乱的思考记录，整理为克制、清晰的层级时间线。</strong><br />
  零依赖 · 不改 <code>app.asar</code> · 零 Token 开销 · 一键切回官方原生界面。
</p>

<p align="center">
  <a href="https://github.com/Sennlyn/agy-loom/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Sennlyn/agy-loom?include_prereleases&color=2b5fb8" /></a>
  <a href="https://github.com/Sennlyn/agy-loom/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/Sennlyn/agy-loom/ci.yml?branch=main&label=CI" /></a>
  <a href="https://github.com/Sennlyn/agy-loom/stargazers"><img alt="Stars" src="https://img.shields.io/github/stars/Sennlyn/agy-loom?style=flat&color=59489e" /></a>
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/deps-0-1b7449" />
  <img alt="Node 22+" src="https://img.shields.io/badge/node-%3E%3D22.0.0-475569" />
  <img alt="app.asar untouched" src="https://img.shields.io/badge/app.asar-untouched-475569" />
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-64748b" /></a>
</p>

<p align="center">
  <a href="README.md">English</a> · <strong>简体中文</strong>
</p>

<p align="center">
  <img src="assets/comparison-light.png" width="100%" alt="Antigravity 官方原生界面与 AgyLoom v0.3.10 增强视图对比（浅色主题）" />
</p>

---

## 原版 vs AgyLoom 对比

Antigravity 默认对话流会把推理与工具调用折叠在多层开关中，MCP 的 `Tool arguments` 原始 JSON 直接混入正文之前，步骤清单卡片也带有较重的发光边框。**AgyLoom** 通过本地 Chrome DevTools Protocol (CDP) 在运行时注入，不修改任何客户端文件。

| 体验维度 | 官方原生界面 | AgyLoom `v0.3.10` |
| --- | --- | --- |
| **顶部摘要栏** | 单行 `Worked for X` | 单行加长工具图标胶囊（`+N` + 最多 10 个图标）、工具总数、总耗时与 `[≡]` 仅看工具筛选 |
| **步骤清单** | 混在对话流中、带发光边框 | 顶部常驻可折叠 `Plan · X/Y` 卡片，浅/深色均为哑光中性底色 |
| **思考链与工具树** | 多层折叠开关，工具行杂乱 | `1px` 哑光导轨线，每行严格只显示 1 个工具，附带等宽耗时 / 退出码 / 行数增减，行内标注 `Skill · name` 与 `MCP` |
| **长思考内容** | 展开过长占满屏幕或全程隐藏 | 超过 500 字符自动收拢为独立滚动视口，流式输出自动跟随底部，手动上滑立即暂停 |
| **工具参数详情** | 原始 JSON 默认平铺 | 点击按需渲染（零常驻开销），内置 JSON 语法高亮与一键 `Copy` |
| **正文与问答卡片** | 原生渲染 | 1:1 保留官方原生正文（Markdown 表格、代码块完全一致）与已回答的 `ask_question` 卡片 |
| **控制与还原** | 改配置或重启 | 原生右侧边栏控制面板（`控制` / `洞察` / `模块`），随时一键切回官方原生界面 |

---

## 界面预览

### 深色主题 · 独立滚动思考视口、问答卡片与 JSON 详情卡

全局采用 **Editorial Graphite** 哑光视觉体系（浅色 `#ffffff` / `#f6f6f3`，深色 `#131416` / `#1a1c20`），对比度满足 WCAG AA。长思考块独立滚动，已确认的 `ask_question` 卡片按时间顺序保留在上下文之间，MCP 参数卡片支持深色语法高亮与复制。

<p align="center">
  <img src="assets/showcase-dark.png" width="100%" alt="深色主题下 Antigravity 官方原生界面与 AgyLoom v0.3.10 对比，展示独立滚动思考区、官方问答卡片与深色 JSON 语法高亮" />
</p>

### 右侧边栏控制中心（`Sidecar`）

在 Antigravity 右侧边栏打开 **AgyLoom**（`+` → `Plugins` → `AgyLoom`），可实时切换**增强 / 原生**模式、调整偏好开关、执行快捷操作、查看当前对话的 **Skill / MCP** 调用统计，并支持基于 `SHA-256` 校验的 GitHub Releases 热更新。

<p align="center">
  <img src="assets/panel-showcase.png" width="100%" alt="AgyLoom 右侧边栏控制中心（浅色控制、深色控制与深色洞察视图）" />
</p>

---

## 核心亮点

- **哑光克制的视觉语言** — 去掉渐变发光边框、彩色叠加头像圈与多余胶囊标签，使用纸感/石墨底色、`1px` 细线导轨与等宽数字信息层级。
- **轻量化零卡顿** — 采用严格白名单隐藏策略与单帧 `requestAnimationFrame` 合批更新，移除缓冲式打字机队列，超长多轮思考链也能保持流畅点击。
- **智能滚动跟随** — 长思考视口在输出期间自动滚动到最新一行；一旦检测到滚轮上滑或拖动滚动条即刻让位给用户，回到底部后恢复跟随。
- **原生正文零差异** — 最终回复正文（含复杂表格、链接、行内代码）与已回答的 `ask_question` 卡片直接复用官方 DOM，不做简化重写。
- **Skill / MCP 实时洞察** — 在工具行内标注 `Skill` 与 `MCP` 来源，并在侧边栏 **洞察** 页汇总当前对话的全部调用清单与 CDP 连接状态。
- **内置安全热更新** — 支持一键检测 GitHub Releases、校验 `SHA-256` 哈希并原地热替换插件文件。

---

## 快速安装

### 环境要求
- **Node.js `>= 22.0.0`**（仅使用内置 `fetch` 与 `WebSocket`，无需 `npm install`）
- 已开启本地 CDP 调试的 **Antigravity** 桌面端（存在 `DevToolsActivePort` —— 标准版默认开启，或启动时传入 `--remote-debugging-port=0`）

### 方式一：从 Release 安装（推荐）

前往 [Releases](https://github.com/Sennlyn/agy-loom/releases) 下载 `agy-loom-v0.3.10.tar.gz`（或 `.zip`），解压后执行：

```bash
tar -xzf agy-loom-v0.3.10.tar.gz
cd agy-loom
./install-plugin.sh
```

### 方式二：从源码安装

```bash
git clone https://github.com/Sennlyn/agy-loom.git
cd agy-loom
./install-plugin.sh
```

安装脚本会将插件部署到 `~/.gemini/config/plugins/agy-loom/`，Antigravity 会自动发现：
1. 在右侧边栏打开 **AgyLoom**（`+` → **Plugins** → **AgyLoom**）。
2. 随时在 **AgyLoom 增强** 与 **官方原生** 之间切换。

### 卸载

```bash
./install-plugin.sh --uninstall
```

### 本地开发与调试

修改代码后执行 `./install-plugin.sh` 即可同步；也可以不安装插件直接启动独立热更新守护进程：

```bash
./agy-loom.sh start   # 启动后台热更新守护进程
./agy-loom.sh status  # 查看运行状态
./agy-loom.sh clean   # 清理已注入的 UI
```

---

## 工作原理

```text
Antigravity IDE（本地 CDP）
 ├── MCP Host (mcp_config.json -> mcp-entry.mjs, 0 tools)
 │    └── 托管 injector.mjs（CDP 监听 · 热更新 · 断线自愈）
 │         └── 向主工作台与 Swarm 框架注入 agy-loom.css + agy-loom.js
 └── 右侧边栏 Sidecar (sidecars/panel/sidecar.json -> main.mjs)
      └── 读写 runtime-state.json 并通过 CDP 实时推送配置变更
```

- **不改 `app.asar`** — 客户端升级安全，不破坏 macOS / Windows 代码签名。
- **零第三方依赖** — 全部为原生 Node.js 脚本，源码可直接审计。
- **零上下文 Token 开销** — `mcp-entry.mjs` 的 `tools/list` 固定返回 `[]`。
- **仅连接本地回环** — 只通过 `DevToolsActivePort` 访问 `127.0.0.1`。

---

## 常见问题

**会修改 Antigravity 客户端或破坏签名吗？**
不会。所有增强均通过本地 CDP 运行时注入，禁用或卸载插件后立即恢复原生界面。

**会消耗额外的模型 Token 吗？**
不会。托管进程注册的工具数量为 0，不会向模型上下文写入任何内容。

**为什么“匀速流式吐字”开关是灰色的？**
`v0.3.0` 起已彻底移除缓冲式打字机引擎，以换取超长思考链下的零卡顿体验。目前侧边栏保留置灰状态并标注“正在适配”，文本直接按原生速度输出。

**如何快速只看工具调用？**
点击顶部状态栏右侧的 `[≡]` 筛选图标，或在侧边栏点击“仅看工具”。

**会上传对话数据吗？**
不会。仅在你主动点击“检测更新”或开启“自动检查更新”时，才会访问 GitHub Releases（`api.github.com` / `github.com`）校验版本号与下载包体。

---

## 目录结构

```text
agy-loom/
├── .github/                 # CI、自动打包发布工作流与 Issue/PR 模板
├── assets/                  # Logo 与 README 对比展示图
├── sidecars/panel/          # 右侧边栏控制面板（SidecarApp）
│   ├── sidecar.json
│   ├── main.mjs
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── plugin.json              # Antigravity 插件清单
├── mcp_config.json          # 零工具 MCP 托管入口
├── mcp-entry.mjs            # injector.mjs 生命周期守护入口
├── injector.mjs             # CDP 多目标注入与热更新服务
├── agy-loom.js              # Fiber 解析、层级树渲染与计划/问答管理
├── agy-loom.css             # Editorial Graphite 明暗主题样式
├── install-plugin.sh        # 插件安装与卸载脚本
├── agy-loom.sh              # 独立守护进程辅助脚本
├── CHANGELOG.md
└── CONTRIBUTING.md
```

---

## 参与贡献与支持

如果 AgyLoom 改善了你的 Antigravity 使用体验，欢迎点一个 **Star** 让更多开发者看到它。也欢迎通过 Issue 或 PR 反馈问题与建议，详见 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [CHANGELOG.md](CHANGELOG.md)。

## 许可证

[MIT](LICENSE)
