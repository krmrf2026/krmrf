import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const url = '/news/reference/pereraschet-otoplenie-lnr/';
for (const width of [320, 390, 768, 1440]) {
  test(`Памятка об отоплении: ${width}px, навигация и заявление`, async ({ page, context }) => {
    await page.setViewportSize({ width, height: width < 500 ? 844 : 900 });
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto(url);
    await expect(page.locator('.guide-compact')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    expect(await page.locator('.article-quick-links').evaluate(el => el.getBoundingClientRect().top)).toBeLessThan(844);
    await expect(page.locator('#guide-toc details')).not.toHaveAttribute('open', '');
    await page.locator('#guide-toc summary').click();
    await expect(page.locator('#guide-toc details')).toHaveAttribute('open', '');
    await page.locator('.article-quick-links a[href="#zayavlenie"]').click();
    await expect(page).toHaveURL(/#zayavlenie$/);
    await page.locator('[data-copy-application]').click();
    await expect(page.locator('[data-copy-status]')).toHaveText('Заявление скопировано.');
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    const pending = page.waitForEvent('download');
    await page.getByRole('link', { name: 'Скачать заявление (TXT)' }).click();
    const download = await pending;
    expect((await fs.readFile(await download.path(), 'utf8')).trim()).toBe(copied);
    for (const image of await page.locator('article img').all()) {
      await image.scrollIntoViewIfNeeded();
      expect(await image.evaluate(async el => { await el.decode(); return el.naturalWidth; })).toBeGreaterThan(0);
    }
  });
}
test('Памятка без JavaScript: оглавление и скачивание доступны', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ javaScriptEnabled: false, baseURL });
  try {
    const page = await context.newPage();
    await page.goto(url);
    await expect(page.locator('[data-copy-application]')).toBeHidden();
    await expect(page.getByRole('link', { name: 'Скачать заявление (TXT)' })).toBeVisible();
    await page.locator('#guide-toc summary').click();
    await expect(page.locator('#guide-toc details')).toHaveAttribute('open', '');
  } finally { await context.close(); }
});
