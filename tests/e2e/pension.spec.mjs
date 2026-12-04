import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
const url='/news/reference/pensiya-stazh-lnr/';
const clean=s=>s.replace(/\s+/g,' ').trim();
for (const width of [320,390,768,1440]) {
  test(`Пенсионная памятка: ${width}px, быстрые действия и изображения`,async ({page})=>{
    await page.setViewportSize({width,height:844});
    await page.goto(url);
    await expect(page.locator('h1')).toContainText('стаж пропал');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await page.locator('#korotko').evaluate(e=>e.getBoundingClientRect().top+scrollY)).toBeLessThan(1100);
    await expect(page.locator('.article-quick-links a')).toHaveCount(4);
    await page.locator('#guide-toc summary').click();
    await expect(page.locator('#guide-toc details')).toHaveAttribute('open','');
    await page.locator('.article-quick-links a[href="#application"]').click();
    await expect(page).toHaveURL(/#application$/);
    await expect(page.locator('article img')).toHaveCount(2);
    await expect(page.locator('.article-cover img')).toHaveAttribute('src', /cover-pension\.webp$/);
    expect(await page.locator('.article-cover img').evaluate(async e=>{await e.decode();return e.naturalWidth/e.naturalHeight;})).toBeGreaterThan(1.8);
    for (const img of await page.locator('article img').all()) {
      await img.scrollIntoViewIfNeeded();
      expect(await img.evaluate(async e=>{await e.decode();return e.naturalWidth;})).toBeGreaterThan(0);
    }
  });
}
test('Расчёт ИПК: обычные, дробные, граничные и ошибочные значения',async ({page})=>{
  await page.goto(url);
  const input=page.locator('#pension-points'),result=page.locator('#pension-result');
  for(const [v,expected] of [['0','0,00 ₽/мес.'],['5','783,80 ₽/мес.'],['10','1 567,60 ₽/мес.'],['0.5','78,38 ₽/мес.'],['40','6 270,40 ₽/мес.']]){
    await input.fill(v);expect(clean(await result.innerText())).toBe(expected);
  }
  for (const v of ['-1','41','','0.001']) {await input.fill(v);await expect(result).toHaveText('Введите число от 0 до 40.');}
});
test('Заявление: копирование, отказ буфера, скачивание, печать',async ({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{if(window.__denyCopy)throw Error('denied');window.__copied=t;}}});
    window.print=()=>{window.__printed=document.body.classList.contains('pension-print');};
  });
  await page.goto(url);
  await page.locator('[data-copy-application]').click();
  await expect(page.locator('[data-copy-status]')).toHaveText('Заявление скопировано.');
  const copied=await page.evaluate(()=>window.__copied);
  const pending=page.waitForEvent('download');
  await page.getByRole('link',{name:'Скачать заявление (TXT)'}).click();
  const download=await pending;
  expect((await fs.readFile(await download.path(),'utf8')).trim()).toBe(copied);
  await page.evaluate(()=>window.__denyCopy=true);
  await page.locator('[data-copy-application]').click();
  await expect(page.locator('[data-copy-status]')).toContainText('недоступно');
  await page.locator('[data-print-application]').click();
  expect(await page.evaluate(()=>window.__printed)).toBe(true);
  expect(await page.evaluate(()=>document.body.classList.contains('pension-print'))).toBe(false);
});
test('Памятка без JS: содержание, таблица ИПК и скачивание остаются',async ({browser,baseURL})=>{
  const ctx=await browser.newContext({javaScriptEnabled:false,baseURL});
  try {const page=await ctx.newPage();await page.goto(url);await expect(page.locator('[data-pension-controls]')).toBeHidden();await expect(page.getByRole('link',{name:'Скачать заявление (TXT)'})).toBeVisible();await page.locator('#guide-toc summary').click();await expect(page.locator('#guide-toc details')).toHaveAttribute('open','');}finally{await ctx.close();}
});
