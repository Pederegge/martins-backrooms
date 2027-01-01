// Kan man komme bort til alt man skal hente, og ut igjen? Går gjennom banen i små skritt med de samme veggene og møblene som spilleren har.
// node sperre/blind/fremme.cjs <bane> [antall oppsett] [første frø]. Går ut med feil når noe er sperret.
const { open } = require('../lib.cjs');
const { skipFilm } = require('./hopp.cjs');

const inside = (step) => {
  const g = window.T.game, q = g.quest, b = g.bane, CELL = 2;
  const at = b.start ? b.start() : b.things.find((t) => t.type === 'start');
  const safe = g.lastSafe;
  // Porter som åpnes underveis, regnes som åpne.
  for (const gate of q.chapter?.gates ?? []) for (const w of gate.walls ?? []) { const n = b.walls.indexOf(w); if (n >= 0) b.walls.splice(n, 1); }
  const seen = new Map(), key = (i, j) => i * 100003 + j;
  const free = (i, j) => {
    const [x, z] = [i * step, j * step];
    if (!b.isInside(x, z)) return false;
    const p = g.collide(x, z);
    return p && Math.hypot(p.x - x, p.z - z) < 0.03;
  };
  const s = [Math.round((at.x + 0.5) * CELL / step), Math.round((at.y + 0.5) * CELL / step)];
  const queue = [s];
  seen.set(key(...s), true);
  // På romskipet klatrer og svinger du mellom delene av ruta, og jaktroboten viser at det går. Her regnes gulvet langs hele ruta som nådd.
  for (const { x, y: h, z } of q.flight?.way ?? []) { const p = [Math.round(x / step), Math.round(z / step)]; if (!h && free(...p) && !seen.has(key(...p))) { seen.set(key(...p), true); queue.push(p); } }
  for (const [i, j] of queue) {
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [a, c] = [i + di, j + dj], k = key(a, c);
      if (seen.has(k)) continue;
      const ok = free(a, c);
      seen.set(k, ok);
      if (ok) queue.push([a, c]);
    }
  }
  g.lastSafe = safe;
  const near = (x, z, far) => { const r = Math.ceil(far / step), [i, j] = [Math.round(x / step), Math.round(z / step)]; for (let a = -r; a <= r; a++) for (let c = -r; c <= r; c++) if (Math.hypot(a, c) * step <= far && seen.get(key(i + a, j + c))) return true; return false; };
  const want = [];
  for (const i of q.items) if (!['nugget', 'gullnott'].includes(i.kind) && !(i.kind === 'liv' && b.key === 'kopiene')) // hos kopiene ligger livet bak en dør som åpnes underveis
    want.push([i.kind + ' ' + (i.id ?? ''), i.home.x, i.home.z, 0.6]);
  for (const h of q.houses ?? []) if (q.clues) { const m = q.middle(h, 0.6); want.push([`huset ${h.x},${h.y}`, m.x, m.z, 0.6]); }
  for (const t of b.things) if (['portal', 'pod', 'base', 'konsoll'].includes(t.type) && !(t.type === 'portal' && !t.to && !t.locked)) want.push([t.type + ' ' + (t.to ?? ''), (t.x + 0.5) * CELL, (t.y + 0.5) * CELL, t.type === 'portal' ? 0.6 : 1.9]);
  return { places: queue.length, want: want.length, shut: want.filter(([, x, z, far]) => !near(x, z, far)) };
};

(async () => {
  const [map, many = 3, from = 1] = process.argv.slice(2);
  let bad = 0;
  for (let seed = +from; seed < +from + +many; seed++) {
    const first = map === 'martins-kart';
    const s = await open(first ? { fresh: true, seed } : { map, seed });
    await s.run(4);
    if (first) await skipFilm(s);
    const r = await s.ev(inside, 0.12);
    if (r.shut.length) bad++;
    console.log(`${r.shut.length ? 'RØDT' : 'GRØNT'} ${map} oppsett ${seed}: ${r.want} steder, ${r.shut.length} sperret`, r.shut.map(([n, x, z]) => `${n} (${x.toFixed(1)}, ${z.toFixed(1)})`).join('; '));
    await s.close();
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
