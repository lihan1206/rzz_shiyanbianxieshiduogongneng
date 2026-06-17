import { invoke } from '@tauri-apps/api/core';
import { showToast } from './components/toast.js';

async function call(command, args) {
  try {
    const result = await invoke(command, args);
    return result;
  } catch (err) {
    const message = typeof err === 'string' ? err : (err.message || '操作失败');
    showToast(message, 'error');
    throw err;
  }
}

export const auth = {
  login(username, password) {
    return call('login', { username, password });
  },
  changePassword(oldPwd, newPwd) {
    const username = sessionStorage.getItem('username') || 'admin';
    return call('change_password', { oldPwd, newPwd, username });
  }
};

export const caseApi = {
  createCase(caseNo, caseName, caseType, clientUnit, requirement, operator) {
    return call('create_case', {
      caseNo, caseName, caseType, clientUnit, requirement, operator
    });
  },
  getCases(page, size, status) {
    return call('get_cases', { page, size, statusFilter: status || '' });
  },
  getCaseById(id) {
    return call('get_case_by_id', { id });
  },
  updateCaseStatus(id, status) {
    return call('update_case_status', { id, status });
  },
  deleteCase(id) {
    return call('delete_case', { id });
  }
};

export const evidence = {
  uploadEvidence(caseId, fileName, filePath, fileSize) {
    return call('upload_evidence', { caseId, fileName, filePath, fileSize });
  },
  getEvidences(caseId, page, size) {
    return call('get_evidences', { caseId, page, size });
  },
  markEvidence(id, marked, remark) {
    return call('mark_evidence', { id, marked, remark });
  },
  deleteEvidence(id) {
    return call('delete_evidence', { id });
  },
  classifyEvidence(id) {
    return call('classify_evidence', { id });
  }
};

export const search = {
  keywordSearch(caseId, keyword, searchType, fileFilter) {
    return call('keyword_search', { caseId, keyword, searchType, fileFilter: fileFilter || '' });
  },
  getSearchHistory(page, size) {
    return call('get_search_history', { page, size });
  }
};

export const hash = {
  calculateHash(filePath, algorithms) {
    return call('calculate_hash', { filePath, algorithms });
  },
  batchHash(evidenceIds, algorithms) {
    return call('batch_hash', { evidenceIds, algorithms });
  },
  verifyHash(filePath, expectedHash, algorithm) {
    return call('verify_hash', { filePath, expectedHash, algorithm });
  }
};

export const report = {
  generateReport(caseId) {
    return call('generate_report', { caseId });
  },
  getReports(caseId) {
    return call('get_reports', { caseId });
  }
};

export const timeline = {
  getTimeline(caseId, timeField, startTime, endTime) {
    return call('get_timeline', { caseId, timeField, startTime: startTime || '', endTime: endTime || '' });
  },
  detectAnomaly(caseId) {
    return call('detect_anomaly', { caseId });
  }
};

export const system = {
  getOperationLogs(page, size) {
    return call('get_operation_logs', { page, size });
  },
  getSystemInfo() {
    return call('get_system_info');
  },
  getStorageInfo() {
    return call('get_storage_info');
  },
  exportData(caseId, exportPath) {
    return call('export_data', { caseId, exportPath });
  },
  importData(importPath) {
    return call('import_data', { importPath });
  }
};
