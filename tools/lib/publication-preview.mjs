import { addUtcDays, todayIso, validIsoDate } from './guide-freshness.mjs';

// A deliberately limited release rehearsal. It changes only the date used to
// select publications, never the system clock or editorial freshness dates.
// GitHub Pages must always use the actual Moscow calendar date.
export const publicationAsOf = (actual = todayIso(), env = process.env) => {
  const preview = env.KRM_PUBLICATION_PREVIEW_DATE;
  if (!preview) return actual;
  if (env.GITHUB_ACTIONS !== 'true' || env.GITHUB_REF !== 'refs/heads/noviy-sait'
    || env.GITHUB_WORKFLOW !== 'Quality') {
    throw new Error('Предпросмотр будущих выпусков разрешён только в Quality ветки noviy-sait.');
  }
  if (!validIsoDate(preview) || !validIsoDate(actual) || preview > addUtcDays(actual, 1)) {
    throw new Error('Предпросмотр выпуска разрешён не более чем на один день вперёд по Москве.');
  }
  return preview > actual ? preview : actual;
};
