// Dytter noe deg lenger enn du går? Går i små skritt i åtte retninger fra kanten av alt som er i veien.
// node sperre/blind/dytt.cjs <bane> [frø]. thrown er steder du kastes, stuck er steder der du ikke kommer noen vei.
const { open } = require('../lib.cjs');
const { skipFilm } = require('./hopp.cjs');
const probe = ([step, move]) => {
  const g = window.T.game, b = g.bane, CELL = 2;
  for (const gate of g.quest.chapter?.gates ?? []) for (const w of gate.walls ?? []) { const n = b.walls.indexOf(w); if (n >= 0) b.walls.splice(n, 1); }
  const at = b.start ? b.start() : b.things.find((t) => t.type === 'start'), safe = g.lastSafe, seen = new Set(), key = (i, j) => i * 100003 + j;
  const free = (x, z) => { if (!b.isInside(x, z)) return false; const p = g.collide(x, z); return p && Math.hypot(p.x - x, p.z - z) < 0.03; };
  const queue = [[Math.round((at.x + 0.5) * CELL / step), Math.round((at.y + 0.5) * CELL / step)]]; seen.add(key(...queue[0]));
  const thrown = [], stuck = []; let looked = 0;
  const near = (x, z) => { const o = b.furniture?.around(x, z).slice().sort((p, q) => Math.hypot(p.x - x, p.z - z) - Math.hypot(q.x - x, q.z - z))[0]; return o && Math.hypot(o.x - x, o.z - z) < o.far + 0.5 ? `${o.name ?? 'ting'} ${o.wide.toFixed(1)}x${o.deep.toFixed(1)}x${o.high.toFixed(2)}` : (b.trunks ?? []).some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.6) ? 'stamme' : 'vegg'; };
  for (const [i, j] of queue) {
    let rim = false;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + di, j + dj); if (seen.has(k)) continue; if (free((i + di) * step, (j + dj) * step)) { seen.add(k); queue.push([i + di, j + dj]); } else rim = true; }
    if (!rim) continue;
    looked++;
    const [x, z] = [i * step, j * step]; let worst = 0, best = 0;
    for (let a = 0; a < 8; a++) {
      g.lastSafe = { x, z };
      let p = { x, z };
      for (let n = 0; n < 5; n++) { const q = g.collide(p.x + Math.cos(a * Math.PI / 4) * move, p.z + Math.sin(a * Math.PI / 4) * move); const far = Math.hypot(q.x - p.x, q.z - p.z); if (far > worst) worst = far; p = { x: q.x, z: q.z }; }
      best = Math.max(best, Math.hypot(p.x - x, p.z - z));
    }
    if (worst > move * 2.5) thrown.push([x, z, worst, near(x, z)]);
    if (best < move * 2) stuck.push([x, z, best, near(x, z)]);
  }
  g.lastSafe = safe;
  return { looked, thrown, stuck };
};
(async () => {
  const [map, seed = 1] = process.argv.slice(2), first = map === 'martins-kart';
  const s = await open(first ? { fresh: true, seed: +seed } : { map, seed: +seed });
  await s.run(4); if (first) await skipFilm(s);
  const r = await s.ev(probe, [0.1, 0.05]);
  for (const k of ['thrown', 'stuck']) { const by = {}; for (const [x, z, far, why] of r[k]) (by[why] ??= []).push(`${x.toFixed(1)},${z.toFixed(1)}:${far.toFixed(2)}`); console.log(`${map} ${k} ${r[k].length} av ${r.looked}`); for (const [w, l] of Object.entries(by).slice(0, 12)) console.log(`   ${w}: ${l.length}  ${l.slice(0, 5).join(' ')}`); }
  await s.close();
})().catch((e) => { console.error(e); process.exit(1); });
