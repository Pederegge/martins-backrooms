// Tåler spillet det som går galt hos andre? Lagring som er sperret, full eller ødelagt, en feil i hvert bilde, tomme kontrollere, Meta-menyen og nett som ryker.
// node sperre/robust.cjs 0 1 kjører alt. node sperre/robust.cjs <del> <deler> kjører en del.
const fs = require('fs');
const http = require('http');
const path = require('path');
const { open, ROOT } = require('./lib.cjs');
const [part, parts] = [+(process.argv[2] ?? 0), +(process.argv[3] ?? 1)];

let red = 0;
const must = (ok, what) => { if (!ok) { red++; console.log(`RØDT ${what}`); } };
const problem = (s) => s.ev(() => document.querySelector('#problem').textContent);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// Starter spillet, går det, og får spilleren vite at det ikke lagres?
const stored = (name, prepare) => async () => {
  const s = await open({ quiet: true, prepare });
  try {
    must(/not saving/.test(await problem(s)), `${name}: forsiden sier ikke fra om at det ikke lagres`);
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(10);
    must(await s.ev(() => T.game.running), `${name}: spillet går ikke`);
    must(!s.errors.length, `${name}: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};
const locked = `for (const n of ['localStorage', 'sessionStorage']) Object.defineProperty(window, n, { configurable: true, get() { throw new DOMException('Access is denied', 'SecurityError'); } });`;
const full = `Storage.prototype.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };`;

// Søppel i alt som er lagret
const rotten = async () => {
  const s = await open({ quiet: true, map: 'kopiene' });
  try {
    await s.run(5);
    await s.ev(() => { for (const key of Object.keys(localStorage)) if (key !== 'chimps.helse') localStorage.setItem(key, '{"a":['); });
    const { errors, page } = s;
    await page.addInitScript(() => { for (const key of Object.keys(localStorage)) if (key !== 'chimps.helse') localStorage.setItem(key, '{"a":['); });
    await page.reload();
    await page.waitForFunction(() => window.T?.side, null, { timeout: 60000 });
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(10);
    must(await s.ev(() => T.game.running), 'ødelagt lagring: spillet går ikke');
    must(!errors.length, `ødelagt lagring: ${errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

const headset = async () => {
  const s = await open({ vr: true, quiet: true, map: 'kopiene', w: 480, h: 300 });
  try {
    await s.run(40, { until: '!game.trip && !game.readying && !game.quest.finale && game.me.root.visible' });
    // Hendene er med i bildet når du spiller, og borte bak Meta-menyen.
    await s.ev(() => { const { game } = T; const { render } = game.renderer; game.renderer.render = (...how) => { window.drawn = (window.drawn ?? 0) + 1; window.handed = game.me.root.visible; return render.apply(game.renderer, how); }; });
    const look = () => s.ev(() => ({ handed: window.handed, asleep: T.game.asleep, sound: T.game.context.state, handless: Boolean(T.game.handless), note: T.game.note.visible }));
    const see = (state) => s.ev((v) => T.vr.device.updateVisibilityState(v), state);
    await s.run(1); must((await look()).handed, 'hendene er ikke med i bildet');
    await see('visible-blurred'); await s.run(2);
    let now = await look();
    must(now.asleep && now.sound === 'suspended', 'spillet stopper ikke bak Meta-menyen');
    must(!now.handed, 'hendene ses bak Meta-menyen');
    await see('visible'); await s.run(2);
    now = await look(); must(!now.asleep && now.handed && now.sound === 'running', 'spillet går ikke videre etter Meta-menyen');
    const hold = (on) => s.ev((v) => { for (const c of Object.values(T.vr.device.controllers)) c.connected = v; }, on);
    await hold(false); await s.run(6);
    now = await look(); must(now.handless && now.note && now.sound === 'suspended', 'spillet venter ikke når begge kontrollerne er borte');
    await hold(true); await s.run(3);
    now = await look(); must(!now.handless && !now.note && now.sound === 'running', 'spillet går ikke videre når kontrollerne er tilbake');
    must(!s.errors.length, `i briller: ${s.errors[0]?.slice(0, 200)}`);
    // En feil i hvert bilde. Først skal det tegnes likevel, og så skal du ut med beskjed.
    await s.ev(() => { window.drawn = 0; T.game.quest.update = () => { throw new Error('prøvefeil'); }; });
    await s.run(1).catch(() => {});
    must(await s.ev(() => window.drawn) > 10, 'bildet fryser når noe feiler');
    for (let i = 0; i < 20 && await s.ev(() => T.game.running); i++) { await s.run(1).catch(() => {}); await wait(300); }
    await wait(800);
    must(!await s.ev(() => T.game.running || T.game.inVR), 'en feil i hvert bilde tar deg ikke ut av spillet');
    must(/broke/.test(await problem(s)), 'forsiden sier ikke at noe gikk galt');
    must(s.errors.filter((e) => /prøvefeil/.test(e)).length === 1, 'den samme feilen meldes flere ganger');
    // Og så inn igjen
    await s.ev(() => { T.game.quest.update = null; return T.side.enter(T.side.saved?.bane ?? T.side.map, T.side.saved?.trip); });
    await s.run(3);
    must(await s.ev(() => T.game.running && T.game.inVR), 'man kommer ikke inn igjen etter en feil');
  } finally { await s.close(); }
};

const offline = async () => {
  const s = await open({ quiet: true, map: 'kopiene' });
  try {
    await s.run(5);
    const go = (until) => s.ev(() => T.game.startTrip('kart', { to: 'arena' })).then(() => s.run(60, { until }));
    await s.page.context().setOffline(true);
    await go('!game.travelling && !game.trip && !game.readying');
    must(await s.ev(() => T.game.running && T.game.bane.key === 'kopiene'), 'uten nett: du kommer ikke tilbake der du var');
    must(await s.ev(() => T.says.some((t) => /did not load/.test(t.text ?? t))), 'uten nett: ingen beskjed');
    await s.page.context().setOffline(false);
    await go('!game.travelling && !game.trip && !game.readying && game.bane.key === "arena"');
    must(await s.ev(() => T.game.bane.key === 'arena'), 'nettet er tilbake, men reisen går ikke');
  } finally { await s.close(); }
};

// Feilmeldingen: borte når den er slått av, og ingenting sendes før noen trykker.
const report = async () => {
  let s = await open({ quiet: true, prepare: 'globalThis.APE_REPORT = false;' });
  must(await s.ev(() => document.querySelector('#wrong').hidden), 'knappen for feil vises selv om den er av');
  await s.close();
  const sent = [];
  const service = http.createServer((q, r) => {
    let text = '';
    q.on('data', (d) => { text += d; }).on('end', () => {
      if (q.method === 'POST' && q.url === '/feil') sent.push(JSON.parse(text));
      r.writeHead(200, { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*' }).end('{"ok":true}');
    });
  });
  await new Promise((go) => { service.listen(0, go); });
  s = await open({ quiet: true, prepare: `globalThis.APE_REPORT = true; globalThis.APE_SERVER = 'http://localhost:${service.address().port}';` });
  try {
    await s.ev(() => console.error(new Error('Cannot read "Ola Nordmann" 47123456 at https://x.no/hemmelig?navn=ola')));
    await wait(300);
    must(!sent.length, 'en feil sendes uten at en voksen har sagt ja');
    await s.page.click('#wrong');
    await s.page.click('#wrongpanel button >> text=I am stuck');
    await wait(500);
    must(sent.length === 1 && sent[0].what === 'fast', 'knappen på forsiden sender ikke');
    must(Object.keys(sent[0] ?? {}).sort().join() === 'machine,place,text,version,vr,what', 'meldingen har noe annet i seg enn den skal');
    must(!/ola|4712|hemmelig/i.test(JSON.stringify(sent)), 'meldingen har noe personlig i seg');
    must(/Thank you/.test(await s.page.textContent('#wrongpanel')), 'ingen kvittering');
    await s.ev(() => T.side.enter(T.side.map)); await s.run(10);
    await s.ev(() => { T.game.menu.show(true); });
    must(await s.ev(() => T.game.menu.list.some((l) => l.name === 'TELL US') && T.game.menu.list.length <= 8), 'knappen mangler i pausemenyen');
    await s.ev(() => T.game.menu.press('TELL US'));
    await s.ev(() => T.game.menu.press('SOMETHING WENT WRONG'));
    await s.ev(() => T.game.menu.press('THE SOUND IS WRONG'));
    await wait(500);
    must(sent.length === 2 && sent[1].what === 'lyd' && sent[1].place !== 'front-page', 'knappen i pausemenyen sender ikke');
    must(await s.ev(() => T.game.menu.titles().galt) === 'Sent. Thank you!', 'ingen kvittering i pausemenyen');
    // Hva du synes, og hva som burde vært annerledes. Feilen spillet merket, skal ikke være med.
    await s.ev(() => { T.game.menu.press('BACK'); T.game.menu.press('I LOVE IT'); }); await wait(300);
    await s.ev(() => T.game.menu.press('TOO HARD')); await wait(500);
    must(sent.length === 4 && sent[2].what === 'elsker' && sent[3].what === 'vanskelig' && !sent[2].text && !sent[3].text, 'det du synes, sendes ikke riktig');
    must(await s.ev(() => T.game.menu.titles().endre) === 'Sent. Thank you!', 'ingen kvittering for det du synes');
    await s.ev(() => T.game.menu.press('DONE')); must(await s.ev(() => T.game.menu.page) === 'root', 'DONE går ikke tilbake');
  } finally { await s.close(); service.close(); }
};

// Musikken og monsterlydene i labyrinten venter mens du er i jungelen i starten, og er der når du kommer til lobbyen.
const late = async () => {
  const s = await open({ quiet: true, prepare: "localStorage.setItem('chimps.intro-3', '1')" });
  try {
    const got = [];
    s.page.on('request', (q) => got.push(q.url()));
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(15, { until: 'game.starts?.open' });
    const early = got.filter((url) => /lyd\/puls\/|musikk-jakt|monstre\/lyd\/skrik/.test(url));
    must(!early.length, `hentes for tidlig: ${early[0]}`);
    await s.pick('GO TO LOBBY');
    await s.run(45, { until: "game.bane.key==='martins-kart'&&!game.trip" }); // til filmen der du våkner er ferdig, for lydene hentes først da
    for (let i = 0; i < 20 && !(await s.ev(() => T.game.sound.score.hearts.get(T.game.sound.score.main)?.pulse && T.game.sound.score.hearts.get('lobby')?.pulse)); i++) { await s.run(1); await wait(500); }
    must(await s.ev(() => Boolean(T.game.sound.score.hearts.get(T.game.sound.score.main)?.pulse)), 'musikken i labyrinten kom aldri');
    must(await s.ev(() => Boolean(T.game.sound.score.hearts.get('lobby')?.pulse)), 'musikken i lobbyen kom aldri');
    must(got.some((url) => /monstre\/lyd\/skrik/.test(url)), 'lydene til monstrene kom aldri');
    must(!s.errors.length, `musikk som venter: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// På vei til en ny bane i mørket: ildfluene skal synes også mens stedet gjøres klart, og lista over filer som hentes på forhånd, skal stemme.
// Turen går bakover i historien, for ellers kommer regnskapet i stedet for mørket.
const journey = async () => {
  const lists = JSON.parse(fs.readFileSync(path.join(ROOT, 'verden/rom/filer.json'), 'utf8'));
  for (const file of new Set(Object.values(lists).flat())) must(fs.existsSync(path.join(ROOT, file)), `rom/filer.json har en fil som er borte: ${file}. Kjør verden/verktoy/filer.cjs`);
  const s = await open({ quiet: true, map: 'romskip' });
  try {
    await s.run(5);
    await s.ev(() => {
      const { game } = T;
      const { render } = game.renderer;
      window.seen = { all: 0, lit: 0 };
      game.renderer.render = (...how) => {
        if (game.readying?.round && how[1] === game.camera && !game.renderer.getRenderTarget()) {
          const { mesh, uniforms } = game.waits;
          const at = game.camera.matrixWorld.elements;
          window.seen.all++;
          if (mesh?.visible && uniforms.uMuch.value > 0.1 && Math.hypot(mesh.position.x - at[12], mesh.position.y - at[13], mesh.position.z - at[14]) < 1.5) window.seen.lit++;
        }
        return render.apply(game.renderer, how);
      };
      game.quest.finale?.dispose();
      game.quest.finale = null;
      game.waits.dark = 5; // som om det alt har vært mørkt lenge
      game.whisk({ to: 'arena', dark: true });
    });
    await s.run(60, { until: `!game.travelling && !game.readying && game.bane.key === 'arena'` });
    const { all: frames, lit } = await s.ev(() => window.seen);
    must(frames > 3 && lit > frames * 0.6, `det er helt svart mens banen gjøres klar (${lit} av ${frames} bilder har ildfluer)`);
    must(!s.errors.length, `reisen: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// Kommer startmenyen før lobbyen er tegnet, og er lobbyen klar når du går dit?
const start = async () => {
  const s = await open({ vr: true, quiet: true });
  try {
    await s.ev(() => {
      const { game } = T;
      const { render } = game.renderer;
      window.early = 0;
      game.renderer.render = (...how) => { if (!game.starts?.open && !window.menu && game.world?.group.visible) window.early++; return render.apply(game.renderer, how); };
    });
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(15, { until: 'game.starts?.open' });
    must(await s.ev(() => { window.menu = true; return T.game.starts?.open; }), 'startmenyen kommer ikke');
    must(!(await s.ev(() => window.early)), 'lobbyen tegnes før startmenyen er framme, og da står brillene tomme imens');
    await s.ev(() => T.game.quest.finale.pick('lobby'));
    await s.run(60, { until: '!game.readying && !game.quest.finale && !game.trip' });
    must(await s.ev(() => T.game.behind?.done && T.game.world.group.visible && T.game.running), 'lobbyen ble ikke klar etter startmenyen');
    // Skiltene over portalene ligger på ett stort bilde. Males alle om på én gang, stopper bildet hver gang du bytter figur.
    const signs = await s.ev(() => { const { gates } = T.game.quest; gates.stale = true; return gates.map.version; });
    await s.run(3);
    must(await s.ev((was) => { const { gates } = T.game.quest; return !gates.stale && !gates.todo.length && gates.map.version === was; }, signs), 'alle portalskiltene i lobbyen sendes til skjermkortet på én gang');
    must(!s.errors.length, `starten: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// Kommer regnskapet før den neste banen er klar, og går turen videre når den er det? Kommer du tilbake til et sted, skal det ikke lages på nytt.
const board = async () => {
  const s = await open({ quiet: true, map: 'arena' });
  try {
    await s.run(3);
    await s.ev(() => T.game.whisk({ to: 'romskip', dark: true }));
    await s.run(60, { until: 'game.quest.finale?.board' });
    must(await s.ev(() => Boolean(T.game.aside)), 'regnskapet venter på at den neste banen skal bli klar, og da er det svart imens');
    // Tavla og bladene dekker alt, så det bak skal ikke tegnes, heller ikke når det er klart.
    const calls = await s.ev(() => {
      const { game } = T;
      const { info } = game.renderer;
      const { aside, cold } = game;
      const { autoReset } = info;
      game.aside = null;
      game.cold = false;
      info.autoReset = false;
      info.reset();
      const { dry } = T;
      T.dry = false;
      game.frame(performance.now());
      const { calls } = info.render;
      T.dry = dry;
      Object.assign(info, { autoReset });
      Object.assign(game, { aside, cold });
      return calls;
    });
    must(calls > 0 && calls < 60, `${calls} tegnekall med regnskapet framme, så noe bak tavla tegnes`);
    // To trykk, så du går videre med en gang.
    for (let i = 0; i < 2; i++) {
      await s.ev(() => T.game.keys.add('Enter'));
      await s.run(0.1);
      await s.ev(() => T.game.keys.delete('Enter'));
      await s.run(0.1);
    }
    await s.run(30, { until: '!game.quest.finale?.board' });
    must(await s.ev(() => !T.game.aside && T.game.bane.key === 'romskip' && T.game.running), 'turen går ikke videre etter regnskapet');
    const made = await s.ev(() => { window.before = new Set(T.game.renderer.info.programs.map((p) => p.cacheKey)); return window.before.size; });
    const go = (to) => s.ev((to) => { const { game } = T; game.quest.finale?.dispose(); game.quest.finale = null; game.whisk({ to, dark: true }); }, to);
    await go('arena');
    await s.run(60, { until: `!game.travelling && !game.readying && !game.aside && game.bane.key === 'arena'` });
    const kept = await s.ev(() => { const now = new Set(T.game.renderer.info.programs.map((p) => p.cacheKey)); return [...window.before].filter((k) => now.has(k)).length; });
    must(kept === made, `skjermkortet må lage ${made - kept} av ${made} programmer på nytt når du kommer tilbake`);
    must(!s.errors.length, `regnskapet: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// Våpen, kasser og aper i Gun Ape PvP skal være laget når du kommer fram. Ellers hakker det mens du spiller.
const dressed = async () => {
  const s = await open({ quiet: true, map: 'arena' });
  try {
    await s.run(3);
    await s.ev(() => T.game.startTrip('kart', { to: 'duell', dark: true }));
    await s.run(60, { until: "game.bane.key === 'duell' && !game.travelling && !game.readying" });
    const [apes, many] = await s.ev(() => { const { chapter } = T.game.quest; return [chapter.apes?.bots.length ?? 0, chapter.many]; });
    must(many > 0 && apes === many, `${apes} av ${many} aper er framme når du kommer til Gun Ape PvP`);
    must(!s.errors.length, `Gun Ape PvP: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// Den store jungelen skal lages mens du er i menyen og ved pytten, ikke når du er på vei dit. Går du til lobbyen i stedet, skal den ryddes bort.
const beforehand = async () => {
  const s = await open({ quiet: true });
  try {
    await s.ev(() => T.side.enter(T.side.map));
    await s.run(15, { until: 'game.starts?.open' });
    await s.ev(() => T.game.quest.finale.pick('new'));
    // Byggingen går i ekte tid, så prøven må vente på den.
    for (let i = 0; i < 60 && !(await s.ev(() => T.game.beforehand?.built)); i++) { await s.run(0.1); await wait(250); }
    must(await s.ev(() => T.game.beforehand?.built), 'den store jungelen bygges ikke bak menyen');
    await s.run(30, { until: '!game.quest.finale.titled' });
    for (let i = 0; i < 150 && !(await s.ev(() => T.game.beforehand?.done)); i++) { await s.run(0.4, { until: 'game.beforehand?.done' }); await wait(60); }
    must(await s.ev(() => T.game.beforehand?.done), 'den store jungelen blir ikke klar mens du er ved pytten');
    await s.ev(() => { window.big = T.game.beforehand.world; T.game.quest.finale.rise(); });
    await s.run(60, { until: "game.bane.key === 'jungel' && !game.travelling && !game.readying" });
    must(await s.ev(() => T.game.world === window.big && T.game.world.group.parent === T.game.scene && T.game.world.group.visible && !T.game.beforehand), 'den store jungelen lages på nytt på veien');
    must(!s.errors.length, `på forhånd: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

// Når historien er fullført, er lobbyen full av aper. Da tegnes bare det som kan ses, se verden/innsyn.js. Er det lett nok, og er bildet det samme som når alt tegnes?
const HEAVY = 300; // tegnekall for begge øynene med speilet. Målet er 200, og hit er vi kommet, for lobbyen er full av aper
const crowd = async () => {
  const s = await open({ vr: true, seed: 5, quiet: true, query: '?test', prepare: "localStorage.setItem('chimps.intro-3','1');for(const k of ['','.test']){localStorage.setItem('chimps.ny'+k,'false');localStorage.setItem('chimps.hjemme'+k,'true');}" });
  try {
    await s.page.waitForFunction(() => document.querySelectorAll('#stops button:not([disabled])').length > 10, null, { timeout: 60000 });
    await s.ev(() => document.querySelectorAll('#stops button')[0].click());
    await s.page.waitForFunction(() => T.game.running && T.game.quest && !document.querySelector('#play').disabled, null, { timeout: 60000 });
    await s.run(15, { until: 'game.starts?.open' });
    await s.ev(() => T.game.quest.finale.pick('lobby'));
    for (let i = 0; i < 60 && !(await s.ev(() => !T.game.quest.finale && !T.game.trip && !T.game.readying)); i++) { await s.run(0.5); await wait(60); }
    for (let i = 0; i < 8; i++) { await s.run(1); await wait(150); }
    must(await s.ev(() => T.game.quest.lobby?.folk?.throng?.people.length > 5), 'apene er ikke i lobbyen etter historien');
    await s.ev(() => {
      const g = T.game, r = g.renderer, gl = r.getContext(), { lobby } = g.quest;
      const draw = (cut) => {
        const view = g.walls.lens(g), { look } = view, { autoReset } = r.info;
        if (!cut) { view.release(g); view.look = () => {}; }
        r.info.autoReset = false;
        r.info.reset();
        for (const m of lobby.mirrors ?? []) { m.turn = 5; m.spare = 0; m.reflect(g); }
        if (!cut) view.release(g);
        view.look = look;
        if (cut) g.walls.face(g);
        T.render(g.scene, g.camera);
        const pixels = new Uint8Array(gl.drawingBufferWidth * gl.drawingBufferHeight * 4);
        gl.readPixels(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
        r.info.autoReset = autoReset;
        return [r.info.render.calls, pixels];
      };
      window.sees = async (x, z, yaw) => {
        g.body.rotation.y = 0;
        g.body.updateMatrixWorld(true);
        T.vr.look(yaw, 0);
        await T.run(0.02);
        const p = lobby.group.localToWorld(g.head.clone().set(x, 0, z));
        g.body.position.x += p.x - g.head.x;
        g.body.position.z += p.z - g.head.z;
        await T.run(0.15);
        T.dry = false;
        const [, all] = draw(false);
        const [calls, now] = draw(true);
        T.dry = true;
        let gone = 0;
        let light = 0;
        for (let i = 0; i < all.length; i += 4) { light += all[i]; if (Math.abs(all[i] - now[i]) > 12 || Math.abs(all[i + 1] - now[i + 1]) > 12 || Math.abs(all[i + 2] - now[i + 2]) > 12) gone++; }
        return { calls, gone, light: (4 * light) / all.length };
      };
    });
    for (const at of [[4, 11, 2.36], [-2, 11, 0.79], [6, 3, 3.93], [4, 9, 2.36], [2, 1, 4.71], [9.5, 13.2, 1.64], [12.2, 10.8, 4.18], [6, 4.8, 4.55], [8.5, -6, 3.14], [-1.9, 1.6, 0.25]]) {
      const { calls, gone, light } = await s.ev((v) => window.sees(...v), at);
      must(calls <= HEAVY, `lobbyen etter historien: ${calls} tegnekall fra ${at}, høyst ${HEAVY}`);
      must(light > 5, `lobbyen etter historien: bildet fra ${at} er svart`);
      must(gone < 500, `lobbyen etter historien: noe mangler i bildet fra ${at}, ${gone} punkter er ulike`);
    }
    must(!s.errors.length, `lobbyen etter historien: ${s.errors[0]?.slice(0, 200)}`);
  } finally { await s.close(); }
};

const all = [stored('sperret lagring', locked), stored('full lagring', full), rotten, headset, offline, report, late, journey, start, board, dressed, beforehand, crowd];
(async () => {
  for (const [i, test] of all.entries()) {
    if (i % parts !== part) continue;
    try { await test(); } catch (e) { red++; console.log(`RØDT, prøve ${i} stoppet: ${e.message.slice(0, 300)}`); }
  }
  if (!red) console.log('GRØNT');
  process.exit(red ? 1 : 0);
})();
