// Åpner hvert sted og hver modus fra testsiden i en simulert Quest 3, ser i fire retninger, teller det som tegnes for begge øyne, og tar tre bilder.
// Nye steder i tester.js og nye moduser i moduser.js kommer med av seg selv.
// Huker seg og ser ned, krabber litt og går ut igjen.
// ROOT=<utgaven> node maal.cjs <del> <av> <mappe>. Skriver <mappe>/<sted>.json, <sted>-0.png, <sted>-1.png og <sted>-ned.png
const fs = require('fs'), path = require('path');
const { open } = require('./lib.cjs');
const [part, of, out] = [+process.argv[2], +process.argv[3], process.argv[4]];
fs.mkdirSync(out, { recursive: true });

const rest = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Lobbyen måles slik den er for en som har spilt før, for da er det mest i den. Den mørke, første gangen spilles i hele.cjs.
const boot = async () => {
  const s = await open({ vr: true, seed: 5, quiet: true, query: '?test', prepare: "localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.ny.test', 'false');" });
  await s.page.waitForFunction(() => document.querySelectorAll('#stops button').length && ![...document.querySelectorAll('#stops button')].some((b) => b.disabled) && document.querySelectorAll('#modes button').length, null, { timeout: 60000 });
  return s;
};

// Ser seg rundt der den står nå.
const measure = async (s, name) => {
  const seen = [];
  for (let k = 0; k < 4; k++) {
    await s.ev((yaw) => T.vr.look(yaw, 0), k * Math.PI / 2);
    await s.run(0.4);
    seen.push(await s.ev(() => T.cost()));
    if (k % 2 === 0) await s.shot(path.join(out, `${name}-${k / 2}.png`));
  }
  // Huker seg, snur seg og ser ned på seg selv. Føttene skal stå på gulvet.
  await s.ev(() => { T.vr.move({ head: [0, 1.35, 0], L: [-0.25, 0.85, -0.35], R: [0.25, 0.85, -0.35] }); T.vr.look(2.4, -1.2); });
  await s.run(0.8);
  const sunk = await s.ev(() => { const g = T.game; if (g.swims || g.scare || (g.trip && !g.trip.free) || !g.me.root.visible) return 0; return g.baseAt(g.head.x, g.head.z) + g.standing - 0.75 - g.me.root.position.y; }).catch(() => 0);
  await s.shot(path.join(out, `${name}-ned.png`));
  await s.ev(() => { T.vr.move({ head: [0, 1.6, 0], L: [-0.25, 1.1, -0.35], R: [0.25, 1.1, -0.35] }); T.vr.look(0, 0); });
  await s.run(0.5);
  const most = (what) => Math.max(...seen.map((c) => c[what]));
  const { ms, map } = await s.ev(() => ({ ms: [...T.ms].sort((a, b) => a - b)[T.ms.length >> 1], map: T.game.bane?.key }));
  return { map, calls: most('calls'), tris: most('tris'), ms: +ms.toFixed(2), sunk: +sunk.toFixed(2) };
};
// Krabber litt og går ut av brillene, slik man gjør når man er ferdig.
const leave = async (s) => {
  await s.ev(() => { T.vr.crawl(); T.each = (dt) => T.vr.crawling?.(dt); }); await s.run(4); await s.ev(() => { T.each = null; });
  await s.ev(() => T.game.renderer.xr.getSession()?.end()); await rest(1200);
  return s.ev(() => !T.game.running && !document.querySelector('#menu').hidden);
};

(async () => {
  let s = await boot();
  const places = await s.ev(() => ['stops', 'modes'].flatMap((list) => [...document.querySelectorAll(`#${list} button`)].map((b, i) => [list, i, b.firstChild.textContent])));
  for (const [n, [list, i, title]] of places.entries()) {
    if (n % of !== part) continue;
    const name = `${list === 'modes' ? 'modus-' : ''}${plain(title)}`;
    const done = (what) => fs.writeFileSync(path.join(out, `${name}.json`), JSON.stringify({ name, ...what }));
    try {
      s ??= await boot();
      await s.ev(([list, i]) => document.querySelectorAll(`#${list} button`)[i].click(), [list, i]);
      await s.page.waitForFunction(() => T.game.running && T.game.quest && !document.querySelector('#play').disabled, null, { timeout: 60000 });
      if (list === 'stops' && i === 0) { // introen er et eget sted, og så går turen videre til lobbyen
        await s.run(15, { until: 'game.starts?.open' }); await s.run(1);
        fs.writeFileSync(path.join(out, '0-startmeny.json'), JSON.stringify({ name: '0-startmeny', ...await measure(s, '0-startmeny'), errors: [] }));
        await s.begin(); await s.run(20, { until: 'game.quest?.titled && !game.quest.covered' }); await s.run(3); // logoen står mens jungelen bygges
        fs.writeFileSync(path.join(out, '0-intro.json'), JSON.stringify({ name: '0-intro', ...await measure(s, '0-intro'), errors: [] }));
        await s.ev(() => T.keys('Enter')); await s.run(4); await s.ev(() => T.keys());
      }
      // Filer hentes i ekte tid, men spillet går fort. Derfor får hentingen tid før klokka går videre.
      for (let k = 0; k < 4; k++) { await s.page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {}); await s.run(k ? 1.5 : 0.5); await rest(120); }
      await s.run(40, { until: '!game.trip' }); await s.run(1); // filmene på vei inn, og så tones bildet inn
      const seen = await measure(s, name);
      // Den store jungelen er tyngre inne i landsbyen og ved tempelet enn der du starter.
      if (plain(title).endsWith('the-big-jungle')) for (const [spot, x, z] of [['village', 33, 72], ['temple', 36, 103]]) {
        await s.ev(([x, z]) => T.game.place({ x: x / 2 - 0.5, y: z / 2 - 0.5, turn: 0 }), [x, z]); await s.run(1.5);
        fs.writeFileSync(path.join(out, `${name}-${spot}.json`), JSON.stringify({ name: `${name}-${spot}`, ...await measure(s, `${name}-${spot}`), errors: [] }));
      }
      const left = await leave(s);
      done({ ...seen, left, errors: [...new Set(s.errors)].slice(0, 5) });
    } catch (e) { done({ errors: [`stoppet: ${e.message.slice(0, 300)}`] }); }
    await s?.close(); s = null;
  }
  await s?.close();
})();
