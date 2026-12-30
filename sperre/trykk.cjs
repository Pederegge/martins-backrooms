#!/usr/bin/env node
// Trykker Play slik en spiller gjør, uten at prøven legger noe inn i spillet. De andre prøvene har game i vinduet, og da kan en feil være borte bare hos oss.
//   ROOT=<mappe> node sperre/trykk.cjs
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(process.env.ROOT || path.join(__dirname, '..'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.mp3': 'audio/mpeg' };
const TRIP = JSON.stringify({ map: 'bum', lives: 5, core: false, friends: null, skills: ['fart'], waiting: [], time: 0, route: 5, sword: { owned: false } });
const QUEST = () => { const d = new IWER.XRDevice(IWER.metaQuest3); d.installRuntime({ forceInstall: true }); d.position.set(0, 1.6, 0); window.simulated = d; }; // eslint-disable-line no-undef
const HOLDS = 6; // så mange sekunder skal det gå etter at det er startet
const WAYS = [['ny spiller på skjerm', false, null], ['ny spiller i briller', true, null], ['lagret tur på skjerm', false, TRIP], ['lagret tur i briller', true, TRIP]];

(async () => {
  const server = http.createServer((q, r) => {
    let file = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (file.endsWith('/')) file += 'index.html';
    fs.readFile(file, (e, b) => { r.writeHead(e ? 404 : 200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' }); r.end(b); });
  });
  await new Promise((ok) => { server.listen(0, ok); });
  let bad = 0;
  const attempt = async ([name, vr, trip]) => {
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
    let why = 'det startet ikke i tide';
    try {
      const page = await (await browser.newContext({ viewport: { width: 480, height: 300 }, serviceWorkers: 'block' })).newPage();
      const errors = []; page.on('pageerror', (e) => errors.push(e.message));
      if (vr) { await page.addInitScript(fs.readFileSync(path.join(__dirname, 'node_modules/iwer/build/iwer.min.js'), 'utf8')); await page.addInitScript(QUEST); }
      if (trip) await page.addInitScript((t) => { if (!localStorage.getItem('chimps.lagret')) { localStorage.setItem('chimps.helse', '1'); localStorage.setItem('chimps.lagret', t); } }, trip);
      await page.goto(`http://localhost:${server.address().port}/verden/`);
      await page.waitForSelector('#play:not([disabled])', { timeout: 90_000 });
      await page.waitForTimeout(500);
      await page.click('#play');
      const no = page.locator('#health.asks button', { hasText: 'Just play' }); // første gang spør siden om vi får telle, og ingen kommer inn uten å svare
      if (await no.waitFor({ timeout: 5000 }).then(() => true, () => false)) await no.click();
      for (let i = 0, held = 0; i < 90 && why; i++) {
        await page.waitForTimeout(1000);
        const [said, on] = await page.evaluate((vr) => [document.getElementById('problem').textContent, vr ? Boolean(window.simulated.activeSession) : document.getElementById('play').offsetParent === null], vr);
        if (errors.length || (said && !/^Loading/.test(said))) { why = errors[0] ?? said; break; }
        held = on && !said ? held + 1 : 0;
        if (held >= HOLDS) why = '';
      }
    } catch (e) { why = e.message.split('\n')[0]; }
    await browser.close();
    if (why) bad++;
    console.log(`${why ? 'RØDT' : 'GRØNT'} ${name}${why ? `: ${why}` : ''}`);
  };
  for (let i = 0; i < WAYS.length; i += 2) await Promise.all(WAYS.slice(i, i + 2).map(attempt));
  server.close();
  process.exit(bad ? 1 : 0);
})();
