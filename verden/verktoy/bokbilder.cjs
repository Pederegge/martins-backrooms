// Lager bilder/bokbilder-20.webp og samlebok-bilder.js, bildene i samleboka. Kjøres når noe nytt er lagt til i samlebok-liste.js.
// node verden/verktoy/bokbilder.cjs [mappe] [id ...]   (trenger playwright)
// Uten id lages bare de som mangler. Steder, venner og spill kan ikke lages her: legg <id>.png i mappa. Finnes en fil der, går den foran.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const [SHEET, LIST] = ['bilder/bokbilder-20.webp', 'samlebok-bilder.js'].map((f) => path.join(ROOT, 'verden', f));
const [folder, ...only] = process.argv.slice(2);

(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(b); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(e.message));
  page.on('console', (m) => m.type() === 'error' && console.log(m.text().slice(0, 600)));
  await page.goto(`http://localhost:${server.address().port}/verden/verktoy/bokbilder.html`);
  await page.waitForFunction(() => window.ready);
  const { ids, old, CELL, COLUMNS } = await page.evaluate(async () => {
    const [{ ICONS }, { SHOWN, CELL, COLUMNS }] = await Promise.all([import('../samlebok-liste.js'), import('../samlebok-bilder.js')]);
    return { ids: ICONS, old: SHOWN, CELL, COLUMNS };
  });
  const got = {};
  const missing = [];
  for (const id of ids) {
    const file = folder && path.join(folder, `${id}.png`);
    if (file && fs.existsSync(file)) got[id] = `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
    else if (only.includes(id) || !old.includes(id)) {
      const url = await page.evaluate(([id, cell]) => window.shot(id, cell), [id, CELL]).catch((e) => { console.log(id, e.message.slice(0, 400)); return null; });
      if (url) got[id] = url;
      else if (!old.includes(id)) missing.push(id);
    }
  }
  const have = ids.filter((id) => got[id] || old.includes(id));
  const before = old.length ? `data:image/webp;base64,${fs.readFileSync(SHEET).toString('base64')}` : null;
  const url = await page.evaluate(async ([have, got, old, before, CELL, COLUMNS]) => {
    const load = async (src) => { const i = new Image(); i.src = src; await i.decode(); return i; };
    const sheet = before && await load(before);
    const canvas = Object.assign(document.createElement('canvas'), { width: CELL * COLUMNS, height: CELL * Math.ceil(have.length / COLUMNS) });
    const pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    for (const [i, id] of have.entries()) {
      const to = [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL, CELL, CELL];
      if (got[id]) pen.drawImage(await load(got[id]), ...to);
      else { const k = old.indexOf(id); pen.drawImage(sheet, (k % COLUMNS) * CELL, Math.floor(k / COLUMNS) * CELL, CELL, CELL, ...to); }
    }
    return canvas.toDataURL('image/webp', 0.86);
  }, [have, got, old, before, CELL, COLUMNS]);
  fs.writeFileSync(SHEET, Buffer.from(url.split(',')[1], 'base64'));
  const rows = [];
  for (let i = 0; i < have.length; i += COLUMNS) rows.push(`  ${have.slice(i, i + COLUMNS).map((id) => `'${id}'`).join(', ')},`);
  fs.writeFileSync(LIST, `// Laget av verktoy/bokbilder.cjs. Bildene i bilder/bokbilder-20.webp, i rekkefølgen de ligger.\nexport const [CELL, COLUMNS] = [${CELL}, ${COLUMNS}];\nexport const SHOWN = [\n${rows.join('\n')}\n];\n`);
  console.log(`${have.length} bilder, ${Math.round(fs.statSync(SHEET).size / 1024)} kB. Mangler: ${missing.join(', ') || 'ingen'}`);
  await browser.close();
  server.close();
})();
