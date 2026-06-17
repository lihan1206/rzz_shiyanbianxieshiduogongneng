import { navigateTo, registerPage, getCurrentParams } from '../router.js';
import { caseApi, evidence } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal, closeModal } from '../components/modal.js';
import { renderPagination } from '../components/pagination.js';

const PAGE_SIZE = 10;
let evidencePage = 1;
let currentCaseId = null;

function formatTime(str) {
  if (!str) return '--';
  return str.replace('T', ' ').substring(0, 19);
}

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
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

export function render(params) {
  currentCaseId = params?.id || '';
  return `
    <div>
      <div class="page-header">
        <div>
          <h2 class="page-title">案件详情</h2>
        </div>
        <button class="form-btn form-btn-secondary" id="btnBackCases">返回列表</button>
      </div>

      <div class="panel" id="caseInfoPanel">
        <div class="loading"><div class="spinner"></div></div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md)">
        <div class="flex justify-between items-center mb-md">
          <div class="panel-title" style="margin-bottom:0">证据列表</div>
          <button class="form-btn form-btn-primary" id="btnUploadEvidence">上传证据</button>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>文件名</th>
              <th>类型</th>
              <th>分类</th>
              <th>大小</th>
              <th>标记</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody id="evidenceTableBody">
            <tr class="empty-row"><td colspan="6"><div class="loading"><div class="spinner"></div></div></td></tr>
          </tbody>
        </table>
        <div id="evidencePagination"></div>
      </div>
    </div>
  `;
}

export function bindEvents(params) {
  currentCaseId = params?.id || currentCaseId;
  document.getElementById('btnBackCases').addEventListener('click', () => navigateTo('cases'));
  document.getElementById('btnUploadEvidence').addEventListener('click', showUploadModal);
  loadCaseInfo();
  loadEvidence();
}

async function loadCaseInfo() {
  const panel = document.getElementById('caseInfoPanel');
  if (!panel || !currentCaseId) return;

  try {
    const c = await caseApi.getCaseById(currentCaseId);
    panel.innerHTML = `
      <div class="flex justify-between items-start mb-md">
        <div>
          <h3 style="color:var(--text-primary);font-size:var(--font-lg)">${c.case_name}</h3>
          <div class="text-sm text-muted mt-sm">编号: ${c.case_no}</div>
        </div>
        <div class="flex items-center gap-sm">
          ${getStatusBadge(c.status)}
          <select class="form-select" id="statusSwitcher" style="width:120px;font-size:var(--font-xs)">
            <option value="">切换状态</option>
            <option value="待取证">待取证</option>
            <option value="取证中">取证中</option>
            <option value="分析中">分析中</option>
            <option value="已完成">已完成</option>
          </select>
        </div>
      </div>
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:var(--spacing-md)">
        <div><span class="text-muted text-sm">案件类型:</span> <span class="text-primary">${c.case_type}</span></div>
        <div><span class="text-muted text-sm">委托单位:</span> <span class="text-primary">${c.client_unit}</span></div>
        <div><span class="text-muted text-sm">鉴定要求:</span> <span class="text-primary">${c.requirement || '--'}</span></div>
        <div><span class="text-muted text-sm">操作人:</span> <span class="text-primary">${c.operator}</span></div>
        <div><span class="text-muted text-sm">创建时间:</span> <span class="text-primary">${formatTime(c.create_time)}</span></div>
        <div><span class="text-muted text-sm">更新时间:</span> <span class="text-primary">${formatTime(c.update_time)}</span></div>
      </div>
    `;

    document.getElementById('statusSwitcher').addEventListener('change', async (e) => {
      const newStatus = e.target.value;
      if (!newStatus) return;
      try {
        await caseApi.updateCaseStatus(currentCaseId, newStatus);
        showToast('状态已更新', 'success');
        loadCaseInfo();
      } catch (err) {
        // api.js已处理
      }
    });
  } catch (err) {
    panel.innerHTML = '<div class="empty-state"><div class="empty-state-text">加载案件信息失败</div></div>';
  }
}

async function loadEvidence() {
  const tbody = document.getElementById('evidenceTableBody');
  if (!tbody || !currentCaseId) return;

  try {
    const result = await evidence.getEvidences(currentCaseId, evidencePage, PAGE_SIZE);
    if (!result.items || result.items.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="6">暂无证据</td></tr>';
      document.getElementById('evidencePagination').innerHTML = '';
      return;
    }

    tbody.innerHTML = result.items.map(ev => `
      <tr>
        <td>${ev.file_name}</td>
        <td><span class="tag">${ev.file_type}</span></td>
        <td>${ev.category || '--'}</td>
        <td>${formatSize(ev.file_size)}</td>
        <td>${ev.is_marked ? '<span class="badge badge-warning">已标记</span>' : '--'}</td>
        <td>
          <div class="table-actions">
            <button class="table-action-btn" data-action="mark" data-id="${ev.id}" data-marked="${ev.is_marked}">${ev.is_marked ? '取消标记' : '标记'}</button>
            <button class="table-action-btn danger" data-action="delete-ev" data-id="${ev.id}" data-name="${ev.file_name}">删除</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-action="mark"]').forEach(btn => {
      btn.addEventListener('click', () => toggleMark(btn.dataset.id, btn.dataset.marked === 'true'));
    });
    tbody.querySelectorAll('[data-action="delete-ev"]').forEach(btn => {
      btn.addEventListener('click', () => confirmDeleteEvidence(btn.dataset.id, btn.dataset.name));
    });

    const totalPages = Math.ceil(result.total / PAGE_SIZE);
    renderPagination(document.getElementById('evidencePagination'), evidencePage, totalPages, (page) => {
      evidencePage = page;
      loadEvidence();
    });
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="6">加载失败</td></tr>';
  }
}

async function toggleMark(id, currentMarked) {
  try {
    await evidence.markEvidence(id, !currentMarked, '');
    showToast(currentMarked ? '已取消标记' : '已标记', 'success');
    loadEvidence();
  } catch (err) {
    // api.js已处理
  }
}

function confirmDeleteEvidence(id, name) {
  showModal('确认删除', `确定要删除证据"${name}"吗？此操作不可恢复。`, async () => {
    try {
      await evidence.deleteEvidence(id);
      showToast('删除成功', 'success');
      loadEvidence();
    } catch (err) {
      // api.js已处理
    }
  });
}

function showUploadModal() {
  const content = `
    <div class="form-group">
      <label class="form-label">选择文件</label>
      <input type="file" class="form-input" id="uploadFileInput" style="padding:8px" />
    </div>
  `;

  showModal('上传证据', content, async () => {
    const fileInput = document.getElementById('uploadFileInput');
    if (!fileInput.files || fileInput.files.length === 0) {
      showToast('请选择文件', 'warning');
      return;
    }

    const file = fileInput.files[0];
    // Tauri环境下file.path可获取真实路径
    const filePath = file.path || file.name;

    try {
      await evidence.uploadEvidence(currentCaseId, file.name, filePath, file.size);
      showToast('上传成功', 'success');
      closeModal();
      loadEvidence();
    } catch (err) {
      // api.js已处理
    }
  });
}

registerPage('case-detail', (container, params) => {
  const html = render(params);
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents(params);
  return page;
});
