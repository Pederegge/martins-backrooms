// Startmenyen: kommer den sammen med logoen, står riktige knapper der, og går hvert valg dit det skal uten at den lagrede turen blir borte?
// node sperre/blind/meny.cjs [bildemappe] [bare delene med disse navnene, med komma mellom]
const fs = require('fs'), path = require('path');
const { open, trip } = require('../lib.cjs');
const dir = process.argv[2]; if (dir) fs.mkdirSync(dir, { recursive: true });
const PLAYED = "if (!localStorage.getItem('chimps.intro-3')) { localStorage.setItem('chimps.intro-3', '1'); localStorage.setItem('chimps.ny', 'false'); }";
const LOCKED = "if (!localStorage.getItem('chimps.laaser')) localStorage.setItem('chimps.laaser', '{\"open\":[]}');";
const HOME = "localStorage.setItem('chimps.hjemme', 'true');";
const only = process.argv[3]?.split(',');
const parts = [];
const part = (name, f) => { if (!only || only.includes(name)) parts.push([name, f]); };
const bad = [];
const need = (ok, what) => { if (!ok) { bad.push(what); console.log('FEIL', what); } };

(async () => {
  const end = async (s, name) => { need(!s.errors.length, `${name}: ${s.errors[0]}`); await s.close(); console.log('ferdig', name); };
  const start = async (o) => {
    const s = await open({ quiet: true, seed: 3, ...o });
    await s.ev(() => { T.side.enter(T.side.map); });
    await s.page.waitForFunction(() => T.game.running && T.game.quest, null, { timeout: 60000 });
    await s.run(15, { until: 'game.starts?.open' }); await s.run(1);
    s.names = () => s.ev(() => T.game.starts?.list.map((l) => l.name) ?? []);
    s.at = async (key) => { for (let i = 0; i < 40; i++) { await s.run(1); await new Promise((r) => setTimeout(r, 150)); if (await s.ev((key) => T.game.bane.key === key && !T.game.travelling && !T.game.starts && T.game.trip?.kind !== 'kart', key)) return true; } return false; };
    s.saved = () => s.ev(() => ({ now: JSON.parse(localStorage.getItem('chimps.lagret'))?.map ?? null, other: JSON.parse(localStorage.getItem('chimps.lagret.annen'))?.map ?? null }));
    return s;
  };
  const same = (a, b, what) => need(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)}`);
  const picture = (s, name) => dir && s.shot(path.join(dir, `${name}.png`));

  // Helsevarselet: alene før logoen første gang, og så aldri mer
  const note = async (vr) => {
    const s = await open({ quiet: true, seed: 3, vr, health: true });
    const enter = async () => { await s.ev(() => { T.side.enter(T.side.map); }); await s.page.waitForFunction(() => T.game.running && T.game.quest, null, { timeout: 60000 }); };
    const state = () => s.ev(() => ({ names: T.game.starts?.list.map((l) => l.name), open: T.game.starts?.open, logo: T.game.quest.finale.titled.root.visible, stored: localStorage.getItem('chimps.helse') }));
    const press = async () => {
      if (!vr) { await s.ev(() => { for (const type of ['keydown', 'keyup']) dispatchEvent(new KeyboardEvent(type, { code: 'Enter', key: 'Enter', bubbles: true })); }); return; }
      await s.ev(() => T.vr.press('R', 'trigger', 1)); await s.run(0.15);
    };
    await enter(); await s.run(0.3); await press(); if (vr) await s.ev(() => T.vr.press('R', 'trigger', 0));
    await s.run(4);
    same(await state(), { names: ['OK'], open: true, logo: false, stored: null }, 'varselet første gang');
    await picture(s, vr ? 'vr-helse' : 'helse');
    if (vr) { await s.ev(() => T.vr.look(2.6)); await s.run(2); need(await s.ev(() => { const p = T.game.starts.mesh.getWorldPosition(T.game.head.clone()).sub(T.game.head).normalize(); return p.dot(T.game.forward) > 0.8; }), 'varselet kom ikke etter da du snudde deg'); }
    await press(); await s.run(0.3);
    same(await state(), { names: [], open: false, logo: true, stored: '1' }, 'etter OK');
    need(await s.ev(() => !T.game.quest.finale.titled.hurry), 'knappen som lukket varselet, hoppet over logoen');
    if (vr) await s.ev(() => T.vr.press('R', 'trigger', 0));
    await s.run(15, { until: 'game.starts?.open' });
    same((await state()).names, ['PLAY IN THE JUNGLE', 'START THE STORY', 'DIFFICULTY', 'SETTINGS'], 'menyen etter varselet');
    if (!vr) {
      await s.ev(() => document.querySelector('#out').click()); await new Promise((r) => setTimeout(r, 1500));
      await enter(); await s.run(0.5); need((await state()).logo, 'varselet kom igjen');
    }
    await end(s, vr ? 'helse i brillene' : 'helse');
  };
  part('helse', () => note(false));
  part('helse i brillene', () => note(true));
  part('ny', async () => { // Helt ny
    const s = await start({});
    same(await s.names(), ['PLAY IN THE JUNGLE', 'START THE STORY', 'DIFFICULTY', 'SETTINGS'], 'ny spiller');
    await picture(s, 'ny');
    await s.pick('SETTINGS'); await s.run(0.2); await picture(s, 'innstillinger');
    await s.pick('MUSIC'); need(await s.ev(() => JSON.parse(localStorage.getItem('chimps.innstillinger')).music === 3 && T.game.sound.loudness.gain), 'MUSIC endret ikke noe');
    await s.pick('BACK'); await s.pick('START THE STORY'); await s.run(0.2); await picture(s, 'grad');
    await s.pick('LEGEND'); await s.run(5, { until: '!game.quest.finale.titled' }); await s.run(1.5);
    need(await s.ev(() => localStorage.getItem('chimps.nivaa') === 'legend' && !T.game.starts && T.game.quest.finale?.part === 'lek' && T.game.trip.free), 'ny tur begynte ikke');
    await picture(s, 'pytten');
    await end(s, 'ny');
  });
  part('lobby', async () => { // Har vært i lobbyen, men ikke fullført
    const s = await start({ prepare: PLAYED + LOCKED });
    same(await s.names(), ['START NEW GAME', 'GO TO LOBBY', 'GO TO JUNGLE', 'DIFFICULTY', 'SETTINGS'], 'har vært i lobbyen');
    await s.pick('GO TO LOBBY'); need(await s.at('martins-kart'), 'kom ikke til lobbyen');
    await s.run(3); await picture(s, 'lobby'); need(await s.ev(() => !T.game.quest.finale || T.game.quest.finale.part !== 'lek'), 'introen fortsatte'); await end(s, 'lobby');
  });
  part('jungel', async () => { // Har fullført
    const s = await start({ prepare: PLAYED + HOME });
    same(await s.names(), ['START NEW GAME', 'GO TO LOBBY', 'GO TO JUNGLE', 'DIFFICULTY', 'SETTINGS'], 'har fullført');
    await s.pick('GO TO JUNGLE'); need(await s.at('jungel'), 'kom ikke til jungelen'); await end(s, 'jungel');
  });
  part('fortsett', async () => { // Midt i en tur, med våpen. Fortsett, og se at alt er med
    const sword = { owned: true, power: 2, blaster: true, shield: 1 };
    const s = await start({ prepare: `${PLAYED}${LOCKED} if (!localStorage.getItem('chimps.lagret')) localStorage.setItem('chimps.lagret', '${JSON.stringify(trip('romskip', { lives: 3, sword }))}');` });
    same(await s.names(), ['CONTINUE', 'START NEW GAME', 'GO TO LOBBY', 'GO TO JUNGLE', 'DIFFICULTY', 'SETTINGS'], 'midt i en tur');
    await picture(s, 'fortsett');
    await s.pick('CONTINUE'); need(await s.at('romskip'), 'CONTINUE kom ikke fram');
    same(await s.ev(() => { const g = T.game; return [g.quest.lives, g.quest.core, g.sword.owned, g.sword.power, g.blaster.owned, g.kite.level, [...g.skills.owned.keys()].length > 0, g.quest.fresh]; }), [3, true, true, 2, true, 1, true, false], 'tingene etter CONTINUE');
    await end(s, 'fortsett');
  });
  part('to turer', async () => { // Begynner på nytt over en tur som var kommet lenger. Den gamle skal ligge igjen, og kunne tas opp
    const s = await start({ prepare: `${PLAYED} if (!localStorage.getItem('chimps.lagret')) localStorage.setItem('chimps.lagret', '${JSON.stringify(trip('oya'))}');` });
    await s.begin('EASY'); same(await s.saved(), { now: 'oya', other: null }, 'ved ny tur');
    await s.ev(() => T.game.quest.finale.leave({ to: 'havet', dark: true })); need(await s.at('havet'), 'kom ikke til havet');
    same(await s.saved(), { now: 'havet', other: 'oya' }, 'framme ved havet');
    need(await s.ev(() => !JSON.parse(localStorage.getItem('chimps.klart') ?? '[]').includes('oya')), 'øya ble regnet som klart');
    await s.ev(() => document.querySelector('#out').click()); await new Promise((r) => setTimeout(r, 1500));
    await s.ev(() => { T.side.enter(T.side.map); }); await s.page.waitForFunction(() => T.game.running && T.game.quest, null, { timeout: 60000 });
    await s.run(15, { until: 'game.starts?.open' }); await s.run(1);
    same((await s.names()).slice(0, 2), ['CONTINUE', 'CONTINUE OLD GAME'], 'to turer'); await picture(s, 'to-turer');
    await s.pick('CONTINUE OLD GAME'); need(await s.at('oya'), 'den gamle turen kom ikke fram'); same(await s.saved(), { now: 'oya', other: 'havet' }, 'etter byttet');
    await end(s, 'to turer');
  });
  part('briller', async () => { // I brillene: pek på en knapp og trykk av
    const s = await start({ vr: true, prepare: PLAYED });
    // Hånden vris til strålen treffer midten av knappen.
    const point = (name) => s.ev(async (name) => {
      const m = T.game.starts ?? T.game.menu, i = m.list.findIndex((l) => l.name === name), V = T.game.head.constructor, c = T.vr.device.controllers.right;
      const { TOP, ROW, TALL, HIGH } = await import(new URL('menytavle.js', location.href).href);
      const goal = m.mesh.localToWorld(new V(0, (0.5 - (TOP + (i + 0.45) * ROW) / TALL) * HIGH, 0));
      let [yaw, pitch] = [0, 0]; const Q = T.game.camera.quaternion.constructor, E = T.game.camera.rotation.constructor;
      for (let k = 0; k < 12; k++) {
        const q = new Q().setFromEuler(new E(pitch, yaw, 0, 'YXZ')); c.quaternion.set(q.x, q.y, q.z, q.w); await T.run(0.06);
        const h = T.game.hands().R, w = goal.clone().sub(h.position).normalize(), d = h.direction.clone().normalize();
        yaw += Math.atan2(w.x * d.z - w.z * d.x, w.x * d.x + w.z * d.z); pitch += Math.asin(w.y) - Math.asin(d.y);
      }
      return m.list[m.at]?.name;
    }, name);
    const pull = async () => { await s.ev(() => T.vr.press('R', 'trigger', 1)); await s.run(0.15); await s.ev(() => T.vr.press('R', 'trigger', 0)); await s.run(0.15); };
    await s.ev(() => T.vr.look(2.6)); await s.run(2);
    need(await s.ev(() => { const m = T.game.starts.mesh, p = m.getWorldPosition(T.game.head.clone()).sub(T.game.head).normalize(); return p.dot(T.game.forward) > 0.8; }), 'menyen kom ikke etter da du snudde deg');
    await s.ev(() => T.vr.look(0)); await s.run(2);
    same(await point('SETTINGS'), 'SETTINGS', 'peker på'); await picture(s, 'vr'); await pull();
    same(await s.names(), ['MUSIC', 'SOUNDS', 'TURNING', 'COMFORT', 'RUMBLE', 'BACK'], 'innstillinger i brillene');
    same(await point('TURNING'), 'TURNING', 'peker på'); await pull(); await picture(s, 'vr-innstillinger');
    need(await s.ev(() => JSON.parse(localStorage.getItem('chimps.innstillinger'))?.turn === 1), 'TURNING endret ikke noe');
    await point('BACK'); await pull(); await point('START NEW GAME'); await pull(); same(await point('HARD'), 'HARD', 'peker på'); await pull();
    await s.run(5, { until: '!game.quest.finale.titled' });
    need(await s.ev(() => localStorage.getItem('chimps.nivaa') === 'hard' && !T.game.starts), 'ny tur i brillene begynte ikke');
    await s.run(2); await s.ev(() => T.vr.press('L', 'y-button', 1)); await s.run(0.2); await s.ev(() => T.vr.press('L', 'y-button', 0)); await s.run(0.3); await picture(s, 'vr-pause');
    need(await s.ev(() => T.game.menu.open), 'pausemenyen kom ikke i brillene');
    await end(s, 'briller');
  });
  part('pause', async () => { // Pausemenyen: bytt grad midt i spillet
    const s = await open({ map: 'arena', quiet: true, seed: 3 }); await s.run(3);
    for (let i = 0; i < 30 && await s.ev(() => Boolean(T.game.trip || T.game.quest.finale)); i++) { await s.ev(() => T.keys('Enter')); await s.run(1.7); await s.ev(() => T.keys()); await s.run(0.3); }
    const now = () => s.ev(() => [T.game.quest.lives, +T.game.fierce.toFixed(3)]);
    const [lives, fierce] = await now();
    await s.run(1.2); await s.ev(() => T.game.pressLight()); await s.run(0.3); await picture(s, 'pause');
    const change = async (name) => { await s.pick('DIFFICULTY'); await s.run(0.1); if (name === 'EASY') await picture(s, 'pause-grad'); await s.pick(name); await s.run(0.1); };
    await change('EASY'); same(await now(), [lives + 2, +(fierce * 0.82).toFixed(3)], 'easy');
    await change('LEGEND'); same(await now(), [Math.max(1, lives - 2), +(fierce * 1.25).toFixed(3)], 'legend');
    await change('MEDIUM'); same(await now(), [lives, fierce], 'tilbake til medium');
    need(await s.ev(() => T.game.light && T.game.menu.open), 'pausen sluttet av seg selv');
    await s.pick('CONTINUE'); need(await s.ev(() => !T.game.light), 'CONTINUE');
    await end(s, 'pause');
  });
  // To om gangen, så det går fortere uten at maskinen blir for treg.
  const work = async () => { while (parts.length) { const [name, f] = parts.shift(); await f().catch((e) => need(false, `${name}: ${e.message}`)); } };
  await Promise.all([work(), work()]);
  console.log(bad.length ? `RØDT meny: ${bad.join('; ')}` : 'GRØNT meny'); process.exit(bad.length ? 1 : 0);
})().catch((e) => { console.error('RØDT', e); process.exit(1); });
