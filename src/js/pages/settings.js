import { registerPage } from '../router.js';
import { auth, system, caseApi } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal } from '../components/modal.js';

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">系统设置</h2>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">系统信息</div>
        <div id="systemInfoContainer">
          <div class="loading"><div class="spinner"></div></div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">存储信息</div>
        <div id="storageInfoContainer">
          <div class="loading"><div class="spinner"></div></div>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">修改密码</div>
        <div class="panel">
          <div class="form-group">
            <label class="form-label">旧密码</label>
            <input class="form-input" type="password" id="oldPassword" placeholder="请输入旧密码" />
          </div>
          <div class="form-group">
            <label class="form-label">新密码</label>
            <input class="form-input" type="password" id="newPassword" placeholder="请输入新密码" />
          </div>
          <div class="form-group">
            <label class="form-label">确认密码</label>
            <input class="form-input" type="password" id="confirmPassword" placeholder="请再次输入新密码" />
          </div>
          <button class="form-btn form-btn-primary" id="btnChangePassword">修改密码</button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">数据导出</div>
        <div class="panel">
          <div class="form-row">
            <div class="form-group">
              <label class="form-label">选择案件</label>
              <select class="form-select" id="exportCaseSelect">
                <option value="">请选择案件</option>
              </select>
            </div>
            <div class="form-group">
              <label class="form-label">导出路径</label>
              <input class="form-input" id="exportPath" placeholder="导出目录路径" />
            </div>
          </div>
          <button class="form-btn form-btn-primary" id="btnExport">导出数据</button>
        </div>
      </div>

      <div class="settings-section">
        <div class="settings-section-title">数据导入</div>
        <div class="panel">
          <div class="form-group">
            <label class="form-label">选择导入文件</label>
            <input type="file" class="form-input" id="importFileInput" accept=".json" style="padding:8px" />
          </div>
          <button class="form-btn form-btn-primary" id="btnImport">导入数据</button>
        </div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnChangePassword').addEventListener('click', changePassword);
  document.getElementById('btnExport').addEventListener('click', exportData);
  document.getElementById('btnImport').addEventListener('click', importData);
  loadSystemInfo();
  loadStorageInfo();
  loadCaseOptions();
}

async function loadSystemInfo() {
  const container = document.getElementById('systemInfoContainer');
  if (!container) return;

  try {
    const info = await system.getSystemInfo();
    container.innerHTML = `
      <div class="settings-item">
        <div><div class="settings-item-label">软件版本</div></div>
        <div class="text-secondary">${info.version}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">操作系统</div></div>
        <div class="text-secondary">${info.os_name}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">CPU</div></div>
        <div class="text-secondary" style="max-width:400px" class="truncate">${info.cpu_info}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">内存</div></div>
        <div class="text-secondary">${info.memory_total}</div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="text-danger text-sm">加载系统信息失败</div>';
  }
}

async function loadStorageInfo() {
  const container = document.getElementById('storageInfoContainer');
  if (!container) return;

  try {
    const info = await system.getStorageInfo();
    container.innerHTML = `
      <div class="settings-item">
        <div><div class="settings-item-label">总空间</div></div>
        <div class="text-secondary">${info.total_space}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">已用空间</div></div>
        <div class="text-secondary">${info.used_space}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">案件数</div></div>
        <div class="text-secondary">${info.case_count}</div>
      </div>
      <div class="settings-item">
        <div><div class="settings-item-label">证据数</div></div>
        <div class="text-secondary">${info.evidence_count}</div>
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="text-danger text-sm">加载存储信息失败</div>';
  }
}

async function changePassword() {
  const oldPwd = document.getElementById('oldPassword').value.trim();
  const newPwd = document.getElementById('newPassword').value.trim();
  const confirmPwd = document.getElementById('confirmPassword').value.trim();

  if (!oldPwd || !newPwd || !confirmPwd) {
    showToast('请填写所有密码字段', 'warning');
    return;
  }
  if (newPwd !== confirmPwd) {
    showToast('两次输入的新密码不一致', 'warning');
    return;
  }
  if (newPwd.length < 4) {
    showToast('新密码长度不能少于4位', 'warning');
    return;
  }

  try {
    const result = await auth.changePassword(oldPwd, newPwd);
    if (result) {
      showToast('密码修改成功', 'success');
      document.getElementById('oldPassword').value = '';
      document.getElementById('newPassword').value = '';
      document.getElementById('confirmPassword').value = '';
    } else {
      showToast('旧密码验证失败', 'error');
    }
  } catch (err) {
    // api.js已处理
  }
}

async function loadCaseOptions() {
  const select = document.getElementById('exportCaseSelect');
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

async function exportData() {
  const caseId = document.getElementById('exportCaseSelect').value;
  const exportPath = document.getElementById('exportPath').value.trim();

  if (!caseId) {
    showToast('请选择案件', 'warning');
    return;
  }
  if (!exportPath) {
    showToast('请输入导出路径', 'warning');
    return;
  }

  const btn = document.getElementById('btnExport');
  btn.disabled = true;
  btn.textContent = '导出中...';

  try {
    await system.exportData(caseId, exportPath);
    showToast('数据导出成功', 'success');
  } catch (err) {
    // api.js已处理
  } finally {
    btn.disabled = false;
    btn.textContent = '导出数据';
  }
}

async function importData() {
  const fileInput = document.getElementById('importFileInput');
  if (!fileInput.files || fileInput.files.length === 0) {
    showToast('请选择导入文件', 'warning');
    return;
  }

  const file = fileInput.files[0];
  const filePath = file.path || file.name;

  const btn = document.getElementById('btnImport');
  btn.disabled = true;
  btn.textContent = '导入中...';

  try {
    await system.importData(filePath);
    showToast('数据导入成功', 'success');
  } catch (err) {
    // api.js已处理
  } finally {
    btn.disabled = false;
    btn.textContent = '导入数据';
  }
}

registerPage('settings', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
