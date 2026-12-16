import { execFile } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Response, SidecarApp } from 'sidecar_sdk';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ROOT = path.resolve(__dirname, '..', '..');
const MANIFEST_PATH = path.join(PLUGIN_ROOT, 'plugin.json');
const STATE_PATH = path.join(PLUGIN_ROOT, 'runtime-state.json');
const REPO_SLUG = 'Sennlyn/agy-loom';
const RELEASES_API = `https://api.github.com/repos/${REPO_SLUG}/releases`;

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

function readPluginVersion() {
  try {
    if (fs.existsSync(MANIFEST_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
      if (typeof parsed?.version === 'string' && parsed.version.trim()) {
        return parsed.version.trim().replace(/^v/i, '');
      }
    }
  } catch (_) {}
  return '0.2.26-a';
}

function parseSemver(ver) {
  const clean = String(ver || '').trim().replace(/^v/i, '');
  const [core, ...preParts] = clean.split('-');
  const nums = core.split('.').map(n => Number.parseInt(n, 10) || 0);
  return {
    major: nums[0] || 0,
    minor: nums[1] || 0,
    patch: nums[2] || 0,
    pre: preParts.join('-')
  };
}

function compareSemver(a, b) {
  const pa = parseSemver(a);
  const pb = parseSemver(b);
  for (const k of ['major', 'minor', 'patch']) {
    if (pa[k] !== pb[k]) return pa[k] > pb[k] ? 1 : -1;
  }
  if (!pa.pre && !pb.pre) return 0;
  if (!pa.pre) return 1;
  if (!pb.pre) return -1;
  return pa.pre === pb.pre ? 0 : (pa.pre > pb.pre ? 1 : -1);
}

const DEFAULT_CONFIG = Object.freeze({
  enabled: true,
  smoothStream: true,
  defaultExpanded: true,
  collapseOnReply: true,
  showSpecialBadges: true,
  autoUpdate: false
});

const NO_STORE_HEADERS = { 'Cache-Control': 'no-store, no-cache, must-revalidate' };

function sanitizeConfig(raw = {}) {
  return {
    enabled: raw.enabled !== false,
    smoothStream: raw.smoothStream !== false,
    defaultExpanded: raw.defaultExpanded !== false,
    collapseOnReply: raw.collapseOnReply !== false,
    showSpecialBadges: raw.showSpecialBadges !== false,
    autoUpdate: raw.autoUpdate === true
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

const updateState = {
  checking: false,
  updating: false,
  currentVersion: readPluginVersion(),
  latestVersion: null,
  latestTag: null,
  hasUpdate: false,
  releaseUrl: null,
  releaseName: null,
  publishedAt: null,
  checkedAt: null,
  assetUrl: null,
  assetName: null,
  checksumUrl: null,
  lastResult: null,
  message: '',
  needsRestart: false
};

function getPublicUpdateState() {
  updateState.currentVersion = readPluginVersion();
  return {
    checking: updateState.checking,
    updating: updateState.updating,
    currentVersion: updateState.currentVersion,
    latestVersion: updateState.latestVersion,
    latestTag: updateState.latestTag,
    hasUpdate: updateState.hasUpdate,
    releaseUrl: updateState.releaseUrl,
    releaseName: updateState.releaseName,
    publishedAt: updateState.publishedAt,
    checkedAt: updateState.checkedAt,
    assetName: updateState.assetName,
    lastResult: updateState.lastResult,
    message: updateState.message,
    needsRestart: updateState.needsRestart
  };
}

function execAsync(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout: 30000, ...opts }, (err, stdout, stderr) => {
      if (err) reject(new Error(stderr?.trim() || err.message));
      else resolve({ stdout, stderr });
    });
  });
}

async function fetchJson(url, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': `agy-loom-panel/${readPluginVersion()}`
      }
    });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function fetchBuffer(url, timeoutMs = 25000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      redirect: 'follow',
      headers: { 'User-Agent': `agy-loom-panel/${readPluginVersion()}` }
    });
    if (!res.ok) throw new Error(`下载失败 (HTTP ${res.status})`);
    return Buffer.from(await res.arrayBuffer());
  } finally {
    clearTimeout(timer);
  }
}

function pickReleaseAssets(release) {
  const assets = Array.isArray(release?.assets) ? release.assets : [];
  const tarAsset = assets.find(a => /^agy-loom-.*\.tar\.gz$/i.test(a.name || ''));
  const zipAsset = assets.find(a => /^agy-loom-.*\.zip$/i.test(a.name || ''));
  const checksumAsset = assets.find(a => (a.name || '') === 'SHA256SUMS.txt');
  const preferred = process.platform === 'win32' ? (zipAsset || tarAsset) : (tarAsset || zipAsset);
  return {
    assetUrl: preferred?.browser_download_url || release?.tarball_url || release?.zipball_url || null,
    assetName: preferred?.name || `${release?.tag_name || 'latest'}.tar.gz`,
    checksumUrl: preferred ? (checksumAsset?.browser_download_url || null) : null
  };
}

async function checkForUpdates({ autoApply = false } = {}) {
  if (updateState.checking || updateState.updating) return getPublicUpdateState();
  updateState.checking = true;
  updateState.currentVersion = readPluginVersion();
  updateState.message = '正在检查 GitHub Releases...';

  try {
    let release = null;
    try {
      release = await fetchJson(`${RELEASES_API}/latest`);
    } catch (err) {
      if (err?.status === 404) {
        const list = await fetchJson(`${RELEASES_API}?per_page=5`);
        release = Array.isArray(list) ? list[0] : null;
      } else {
        throw err;
      }
    }

    if (!release || !release.tag_name) {
      throw new Error('未找到可用 Release');
    }

    const latestTag = String(release.tag_name).trim();
    const latestVersion = latestTag.replace(/^v/i, '');
    const hasUpdate = compareSemver(latestVersion, updateState.currentVersion) > 0;
    const picked = pickReleaseAssets(release);

    updateState.latestTag = latestTag;
    updateState.latestVersion = latestVersion;
    updateState.hasUpdate = hasUpdate;
    updateState.releaseUrl = release.html_url || `https://github.com/${REPO_SLUG}/releases/tag/${latestTag}`;
    updateState.releaseName = release.name || latestTag;
    updateState.publishedAt = release.published_at || null;
    updateState.checkedAt = Date.now();
    updateState.assetUrl = picked.assetUrl;
    updateState.assetName = picked.assetName;
    updateState.checksumUrl = picked.checksumUrl;
    updateState.lastResult = hasUpdate ? 'update_available' : 'up_to_date';
    updateState.message = hasUpdate
      ? `发现新版本 v${latestVersion}`
      : `当前已为最新版本 v${updateState.currentVersion}`;
  } catch (err) {
    updateState.checkedAt = Date.now();
    updateState.lastResult = 'error';
    updateState.message = `检查更新失败：${err.message}`;
  } finally {
    updateState.checking = false;
  }

  if (updateState.hasUpdate && autoApply) {
    return applyUpdate();
  }
  return getPublicUpdateState();
}

function findExtractedPluginRoot(dir) {
  if (fs.existsSync(path.join(dir, 'plugin.json'))) return dir;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const ent of entries) {
    if (ent.isDirectory()) {
      const candidate = path.join(dir, ent.name);
      if (fs.existsSync(path.join(candidate, 'plugin.json'))) return candidate;
    }
  }
  return null;
}

function copyTreeFiltered(srcDir, dstDir) {
  fs.mkdirSync(dstDir, { recursive: true });
  for (const ent of fs.readdirSync(srcDir, { withFileTypes: true })) {
    if (ent.name === 'runtime-state.json' || ent.name === '.git' || ent.name === '.DS_Store') continue;
    const srcPath = path.join(srcDir, ent.name);
    const dstPath = path.join(dstDir, ent.name);
    if (ent.isDirectory()) {
      copyTreeFiltered(srcPath, dstPath);
    } else if (ent.isFile()) {
      fs.copyFileSync(srcPath, dstPath);
    }
  }
}

async function applyUpdate() {
  if (updateState.updating) return getPublicUpdateState();
  if (!updateState.assetUrl) {
    await checkForUpdates({ autoApply: false });
  }
  if (!updateState.hasUpdate) {
    return getPublicUpdateState();
  }
  if (!updateState.assetUrl) {
    updateState.lastResult = 'error';
    updateState.message = '未找到可下载的 Release 安装包';
    return getPublicUpdateState();
  }

  updateState.updating = true;
  updateState.message = `正在下载 v${updateState.latestVersion}...`;
  let tmpDir = '';

  try {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agy-loom-upd-'));
    const archivePath = path.join(tmpDir, updateState.assetName || 'release.tar.gz');
    const extractDir = path.join(tmpDir, 'extracted');
    fs.mkdirSync(extractDir, { recursive: true });

    const archiveBuf = await fetchBuffer(updateState.assetUrl);

    if (updateState.checksumUrl) {
      const sumsBuf = await fetchBuffer(updateState.checksumUrl, 10000);
      const sumsText = sumsBuf.toString('utf8');
      const expectedLine = sumsText
        .split(/\r?\n/)
        .find(line => line.trim().endsWith(updateState.assetName));
      if (expectedLine) {
        const expectedHash = expectedLine.trim().split(/\s+/)[0].toLowerCase();
        const actualHash = crypto.createHash('sha256').update(archiveBuf).digest('hex').toLowerCase();
        if (expectedHash && actualHash !== expectedHash) {
          throw new Error('安装包 SHA-256 校验失败，已中止更新');
        }
      }
    }

    fs.writeFileSync(archivePath, archiveBuf);
    updateState.message = `正在安装 v${updateState.latestVersion}...`;

    if (/\.zip$/i.test(archivePath)) {
      if (process.platform === 'win32') {
        await execAsync('powershell', [
          '-NoProfile',
          '-Command',
          `Expand-Archive -Path '${archivePath.replace(/'/g, "''")}' -DestinationPath '${extractDir.replace(/'/g, "''")}' -Force`
        ]);
      } else {
        await execAsync('unzip', ['-oq', archivePath, '-d', extractDir]);
      }
    } else {
      await execAsync('tar', ['-xzf', archivePath, '-C', extractDir]);
    }

    const srcRoot = findExtractedPluginRoot(extractDir);
    if (!srcRoot) {
      throw new Error('更新包中未找到 plugin.json');
    }
    JSON.parse(fs.readFileSync(path.join(srcRoot, 'plugin.json'), 'utf8'));

    copyTreeFiltered(srcRoot, PLUGIN_ROOT);

    if (process.platform !== 'win32') {
      for (const rel of ['mcp-entry.mjs', 'injector.mjs', 'install-plugin.sh', 'agy-loom.sh']) {
        const fp = path.join(PLUGIN_ROOT, rel);
        if (fs.existsSync(fp)) fs.chmodSync(fp, 0o755);
      }
    }

    updateState.currentVersion = readPluginVersion();
    updateState.hasUpdate = false;
    updateState.lastResult = 'updated';
    updateState.needsRestart = true;
    updateState.message = `已更新至 v${updateState.currentVersion}，注入脚本将自动热重载`;

    await applyConfigToLivePages(readConfig()).catch(() => {});
  } catch (err) {
    updateState.lastResult = 'error';
    updateState.message = `更新失败：${err.message}`;
  } finally {
    updateState.updating = false;
    if (tmpDir) {
      try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch (_) {}
    }
  }

  return getPublicUpdateState();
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
      chains: document.querySelectorAll('.agyloom-sticky-dock').length || document.querySelectorAll('.agyloom-chain-root').length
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
    version: readPluginVersion(),
    config,
    cdpConnected: cdp.connected,
    targetCount: cdp.results.length,
    live: primary,
    update: getPublicUpdateState()
  };
}, 'GET');

app.api('/api/state', async (data) => {
  const current = readConfig();
  const next = writeConfig({ ...current, ...(data || {}) });
  if (!current.autoUpdate && next.autoUpdate) {
    checkForUpdates({ autoApply: true }).catch(() => {});
  }
  const pushRes = await applyConfigToLivePages(next);
  const cdp = await inspectLiveTelemetry();
  const primary = cdp.results.find(r => r.url?.startsWith('http://127.0.0.1:'))?.value || cdp.results[0]?.value || null;
  return {
    ok: true,
    version: readPluginVersion(),
    config: next,
    pushed: pushRes.results.length,
    live: primary,
    update: getPublicUpdateState()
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

app.api('/api/update', async () => {
  return { ok: true, update: getPublicUpdateState() };
}, 'GET');

app.api('/api/update', async (data) => {
  const action = String(data?.action || 'check');
  if (action === 'apply') {
    const state = await applyUpdate();
    return { ok: state.lastResult !== 'error', update: state };
  }
  const state = await checkForUpdates({ autoApply: false });
  return { ok: state.lastResult !== 'error', update: state };
}, 'POST');

setTimeout(() => {
  if (readConfig().autoUpdate) {
    checkForUpdates({ autoApply: true }).catch(() => {});
  }
}, 4000);

setInterval(() => {
  if (readConfig().autoUpdate) {
    checkForUpdates({ autoApply: true }).catch(() => {});
  }
}, 6 * 60 * 60 * 1000);

await app.run();
