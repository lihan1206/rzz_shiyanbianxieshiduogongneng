const TOAST_DURATION = 3000;

const typeStyles = {
  success: { bg: 'var(--color-success-dim)', border: 'var(--color-success)', color: 'var(--color-success)' },
  error: { bg: 'var(--color-danger-dim)', border: 'var(--color-danger)', color: 'var(--color-danger)' },
  warning: { bg: 'var(--color-warning-dim)', border: 'var(--color-warning)', color: 'var(--color-warning)' },
  info: { bg: 'var(--color-info-dim)', border: 'var(--color-info)', color: 'var(--color-info)' }
};

function ensureContainer() {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.style.cssText = 'position:fixed;top:16px;right:16px;z-index:2000;display:flex;flex-direction:column;gap:8px;pointer-events:none;';
    document.body.appendChild(container);
  }
  return container;
}

export function showToast(message, type = 'info') {
  const container = ensureContainer();
  const style = typeStyles[type] || typeStyles.info;

  const toast = document.createElement('div');
  toast.style.cssText = `
    padding: 12px 20px;
    background: ${style.bg};
    border: 1px solid ${style.border};
    border-radius: 6px;
    color: ${style.color};
    font-size: 14px;
    pointer-events: auto;
    animation: slideIn 0.25s ease;
    max-width: 360px;
    word-break: break-word;
    line-height: 1.5;
  `;
  toast.textContent = message;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.transition = 'opacity 0.3s ease, transform 0.3s ease';
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(20px)';
    setTimeout(() => toast.remove(), 300);
  }, TOAST_DURATION);
}
