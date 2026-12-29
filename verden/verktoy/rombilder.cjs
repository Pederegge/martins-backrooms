// Lager bilder/butikkrom-2.webp, alle bildene i den store butikken. Kjøres når noe i varer.js, pynt-paa.js, hatter.js, stil.js eller drakt.js er endret.
// node verden/verktoy/rombilder.cjs   (trenger playwright)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
const [BODY, FACE, HAT] = [{ view: [0.52, 2.35, 0.7], turn: 0.35 }, { view: [0.76, 1.15, 0.82], turn: 0.3 }, { view: [0.9, 1.6, 0.92], turn: 0.3 }];
const PACKS = { godteri: { suit: 'godteridrakt', hat: 'kremtopp' }, pirat: { suit: 'piratdrakt', hat: 'pirathatt' }, robot: { suit: 'robotdrakt', hat: 'robothode' } };

(async () => {
  const server = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
    fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(b); });
  }).listen(0);
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const pages = {};
  for (const name of ['drakter', 'bokbilder']) {
    const page = pages[name] = await browser.newPage();
    page.on('pageerror', (e) => console.log(name, e.message));
    await page.goto(`http://localhost:${server.address().port}/verden/verktoy/${name}.html`);
    await page.waitForFunction(() => window.show || window.shot);
    await page.waitForTimeout(1500);
  }
  const { TILES, CELL, ACROSS } = await pages.drakter.evaluate(async () => ({ ...(await import('../rombilder.js')) }));
  const body = (o) => pages.drakter.evaluate((o) => window.show(o), { size: 320, ape: 'blaa', ...o });
  const pictures = [];
  for (const id of TILES) {
    const [kind, what] = id.split(/-(.*)/);
    pictures.push(await (PACKS[id] ? body({ ...BODY, view: [0.63, 3, 0.75], wear: PACKS[id] }) : kind === 'hat' ? body({ ...HAT, hat: what }) : kind === 'ape' ? body({ ...FACE, ape: what, view: [0.76, 1.35, 0.82] })
      : kind === 'mark' ? body({ ...BODY, wear: { style: { mark: what } } }) : kind === 'paint' ? body({ ...FACE, wear: { style: { paint: what } } }) : kind === 'head' ? body({ ...BODY, view: [0.6, 2.8, 0.75], wear: { style: { head: what } } })
        : pages.bokbilder.evaluate((id) => window.shot(`ting-${id}`, 320), id)));
  }
  const url = await pages.drakter.evaluate(async ([pictures, CELL, ACROSS]) => {
    // Sporene fra hyllene i lobbyen er tegnet, og finnes bare på arkene der.
    const { SHELF, TROPHIES } = await import('../varer.js');
    const { TILES } = await import('../rombilder.js');
    const sheets = await Promise.all([[SHELF, 'butikk-2'], [TROPHIES, 'trofeer-1']].map(async ([list, name]) => { const image = new Image(); image.src = `../bilder/${name}.webp`; await image.decode(); return { list, image }; }));
    const canvas = Object.assign(document.createElement('canvas'), { width: CELL * ACROSS, height: CELL * Math.ceil(pictures.length / ACROSS) });
    const pen = canvas.getContext('2d');
    pen.imageSmoothingQuality = 'high';
    for (const [i, src] of pictures.entries()) {
      if (!src) {
        for (const { list, image } of sheets) { const at = list.findIndex((g) => g.id === TILES[i]); if (at >= 0) pen.drawImage(image, (at % 5) * 192, Math.floor(at / 5) * 192, 192, 192, (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL, CELL, CELL); }
        continue;
      }
      const image = new Image();
      image.src = src;
      await image.decode();
      pen.drawImage(image, (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL, CELL, CELL);
    }
    return canvas.toDataURL('image/webp', 0.88);
  }, [pictures, CELL, ACROSS]);
  fs.writeFileSync(path.join(__dirname, '../bilder/butikkrom-2.webp'), Buffer.from(url.split(',')[1], 'base64'));
  console.log(pictures.length, 'bilder');
  await browser.close();
  server.close();
})();
