#!/usr/bin/env node
/**
 * Zero-tool MCP stdio host supervisor for AgyLoom plugin.
 * - Started automatically by Antigravity when the plugin is enabled.
 * - Exposes 0 tools (0 context token cost) while supervising `injector.mjs`.
 * - Cleanly shuts down and restores official UI when disabled or exited.
 */

import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MANIFEST_PATH = path.join(__dirname, 'plugin.json');
const INJECTOR_PATH = path.join(__dirname, 'injector.mjs');

const SUPPORTED_MCP_VERSIONS = new Set([
  '2025-11-25',
  '2025-06-18',
  '2025-03-26',
  '2024-11-05'
]);
const DEFAULT_MCP_VERSION = '2025-03-26';

function readPluginVersion() {
  try {
    const raw = fs.readFileSync(MANIFEST_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (typeof parsed?.version === 'string' && parsed.version.trim()) {
      return parsed.version.trim();
    }
  } catch (_) {}
  return '0.2.24-a';
}

function writeJsonRpcResponse(payload, mode = 'line') {
  const json = JSON.stringify(payload);
  if (mode === 'lsp') {
    const body = Buffer.from(json, 'utf8');
    const header = Buffer.from(`Content-Length: ${body.length}\r\n\r\n`, 'ascii');
    process.stdout.write(Buffer.concat([header, body]));
  } else {
    process.stdout.write(`${json}\n`);
  }
}

function handleMcpMessage(msg, version) {
  if (!msg || typeof msg !== 'object') return null;
  if (!Object.prototype.hasOwnProperty.call(msg, 'id') || msg.id === undefined) {
    return null;
  }

  const id = msg.id;
  const method = String(msg.method || '');

  if (method === 'initialize') {
    const requested = String(msg.params?.protocolVersion || '').trim();
    const protocolVersion = SUPPORTED_MCP_VERSIONS.has(requested) ? requested : DEFAULT_MCP_VERSION;
    return {
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: {
          name: 'agy-loom-host',
          version
        }
      }
    };
  }

  if (method === 'ping') {
    return { jsonrpc: '2.0', id, result: {} };
  }
  if (method === 'tools/list') {
    return { jsonrpc: '2.0', id, result: { tools: [] } };
  }
  if (method === 'resources/list') {
    return { jsonrpc: '2.0', id, result: { resources: [] } };
  }
  if (method === 'resources/templates/list') {
    return { jsonrpc: '2.0', id, result: { resourceTemplates: [] } };
  }
  if (method === 'prompts/list') {
    return { jsonrpc: '2.0', id, result: { prompts: [] } };
  }

  return {
    jsonrpc: '2.0',
    id,
    error: { code: -32601, message: `Method not found: ${method}` }
  };
}

function isOneShotCliCommand(cmdLine) {
  const cmd = String(cmdLine || '').trim();
  if (!cmd) return false;
  const isAgy = /(?:^|[\s/\\"'])(?:agy|antigravity-cli)(?:\.exe)?(?:["'\s]|$)/i.test(cmd);
  if (!isAgy) return false;
  if (/(?:^|\s)(?:--hub\b|remote-control\b)/i.test(cmd)) return false;
  return /(?:^|\s)(?:-p\b|--print\b|--print-timeout\b|--output-format\b)/.test(cmd);
}

function readParentCmdAsync(ppid) {
  return new Promise((resolve) => {
    const pid = Number(ppid);
    if (!Number.isInteger(pid) || pid <= 1) return resolve('');
    execFile('ps', ['-o', 'command=', '-p', String(pid)], { timeout: 1500 }, (err, stdout) => {
      resolve(err ? '' : String(stdout || '').trim());
    });
  });
}

const serverVersion = readPluginVersion();
let framingMode = 'line';
let rawBuffer = Buffer.alloc(0);
let child = null;
let shuttingDown = false;
let restartTimer = null;

function spawnInjector() {
  if (shuttingDown || child) return;
  const rawDataDir = String(process.env.AGY_LOOM_PLUGIN_DATA || '').trim();
  const dataDir = rawDataDir && !/^\$\{[^}]+\}$/.test(rawDataDir) ? rawDataDir : '';
  const env = { ...process.env };
  if (dataDir) {
    env.AGYLOOM_PID_FILE = path.join(dataDir, 'injector.pid');
  }

  child = spawn(process.execPath, [INJECTOR_PATH, '--cleanup-on-exit', '--replace'], {
    cwd: __dirname,
    env,
    stdio: ['ignore', 'ignore', 'pipe']
  });

  child.stderr?.on('data', (chunk) => {
    process.stderr.write(`[agy-loom] ${chunk}`);
  });

  child.on('exit', () => {
    child = null;
    if (!shuttingDown) {
      restartTimer = setTimeout(spawnInjector, 2000);
    }
  });
}

async function shutdown() {
  if (shuttingDown) return;
  shuttingDown = true;
  clearTimeout(restartTimer);

  if (child) {
    const proc = child;
    child = null;
    await new Promise((resolve) => {
      const killTimer = setTimeout(() => {
        try { proc.kill('SIGKILL'); } catch (_) {}
        resolve();
      }, 2500);
      proc.once('exit', () => {
        clearTimeout(killTimer);
        resolve();
      });
      try { proc.kill('SIGTERM'); } catch (_) {
        clearTimeout(killTimer);
        resolve();
      }
    });
  }
  process.exit(0);
}

function drainInput() {
  const MAX_HEADER = 8192;
  const MAX_BODY = 1024 * 1024;
  while (rawBuffer.length > 0) {
    const preview = rawBuffer.subarray(0, Math.min(rawBuffer.length, 64)).toString('utf8');
    if (/^Content-Length:/i.test(preview.trimStart())) {
      framingMode = 'lsp';
      const crlf = rawBuffer.indexOf('\r\n\r\n');
      const lf = crlf < 0 ? rawBuffer.indexOf('\n\n') : -1;
      const headerEnd = crlf >= 0 ? crlf : lf;
      const sepLen = crlf >= 0 ? 4 : 2;
      if (headerEnd < 0) {
        if (rawBuffer.length > MAX_HEADER) rawBuffer = Buffer.alloc(0);
        return;
      }
      const headerStr = rawBuffer.subarray(0, headerEnd).toString('utf8');
      const m = headerStr.match(/Content-Length:\s*(\d+)/i);
      if (!m) {
        rawBuffer = rawBuffer.subarray(headerEnd + sepLen);
        continue;
      }
      const len = Number(m[1]);
      if (!Number.isSafeInteger(len) || len < 0 || len > MAX_BODY) {
        rawBuffer = Buffer.alloc(0);
        return;
      }
      const total = headerEnd + sepLen + len;
      if (rawBuffer.length < total) return;
      const bodyStr = rawBuffer.subarray(headerEnd + sepLen, total).toString('utf8');
      rawBuffer = rawBuffer.subarray(total);
      try {
        const res = handleMcpMessage(JSON.parse(bodyStr), serverVersion);
        if (res) writeJsonRpcResponse(res, 'lsp');
      } catch (_) {}
      continue;
    }

    const nl = rawBuffer.indexOf(0x0a);
    if (nl < 0) {
      if (rawBuffer.length > MAX_BODY) rawBuffer = Buffer.alloc(0);
      return;
    }
    const line = rawBuffer.subarray(0, nl).toString('utf8').trim();
    rawBuffer = rawBuffer.subarray(nl + 1);
    if (!line) continue;
    try {
      const res = handleMcpMessage(JSON.parse(line), serverVersion);
      if (res) writeJsonRpcResponse(res, framingMode);
    } catch (_) {}
  }
}

process.stdin.on('data', (chunk) => {
  const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
  rawBuffer = rawBuffer.length === 0 ? buf : Buffer.concat([rawBuffer, buf]);
  drainInput();
});

process.stdin.on('end', shutdown);
process.stdin.on('close', shutdown);
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
process.stdin.resume();

readParentCmdAsync(process.ppid).then((cmd) => {
  if (!shuttingDown && !isOneShotCliCommand(cmd)) {
    spawnInjector();
  }
});
