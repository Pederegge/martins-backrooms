// Pausemenyen på alle banene: kommer den fram, og virker hvert valg uten at du mister det du har samlet?
// node sperre/blind/pause.cjs <bane> [bilde]
const { open } = require('../lib.cjs');
(async () => {
  const [map, picture] = process.argv.slice(2);
  const s = await open(['oya', 'havet', 'bum', 'romskip', 'ruinbyen', 'kopiene', 'arena'].includes(map) ? { map, seed: 3 } : { mode: map, seed: 3 });
  const bad = [];
  const need = (ok, what) => { if (!ok) bad.push(what); };
  const menu = () => s.ev(() => ({ open: T.game.menu.open, light: T.game.light, names: T.game.menu.list.map((l) => l.name), at: T.game.head.toArray().map((v) => +v.toFixed(1)), key: T.game.bane.key, taken: T.game.quest.items.filter((i) => i.taken).length, lives: T.game.quest.lives, parked: T.game.quest.parked?.map ?? null }));
  const press = async (code) => { await s.ev((code) => { dispatchEvent(new KeyboardEvent('keydown', { code, key: code, bubbles: true })); dispatchEvent(new KeyboardEvent('keyup', { code, key: code, bubbles: true })); }, code); };
  // Åpner menyen og velger. Det tar litt tid mellom hvert trykk på lyset, og den tida er ekte.
  const pick = async (name) => {
    await s.run(1.2);
    await press('KeyL'); await s.run(0.3);
    const m = await menu();
    const i = m.names.indexOf(name);
    if (!m.open || i < 0) { bad.push(`${name} mangler: ${JSON.stringify(m)}`); await press('KeyL'); return false; }
    await press(`Digit${i + 1}`);
    return true;
  };
  for (let i = 0; i < 40; i++) { await s.run(1); if (await s.ev(() => !T.game.trip && !T.game.quest.finale && !T.game.stuck && !T.game.scare)) break; await press('Enter'); }
  await s.ev(() => { T.keys('KeyW'); }); await s.run(2); await s.ev(() => { T.keys('KeyD'); }); await s.run(2); await s.ev(() => { T.keys(); });
  // Ta det første som ligger her, på ordentlig.
  await s.ev(() => { const q = T.game.quest; const i = q.items.find((o) => !o.taken && ['evne', 'liv', 'celle', 'perle', 'nokkel'].includes(o.kind)); if (i) q.hide(i); });
  await s.run(0.5);
  const first = await menu();
  if (picture) { await s.run(1.2); await press('KeyL'); await s.run(0.3); await s.shot(picture); await press('Digit1'); await s.run(0.3); }
  if (await pick('CONTINUE')) { await s.run(0.3); const m = await menu(); need(!m.light && !m.open, 'CONTINUE lukket ikke'); }
  if (map !== 'storm' && await pick("I'M STUCK")) { await s.run(5); const m = await menu(); need(m.key === map && !m.light, "I'M STUCK"); need(await s.ev(() => !T.game.trip && T.game.bane.isInside(T.game.head.x, T.game.head.z)), 'satt fast etter STUCK'); need(m.lives === first.lives, 'STUCK kostet liv'); }
  if (await pick('START OVER')) { for (let i = 0; i < 30; i++) { await s.run(1); await new Promise((r) => setTimeout(r, 100)); if (await s.ev(() => !T.game.trip && !T.game.travelling)) break; } const m = await menu(); need(m.key === map, `START OVER havnet i ${m.key}`); need(m.lives === first.lives, 'START OVER kostet liv'); need(m.taken >= first.taken, `mistet ting: ${first.taken} ble ${m.taken}`); }
  for (let i = 0; i < 40; i++) { if (await s.ev(() => !T.game.trip && !T.game.quest.finale)) break; await press('Enter'); await s.run(1); }
  if (await pick('LOBBY')) {
    const there = async (key) => { for (let i = 0; i < 60; i++) { await s.run(1); await new Promise((r) => setTimeout(r, 200)); if (await s.ev((key) => T.game.bane.key === key && !T.game.trip && !T.game.travelling && !T.game.quest.finale, key)) return true; await press('Enter'); } return false; };
    need(await there('martins-kart'), 'kom ikke til lobbyen');
    if (await s.ev(() => Boolean(T.game.quest.parked))) {
      const m = await menu(); need(m.parked === map, `lobbyen husker ikke banen: ${m.parked}`);
      if (await pick('GO BACK')) { need(await there(map), 'kom ikke tilbake'); const n = await menu(); need(n.lives === first.lives, `liv ${first.lives} ble ${n.lives}`); need(n.taken >= first.taken, `mistet ting i lobbyen: ${first.taken} ble ${n.taken}`); }
    }
  }
  if (s.errors.length) bad.push(s.errors[0]);
  console.log(`${bad.length ? 'RØDT' : 'GRØNT'} pause ${map} (tok ${first.taken}) ${bad.join('; ')}`);
  await s.close();
  process.exitCode = bad.length ? 1 : 0;
})().catch((e) => { console.error('RØDT', e); process.exit(1); });
