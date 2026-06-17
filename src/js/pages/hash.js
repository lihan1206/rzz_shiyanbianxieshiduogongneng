import { navigateTo, registerPage } from '../router.js';
import { hash as hashApi, evidence as evidenceApi, caseApi } from '../api.js';
import { showToast } from '../components/toast.js';
import { showModal } from '../components/modal.js';

let currentCaseId = '';

export function render() {
  return `
    <div>
      <div class="page-header">
        <h2 class="page-title">哈希校验</h2>
      </div>

      <div class="panel">
        <div class="panel-title">哈希计算</div>
        <div class="form-group">
          <label class="form-label">选择文件</label>
          <input type="file" class="form-input" id="hashFileInput" style="padding:8px" />
        </div>
        <div class="form-group">
          <label class="form-label">计算算法</label>
          <div class="flex items-center gap-md">
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="algoMd5" checked /> MD5
            </label>
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="algoSha1" /> SHA1
            </label>
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="algoSha256" checked /> SHA256
            </label>
          </div>
        </div>
        <button class="form-btn form-btn-primary" id="btnCalcHash">计算哈希</button>
        <div id="hashCalcResult" style="margin-top:var(--spacing-md)"></div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md)">
        <div class="panel-title">哈希比对</div>
        <div class="form-group">
          <label class="form-label">选择文件</label>
          <input type="file" class="form-input" id="verifyFileInput" style="padding:8px" />
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">预期哈希值</label>
            <input class="form-input" id="verifyExpectedHash" placeholder="输入预期的哈希值" />
          </div>
          <div class="form-group">
            <label class="form-label">算法</label>
            <select class="form-select" id="verifyAlgorithm">
              <option value="md5">MD5</option>
              <option value="sha1">SHA1</option>
              <option value="sha256">SHA256</option>
            </select>
          </div>
        </div>
        <button class="form-btn form-btn-primary" id="btnVerifyHash">比对</button>
        <div id="verifyResult" style="margin-top:var(--spacing-md)"></div>
      </div>

      <div class="panel" style="margin-top:var(--spacing-md)">
        <div class="panel-title">批量哈希</div>
        <div class="form-group">
          <label class="form-label">选择案件</label>
          <select class="form-select" id="batchCaseSelect">
            <option value="">选择案件</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label">计算算法</label>
          <div class="flex items-center gap-md">
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="batchAlgoMd5" checked /> MD5
            </label>
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="batchAlgoSha1" /> SHA1
            </label>
            <label class="flex items-center gap-xs text-sm" style="cursor:pointer">
              <input type="checkbox" id="batchAlgoSha256" checked /> SHA256
            </label>
          </div>
        </div>
        <button class="form-btn form-btn-primary" id="btnBatchHash">批量计算</button>
        <div id="batchHashResult" style="margin-top:var(--spacing-md)"></div>
      </div>
    </div>
  `;
}

export function bindEvents() {
  document.getElementById('btnCalcHash').addEventListener('click', calcHash);
  document.getElementById('btnVerifyHash').addEventListener('click', verifyHash);
  document.getElementById('btnBatchHash').addEventListener('click', batchHash);
  loadCaseOptions();
}

async function loadCaseOptions() {
  const select = document.getElementById('batchCaseSelect');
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

function getSelectedAlgos(md5Id, sha1Id, sha256Id) {
  const algos = [];
  if (document.getElementById(md5Id).checked) algos.push('md5');
  if (document.getElementById(sha1Id).checked) algos.push('sha1');
  if (document.getElementById(sha256Id).checked) algos.push('sha256');
  return algos;
}

async function calcHash() {
  const fileInput = document.getElementById('hashFileInput');
  if (!fileInput.files || fileInput.files.length === 0) {
    showToast('请选择文件', 'warning');
    return;
  }

  const algos = getSelectedAlgos('algoMd5', 'algoSha1', 'algoSha256');
  if (algos.length === 0) {
    showToast('请至少选择一种算法', 'warning');
    return;
  }

  const file = fileInput.files[0];
  const filePath = file.path || file.name;
  const resultEl = document.getElementById('hashCalcResult');
  resultEl.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const result = await hashApi.calculateHash(filePath, algos);
    resultEl.innerHTML = `
      <div class="hash-result">
        <div class="hash-label">文件名</div>
        <div class="hash-value">${result.file_name}</div>
      </div>
      ${result.md5 ? `<div class="hash-result"><div class="hash-label">MD5</div><div class="hash-value" style="cursor:pointer" title="点击复制" onclick="navigator.clipboard.writeText('${result.md5}');this.style.color='var(--color-success)'">${result.md5}</div></div>` : ''}
      ${result.sha1 ? `<div class="hash-result"><div class="hash-label">SHA1</div><div class="hash-value" style="cursor:pointer" title="点击复制" onclick="navigator.clipboard.writeText('${result.sha1}');this.style.color='var(--color-success)'">${result.sha1}</div></div>` : ''}
      ${result.sha256 ? `<div class="hash-result"><div class="hash-label">SHA256</div><div class="hash-value" style="cursor:pointer" title="点击复制" onclick="navigator.clipboard.writeText('${result.sha256}');this.style.color='var(--color-success)'">${result.sha256}</div></div>` : ''}
    `;
  } catch (err) {
    resultEl.innerHTML = '<div class="text-danger text-sm">计算失败</div>';
  }
}

async function verifyHash() {
  const fileInput = document.getElementById('verifyFileInput');
  const expectedHash = document.getElementById('verifyExpectedHash').value.trim();
  const algorithm = document.getElementById('verifyAlgorithm').value;

  if (!fileInput.files || fileInput.files.length === 0) {
    showToast('请选择文件', 'warning');
    return;
  }
  if (!expectedHash) {
    showToast('请输入预期哈希值', 'warning');
    return;
  }

  const file = fileInput.files[0];
  const filePath = file.path || file.name;
  const resultEl = document.getElementById('verifyResult');
  resultEl.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    const matched = await hashApi.verifyHash(filePath, expectedHash, algorithm);
    resultEl.innerHTML = matched
      ? '<div class="hash-match">哈希值匹配</div>'
      : '<div class="hash-mismatch">哈希值不匹配</div>';
  } catch (err) {
    resultEl.innerHTML = '<div class="text-danger text-sm">校验失败</div>';
  }
}

async function batchHash() {
  const caseId = document.getElementById('batchCaseSelect').value;
  if (!caseId) {
    showToast('请选择案件', 'warning');
    return;
  }

  const algos = getSelectedAlgos('batchAlgoMd5', 'batchAlgoSha1', 'batchAlgoSha256');
  if (algos.length === 0) {
    showToast('请至少选择一种算法', 'warning');
    return;
  }

  const resultEl = document.getElementById('batchHashResult');
  resultEl.innerHTML = '<div class="loading"><div class="spinner"></div></div>';

  try {
    // 先获取该案件所有证据ID
    const evResult = await evidenceApi.getEvidences(caseId, 1, 9999);
    if (!evResult.items || evResult.items.length === 0) {
      resultEl.innerHTML = '<div class="empty-state"><div class="empty-state-text">该案件下无证据文件</div></div>';
      return;
    }

    const evidenceIds = evResult.items.map(ev => ev.id);
    const results = await hashApi.batchHash(evidenceIds, algos);

    resultEl.innerHTML = results.map(r => `
      <div class="hash-result">
        <div class="hash-label">${r.file_name}</div>
        ${r.md5 ? `<div style="margin-top:4px"><span class="text-muted text-xs">MD5:</span> <span class="hash-value" style="display:inline;padding:2px 6px;cursor:pointer" onclick="navigator.clipboard.writeText('${r.md5}')">${r.md5}</span></div>` : ''}
        ${r.sha1 ? `<div style="margin-top:4px"><span class="text-muted text-xs">SHA1:</span> <span class="hash-value" style="display:inline;padding:2px 6px;cursor:pointer" onclick="navigator.clipboard.writeText('${r.sha1}')">${r.sha1}</span></div>` : ''}
        ${r.sha256 ? `<div style="margin-top:4px"><span class="text-muted text-xs">SHA256:</span> <span class="hash-value" style="display:inline;padding:2px 6px;cursor:pointer" onclick="navigator.clipboard.writeText('${r.sha256}')">${r.sha256}</span></div>` : ''}
      </div>
    `).join('');
  } catch (err) {
    resultEl.innerHTML = '<div class="text-danger text-sm">批量计算失败</div>';
  }
}

registerPage('hash', (container) => {
  const html = render();
  const page = document.createElement('div');
  page.className = 'page';
  page.innerHTML = html;
  container.appendChild(page);
  bindEvents();
  return page;
});
