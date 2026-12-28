// PLAY WITH FRIENDS i startmenyen: eget rom på skjerm, koden tastet i brillene, feil kode og fullt rom. Trenger rommene lokalt, se tjeneste/rom/prov.mjs.
// ROM=ws://localhost:8898 node sperre/blind/vennemeny.cjs [bildemappe]
const fs = require('fs'), path = require('path');
const { open } = require('../lib.cjs');
const dir = process.argv[2]; if (dir) fs.mkdirSync(dir, { recursive: true });
const ROOMS = `globalThis.APE_ROOMS = '${process.env.ROM ?? 'ws://localhost:8898'}';`;
const PLAYED = "if (!localStorage.getItem('chimps.intro-3')) { localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.ny', 'false'); }";
const bad = [];
const need = (ok, what) => { if (!ok) { bad.push(what); console.log('FEIL', what); } };
const rest = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const start = async (o) => {
    const s = await open({ quiet: true, seed: 3, ...o });
    await s.ev(() => { T.side.enter(T.side.map); });
    await s.page.waitForFunction(() => T.game.running && T.game.quest, null, { timeout: 60000 });
    await s.run(15, { until: 'game.starts?.open' }); await s.run(1);
    s.type = async (...codes) => { for (const code of codes) { await s.ev((code) => { for (const t of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(t, { code, key: code, bubbles: true })); }, code); } await s.run(0.05); };
    s.digits = (code) => s.type(...[...code].map((d) => `Digit${d}`));
    s.until = async (f, sec, what) => { for (let i = 0; i < sec * 5; i++) { await s.run(0.1); if (await s.ev(f)) return true; await rest(150); } need(false, what); return false; };
    s.names = () => s.ev(() => T.game.starts?.list.map((l) => l.name) ?? []);
    s.lobby = (what) => s.until(() => T.game.bane.key === 'martins-kart' && !T.game.starts && !T.game.trip && !T.game.quest.finale && T.game.together.room.inside, 40, what);
    s.picture = (name) => dir && s.shot(path.join(dir, `${name}.png`));
    return s;
  };
  { const s = await start({}); need(!(await s.names()).includes('PLAY WITH FRIENDS'), 'valget er der også når rommene er stengt'); await s.close(); }

  // Den første er helt ny, åpner et rom og ser koden. Den andre er i brillene.
  const [a, b] = await Promise.all([start({ prepare: ROOMS }), start({ vr: true, prepare: ROOMS + PLAYED })]);
  await a.pick('PLAY WITH FRIENDS'); await a.run(0.1);
  await a.digits('12'); await a.type('Backspace'); need(await a.ev(() => T.game.starts.party.typed === '1'), 'Backspace'); await a.picture('kode'); await a.type('Backspace');
  await a.type('ArrowUp'); await a.type('ArrowUp'); // piltastene finner også fram
  await a.ev(() => T.game.starts.press('OPEN A ROOM'));
  await a.until(() => T.game.together.room.inside, 6, 'rommet åpnet seg ikke');
  const code = await a.ev(() => T.game.together.room.code); need(/^\d{6}$/.test(code), `koden er ${code}`);
  await a.picture('eget-rom');

  // Hånden vris til strålen treffer knappen, og så trykker avtrekkeren.
  const tap = async (name) => {
    const hit = await b.ev(async (name) => {
      const m = T.game.starts, i = m.list.findIndex((l) => l.name === name), g = T.game, V = g.head.constructor, c = T.vr.device.controllers.right;
      const { TOP, ROW, TALL, HIGH, WIDE } = await import(new URL('menytavle.js', location.href).href);
      const [x, y, w, h] = m.list[i].box ?? [40, TOP + i * ROW, 688, ROW - 10];
      const goal = m.mesh.localToWorld(new V(((x + w / 2) / 768 - 0.5) * WIDE, (0.5 - (y + h / 2) / TALL) * HIGH, 0));
      let [yaw, pitch] = [0, 0]; const Q = g.camera.quaternion.constructor, E = g.camera.rotation.constructor;
      for (let k = 0; k < 10; k++) {
        const q = new Q().setFromEuler(new E(pitch, yaw, 0, 'YXZ')); c.quaternion.set(q.x, q.y, q.z, q.w); await T.run(0.04);
        const h = g.hands().R, w = goal.clone().sub(h.position).normalize(), d = h.direction.clone().normalize();
        yaw += Math.atan2(w.x * d.z - w.z * d.x, w.x * d.x + w.z * d.z); pitch += Math.asin(w.y) - Math.asin(d.y);
      }
      return m.list[m.at]?.name;
    }, name);
    need(hit === name, `pekte på ${hit}, ikke ${name}`);
    await b.ev(() => T.vr.press('R', 'trigger', 1)); await b.run(0.1); await b.ev(() => T.vr.press('R', 'trigger', 0)); await b.run(0.1);
  };
  await tap('PLAY WITH FRIENDS');
  const wrong = code === '000000' ? '111111' : '000000';
  for (const d of wrong) await tap(d);
  await b.until(() => T.game.together.room.problem === 'No room with that code.' && T.game.starts.open, 6, 'ingen beskjed om feil kode'); await b.picture('feil-kode');
  await b.ev(() => T.vr.stick('R', 0, 1)); await b.run(0.1); await b.ev(() => T.vr.stick('R', 0, 0)); await b.run(0.1); // stikka flytter også
  for (const d of code.slice(0, 5)) await tap(d);
  await b.picture('brillene'); await tap(code[5]);
  await b.lobby('den i brillene kom ikke til lobbyen');
  await a.until(() => T.game.together.room.people.size === 1, 6, 'vennen kom ikke inn'); await a.run(0.1); await a.picture('venn-inne');
  need(await a.ev(() => T.game.starts?.open), 'menyen hos den første lukket seg');

  // Fullt rom: to til, og så er det stopp.
  await a.ev(async (code) => { const { Room } = await import(new URL('rom.js', location.href).href); window.more = [new Room(), new Room()]; for (const r of window.more) r.join(code); }, code);
  await rest(1500);
  const more = await a.ev(() => window.more.map((r) => r.state).join());
  need(more === 'inne,inne', `de to neste: ${more}`); await a.run(0.1); await a.picture('fullt-rom-verten');
  const c = await start({ prepare: ROOMS }); await c.pick('PLAY WITH FRIENDS'); await c.digits(code);
  await c.until(() => T.game.together.room.problem === 'The room is full.', 6, 'ingen beskjed om fullt rom'); await c.picture('fullt');
  // En helt ny spiller med koden, når det er plass igjen
  await a.ev(() => { for (const r of window.more) r.leave(); }); await rest(600);
  await c.digits(code); await c.until(() => T.game.bane.key === 'jungel' && !T.game.trip && T.game.together.room.inside, 40, 'en ny spiller kom ikke til jungelen'); await c.run(1); await c.picture('ny-i-jungelen');
  need((await a.names()).includes('GO TO JUNGLE'), 'den nye verten får ikke gå til jungelen'); await a.ev(() => T.game.starts.press('GO TO JUNGLE')); await a.until(() => T.game.bane.key === 'jungel' && !T.game.trip, 40, 'den første kom ikke til jungelen');
  await a.run(1); await rest(300); await b.run(0.5); await a.run(0.5);
  need(await a.ev((code) => T.game.together.room.code === code && [...T.game.together.guests.values()].filter((g) => g.shown).length >= 1, code), 'de to nye ser ikke hverandre i jungelen');
  for (const [name, s] of Object.entries({ a, b, c })) { need(!s.errors.length, `${name}: ${s.errors[0]}`); await s.close(); }
  console.log(bad.length ? `RØDT vennemeny: ${bad.join('; ')}` : 'GRØNT vennemeny'); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('RØDT', e); process.exit(1); });
