import { registerPage, navigateTo, setPageUser } from './router.js';
import { auth } from './api.js';
import { renderSidebar, setRouter } from './components/sidebar.js';
import { renderTopbar } from './components/topbar.js';
import { showToast } from './components/toast.js';

// 导入所有页面模块，使其自动注册路由
import './pages/login.js';
import './pages/dashboard.js';
import './pages/cases.js';
import './pages/case-detail.js';
import './pages/evidence.js';
import './pages/search.js';
import './pages/classify.js';
import './pages/hash.js';
import './pages/timeline.js';
import './pages/report.js';
import './pages/logs.js';
import './pages/settings.js';

const appEl = document.getElementById('app');

function renderLoginPage() {
  appEl.innerHTML = '';

  const page = document.createElement('div');
  page.className = 'login-page';

  const card = document.createElement('div');
  card.className = 'login-card';

  const title = document.createElement('div');
  title.className = 'login-title';
  title.textContent = '势炎便携式多功能一体化取证分析终端';

  const form = document.createElement('form');
  form.className = 'login-form';

  const usernameInput = document.createElement('input');
  usernameInput.className = 'login-input';
  usernameInput.type = 'text';
  usernameInput.placeholder = '用户名';
  usernameInput.autocomplete = 'username';

  const passwordInput = document.createElement('input');
  passwordInput.className = 'login-input';
  passwordInput.type = 'password';
  passwordInput.placeholder = '密码';
  passwordInput.autocomplete = 'current-password';

  const errorEl = document.createElement('div');
  errorEl.className = 'login-error';

  const submitBtn = document.createElement('button');
  submitBtn.className = 'login-btn';
  submitBtn.type = 'submit';
  submitBtn.textContent = '登 录';

  form.appendChild(usernameInput);
  form.appendChild(passwordInput);
  form.appendChild(errorEl);
  form.appendChild(submitBtn);

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
      errorEl.textContent = '请输入用户名和密码';
      return;
    }

    submitBtn.disabled = true;
    errorEl.textContent = '正在登录...';

    try {
      if (typeof auth === 'undefined') {
        throw new Error('auth module not loaded');
      }
      const result = await auth.login(username, password);
      if (result) {
        sessionStorage.setItem('auth_token', 'authenticated');
        sessionStorage.setItem('username', username);
        enterMainLayout(username);
      } else {
        errorEl.textContent = '用户名或密码错误';
      }
    } catch (err) {
      errorEl.textContent = typeof err === 'string' ? err : '登录失败，请检查用户名和密码';
    } finally {
      submitBtn.disabled = false;
    }
  });

  card.appendChild(title);
  card.appendChild(form);
  page.appendChild(card);
  appEl.appendChild(page);

  usernameInput.focus();
}

function enterMainLayout(username) {
  appEl.innerHTML = '';

  const layout = document.createElement('div');
  layout.className = 'app-layout';

  const sidebar = renderSidebar();
  layout.appendChild(sidebar);

  const mainContent = document.createElement('div');
  mainContent.className = 'main-content';

  const topbar = renderTopbar('工作台');
  mainContent.appendChild(topbar);

  const contentArea = document.createElement('div');
  contentArea.className = 'content-area';
  contentArea.id = 'content-area';
  mainContent.appendChild(contentArea);

  layout.appendChild(mainContent);
  appEl.appendChild(layout);

  setPageUser(username);
  navigateTo('dashboard');
}

function doLogout() {
  sessionStorage.removeItem('auth_token');
  sessionStorage.removeItem('username');
  renderLoginPage();
  showToast('已退出登录', 'info');
}

// 将退出登录和登录页跳转挂到全局
window.__logout = doLogout;
window.__showLogin = renderLoginPage;

function init() {
  setRouter({ navigateTo });

  const token = sessionStorage.getItem('auth_token');
  const username = sessionStorage.getItem('username');

  if (token && username) {
    enterMainLayout(username);
  } else {
    renderLoginPage();
  }
}

window.showPage = function(pageName, params) {
  navigateTo(pageName, params);
};

init();
