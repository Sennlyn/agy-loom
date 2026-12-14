import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Response, SidecarApp } from 'sidecar_sdk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');
const STATE_PATH = path.join(PLUGIN_ROOT, 'runtime-state.json');

const PORT_CANDIDATES = [
  process.env.AGY_BROWSER_ACTIVE_PORT_FILE,
  path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort'),
  path.join(os.homedir(), '.config', 'Antigravity', 'DevToolsActivePort'),
  process.env.APPDATA ? path.join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort') : null
].filter(Boolean);

function resolvePortFile() {
  for (const p of PORT_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  return PORT_CANDIDATES[0];
}

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  smoothStream: true,
  defaultExpanded: true,
  showSpecialBadges: true
});

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

function sanitizeConfig(raw = {}) {
  return {
    enabled: raw.enabled !== false,
    smoothStream: raw.smoothStream !== false,
    defaultExpanded: raw.defaultExpanded !== false,
    showSpecialBadges: raw.showSpecialBadges !== false
  };
}

function readConfig() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
      return sanitizeConfig(parsed);
    }
  } catch (_) {}
  return { ...DEFAULT_CONFIG };
}

function writeConfig(next) {
  const clean = sanitizeConfig(next);
  const tmpPath = `${STATE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify({ ...clean, updatedAt: Date.now() }, null, 2), 'utf8');
  fs.renameSync(tmpPath, STATE_PATH);
  return clean;
}

function readPortWsUrl() {
  try {
    const portFile = resolvePortFile();
    if (!fs.existsSync(portFile)) return null;
    const lines = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    if (lines.length < 2) return null;
    return `ws://127.0.0.1:${lines[0]}${lines[1]}`;
  } catch (_) {
    return null;
  }
}

function isRelevantTarget(info) {
  if (!info || !info.url) return false;
  if (info.type !== 'page' && info.type !== 'iframe') return false;
  if (info.type === 'page' && /^http:\/\/127\.0\.0\.1:\d+\//.test(info.url)) return true;
  if (info.url.startsWith('plugin://swarm--')) return true;
  return false;
}

async function evalOnRelevantTargets(expression, timeoutMs = 2000) {
  const wsUrl = readPortWsUrl();
  if (!wsUrl) return { connected: false, results: [] };

  const ws = new WebSocket(wsUrl);
  let nextId = 1;
  const pending = new Map();

  const send = (method, params = {}, sessionId = undefined) => new Promise((resolve, reject) => {
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`CDP timeout: ${method}`));
    }, timeoutMs);
    pending.set(id, {
      resolve: (v) => { clearTimeout(timer); resolve(v); },
      reject: (e) => { clearTimeout(timer); reject(e); }
    });
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    ws.send(JSON.stringify(payload));
  });

  ws.addEventListener('message', (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const p = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) p.reject(new Error(JSON.stringify(msg.error)));
        else p.resolve(msg.result);
      }
    } catch (_) {}
  });

  try {
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => reject(new Error('CDP connect timeout')), timeoutMs);
      ws.addEventListener('open', () => { clearTimeout(t); resolve(); }, { once: true });
      ws.addEventListener('error', (err) => { clearTimeout(t); reject(err); }, { once: true });
    });

    const { targetInfos } = await send('Target.getTargets');
    const targets = targetInfos.filter(isRelevantTarget);
    const results = [];

    for (const t of targets) {
      try {
        const { sessionId } = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
        const evalRes = await send('Runtime.evaluate', { expression, returnByValue: true }, sessionId);
        if (evalRes?.result?.value !== undefined) {
          results.push({ title: t.title || t.url, url: t.url, value: evalRes.result.value });
        }
        await send('Target.detachFromTarget', { sessionId }).catch(() => {});
      } catch (_) {}
    }

    return { connected: true, results };
  } catch (err) {
    return { connected: false, error: err.message, results: [] };
  } finally {
    for (const [, p] of pending) p.reject(new Error('CDP closed'));
    pending.clear();
    try { ws.close(); } catch (_) {}
  }
}

async function applyConfigToLivePages(config) {
  const payload = JSON.stringify(config);
  const expr = `(() => {
    const ui = window.__agyLoomUI;
    if (!ui) return { injected: false };
    if (typeof ui.applyConfig === 'function') {
      return { injected: true, applied: ui.applyConfig(${payload}) };
    }
    if (typeof ui.setEnabled === 'function') {
      ui.setEnabled(${config.enabled ? 'true' : 'false'});
      return { injected: true };
    }
    return { injected: false };
  })()`;
  return evalOnRelevantTargets(expr);
}

async function inspectLiveTelemetry() {
  const expr = `(() => {
    const ui = window.__agyLoomUI;
    if (ui && typeof ui.getSnapshot === 'function') {
      return ui.getSnapshot();
    }
    return {
      injected: Boolean(ui),
      version: ui?.version || null,
      enabled: ui?.isEnabled?.() ?? null,
      title: document.title,
      responses: document.querySelectorAll('[data-testid="agent-response"]').length,
      chains: document.querySelectorAll('.agyloom-chain-root').length
    };
  })()`;
  return evalOnRelevantTargets(expr);
}

async function runUiAction(action) {
  const expr = `(() => {
    const ui = window.__agyLoomUI;
    if (!ui || typeof ui.runAction !== 'function') return { ok: false, reason: 'not_injected' };
    return ui.runAction(${JSON.stringify(String(action || ''))});
  })()`;
  return evalOnRelevantTargets(expr);
}

const app = new SidecarApp();

app.page('/', async () => {
  const rawHtml = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
  const cssVer = Math.floor(fs.statSync(path.join(__dirname, 'styles.css')).mtimeMs);
  const jsVer = Math.floor(fs.statSync(path.join(__dirname, 'app.js')).mtimeMs);
  const html = rawHtml
    .replace('href="/styles.css"', `href="/styles.css?v=${cssVer}"`)
    .replace('src="/app.js"', `src="/app.js?v=${jsVer}"`);
  return new Response(html, { contentType: 'text/html; charset=utf-8', headers: NO_STORE_HEADERS });
});

app.page('/app.js', async () => {
  const js = fs.readFileSync(path.join(__dirname, 'app.js'), 'utf8');
  return new Response(js, { contentType: 'application/javascript; charset=utf-8', headers: NO_STORE_HEADERS });
});

app.page('/styles.css', async () => {
  const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8');
  return new Response(css, { contentType: 'text/css; charset=utf-8', headers: NO_STORE_HEADERS });
});

app.api('/api/state', async () => {
  const config = readConfig();
  const cdp = await inspectLiveTelemetry();
  const primary = cdp.results.find(r => r.url?.startsWith('http://127.0.0.1:'))?.value || cdp.results[0]?.value || null;
  return {
    ok: true,
    config,
    cdpConnected: cdp.connected,
    targetCount: cdp.results.length,
    live: primary
  };
}, 'GET');

app.api('/api/state', async (data) => {
  const current = readConfig();
  const next = writeConfig({ ...current, ...(data || {}) });
  const pushRes = await applyConfigToLivePages(next);
  const cdp = await inspectLiveTelemetry();
  const primary = cdp.results.find(r => r.url?.startsWith('http://127.0.0.1:'))?.value || cdp.results[0]?.value || null;
  return {
    ok: true,
    config: next,
    pushed: pushRes.results.length,
    live: primary
  };
}, 'POST');

app.api('/api/action', async (data) => {
  const action = String(data?.action || '');
  if (action === 'reinject') {
    const config = readConfig();
    const res = await applyConfigToLivePages(config);
    return { ok: true, action, targets: res.results.length };
  }
  const res = await runUiAction(action);
  return { ok: true, action, results: res.results };
}, 'POST');

await app.run();
