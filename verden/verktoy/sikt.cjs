// Regner ut hvilke ruter på Martins kart som ser hverandre, til bakvegg.js. Kjøres når gulv eller vegger er endret:
//     node verden/verktoy/sikt.cjs        (trenger playwright)
// 26.12.2026 ble 392 par lagt til for hånd etter å ha sammenlignet bilder med og uten skjuling fra alle rutene. Par som alt står i fila, blir derfor stående.
// Slett rom/sikt.json først hvis vegger er flyttet i gangene, og sammenlign bildene på nytt.
//     node verden/verktoy/sikt.cjs --lyset-gjelder        når det bare er lobbyen som er endret. Da gjelder lyset fra gulerom.py og kjeller.py fortsatt, og de to filene får det nye tallet
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const ROOMS = path.join(ROOT, 'verden/rom');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
(async () => {
  const server = http.createServer((q, r) => {
    const p = new URL(q.url, 'http://x').pathname;
    if (p === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>'); return; }
    fs.readFile(path.join(ROOT, p), (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(p)] || 'application/octet-stream' }); r.end(b); });
  }).listen(0, async () => {
    const browser = await chromium.launch();
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.log(e.message));
    await page.goto(`http://localhost:${server.address().port}/`);
    const before = fs.existsSync(`${ROOMS}/sikt.json`) ? JSON.parse(fs.readFileSync(`${ROOMS}/sikt.json`)) : null;
    const out = await page.evaluate(async (before) => {
      const { loadMap, SIZE, CELL } = await import('/verden/bane.js');
      const { fingerprint } = await import('/verden/gulerom.js');
      const bane = await loadMap('martins-kart');
      bane.freeze();
      const cells = [];
      for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (bane.floorAt(x, y)) cells.push(y * SIZE + x);
      const n = cells.length, bits = new Uint8Array(Math.ceil(n * n / 8));
      // Hodet kan være hvor som helst i ruta, så strekene går fra kantene også.
      const spots = [0.02, 0.35, 0.65, 0.98].flatMap((a) => [0.02, 0.35, 0.65, 0.98].map((b) => [a * CELL, b * CELL]));
      const set = (i, j) => { const k = i * n + j; bits[k >> 3] |= 1 << (k & 7); };
      let pairs = 0;
      const old = before && Uint8Array.from(atob(before.seen), (c) => c.charCodeAt(0));
      const was = new Map((before?.cells ?? []).map((c, i) => [c, i]));
      const known = (a, b) => { if (!was.has(a) || !was.has(b)) return false; const k = was.get(a) * was.size + was.get(b); return Boolean(old[k >> 3] & (1 << (k & 7))); };
      for (let i = 0; i < n; i++) for (let j = i; j < n; j++) {
        const [ax, ay, bx, by] = [cells[i] % SIZE, Math.floor(cells[i] / SIZE), cells[j] % SIZE, Math.floor(cells[j] / SIZE)].map((c) => c * CELL);
        const near = Math.max(Math.abs(ax - bx), Math.abs(ay - by)) <= CELL;
        if (near || known(cells[i], cells[j]) || spots.some(([a, b]) => spots.some(([c, d]) => !bane.wallsBetween(ax + a, ay + b, bx + c, by + d)))) { set(i, j); set(j, i); pairs++; }
      }
      let text = '';
      for (const b of bits) text += String.fromCharCode(b);
      return { map: fingerprint(bane), cells, seen: btoa(text), share: pairs / (n * (n + 1) / 2) };
    }, before);
    console.log(out.cells.length, 'ruter,', Math.round(out.share * 100), 'prosent av parene ser hverandre');
    delete out.share;
    fs.writeFileSync(`${ROOMS}/sikt.json`, JSON.stringify(out));
    if (process.argv.includes('--lyset-gjelder')) for (const name of ['gulerom', 'kjeller']) {
      const file = `${ROOMS}/${name}.json`;
      fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/"map":\d+/, `"map":${out.map}`));
    }
    await browser.close();
    server.close();
  });
})();
