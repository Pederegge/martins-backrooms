// Lager bilder/butikk-2.webp og bilder/trofeer-1.webp, bildene av tingene i butikken og av troféene, som ikke kan kjøpes, ved å ta bilder av apen med hver ting på. Kjøres når noe i varer.js, pynt-paa.js eller drakt.js er endret.
// node verden/verktoy/butikkbilder.cjs [trofeer]   (trenger playwright). Med trofeer lages bare det arket.
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const [CELL, COLUMNS] = [192, 5];
// Utsnittet for hver slags ting: [midten i høyden, avstanden, høyden på kameraet], og hvor mye apen er snudd.
const VIEWS = {
  face: { view: [0.79, 1.2, 0.83], turn: 0.3 }, suit: { view: [0.56, 2.3, 0.75], turn: 0.35 },
  hat: { view: [0.9, 1.5, 0.92], turn: 0.3 },
  hands: { view: [0.05, 0.85, 0.2], turn: 0.5, side: 0.33 }, buddy: { view: [0.1, 0.52, 0.2], turn: 0.5 },
};
const OWN = { salamander: { view: [0.04, 0.5, 0.24], turn: 0.7 }, drage: { view: [0.115, 0.56, 0.2], turn: 0.35 }, romling: { view: [0.13, 0.66, 0.2], turn: 0.35 } };

(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(b); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.log(e.message));
  await page.goto(`http://localhost:${server.address().port}/verden/verktoy/drakter.html`);
  await page.waitForFunction(() => window.ready);
  for (const [list, file] of [['SHELF', 'butikk-2'], ['TROPHIES', 'trofeer-1']].slice(process.argv.includes('trofeer') ? 1 : 0)) {
  const url = await page.evaluate(async ([VIEWS, OWN, CELL, COLUMNS, list]) => {
    const GOODS = (await import('../varer.js'))[list];
    const canvas = Object.assign(document.createElement('canvas'), { width: CELL * COLUMNS, height: CELL * Math.ceil(GOODS.length / COLUMNS) });
    const pen = canvas.getContext('2d');
    for (const [i, good] of GOODS.entries()) {
      const [x, y] = [(i % COLUMNS) * CELL, Math.floor(i / COLUMNS) * CELL];
      if (good.slot === 'trail') { // sporene er tegnet, for de finnes bare i bevegelse
        pen.save(); pen.beginPath(); pen.rect(x, y, CELL, CELL); pen.clip();
        for (let k = 0; k < 9; k++) {
          const t = k / 8;
          const [px, py, r] = [x + 26 + 140 * t, y + 150 - 110 * t ** 1.4 + 16 * Math.sin(k * 2.3), 8 + 17 * t];
          pen.beginPath();
          if (good.id === 'bobler') {
            pen.arc(px, py, r, 0, 7);
            pen.fillStyle = 'rgba(150, 220, 255, .18)'; pen.fill();
            pen.lineWidth = 4; pen.strokeStyle = k % 2 ? '#8fdcff' : '#ffc4ef'; pen.stroke();
            pen.beginPath(); pen.arc(px - r * 0.38, py - r * 0.4, r * 0.2, 0, 7); pen.fillStyle = '#fff'; pen.fill();
          } else if (good.id === 'sommerfugler') {
            if (k % 2) continue;
            pen.save(); pen.translate(px, py); pen.rotate(k % 4 ? 0.5 : -0.35); pen.scale(r * 1.05, r * 1.05);
            pen.lineWidth = 0.13; pen.strokeStyle = '#1c1430';
            for (const way of [-1, 1]) for (const [ox, oy, w, h, turn] of [[0.62, -0.42, 0.62, 0.42, -0.6], [0.48, 0.42, 0.42, 0.34, 0.6]]) { pen.beginPath(); pen.ellipse(way * ox, oy, w, h, way * turn, 0, 7); pen.fillStyle = ['#ff8fd0', '#ffb84a', '#6fd0ff'][(k / 2) % 3]; pen.fill(); pen.stroke(); }
            pen.beginPath(); pen.ellipse(0, 0, 0.12, 0.6, 0, 0, 7); pen.fillStyle = '#1c1430'; pen.fill();
            pen.restore();
          } else {
            for (let n = 0; n < 10; n++) { const a = (n * Math.PI) / 5 + k; const q = n % 2 ? r * 0.5 : r * 1.15; pen.lineTo(px + q * Math.sin(a), py - q * Math.cos(a)); }
            pen.closePath(); pen.fillStyle = '#ffd24a'; pen.fill(); pen.lineWidth = 3; pen.strokeStyle = '#e8791c'; pen.stroke();
          }
        }
        pen.restore();
        continue;
      }
      const image = new Image();
      image.src = await window.show({ size: CELL * 2, ...VIEWS[good.slot], ...OWN[good.id], ...(good.slot === 'buddy' ? { thing: good.id } : { wear: { [good.slot]: good.id } }) });
      await image.decode();
      pen.drawImage(image, x, y, CELL, CELL);
    }
    return canvas.toDataURL('image/webp', 0.9);
  }, [VIEWS, OWN, CELL, COLUMNS, list]);
  fs.writeFileSync(path.join(ROOT, `verden/bilder/${file}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
  await browser.close();
  server.close();
})();
