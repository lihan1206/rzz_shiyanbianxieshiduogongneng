import { navigateTo, registerPage } from '../router.js';
import { caseApi, evidence as evidenceApi, timeline as timelineApi } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal } from '../components/modal.js';

let currentCaseId = '';
let currentCategory = '';
let categoryData = {};

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
}

const categoryIcons = {
  '文档': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
  '图片': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>',
  '视频': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><polygon points="10 9 15 12 10 15"/></svg>',
  '音频': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  '压缩包': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 8v13H3V8"/><path d="M1 3h22v5H1z"/><path d="M10 12h4"/></svg>',
  '可执行文件': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="2"/><rect x="9" y="9" width="6" height="6"/><line x1="9" y1="2" x2="9" y2="4"/><line x1="15" y1="2" x2="15" y2="4"/><line x1="9" y1="20" x2="9" y2="22"/><line x1="15" y1="20" x2="15" y2="22"/><line x1="20" y1="9" x2="22" y2="9"/><line x1="20" y1="15" x2="22" y2="15"/><line x1="2" y1="9" x2="4" y2="9"/><line x1="2" y1="15" x2="4" y2="15"/></svg>',
  '数据库': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/></svg>',
  '代码': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  '其他': '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><polyline points="13 2 13 9 20 9"/></svg>'
};

const allCategories = ['文档', '图片', '视频', '音频', '压缩包', '可执行文件', '数据库', '代码', '其他'];

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">文件分类</h2>
        <div class="flex items-center gap-md">
          <select class="form-select" id="classifyCaseSelect" style="width:200px">
            <option value="">选择案件</option>
          </select>
          <button class="form-btn form-btn-secondary" id="btnDetectAnomaly">异常文件检测</button>
        </div>
      </div>

      <div class="category-grid" id="categoryGrid">
        ${allCategories.map(cat => `
          <div class="category-card" data-category="${cat}">
            <div class="category-icon">${categoryIcons[cat] || categoryIcons['其他']}</div>
            <div class="category-name">${cat}</div>
            <div class="category-count" id="catCount_${cat}">0 个文件</div>
          </div>
        `).join('')}
      </div>

      <div class="panel" style="margin-top:var(--spacing-lg)" id="categoryDetailPanel" style="display:none">
        <div class="panel-title" id="categoryDetailTitle">分类详情</div>
        <table class="data-table">
          <thead>
            <tr>
              <th>文件名</th>
              <th>文件类型</th>
              <th>大小</th>
              <th>MIME类型</th>
            </tr>
          </thead>
          <tbody id="categoryDetailBody">
            <tr class="empty-row"><td colspan="4">选择分类查看文件列表</td></tr>
          </tbody>
        </table>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md);display:none" id="anomalyPanel">
        <div class="panel-title">异常文件</div>
        <table class="data-table">
          <thead>
            <tr>
              <th>文件名</th>
              <th>异常类型</th>
              <th>详情</th>
            </tr>
          </thead>
          <tbody id="anomalyTableBody">
          </tbody>
        </table>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('classifyCaseSelect').addEventListener('change', (e) => {
    currentCaseId = e.target.value;
    currentCategory = '';
    loadCategoryStats();
  });

  document.querySelectorAll('.category-card').forEach(card => {
    card.addEventListener('click', () => {
      currentCategory = card.dataset.category;
      document.querySelectorAll('.category-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
      loadCategoryDetail();
    });
  });

  document.getElementById('btnDetectAnomaly').addEventListener('click', detectAnomaly);

  loadCaseOptions();
}

async function loadCaseOptions() {
  const select = document.getElementById('classifyCaseSelect');
  if (!select) return;
  try {
    const result = await caseApi.getCases(1, 200, '');
    if (result.items) {
      result.items.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c.id;
        opt.textContent = c.case_name;
        select.appendChild(opt);
      });
    }
  } catch (err) {}
}

async function loadCategoryStats() {
  if (!currentCaseId) {
    allCategories.forEach(cat => {
      const el = document.getElementById('catCount_' + cat);
      if (el) el.textContent = '0 个文件';
    });
    return;
  }

  try {
    // 取全量证据做分类统计
    const result = await evidenceApi.getEvidences(currentCaseId, 1, 9999);
    categoryData = {};

    allCategories.forEach(cat => { categoryData[cat] = []; });
    if (result.items) {
      result.items.forEach(ev => {
        const cat = ev.category || '其他';
        if (!categoryData[cat]) categoryData[cat] = [];
        categoryData[cat].push(ev);
      });
    }

    allCategories.forEach(cat => {
      const el = document.getElementById('catCount_' + cat);
      if (el) el.textContent = (categoryData[cat] ? categoryData[cat].length : 0) + ' 个文件';
    });

    // 如果已选分类则刷新详情
    if (currentCategory) loadCategoryDetail();
  } catch (err) {
    showToast('加载分类统计失败', 'error');
  }
}

function loadCategoryDetail() {
  const tbody = document.getElementById('categoryDetailBody');
  const titleEl = document.getElementById('categoryDetailTitle');
  if (!tbody) return;

  titleEl.textContent = currentCategory + ' - 文件列表';
  const items = categoryData[currentCategory] || [];

  if (items.length === 0) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="4">暂无数据</td></tr>';
    return;
  }

  tbody.innerHTML = items.map(ev => `
    <tr>
      <td>${ev.file_name}</td>
      <td><span class="tag">${ev.file_type}</span></td>
      <td>${formatSize(ev.file_size)}</td>
      <td class="text-sm text-muted">${ev.mime_type || '--'}</td>
    </tr>
  `).join('');
}

async function detectAnomaly() {
  if (!currentCaseId) {
    showToast('请先选择案件', 'warning');
    return;
  }

  const panel = document.getElementById('anomalyPanel');
  const tbody = document.getElementById('anomalyTableBody');
  panel.style.display = 'block';
  tbody.innerHTML = '<tr class="empty-row"><td colspan="3"><div class="loading"><div class="spinner"></div></div></td></tr>';

  try {
    const anomalies = await timelineApi.detectAnomaly(currentCaseId);
    if (!anomalies || anomalies.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="3">未检测到异常文件</td></tr>';
      return;
    }

    tbody.innerHTML = anomalies.map(a => `
      <tr>
        <td>${a.file_name}</td>
        <td><span class="badge badge-danger">${a.anomaly_type}</span></td>
        <td class="text-sm text-secondary">${a.detail}</td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="3">检测失败</td></tr>';
  }
}

registerPage('classify', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
