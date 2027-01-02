// Lager tv/filer.json: det appen henter med en gang noen velger et sted å spille alene, med størrelsen. Se tv/alene.js.
// node verden/verktoy/tvfiler.cjs   Kjør den på nytt når The Colosseum eller Build to survive får nye moduler. En fil som mangler her, hentes som før.
const fs = require('fs'), http = require('http'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2' };

(async () => {
  const web = http.createServer((q, r) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
    fs.readFile(file, (error, body) => { r.writeHead(error ? 404 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'application/octet-stream' }); r.end(body); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const lists = {};
  for (const place of ['gladiator', 'overlev']) {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const seen = new Set();
    await page.route('**/tv/filer.json', (r) => r.abort()); // ellers ville den gamle lista bestemt
    page.on('request', (q) => { const { pathname } = new URL(q.url()); if (/verden\/tv(alene|blikk)/.test(q.frame().url()) && /\.(js|glb|webp|json|woff2)$/.test(pathname)) seen.add(pathname.slice(1)); });
    await page.goto(`http://localhost:${web.address().port}/tv/#alene`);
    await page.click(`[data-alene=${place}]`);
    await page.click('[data-ape=kiki]');
    await page.waitForFunction(() => document.querySelector('#midten')?.classList.contains('levende'), null, { timeout: 180000 });
    lists[place] = [...seen].filter((f) => fs.existsSync(path.join(ROOT, f)) && !/spiller-(kiki|brole|saki)|fange-|dansere?/.test(f)); // figuren til den man velger, kommer når den er valgt
    await page.close();
  }
  await browser.close();
  web.close();
  const row = (f) => [f, fs.statSync(path.join(ROOT, f)).size];
  const both = lists.gladiator.filter((f) => lists.overlev.includes(f));
  const out = { felles: both, gladiator: lists.gladiator.filter((f) => !both.includes(f)), overlev: lists.overlev.filter((f) => !both.includes(f)) };
  fs.writeFileSync(path.join(ROOT, 'tv/filer.json'), `{\n${Object.entries(out).map(([k, l]) => ` ${JSON.stringify(k)}: ${JSON.stringify(l.map(row))}`).join(',\n')}\n}\n`);
  for (const [k, l] of Object.entries(out)) console.log(k, l.length, 'filer', (l.reduce((n, f) => n + row(f)[1], 0) / 1e6).toFixed(1), 'MB');
})();
