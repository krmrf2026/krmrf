import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import process from 'node:process';

const ROOT = path.resolve(process.cwd());
const errors = [];
const publicationCount = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/pages.json'), 'utf8')).length;
const size = file => fs.statSync(path.join(ROOT, file)).size;
const gzipSize = file => zlib.gzipSync(fs.readFileSync(path.join(ROOT, file)), { level: 9 }).length;
const filesIn = (directory, extension) => fs.readdirSync(path.join(ROOT, directory))
  .filter(name => !extension || name.endsWith(extension))
  .map(name => `${directory}/${name}`);

const budgets = [
  ['data/search-index.json', 600_000, 150_000 + Math.max(0, publicationCount - 107) * 2_000],
  ['data/zones.geojson', 750_000, 100_000],
  ['archive/index.html', 145_000 + Math.max(0, publicationCount - 87) * 1_700, 25_000 + Math.max(0, publicationCount - 107) * 200],
  ['index.html', 45_000, 12_000]
];
for (const [file, rawBudget, gzipBudget] of budgets) {
  const raw = size(file);
  const gz = gzipSize(file);
  if (raw > rawBudget) errors.push(`${file}: ${raw} байт, бюджет ${rawBudget}`);
  if (gz > gzipBudget) errors.push(`${file} gzip: ${gz} байт, бюджет ${gzipBudget}`);
}

const jsFiles = filesIn('assets/js', '.js');
const cssFiles = filesIn('assets/css', '.css');
const statisticsJs = jsFiles.filter(file => /map-statistics(?:-core)?\.js$/.test(file));
const statisticsCss = cssFiles.filter(file => file.endsWith('page-map-statistics.css'));
const jsTotal = jsFiles.filter(file => !statisticsJs.includes(file)).reduce((sum, file) => sum + size(file), 0);
const cssTotal = cssFiles.filter(file => !statisticsCss.includes(file)).reduce((sum, file) => sum + size(file), 0);
if (jsTotal > 64_000) errors.push(`assets/js: суммарно по всем разделам ${jsTotal}, бюджет 64000`);
for (const page of ['index.html', 'reference/index.html', 'search/index.html', 'archive/index.html', 'map/index.html']) {
  const html = fs.readFileSync(path.join(ROOT, page), 'utf8');
  const scripts = new Set([...html.matchAll(/<script\b[^>]*\bsrc=["']\/(assets\/js\/[^"'?]+)(?:\?[^"']*)?["']/gi)].map(match => match[1]));
  const raw = [...scripts].reduce((sum, script) => sum + size(script), 0);
  if (raw > 55_000) errors.push(`${page}: собственные JS ${raw}, бюджет 55000`);
}
if (cssTotal > 35_000) errors.push(`assets/css: общий размер ${cssTotal}, бюджет 35000`);

// Full chain validation and the regional view remain a small transfer on phones.
if (statisticsJs.reduce((s, file) => s + size(file), 0) > 20000) errors.push('Статистика карты: JS превысил 20000 байт.');
if (statisticsJs.reduce((s, file) => s + gzipSize(file), 0) > 6000) errors.push('Статистика карты: JS gzip превысил 6000 байт.');
if (statisticsCss.reduce((s, file) => s + size(file), 0) > 3000) errors.push('Статистика карты: CSS превысил 3000 байт.');
if (size('data/map-statistics.json') > 5000000) errors.push('Статистика карты: JSON превысил 5 МБ.');

// Page-local guide assets are not loaded by the shared layout. Bound them separately.
for (const [file, rawLimit, gzipLimit] of [
  ['assets/guide/heating.css', 4500, 1500],
  ['assets/guide/heating.js', 2200, 900],
  ['assets/guide/pension.css', 3500, 1500],
  ['assets/guide/pension.js', 3000, 1500]
]) {
  if (fs.existsSync(path.join(ROOT, file)) && (size(file) > rawLimit || gzipSize(file) > gzipLimit)) {
    errors.push(`${file}: превышен отдельный бюджет практической памятки`);
  }
}

const runtimeJs = jsFiles.map(file => fs.readFileSync(path.join(ROOT, file), 'utf8')).join('\n');
if (/fetch\(['"]\/data\/pages\.json/.test(runtimeJs)) errors.push('Клиентский JavaScript не должен загружать data/pages.json.');
if (/cache\s*:\s*['"]no-store['"]/.test(runtimeJs)) errors.push('Клиентский JavaScript содержит cache: no-store.');
if (fs.existsSync(path.join(ROOT, 'assets/js/catalog.js'))) errors.push('Лишний assets/js/catalog.js должен быть удалён.');

const tinyImages = [];
const walkImages = directory => {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) walkImages(full);
    else if (entry.isFile() && fs.statSync(full).size < 100) tinyImages.push(path.relative(ROOT, full));
  }
};
walkImages(path.join(ROOT, 'assets/img'));
if (tinyImages.length) errors.push(`Подозрительно маленькие файлы изображений: ${tinyImages.join(', ')}`);

if (errors.length) {
  console.error('Бюджеты производительности не соблюдены:');
  console.error(errors.map(item => `• ${item}`).join('\n'));
  process.exit(1);
}
console.log(`Бюджеты соблюдены: search ${size('data/search-index.json')} байт (${gzipSize('data/search-index.json')} gzip), JS ${jsTotal}, CSS ${cssTotal}.`);

console.log(`Весь собственный JS: ${jsFiles.reduce((s,f)=>s+size(f),0)}; весь собственный CSS: ${cssFiles.reduce((s,f)=>s+size(f),0)}. Vendor/CDN/Метрика не входят в эти суммы. Это размеры, не полевые Core Web Vitals.`);
