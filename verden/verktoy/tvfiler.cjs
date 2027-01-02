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
    const seen = new Set(), first = new Set();
    let built = false;
    page.on('console', (m) => { if (m.text() === 'rammen er bygd') built = true; });
    await page.addInitScript(() => addEventListener('message', (e) => { if (e.data?.alene?.t === 'bygd') console.log('rammen er bygd'); }));
    await page.route('**/tv/filer.json', (r) => r.abort()); // ellers ville den gamle lista bestemt
    page.on('request', (q) => { const { pathname } = new URL(q.url()); if (/verden\/tv(alene|blikk)/.test(q.frame().url()) && /\.(js|glb|webp|json|woff2)$/.test(pathname)) { seen.add(pathname.slice(1)); if (!built && /tvalene/.test(q.frame().url())) first.add(pathname.slice(1)); } });
    await page.goto(`http://localhost:${web.address().port}/tv/#alene`);
    await page.click(`[data-alene=${place}]`);
    await page.click('[data-ape=kiki]');
    await page.waitForFunction(() => document.querySelector('#midten')?.classList.contains('levende'), null, { timeout: 180000 });
    const good = [...seen].filter((f) => fs.existsSync(path.join(ROOT, f)) && !/spiller-(kiki|brole|saki)|fange-|dansere?/.test(f)); // figuren til den man velger, kommer når den er valgt
    const row = (f) => [f, fs.statSync(path.join(ROOT, f)).size];
    const fight = good.filter((f) => first.has(f) && !/\.webp$/.test(f)); // den skjulte kampen har ingen bilder
    lists[place] = { kamp: fight.map(row), bilde: good.filter((f) => !fight.includes(f)).map(row) };
    await page.close();
  }
  await browser.close();
  web.close();
  fs.writeFileSync(path.join(ROOT, 'tv/filer.json'), `{\n${Object.entries(lists).map(([k, l]) => ` ${JSON.stringify(k)}: ${JSON.stringify(l)}`).join(',\n')}\n}\n`);
  for (const [k, l] of Object.entries(lists)) for (const [what, files] of Object.entries(l)) console.log(k, what, files.length, 'filer', (files.reduce((n, [, size]) => n + size, 0) / 1e6).toFixed(1), 'MB');
})();
