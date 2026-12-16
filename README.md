<p align="center">
  <img src="assets/logo.svg" width="72" height="72" alt="AgyLoom logo" />
</p>

<h1 align="center">AgyLoom</h1>

<p align="center">
  A lightweight, zero-dependency <strong>Antigravity</strong> UI plugin that weaves thinking chains, tool calls, Skill/MCP insights, and smooth streaming reveal into a clean hierarchical view — with a native Right Sidebar Control Panel and instant 1-click toggle back to official UI.
</p>

<p align="center">
  <a href="https://github.com/Sennlyn/agy-loom/releases"><img alt="Release" src="https://img.shields.io/github/v/release/Sennlyn/agy-loom?include_prereleases&color=0ea5e9" /></a>
  <img alt="Zero Dependencies" src="https://img.shields.io/badge/dependencies-0%20(Node%20built--ins)-6366f1" />
  <img alt="Node 22+" src="https://img.shields.io/badge/node-%3E%3D22.0.0-22c55e" />
  <img alt="Zero ASAR Modification" src="https://img.shields.io/badge/app.asar-untouched-a855f7" />
  <a href="LICENSE"><img alt="License MIT" src="https://img.shields.io/badge/license-MIT-64748b" /></a>
</p>

<p align="center">
  <strong>English</strong> · <a href="README_zh.md">简体中文</a>
</p>

---

## Why AgyLoom?

Antigravity's default conversation timeline collapses interleaved reasoning and tool executions behind nested toggles. **AgyLoom** injects purely at runtime via local **Chrome DevTools Protocol (CDP)** without modifying `app.asar` or breaking application signatures:

- **Zero `app.asar` patching** — safe across client updates and macOS/Windows code signing.
- **Zero third-party npm dependencies** — built purely on Node.js `>=22` built-in `fetch` and `WebSocket`.
- **Zero context-token overhead** — hosted via a 0-tool MCP stdio supervisor (`tools/list` returns `[]`).
- **Instant revert** — switch back to the official Antigravity UI anytime from the right sidebar panel, or disable the plugin cleanly.

---

## Features

- **Two-Row Sticky Header**:
  - Stacked category icon summary + total tool count & elapsed time + `[≡]` Tools-Only filter + colored icon-only `Skill` / `MCP` quick-jump badges.
  - Live task status banner (`正在执行你的任务` with native-style shimmer sweep while active → `已完成` when done).
- **Clean Multi-Level Vertical Guide Rails**:
  - Level 1 continuous gradient rail links parallel thinking/tool phases.
  - Level 2 rail renders structured thinking prose (`headings`, lists, inline code) with live elapsed timers (`正在思考 · 主题 · X 秒`).
  - Long thinking blocks (`> 500` chars) automatically compact into an independent scrollable viewport (`~5` lines) with stationary vertical guide rails.
  - Level 2.5 indented sub-rail isolates child tool calls dispatched by each thinking phase (`exitCode`, latency, line diffs, expandable command/MCP/file cards).
- **Length-Adaptive Smooth Streaming**:
  - Uniform `requestAnimationFrame` text reveal paced dynamically by character length (`~1.3s – 3.5s` across 100–2400+ chars) plus smooth viewport follow without hijacking manual scroll.
- **Right Sidebar Control Center (`Sidecar`)**:
  - Accessible directly from Antigravity's Right Sidebar (`+` → `Plugins` → `AgyLoom`).
  - Live toggle between **AgyLoom Enhanced** and **Official Native UI**, per-feature toggles, Skill/MCP telemetry insights, header version badge, and built-in GitHub Releases update checker / auto-updater (`SHA-256` verified hot-update), plus modular slots for future extensions.

---

## Architecture

```
Antigravity IDE (--remote-debugging-port)
 ├── MCP Host (mcp_config.json -> mcp-entry.mjs, 0 tools)
 │    └── Supervises injector.mjs (CDP watcher + hot-reload + self-healing)
 │         └── Injects agy-loom.css + agy-loom.js into workbench & Swarm frames
 └── Right Sidebar Sidecar (sidecars/panel/sidecar.json -> main.mjs)
      └── Reads/writes runtime-state.json & pushes live updates over CDP
```

---

## Installation

### Prerequisites
- **Node.js `>= 22.0.0`** (for native global `WebSocket` and `fetch`)
- **Antigravity** running with CDP debugging enabled (`DevToolsActivePort` present — Antigravity enables local debugging automatically on standard desktop builds, or via `--remote-debugging-port=0`).

### Option 1: Install from Release Archive

1. Download `agy-loom-v0.2.22-a.tar.gz` (or `.zip`) from [Releases](https://github.com/Sennlyn/agy-loom/releases).
2. Extract and run the installer:

```bash
tar -xzf agy-loom-v0.2.22-a.tar.gz
cd agy-loom
./install-plugin.sh
```

### Option 2: Install from Source

```bash
git clone https://github.com/Sennlyn/agy-loom.git
cd agy-loom
./install-plugin.sh
```

This installs the plugin into `~/.gemini/config/plugins/agy-loom/`. Antigravity discovers it automatically:
1. Open the **Right Sidebar** (`+` → **Plugins** → **AgyLoom**) to switch modes or adjust options.
2. Enable/disable the plugin anytime under **Plugins** in Antigravity Customizations.

### Uninstall

```bash
./install-plugin.sh --uninstall
```

### Local Development & Hot-Reload

Edit `agy-loom.js`, `agy-loom.css`, or `sidecars/panel/*` in your clone, then sync to the installed plugin:

```bash
./install-plugin.sh
```

Or run standalone CDP injection without plugin installation:

```bash
./agy-loom.sh start   # start background hot-reload daemon
./agy-loom.sh status  # check status
./agy-loom.sh clean   # remove injected UI cleanly
```

---

## Project Layout

```
agy-loom/
├── .github/                 # CI, Release workflows & Issue/PR templates
├── plugin.json              # Antigravity plugin manifest
├── mcp_config.json          # Zero-tool MCP supervisor entry
├── mcp-entry.mjs            # Lifecycle supervisor for injector.mjs
├── injector.mjs             # CDP multi-target injector & hot-reloader
├── agy-loom.js              # Fiber parser, tree renderer & stream engine
├── agy-loom.css             # Adaptive light/dark styling & vertical rails
├── install-plugin.sh        # Installer / uninstaller for ~/.gemini/config/plugins/agy-loom
├── agy-loom.sh              # Standalone daemon helper
├── CHANGELOG.md             # Release history
├── CONTRIBUTING.md          # Contributor guidelines
├── assets/
│   └── logo.svg
└── sidecars/panel/          # Right-sidebar control center (SidecarApp)
    ├── sidecar.json
    ├── main.mjs
    ├── index.html
    ├── styles.css
    └── app.js
```

---

## License

[MIT](LICENSE)
