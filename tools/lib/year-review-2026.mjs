import { escapeHtml } from './html-fragments.mjs';
import { todayIso, validIsoDate } from './guide-freshness.mjs';

const pad = value => String(value).padStart(2, '0');
const dayMonth = new Intl.DateTimeFormat('ru-RU', {
  day: 'numeric', month: 'long', timeZone: 'UTC'
});

// Only the editorial plan defines the order. An issue gets its URL and real
// publication date from the catalog, never from an old announcement.
export const yearReview2026 = (plan, pages, asOf = todayIso()) => {
  if (!Array.isArray(plan) || !plan.length) throw new Error('Отсутствует план спецвыпусков');
  const catalog = new Map(pages.map(page => [page.id, page]));
  const published = new Map();
  const total = pad(plan.length);
  const issues = plan.map(({ id, title, subtitle, plannedDate }, index) => {
    const number = pad(index + 1);
    const page = id ? catalog.get(id) : null;
    if (id && (!page || !page.url || !validIsoDate(page.datePublished) || published.has(id))) throw new Error('Проверьте ID спецвыпуска ' + number);
    const date = page ? page.datePublished : plannedDate;
    if (!title || (date != null && !validIsoDate(date))) throw new Error('Проверьте план выпуска ' + number);
    if (page && date > asOf) throw new Error('Будущий выпуск ' + number + ' должен оставаться в плане без ID');
    if (page) published.set(id, number + ' / ' + total);
    return { number, date, page, title: escapeHtml(title), subtitle: escapeHtml(subtitle || '') };
  });

  const list = id => issues.map(({ number, date, page, title, subtitle }) => {
    const current = page?.id === id;
    const when = date ? `<time datetime="${date}">${dayMonth.format(new Date(date))}</time>` : '';
    const name = page && !current ? `<a href="${escapeHtml(page.url)}">${title}</a>` : `<strong>${title}</strong>`;
    const status = current ? 'Вы читаете этот выпуск' : page ? 'Опубликовано'
      : date ? 'Запланировано' : 'Запланировано · дата уточняется';
    return `<li${current ? ' aria-current="step"' : ''}><span class="yr-cycle-no" aria-hidden="true">${number}</span><div>${when}${name}${subtitle ? '<span>' + subtitle + '</span>' : ''}<small>${status}</small></div></li>`;
  }).join('\n');

  const sync = (html, page) => {
    const issue = published.get(page.id);
    if (!issue) return html;
    const slot = /<ol class="yr-cycle-list">[\s\S]*?<\/ol>/g;
    const heading = /(<span class="yr-edition">[\s\S]*?<span>Выпуск )\d+\s*\/\s*\d+(<\/span>)/;
    const publication = /(<(?:p|dl) class="[^"]*\barticle-meta\b[^"]*">\s*<strong>(?:Дата|Опубликовано):<\/strong>\s*)<time\b[^>]*>[^<]*<\/time>/;
    if (html.match(slot)?.length !== 1 || !heading.test(html) || !publication.test(html)) {
      throw new Error(page.id + ': проверьте номер, дату и список выпусков серии');
    }
    const date = page.datePublished;
    return html.replace(heading, (_, start, end) => start + issue + end)
      .replace(publication, (_, start) => start + `<time datetime="${date}">${date.split('-').reverse().join('.')}</time>`)
      .replace(slot, () => `<ol class="yr-cycle-list">\n${list(page.id)}\n</ol>`);
  };
  return { published, sync };
};

const cardStyle = '<link href="/assets/guide/year-review-2026-cards.css?v=1.0" rel="stylesheet"/>';
export const syncYearCardStyle = html => {
  const clean = html.replace(/<link href="\/assets\/guide\/(?:road-home-2026-card|year-review-2026-cards)\.css\?v=[^"]*" rel="stylesheet"\/>\n?/g, '');
  return clean.includes('data-year-issue="')
    ? clean.replace(/<link href="\/assets\/css\/page-index\.css[^"]*" rel="stylesheet"\/>/, tag => tag + '\n' + cardStyle)
    : clean;
};
