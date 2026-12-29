// Henger starten sammen, uansett hvor du kommer fra? Hvem sitter i bur, hva sier Mango utenfor døra, og hva har du med deg? node sperre/starter.cjs [mappe til bilder]
// Fem veier inn: fortsette og gå til lobbyen, gongen etter slutten, ut av døra en gang til, tingene til vennene etter Continue, og øya uten brillene.
const { open } = require('./lib.cjs'); const fs = require('fs');
const D = process.argv[2]; if (D) fs.mkdirSync(D, { recursive: true });
const home = () => { if (localStorage.getItem('prove.satt')) return; for (const [k, v] of [['prove.satt', '1'], ['chimps.hjemme', 'true'], ['chimps.mango-fri', 'true'], ['chimps.funnet', '1']]) localStorage.setItem(k, v); };
const info = (s) => s.ev(() => { const g = T.game, q = g.quest, w = q.way; return { map: g.bane.key ?? 'martins-kart', caged: Boolean(g.mate?.caged), cage: Boolean(w?.cage), kiki: Boolean(q.seized), keeps: [...q.keeps ?? []].sort().join() }; });
const listen = (s) => s.ev(() => { const g = T.game, say = g.say.bind(g); window.SAID = []; g.say = (t, ...a) => { SAID.push(t); return say(t, ...a); }; });
const toDoor = async (s) => {
  const look = ([x, y, z]) => T.face(x, z, y), spot = (z) => s.ev((z) => T.game.quest.lobby.gate.localToWorld(T.game.head.clone().set(0, 1.4, z)).toArray(), z);
  const [x, , z] = await spot(1.5);
  await s.ev(([x, z]) => T.game.place({ x: x / 2 - 0.5, y: z / 2 - 0.5, turn: 0 }), [x, z]); await s.run(0.1); await s.ev(look, await spot(-2)); await s.run(0.6);
  const [ox, , oz] = await spot(-2.2);
  await s.ev(([x, z]) => T.game.place({ x: x / 2 - 0.5, y: z / 2 - 0.5, turn: 0 }), [ox, oz]); await s.run(9, { until: "SAID.some((t) => t.includes('maze'))" }); await s.run(0.6);
};
const trip = (map, more) => ({ map, lives: 5, core: false, friends: null, skills: [], waiting: [], time: 0, route: 5, ...more });
const TESTS = {
  'fortsette, så lobbyen: Mango er fri': async (s) => {
    await s.run(15, { until: 'game.starts?.open' }); await s.pick('CONTINUE'); await s.run(25);
    await s.ev(() => T.game.menu.lobby()); await s.run(20); const r = await info(s);
    return [r.map === 'martins-kart' && !r.caged && !r.cage, r];
  },
  'gongen etter slutten: Mango er fri og venter ved porten, og ingen ting med deg': async (s) => {
    await s.run(15, { until: 'game.starts?.open' }); await s.pick('GO TO JUNGLE'); await s.run(40, { until: "game.bane.key === 'jungel' && !game.trip && game.quest.chapter?.gong" });
    const rang = await s.ev(async () => { const g = T.game; g.quest.keeps = new Set(['scarf']); const { Encore } = await import(new URL('toppliv.js', location.href).href); Encore.prototype.go.call({ game: g, chapter: { empty() {} } }, {}); return true; });
    await s.run(90, { until: "game.bane.key === 'martins-kart' && !game.trip && !game.quest.finale && game.quest.way" }); await s.run(0.5); const r = await info(s);
    r.waits = await s.ev(() => { const { mate, quest: { way } } = T.game; return Boolean(mate.away && way.post) && mate.at.distanceTo(way.post) < 0.6; });
    return [rang && r.map === 'martins-kart' && !r.caged && !r.cage && r.waits && !r.keeps, { rang, ...r }];
  },
  'ut av døra en gang til: Mango sier hva dere skal, og blomsten til Kiki ligger lenger inne': async (s) => {
    await s.run(15, { until: 'game.starts?.open' }); await s.pick('GO TO LOBBY'); await s.run(60, { until: '!game.trip && !game.quest.finale && game.quest.way' }); await s.ev(() => { const { way } = T.game.quest; if (way.home) way.home.over = true; });
    await listen(s); await toDoor(s); if (D) await s.shot(`${D}/doera.png`); const r = await info(s), said = await s.ev(() => SAID);
    const flower = await s.ev(() => Boolean(T.game.quest.traces?.traces.some((t) => t.kind === 'flower' && t.memory)));
    return [!r.kiki && flower && said.some((t) => t.includes('maze')), { ...r, flower, said }];
  },
  'tingene til vennene er med etter Continue': async (s) => {
    await s.run(15, { until: 'game.starts?.open' }); await s.pick('CONTINUE'); await s.run(30, { until: "game.bane.key === 'kopiene' && !game.trip && !game.quest.finale && game.quest.chapter?.rooms?.[0]?.bos?.[0]?.ape" });
    const r = await info(s), saved = await s.ev(async () => (await import(new URL('lagret.js', location.href).href)).readTrip()?.keeps?.sort().join());
    return [r.keeps === 'glasses,scarf' && saved === r.keeps, { ...r, saved }];
  },
  'øya uten brillene: de ligger på bakken': async (s) => {
    await s.run(15, { until: 'game.starts?.open' }); await s.pick('CONTINUE'); await s.run(120, { until: '!game.quest.finale && !game.trip && game.quest.chapter?.friends?.mates.length' });
    await listen(s); await s.ev(() => { const c = T.game.quest.chapter; c.friends.caged = false; c.fit(c.friends.mates[0]); }); await s.run(0.3); if (D) await s.shot(`${D}/briller.png`);
    const said = await s.ev(() => SAID); return [said.some((t) => t.startsWith('His glasses are here')) && !(await s.ev(() => T.game.quest.keeps?.size)), { said }];
  },
};
const went = (t) => `if (!localStorage.getItem('prove.satt')) { localStorage.setItem('prove.satt', '1'); localStorage.setItem('chimps.lagret', ${JSON.stringify(JSON.stringify(t))}); }`; // en tur som er lagret, uten at noe sier at Mango er fri
const SETS = [went(trip('havet')), home, home, went(trip('kopiene', { keeps: ['scarf', 'glasses'] })), went(trip('oya'))];
(async () => {
  let bad = 0;
  await Promise.all(Object.entries(TESTS).map(async ([name, test], i) => {
    const s = await open({ fresh: true, quiet: true, prepare: SETS[i] });
    const [ok, r] = await test(s).catch((e) => [false, String(e)]);
    if (!ok || s.errors.length) bad++;
    console.log(ok && !s.errors.length ? 'GRØNT' : 'RØDT', name, ok && !s.errors.length ? '' : JSON.stringify({ r, errors: s.errors.slice(0, 3) }));
    await s.close();
  }));
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
