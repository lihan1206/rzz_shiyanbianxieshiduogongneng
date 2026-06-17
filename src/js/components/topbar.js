let routerRef = null;

export function setRouter(router) {
  routerRef = router;
}

export function renderTopbar(title) {
  const topbar = document.createElement('header');
  topbar.className = 'top-bar';

  const titleEl = document.createElement('div');
  titleEl.className = 'top-bar-title';
  titleEl.id = 'topbar-title';
  titleEl.textContent = title || '';

  const actions = document.createElement('div');
  actions.className = 'top-bar-actions';

  const userLabel = document.createElement('span');
  userLabel.className = 'text-sm text-secondary';
  userLabel.id = 'topbar-user';
  userLabel.textContent = '--';

  const logoutBtn = document.createElement('button');
  logoutBtn.className = 'top-bar-btn';
  logoutBtn.textContent = '退出登录';
  logoutBtn.addEventListener('click', () => {
    if (window.__logout) window.__logout();
  });

  actions.appendChild(userLabel);
  actions.appendChild(logoutBtn);

  topbar.appendChild(titleEl);
  topbar.appendChild(actions);

  return topbar;
}

export function updateTopbarTitle(title) {
  const el = document.getElementById('topbar-title');
  if (el) el.textContent = title;
}

export function updateTopbarUser(username) {
  const el = document.getElementById('topbar-user');
  if (el) el.textContent = username || '--';
}
