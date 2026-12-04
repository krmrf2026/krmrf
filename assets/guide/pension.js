(() => {
  const article = document.querySelector('.pension-guide');
  if (!article) return;
  const controls = article.querySelector('[data-pension-controls]');
  const input = article.querySelector('#pension-points');
  const output = article.querySelector('#pension-result');
  // Use integer kopecks, and hundredths of an IPC, to avoid binary rounding artifacts.
  const format = new Intl.NumberFormat('ru-RU', {minimumFractionDigits:2,maximumFractionDigits:2});
  if (controls && input && output) {
    controls.hidden = false;
    const update = () => {
      const n = input.valueAsNumber;
      if (!Number.isFinite(n) || !input.validity.valid || n < 0 || n > 40) {
        output.textContent = 'Введите число от 0 до 40.';
        return;
      }
      output.textContent = format.format(Math.round(Math.round(n * 100) * 15676 / 100) / 100) + ' ₽/мес.';
    };
    input.addEventListener('input', update);
    update();
  }
  const print = article.querySelector('[data-print-application]');
  if (print) {
    print.hidden = false;
    window.addEventListener('afterprint', () => document.body.classList.remove('pension-print'));
    print.addEventListener('click', () => {
      document.body.classList.add('pension-print');
      try { window.print(); } finally { document.body.classList.remove('pension-print'); }
    });
  }
})();
