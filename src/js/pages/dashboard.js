import { navigateTo, registerPage } from '../router.js';
import { caseApi, system } from '../api.js';
import { showToast } from '../components/toast.js';

function formatTime(str) {
  if (!str) return '--';
  return str.replace('T', ' ').substring(0, 19);
}

function getStatusBadge(status) {
  const map = {
    '待取证': 'badge-info',
    '取证中': 'badge-warning',
    '分析中': 'badge-warning',
    '已完成': 'badge-success',
    '进行中': 'badge-warning',
  };
  return `<span class="badge ${map[status] || 'badge-info'}">${status}</span>`;
}

export function render() {
  return `
    <div class="dashboard">
      <div class="stat-cards">
        <div class="stat-card cyan">
          <div class="stat-card-value" id="statCaseCount">--</div>
          <div class="stat-card-label">案件总数</div>
        </div>
        <div class="stat-card green">
          <div class="stat-card-value" id="statEvidenceCount">--</div>
          <div class="stat-card-label">证据总数</div>
        </div>
        <div class="stat-card orange">
          <div class="stat-card-value" id="statMonthCases">--</div>
          <div class="stat-card-label">本月新增案件</div>
        </div>
        <div class="stat-card red">
          <div class="stat-card-value" id="statPendingCases">--</div>
          <div class="stat-card-label">待处理案件</div>
        </div>
      </div>

      <div class="recent-section">
        <div class="recent-panel">
          <div class="recent-panel-title">最近案件</div>
          <div id="recentCases">
            <div class="loading"><div class="spinner"></div></div>
          </div>
        </div>
        <div class="recent-panel">
          <div class="recent-panel-title">快捷操作</div>
          <div class="quick-actions" id="quickActions">
            <button class="quick-action-btn" data-action="new-case">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              新建案件
            </button>
            <button class="quick-action-btn" data-action="upload-evidence">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/></svg>
              上传证据
            </button>
            <button class="quick-action-btn" data-action="search">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              关键字检索
            </button>
            <button class="quick-action-btn" data-action="report">
              <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
              生成报告
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  loadStats();
  loadRecentCases();
  bindQuickActions();
}

async function loadStats() {
  try {
    const [sysInfo, storageInfo] = await Promise.all([
      system.getSystemInfo(),
      system.getStorageInfo()
    ]);

    document.getElementById('statCaseCount').textContent = storageInfo.case_count || 0;
    document.getElementById('statEvidenceCount').textContent = storageInfo.evidence_count || 0;

    // 本月新增和待处理需要从案件列表推算
    const allCases = await caseApi.getCases(1, 999, '');
    const now = new Date();
    const monthStart = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthCases = allCases.items.filter(c => c.create_time && c.create_time.startsWith(monthStart)).length;
    const pendingCases = allCases.items.filter(c => c.status !== '已完成').length;

    document.getElementById('statMonthCases').textContent = monthCases;
    document.getElementById('statPendingCases').textContent = pendingCases;
  } catch (err) {
    // 统计数据加载失败不阻塞页面
  }
}

async function loadRecentCases() {
  const container = document.getElementById('recentCases');
  if (!container) return;

  try {
    const result = await caseApi.getCases(1, 5, '');
    if (!result.items || result.items.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-text">暂无案件</div></div>';
      return;
    }

    container.innerHTML = result.items.map(c => `
      <div class="recent-item" style="cursor:pointer" data-case-id="${c.id}">
        <div>
          <span class="recent-item-name">${c.case_name}</span>
          ${getStatusBadge(c.status)}
        </div>
        <span class="recent-item-time">${formatTime(c.create_time)}</span>
      </div>
    `).join('');

    container.querySelectorAll('[data-case-id]').forEach(el => {
      el.addEventListener('click', () => {
        navigateTo('case-detail', { id: el.dataset.caseId });
      });
    });
  } catch (err) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-text">加载失败</div></div>';
  }
}

function bindQuickActions() {
  const actions = document.getElementById('quickActions');
  if (!actions) return;

  actions.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', () => {
      const action = btn.dataset.action;
      if (action === 'new-case') navigateTo('cases');
      else if (action === 'upload-evidence') navigateTo('evidence');
      else if (action === 'search') navigateTo('search');
      else if (action === 'report') navigateTo('report');
    });
  });
}

registerPage('dashboard', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
