// Prøver tjenesten på maskinen din, uten konto og uten nett: npm install miniflare@4 esbuild i en mappe, og så
// MODULER=<mappen> node tjeneste/prov.mjs        kjører alle prøvene
// MODULER=<mappen> node tjeneste/prov.mjs 8899   lar den stå på http://localhost:8899, så spillet kan prøves mot den
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
const need = createRequire(`${process.env.MODULER ?? process.cwd()}/x.js`);
const { Miniflare } = need('miniflare');
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const { outputFiles: [code] } = await need('esbuild').build({ entryPoints: [here('tjeneste.js')], bundle: true, format: 'esm', write: false });
const port = Number(process.argv[2]) || 0;
const mf = new Miniflare({ modules: true, script: code.text, compatibilityDate: '2026-06-01', port, d1Databases: ['DB'], bindings: { HEMMELIG: 'bare til prøver', PROVE: '1' } });
const db = await mf.getD1Database('DB');
for (const q of readFileSync(here('skjema.sql'), 'utf8').replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(q).run();
const url = String(await mf.ready).replace(/\/$/, '');
const post = async (path, body, origin = 'http://localhost:1') => { const r = await fetch(url + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
const loot = (o = {}) => ({ rounds: [], foes: {}, extras: {}, tasks: [], ...o });
const make = async (i = 0) => ({ ...(await post('/ny', {})), name: [i % 32, (i * 7) % 32, 1 + (i % 99)], ape: 'natt', seq: 0 });
const send = (p, l, more = {}) => post('/spill', { id: p.id, key: p.key, name: p.name, ape: p.ape, seq: ++p.seq, loot: l, day: null, ...more });
const mine = (b) => b?.rows.find((r) => r.you);

if (port) console.log(`Tjenesten står på ${url}. Ctrl C stopper den.`);
else try {
  const { dayOf } = await import('../verden/satser.js');
  const a = await make(1);
  let r = await send(a, loot({ foes: { 1: 10, 21: 1 }, rounds: [['gladiator', { wave: 5 }]], tasks: ['gaa1'], extras: { nugget: 2 } }));
  assert.equal(mine(r.week).points, 10 + 21 + 14 + 15 + 20);
  assert.equal(mine(r.all).rank, 1);
  // Samme pakke igjen teller ikke, og et for lavt nummer heller ikke
  a.seq--; r = await send(a, loot({ foes: { 1: 10 } })); assert.equal(mine(r.week).points, 80);
  // Falsk nøkkel, feil sted, søppel og ugyldig navn
  assert.equal((await send({ ...a, key: '0'.repeat(40) }, loot())).status, 401);
  assert.equal((await post('/ny', {}, 'https://ond.example')).status, 403);
  assert.equal((await post('/spill', '{')).status, 400);
  assert.equal((await post('/spill', 'null')).status, 400);
  assert.equal((await send({ ...a, name: ['Peder', 1, 1] }, loot())).status, 400);
  assert.equal((await post('/spill', 'x'.repeat(70000))).status, 413);
  // Rare tall kan ikke gi rare poeng
  r = await send(a, { rounds: [['gladiator', { wave: 1e99 }], ['tull', null], 'nei'].filter(Array.isArray), foes: { 9999: 1, '-5': 3, 2: -4, x: 1e9 }, extras: { constructor: 5, nugget: 'x' }, tasks: [{}, 'finnes ikke'] });
  assert.equal(r.status, 200); assert.equal(mine(r.week).points, 80 + 40 + 25);
  // Juks: en million poeng på en gang gir bare det det er plass til, og det fylles sakte på
  const j = await make(2);
  r = await send(j, loot({ foes: { 25: 2000 } })); assert.equal(mine(r.week).points, 600);
  r = await send(j, loot({ foes: { 25: 2000 } })); assert.ok(mine(r.week).points <= 602);
  r = await send(j, loot({ foes: { 25: 2000 } }), { later: 10 * 6e4 }); assert.ok(Math.abs(mine(r.week).points - 1000) < 3);
  // Dagens utfordring: den beste teller, en umulig eller gammel gjør ikke
  const day = dayOf();
  r = await send(a, loot(), { day: { day, score: 12 } }); assert.equal(mine(r.day).points, 12);
  r = await send(a, loot(), { day: { day, score: 5 } }); assert.equal(mine(r.day).points, 12);
  r = await send(a, loot(), { day: { day, score: 1e9 } }); assert.equal(mine(r.day).points, 12);
  r = await send(a, loot(), { day: { day: day - 1, score: 50 } }); assert.equal(mine(r.day).points, 12);
  // Mange spillere: 30 i hver liga, plass og naboer på lista over alle
  const many = [];
  for (let i = 0; i < 70; i += 10) many.push(...await Promise.all(Array.from({ length: 10 }, async (_, k) => { const p = await make(i + k + 3); p.last = await send(p, loot({ foes: { 1: 10 + i + k } }), { day: { day, score: 1 + ((i + k) % 11) } }); return p; })));
  const { results } = await db.prepare('SELECT folk, (SELECT COUNT(*) FROM uke WHERE liga = navn) AS talt FROM liga').all();
  assert.ok(results.every((l) => l.folk <= 30 && l.folk === l.talt), JSON.stringify(results));
  r = await send(many[20], loot()); // 30 poeng: 49 av de andre har mer, og de to først
  assert.equal(mine(r.all).rank, 52); assert.equal(r.all.rows.length, 7); assert.equal(r.all.rows.at(-1).points, 29);
  assert.deepEqual(r.all.rows.map((x) => x.rank), [1, 2, 3, 50, 51, 52, 53]);
  assert.ok(!JSON.stringify(r).includes(many[20].id), 'ingen id-er ut');
  // Vennegrupper
  let g = await post('/gruppe', { ...many[0], what: 'ny' }); assert.match(g.code, /^\d{6}$/);
  assert.equal((await post('/gruppe', { ...many[1], what: g.code })).ok, true);
  r = await send(many[1], loot()); assert.equal(r.group.rows.length, 2); assert.equal(r.group.code, g.code);
  for (let i = 0; i < 9; i++) await post('/gruppe', { ...many[1], what: '000000' });
  assert.equal((await post('/gruppe', { ...many[1], what: g.code })).ok, false, 'for mange forsøk');
  assert.equal((await post('/gruppe', { ...many[1], what: 'ut' })).ok, true);
  // Ny uke: man begynner på null, men beholder det man har til sammen
  r = await send(many[5], loot({ foes: { 1: 4 } }), { later: 7 * 864e5 }); assert.equal(mine(r.week).points, 4); assert.equal(mine(r.all).points, 19);
  // Sletting tar alt
  assert.equal((await post('/slett', a)).ok, true);
  for (const t of ['spiller', 'uke', 'dag']) assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE id = ?`).bind(a.id).first()).n, 0);
  const worker = await mf.getWorker(); await worker.scheduled({});
  assert.ok((await db.prepare('SELECT COUNT(*) AS n FROM spiller').first()).n > 60, 'ryddingen tar ikke dem som spiller');
  const made = await db.prepare('SELECT * FROM spiller LIMIT 1').first();
  console.log('Alle prøvene gikk. Dette er alt som lagres om en spiller:', made);
} finally { await mf.dispose(); }
