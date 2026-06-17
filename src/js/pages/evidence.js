import { navigateTo, registerPage } from '../router.js';
import { caseApi, evidence as evidenceApi } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal, closeModal } from '../components/modal.js';
import { renderPagination } from '../components/pagination.js';

const PAGE_SIZE = 10;
let currentPage = 1;
let currentCaseId = '';

function formatSize(bytes) {
  if (!bytes || bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return (bytes / Math.pow(1024, i)).toFixed(i > 0 ? 1 : 0) + ' ' + units[i];
}

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">证据管理</h2>
        <div class="flex items-center gap-md">
          <select class="form-select" id="evidenceCaseFilter" style="width:200px">
            <option value="">全部案件</option>
          </select>
          <button class="form-btn form-btn-primary" id="btnUploadEvidence">上传证据</button>
        </div>
      </div>

      <div class="panel">
        <table class="data-table">
          <thead>
            <tr>
              <th>文件名</th>
              <th>文件类型</th>
              <th>分类</th>
              <th>大小</th>
              <th>MD5</th>
              <th>标记</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody id="evidenceTableBody">
            <tr class="empty-row"><td colspan="7"><div class="loading"><div class="spinner"></div></div></td></tr>
          </tbody>
        </table>
        <div id="evidencePagination"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnUploadEvidence').addEventListener('click', showUploadModal);
  document.getElementById('evidenceCaseFilter').addEventListener('change', (e) => {
    currentCaseId = e.target.value;
    currentPage = 1;
    loadEvidence();
  });
  loadCaseOptions();
  loadEvidence();
}

async function loadCaseOptions() {
  const select = document.getElementById('evidenceCaseFilter');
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
  } catch (err) {
    // 选项加载失败不阻塞
  }
}

async function loadEvidence() {
  const tbody = document.getElementById('evidenceTableBody');
  if (!tbody) return;

  if (!currentCaseId) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">请选择案件查看证据</td></tr>';
    document.getElementById('evidencePagination').innerHTML = '';
    return;
  }

  try {
    const result = await evidenceApi.getEvidences(currentCaseId, currentPage, PAGE_SIZE);
    if (!result.items || result.items.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="7">暂无数据</td></tr>';
      document.getElementById('evidencePagination').innerHTML = '';
      return;
    }

    tbody.innerHTML = result.items.map(ev => `
      <tr>
        <td>${ev.file_name}</td>
        <td><span class="tag">${ev.file_type}</span></td>
        <td>${ev.category || '--'}</td>
        <td>${formatSize(ev.file_size)}</td>
        <td style="font-family:monospace;font-size:var(--font-xs);max-width:120px" class="truncate" title="${ev.md5}">${ev.md5 || '--'}</td>
        <td>${ev.is_marked ? '<span class="badge badge-warning">已标记</span>' : '--'}</td>
        <td>
          <div class="table-actions">
            <button class="table-action-btn" data-action="mark" data-id="${ev.id}" data-marked="${ev.is_marked}">${ev.is_marked ? '取消标记' : '标记'}</button>
            <button class="table-action-btn" data-action="classify" data-id="${ev.id}">分类</button>
            <button class="table-action-btn" data-action="hash" data-id="${ev.id}" data-md5="${ev.md5}" data-sha1="${ev.sha1}" data-sha256="${ev.sha256}">哈希</button>
            <button class="table-action-btn danger" data-action="delete" data-id="${ev.id}" data-name="${ev.file_name}">删除</button>
          </div>
        </td>
      </tr>
    `).join('');

    bindTableActions();
    const totalPages = Math.ceil(result.total / PAGE_SIZE);
    renderPagination(document.getElementById('evidencePagination'), currentPage, totalPages, (page) => {
      currentPage = page;
      loadEvidence();
    });
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="7">加载失败</td></tr>';
  }
}

function bindTableActions() {
  document.querySelectorAll('[data-action="mark"]').forEach(btn => {
    btn.addEventListener('click', () => toggleMark(btn.dataset.id, btn.dataset.marked === 'true'));
  });
  document.querySelectorAll('[data-action="classify"]').forEach(btn => {
    btn.addEventListener('click', () => doClassify(btn.dataset.id));
  });
  document.querySelectorAll('[data-action="hash"]').forEach(btn => {
    btn.addEventListener('click', () => showHashDetail(btn.dataset));
  });
  document.querySelectorAll('[data-action="delete"]').forEach(btn => {
    btn.addEventListener('click', () => confirmDelete(btn.dataset.id, btn.dataset.name));
  });
}

async function toggleMark(id, currentMarked) {
  try {
    await evidenceApi.markEvidence(id, !currentMarked, '');
    showToast(currentMarked ? '已取消标记' : '已标记', 'success');
    loadEvidence();
  } catch (err) {}
}

async function doClassify(id) {
  try {
    await evidenceApi.classifyEvidence(id);
    showToast('分类已更新', 'success');
    loadEvidence();
  } catch (err) {}
}

function showHashDetail(data) {
  const content = `
    <div class="hash-result">
      <div class="hash-label">MD5</div>
      <div class="hash-value">${data.md5 || '--'}</div>
    </div>
    <div class="hash-result">
      <div class="hash-label">SHA1</div>
      <div class="hash-value">${data.sha1 || '--'}</div>
    </div>
    <div class="hash-result">
      <div class="hash-label">SHA256</div>
      <div class="hash-value">${data.sha256 || '--'}</div>
    </div>
  `;
  showModal('哈希值', content, null);
}

function confirmDelete(id, name) {
  showModal('确认删除', `确定要删除证据"${name}"吗？此操作不可恢复。`, async () => {
    try {
      await evidenceApi.deleteEvidence(id);
      showToast('删除成功', 'success');
      loadEvidence();
    } catch (err) {}
  });
}

function showUploadModal() {
  const content = `
    <div class="form-group">
      <label class="form-label">选择案件</label>
      <select class="form-select" id="uploadCaseSelect">
        <option value="">请选择案件</option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label">选择文件</label>
      <input type="file" class="form-input" id="uploadFileInput" style="padding:8px" />
    </div>
  `;

  showModal('上传证据', content, async () => {
    const caseId = document.getElementById('uploadCaseSelect').value;
    const fileInput = document.getElementById('uploadFileInput');

    if (!caseId) {
      showToast('请选择案件', 'warning');
      return;
    }
    if (!fileInput.files || fileInput.files.length === 0) {
      showToast('请选择文件', 'warning');
      return;
    }

    const file = fileInput.files[0];
    const filePath = file.path || file.name;

    try {
      await evidenceApi.uploadEvidence(caseId, file.name, filePath, file.size);
      showToast('上传成功', 'success');
      closeModal();
      // 如果当前筛选的就是这个案件则刷新列表
      if (currentCaseId === caseId) loadEvidence();
    } catch (err) {}
  });

  // 填充案件下拉
  loadCaseOptionsForUpload();
}

async function loadCaseOptionsForUpload() {
  const select = document.getElementById('uploadCaseSelect');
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

registerPage('evidence', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
