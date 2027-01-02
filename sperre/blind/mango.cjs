// Kan man komme seg gjennom banen bare ved å følge Mango? Ingen jager, og roboten vet ingenting annet enn hvor fuglen er.
// node sperre/blind/mango.cjs <bane> [frø] [sekunder]. Går ut med feil når den ikke finner det den skal.
const { open } = require('../lib.cjs');
const { freeMango } = require('./hopp.cjs');
const NEED = { 'martins-kart': 5, havet: 3, bum: 1, oya: 3, kopiene: 1, romskip: 2, ruinbyen: 3 }; // så mye skal den finne
(async () => {
  const [map, seed = 1, most = process.argv[2] === 'martins-kart' ? 560 : 260] = process.argv.slice(2); // i labyrinten går den helt til porten etter Kiki. Det tar rundt 355 s når alt går bra
  const first = map === 'martins-kart';
  const s = await open({ prepare: "localStorage.setItem('chimps.innstillinger', '{\"help\":2}')", seed: +seed, ...(first ? { fresh: true } : { map }) });
  await s.run(3);
  if (first) { // velger historien i menyen, hopper over filmen og går ut av lobbyen
    await s.begin();
    for (let i = 0; i < 20 && !await s.ev(() => !T.game.quest.finale && !T.game.trip && T.game.quest.way); i++) {
      await s.ev(() => dispatchEvent(new KeyboardEvent('keydown', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(1.7);
      await s.ev(() => dispatchEvent(new KeyboardEvent('keyup', { code: 'Enter', key: 'Enter', bubbles: true }))); await s.run(0.4);
    }
    await freeMango(s);
    await s.ev(() => { const [x, , z] = T.game.quest.way.out; return T.walk(x, z, { limit: 60 }); });
    await s.run(4);
  }
  await s.ev((map) => {
    const g = T.game;
    T.calm = () => {
      for (const m of g.monsters ?? []) m.hunter.wait = 99;
      if (g.giants) g.giants.gone = 99;
      if (g.eel) g.eel.wait = 99;
      if (g.bears) g.world.morning();
      if (g.quest.chapter) g.quest.chapter.grace = g.quest.chapter.wait = 9;
      if (g.quest.dive) g.quest.dive.breathe();
    };
    const start = g.bane.key;
    T.got = () => {
      const { quest } = g, c = quest.chapter;
      if (map === 'oya') return c.gates.filter((o) => o.open).length;
      if (map === 'havet') return quest.dive.found.size;
      if (map === 'bum') return +quest.core;
      if (map === 'ruinbyen') return c.power.found + (c.power.found > 1 && Math.hypot(g.head.x - 42, g.head.z - 91) < 3 ? 1 : 0); // begge delene, og så fram til maskinen
      if (map === 'kopiene') return +c.rooms.some((r) => r.met);
      if (g.bane.key !== start) return 5; // gjennom porten
      if (map === 'romskip') return +quest.flight.over + +quest.studio.power; // gjennom hele jakten, og så spaken
      return quest.items.filter((i) => ['bit', 'celle'].includes(i.kind) && i.taken).length;
    };
    let from = null, stuck = 0, aside = 0;
    T.each = (dt) => {
      const { mate, quest: { help } } = g;
      T.calm();
      if (g.trip) { T.keys(); return; }
      help.still = Math.max(help.still, 1e6);
      // Er den så nær at Mango har satt seg, ser spilleren tingen selv.
      const close = help.goal && help.goal.distanceTo(g.head) < 3;
      const run = g.quest.seized; // med nøkkelen ferdig er det vakten med Kiki du løper etter, så lenge du ser ham
      const to = run?.leads ? run.on(run.you + 1) : help.lead && mate.away ? mate.at : close ? help.goal : null;
      if (!to) { T.keys(); return; }
      stuck = from && Math.hypot(g.head.x - from.x, g.head.z - from.z) < 0.01 ? stuck + dt : 0;
      from = { x: g.head.x, z: g.head.z };
      if (stuck > 0.8) { aside = 1.6; stuck = 0; T.side = T.side === 'KeyA' ? 'KeyD' : 'KeyA'; }
      T.face(to.x, to.z, help.open ? to.y : null);
      aside -= dt;
      T.keys(aside > 1.2 ? 'KeyS' : aside > 0 ? T.side : Math.hypot(to.x - g.head.x, to.z - g.head.z) > 0.3 || help.open ? 'KeyW' : '');
    };
  }, map);
  // På romskipet er det klatring og svinging, og det kan jaktroboten. Den går dit Mango peker, og her måles det at Mango virkelig er der, i minst åtte av ti øyeblikk.
  if (map === 'romskip') {
    await s.ev(require('../jaktrobot.cjs'));
    await s.ev(() => {
      const g = T.game; T.seen = [0, 0];
      const got = T.got; T.got = () => (T.seen[0] >= 0.8 * T.seen[1] ? got() : 0);
      T.each = (dt) => {
        const f = g.quest.flight, { mate } = g;
        if (f && !g.trip && !g.quest.finale && !f.over) { const to = f.guide(); T.seen[1]++; if (mate.away && Math.hypot(mate.at.x - to.x, mate.at.z - to.z) < 5) T.seen[0]++; }
        window.Chaser(dt);
      };
    });
  }
  const began = Date.now();
  let got = 0, last = '';
  while (Date.now() - began < 240000 && await s.ev(() => T.t) < most) {
    await s.run(6);
    const now = await s.ev(() => ({ got: T.got(), t: Math.round(T.t), at: T.game.head.toArray().map(Math.round).join(), goal: T.game.quest.help.goal?.toArray().map(Math.round).join() }));
    got = now.got;
    if (process.env.VIS) console.log(JSON.stringify(now));
    last = now;
    if (got >= NEED[map]) break;
  }
  if (got < NEED[map]) await s.shot(`/tmp/mango-${map}.png`);
  await s.close();
  console.log(`${got >= NEED[map] ? 'GRØNT' : 'RØDT'} ${map}: fant ${got} av ${NEED[map]} på ${last.t} s ved å følge Mango`);
  process.exit(got >= NEED[map] ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });
