// Fra lobbyen: velger modus på tavla, går inn i portalen, spiller litt og går hjem igjen. node moduser.cjs <del> <av> <mappe til bilder>
const { go } = require('./modushjelp.cjs');
const [part, of] = [+process.argv[2] || 0, +process.argv[3] || 1];
const fs = require('fs'); const D = process.argv[4] || '/tmp/moduser'; fs.mkdirSync(D, { recursive: true });
go({ vr: true, seed: 9 }, async (s, L) => {
  const lobby = async () => { await s.stop(11, 3); await s.ev(() => { const g = T.game; g.startTrip('kart', g.bane.things.find((t) => t.type === 'portal')); }); await s.run(9); };
  const names = await s.ev(() => [...document.querySelectorAll('#modes button')].map((b) => b.firstChild.textContent)); // samme rekkefølge som tavla
  await lobby();
  for (const [i, navn] of names.entries()) {
    if (i % of !== part) continue;
    if (await s.ev(() => T.game.bane.key) !== 'martins-kart') await lobby();
    const fra = await s.ev((i) => { const g = T.game, m = g.quest.menu, t = m.portal; m.choose(i); return [(t.x + .5) * 2, (t.y + .5) * 2, t.to, g.isShut(t)]; }, i);
    await s.tp(fra[0], fra[1]); await s.run(10); const a = JSON.parse(await s.st());
    await s.ev(() => { T.vr.crawl(); T.each = (dt) => T.vr.crawling?.(dt); }); await s.run(20); await s.ev(() => { T.each = null; });
    const b = JSON.parse(await s.st()); await s.shot(`${D}/modus-${i}.png`);
    const hjem = await s.ev(() => { const g = T.game, t = g.bane.things.find((t) => t.type === 'portal' && t.to === 'martins-kart' && !g.isShut(t)); if (!t) return null; return [(t.x + .5) * 2, (t.y + .5) * 2]; });
    let c = null; if (hjem) { for (let k = 0; k < 8 && await s.ev(() => !!T.game.trip || !!T.game.scare); k++) await s.run(2); await s.tp(...hjem); await s.run(10); c = JSON.parse(await s.st()); } else await s.out();
    L(`MODUS ${navn} | inn ${a.map} | hjem ${c ? c.map : 'ingen'} | port`, fra.join(), '| etter 20 s:', b.map, 'liv', b.liv, 'flyttet', Math.hypot(b.h[0] - a.h[0], b.h[2] - a.h[2]).toFixed(1));
  }
});
