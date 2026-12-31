// Lager monstre/figurer/venneaper-2.webp, ansiktene til Kiki, Bo og Pip på veggen ved speilet, og motaper.webp, ansiktene til de datastyrte apene på tavlene i modusene (MATES i tavlestil.js). Den første ruta i aper-2.webp, den vanlige apen, tegnes også på nytt.
// Kjøres når en av kroppene er endret.
// node verden/verktoy/venneaper.cjs [venneaper-2|motaper]   (trenger playwright)
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.join(__dirname, '../..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webp': 'image/webp', '.glb': 'model/gltf-binary' };
// [midten i høyden, avstanden, høyden på kameraet]
const SHEETS = {
  'venneaper-2': [['kiki', [0.72, 1.85, 0.77]], ['bo', [0.72, 1.7, 0.78]], ['pip', [0.72, 1.85, 0.77]]],
  motaper: ['gibbon', 'orang', 'brole', 'tamarin', 'mandrill', 'saki'].map((ape) => [ape, [0.74, 1.8, 0.78]]),
};
const only = process.argv[2]; // navnet på det ene arket, eller begge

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
  for (const [sheet, FACES] of Object.entries(SHEETS)) {
    if (only && only !== sheet) continue;
    const url = await page.evaluate(async (FACES) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256 * FACES.length, height: 256 });
    const pen = canvas.getContext('2d');
    for (const [i, [ape, view]] of FACES.entries()) {
      const image = new Image();
      image.src = await window.show({ ape, view, turn: 0.15, size: 512, back: 0x8ccdb5 });
      await image.decode();
      pen.drawImage(image, i * 256, 0, 256, 256);
    }
    return canvas.toDataURL('image/webp', 0.9);
  }, FACES);
    fs.writeFileSync(path.join(ROOT, `monstre/figurer/${sheet}.webp`), Buffer.from(url.split(',')[1], 'base64'));
  }
  if (!only || only === 'venneaper-2') {
    const sheet = path.join(ROOT, 'monstre/figurer/aper-2.webp');
    const all = await page.evaluate(async (old) => {
      const [was, face] = [new Image(), new Image()];
      was.src = old;
      face.src = await window.show({ ape: 'blaa', view: [0.72, 1.85, 0.77], turn: 0.15, size: 512, back: 0x8ccdb5 });
      await Promise.all([was.decode(), face.decode()]);
      const canvas = Object.assign(document.createElement('canvas'), { width: was.width, height: was.height });
      const pen = canvas.getContext('2d');
      pen.drawImage(was, 0, 0);
      pen.drawImage(face, 0, 0, 256, 256);
      return canvas.toDataURL('image/webp', 0.95);
    }, `data:image/webp;base64,${fs.readFileSync(sheet).toString('base64')}`);
    fs.writeFileSync(sheet, Buffer.from(all.split(',')[1], 'base64'));
  }
  await browser.close();
  server.close();
})();
