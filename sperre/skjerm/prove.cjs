// Prøver det en agent ikke skal trenge å lete etter hver gang: at musa, tastene, pausen og siktet virker på datamaskin, med ekte trykk.
// Kjør: node sperre/skjerm/prove.cjs [bildemappe]. Rundt ett minutt. Svarer med 1 om noe er galt.
const fs = require('fs');
const { open } = require('../lib.cjs');
const { fakePad } = require('./kontroll.cjs');
const dir = process.argv[2];
const [W, H] = [1280, 800];
const only = process.argv[3];
let bad = 0;
const tell = (ok, what, more = '') => { if (!ok) bad++; console.log(`${ok ? 'ok  ' : 'FEIL'} ${what}${more === '' ? '' : `  (${more})`}`); };

async function begin(how) {
  const s = await open({ quiet: true, w: W, h: H, seed: 1, ...how });
  await s.ev(() => { delete T.game.lock; });
  const { page } = s;
  s.snap = async (name) => { if (!dir) return; fs.mkdirSync(dir, { recursive: true }); await s.ev(() => { T.draw(); }); await page.waitForTimeout(40); await page.screenshot({ path: `${dir}/${name}.jpg`, type: 'jpeg', quality: 80 }); };
  s.tap = async (key, sec = 0.12) => { await page.keyboard.down(key); await s.run(sec); await page.keyboard.up(key); await s.run(0.15); };
  s.locked = () => s.ev(() => Boolean(document.pointerLockElement));
  s.settle = async () => { await page.waitForTimeout(80); await s.run(0.3); await page.waitForTimeout(80); };
  // Midten av en knapp på tavla som er oppe, i bildet.
  s.spot = (name) => s.ev(async (name) => {
    const { game } = T, menu = game.starts ?? game.menu;
    const { TOP, ROW, DOTS, TALL, WIDE, HIGH } = await import(new URL('menytavle.js', location.href).href);
    const i = menu.list.findIndex((l) => l.name === name);
    if (i < 0) return null;
    const box = menu.list[i].box ?? [40, TOP + i * ROW, DOTS - 80, ROW - 10];
    menu.mesh.updateWorldMatrix(true, false);
    const p = game.head.clone().set(((box[0] + box[2] / 2) / DOTS - 0.5) * WIDE, (0.5 - (box[1] + box[3] / 2) / TALL) * HIGH, 0).applyMatrix4(menu.mesh.matrixWorld).project(game.camera);
    return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight];
  }, name);
  s.press = async (name) => { const at = await s.spot(name); if (!at) return false; await page.mouse.move(...at); await s.run(0.1); await page.mouse.click(...at); await s.settle(); return true; };
  s.done = async (name) => { tell(!s.errors.length, `${name}: ingen feil i konsollen`, s.errors[0]?.slice(0, 200) ?? ''); await s.close(); };
  return s;
}

const checks = {
  // Lekekassen i Sandbox med håndkontroll: styrekrysset flytter, A velger og B lukker.
  async lekekasse() {
    const s = await begin({ mode: 'sandbox', prepare: fakePad });
    const press = async (b, sec = 0.12) => { await s.ev((b) => { PAD.down = { [b]: true }; }, b); await s.run(sec); await s.ev(() => { PAD.down = {}; }); await s.run(0.4); };
    const at = () => s.ev(() => ({ open: T.game.quest.chapter.box.open, at: String(T.game.quest.chapter.box.at) }));
    await s.run(3);
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.ev(() => { PAD.on = true; });
    await press(4);
    const a = await at();
    tell(a.open, 'lekekassen: LB åpner');
    await press(12); const b = await at();
    await press(14); const c = await at();
    tell(a.at !== b.at && b.at !== c.at && c.at !== 'play', 'lekekassen: styrekrysset flytter', `${a.at}, ${b.at}, ${c.at}`);
    await s.snap('lekekasse');
    await press(0);
    tell((await at()).open, 'lekekassen: A velger uten å lukke');
    await press(1);
    tell(!(await at()).open, 'lekekassen: B lukker');
    await s.done('lekekasse');
  },
  // Byggingen i jungelen med håndkontroll: styrekrysset blar i delene, og navnene på linja er knappene du har.
  async bygging() {
    const s = await begin({ mode: 'jungel', prepare: fakePad });
    const press = async (b, sec = 0.12) => { await s.ev((b) => { PAD.down = { [b]: true }; }, b); await s.run(sec); await s.ev(() => { PAD.down = {}; }); await s.run(0.4); };
    const at = () => s.ev(() => { const { hut } = T.game.quest.chapter; return { on: hut.on, part: hut.chosen, many: hut.parts.size, bar: String(T.game.keyRows()) }; });
    await s.run(3);
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.ev(() => { PAD.on = true; });
    const before = await at();
    await press(3);
    const a = await at();
    // Er byggingen skjult, se verden/bygging.js, skal verken knappen eller linja vise den.
    if (!await s.ev(async () => (await import(new URL('bygging.js', location.href).href)).BUILDING)) { tell(!a.on && !before.bar.includes('Build'), 'byggingen: er skjult, og Y åpner ingenting', JSON.stringify([a.on, before.bar])); await s.done('bygging'); return; }
    tell(a.on && before.bar.includes('F,Build'), 'byggingen: Y åpner tavla, og det står på linja');
    await press(15); const b = await at();
    await press(13); const c = await at();
    await press(12); const d = await at();
    await press(5); const e = await at();
    tell(b.part === a.part + 1 && c.part > b.part + 1 && d.part === b.part && e.part > c.part && e.many === a.many, 'byggingen: styrekrysset følger rutene, RB bytter fane, og ingenting bygges', [a, b, c, d, e].map((o) => o.part).join(', '));
    await s.snap('bygging');
    await press(3);
    tell(!(await at()).on, 'byggingen: Y er ferdig');
    await s.done('bygging');
  },
  // Buen i Build to survive: et kort klikk er et skudd, og du ser at du traff.
  async bue() {
    const s = await begin({ mode: 'overlev' });
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.run(3);
    await s.tap('KeyG');
    await s.ev(() => { const { bow } = T.game.quest.chapter.archery, { loose } = bow; T.arrows = 0; bow.loose = (t) => { const shot = loose.call(bow, t); if (shot) T.arrows++; return shot; }; });
    await s.page.mouse.down(); await s.run(0.08); await s.page.mouse.up();
    await s.run(0.5);
    tell(await s.ev(() => T.arrows === 1), 'buen: et kort klikk skyter en pil');
    await s.snap('pil');
    await s.run(40, { until: 'game.quest.chapter.horde.foes.some((f) => f.there)' });
    // Krysset tegnes i neste bilde nettleseren viser, og det kan ta tid når maskinen har mye å gjøre. Derfor teller den bilder, ikke millisekunder.
    const [life, crossed] = await s.ev(async () => {
      const { game } = T, { chapter } = game.quest, f = chapter.horde.foes.find((o) => o.there), was = f.life, cross = document.querySelector('#aim .cross');
      chapter.shot(f, game.forward.clone(), false, f.middle());
      const life = [was, f.life];
      for (let i = 0; i < 3 && cross.hidden; i++) await new Promise((next) => { requestAnimationFrame(next); });
      return [life, !cross.hidden];
    });
    tell(life[1] < life[0] && crossed, 'buen: krysset kommer når du treffer', life.join(' til '));
    await s.done('bue');
  },
  // Cockpiten: prikken og tastene er der, og et klikk på det som blinker, virker.
  async cockpit() {
    const s = await begin({ map: 'romskip' });
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.ev(() => { T.game.quest.launch(); });
    await s.run(40, { until: 'game.quest.finale?.part === "knapper"' });
    await s.run(0.3); await s.page.waitForTimeout(400);
    tell(await s.ev(() => !document.getElementById('aim').hidden && !document.getElementById('keybar').hidden), 'cockpiten: prikken og tastelinja er framme');
    await s.snap('cockpit');
    const before = await s.ev(() => T.game.quest.finale.done);
    await s.ev(() => {
      const { game } = T, at = game.head.clone();
      game.quest.finale.wanted().spot.getWorldPosition(at);
      const d = at.sub(game.head).normalize();
      game.camera.rotation.set(Math.asin(d.y), Math.atan2(-d.x, -d.z) - game.body.rotation.y, 0, 'YXZ');
    });
    await s.run(0.1); await s.snap('cockpit-sikter');
    await s.page.mouse.down(); await s.run(1); await s.page.mouse.up();
    tell(await s.ev(() => T.game.quest.finale.done) > before, 'cockpiten: hold inne på det som blinker');
    await s.done('cockpit');
  },
  // Fra forsiden og inn: musa må være fri til å velge i startmenyen, og låst når du er i jungelen.
  async start() {
    const s = await begin({});
    const { page } = s;
    await page.waitForFunction(() => !document.getElementById('play').disabled);
    await page.click('#play');
    await page.waitForFunction(() => T.game.running, null, { timeout: 120000 });
    await s.run(15, { until: 'game.starts?.open' });
    await s.settle();
    tell(!(await s.locked()), 'startmenyen: musa er fri');
    const at = await s.spot('DIFFICULTY');
    await page.mouse.move(...at); await s.run(0.1);
    tell(await s.ev(() => T.game.starts.list[T.game.starts.at].name === 'DIFFICULTY'), 'startmenyen: knappen under musa lyser');
    await s.snap('startmeny');
    await s.press(await s.ev(() => ['START THE STORY', 'START NEW GAME'].find((name) => T.game.starts.list.some((l) => l.name === name))));
    tell(await s.ev(() => T.game.starts?.page === 'fresh'), 'startmenyen: et klikk virker');
    await s.press('MEDIUM');
    await s.run(4, { until: '!game.quest.finale?.titled' });
    await s.settle();
    tell(await s.locked(), 'startmenyen: musa styrer blikket etterpå');
    await s.snap('aapning');
    await s.done('start');
  },
  // Pausen: P og Esc, musa, ett steg tilbake om gangen, og Tab som ikke skal kaste deg ut.
  async pause() {
    const s = await begin({ map: 'ruinbyen' });
    const { page } = s;
    await s.run(2);
    await page.mouse.click(W / 2, H / 2); await s.settle();
    tell(await s.locked(), 'spillet: et klikk låser musa');
    tell(await s.ev(() => document.getElementById('out').hidden), 'spillet: ingen knapp ut mens musa er låst');
    await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await s.settle();
    tell(await s.ev(() => T.game.running), 'Tab og Enter kaster deg ikke ut');
    await s.tap('KeyP'); await s.settle();
    tell(await s.ev(() => T.game.light) && !(await s.locked()), 'P: pause, og musa er fri');
    await s.snap('pause');
    tell(await s.press('SETTINGS') && await s.ev(() => T.game.menu.page === 'settings'), 'pausen: et klikk åpner innstillingene');
    await s.snap('innstillinger');
    const fov = await s.ev(() => T.game.camera.fov);
    await s.press('VIEW');
    tell(await s.ev(() => T.game.camera.fov) !== fov, 'innstillingene: VIEW endrer bildet');
    await page.keyboard.press('Escape'); await s.settle();
    tell(await s.ev(() => T.game.light && T.game.menu.page === 'root'), 'Esc: ett steg tilbake');
    await page.keyboard.press('Escape'); await s.settle();
    tell(await s.ev(() => !T.game.light), 'Esc: ut av pausen');
    await page.waitForTimeout(400);
    await s.tap('KeyP'); await s.settle(); await page.waitForTimeout(400);
    await s.press('CONTINUE'); await page.waitForTimeout(1700); await s.settle();
    tell(await s.ev(() => !T.game.light) && await s.locked(), 'CONTINUE: spillet går, og musa er låst igjen');
    await s.done('pause');
  },
  // R lader. Uten noe å lade er det et trykk som før.
  async lade() {
    const s = await begin({ mode: 'gladiator' });
    await s.run(4);
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.ev(() => { const { blaster } = T.game; blaster.owned = true; blaster.spare = 12; blaster.rounds = 1; });
    await s.run(0.3);
    const before = await s.ev(() => T.game.blaster.rounds);
    await s.tap('KeyR'); await s.run(1.2);
    await s.ev(() => { T.game.sword.owned = true; });
    await s.run(0.3);
    const after = await s.ev(() => T.game.blaster.rounds);
    tell(after > before, 'R lader', `${before} til ${after} skudd`);
    await s.snap('blaster');
    const way = await s.ev(() => T.game.camera.rotation.y);
    await s.tap('KeyX'); await s.run(0.5);
    const turned = Math.abs(await s.ev(() => T.game.camera.rotation.y) - way);
    tell(Math.abs(turned - Math.PI) < 0.05, 'X snur deg rundt', turned.toFixed(2));
    await s.done('lade');
  },
  // Håndkontroll: gå, se, skyte, pause og velge i menyen.
  // Et hakk kan gi to bilder samme tid. Gangen deler på tiden, og det kastet spilleren ut. Skarpheten skal opp så lenge det ikke blir tregere av det.
  async hakk() {
    const s = await begin({ mode: 'overlev' });
    await s.ev(() => T.keys('KeyW'));
    await s.run(0.3);
    tell(await s.ev(() => { const g = T.game; g.frame(g.last); g.frame(g.last); g.frame(g.last - 40); return [...g.head.toArray(), g.low, g.body.position.x].every(Number.isFinite); }), 'hakk: to bilder med samme tid gir fortsatt en gyldig plass');
    await s.run(0.5);
    const got = await s.ev(async () => {
      const { ScreenSharpness } = await import('./skarphet.js');
      const play = (slow) => { let ratio = 1; const r = { getPixelRatio: () => ratio, setPixelRatio: (v) => { ratio = v; }, domElement: { clientWidth: 1280, clientHeight: 800 } }; const it = new ScreenSharpness(r); Object.assign(it, { stuck: false, roomy: true }); const seen = []; for (let t = 0, i = 0; t < 40000; i++) { t += slow(ratio) ? 33.4 : 16.7; it.update(t); if (seen.at(-1) !== ratio) seen.push(ratio); } return seen.join(' '); };
      return [play(() => false), play((r) => r > 1.6), play((r) => r > 1.2), play(() => true)];
    });
    tell(got.join('|') === '1 1.5 2|1 1.5 2 1.5|1 1.5 1|1 0.8 1', 'skarphet: opp når det går jevnt, og tilbake når maskinen ikke klarer det', got.join('|'));
    // Ujevn skjerm eller opptak i gang: bildet skal likevel bli skarpt, og aldri grovere.
    const vain = await s.ev(async () => {
      const { ScreenSharpness } = await import('./skarphet.js');
      let ratio = 1; const seen = []; const r = { getPixelRatio: () => ratio, setPixelRatio: (v) => { ratio = v; seen.push(v); }, domElement: { clientWidth: 1280, clientHeight: 800 } };
      const it = new ScreenSharpness(r); let t = 0;
      for (let place = 0; place < 3; place++) { it.reset(); Object.assign(it, { stuck: false, roomy: true }); for (let i = 0; i < 900; i++) { t += i % 4 ? 16.7 : 28; it.update(t); } seen.push('|'); }
      return seen.join(' ');
    });
    tell(vain === '1.5 2 | | |', 'skarphet: en ujevn skjerm får også skarpt bilde', vain);
    // Brillene: opp når det går jevnt, ned når det hakker, og opp igjen etter et kort hakk. cost er hvor tungt bildet er ved full størrelse, i millisekunder.
    const worn = await s.ev(async () => {
      const { Sharpness } = await import('./skarphet.js');
      window.XRView ??= class {};
      XRView.prototype.requestViewportScale ??= function () {};
      const play = (cost, { stiff = false, hitch = 0, long = 60 } = {}) => {
        let scale = 1, want = 1, fov = 1, big = 1; const views = [{ requestViewportScale: (v) => { want = v; } }];
        const xr = { isPresenting: true, setFramebufferScaleFactor: (v) => { big = v; }, setFoveation: (v) => { fov = v; }, getReferenceSpace: () => ({}), getFrame: () => ({ getViewerPose: () => ({ views }) }), getSession: () => ({ frameRate: 72 }), getCamera: () => ({ cameras: [{ viewport: { z: Math.round(1680 * big * scale) } }] }) };
        const it = new Sharpness({ xr }); it.able = true; const seen = []; let t = 0;
        while (t < long * 1000) { const ms = cost * (big * scale) ** 2 * (1 - 0.25 * fov); t += (hitch && t > hitch * 1000 && t < hitch * 1000 + 400) || ms > 13.9 ? 27.8 : 13.9; it.update(t); if (!stiff) scale = want; if (seen.at(-1) !== it.step) seen.push(it.step); }
        const { able } = it; localStorage.removeItem('chimps.fast-bilde'); return `${seen.join(' ')}${able ? '' : ' fast'}`;
      };
      return [play(6), play(11), play(30), play(6, { hitch: 20, long: 120 }), play(6, { stiff: true })];
    });
    tell(worn.join('|') === '2 3 4|2 3 2 3 2|2 1 0|2 3 4 3 2 3 4|2 3 4 fast', 'skarphet i brillene: opp når det går jevnt, ned når det hakker, og opp igjen etter et kort hakk', worn.join('|'));
    // Prikkene skal være like store på siden ved dobbel skarphet. Måler én prikk.
    const [one, two] = await s.ev(async () => {
      const THREE = await import('three'), { renderer } = T.game, was = renderer.getPixelRatio();
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 10);
      const dot = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -2], 3)), new THREE.ShaderMaterial({ vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(20.0, 1.0, 30.0); }', fragmentShader: 'void main() { gl_FragColor = vec4(1.0); }' }));
      scene.add(dot); scene.background = new THREE.Color(0);
      const gl = renderer.getContext();
      const wide = (ratio) => { renderer.setPixelRatio(ratio); renderer.setRenderTarget(null); T.render(scene, camera); const w = gl.drawingBufferWidth, row = new Uint8Array(w * 4); gl.readPixels(0, gl.drawingBufferHeight >> 1, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, row); let n = 0; for (let i = 0; i < w; i++) if (row[i * 4] > 128) n++; return n; };
      const out = [wide(1), wide(2)]; renderer.setPixelRatio(was); return out;
    });
    tell(one >= 19 && one <= 21 && Math.abs(two - 2 * one) <= 2, 'støv og gnister er like store ved dobbel skarphet', `${one} og ${two} punkter`);
    await s.done('hakk');
  },

  async kontroll() {
    const s = await begin({ mode: 'gladiator', prepare: fakePad });
    const pad = async (o, sec) => { await s.ev((o) => { Object.assign(PAD, o); }, o); await s.run(sec); };
    const press = async (b, sec = 0.12) => { await pad({ down: { [b]: true } }, sec); await pad({ down: {} }, 0.3); };
    await s.run(2);
    await s.page.mouse.click(W / 2, H / 2); await s.settle();
    await s.ev(() => { PAD.on = true; T.game.blaster.owned = true; T.game.blaster.rounds = 8; });
    await s.run(0.3);
    const at = () => s.ev(() => ({ x: T.game.head.x, z: T.game.head.z, turn: T.game.camera.rotation.y, shots: T.game.blaster.rounds, light: T.game.light, page: T.game.menu.page, row: T.game.menu.at }));
    const a = await at();
    await pad({ axes: [0, 0, 1, 0] }, 0.5);
    const b = await at();
    tell(b.turn < a.turn - 0.8, 'høyre pinne: ser deg rundt', (a.turn - b.turn).toFixed(2));
    await pad({ axes: [0, -1, 0, 0] }, 1);
    await pad({ axes: [0, 0, 0, 0] }, 0.1);
    const c = await at();
    tell(Math.hypot(c.x - b.x, c.z - b.z) > 0.5, 'venstre pinne: går', Math.hypot(c.x - b.x, c.z - b.z).toFixed(2));
    await press(7);
    const d = await at();
    tell(d.shots < c.shots, 'RT: skyter', `${c.shots} til ${d.shots}`);
    await s.snap('kontroll');
    tell(await s.ev(() => /RT/.test(document.getElementById('keybar').textContent)), 'tastelinja viser knappene på kontrolleren');
    await press(9);
    tell((await at()).light, 'menyknappen: pause');
    await s.snap('kontroll-pause');
    await press(13);
    tell((await at()).row === 1, 'styrekrysset: neste valg');
    await s.page.waitForTimeout(400);
    await press(1); await press(1);
    tell(!(await at()).light, 'B: ut av pausen');
    await s.page.keyboard.press('KeyD'); await s.run(0.4); await s.page.waitForTimeout(350);
    tell(await s.ev(() => /CLICK/.test(document.getElementById('keybar').textContent)), 'tastaturet tar over igjen');
    await s.done('kontroll');
  },
};

(async () => {
  const names = Object.keys(checks).filter((n) => !only || only.split(',').includes(n));
  await Promise.all(names.map((n) => checks[n]().catch((e) => tell(false, n, e.message.slice(0, 300)))));
  console.log(bad ? `${bad} feil` : 'Alt i orden');
  process.exit(bad ? 1 : 0);
})();
