<p align="center">
  <img src="assets/logo.svg" width="68" height="68" alt="AgyLoom logo" />
</p>

<h1 align="center">AgyLoom</h1>

<p align="center">
  <strong>Turn Antigravity's collapsed thinking logs into a quiet, structured timeline.</strong><br />
  Zero dependencies · zero <code>app.asar</code> edits · zero context-token overhead · instant 1-click revert.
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
  <strong>English</strong> · <a href="README_zh.md">简体中文</a>
</p>

<p align="center">
  <img src="assets/comparison-light.png" width="100%" alt="Official Native Antigravity timeline vs AgyLoom v0.3.10 enhanced view (Light theme)" />
</p>

---

## Before vs After

Antigravity's default conversation view hides reasoning inside nested toggles, mixes raw `Tool arguments` JSON blocks into the timeline, and wraps plan checklists in glowing theme borders. **AgyLoom** reshapes the active DOM at runtime over local Chrome DevTools Protocol (CDP) without touching client binaries.

| Area | Official Native | AgyLoom `v0.3.10` |
| --- | --- | --- |
| **Header & summary** | Plain `Worked for X` line | Single-line elongated icon capsule (`+N` + up to 10 icons), total tool count, elapsed time, and `[≡]` tools-only filter |
| **Step plan checklist** | Glowing bordered box inside scroll flow | Pinned collapsible `Plan · X/Y` card styled flat in both light and dark themes |
| **Thinking & tool flow** | Nested collapsed toggles, inline raw `Tool arguments` | 1px matte guide rails, one tool per row with tabular latency / `exitCode` / line diffs, inline `Skill · name` and `MCP` tags |
| **Long thinking blocks** | Expands unbounded or stays collapsed | Blocks over 500 chars compact into a scrollable viewport that auto-follows new tokens and pauses when you scroll up |
| **Tool call inspection** | Raw JSON always dumped inline | Lazy JSON syntax-highlighted detail cards with one-click `Copy` (zero DOM cost until clicked) |
| **Final replies & Q&A** | Native rendering | Preserved 1:1 — native Markdown tables and official answered `ask_question` cards stay outside collapsible chains |
| **Control & revert** | Edit files or restart | Native Right Sidebar panel (`Controls` / `Insights` / `Modules`) with instant toggle back to official UI |

---

## Visual Tour

### Dark Theme · Scrollable Thinking, Answered Q&A & JSON Cards

Every surface uses warm-neutral **Editorial Graphite** tokens (`#ffffff` / `#f6f6f3` light, `#131416` / `#1a1c20` dark) audited to WCAG AA contrast. Long thinking blocks scroll independently, answered `ask_question` cards remain visible between replies, and MCP payloads open on demand with syntax highlighting and `Copy`.

<p align="center">
  <img src="assets/showcase-dark.png" width="100%" alt="Official Native Dark theme vs AgyLoom v0.3.10 Dark theme with scrollable thinking, official answered Q&A card, and syntax-highlighted JSON tool card" />
</p>

### Right Sidebar Control Center (`Sidecar`)

Open **AgyLoom** from Antigravity's Right Sidebar (`+` → `Plugins` → `AgyLoom`) to switch between **Enhanced** and **Official Native** views, adjust defaults, filter tools-only, inspect live **Skill / MCP** telemetry, or check and install `SHA-256` verified updates from GitHub Releases.

<p align="center">
  <img src="assets/panel-showcase.png" width="100%" alt="AgyLoom Right Sidebar Control Center in Light Controls, Dark Controls, and Dark Insights views" />
</p>

---

## Highlights

- **Editorial Graphite Matte Design** — Replaces glowing gradients, overlapping avatar rings, and noisy pill clusters with paper/graphite surfaces, `1px` stone hairlines, and quiet tabular monospace metadata.
- **Zero-Lag Direct Rendering** — Built around strict DOM allowlists, single-frame `requestAnimationFrame` batching, and zero buffered typewriter queues. Long multi-step agent runs stay responsive.
- **Smart Auto-Scroll** — Streaming thinking prose inside the compact `>500`-char viewport follows live output automatically and yields immediately when you wheel or drag upward.
- **Exact Native Fidelity** — Final replies (tables, links, code blocks) and answered `ask_question` cards are never rewritten into simplified clones, so formatting matches official Antigravity pixel for pixel.
- **Skill & MCP Telemetry** — Inline `Skill · name` and `MCP` labels mark specialized tool rows, while the sidebar **Insights** tab summarizes every Skill and MCP tool invoked in the current conversation.
- **Built-In Verified Updater** — Checks GitHub Releases, verifies `SHA-256` checksums, and hot-updates the installed plugin in place.

---

## Quick Start

### Prerequisites
- **Node.js `>= 22.0.0`** (uses native `fetch` and `WebSocket` — no `npm install` needed)
- **Antigravity** desktop client with local CDP enabled (`DevToolsActivePort` present — enabled by default on standard builds, or pass `--remote-debugging-port=0`)

### Install from Release (Recommended)

Download `agy-loom-v0.3.10.tar.gz` (or `.zip`) from [Releases](https://github.com/Sennlyn/agy-loom/releases), extract, and run:

```bash
tar -xzf agy-loom-v0.3.10.tar.gz
cd agy-loom
./install-plugin.sh
```

### Install from Source

```bash
git clone https://github.com/Sennlyn/agy-loom.git
cd agy-loom
./install-plugin.sh
```

The installer copies the plugin to `~/.gemini/config/plugins/agy-loom/`. Antigravity picks it up automatically:
1. Open the **Right Sidebar** (`+` → **Plugins** → **AgyLoom**).
2. Toggle between **AgyLoom Enhanced** and **Official Native** anytime.

### Uninstall

```bash
./install-plugin.sh --uninstall
```

### Local Development

Edit files in your clone and re-sync with `./install-plugin.sh`, or run standalone CDP injection without installing as a plugin:

```bash
./agy-loom.sh start   # start background hot-reload daemon
./agy-loom.sh status  # check live injector status
./agy-loom.sh clean   # remove injected UI cleanly
```

---

## How It Works

```text
Antigravity IDE (local CDP)
 ├── MCP Host (mcp_config.json -> mcp-entry.mjs, 0 tools)
 │    └── Supervises injector.mjs (CDP watcher · hot-reload · self-healing)
 │         └── Injects agy-loom.css + agy-loom.js into workbench & Swarm frames
 └── Right Sidebar Sidecar (sidecars/panel/sidecar.json -> main.mjs)
      └── Reads/writes runtime-state.json & pushes live updates over CDP
```

- **Zero `app.asar` patching** — survives client upgrades without breaking macOS/Windows code signatures.
- **Zero third-party npm packages** — auditable plain JavaScript using Node built-ins only.
- **Zero context-token overhead** — `mcp-entry.mjs` exposes `tools/list -> []`.
- **Local-only transport** — connects exclusively to `127.0.0.1` via `DevToolsActivePort`.

---

## FAQ

**Does AgyLoom modify Antigravity or break code signing?**
No. Everything runs in memory via local CDP injection. Closing or disabling the plugin restores the unmodified client immediately.

**Does it consume extra model tokens?**
No. The plugin supervisor registers zero MCP tools, so nothing is added to your prompt or tool schema.

**What happened to uniform-speed smooth streaming?**
The buffered typewriter engine was removed in `v0.3.0` to eliminate lag and layout thrashing on long thinking chains. The sidebar keeps the switch disabled and marked as adapting while output streams directly at zero-buffer native speed.

**How do I check only tool calls?**
Click the `[≡]` filter icon in the top sticky header (or **Tools Only** in the Right Sidebar panel).

**Does AgyLoom send telemetry or read conversation content remotely?**
No. The only outbound network request is checking/downloading releases from `api.github.com` / `github.com` when you click **Check for updates** or enable **Auto-check updates**.

---

## Project Layout

```text
agy-loom/
├── .github/                 # CI, Release workflows & Issue/PR templates
├── assets/                  # Logo & README comparison screenshots
├── sidecars/panel/          # Right-sidebar control center (SidecarApp)
│   ├── sidecar.json
│   ├── main.mjs
│   ├── index.html
│   ├── styles.css
│   └── app.js
├── plugin.json              # Antigravity plugin manifest
├── mcp_config.json          # Zero-tool MCP supervisor entry
├── mcp-entry.mjs            # Lifecycle supervisor for injector.mjs
├── injector.mjs             # CDP multi-target injector & hot-reloader
├── agy-loom.js              # Fiber parser, tree renderer & Q&A/plan manager
├── agy-loom.css             # Editorial Graphite light/dark styling
├── install-plugin.sh        # Installer / uninstaller
├── agy-loom.sh              # Standalone daemon helper
├── CHANGELOG.md
└── CONTRIBUTING.md
```

---

## Contributing & Support

If AgyLoom makes your Antigravity sessions easier to read, a **Star** helps others discover it. Bug reports, screenshots, and pull requests are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) and [CHANGELOG.md](CHANGELOG.md).

## License

[MIT](LICENSE)
