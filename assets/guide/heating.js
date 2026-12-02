(() => {
  const article = document.querySelector('.guide-compact');
  const button = article?.querySelector('[data-copy-application]');
  const template = article?.querySelector('#application-text');
  const status = article?.querySelector('[data-copy-status]');
  if (!button || !template || !status) return;
  button.hidden = false;
  button.addEventListener('click', async () => {
    const text = [...template.querySelectorAll('p')].map(p => p.textContent.trim()).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = 'Заявление скопировано.';
    } catch {
      const selection = window.getSelection();
      if (selection) {
        const range = document.createRange();
        range.selectNodeContents(template);
        selection.removeAllRanges();
        selection.addRange(range);
      }
      status.textContent = 'Автоматическое копирование недоступно. Текст можно выделить вручную или скачать файлом.';
    }
  });
  article.querySelector('a[href="#guide-toc"]')?.addEventListener('click', () => {
    const details = article.querySelector('#guide-toc details');
    if (details) details.open = true;
  });
})();
