import { INACTIVE_GUIDE_STATUSES, todayIso } from './guide-freshness.mjs';

// Dates of publication remain the ordering key for the archive and news.
// Open case files are maintained over time: their last substantive revision wins.
export const HOME_LIMITS = Object.freeze({ important: 3, assessment: 1, kremennaya: 3, guide: 3, dossier: 2 });

export const sortNewest = (a, b) => String(b.datePublished || '').localeCompare(String(a.datePublished || ''))
  || String(a.title || '').localeCompare(String(b.title || ''), 'ru')
  || String(a.url || '').localeCompare(String(b.url || ''));

export const sortRecentlyUpdated = (a, b) => String(b.dateModified || b.datePublished || '')
  .localeCompare(String(a.dateModified || a.datePublished || '')) || sortNewest(a, b);

const isNews = item => item.type === 'article' || item.type === 'guide';

export const homeFallback = (pages, group) => {
  if (group === 'assessment') return pages.filter(item => item.type === 'assessment');
  if (group === 'kremennaya') return pages.filter(item => item.section === 'kremennaya');
  if (group === 'guide') return pages.filter(item => item.type === 'guide');
  if (group === 'dossier') return pages.filter(item => item.type === 'dossier');
  if (group === 'important') return pages.filter(isNews);
  return [];
};

// Existing priorities can break a same-day tie, but never outrank a later publication.
export const selectHome = (pages, group, excludedUrls = new Set(), asOf = todayIso()) => {
  const priority = item => {
    const n = item.home?.[group];
    return Number.isInteger(n) && n > 0 ? n : Number.MAX_SAFE_INTEGER;
  };
  const order = group === 'dossier' ? sortRecentlyUpdated : (a, b) =>
    b.datePublished.localeCompare(a.datePublished) || priority(a) - priority(b) || sortNewest(a, b);
  const seen = new Set(excludedUrls);
  return homeFallback(pages, group)
    .filter(item => item.datePublished <= asOf && !INACTIVE_GUIDE_STATUSES.has(item.reviewStatus))
    .sort(order).filter(item => {
      if (seen.has(item.url)) return false;
      seen.add(item.url);
      return true;
    }).slice(0, HOME_LIMITS[group] || 3);
};

export const selectItems = (pages, key) => {
  if (key === 'news') return pages.filter(isNews).sort(sortNewest);
  if (key.startsWith('section:')) return pages.filter(item => item.section === key.slice(8)).sort(sortNewest);
  if (key.startsWith('type:')) return pages.filter(item => item.type === key.slice(5))
    .sort(key === 'type:dossier' ? sortRecentlyUpdated : sortNewest);
  if (key.startsWith('chronicle:')) return pages.filter(item => item.section === key.slice(10)).sort(sortNewest);
  return [];
};
