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

  function escapeSelectorId(val) {
    const s = String(val);
    return /^[A-Za-z0-9_-]+$/.test(s) ? s : CSS.escape(s);
  }

  const DEFAULT_CONFIG = {
    enabled: true,
    defaultExpanded: true,
    collapseOnReply: true,
    showSpecialBadges: true
  };

  function sanitizeConfig(raw = {}) {
    return {
      enabled: raw.enabled !== false,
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

    const allResponses = document.querySelectorAll('[data-testid="agent-response"]');
    const isLatestResp = allResponses.length > 0 && allResponses[allResponses.length - 1] === respEl;

    if (isLatestResp && collected.length === 0) {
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
          return { steps: all.slice(lastUserIdx + 1), anchorBtn: anchor, anchors };
        }
        f = f.return;
      }
    }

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

    if (isLatestResp && collected.length > 0) {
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
      const parseQuestionsField = (val) => {
        if (Array.isArray(val)) return val;
        if (typeof val === 'string' && val.trim().startsWith('[')) {
          const parsed = safeParseJson(val);
          if (Array.isArray(parsed)) return parsed;
        }
        return null;
      };
      const pickQuestions = (...objs) => {
        for (const o of objs) {
          if (!o || typeof o !== 'object') continue;
          const arr = parseQuestionsField(o.questions);
          if (arr && arr.length > 0) return arr;
        }
        return [];
      };
      const qs = pickQuestions(argsObj, stepValArgs, metaArgs, tcArgs, st?.step?.value);

      // Primary source: structured Antigravity completedInteractions protobuf object
      let qaEntries = [];
      let qaCancelled = false;
      const interactions = Array.isArray(st?.completedInteractions) ? st.completedInteractions : [];
      for (const ci of interactions) {
        const respInt = ci?.response?.interaction;
        if (respInt?.case === 'askQuestion' && respInt.value) {
          qaCancelled = Boolean(respInt.value.cancelled);
          const respList = Array.isArray(respInt.value.responses) ? respInt.value.responses : [];
          if (respList.length > 0) {
            qaEntries = respList.map((entry) => {
              const opts = Array.isArray(entry?.options)
                ? entry.options.map(o => ({ id: String(o?.id ?? ''), text: String(o?.text ?? '').trim() })).filter(o => o.text)
                : [];
              const selIds = new Set(Array.isArray(entry?.selectedOptionIds) ? entry.selectedOptionIds.map(String) : []);
              const selectedTexts = opts.filter(o => selIds.has(o.id)).map(o => o.text);
              const writeIn = String(entry?.writeInResponse || '').trim();
              const skipped = Boolean(entry?.skipped);
              return {
                question: String(entry?.question || '').trim(),
                options: opts,
                selectedIds: Array.from(selIds),
                selectedTexts,
                writeInResponse: writeIn,
                skipped
              };
            }).filter(e => e.question || e.selectedTexts.length || e.writeInResponse);
            break;
          }
        }
      }
      if (qaEntries.length === 0) {
        for (const ci of interactions) {
          const reqInt = ci?.request?.interaction;
          if (reqInt?.case === 'askQuestion' && Array.isArray(reqInt.value?.questions)) {
            qaEntries = reqInt.value.questions.map((entry) => {
              const opts = Array.isArray(entry?.options)
                ? entry.options.map(o => ({ id: String(o?.id ?? ''), text: String(o?.text ?? '').trim() })).filter(o => o.text)
                : [];
              const selIds = new Set(Array.isArray(entry?.selectedOptionIds) ? entry.selectedOptionIds.map(String) : []);
              const selectedTexts = opts.filter(o => selIds.has(o.id)).map(o => o.text);
              return {
                question: String(entry?.question || '').trim(),
                options: opts,
                selectedIds: Array.from(selIds),
                selectedTexts,
                writeInResponse: String(entry?.writeInResponse || '').trim(),
                skipped: Boolean(entry?.skipped)
              };
            }).filter(e => e.question);
            if (qaEntries.length > 0) break;
          }
        }
      }

      // Extract clean strings from result payload (JSON or Protobuf) only as fallback when structured entries are absent
      let jsonPayload = null;
      let uniqStrings = [];
      let blockTexts = [];
      if (qaEntries.length === 0) {
        if (payloadBytes instanceof Uint8Array && payloadBytes.length > 0) {
          const rawTxt = textDecoder.decode(payloadBytes).trim();
          if (rawTxt.startsWith('{') || rawTxt.startsWith('[')) {
            jsonPayload = safeParseJson(rawTxt);
          }
        }
        const protoStrings = jsonPayload ? [] : extractProtobufStrings(payloadBytes);
        const seenStr = new Set();
        for (const s of protoStrings) {
          if (!s || seenStr.has(s)) continue;
          seenStr.add(s);
          uniqStrings.push(s);
        }
        for (const b of (Array.isArray(sri?.contentBlocks) ? sri.contentBlocks : [])) {
          const val = b?.block?.value;
          if (typeof val === 'string' && val.trim()) blockTexts.push(val.trim());
          else if (val?.output && String(val.output).trim()) blockTexts.push(String(val.output).trim());
          else if (val?.text && String(val.text).trim()) blockTexts.push(String(val.text).trim());
        }
      }

      const rawTitle = qaEntries[0]?.question || qs[0]?.question || textTitle || sri?.title || uniqStrings[0] || 'Interactive prompt';
      const firstQ = String(rawTitle).trim();
      const qTarget = firstQ.length > 56 ? `${firstQ.slice(0, 55)}…` : firstQ;

      let cardInput = '';
      let cardOutput = '';
      if (qaEntries.length > 0) {
        cardInput = qaEntries.map((q, idx) => {
          const opts = q.options.map(o => {
            const picked = q.selectedIds.includes(o.id);
            return `  ${picked ? '✓' : '·'} ${o.text}`;
          }).join('\n');
          return `${idx + 1}. ${q.question}${opts ? '\n' + opts : ''}`;
        }).join('\n\n');
        cardOutput = qaEntries.map((q, idx) => {
          const prefix = qaEntries.length > 1 ? `Q${idx + 1}: ` : '';
          if (q.selectedTexts.length > 0) return `${prefix}✓ ${q.selectedTexts.join(' / ')}`;
          if (q.writeInResponse) return `${prefix}✓ ${q.writeInResponse}`;
          if (q.skipped) return `${prefix}Skipped`;
          return `${prefix}${qaCancelled ? 'Cancelled' : 'Pending'}`;
        }).join('\n');
      } else {
        const questionSet = new Set(qs.map(q => String(q.question || '').trim()).filter(Boolean));
        const optionSet = new Set();
        for (const q of qs) {
          if (Array.isArray(q.options)) {
            for (const o of q.options) optionSet.add(String(o || '').trim());
          }
        }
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
        if (jsonPayload) {
          cardOutput = prettyJson(jsonPayload);
        } else if (blockTexts.length > 0) {
          cardOutput = blockTexts.join('\n');
        } else {
          const directAns = st?.step?.value?.answers || st?.step?.value?.answer || st?.step?.value?.response;
          if (directAns) {
            cardOutput = typeof directAns === 'string' ? directAns : prettyJson(directAns);
          } else if (uniqStrings.length > 0) {
            const nonQuestions = uniqStrings.filter(s => !questionSet.has(s) && !(s.includes('？') && !s.startsWith('A') && s.length > 15 && uniqStrings.length > 1));
            const picked = nonQuestions.length > 0 ? nonQuestions : uniqStrings;
            const formattedLines = picked.map((s) => {
              if (/^(?:Duration:|A\d+:)/.test(s)) return s;
              return optionSet.has(s) ? `✓ ${s}` : s;
            });
            cardOutput = formattedLines.join('\n');
          }
        }
      }

      if (!cardInput && !cardOutput) {
        cardInput = firstQ;
      }

      return cacheReturn({
        type: 'tool',
        id: fallbackId,
        stepIndex: st?.metadata?.sourceTrajectoryStepInfo?.stepIndex ?? null,
        cat: 'question',
        verb: isRunning ? 'Waiting' : (qaCancelled ? 'Cancelled' : 'Confirmed'),
        target: qTarget,
        title: firstQ,
        pillRight: latency ? { text: latency } : ((qaEntries.length || qs.length) > 1 ? { text: `${qaEntries.length || qs.length} questions` } : null),
        latency,
        isRunning,
        cardMetaLeft: 'ask_question',
        cardMetaRight: latency || (isRunning ? 'Waiting for input' : (qaCancelled ? 'Cancelled' : 'Answered')),
        cardInput,
        cardOutput,
        qaEntries,
        qaCancelled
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
    let latestUpdateSteps = null;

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
            if (tc.name === 'update_steps') {
              const execSteps = tc.id ? execById.get(tc.id) : null;
              const sArgs = Array.isArray(execSteps?.step?.value?.args?.steps)
                ? execSteps.step.value.args
                : (safeParseJson(execSteps?.metadata?.toolCall?.argumentsJson) || safeParseJson(tc.argumentsJson));
              if (Array.isArray(sArgs?.steps) && sArgs.steps.length > 0) {
                latestUpdateSteps = sArgs.steps;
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
        if (metaTool.name === 'update_steps') {
          const sArgs = Array.isArray(st.step?.value?.args?.steps)
            ? st.step.value.args
            : safeParseJson(metaTool.argumentsJson);
          if (Array.isArray(sArgs?.steps) && sArgs.steps.length > 0) {
            latestUpdateSteps = sArgs.steps;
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

    return { phases, stackItems, specials, toolCount, totalThinkSec, duration, executionId, hasFinalReplyText, latestFocus, latestUpdateSteps };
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

    const pushPhaseWithStandaloneQa = (phase, idSuffix = '') => {
      const answeredQas = [];
      const remainingChildren = [];
      for (const ch of (phase.children || [])) {
        if (ch && ch.cat === 'question' && !ch.isRunning) answeredQas.push(ch);
        else remainingChildren.push(ch);
      }
      if (answeredQas.length === 0) {
        curChain.push(phase);
        return;
      }
      if (phase.hasThinking) {
        curChain.push({ ...phase, replyText: '', children: [] });
      }
      flushChain();
      for (const qa of answeredQas) {
        segments.push({ type: 'qa', id: `qa_${qa.id}`, item: qa });
      }
      if (remainingChildren.length > 0) {
        curChain.push({
          ...phase,
          id: `${phase.id}${idSuffix}__after_qa`,
          kind: 'followup',
          hasThinking: false,
          thinkingText: '',
          replyText: '',
          durSec: 0,
          isStreaming: false,
          children: remainingChildren
        });
      }
    };

    for (const phase of phases) {
      const reply = String(phase?.replyText || '').trim();
      if (!reply) {
        pushPhaseWithStandaloneQa(phase, '');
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
        pushPhaseWithStandaloneQa({
          ...phase,
          id: `${phase.id}__post_reply`,
          kind: 'followup',
          hasThinking: false,
          thinkingText: '',
          replyText: '',
          durSec: 0,
          isStreaming: false,
          children: phase.children
        }, '__post');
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
    const list = Array.from(pendingProseScrollChecks);
    pendingProseScrollChecks.clear();

    // Pass 1: READ ONLY
    const measurements = [];
    for (const proseEl of list) {
      if (!proseEl || !proseEl.isConnected) continue;
      if (proseEl.getAttribute('data-scrollable') !== '1') continue;
      const sh = proseEl.scrollHeight;
      const ch = proseEl.clientHeight;
      if (sh === 0 && ch === 0) continue;
      const st = proseEl.scrollTop;
      measurements.push({ proseEl, sh, ch, st });
    }

    // Pass 2: WRITE ONLY
    const nowTs = performance.now();
    for (const { proseEl, sh, ch, st } of measurements) {
      const wrap = proseEl.parentElement?.classList?.contains('agyloom-think-prose-wrap')
        ? proseEl.parentElement
        : null;
      const shouldFollow = Boolean(
        proseEl.__agyloomFollowBottom ||
        proseEl.closest('.agyloom-phase-node[data-streaming="1"]')
      );
      let nextScrollTop = st;
      if (proseEl.dataset.userScrolled !== '1' && shouldFollow) {
        const targetTop = Math.max(0, sh - ch);
        if (Math.abs(targetTop - st) > 1) {
          proseEl.__agyloomLastProgTop = targetTop;
          proseEl.__agyloomLastProgTs = nowTs;
          proseEl.__agyloomPrevTop = targetTop;
          proseEl.scrollTop = targetTop;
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
  function renderThinkingProse(proseEl, text, opts = {}) {
    const raw = String(text || '');
    const nextText = raw.includes('\r') ? raw.replace(/\r\n/g, '\n') : raw;
    if (typeof opts.followBottom === 'boolean') {
      proseEl.__agyloomFollowBottom = opts.followBottom;
    }
    let st = proseRenderStates.get(proseEl);
    if (st && st.fullText === nextText) return;
    if (nextText.length === 0 || (st && nextText.length < st.fullText.length)) {
      proseEl.dataset.userScrolled = '0';
      proseEl.__agyloomPrevTop = 0;
      proseEl.__agyloomLastProgTop = undefined;
    }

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
      const wasScrollable = proseEl.getAttribute('data-scrollable') === '1';
      setAttrIfChanged(proseEl, 'data-scrollable', '1');
      if (wrap) setAttrIfChanged(wrap, 'data-scrollable', '1');
      const shouldFollow = Boolean(proseEl.__agyloomFollowBottom);
      if (!wasScrollable || (proseEl.dataset.userScrolled !== '1' && shouldFollow)) {
        scheduleProseScrollCheck(proseEl);
      } else if (!shouldFollow && proseEl.dataset.userScrolled !== '1' && wrap?.getAttribute('data-at-bottom') === '1') {
        scheduleProseScrollCheck(proseEl);
      }
    } else {
      removeAttrIfPresent(proseEl, 'data-scrollable');
      proseEl.dataset.userScrolled = '0';
      proseEl.__agyloomPrevTop = 0;
      proseEl.__agyloomLastProgTop = undefined;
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
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      const prevMaxH = p.proseEl.style.getPropertyValue('--agyloom-think-max-h');
      if (prevMaxH !== p.nextMaxH) {
        p.maxHChanged = true;
        if (p.nextMaxH) {
          p.proseEl.style.setProperty('--agyloom-think-max-h', p.nextMaxH);
        } else {
          p.proseEl.style.removeProperty('--agyloom-think-max-h');
        }
        if (p.isScrollable && p.proseEl.__agyloomFollowBottom && p.proseEl.dataset.userScrolled !== '1') {
          p.scheduledFollow = true;
          scheduleProseScrollCheck(p.proseEl);
        }
      }
    }

    // Pass 3: READ ONLY (scroll overflow / at-bottom only for scrollable units whose max-height changed or lack data-at-bottom)
    const bottomWrites = [];
    for (let i = 0; i < plans.length; i++) {
      const p = plans[i];
      if (!p.proseWrap || !p.isScrollable || p.scheduledFollow) continue;
      if (!p.maxHChanged && p.proseWrap.hasAttribute('data-at-bottom')) continue;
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
  const phaseStartTimes = new Map();
  let pinnedPlanRafId = null;
  const pendingPinnedPlanSyncs = new Set();

  function schedulePinnedPlanSync(pinnedPlanSlot, nativePlanEl, planBody, planSig) {
    if (!pinnedPlanSlot || !nativePlanEl || !planBody) return;
    pinnedPlanSlot.__agyloomPendingPlan = { nativePlanEl, planBody, planSig };
    pendingPinnedPlanSyncs.add(pinnedPlanSlot);
    if (pinnedPlanRafId !== null) return;
    pinnedPlanRafId = requestAnimationFrame(() => {
      pinnedPlanRafId = null;
      const batch = Array.from(pendingPinnedPlanSyncs);
      pendingPinnedPlanSyncs.clear();
      for (let i = 0; i < batch.length; i++) {
        const slot = batch[i];
        if (!slot.isConnected) continue;
        const job = slot.__agyloomPendingPlan;
        slot.__agyloomPendingPlan = null;
        if (!job || !job.nativePlanEl?.isConnected || !job.planBody?.isConnected) continue;
        if (slot.dataset.agyloomPlanSig !== job.planSig) continue;
        const clone = job.nativePlanEl.cloneNode(true);
        clone.removeAttribute('data-agyloom-native-hidden');
        clone.setAttribute('data-agyloom-owned', '1');
        clone.setAttribute('data-agyloom-pinned-plan', '1');
        const descendants = clone.querySelectorAll('*');
        for (let j = 0; j < descendants.length; j++) {
          descendants[j].removeAttribute('data-agyloom-native-hidden');
          descendants[j].setAttribute('data-agyloom-owned', '1');
        }
        job.planBody.replaceChildren(clone);
      }
    });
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
      'input:not([type="hidden"]):not([readonly]), textarea:not([readonly]), select, fieldset, form, [role="radiogroup"], [role="radio"], [role="checkbox"], [data-testid*="approval"], [data-testid*="confirm"], [data-testid*="question"], iframe'
    );
    for (const node of interactive) {
      if (node.matches('[data-testid="ask-question-entry-readonly"]')) continue;
      if (node.closest('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-content"], [data-testid="ask-question-entry-readonly"], [data-testid="step-plan"], [data-testid="step-plan-chip"], [data-agyloom-owned="1"]')) {
        continue;
      }
      if (node.tagName === 'IFRAME' && node.closest('[data-testid*="tool"]')) continue;
      return true;
    }
    return false;
  }

  function containsStepPlan(el, hideStepPlan = false) {
    if (!el || el.nodeType !== 1 || hideStepPlan) return false;
    return Boolean(el.querySelector('[data-testid="step-plan"], [data-testid="step-plan-chip"]'));
  }

  function containsPreservedNative(el, opts = {}) {
    if (!el || el.nodeType !== 1) return false;
    const keptNode = opts.keptNativeNode || null;
    if (keptNode && (el === keptNode || el.contains(keptNode) || keptNode.contains(el))) {
      return true;
    }
    return containsInteractivePrompt(el);
  }

  function extractStepPlanFromChip(chipEl) {
    if (!chipEl) return null;
    let f = getReactFiber(chipEl);
    for (let i = 0; i < 8 && f; i++) {
      const mp = f.memoizedProps;
      if (mp?.node && mp.node.type === 'stepPlan' && Array.isArray(mp.node.items) && mp.node.items.length > 0) {
        return mp.node.items.map((it) => ({
          title: String(it?.title || it?.key || '').trim(),
          status: String(it?.status || (it?.isRunning ? 'in_progress' : 'pending')),
          isRunning: Boolean(it?.isRunning || it?.status === 'in_progress')
        })).filter(it => it.title);
      }
      f = f.return;
    }
    return null;
  }

  function markNativeHidden(respEl, opts = null) {
    const resolvedOpts = opts || respEl.__agyloomHideOpts || {};
    if (opts) respEl.__agyloomHideOpts = opts;
    const keptNativeNode = resolvedOpts.keptNativeNode || null;
    const hiddenSteps = resolvedOpts.hiddenReplySteps instanceof Set ? resolvedOpts.hiddenReplySteps : null;
    const hiddenNativeNodes = resolvedOpts.hiddenNativeNodes instanceof Set ? resolvedOpts.hiddenNativeNodes : null;

    const stepList = respEl.querySelector(':scope > [data-step-list="true"]');
    if (!stepList) return;

    // Clear stale hidden marks on the explicitly kept native final reply subtree
    if (keptNativeNode && keptNativeNode.isConnected && stepList.contains(keptNativeNode)) {
      if (keptNativeNode.hasAttribute('data-agyloom-native-hidden')) {
        keptNativeNode.removeAttribute('data-agyloom-native-hidden');
      }
      keptNativeNode.querySelectorAll('[data-agyloom-native-hidden="1"]').forEach((node) => {
        if (node.closest('[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-content"], [data-testid="step-plan"], [data-testid="step-plan-chip"], [data-testid="system-message-row"], [data-testid="ask-question-entry-readonly"]')) {
          return;
        }
        if (isInsideCollapsibleBody(node)) return;
        const stepEl = node.closest('[data-step-index]');
        const idx = stepEl?.getAttribute('data-step-index');
        if (hiddenSteps && idx && hiddenSteps.has(String(idx))) return;
        node.removeAttribute('data-agyloom-native-hidden');
      });
    }

    // Strict allowlist: always hide native process chrome inside stepList
    stepList.querySelectorAll('[data-testid="step-plan"], [data-testid="step-plan-chip"], [data-testid="system-message-row"]').forEach((p) => {
      setAttrIfChanged(p, 'data-agyloom-native-hidden', '1');
    });

    // Hide native intermediate replies that are rendered as standalone timeline blocks
    if (hiddenSteps && hiddenSteps.size > 0) {
      stepList.querySelectorAll('[data-step-index]').forEach((stepNode) => {
        const idx = stepNode.getAttribute('data-step-index');
        if (!idx || !hiddenSteps.has(String(idx))) return;
        if (keptNativeNode && (stepNode === keptNativeNode || stepNode.contains(keptNativeNode))) return;
        if (!containsInteractivePrompt(stepNode)) {
          setAttrIfChanged(stepNode, 'data-agyloom-native-hidden', '1');
        }
      });
    }

    // Strict allowlist over every direct child of stepList:
    // default-HIDE everything except keptNativeNode and genuinely interactive user prompts.
    const processSelector = '[data-testid="worked-for-collapsible"], [data-testid="tool-group-collapsible"], [data-testid="thinking-collapsible-trigger"], [data-testid="thinking-collapsible-content"], [data-testid="step-plan"], [data-testid="step-plan-chip"], [data-testid="system-message-row"], [data-testid="ask-question-entry-readonly"]';

    for (const child of stepList.children) {
      if (child.hasAttribute('data-agyloom-owned')) continue;
      const isForcedHidden = Boolean(
        hiddenNativeNodes &&
        (hiddenNativeNodes.has(child) || Array.from(hiddenNativeNodes).some((n) => n && child.contains(n)))
      );
      if (isForcedHidden) {
        setAttrIfChanged(child, 'data-agyloom-native-hidden', '1');
        continue;
      }

      const keepVisible = containsPreservedNative(child, resolvedOpts);
      if (!keepVisible) {
        setAttrIfChanged(child, 'data-agyloom-native-hidden', '1');
        continue;
      }

      removeAttrIfPresent(child, 'data-agyloom-native-hidden');

      // Scrub any mixed native process chrome living alongside kept final reply or active prompt
      if (keptNativeNode && child !== keptNativeNode && child.contains(keptNativeNode)) {
        let cur = keptNativeNode;
        while (cur && cur !== child) {
          const parent = cur.parentElement;
          if (!parent) break;
          for (const sib of parent.children) {
            if (sib === cur || sib.hasAttribute('data-agyloom-owned')) continue;
            if (!containsInteractivePrompt(sib)) {
              setAttrIfChanged(sib, 'data-agyloom-native-hidden', '1');
            }
          }
          cur = parent;
        }
      }

      const subProcs = child.querySelectorAll(processSelector);
      for (const sub of subProcs) {
        if (keptNativeNode && sub.contains(keptNativeNode)) continue;
        if (containsInteractivePrompt(sub)) continue;
        const tid = sub.getAttribute('data-testid');
        if (tid === 'thinking-collapsible-content') {
          const box = sub.closest('.overflow-y-auto') || sub.closest('.relative');
          const hideBox = (box && box !== child && child.contains(box) && !containsPreservedNative(box, resolvedOpts)) ? box : sub;
          setAttrIfChanged(hideBox, 'data-agyloom-native-hidden', '1');
          continue;
        }
        const rel = sub.closest('.relative');
        if (rel && rel !== child && child.contains(rel) && containsPreservedNative(rel, resolvedOpts)) {
          for (const rc of rel.children) {
            if (rc.hasAttribute('data-agyloom-owned')) continue;
            if (!containsPreservedNative(rc, resolvedOpts)) {
              setAttrIfChanged(rc, 'data-agyloom-native-hidden', '1');
            }
          }
        } else {
          const hideTarget = (rel && rel !== child && child.contains(rel)) ? rel : sub;
          setAttrIfChanged(hideTarget, 'data-agyloom-native-hidden', '1');
        }
      }
    }
  }

  function copyTextToClipboard(text) {
    const str = String(text ?? '');
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(str).catch(() => fallbackCopyText(str));
    }
    fallbackCopyText(str);
    return Promise.resolve();
  }

  function fallbackCopyText(str) {
    const ta = document.createElement('textarea');
    ta.value = str;
    ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;opacity:0;';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (_) {}
    ta.remove();
  }

  const JSON_TOKEN_RE = /("(?:\\u[\da-fA-F]{4}|\\[^u]|[^\\"])*"(\s*:)?|\b(?:true|false|null)\b|-?\d+(?:\.\d*)?(?:[eE][+\-]?\d+)?)/g;

  function appendHighlightedJson(preEl, jsonText) {
    const frag = document.createDocumentFragment();
    const str = String(jsonText || '');
    let lastIdx = 0;
    JSON_TOKEN_RE.lastIndex = 0;
    let m;
    while ((m = JSON_TOKEN_RE.exec(str)) !== null) {
      if (m.index > lastIdx) {
        frag.appendChild(document.createTextNode(str.slice(lastIdx, m.index)));
      }
      const tok = m[0];
      const span = document.createElement('span');
      if (m[2]) {
        span.className = 'agyloom-tok-key';
      } else if (tok.charCodeAt(0) === 34) {
        span.className = 'agyloom-tok-str';
      } else if (tok === 'true' || tok === 'false') {
        span.className = 'agyloom-tok-bool';
      } else if (tok === 'null') {
        span.className = 'agyloom-tok-null';
      } else {
        span.className = 'agyloom-tok-num';
      }
      span.textContent = tok;
      frag.appendChild(span);
      lastIdx = m.index + tok.length;
    }
    if (lastIdx < str.length) {
      frag.appendChild(document.createTextNode(str.slice(lastIdx)));
    }
    preEl.appendChild(frag);
  }

  function parseCardSection(rawText, defaultLabel) {
    const txt = String(rawText || '').trim();
    const m = txt.match(/^(Arguments|Response|Input|Output):\n([\s\S]*)$/);
    const label = m ? m[1] : defaultLabel;
    const body = m ? m[2] : txt;
    const trimmed = body.trim();
    const looksJson = (trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'));
    return { label, body, isJson: looksJson && body.length <= 40000 };
  }

  function buildCardSectionEl(rawText, defaultLabel, isOutput = false) {
    const { label, body, isJson } = parseCardSection(rawText, defaultLabel);
    const wrap = document.createElement('div');
    wrap.className = isOutput ? 'agyloom-card-section-wrap agyloom-card-output' : 'agyloom-card-section-wrap';

    const head = document.createElement('div');
    head.className = 'agyloom-card-section-head';
    const lbl = document.createElement('span');
    lbl.className = 'agyloom-card-section-label';
    lbl.textContent = isJson ? `${label} · JSON` : label;
    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'agyloom-card-copy-btn';
    copyBtn.textContent = 'Copy';
    copyBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      copyTextToClipboard(body).then(() => {
        copyBtn.textContent = 'Copied';
        copyBtn.setAttribute('data-copied', '1');
        setTimeout(() => {
          if (copyBtn.isConnected) {
            copyBtn.textContent = 'Copy';
            copyBtn.removeAttribute('data-copied');
          }
        }, 1200);
      });
    });
    head.appendChild(lbl);
    head.appendChild(copyBtn);
    wrap.appendChild(head);

    const pre = document.createElement('pre');
    pre.className = 'agyloom-card-section';
    if (isJson) {
      appendHighlightedJson(pre, body);
    } else {
      pre.textContent = body;
    }
    wrap.appendChild(pre);
    return wrap;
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
      cardBody.appendChild(buildCardSectionEl(cardInput, item.cat === 'terminal' ? 'Command' : 'Input', false));
    }
    if (cardOutput) {
      cardBody.appendChild(buildCardSectionEl(cardOutput, 'Output', true));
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

  function renderToolItemNode(item, ts, parentEl) {
    let itemEl = ts.bodyEls.get(item.id);
    if (!itemEl) {
      itemEl = document.createElement('div');
      itemEl.className = 'agyloom-tool-item';
      itemEl.setAttribute('data-agyloom-owned', '1');
      ts.bodyEls.set(item.id, itemEl);
      parentEl.appendChild(itemEl);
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

      if (!(item.special === 'mcp' && !item.isRunning)) {
        const verbEl = document.createElement('span');
        verbEl.className = item.isRunning ? 'agyloom-tool-verb agyloom-shimmer-text' : 'agyloom-tool-verb';
        verbEl.textContent = item.verb || '';
        rowBtn.appendChild(verbEl);
      }

      const targetEl = document.createElement('span');
      targetEl.className = item.isRunning ? 'agyloom-tool-target agyloom-shimmer-text' : 'agyloom-tool-target';
      targetEl.textContent = item.target || '';
      rowBtn.appendChild(targetEl);

      const rightWrap = document.createElement('span');
      rightWrap.className = 'agyloom-tool-meta-right';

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
      addKind('thinking', 'Model reasoning');
    }

    return Array.from(byKind.values()).map(item => ({
      ...item,
      tooltip: item.titles.length ? `${item.label}: ${item.titles.join(', ')}` : item.label
    }));
  }

  function reconcileChainBody(bodyEl, chainPhases, ts, isLatestTurn, isStreamingNow) {
    // Reconcile Schema B Two-Column Tree (Left: Trunk = Thought + Direct Tools, Right: Derived Follow-up Branches)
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
          proseEl.addEventListener('wheel', (e) => {
            if (e.deltaY < -2 && proseEl.scrollTop > 0) {
              proseEl.dataset.userScrolled = '1';
            } else if (e.deltaY > 0) {
              const dist = proseEl.scrollHeight - proseEl.clientHeight - proseEl.scrollTop;
              if (dist < 18) proseEl.dataset.userScrolled = '0';
            }
          }, { passive: true });
          proseEl.addEventListener('scroll', () => {
            const st = proseEl.scrollTop;
            const distFromBottom = proseEl.scrollHeight - proseEl.clientHeight - st;
            const prevTop = proseEl.__agyloomPrevTop ?? st;
            const isProgEcho = (
              proseEl.__agyloomLastProgTop !== undefined &&
              Math.abs(st - proseEl.__agyloomLastProgTop) <= 2 &&
              (performance.now() - (proseEl.__agyloomLastProgTs || 0)) < 250
            );
            if (isProgEcho) {
              proseEl.__agyloomPrevTop = st;
              setAttrIfChanged(proseWrap, 'data-at-bottom', distFromBottom < 12 ? '1' : '0');
              return;
            }
            if (distFromBottom < 18) {
              proseEl.dataset.userScrolled = '0';
            } else if (st < prevTop - 2) {
              proseEl.dataset.userScrolled = '1';
            }
            proseEl.__agyloomPrevTop = st;
            setAttrIfChanged(proseWrap, 'data-at-bottom', distFromBottom < 12 ? '1' : '0');
          }, { passive: true });

          headBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (ts.collapsedThinks.has(phase.id)) {
              ts.collapsedThinks.delete(phase.id);
              phaseEl.setAttribute('data-think-open', '1');
              const tObj = ts.thinkStreams.get(phase.id);
              if (tObj && tObj.targetText) {
                renderThinkingProse(proseEl, tObj.targetText, { followBottom: false });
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

          const mountFollow = Boolean(phase.isStreaming || (isLatestTurn && isStreamingNow));
          proseEl.__agyloomFollowBottom = mountFollow;
          if (isOpen) {
            renderThinkingProse(proseEl, phase.thinkingText, { followBottom: mountFollow });
          }
          ts.thinkStreams.set(phase.id, { containerEl: proseEl, targetText: phase.thinkingText });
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
      const isPhaseVisuallyStreaming = Boolean(phase.isStreaming);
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
          titleSpan.classList.toggle('agyloom-shimmer-text', Boolean(phase.isStreaming));
          if (titleSpan.textContent !== thinkLabel) titleSpan.textContent = thinkLabel;
        }
        if (subSpan && subSpan.textContent !== subText) subSpan.textContent = subText;

        const tObj = tObjStream;
        const baseFollow = Boolean(phase.isStreaming || (isLatestTurn && isStreamingNow));
        if (tObj?.containerEl) {
          tObj.containerEl.__agyloomFollowBottom = baseFollow;
        }
        if (tObj && tObj.targetText !== phase.thinkingText) {
          const prevLen = (tObj.targetText || '').length;
          const textGrew = phase.thinkingText.length > prevLen;
          const updateFollow = Boolean(baseFollow || (isLatestTurn && textGrew));
          bodyStructureChanged = true;
          tObj.targetText = phase.thinkingText;
          if (isOpenThink) {
            renderThinkingProse(tObj.containerEl, phase.thinkingText, { followBottom: updateFollow });
          } else {
            tObj.containerEl.__agyloomFollowBottom = updateFollow;
          }
        } else if (
          tObj?.containerEl &&
          isOpenThink &&
          baseFollow &&
          tObj.containerEl.dataset.userScrolled !== '1' &&
          tObj.containerEl.getAttribute('data-scrollable') === '1' &&
          tObj.containerEl.parentElement?.getAttribute('data-at-bottom') !== '1'
        ) {
          scheduleProseScrollCheck(tObj.containerEl);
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
            renderToolItemNode(childItem, ts, childrenEl);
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
      respEl.querySelectorAll(':scope > .agyloom-sticky-dock[data-agyloom-owned="1"], :scope > .agyloom-chain-root[data-agyloom-owned="1"], :scope > .agyloom-standalone-reply[data-agyloom-owned="1"], :scope > .agyloom-qa-summary[data-agyloom-owned="1"], :scope > .agyloom-live-focus[data-agyloom-owned="1"]').forEach(el => el.remove());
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
        const candStepNode = stepList.querySelector(`[data-step-index="${escapeSelectorId(cand.responseStepIndex)}"]`);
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
          node.querySelector(`[data-step-index="${escapeSelectorId(seg.responseStepIndex)}"]`))
      );
      const targets = node.querySelectorAll('[data-testid="planner-response-text"], [data-markdown-root]');
      const candidates = targets.length > 0 ? targets : [node];
      for (const pr of candidates) {
        if (isInsideCollapsibleBody(pr)) continue;
        // Ignore our own stale data-agyloom-native-hidden on node itself (we will unhide it immediately when keeping native)
        const hiddenAnc = pr.closest('[data-agyloom-native-hidden="1"]');
        if (hiddenAnc && hiddenAnc !== node && !node.contains(hiddenAnc)) continue;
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
    } else {
      if (nativeKeptNode) {
        nativeKeptNode.setAttribute('data-agyloom-native-hidden', '1');
        const stepIdx = nativeKeptNode.getAttribute('data-step-index');
        if (stepIdx) hiddenReplySteps.add(String(stepIdx));
        nativeKeptNode = null;
        nativeKeptReplySeg = null;
      }
    }

    respEl.__agyloomHideOpts = { hideStepPlan: true, hiddenReplySteps, keptNativeNode: nativeKeptNode };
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

    // Sync pinned collapsible step-plan (full native step-plan clone, or unified chip/update_steps fallback)
    let hasRunningPlan = false;
    if (pinnedPlanSlot) {
      const nativeChipEl = !nativePlanEl ? stepList.querySelector('[data-testid="step-plan-chip"]') : null;
      const fallbackPlanItems = !nativePlanEl
        ? (extractStepPlanFromChip(nativeChipEl) || (Array.isArray(model.latestUpdateSteps) && model.latestUpdateSteps.length > 0
            ? model.latestUpdateSteps.map(it => ({
                title: String(it?.title || '').trim(),
                status: String(it?.status || 'pending'),
                isRunning: it?.status === 'in_progress'
              })).filter(it => it.title)
            : null))
        : null;

      if (nativePlanEl || (fallbackPlanItems && fallbackPlanItems.length > 0)) {
        let totalSteps = 0;
        let doneSteps = 0;
        let activeTitle = '';
        let planSig = '';

        if (nativePlanEl) {
          const planItems = Array.from(nativePlanEl.querySelectorAll('[data-testid="step-plan-item"]'));
          totalSteps = planItems.length;
          let activeItem = null;
          const planSigParts = ['native', nativePlanEl.getAttribute('data-ag-sp-running') || '', String(totalSteps)];
          for (let pi = 0; pi < planItems.length; pi++) {
            const li = planItems[pi];
            const stAttr = li.getAttribute('data-status') || '';
            if (stAttr === 'done') doneSteps++;
            else if (!activeItem && stAttr === 'in_progress') activeItem = li;
            const lbl = li.querySelector('[title]')?.getAttribute('title') || li.textContent || '';
            planSigParts.push(`${stAttr}:${lbl.trim()}`);
          }
          activeTitle = activeItem
            ? (activeItem.querySelector('[title]')?.getAttribute('title') || activeItem.textContent || '').replace(/\s*In progress\s*$/i, '').trim()
            : '';
          planSig = planSigParts.join('|');
          hasRunningPlan = Boolean(
            nativePlanEl.getAttribute('data-ag-sp-running') === '1' ||
            activeItem ||
            nativePlanEl.querySelector('[data-testid="status-loading-spinner"]')
          );
        } else {
          totalSteps = fallbackPlanItems.length;
          const planSigParts = ['chip', String(totalSteps)];
          for (let pi = 0; pi < fallbackPlanItems.length; pi++) {
            const it = fallbackPlanItems[pi];
            if (it.status === 'done') doneSteps++;
            else if (!activeTitle && it.isRunning) activeTitle = it.title;
            planSigParts.push(`${it.status}:${it.title}`);
          }
          planSig = planSigParts.join('|');
          hasRunningPlan = fallbackPlanItems.some(it => it.isRunning);
        }

        const allStepsDone = totalSteps > 0 && doneSteps === totalSteps;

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
            const isCurrentlyOpen = pinnedPlanSlot.getAttribute('data-plan-open') === '1';
            const nextCollapsed = isCurrentlyOpen;
            ts.planUserToggled = true;
            persistTurnPlanCollapsed(ts, nextCollapsed);
            pinnedPlanSlot.setAttribute('data-plan-open', nextCollapsed ? '0' : '1');
            planToggle.setAttribute('aria-expanded', nextCollapsed ? 'false' : 'true');
            planToggle.title = nextCollapsed ? 'Click to expand step plan' : 'Click to collapse step plan';
          });
          planToggle.title = 'Click to collapse step plan';

          planBody = document.createElement('div');
          planBody.className = 'agyloom-pinned-plan-body';
          planBody.setAttribute('data-agyloom-owned', '1');

          pinnedPlanSlot.appendChild(planToggle);
          pinnedPlanSlot.appendChild(planBody);
        }

        const planOpen = nativePlanEl ? !ts.planCollapsed : (ts.planUserToggled ? !ts.planCollapsed : hasRunningPlan);
        setAttrIfChanged(pinnedPlanSlot, 'data-plan-open', planOpen ? '1' : '0');
        setAttrIfChanged(planToggle, 'aria-expanded', planOpen ? 'true' : 'false');
        const nextPlanTitle = planOpen ? 'Click to collapse step plan' : 'Click to expand step plan';
        if (planToggle.title !== nextPlanTitle) planToggle.title = nextPlanTitle;
        setAttrIfChanged(planToggle, 'data-running', hasRunningPlan ? '1' : '0');
        setAttrIfChanged(planToggle, 'data-done', allStepsDone ? '1' : '0');

        const countEl = planToggle.querySelector('.agyloom-plan-count');
        const curEl = planToggle.querySelector('.agyloom-plan-current');
        const countTxt = totalSteps > 0 ? `Plan · ${doneSteps}/${totalSteps}` : 'Plan';
        const curTxt = activeTitle || (allStepsDone ? 'All steps completed' : '');
        if (countEl && countEl.textContent !== countTxt) countEl.textContent = countTxt;
        if (curEl && curEl.textContent !== curTxt) curEl.textContent = curTxt;

        if (pinnedPlanSlot.dataset.agyloomPlanSig !== planSig) {
          pinnedPlanSlot.dataset.agyloomPlanSig = planSig;
          if (nativePlanEl) {
            schedulePinnedPlanSync(pinnedPlanSlot, nativePlanEl, planBody, planSig);
          } else {
            pendingPinnedPlanSyncs.delete(pinnedPlanSlot);
            pinnedPlanSlot.__agyloomPendingPlan = null;
            const list = document.createElement('ul');
            list.className = 'agyloom-plan-list';
            list.setAttribute('data-agyloom-owned', '1');
            for (let pi = 0; pi < fallbackPlanItems.length; pi++) {
              const it = fallbackPlanItems[pi];
              const li = document.createElement('li');
              li.className = 'agyloom-plan-item';
              li.setAttribute('data-status', it.status);
              li.setAttribute('data-agyloom-owned', '1');
              const marker = document.createElement('span');
              marker.className = 'agyloom-plan-marker';
              marker.setAttribute('aria-hidden', 'true');
              marker.textContent = it.status === 'done' ? '✓' : (it.status === 'skipped' || it.status === 'failed' ? '–' : '');
              const txt = document.createElement('span');
              txt.className = 'agyloom-plan-item-title';
              txt.textContent = it.title;
              li.appendChild(marker);
              li.appendChild(txt);
              list.appendChild(li);
            }
            planBody.replaceChildren(list);
          }
        }
      } else if (pinnedPlanSlot.childElementCount > 0) {
        pendingPinnedPlanSyncs.delete(pinnedPlanSlot);
        pinnedPlanSlot.__agyloomPendingPlan = null;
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
      (model.hasFinalReplyText || (!isStreamingNow && hasFinalReplyInDom))
    );

    if (loomConfig.collapseOnReply && chainFinishedAndReplying && !ts.userInteractedExpanded && !ts.autoCollapsedOnReply) {
      persistTurnExpanded(ts, false, { autoCollapse: true });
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
      setAttrIfChanged(existingFilter, 'data-active', ts.toolsOnly ? '1' : '0');
    }

    const isDisplayRunning = isTurnRunning;
    setAttrIfChanged(dock, 'data-running', (isDisplayRunning || hasWaitingInput || hasRunningPlan) ? '1' : '0');

    if (taskBanner) {
      setAttrIfChanged(taskBanner, 'data-running', (isDisplayRunning || hasWaitingInput) ? '1' : '0');
      setAttrIfChanged(taskBanner, 'data-waiting', hasWaitingInput ? '1' : '0');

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
            const targets = respEl.querySelectorAll(`.agyloom-tool-item[data-special-key="${escapeSelectorId(sp.key)}"]`);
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
    const usedNativeQaCards = new Set();

    const findNativeQaCard = (qaItem) => {
      const pickCard = (root) => {
        const entry = root?.matches?.('[data-testid="ask-question-entry-readonly"]')
          ? root
          : root?.querySelector?.('[data-testid="ask-question-entry-readonly"]');
        if (!entry) return null;
        const card = entry.closest('.rounded-xl') || entry;
        if (!card || !stepList.contains(card) || usedNativeQaCards.has(card)) return null;
        if (isInsideCollapsibleBody(card)) return null;
        return card;
      };
      if (qaItem.stepIndex !== null && qaItem.stepIndex !== undefined) {
        const byStep = stepList.querySelector(`[data-step-index="${escapeSelectorId(qaItem.stepIndex)}"]`);
        const matched = pickCard(byStep);
        if (matched) return matched;
      }
      const firstQ = String(qaItem.qaEntries?.[0]?.question || qaItem.title || '').replace(/\s+/g, '').slice(0, 18);
      if (firstQ) {
        const readonlyNodes = stepList.querySelectorAll('[data-testid="ask-question-entry-readonly"]');
        for (const rn of readonlyNodes) {
          const card = rn.closest('.rounded-xl') || rn;
          if (!card || usedNativeQaCards.has(card) || isInsideCollapsibleBody(card)) continue;
          const txt = (rn.textContent || '').replace(/\s+/g, '');
          if (txt.includes(firstQ)) return card;
        }
      }
      return null;
    };

    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const seg = segments[sIdx];
      if (seg === nativeKeptReplySeg) {
        seenKeptNative = true;
        continue;
      }

      if (seg.type === 'reply') {
        const segId = seg.id;
        let replyEl = respEl.querySelector(`:scope > .agyloom-standalone-reply[data-agyloom-seg-id="${escapeSelectorId(segId)}"]`);
        if (!replyEl) {
          replyEl = document.createElement('div');
          replyEl.className = 'agyloom-standalone-reply';
          replyEl.setAttribute('data-agyloom-owned', '1');
          replyEl.setAttribute('data-agyloom-seg-id', segId);
        }
        let nativeReply = null;
        if (seg.responseStepIndex !== null && seg.responseStepIndex !== undefined) {
          const stepNode = stepList.querySelector(`[data-step-index="${escapeSelectorId(seg.responseStepIndex)}"]`);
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

      if (seg.type === 'qa') {
        const qaId = seg.id;
        const item = seg.item;
        const entries = Array.isArray(item.qaEntries) ? item.qaEntries : [];

        let qaEl = respEl.querySelector(`:scope > .agyloom-qa-summary[data-agyloom-seg-id="${escapeSelectorId(qaId)}"]`);
        if (!qaEl) {
          qaEl = document.createElement('div');
          qaEl.className = 'agyloom-qa-summary';
          qaEl.setAttribute('data-agyloom-owned', '1');
          qaEl.setAttribute('data-agyloom-seg-id', qaId);
        }
        setAttrIfChanged(qaEl, 'data-qa-cancelled', item.qaCancelled ? '1' : '0');

        const nativeQaCard = findNativeQaCard(item);
        const nativeQaTxt = nativeQaCard ? (nativeQaCard.textContent || '').trim() : '';
        const hasNativeQa = Boolean(nativeQaCard && nativeQaTxt.length > 0);
        const baseKey = `${item.qaCancelled ? 1 : 0}:${entries.length}:${entries.map(e => `${e.question}:${e.selectedIds.join(',')}:${e.writeInResponse}:${e.skipped ? 1 : 0}`).join('||')}:${item.cardOutput || ''}`;

        if (hasNativeQa) {
          usedNativeQaCards.add(nativeQaCard);
          const cloneSig = `native:${nativeQaTxt.length}:${nativeQaTxt.slice(0, 24)}:${nativeQaTxt.slice(-24)}`;
          setAttrIfChanged(qaEl, 'data-qa-mode', 'native');
          if (qaEl.dataset.agyloomQaSig !== cloneSig) {
            qaEl.dataset.agyloomQaSig = cloneSig;
            const clone = nativeQaCard.cloneNode(true);
            clone.removeAttribute('data-testid');
            clone.removeAttribute('data-step-index');
            clone.removeAttribute('data-agyloom-native-hidden');
            clone.removeAttribute('data-agyloom-q-card');
            clone.removeAttribute('data-agyloom-q-open');
            clone.querySelectorAll('[data-testid]').forEach(n => n.removeAttribute('data-testid'));
            clone.querySelectorAll('[data-step-index]').forEach(n => n.removeAttribute('data-step-index'));
            clone.querySelectorAll('[data-agyloom-native-hidden]').forEach(n => n.removeAttribute('data-agyloom-native-hidden'));
            clone.setAttribute('data-agyloom-owned', '1');
            clone.classList.add('agyloom-qa-native');
            qaEl.replaceChildren(clone);
          }
        } else {
          const hasCachedNative = Boolean(qaEl.dataset.agyloomQaSig?.startsWith('native:') && qaEl.firstElementChild?.classList?.contains('agyloom-qa-native'));
          const fallbackSig = `fallback:${baseKey}`;
          if (!hasCachedNative) {
            setAttrIfChanged(qaEl, 'data-qa-mode', 'fallback');
            if (qaEl.dataset.agyloomQaSig !== fallbackSig) {
              qaEl.dataset.agyloomQaSig = fallbackSig;
              qaEl.textContent = '';

              const head = document.createElement('div');
              head.className = 'agyloom-qa-head';
              const qIcon = document.createElement('span');
              qIcon.className = 'agyloom-qa-icon';
              qIcon.setAttribute('aria-hidden', 'true');
              qIcon.innerHTML = '<svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="2.25" y="2.25" width="11.5" height="11.5" rx="2.5"/><path d="M6.4 6.2a1.75 1.75 0 0 1 3.35.65c0 1.05-1.75 1.3-1.75 2.4"/><circle cx="8" cy="11.35" r="0.6" fill="currentColor" stroke="none"/></svg>';
              const countLabel = document.createElement('span');
              countLabel.className = 'agyloom-qa-head-label';
              const qCount = entries.length || 1;
              countLabel.textContent = item.qaCancelled
                ? (qCount > 1 ? `${qCount} questions · Cancelled` : 'Cancelled')
                : (qCount === 1 ? '1 question' : `${qCount} questions`);
              head.appendChild(qIcon);
              head.appendChild(countLabel);
              qaEl.appendChild(head);

              const bodyEl = document.createElement('div');
              bodyEl.className = 'agyloom-qa-body';

              if (entries.length > 0) {
                for (let ei = 0; ei < entries.length; ei++) {
                  const entry = entries[ei];
                  const row = document.createElement('div');
                  row.className = 'agyloom-qa-entry';

                  if (entry.question) {
                    const qLine = document.createElement('div');
                    qLine.className = 'agyloom-qa-q';
                    qLine.textContent = entry.question;
                    row.appendChild(qLine);
                  }

                  const ansLine = document.createElement('div');
                  ansLine.className = 'agyloom-qa-answer';
                  const parts = [];
                  if (entry.selectedTexts?.length > 0) parts.push(...entry.selectedTexts);
                  if (entry.writeInResponse) parts.push(`${entry.writeInResponse} (write-in)`);
                  if (entry.skipped) {
                    ansLine.textContent = 'Skipped';
                    ansLine.setAttribute('data-muted', '1');
                  } else if (parts.length > 0) {
                    ansLine.textContent = parts.join(', ');
                  } else {
                    ansLine.textContent = item.qaCancelled ? 'Cancelled' : 'No answer';
                    ansLine.setAttribute('data-muted', '1');
                  }
                  row.appendChild(ansLine);
                  bodyEl.appendChild(row);
                }
              } else if (item.cardOutput) {
                const ansLine = document.createElement('div');
                ansLine.className = 'agyloom-qa-answer';
                ansLine.textContent = item.cardOutput;
                bodyEl.appendChild(ansLine);
              }

              qaEl.appendChild(bodyEl);
            }
          }
        }

        activeSegmentEls.add(qaEl);
        if (seenKeptNative) afterStepListNodes.push(qaEl);
        else beforeStepListNodes.push(qaEl);
        continue;
      }

      // Chain Segment
      const isChainContinuation = chainCount > 0;
      const chainKey = `chain_${chainCount}_${seg.phases[0]?.id || sIdx}`;
      chainCount++;

      let cRoot = respEl.querySelector(`:scope > .agyloom-chain-root[data-agyloom-seg-id="${escapeSelectorId(chainKey)}"]`);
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
    respEl.querySelectorAll(':scope > .agyloom-chain-root[data-agyloom-owned="1"], :scope > .agyloom-standalone-reply[data-agyloom-owned="1"], :scope > .agyloom-qa-summary[data-agyloom-owned="1"], :scope > .agyloom-live-focus[data-agyloom-owned="1"]').forEach((el) => {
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
    if (pinnedPlanRafId !== null) {
      cancelAnimationFrame(pinnedPlanRafId);
      pinnedPlanRafId = null;
    }
    pendingPinnedPlanSyncs.clear();
    if (sharedBodyResizeObserver) {
      observedChainBodies.forEach(b => { try { sharedBodyResizeObserver.unobserve(b); } catch (_) {} });
      observedChainBodies.clear();
    }
    document.querySelectorAll('.agyloom-sticky-dock[data-agyloom-owned="1"], .agyloom-chain-root[data-agyloom-owned="1"], .agyloom-standalone-reply[data-agyloom-owned="1"], .agyloom-qa-summary[data-agyloom-owned="1"], .agyloom-live-focus[data-agyloom-owned="1"]').forEach(el => el.remove());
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
      version: '0.3.6',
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

  const dirtyResponses = new Set();
  let stickBottomRafId = null;
  let isApplyingOwnScroll = false;
  let userScrolledUp = false;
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
    if (e.deltaY < -3) userScrolledUp = true;
    else if (e.deltaY > 0 && (vp.scrollHeight - vp.clientHeight - vp.scrollTop < 48)) userScrolledUp = false;
  }

  function onScroll(e) {
    if (isApplyingOwnScroll) return;
    const vp = e.target;
    if (!vp || vp.dataset?.testid !== 'autoscroll-viewport') return;
    const maxTop = Math.max(0, vp.scrollHeight - vp.clientHeight);
    if (maxTop - vp.scrollTop < 48) userScrolledUp = false;
  }

  document.addEventListener('wheel', onWheel, { passive: true, capture: true });
  document.addEventListener('scroll', onScroll, { passive: true, capture: true });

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
      userScrolledUp = false;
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

    // Measure viewport bottom proximity ONCE before DOM updates (zero forced reflow inside loop)
    const wasNearBottom = Boolean(
      vp && !userScrolledUp && !isApplyingOwnScroll &&
      (vp.scrollHeight - vp.clientHeight - vp.scrollTop < 96)
    );
    let anyTurnUpdated = false;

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

      anyTurnUpdated = true;
      const model = parseStepsToModel(steps, anchorBtn, isTurnRunning, respEl, anchors);
      respEl.__agyloomCachedModel = model;
      renderTurnTimeline(respEl, model, isLatest, isTurnRunning);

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
    } else if (anyTurnUpdated && vp && wasNearBottom && !userScrolledUp && !isApplyingOwnScroll && stickBottomRafId === null) {
      stickBottomRafId = requestAnimationFrame(() => {
        stickBottomRafId = null;
        if (userScrolledUp || isApplyingOwnScroll || !vp.isConnected) return;
        const nextBottom = Math.max(0, vp.scrollHeight - vp.clientHeight);
        if (Math.abs(vp.scrollTop - nextBottom) > 2) {
          isApplyingOwnScroll = true;
          try {
            vp.scrollTop = nextBottom;
          } finally {
            isApplyingOwnScroll = false;
          }
        }
      });
    }
  }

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
    if (node.childElementCount === 0) return false;
    return Boolean(node.querySelector?.('[data-testid="agent-response"], [data-testid="user-message"], [data-testid="input-cancel-button"]'));
  }

  const observer = new MutationObserver((mutations) => {
    if (!loomEnabled) return;

    const urlChanged = location.href !== lastUrl;
    if (urlChanged) {
      lastUrl = location.href;
      scheduleSync(true);
    }

    let needsStructuralSync = false;
    let sawGlobalChatChange = false;
    const mutatedResps = new Set();

    for (let i = 0; i < mutations.length; i++) {
      const m = mutations[i];
      const targetEl = m.target?.nodeType === 1 ? m.target : m.target?.parentElement;
      if (!targetEl) continue;

      if (m.type === 'attributes') {
        if (m.attributeName === 'class') {
          if (targetEl === cachedCancelBtn || targetEl.getAttribute?.('data-testid') === 'input-cancel-button') {
            cachedStreamingTs = 0;
            sawGlobalChatChange = true;
            needsStructuralSync = true;
          }
          continue;
        }
        if (targetEl.hasAttribute?.('data-agyloom-owned') || targetEl.closest?.('[data-agyloom-owned="1"]')) {
          continue;
        }
        if (targetEl.getAttribute?.('data-testid') === 'input-cancel-button') {
          cachedStreamingTs = 0;
          sawGlobalChatChange = true;
          needsStructuralSync = true;
          continue;
        }
        const respAnc = targetEl.closest?.('[data-testid="agent-response"]');
        if (!respAnc) continue;
        const tid = targetEl.getAttribute?.('data-testid');
        if (m.attributeName === 'aria-expanded' || m.attributeName === 'data-status' || m.attributeName === 'data-ag-sp-running' || tid === 'step-plan' || tid === 'step-plan-item') {
          mutatedResps.add(respAnc);
          needsStructuralSync = true;
        }
        continue;
      }

      if (targetEl.hasAttribute?.('data-agyloom-owned') || targetEl.closest?.('[data-agyloom-owned="1"]')) {
        continue;
      }

      const respAnc = targetEl.closest?.('[data-testid="agent-response"]');
      if (respAnc) {
        mutatedResps.add(respAnc);
        needsStructuralSync = true;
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

    if (mutatedResps.size > 0) {
      for (const r of mutatedResps) dirtyResponses.add(r);
    }

    if (needsStructuralSync) {
      scheduleSync(sawGlobalChatChange);
    }
  });

  observer.observe(document.body || document.documentElement, {
    childList: true,
    subtree: true,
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
    version: '0.3.6',
    sync: () => syncAll(false),
    flush: () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
      syncAll(false);
    },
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
      document.removeEventListener('scroll', onScroll, { capture: true });
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (timerId !== null) clearTimeout(timerId);
      if (proseScrollRafId !== null) cancelAnimationFrame(proseScrollRafId);
      if (stickBottomRafId !== null) cancelAnimationFrame(stickBottomRafId);
      if (pinnedPlanRafId !== null) cancelAnimationFrame(pinnedPlanRafId);
      pendingProseScrollChecks.clear();
      pendingPinnedPlanSyncs.clear();
      dirtyResponses.clear();
      cachedCancelBtn = null;
      cachedSnapshot = null;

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
