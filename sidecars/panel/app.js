(() => {
  const root = document.getElementById('app-root');

  const state = {
    tab: 'controls',
    busy: false,
    version: '0.3.2',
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
      currentVersion: '0.3.2',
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

  async function refresh() {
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
      state.update.message = '正在检查 GitHub Releases...';
    } else {
      state.update.updating = true;
      state.update.message = '正在准备更新...';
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

  function getUpdateStatusTag(upd) {
    if (upd.updating) return { text: '更新中', live: '0', tone: 'warn' };
    if (upd.checking) return { text: '检查中', live: '0', tone: 'warn' };
    if (upd.hasUpdate) return { text: `可更新 v${upd.latestVersion}`, live: '0', tone: 'warn' };
    if (upd.lastResult === 'updated') return { text: '更新完成', live: '1', tone: '' };
    if (upd.lastResult === 'up_to_date') return { text: '已是最新', live: '1', tone: '' };
    if (upd.lastResult === 'error') return { text: '异常', live: '0', tone: 'err' };
    return { text: '未检查', live: '0', tone: '' };
  }

  function renderControls() {
    const cfg = state.config;
    const live = state.live || {};
    const upd = state.update;
    const curVer = upd.currentVersion || state.version || '0.3.2';
    const turns = live.chains ?? 0;
    const tools = live.totalTools ?? 0;
    const tag = getUpdateStatusTag(upd);
    const isWorking = Boolean(upd.checking || upd.updating);
    const checkedTime = formatTime(upd.checkedAt);
    const statusDesc = upd.message || (checkedTime ? `上次检查 ${checkedTime}` : '来源：GitHub Releases (Sennlyn/agy-loom)');
    const applyLabel = upd.updating
      ? '更新中...'
      : (upd.hasUpdate
        ? `更新至 v${upd.latestVersion}`
        : ((upd.lastResult === 'up_to_date' || upd.lastResult === 'updated') ? '已是最新' : '检查并更新'));
    const applyDisabled = isWorking || upd.lastResult === 'up_to_date' || upd.lastResult === 'updated';

    return `
      <div class="loom-section">
        <div class="loom-section-label">界面模式</div>
        <div class="loom-segmented">
          <button type="button" class="loom-seg-btn" data-mode="enhanced" data-selected="${cfg.enabled ? '1' : '0'}">AgyLoom 增强</button>
          <button type="button" class="loom-seg-btn" data-mode="official" data-selected="${!cfg.enabled ? '1' : '0'}">官方原生</button>
        </div>
        <div class="loom-summary-line">
          <span>${cfg.enabled ? '当前显示结构化思考链与工具树' : '已切换为官方原生界面'}</span>
          <span class="loom-summary-nums">${turns} 轮 · ${tools} 工具</span>
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">偏好设置</div>
        <div class="loom-group">
          <div class="loom-row" data-disabled="1">
            <div class="loom-row-meta">
              <span class="loom-row-title">匀速流式吐字</span>
              <span class="loom-row-desc">正在适配</span>
            </div>
            <div class="loom-row-disabled-ctrl">
              <span class="loom-tag" data-tone="muted">正在适配</span>
              <button type="button" class="loom-switch" data-on="0" disabled aria-disabled="true" aria-label="匀速流式吐字（正在适配）"></button>
            </div>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">思考链默认展开</span>
              <span class="loom-row-desc">超过 500 字自动收拢为独立滚轮视口</span>
            </div>
            <button type="button" class="loom-switch" data-setting="defaultExpanded" data-on="${cfg.defaultExpanded ? '1' : '0'}" aria-label="思考链默认展开"></button>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">输出正文时折叠思考链</span>
              <span class="loom-row-desc">思考与工具全部结束后开始输出正文时自动收起</span>
            </div>
            <button type="button" class="loom-switch" data-setting="collapseOnReply" data-on="${cfg.collapseOnReply ? '1' : '0'}" aria-label="输出正文时折叠思考链"></button>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">Skill / MCP 徽章</span>
              <span class="loom-row-desc">顶栏显示快捷图标，点击定位对应工具行</span>
            </div>
            <button type="button" class="loom-switch" data-setting="showSpecialBadges" data-on="${cfg.showSpecialBadges ? '1' : '0'}" aria-label="Skill 和 MCP 徽章"></button>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">自动检查并更新</span>
              <span class="loom-row-desc">启动及定期检测 GitHub 新版本并热更新插件</span>
            </div>
            <button type="button" class="loom-switch" data-setting="autoUpdate" data-on="${cfg.autoUpdate ? '1' : '0'}" aria-label="自动检查并更新"></button>
          </div>
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">快捷操作</div>
        <div class="loom-actions">
          <button type="button" class="loom-action-btn" data-cmd="expand_all">全部展开</button>
          <button type="button" class="loom-action-btn" data-cmd="collapse_all">全部收起</button>
          <button type="button" class="loom-action-btn" data-cmd="toggle_tools_only">仅看工具</button>
          <button type="button" class="loom-action-btn" data-cmd="sync_now">同步视图</button>
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">版本与更新</div>
        <div class="loom-group">
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">当前版本 v${esc(curVer)}</span>
              <span class="loom-row-desc">${esc(statusDesc)}${checkedTime && upd.message ? ` · ${checkedTime}` : ''}</span>
            </div>
            <span class="loom-tag" data-live="${tag.live}" ${tag.tone ? `data-tone="${tag.tone}"` : ''}>${esc(tag.text)}</span>
          </div>
          ${upd.releaseUrl ? `
            <div class="loom-row">
              <span class="loom-row-desc">最新发行：${esc(upd.releaseName || upd.latestTag || '')}</span>
              <a class="loom-update-link" href="${esc(upd.releaseUrl)}" target="_blank" rel="noopener noreferrer">查看详情 ↗</a>
            </div>
          ` : ''}
        </div>
        <div class="loom-actions">
          <button type="button" class="loom-action-btn" data-update-cmd="check" ${isWorking ? 'disabled' : ''}>${upd.checking ? '检查中...' : '检测更新'}</button>
          <button type="button" class="loom-action-btn" data-update-cmd="apply" ${upd.hasUpdate ? 'data-primary="1"' : ''} ${applyDisabled ? 'disabled' : ''}>${esc(applyLabel)}</button>
        </div>
      </div>
    `;
  }

  function renderInsights() {
    const live = state.live || {};
    const skills = Array.isArray(live.skills) ? live.skills : [];
    const mcps = Array.isArray(live.mcps) ? live.mcps : [];
    const turns = live.chains ?? live.responses ?? 0;
    const tools = live.totalTools ?? 0;
    const curVer = state.update?.currentVersion || state.version || '0.3.2';

    return `
      <div class="loom-stats-strip">
        <div class="loom-stat-cell">
          <span class="loom-stat-num">${turns}</span>
          <span class="loom-stat-name">响应轮次</span>
        </div>
        <div class="loom-stat-cell">
          <span class="loom-stat-num">${tools}</span>
          <span class="loom-stat-name">工具调用</span>
        </div>
        <div class="loom-stat-cell">
          <span class="loom-stat-num" data-tone="skill">${skills.length}</span>
          <span class="loom-stat-name">Skill</span>
        </div>
        <div class="loom-stat-cell">
          <span class="loom-stat-num" data-tone="mcp">${mcps.length}</span>
          <span class="loom-stat-name">MCP</span>
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">Skill 调用 (${skills.length})</div>
        <div class="loom-group">
          ${skills.length
            ? `<div class="loom-chips">${skills.map(s => `<span class="loom-chip" data-kind="skill">✦ ${esc(s)}</span>`).join('')}</div>`
            : '<div class="loom-empty">当前对话暂无 Skill 调用</div>'}
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">MCP 工具 (${mcps.length})</div>
        <div class="loom-group">
          ${mcps.length
            ? `<div class="loom-chips">${mcps.map(m => `<span class="loom-chip" data-kind="mcp">⚡ ${esc(m)}</span>`).join('')}</div>`
            : '<div class="loom-empty">当前对话暂无 MCP 调用</div>'}
        </div>
      </div>

      <div class="loom-section">
        <div class="loom-section-label">运行状态</div>
        <div class="loom-group">
          <div class="loom-row">
            <span class="loom-row-title">面板版本</span>
            <span class="loom-row-desc">v${esc(curVer)}</span>
          </div>
          <div class="loom-row">
            <span class="loom-row-title">注入引擎</span>
            <span class="loom-row-desc">${live.injected ? `已就绪 · v${esc(live.version || curVer)}` : '等待连接'}</span>
          </div>
          <div class="loom-row">
            <span class="loom-row-title">CDP 通道</span>
            <span class="loom-row-desc">${state.cdpConnected ? '已连接' : '未连接'}</span>
          </div>
        </div>
      </div>
    `;
  }

  function renderModules() {
    return `
      <div class="loom-section">
        <div class="loom-section-label">已挂载能力</div>
        <div class="loom-group">
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">结构化思考链重绘</span>
              <span class="loom-row-desc">多级竖线导轨、长思考滚轮视口、工具详情卡</span>
            </div>
            <span class="loom-tag" data-live="${state.config.enabled ? '1' : '0'}">${state.config.enabled ? '运行中' : '原生模式'}</span>
          </div>
          <div class="loom-row" data-disabled="1">
            <div class="loom-row-meta">
              <span class="loom-row-title">匀速流式吐字</span>
              <span class="loom-row-desc">已切换为原生零缓冲直出，流式动效正在适配</span>
            </div>
            <span class="loom-tag" data-tone="muted">正在适配</span>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">版本检测与自动更新</span>
              <span class="loom-row-desc">校验 GitHub Releases SHA-256 并热覆盖插件文件</span>
            </div>
            <span class="loom-tag" data-live="${state.config.autoUpdate ? '1' : '0'}">${state.config.autoUpdate ? '自动' : '手动'}</span>
          </div>
          <div class="loom-row">
            <div class="loom-row-meta">
              <span class="loom-row-title">可扩展功能槽位</span>
              <span class="loom-row-desc">后续新能力将作为独立模块卡片接入此处</span>
            </div>
            <span class="loom-tag">预留</span>
          </div>
        </div>
      </div>
    `;
  }

  let lastRenderedSig = '';

  function render(force = false) {
    const renderSig = JSON.stringify([state.tab, state.busy, state.version, state.config, state.cdpConnected, state.live, state.update]);
    if (!force && renderSig === lastRenderedSig) return;
    lastRenderedSig = renderSig;
    const rawTitle = state.live?.title ? state.live.title.replace(/\s*-\s*Antigravity$/, '') : 'Antigravity';
    const enabled = state.config.enabled;
    const curVer = state.update?.currentVersion || state.version || '0.3.2';
    const hasUpdate = Boolean(state.update?.hasUpdate);

    root.innerHTML = `
      <div class="loom-shell">
        <div class="loom-header">
          <div class="loom-brand">
            <span class="loom-logo" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M5 7h14M5 12h14M5 17h14" opacity="0.5"/>
                <path d="M9 4v16M15 4v16"/>
              </svg>
            </span>
            <div class="loom-brand-text">
              <div class="loom-title-row">
                <span class="loom-title">AgyLoom</span>
                <span class="loom-ver-badge" data-update="${hasUpdate ? '1' : '0'}" title="${hasUpdate ? `有新版本 v${esc(state.update.latestVersion)}` : `当前版本 v${esc(curVer)}`}">v${esc(curVer)}</span>
              </div>
              <span class="loom-sub" title="${esc(rawTitle)}">${esc(rawTitle)}</span>
            </div>
          </div>
          <div class="loom-header-right">
            <span class="loom-pill" data-on="${enabled ? '1' : '0'}">
              <span class="loom-pill-dot"></span>
              <span>${enabled ? '增强中' : '原生'}</span>
            </span>
            <button type="button" class="loom-icon-btn" id="btn-refresh" title="刷新状态">↻</button>
          </div>
        </div>

        <nav class="loom-nav">
          <button type="button" class="loom-nav-btn" data-tab="controls" data-active="${state.tab === 'controls' ? '1' : '0'}">控制</button>
          <button type="button" class="loom-nav-btn" data-tab="insights" data-active="${state.tab === 'insights' ? '1' : '0'}">洞察</button>
          <button type="button" class="loom-nav-btn" data-tab="modules" data-active="${state.tab === 'modules' ? '1' : '0'}">模块</button>
        </nav>

        ${state.tab === 'controls' ? renderControls() : state.tab === 'insights' ? renderInsights() : renderModules()}
      </div>
    `;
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
    if (updBtn) {
      runUpdateAction(updBtn.getAttribute('data-update-cmd'));
      return;
    }

    if (ev.target.closest('#btn-refresh')) {
      refresh();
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
