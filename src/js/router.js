import { updateSidebarActive, updateSidebarUser } from './components/sidebar.js';
import { updateTopbarTitle, updateTopbarUser } from './components/topbar.js';

const pageTitles = {
  dashboard: '工作台',
  cases: '案件管理',
  'case-detail': '案件详情',
  evidence: '证据管理',
  search: '关键字检索',
  classify: '文件分类',
  hash: '哈希校验',
  timeline: '时间线分析',
  report: '取证报告',
  logs: '操作日志',
  settings: '系统设置'
};

const routes = {};
let currentPage = null;
let currentParams = null;

export function registerPage(name, loader) {
  routes[name] = loader;
}

export function navigateTo(name, params) {
  if (!routes[name]) return;

  currentPage = name;
  currentParams = params || null;

  const contentArea = document.getElementById('content-area');
  if (!contentArea) return;

  contentArea.innerHTML = '';

  const pageLoader = routes[name];
  const result = pageLoader(contentArea, params);

  const pageEl = typeof result === 'string' ? (() => {
    const div = document.createElement('div');
    div.className = 'page';
    div.innerHTML = result;
    return div;
  })() : result;

  if (pageEl instanceof HTMLElement) {
    if (!contentArea.contains(pageEl)) {
      contentArea.appendChild(pageEl);
    }
  }

  const title = pageTitles[name] || name;
  updateTopbarTitle(title);
  updateSidebarActive(name);
}

export function getCurrentPage() {
  return currentPage;
}

export function getCurrentParams() {
  return currentParams;
}

export function setPageUser(username) {
  updateSidebarUser(username);
  updateTopbarUser(username);
}
