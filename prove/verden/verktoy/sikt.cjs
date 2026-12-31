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
      const { loadMap, LOBBY, SIZE, CELL } = await import('/verden/bane.js');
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
      const packed = (bytes) => { let text = ''; for (const b of bytes) text += String.fromCharCode(b); return btoa(text); };
      // Lobbyen regnes ut finere: fra hver halve meter der inne til rutene ute i gangene. innsyn.js bruker det.
      const FINE = 4;
      const wide = CELL / FINE, inLobby = (c) => bane.floorAt(c % SIZE, Math.floor(c / SIZE)) === LOBBY;
      const meets = (i, j) => { const k = i * n + j; return Boolean(bits[k >> 3] & (1 << (k & 7))); };
      const homes = cells.flatMap((c, i) => (inLobby(c) ? [i] : []));
      const outside = cells.flatMap((c, j) => (!inLobby(c) && homes.some((i) => meets(i, j)) ? [j] : []));
      const dots = [0.01, 0.2, 0.4, 0.6, 0.8, 0.99].flatMap((a) => [0.01, 0.2, 0.4, 0.6, 0.8, 0.99].map((b) => [a * CELL, b * CELL]));
      const eyes = [-0.12, 0.06, wide / 2, wide - 0.06, wide + 0.12]; // øynene står litt fra hverandre, så det regnes litt utenfor biten også
      const free = (x, z, by, bz) => eyes.some((a) => eyes.some((b) => dots.some(([c, d]) => !bane.wallsBetween(x + a, z + b, by + c, bz + d))));
      const places = homes.flatMap((i) => Array.from({ length: FINE * FINE }, (_, k) => [i, (cells[i] % SIZE) * FINE + k % FINE, Math.floor(cells[i] / SIZE) * FINE + Math.floor(k / FINE)]));
      const fine = new Uint8Array(Math.ceil(places.length * outside.length / 8));
      outside.forEach((j, o) => {
        const [bx, bz] = [(cells[j] % SIZE) * CELL, Math.floor(cells[j] / SIZE) * CELL];
        for (const i of homes) {
          if (!meets(i, j)) continue;
          const mine = places.flatMap(([home, x, z], p) => (home === i ? [[p, free(x * wide, z * wide, bx, bz)]] : []));
          const byHand = !mine.some(([, on]) => on); // paret er lagt inn for hånd, så det gjelder hele ruta
          for (const [p, on] of mine) if (on || byHand) { const k = p * outside.length + o; fine[k >> 3] |= 1 << (k & 7); }
        }
      });
      const lobby = { map: fingerprint(bane), fine: FINE, places: places.map(([, x, z]) => z * SIZE * FINE + x), cells: outside.map((j) => cells[j]), seen: packed(fine) };
      return { map: fingerprint(bane), cells, seen: packed(bits), share: pairs / (n * (n + 1) / 2), lobby };
    }, before);
    console.log(out.cells.length, 'ruter,', Math.round(out.share * 100), 'prosent av parene ser hverandre');
    console.log(out.lobby.places.length, 'steder i lobbyen ser', out.lobby.cells.length, 'ruter i gangene');
    fs.writeFileSync(`${ROOMS}/lobbysikt.json`, JSON.stringify(out.lobby));
    delete out.lobby;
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
