// Fra lobbyen: går bort til portalen til hver modus, bytter litt på panelet, går inn, spiller litt og går hjem igjen. node moduser.cjs <del> <av> <mappe til bilder>
const { go } = require('./modushjelp.cjs');
const [part, of] = [+process.argv[2] || 0, +process.argv[3] || 1];
const fs = require('fs'); const D = process.argv[4] || '/tmp/moduser'; fs.mkdirSync(D, { recursive: true });
go({ vr: true, seed: 9 }, async (s, L) => {
  const lobby = async () => { await s.stop(11, 3); await s.ev(() => { const g = T.game; g.startTrip('kart', g.bane.things.find((t) => t.type === 'portal')); }); await s.run(9); };
  const names = await s.ev(() => [...document.querySelectorAll('#modes button')].map((b) => b.firstChild.textContent)); // samme rekkefølge som MODES
  // Peker på et sted på panelet med høyre hånd og trykker av. it er 'play', 'back', en av modusene som deler portalen, eller [linje, -1 eller 1].
  const press = async (it) => {
    for (let k = 0; k < 3; k++) {
      await s.ev((it) => {
        const g = T.game, p = g.quest.gates.panel, V = g.head.constructor, Q = g.body.quaternion.constructor, h = g.hands().R;
        const [x, y] = p.where(it);
        const to = p.mesh.localToWorld(new V((x / p.dots[0] - 0.5) * p.size[0], (0.5 - y / p.dots[1]) * p.size[1], 0)).sub(h.position).normalize();
        const turn = new Q().setFromUnitVectors(h.direction.clone().normalize(), to), b = g.body.getWorldQuaternion(new Q());
        const c = T.vr.device.controllers.right.quaternion, q = b.clone().invert().multiply(turn).multiply(b).multiply(new Q(c.x, c.y, c.z, c.w));
        c.set(q.x, q.y, q.z, q.w);
      }, it);
      await s.run(0.1);
    }
    const seen = await s.ev(() => String(T.game.quest.gates.panel.at));
    await s.ev(() => T.vr.press('R', 'trigger', 1)); await s.run(0.15); await s.ev(() => T.vr.press('R', 'trigger', 0)); await s.run(0.15);
    return seen === String(it);
  };
  const values = () => s.ev(() => T.game.quest.gates.panel.rows.map((r) => r.value()));
  await lobby();
  for (const [i, navn] of names.entries()) {
    if (i % of !== part) continue;
    if (await s.ev(() => T.game.bane.key) !== 'martins-kart') await lobby();
    // Fikk roboten poeng i modusen før, telles de opp i mørket før lobbyen vises, se regnskap.js. Portalen svarer først når det er ferdig.
    for (let k = 0; k < 20 && await s.ev(() => !!T.game.trip || !!T.game.quest.finale); k++) await s.run(1);
    const key = await s.ev(async (navn) => (await import(new URL('moduser.js', location.href).href)).MODES.find((m) => m.name === navn).key, navn);
    const near = (far) => s.ev(([key, far]) => {
      const g = T.game, gate = g.quest.gates.gates.find((q) => q.games.includes(key));
      const p = gate.wall.clone().addScaledVector(gate.out, far);
      g.place({ x: p.x / 2 - 0.5, y: p.z / 2 - 0.5, turn: (gate.thing.turn + 2) % 4 }); T.vr.look(0, 0);
      return { to: key, shut: g.isShut(gate.thing), at: [gate.wall.x, gate.wall.z] };
    }, [key, far]);
    const gate = await near(3); await s.run(0.5); await near(1.5); await s.run(0.8);
    const open = await s.ev(() => T.game.quest.gates.open);
    // Deler den portalen med en annen, velges den øverst på panelet.
    const picked = !open || await s.ev(() => T.game.quest.gates.panel.gate.games.length < 2) || (await press(key) && await s.ev((key) => T.game.quest.gates.panel.gate.key === key, key));
    // Alle linjene et hakk fram, og så tilbake igjen.
    const before = await values(); let hits = true, turned = true;
    for (let r = 0; open && r < before.length; r++) { const was = (await values())[r]; hits = await press([r, 1]) && hits; turned = (await values())[r] !== was && turned; }
    await s.shot(`${D}/panel-${i}.png`);
    for (let r = before.length - 1; open && r >= 0; r--) hits = await press([r, -1]) && hits; // bakfra, for graden endrer det vanlige antallet liv
    const after = await values();
    const panel = open && picked && hits && turned && after.join() === before.join();
    if (open) await press('play');
    await s.run(10); const a = JSON.parse(await s.st());
    await s.ev(() => { T.vr.crawl(); T.each = (dt) => T.vr.crawling?.(dt); }); await s.run(20); await s.ev(() => { T.each = null; });
    const b = JSON.parse(await s.st()); await s.shot(`${D}/modus-${i}.png`);
    // Midt i en runde i Gun Ape PvP og Sandbox åpner portalen først når du har stått i den litt.
    const hjem = await s.ev(() => { const g = T.game, t = g.bane.things.find((t) => t.type === 'portal' && t.to === 'martins-kart' && !g.isShut(t)) ?? g.quest.chapter?.home; if (!t) return null; return [(t.x + .5) * 2, (t.y + .5) * 2]; });
    let c = null; if (hjem) { for (let k = 0; k < 8 && await s.ev(() => !!T.game.trip || !!T.game.scare); k++) await s.run(2); await s.tp(...hjem); await s.run(0.2); if (await s.ev(() => !!T.game.trip && T.game.trip.kind !== 'kart')) { await s.run(4); await s.tp(...hjem); } await s.run(10); c = JSON.parse(await s.st()); } else await s.out();
    // Roboten krabber blindt og kan være på vei ned fra en kant når den flyttes. Da settes den først tilbake på banen, og prøver igjen.
    // Du skal komme ut av den samme portalen som du gikk inn i.
    const back = !c || Math.hypot(c.h[0] - gate.at[0], c.h[2] - gate.at[1]) < 4.5;
    if (!panel || !back) L(`KRASJ ${navn}: ${panel ? 'kom ut et annet sted enn portalen' : `panelet virker ikke, ${JSON.stringify({ open, picked, hits, turned, before, after })}`}`);
    L(`MODUS ${navn} | inn ${a.map} | hjem ${c ? c.map : 'ingen'} | port`, gate.at.join(), gate.to, gate.shut, '| etter 20 s:', b.map, 'liv', b.liv, 'flyttet', Math.hypot(b.h[0] - a.h[0], b.h[2] - a.h[2]).toFixed(1));
  }
});
