#!/usr/bin/env bash
set -euo pipefail

SRC_DIR="$(cd "$(dirname "$0")" && pwd)"
PLUGIN_DIR="$HOME/.gemini/config/plugins/agy-loom"
OLD_PLUGIN_DIR="$HOME/.gemini/config/plugins/alma-thought-ui"

case "${1:-}" in
  --uninstall)
    if [ -d "$PLUGIN_DIR" ]; then
      rm -rf "$PLUGIN_DIR"
      echo "Uninstalled AgyLoom plugin from $PLUGIN_DIR"
    else
      echo "AgyLoom plugin is not installed at $PLUGIN_DIR"
    fi
    exit 0
    ;;
  -h|--help)
    echo "Usage: $0 [--uninstall]"
    exit 0
    ;;
esac

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js >= 22.0.0 is required but 'node' was not found in PATH." >&2
  exit 1
fi

NODE_MAJOR="$(node -p "Number(process.versions.node.split('.')[0])" 2>/dev/null || echo 0)"
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "Error: Node.js >= 22.0.0 is required (found $(node -v))." >&2
  exit 1
fi

mkdir -p "$PLUGIN_DIR/assets" "$PLUGIN_DIR/sidecars/panel"
cp "$SRC_DIR/plugin.json" "$PLUGIN_DIR/plugin.json"
cp "$SRC_DIR/mcp_config.json" "$PLUGIN_DIR/mcp_config.json"
cp "$SRC_DIR/mcp-entry.mjs" "$PLUGIN_DIR/mcp-entry.mjs"
cp "$SRC_DIR/injector.mjs" "$PLUGIN_DIR/injector.mjs"
cp "$SRC_DIR/agy-loom.js" "$PLUGIN_DIR/agy-loom.js"
cp "$SRC_DIR/agy-loom.css" "$PLUGIN_DIR/agy-loom.css"
cp "$SRC_DIR/assets/logo.svg" "$PLUGIN_DIR/assets/logo.svg"
cp "$SRC_DIR/sidecars/panel/sidecar.json" "$PLUGIN_DIR/sidecars/panel/sidecar.json"
cp "$SRC_DIR/sidecars/panel/main.mjs" "$PLUGIN_DIR/sidecars/panel/main.mjs"
cp "$SRC_DIR/sidecars/panel/index.html" "$PLUGIN_DIR/sidecars/panel/index.html"
cp "$SRC_DIR/sidecars/panel/styles.css" "$PLUGIN_DIR/sidecars/panel/styles.css"
cp "$SRC_DIR/sidecars/panel/app.js" "$PLUGIN_DIR/sidecars/panel/app.js"

if [ -f "$OLD_PLUGIN_DIR/runtime-state.json" ] && [ ! -f "$PLUGIN_DIR/runtime-state.json" ]; then
  cp "$OLD_PLUGIN_DIR/runtime-state.json" "$PLUGIN_DIR/runtime-state.json"
fi

if [ -d "$OLD_PLUGIN_DIR" ]; then
  rm -rf "$OLD_PLUGIN_DIR"
fi

chmod +x "$PLUGIN_DIR/mcp-entry.mjs" "$PLUGIN_DIR/injector.mjs"
echo "Installed AgyLoom plugin to $PLUGIN_DIR"
