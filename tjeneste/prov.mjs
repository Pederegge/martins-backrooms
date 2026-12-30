// Prøver tjenesten på maskinen din, uten konto og uten nett: npm install miniflare@4 esbuild i en mappe, og så
// MODULER=<mappen> node tjeneste/prov.mjs        kjører alle prøvene
// MODULER=<mappen> node tjeneste/prov.mjs 8899   lar den stå på http://localhost:8899, så spillet kan prøves mot den
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createServer } from 'node:http';
import assert from 'node:assert/strict';
const need = createRequire(`${process.env.MODULER ?? process.cwd()}/x.js`);
const { Miniflare } = need('miniflare');
const here = (f) => fileURLToPath(new URL(f, import.meta.url));
const { outputFiles: [code] } = await need('esbuild').build({ entryPoints: [here('tjeneste.js')], bundle: true, format: 'esm', write: false });
const port = Number(process.argv[2]) || 0;
// En liksom-Meta som går god for engangstallet «ekte»
const fake = createServer((q, r) => { let t = ''; q.on('data', (d) => { t += d; }).on('end', () => r.end(JSON.stringify({ is_valid: new URLSearchParams(t).get('nonce') === 'ekte' }))); });
await new Promise((go) => { fake.listen(0, '127.0.0.1', go); });
const mf = new Miniflare({ modules: true, script: code.text, compatibilityDate: '2026-06-01', port, d1Databases: ['DB'], bindings: { HEMMELIG: 'bare til prøver', BEVIS: 'også bare til prøver', PROVE: '1', TALL: 'lese', META: 'OC|1|prøve', META_URL: `http://127.0.0.1:${fake.address().port}` }, ratelimits: { TELLING: { namespace_id: '4773', simple: { limit: 120, period: 60 } }, TAKT: { namespace_id: '4775', simple: { limit: 4000, period: 60 } }, FEIL: { namespace_id: '4774', simple: { limit: 20, period: 60 } }, FORSOK: { namespace_id: '4772', simple: { limit: 4000, period: 60 } } } });
const db = await mf.getD1Database('DB');
for (const q of readFileSync(here('skjema.sql'), 'utf8').replace(/--.*$/gm, '').split(';').map((s) => s.trim()).filter(Boolean)) await db.prepare(q).run();
const url = String(await mf.ready).replace(/\/$/, '');
const post = async (path, body, origin = 'http://localhost:1') => { const r = await fetch(url + path, { method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: typeof body === 'string' ? body : JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; };
const loot = (o = {}) => ({ rounds: [], foes: {}, extras: {}, tasks: [], ...o });
const make = async (i = 0, more = {}) => { const me = { name: [i % 32, (i * 7) % 32, 1 + (i % 99)], ape: 'natt' }; return { ...(await post('/ny', { ...me, ...more })), ...me, seq: 0 }; };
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
  assert.equal((await post('/ny', { name: [1, 1, 1] }, 'https://ond.example')).status, 403);
  assert.equal((await post('/spill', '{')).status, 400);
  assert.equal((await post('/spill', 'null')).status, 400);
  assert.equal((await send({ ...a, name: ['Peder', 1, 1] }, loot())).status, 400);
  assert.equal((await post('/spill', 'x'.repeat(70000))).status, 413);
  // Feil fra spillet: like meldinger telles sammen, og det som ikke er vårt, slipper ikke inn
  const wrong = { version: '2026-12-28T00:17', place: 'arena', machine: 'quest3', vr: true, what: 'feil', text: `Cannot read 'x' of "Ola Nordmann" 47123456 ola@x.no at https://apeduction.com/verden/spill.js?a=b:1234:5` };
  assert.equal((await post('/feil', wrong)).status, 200); assert.equal((await post('/feil', { ...wrong, name: 'Ola', id: a.id })).status, 200);
  const { results: faults } = await db.prepare('SELECT * FROM feil').all();
  assert.equal(faults.length, 1); assert.equal(faults[0].antall, 2);
  assert.match(faults[0].tekst, /'x'.*spill\.js:1234/); assert.doesNotMatch(faults[0].tekst, /Ola|ola|47123456|apeduction|a=b/);
  for (const bad of [{ place: 'Ola N' }, { machine: 'min' }, { what: 'fri tekst' }, { version: 'x' }, { vr: 1 }]) assert.equal((await post('/feil', { ...wrong, ...bad })).status, 400);
  // Hva spilleren syntes: bare valget lagres, aldri en feil sammen med det. Siden er bak et passord, og det som er sendt inn, kan ikke bli til kode der
  const { text: _, ...plain } = wrong;
  for (const what of ['elsker', 'elsker', 'rotete']) assert.equal((await post('/feil', { ...plain, what, text: 'Ola' })).status, 200);
  await post('/feil', { ...wrong, what: 'rart', text: '<script>alert(1)</script>' });
  const { results: thoughts } = await db.prepare("SELECT hva, tekst, antall FROM feil WHERE hva IN ('elsker', 'rotete') ORDER BY hva").all();
  assert.deepEqual(thoughts, [{ hva: 'elsker', tekst: '', antall: 2 }, { hva: 'rotete', tekst: '', antall: 1 }]);
  await db.prepare('INSERT INTO melding (tid, rom, fra, mot, a, b, n, grunn) VALUES (?, ?, ?, ?, 1, 1, 1, 1)').bind(Date.now(), 'hemmeligrom', 'x', 'hemmeligspiller').run();
  const see = (word) => fetch(`${url}/svar?dager=7`, { headers: word ? { Authorization: `Basic ${btoa(`x:${word}`)}` } : {} });
  assert.equal((await see()).status, 401); assert.equal((await see('feil')).status, 401);
  const board = await (await see('lese')).text();
  assert.match(board, /Elsker det: 2/); assert.match(board, /For mye på en gang: 1/); assert.match(board, /spill\.js:1234/); assert.match(board, /Mobbing, 1 gang/); assert.doesNotMatch(board, /<script>|hemmelig(rom|spiller)/);
  await db.prepare('DELETE FROM melding').run();
  // Tellingen: bare det som står på lista, lagt sammen i én rad for dagen og slaget, også når mange sender samtidig
  const count = async (body, origin) => (await post('/tell', body, origin)).status;
  assert.equal(await count({ vr: { besok: 1, 'dod-havet': 2, 'dod-hemmelig': 5, navn: 'Ola', 'inn-bum': 1e9, 'inn-arena': -4, 'fikk-toString': 1, '__proto__-havet': 3 }, hemmelig: { besok: 1 } }), 200);
  assert.deepEqual([await count('{'), await count('null'), await count({ besok: 1 }), await count({ vr: { tull: 1 } }), await count({ vr: 'x'.repeat(7000) }), await count({ vr: { besok: 1 } }, 'https://ond.example')], [400, 400, 400, 400, 413, 403]);
  await Promise.all(Array.from({ length: 40 }, () => count({ vr: { besok: 1, 'ny-start': 1 }, skjerm: { besok: 1 } })));
  const { results: kept } = await db.prepare('SELECT * FROM telling ORDER BY slag').all();
  assert.deepEqual(kept.map((k) => [k.dag, k.slag, JSON.parse(k.summer)]), [[dayOf(), 'skjerm', { besok: 40 }], [dayOf(), 'vr', { besok: 41, 'dod-havet': 2, 'inn-bum': 60, 'ny-start': 40 }]]);
  await db.prepare("UPDATE telling SET pakker = 20000 WHERE slag = 'skjerm'").run(); await count({ skjerm: { besok: 9 } });
  assert.equal(JSON.parse((await db.prepare("SELECT summer FROM telling WHERE slag = 'skjerm'").first()).summer).besok, 40, 'en full dag tar ikke imot mer');
  // Siden med tallene: passord, briller og skjerm hver for seg, og ingenting om få spillere
  const look = async (word, slag = 'alle') => { const got = await fetch(`${url}/tall?dager=30&slag=${slag}`, { headers: { Authorization: `Basic ${btoa(`x:${word}`)}` } }); return [got.status, await got.text()]; };
  assert.equal((await look('feil'))[0], 401);
  const [fine, all] = await look('lese'); assert.equal(fine, 200); assert.match(all, /De skeive husene/); assert.match(all, /<dd>81</); assert.doesNotMatch(all, /undefined|NaN/);
  assert.match((await look('lese', 'skjerm'))[1], /<dd>40</);
  await db.prepare("UPDATE telling SET summer = '{\"besok\":2,\"dod-havet\":9}'").run();
  assert.doesNotMatch((await look('lese'))[1], /Havet/, 'få besøk viser bare antallet');
  await db.prepare('UPDATE telling SET dag = dag - 366').run(); await (await mf.getWorker()).scheduled({});
  assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM telling').first()).n, 0, 'slettes etter ett år');
  if (process.env.SIDE) writeFileSync(process.env.SIDE, board);
  let full = 0; for (let i = 0; i < 25; i++) full = (await post('/feil', { ...wrong, text: `nr ${String.fromCharCode(97 + i)}` })).status;
  assert.equal(full, 429);
  // Rare tall kan ikke gi rare poeng
  r = await send(a, { rounds: [['gladiator', { wave: 1e99 }], ['tull', null], 'nei'].filter(Array.isArray), foes: { 9999: 1, '-5': 3, 2: -4, x: 1e9 }, extras: { constructor: 5, nugget: 'x' }, tasks: [{}, 'finnes ikke'] });
  assert.equal(r.status, 200); assert.equal(mine(r.week).points, 80 + 40 + 50); // 50 er det dyreste monsteret på legend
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
  // Kontoen: koden logger inn på nye briller, og begge teller hver sine pakker
  const { readPass } = await import('./bevis.js');
  const k = await make(9, { before: { total: 2900, week: 300 } });
  assert.match(k.code, /^\d{12}$/);
  assert.equal((await post('/kode', k)).code, k.code);
  r = await send(k, loot({ foes: { 1: 5 } })); assert.equal(mine(r.all).points, 2905); assert.equal(mine(r.week).points, 305); assert.equal(r.me.total, 2905);
  assert.equal((await post('/inn', { code: '000000000000' })).ok, false);
  assert.equal((await post('/inn', { code: 'x' })).status, 400);
  const k2 = { ...(await post('/inn', { code: k.code })), seq: 0 };
  assert.equal(k2.ok, true); assert.notEqual(k2.id, k.id); assert.deepEqual(k2.name, k.name); assert.equal(k2.total, 2905);
  r = await send({ ...k2, name: undefined }, loot({ foes: { 1: 7 } })); assert.equal(r.me.total, 2912);
  r = await send(k, loot({ foes: { 1: 2 } })); assert.equal(r.me.total, 2914);
  // Et navn som er byttet på det ene stedet, kommer til det andre
  r = await send({ ...k2, seq: 5, name: [3, 3, 3] }, loot()); assert.deepEqual(r.me.name, [3, 3, 3]);
  r = await send({ ...k, seq: 5, name: undefined }, loot()); assert.deepEqual(r.me.name, [3, 3, 3]); assert.equal(r.rev, 0);
  // Fra før er det tak, og etter fristen gjelder det ikke
  assert.equal((await send(await make(10, { before: { total: 1e9, week: 1e9 } }), loot())).me.total, 3000);
  assert.equal((await send(await make(11, { before: { total: 500 }, later: 60 * 864e5 }), loot())).me.total, 0);
  // Lagringen: den som kommer med en gammel utgave, får den nye tilbake
  assert.deepEqual(await post('/lagring', { ...k, rev: 0 }), { status: 200, ok: false, rev: 0, data: null });
  assert.equal((await post('/lagring', { ...k, rev: 0, data: { a: 1 } })).rev, 1);
  r = await post('/lagring', { ...k2, rev: 0, data: { a: 2 } }); assert.equal(r.ok, false); assert.deepEqual(r.data, { a: 1 });
  r = await post('/lagring', { ...k2, rev: 1, data: { a: 3 } }); assert.equal(r.ok, true); assert.equal(r.rev, 2);
  assert.equal((await post('/lagring', { ...k, rev: 1, data: { a: 4 } })).ok, false);
  assert.equal((await post('/lagring', { ...k, rev: 2, data: { a: 'x'.repeat(300500) } })).status, 413);
  assert.equal((await post('/lagring', { ...k, rev: 'x', data: {} })).status, 400);
  // Beviset til rommene
  let pass = (await post('/bevis', k)).pass;
  let seen = await readPass('også bare til prøver', pass);
  assert.deepEqual(seen.name, [3, 3, 3]); assert.equal(seen.ape, 'natt'); assert.equal(seen.voice, false); assert.ok(!pass.includes(k.id));
  assert.equal((await post('/tale', { ...k, on: true })).voice, true);
  const { who } = seen; pass = (await post('/bevis', k2)).pass; seen = await readPass('også bare til prøver', pass); assert.equal(seen.voice, true); assert.equal(seen.who, who);
  assert.equal(await readPass('også bare til prøver', pass.replace(/^./, (c) => (c === 'a' ? 'b' : 'a'))), null);
  assert.equal(await readPass('feil', pass), null); assert.equal(await readPass('også bare til prøver', pass, Date.now() + 11 * 6e4), null); assert.equal(await readPass(undefined, pass), null);
  // Meta: uten et ekte engangstall skjer ingenting
  assert.equal((await post('/meta', { user: '77', nonce: 'falsk' })).status, 401);
  assert.equal((await post('/meta', { user: '77', nonce: 'ekte' })).ok, false);
  assert.equal((await post('/meta', { ...k, user: '77', nonce: 'ekte' })).ok, true);
  r = await post('/meta', { user: '77', nonce: 'ekte' }); assert.equal(r.ok, true); assert.equal(r.total, 2914);
  assert.equal((await post('/meta', { ...many[3], user: '77', nonce: 'ekte' })).ok, false, 'en annens Meta-konto');
  // Ny kode: den gamle virker ikke, og de andre brillene er ute
  const fresh = (await post('/kode', { ...k, fresh: true })).code; assert.notEqual(fresh, k.code);
  assert.equal((await post('/inn', { code: k.code })).ok, false);
  assert.equal((await post('/kode', k2)).status, 401); assert.equal((await post('/kode', k)).code, fresh);
  // Høyst åtte briller, og å logge ut én rører ikke resten
  for (let i = 0; i < 9; i++) await post('/inn', { code: fresh });
  const devices = async () => (await db.prepare('SELECT COUNT(*) AS n FROM enhet WHERE spiller = (SELECT id FROM spiller WHERE a = 3 AND b = 3 AND n = 3)').first()).n;
  assert.equal(await devices(), 8);
  const last = await post('/inn', { code: fresh }); assert.equal((await post('/ut', last)).ok, true); assert.equal((await post('/kode', last)).status, 401); assert.equal(await devices(), 7);
  assert.ok(!JSON.stringify((await db.prepare('SELECT * FROM spiller').all()).results).includes(fresh), 'koden ligger ikke åpent i databasen');
  // Sletting tar alt, på alle brillene
  const gone = (await db.prepare('SELECT id FROM spiller WHERE a = 3 AND b = 3 AND n = 3').first()).id;
  assert.equal((await post('/slett', await post('/inn', { code: fresh }))).ok, true);
  for (const t of ['spiller', 'uke', 'dag', 'lagring', 'enhet']) assert.equal((await db.prepare(`SELECT COUNT(*) AS n FROM ${t} WHERE ${t === 'enhet' ? 'spiller' : 'id'} = ?`).bind(gone).first()).n, 0);
  assert.equal((await post('/inn', { code: fresh })).ok, false);
  // Meldinger fra rommene: bare med segl, og de slettes etter 90 dager
  const { sign } = await import('./bevis.js');
  const tell = async (at, secret = 'også bare til prøver') => { const text = JSON.stringify({ room: '123456', from: null, about: 'abc', name: [1, 2, 3], why: 2, at }); return post('/melding', { text, seal: await sign(secret, `melding ${text}`), later: at - Date.now() }); };
  assert.equal((await tell(Date.now(), 'feil')).status, 401); assert.equal((await post('/melding', { text: '{}' })).status, 401);
  assert.equal((await tell(Date.now())).ok, true); assert.equal((await tell(Date.now() - 91 * 864e5)).ok, true);
  const worker = await mf.getWorker(); await worker.scheduled({});
  assert.deepEqual((await db.prepare('SELECT rom, fra, mot, grunn FROM melding').all()).results, [{ rom: '123456', fra: null, mot: 'abc', grunn: 2 }]);
  assert.ok((await db.prepare('SELECT COUNT(*) AS n FROM spiller').first()).n > 60, 'ryddingen tar ikke dem som spiller');
  const made = await db.prepare('SELECT * FROM spiller LIMIT 1').first();
  console.log('Alle prøvene gikk. Dette er alt som lagres om en spiller:', made);
} finally { await mf.dispose(); fake.close(); }
