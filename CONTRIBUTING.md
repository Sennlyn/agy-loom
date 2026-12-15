# Contributing to AgyLoom

Thank you for your interest in improving **AgyLoom**!

## Design Principles

- **Zero third-party npm dependencies**: Stick to Node.js `>=22.0.0` built-in APIs (`node:fs`, `node:path`, `node:os`, `node:child_process`, native `fetch`, and native `WebSocket`).
- **Never patch `app.asar`**: All enhancements must run cleanly through local CDP injection and clean up gracefully on disable/uninstall.
- **Reversible by default**: Users should always be able to toggle back to the official Antigravity UI cleanly.

## Local Development

1. Clone the repository and ensure **Node.js `>= 22.0.0`** is installed.
2. Make your edits in `agy-loom.js`, `agy-loom.css`, `injector.mjs`, `mcp-entry.mjs`, or `sidecars/panel/*`.
3. Sync to your local Antigravity plugin directory:
   ```bash
   ./install-plugin.sh
   ```
   Or test standalone injection:
   ```bash
   ./agy-loom.sh start
   ./agy-loom.sh status
   ./agy-loom.sh clean
   ```

## Pre-PR Checks

Before opening a pull request, verify all syntax and manifest checks pass:

```bash
find . -maxdepth 4 \( -name '*.js' -o -name '*.mjs' \) -not -path './.git/*' -exec node --check {} +
node -e 'for (const f of ["package.json","plugin.json","mcp_config.json","sidecars/panel/sidecar.json"]) JSON.parse(require("node:fs").readFileSync(f,"utf8"))'
bash -n install-plugin.sh agy-loom.sh
```
