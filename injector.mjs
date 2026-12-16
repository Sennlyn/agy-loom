#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CSS_PATH = path.join(__dirname, 'agy-loom.css');
const JS_PATH = path.join(__dirname, 'agy-loom.js');
const STATE_PATH = path.join(__dirname, 'runtime-state.json');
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
  if (process.env.AGY_BROWSER_ACTIVE_PORT_FILE) return process.env.AGY_BROWSER_ACTIVE_PORT_FILE;
  if (process.platform === 'win32' && process.env.APPDATA) {
    return path.join(process.env.APPDATA, 'Antigravity', 'DevToolsActivePort');
  }
  if (process.platform === 'darwin') {
    return path.join(os.homedir(), 'Library', 'Application Support', 'Antigravity', 'DevToolsActivePort');
  }
  return path.join(os.homedir(), '.config', 'Antigravity', 'DevToolsActivePort');
}

const args = new Set(process.argv.slice(2));
const MODE_ONCE = args.has('--once');
const MODE_CLEANUP = args.has('--cleanup');
const CLEANUP_ON_EXIT = args.has('--cleanup-on-exit');
const MODE_REPLACE = args.has('--replace');
const PID_FILE = process.env.AGYLOOM_PID_FILE || path.join(os.tmpdir(), 'agy-loom-injector.pid');

function isPidAlive(pid) {
  const n = Number(pid);
  if (!Number.isInteger(n) || n <= 1) return false;
  try {
    process.kill(n, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

async function acquireDaemonLock() {
  if (MODE_ONCE || MODE_CLEANUP) return true;
  if (fs.existsSync(PID_FILE)) {
    const oldPid = Number(fs.readFileSync(PID_FILE, 'utf8').trim());
    if (oldPid && oldPid !== process.pid && isPidAlive(oldPid)) {
      if (MODE_REPLACE) {
        log(`Stopping previous daemon (PID ${oldPid})...`);
        try { process.kill(oldPid, 'SIGTERM'); } catch (_) {}
        for (let i = 0; i < 20; i++) {
          if (!isPidAlive(oldPid)) break;
          await new Promise(r => setTimeout(r, 150));
        }
      } else {
        log(`Another injector daemon is already running (PID ${oldPid}), exiting cleanly.`);
        return false;
      }
    }
  }
  fs.mkdirSync(path.dirname(PID_FILE), { recursive: true });
  fs.writeFileSync(PID_FILE, String(process.pid), 'utf8');
  return true;
}

function releaseDaemonLock() {
  try {
    if (fs.existsSync(PID_FILE) && Number(fs.readFileSync(PID_FILE, 'utf8').trim()) === process.pid) {
      fs.unlinkSync(PID_FILE);
    }
  } catch (_) {}
}

function log(...parts) {
  const ts = new Date().toLocaleTimeString('zh-CN', { hour12: false });
  console.log(`[${ts}] [agy-loom-injector]`, ...parts);
}

function readPortInfo() {
  const portFile = resolvePortFile();
  if (!fs.existsSync(portFile)) return null;
  const raw = fs.readFileSync(portFile, 'utf8').trim();
  const lines = raw.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (lines.length < 2) return null;
  return {
    port: lines[0],
    browserPath: lines[1],
    wsUrl: `ws://127.0.0.1:${lines[0]}${lines[1]}`
  };
}

function isTargetRelevant(info) {
  if (!info || !info.url) return false;
  if (info.type !== 'page' && info.type !== 'iframe') return false;
  // Main Antigravity conversation UI
  if (info.type === 'page' && /^http:\/\/127\.0\.0\.1:\d+\//.test(info.url)) {
    return true;
  }
  // Optional Swarm conversation frames
  if (info.url.startsWith('plugin://swarm--')) {
    return true;
  }
  return false;
}

function readBootConfig() {
  try {
    if (fs.existsSync(STATE_PATH)) {
      return JSON.parse(fs.readFileSync(STATE_PATH, 'utf8'));
    }
  } catch (_) {}
  return { enabled: true, smoothStream: true, defaultExpanded: true, collapseOnReply: true, showSpecialBadges: true };
}

function buildInjectPayload() {
  const css = fs.readFileSync(CSS_PATH, 'utf8');
  const js = fs.readFileSync(JS_PATH, 'utf8');
  const bootConfig = readBootConfig();
  return `(() => {
    window.__agyLoomBootConfig = ${JSON.stringify(bootConfig)};
    const cssText = ${JSON.stringify(css)};
    try {
      if ('adoptedStyleSheets' in document) {
        let sheet = window.__agyLoomSheet;
        if (!sheet) {
          sheet = new CSSStyleSheet();
          window.__agyLoomSheet = sheet;
        }
        sheet.replaceSync(cssText);
        if (!document.adoptedStyleSheets.includes(sheet)) {
          document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
        }
      } else {
        throw new Error('no adoptedStyleSheets');
      }
    } catch (_) {
      let style = document.getElementById('agy-loom-ui-style');
      if (!style) {
        style = document.createElement('style');
        style.id = 'agy-loom-ui-style';
        (document.head || document.documentElement).appendChild(style);
      }
      style.textContent = cssText;
    }
    ${js}
    if (window.__agyLoomUI && typeof window.__agyLoomUI.sync === 'function') {
      window.__agyLoomUI.sync();
    }
    return {
      ok: true,
      url: location.href,
      responses: document.querySelectorAll('[data-testid="agent-response"]').length,
      headers: document.querySelectorAll('.agyloom-header-row[data-agyloom-owned="1"]').length,
      filters: document.querySelectorAll('.agyloom-filter-btn[data-agyloom-owned="1"]').length
    };
  })()`;
}

const CLEANUP_PAYLOAD = `(() => {
  if (window.__almaThoughtUI && typeof window.__almaThoughtUI.destroy === 'function') {
    try { window.__almaThoughtUI.destroy(); } catch (_) {}
  }
  if (window.__agyLoomUI && typeof window.__agyLoomUI.destroy === 'function') {
    window.__agyLoomUI.destroy();
    return { cleaned: true, hadInstance: true };
  }
  document.querySelectorAll('[data-agyloom-owned="1"], [data-alma-owned="1"]').forEach(el => el.remove());
  if (window.__agyLoomSheet && 'adoptedStyleSheets' in document) {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== window.__agyLoomSheet);
    delete window.__agyLoomSheet;
  }
  const s = document.getElementById('agy-loom-ui-style') || document.getElementById('alma-thought-ui-style');
  if (s) s.remove();
  return { cleaned: true, hadInstance: false };
})()`;

class CDPBrowser {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.eventHandlers = new Set();
    this.closed = false;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(this.wsUrl);
      this.ws = ws;
      let settled = false;

      ws.addEventListener('open', () => {
        settled = true;
        resolve();
      });
      ws.addEventListener('error', (err) => {
        if (!settled) {
          settled = true;
          reject(err);
        }
      });
      ws.addEventListener('close', () => {
        this.closed = true;
        for (const [, { reject: rej }] of this.pending) {
          rej(new Error('CDP socket closed'));
        }
        this.pending.clear();
        for (const fn of this.eventHandlers) fn({ method: '__closed__' });
      });
      ws.addEventListener('message', (event) => {
        const msg = JSON.parse(event.data);
        if (msg.id && this.pending.has(msg.id)) {
          const { resolve: res, reject: rej } = this.pending.get(msg.id);
          this.pending.delete(msg.id);
          if (msg.error) rej(new Error(JSON.stringify(msg.error)));
          else res(msg.result);
        } else if (msg.method) {
          for (const fn of this.eventHandlers) fn(msg);
        }
      });
    });
  }

  send(method, params = {}, sessionId = undefined) {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('CDP not open'));
    }
    const id = this.nextId++;
    const payload = { id, method, params };
    if (sessionId) payload.sessionId = sessionId;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify(payload));
    });
  }

  onEvent(fn) {
    this.eventHandlers.add(fn);
    return () => this.eventHandlers.delete(fn);
  }

  close() {
    this.closed = true;
    if (this.ws) {
      try { this.ws.close(); } catch (_) {}
    }
  }
}

class InjectorDaemon {
  constructor() {
    this.cdp = null;
    this.currentWsUrl = null;
    this.sessions = new Map(); // targetId -> { sessionId, url, scriptId, targetInfo }
    this.reconnectTimer = null;
    this.reloadTimer = null;
    this.heartbeatTimer = null;
    this.stopped = false;
  }

  async injectTarget(targetInfo) {
    if (!this.cdp || this.cdp.closed) return;
    if (!isTargetRelevant(targetInfo)) return;

    let entry = this.sessions.get(targetInfo.targetId);
    if (!entry) {
      try {
        const { sessionId } = await this.cdp.send('Target.attachToTarget', {
          targetId: targetInfo.targetId,
          flatten: true
        });
        entry = { sessionId, url: targetInfo.url, scriptId: null, targetInfo };
        this.sessions.set(targetInfo.targetId, entry);
      } catch (err) {
        log(`Attach failed (${targetInfo.targetId}):`, err.message);
        return;
      }
    } else {
      entry.targetInfo = targetInfo;
      entry.url = targetInfo.url;
    }

    try {
      const payload = buildInjectPayload();

      if (!MODE_ONCE) {
        await this.cdp.send('Page.enable', {}, entry.sessionId).catch(() => {});
        if (entry.scriptId) {
          await this.cdp.send('Page.removeScriptToEvaluateOnNewDocument', { identifier: entry.scriptId }, entry.sessionId).catch(() => {});
        }
        const added = await this.cdp.send('Page.addScriptToEvaluateOnNewDocument', { source: payload }, entry.sessionId).catch(() => null);
        if (added?.identifier) entry.scriptId = added.identifier;
      }

      const evalRes = await this.cdp.send('Runtime.evaluate', {
        expression: payload,
        returnByValue: true
      }, entry.sessionId);

      if (evalRes?.exceptionDetails) {
        log('Inject exception:', evalRes.exceptionDetails.text || evalRes.exceptionDetails.exception?.description);
      } else {
        const stats = evalRes?.result?.value;
        log(`Injected -> ${targetInfo.title || targetInfo.url.slice(0, 60)}`, stats ? `(responses=${stats.responses}, headers=${stats.headers}, filters=${stats.filters})` : '');
      }
    } catch (err) {
      log(`Inject failed (${targetInfo.targetId}):`, err.message);
      this.sessions.delete(targetInfo.targetId);
    }
  }

  async cleanupAllOnce() {
    const info = readPortInfo();
    if (!info) {
      log('DevToolsActivePort not found, nothing to clean.');
      return;
    }
    const cdp = new CDPBrowser(info.wsUrl);
    await cdp.connect();
    const { targetInfos } = await cdp.send('Target.getTargets');
    for (const t of targetInfos) {
      if (!isTargetRelevant(t)) continue;
      try {
        const { sessionId } = await cdp.send('Target.attachToTarget', { targetId: t.targetId, flatten: true });
        const r = await cdp.send('Runtime.evaluate', { expression: CLEANUP_PAYLOAD, returnByValue: true }, sessionId);
        log(`Cleaned -> ${t.title || t.url.slice(0, 60)}`, r?.result?.value);
        await cdp.send('Target.detachFromTarget', { sessionId }).catch(() => {});
      } catch (err) {
        log(`Cleanup skipped (${t.targetId}):`, err.message);
      }
    }
    cdp.close();
  }

  async reloadAll() {
    if (!this.cdp || this.cdp.closed) return;
    log('Hot-reloading CSS & JS...');
    try {
      const { targetInfos } = await this.cdp.send('Target.getTargets');
      for (const t of targetInfos) {
        if (isTargetRelevant(t)) {
          await this.injectTarget(t);
        }
      }
    } catch (err) {
      log('Reload failed:', err.message);
    }
  }

  async connectLoop() {
    if (this.stopped) return;
    const info = readPortInfo();
    if (!info) {
      log('Waiting for Antigravity DevToolsActivePort...');
      this.scheduleReconnect(3000);
      return;
    }

    if (this.cdp && !this.cdp.closed && this.currentWsUrl === info.wsUrl) {
      return;
    }

    if (this.cdp) {
      this.cdp.close();
      this.sessions.clear();
    }

    const cdp = new CDPBrowser(info.wsUrl);
    try {
      await cdp.connect();
      this.cdp = cdp;
      this.currentWsUrl = info.wsUrl;
      log(`Connected to Antigravity CDP on port ${info.port}`);

      const { targetInfos } = await cdp.send('Target.getTargets');
      for (const t of targetInfos) {
        if (isTargetRelevant(t)) {
          await this.injectTarget(t);
        }
      }

      if (MODE_ONCE) {
        cdp.close();
        process.exit(0);
      }

      // Watch for new/navigated windows & frames
      await cdp.send('Target.setDiscoverTargets', { discover: true });
      cdp.onEvent(async (msg) => {
        if (msg.method === '__closed__') {
          log('CDP connection closed, will reconnect...');
          this.sessions.clear();
          this.currentWsUrl = null;
          this.scheduleReconnect(2000);
          return;
        }
        if (msg.method === 'Target.targetCreated') {
          const ti = msg.params?.targetInfo;
          if (ti && isTargetRelevant(ti)) {
            await this.injectTarget(ti);
          }
        }
        if (msg.method === 'Target.targetInfoChanged') {
          const ti = msg.params?.targetInfo;
          if (ti && isTargetRelevant(ti) && !this.sessions.has(ti.targetId)) {
            await this.injectTarget(ti);
          }
        }
        if (msg.method === 'Target.targetDestroyed') {
          this.sessions.delete(msg.params?.targetId);
        }
        if (msg.method === 'Page.loadEventFired' && msg.sessionId) {
          for (const entry of this.sessions.values()) {
            if (entry.sessionId === msg.sessionId && entry.targetInfo) {
              await this.injectTarget(entry.targetInfo);
              break;
            }
          }
        }
      });
    } catch (err) {
      log(`Connect failed (${err.message || err}), retrying...`);
      this.scheduleReconnect(2500);
    }
  }

  scheduleReconnect(ms) {
    if (this.stopped || this.reconnectTimer) return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connectLoop();
    }, ms);
  }

  startWatchers() {
    const triggerReload = () => {
      clearTimeout(this.reloadTimer);
      this.reloadTimer = setTimeout(() => this.reloadAll(), 150);
    };

    for (const filePath of [CSS_PATH, JS_PATH]) {
      try {
        fs.watch(filePath, triggerReload);
      } catch (err) {
        log(`Watch failed for ${filePath}:`, err.message);
      }
    }

    // Watch Application Support directory for DevToolsActivePort changes (Antigravity restart)
    const portDir = path.dirname(resolvePortFile());
    if (fs.existsSync(portDir)) {
      try {
        fs.watch(portDir, (eventType, filename) => {
          if (filename === 'DevToolsActivePort') {
            const info = readPortInfo();
            if (info && info.wsUrl !== this.currentWsUrl) {
              log(`Detected DevToolsActivePort change -> port ${info.port}`);
              this.connectLoop();
            }
          }
        });
      } catch (_) {}
    }
    this.heartbeatTimer = setInterval(() => this.ensureAlive(), 2500);
  }

  async ensureAlive() {
    if (this.stopped || !this.cdp || this.cdp.closed) return;
    for (const [targetId, entry] of this.sessions.entries()) {
      try {
        const res = await this.cdp.send('Runtime.evaluate', {
          expression: 'Boolean(window.__agyLoomUI && window.__agyLoomUI.sync)',
          returnByValue: true
        }, entry.sessionId);
        if (!res?.result?.value && entry.targetInfo) {
          log(`Re-injecting lost UI into ${entry.targetInfo.title || targetId}`);
          await this.injectTarget(entry.targetInfo);
        }
      } catch (_) {
        this.sessions.delete(targetId);
      }
    }
  }

  async shutdown(cleanUI = CLEANUP_ON_EXIT) {
    if (this.stopped) return;
    this.stopped = true;
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.reloadTimer);
    clearInterval(this.heartbeatTimer);
    if (this.cdp) this.cdp.close();
    if (cleanUI) {
      try { await this.cleanupAllOnce(); } catch (_) {}
    }
    releaseDaemonLock();
    process.exit(0);
  }
}

const daemon = new InjectorDaemon();

if (MODE_CLEANUP) {
  await daemon.cleanupAllOnce();
  process.exit(0);
}

if (!(await acquireDaemonLock())) {
  process.exit(0);
}

process.on('SIGINT', () => daemon.shutdown(CLEANUP_ON_EXIT));
process.on('SIGTERM', () => daemon.shutdown(CLEANUP_ON_EXIT));
process.on('exit', releaseDaemonLock);

await daemon.connectLoop();
if (!MODE_ONCE) {
  daemon.startWatchers();
  log('Watching agy-loom.css & agy-loom.js for hot-reload (Ctrl+C to stop).');
}
