// Prøver spillet uten skjermkort: klokka stilles for hånd, og bare bildene man ber om blir tegnet.
// ROOT er mappen med spillet. const { open } = require('./lib.cjs'); const s = await open({ map: 'bum' });
const http = require('http'), fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.glb': 'model/gltf-binary', '.png': 'image/png', '.woff2': 'font/woff2', '.css': 'text/css' };
const MARK = "const game = new HuntGame($('view'));";
function serve() {
  return new Promise((ok) => {
    const s = http.createServer((q, r) => {
      const p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
      let f = path.join(ROOT, p); if (p.endsWith('/')) f += 'index.html';
      if (!f.startsWith(ROOT)) { r.writeHead(403); r.end(); return; }
      fs.readFile(f, (e, b) => {
        if (e) { if (process.env.VIS404) console.log('404', p); r.writeHead(404); r.end(); return; }
        if (p.endsWith('/verden/side.js')) { b = b.toString(); if (!b.includes(MARK)) throw new Error('side.js er endret'); b = b.replace(MARK, MARK + ' window.game = game; window.T.hook(game);').replace('await fetchModes();\nHuntGame', 'await fetchModes(); window.T.side = { enter, get map() { return map; }, get saved() { return saved; } };\nHuntGame'); }
        r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(b);
      });
    }).listen(0, () => ok(s));
  });
}
// Lagringen slik den skal være når man fortsetter på en bane. over kan bytte ut felter.
const trip = (map, over = {}) => ({ map, lives: 5, core: !['havet', 'bum'].includes(map), friends: null, skills: ['fart'], waiting: [], time: 0, route: 5, sword: map === 'romskip' ? { owned: true, power: 3, blaster: true } : { owned: false, power: 0, blaster: false }, ...over });

// health: vis helsevarselet som første gang. map: banen, over «Continue». save: en annen lagring i råform. fresh: introen fra start. mode: en spillmodus. seed: gjør tilfeldighetene like hver gang.
async function open({ map, over, save, fresh, health, mode, seed = 1, vr, w = 960, h = 600, scale = +(process.env.SKALA || 1), quiet, prepare, query = '', base = '' } = {}) {
  const server = await serve();
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, serviceWorkers: 'block' })).newPage();
  const errors = [];
  page.on('pageerror', (e) => { errors.push(e.message + ' ' + (e.stack || '').split('\n').slice(1, 4).join(' ')); if (!quiet) console.log('FEIL', errors.at(-1)); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/Service Worker|GPU stall|GL Driver|swiftshader|willReadFrequently/i.test(m.text())) { errors.push(m.text().slice(0, 600)); if (!quiet) console.log('KONSOLL', errors.at(-1)); } });
  // Prøvene skal aldri inn i de ekte rommene, der det kan være folk. De får samme svar som når tjenesten er stengt.
  await page.routeWebSocket(/^wss:\/\/(ape-rom|rooms)\./, (ws) => { ws.close({ code: 4009, reason: 'stengt' }); });
  await page.addInitScript(fs.readFileSync(path.join(__dirname, 'inni.js'), 'utf8'));
  if (vr) await page.addInitScript(fs.readFileSync(path.join(__dirname, 'node_modules/iwer/build/iwer.min.js'), 'utf8') + ';\n' + fs.readFileSync(path.join(__dirname, 'briller.js'), 'utf8'));
  const stored = save ?? (map ? trip(map, over) : null);
  await page.addInitScript(([s, seed]) => { if (s) localStorage.setItem('chimps.lagret', JSON.stringify(s)); T.seed(seed); }, [stored, seed]);
  if (!health) await page.addInitScript(() => { localStorage.setItem('chimps.helse', '1'); if (!localStorage.getItem('chimps.hjelp')) localStorage.setItem('chimps.hjelp', 'nei1'); }); // helsevarselet og spørsmålet om å hjelpe oss står bare der når prøven ber om det
  if (prepare) await page.addInitScript(prepare);
  if (process.env.PYNT) await page.addInitScript((v) => { for (const k of ['chimps.poeng', 'chimps.poeng.test']) if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, process.env.PYNT); // butikken: PYNT er JSON i chimps.poeng
  await page.goto(`http://localhost:${server.address().port}${base}/verden/${query}`);
  await page.waitForFunction(() => window.T?.side, null, { timeout: 120000 });
  const s = { page, errors, server, browser,
    ev: (f, a) => page.evaluate(f, a),
    run: (seconds, o = {}) => page.evaluate(([n, o]) => T.run(n, o), [seconds, o]),
    state: () => page.evaluate(() => T.state()),
    // Trykker på en knapp i menyen som er oppe, med talltasten, slik en spiller på skjerm gjør.
    pick: async (name) => {
      const i = await page.evaluate((name) => (T.game.starts ?? T.game.menu).list.findIndex((l) => l.name === name), name);
      if (i < 0) throw new Error(`${name} står ikke i menyen`);
      await page.evaluate((code) => { for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code, key: code, bubbles: true })); }, `Digit${i + 1}`);
    },
    // Venter på startmenyen og begynner en ny tur.
    begin: async (level = 'MEDIUM') => { await s.run(15, { until: 'game.starts?.open' }); await s.pick(await s.ev(() => ['START THE STORY', 'START NEW GAME'].find((name) => T.game.starts.list.some((l) => l.name === name)))); await s.pick(level); await s.run(4, { until: '!game.quest.finale?.titled' }); },
    // Tegner bildet slik det er nå, og lagrer det.
    shot: async (file) => { const url = await page.evaluate(() => T.draw()); fs.writeFileSync(file, Buffer.from(url.split(',')[1], 'base64')); },
    close: async () => { await browser.close(); server.close(); } };
  await page.evaluate(async ([mode, fresh, map]) => {
    if (mode) { const bane = await (await import(new URL('bane.js', location.href).href)).loadMap(mode); await T.side.enter(bane); }
    else if (map) await T.side.enter(T.side.saved.bane, T.side.saved.trip);
    else if (fresh) await T.side.enter(T.side.map);
  }, [mode, fresh, map || save]);
  return s;
}
module.exports = { open, trip, ROOT };
