// Lager bilder/pakker.webp, bildene av pakkene i butikken: én rad for hver pakke, med hele pakken først og så alt som er i den. Rekkefølgen er den samme som i butikk.js.
// node verden/verktoy/pakkebilder.cjs   (trenger playwright)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };

(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(b); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(`http://localhost:${server.address().port}/verden/verktoy/bokbilder.html`);
  await page.waitForFunction(() => window.ready);
  const url = await page.evaluate(async () => {
    const { PACKS, inside } = await import('../pakker.js');
    const CELL = 192;
    const rows = PACKS.map((p) => [`ting-${p.id}`, ...inside(p.id).map((i) => (i.kind ? `del-${i.kind}` : `ting-${i.id}`))]);
    const canvas = Object.assign(document.createElement('canvas'), { width: CELL * Math.max(...rows.map((r) => r.length)), height: CELL * rows.length });
    const pen = canvas.getContext('2d');
    for (const [y, row] of rows.entries()) for (const [x, id] of row.entries()) {
      const image = new Image();
      image.src = await window.shot(id, CELL);
      await image.decode();
      pen.drawImage(image, x * CELL, y * CELL);
    }
    return canvas.toDataURL('image/webp', 0.9);
  });
  fs.writeFileSync(path.join(ROOT, 'verden/bilder/pakker.webp'), Buffer.from(url.split(',')[1], 'base64'));
  await browser.close();
  server.close();
})();
