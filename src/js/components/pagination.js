export function renderPagination(container, currentPage, totalPages, onPageChange) {
  container.innerHTML = '';
  if (totalPages <= 1) return;

  const pagination = document.createElement('div');
  pagination.className = 'pagination';

  const prevBtn = document.createElement('button');
  prevBtn.className = 'pagination-btn';
  prevBtn.textContent = '上一页';
  prevBtn.disabled = currentPage <= 1;
  prevBtn.addEventListener('click', () => {
    if (currentPage > 1) onPageChange(currentPage - 1);
  });

  pagination.appendChild(prevBtn);

  const maxVisible = 7;
  let startPage = Math.max(1, currentPage - Math.floor(maxVisible / 2));
  let endPage = Math.min(totalPages, startPage + maxVisible - 1);
  if (endPage - startPage < maxVisible - 1) {
    startPage = Math.max(1, endPage - maxVisible + 1);
  }

  if (startPage > 1) {
    pagination.appendChild(createPageBtn(1, currentPage, onPageChange));
    if (startPage > 2) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'pagination-info';
      ellipsis.textContent = '...';
      pagination.appendChild(ellipsis);
    }
  }

  for (let i = startPage; i <= endPage; i++) {
    pagination.appendChild(createPageBtn(i, currentPage, onPageChange));
  }

  if (endPage < totalPages) {
    if (endPage < totalPages - 1) {
      const ellipsis = document.createElement('span');
      ellipsis.className = 'pagination-info';
      ellipsis.textContent = '...';
      pagination.appendChild(ellipsis);
    }
    pagination.appendChild(createPageBtn(totalPages, currentPage, onPageChange));
  }

  const nextBtn = document.createElement('button');
  nextBtn.className = 'pagination-btn';
  nextBtn.textContent = '下一页';
  nextBtn.disabled = currentPage >= totalPages;
  nextBtn.addEventListener('click', () => {
    if (currentPage < totalPages) onPageChange(currentPage + 1);
  });

  pagination.appendChild(nextBtn);
  container.appendChild(pagination);
}

function createPageBtn(page, currentPage, onPageChange) {
  const btn = document.createElement('button');
  btn.className = 'pagination-btn' + (page === currentPage ? ' active' : '');
  btn.textContent = page;
  if (page !== currentPage) {
    btn.addEventListener('click', () => onPageChange(page));
  }
  return btn;
}
