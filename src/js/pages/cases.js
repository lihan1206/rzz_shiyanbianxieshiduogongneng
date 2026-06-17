import { navigateTo, registerPage } from '../router.js';
import { caseApi } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal, closeModal } from '../components/modal.js';
import { renderPagination } from '../components/pagination.js';

const PAGE_SIZE = 10;
let currentPage = 1;
let statusFilter = '';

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
    <div>
      <div class="page-header">
        <div>
          <h2 class="page-title">案件管理</h2>
        </div>
        <div class="flex items-center gap-md">
          <select class="form-select" id="statusFilter" style="width:140px">
            <option value="">全部状态</option>
            <option value="待取证">待取证</option>
            <option value="取证中">取证中</option>
            <option value="分析中">分析中</option>
            <option value="已完成">已完成</option>
            <option value="进行中">进行中</option>
          </select>
          <button class="form-btn form-btn-primary" id="btnNewCase">新建案件</button>
        </div>
      </div>

      <div class="panel">
        <table class="data-table">
          <thead>
            <tr>
              <th>案件编号</th>
              <th>案件名称</th>
              <th>案件类型</th>
              <th>委托单位</th>
              <th>状态</th>
              <th>创建时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody id="caseTableBody">
            <tr class="empty-row"><td colspan="7"><div class="loading"><div class="spinner"></div></div></td></tr>
          </tbody>
        </table>
        <div id="casePagination"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnNewCase').addEventListener('click', showCreateModal);
  document.getElementById('statusFilter').addEventListener('change', (e) => {
    statusFilter = e.target.value;
    currentPage = 1;
    loadCases();
  });
  loadCases();
}

async function loadCases() {
  const tbody = document.getElementById('caseTableBody');
  if (!tbody) return;

  try {
    const result = await caseApi.getCases(currentPage, PAGE_SIZE, statusFilter);
    if (!result.items || result.items.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7">暂无数据</td></tr>';
      document.getElementById('casePagination').innerHTML = '';
      return;
    }

    tbody.innerHTML = result.items.map(c => `
      <tr>
        <td>${c.case_no}</td>
        <td>${c.case_name}</td>
        <td>${c.case_type}</td>
        <td>${c.client_unit}</td>
        <td>${getStatusBadge(c.status)}</td>
        <td>${formatTime(c.create_time)}</td>
        <td>
          <div class="table-actions">
            <button class="table-action-btn" data-action="view" data-id="${c.id}">详情</button>
            <button class="table-action-btn danger" data-action="delete" data-id="${c.id}" data-name="${c.case_name}">删除</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-action="view"]').forEach(btn => {
      btn.addEventListener('click', () => navigateTo('case-detail', { id: btn.dataset.id }));
    });
    tbody.querySelectorAll('[data-action="delete"]').forEach(btn => {
      btn.addEventListener('click', () => confirmDelete(btn.dataset.id, btn.dataset.name));
    });

    const totalPages = Math.ceil(result.total / PAGE_SIZE);
    renderPagination(document.getElementById('casePagination'), currentPage, totalPages, (page) => {
      currentPage = page;
      loadCases();
    });
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">加载失败</td></tr>';
  }
}

function showCreateModal() {
  const content = `
    <div class="form-group">
      <label class="form-label">案件编号</label>
      <input class="form-input" id="modalCaseNo" placeholder="请输入案件编号" />
    </div>
    <div class="form-group">
      <label class="form-label">案件名称</label>
      <input class="form-input" id="modalCaseName" placeholder="请输入案件名称" />
    </div>
    <div class="form-row">
      <div class="form-group">
        <label class="form-label">案件类型</label>
        <select class="form-select" id="modalCaseType">
          <option value="刑事案件">刑事案件</option>
          <option value="民事案件">民事案件</option>
          <option value="行政案件">行政案件</option>
          <option value="电子数据取证">电子数据取证</option>
          <option value="其他">其他</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label">委托单位</label>
        <input class="form-input" id="modalClientUnit" placeholder="请输入委托单位" />
      </div>
    </div>
    <div class="form-group">
      <label class="form-label">鉴定要求</label>
      <textarea class="form-textarea" id="modalRequirement" placeholder="请输入鉴定要求"></textarea>
    </div>
  `;

  showModal('新建案件', content, async () => {
    const caseNo = document.getElementById('modalCaseNo').value.trim();
    const caseName = document.getElementById('modalCaseName').value.trim();
    const caseType = document.getElementById('modalCaseType').value;
    const clientUnit = document.getElementById('modalClientUnit').value.trim();
    const requirement = document.getElementById('modalRequirement').value.trim();

    if (!caseNo || !caseName) {
      showToast('案件编号和名称不能为空', 'warning');
      return;
    }

    const username = sessionStorage.getItem('username') || 'admin';
    try {
      await caseApi.createCase(caseNo, caseName, caseType, clientUnit, requirement, username);
      showToast('案件创建成功', 'success');
      closeModal();
      loadCases();
    } catch (err) {
      // api.js已处理错误提示
    }
  });
}

function confirmDelete(id, name) {
  showModal('确认删除', `确定要删除案件"${name}"吗？删除后关联证据也将一并删除，此操作不可恢复。`, async () => {
    try {
      await caseApi.deleteCase(id);
      showToast('删除成功', 'success');
      loadCases();
    } catch (err) {
      // api.js已处理错误提示
    }
  });
}

registerPage('cases', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
