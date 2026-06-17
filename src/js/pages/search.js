import { navigateTo, registerPage } from '../router.js';
import { caseApi, search as searchApi } from '../api.js';
import { showToast } from '../components/toast.js';

let currentCaseId = '';

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">关键字检索</h2>
      </div>

      <div class="panel">
        <div class="search-bar">
          <select class="form-select" id="searchCaseSelect" style="width:200px;flex:none">
            <option value="">选择案件</option>
          </select>
          <input class="form-input" id="searchKeyword" placeholder="输入关键字" style="flex:1" />
          <select class="form-select" id="searchType" style="width:120px;flex:none">
            <option value="all">全部</option>
            <option value="filename">文件名</option>
            <option value="content">文件内容</option>
          </select>
          <input class="form-input" id="searchFileFilter" placeholder="文件类型过滤(如:txt,log)" style="width:180px;flex:none" />
          <button class="form-btn form-btn-primary" id="btnSearch">搜索</button>
        </div>

        <div id="searchResults" style="margin-top:var(--spacing-md)"></div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md)">
        <div class="panel-title">搜索历史</div>
        <div id="searchHistory">
          <div class="loading"><div class="spinner"></div></div>
        </div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnSearch').addEventListener('click', doSearch);
  document.getElementById('searchKeyword').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') doSearch();
  });
  loadCaseOptions();
  loadSearchHistory();
}

async function loadCaseOptions() {
  const select = document.getElementById('searchCaseSelect');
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

async function doSearch() {
  const caseId = document.getElementById('searchCaseSelect').value;
  const keyword = document.getElementById('searchKeyword').value.trim();
  const searchType = document.getElementById('searchType').value;
  const fileFilter = document.getElementById('searchFileFilter').value.trim();

  if (!caseId) {
    showToast('请选择案件', 'warning');
    return;
  }
  if (!keyword) {
    showToast('请输入关键字', 'warning');
    return;
  }

  currentCaseId = caseId;
  const resultsEl = document.getElementById('searchResults');
  resultsEl.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const result = await searchApi.keywordSearch(caseId, keyword, searchType, fileFilter);
    if (!result.items || result.items.length === 0) {
      resultsEl.innerHTML = '<div class="empty-state"><div class="empty-state-text">未找到匹配结果</div></div>';
      return;
    }

    resultsEl.innerHTML = `
      <div class="text-sm text-muted mb-md">共找到 ${result.total} 个文件匹配</div>
      <div class="search-results">
        ${result.items.map(item => `
          <div class="search-result-item">
            <div class="flex justify-between items-center mb-sm">
              <span class="text-primary font-medium">${highlightKeyword(item.file_name, keyword)}</span>
              <span class="text-muted text-xs">${item.matches.length} 处匹配</span>
            </div>
            <div style="display:flex;flex-direction:column;gap:4px">
              ${item.matches.slice(0, 5).map(m => `
                <div class="text-sm" style="color:var(--text-secondary)">
                  ${m.line_number > 0 ? `<span class="text-muted">行${m.line_number}:</span> ` : ''}
                  ${highlightKeyword(truncateStr(m.line_content, 200), keyword)}
                </div>
              `).join('')}
              ${item.matches.length > 5 ? `<div class="text-xs text-muted">...还有 ${item.matches.length - 5} 处匹配</div>` : ''}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    loadSearchHistory();
  } catch (err) {
    resultsEl.innerHTML = '<div class="empty-state"><div class="empty-state-text">搜索失败</div></div>';
  }
}

function highlightKeyword(text, keyword) {
  if (!text || !keyword) return text || '';
  // 转义正则特殊字符
  const escaped = keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text.replace(new RegExp(`(${escaped})`, 'gi'), '<span class="search-highlight">$1</span>');
}

function truncateStr(str, maxLen) {
  if (!str) return '';
  return str.length <= maxLen ? str : str.substring(0, maxLen) + '...';
}

async function loadSearchHistory() {
  const container = document.getElementById('searchHistory');
  if (!container) return;

  try {
    const result = await searchApi.getSearchHistory(1, 10);
    if (!result.items || result.items.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-text">暂无搜索历史</div></div>';
      return;
    }

    container.innerHTML = result.items.map(h => `
      <div class="recent-item" style="cursor:pointer" data-keyword="${escapeAttr(h.keyword)}" data-case="${h.case_id || ''}" data-type="${h.search_type}" data-filter="${h.file_filter || ''}">
        <div>
          <span class="text-primary">${h.keyword}</span>
          <span class="text-muted text-xs ml-sm">${h.search_type === 'content' ? '内容' : h.search_type === 'filename' ? '文件名' : '全部'}</span>
        </div>
        <div>
          <span class="text-muted text-xs">${h.result_count} 条结果</span>
          <span class="text-muted text-xs ml-sm">${h.create_time ? h.create_time.substring(0, 16).replace('T', ' ') : ''}</span>
        </div>
      </div>
    `).join('');

    container.querySelectorAll('[data-keyword]').forEach(el => {
      el.addEventListener('click', () => {
        document.getElementById('searchKeyword').value = el.dataset.keyword;
        if (el.dataset.case) document.getElementById('searchCaseSelect').value = el.dataset.case;
        if (el.dataset.type) document.getElementById('searchType').value = el.dataset.type;
        if (el.dataset.filter) document.getElementById('searchFileFilter').value = el.dataset.filter;
        doSearch();
      });
    });
  } catch (err) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-text">加载失败</div></div>';
  }
}

function escapeAttr(str) {
  if (!str) return '';
  return str.replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

registerPage('search', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
