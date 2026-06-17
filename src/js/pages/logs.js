import { registerPage } from '../router.js';
import { system } from '../api.js';
import { renderPagination } from '../components/pagination.js';

const PAGE_SIZE = 15;
let currentPage = 1;

function formatTime(str) {
  if (!str) return '--';
  return str.replace('T', ' ').substring(0, 19);
}

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">操作日志</h2>
      </div>

      <div class="panel">
        <table class="data-table">
          <thead>
            <tr>
              <th style="width:160px">时间</th>
              <th style="width:100px">用户</th>
              <th style="width:120px">操作类型</th>
              <th style="width:140px">操作对象</th>
              <th>详情</th>
            </tr>
          </thead>
          <tbody id="logsTableBody">
            <tr class="empty-row"><td colspan="5"><div class="loading"><div class="spinner"></div></div></td></tr>
          </tbody>
        </table>
        <div id="logsPagination"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  loadLogs();
}

async function loadLogs() {
  const tbody = document.getElementById('logsTableBody');
  if (!tbody) return;

  try {
    const result = await system.getOperationLogs(currentPage, PAGE_SIZE);
    if (!result.items || result.items.length === 0) {
      tbody.innerHTML = '<tr class="empty-row"><td colspan="5">暂无数据</td></tr>';
      document.getElementById('logsPagination').innerHTML = '';
      return;
    }

    tbody.innerHTML = result.items.map(log => `
      <tr>
        <td style="font-family:monospace;font-size:var(--font-xs);white-space:nowrap">${formatTime(log.create_time)}</td>
        <td><span class="text-accent text-sm">${log.user}</span></td>
        <td>${log.action}</td>
        <td>${log.target}</td>
        <td class="text-sm text-secondary">${log.detail || '--'}</td>
      </tr>
    `).join('');

    const totalPages = Math.ceil(result.total / PAGE_SIZE);
    renderPagination(document.getElementById('logsPagination'), currentPage, totalPages, (page) => {
      currentPage = page;
      loadLogs();
    });
  } catch (err) {
    tbody.innerHTML = '<tr class="empty-row"><td colspan="5">加载失败</td></tr>';
  }
}

registerPage('logs', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
