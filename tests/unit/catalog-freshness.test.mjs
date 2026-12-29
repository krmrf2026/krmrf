import test from 'node:test';
import assert from 'node:assert/strict';
import { selectHome, selectItems } from '../../tools/lib/catalog.mjs';
import { yearReview2026, syncYearCardStyle } from '../../tools/lib/year-review-2026.mjs';
import { publicationAsOf } from '../../tools/lib/publication-preview.mjs';
import { laterChronicle, syncChronicleStatus } from '../../tools/lib/chronicle-status.mjs';
import { dossierEventIssues, renderDossierEvents } from '../../tools/lib/dossier-events.mjs';
import { requiresReview, guideFreshnessState } from '../../tools/lib/guide-freshness.mjs';

const dossier = (id, published, modified, home) => ({ id, url: `/${id}/`, title: id, type: 'dossier', section: 'warcrimes', datePublished: published, dateModified: modified, home });

test('editing the oldest case file promotes it past legacy pins on home and in the dossier index', () => {
  const pages = [dossier('bus', '2026-08-28', '2026-08-28', { dossier: 1 }),
    dossier('starobelsk', '2026-05-22', '2026-10-25', { dossier: 2 }),
    dossier('kremennaya', '2026-06-30', '2026-11-07')];
  assert.deepEqual(selectHome(pages, 'dossier').map(item => item.id), ['kremennaya', 'starobelsk']);
  assert.deepEqual(selectItems(pages, 'type:dossier').map(item => item.id), ['kremennaya', 'starobelsk', 'bus']);
  pages.push(dossier('new', '2026-11-08', '2026-11-08'));
  assert.deepEqual(selectHome(pages, 'dossier').map(item => item.id), ['new', 'kremennaya']);
});

test('ties are stable; other home groups retain editorial priorities and exclude duplicates', () => {
  const pages = [dossier('older', '2026-05-22', '2026-11-07'), dossier('newer', '2026-08-28', '2026-11-07')];
  assert.deepEqual(selectHome(pages, 'dossier').map(item => item.id), ['newer', 'older']);
  const article = { ...pages[0], type: 'article', section: 'kremennaya', home: { important: 1 } };
  assert.equal(selectHome([...pages, article], 'important')[0], article);
  assert.equal(selectHome([...pages, article], 'important', new Set([article.url])).length, 0);
});

test('historical articles point to the latest member of their series without changing publication dates or body', () => {
  const old = { id: 'old', type: 'article', chronicleSeries: 'kremennaya-state', datePublished: '2026-05-01', dateModified: '2026-10-25' };
  const current = { ...old, id: 'now', url: '/now/', title: 'Город <сегодня>', datePublished: '2026-10-28' };
  const unrelated = { ...current, id: 'holiday', url: '/holiday/', title: 'Праздник', datePublished: '2026-11-04', chronicleSeries: undefined };
  assert.equal(laterChronicle(old, [old, current, unrelated]), current);
  const html = '<article><header class="article-header"><h1>Архив</h1></header><p>Исходный текст.</p></article>';
  const before = structuredClone(old);
  const updated = syncChronicleStatus(html, old, [old, current, unrelated]);
  assert.match(updated, /href="\/now\/"/);
  assert.match(updated, /Город &lt;сегодня&gt;/);
  assert.ok(updated.includes('<p>Исходный текст.</p>'));
  assert.deepEqual(old, before);
  assert.equal(syncChronicleStatus(updated, old, [old, current, unrelated]), updated);
  assert.equal(syncChronicleStatus(updated, old, [old]), html);
});

test('dossiers are reviewed on events, not calendar age', () => {
  const item = { type: 'dossier', reviewedAt: '2026-11-07', dateModified: '2026-11-07', reviewAfter: '2026-12-07', reviewStatus: 'current' };
  assert.equal(requiresReview(item), true);
  assert.equal(guideFreshnessState(item, '2026-12-08').state, 'current');
  assert.equal(guideFreshnessState({...item, dateModified:'2026-12-09'}, '2026-12-10').state, 'unreviewed');
  assert.equal(item.reviewedAt, '2026-11-07');
});

const sourceEvent = () => ({ id: 'a', dossierId: 'case', reportedAt: '2026-09-25', occurredOn: '2026-09-06', verifiedAt: '2026-11-07',
  place: 'Округ', summary: 'Сообщение о погибшей.', attribution: 'Заявление источника.', sources: [{ url: 'https://example.org/report', label: 'Источник' }] });
const casePage = dossier('case', '2026-06-30', '2026-11-07');

test('case events preserve the difference between event and report dates and reject invalid evidence', () => {
  const event = sourceEvent();
  assert.deepEqual(dossierEventIssues({ schemaVersion: 1, events: [event] }, [casePage], '2026-11-07'), []);
  const rendered = renderDossierEvents([event]);
  assert.match(rendered, /25\.09\.2026/);
  assert.match(rendered, /Событие: 06\.09\.2026/);
  for (const patch of [{ id: '' }, { occurredOn: '2026-09-26' }, { reportedAt: '2026-11-08' },
    { sources: [{ url: 'https://krmrf.ru/own-report/', label: 'Самоссылка' }] }, { dossierId: 'unknown' }]) {
    assert.ok(dossierEventIssues({ schemaVersion: 1, events: [{ ...event, ...patch }] }, [casePage], '2026-11-07').length);
  }
  assert.ok(dossierEventIssues({ schemaVersion: 1, events: [event, event] }, [casePage], '2026-11-07').some(issue => issue.includes('уникальный')));
  assert.ok(dossierEventIssues({ schemaVersion: 1, events: [event] }, [{ ...casePage, dateModified: '2026-10-01' }], '2026-11-07').some(issue => issue.includes('dateModified')));
});

test('recent news wins over old pins and does not repeat in the next home rows', () => {
  const page = (id, day, type = 'article', extra = {}) => ({
    id, url: '/' + id + '/', type, section: 'kremennaya', datePublished: '2026-12-' + day, ...extra
  });
  const pages = [
    page('old', '01', 'article', { home: { important: 1, kremennaya: 1 } }),
    page('new', '18'), page('second', '16', 'guide'),
    page('same-day', '16', 'guide', { home: { important: 2 } }),
    page('other', '11'), page('future', '21'), page('assessment', '19', 'assessment', { section: 'assessment' }),
    page('archived', '20', 'guide', { reviewStatus: 'archived' }),
    page('replaced', '20', 'guide', { reviewStatus: 'superseded' })
  ];
  const before = structuredClone(pages);
  const top = selectHome(pages, 'important', new Set(), '2026-12-20');
  assert.deepEqual(top.map(x => x.id), ['new', 'same-day', 'second']);
  const used = new Set(top.map(x => x.url));
  assert.deepEqual(selectHome(pages, 'kremennaya', used, '2026-12-20').map(x => x.id), ['other', 'old']);
  assert.deepEqual(selectHome(pages, 'guide', used, '2026-12-20'), []);
  assert.deepEqual(pages, before);
  assert.equal(selectHome(pages, 'important', new Set(), '2026-12-21')[0].id, 'future');
});

test('year review shares catalog dates, current issue, and links only to published peers', () => {
  const pages = [
    { id: 'one', url: '/one/', datePublished: '2026-12-16' },
    { id: 'two', url: '/two/', datePublished: '2026-12-18' }
  ];
  const plan = [...pages.map(p => ({ id: p.id, title: p.id })),
    { title: 'three', plannedDate: '2026-12-23' }, { title: 'four' }];
  const fixture = '<span class="yr-edition"><span>Выпуск 00 / 02</span></span>' +
    '<p class="meta article-meta"><strong>Опубликовано:</strong> <time datetime="2026-12-19">19.12.2026</time>' +
    '<br/>Данные по 16 декабря</p><ol class="yr-cycle-list">19 декабря</ol>';
  const { sync } = yearReview2026(plan, pages, '2026-12-20');
  for (const [index, page] of pages.entries()) {
    const html = sync(fixture, page);
    assert.equal(sync(html, page), html);
    assert.ok(html.includes('Выпуск 0' + (index + 1) + ' / 04'));
    assert.ok(html.includes('datetime="' + page.datePublished + '">' + page.datePublished.split('-').reverse().join('.')));
    assert.ok(html.includes('Данные по 16 декабря'));
    assert.doesNotMatch(html, /19 декабря|19\.12\.2026/);
    assert.deepEqual([...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]), [pages[1 - index].url]);
    assert.deepEqual([...html.split('<ol')[1].matchAll(/datetime="([^"]+)">([^<]+)/g)].map(m => m.slice(1)),
      [['2026-12-16', '16 декабря'], ['2026-12-18', '18 декабря'], ['2026-12-23', '23 декабря']]);
    const rows = html.match(/<li\b.*?<\/li>/g);
    assert.equal(rows.length, 4);
    assert.ok(rows[index].includes('aria-current="step"'));
    assert.ok(rows[3].includes('дата уточняется'));
    assert.doesNotMatch(rows[3], /<time/);
  }
  assert.equal(sync(fixture, { id: 'other' }), fixture);
  assert.throws(() => yearReview2026(plan, pages.slice(0, 1), '2026-12-20'));
  assert.throws(() => yearReview2026([...plan, plan[0]], pages, '2026-12-20'));
  assert.throws(() => yearReview2026(plan, pages, '2026-12-17'));
  const updated = yearReview2026(plan, [pages[0], { ...pages[1], datePublished: '2026-12-17' }], '2026-12-20');
  assert.match(updated.sync(fixture, pages[0]), /datetime="2026-12-17">17 декабря/);
});

test('the cover stylesheet is only present while an index shows special issues', () => {
  const head = '<link href="/assets/css/page-index.css?v=x" rel="stylesheet"/>\n';
  const card = '<article data-year-issue="02 / 06"></article>';
  const styled = syncYearCardStyle(head + card);
  assert.match(styled, /year-review-2026-cards\.css/);
  assert.equal(syncYearCardStyle(styled), styled);
  assert.equal(syncYearCardStyle(styled.replace(card, '')), head);
});

test('preview admits the next Moscow day only in noviy-sait Quality and expires automatically', () => {
  const actual = '2026-12-29';
  const preview = '2026-12-30';
  const env = { GITHUB_ACTIONS: 'true', GITHUB_REF: 'refs/heads/noviy-sait',
    GITHUB_WORKFLOW: 'Quality', KRM_PUBLICATION_PREVIEW_DATE: preview };
  assert.equal(publicationAsOf(actual, {}), actual);
  assert.equal(publicationAsOf(actual, env), preview);
  assert.equal(publicationAsOf(preview, env), preview);
  assert.equal(publicationAsOf('2026-12-31', env), '2026-12-31');
  for (const override of [
    { GITHUB_REF: 'refs/heads/main' },
    { GITHUB_REF: 'refs/heads/other' },
    { GITHUB_WORKFLOW: 'Deploy GitHub Pages' },
    { GITHUB_ACTIONS: undefined },
    { KRM_PUBLICATION_PREVIEW_DATE: '2026-12-31' },
    { KRM_PUBLICATION_PREVIEW_DATE: '2026-02-30' }
  ]) assert.throws(() => publicationAsOf(actual, { ...env, ...override }));
  const pages = [{ id: 'five', title: 'Issue 05', url: '/five/',
    type: 'article', datePublished: preview }];
  const plan = [{ id: 'five', title: 'Issue 05' }];
  assert.throws(() => yearReview2026(plan, pages, publicationAsOf(actual, {})), /Будущий выпуск/);
  assert.equal(yearReview2026(plan, pages, publicationAsOf(actual, env)).published.get('five'), '01 / 01');
  assert.deepEqual(selectHome(pages, 'important', new Set(), publicationAsOf(actual, {})), []);
  assert.deepEqual(selectHome(pages, 'important', new Set(), publicationAsOf(actual, env)), pages);
});
