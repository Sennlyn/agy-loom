(() => {
  const GLOBAL_KEY = '__agyLoomUI';

  if (window.__almaThoughtUI && typeof window.__almaThoughtUI.destroy === 'function') {
    try { window.__almaThoughtUI.destroy(); } catch (_) {}
  }
  document.querySelectorAll('[data-alma-owned="1"]').forEach(el => el.remove());
  ['data-alma-native-hidden','data-alma-replaced-turn','data-alma-theme','data-alma-mode','data-alma-reveal','data-alma-step-pending','data-alma-enter','data-alma-pulse'].forEach(a => {
    document.querySelectorAll('[' + a + ']').forEach(el => el.removeAttribute(a));
  });

  if (window[GLOBAL_KEY] && typeof window[GLOBAL_KEY].destroy === 'function') {
    try {
      window[GLOBAL_KEY].destroy({ keepStyle: true });
    } catch (_) {}
  }

  const NOISE_TOOLS = new Set([
    'update_focus',
    'update_steps',
    'task_boundary',
    'notify_user'
  ]);

  const MAX_VISIBLE_ICONS = 7;
  const MAX_GLOBAL_MAP_ENTRIES = 180;
  const turnTimingStore = window.__agyLoomTurnTimingStore || (window.__agyLoomTurnTimingStore = new Map());
  const respTimingStore = new WeakMap();
  const parsedStepCache = new WeakMap();
  const textDecoder = new TextDecoder('utf-8', { fatal: false });
  const STORAGE_KEY_CONFIG = 'agyLoom:config';
  const STORAGE_KEY_ENABLED = 'agyLoom:enabled';
  let configVersion = 1;

  function pruneMapBounded(map, maxSize = MAX_GLOBAL_MAP_ENTRIES) {
    if (!map || map.size <= maxSize) return;
    const excess = map.size - maxSize;
    let removed = 0;
    for (const k of map.keys()) {
      map.delete(k);
      if (++removed >= excess) break;
    }
  }

  function setAttrIfChanged(el, name, val) {
    if (el.getAttribute(name) !== val) el.setAttribute(name, val);
  }

  function removeAttrIfPresent(el, name) {
    if (el.hasAttribute(name)) el.removeAttribute(name);
  }

  const DEFAULT_CONFIG = {
    enabled: true,
    smoothStream: true,
    defaultExpanded: true,
    collapseOnReply: true,
    showSpecialBadges: true
  };

  function sanitizeConfig(raw = {}) {
    return {
      enabled: raw.enabled !== false,
      smoothStream: raw.smoothStream !== false,
      defaultExpanded: raw.defaultExpanded !== false,
      collapseOnReply: raw.collapseOnReply !== false,
      showSpecialBadges: raw.showSpecialBadges !== false
    };
  }

  function readInitialConfig() {
    let base = { ...DEFAULT_CONFIG };
    try {
      const legacy = localStorage.getItem(STORAGE_KEY_ENABLED);
      if (legacy === 'false') base.enabled = false;
      const saved = localStorage.getItem(STORAGE_KEY_CONFIG);
      if (saved) base = { ...base, ...JSON.parse(saved) };
    } catch (_) {}
    if (window.__agyLoomBootConfig && typeof window.__agyLoomBootConfig === 'object') {
      base = { ...base, ...window.__agyLoomBootConfig };
    }
    return sanitizeConfig(base);
  }

  function persistConfigLocal(cfg) {
    try {
      localStorage.setItem(STORAGE_KEY_ENABLED, cfg.enabled ? 'true' : 'false');
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(cfg));
    } catch (_) {}
  }

  let loomConfig = readInitialConfig();
  let loomEnabled = loomConfig.enabled;
  persistConfigLocal(loomConfig);
  document.documentElement.setAttribute('data-agyloom-mode', loomEnabled ? 'enhanced' : 'official');

  const THINK_SPARK_PATH = 'M12 1.2c.25 0 .47.17.53.41c.21.79.48 1.56.8 2.31c1.23 2.86 3.39 5.02 6.25 6.25c.75.32 1.52.59 2.31.8c.24.06.41.28.41.53s-.17.47-.41.53a16 16 0 0 0-2.31.8c-2.86 1.23-5.02 3.39-6.25 6.25c-.32.75-.59 1.52-.8 2.31a.55.55 0 0 1-.53.41a.55.55 0 0 1-.53-.41a16 16 0 0 0-.8-2.31c-1.23-2.86-3.39-5.02-6.25-6.25a16 16 0 0 0-2.31-.8A.55.55 0 0 1 1.2 12c0-.25.17-.47.41-.53c.79-.21 1.56-.48 2.31-.8c2.86-1.23 5.02-3.39 6.25-6.25c.32-.75.59-1.52.8-2.31c.06-.24.28-.41.53-.41Z';

  const MAT_PATHS = {
    terminal: 'M172.31-180Q142-180 121-201t-21-51.31V-707.69Q100-738 121-759t51.31-21H787.69Q818-780 839-759t21,51.31v455.38Q860-222 839-201t-51.31,21H172.31Zm0-60H787.69q4.62,0 8.46-3.85t3.85-8.46V-640H160v387.69q0,4.62 3.85,8.46t8.46,3.85ZM300-294.23L258.23-336l103-104l-104-104L300-585.77L445.77-440L300-294.23ZM490-290v-60H710v60H490Z',
    read: 'M330-250H630v-60H330v60Zm0-160H630v-60H330v60ZM252.31-100Q222-100 201-121t-21-51.31V-787.69Q180-818 201-839t51.31-21H570L780-650v477.69Q780-142 759-121t-51.31,21H252.31ZM540-620V-800H252.31q-4.62,0-8.46,3.85T240-787.69v615.38q0,4.62 3.85,8.46t8.46,3.85H707.69q4.62,0 8.46-3.85t3.85-8.46V-620H540Z',
    write: 'M200-200h50.46L659.92-609.46l-50.46-50.46L200-250.46V-200Zm-60,60V-275.38L667.62-802.77q9.07-8.24 20.04-12.74T710.65-820t23.31,4.27t19.97,13.58l48.85,49.46q9.31,8.69 13.27,20T820-710.07q0,12.07-4.12,23.03T802.77-667L275.38-140H140ZM760.38-710.15l-50.23-50.23l50.23,50.23Z',
    skill: 'M740-616.16L697.69-710l-93.84-42.31l93.84-42.31L740-888.46l42.31,93.84l93.84,42.31L782.31-710L740-616.16Zm0,544.61l-42.31-93.84l-93.84-42.31L697.69-250L740-343.84L782.31-250l93.84,42.31l-93.84,42.31L740-71.54ZM355.38-208.47L270.77-395.39L83.85-480l186.92-84.61l84.61-186.92L440-564.61L626.92-480L440-395.39L355.38-208.47Zm0-145.53l40-86l86-40l-86-40l-40-86l-40,86l-86,40l86,40l40,86Z',
    mcp: 'M208.85-197.69H713.46q3.85,0 6.35-2.69t2.5-6.54V-383.23l36.92-15.85q18.31-6.85 29.54-23.54T800-461.15q0-21.62-11.23-38.42t-29.54-24.04l-36.92-15.23V-715.38q0-4.23-2.5-6.73t-6.35-2.5H534.92l-7.31-51.08q-3.77-25.85-22.38-43.92t-44.08-18.08q-26.08,0-44.69,18.08t-22.38,43.92l-7.31,51.08H208.46q-3.46,0-5.96,2.5t-2.5,6.73V-624q51.77,17.15 84.15,62.04t32.38,100.81q0,57.31-32.19,102.19T200-297.69v90.77q0,3.85 2.5,6.54t6.35,2.69Zm0,60q-29,0-48.92-20.12T140-206.92V-347q48-1.54 82.27-33.58t34.27-80.58q0-45.62-34.46-78.12T140-575.69V-715.38q0-28.77 20.04-49t48.42-20.23H334.69q6.62-47.92 42.15-80.5t84.31-32.58q48.15,0 83.69,32.58t42.77,80.5H713.46q28.38,0 48.61,20.23t20.23,49v136.69q34.85,14.15 56.27,46.23T860-461.15q0,39.08-21.42,70.96t-56.27,46.58v136.69q0,29-20.23,49.11t-48.61,20.12H208.85Z',
    web: 'M332.5-129.96q-69.35-29.96-120.96-81.58T129.96-332.5T100-480.31t29.96-147.5t81.58-120.65T332.5-830.04T480.31-860t147.5,29.96t120.65,81.58t81.58,120.65T860-480.31T830.04-332.5T748.46-211.54T627.81-129.96T480.31-100T332.5-129.96ZM480-160.85q30.62-40.62 51.54-81.92t34.08-90.31H394.38q13.92,50.54 34.46,91.85T480-160.85Zm-77.46-11q-23-33-41.31-75.04t-28.46-86.19H197.08q31.69,62.31 85,104.69t120.46,56.54Zm154.92,0Q624.61-186 677.92-228.38t85-104.69H627.23q-12.08,44.54-30.39,86.58t-39.39,74.65ZM171.92-393.08H320.62q-3.77-22.31-5.46-43.73T313.46-480t1.69-43.19t5.46-43.73H171.92q-5.77,20.38-8.85,42.38T160-480t3.08,44.54t8.85,42.38Zm208.69,0H579.39q3.77-22.31 5.46-43.35T586.54-480t-1.69-43.58t-5.46-43.35H380.61q-3.77,22.31-5.46,43.35T373.46-480t1.69,43.58t5.46,43.35Zm258.77,0H788.08q5.77-20.38 8.85-42.38T800-480t-3.08-44.54t-8.85-42.38H639.38q3.77,22.31 5.46,43.73T646.54-480t-1.69,43.19t-5.46,43.73ZM627.23-626.92H762.92Q730.85-690 678.5-731.62T557.46-788.54q23,34.92 40.92,76.39t28.85,85.23Zm-232.85,0H565.62q-13.92-50.15-35.04-92.42T480-799.15q-29.46,37.54-50.58,79.81t-35.04,92.42Zm-197.31,0H332.77q10.92-43.77 28.85-85.23t40.92-76.39q-69.08,15.31-121.23,57.12t-84.23,104.5Z',
    agent: 'M180-140V-320.85q0-29.84 21.24-51.03t51.07-21.19H707.69q29.83,0 51.07,21.24T780-320.77V-140H180ZM365.77-448.46q-77.09,0-131.43-54.34T180-634.23t54.34-131.43T365.77-820H594.23q77.09,0 131.43,54.34T780-634.23T725.66-502.8T594.23-448.46H365.77ZM240-200H720V-320.77q0-5.39-3.46-8.85t-8.85-3.46H252.31q-5.39,0-8.85,3.46T240-320.77V-200ZM365.77-508.46H594.23q52.69,0 89.23-36.54T720-634.23t-36.54-89.23T594.23-760H365.77q-52.69,0-89.23,36.54T240-634.23T276.54-545t89.23,36.54Zm24.65-101.1q9.96-9.95 9.96-24.65t-9.95-24.67t-24.65-9.96t-24.67,9.95t-9.96,24.65t9.95,24.67t24.65,9.96t24.67-9.95Zm228.46,0q9.96-9.95 9.96-24.65t-9.95-24.67t-24.65-9.96t-24.67,9.95t-9.96,24.65t9.95,24.67t24.65,9.96t24.67-9.95Z',
    question: 'M477.92-295.77q17.15,0 28.96-11.81t11.81-28.96T506.88-365.5t-28.96-11.81T448.96-365.5t-11.81,28.96t11.81,28.96t28.96,11.81ZM449.62-439h56.31q0.38-15.08 2.08-25.92T514.69-486t12.69-19.73t20.54-22.35q31.92-31.92 45.65-54.27t13.73-50.81q0-49.92-34.08-80.5t-87.77-30.58q-48.85,0-83.5,24.88t-49.27,64.81l51.38,20.61q8.54-25.46 28.38-41.58t49.77-16.12q32.39,0 50.58,17.58T551-631.31q0,18.54-11,36.38t-33.92,38.54q-15.85,14-26.35,27.12t-17.5,26.96t-9.81,28.81T449.62-439ZM480-68.46L368.46-180H212.31Q182-180 161-201t-21-51.31V-787.69Q140-818 161-839t51.31-21H747.69Q778-860 799-839t21,51.31v535.38Q820-222 799-201t-51.31,21H591.54L480-68.46ZM212.31-240H392.77L480-152.77L567.23-240H747.69q5.39,0 8.85-3.46t3.46-8.85V-787.69q0-5.39-3.46-8.85T747.69-800H212.31q-5.39,0-8.85,3.46T200-787.69v535.38q0,5.39 3.46,8.85t8.85,3.46Z',
    other: 'M450-130V-350h60v80H830v60H510v80H450ZM130-210v-60H350v60H130ZM290-370v-80H130v-60H290v-80h60v220H290Zm160-80v-60H830v60H450ZM610-610V-830h60v80H830v60H670v80H610ZM130-690v-60H510v60H130Z',
    filter: 'M411.15-260v-60H548.46v60H411.15Zm-155-190v-60H703.46v60H256.16ZM140-640v-60H820v60H140Z',
    chevronDown: 'M480-357.85L253.85-584L296-626.15l184,184l184-184L706.15-584L480-357.85Z'
  };

  function matIconSvg(pathD) {
    return `<svg class="agyloom-mat-svg" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${pathD}"/></svg>`;
  }

  const ICONS = {
    terminal: matIconSvg(MAT_PATHS.terminal),
    read: matIconSvg(MAT_PATHS.read),
    write: matIconSvg(MAT_PATHS.write),
    skill: matIconSvg(MAT_PATHS.skill),
    mcp: matIconSvg(MAT_PATHS.mcp),
    web: matIconSvg(MAT_PATHS.web),
    agent: matIconSvg(MAT_PATHS.agent),
    question: matIconSvg(MAT_PATHS.question),
    thinking: `<span class="agyloom-spark-glyph" aria-hidden="true"><svg class="agyloom-spark-solid" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${THINK_SPARK_PATH}"/></svg><span class="agyloom-spark-prism"></span></span>`,
    other: matIconSvg(MAT_PATHS.other),
    chevron: `<svg class="agyloom-header-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${MAT_PATHS.chevronDown}"/></svg>`,
    thinkChevron: `<svg class="agyloom-think-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${MAT_PATHS.chevronDown}"/></svg>`,
    toolChevron: `<svg class="agyloom-tool-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${MAT_PATHS.chevronDown}"/></svg>`,
    filter: matIconSvg(MAT_PATHS.filter)
  };

  const VERB_MAP = {
    Run: 'Run',
    Ran: 'Ran',
    Running: 'Running',
    Analyze: 'Analyze',
    Analyzed: 'Analyzed',
    Analyzing: 'Analyzing',
    View: 'View',
    Viewed: 'Viewed',
    Viewing: 'Viewing',
    Read: 'Read',
    Reading: 'Reading',
    Edit: 'Edit',
    Edited: 'Edited',
    Editing: 'Editing',
    Create: 'Create',
    Created: 'Created',
    Creating: 'Creating',
    Write: 'Write',
    Wrote: 'Wrote',
    Writing: 'Writing',
    Search: 'Search',
    Searched: 'Searched',
    Searching: 'Searching',
    List: 'List',
    Listed: 'Listed',
    Listing: 'Listing',
    Check: 'Check',
    Checked: 'Checked',
    Checking: 'Checking'
  };

  function safeParseJson(str) {
    if (!str || typeof str !== 'string') return null;
    try { return JSON.parse(str); } catch (_) { return null; }
  }

  function prettyJson(val) {
    if (!val) return '';
    if (typeof val === 'string') {
      const parsed = safeParseJson(val.trim());
      if (parsed !== null) return JSON.stringify(parsed, null, 2);
      return val.trim();
    }
    try { return JSON.stringify(val, null, 2); } catch (_) { return String(val); }
  }

  function formatBytes(bytes) {
    const n = Number(bytes);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(1)} MB`;
  }

  function tsToMs(ts) {
    if (!ts || typeof ts.seconds === 'undefined') return 0;
    return Number(ts.seconds) * 1000 + Math.floor(Number(ts.nanos || 0) / 1e6);
  }

  function formatElapsedMs(ms) {
    if (!Number.isFinite(ms) || ms <= 0) return '';
    if (ms < 1000) return `${Math.round(ms)}ms`;
    return `${(ms / 1000).toFixed(1)}s`;
  }

  function formatDurationSec(sec) {
    const n = Number(sec);
    if (!Number.isFinite(n) || n <= 0) return '';
    if (n < 60) return `${Math.round(n)}s`;
    const m = Math.floor(n / 60);
    const s = Math.round(n % 60);
    return s > 0 ? `${m}m ${s}s` : `${m}m`;
  }

  function saveScrollSnapshot() {
    const vp = document.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    const distFromBottom = Math.max(0, vp.scrollHeight - vp.scrollTop);
    const atBottom = (vp.scrollHeight - vp.clientHeight - vp.scrollTop) < 64;
    window.__agyLoomSavedScroll = {
      href: location.href,
      atBottom,
      distFromBottom,
      ts: Date.now()
    };
  }

  function restoreScrollSnapshot() {
    const saved = window.__agyLoomSavedScroll;
    if (!saved) return;
    delete window.__agyLoomSavedScroll;
    if (saved.href !== location.href || (Date.now() - saved.ts > 4000)) return;
    const vp = document.querySelector('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    const targetTop = saved.atBottom
      ? Math.max(0, vp.scrollHeight - vp.clientHeight)
      : Math.max(0, vp.scrollHeight - saved.distFromBottom);
    isApplyingOwnScroll = true;
    try {
      vp.scrollTop = targetTop;
      renderedScrollTop = targetTop;
    } finally {
      isApplyingOwnScroll = false;
    }
  }

  function getReactFiber(el) {
    if (!el) return null;
    const keys = Object.keys(el);
    for (let i = 0; i < keys.length; i++) {
      if (keys[i].startsWith('__reactFiber$')) return el[keys[i]];
    }
    return null;
  }

  function parseOpaqueBgLuminance(el) {
    if (!el) return null;
    const bg = getComputedStyle(el).backgroundColor;
    if (!bg || bg === 'transparent') return null;
    const m = bg.match(/\d+(\.\d+)?/g);
    if (!m || m.length < 3) return null;
    const alpha = m.length >= 4 ? Number(m[3]) : 1;
    if (!Number.isFinite(alpha) || alpha < 0.85) return null;
    const lum = 0.2126 * Number(m[0]) + 0.7152 * Number(m[1]) + 0.0722 * Number(m[2]);
    return { bg, lum };
  }

  let lastThemeName = '';
  let lastThemeSurface = '';
  let themeDirty = true;
  let lastThemeCheckTs = 0;

  function syncTheme(force = false) {
    const now = performance.now();
    if (!force && !themeDirty && lastThemeName && (now - lastThemeCheckTs < 10000)) {
      return;
    }
    themeDirty = false;
    lastThemeCheckTs = now;

    const root = document.documentElement;
    const body = document.body;
    try {
      const probeStart =
        document.querySelector('[data-testid="agent-response"]') ||
        document.querySelector('.agyloom-chain-root') ||
        body;
      const candidates = [];
      for (let el = probeStart; el; el = el.parentElement) {
        candidates.push(el);
      }
      for (const sel of ['.monaco-workbench', '#root', '#app', 'body', 'html']) {
        const node = document.querySelector(sel);
        if (node && !candidates.includes(node)) candidates.push(node);
      }
      for (const el of candidates) {
        const info = parseOpaqueBgLuminance(el);
        if (info) {
          const nextTheme = info.lum < 128 ? 'dark' : 'light';
          if (lastThemeName !== nextTheme) {
            lastThemeName = nextTheme;
            root.dataset.agyloomTheme = nextTheme;
          }
          if (lastThemeSurface !== info.bg) {
            lastThemeSurface = info.bg;
            root.style.setProperty('--agyloom-surface', info.bg);
          }
          return;
        }
      }
    } catch (_) {}

    const isLightClass =
      root.classList.contains('light') ||
      body?.classList.contains('vscode-light') ||
      root.dataset.theme === 'light';
    const isDarkClass =
      root.classList.contains('dark') ||
      body?.classList.contains('vscode-dark') ||
      body?.classList.contains('vscode-high-contrast') ||
      root.dataset.theme === 'dark';

    const isDark = isLightClass
      ? false
      : (isDarkClass || window.matchMedia('(prefers-color-scheme: dark)').matches);
    const nextTheme = isDark ? 'dark' : 'light';
    if (lastThemeName !== nextTheme) {
      lastThemeName = nextTheme;
      root.dataset.agyloomTheme = nextTheme;
    }
    if (lastThemeSurface !== '') {
      lastThemeSurface = '';
      root.style.removeProperty('--agyloom-surface');
    }
  }

  function formatMcpDisplay(serverName, toolName) {
    const server = (serverName || '').trim();
    const tool = (toolName || '').trim();
    if (tool.includes('__')) {
      const [sub, fn] = tool.split('__', 2);
      const shortSub = sub.replace(/_mcp$/i, '');
      return {
        shortLabel: `${shortSub}:${fn}`,
        fullLabel: server ? `${server} / ${tool}` : tool,
        key: `mcp:${tool}`
      };
    }
    let shortServer = server.replace(/_mcp$/i, '');
    if (shortServer.length > 22 && shortServer.includes('_')) {
      const parts = shortServer.split('_');
      shortServer = parts.slice(-2).join('_');
    }
    const shortLabel = shortServer && tool ? `${shortServer}:${tool}` : (tool || shortServer || 'mcp');
    const fullLabel = server && tool ? `${server} / ${tool}` : shortLabel;
    return { shortLabel, fullLabel, key: `mcp:${server}:${tool}` };
  }

  function extractProtobufStrings(u8) {
    if (!(u8 instanceof Uint8Array) || u8.length === 0) return [];
    const results = [];

    const tryWalk = (buf, depth, sink) => {
      if (depth > 6) return false;
      let i = 0;
      const local = [];
      while (i < buf.length) {
        let tag = 0, shift = 0, b = 0;
        do {
          if (i >= buf.length || shift > 35) return false;
          b = buf[i++];
          tag |= (b & 0x7f) << shift;
          shift += 7;
        } while (b & 0x80);
        const wireType = tag & 0x07;
        const fieldNo = tag >>> 3;
        if (fieldNo <= 0) return false;

        if (wireType === 0) {
          let s = 0;
          while (true) {
            if (i >= buf.length || s > 70) return false;
            if ((buf[i++] & 0x80) === 0) break;
            s += 7;
          }
        } else if (wireType === 1) {
          if (i + 8 > buf.length) return false;
          i += 8;
        } else if (wireType === 5) {
          if (i + 4 > buf.length) return false;
          i += 4;
        } else if (wireType === 2) {
          let len = 0, s = 0;
          do {
            if (i >= buf.length || s > 28) return false;
            b = buf[i++];
            len |= (b & 0x7f) << s;
            s += 7;
          } while (b & 0x80);
          if (len < 0 || i + len > buf.length) return false;
          const slice = buf.subarray(i, i + len);
          i += len;

          const subOut = [];
          const isNestedMsg = len >= 2 && depth < 5 && tryWalk(slice, depth + 1, subOut) && subOut.length > 0;
          if (isNestedMsg) {
            for (const item of subOut) local.push(item);
          } else if (len > 0) {
            const txt = textDecoder.decode(slice);
            if (!/[\uFFFD\x00-\x08\x0b-\x1f]/.test(txt)) {
              const cleaned = txt.trim();
              if (
                cleaned &&
                !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(cleaned) &&
                !/^[0-9a-f]{32}$/i.test(cleaned) &&
                !/^call_[0-9a-zA-Z_-]{8,}$/.test(cleaned) &&
                cleaned !== 'ask_question'
              ) {
                local.push(cleaned);
              }
            }
          }
        } else {
          return false;
        }
      }
      for (const item of local) sink.push(item);
      return true;
    };

    if (!tryWalk(u8, 0, results)) {
      return decodePayloadStrings(u8)
        .map(s => s.trim())
        .filter(s => s.length >= 2 && !/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(s) && !/^call_[0-9a-zA-Z_-]{8,}$/.test(s));
    }
    return results;
  }

  function decodePayloadStrings(u8) {
    if (!(u8 instanceof Uint8Array) || u8.length === 0) return [];
    const slice = u8.length > 16384 ? u8.subarray(0, 16384) : u8;
    const raw = textDecoder.decode(slice);
    return raw.match(/[\x20-\x7e\u4e00-\u9fff\n\r\t]{3,}/g) || [];
  }

  function detectSkillFromUriOrPayload(uri, u8) {
    if (uri) {
      const m = uri.match(/skills\/([^/\s]+)\/SKILL\.md/i) || uri.match(/\/([^/\s]+)\/SKILL\.md/i);
      if (m) return m[1].replace(/_/g, '-');
    }
    if (u8 instanceof Uint8Array && u8.length > 0) {
      const slice = u8.length > 4096 ? u8.subarray(0, 4096) : u8;
      const decoded = textDecoder.decode(slice);
      const m = decoded.match(/skills\/([^/\x00-\x1f"'\s]+)\/SKILL\.md/i) ||
        decoded.match(/\/([^/\x00-\x1f"'\s]+)\/SKILL\.md/i);
      if (m) return m[1].replace(/_/g, '-');
    }
    return null;
  }

  function extractMcpOutputFromPayload(u8) {
    const runs = decodePayloadStrings(u8);
    const candidates = runs.filter(s => {
      const t = s.trim();
      if (!t || t.length < 2) return false;
      if (/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(t)) return false;
      if (/^[0-9a-f]{32}$/i.test(t)) return false;
      if (/^call_\d+$/.test(t)) return false;
      return true;
    });
    if (!candidates.length) return '';
    const jsonLike = candidates.filter(s => s.trim().startsWith('{') || s.trim().startsWith('[') || s.includes('\n'));
    if (jsonLike.length) return prettyJson(jsonLike[jsonLike.length - 1]);
    return candidates[candidates.length - 1].trim();
  }

  function basenameFromUri(uri) {
    if (!uri) return '';
    try {
      const decoded = decodeURIComponent(uri);
      const clean = decoded.replace(/^file:\/\//, '');
      const parts = clean.split('/').filter(Boolean);
      return parts.length ? parts[parts.length - 1] : clean;
    } catch (_) {
      const parts = String(uri).split('/').filter(Boolean);
      return parts.length ? parts[parts.length - 1] : String(uri);
    }
  }

  function decodeFilePath(uri) {
    if (!uri) return '';
    try { return decodeURIComponent(String(uri).replace(/^file:\/\//, '')); } catch (_) { return String(uri); }
  }

  function classifyCategory(rawName) {
    const lower = (rawName || '').toLowerCase();
    if (lower === 'ask_question') return 'question';
    if (/^(run_command|command_status|send_command_input|manage_task|schedule)$/.test(lower) || lower.includes('terminal') || lower.includes('shell')) return 'terminal';
    if (/^(write_file|edit_file|replace_file_content|multi_replace_file_content|write_to_file|delete_file)$/.test(lower) || lower.includes('write') || lower.includes('edit')) return 'write';
    if (/^(read_file|view_file|view_file_outline|view_code_item|list_dir|find_by_name|grep_search|read_terminal)$/.test(lower) || lower.includes('read') || lower.includes('list') || lower.includes('find') || lower.includes('grep')) return 'read';
    if (/^(search_web|read_url_content|fetch|browser)/.test(lower) || lower.includes('web') || lower.includes('browser') || lower.includes('search')) return 'web';
    if (/^(invoke_subagent|define_subagent|manage_subagents|send_message|run_workflow|swarm)$/.test(lower) || lower.includes('agent') || lower.includes('swarm')) return 'agent';
    return 'other';
  }

  function getTrajectoryMetaForResponse(respEl) {
    if (!respEl) return null;
    let f = getReactFiber(respEl);
    for (let i = 0; i < 25 && f; i++) {
      const mp = f.memoizedProps;
      if (mp && Array.isArray(mp.trajectorySteps)) {
        return {
          isRunning: mp.isRunning === true,
          status: mp.status,
          continuesIntoNextTurn: Boolean(mp.continuesIntoNextTurn),
          pendingUserInputs: Array.isArray(mp.pendingUserInputs) ? mp.pendingUserInputs : [],
          cascadeId: mp.cascadeId || null
        };
      }
      f = f.return;
    }
    return null;
  }

  function extractStepsForResponse(respEl) {
    const anchors = Array.from(respEl.querySelectorAll('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]'));
    const anchor = anchors[0] || respEl.querySelector('[data-testid="thinking-collapsible-trigger"]') || null;
    let collected = [];
    const seenStepRefs = new Set();

    const pushSteps = (arr) => {
      for (const s of arr) {
        if (!s || typeof s !== 'object' || seenStepRefs.has(s)) continue;
        seenStepRefs.add(s);
        collected.push(s);
      }
    };

    for (const a of anchors) {
      let fiber = getReactFiber(a);
      for (let i = 0; i < 16 && fiber; i++) {
        const mp = fiber.memoizedProps;
        if (mp && typeof mp === 'object') {
          if (Array.isArray(mp.planSteps) && mp.planSteps.length > 0) {
            pushSteps(mp.planSteps);
            break;
          }
          if (mp.segment && Array.isArray(mp.segment.steps) && mp.segment.steps.length > 0) {
            pushSteps(mp.segment.steps);
            break;
          }
        }
        fiber = fiber.return;
      }
    }

    // If a turn has no worked-for/tool-group collapsible (e.g. thinking-only + reply),
    // inspect the thinking-collapsible-trigger's own React step instead of leaking latest turn's steps.
    if (collected.length === 0) {
      const thinkTriggers = respEl.querySelectorAll('[data-testid="thinking-collapsible-trigger"]');
      for (const trig of thinkTriggers) {
        let fiber = getReactFiber(trig);
        for (let i = 0; i < 14 && fiber; i++) {
          const mp = fiber.memoizedProps;
          if (mp && typeof mp === 'object') {
            if (Array.isArray(mp.planSteps) && mp.planSteps.length > 0) {
              pushSteps(mp.planSteps);
              break;
            }
            if (mp.segment && Array.isArray(mp.segment.steps) && mp.segment.steps.length > 0) {
              pushSteps(mp.segment.steps);
              break;
            }
            if (mp.step && typeof mp.step === 'object' && mp.step.step) {
              pushSteps([mp.step]);
              break;
            }
          }
          fiber = fiber.return;
        }
      }
    }

    const allResponses = document.querySelectorAll('[data-testid="agent-response"]');
    const isLatestResp = allResponses.length > 0 && allResponses[allResponses.length - 1] === respEl;

    if (isLatestResp) {
      let f = getReactFiber(respEl);
      for (let i = 0; i < 20 && f; i++) {
        const mp = f.memoizedProps;
        if (mp && Array.isArray(mp.trajectorySteps) && mp.trajectorySteps.length > 0) {
          const all = mp.trajectorySteps;
          let lastUserIdx = -1;
          for (let j = all.length - 1; j >= 0; j--) {
            if (all[j]?.step?.case === 'userInput') {
              lastUserIdx = j;
              break;
            }
          }
          const latestTurnSteps = all.slice(lastUserIdx + 1);
          if (latestTurnSteps.length >= collected.length) {
            return { steps: latestTurnSteps, anchorBtn: anchor, anchors };
          }
          break;
        }
        f = f.return;
      }
    }

    if (collected.length > 0) {
      return { steps: collected, anchorBtn: anchor, anchors };
    }

    return { steps: [], anchorBtn: anchor, anchors };
  }

  function buildToolItem(st, rawName, argsObj, fallbackId, plannerTc = null) {
    const sri = st?.step?.value?.result?.stepRenderInfo;
    if (sri?.hidden === true || NOISE_TOOLS.has(rawName)) return null;

    const status = st?.status; // 1 = pending/running, 2 = running, 3 = done
    const isRunning = status === 1 || status === 2;
    const payloadBytes = st?.step?.value?.result?.payload?.value;
    const canCacheStep = Boolean(st && typeof st === 'object' && !isRunning && status !== undefined);
    if (canCacheStep) {
      const cached = parsedStepCache.get(st);
      if (cached && cached.status === status && cached.rawName === rawName && cached.fallbackId === fallbackId) {
        return cached.item;
      }
    }

    const cacheReturn = (item) => {
      if (canCacheStep && item) {
        parsedStepCache.set(st, { status, rawName, fallbackId, item });
      }
      return item;
    };

    const lower = (rawName || '').toLowerCase();

    const startMs = tsToMs(st?.metadata?.startedAt) || tsToMs(st?.metadata?.createdAt);
    const endMs = tsToMs(st?.metadata?.completedAt);
    const latency = (!isRunning && startMs && endMs && endMs >= startMs) ? formatElapsedMs(endMs - startMs) : '';

    // 1. MCP tool calls (lazy card content so closed cards never decode protobuf / prettyJson)
    if (lower === 'call_mcp_tool' || lower === 'read_resource' || lower === 'list_resources' || rawName.includes('__') || lower.startsWith('mcp_')) {
      const server = argsObj?.ServerName || argsObj?.serverName || '';
      const tool = argsObj?.ToolName || argsObj?.toolName || (lower !== 'call_mcp_tool' ? rawName : '');
      const fmt = formatMcpDisplay(server, tool);
      const rawArgs = argsObj?.Arguments;
      const hasArgs = Boolean(rawArgs && rawArgs !== '{}');
      const hasPayload = Boolean(payloadBytes instanceof Uint8Array && payloadBytes.length > 0);
      const argsLen = typeof rawArgs === 'string' ? rawArgs.length : (hasArgs ? 1 : 0);
      const payloadLen = hasPayload ? payloadBytes.length : 0;
      let resolvedCard = null;
      const getCardContent = () => {
        if (!resolvedCard) {
          const prettyArgs = hasArgs ? prettyJson(rawArgs) : '';
          const output = hasPayload ? extractMcpOutputFromPayload(payloadBytes) : '';
          resolvedCard = {
            cardInput: prettyArgs ? `Arguments:\n${prettyArgs}` : '',
            cardOutput: output ? `Response:\n${output}` : ''
          };
        }
        return resolvedCard;
      };
      return cacheReturn({
        type: 'tool',
        id: fallbackId,
        cat: 'mcp',
        special: 'mcp',
        specialKey: fmt.key,
        badgeLabel: 'MCP',
        verb: isRunning ? 'Calling' : 'MCP',
        target: fmt.shortLabel,
        title: fmt.fullLabel,
        latency,
        isRunning,
        hasCard: hasArgs || hasPayload,
        cardSigLen: `${argsLen}:${payloadLen}`,
        cardMetaLeft: server ? `Server: ${server}` : 'MCP Call',
        cardMetaRight: latency || (isRunning ? 'running' : 'ok'),
        cardInput: '',
        cardOutput: '',
        getCardContent
      });
    }

    const parts = Array.isArray(sri?.titleParts) ? sri.titleParts : [];
    let fileUri = '';
    let lineRange = '';
    let fileMetaText = '';
    let textTitle = '';
    let diffStats = null;

    for (const tp of parts) {
      const c = tp?.part?.case;
      const v = tp?.part?.value;
      if (!v) continue;
      if (c === 'file') {
        fileUri = v.uri || '';
        if (v.startLine && v.endLine) {
          lineRange = v.startLine === v.endLine ? `#L${v.startLine}` : `#L${v.startLine}-${v.endLine}`;
        }
        const metaPieces = [];
        if (v.totalLines) metaPieces.push(`${v.totalLines} lines`);
        if (v.totalBytes) {
          const sz = formatBytes(v.totalBytes);
          if (sz) metaPieces.push(sz);
        }
        fileMetaText = metaPieces.join(' · ');
      } else if (c === 'fileDiff') {
        fileUri = fileUri || v.uri || '';
        if (v.diffStats) {
          diffStats = {
            add: Number(v.diffStats.additions || 0),
            del: Number(v.diffStats.deletions || 0)
          };
        }
      } else if (c === 'text') {
        textTitle = String(v);
      }
    }

    // 2. Skill detection
    if (lower === 'read_file' || lower === 'view_file') {
      const argPath = argsObj?.Path || argsObj?.AbsolutePath || argsObj?.path || '';
      const skillName = detectSkillFromUriOrPayload(fileUri || argPath, payloadBytes);
      if (skillName) {
        const fullPath = decodeFilePath(fileUri || argPath);
        return cacheReturn({
          type: 'tool',
          id: fallbackId,
          cat: 'skill',
          special: 'skill',
          specialKey: `skill:${skillName}`,
          badgeLabel: `Skill · ${skillName}`,
          verb: isRunning ? 'Loading' : 'Read',
          target: `${skillName}/SKILL.md${lineRange}`,
          title: fullPath || `Skill: ${skillName}`,
          latency,
          pillRight: fileMetaText || latency,
          isRunning,
          cardMetaLeft: fullPath || `Skill: ${skillName}`,
          cardMetaRight: [fileMetaText, latency].filter(Boolean).join(' · ')
        });
      }
    }

    // 2.5 Interactive question formatting (ask_question)
    if (lower === 'ask_question') {
      const metaArgs = safeParseJson(st?.metadata?.toolCall?.argumentsJson);
      const tcArgs = safeParseJson(plannerTc?.argumentsJson);
      const stepValArgs = st?.step?.value?.args;
      const pickQuestions = (...objs) => {
        for (const o of objs) {
          if (o && Array.isArray(o.questions) && o.questions.length > 0) return o.questions;
        }
        return [];
      };
      const qs = pickQuestions(argsObj, stepValArgs, metaArgs, tcArgs, st?.step?.value);

      // Extract clean strings from result payload (JSON or Protobuf)
      let jsonPayload = null;
      if (payloadBytes instanceof Uint8Array && payloadBytes.length > 0) {
        const rawTxt = textDecoder.decode(payloadBytes).trim();
        if (rawTxt.startsWith('{') || rawTxt.startsWith('[')) {
          jsonPayload = safeParseJson(rawTxt);
        }
      }
      const protoStrings = jsonPayload ? [] : extractProtobufStrings(payloadBytes);
      const uniqStrings = [];
      const seenStr = new Set();
      for (const s of protoStrings) {
        if (!s || seenStr.has(s)) continue;
        seenStr.add(s);
        uniqStrings.push(s);
      }

      // Also check stepRenderInfo contentBlocks if any
      const blockTexts = [];
      for (const b of (Array.isArray(sri?.contentBlocks) ? sri.contentBlocks : [])) {
        const val = b?.block?.value;
        if (typeof val === 'string' && val.trim()) blockTexts.push(val.trim());
        else if (val?.output && String(val.output).trim()) blockTexts.push(String(val.output).trim());
        else if (val?.text && String(val.text).trim()) blockTexts.push(String(val.text).trim());
      }

      const rawTitle = qs[0]?.question || textTitle || sri?.title || uniqStrings[0] || 'Interactive prompt';
      const firstQ = String(rawTitle).trim();
      const qTarget = firstQ.length > 56 ? `${firstQ.slice(0, 55)}…` : firstQ;

      const questionSet = new Set(qs.map(q => String(q.question || '').trim()).filter(Boolean));
      const optionSet = new Set();
      for (const q of qs) {
        if (Array.isArray(q.options)) {
          for (const o of q.options) optionSet.add(String(o || '').trim());
        }
      }

      // Build questions/options input section
      let cardInput = '';
      if (qs.length > 0) {
        cardInput = qs.map((q, idx) => {
          const opts = Array.isArray(q.options) ? q.options.map(o => `  · ${o}`).join('\n') : '';
          return `${idx + 1}. ${q.question || ''}${opts ? '\n' + opts : ''}`;
        }).join('\n\n');
      } else if (uniqStrings.length > 0) {
        const qLines = uniqStrings.filter(s => s.includes('？') || s.includes('?'));
        if (qLines.length > 0) {
          cardInput = qLines.map((q, idx) => `${idx + 1}. ${q}`).join('\n');
        }
      }

      // Build selected answer(s) output section
      let cardOutput = '';
      if (jsonPayload) {
        cardOutput = prettyJson(jsonPayload);
      } else if (blockTexts.length > 0) {
        cardOutput = blockTexts.join('\n');
      } else {
        const directAns = st?.step?.value?.answers || st?.step?.value?.answer || st?.step?.value?.response;
        if (directAns) {
          cardOutput = typeof directAns === 'string' ? directAns : prettyJson(directAns);
        } else if (uniqStrings.length > 0) {
          // Separate likely answers from raw question prompts (keep chosen option text even if in optionSet!)
          const nonQuestions = uniqStrings.filter(s => !questionSet.has(s) && !(s.includes('？') && !s.startsWith('A') && s.length > 15 && uniqStrings.length > 1));
          const picked = nonQuestions.length > 0 ? nonQuestions : uniqStrings;
          // If protobuf payload stored [question, opt1, opt2, ... , chosen], try extracting A1: lines or trailing selection
          const formattedLines = picked.map((s) => {
            if (/^(?:Duration:|A\d+:)/.test(s)) return s;
            return optionSet.has(s) ? `✓ ${s}` : s;
          });
          cardOutput = formattedLines.join('\n');
        }
      }

      if (!cardInput && !cardOutput) {
        cardInput = firstQ;
      }

      return cacheReturn({
        type: 'tool',
        id: fallbackId,
        cat: 'question',
        verb: isRunning ? 'Waiting' : 'Confirmed',
        target: qTarget,
        title: firstQ,
        pillRight: latency ? { text: latency } : (qs.length > 1 ? { text: `${qs.length} questions` } : null),
        latency,
        isRunning,
        cardMetaLeft: 'ask_question',
        cardMetaRight: latency || (isRunning ? 'Waiting for input' : 'Answered'),
        cardInput,
        cardOutput
      });
    }

    // 3. Built-in tools
    const cat = classifyCategory(rawName);
    const prefix = sri?.titlePrefix ? String(sri.titlePrefix).trim() : '';
    let verb = VERB_MAP[prefix] || prefix;
    if (!verb) {
      if (cat === 'terminal') verb = isRunning ? 'Running' : 'Ran';
      else if (cat === 'write') verb = lower.includes('write') ? (isRunning ? 'Writing' : 'Wrote') : (isRunning ? 'Editing' : 'Edited');
      else if (cat === 'read') verb = isRunning ? 'Reading' : 'Read';
      else if (cat === 'web') verb = isRunning ? 'Searching' : 'Searched';
      else if (cat === 'agent') verb = isRunning ? 'Running' : 'Agent';
      else verb = rawName;
    }

    let target = '';
    if (fileUri) target = basenameFromUri(fileUri) + lineRange;
    else if (textTitle) target = textTitle;
    else if (sri?.title) target = String(sri.title);
    else if (argsObj?.CommandLine) target = String(argsObj.CommandLine).slice(0, 70);
    else if (argsObj?.Path) target = basenameFromUri(argsObj.Path);
    else if (argsObj?.query) target = String(argsObj.query).slice(0, 60);
    else target = rawName;

    let cardMetaLeft = '';
    let cardMetaRight = latency;
    let cardPill = null;
    let cardInput = '';
    let cardOutput = '';

    const blocks = Array.isArray(sri?.contentBlocks) ? sri.contentBlocks : [];
    for (const b of blocks) {
      if (b?.block?.case === 'terminal' && b.block.value) {
        const tv = b.block.value;
        if (tv.cwd) cardMetaLeft = tv.cwd;
        if (tv.command) cardInput = `$ ${tv.command}`;
        if (tv.output) cardOutput = String(tv.output).trim();
        if (typeof tv.exitCode === 'number' && !isRunning) {
          cardPill = {
            text: `exit ${tv.exitCode}`,
            tone: tv.exitCode === 0 ? 'ok' : 'err'
          };
        }
      }
    }
    if (!cardInput && argsObj?.CommandLine) {
      cardInput = `$ ${argsObj.CommandLine}`;
    }

    // File path details card for read/edit/write
    const fullPath = decodeFilePath(fileUri || argsObj?.Path || argsObj?.AbsolutePath || '');
    if (!cardInput && fullPath) {
      cardMetaLeft = `${rawName} · ${latency || 'done'}`;
      cardInput = fullPath + (lineRange ? ` (${lineRange})` : '');
      if (fileMetaText) cardMetaRight = fileMetaText;
    }

    const pillRight = cardPill || (latency ? { text: latency } : (fileMetaText ? { text: fileMetaText } : null));

    return cacheReturn({
      type: 'tool',
      id: fallbackId,
      cat,
      verb,
      target,
      title: fullPath || target,
      diffStats,
      pillRight,
      latency,
      isRunning,
      cardMetaLeft: cardMetaLeft || rawName,
      cardMetaRight: [cardMetaRight, cardPill?.text].filter(Boolean).join(' · '),
      cardInput,
      cardOutput
    });
  }

  function parseStepsToModel(steps, anchorBtn, isTurnRunning, respEl, anchors = []) {
    const execById = new Map();
    for (const st of steps) {
      const mt = st?.metadata?.toolCall;
      if (mt && mt.id) execById.set(mt.id, st);
    }

    const phases = [];
    const phaseByMetaIdx = new Map();
    const stackItems = [];
    const specialsMap = new Map();
    const seenToolIds = new Set();
    let orphanPhase = null;
    let orphanMetaIdx = null;
    let toolCount = 0;
    let totalThinkSec = 0;
    let hasFinalReplyText = false;
    let latestFocus = '';

    function pushChildTool(phase, item) {
      if (!item) return;
      toolCount++;
      phase.children.push(item);
      stackItems.push({ kind: 'tool', cat: item.cat, label: item.title || item.target });
      if (item.special) recordSpecial(specialsMap, item);
    }

    for (let i = 0; i < steps.length; i++) {
      const st = steps[i];
      if (!st || typeof st !== 'object') continue;

      const stepCase = st.step?.case;
      const metaTool = st.metadata?.toolCall;
      const stepMetaIdx = st?.metadata?.sourceTrajectoryStepInfo?.metadataIndex ?? null;

      if (stepCase === 'plannerResponse' && st.step?.value) {
        const v = st.step.value;
        const durSec = v.thinkingDuration?.seconds ? Number(v.thinkingDuration.seconds) : 0;
        if (durSec > 0) totalThinkSec += durSec;

        const thinkText = (v.thinking || '').trim();
        const respText = String(v.response || v.modifiedResponse || '').trim();
        const hasRespBody = Boolean(respText);
        const hasToolCalls = Array.isArray(v.toolCalls) && v.toolCalls.length > 0;
        const thinkStartMs = tsToMs(st?.metadata?.startedAt) || tsToMs(st?.metadata?.createdAt);
        const thinkEndMs = tsToMs(st?.metadata?.completedAt);
        const fallbackSec = (!durSec && thinkStartMs && thinkEndMs > thinkStartMs)
          ? Math.round((thinkEndMs - thinkStartMs) / 1000)
          : 0;

        const phaseId = v.messageId || st.metadata?.modelApiContentId || `phase_${i}`;
        if (thinkText && !phaseStartTimes.has(phaseId)) {
          phaseStartTimes.set(phaseId, thinkStartMs || Date.now());
          pruneMapBounded(phaseStartTimes);
        }
        const phase = {
          id: phaseId,
          kind: thinkText ? 'thought' : (phases.length > 0 ? 'followup' : 'direct'),
          metaIdx: stepMetaIdx,
          responseStepIndex: st?.metadata?.sourceTrajectoryStepInfo?.stepIndex ?? null,
          replyText: respText,
          hasThinking: Boolean(thinkText),
          thinkingText: thinkText ? v.thinking : '',
          durSec: durSec || fallbackSec,
          startedAtMs: thinkStartMs || phaseStartTimes.get(phaseId) || 0,
          isStreaming: Boolean(isTurnRunning && st.status === 2 && !hasRespBody),
          children: []
        };
        hasFinalReplyText = Boolean(hasRespBody && !hasToolCalls);

        if (thinkText) {
          stackItems.push({ kind: 'thinking', cat: 'thinking', label: 'Thinking' });
        }

        if (hasToolCalls) {
          for (const tc of v.toolCalls) {
            if (!tc || !tc.name) continue;
            if (tc.name === 'update_focus') {
              const execFocus = tc.id ? execById.get(tc.id) : null;
              const fArgs = execFocus?.step?.value?.args?.focus
                ? execFocus.step.value.args
                : (safeParseJson(execFocus?.metadata?.toolCall?.argumentsJson) || safeParseJson(tc.argumentsJson));
              if (fArgs?.focus && String(fArgs.focus).trim()) {
                latestFocus = String(fArgs.focus).trim();
              }
              continue;
            }
            if (NOISE_TOOLS.has(tc.name)) continue;
            const id = tc.id || `tc_${i}_${toolCount}`;
            if (seenToolIds.has(id)) continue;
            seenToolIds.add(id);

            const execStep = tc.id ? execById.get(tc.id) : null;
            if (execStep) {
              const argsObj = execStep.step?.value?.args && Object.keys(execStep.step.value.args).length
                ? execStep.step.value.args
                : (safeParseJson(execStep.metadata?.toolCall?.argumentsJson) || safeParseJson(tc.argumentsJson));
              pushChildTool(phase, buildToolItem(execStep, execStep.metadata?.toolCall?.name || tc.name, argsObj, id, tc));
            } else {
              const argsObj = safeParseJson(tc.argumentsJson);
              pushChildTool(phase, buildToolItem({ status: 2, step: { value: { args: argsObj } } }, tc.name, argsObj, id, tc));
            }
          }
        }

        if (phase.hasThinking || phase.children.length > 0 || phase.replyText) {
          phases.push(phase);
          if (stepMetaIdx !== null && stepMetaIdx !== undefined) {
            phaseByMetaIdx.set(stepMetaIdx, phase);
          }
          orphanPhase = null;
          orphanMetaIdx = null;
        }
        continue;
      }

      // Orphan execution step (not claimed by a preceding plannerResponse.toolCalls)
      if (metaTool && metaTool.name) {
        if (metaTool.name === 'update_focus') {
          const fArgs = st.step?.value?.args?.focus
            ? st.step.value.args
            : safeParseJson(metaTool.argumentsJson);
          if (fArgs?.focus && String(fArgs.focus).trim()) {
            latestFocus = String(fArgs.focus).trim();
          }
          continue;
        }
        const id = metaTool.id || `exec_${i}`;
        if (seenToolIds.has(id)) continue;
        seenToolIds.add(id);

        const argsObj = st.step?.value?.args && Object.keys(st.step.value.args).length
          ? st.step.value.args
          : safeParseJson(metaTool.argumentsJson);
        const item = buildToolItem(st, metaTool.name, argsObj, id);
        if (!item) continue;
        hasFinalReplyText = false;

        if (stepMetaIdx !== null && stepMetaIdx !== undefined && phaseByMetaIdx.has(stepMetaIdx)) {
          pushChildTool(phaseByMetaIdx.get(stepMetaIdx), item);
        } else {
          if (!orphanPhase || (stepMetaIdx !== null && orphanMetaIdx !== null && stepMetaIdx !== orphanMetaIdx)) {
            orphanPhase = {
              id: `phase_exec_${i}`,
              kind: phases.length > 0 ? 'followup' : 'direct',
              metaIdx: stepMetaIdx,
              hasThinking: false,
              thinkingText: '',
              durSec: 0,
              isStreaming: false,
              children: []
            };
            orphanMetaIdx = stepMetaIdx;
            phases.push(orphanPhase);
            if (stepMetaIdx !== null && stepMetaIdx !== undefined) {
              phaseByMetaIdx.set(stepMetaIdx, orphanPhase);
            }
          }
          pushChildTool(orphanPhase, item);
        }
      }
    }

    const specials = Array.from(specialsMap.values()).sort((a, b) => {
      if (a.kind === b.kind) return 0;
      return a.kind === 'skill' ? -1 : 1;
    });

    const executionId = steps.find(s => s?.metadata?.executionId)?.metadata?.executionId || null;

    let minStepStartMs = 0;
    let maxStepEndMs = 0;
    for (const st of steps) {
      const sMs = tsToMs(st?.metadata?.startedAt) || tsToMs(st?.metadata?.createdAt);
      const eMs = tsToMs(st?.metadata?.completedAt);
      if (sMs > 0 && (!minStepStartMs || sMs < minStepStartMs)) minStepStartMs = sMs;
      if (eMs > 0 && eMs > maxStepEndMs) maxStepEndMs = eMs;
    }

    let timingRec = executionId ? turnTimingStore.get(executionId) : (respEl ? respTimingStore.get(respEl) : null);
    if (!timingRec && (isTurnRunning || minStepStartMs > 0)) {
      timingRec = {
        startMs: minStepStartMs || Date.now(),
        endMs: isTurnRunning ? 0 : (maxStepEndMs >= minStepStartMs ? maxStepEndMs : 0),
        wasRunning: Boolean(isTurnRunning)
      };
      if (executionId) {
        turnTimingStore.set(executionId, timingRec);
        pruneMapBounded(turnTimingStore);
      } else if (respEl) {
        respTimingStore.set(respEl, timingRec);
      }
    } else if (timingRec) {
      if (minStepStartMs > 0 && minStepStartMs < timingRec.startMs) {
        timingRec.startMs = minStepStartMs;
      }
      if (isTurnRunning) {
        timingRec.wasRunning = true;
        timingRec.endMs = 0;
      } else {
        if (maxStepEndMs >= timingRec.startMs && maxStepEndMs > timingRec.endMs) {
          timingRec.endMs = maxStepEndMs;
        } else if (timingRec.wasRunning && !timingRec.endMs) {
          timingRec.endMs = Date.now();
        }
      }
    }

    let duration = '';
    if (isTurnRunning && timingRec?.startMs) {
      const liveSec = Math.max(1, Math.floor((Date.now() - timingRec.startMs) / 1000));
      duration = formatDurationSec(liveSec);
    } else if (timingRec?.startMs && timingRec?.endMs && timingRec.endMs >= timingRec.startMs) {
      const spanSec = Math.round((timingRec.endMs - timingRec.startMs) / 1000);
      if (spanSec > 0 && spanSec < 3600) {
        duration = formatDurationSec(spanSec);
      }
    }
    if (!duration && anchorBtn) {
      const raw = (anchorBtn.textContent || '').trim();
      const m = raw.match(/(\d+\s*(?:h|m|s|小时|分|分钟|秒)(?:\s*\d+\s*(?:m|s|分|秒))?)/i);
      if (m) {
        duration = m[1]
          .replace(/\s*(?:小时|h)\b/gi, 'h')
          .replace(/\s*(?:分钟|分|m)\b/gi, 'm')
          .replace(/\s*(?:秒|s)\b/gi, 's')
          .replace(/\s+/g, ' ')
          .trim();
      }
    }
    if (!duration && totalThinkSec > 0) {
      duration = formatDurationSec(totalThinkSec);
    }

    return { phases, stackItems, specials, toolCount, totalThinkSec, duration, executionId, hasFinalReplyText, latestFocus };
  }

  function buildTimelineSegments(phases) {
    const segments = [];
    let curChain = [];
    const flushChain = () => {
      if (curChain.length > 0) {
        segments.push({ type: 'chain', phases: curChain });
        curChain = [];
      }
    };

    for (const phase of phases) {
      const reply = String(phase?.replyText || '').trim();
      if (!reply) {
        curChain.push(phase);
        continue;
      }

      if (phase.hasThinking) {
        curChain.push({ ...phase, replyText: '', children: [] });
      }
      flushChain();
      segments.push({
        type: 'reply',
        id: `reply_${phase.id}`,
        replyText: reply,
        responseStepIndex: phase.responseStepIndex
      });

      if (phase.children.length > 0) {
        curChain.push({
          ...phase,
          id: `${phase.id}__post_reply`,
          kind: 'followup',
          hasThinking: false,
          thinkingText: '',
          replyText: '',
          durSec: 0,
          isStreaming: false,
          children: phase.children
        });
      }
    }

    flushChain();
    return segments;
  }

  function appendInlineMarkdown(parent, text) {
    const parts = String(text || '').split(/(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]\n]+\]\([^\s)]+\)|\*[^*\n]+\*)/g);
    for (const part of parts) {
      if (!part) continue;
      if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = part.slice(2, -2);
        parent.appendChild(strong);
      } else if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
        const code = document.createElement('code');
        code.className = 'whitespace-pre-wrap';
        code.textContent = part.slice(1, -1);
        parent.appendChild(code);
      } else if (part.startsWith('[') && part.includes('](') && part.endsWith(')')) {
        const m = part.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        if (m && /^(https?:|file:|#)/i.test(m[2])) {
          const a = document.createElement('a');
          a.className = 'text-link underline';
          a.href = m[2];
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
          a.textContent = m[1];
          parent.appendChild(a);
        } else {
          parent.appendChild(document.createTextNode(part));
        }
      } else if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
        const em = document.createElement('em');
        em.textContent = part.slice(1, -1);
        parent.appendChild(em);
      } else {
        parent.appendChild(document.createTextNode(part));
      }
    }
  }

  function renderReplyMarkdown(containerEl, markdownText) {
    const px = document.createElement('div');
    px.className = 'px-2 py-1 agyloom-reply-native';
    px.setAttribute('data-agyloom-owned', '1');

    const contents = document.createElement('div');
    contents.className = 'contents';
    const mdRoot = document.createElement('div');
    mdRoot.setAttribute('data-markdown-root', '');
    mdRoot.className = 'text-base leading-relaxed select-text flex flex-col [&:not(.gap-2)>p+p]:mt-2 [&_strong]:font-semibold [&_b]:font-semibold [&_code:not(pre>code)]:bg-muted [&_code:not(pre>code)]:text-code [&_code:not(pre>code)]:rounded [&_code:not(pre>code)]:px-1 [&_code:not(pre>code)]:py-0.5 [&_code:not(pre>code)]:text-[0.9em] [&_h1]:text-2xl [&_h2]:text-xl [&_h3]:text-lg [&_h4]:text-base [&_h1]:font-semibold [&_h2]:font-semibold [&_h3]:font-medium [&_h4]:font-medium [&_h1]:!mb-2 [&_h1]:!mt-6 [&_h2]:!mb-2 [&_h2]:!mt-6 [&_h3]:!mb-1 [&_h3]:!mt-3 [&_h4]:!mb-1 [&_h4]:!mt-3 [&_ul]:my-2 [&_ol]:my-2 [&_ul]:ps-10 [&_ol]:ps-10 [&>ul:not(.contains-task-list)]:!ps-4 [&>ol:not(.contains-task-list)]:!ps-4 [&_ul]:list-disc [&_ol]:list-decimal md-divider-spacing break-words gap-2';

    const lines = String(markdownText || '').replace(/\r\n/g, '\n').split('\n');
    let paraLines = [];
    let listEl = null;
    let listTag = '';
    let inCode = false;
    let codeLines = [];

    const flushPara = () => {
      if (!paraLines.length) return;
      const joined = paraLines.join(' ').trim();
      paraLines = [];
      if (!joined) return;
      const p = document.createElement('p');
      appendInlineMarkdown(p, joined);
      mdRoot.appendChild(p);
    };

    const flushList = () => {
      if (listEl) {
        mdRoot.appendChild(listEl);
        listEl = null;
        listTag = '';
      }
    };

    const splitTableRow = (rowLine) => {
      const inner = rowLine.trim().replace(/^\|/, '').replace(/\|$/, '');
      return inner.split('|').map(c => c.trim());
    };
    const isTableSep = (rowLine) => /^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(rowLine || '');

    for (let liIdx = 0; liIdx < lines.length; liIdx++) {
      const line = lines[liIdx];
      if (/^```/.test(line.trim())) {
        flushPara();
        flushList();
        if (inCode) {
          const pre = document.createElement('pre');
          pre.className = 'my-2 overflow-x-auto rounded-lg border border-border bg-muted/40 p-2.5 text-sm';
          const code = document.createElement('code');
          code.textContent = codeLines.join('\n');
          pre.appendChild(code);
          mdRoot.appendChild(pre);
          codeLines = [];
          inCode = false;
        } else {
          inCode = true;
        }
        continue;
      }
      if (inCode) {
        codeLines.push(line);
        continue;
      }

      const trimmed = line.trim();
      if (!trimmed) {
        flushPara();
        flushList();
        continue;
      }

      // GFM pipe table
      if (trimmed.includes('|') && liIdx + 1 < lines.length && isTableSep(lines[liIdx + 1])) {
        flushPara();
        flushList();
        const headers = splitTableRow(trimmed);
        const tableWrap = document.createElement('div');
        tableWrap.className = 'overflow-x-auto my-2';
        const table = document.createElement('table');
        table.className = 'w-full border-collapse text-sm';
        const thead = document.createElement('thead');
        const trHead = document.createElement('tr');
        for (const hCell of headers) {
          const th = document.createElement('th');
          th.className = 'border-b border-border px-3 py-1.5 text-left font-semibold';
          appendInlineMarkdown(th, hCell);
          trHead.appendChild(th);
        }
        thead.appendChild(trHead);
        table.appendChild(thead);
        const tbody = document.createElement('tbody');
        liIdx += 2;
        while (liIdx < lines.length && lines[liIdx].trim() && lines[liIdx].includes('|')) {
          const cells = splitTableRow(lines[liIdx]);
          const tr = document.createElement('tr');
          for (let ci = 0; ci < Math.max(headers.length, cells.length); ci++) {
            const td = document.createElement('td');
            td.className = 'border-b border-border/60 px-3 py-1.5';
            appendInlineMarkdown(td, cells[ci] || '');
            tr.appendChild(td);
          }
          tbody.appendChild(tr);
          liIdx++;
        }
        liIdx--;
        table.appendChild(tbody);
        tableWrap.appendChild(table);
        mdRoot.appendChild(tableWrap);
        continue;
      }

      if (/^(?:---|\*\*\*|___)\s*$/.test(trimmed)) {
        flushPara();
        flushList();
        const hr = document.createElement('hr');
        hr.className = 'my-3 border-border';
        mdRoot.appendChild(hr);
        continue;
      }

      const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      const olMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
      if (ulMatch || olMatch) {
        flushPara();
        const tag = ulMatch ? 'ul' : 'ol';
        if (!listEl || listTag !== tag) {
          flushList();
          listEl = document.createElement(tag);
          listTag = tag;
        }
        const li = document.createElement('li');
        appendInlineMarkdown(li, (ulMatch || olMatch)[1]);
        listEl.appendChild(li);
        continue;
      }

      flushList();
      const hMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
      if (hMatch) {
        flushPara();
        const h = document.createElement(`h${Math.min(4, hMatch[1].length)}`);
        appendInlineMarkdown(h, hMatch[2]);
        mdRoot.appendChild(h);
        continue;
      }

      const quoteMatch = trimmed.match(/^>\s?(.*)$/);
      if (quoteMatch) {
        flushPara();
        const bq = document.createElement('blockquote');
        bq.className = 'my-1.5 border-l-2 border-border pl-3 text-muted-foreground';
        appendInlineMarkdown(bq, quoteMatch[1]);
        mdRoot.appendChild(bq);
        continue;
      }

      paraLines.push(trimmed);
    }

    if (inCode && codeLines.length) {
      const pre = document.createElement('pre');
      pre.className = 'my-2 overflow-x-auto rounded-lg border border-border bg-muted/40 p-2.5 text-sm';
      const code = document.createElement('code');
      code.textContent = codeLines.join('\n');
      pre.appendChild(code);
      mdRoot.appendChild(pre);
    }
    flushPara();
    flushList();

    contents.appendChild(mdRoot);
    px.appendChild(contents);
    containerEl.replaceChildren(px);
  }

  function recordSpecial(specialsMap, item) {
    if (!specialsMap.has(item.specialKey)) {
      specialsMap.set(item.specialKey, {
        kind: item.special,
        key: item.specialKey,
        shortLabel: item.special === 'skill' ? item.badgeLabel.replace(/^Skill · /, '') : item.target,
        fullLabel: item.title || item.target,
        count: 1
      });
    } else {
      specialsMap.get(item.specialKey).count++;
    }
  }

  function setFormattedInlineText(el, text) {
    el.textContent = '';
    const tokens = String(text).split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    for (const tok of tokens) {
      if (!tok) continue;
      if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
        const strong = document.createElement('strong');
        strong.textContent = tok.slice(2, -2);
        el.appendChild(strong);
      } else if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
        const code = document.createElement('code');
        code.textContent = tok.slice(1, -1);
        el.appendChild(code);
      } else {
        el.appendChild(document.createTextNode(tok));
      }
    }
  }

  const proseRenderStates = new WeakMap();
  const pendingProseScrollChecks = new Set();
  let proseScrollRafId = null;

  function flushProseScrollChecks() {
    proseScrollRafId = null;
    if (pendingProseScrollChecks.size === 0) return;
    const streamingNow = isActivelyStreaming();
    const list = Array.from(pendingProseScrollChecks);
    pendingProseScrollChecks.clear();

    // Pass 1: READ ONLY
    const measurements = [];
    for (const proseEl of list) {
      if (!proseEl || !proseEl.isConnected) continue;
      if (proseEl.getAttribute('data-scrollable') !== '1') continue;
      const sh = proseEl.scrollHeight;
      const ch = proseEl.clientHeight;
      const st = proseEl.scrollTop;
      measurements.push({ proseEl, sh, ch, st });
    }

    // Pass 2: WRITE ONLY
    for (const { proseEl, sh, ch, st } of measurements) {
      const wrap = proseEl.parentElement?.classList?.contains('agyloom-think-prose-wrap')
        ? proseEl.parentElement
        : null;
      let nextScrollTop = st;
      if (proseEl.dataset.userScrolled !== '1' && streamingNow) {
        const targetTop = Math.max(0, sh - ch);
        if (Math.abs(targetTop - st) > 1) {
          proseEl.dataset.programmaticScroll = '1';
          proseEl.scrollTop = targetTop;
          proseEl.dataset.programmaticScroll = '0';
          nextScrollTop = targetTop;
        }
      }
      if (wrap) {
        const atBottom = (sh - ch - nextScrollTop) < 12;
        const val = atBottom ? '1' : '0';
        if (wrap.getAttribute('data-at-bottom') !== val) {
          wrap.setAttribute('data-at-bottom', val);
        }
      }
    }
  }

  function scheduleProseScrollCheck(proseEl) {
    if (!proseEl) return;
    pendingProseScrollChecks.add(proseEl);
    if (!proseScrollRafId) {
      proseScrollRafId = requestAnimationFrame(flushProseScrollChecks);
    }
  }

  function buildThinkingFragment(textSlice) {
    const frag = document.createDocumentFragment();
    if (!textSlice) return frag;
    const lines = textSlice.split('\n');
    let listEl = null;
    let listTag = '';
    let paraLines = [];

    const flushPara = () => {
      if (!paraLines.length) return;
      const joined = paraLines.join(' ').trim();
      paraLines = [];
      if (!joined) return;
      if (/^\*\*[^*\n]+\*\*$/.test(joined) || /^#{1,4}\s+/.test(joined)) {
        const h = document.createElement('div');
        h.className = 'agyloom-think-heading';
        h.textContent = joined.replace(/^\*\*|\*\*$/g, '').replace(/^#{1,4}\s+/, '');
        frag.appendChild(h);
      } else {
        const p = document.createElement('p');
        p.className = 'agyloom-think-p';
        setFormattedInlineText(p, joined);
        frag.appendChild(p);
      }
    };

    const flushList = () => {
      if (listEl) {
        frag.appendChild(listEl);
        listEl = null;
        listTag = '';
      }
    };

    for (let i = 0; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (!trimmed) {
        flushPara();
        flushList();
        continue;
      }

      const ulMatch = trimmed.match(/^[-*]\s+(.+)$/);
      const olMatch = ulMatch ? null : trimmed.match(/^\d+[.)]\s+(.+)$/);

      if (ulMatch || olMatch) {
        flushPara();
        const tag = ulMatch ? 'ul' : 'ol';
        if (!listEl || listTag !== tag) {
          flushList();
          listEl = document.createElement(tag);
          listEl.className = 'agyloom-think-list';
          listTag = tag;
        }
        const li = document.createElement('li');
        li.className = 'agyloom-think-li';
        setFormattedInlineText(li, (ulMatch || olMatch)[1]);
        listEl.appendChild(li);
        continue;
      }

      flushList();
      if (/^\*\*[^*\n]+\*\*$/.test(trimmed) || /^#{1,4}\s+/.test(trimmed)) {
        flushPara();
        const h = document.createElement('div');
        h.className = 'agyloom-think-heading';
        h.textContent = trimmed.replace(/^\*\*|\*\*$/g, '').replace(/^#{1,4}\s+/, '');
        frag.appendChild(h);
      } else {
        paraLines.push(trimmed);
      }
    }

    flushPara();
    flushList();
    return frag;
  }

  // Incremental O(1) markdown renderer for thinking prose (commits completed blocks, only re-parses active tail)
  function renderThinkingProse(proseEl, text) {
    const raw = String(text || '');
    const nextText = raw.includes('\r') ? raw.replace(/\r\n/g, '\n') : raw;
    let st = proseRenderStates.get(proseEl);
    if (st && st.fullText === nextText) return;

    const canIncrement = Boolean(
      st &&
      st.stableLen > 0 &&
      nextText.length >= st.stableLen &&
      proseEl.childNodes.length >= st.stableChildCount &&
      nextText.startsWith(st.fullText.slice(0, st.stableLen))
    );

    if (canIncrement) {
      // Drop only the trailing in-progress DOM node(s) after the committed paragraph boundary
      while (proseEl.childNodes.length > st.stableChildCount) {
        proseEl.lastChild.remove();
      }
      const tailBreak = nextText.lastIndexOf('\n\n');
      if (tailBreak >= st.stableLen) {
        const newlyStable = nextText.slice(st.stableLen, tailBreak + 2);
        const stableFrag = buildThinkingFragment(newlyStable);
        proseEl.appendChild(stableFrag);
        st.stableLen = tailBreak + 2;
        st.stableChildCount = proseEl.childNodes.length;
        const remTail = nextText.slice(st.stableLen);
        if (remTail) proseEl.appendChild(buildThinkingFragment(remTail));
      } else {
        const remTail = nextText.slice(st.stableLen);
        if (remTail) proseEl.appendChild(buildThinkingFragment(remTail));
      }
      st.fullText = nextText;
    } else {
      const lastBreak = nextText.lastIndexOf('\n\n');
      if (lastBreak > 0) {
        const stableFrag = buildThinkingFragment(nextText.slice(0, lastBreak + 2));
        const stableCount = stableFrag.childNodes.length;
        const tailFrag = buildThinkingFragment(nextText.slice(lastBreak + 2));
        proseEl.replaceChildren(stableFrag, tailFrag);
        st = { fullText: nextText, stableLen: lastBreak + 2, stableChildCount: stableCount };
      } else {
        proseEl.replaceChildren(buildThinkingFragment(nextText));
        st = { fullText: nextText, stableLen: 0, stableChildCount: 0 };
      }
      proseRenderStates.set(proseEl, st);
    }

    const isLong = nextText.length > 500;
    const wrap = proseEl.parentElement?.classList?.contains('agyloom-think-prose-wrap')
      ? proseEl.parentElement
      : null;

    if (isLong) {
      setAttrIfChanged(proseEl, 'data-scrollable', '1');
      if (wrap) setAttrIfChanged(wrap, 'data-scrollable', '1');
      scheduleProseScrollCheck(proseEl);
    } else {
      removeAttrIfPresent(proseEl, 'data-scrollable');
      if (wrap) {
        removeAttrIfPresent(wrap, 'data-scrollable');
        removeAttrIfPresent(wrap, 'data-at-bottom');
      }
    }
  }

  const observedChainBodies = new Set();
  const sharedBodyResizeObserver = typeof ResizeObserver === 'function'
    ? new ResizeObserver((entries) => {
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          const target = entry.target;
          if (!target || !target.isConnected) continue;
          const width = entry.contentRect ? entry.contentRect.width : target.clientWidth;
          const prevW = target.__agyloomLastInlineW;
          if (prevW !== undefined && Math.abs(width - prevW) < 2) continue;
          target.__agyloomLastInlineW = width;
          scheduleTreeBalance(target);
        }
      })
    : null;

  function observeChainBodyResize(bodyEl) {
    if (!sharedBodyResizeObserver || !bodyEl || observedChainBodies.has(bodyEl)) return;
    observedChainBodies.add(bodyEl);
    sharedBodyResizeObserver.observe(bodyEl);
  }

  function unobserveChainBodyResize(bodyEl) {
    if (!sharedBodyResizeObserver || !bodyEl || !observedChainBodies.has(bodyEl)) return;
    observedChainBodies.delete(bodyEl);
    try { sharedBodyResizeObserver.unobserve(bodyEl); } catch (_) {}
  }

  // FastDOM two-phase Read-Then-Write tree balance (zero forced synchronous layout thrashing!)
  function balanceTreeUnits(bodyEl) {
    if (!bodyEl || !bodyEl.isConnected) return;
    const cRoot = bodyEl.parentElement;
    if (cRoot && (cRoot.getAttribute('data-expanded') === 'false' || cRoot.getAttribute('data-tools-only') === '1')) {
      return;
    }

    // Pass 1: READ ONLY
    const bodyWidth = bodyEl.clientWidth;
    if (bodyWidth <= 0) return;
    bodyEl.__agyloomLastInlineW = bodyWidth;
    const gridActive = bodyWidth >= 440;

    const units = bodyEl.children;
    const plans = [];
    for (let i = 0; i < units.length; i++) {
      const unit = units[i];
      if (!unit.classList?.contains('agyloom-tree-unit')) continue;
      const trunkEl = unit.firstElementChild;
      const branchesEl = trunkEl?.nextElementSibling;
      const proseEl = trunkEl?.querySelector('.agyloom-think-prose');
      if (!proseEl) continue;

      const proseWrap = proseEl.parentElement;
      const isScrollable = proseEl.getAttribute('data-scrollable') === '1';
      const hasBranches = unit.getAttribute('data-has-branches') === '1';
      const isTwoCol = Boolean(gridActive && hasBranches && branchesEl && trunkEl);

      let nextMaxH = '';
      if (isTwoCol && isScrollable) {
        const branchH = branchesEl.offsetHeight;
        const barH = trunkEl.querySelector('.agyloom-think-bar')?.offsetHeight || 26;
        const toolsEl = trunkEl.querySelector('.agyloom-phase-children');
        const toolsH = (toolsEl && toolsEl.style.display !== 'none') ? toolsEl.offsetHeight : 0;
        const targetProseH = Math.floor(branchH - barH - toolsH - 18);
        if (targetProseH > 136) {
          nextMaxH = `${targetProseH}px`;
        }
      }
      plans.push({ proseEl, proseWrap, isScrollable, nextMaxH });
    }

    // Pass 2: WRITE ONLY (--agyloom-think-max-h)
    let anyMaxHChanged = false;
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      const prevMaxH = p.proseEl.__agyloomLastMaxH || '';
      if (prevMaxH !== p.nextMaxH) {
        p.proseEl.__agyloomLastMaxH = p.nextMaxH;
        anyMaxHChanged = true;
        if (p.nextMaxH) {
          p.proseEl.style.setProperty('--agyloom-think-max-h', p.nextMaxH);
        } else {
          p.proseEl.style.removeProperty('--agyloom-think-max-h');
        }
      }
    }

    // Pass 3: READ ONLY (scroll overflow / at-bottom only for scrollable units)
    const bottomWrites = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (!p.proseWrap || !p.isScrollable) continue;
      if (!anyMaxHChanged && p.proseWrap.hasAttribute('data-at-bottom')) continue;
      const sh = p.proseEl.scrollHeight;
      const ch = p.proseEl.clientHeight;
      const st = p.proseEl.scrollTop;
      const overflows = (sh - ch) > 4;
      const atBottom = !overflows || ((sh - ch - st) < 12);
      bottomWrites.push({ proseWrap: p.proseWrap, val: atBottom ? '1' : '0' });
    }

    // Pass 4: WRITE ONLY (data-at-bottom)
    for (let i = 0; i < bottomWrites.length; i++) {
      const { proseWrap, val } = bottomWrites[i];
      setAttrIfChanged(proseWrap, 'data-at-bottom', val);
    }
  }

  function scheduleTreeBalance(bodyEl) {
    if (!bodyEl || bodyEl.dataset.agyloomBalanceRaf === '1') return;
    bodyEl.dataset.agyloomBalanceRaf = '1';
    requestAnimationFrame(() => {
      bodyEl.dataset.agyloomBalanceRaf = '0';
      balanceTreeUnits(bodyEl);
    });
  }

  // =========================================================================
  // Turn State & Custom AgyLoom Chain Renderer
  // =========================================================================
  const turnStates = new WeakMap();
  const persistentTurnStore = window.__agyLoomTurnStore || (window.__agyLoomTurnStore = new Map());
  const customThinkQueue = [];
  const customStepQueue = [];
  const rowLabelQueue = [];
  const rowRevealStates = new WeakMap();
  const queuedCustomSteps = new WeakSet();
  const phaseStartTimes = new Map();
  let lastCustomStepRevealTs = 0;

  function applyRowSegments(segments, shownCount) {
    let rem = Math.max(0, shownCount);
    for (const seg of segments) {
      if (!seg?.el) continue;
      const full = seg.fullText || '';
      const take = Math.min(full.length, rem);
      const nextSlice = take === full.length ? full : full.slice(0, take);
      if (seg.el.textContent !== nextSlice) seg.el.textContent = nextSlice;
      rem = Math.max(0, rem - full.length);
    }
  }

  function finishRowReveal(st) {
    if (!st) return;
    st.inQueue = false;
    const total = st.segments.reduce((acc, s) => acc + (s.fullText?.length || 0), 0);
    st.shown = total;
    applyRowSegments(st.segments, total);
    for (const m of st.metaEls) {
      if (m && m.isConnected) {
        m.classList.remove('agyloom-meta-pending');
        m.classList.add('agyloom-meta-ready');
      }
    }
  }

  function triggerIconPop(iconEl) {
    if (!iconEl || !iconEl.isConnected) return;
    iconEl.classList.remove('agyloom-icon-pop');
    void iconEl.offsetWidth;
    iconEl.classList.add('agyloom-icon-pop');
    setTimeout(() => iconEl.classList.remove('agyloom-icon-pop'), 320);
  }

  function syncOrAnimateRowLabel(hostEl, iconEl, segments, metaEls, shouldAnimate) {
    const total = segments.reduce((acc, s) => acc + (s.fullText?.length || 0), 0);
    let st = rowRevealStates.get(hostEl);

    if (!loomConfig.smoothStream || (!shouldAnimate && (!st || !st.inQueue))) {
      if (st) {
        st.segments = segments;
        st.metaEls = metaEls;
        finishRowReveal(st);
      } else {
        applyRowSegments(segments, total);
        for (const m of metaEls) {
          if (m) m.classList.remove('agyloom-meta-pending');
        }
      }
      return;
    }

    const combinedNew = segments.map(s => s.fullText || '').join('');
    if (!st) {
      const isHiddenPending = hostEl.hasAttribute('data-agyloom-step-pending');
      st = {
        hostEl,
        iconEl,
        segments,
        metaEls,
        shown: 0,
        budget: 0,
        combinedTarget: combinedNew,
        startAt: isHiddenPending ? Number.MAX_SAFE_INTEGER : performance.now() + 95,
        inQueue: true
      };
      rowRevealStates.set(hostEl, st);
      if (!isHiddenPending) triggerIconPop(iconEl);
      for (const m of metaEls) {
        if (m) {
          m.classList.remove('agyloom-meta-ready');
          m.classList.add('agyloom-meta-pending');
        }
      }
      applyRowSegments(segments, 0);
      rowLabelQueue.push(st);
      ensureStreamTicker();
      return;
    }

    // Existing row updated (e.g. timer tick or running -> finished): preserve typed prefix
    const prevSlice = (st.combinedTarget || '').slice(0, st.shown);
    let common = 0;
    const maxLen = Math.min(prevSlice.length, combinedNew.length);
    while (common < maxLen && prevSlice.charCodeAt(common) === combinedNew.charCodeAt(common)) {
      common++;
    }
    st.segments = segments;
    st.metaEls = metaEls;
    st.combinedTarget = combinedNew;

    if (!st.inQueue) {
      if (combinedNew.length > common && (combinedNew.length - common) > 4 && shouldAnimate) {
        st.shown = common;
        st.startAt = performance.now() + 20;
        st.inQueue = true;
        applyRowSegments(segments, st.shown);
        rowLabelQueue.push(st);
        ensureStreamTicker();
      } else {
        finishRowReveal(st);
      }
    } else {
      st.shown = Math.min(st.shown, common);
      applyRowSegments(segments, st.shown);
    }
  }

  function extractLatestThinkTopic(text) {
    if (!text) return '';
    const str = String(text);
    const tail = str.length > 4096 ? str.slice(-4096) : str;
    let end = tail.length;
    while (end > 0) {
      const nl = tail.lastIndexOf('\n', end - 1);
      const t = tail.slice(nl + 1, end).trim();
      end = nl;
      if (!t) continue;
      let m = t.match(/^\*\*([^*\n]{2,40})\*\*$/);
      if (!m) m = t.match(/^#{1,4}\s+(.{2,40})$/);
      if (m && m[1]) {
        const clean = m[1].trim();
        return clean.length > 24 ? `${clean.slice(0, 23)}…` : clean;
      }
    }
    return '';
  }

  function getTurnState(respEl, executionId, defaultExpanded) {
    let persistent = executionId ? persistentTurnStore.get(executionId) : null;
    if (!persistent && executionId) {
      persistent = {
        expanded: Boolean(defaultExpanded),
        autoCollapsedOnReply: false,
        userInteractedExpanded: false,
        planCollapsed: false,
        toolsOnly: false,
        expandedCards: new Set(),
        collapsedThinks: new Set()
      };
      persistentTurnStore.set(executionId, persistent);
      pruneMapBounded(persistentTurnStore);
    }

    let ts = turnStates.get(respEl);
    if (!ts) {
      ts = {
        expanded: persistent ? persistent.expanded : Boolean(defaultExpanded),
        autoCollapsedOnReply: persistent ? Boolean(persistent.autoCollapsedOnReply) : false,
        userInteractedExpanded: persistent ? Boolean(persistent.userInteractedExpanded) : false,
        planCollapsed: persistent ? Boolean(persistent.planCollapsed) : false,
        toolsOnly: persistent ? persistent.toolsOnly : false,
        expandedCards: persistent ? persistent.expandedCards : new Set(),
        collapsedThinks: persistent ? persistent.collapsedThinks : new Set(),
        executionId,
        thinkStreams: new Map(),
        headerSig: '',
        bodyEls: new Map(),
        segmentStates: new Map()
      };
      turnStates.set(respEl, ts);
    } else if (executionId && !ts.executionId) {
      ts.executionId = executionId;
      if (persistent) {
        ts.expanded = persistent.expanded;
        ts.autoCollapsedOnReply = Boolean(persistent.autoCollapsedOnReply);
        ts.userInteractedExpanded = Boolean(persistent.userInteractedExpanded);
        ts.planCollapsed = Boolean(persistent.planCollapsed);
        ts.toolsOnly = persistent.toolsOnly;
        ts.expandedCards = persistent.expandedCards;
        ts.collapsedThinks = persistent.collapsedThinks;
      } else {
        persistentTurnStore.set(executionId, {
          expanded: ts.expanded,
          autoCollapsedOnReply: ts.autoCollapsedOnReply,
          userInteractedExpanded: ts.userInteractedExpanded,
          planCollapsed: ts.planCollapsed,
          toolsOnly: ts.toolsOnly,
          expandedCards: ts.expandedCards,
          collapsedThinks: ts.collapsedThinks
        });
      }
    }
    return ts;
  }

  function persistTurnPlanCollapsed(ts, val) {
    ts.planCollapsed = Boolean(val);
    if (ts.executionId) {
      const p = persistentTurnStore.get(ts.executionId);
      if (p) p.planCollapsed = Boolean(val);
    }
  }

  function getSegmentTurnState(baseTs, segKey) {
    if (!baseTs.segmentStates) baseTs.segmentStates = new Map();
    let segState = baseTs.segmentStates.get(segKey);
    if (!segState) {
      segState = {
        bodyEls: new Map(),
        thinkStreams: new Map(),
        headerSig: ''
      };
      for (const key of ['expanded', 'toolsOnly', 'executionId', 'expandedCards', 'collapsedThinks', 'autoCollapsedOnReply', 'userInteractedExpanded']) {
        Object.defineProperty(segState, key, {
          enumerable: true,
          get: () => baseTs[key],
          set: value => { baseTs[key] = value; }
        });
      }
      baseTs.segmentStates.set(segKey, segState);
    }
    return segState;
  }

  function persistTurnExpanded(ts, val, opts = {}) {
    ts.expanded = val;
    if (opts.userAction) ts.userInteractedExpanded = true;
    if (opts.autoCollapse !== undefined) ts.autoCollapsedOnReply = Boolean(opts.autoCollapse);
    if (ts.executionId) {
      const p = persistentTurnStore.get(ts.executionId);
      if (p) {
        p.expanded = val;
        if (opts.userAction) p.userInteractedExpanded = true;
        if (opts.autoCollapse !== undefined) p.autoCollapsedOnReply = Boolean(opts.autoCollapse);
      }
    }
  }

  function persistTurnToolsOnly(ts, val) {
    ts.toolsOnly = val;
    if (ts.executionId) {
      const p = persistentTurnStore.get(ts.executionId);
      if (p) p.toolsOnly = val;
    }
  }

  function isInsideCollapsibleBody(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.closest('[data-testid="thinking-collapsible-content"], [data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="ask-question-entry-readonly"]')) {
      return true;
    }
    const scrollBox = el.closest('.overflow-y-auto');
    if (
      scrollBox &&
      scrollBox.getAttribute('data-testid') !== 'autoscroll-viewport' &&
      scrollBox.getAttribute('data-step-list') !== 'true'
    ) {
      const stepList = scrollBox.closest('[data-step-list="true"]');
      if (stepList && scrollBox !== stepList) {
        const parent = scrollBox.parentElement;
        if (
          parent &&
          parent !== stepList &&
          stepList.contains(parent) &&
          parent.querySelector('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="thinking-collapsible-content"]')
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function isMarkdownInsideThinkingOrTools(md, scopeRoot) {
    if (!md) return false;
    if (isInsideCollapsibleBody(md)) return true;
    if (md.closest('[data-testid="planner-response-text"]')) return false;
    let cur = md.parentElement;
    while (cur && (!scopeRoot || cur === scopeRoot || scopeRoot.contains(cur))) {
      if (cur.classList?.contains('relative')) {
        const trig = cur.querySelector('[data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"]');
        if (trig) {
          const body = cur.querySelector('.overflow-y-auto, [data-testid="thinking-collapsible-content"]');
          if (body && body.contains(md)) {
            return true;
          }
        }
      }
      if (cur.hasAttribute?.('data-step-index')) break;
      if (cur === scopeRoot) break;
      cur = cur.parentElement;
    }
    return false;
  }

  function isStepHiddenReply(node, hiddenSteps) {
    if (!hiddenSteps || hiddenSteps.size === 0 || !node) return false;
    const stepEl = node.closest?.('[data-step-index]');
    const idx = stepEl?.getAttribute?.('data-step-index');
    return Boolean(idx && hiddenSteps.has(String(idx)));
  }

  function containsFinalReply(el, hiddenSteps = null) {
    if (!el || el.nodeType !== 1) return false;
    const checkPr = (pr) => {
      if (!pr || isStepHiddenReply(pr, hiddenSteps)) return false;
      if (isMarkdownInsideThinkingOrTools(pr, el)) return false;
      return true;
    };
    if (el.matches('[data-testid="planner-response-text"]') && checkPr(el)) return true;
    const prNodes = el.querySelectorAll('[data-testid="planner-response-text"]');
    for (const pr of prNodes) {
      if (checkPr(pr)) return true;
    }
    const checkMd = (md) => {
      if (!md) return false;
      const prAnc = md.closest('[data-testid="planner-response-text"]');
      if (prAnc && checkPr(prAnc)) return true;
      if (isStepHiddenReply(md, hiddenSteps)) return false;
      if (isMarkdownInsideThinkingOrTools(md, el)) return false;
      return true;
    };
    if (el.matches('[data-markdown-root]') && checkMd(el)) return true;
    const mds = el.querySelectorAll('[data-markdown-root]');
    for (const md of mds) {
      if (checkMd(md)) return true;
    }
    return false;
  }

  function containsInteractivePrompt(el) {
    if (!el || el.nodeType !== 1) return false;
    const interactive = el.querySelectorAll(
      'input, textarea, select, fieldset, iframe, [role="radiogroup"], [role="radio"], [role="checkbox"], [data-testid*="question"], [data-testid*="approval"], [data-testid*="confirm"], [data-testid*="artifact"], [data-testid*="mcp-app"], form'
    );
    for (const node of interactive) {
      if (node.matches('[data-testid="ask-question-entry-readonly"]')) continue;
      if (!node.closest('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-content"], [data-testid="ask-question-entry-readonly"]')) {
        return true;
      }
    }
    return false;
  }

  function containsStepPlan(el, hideStepPlan = false) {
    if (!el || el.nodeType !== 1 || hideStepPlan) return false;
    return Boolean(el.querySelector('[data-testid="step-plan"], [data-testid="step-plan-chip"]'));
  }

  function containsPreservedNative(el, opts = {}) {
    return containsFinalReply(el, opts.hiddenReplySteps) ||
      containsInteractivePrompt(el) ||
      containsStepPlan(el, opts.hideStepPlan);
  }

  function enhanceAnsweredQuestionCards(respEl) {
    if (!respEl) return;
    const entries = respEl.querySelectorAll('[data-testid="ask-question-entry-readonly"]');
    const handledCards = new Set();
    for (const entry of entries) {
      const card = entry.closest('.rounded-xl');
      if (!card || handledCards.has(card)) continue;
      handledCards.add(card);
      card.setAttribute('data-agyloom-q-card', '1');
      const head = card.firstElementChild;
      if (head && head.dataset.agyloomQBound !== '1') {
        head.dataset.agyloomQBound = '1';
        head.setAttribute('role', 'button');
        head.setAttribute('tabindex', '0');
        const toggleCard = (e) => {
          e.preventDefault();
          e.stopPropagation();
          const isOpen = card.getAttribute('data-agyloom-q-open') === '1';
          if (isOpen) card.removeAttribute('data-agyloom-q-open');
          else card.setAttribute('data-agyloom-q-open', '1');
        };
        head.addEventListener('click', toggleCard);
        head.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') toggleCard(e);
        });
      }
    }
  }

  function markNativeHidden(respEl, opts = null) {
    enhanceAnsweredQuestionCards(respEl);
    const resolvedOpts = opts || respEl.__agyloomHideOpts || {};
    if (opts) respEl.__agyloomHideOpts = opts;
    const hiddenSteps = resolvedOpts.hiddenReplySteps instanceof Set ? resolvedOpts.hiddenReplySteps : null;
    const pendingSteps = resolvedOpts.pendingReplySteps instanceof Set ? resolvedOpts.pendingReplySteps : null;
    const hiddenNativeNodes = resolvedOpts.hiddenNativeNodes instanceof Set ? resolvedOpts.hiddenNativeNodes : null;
    const hideStepPlan = Boolean(resolvedOpts.hideStepPlan);

    const stepList = respEl.querySelector(':scope > [data-step-list="true"]');
    if (!stepList) return;

    // Clear stale native-hidden marks on reply text/markdown nodes that are no longer hidden or in collapsible bodies
    stepList.querySelectorAll('[data-agyloom-native-hidden="1"]').forEach((node) => {
      if (node.closest('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-content"]')) return;
      if (isInsideCollapsibleBody(node)) return;
      const stepEl = node.closest('[data-step-index]');
      const idx = stepEl?.getAttribute('data-step-index');
      if (hiddenSteps && idx && hiddenSteps.has(String(idx)) && !(pendingSteps && pendingSteps.has(String(idx)))) return;
      if (node.matches('[data-testid="planner-response-text"], [data-markdown-root]')) {
        node.removeAttribute('data-agyloom-native-hidden');
      }
    });

    // Ensure non-hidden steps that contain preserved reply content are not themselves hidden
    stepList.querySelectorAll('[data-step-index]').forEach((stepNode) => {
      const idx = stepNode.getAttribute('data-step-index');
      if (hiddenSteps && idx && hiddenSteps.has(String(idx)) && !(pendingSteps && pendingSteps.has(String(idx)))) return;
      if (isInsideCollapsibleBody(stepNode)) return;
      if (stepNode.hasAttribute('data-agyloom-native-hidden') && containsFinalReply(stepNode, hiddenSteps)) {
        stepNode.removeAttribute('data-agyloom-native-hidden');
      }
    });

    // Explicitly hide native step-plan & chip inside stepList when pinned in top dock
    if (hideStepPlan) {
      stepList.querySelectorAll('[data-testid="step-plan"], [data-testid="step-plan-chip"]').forEach((p) => {
        p.setAttribute('data-agyloom-native-hidden', '1');
      });
    }

    // Hide native intermediate replies that are rendered as standalone timeline blocks above stepList
    if (hiddenSteps && hiddenSteps.size > 0) {
      stepList.querySelectorAll('[data-step-index]').forEach((stepNode) => {
        const idx = stepNode.getAttribute('data-step-index');
        if (!idx || !hiddenSteps.has(String(idx))) return;
        if (pendingSteps && pendingSteps.has(String(idx))) return;
        const pr = stepNode.querySelector('[data-testid="planner-response-text"]') || stepNode;
        if (!containsInteractivePrompt(pr)) {
          pr.setAttribute('data-agyloom-native-hidden', '1');
        }
      });
    }

    for (const child of stepList.children) {
      if (child.hasAttribute('data-agyloom-owned')) continue;
      const isForcedHidden = Boolean(
        hiddenNativeNodes &&
        (hiddenNativeNodes.has(child) || Array.from(hiddenNativeNodes).some((n) => n && child.contains(n)))
      );
      if (isForcedHidden) {
        child.setAttribute('data-agyloom-native-hidden', '1');
        continue;
      }
      const hasCollapsible = Boolean(
        child.querySelector('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="thinking-collapsible-content"]')
      );
      const keepVisible = containsPreservedNative(child, resolvedOpts);

      if (keepVisible) {
        if (child.hasAttribute('data-agyloom-native-hidden')) {
          child.removeAttribute('data-agyloom-native-hidden');
        }
        const subTriggers = child.querySelectorAll(
          '[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="thinking-collapsible-content"]'
        );
        for (const sub of subTriggers) {
          const tid = sub.getAttribute('data-testid');
          if (tid === 'thinking-collapsible-content') {
            const box = sub.closest('.overflow-y-auto') || sub.closest('.relative');
            if (box && box !== child && child.contains(box) && containsPreservedNative(box, resolvedOpts)) {
              box.removeAttribute('data-agyloom-native-hidden');
              if (!containsPreservedNative(sub, resolvedOpts)) {
                sub.setAttribute('data-agyloom-native-hidden', '1');
              }
            } else {
              const hideBox = (box && box !== child && child.contains(box)) ? box : sub;
              if (hideBox && !containsPreservedNative(hideBox, resolvedOpts)) {
                hideBox.setAttribute('data-agyloom-native-hidden', '1');
              }
            }
            continue;
          }
          const rel = sub.closest('.relative');
          const relHasPreserved = Boolean(rel && child.contains(rel) && containsPreservedNative(rel, resolvedOpts));
          if (relHasPreserved && rel) {
            rel.removeAttribute('data-agyloom-native-hidden');
            for (const rc of rel.children) {
              if (rc.hasAttribute('data-agyloom-owned')) continue;
              if (containsPreservedNative(rc, resolvedOpts)) {
                rc.removeAttribute('data-agyloom-native-hidden');
              } else {
                rc.setAttribute('data-agyloom-native-hidden', '1');
              }
            }
          } else {
            const hideTarget = (rel && rel !== child && child.contains(rel)) ? rel : sub;
            if (hideTarget && !containsPreservedNative(hideTarget, resolvedOpts)) {
              hideTarget.setAttribute('data-agyloom-native-hidden', '1');
              if (hideTarget === sub && sub.nextElementSibling && !containsPreservedNative(sub.nextElementSibling, resolvedOpts)) {
                sub.nextElementSibling.setAttribute('data-agyloom-native-hidden', '1');
              }
            }
          }
        }
        for (const planEl of child.querySelectorAll('[data-testid="step-plan"]')) {
          if (hideStepPlan) {
            planEl.setAttribute('data-agyloom-native-hidden', '1');
          } else if (planEl.hasAttribute('data-agyloom-native-hidden')) {
            planEl.removeAttribute('data-agyloom-native-hidden');
          }
          const siblings = planEl.parentElement ? planEl.parentElement.children : [];
          for (const sib of siblings) {
            if (sib === planEl || containsPreservedNative(sib, resolvedOpts)) continue;
            sib.setAttribute('data-agyloom-native-hidden', '1');
          }
        }
      } else if (hasCollapsible || child.hasAttribute('data-step-index') || (hideStepPlan && child.querySelector('[data-testid="step-plan"], [data-testid="step-plan-chip"]'))) {
        child.setAttribute('data-agyloom-native-hidden', '1');
      } else if (child.hasAttribute('data-agyloom-native-hidden')) {
        child.removeAttribute('data-agyloom-native-hidden');
      }
    }
  }

  function buildToolCardElement(item) {
    const resolved = typeof item.getCardContent === 'function' ? item.getCardContent() : item;
    const cardInput = resolved.cardInput || '';
    const cardOutput = resolved.cardOutput || '';
    if (!cardInput && !cardOutput) return null;

    const card = document.createElement('div');
    card.className = 'agyloom-tool-card';

    if (item.cardMetaLeft || item.cardMetaRight) {
      const metaBar = document.createElement('div');
      metaBar.className = 'agyloom-card-meta-bar';
      const leftSpan = document.createElement('span');
      leftSpan.textContent = item.cardMetaLeft || '';
      const rightSpan = document.createElement('span');
      rightSpan.textContent = item.cardMetaRight || '';
      metaBar.appendChild(leftSpan);
      metaBar.appendChild(rightSpan);
      card.appendChild(metaBar);
    }

    const cardBody = document.createElement('div');
    cardBody.className = 'agyloom-card-body';
    if (cardInput) {
      const preIn = document.createElement('pre');
      preIn.className = 'agyloom-card-section';
      preIn.textContent = cardInput;
      cardBody.appendChild(preIn);
    }
    if (cardOutput) {
      const preOut = document.createElement('pre');
      preOut.className = 'agyloom-card-section';
      preOut.textContent = cardOutput;
      cardBody.appendChild(preOut);
    }
    card.appendChild(cardBody);
    return card;
  }

  function syncLazyToolCard(itemEl, item, isOpen) {
    const existingCard = itemEl.querySelector(':scope > .agyloom-tool-card');
    if (!isOpen) {
      if (existingCard) existingCard.remove();
      return;
    }
    const cardSig = `${item.cardMetaLeft || ''}|${item.cardMetaRight || ''}|${item.cardSigLen || (item.cardInput?.length || 0) + ':' + (item.cardOutput?.length || 0)}`;
    if (existingCard && existingCard.dataset.agyloomCardSig === cardSig) return;
    const nextCard = buildToolCardElement(item);
    if (existingCard) existingCard.remove();
    if (nextCard) {
      nextCard.dataset.agyloomCardSig = cardSig;
      itemEl.appendChild(nextCard);
    }
  }

  function renderToolItemNode(item, ts, shouldAnimateNew, parentEl) {
    let isNewToolEl = false;
    let itemEl = ts.bodyEls.get(item.id);
    if (!itemEl) {
      isNewToolEl = true;
      itemEl = document.createElement('div');
      itemEl.className = 'agyloom-tool-item';
      itemEl.setAttribute('data-agyloom-owned', '1');
      ts.bodyEls.set(item.id, itemEl);
      parentEl.appendChild(itemEl);

      if (shouldAnimateNew && loomConfig.smoothStream && !queuedCustomSteps.has(itemEl)) {
        queuedCustomSteps.add(itemEl);
        const now = performance.now();
        if (customStepQueue.length > 0 || (now - lastCustomStepRevealTs < 135)) {
          itemEl.setAttribute('data-agyloom-step-pending', '1');
          customStepQueue.push(itemEl);
          ensureStreamTicker();
        } else {
          lastCustomStepRevealTs = now;
          itemEl.setAttribute('data-agyloom-enter', '1');
          setTimeout(() => itemEl.removeAttribute('data-agyloom-enter'), 260);
        }
      }
    }

    itemEl.__agyloomItem = item;
    const hasCard = Boolean(item.hasCard || item.cardInput || item.cardOutput);
    const cardLenSig = hasCard ? (item.cardSigLen || `${item.cardInput?.length || 0}:${item.cardOutput?.length || 0}`) : '';
    const pillSig = item.pillRight ? `${item.pillRight.text}:${item.pillRight.tone || ''}` : '';
    const sig = `${item.cat}|${item.special || ''}|${item.verb}|${item.target}|${item.isRunning ? 1 : 0}|${item.diffStats ? `${item.diffStats.add}/${item.diffStats.del}` : ''}|${pillSig}|${cardLenSig}`;
    const isCardOpen = hasCard && ts.expandedCards.has(item.id);

    setAttrIfChanged(itemEl, 'data-cat', item.cat);
    if (item.special) {
      setAttrIfChanged(itemEl, 'data-special', item.special);
      setAttrIfChanged(itemEl, 'data-special-key', item.specialKey);
    } else {
      removeAttrIfPresent(itemEl, 'data-special');
      removeAttrIfPresent(itemEl, 'data-special-key');
    }
    if (hasCard) setAttrIfChanged(itemEl, 'data-expandable', '1');
    else removeAttrIfPresent(itemEl, 'data-expandable');

    if (isCardOpen) setAttrIfChanged(itemEl, 'data-card-open', '1');
    else removeAttrIfPresent(itemEl, 'data-card-open');

    if (item.isRunning) setAttrIfChanged(itemEl, 'data-running', '1');
    else removeAttrIfPresent(itemEl, 'data-running');

    if (itemEl.dataset.agyloomToolSig !== sig) {
      itemEl.dataset.agyloomToolSig = sig;
      const dotKind = item.special === 'skill' ? 'skill' : (item.special === 'mcp' ? 'mcp' : (item.cat || 'other'));
      const prevIcon = itemEl.querySelector(':scope > .agyloom-tool-row > .agyloom-tool-icon');
      const iconBox = (prevIcon && prevIcon.getAttribute('data-agyloom-cat') === dotKind)
        ? prevIcon
        : (() => {
            const box = document.createElement('span');
            box.className = 'agyloom-tool-icon';
            box.setAttribute('data-agyloom-cat', dotKind);
            box.innerHTML = renderStatusGlyphHtml(dotKind);
            return box;
          })();
      itemEl.textContent = '';

      const rowBtn = document.createElement('button');
      rowBtn.type = 'button';
      rowBtn.className = 'agyloom-tool-row';
      rowBtn.title = item.title || item.target;
      rowBtn.appendChild(iconBox);

      if (item.badgeLabel) {
        const badge = document.createElement('span');
        badge.className = 'agyloom-tool-badge';
        badge.setAttribute('data-kind', item.special);
        badge.textContent = item.badgeLabel;
        rowBtn.appendChild(badge);
      }

      const labelSegments = [];
      const metaNodes = [];

      if (!(item.special === 'mcp' && !item.isRunning)) {
        const verbEl = document.createElement('span');
        verbEl.className = item.isRunning ? 'agyloom-tool-verb agyloom-shimmer-text' : 'agyloom-tool-verb';
        rowBtn.appendChild(verbEl);
        labelSegments.push({ el: verbEl, fullText: item.verb });
      }

      const targetEl = document.createElement('span');
      targetEl.className = item.isRunning ? 'agyloom-tool-target agyloom-shimmer-text' : 'agyloom-tool-target';
      rowBtn.appendChild(targetEl);
      labelSegments.push({ el: targetEl, fullText: item.target });

      const rightWrap = document.createElement('span');
      rightWrap.className = 'agyloom-tool-meta-right';
      metaNodes.push(rightWrap);

      if (item.diffStats && (item.diffStats.add > 0 || item.diffStats.del > 0)) {
        const diffEl = document.createElement('span');
        diffEl.className = 'agyloom-tool-diff';
        if (item.diffStats.add > 0) {
          const a = document.createElement('span');
          a.className = 'agyloom-diff-add';
          a.textContent = `+${item.diffStats.add}`;
          diffEl.appendChild(a);
        }
        if (item.diffStats.del > 0) {
          const d = document.createElement('span');
          d.className = 'agyloom-diff-del';
          d.textContent = `-${item.diffStats.del}`;
          diffEl.appendChild(d);
        }
        rightWrap.appendChild(diffEl);
      }

      if (item.pillRight?.text) {
        const pill = document.createElement('span');
        pill.className = 'agyloom-tool-pill';
        if (item.pillRight.tone) pill.setAttribute('data-tone', item.pillRight.tone);
        pill.textContent = item.pillRight.text;
        rightWrap.appendChild(pill);
      }

      if (hasCard) {
        rightWrap.insertAdjacentHTML('beforeend', ICONS.toolChevron);
        rowBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const curItem = itemEl.__agyloomItem || item;
          if (ts.expandedCards.has(curItem.id)) {
            ts.expandedCards.delete(curItem.id);
            itemEl.removeAttribute('data-card-open');
            syncLazyToolCard(itemEl, curItem, false);
          } else {
            ts.expandedCards.add(curItem.id);
            itemEl.setAttribute('data-card-open', '1');
            syncLazyToolCard(itemEl, curItem, true);
          }
        });
      }

      if (rightWrap.childNodes.length > 0) rowBtn.appendChild(rightWrap);
      itemEl.appendChild(rowBtn);

      syncOrAnimateRowLabel(itemEl, iconBox, labelSegments, metaNodes, shouldAnimateNew && isNewToolEl);

      if (isCardOpen) {
        syncLazyToolCard(itemEl, item, true);
      }
    } else if (hasCard) {
      syncLazyToolCard(itemEl, item, isCardOpen);
    }

    if (itemEl.parentElement !== parentEl) parentEl.appendChild(itemEl);
  }

  function renderStatusGlyphHtml(kind) {
    const dot = (cx, cy, r, d, cls = 'agyloom-dot') =>
      `<circle class="${cls}" cx="${cx}" cy="${cy}" r="${r}" style="--d:${d}ms"/>`;
    const wrapRotor = (svgCls, inner) =>
      `<svg class="agyloom-dot-svg ${svgCls}" viewBox="0 0 24 24" aria-hidden="true"><g class="agyloom-dot-rotor">${inner}</g></svg>`;
    switch (kind) {
      case 'done':
        return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-opacity="0.28" stroke-width="1.6"/><circle cx="12" cy="12" r="5.5" fill="currentColor" fill-opacity="0.12"/><path d="M8.8 12.3l2.2 2.2 4.3-4.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      case 'thinking':
        // 9-dot symmetrical rosette (center hub + 8 equal circle dots, clean & orderly at rest)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 12, 2.0, 0),
          dot(12, 4.4, 1.65, 100),
          dot(17.37, 6.63, 1.65, 200),
          dot(19.6, 12, 1.65, 300),
          dot(17.37, 17.37, 1.65, 400),
          dot(12, 19.6, 1.65, 500),
          dot(6.63, 17.37, 1.65, 600),
          dot(4.4, 12, 1.65, 700),
          dot(6.63, 6.63, 1.65, 800)
        ].join(''));
      case 'terminal':
        // 6-dot regular hexagon ring (equal dot radii)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 4.8, 2.0, 0),
          dot(18.24, 8.4, 2.0, 130),
          dot(18.24, 15.6, 2.0, 260),
          dot(12, 19.2, 2.0, 390),
          dot(5.76, 15.6, 2.0, 520),
          dot(5.76, 8.4, 2.0, 650)
        ].join(''));
      case 'read':
        // 8-dot regular circle ring (equal dot radii)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 4.2, 1.85, 0),
          dot(17.52, 6.48, 1.85, 100),
          dot(19.8, 12, 1.85, 200),
          dot(17.52, 17.52, 1.85, 300),
          dot(12, 19.8, 1.85, 400),
          dot(6.48, 17.52, 1.85, 500),
          dot(4.2, 12, 1.85, 600),
          dot(6.48, 6.48, 1.85, 700)
        ].join(''));
      case 'write':
        // 3-dot symmetrical horizontal trio (equal dot radii)
        return wrapRotor('agyloom-dots-bounce', [
          dot(5.4, 12, 2.2, 0),
          dot(12, 12, 2.2, 150),
          dot(18.6, 12, 2.2, 300)
        ].join(''));
      case 'mcp':
        // 7-dot regular hexagonal honeycomb (hub + 6 equal outer dots)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 12, 1.95, 0),
          dot(12, 4.6, 1.85, 110),
          dot(18.41, 8.3, 1.85, 220),
          dot(18.41, 15.7, 1.85, 330),
          dot(12, 19.4, 1.85, 440),
          dot(5.59, 15.7, 1.85, 550),
          dot(5.59, 8.3, 1.85, 660)
        ].join(''));
      case 'skill':
        // 5-dot symmetrical diamond star (center + 4 equal cardinal dots)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 12, 2.1, 0),
          dot(12, 4.8, 2.0, 140),
          dot(19.2, 12, 2.0, 280),
          dot(12, 19.2, 2.0, 420),
          dot(4.8, 12, 2.0, 560)
        ].join(''));
      case 'web':
        // 6-dot symmetrical concentric triangles (equal outer trio + equal inner trio)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 4.5, 1.85, 0),
          dot(18.5, 15.75, 1.85, 260),
          dot(5.5, 15.75, 1.85, 520),
          dot(12, 9.0, 1.6, 130),
          dot(14.6, 13.5, 1.6, 390),
          dot(9.4, 13.5, 1.6, 650)
        ].join(''));
      case 'agent':
        // 3-dot equilateral triangle (equal dot radii)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 5.2, 2.25, 0),
          dot(6.11, 15.4, 2.25, 220),
          dot(17.89, 15.4, 2.25, 440)
        ].join(''));
      case 'question':
        // 5-dot regular pentagon (equal dot radii)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 4.6, 2.0, 0),
          dot(19.04, 9.71, 2.0, 150),
          dot(16.35, 17.99, 2.0, 300),
          dot(7.65, 17.99, 2.0, 450),
          dot(4.96, 9.71, 2.0, 600)
        ].join(''));
      default:
        // 4-dot symmetrical diamond ring (equal dot radii)
        return wrapRotor('agyloom-dots-orbit', [
          dot(12, 5.0, 2.1, 0),
          dot(19.0, 12, 2.1, 180),
          dot(12, 19.0, 2.1, 360),
          dot(5.0, 12, 2.1, 540)
        ].join(''));
    }
  }

  const KIND_DISPLAY_NAMES = {
    thinking: 'Thinking',
    terminal: 'Terminal',
    read: 'Read',
    write: 'Write',
    skill: 'Skill',
    mcp: 'MCP',
    web: 'Web',
    agent: 'Agent',
    question: 'Input',
    other: 'Tool'
  };

  function collectActiveIndicators(model, isDisplayRunning, hasWaitingInput) {
    if (!isDisplayRunning && !hasWaitingInput) return [];
    const byKind = new Map();
    const addKind = (kind, title) => {
      if (!byKind.has(kind)) {
        byKind.set(kind, {
          kind,
          label: KIND_DISPLAY_NAMES[kind] || 'Tool',
          titles: []
        });
      }
      const rec = byKind.get(kind);
      if (title && rec.titles.length < 3 && !rec.titles.includes(title)) {
        rec.titles.push(title);
      }
    };

    for (const p of model.allPhases || model.phases || []) {
      if (p.isStreaming) addKind('thinking', 'Model reasoning');
      for (const c of p.children || []) {
        if (!c.isRunning) continue;
        const k = c.special === 'skill' ? 'skill' : (c.special === 'mcp' ? 'mcp' : (c.cat || 'other'));
        addKind(k, c.title || c.target);
      }
    }

    if (byKind.size === 0) {
      addKind('thinking', textQueue.length > 0 ? 'Writing response' : 'Model reasoning');
    }

    return Array.from(byKind.values()).map(item => ({
      ...item,
      tooltip: item.titles.length ? `${item.label}: ${item.titles.join(', ')}` : item.label
    }));
  }

  function reconcileChainBody(bodyEl, chainPhases, ts, isLatestTurn, isStreamingNow) {
    // Reconcile Schema B Two-Column Tree (Left: Trunk = Thought + Direct Tools, Right: Derived Follow-up Branches)
    const shouldAnimateNew = (performance.now() - mountedAt > 400) && isLatestTurn && isStreamingNow;
    const validIds = new Set();

    const treeUnits = [];
    for (const phase of chainPhases) {
      const previous = treeUnits[treeUnits.length - 1];
      const canAttachFollowup = !phase.hasThinking && !phase.replyText && phase.kind === 'followup' &&
        previous && !previous.lead.replyText;
      if (canAttachFollowup) {
        previous.followups.push(phase);
      } else {
        treeUnits.push({ key: `unit_${phase.id}`, lead: phase, followups: [] });
      }
    }

    let bodyStructureChanged = false;
    const reconcilePhaseNode = (phase, containerEl, isBranchMode = false) => {
      validIds.add(phase.id);
      let isNewPhaseEl = false;
      let phaseEl = ts.bodyEls.get(phase.id);
      let childrenEl;

      if (!phaseEl) {
        isNewPhaseEl = true;
        bodyStructureChanged = true;
        phaseEl = document.createElement('div');
        phaseEl.className = isBranchMode ? 'agyloom-branch-group' : 'agyloom-phase-node';
        phaseEl.setAttribute('data-agyloom-owned', '1');
        ts.bodyEls.set(phase.id, phaseEl);

        if (phase.hasThinking) {
          const isOpen = !ts.collapsedThinks.has(phase.id);
          phaseEl.setAttribute('data-think-open', isOpen ? '1' : '0');

          const headBtn = document.createElement('button');
          headBtn.type = 'button';
          headBtn.className = 'agyloom-think-head';

          const iconWrap = document.createElement('span');
          iconWrap.className = 'agyloom-think-icon';
          iconWrap.innerHTML = renderStatusGlyphHtml('thinking');

          const titleSpan = document.createElement('span');
          titleSpan.className = 'agyloom-think-title';

          const subSpan = document.createElement('span');
          subSpan.className = 'agyloom-think-sub';

          headBtn.appendChild(iconWrap);
          headBtn.appendChild(titleSpan);
          headBtn.appendChild(subSpan);
          headBtn.insertAdjacentHTML('beforeend', ICONS.thinkChevron);

          const proseWrap = document.createElement('div');
          proseWrap.className = 'agyloom-think-prose-wrap';

          const proseEl = document.createElement('div');
          proseEl.className = 'agyloom-think-prose';
          proseEl.addEventListener('scroll', () => {
            if (proseEl.dataset.programmaticScroll === '1') return;
            const distFromBottom = proseEl.scrollHeight - proseEl.clientHeight - proseEl.scrollTop;
            proseEl.dataset.userScrolled = distFromBottom > 22 ? '1' : '0';
            setAttrIfChanged(proseWrap, 'data-at-bottom', distFromBottom < 12 ? '1' : '0');
          }, { passive: true });

          headBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (ts.collapsedThinks.has(phase.id)) {
              ts.collapsedThinks.delete(phase.id);
              phaseEl.setAttribute('data-think-open', '1');
              const tObj = ts.thinkStreams.get(phase.id);
              if (tObj && !tObj.inQueue && tObj.targetText) {
                renderThinkingProse(proseEl, tObj.targetText);
                tObj.shownLen = tObj.targetText.length;
              }
              scheduleTreeBalance(bodyEl);
            } else {
              ts.collapsedThinks.add(phase.id);
              phaseEl.setAttribute('data-think-open', '0');
            }
          });

          proseWrap.appendChild(proseEl);

          const thinkBar = document.createElement('div');
          thinkBar.className = 'agyloom-think-bar';
          thinkBar.appendChild(headBtn);
          const hline = document.createElement('span');
          hline.className = 'agyloom-think-hline';
          hline.setAttribute('aria-hidden', 'true');
          thinkBar.appendChild(hline);

          phaseEl.appendChild(thinkBar);
          phaseEl.appendChild(proseWrap);

          if (shouldAnimateNew && phase.isStreaming && isOpen) {
            const tObj = { containerEl: proseEl, targetText: phase.thinkingText, shownLen: 0, inQueue: true };
            ts.thinkStreams.set(phase.id, tObj);
            customThinkQueue.push(tObj);
            ensureStreamTicker();
          } else {
            if (isOpen) {
              renderThinkingProse(proseEl, phase.thinkingText);
            }
            ts.thinkStreams.set(phase.id, { containerEl: proseEl, targetText: phase.thinkingText, shownLen: phase.thinkingText.length, inQueue: false });
          }
        } else {
          const silentHead = document.createElement('div');
          silentHead.className = 'agyloom-phase-silent-head';
          silentHead.setAttribute('data-kind', phase.kind || 'followup');
          const icon = document.createElement('span');
          icon.className = 'agyloom-phase-silent-icon';
          icon.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="2.5" fill="currentColor"/></svg>';
          const labelSpan = document.createElement('span');
          labelSpan.className = 'agyloom-phase-silent-label';
          silentHead.appendChild(icon);
          silentHead.appendChild(labelSpan);
          phaseEl.appendChild(silentHead);
        }

        childrenEl = document.createElement('div');
        childrenEl.className = 'agyloom-phase-children';
        phaseEl.appendChild(childrenEl);
      } else {
        childrenEl = phaseEl.querySelector(':scope > .agyloom-phase-children');
      }

      // Fast-path skip for already-finished unchanged phases
      const tObjStream = phase.hasThinking ? ts.thinkStreams.get(phase.id) : null;
      const isPhaseVisuallyStreaming = Boolean(phase.isStreaming || tObjStream?.inQueue);
      const anyChildRunning = phase.children.some(c => c.isRunning);
      const isOpenThink = !ts.collapsedThinks.has(phase.id);
      if (!isNewPhaseEl && !isPhaseVisuallyStreaming && !anyChildRunning) {
        const lastChild = phase.children.length ? phase.children[phase.children.length - 1] : null;
        const quickPhaseSig = `${phase.hasThinking ? 1 : 0}|${isOpenThink ? 1 : 0}|${phase.thinkingText.length}|${phase.durSec}|${phase.children.length}|${lastChild ? lastChild.id + ':' + (lastChild.latency || '') + ':' + (ts.expandedCards.has(lastChild.id) ? 1 : 0) : ''}|${ts.expandedCards.size}`;
        if (phaseEl.__agyloomPhaseSig === quickPhaseSig && phaseEl.parentElement === containerEl) {
          for (let ci = 0; ci < phase.children.length; ci++) {
            validIds.add(phase.children[ci].id);
          }
          return;
        }
        phaseEl.__agyloomPhaseSig = quickPhaseSig;
      } else {
        phaseEl.__agyloomPhaseSig = '';
      }

      setAttrIfChanged(phaseEl, 'data-has-tools', phase.children.length > 0 ? '1' : '0');
      setAttrIfChanged(phaseEl, 'data-has-think', phase.hasThinking ? '1' : '0');

      if (phase.hasThinking) {
        setAttrIfChanged(phaseEl, 'data-think-open', isOpenThink ? '1' : '0');
        setAttrIfChanged(phaseEl, 'data-streaming', isPhaseVisuallyStreaming ? '1' : '0');
        const liveSec = phase.isStreaming && phase.startedAtMs
          ? Math.max(1, Math.floor((Date.now() - phase.startedAtMs) / 1000))
          : phase.durSec;
        const topic = phase.isStreaming ? extractLatestThinkTopic(phase.thinkingText) : '';
        const thinkLabel = phase.isStreaming
          ? (topic ? `Thinking · ${topic} · ${liveSec}s` : `Thinking · ${liveSec}s`)
          : (phase.durSec > 0 ? `Thought for ${formatDurationSec(phase.durSec)}` : 'Thought');
        const subParts = [];
        if (phase.children.length > 0) {
          subParts.push(`${phase.children.length} ${phase.children.length === 1 ? 'tool' : 'tools'}`);
        }
        subParts.push(`${phase.thinkingText.length} chars`);
        const subText = subParts.join(' · ');

        const iconWrap = phaseEl.querySelector('.agyloom-think-head > .agyloom-think-icon');
        const titleSpan = phaseEl.querySelector('.agyloom-think-head > .agyloom-think-title');
        const subSpan = phaseEl.querySelector('.agyloom-think-head > .agyloom-think-sub');
        if (titleSpan) {
          if (phase.isStreaming) titleSpan.classList.add('agyloom-shimmer-text');
          else titleSpan.classList.remove('agyloom-shimmer-text');
          syncOrAnimateRowLabel(
            phaseEl,
            iconWrap,
            [{ el: titleSpan, fullText: thinkLabel }],
            subSpan ? [subSpan] : [],
            shouldAnimateNew && isNewPhaseEl
          );
        }
        if (subSpan && subSpan.textContent !== subText) subSpan.textContent = subText;

        const tObj = tObjStream;
        if (tObj && tObj.targetText !== phase.thinkingText) {
          bodyStructureChanged = true;
          tObj.targetText = phase.thinkingText;
          if (!isOpenThink) {
            tObj.inQueue = false;
            tObj.shownLen = phase.thinkingText.length;
          } else if (shouldAnimateNew) {
            if (!tObj.inQueue) {
              tObj.inQueue = true;
              customThinkQueue.push(tObj);
            }
            ensureStreamTicker();
          } else {
            tObj.shownLen = phase.thinkingText.length;
            renderThinkingProse(tObj.containerEl, phase.thinkingText);
          }
        }
      } else {
        setAttrIfChanged(phaseEl, 'data-running', anyChildRunning ? '1' : '0');
        const silentHead = phaseEl.querySelector(':scope > .agyloom-phase-silent-head');
        if (silentHead) {
          const kind = phase.kind || 'followup';
          setAttrIfChanged(silentHead, 'data-kind', kind);
          setAttrIfChanged(silentHead, 'data-running', anyChildRunning ? '1' : '0');
          const labelSpan = silentHead.querySelector('.agyloom-phase-silent-label') || silentHead.querySelector('span:last-child');
          const allQuestions = phase.children.length > 0 && phase.children.every(c => c.cat === 'question');
          const n = phase.children.length;
          let txt;
          if (allQuestions) {
            txt = anyChildRunning ? 'Waiting for your input' : 'Interactive prompt';
          } else if (kind === 'direct') {
            txt = n > 1 ? `Direct · ${n} tools` : 'Direct · 1 tool';
          } else {
            txt = n > 1 ? `Follow-up · ${n} tools` : 'Follow-up · 1 tool';
          }
          if (labelSpan && labelSpan.textContent !== txt) labelSpan.textContent = txt;
        }
      }

      if (childrenEl) {
        const prevToolCount = childrenEl.getAttribute('data-tool-count');
        const nextToolCount = String(phase.children.length);
        if (prevToolCount !== nextToolCount) {
          childrenEl.setAttribute('data-tool-count', nextToolCount);
          bodyStructureChanged = true;
        }
        setAttrIfChanged(childrenEl, 'data-multi', phase.children.length >= 2 ? '1' : '0');
        if (phase.children.length === 0) {
          if (childrenEl.style.display !== 'none') childrenEl.style.display = 'none';
        } else {
          if (childrenEl.style.display !== '') childrenEl.style.display = '';
          for (const childItem of phase.children) {
            validIds.add(childItem.id);
            renderToolItemNode(childItem, ts, shouldAnimateNew, childrenEl);
          }
        }
      }

      if (phaseEl.parentElement !== containerEl) containerEl.appendChild(phaseEl);
    };

    for (const unit of treeUnits) {
      validIds.add(unit.key);
      let unitEl = ts.bodyEls.get(unit.key);
      let trunkEl;
      let branchesEl;

      if (!unitEl) {
        bodyStructureChanged = true;
        unitEl = document.createElement('div');
        unitEl.className = 'agyloom-tree-unit';
        unitEl.setAttribute('data-agyloom-owned', '1');

        trunkEl = document.createElement('div');
        trunkEl.className = 'agyloom-tree-trunk';

        branchesEl = document.createElement('div');
        branchesEl.className = 'agyloom-tree-branches';

        unitEl.appendChild(trunkEl);
        unitEl.appendChild(branchesEl);
        ts.bodyEls.set(unit.key, unitEl);
        bodyEl.appendChild(unitEl);
      } else {
        trunkEl = unitEl.querySelector(':scope > .agyloom-tree-trunk');
        branchesEl = unitEl.querySelector(':scope > .agyloom-tree-branches');
      }

      const hasBranches = unit.followups.length > 0;
      const trunkHasTools = unit.lead.children.length > 0;
      if (unitEl.getAttribute('data-has-branches') !== (hasBranches ? '1' : '0')) {
        unitEl.setAttribute('data-has-branches', hasBranches ? '1' : '0');
        bodyStructureChanged = true;
      }
      setAttrIfChanged(unitEl, 'data-trunk-has-tools', trunkHasTools ? '1' : '0');

      reconcilePhaseNode(unit.lead, trunkEl, false);

      if (hasBranches) {
        if (branchesEl) {
          if (branchesEl.style.display !== '') branchesEl.style.display = '';
          const mergedFollowupChildren = [];
          let branchRunning = false;
          for (const fPhase of unit.followups) {
            for (const fc of fPhase.children) {
              mergedFollowupChildren.push(fc);
              if (fc.isRunning) branchRunning = true;
            }
          }
          setAttrIfChanged(unitEl, 'data-branch-running', branchRunning ? '1' : '0');
          const mergedFollowupPhase = {
            id: `branches_${unit.lead.id}`,
            kind: 'followup',
            hasThinking: false,
            thinkingText: '',
            durSec: 0,
            isStreaming: false,
            children: mergedFollowupChildren
          };
          reconcilePhaseNode(mergedFollowupPhase, branchesEl, true);
        }
      } else {
        removeAttrIfPresent(unitEl, 'data-branch-running');
        if (branchesEl && branchesEl.style.display !== 'none') branchesEl.style.display = 'none';
      }

      if (unitEl.parentElement !== bodyEl) bodyEl.appendChild(unitEl);
    }

    for (const [id, el] of ts.bodyEls.entries()) {
      if (!validIds.has(id)) {
        bodyStructureChanged = true;
        el.remove();
        ts.bodyEls.delete(id);
        ts.thinkStreams.delete(id);
      }
    }

    if (ts.expanded && !ts.toolsOnly && bodyStructureChanged) {
      scheduleTreeBalance(bodyEl);
    }
  }

  function getDurableReplyText(respEl, seg) {
    const stepList = respEl.querySelector(':scope > [data-step-list="true"]');
    if (!stepList || !seg) return null;
    let node = null;
    if (seg.responseStepIndex !== null && seg.responseStepIndex !== undefined) {
      node = stepList.querySelector(`[data-step-index="${CSS.escape(String(seg.responseStepIndex))}"]`);
      if (!node) {
        const stepIndex = Number(seg.responseStepIndex);
        const maxNode = Array.from(stepList.querySelectorAll('[data-step-index]'))
          .filter(n => Number(n.getAttribute('data-step-index')) <= stepIndex && !isInsideCollapsibleBody(n))
          .sort((a, b) => Number(b.getAttribute('data-step-index')) - Number(a.getAttribute('data-step-index')))[0];
        if (maxNode) node = maxNode;
      }
    }
    if (!node) {
      for (let k = stepList.children.length - 1; k >= 0; k--) {
        const ch = stepList.children[k];
        if (ch.hasAttribute('data-agyloom-owned')) continue;
        if (isInsideCollapsibleBody(ch)) continue;
        if ((ch.textContent || '').trim().length > 0) {
          node = ch;
          break;
        }
      }
    }
    if (!node) return null;
    const collectText = (el) => {
      const out = [];
      const walk = (n) => {
        if (!n) return;
        if (n.nodeType === 3) {
          if (n.nodeValue && n.nodeValue.trim()) out.push(n.nodeValue);
          return;
        }
        if (n.nodeType !== 1) return;
        if (n.hasAttribute?.('data-agyloom-owned')) return;
        if (n.hasAttribute?.('data-agyloom-native-hidden') && !n.hasAttribute('data-testid')) return;
        if (n.getAttribute?.('data-agyloom-reveal') === 'pending') return;
        if (isInsideCollapsibleBody(n)) return;
        if (n.matches('button, [data-testid="step-plan"], [data-testid="step-plan-chip"]')) return;
        for (const c of n.childNodes) walk(c);
      };
      walk(el);
      return out.join('').trim();
    };
    const text = collectText(node);
    return text || null;
  }

  function renderTurnTimeline(respEl, model, isLatestTurn, isStreamingNow) {
    const stepList = respEl.querySelector(':scope > [data-step-list="true"]');
    if (!stepList) return;

    const turnIsRunning = Boolean(isLatestTurn && isStreamingNow && model.phases.some(p => p.isStreaming || p.children.some(c => c.isRunning)));
    const lastReplyPhase = (() => {
      for (let i = model.phases.length - 1; i >= 0; i--) {
        if (model.phases[i].replyText) return model.phases[i];
      }
      return null;
    })();
    const finalReplyHasFollowingTools = Boolean(
      lastReplyPhase &&
      (lastReplyPhase.children.length > 0 ||
        model.phases.some(p => p.metaIdx !== null && p.metaIdx !== undefined && lastReplyPhase.metaIdx !== null && lastReplyPhase.metaIdx !== undefined && p.metaIdx > lastReplyPhase.metaIdx))
    );

    const cleanupOwned = () => {
      respEl.querySelectorAll(':scope > .agyloom-chain-root[data-agyloom-owned="1"] > .agyloom-chain-body').forEach(b => unobserveChainBodyResize(b));
      respEl.querySelectorAll(':scope > .agyloom-sticky-dock[data-agyloom-owned="1"], :scope > .agyloom-chain-root[data-agyloom-owned="1"], :scope > .agyloom-standalone-reply[data-agyloom-owned="1"], :scope > .agyloom-live-focus[data-agyloom-owned="1"]').forEach(el => el.remove());
      const prevTs = turnStates.get(respEl);
      if (prevTs?.segmentStates) prevTs.segmentStates.clear();
    };

    if (model.phases.length === 0) {
      removeAttrIfPresent(respEl, 'data-agyloom-replaced-turn');
      respEl.querySelectorAll('[data-agyloom-native-hidden="1"]').forEach((el) => {
        el.removeAttribute('data-agyloom-native-hidden');
      });
      cleanupOwned();
      respEl.__agyloomHideOpts = null;
      respEl.__agyloomRenderCtx = null;
      return;
    }

    setAttrIfChanged(respEl, 'data-agyloom-replaced-turn', '1');
    respEl.__agyloomRenderCtx = { model, isLatestTurn, isStreamingNow };
    const ts = getTurnState(respEl, model.executionId, loomConfig.defaultExpanded ? isLatestTurn : false);

    // Build chronological segments: [chain0, standaloneReply0, chain1, standaloneReply1, ...]
    const segments = buildTimelineSegments(model.phases);

    const findNativeReplyCandidate = (cand) => {
      if (cand.responseStepIndex !== null && cand.responseStepIndex !== undefined) {
        const candStepNode = stepList.querySelector(`[data-step-index="${CSS.escape(String(cand.responseStepIndex))}"]`);
        if (candStepNode && !isInsideCollapsibleBody(candStepNode)) {
          if (candStepNode.parentElement === stepList) {
            return candStepNode;
          }
          let topAncestor = candStepNode.parentElement;
          while (topAncestor && topAncestor !== stepList) {
            if (topAncestor.parentElement === stepList) {
              if (!isInsideCollapsibleBody(topAncestor)) {
                return topAncestor;
              }
              break;
            }
            topAncestor = topAncestor.parentElement;
          }
        }
      }
      // If no exact match, check the last non-owned child of stepList
      for (let k = stepList.children.length - 1; k >= 0; k--) {
        const ch = stepList.children[k];
        if (ch.hasAttribute('data-agyloom-owned')) continue;
        if (isInsideCollapsibleBody(ch)) continue;
        const hasReply = containsFinalReply(ch);
        const textLen = (ch.textContent || '').trim().length;
        if (hasReply && textLen > 0) {
          const prefix = cand.replyText.replace(/[*`#\-\s>\[\]]/g, '').slice(0, 14);
          if (!prefix || (ch.textContent || '').includes(prefix)) {
            return ch;
          }
        }
      }
      // If only one child and no markdown, treat as candidate
      if (stepList.children.length === 1) {
        const ch = stepList.children[0];
        if (!ch.hasAttribute('data-agyloom-owned') && !isInsideCollapsibleBody(ch) && (ch.textContent || '').trim().length > 0) {
          return ch;
        }
      }
      return null;
    };

    const lastSeg = segments.length > 0 ? segments[segments.length - 1] : null;
    const cand = (lastSeg && lastSeg.type === 'reply') ? lastSeg : null;
    let nativeKeptNode = cand ? findNativeReplyCandidate(cand) : null;
    let nativeKeptReplySeg = nativeKeptNode ? cand : null;

    const hiddenReplySteps = new Set();
    const buildHiddenReplySteps = (keptSeg) => {
      hiddenReplySteps.clear();
      for (const seg of segments) {
        if (seg.type === 'reply' && seg !== keptSeg && seg.responseStepIndex !== null && seg.responseStepIndex !== undefined) {
          hiddenReplySteps.add(String(seg.responseStepIndex));
        }
      }
    };
    buildHiddenReplySteps(nativeKeptReplySeg);

    const nativePlanEl = stepList.querySelector('[data-testid="step-plan"]');
    const hasNativePlan = Boolean(nativePlanEl);

    // Two-stage pending mechanism to prevent final reply being prematurely hidden when streaming ends
    const prevHiddenSet = (respEl.__agyloomHideOpts && respEl.__agyloomHideOpts.hiddenReplySteps instanceof Set) ? respEl.__agyloomHideOpts.hiddenReplySteps : null;
    const { pending: pendingReplySteps } = resolveTwoStagePending(prevHiddenSet, hiddenReplySteps, model);
    const stripMarkdownToPlain = (md) => String(md || '')
      .replace(/```[^\n]*\n?/g, '')
      .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
      .replace(/^\s*\|?(?:\s*:?-{3,}:?\s*\|)+\s*$/gm, '')
      .replace(/\|/g, '')
      .replace(/[*`#_~>\[\]\-\\]/g, '')
      .replace(/\s+/g, '')
      .trim();
    const isReplyFullyVisible = (node, seg) => {
      if (!node || !seg || !node.isConnected) return false;
      if (isInsideCollapsibleBody(node)) return false;
      const expectedPlain = stripMarkdownToPlain(seg.replyText);
      if (!expectedPlain) return false;
      const exactStepMatch = Boolean(
        seg.responseStepIndex !== null &&
        seg.responseStepIndex !== undefined &&
        (node.getAttribute('data-step-index') === String(seg.responseStepIndex) ||
          node.querySelector(`[data-step-index="${CSS.escape(String(seg.responseStepIndex))}"]`))
      );
      const targets = node.querySelectorAll('[data-testid="planner-response-text"], [data-markdown-root]');
      const candidates = targets.length > 0 ? targets : [node];
      for (const pr of candidates) {
        if (isInsideCollapsibleBody(pr)) continue;
        // Ignore our own stale data-agyloom-native-hidden on node itself (we will unhide it immediately when keeping native)
        const hiddenAnc = pr.closest('[data-agyloom-native-hidden="1"]');
        if (hiddenAnc && hiddenAnc !== node && !node.contains(hiddenAnc)) continue;
        if (pr.getAttribute('data-agyloom-reveal') === 'pending') continue;
        if (pr.querySelector('[data-agyloom-reveal="pending"]')) continue;
        const renderedPlain = stripMarkdownToPlain(pr.textContent || '');
        if (!renderedPlain) continue;
        // Exact step-index native node with real rendered text is always the genuine Antigravity reply
        if (exactStepMatch && renderedPlain.length >= Math.min(12, expectedPlain.length)) {
          return true;
        }
        const anchor = expectedPlain.slice(0, Math.min(18, expectedPlain.length));
        if (renderedPlain.includes(anchor) && renderedPlain.length >= Math.floor(expectedPlain.length * 0.45)) {
          return true;
        }
      }
      return false;
    };
    const replyVisibleNow = nativeKeptNode ? isReplyFullyVisible(nativeKeptNode, cand) : false;

    const shouldKeepNative = Boolean(nativeKeptNode && (turnIsRunning || replyVisibleNow || finalReplyHasFollowingTools));
    if (shouldKeepNative && nativeKeptNode) {
      // Immediately clear any stale AgyLoom hidden marks on the kept native final reply
      if (nativeKeptNode.hasAttribute('data-agyloom-native-hidden')) {
        nativeKeptNode.removeAttribute('data-agyloom-native-hidden');
      }
      nativeKeptNode.querySelectorAll('[data-agyloom-native-hidden="1"]').forEach((el) => {
        if (!isInsideCollapsibleBody(el)) el.removeAttribute('data-agyloom-native-hidden');
      });
      if (!turnIsRunning && replyVisibleNow && nativeKeptReplySeg) {
        pendingReplySteps.delete(String(nativeKeptReplySeg.responseStepIndex));
      }
    } else {
      if (nativeKeptNode) {
        nativeKeptNode.setAttribute('data-agyloom-native-hidden', '1');
        const stepIdx = nativeKeptNode.getAttribute('data-step-index');
        if (stepIdx) hiddenReplySteps.add(String(stepIdx));
        nativeKeptNode = null;
        nativeKeptReplySeg = null;
      }
      if (!turnIsRunning) {
        pendingReplySteps.clear();
      }
    }

    respEl.__agyloomHideOpts = { hideStepPlan: hasNativePlan, hiddenReplySteps, pendingReplySteps };
    markNativeHidden(respEl, respEl.__agyloomHideOpts);

    // Reconcile top Sticky Dock (Header 2 lines + Pinned Step Plan)
    let dock = respEl.querySelector(':scope > .agyloom-sticky-dock[data-agyloom-owned="1"]');
    let headerWrap;
    let headerRow;
    let taskBanner;
    let pinnedPlanSlot;

    const applyTurnVisualFlags = () => {
      if (dock) {
        setAttrIfChanged(dock, 'data-expanded', ts.expanded ? 'true' : 'false');
        if (ts.toolsOnly) setAttrIfChanged(dock, 'data-tools-only', '1');
        else removeAttrIfPresent(dock, 'data-tools-only');
      }
      respEl.querySelectorAll(':scope > .agyloom-chain-root[data-agyloom-owned="1"]').forEach((cRoot) => {
        setAttrIfChanged(cRoot, 'data-expanded', ts.expanded ? 'true' : 'false');
        if (ts.toolsOnly) setAttrIfChanged(cRoot, 'data-tools-only', '1');
        else removeAttrIfPresent(cRoot, 'data-tools-only');
      });
    };

    const rerenderCurrentTurnNow = () => {
      respEl.__agyloomTurnSig = '';
      const ctx = respEl.__agyloomRenderCtx;
      if (ctx) {
        renderTurnTimeline(respEl, ctx.model, ctx.isLatestTurn, ctx.isStreamingNow);
      } else {
        applyTurnVisualFlags();
      }
    };

    if (!dock) {
      dock = document.createElement('div');
      dock.className = 'agyloom-sticky-dock';
      dock.setAttribute('data-agyloom-owned', '1');

      headerWrap = document.createElement('div');
      headerWrap.className = 'agyloom-header-wrap';
      headerWrap.setAttribute('data-agyloom-owned', '1');

      headerRow = document.createElement('div');
      headerRow.className = 'agyloom-header-row';
      headerRow.setAttribute('data-agyloom-owned', '1');

      taskBanner = document.createElement('button');
      taskBanner.type = 'button';
      taskBanner.className = 'agyloom-task-banner';
      taskBanner.setAttribute('data-agyloom-owned', '1');

      const statusCluster = document.createElement('span');
      statusCluster.className = 'agyloom-status-cluster';
      const taskText = document.createElement('span');
      taskText.className = 'agyloom-task-banner-text';
      const activeCatsEl = document.createElement('span');
      activeCatsEl.className = 'agyloom-task-active-cats';
      taskBanner.appendChild(statusCluster);
      taskBanner.appendChild(taskText);
      taskBanner.appendChild(activeCatsEl);
      taskBanner.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        persistTurnExpanded(ts, !ts.expanded, { userAction: true, autoCollapse: false });
        rerenderCurrentTurnNow();
      });

      headerWrap.appendChild(headerRow);
      headerWrap.appendChild(taskBanner);

      pinnedPlanSlot = document.createElement('div');
      pinnedPlanSlot.className = 'agyloom-pinned-plan-slot';
      pinnedPlanSlot.setAttribute('data-agyloom-owned', '1');

      dock.appendChild(headerWrap);
      dock.appendChild(pinnedPlanSlot);
    } else {
      headerWrap = dock.querySelector(':scope > .agyloom-header-wrap');
      headerRow = headerWrap?.querySelector(':scope > .agyloom-header-row');
      taskBanner = headerWrap?.querySelector(':scope > .agyloom-task-banner');
      pinnedPlanSlot = dock.querySelector(':scope > .agyloom-pinned-plan-slot');
    }

    // Sync pinned collapsible [data-testid="step-plan"] inside Sticky Dock
    let hasRunningPlan = false;
    if (pinnedPlanSlot) {
      if (nativePlanEl) {
        const planItems = Array.from(nativePlanEl.querySelectorAll('[data-testid="step-plan-item"]'));
        const totalSteps = planItems.length;
        let doneSteps = 0;
        let activeItem = null;
        const planSigParts = [nativePlanEl.getAttribute('data-ag-sp-running') || '', String(totalSteps)];
        for (let pi = 0; pi < planItems.length; pi++) {
          const li = planItems[pi];
          const stAttr = li.getAttribute('data-status') || '';
          if (stAttr === 'done') doneSteps++;
          else if (!activeItem && stAttr === 'in_progress') activeItem = li;
          const lbl = li.querySelector('[title]')?.getAttribute('title') || li.textContent || '';
          planSigParts.push(`${stAttr}:${lbl.trim()}`);
        }
        const activeTitle = activeItem
          ? (activeItem.querySelector('[title]')?.getAttribute('title') || activeItem.textContent || '').replace(/\s*In progress\s*$/i, '').trim()
          : '';
        const allStepsDone = totalSteps > 0 && doneSteps === totalSteps;
        const planSig = planSigParts.join('|');
        hasRunningPlan = Boolean(
          nativePlanEl.getAttribute('data-ag-sp-running') === '1' ||
          activeItem ||
          nativePlanEl.querySelector('[data-testid="status-loading-spinner"]')
        );

        let planToggle = pinnedPlanSlot.querySelector(':scope > .agyloom-plan-toggle');
        let planBody = pinnedPlanSlot.querySelector(':scope > .agyloom-pinned-plan-body');
        if (!planToggle || !planBody) {
          pinnedPlanSlot.textContent = '';
          planToggle = document.createElement('button');
          planToggle.type = 'button';
          planToggle.className = 'agyloom-plan-toggle';
          planToggle.setAttribute('data-agyloom-owned', '1');
          planToggle.innerHTML = `<span class="agyloom-plan-dot"></span><span class="agyloom-plan-count"></span><span class="agyloom-plan-current"></span><svg class="agyloom-plan-chevron" viewBox="0 -960 960 960" fill="currentColor" aria-hidden="true"><path d="${MAT_PATHS.chevronDown}"/></svg>`;
          planToggle.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            persistTurnPlanCollapsed(ts, !ts.planCollapsed);
            pinnedPlanSlot.setAttribute('data-plan-open', ts.planCollapsed ? '0' : '1');
            planToggle.setAttribute('aria-expanded', ts.planCollapsed ? 'false' : 'true');
            planToggle.title = ts.planCollapsed ? 'Click to expand step plan' : 'Click to collapse step plan';
          });
          planToggle.title = 'Click to collapse step plan';

          planBody = document.createElement('div');
          planBody.className = 'agyloom-pinned-plan-body';
          planBody.setAttribute('data-agyloom-owned', '1');

          pinnedPlanSlot.appendChild(planToggle);
          pinnedPlanSlot.appendChild(planBody);
        }

        const planOpen = !ts.planCollapsed;
        pinnedPlanSlot.setAttribute('data-plan-open', planOpen ? '1' : '0');
        planToggle.setAttribute('aria-expanded', planOpen ? 'true' : 'false');
        planToggle.title = planOpen ? 'Click to collapse step plan' : 'Click to expand step plan';
        planToggle.setAttribute('data-running', hasRunningPlan ? '1' : '0');
        planToggle.setAttribute('data-done', allStepsDone ? '1' : '0');

        const countEl = planToggle.querySelector('.agyloom-plan-count');
        const curEl = planToggle.querySelector('.agyloom-plan-current');
        const countTxt = totalSteps > 0 ? `Plan · ${doneSteps}/${totalSteps}` : 'Plan';
        const curTxt = activeTitle || (allStepsDone ? 'All steps completed' : '');
        if (countEl && countEl.textContent !== countTxt) countEl.textContent = countTxt;
        if (curEl && curEl.textContent !== curTxt) curEl.textContent = curTxt;

        if (pinnedPlanSlot.dataset.agyloomPlanSig !== planSig) {
          pinnedPlanSlot.dataset.agyloomPlanSig = planSig;
          const clone = nativePlanEl.cloneNode(true);
          clone.removeAttribute('data-agyloom-native-hidden');
          clone.setAttribute('data-agyloom-owned', '1');
          clone.setAttribute('data-agyloom-pinned-plan', '1');
          clone.querySelectorAll('*').forEach(n => n.setAttribute('data-agyloom-owned', '1'));
          planBody.replaceChildren(clone);
        }
      } else if (pinnedPlanSlot.childElementCount > 0) {
        pinnedPlanSlot.replaceChildren();
        pinnedPlanSlot.removeAttribute('data-plan-open');
        delete pinnedPlanSlot.dataset.agyloomPlanSig;
      }
    }

    const isTurnRunning = Boolean(isLatestTurn && isStreamingNow);
    const hasRunningPhase = model.phases.some(p => p.isStreaming);
    const hasRunningTool = model.phases.some(p => p.children.some(c => c.isRunning));
    const hasWaitingInput = model.phases.some(p => p.children.some(c => c.cat === 'question' && c.isRunning));

    let hasFinalReplyInDom = false;
    for (const child of stepList.children) {
      if (child.hasAttribute('data-agyloom-owned')) continue;
      if (containsFinalReply(child, hiddenReplySteps) && (child.textContent || '').trim().length > 0) {
        hasFinalReplyInDom = true;
        break;
      }
    }

    const chainFinishedAndReplying = Boolean(
      model.phases.length > 0 &&
      !hasRunningPhase &&
      !hasRunningTool &&
      !hasWaitingInput &&
      customStepQueue.length === 0 &&
      (model.hasFinalReplyText || (!isStreamingNow && hasFinalReplyInDom))
    );

    if (loomConfig.collapseOnReply && chainFinishedAndReplying && !ts.userInteractedExpanded && !ts.autoCollapsedOnReply) {
      persistTurnExpanded(ts, false, { autoCollapse: true });
      if (ts.segmentStates) {
        ts.segmentStates.forEach((segTs) => {
          segTs.thinkStreams.forEach((tObj) => {
            if (tObj.inQueue) {
              tObj.inQueue = false;
              tObj.shownLen = tObj.targetText.length;
              if (tObj.containerEl?.isConnected) renderThinkingProse(tObj.containerEl, tObj.targetText);
            }
          });
        });
      }
    } else if ((hasRunningPhase || hasRunningTool) && ts.autoCollapsedOnReply && !ts.userInteractedExpanded) {
      persistTurnExpanded(ts, loomConfig.defaultExpanded ? isLatestTurn : false, { autoCollapse: false });
    }

    // 1. Sticky Dock Header Row + Task Banner
    const visibleItems = model.stackItems.length > MAX_VISIBLE_ICONS
      ? model.stackItems.slice(-MAX_VISIBLE_ICONS)
      : model.stackItems;
    const overflowCount = Math.max(0, model.stackItems.length - visibleItems.length);
    const specialsSig = loomConfig.showSpecialBadges
      ? model.specials.map(s => `${s.key}:${s.count}`).join(',')
      : 'hidden';
    const thinkCount = model.phases.filter(p => p.hasThinking).length;
    const headerSig = `${isTurnRunning ? 1 : 0}|${model.toolCount}|${thinkCount}|${overflowCount}|${visibleItems.map(i => i.cat).join(',')}|${specialsSig}`;

    const existingFilter = headerRow.querySelector('.agyloom-filter-btn');
    if (existingFilter) {
      existingFilter.setAttribute('data-active', ts.toolsOnly ? '1' : '0');
    }

    const hasBufferedReveal = isLatestTurn && (
      textQueue.length > 0 || customStepQueue.length > 0 || customThinkQueue.length > 0 || rowLabelQueue.length > 0
    );
    const isDisplayRunning = Boolean(isTurnRunning || hasBufferedReveal);
    dock.setAttribute('data-running', (isDisplayRunning || hasWaitingInput || hasRunningPlan) ? '1' : '0');

    if (taskBanner) {
      taskBanner.setAttribute('data-running', (isDisplayRunning || hasWaitingInput) ? '1' : '0');
      taskBanner.setAttribute('data-waiting', hasWaitingInput ? '1' : '0');

      const activeKinds = isLatestTurn
        ? collectActiveIndicators(model, isDisplayRunning, hasWaitingInput)
        : [];
      const statusCluster = taskBanner.querySelector('.agyloom-status-cluster');
      if (statusCluster) {
        const shownKinds = activeKinds.slice(0, 4);
        const overflowKinds = Math.max(0, activeKinds.length - shownKinds.length);
        const statusSig = (isDisplayRunning || hasWaitingInput)
          ? `run:${shownKinds.map(k => k.kind).join(',')}+${overflowKinds}`
          : 'done';
        if (taskBanner.dataset.agyloomStatusSig !== statusSig) {
          taskBanner.dataset.agyloomStatusSig = statusSig;
          statusCluster.textContent = '';
          if (!isDisplayRunning && !hasWaitingInput) {
            const g = document.createElement('span');
            g.className = 'agyloom-state-glyph';
            g.setAttribute('data-kind', 'done');
            g.title = 'Completed';
            g.innerHTML = renderStatusGlyphHtml('done');
            statusCluster.appendChild(g);
          } else {
            for (const k of shownKinds) {
              const g = document.createElement('span');
              g.className = 'agyloom-state-glyph';
              g.setAttribute('data-kind', k.kind);
              g.setAttribute('data-active', '1');
              g.title = k.tooltip;
              g.innerHTML = renderStatusGlyphHtml(k.kind);
              statusCluster.appendChild(g);
            }
            if (overflowKinds > 0) {
              const more = document.createElement('span');
              more.className = 'agyloom-cluster-more';
              more.textContent = `+${overflowKinds}`;
              more.title = activeKinds.slice(4).map(k => k.tooltip).join('\n');
              statusCluster.appendChild(more);
            }
          }
        } else if (isDisplayRunning || hasWaitingInput) {
          const glyphs = statusCluster.querySelectorAll(':scope > .agyloom-state-glyph[data-kind]');
          shownKinds.forEach((k, idx) => {
            if (glyphs[idx] && glyphs[idx].title !== k.tooltip) {
              glyphs[idx].title = k.tooltip;
            }
          });
        }
      }

      const taskText = taskBanner.querySelector('.agyloom-task-banner-text');
      const activeCatsEl = taskBanner.querySelector('.agyloom-task-active-cats');
      if (taskText) {
        const bannerLabel = hasWaitingInput
          ? 'Waiting for your input'
          : (isDisplayRunning
            ? 'Working on your task'
            : 'Completed');
        if (taskText.textContent !== bannerLabel) taskText.textContent = bannerLabel;
        if (isDisplayRunning || hasWaitingInput) taskText.classList.add('agyloom-shimmer-text');
        else taskText.classList.remove('agyloom-shimmer-text');
      }
      if (activeCatsEl) {
        let catsText = '';
        if ((isDisplayRunning || hasWaitingInput) && activeKinds.length > 0) {
          catsText = `· ${activeKinds.map(k => k.label).join(' · ')}`;
        } else if (!isDisplayRunning && !hasWaitingInput) {
          if (model.toolCount > 0) {
            const counts = new Map();
            for (const p of model.phases) {
              for (const c of p.children) {
                const k = c.special === 'skill' ? 'skill' : (c.special === 'mcp' ? 'mcp' : (c.cat || 'other'));
                counts.set(k, (counts.get(k) || 0) + 1);
              }
            }
            const topParts = Array.from(counts.entries())
              .sort((a, b) => b[1] - a[1])
              .slice(0, 3)
              .map(([k, n]) => `${KIND_DISPLAY_NAMES[k] || 'Tool'} ×${n}`);
            const phaseCount = model.phases.length;
            const summaryParts = [];
            if (phaseCount > 0) summaryParts.push(`${phaseCount} ${phaseCount === 1 ? 'phase' : 'phases'}`);
            summaryParts.push(...topParts);
            catsText = `· ${summaryParts.join(' · ')}`;
          } else {
            const totalChars = model.phases.reduce((sum, p) => sum + (p.thinkingText ? p.thinkingText.length : 0), 0);
            if (totalChars > 0) catsText = `· ${totalChars} chars reasoning`;
          }
        }
        if (activeCatsEl.textContent !== catsText) activeCatsEl.textContent = catsText;
      }
    }

    if (ts.headerSig !== headerSig || headerRow.childElementCount === 0) {
      ts.headerSig = headerSig;
      headerRow.textContent = '';

      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.className = 'agyloom-header-trigger';
      trigger.setAttribute('data-agyloom-owned', '1');
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        persistTurnExpanded(ts, !ts.expanded, { userAction: true, autoCollapse: false });
        rerenderCurrentTurnNow();
      });

      const stackEl = document.createElement('span');
      stackEl.className = 'agyloom-icon-stack';
      if (model.toolCount === 0) {
        const chip = document.createElement('span');
        chip.className = 'agyloom-stack-chip';
        chip.setAttribute('data-agyloom-cat', 'thinking');
        if (isTurnRunning) chip.setAttribute('data-running', '1');
        chip.innerHTML = ICONS.thinking;
        stackEl.appendChild(chip);
      } else {
        if (overflowCount > 0) {
          const ov = document.createElement('span');
          ov.className = 'agyloom-stack-overflow';
          ov.textContent = `+${overflowCount}`;
          stackEl.appendChild(ov);
        }
        visibleItems.forEach((item, idx) => {
          const chip = document.createElement('span');
          chip.className = 'agyloom-stack-chip';
          chip.setAttribute('data-agyloom-cat', item.cat);
          if (isTurnRunning && idx === visibleItems.length - 1) {
            chip.setAttribute('data-running', '1');
          }
          chip.style.zIndex = String(idx + 2);
          chip.title = item.label;
          chip.innerHTML = ICONS[item.cat] || ICONS.other;
          stackEl.appendChild(chip);
        });
      }

      const textWrap = document.createElement('span');
      textWrap.className = 'agyloom-header-text';
      const titleEl = document.createElement('span');
      titleEl.className = isTurnRunning ? 'agyloom-header-title agyloom-shimmer-text' : 'agyloom-header-title';
      const toolWord = model.toolCount === 1 ? 'tool' : 'tools';
      titleEl.textContent = model.toolCount > 0 ? `Used ${model.toolCount} ${toolWord}` : (isTurnRunning ? 'Thinking' : 'Thought');
      textWrap.appendChild(titleEl);
      if (model.duration) {
        const metaEl = document.createElement('span');
        metaEl.className = 'agyloom-header-meta';
        metaEl.textContent = model.duration;
        textWrap.appendChild(metaEl);
      }

      trigger.appendChild(stackEl);
      trigger.appendChild(textWrap);
      trigger.insertAdjacentHTML('beforeend', ICONS.chevron);
      headerRow.appendChild(trigger);

      if (model.toolCount > 0) {
        const filterBtn = document.createElement('button');
        filterBtn.type = 'button';
        filterBtn.className = 'agyloom-filter-btn';
        filterBtn.setAttribute('data-agyloom-owned', '1');
        filterBtn.setAttribute('data-active', ts.toolsOnly ? '1' : '0');
        filterBtn.title = ts.toolsOnly
          ? 'Showing tool calls only (click to show thinking)'
          : 'Click to show tool calls only (hide thinking prose)';
        filterBtn.innerHTML = ICONS.filter;
        filterBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          persistTurnToolsOnly(ts, !ts.toolsOnly);
          if (ts.toolsOnly && !ts.expanded) {
            persistTurnExpanded(ts, true, { userAction: true, autoCollapse: false });
          }
          rerenderCurrentTurnNow();
          filterBtn.setAttribute('data-active', ts.toolsOnly ? '1' : '0');
        });
        headerRow.appendChild(filterBtn);
      }

      if (loomConfig.showSpecialBadges && model.specials.length > 0) {
        const strip = document.createElement('span');
        strip.className = 'agyloom-special-strip';
        strip.setAttribute('data-agyloom-owned', '1');

        for (const sp of model.specials) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'agyloom-special-chip';
          chip.setAttribute('data-agyloom-owned', '1');
          chip.setAttribute('data-kind', sp.kind);
          const prefix = sp.kind === 'skill' ? 'Skill' : 'MCP';
          chip.title = sp.count > 1
            ? `${prefix}: ${sp.fullLabel} (×${sp.count}) — Click to locate`
            : `${prefix}: ${sp.fullLabel} — Click to locate`;
          chip.setAttribute('aria-label', chip.title);
          chip.innerHTML = sp.kind === 'skill' ? ICONS.skill : ICONS.mcp;

          chip.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (!ts.expanded) {
              persistTurnExpanded(ts, true, { userAction: true, autoCollapse: false });
              rerenderCurrentTurnNow();
            }
            const targets = respEl.querySelectorAll(`.agyloom-tool-item[data-special-key="${CSS.escape(sp.key)}"]`);
            if (targets.length) {
              targets[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
              for (const el of targets) {
                el.removeAttribute('data-agyloom-pulse');
                void el.offsetWidth;
                el.setAttribute('data-agyloom-pulse', '1');
                setTimeout(() => el.removeAttribute('data-agyloom-pulse'), 1150);
              }
            }
          });
          strip.appendChild(chip);
        }
        headerRow.appendChild(strip);
      }
    } else {
      const textWrap = headerRow.querySelector('.agyloom-header-text');
      if (textWrap) {
        let metaEl = textWrap.querySelector('.agyloom-header-meta');
        if (model.duration) {
          if (!metaEl) {
            metaEl = document.createElement('span');
            metaEl.className = 'agyloom-header-meta';
            textWrap.appendChild(metaEl);
          }
          if (metaEl.textContent !== model.duration) metaEl.textContent = model.duration;
        } else if (metaEl) {
          metaEl.remove();
        }
      }
    }

    // 2. Reconcile interleaved Chain Segments & Standalone Reply Segments around native stepList
    const beforeStepListNodes = [dock];
    const afterStepListNodes = [];
    const activeSegmentEls = new Set([dock]);
    let seenKeptNative = false;
    let chainCount = 0;

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      if (seg === nativeKeptReplySeg) {
        seenKeptNative = true;
        continue;
      }

      if (seg.type === 'reply') {
        const segId = seg.id;
        let replyEl = respEl.querySelector(`:scope > .agyloom-standalone-reply[data-agyloom-seg-id="${CSS.escape(segId)}"]`);
        if (!replyEl) {
          replyEl = document.createElement('div');
          replyEl.className = 'agyloom-standalone-reply';
          replyEl.setAttribute('data-agyloom-owned', '1');
          replyEl.setAttribute('data-agyloom-seg-id', segId);
        }
        let nativeReply = null;
        if (seg.responseStepIndex !== null && seg.responseStepIndex !== undefined) {
          const stepNode = stepList.querySelector(`[data-step-index="${CSS.escape(String(seg.responseStepIndex))}"]`);
          if (stepNode && !isInsideCollapsibleBody(stepNode)) {
            nativeReply = stepNode.querySelector('[data-testid="planner-response-text"]') ||
              (stepNode.querySelector('[data-markdown-root]') ? stepNode : null);
          }
        }
        const nativeTxt = nativeReply ? (nativeReply.textContent || '').trim() : '';
        const hasNativeRendered = Boolean(nativeReply && nativeTxt.length > 0);

        if (hasNativeRendered) {
          const cloneSig = `native:${seg.replyText.length}:${nativeTxt.length}:${nativeReply.childElementCount}:${nativeTxt.slice(0, 24)}:${nativeTxt.slice(-24)}`;
          if (replyEl.dataset.agyloomReplySig !== cloneSig) {
            replyEl.dataset.agyloomReplySig = cloneSig;
            const clone = nativeReply.cloneNode(true);
            clone.removeAttribute('data-testid');
            clone.removeAttribute('data-step-index');
            clone.removeAttribute('data-agyloom-native-hidden');
            clone.querySelectorAll('[data-agyloom-native-hidden]').forEach(n => n.removeAttribute('data-agyloom-native-hidden'));
            clone.setAttribute('data-agyloom-owned', '1');
            clone.classList.add('agyloom-reply-native');
            replyEl.replaceChildren(clone);
          }
        } else {
          const hasCachedNative = Boolean(replyEl.dataset.agyloomReplySig?.startsWith(`native:${seg.replyText.length}:`));
          const mdSig = `md:${seg.replyText.length}:${seg.replyText.slice(0, 64)}:${seg.replyText.slice(-32)}`;
          if (!hasCachedNative && replyEl.dataset.agyloomReplySig !== mdSig) {
            replyEl.dataset.agyloomReplySig = mdSig;
            renderReplyMarkdown(replyEl, seg.replyText);
          }
        }

        activeSegmentEls.add(replyEl);
        if (seenKeptNative) afterStepListNodes.push(replyEl);
        else beforeStepListNodes.push(replyEl);
        continue;
      }

      // Chain Segment
      const isChainContinuation = chainCount > 0;
      const chainKey = `chain_${chainCount}_${seg.phases[0]?.id || sIdx}`;
      chainCount++;

      let cRoot = respEl.querySelector(`:scope > .agyloom-chain-root[data-agyloom-seg-id="${CSS.escape(chainKey)}"]`);
      let cBody;
      if (!cRoot) {
        cRoot = document.createElement('div');
        cRoot.className = isChainContinuation ? 'agyloom-chain-root agyloom-chain-continuation' : 'agyloom-chain-root';
        if (isChainContinuation) cRoot.setAttribute('data-agyloom-continuation', '1');
        cRoot.setAttribute('data-agyloom-owned', '1');
        cRoot.setAttribute('data-agyloom-seg-id', chainKey);

        if (isChainContinuation) {
          const continuationLabel = document.createElement('div');
          continuationLabel.className = 'agyloom-continuation-label';
          continuationLabel.setAttribute('data-agyloom-owned', '1');
          continuationLabel.textContent = 'Thinking continued';
          cRoot.appendChild(continuationLabel);
        }

        cBody = document.createElement('div');
        cBody.className = 'agyloom-chain-body';
        cBody.setAttribute('data-agyloom-owned', '1');
        cRoot.appendChild(cBody);
      } else {
        cBody = cRoot.querySelector(':scope > .agyloom-chain-body');
      }

      const chainHasTools = seg.phases.some(p => p.children.length > 0);
      setAttrIfChanged(cRoot, 'data-has-tools', chainHasTools ? '1' : '0');

      const segTs = getSegmentTurnState(ts, chainKey);
      if (ts.expanded) {
        observeChainBodyResize(cBody);
        reconcileChainBody(cBody, seg.phases, segTs, isLatestTurn, isStreamingNow);
      } else {
        unobserveChainBodyResize(cBody);
        if (cBody.childElementCount > 0) {
          cBody.replaceChildren();
          segTs.bodyEls.clear();
          segTs.thinkStreams.clear();
        }
      }

      activeSegmentEls.add(cRoot);
      if (seenKeptNative) afterStepListNodes.push(cRoot);
      else beforeStepListNodes.push(cRoot);
    }

    // Bottom live focus / progress line while thinking/running (matches Official UI's bottom status line)
    let liveFocusEl = respEl.querySelector(':scope > .agyloom-live-focus[data-agyloom-owned="1"]');
    if (isLatestTurn && (isDisplayRunning || hasWaitingInput)) {
      const nativeGroupLabel = stepList.querySelector('[data-testid="tool-group-collapsible"] > span:first-child')?.textContent?.trim() || '';
      const activeTool = (() => {
        for (let pi = model.phases.length - 1; pi >= 0; pi--) {
          const chs = model.phases[pi].children || [];
          for (let ci = chs.length - 1; ci >= 0; ci--) {
            if (chs[ci].isRunning) return chs[ci];
          }
        }
        return null;
      })();
      const focusText = hasWaitingInput
        ? 'Waiting for your input...'
        : (model.latestFocus ||
          nativeGroupLabel ||
          (activeTool ? `${activeTool.verb} ${activeTool.target}` : (hasRunningPhase ? 'Thinking...' : 'Working on your task...')));

      if (!liveFocusEl) {
        liveFocusEl = document.createElement('div');
        liveFocusEl.className = 'agyloom-live-focus';
        liveFocusEl.setAttribute('data-agyloom-owned', '1');
        liveFocusEl.innerHTML = `<span class="agyloom-live-focus-glyph" aria-hidden="true">${renderStatusGlyphHtml('thinking')}</span><span class="agyloom-live-focus-text agyloom-shimmer-text"></span>`;
      }
      const focusTextEl = liveFocusEl.querySelector('.agyloom-live-focus-text');
      if (focusTextEl && focusTextEl.textContent !== focusText) {
        focusTextEl.textContent = focusText;
      }
      activeSegmentEls.add(liveFocusEl);
      if (seenKeptNative) afterStepListNodes.push(liveFocusEl);
      else beforeStepListNodes.push(liveFocusEl);
    } else if (liveFocusEl) {
      liveFocusEl.remove();
    }

    // Remove stale owned nodes in respEl that are no longer part of active segments
    respEl.querySelectorAll(':scope > .agyloom-chain-root[data-agyloom-owned="1"], :scope > .agyloom-standalone-reply[data-agyloom-owned="1"], :scope > .agyloom-live-focus[data-agyloom-owned="1"]').forEach((el) => {
      if (!activeSegmentEls.has(el)) {
        const staleBody = el.querySelector?.(':scope > .agyloom-chain-body');
        if (staleBody) unobserveChainBodyResize(staleBody);
        el.remove();
      }
    });

    // Place beforeStepListNodes immediately before stepList in exact chronological order
    let anchor = stepList;
    for (let idx = beforeStepListNodes.length - 1; idx >= 0; idx--) {
      const node = beforeStepListNodes[idx];
      if (node.parentElement !== respEl || node.nextSibling !== anchor) {
        respEl.insertBefore(node, anchor);
      }
      anchor = node;
    }

    // Place afterStepListNodes immediately after stepList in exact chronological order
    let afterRef = stepList.nextSibling;
    for (let idx = afterStepListNodes.length - 1; idx >= 0; idx--) {
      const node = afterStepListNodes[idx];
      if (node.parentElement !== respEl || node.nextSibling !== afterRef) {
        respEl.insertBefore(node, afterRef);
      }
      afterRef = node;
    }

    applyTurnVisualFlags();
  }

  const SIDEBAR_ATTRS = [
    'data-agyloom-native-hidden',
    'data-agyloom-replaced-turn',
    'data-agyloom-q-card',
    'data-agyloom-q-open',
    'data-agyloom-pulse',
    'data-agyloom-enter',
    'data-agyloom-step-pending',
    'data-agyloom-reveal'
  ];

  function teardownLoomChains() {
    saveScrollSnapshot();
    if (typeof flushAllBufferedText === 'function') {
      flushAllBufferedText();
    }
    if (sharedBodyResizeObserver) {
      observedChainBodies.forEach(b => { try { sharedBodyResizeObserver.unobserve(b); } catch (_) {} });
      observedChainBodies.clear();
    }
    document.querySelectorAll('.agyloom-sticky-dock[data-agyloom-owned="1"], .agyloom-chain-root[data-agyloom-owned="1"], .agyloom-standalone-reply[data-agyloom-owned="1"], .agyloom-live-focus[data-agyloom-owned="1"]').forEach(el => el.remove());
    document.querySelectorAll('[data-testid="agent-response"]').forEach(respEl => {
      respEl.__agyloomHideOpts = null;
      respEl.__agyloomTurnSig = '';
      respEl.__agyloomCachedModel = null;
      respEl.__agyloomRenderCtx = null;
      const ts = turnStates.get(respEl);
      if (ts) {
        ts.headerSig = '';
        ts.bodyEls.clear();
        ts.thinkStreams.clear();
        if (ts.segmentStates) ts.segmentStates.clear();
      }
    });
    for (const attr of SIDEBAR_ATTRS) {
      document.querySelectorAll(`[${attr}]`).forEach(el => el.removeAttribute(attr));
    }
    restoreScrollSnapshot();
  }

  function applyConfig(nextCfg = {}) {
    const prevEnabled = loomEnabled;
    const prevCollapseOnReply = loomConfig.collapseOnReply;
    loomConfig = sanitizeConfig({ ...loomConfig, ...nextCfg });
    loomEnabled = loomConfig.enabled;
    configVersion++;
    cachedSnapshot = null;
    persistConfigLocal(loomConfig);
    document.documentElement.setAttribute('data-agyloom-mode', loomEnabled ? 'enhanced' : 'official');

    if (!loomConfig.smoothStream && typeof flushAllBufferedText === 'function') {
      flushAllBufferedText();
    }

    if (prevCollapseOnReply !== loomConfig.collapseOnReply) {
      const responses = document.querySelectorAll('[data-testid="agent-response"]');
      const lastResp = responses.length ? responses[responses.length - 1] : null;
      if (loomConfig.collapseOnReply) {
        persistentTurnStore.forEach((p) => {
          p.userInteractedExpanded = false;
          p.autoCollapsedOnReply = false;
        });
        responses.forEach((respEl) => {
          const ts = turnStates.get(respEl);
          if (ts) {
            ts.userInteractedExpanded = false;
            ts.autoCollapsedOnReply = false;
          }
        });
      } else {
        persistentTurnStore.forEach((p) => {
          if (p.autoCollapsedOnReply && !p.userInteractedExpanded) {
            p.autoCollapsedOnReply = false;
          }
        });
        responses.forEach((respEl) => {
          const ts = turnStates.get(respEl);
          if (ts && ts.autoCollapsedOnReply && !ts.userInteractedExpanded) {
            const restoreExpanded = Boolean(loomConfig.defaultExpanded && respEl === lastResp);
            persistTurnExpanded(ts, restoreExpanded, { autoCollapse: false });
          }
        });
      }
    }

    if (!loomEnabled) {
      if (prevEnabled || document.querySelector('.agyloom-sticky-dock, .agyloom-chain-root')) {
        teardownLoomChains();
      }
    } else {
      syncAll(true);
    }
    return { ...loomConfig };
  }

  function setLoomEnabled(next) {
    return applyConfig({ enabled: Boolean(next) }).enabled;
  }

  let cachedSnapshot = null;
  let cachedSnapshotTs = 0;

  function getSnapshot() {
    const now = performance.now();
    const responses = document.querySelectorAll('[data-testid="agent-response"]');
    const chainsCount = document.querySelectorAll('.agyloom-sticky-dock[data-agyloom-owned="1"]').length;
    if (
      cachedSnapshot &&
      cachedSnapshot.enabled === loomEnabled &&
      cachedSnapshot.responses === responses.length &&
      cachedSnapshot.chains === chainsCount &&
      cachedSnapshot.title === document.title &&
      (now - cachedSnapshotTs < (loomEnabled ? 1200 : 4000))
    ) {
      return cachedSnapshot;
    }

    const skillsSet = new Set();
    const mcpsSet = new Set();
    let totalTools = 0;

    for (let i = 0; i < responses.length; i++) {
      const respEl = responses[i];
      let model = loomEnabled ? respEl.__agyloomCachedModel : null;
      if (!model) {
        const { steps, anchorBtn } = extractStepsForResponse(respEl);
        model = parseStepsToModel(steps, anchorBtn, false);
      }
      totalTools += model.toolCount || 0;
      for (const sp of model.specials || []) {
        if (sp.kind === 'skill') skillsSet.add(sp.fullLabel);
        else if (sp.kind === 'mcp') mcpsSet.add(sp.fullLabel);
      }
    }

    cachedSnapshot = {
      injected: true,
      version: '0.2.32-a',
      title: document.title,
      enabled: loomEnabled,
      config: { ...loomConfig },
      responses: responses.length,
      chains: chainsCount,
      totalTools,
      skills: Array.from(skillsSet),
      mcps: Array.from(mcpsSet)
    };
    cachedSnapshotTs = now;
    return cachedSnapshot;
  }

  function runUiAction(action) {
    if (action === 'sync_now') {
      syncAll(true);
      return { ok: true, chains: document.querySelectorAll('.agyloom-sticky-dock[data-agyloom-owned="1"]').length };
    }
    if (!loomEnabled) {
      return { ok: false, reason: 'official_mode' };
    }

    const docks = document.querySelectorAll('.agyloom-sticky-dock[data-agyloom-owned="1"]');
    if (action === 'expand_all' || action === 'collapse_all') {
      const expand = action === 'expand_all';
      document.querySelectorAll('[data-testid="agent-response"]').forEach((respEl) => {
        const ts = turnStates.get(respEl);
        if (ts) persistTurnExpanded(ts, expand, { userAction: true, autoCollapse: false });
        respEl.__agyloomTurnSig = '';
      });
      syncAll(true);
      return { ok: true, count: docks.length, expanded: expand };
    }

    if (action === 'toggle_tools_only') {
      let nextVal = null;
      document.querySelectorAll('[data-testid="agent-response"]').forEach((respEl) => {
        const ts = turnStates.get(respEl);
        if (!ts) return;
        if (nextVal === null) nextVal = !ts.toolsOnly;
        persistTurnToolsOnly(ts, nextVal);
        if (nextVal && !ts.expanded) {
          persistTurnExpanded(ts, true, { userAction: true, autoCollapse: false });
        }
        respEl.__agyloomTurnSig = '';
      });
      syncAll(true);
      return { ok: true, toolsOnly: Boolean(nextVal) };
    }

    return { ok: false, reason: 'unknown_action' };
  }

  function pruneTextQueueAndReleasePending() {
    const activeBlocks = new Set();
    for (let i = textQueue.length - 1; i >= 0; i--) {
      const node = textQueue[i];
      const st = textStates.get(node);
      const isHiddenNode = !node || !node.isConnected || !st || st.shown >= st.target.length ||
        node.closest?.('[data-agyloom-native-hidden="1"]') ||
        isInsideCollapsibleBody(node.parentElement);
      if (isHiddenNode) {
        if (st) st.inQueue = false;
        if (st && st.blockEl && st.blockEl.isConnected && st.blockEl.dataset.agyloomReveal === 'pending') {
          st.blockEl.dataset.agyloomReveal = 'visible';
        }
        textQueue.splice(i, 1);
      } else if (st.blockEl) {
        activeBlocks.add(st.blockEl);
      }
    }
    document.querySelectorAll('[data-agyloom-reveal="pending"]').forEach((el) => {
      if (!activeBlocks.has(el)) {
        el.dataset.agyloomReveal = 'visible';
      }
    });
    if (textQueue.length > 0 && !streamRafId) {
      ensureStreamTicker();
    }
    return activeBlocks;
  }

  function resolveTwoStagePending(prevHidden, nextHidden, model) {
    const pending = new Set();
    if (!prevHidden || prevHidden.size === 0) return { pending, releaseAll: true };
    for (const idx of prevHidden) {
      if (!nextHidden.has(idx)) {
        pending.add(idx);
      }
    }
    return { pending, releaseAll: false };
  }

  const dirtyResponses = new Set();
  let stickBottomRafId = null;

  function computeFastTurnSig(respEl, stepListEl, steps, isLatest, isTurnRunning) {
    const ts = turnStates.get(respEl);
    const len = Array.isArray(steps) ? steps.length : 0;
    const lastSt = len > 0 ? steps[len - 1] : null;
    const lastThinkLen = lastSt?.step?.value?.thinking?.length || 0;
    const lastRespLen = (lastSt?.step?.value?.response || lastSt?.step?.value?.modifiedResponse || '').length;
    const lastStatus = lastSt?.status ?? '';
    const lastTcLen = lastSt?.step?.value?.toolCalls?.length || 0;
    const hasReplaced = respEl.getAttribute('data-agyloom-replaced-turn') === '1' ? 1 : 0;
    const childCount = stepListEl ? stepListEl.childElementCount : 0;
    return `${configVersion}|${isLatest ? 1 : 0}|${isTurnRunning ? 1 : 0}|${hasReplaced}|${len}|${lastStatus}|${lastThinkLen}|${lastRespLen}|${lastTcLen}|${childCount}|${ts ? (ts.expanded ? 1 : 0) : -1}|${ts ? (ts.toolsOnly ? 1 : 0) : -1}|${ts ? (ts.planCollapsed ? 1 : 0) : -1}`;
  }

  function syncAll(forceAll = false) {
    syncTheme(false);
    if (!loomEnabled) return;

    const vp = getViewport();
    const responses = document.querySelectorAll('[data-testid="agent-response"]');
    const lastIdx = responses.length - 1;
    const lastResp = lastIdx >= 0 ? responses[lastIdx] : null;
    const trajMeta = getTrajectoryMetaForResponse(lastResp);
    const nextCascadeId = trajMeta?.cascadeId || null;

    if ((vp && lastViewportEl && vp !== lastViewportEl) || (nextCascadeId && lastCascadeId && nextCascadeId !== lastCascadeId)) {
      flushAllBufferedText();
      userScrolledUp = false;
      renderedScrollTop = null;
      forceAll = true;
    }
    if (vp) lastViewportEl = vp;
    if (nextCascadeId) lastCascadeId = nextCascadeId;

    const streaming = isActivelyStreaming();
    const hasTrajRunning = Boolean(
      trajMeta && (
        trajMeta.isRunning === true ||
        trajMeta.status === 2 ||
        (Array.isArray(trajMeta.pendingUserInputs) && trajMeta.pendingUserInputs.length > 0)
      )
    );
    if (textQueue.length > 0 || document.querySelector('[data-agyloom-reveal="pending"]')) {
      pruneTextQueueAndReleasePending();
    }

    let wasNearBottom = false;
    let measuredScroll = false;
    let anyTurnUpdated = false;
    const hasActiveQueue = textQueue.length > 0 || customStepQueue.length > 0 || customThinkQueue.length > 0;

    const ensureScrollBaseline = () => {
      if (measuredScroll || !vp || userScrolledUp || isApplyingOwnScroll || hasActiveQueue) return;
      measuredScroll = true;
      wasNearBottom = (vp.scrollHeight - vp.clientHeight - vp.scrollTop < 64);
    };

    for (let i = 0; i < responses.length; i++) {
      const respEl = responses[i];
      const isLatest = i === lastIdx;
      const isDirty = forceAll || dirtyResponses.has(respEl);
      dirtyResponses.delete(respEl);

      // Ultra-fast O(1) skip for historical completed turns that were not mutated
      if (!isLatest && !isDirty && respEl.__agyloomTurnSig && respEl.__agyloomCachedModel && respEl.getAttribute('data-agyloom-replaced-turn') === '1') {
        const tsPrev = turnStates.get(respEl);
        if (tsPrev && respEl.__agyloomLastExpanded === tsPrev.expanded && respEl.__agyloomLastToolsOnly === tsPrev.toolsOnly && respEl.__agyloomLastPlanCollapsed === tsPrev.planCollapsed && respEl.__agyloomLastCfgVer === configVersion) {
          continue;
        }
      }

      const stepListEl = respEl.querySelector(':scope > [data-step-list="true"]');
      const { steps, anchorBtn, anchors } = extractStepsForResponse(respEl);
      const hasRunningStep = isLatest && Array.isArray(steps) && steps.some(st => st?.status === 1 || st?.status === 2);
      const hasSpinner = isLatest && Boolean(stepListEl?.querySelector('[data-testid="status-loading-spinner"]'));
      const isTurnRunning = isLatest && (streaming || hasRunningStep || hasTrajRunning || hasSpinner);

      const fastSig = computeFastTurnSig(respEl, stepListEl, steps, isLatest, isTurnRunning);
      if (!forceAll && !isTurnRunning && !isDirty && respEl.__agyloomTurnSig === fastSig && respEl.__agyloomCachedModel) {
        continue;
      }

      ensureScrollBaseline();
      anyTurnUpdated = true;
      const model = parseStepsToModel(steps, anchorBtn, isTurnRunning, respEl, anchors);
      respEl.__agyloomCachedModel = model;
      renderTurnTimeline(respEl, model, isLatest, isTurnRunning);
      enhanceAnsweredQuestionCards(respEl);

      const tsAfter = turnStates.get(respEl);
      respEl.__agyloomTurnSig = computeFastTurnSig(respEl, stepListEl, steps, isLatest, isTurnRunning);
      respEl.__agyloomLastExpanded = tsAfter ? tsAfter.expanded : false;
      respEl.__agyloomLastToolsOnly = tsAfter ? tsAfter.toolsOnly : false;
      respEl.__agyloomLastPlanCollapsed = tsAfter ? tsAfter.planCollapsed : false;
      respEl.__agyloomLastCfgVer = configVersion;
    }

    if (anyTurnUpdated) cachedSnapshot = null;

    if (window.__agyLoomSavedScroll) {
      restoreScrollSnapshot();
    } else if (anyTurnUpdated && vp && wasNearBottom && !userScrolledUp && !isApplyingOwnScroll) {
      const stillHasQueue = textQueue.length > 0 || customStepQueue.length > 0 || customThinkQueue.length > 0;
      if (!stillHasQueue && !stickBottomRafId) {
        stickBottomRafId = requestAnimationFrame(() => {
          stickBottomRafId = null;
          if (userScrolledUp || isApplyingOwnScroll || !vp.isConnected) return;
          if (textQueue.length > 0 || customStepQueue.length > 0 || customThinkQueue.length > 0) return;
          const nextBottom = Math.max(0, vp.scrollHeight - vp.clientHeight);
          if (Math.abs(vp.scrollTop - nextBottom) > 2) {
            isApplyingOwnScroll = true;
            try {
              vp.scrollTop = nextBottom;
              renderedScrollTop = nextBottom;
            } finally {
              isApplyingOwnScroll = false;
            }
          }
        });
      }
    }
  }

  // =========================================================================
  // Unified Uniform-Speed Streaming Reveal (Custom Thinking + Final Reply)
  // =========================================================================
  const mountedAt = performance.now();
  const textStates = new WeakMap();
  const blockRevealed = new WeakMap();
  const rootBlockSnapshots = new WeakMap();
  const textQueue = [];

  let isApplyingOwnWrite = false;
  let isApplyingOwnScroll = false;
  let streamRafId = null;
  let lastStreamTs = 0;
  let charBudget = 0;
  let thinkCharBudget = 0;
  let smoothThinkRate = 0;
  let userScrolledUp = false;
  let lastUserInputTs = 0;
  let bypassScrollGlideUntil = 0;
  let lastUserMsgCount = document.querySelectorAll('[data-testid="user-message"]').length;
  let renderedScrollTop = null;
  let lastUrl = location.href;
  let lastViewportEl = document.querySelector('[data-testid="autoscroll-viewport"]');
  let lastCascadeId = getTrajectoryMetaForResponse(getLastAgentResponse())?.cascadeId || null;

  let cachedCancelBtn = null;
  let cachedStreamingSig = '';
  let cachedStreamingVal = false;
  let cachedStreamingTs = 0;

  function isActivelyStreaming() {
    const now = performance.now();
    if (cachedCancelBtn && cachedCancelBtn.isConnected && (now - cachedStreamingTs < 80)) {
      const sig = `${cachedCancelBtn.disabled ? 1 : 0}|${cachedCancelBtn.hidden ? 1 : 0}|${cachedCancelBtn.className || ''}|${cachedCancelBtn.style?.cssText || ''}`;
      if (sig === cachedStreamingSig) return cachedStreamingVal;
    }
    const cancelBtn = (cachedCancelBtn && cachedCancelBtn.isConnected)
      ? cachedCancelBtn
      : document.querySelector('[data-testid="input-cancel-button"]');
    cachedCancelBtn = cancelBtn || null;
    cachedStreamingTs = now;
    if (!cancelBtn || cancelBtn.disabled || cancelBtn.hidden) {
      cachedStreamingSig = cancelBtn ? `${cancelBtn.disabled ? 1 : 0}|${cancelBtn.hidden ? 1 : 0}|${cancelBtn.className || ''}|${cancelBtn.style?.cssText || ''}` : '';
      cachedStreamingVal = false;
      return false;
    }
    const sig = `${cancelBtn.disabled ? 1 : 0}|${cancelBtn.hidden ? 1 : 0}|${cancelBtn.className || ''}|${cancelBtn.style?.cssText || ''}`;
    cachedStreamingSig = sig;
    if (cancelBtn.style?.display === 'none' || cancelBtn.style?.visibility === 'hidden' || cancelBtn.style?.opacity === '0') {
      cachedStreamingVal = false;
      return false;
    }
    const cs = getComputedStyle(cancelBtn);
    if (cs.display === 'none' || cs.visibility === 'hidden' || cs.opacity === '0') {
      cachedStreamingVal = false;
      return false;
    }
    if (typeof cancelBtn.getClientRects === 'function' && cancelBtn.getClientRects().length === 0 && cancelBtn.offsetParent === null) {
      cachedStreamingVal = false;
      return false;
    }
    cachedStreamingVal = true;
    return true;
  }

  function getLastAgentResponse() {
    const list = document.querySelectorAll('[data-testid="agent-response"]');
    return list.length ? list[list.length - 1] : null;
  }

  function getViewport() {
    return document.querySelector('[data-testid="autoscroll-viewport"]');
  }

  function isEligibleReplyContainer(node) {
    const el = node.nodeType === 1 ? node : node.parentElement;
    if (!el || !el.isConnected) return false;
    if (isInsideCollapsibleBody(el)) return false;
    if (el.closest('[data-agyloom-owned="1"], [data-agyloom-native-hidden="1"], [data-testid="thinking-collapsible-content"], [data-testid="thinking-collapsible-trigger"], [data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="ask-question-entry-readonly"], button, svg, style, script, textarea, input')) return false;
    const lastResp = getLastAgentResponse();
    if (!lastResp || !lastResp.contains(el)) return false;
    return Boolean(el.closest('[data-markdown-root]'));
  }

  function findRevealBlock(el) {
    if (!el) return null;
    const block = el.closest('p, li, h1, h2, h3, h4, h5, h6, blockquote, pre, tr');
    if (block && !block.hasAttribute('data-markdown-root')) return block;
    return null;
  }

  function getBlockAlreadyRevealed(blockEl) {
    if (!blockEl) return 0;
    if (blockRevealed.has(blockEl)) return blockRevealed.get(blockEl);
    const root = blockEl.closest('[data-markdown-root]');
    if (!root) return 0;
    const snaps = rootBlockSnapshots.get(root);
    if (!snaps) return 0;
    const idx = Array.from(root.children).indexOf(blockEl);
    const prefix = (blockEl.textContent || '').trim().slice(0, 12);
    if (idx >= 0 && snaps[idx] && snaps[idx].tag === blockEl.tagName && prefix && snaps[idx].prefix === prefix) {
      blockRevealed.set(blockEl, snaps[idx].revealed);
      return snaps[idx].revealed;
    }
    return 0;
  }

  function recordBlockProgress(blockEl, deltaChars) {
    if (!blockEl || deltaChars <= 0) return;
    const next = (blockRevealed.get(blockEl) || 0) + deltaChars;
    blockRevealed.set(blockEl, next);
    const root = blockEl.closest('[data-markdown-root]');
    if (!root) return;
    const idx = Array.from(root.children).indexOf(blockEl);
    if (idx < 0) return;
    let snaps = rootBlockSnapshots.get(root);
    if (!snaps) {
      snaps = [];
      rootBlockSnapshots.set(root, snaps);
    }
    const prefix = (blockEl.textContent || '').trim().slice(0, 12);
    snaps[idx] = { tag: blockEl.tagName, prefix, revealed: next };
  }

  function enqueueTextNode(textNode, targetText, initialShown, markBlockPending) {
    if (!textNode || !textNode.isConnected) return;
    let state = textStates.get(textNode);
    const blockEl = findRevealBlock(textNode.parentElement);
    const isCode = Boolean(textNode.parentElement?.closest('pre, code'));

    if (!state) {
      state = {
        target: targetText,
        shown: Math.max(0, Math.min(initialShown, targetText.length)),
        inQueue: false,
        blockEl,
        isCode,
        lastWrittenValue: null
      };
      textStates.set(textNode, state);
    } else {
      const prevPrefix = state.target.slice(0, state.shown);
      if (!targetText.startsWith(prevPrefix)) {
        let common = 0;
        const maxLen = Math.min(prevPrefix.length, targetText.length);
        while (common < maxLen && prevPrefix.charCodeAt(common) === targetText.charCodeAt(common)) {
          common++;
        }
        state.shown = common;
      }
      state.target = targetText;
      if (blockEl && !state.blockEl) state.blockEl = blockEl;
    }

    if (state.shown >= state.target.length) {
      if (state.blockEl && state.blockEl.dataset.agyloomReveal === 'pending') {
        state.blockEl.dataset.agyloomReveal = 'visible';
      }
      return;
    }

    if (markBlockPending && state.blockEl && state.shown === 0 && !state.blockEl.dataset.agyloomReveal && textQueue.length > 0) {
      state.blockEl.dataset.agyloomReveal = 'pending';
    }

    const initialSlice = state.target.slice(0, state.shown);
    state.lastWrittenValue = initialSlice;
    isApplyingOwnWrite = true;
    try {
      textNode.nodeValue = initialSlice;
    } finally {
      isApplyingOwnWrite = false;
    }

    if (!state.inQueue) {
      state.inQueue = true;
      textQueue.push(textNode);
    }
    ensureStreamTicker();
  }

  function collectTextNodes(rootNode) {
    const nodes = [];
    if (rootNode.nodeType === 3) {
      if (rootNode.nodeValue && rootNode.nodeValue.length > 0) nodes.push(rootNode);
      return nodes;
    }
    if (rootNode.nodeType !== 1) return nodes;
    if (rootNode.matches?.('[data-agyloom-owned="1"], button, svg, style, script')) return nodes;

    const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
      acceptNode(n) {
        if (!n.nodeValue || n.nodeValue.length === 0) return NodeFilter.FILTER_REJECT;
        const p = n.parentElement;
        if (!p || p.closest('[data-agyloom-owned="1"], button, svg, style, script')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);
    return nodes;
  }

  function enqueueAddedSubtree(added) {
    const texts = collectTextNodes(added);
    if (!texts.length) return;
    const blockOffsets = new Map();
    for (const tn of texts) {
      const full = tn.nodeValue || '';
      const blockEl = findRevealBlock(tn.parentElement);
      let skip = 0;
      if (blockEl) {
        if (!blockOffsets.has(blockEl)) {
          blockOffsets.set(blockEl, getBlockAlreadyRevealed(blockEl));
        }
        const remSkip = blockOffsets.get(blockEl);
        if (remSkip > 0) {
          skip = Math.min(full.length, remSkip);
          blockOffsets.set(blockEl, remSkip - skip);
        }
      }
      if (full.length > skip) {
        enqueueTextNode(tn, full, skip, skip === 0);
      }
    }
  }

  function advanceByCodePoints(str, startIdx, count) {
    let idx = startIdx;
    let steps = 0;
    while (idx < str.length && steps < count) {
      const code = str.charCodeAt(idx);
      idx += (code >= 0xD800 && code <= 0xDBFF && idx + 1 < str.length) ? 2 : 1;
      steps++;
    }
    return idx;
  }

  function smoothScrollStep(dt) {
    const now = performance.now();
    if (userScrolledUp || (now - lastUserInputTs < 450) || now < bypassScrollGlideUntil) return false;
    if (textQueue.length === 0 && customStepQueue.length === 0 && customThinkQueue.length === 0) return false;

    const viewport = getViewport();
    if (!viewport) return false;

    const targetTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
    if (renderedScrollTop === null) renderedScrollTop = viewport.scrollTop;

    const diff = targetTop - renderedScrollTop;
    if (diff <= 0.4) {
      renderedScrollTop = targetTop;
      return false;
    }
    if (diff > 360) {
      renderedScrollTop = targetTop;
      isApplyingOwnScroll = true;
      try {
        viewport.scrollTop = renderedScrollTop;
      } finally {
        isApplyingOwnScroll = false;
      }
      return false;
    }

    const alpha = 1 - Math.exp(-dt * 0.0095);
    const maxStep = (dt / 16.67) * Math.max(5.2, Math.min(18, diff * 0.14));
    const step = Math.min(diff, Math.max(0.75, Math.min(maxStep, diff * alpha)));
    renderedScrollTop = Math.min(targetTop, renderedScrollTop + step);

    isApplyingOwnScroll = true;
    try {
      viewport.scrollTop = renderedScrollTop;
    } finally {
      isApplyingOwnScroll = false;
    }
    return targetTop - renderedScrollTop > 0.6;
  }

  function streamTick(ts) {
    streamRafId = null;

    if (location.href !== lastUrl) {
      lastUrl = location.href;
      flushAllBufferedText();
      return;
    }

    const dt = lastStreamTs ? Math.min(50, Math.max(4, ts - lastStreamTs)) : 16;
    lastStreamTs = ts;
    const streaming = isActivelyStreaming();

    const stepInterval = streaming ? 135 : 75;
    if (customStepQueue.length > 0) {
      while (customStepQueue.length > 0 && !customStepQueue[0].isConnected) {
        customStepQueue.shift();
      }
      if (customStepQueue.length > 0 && (ts - lastCustomStepRevealTs >= stepInterval)) {
        const nextStep = customStepQueue.shift();
        lastCustomStepRevealTs = ts;
        nextStep.removeAttribute('data-agyloom-step-pending');
        nextStep.setAttribute('data-agyloom-enter', '1');
        setTimeout(() => nextStep.removeAttribute('data-agyloom-enter'), 260);
        const rst = rowRevealStates.get(nextStep);
        if (rst) {
          triggerIconPop(rst.iconEl);
          rst.startAt = performance.now() + 95;
        }
      }
    }

    for (let i = rowLabelQueue.length - 1; i >= 0; i--) {
      const st = rowLabelQueue[i];
      if (!st.hostEl.isConnected) {
        st.inQueue = false;
        rowLabelQueue.splice(i, 1);
        continue;
      }
      if (performance.now() < st.startAt) continue;

      const total = st.combinedTarget.length;
      if (st.shown >= total) {
        finishRowReveal(st);
        rowLabelQueue.splice(i, 1);
        continue;
      }

      const rate = Math.max(58, Math.min(125, 58 + total * 0.85));
      st.budget += (rate * dt) / 1000;
      const emit = Math.floor(st.budget);
      if (emit > 0) {
        st.budget -= emit;
        st.shown = advanceByCodePoints(st.combinedTarget, st.shown, emit);
        applyRowSegments(st.segments, st.shown);
        if (st.shown >= total) {
          finishRowReveal(st);
          rowLabelQueue.splice(i, 1);
        }
      }
    }

    for (let i = customThinkQueue.length - 1; i >= 0; i--) {
      const tObj = customThinkQueue[i];
      if (!tObj.containerEl.isConnected || tObj.shownLen >= tObj.targetText.length) {
        tObj.inQueue = false;
        customThinkQueue.splice(i, 1);
      }
    }
    if (customThinkQueue.length > 0) {
      let totalThinkBacklog = 0;
      for (let i = 0; i < customThinkQueue.length; i++) {
        totalThinkBacklog += Math.max(0, customThinkQueue[i].targetText.length - customThinkQueue[i].shownLen);
      }
      const head = customThinkQueue[0];
      const rem = head.targetText.length - head.shownLen;
      const basis = Math.max(40, head.targetText.length, totalThinkBacklog);
      const targetSec = Math.min(3.5, Math.max(1.3, 1.0 + Math.log10(basis / 40) * 1.45));
      let desiredRate = basis / targetSec;
      if (customThinkQueue.length > 1) {
        desiredRate *= Math.min(1.8, 1 + (customThinkQueue.length - 1) * 0.35);
      }
      if (!streaming) {
        desiredRate = Math.max(desiredRate * 1.35, rem / 1.4);
      }
      desiredRate = Math.max(65, Math.min(streaming ? 820 : 1200, desiredRate));
      smoothThinkRate = smoothThinkRate
        ? smoothThinkRate + (desiredRate - smoothThinkRate) * Math.min(1, dt / 120)
        : desiredRate;

      thinkCharBudget += (smoothThinkRate * dt) / 1000;
      const emit = Math.floor(thinkCharBudget);
      if (emit > 0) {
        thinkCharBudget -= emit;
        head.shownLen = advanceByCodePoints(head.targetText, head.shownLen, emit);
        renderThinkingProse(head.containerEl, head.targetText.slice(0, head.shownLen));
        if (head.shownLen >= head.targetText.length) {
          head.inQueue = false;
          customThinkQueue.shift();
        }
      }
    } else {
      thinkCharBudget = 0;
      smoothThinkRate = 0;
    }

    let backlog = 0;
    for (let i = textQueue.length - 1; i >= 0; i--) {
      const node = textQueue[i];
      const st = textStates.get(node);
      const isHiddenNode = !node || !node.isConnected || !st || st.shown >= st.target.length ||
        node.closest?.('[data-agyloom-native-hidden="1"]') ||
        isInsideCollapsibleBody(node.parentElement);
      if (isHiddenNode) {
        if (st) st.inQueue = false;
        if (st && st.blockEl && st.blockEl.isConnected && st.blockEl.dataset.agyloomReveal === 'pending') {
          st.blockEl.dataset.agyloomReveal = 'visible';
        }
        textQueue.splice(i, 1);
      } else {
        backlog += (st.target.length - st.shown);
      }
    }

    if (textQueue.length > 0) {
      const headState = textStates.get(textQueue[0]);
      const inCode = Boolean(headState?.isCode);
      const baseRate = inCode ? 135 : (streaming ? 48 : 88);
      const maxRate = inCode ? 200 : (streaming ? 92 : 140);
      const rate = Math.min(maxRate, baseRate + Math.sqrt(backlog) * 1.9);

      charBudget += (rate * dt) / 1000;
      let toEmit = Math.floor(charBudget);
      if (toEmit > 0) charBudget -= toEmit;

      isApplyingOwnWrite = true;
      try {
        while (toEmit > 0 && textQueue.length > 0) {
          const node = textQueue[0];
          const st = textStates.get(node);
          if (!node || !node.isConnected || !st) {
            if (st) st.inQueue = false;
            if (st && st.blockEl && st.blockEl.isConnected && st.blockEl.dataset.agyloomReveal === 'pending') {
              st.blockEl.dataset.agyloomReveal = 'visible';
            }
            textQueue.shift();
            continue;
          }
          if (node.closest?.('[data-agyloom-native-hidden="1"]') || isInsideCollapsibleBody(node.parentElement)) {
            if (st) st.inQueue = false;
            if (st && st.blockEl && st.blockEl.isConnected && st.blockEl.dataset.agyloomReveal === 'pending') {
              st.blockEl.dataset.agyloomReveal = 'visible';
            }
            textQueue.shift();
            continue;
          }
          if (st.blockEl && st.blockEl.dataset.agyloomReveal === 'pending') {
            st.blockEl.dataset.agyloomReveal = 'visible';
          }
          const remaining = st.target.length - st.shown;
          if (remaining <= toEmit) {
            st.shown = st.target.length;
            st.lastWrittenValue = st.target;
            node.nodeValue = st.target;
            recordBlockProgress(st.blockEl, remaining);
            st.inQueue = false;
            textQueue.shift();
            toEmit -= remaining;
          } else {
            const nextIdx = advanceByCodePoints(st.target, st.shown, toEmit);
            const delta = nextIdx - st.shown;
            st.shown = nextIdx;
            const slice = st.target.slice(0, st.shown);
            st.lastWrittenValue = slice;
            node.nodeValue = slice;
            recordBlockProgress(st.blockEl, delta);
            toEmit = 0;
          }
        }
      } finally {
        isApplyingOwnWrite = false;
      }
    } else {
      charBudget = 0;
      document.querySelectorAll('[data-agyloom-reveal="pending"]').forEach((el) => {
        el.dataset.agyloomReveal = 'visible';
      });
    }

    if (textQueue.length === 0 && !streaming) {
      document.querySelectorAll('[data-agyloom-reveal="pending"]').forEach((el) => {
        el.dataset.agyloomReveal = 'visible';
      });
    }

    const stillScrolling = smoothScrollStep(dt);

    if (textQueue.length > 0 || customStepQueue.length > 0 || customThinkQueue.length > 0 || rowLabelQueue.length > 0 || stillScrolling) {
      streamRafId = requestAnimationFrame(streamTick);
    } else {
      lastStreamTs = 0;
      renderedScrollTop = null;
    smoothThinkRate = 0;
    thinkCharBudget = 0;
    }
  }

  function ensureStreamTicker() {
    if (!streamRafId) {
      lastStreamTs = 0;
      const vp = getViewport();
      if (vp && renderedScrollTop === null) renderedScrollTop = vp.scrollTop;
      streamRafId = requestAnimationFrame(streamTick);
    }
  }

  function flushAllBufferedText() {
    if (streamRafId) {
      cancelAnimationFrame(streamRafId);
      streamRafId = null;
    }
    while (customStepQueue.length > 0) {
      const s = customStepQueue.shift();
      s.removeAttribute('data-agyloom-step-pending');
    }
    while (rowLabelQueue.length > 0) {
      const st = rowLabelQueue.shift();
      finishRowReveal(st);
    }
    while (customThinkQueue.length > 0) {
      const t = customThinkQueue.shift();
      t.inQueue = false;
      t.shownLen = t.targetText.length;
      if (t.containerEl.isConnected) renderThinkingProse(t.containerEl, t.targetText);
    }
    isApplyingOwnWrite = true;
    try {
      while (textQueue.length > 0) {
        const node = textQueue.shift();
        const st = textStates.get(node);
        if (st) {
          st.inQueue = false;
          st.shown = st.target.length;
          st.lastWrittenValue = st.target;
          if (node.isConnected) node.nodeValue = st.target;
          if (st.blockEl && st.blockEl.dataset.agyloomReveal === 'pending') {
            st.blockEl.dataset.agyloomReveal = 'visible';
          }
        }
      }
    } finally {
      isApplyingOwnWrite = false;
    }
    renderedScrollTop = null;
    smoothThinkRate = 0;
    thinkCharBudget = 0;
    document.querySelectorAll('[data-agyloom-reveal]').forEach(el => el.removeAttribute('data-agyloom-reveal'));
    document.querySelectorAll('[data-agyloom-step-pending]').forEach(el => el.removeAttribute('data-agyloom-step-pending'));
  }

  function triggerSendScrollBypass() {
    bypassScrollGlideUntil = performance.now() + 900;
    userScrolledUp = false;
    renderedScrollTop = null;
    smoothThinkRate = 0;
    thinkCharBudget = 0;
  }

  function markUserScrollIntent(vp) {
    lastUserInputTs = performance.now();
    if (vp) renderedScrollTop = vp.scrollTop;
  }

  function onWheel(e) {
    const thinkBox = e.target?.closest?.('.agyloom-think-prose[data-scrollable="1"]');
    if (thinkBox && thinkBox.scrollHeight > thinkBox.clientHeight) {
      const canScrollUp = e.deltaY < 0 && thinkBox.scrollTop > 0;
      const canScrollDown = e.deltaY > 0 && (thinkBox.scrollTop + thinkBox.clientHeight < thinkBox.scrollHeight - 1);
      if (canScrollUp || canScrollDown) {
        return;
      }
    }
    const vp = e.target?.closest?.('[data-testid="autoscroll-viewport"]');
    if (!vp) return;
    markUserScrollIntent(vp);
    if (e.deltaY < -3) userScrolledUp = true;
    else if (e.deltaY > 0 && (vp.scrollHeight - vp.clientHeight - vp.scrollTop < 48)) userScrolledUp = false;
  }

  function onPointerOrTouchDown(e) {
    const vp = e.target?.closest?.('[data-testid="autoscroll-viewport"], [data-testid="overlay-scrollbar"]');
    if (vp) markUserScrollIntent(getViewport());
  }

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(e.key)) {
      const active = document.activeElement;
      if (!active || active.tagName === 'TEXTAREA' || active.tagName === 'INPUT' || active.isContentEditable) return;
      markUserScrollIntent(getViewport());
    }
  }

  function onSendAction(e) {
    if (e.type === 'keydown') {
      if (e.key !== 'Enter' || e.shiftKey || e.isComposing) return;
      if (!e.target?.closest?.('[data-testid="agent-input-box"]')) return;
      triggerSendScrollBypass();
      return;
    }
    if (e.type === 'click') {
      const btn = e.target?.closest?.('[data-testid="agent-input-box"] button');
      if (btn && !btn.closest('[data-testid="add-context-button"], [data-testid="model-selector-trigger"], [data-testid="permissions-selector-trigger"], [data-testid="voice-start-button"]')) {
        triggerSendScrollBypass();
      }
    }
  }

  function onScroll(e) {
    if (isApplyingOwnScroll) return;
    const vp = e.target;
    if (!vp || vp.dataset?.testid !== 'autoscroll-viewport') return;

    const now = performance.now();
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (maxTop - vp.scrollTop < 48) userScrolledUp = false;

    const hasPendingReveal = textQueue.length > 0 || customThinkQueue.length > 0;
    const isNearActiveBottom = renderedScrollTop !== null && (maxTop - renderedScrollTop) <= 420;
    const jump = renderedScrollTop !== null ? (vp.scrollTop - renderedScrollTop) : 0;
    if (!userScrolledUp && hasPendingReveal && isNearActiveBottom && (now >= bypassScrollGlideUntil) && (now - lastUserInputTs > 500) && jump > 2.5 && jump <= 200) {
      isApplyingOwnScroll = true;
      try {
        vp.scrollTop = renderedScrollTop;
      } finally {
        isApplyingOwnScroll = false;
      }
      ensureStreamTicker();
      return;
    }
    renderedScrollTop = vp.scrollTop;
  }

  document.addEventListener('wheel', onWheel, { passive: true, capture: true });
  document.addEventListener('pointerdown', onPointerOrTouchDown, { passive: true, capture: true });
  document.addEventListener('touchstart', onPointerOrTouchDown, { passive: true, capture: true });
  document.addEventListener('keydown', onKeyDown, { passive: true, capture: true });
  document.addEventListener('keydown', onSendAction, { passive: true, capture: true });
  document.addEventListener('click', onSendAction, { passive: true, capture: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });

  // =========================================================================
  // Throttled Structural Sync + Surgical Mutation Interception
  // =========================================================================
  let rafId = null;
  let timerId = null;
  let lastRun = 0;
  let pendingForceSync = false;

  function scheduleSync(forceAll = false) {
    if (forceAll) pendingForceSync = true;
    if (rafId || timerId) return;
    const elapsed = performance.now() - lastRun;
    const minInterval = isActivelyStreaming() ? 75 : 100;
    const delay = elapsed < minInterval ? minInterval - elapsed : 0;
    const run = () => {
      timerId = null;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        lastRun = performance.now();
        const doForce = pendingForceSync;
        pendingForceSync = false;
        try { syncAll(doForce); } catch (err) { console.warn('[AgyLoom] sync error:', err); }
      });
    };
    if (delay > 0) timerId = setTimeout(run, delay);
    else run();
  }

  function isNodeRelevantToChat(node) {
    if (!node || node.nodeType !== 1) return false;
    if (node.hasAttribute?.('data-agyloom-owned')) return false;
    const tid = node.getAttribute?.('data-testid');
    if (tid === 'agent-response' || tid === 'user-message' || tid === 'input-cancel-button' || tid === 'autoscroll-viewport' || tid === 'step-plan') {
      return true;
    }
    return Boolean(node.querySelector?.('[data-testid="agent-response"], [data-testid="user-message"], [data-testid="input-cancel-button"]'));
  }

  const observer = new MutationObserver((mutations) => {
    if (isApplyingOwnWrite || !loomEnabled) return;

    const urlChanged = location.href !== lastUrl;
    if (urlChanged) {
      lastUrl = location.href;
      flushAllBufferedText();
      lastUserMsgCount = document.querySelectorAll('[data-testid="user-message"]').length;
      scheduleSync(true);
    }

    const canBufferStream = loomConfig.smoothStream && (performance.now() - mountedAt > 350) && isActivelyStreaming();
    let needsStructuralSync = false;
    let sawGlobalChatChange = false;
    const addedCandidates = [];
    const mutatedResps = new Set();

    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      const targetEl = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
      if (!targetEl) continue;
      if (targetEl.hasAttribute?.('data-agyloom-owned') || targetEl.closest?.('[data-agyloom-owned="1"]')) {
        continue;
      }

      const respAnc = targetEl.closest?.('[data-testid="agent-response"]');

      if (m.type === 'characterData') {
        if (!respAnc) continue;
        if (canBufferStream && isEligibleReplyContainer(m.target)) {
          const newVal = m.target.nodeValue || '';
          const oldVal = m.oldValue || '';
          const existing = textStates.get(m.target);
          if (existing && newVal === existing.lastWrittenValue) continue;
          if (existing || newVal.length > oldVal.length + 1) {
            enqueueTextNode(m.target, newVal, existing ? existing.shown : oldVal.length, false);
          }
        } else {
          mutatedResps.add(respAnc);
          needsStructuralSync = true;
        }
        continue;
      }

      if (m.type === 'attributes') {
        const tid = targetEl.getAttribute?.('data-testid');
        if (tid === 'input-cancel-button') {
          cachedStreamingTs = 0;
          sawGlobalChatChange = true;
          needsStructuralSync = true;
          continue;
        }
        if (!respAnc) continue;
        if (m.attributeName === 'aria-expanded' || m.attributeName === 'data-status' || m.attributeName === 'data-ag-sp-running' || tid === 'step-plan' || tid === 'step-plan-item') {
          mutatedResps.add(respAnc);
          needsStructuralSync = true;
        }
        continue;
      }

      // childList
      if (respAnc) {
        mutatedResps.add(respAnc);
        needsStructuralSync = true;
        if (canBufferStream && m.addedNodes.length > 0) {
          for (let j = 0; j < m.addedNodes.length; j++) {
            addedCandidates.push(m.addedNodes[j]);
          }
        }
        continue;
      }

      // Outside an existing agent-response: only care if a response/user-message/cancel-button was added or removed
      let relevantOutside = false;
      for (let j = 0; j < m.addedNodes.length; j++) {
        if (isNodeRelevantToChat(m.addedNodes[j])) {
          relevantOutside = true;
          break;
        }
      }
      if (!relevantOutside) {
        for (let j = 0; j < m.removedNodes.length; j++) {
          if (isNodeRelevantToChat(m.removedNodes[j])) {
            relevantOutside = true;
            break;
          }
        }
      }
      if (relevantOutside) {
        cachedStreamingTs = 0;
        cachedCancelBtn = null;
        sawGlobalChatChange = true;
        needsStructuralSync = true;
      }
    }

    if (sawGlobalChatChange && !urlChanged) {
      const curUserMsgCount = document.querySelectorAll('[data-testid="user-message"]').length;
      if (curUserMsgCount > lastUserMsgCount) {
        lastUserMsgCount = curUserMsgCount;
        triggerSendScrollBypass();
      }
    }

    if (mutatedResps.size > 0) {
      for (const r of mutatedResps) dirtyResponses.add(r);
    }

    if (needsStructuralSync) {
      // Only update native-hidden synchronously on the mutated response when smoothStream is actively enqueueing added nodes
      if (canBufferStream && addedCandidates.length > 0 && mutatedResps.size > 0) {
        for (const r of mutatedResps) {
          if (r.getAttribute('data-agyloom-replaced-turn') === '1') {
            markNativeHidden(r);
          }
        }
      }
      scheduleSync(sawGlobalChatChange);
    }

    if (addedCandidates.length > 0) {
      for (let i = 0; i < addedCandidates.length; i++) {
        if (isEligibleReplyContainer(addedCandidates[i])) {
          enqueueAddedSubtree(addedCandidates[i]);
        }
      }
    }
  });

  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
    characterData: true,
    characterDataOldValue: true,
    attributes: true,
    attributeFilter: ['aria-expanded', 'class', 'data-status', 'data-ag-sp-running']
  });

  const themeObserver = new MutationObserver(() => {
    themeDirty = true;
    syncTheme(true);
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme']
  });
  if (document.body) {
    themeObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'data-theme']
    });
  }
  const colorSchemeMedia = typeof window.matchMedia === 'function'
    ? window.matchMedia('(prefers-color-scheme: dark)')
    : null;
  const onColorSchemeChange = () => {
    themeDirty = true;
    syncTheme(true);
  };
  if (colorSchemeMedia?.addEventListener) {
    colorSchemeMedia.addEventListener('change', onColorSchemeChange);
  }

  let lastIdleSync = 0;
  const intervalId = setInterval(() => {
    const now = performance.now();
    if (!loomEnabled) {
      if (now - lastIdleSync >= 10000) {
        lastIdleSync = now;
        syncTheme(false);
      }
      return;
    }
    const lastResp = getLastAgentResponse();
    if (!lastResp) {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        scheduleSync(true);
      }
      return;
    }
    const hasRunningUi = Boolean(
      document.querySelector('.agyloom-task-banner[data-running="1"], .agyloom-tool-item[data-running="1"], [data-testid="status-loading-spinner"]')
    );
    const lastTrajRunning = Boolean(getTrajectoryMetaForResponse(lastResp)?.isRunning);
    if (isActivelyStreaming() || hasRunningUi || lastTrajRunning) {
      lastIdleSync = now;
      dirtyResponses.add(lastResp);
      scheduleSync(false);
    } else if (now - lastIdleSync >= 5000) {
      lastIdleSync = now;
      scheduleSync(false);
    }
  }, 1000);
  const onDomReady = () => scheduleSync(true);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onDomReady, { once: true });
  }
  scheduleSync(true);

  window[GLOBAL_KEY] = {
    version: '0.2.32-a',
    sync: () => syncAll(false),
    flush: flushAllBufferedText,
    isEnabled: () => loomEnabled,
    setEnabled: setLoomEnabled,
    toggle: () => setLoomEnabled(!loomEnabled),
    applyConfig,
    getSnapshot,
    runAction: runUiAction,
    destroy(opts = {}) {
      saveScrollSnapshot();
      observer.disconnect();
      themeObserver.disconnect();
      if (sharedBodyResizeObserver) {
        sharedBodyResizeObserver.disconnect();
        observedChainBodies.clear();
      }
      if (colorSchemeMedia?.removeEventListener) {
        colorSchemeMedia.removeEventListener('change', onColorSchemeChange);
      }
      clearInterval(intervalId);
      document.removeEventListener('DOMContentLoaded', onDomReady);
      document.removeEventListener('wheel', onWheel, { capture: true });
      document.removeEventListener('pointerdown', onPointerOrTouchDown, { capture: true });
      document.removeEventListener('touchstart', onPointerOrTouchDown, { capture: true });
      document.removeEventListener('keydown', onKeyDown, { capture: true });
      document.removeEventListener('keydown', onSendAction, { capture: true });
      document.removeEventListener('click', onSendAction, { capture: true });
      document.removeEventListener('scroll', onScroll, { capture: true });
      if (rafId) cancelAnimationFrame(rafId);
      if (timerId) clearTimeout(timerId);
      if (proseScrollRafId) cancelAnimationFrame(proseScrollRafId);
      if (stickBottomRafId) cancelAnimationFrame(stickBottomRafId);
      pendingProseScrollChecks.clear();
      dirtyResponses.clear();
      cachedCancelBtn = null;
      cachedSnapshot = null;

      flushAllBufferedText();

      document.querySelectorAll('[data-agyloom-owned="1"]').forEach(el => el.remove());

      const attrNames = [
        ...SIDEBAR_ATTRS,
        'data-agyloom-theme',
        'data-agyloom-mode'
      ];
      for (const attr of attrNames) {
        document.querySelectorAll(`[${attr}]`).forEach(el => el.removeAttribute(attr));
      }

      document.documentElement.style.removeProperty('--agyloom-surface');

      if (!opts.keepStyle) {
        delete window.__agyLoomTurnStore;
        delete window.__agyLoomTurnTimingStore;
        if (window.__agyLoomSheet && 'adoptedStyleSheets' in document) {
          document.adoptedStyleSheets = document.adoptedStyleSheets.filter(s => s !== window.__agyLoomSheet);
          delete window.__agyLoomSheet;
        }
        const fallbackStyle = document.getElementById('agy-loom-ui-style');
        if (fallbackStyle) fallbackStyle.remove();
      }

      delete window[GLOBAL_KEY];
    }
  };
})();
