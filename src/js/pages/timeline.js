import { navigateTo, registerPage } from '../router.js';
import { caseApi, timeline as timelineApi } from '../api.js';
import { showToast } from '../components/toast.js';

let currentCaseId = '';
let currentTimeField = 'create';
let currentStartTime = '';
let currentEndTime = '';

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">时间线分析</h2>
      </div>

      <div class="panel">
        <div class="flex items-center gap-md" style="flex-wrap:wrap">
          <select class="form-select" id="timelineCaseSelect" style="width:200px">
            <option value="">选择案件</option>
          </select>
          <select class="form-select" id="timelineTimeField" style="width:140px">
            <option value="create">创建时间</option>
            <option value="modify">修改时间</option>
            <option value="access">访问时间</option>
          </select>
          <div class="flex items-center gap-sm">
            <input class="form-input" type="datetime-local" id="timelineStartTime" style="width:180px" />
            <span class="text-muted">至</span>
            <input class="form-input" type="datetime-local" id="timelineEndTime" style="width:180px" />
          </div>
          <button class="form-btn form-btn-primary" id="btnLoadTimeline">查询</button>
          <button class="form-btn form-btn-secondary" id="btnDetectAnomaly">异常检测</button>
        </div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md)">
        <div class="panel-title">时间线</div>
        <div id="timelineContent">
          <div class="empty-state"><div class="empty-state-text">选择案件并查询以查看时间线</div></div>
        </div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md);display:none" id="anomalyPanel">
        <div class="panel-title">异常文件</div>
        <div id="anomalyContent"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnLoadTimeline').addEventListener('click', loadTimeline);
  document.getElementById('btnDetectAnomaly').addEventListener('click', detectAnomaly);
  loadCaseOptions();
}

async function loadCaseOptions() {
  const select = document.getElementById('timelineCaseSelect');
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

async function loadTimeline() {
  const caseId = document.getElementById('timelineCaseSelect').value;
  if (!caseId) {
    showToast('请选择案件', 'warning');
    return;
  }

  currentCaseId = caseId;
  currentTimeField = document.getElementById('timelineTimeField').value;

  // datetime-local的值格式为 YYYY-MM-DDTHH:mm，需转为后端期望的格式
  const startVal = document.getElementById('timelineStartTime').value;
  const endVal = document.getElementById('timelineEndTime').value;
  currentStartTime = startVal ? startVal.replace('T', ' ') + ':00' : '';
  currentEndTime = endVal ? endVal.replace('T', ' ') + ':00' : '';

  const container = document.getElementById('timelineContent');
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const items = await timelineApi.getTimeline(caseId, currentTimeField, currentStartTime, currentEndTime);
    if (!items || items.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-text">暂无时间线数据</div></div>';
      return;
    }

    container.innerHTML = `
      <div class="timeline">
        ${items.map(item => `
          <div class="timeline-item">
            <div class="timeline-dot"></div>
            <div class="timeline-content">
              <div class="timeline-time">${item.timestamp}</div>
              <div class="timeline-title">${item.file_name}</div>
              <div class="timeline-desc">${item.event_type}</div>
            </div>
          </div>
        `).join('')}
      </div>
    `;
  } catch (err) {
    container.innerHTML = '<div class="empty-state"><div class="empty-state-text">加载失败</div></div>';
  }
}

async function detectAnomaly() {
  if (!currentCaseId) {
    showToast('请先选择案件', 'warning');
    return;
  }

  const panel = document.getElementById('anomalyPanel');
  const content = document.getElementById('anomalyContent');
  panel.style.display = 'block';
  content.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const anomalies = await timelineApi.detectAnomaly(currentCaseId);
    if (!anomalies || anomalies.length === 0) {
      content.innerHTML = '<div class="empty-state"><div class="empty-state-text">未检测到异常文件</div></div>';
      return;
    }

    content.innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>文件名</th>
            <th>异常类型</th>
            <th>详情</th>
          </tr>
        </thead>
        <tbody>
          ${anomalies.map(a => `
            <tr>
              <td>${a.file_name}</td>
              <td><span class="badge badge-danger">${a.anomaly_type}</span></td>
              <td class="text-sm text-secondary">${a.detail}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;
  } catch (err) {
    content.innerHTML = '<div class="empty-state"><div class="empty-state-text">检测失败</div></div>';
  }
}

registerPage('timeline', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
