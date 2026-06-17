import { navigateTo, registerPage } from '../router.js';
import { caseApi, report as reportApi } from '../api.js';
import { showToast } from '../components/toast.js';

let currentCaseId = '';

function formatTime(str) {
  if (!str) return '--';
  return str.replace('T', ' ').substring(0, 19);
}

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">取证报告</h2>
        <div class="flex items-center gap-md">
          <select class="form-select" id="reportCaseSelect" style="width:200px">
            <option value="">选择案件</option>
          </select>
          <button class="form-btn form-btn-primary" id="btnGenerateReport">生成报告</button>
        </div>
      </div>

      <div class="panel">
        <div class="panel-title">报告列表</div>
        <table class="data-table">
          <thead>
            <tr>
              <th>报告标题</th>
              <th>生成时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody id="reportTableBody">
            <tr class="empty-row"><td colspan="3">请选择案件查看报告</td></tr>
          </tbody>
        </table>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md);display:none" id="reportPreviewPanel">
        <div class="panel-title">报告预览</div>
        <div id="reportPreviewContent"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('reportCaseSelect').addEventListener('change', (e) => {
    currentCaseId = e.target.value;
    loadReports();
  });
  document.getElementById('btnGenerateReport').addEventListener('click', generateReport);
  loadCaseOptions();
}

async function loadCaseOptions() {
  const select = document.getElementById('reportCaseSelect');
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

async function loadReports() {
  const tbody = document.getElementById('reportTableBody');
  if (!tbody) return;

  if (!currentCaseId) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="3">请选择案件查看报告</td></tr>';
    return;
  }

  tbody.innerHTML = '<tr class="empty-row"><td colspan="3"><div class="loading"><div class="spinner"></div></div></td></tr>';

  try {
    const reports = await reportApi.getReports(currentCaseId);
    if (!reports || reports.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="3">暂无数据</td></tr>';
      return;
    }

    tbody.innerHTML = reports.map(r => `
      <tr>
        <td>${r.title}</td>
        <td>${formatTime(r.create_time)}</td>
        <td>
          <div class="table-actions">
            <button class="table-action-btn" data-action="view" data-path="${r.file_path}">查看</button>
            <button class="table-action-btn" data-action="download" data-path="${r.file_path}">下载</button>
          </div>
        </td>
      </tr>
    `).join('');

    tbody.querySelectorAll('[data-action="view"]').forEach(btn => {
      btn.addEventListener('click', () => previewReport(btn.dataset.path));
    });
    tbody.querySelectorAll('[data-action="download"]').forEach(btn => {
      btn.addEventListener('click', () => downloadReport(btn.dataset.path));
    });
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="3">加载失败</td></tr>';
  }
}

async function generateReport() {
  if (!currentCaseId) {
    showToast('请选择案件', 'warning');
    return;
  }

  const btn = document.getElementById('btnGenerateReport');
  btn.disabled = true;
  btn.textContent = '生成中...';

  try {
    const reportPath = await reportApi.generateReport(currentCaseId);
    showToast('报告生成成功', 'success');
    loadReports();

    // 自动预览
    if (reportPath) {
      previewReport(reportPath);
    }
  } catch (err) {
    // api.js已处理
  } finally {
    btn.disabled = false;
    btn.textContent = '生成报告';
  }
}

function previewReport(filePath) {
  const panel = document.getElementById('reportPreviewPanel');
  const content = document.getElementById('reportPreviewContent');
  panel.style.display = 'block';

  // 报告为HTML文件，用iframe预览
  content.innerHTML = `
    <iframe src="${filePath}" style="width:100%;height:600px;border:1px solid var(--border-color);border-radius:var(--radius-md);background:#fff" />
  `;
}

function downloadReport(filePath) {
  // 在Tauri中打开文件所在目录
  if (window.__TAURI__ && window.__TAURI__.shell) {
    window.__TAURI__.shell.open(filePath);
  } else {
    // 降级方案：尝试直接打开
    window.open(filePath, '_blank');
  }
}

registerPage('report', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
