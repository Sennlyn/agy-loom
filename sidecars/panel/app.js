(() => {
  const root = document.getElementById('app-root');

  const SVG = {
    logo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M5.5 7.5h13M5.5 12h13M5.5 16.5h13" opacity="0.5"/><path d="M9.5 4.8v14.4M14.5 4.8v14.4"/><circle cx="9.5" cy="7.5" r="1.5" fill="currentColor" stroke="none"/><circle cx="14.5" cy="12" r="1.5" fill="currentColor" stroke="none"/><circle cx="9.5" cy="16.5" r="1.5" fill="currentColor" stroke="none"/></svg>',
    refresh: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 8a5.5 5.5 0 1 1-1.6-3.9L13.5 5.7"/><path d="M13.5 2.5v3.2h-3.2"/></svg>',
    expand: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 6.5 8 3.5l3 3M5 9.5l3 3 3-3"/></svg>',
    collapse: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3.5 8 6.5l3-3M5 12.5l3-3 3 3"/></svg>',
    filter: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" aria-hidden="true"><path d="M2.5 4.2h11M4.8 8h6.4M7 11.8h2"/></svg>',
    sync: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.8 6.2h9.5l-2.3-2.3M13.2 9.8H3.7l2.3 2.3"/></svg>',
    skill: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M8 2.2 9.5 6.5 13.8 8l-4.3 1.5L8 13.8 6.5 9.5 2.2 8l4.3-1.5Z"/></svg>',
    mcp: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.2 2.8v2.8M9.8 2.8v2.8M4.5 5.6h7v2.6a3.5 3.5 0 0 1-7 0ZM8 11.7v2"/></svg>',
    arrowUpRight: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11 11 5M6.2 5H11v4.8"/></svg>'
  };

  const state = {
    tab: 'controls',
    busy: false,
    refreshing: false,
    version: '0.3.5',
    config: {
      enabled: true,
      defaultExpanded: true,
      collapseOnReply: true,
      showSpecialBadges: true,
      autoUpdate: false
    },
    cdpConnected: false,
    live: null,
    update: {
      checking: false,
      updating: false,
      currentVersion: '0.3.5',
      latestVersion: null,
      latestTag: null,
      hasUpdate: false,
      releaseUrl: null,
      checkedAt: null,
      lastResult: null,
      message: '',
      needsRestart: false
    }
  };

  async function api(path, method = 'GET', body) {
    const fetcher = window.sidecar?.fetch ? window.sidecar.fetch : window.fetch.bind(window);
    const opts = { method, headers: {} };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    const res = await fetcher(path, opts);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  async function refresh(manual = false) {
    if (manual) {
      state.refreshing = true;
      render();
    }
    try {
      const data = await api('/api/state', 'GET');
      if (data?.version) state.version = data.version;
      if (data?.config) state.config = { ...state.config, ...data.config };
      state.cdpConnected = Boolean(data?.cdpConnected);
      state.live = data?.live || null;
      if (data?.update) state.update = { ...state.update, ...data.update };
    } catch (_) {
      state.cdpConnected = false;
    } finally {
      state.refreshing = false;
      render();
    }
  }

  async function updateConfig(patch) {
    if (state.busy) return;
    state.busy = true;
    state.config = { ...state.config, ...patch };
    render();
    try {
      const data = await api('/api/state', 'POST', state.config);
      if (data?.version) state.version = data.version;
      if (data?.config) state.config = { ...state.config, ...data.config };
      if (data?.live) state.live = data.live;
      if (data?.update) state.update = { ...state.update, ...data.update };
    } finally {
      state.busy = false;
      render();
    }
  }

  async function runAction(action) {
    if (state.busy) return;
    state.busy = true;
    render();
    try {
      await api('/api/action', 'POST', { action });
      await refresh();
    } finally {
      state.busy = false;
      render();
    }
  }

  async function runUpdateAction(action) {
    if (state.update.checking || state.update.updating) return;
    if (action === 'check') {
      state.update.checking = true;
      state.update.message = '正在检查 GitHub Releases…';
    } else {
      state.update.updating = true;
      state.update.message = '正在准备更新…';
    }
    render();
    try {
      const data = await api('/api/update', 'POST', { action });
      if (data?.update) {
        state.update = { ...state.update, ...data.update };
        if (data.update.currentVersion) state.version = data.update.currentVersion;
      }
      await refresh();
    } catch (err) {
      state.update.checking = false;
      state.update.updating = false;
      state.update.lastResult = 'error';
      state.update.message = `请求失败：${err.message}`;
      render();
    }
  }

  function esc(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(ts) {
    if (!ts) return '';
    try {
      const d = new Date(ts);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${hh}:${mm}`;
    } catch (_) {
      return '';
    }
  }

  function getUpdateStatus(upd) {
    if (upd.updating) return { text: '更新中', tone: 'accent' };
    if (upd.checking) return { text: '检查中', tone: 'accent' };
    if (upd.hasUpdate) return { text: `可更新 v${upd.latestVersion}`, tone: 'accent' };
    if (upd.lastResult === 'updated') return { text: '更新完成', tone: 'live' };
    if (upd.lastResult === 'up_to_date') return { text: '已是最新', tone: 'live' };
    if (upd.lastResult === 'error') return { text: '异常', tone: 'err' };
    return { text: '', tone: '' };
  }

  function formatCompactChip(raw) {
    const s = String(raw || '').trim();
    const skillMatch = s.match(/\/skills\/([^/]+)\/SKILL\.md/i);
    if (skillMatch) return skillMatch[1];
    const parts = s.split(/[\\/]/);
    return parts[parts.length - 1] || s;
  }

  function renderControls() {
    const cfg = state.config;
    const live = state.live || {};
    const upd = state.update;
    const curVer = upd.currentVersion || state.version || '0.3.5';
    const turns = live.chains ?? 0;
    const tools = live.totalTools ?? 0;
    const status = getUpdateStatus(upd);
    const isWorking = Boolean(upd.checking || upd.updating);
    const checkedTime = formatTime(upd.checkedAt);
    const statusDesc = upd.message || (checkedTime ? `上次检查 ${checkedTime}` : 'GitHub Releases · Sennlyn/agy-loom');
    const applyLabel = upd.updating
      ? '更新中…'
      : (upd.hasUpdate
        ? `更新至 v${upd.latestVersion}`
        : ((upd.lastResult === 'up_to_date' || upd.lastResult === 'updated') ? '已是最新' : '检查并更新'));
    const applyDisabled = isWorking || upd.lastResult === 'up_to_date' || upd.lastResult === 'updated';

    return `
      <div class="loom-view" role="tabpanel" aria-label="控制">
        <section class="loom-section">
          <div class="loom-section-label">界面模式</div>
          <div class="loom-segmented" role="group" aria-label="界面模式">
            <button type="button" class="loom-seg-btn" data-mode="enhanced" data-selected="${cfg.enabled ? '1' : '0'}" aria-pressed="${cfg.enabled ? 'true' : 'false'}">AgyLoom 增强</button>
            <button type="button" class="loom-seg-btn" data-mode="official" data-selected="${!cfg.enabled ? '1' : '0'}" aria-pressed="${!cfg.enabled ? 'true' : 'false'}">官方原生</button>
          </div>
          <div class="loom-summary-line">
            <span>${cfg.enabled ? '结构化思考链与工具树' : '已切回官方原生界面'}</span>
            <span class="loom-summary-nums">${turns} 轮 · ${tools} 工具</span>
          </div>
        </section>

        <section class="loom-section">
          <div class="loom-section-label">偏好设置</div>
          <div class="loom-group">
            <div class="loom-row" data-disabled="1">
              <div class="loom-row-meta">
                <span class="loom-row-title">匀速流式吐字</span>
              </div>
              <div class="loom-row-right">
                <span class="loom-state-note">正在适配</span>
                <button type="button" class="loom-switch" role="switch" aria-checked="false" data-on="0" disabled aria-disabled="true" aria-label="匀速流式吐字（正在适配）"></button>
              </div>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">思考链默认展开</span>
                <span class="loom-row-desc">超过 500 字收拢为独立滚动视口</span>
              </div>
              <button type="button" class="loom-switch" role="switch" aria-checked="${cfg.defaultExpanded ? 'true' : 'false'}" data-setting="defaultExpanded" data-on="${cfg.defaultExpanded ? '1' : '0'}" aria-label="思考链默认展开"></button>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">输出正文时自动折叠</span>
                <span class="loom-row-desc">工具与思考结束后收起推理过程</span>
              </div>
              <button type="button" class="loom-switch" role="switch" aria-checked="${cfg.collapseOnReply ? 'true' : 'false'}" data-setting="collapseOnReply" data-on="${cfg.collapseOnReply ? '1' : '0'}" aria-label="输出正文时自动折叠"></button>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">Skill / MCP 徽章</span>
                <span class="loom-row-desc">顶栏快捷定位对应工具调用行</span>
              </div>
              <button type="button" class="loom-switch" role="switch" aria-checked="${cfg.showSpecialBadges ? 'true' : 'false'}" data-setting="showSpecialBadges" data-on="${cfg.showSpecialBadges ? '1' : '0'}" aria-label="Skill 和 MCP 徽章"></button>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">自动检查更新</span>
                <span class="loom-row-desc">定期检测 GitHub 新版本并热更新</span>
              </div>
              <button type="button" class="loom-switch" role="switch" aria-checked="${cfg.autoUpdate ? 'true' : 'false'}" data-setting="autoUpdate" data-on="${cfg.autoUpdate ? '1' : '0'}" aria-label="自动检查更新"></button>
            </div>
          </div>
        </section>

        <section class="loom-section">
          <div class="loom-section-label">快捷操作</div>
          <div class="loom-actions">
            <button type="button" class="loom-action-btn" data-cmd="expand_all">${SVG.expand}<span>全部展开</span></button>
            <button type="button" class="loom-action-btn" data-cmd="collapse_all">${SVG.collapse}<span>全部收起</span></button>
            <button type="button" class="loom-action-btn" data-cmd="toggle_tools_only">${SVG.filter}<span>仅看工具</span></button>
            <button type="button" class="loom-action-btn" data-cmd="sync_now">${SVG.sync}<span>同步视图</span></button>
          </div>
        </section>

        <section class="loom-section">
          <div class="loom-section-label">版本与更新</div>
          <div class="loom-group">
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">AgyLoom v${esc(curVer)}</span>
                <span class="loom-row-desc">${esc(statusDesc)}${checkedTime && upd.message ? ` · ${checkedTime}` : ''}</span>
              </div>
              ${status.text && !(applyDisabled && status.text === applyLabel) ? `<span class="loom-state-note" data-tone="${status.tone}">${esc(status.text)}</span>` : ''}
            </div>
            ${upd.releaseUrl ? `
              <div class="loom-row">
                <span class="loom-row-desc">最新发行 · ${esc(upd.releaseName || upd.latestTag || '')}</span>
                <a class="loom-update-link" href="${esc(upd.releaseUrl)}" target="_blank" rel="noopener noreferrer"><span>查看详情</span>${SVG.arrowUpRight}</a>
              </div>
            ` : ''}
          </div>
          <div class="loom-actions">
            <button type="button" class="loom-action-btn" data-update-cmd="check" ${isWorking ? 'disabled' : ''}>${upd.checking ? '检查中…' : '检测更新'}</button>
            <button type="button" class="loom-action-btn" data-update-cmd="apply" ${upd.hasUpdate ? 'data-primary="1"' : ''} ${applyDisabled ? 'disabled' : ''}>${esc(applyLabel)}</button>
          </div>
        </section>
      </div>
    `;
  }

  function renderInsights() {
    const live = state.live || {};
    const skills = Array.isArray(live.skills) ? live.skills : [];
    const mcps = Array.isArray(live.mcps) ? live.mcps : [];
    const turns = live.chains ?? live.responses ?? 0;
    const tools = live.totalTools ?? 0;
    const curVer = state.update?.currentVersion || state.version || '0.3.5';

    return `
      <div class="loom-view" role="tabpanel" aria-label="洞察">
        <div class="loom-stats-strip">
          <div class="loom-stat-cell">
            <span class="loom-stat-num">${turns}</span>
            <span class="loom-stat-name">轮次</span>
          </div>
          <div class="loom-stat-cell">
            <span class="loom-stat-num">${tools}</span>
            <span class="loom-stat-name">工具</span>
          </div>
          <div class="loom-stat-cell">
            <span class="loom-stat-num">${skills.length}</span>
            <span class="loom-stat-name">Skill</span>
          </div>
          <div class="loom-stat-cell">
            <span class="loom-stat-num">${mcps.length}</span>
            <span class="loom-stat-name">MCP</span>
          </div>
        </div>

        <section class="loom-section">
          <div class="loom-section-label">Skill 调用 (${skills.length})</div>
          <div class="loom-group">
            ${skills.length
              ? `<div class="loom-chips">${skills.map(s => `<span class="loom-chip" data-kind="skill" title="${esc(s)}">${SVG.skill}<span class="loom-chip-label">${esc(formatCompactChip(s))}</span></span>`).join('')}</div>`
              : '<div class="loom-empty">当前对话暂无 Skill 调用</div>'}
          </div>
        </section>

        <section class="loom-section">
          <div class="loom-section-label">MCP 工具 (${mcps.length})</div>
          <div class="loom-group">
            ${mcps.length
              ? `<div class="loom-chips">${mcps.map(m => `<span class="loom-chip" data-kind="mcp" title="${esc(m)}">${SVG.mcp}<span class="loom-chip-label">${esc(m)}</span></span>`).join('')}</div>`
              : '<div class="loom-empty">当前对话暂无 MCP 调用</div>'}
          </div>
        </section>

        <section class="loom-section">
          <div class="loom-section-label">运行状态</div>
          <div class="loom-group">
            <div class="loom-row">
              <span class="loom-row-title">面板版本</span>
              <span class="loom-row-kv">v${esc(curVer)}</span>
            </div>
            <div class="loom-row">
              <span class="loom-row-title">注入引擎</span>
              <span class="loom-row-kv">${live.injected ? `v${esc(live.version || curVer)} · 就绪` : '等待连接'}</span>
            </div>
            <div class="loom-row">
              <span class="loom-row-title">CDP 通道</span>
              <span class="loom-state-note" data-tone="${state.cdpConnected ? 'live' : ''}">
                ${state.cdpConnected ? '<span class="loom-inline-dot"></span>已连接' : '未连接'}
              </span>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  function renderModules() {
    return `
      <div class="loom-view" role="tabpanel" aria-label="模块">
        <section class="loom-section">
          <div class="loom-section-label">已挂载能力</div>
          <div class="loom-group">
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">结构化思考链重绘</span>
                <span class="loom-row-desc">导轨布局、滚动视口、按需 JSON 详情卡</span>
              </div>
              <span class="loom-state-note" data-tone="${state.config.enabled ? 'live' : ''}">${state.config.enabled ? '运行中' : '原生模式'}</span>
            </div>
            <div class="loom-row" data-disabled="1">
              <div class="loom-row-meta">
                <span class="loom-row-title">匀速流式吐字</span>
                <span class="loom-row-desc">当前为原生零缓冲直出</span>
              </div>
              <span class="loom-state-note">正在适配</span>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">版本检测与自动更新</span>
                <span class="loom-row-desc">校验 GitHub Releases SHA-256 并热覆盖</span>
              </div>
              <span class="loom-state-note" data-tone="${state.config.autoUpdate ? 'accent' : ''}">${state.config.autoUpdate ? '自动' : '手动'}</span>
            </div>
            <div class="loom-row">
              <div class="loom-row-meta">
                <span class="loom-row-title">扩展模块槽位</span>
                <span class="loom-row-desc">后续新能力作为独立模块接入此处</span>
              </div>
              <span class="loom-state-note">预留</span>
            </div>
          </div>
        </section>
      </div>
    `;
  }

  let lastRenderedSig = '';

  function render(force = false) {
    const renderSig = JSON.stringify([state.tab, state.busy, state.refreshing, state.version, state.config, state.cdpConnected, state.live, state.update]);
    if (!force && renderSig === lastRenderedSig) return;
    lastRenderedSig = renderSig;

    const activeEl = document.activeElement;
    const focusKey = activeEl?.getAttribute?.('data-tab')
      ? `[data-tab="${activeEl.getAttribute('data-tab')}"]`
      : activeEl?.getAttribute?.('data-mode')
        ? `[data-mode="${activeEl.getAttribute('data-mode')}"]`
        : activeEl?.getAttribute?.('data-setting')
          ? `[data-setting="${activeEl.getAttribute('data-setting')}"]`
          : activeEl?.id === 'btn-refresh'
            ? '#btn-refresh'
            : null;

    const rawTitle = state.live?.title ? state.live.title.replace(/\s*-\s*Antigravity$/, '') : 'Antigravity';
    const enabled = state.config.enabled;
    const curVer = state.update?.currentVersion || state.version || '0.3.5';
    const hasUpdate = Boolean(state.update?.hasUpdate);

    root.innerHTML = `
      <div class="loom-shell">
        <header class="loom-header">
          <div class="loom-brand">
            <span class="loom-logo">${SVG.logo}</span>
            <div class="loom-brand-text">
              <div class="loom-title-row">
                <span class="loom-title">AgyLoom</span>
                <span class="loom-ver" data-update="${hasUpdate ? '1' : '0'}" title="${hasUpdate ? `有新版本 v${esc(state.update.latestVersion)}` : `当前版本 v${esc(curVer)}`}">v${esc(curVer)}</span>
              </div>
              <span class="loom-sub" title="${esc(rawTitle)}">${esc(rawTitle)}</span>
            </div>
          </div>
          <div class="loom-header-right">
            <span class="loom-status" data-on="${enabled ? '1' : '0'}" aria-label="${enabled ? '增强中' : '原生'}">
              <span class="loom-status-dot" aria-hidden="true"></span>
              <span>${enabled ? '增强中' : '原生'}</span>
            </span>
            <button type="button" class="loom-icon-btn" id="btn-refresh" data-spinning="${state.refreshing ? '1' : '0'}" title="刷新状态" aria-label="刷新状态">${SVG.refresh}</button>
          </div>
        </header>

        <nav class="loom-nav" role="tablist" aria-label="面板视图">
          <button type="button" class="loom-nav-btn" role="tab" data-tab="controls" data-active="${state.tab === 'controls' ? '1' : '0'}" aria-selected="${state.tab === 'controls' ? 'true' : 'false'}">控制</button>
          <button type="button" class="loom-nav-btn" role="tab" data-tab="insights" data-active="${state.tab === 'insights' ? '1' : '0'}" aria-selected="${state.tab === 'insights' ? 'true' : 'false'}">洞察</button>
          <button type="button" class="loom-nav-btn" role="tab" data-tab="modules" data-active="${state.tab === 'modules' ? '1' : '0'}" aria-selected="${state.tab === 'modules' ? 'true' : 'false'}">模块</button>
        </nav>

        ${state.tab === 'controls' ? renderControls() : state.tab === 'insights' ? renderInsights() : renderModules()}
      </div>
    `;

    if (focusKey) {
      const nextFocus = root.querySelector(focusKey);
      if (nextFocus && typeof nextFocus.focus === 'function') {
        nextFocus.focus({ preventScroll: true });
      }
    }
  }

  root.addEventListener('click', (ev) => {
    const tabBtn = ev.target.closest('[data-tab]');
    if (tabBtn) {
      state.tab = tabBtn.getAttribute('data-tab');
      render();
      return;
    }

    const modeBtn = ev.target.closest('[data-mode]');
    if (modeBtn) {
      updateConfig({ enabled: modeBtn.getAttribute('data-mode') === 'enhanced' });
      return;
    }

    const toggleBtn = ev.target.closest('[data-setting]');
    if (toggleBtn && !toggleBtn.disabled) {
      const key = toggleBtn.getAttribute('data-setting');
      updateConfig({ [key]: !state.config[key] });
      return;
    }

    const cmdBtn = ev.target.closest('[data-cmd]');
    if (cmdBtn) {
      runAction(cmdBtn.getAttribute('data-cmd'));
      return;
    }

    const updBtn = ev.target.closest('[data-update-cmd]');
    if (updBtn && !updBtn.disabled) {
      runUpdateAction(updBtn.getAttribute('data-update-cmd'));
      return;
    }

    if (ev.target.closest('#btn-refresh')) {
      refresh(true);
    }
  });

  render(true);
  refresh();
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) refresh();
  });
  setInterval(() => {
    if (!document.hidden) refresh();
  }, 5000);
})();
