import { navigateTo, registerPage } from '../router.js';
import { auth } from '../api.js';
import { showToast } from '../components/toast.js';

export function render() {
  return `
    <div class="login-page">
      <div class="login-card">
        <div class="login-title">势炎便携式多功能一体化取证分析终端</div>
        <form class="login-form" id="loginForm">
          <input class="login-input" type="text" id="loginUsername" placeholder="用户名" autocomplete="username" />
          <input class="login-input" type="password" id="loginPassword" placeholder="密码" autocomplete="current-password" />
          <div class="login-error" id="loginError"></div>
          <button class="login-btn" type="submit" id="loginBtn">登 录</button>
        </form>
      </div>
    </div>
  `;
}

export function bindEvents() {
  const form = document.getElementById('loginForm');
  const usernameInput = document.getElementById('loginUsername');
  const passwordInput = document.getElementById('loginPassword');
  const errorEl = document.getElementById('loginError');
  const submitBtn = document.getElementById('loginBtn');

  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = usernameInput.value.trim();
    const password = passwordInput.value.trim();

    if (!username || !password) {
      errorEl.textContent = '请输入用户名和密码';
      return;
    }

    submitBtn.disabled = true;
    errorEl.textContent = '';

    try {
      const result = await auth.login(username, password);
      if (result) {
        sessionStorage.setItem('auth_token', 'authenticated');
        sessionStorage.setItem('username', username);
        showToast('登录成功', 'success');
        navigateTo('dashboard');
      } else {
        errorEl.textContent = '用户名或密码错误';
      }
    } catch (err) {
      errorEl.textContent = typeof err === 'string' ? err : '登录失败，请检查用户名和密码';
    } finally {
      submitBtn.disabled = false;
    }
  });

  usernameInput.focus();
}

registerPage('login', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
