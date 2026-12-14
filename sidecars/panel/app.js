(() => {
  const root = document.getElementById('app-root');

  const state = {
    tab: 'controls',
    loading: true,
    busy: false,
    config: {
      enabled: true,
      smoothStream: true,
      defaultExpanded: true,
      showSpecialBadges: true
    },
    cdpConnected: false,
    live: null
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
      if (data?.config) state.config = data.config;
      state.cdpConnected = Boolean(data?.cdpConnected);
      state.live = data?.live || null;
    } catch (_) {
      state.cdpConnected = false;
    } finally {
      state.loading = false;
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
      if (data?.config) state.config = data.config;
      if (data?.live) state.live = data.live;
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

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderControlsTab() {
    const cfg = state.config;
    const live = state.live || {};
    const turns = live.chains ?? live.responses ?? 0;
    const tools = live.totalTools ?? 0;
    const skills = live.skills ? live.skills.length : 0;
    const mcps = live.mcps ? live.mcps.length : 0;

    return `
      <div class="card">
        <div class="card-title-row">
          <div>
            <div class="card-title">思考链渲染模式</div>
            <div class="card-sub">一键在 AgyLoom 增强视图与 Antigravity 原生视图间切换</div>
          </div>
        </div>
        <div class="mode-switch-group">
          <button type="button" class="mode-choice" data-action="set-mode" data-val="enhanced" data-selected="${cfg.enabled ? '1' : '0'}">
            <span class="mode-choice-name">AgyLoom 增强</span>
            <span class="mode-choice-desc">树形结构 · 图标徽章 · 匀速流式</span>
          </button>
          <button type="button" class="mode-choice" data-action="set-mode" data-val="official" data-selected="${!cfg.enabled ? '1' : '0'}">
            <span class="mode-choice-name">官方原生模式</span>
            <span class="mode-choice-desc">完全复原官方折叠与原生布局</span>
          </button>
        </div>
      </div>

      <div class="metrics-grid">
        <div class="metric-box">
          <span class="metric-label">接管响应轮次</span>
          <span class="metric-val" data-tone="green">${turns}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">累计工具调用</span>
          <span class="metric-val">${tools}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">Skill 命中</span>
          <span class="metric-val" data-tone="skill">${skills}</span>
        </div>
        <div class="metric-box">
          <span class="metric-label">MCP 命中</span>
          <span class="metric-val" data-tone="mcp">${mcps}</span>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <div class="card-title">交互与展示选项</div>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">匀速流式吐字与平滑滚动</span>
            <span class="setting-desc">按固定速率平滑展示推理文本与回复内容</span>
          </div>
          <button type="button" class="toggle-switch" data-setting="smoothStream" data-on="${cfg.smoothStream ? '1' : '0'}" aria-label="匀速流式输出"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">思考链默认展开</span>
            <span class="setting-desc">完成后保持展开状态，避免页面反复跳动</span>
          </div>
          <button type="button" class="toggle-switch" data-setting="defaultExpanded" data-on="${cfg.defaultExpanded ? '1' : '0'}" aria-label="思考链默认展开"></button>
        </div>

        <div class="setting-row">
          <div class="setting-info">
            <span class="setting-name">顶部 Skill / MCP 彩色图标</span>
            <span class="setting-desc">在思考链标题栏展示 Skill 与 MCP 快捷跳转图标</span>
          </div>
          <button type="button" class="toggle-switch" data-setting="showSpecialBadges" data-on="${cfg.showSpecialBadges ? '1' : '0'}" aria-label="Skill 和 MCP 图标"></button>
        </div>
      </div>

      <div class="card">
        <div class="card-title-row">
          <div class="card-title">快捷操作</div>
        </div>
        <div class="actions-row">
          <button type="button" class="action-btn" data-cmd="expand_all">全部展开思考链</button>
          <button type="button" class="action-btn" data-cmd="collapse_all">全部收起思考链</button>
          <button type="button" class="action-btn" data-cmd="toggle_tools_only">切换仅看工具</button>
          <button type="button" class="action-btn" data-cmd="sync_now">立即同步视图</button>
        </div>
      </div>
    `;
  }

  function renderInsightsTab() {
    const live = state.live || {};
    const skills = Array.isArray(live.skills) ? live.skills : [];
    const mcps = Array.isArray(live.mcps) ? live.mcps : [];

    return `
      <div class="card">
        <div class="card-title-row">
          <div class="card-title">本对话 Skill 调用</div>
          <span class="card-sub">${skills.length} 项</span>
        </div>
        ${skills.length
          ? `<div class="pill-list">${skills.map(s => `<span class="insight-pill" data-kind="skill">✦ ${escapeHtml(s)}</span>`).join('')}</div>`
          : '<div class="empty-hint">当前可见响应中暂无 Skill 调用。</div>'}
      </div>

      <div class="card">
        <div class="card-title-row">
          <div class="card-title">本对话 MCP 工具调用</div>
          <span class="card-sub">${mcps.length} 项</span>
        </div>
        ${mcps.length
          ? `<div class="pill-list">${mcps.map(m => `<span class="insight-pill" data-kind="mcp">⚡ ${escapeHtml(m)}</span>`).join('')}</div>`
          : '<div class="empty-hint">当前可见响应中暂无 MCP 调用。</div>'}
      </div>

      <div class="card">
        <div class="card-title-row">
          <div class="card-title">运行时诊断</div>
        </div>
        <div class="setting-row">
          <span class="setting-name">主窗口注入状态</span>
          <span class="card-sub">${live.injected ? `已就绪 (${escapeHtml(live.version || 'v3')})` : '未检测到注入'}</span>
        </div>
        <div class="setting-row">
          <span class="setting-name">CDP 调试通道</span>
          <span class="card-sub">${state.cdpConnected ? '已连接' : '未连接'}</span>
        </div>
      </div>
    `;
  }

  function renderModulesTab() {
    return `
      <div class="card">
        <div class="card-title-row">
          <div>
            <div class="card-title">插件功能模块目录</div>
            <div class="card-sub">后续新功能会以独立模块卡片形式上架到这里</div>
          </div>
        </div>

        <div class="module-item">
          <div class="setting-info">
            <span class="setting-name">AgyLoom 思考链重绘引擎</span>
            <span class="setting-desc">父子阶段归纳、工具高对比卡片、匀速流式输出</span>
          </div>
          <span class="module-tag" data-live="1">${state.config.enabled ? '运行中' : '已切换原生'}</span>
        </div>

        <div class="module-item">
          <div class="setting-info">
            <span class="setting-name">右侧边栏控制中心</span>
            <span class="setting-desc">样式切换、行为开关与 Skill/MCP 实时洞察</span>
          </div>
          <span class="module-tag" data-live="1">已挂载</span>
        </div>

        <div class="module-item">
          <div class="setting-info">
            <span class="setting-name">更多可扩展增强模块</span>
            <span class="setting-desc">预留槽位：思考链导出、自定义规则、快捷键面板等</span>
          </div>
          <span class="module-tag">待扩展</span>
        </div>
      </div>
    `;
  }

  function render() {
    const liveTitle = state.live?.title ? state.live.title.replace(/\s*-\s*Antigravity$/, '') : 'Antigravity 工作区';
    const active = state.config.enabled;

    root.innerHTML = `
      <div class="panel-shell">
        <div class="top-bar">
          <div class="top-bar-title-wrap">
            <div class="top-bar-title">AgyLoom</div>
            <div class="top-bar-sub" title="${escapeHtml(liveTitle)}">${escapeHtml(liveTitle)}</div>
          </div>
          <div class="top-bar-actions">
            <span class="status-badge" data-active="${active ? '1' : '0'}">
              <span class="status-dot"></span>
              <span>${active ? 'AgyLoom 生效中' : '官方原生'}</span>
            </span>
            <button type="button" class="icon-btn" id="btn-refresh" title="刷新状态">↻</button>
          </div>
        </div>

        <div class="tabs-row">
          <button type="button" class="tab-btn" data-tab="controls" data-selected="${state.tab === 'controls' ? '1' : '0'}">控制中心</button>
          <button type="button" class="tab-btn" data-tab="insights" data-selected="${state.tab === 'insights' ? '1' : '0'}">本轮洞察</button>
          <button type="button" class="tab-btn" data-tab="modules" data-selected="${state.tab === 'modules' ? '1' : '0'}">扩展功能</button>
        </div>

        ${state.tab === 'controls' ? renderControlsTab() : state.tab === 'insights' ? renderInsightsTab() : renderModulesTab()}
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

    const modeBtn = ev.target.closest('[data-action="set-mode"]');
    if (modeBtn) {
      const nextEnabled = modeBtn.getAttribute('data-val') === 'enhanced';
      updateConfig({ enabled: nextEnabled });
      return;
    }

    const toggleBtn = ev.target.closest('[data-setting]');
    if (toggleBtn) {
      const key = toggleBtn.getAttribute('data-setting');
      updateConfig({ [key]: !state.config[key] });
      return;
    }

    const cmdBtn = ev.target.closest('[data-cmd]');
    if (cmdBtn) {
      runAction(cmdBtn.getAttribute('data-cmd'));
      return;
    }

    if (ev.target.closest('#btn-refresh')) {
      refresh();
    }
  });

  render();
  refresh();
  setInterval(refresh, 2500);
})();
