// Bilder av en bane slik den ser ut mens du spiller: fra starten rundt deg, og fra steder du går forbi. Til dommeren som ser etter om banen er fin nok.
// node sperre/blind/galleri.cjs <bane> <mappe>
const fs = require('fs');
const { open } = require('../lib.cjs');
const { skipFilm } = require('./hopp.cjs');
(async () => {
  const [map, dir] = process.argv.slice(2), first = map === 'martins-kart';
  fs.mkdirSync(dir, { recursive: true });
  const s = await open({ ...(first ? { fresh: true } : { map }), seed: 7 });
  await s.run(3);
  if (first) await skipFilm(s);
  else for (let i = 0; i < 30 && await s.ev(() => Boolean(T.game.trip || T.game.quest.finale)); i++) await s.run(1);
  await s.run(9); // beskjedene er borte
  let n = 0;
  const shoot = async () => { await s.ev(() => { T.game.noteLeft = 0; T.game.note.visible = false; }); await s.shot(`${dir}/${map}-${++n}.png`); };
  const spots = await s.ev(() => {
    const { game: g } = T, b = g.bane, out = [[g.head.x, g.head.z]], many = [];
    // Åpne steder langt fra hverandre som du kan gå til.
    const step = 1, seen = new Set(), queue = [[Math.round(g.head.x), Math.round(g.head.z)]], safe = g.lastSafe;
    const free = (x, z) => b.isInside(x, z) && (() => { const p = g.collide(x, z); return Math.hypot(p.x - x, p.z - z) < 0.05; })();
    for (const [x, z] of queue) for (const [a, c] of [[x + step, z], [x - step, z], [x, z + step], [x, z - step]]) { const k = `${a},${c}`; if (seen.has(k) || !free(a, c)) continue; seen.add(k); queue.push([a, c]); if ([[2, 0], [-2, 0], [0, 2], [0, -2]].every(([i, j]) => free(a + i, c + j))) many.push([a + 0.3, c + 0.2]); }
    g.lastSafe = safe;
    while (out.length < 4 && many.length) { let best = null, far = -1; for (const p of many) { const d = Math.min(...out.map((o) => Math.hypot(o[0] - p[0], o[1] - p[1]))); if (d > far) [best, far] = [p, d]; } out.push(best); }
    return out;
  });
  for (const [i, [x, z]] of spots.entries()) {
    if (i) await s.ev(([x, z]) => { const g = T.game; g.body.position.x += x - g.head.x; g.body.position.z += z - g.head.z; }, [x, z]);
    await s.run(0.5); await new Promise((r) => setTimeout(r, 300)); await s.run(0.5);
    for (const turn of i ? [0, 2.2] : [0, 1.57, 3.14, 4.71]) { await s.ev((a) => T.face(T.game.head.x + Math.sin(a) * 9, T.game.head.z - Math.cos(a) * 9), turn); await s.run(0.1); await shoot(); }
  }
  await s.close();
  console.log(`${map}: ${n} bilder i ${dir}`);
})().catch((e) => { console.error(e); process.exit(1); });
