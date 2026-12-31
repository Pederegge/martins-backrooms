// Prøver rommene på maskinen din, uten konto og uten nett: npm install miniflare@4 esbuild ws i en mappe, og så
// MODULER=<mappen> node tjeneste/rom/prov.mjs        kjører alle prøvene
// MODULER=<mappen> node tjeneste/rom/prov.mjs 8898   lar den stå på http://localhost:8898, så spillet kan prøves mot den. Med BEVIS='også bare til prøver' og TALE=alle foran virker praten med kontoene fra ../prov.mjs 8899
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { makePass, readPass, sign } from '../bevis.js';
import { LASTS, memory } from './forelder.js';
import { netOf } from './nett.js';
import { isName } from '../../verden/satser.js';
import { LEFT, dayShare, weightOf } from './tak.js';

const writePass = (secret, { who, name, voice }) => makePass(secret, { id: who, name, ape: 'natt', voice });
const need = createRequire(`${process.env.MODULER ?? process.cwd()}/x.js`);
const { Miniflare } = need('miniflare');
const WS = need('ws');
const { outputFiles: [code] } = await need('esbuild').build({ entryPoints: [fileURLToPath(new URL('rom.js', import.meta.url))], bundle: true, format: 'esm', write: false, external: ['cloudflare:workers'] });
const closed = (await readPass('prove', await writePass('prove', { who: 'stengt', name: [1, 2, 3], voice: true }))).who;
const family = (await Promise.all(['mor', 'far', 'venn'].map(async (who) => (await readPass('prove', await writePass('prove', { who, name: [1, 2, 3], voice: true }))).who))).join(' ');
const boss = family.split(' ')[0]; // den som eier spillet
const mails = []; // det Kids Web Services blir bedt om
// Later som om vi er Kids Web Services.
async function kws(r) {
  if (r.url.endsWith('/token')) return r.headers.get('Authorization') === `basic ${btoa('id:nokkel')}` ? Response.json({ access_token: 'adgang', expires_in: 3600 }) : new Response('', { status: 401 });
  if (r.headers.get('Authorization') !== 'Bearer adgang' || !r.headers.get('User-Agent')) return new Response('', { status: 403 });
  const letter = await r.json();
  if (letter.email.startsWith('feil')) return new Response('', { status: 500 });
  mails.push(letter);
  if (port) console.log('E-post:', JSON.stringify(letter));
  return Response.json({ response: { trustEmailRequestAccepted: true } }, { status: 202 });
}
const reports = []; // det rommene sender til tjenesten med kontoene
const port = Number(process.argv[2]) || 0;
let seats = '4'; // resten av prøven er skrevet for fire på et åpent sted, og åtte prøves for seg
const make = (limit, open = process.env.AAPEN ?? 'alle', speak = process.env.TALE_APEN ?? 'alle', friends = process.env.TALE_VENNER ?? '') => new Miniflare({ modules: true, script: code.text, compatibilityDate: '2026-06-01', port, bindings: { PROVE: '1', BEVIS: process.env.BEVIS ?? 'prove', TALE: process.env.TALE ?? family, STENGT: closed, PLASSER: process.env.PLASSER ?? (port ? '' : seats), ...((process.env.EIER ?? (friends && boss)) && { EIER: process.env.EIER ?? boss }), ...(open && { AAPEN: open }), ...(speak && { TALE_APEN: speak }), TALE_VENNER: friends, ...(plan && { PLAN: 'gratis', BRUKT: plan }), ...(most && { MANGE: most }), ...(slow && { TREG: slow }), ...(check && { SJEKK: check }), KONTROLL: 'hemmelig', ...(open === 'alle' || friends || port) && { KWS_ID: 'id', KWS_NOKKEL: 'nokkel', KWS_SVAR: 'svar', KWS_RETUR: 'retur' } }, outboundService: kws, serviceBindings: { KONTO: async (r) => { const { text } = await r.json(); reports.push(JSON.parse(text)); return new Response('{}'); } }, durableObjects: { ROM: { className: 'Rom', useSQLite: true }, AAPENROM: { className: 'Aapen', useSQLite: true }, FORDELER: { className: 'Fordeler', useSQLite: true } }, ratelimits: { FORSOK: { namespace_id: '4771', simple: { limit, period: 60 } } } });
let plan = process.env.BRUKT ?? '';
let slow = '', check = '';
let most = process.env.MANGE ?? ''; // så mange på de åpne stedene til sammen
let mf = make(10000);
let url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');

// En spiller. next(t) venter på neste melding av den sorten.
function join(path, { v = 1, origin = 'http://localhost:1' } = {}) {
  const ws = new WS(`${url}/rom/${path}${path.includes('?') ? '&' : '?'}v=${v}`, { origin });
  const p = { ws, all: [], closed: null, send: (m) => ws.send(typeof m === 'string' ? m : JSON.stringify(m)) };
  const waits = [];
  const check = () => { for (const w of [...waits]) { const i = p.all.findIndex(w.fits); if (i >= 0) { waits.splice(waits.indexOf(w), 1); w.ok(p.all.splice(i, 1)[0]); } } };
  ws.on('message', (d, bytes) => { if (bytes) { p.all.push({ t: 'lyd', bytes: [...d] }); check(); return; } const s = String(d); p.all.push(s === 'pong' ? { t: 'pong' } : JSON.parse(s)); check(); });
  p.end = new Promise((ok) => { ws.on('close', (c) => { p.closed = c; ok(c); }); ws.on('error', () => ok('feil')); });
  p.next = (t, fits = () => true) => new Promise((ok, no) => { waits.push({ fits: (m) => m.t === t && fits(m), ok }); setTimeout(() => no(new Error(`fikk aldri ${t}`)), 3000); check(); });
  return p;
}
const crewOf = async (code, until = Date.now() + 36e5) => `${until}.${await sign('prove', `flokk ${code}.${until}`)}`;
const [crew1, crew2] = [await crewOf('123456'), await crewOf('654321')];
const quiet = () => new Promise((ok) => setTimeout(ok, 120));

if (port) console.log(`Rommene står på ${url}. Ctrl C stopper dem.`);
else try {
  const a = join('ny');
  const hi = await a.next('hei');
  assert.match(hi.code, /^\d{6}$/); assert.equal(hi.seat, 0); assert.equal(hi.boss, 0); assert.deepEqual(hi.who, []);
  a.send({ t: 'jeg', me: { ape: 'natt' } }); await quiet();
  // Den neste får vite hvem som er der, og den første får vite at noen kom
  const b = join(hi.code);
  const hib = await b.next('hei');
  assert.equal(hib.seat, 1); assert.equal(hib.boss, 0); assert.deepEqual(hib.who, [{ seat: 0, me: { ape: 'natt' } }]);
  assert.equal((await a.next('inn')).seat, 1);
  // Plassering går til de andre og ikke tilbake, og ingen kan utgi seg for en annen
  b.send({ t: 'p', f: 0, h: [1, 2, 3] });
  assert.deepEqual(await a.next('p'), { t: 'p', f: 1, h: [1, 2, 3] });
  await quiet(); assert.ok(!b.all.some((m) => m.t === 'p'));
  const c = join(hi.code); await c.next('hei');
  // Til bare én
  a.send({ t: 'm', k: 'hemmelig', to: 2 }); assert.equal((await c.next('m')).k, 'hemmelig'); await quiet(); assert.ok(!b.all.some((m) => m.t === 'm'));
  a.send({ t: 'm', k: 'alle' }); await Promise.all([b.next('m'), c.next('m')]);
  a.send('ping'); await a.next('pong');
  // Feil kode, fullt, gammel utgave og feil nettsted
  assert.equal(await join(hi.code === '123456' ? '123457' : '123456').end, 4002);
  const d = join(hi.code); assert.equal((await d.next('hei')).seat, 3);
  assert.equal(await join(hi.code).end, 4001);
  assert.equal(await join('ny', { v: 0 }).end, 4006);
  assert.equal(await join('ny', { origin: 'https://ond.example' }).end, 'feil');
  // Bare sjefen kan sette noen ut, og da låses rommet
  b.send({ t: 'ut', seat: 2 }); await quiet(); assert.equal(c.closed, null);
  a.send({ t: 'ut', seat: 2 }); assert.equal(await c.end, 4004);
  assert.equal((await b.next('borte')).seat, 2); assert.equal((await b.next('las')).on, true);
  assert.equal(await join(hi.code).end, 4003);
  // Går sjefen, tar den neste over, og låsen følger med
  a.ws.close(); const gone = await b.next('borte', (m) => m.seat === 0); assert.equal(gone.boss, 1);
  await quiet(); assert.equal(await join(hi.code).end, 4003);
  b.send({ t: 'las', on: false }); await d.next('las', (m) => !m.on);
  const e = join(hi.code); const hie = await e.next('hei'); assert.equal(hie.seat, 0); assert.equal(hie.boss, 1);
  // En forbindelse som ryker uten farvel
  d.ws.terminate(); assert.equal((await b.next('borte', (m) => m.seat === 3)).boss, 1);
  // Søppel, for lange og altfor mange meldinger
  e.send('{'); assert.equal(await e.end, 4007);
  const f = join(hi.code); await f.next('hei'); f.send({ t: 'm', x: 'x'.repeat(5000) }); assert.equal(await f.end, 4007);
  const g = join(hi.code); await g.next('hei'); for (let i = 0; i < 400; i++) g.send({ t: 'p' }); assert.equal(await g.end, 4007);
  // Tale: bare med ekte bevis, ja fra en voksen og åpnet for spilleren
  const talks = []; for (let i = 0; i < 4; i++) { talks.push(join(i ? talks[0].code : 'ny')); talks[i].code = i ? talks[0].code : (await talks[0].next('hei')).code; if (i) await talks[i].next('hei'); }
  const [m1, m2, m3, m4] = talks; const name = [1, 2, 3];
  const heard = (p) => p.all.filter((x) => x.t === 'lyd').length;
  m1.send({ t: 'bevis', b: 'tull.tull' }); m3.send({ t: 'bevis', b: await writePass('feil', { who: 'mor', name, voice: true }) }); m4.send({ t: 'bevis', b: await writePass('prove', { who: 'fremmed', name, voice: true }) });
  assert.equal((await m4.next('navn')).talk, false);
  m1.send({ t: 'bevis', b: await writePass('prove', { who: 'mor', name, voice: true }) }); m2.send({ t: 'bevis', b: await writePass('prove', { who: 'far', name, voice: true }) });
  assert.deepEqual(await m3.next('navn', (x) => x.f === 0), { t: 'navn', f: 0, name, talk: true }); await m1.next('navn', (x) => x.f === 1);
  m1.ws.send(new Uint8Array([7, 8])); assert.deepEqual((await m2.next('lyd')).bytes, [0, 7, 8]); await quiet(); assert.equal(heard(m1) + heard(m3) + heard(m4), 0);
  m3.ws.send(new Uint8Array([1])); m4.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(m2) + heard(m1), 0);
  m3.send({ t: 'bevis', b: await writePass('prove', { who: 'venn', name, voice: false }) }); assert.equal((await m3.next('navn', (x) => x.f === 2)).talk, false);
  // Demping følger spilleren ut og inn igjen
  m2.send({ t: 'demp', seat: 0, on: true }); await quiet(); m1.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(m2), 0);
  m1.ws.close(); await m1.end; const back = join(m1.code); await back.next('hei'); back.send({ t: 'bevis', b: await writePass('prove', { who: 'mor', name, voice: true }) }); await back.next('navn');
  back.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(m2), 0);
  m2.send({ t: 'demp', seat: 0, on: false }); await quiet(); back.ws.send(new Uint8Array([1])); await m2.next('lyd');
  // Henger spillet, kommer mye lyd på én gang. Det skal ikke kaste noen ut, men det gjør den som aldri gir seg
  for (let i = 0; i < 200; i++) back.ws.send(new Uint8Array([1])); back.send({ t: 'snakk', on: false }); await m2.next('snakk'); const came = heard(m2); assert.ok(came > 20 && came < 100, `hørte ${came}`); m2.all.length = 0;
  for (let i = 0; i < 700; i++) m3.ws.send(new Uint8Array([1])); assert.equal(await m3.end, 4007);
  back.send({ t: 'stille' }); await m2.next('navn', (x) => x.f === 0 && !x.talk); back.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(m2), 0);
  m2.ws.send(new Uint8Array(2000)); assert.equal(await m2.end, 4007);
  for (const p of [m4, back]) p.ws.close();
  // Blokkere: verten setter den andre ut. Den som kommer sist av to som ikke vil møtes, må gå, også i et nytt rom
  const enter = async (code, who, list) => { const p = join(code); p.code = (await p.next('hei')).code; if (list) p.send({ t: 'sperret', list }); p.send({ t: 'bevis', b: await writePass('prove', { who, name, voice: true }) }); return p; };
  const named = (p, seat) => p.next('navn', (x) => x.f === seat);
  const o1 = await enter('ny', 'mor'); await named(o1, 0); const o2 = await enter(o1.code, 'far'); await named(o1, 1); const o3 = await enter(o1.code, 'venn'); await named(o1, 2);
  o2.send({ t: 'sperr', seat: 2 }); const { key } = await o2.next('sperr'); assert.equal(key.length, 12); assert.equal(o3.closed, null);
  o3.ws.send(new Uint8Array([1])); await o1.next('lyd'); o2.ws.send(new Uint8Array([1])); await o1.next('lyd'); await quiet(); assert.equal(heard(o2) + heard(o3), 0, 'ingen lyd mellom de to');
  // Melde fra: én gang om hver, bare fra lista, og uten tekst
  o2.send({ t: 'meld', seat: 2, why: 9 }); o2.send({ t: 'meld', seat: 2, why: 1 }); assert.equal((await o2.next('meldt')).ok, true); o2.send({ t: 'meld', seat: 2, why: 1 }); await quiet();
  assert.equal(reports.length, 1); assert.deepEqual(Object.keys(reports[0]).sort(), ['about', 'at', 'from', 'name', 'room', 'why']); assert.equal(reports[0].room, o1.code); assert.equal(reports[0].about.slice(0, 12), key);
  o1.send({ t: 'sperr', seat: 2 }); assert.equal(await o3.end, 4004); o1.send({ t: 'las', on: false }); await o1.next('las', (m) => !m.on);
  assert.equal(await (await enter(o1.code, 'venn')).end, 4003);
  const o4 = await enter('ny', 'venn'); await named(o4, 0); assert.equal(await (await enter(o4.code, 'far', [key])).end, 4008);
  const full = Array.from({ length: 40 }, (_, i) => String(i).padStart(12, '0')); const o5 = await enter(o4.code, 'mor', full); o5.send({ t: 'jeg', me: { ape: 'x'.repeat(580) } }); await o4.next('jeg'); assert.equal(o5.closed, null, 'alt får plass');
  assert.equal(await (await enter('ny', 'stengt')).end, 4004);
  for (const p of [o1, o2, o4, o5]) p.ws.close();
  // Når alle er gått, er rommet borte, men den som mistet nettet, kan åpne det igjen
  b.ws.close(); await b.end; await quiet();
  assert.equal(await join(hi.code).end, 4002);
  const h = join(`${hi.code}?igjen`); assert.equal((await h.next('hei')).code, hi.code); h.ws.close();
  // --- Den åpne lobbyen ---
  const walk = async (more = '') => { const p = join(`apen${more}`); Object.assign(p, { hei: await p.next('hei') }); return p; };
  const old = async (days = 1) => { const id = crypto.randomUUID().replaceAll('-', ''); const born = Date.now() - days * 864e5; return `${id}.${born}.${await sign('prove', `nummer ${id}.${born}`)}`; };
  const w1 = await walk(); assert.equal(w1.hei.apen, true); assert.equal(w1.hei.code, ''); assert.equal(w1.hei.boss, null); assert.ok(isName(w1.hei.name));
  const w2 = await walk(); assert.equal(w2.hei.who.length, 1, 'den neste kommer til den første'); assert.deepEqual((await w1.next('inn')).name, w2.hei.name); assert.notEqual(w1.hei.nr, w2.hei.nr);
  // Bare tall i plasseringen, og ingen beskjeder utenom de faste
  w1.send({ t: 'p', n: 1, h: [1, 2, 3, 0, 0, 0, 1], k: 'martins-kart', tull: 'ring meg' }); assert.deepEqual(await w2.next('p'), { t: 'p', h: [1, 2, 3, 0, 0, 0, 1], n: 1, k: 'martins-kart', f: w1.hei.seat });
  w1.send({ t: 'p', h: ['a'] }); w1.send({ t: 'm', k: 'prat', d: 'hei du' }); w1.send({ t: 'm', k: 'lag', d: {} }); w1.send({ t: 'las', on: true }); w1.send({ t: 'ut', seat: 1 }); w1.send({ t: 'snakk', on: true }); w1.send({ t: 'm', k: 'rop', d: { n: 1 } });
  assert.deepEqual((await w2.next('m')).k, 'rop'); await quiet(); assert.equal(w2.all.length, 0, JSON.stringify(w2.all)); assert.equal(w2.closed, null);
  // Uten ja til tale i den åpne lobbyen går ingen lyd fram, heller ikke med et bevis fra kontoen
  w1.send({ t: 'bevis', b: await writePass('prove', { who: 'mor', name, voice: true }) }); await quiet(); assert.equal(w2.all.length, 0);
  const loud = await walk(); loud.ws.send(new Uint8Array([1])); await quiet(); loud.ws.close(); await loud.end; await quiet(); assert.ok(!w2.all.some((m) => m.t === 'lyd'));
  // Hele laget kommer i samme rom, også når det er plass til bare noen av dem der de andre er
  const three = await walk(); await quiet();
  const team = await Promise.all([1, 2].map(() => walk('?lag=abcdefghijk1&n=2'))); await quiet();
  assert.ok(team.some((p) => p.hei.who.some((o) => o.lag)), 'laget ser hverandre som lag'); assert.ok(team.every((p) => p.hei.who.length < 2), 'i et nytt rom');
  team[0].send({ t: 'm', k: 'lag', d: { a: 'drar' } }); assert.equal((await team[1].next('m')).k, 'lag');
  const four = await walk(); assert.equal(four.hei.who.length, 3, 'fyller opp det fulleste');
  const five = await walk(); assert.equal(five.hei.who.length, 2, 'og så det neste');
  // Blokkering: borte for hverandre med en gang, de andre merker ingenting, og det gjelder neste gang også
  for (const p of [w1, w2, three, four]) p.all.length = 0;
  w1.send({ t: 'sperr', seat: w2.hei.seat }); const cut = await w1.next('sperr'); assert.match(cut.key, /^[0-9a-z]{12}$/); assert.ok(isName(cut.name)); await w1.next('borte'); assert.equal((await w2.next('borte')).seat, w1.hei.seat);
  w2.send({ t: 'p', n: 2, h: [1, 2, 3, 0, 0, 0, 1] }); await three.next('p'); await quiet(); assert.ok(!w1.all.some((m) => m.t === 'p')); assert.equal(w2.closed, null);
  w1.ws.close(); await w1.end; await quiet(); const again = await walk(`?nr=${w1.hei.nr}&sperret=${cut.key}`); assert.equal(again.hei.nr, w1.hei.nr); assert.deepEqual(again.hei.name, w1.hei.name); assert.ok(!again.hei.who.some((o) => o.seat === w2.hei.seat), 'ser den ikke'); await quiet(); assert.ok(!w2.all.some((m) => m.t === 'inn'));
  for (const p of [again, w2, three, four, five, ...team]) p.ws.close(); await quiet(); await quiet();
  // Et rom flytter en bråkmaker når to som ikke er på samme lag, er enige. Et lag har én stemme, helt nye nummer har ingen, og ingen kan stemme mot sitt eget lag
  { const pack = `&lag=abcdefghijkm&n=2`; const [f1, f2] = [await walk(`?nr=${await old()}${pack}`), await walk(`?nr=${await old()}${pack}`)]; const [target, fresh] = [await walk(`?nr=${await old()}`), await walk()]; await quiet();
    const say = async (p, who) => { p.send({ t: 'flytt', seat: who.hei.seat }); return p.next('flytt'); };
    assert.equal((await say(f1, f2)).ok, false, 'ikke mot sitt eget lag'); assert.equal((await say(fresh, target)).ok, false, 'helt nye nummer har ingen stemme');
    assert.deepEqual(await say(f1, target), { t: 'flytt', seat: target.hei.seat, ok: true, done: false }); assert.equal((await say(f1, target)).done, false, 'samme en gang til'); assert.equal((await say(f2, target)).done, false, 'et lag har én stemme'); await quiet(); assert.equal(target.closed, null); assert.ok(!target.all.some((m) => m.t === 'flytt'), 'den det gjelder, merker ingenting');
    fresh.ws.close(); await fresh.end; await quiet(); const other = await walk(`?nr=${await old()}`); await quiet(); assert.equal((await say(other, target)).done, true); assert.equal(await target.end, 4012);
    await quiet(); const moved = await walk(`?nr=${target.hei.nr}`); assert.notEqual(moved.hei.tall, f1.hei.tall, 'kommer i et annet rom'); assert.equal(f1.closed, null);
    // To fremmede mot en på laget: hele laget flyttes, og finner hverandre igjen
    const last = await walk(`?nr=${await old()}`); await quiet(); assert.equal(last.hei.tall, f1.hei.tall); assert.equal((await say(other, f1)).done, false); assert.equal((await say(last, f1)).done, true); assert.equal(await f1.end, 4012); assert.equal(await f2.end, 4012);
    const [g1, g2] = [await walk(`?nr=${f1.hei.nr}${pack}`), await walk(`?nr=${f2.hei.nr}${pack}`)]; assert.equal(g1.hei.tall, g2.hei.tall); assert.notEqual(g1.hei.tall, other.hei.tall); assert.equal(g2.hei.who.find((o) => o.seat === g1.hei.seat).lag, true);
    for (const p of [other, last, moved, g1, g2]) p.ws.close(); await quiet(); await quiet(); }
  // Tre ulike spillere melder fra: ute i et døgn. Helt nye nummer teller ikke
  const bad = await walk(`?nr=${await old()}`); const sent = reports.length;
  const tell = async (nr) => { const p = await walk(nr ? `?nr=${nr}` : ''); p.send({ t: 'meld', seat: bad.hei.seat, why: 1 }); assert.equal((await p.next('meldt')).ok, true); p.ws.close(); await p.end; await quiet(); };
  for (let i = 0; i < 3; i++) await tell(''); assert.equal(bad.closed, null, 'nye nummer teller ikke');
  const twice = await old(); await tell(twice); await tell(twice); await tell(await old()); assert.equal(bad.closed, null, 'to er ikke nok'); await tell(await old()); assert.equal(await bad.end, 4010);
  assert.equal(await join(`apen?nr=${bad.hei.nr}`).end, 4010); assert.equal(reports.length, sent + 7); assert.match(reports.at(-1).about, /^n[0-9a-f]{23}$/);
  // Tale med fremmede: bare for dem som har ja, bare i nærheten, og ikke til den som har dempet eller blokkert
  const pose = (p, x) => p.send({ t: 'p', n: 1, h: [x, 1, 0, 0, 0, 0, 1], k: 'martins-kart' });
  const [t1, t2, t3] = [await walk('?tale=1'), await walk('?tale=1'), await walk()]; assert.equal(t1.hei.tale, true); assert.equal(t3.hei.tale, false); assert.equal(t3.hei.who[0].talk, true);
  pose(t1, 0); pose(t2, 5); pose(t3, 1); await quiet(); t1.ws.send(new Uint8Array([5, 6])); assert.deepEqual((await t2.next('lyd')).bytes, [t1.hei.seat, 5, 6]); await quiet(); assert.equal(heard(t3), 0);
  t3.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(t1), 0);
  pose(t2, 40); await quiet(); t1.ws.send(new Uint8Array([7])); await quiet(); assert.equal(heard(t2), 0, 'for langt unna'); pose(t2, 5);
  t2.send({ t: 'demp', seat: t1.hei.seat, on: true }); await quiet(); t1.ws.send(new Uint8Array([8])); await quiet(); assert.equal(heard(t2), 0, 'dempet'); t2.send({ t: 'demp', seat: t1.hei.seat, on: false }); await quiet(); t1.ws.send(new Uint8Array([9, 9, 9])); await t2.next('lyd');
  // Blir den meldt, lagres det den sa, og bare det noen kunne høre. Bare den med hemmeligheten får det
  const from = url.replace(/^ws/, 'http'); const ask = (path, word) => fetch(`${from}/opptak${path}`, { headers: { 'x-kontroll': word } });
  assert.deepEqual(await (await ask('', 'hemmelig')).json(), []); t2.send({ t: 'meld', seat: t1.hei.seat, why: 0 }); await t2.next('meldt'); await quiet();
  assert.equal((await ask('', 'feil')).status, 403); const [saved] = await (await ask('', 'hemmelig')).json(); assert.equal(saved.why, 0); assert.match(saved.about, /^n/);
  const bytes = new Uint8Array(await (await ask(`/${saved.key}`, 'hemmelig')).arrayBuffer()); assert.equal(bytes.length, 6 * 2 + 2 + 3, 'to pakker ble hørt'); assert.deepEqual([...bytes.slice(4, 8)], [0, 2, 5, 6]);
  t2.send({ t: 'sperr', seat: t1.hei.seat }); await quiet(); t1.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(t2), 0, 'blokkert'); for (const p of [t1, t2, t3]) p.ws.close();
  // De åpne stedene har hvert sitt rom. I Sandbox deles lekene, og i jungelen er det den som kom først som viser basen sin
  const [s1, s2] = [await walk('?sted=sandbox'), await walk('?sted=sandbox')]; assert.equal(s2.hei.sted, 'sandbox'); assert.equal(s2.hei.who.length, 1); assert.equal(s1.hei.tall, s2.hei.tall); assert.equal(s2.hei.boss, s1.hei.seat);
  s2.send({ t: 'm', k: 'sandbox', d: { a: 'leke' } }); assert.equal((await s1.next('m')).k, 'sandbox'); s1.send({ t: 'm', k: 'lag', d: {} }); s1.send({ t: 'm', k: 'rop', d: { n: 1 } }); assert.equal((await s2.next('m')).k, 'rop', 'resten er bare for laget');
  const [j1, j2, j3] = [await walk('?sted=jungel'), await walk('?sted=jungel'), await walk('?sted=jungel')]; assert.equal(j3.hei.boss, j1.hei.seat);
  j2.send({ t: 'm', k: 'endre', d: { do: 'add' } }); j2.send({ t: 'm', k: 'bygg?', d: 0 }); assert.equal((await j1.next('m')).k, 'bygg?', 'fremmede kan ikke bygge'); j1.send({ t: 'm', k: 'bygg', d: { parts: Array(100).fill('gulv') } }); let got; do got = await j2.next('m'); while (got.k !== 'bygg');
  j1.ws.close(); assert.equal((await j2.next('borte')).boss, j2.hei.seat, 'den neste tar over'); for (const p of [s1, s2, j2, j3]) p.ws.close();
  // Et falskt nummer blir til et nytt
  const fake = await walk(`?nr=${bad.hei.nr.slice(0, -1)}x`); assert.notEqual(fake.hei.nr, bad.hei.nr); fake.ws.close();
  assert.equal(await join('apen?land=GB').end, 4009, 'stengt i Storbritannia');
  // Foreldresjekken: e-post, bekreftelse, ja på siden vår, tale, og ja tatt tilbake
  const say = async (what, more = {}, from2 = 'http://localhost:1') => { const r = await fetch(`${from}/forelder/${what}`, { method: 'POST', headers: { Origin: from2 }, body: JSON.stringify({ land: 'NO', ...more }) }); return r.ok ? r.json() : r.status; };
  assert.equal(await say('stand', {}, 'https://andre.no'), 403); assert.equal((await say('stand', { land: 'GB' })).stand, 'stengt'); const fresh = await say('stand'); assert.equal(fresh.stand, 'nei'); const nr = fresh.nr;
  const child = async () => (await walk(`?nr=${nr}&tale=f`)); let kid = await child(); assert.equal(kid.hei.tale, false, 'uten ja er talen av'); assert.equal(kid.hei.nei, true); kid.ws.close(); await kid.end;
  assert.equal((await say('spor', { nr, epost: 'ikke en adresse' })).feil, 'adresse'); assert.equal((await say('spor', { nr, epost: 'mor+1@eksempel.no' })).stand, 'venter'); const letter = mails.at(-1); assert.equal(letter.email, 'mor+1@eksempel.no'); assert.equal(letter.language, 'no'); assert.equal(letter.location, 'NO'); assert.equal(letter.userContext, 'parent'); assert.ok(letter.externalPayload.length < 250); assert.ok(!letter.externalPayload.includes(nr.slice(0, 32)), 'nummeret sendes ikke');
  const hook = async (payload, { secret = 'svar', extra = '' } = {}) => { const body = JSON.stringify({ name: 'parent-verified', payload: { parentEmail: 'mor+1@eksempel.no', externalPayload: payload, status: { verified: true, transactionId: 'x' } } }); return (await fetch(`${from}/forelder/svar`, { method: 'POST', headers: { 'x-kws-signature': `t=1621535329000,${extra}v1=${await sign(secret, `1621535329000.${body}`)}` }, body })).status; };
  assert.equal(await hook(letter.externalPayload, { secret: 'feil' }), 403); assert.equal((await say('stand', { nr })).stand, 'venter'); assert.equal(await hook(letter.externalPayload, { extra: `v1=${'0'.repeat(64)},` }), 200); assert.equal(await hook(letter.externalPayload), 200, 'samme svar to ganger'); assert.equal(await hook('tull'), 200); assert.equal((await say('stand', { nr })).stand, 'voksen');
  kid = await child(); assert.equal(kid.hei.tale, false, 'voksen er ikke det samme som ja'); kid.ws.close(); await kid.end;
  const returned = async (payload, { secret = 'retur', at = Date.now(), verified = true } = {}) => { const status = JSON.stringify({ verified, transactionId: 'x', errorCode: null, timestamp: Math.floor(at / 1000) }); return `${from}/forelder/ja?${new URLSearchParams({ status, externalPayload: payload, signature: await sign(secret, `${status}:${payload}`) })}`; };
  const open = async (at, svar) => (await fetch(at, { headers: { 'Accept-Language': 'en' }, ...(svar && { method: 'POST', body: new URLSearchParams({ svar }) }) })).text();
  const right = await returned(letter.externalPayload); for (const wrong of [{ secret: 'svar' }, { at: Date.now() - 2 * 864e5 }, { verified: false }]) assert.match(await open(await returned(letter.externalPayload, wrong), 'ja'), /does not work/);
  assert.match(await open(right), /Yes, allow voice chat/); assert.equal((await say('stand', { nr })).stand, 'voksen', 'å åpne siden er ikke et ja'); const done = await open(right, 'ja'); assert.match(done, /Voice chat is allowed/); assert.match(await open(right, 'ja'), /does not work/, 'bare én gang'); assert.equal((await say('stand', { nr })).stand, 'ja');
  kid = await child(); assert.equal(kid.hei.tale, true); assert.equal(kid.hei.nei, undefined); const off = done.match(/href="([^"]+)"/)[1].replace(/^https?:\/\/[^/]+/, from); assert.match(await open(off), /Turn it off/); assert.equal((await say('stand', { nr })).stand, 'ja'); assert.match(await open(off, 'av'), /Voice chat is off/); assert.equal((await say('stand', { nr })).stand, 'nei'); assert.match(await open(off), /does not work/);
  kid.ws.send(new Uint8Array([1])); await kid.next('taus'); kid.ws.close(); await kid.end; kid = await child(); assert.equal(kid.hei.tale, false); kid.ws.close(); await kid.end;
  // Laget: i et rom med kode hører alle hverandre, uten konto og uansett avstand, og på de åpne stedene hører laget hverandre overalt
  { const v1 = join('ny?tale=1'); const h1 = await v1.next('hei'); assert.equal(h1.tale, true); assert.match(h1.nr, /^[0-9a-f]{32}\./); const v2 = join(`${h1.code}?tale=1`); const h2 = await v2.next('hei'); assert.equal(h2.who[0].talk, true); assert.deepEqual(h2.who[0].name, h1.name); assert.equal((await v1.next('inn')).talk, true);
    const v3 = join(h1.code); assert.equal((await v3.next('hei')).tale, undefined); await quiet(); v1.ws.send(new Uint8Array([4, 5])); assert.deepEqual((await v2.next('lyd')).bytes, [0, 4, 5]); await quiet(); assert.equal(heard(v3), 0, 'uten tale'); v3.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(v1), 0);
    v2.send({ t: 'demp', seat: 0, on: true }); await quiet(); v1.ws.send(new Uint8Array([6])); await quiet(); assert.equal(heard(v2), 0, 'dempet'); const child = join(`${h1.code}?tale=f`); const hc = await child.next('hei'); assert.equal(hc.tale, false, 'under 13 uten ja'); assert.equal(hc.nei, true); for (const p of [v1, v2, v3, child]) p.ws.close(); await quiet();
    const gb = join('ny?tale=1&land=GB'); assert.equal((await gb.next('hei')).tale, undefined); gb.ws.close();
    const [m1, m2, other] = [await walk('?tale=1&lag=abcdefghijkl&n=2'), await walk('?tale=1&lag=abcdefghijkl&n=2'), await walk('?tale=1')]; for (const [p, x] of [[m1, 0], [m2, 90], [other, 91]]) p.send({ t: 'p', n: 1, h: [x, 1, 0, 0, 0, 0, 1], k: 'martins-kart' }); await quiet(); m1.ws.send(new Uint8Array([7])); assert.deepEqual((await m2.next('lyd')).bytes, [m1.hei.seat, 7]); await quiet(); assert.equal(heard(other), 0, 'fremmede langt unna hører ikke'); for (const p of [m1, m2, other]) p.ws.close(); await quiet(); }
  // Det man holder, slipper gjennom som tall, og ingenting annet
  { const thing = [3, 2, 0, 1, 0, 0.1, -0.2, 0, 0, 0, 1]; const [h1, h2] = [await walk(), await walk()]; const h = [0, 1, 0, 0, 0, 0, 1]; const passes = async (b) => { h1.send({ t: 'p', n: 1, h, b }); return (await h2.next('p')).b; };
    assert.deepEqual(await passes([...thing, ...thing]), [...thing, ...thing]); for (const wrong of [thing.slice(1), Array(5).fill(thing).flat(), thing.with(0, 'x'), thing.with(3, 90), thing.with(4, 50), thing.with(1, 7), 'hei']) assert.equal(await passes(wrong), undefined); h1.ws.close(); h2.ws.close(); await quiet(); }
  // Et ja gjelder i et år
  { const kept = new Map(); const storage = { get: async (k) => kept.get(k), put: async (k, v) => kept.set(k, v), delete: async (k) => kept.delete(k), list: async ({ prefix }) => new Map([...kept].filter(([k]) => k.startsWith(prefix))) };
    const id = await memory.ask(storage, { who: 'n1', everyone: true }, 1000); const said = await memory.answer(storage, { id, yes: true }, 1000); const at = (now) => memory.state(storage, { who: 'n1' }, now);
    assert.equal(await at(999 + LASTS), 'ja'); assert.equal(await at(1000 + LASTS), 'nei'); assert.equal(await memory.holds(storage, said, 1000 + LASTS), false); assert.equal(await memory.off(storage, { off: said.off }), true); assert.equal(kept.size, 0); }
  // Nei, for mange e-poster, tatt tilbake fra spillet, og en feil hos dem
  await say('spor', { nr, epost: 'far@eksempel.no' }); const second = await returned(mails.at(-1).externalPayload); assert.match(await open(second, 'nei'), /stays off/); assert.equal((await say('stand', { nr })).stand, 'nei');
  for (let i = 0; i < 3; i++) assert.equal((await say('spor', { nr, epost: 'far@eksempel.no' })).stand, 'venter'); assert.equal((await say('spor', { nr, epost: 'far@eksempel.no' })).feil, 'mange'); await open(await returned(mails.at(-1).externalPayload), 'ja'); assert.equal((await say('stand', { nr })).stand, 'ja'); assert.equal((await say('av', { nr })).stand, 'nei'); assert.equal((await say('stand', { nr })).stand, 'nei');
  assert.equal((await say('spor', { nr, epost: 'feil@eksempel.no' })).feil, 'sendt'); assert.equal((await say('stand', { nr })).stand, 'nei');
  // Uten hemmeligheten er den stengt, og med et ord er den bare for dem som har det. De vanlige rommene går som før
  await mf.dispose(); mf = make(10000, ''); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, ''); assert.equal(await join('apen').end, 4009); assert.equal(await join('apen?ord=').end, 4009); const plain = join('ny'); await plain.next('hei'); plain.ws.close();
  await mf.dispose(); mf = make(10000, 'mangotre', ''); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, ''); assert.equal(await join('apen?ord=alle').end, 4009); const mute = await walk('?ord=mangotre&tale=1'); { const at = url.replace(/^ws/, 'http'); const r = await fetch(`${at}/forelder/stand`, { method: 'POST', headers: { Origin: 'http://localhost:1' }, body: JSON.stringify({ ord: 'mangotre', land: 'NO' }) }); assert.equal((await r.json()).stand, 'stengt', 'uten nøklene er foreldresjekken av'); assert.equal((await fetch(`${at}/forelder/svar`, { method: 'POST', body: '{}' })).status, 503); assert.equal((await fetch(`${at}/forelder/ja`)).status, 200); } assert.equal(mute.hei.tale, false, 'talen har sin egen bryter'); mute.ws.close();
  // Tale i rom med kode, mens de åpne stedene er stengt: uten ord og konto, og den slås av og på mens man er inne
  await mf.dispose(); mf = make(10000, '', '', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, ''); assert.equal(await join('apen?tale=1').end, 4009);
  { const at = url.replace(/^ws/, 'http'); const ask = async (what, more) => (await fetch(`${at}/forelder/${what}`, { method: 'POST', headers: { Origin: 'http://localhost:1' }, body: JSON.stringify({ land: 'NO', ...more }) })).json();
    const a = join('ny?tale=1'); const ha = await a.next('hei'); assert.equal(ha.tale, true); const b = join(ha.code); assert.equal((await b.next('hei')).tale, undefined); await quiet(); a.ws.send(new Uint8Array([1])); await quiet(); assert.equal(heard(b), 0);
    b.send({ t: 'tale', tale: '1' }); const on = await b.next('tale'); assert.equal(on.on, true); assert.ok(on.nr && on.name); const told = await a.next('navn'); assert.equal(told.talk, true); assert.equal(told.f, 1); a.ws.send(new Uint8Array([2])); assert.deepEqual((await b.next('lyd')).bytes, [0, 2]);
    b.send({ t: 'tale', tale: '0' }); assert.equal((await b.next('tale')).on, false); assert.equal((await a.next('navn')).talk, false); a.ws.send(new Uint8Array([3])); await quiet(); assert.equal(heard(b), 0, 'av igjen');
    b.send({ t: 'tale', tale: 'f', nr: on.nr }); const no = await b.next('tale'); assert.equal(no.on, false); assert.equal(no.nei, true); assert.equal((await ask('spor', { nr: on.nr, epost: 'mor@eksempel.no' })).stand, 'venter');
    const status = JSON.stringify({ verified: true, timestamp: Math.floor(Date.now() / 1000) }); const payload = mails.at(-1).externalPayload; const page = `${at}/forelder/ja?${new URLSearchParams({ status, externalPayload: payload, signature: await sign('retur', `${status}:${payload}`) })}`;
    const words = await (await fetch(page, { headers: { 'Accept-Language': 'en' } })).text(); assert.match(words, /Voice chat with friends/); assert.ok(!words.includes('last minute')); await fetch(page, { method: 'POST', body: new URLSearchParams({ svar: 'ja' }) }); assert.equal((await ask('stand', { nr: on.nr })).stand, 'venner', 'gjelder bare venner');
    b.send({ t: 'tale', tale: 'f', nr: on.nr }); assert.equal((await b.next('tale')).on, true); const gb = join(`${ha.code}?tale=1&land=GB`); assert.equal((await gb.next('hei')).tale, undefined); gb.send({ t: 'tale', tale: '1' }); assert.equal((await gb.next('tale')).on, false, 'stengt land'); for (const p of [a, b, gb]) p.ws.close(); await quiet(); }
  // Skiltet «OWNER»: bare kontoen i EIER får det, i rom med kode og på åpne steder, og den som kommer etterpå, ser det også
  await mf.dispose(); mf = make(10000, 'alle', '', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
  for (const path of ['ny', 'apen']) {
    const a = join(path); const ha = await a.next('hei'); assert.equal(ha.sikker, true); const b = join(path === 'ny' ? ha.code : path); await b.next('hei'); await a.next('inn');
    const proof = (who) => writePass('prove', { who, name, voice: false });
    b.send({ t: 'eier', b: await proof('far') }); b.send({ t: 'eier', b: 'tull' }); b.send({ t: 'eier' }); await quiet(); assert.ok(!a.all.some((m) => m.t === 'eier'), 'ikke for andre');
    a.send({ t: 'eier', b: await proof('mor') }); const told = await b.next('eier'); assert.equal(told.on, true); assert.equal(told.f, ha.seat); assert.deepEqual(Object.keys(told).sort(), ['f', 'on', 't'], 'ikke hvem det er');
    const c = join(path === 'ny' ? ha.code : path); const who = (await c.next('hei')).who; assert.deepEqual(who.filter((p) => p.eier).map((p) => p.seat), [ha.seat]);
    a.send({ t: 'eier', b: null }); assert.equal((await b.next('eier')).on, false); for (const p of [a, b, c]) p.ws.close(); await quiet();
  }
  // 24 får plass i lobbyen, og den neste får en ny. Jungelen har 16, og modusene færre. Et rom med kode har fortsatt fire
  await mf.dispose(); seats = ''; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
  for (const [place, many] of [['lobby', 24], ['jungel', 24], ['duell', 8], ['kokos', 4]]) {
    const crowd = []; for (let i = 0; i <= many; i++) crowd.push(await join(`apen?sted=${place}`).next('hei'));
    assert.deepEqual(crowd.map((x) => x.seat), [...Array(many).keys(), 0], place); assert.equal(crowd[many - 1].who.length, many - 1); assert.equal(crowd[many].who.length, 0);
  }
  assert.ok(Math.abs(weightOf(8) - 1) < 0.01 && weightOf(24) > 1.7 && weightOf(24) < 1.75, 'et fullt rom teller mer av taket');
  const own = join('ny'); const entry = (await own.next('hei')).code; for (let i = 0; i < 3; i++) await join(entry).next('hei'); assert.ok(await join(entry).end, 'den femte kommer ikke inn'); seats = '4';
  // Lag med noen man ikke kjenner: begge må si ja, laget er høyst fire, og de havner i samme runde
  {
    await mf.dispose(); seats = ''; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const all = []; for (let i = 0; i < 6; i++) { const p = join('apen'); await p.next('hei'); all.push(p); }
    const side = (p, how) => p.next('lag', (x) => x.how === how);
    const pair = async (a, b) => { all[a].send({ t: 'lag', seat: b }); assert.equal((await side(all[b], 'spør')).seat, a); assert.equal((await side(all[a], 'spurt')).seat, b); all[b].send({ t: 'lag', seat: a }); const [x, y] = [await side(all[a], 'nå'), await side(all[b], 'nå')]; assert.equal(x.merke, y.merke); return x; };
    assert.deepEqual((await pair(0, 1)).l, [1]); await pair(2, 3);
    const four = await pair(1, 2); assert.deepEqual(four.l, [0, 2, 3]); assert.equal((await side(all[0], 'nå')).merke, four.merke);
    all[4].send({ t: 'lag', seat: 0 }); await side(all[4], 'fullt'); await quiet(); assert.ok(!all[4].all.some((m) => m.merke) && !all[5].all.some((m) => m.t === 'lag'), 'de andre får ikke merket');
    await side(all[3], 'nå'); all[3].send({ t: 'lag' }); assert.equal((await side(all[3], 'nå')).merke, null); await quiet();
    const lone = join('apen?sted=duell'); await lone.next('hei');
    const three = []; for (let i = 0; i < 3; i++) { const p = join(`apen?sted=duell&lag=${four.merke}&n=3`); three.push({ p, hei: await p.next('hei') }); }
    assert.deepEqual(three.map((t) => t.hei.who.length), [1, 2, 3], 'laget fyller opp runden til en annen');
    // Bare laget: et eget rom ingen andre settes inn i
    const own = join(`apen?sted=ting&lag=${four.merke}&n=3&bare=1`); await own.next('hei'); const own2 = join(`apen?sted=ting&lag=${four.merke}&n=3&bare=1`); assert.equal((await own2.next('hei')).who.length, 1);
    assert.equal((await join('apen?sted=ting').next('hei')).who.length, 0, 'ingen fremmede hos laget');
    // Setninger går ikke gjennom, men det gjør tall og navn på boter
    lone.send({ t: 'm', k: 'duell', d: { a: 'aper', l: [['SUNNY', 1.5, true]], x: 'ring meg nå på', y: { z: null } } });
    assert.deepEqual((await three[0].p.next('m')).d, { a: 'aper', l: [['SUNNY', 1.5, true]], x: null, y: { z: null } });
    lone.send({ t: 'm', k: 'prat', d: 1 }); await quiet(); assert.ok(!three[0].p.all.some((x) => x.k === 'prat'));
    // Er runden full, åpnes en ny
    for (let i = 0; i < 4; i++) await join('apen?sted=gladiator').next('hei'); assert.equal((await join('apen?sted=gladiator').next('hei')).who.length, 0);
  }
  // Åpent uten tale mellom fremmede: vennene fra det samme rommet med kode hører hverandre overalt, og ingen andre hører noe, heller ikke en man er på lag med
  {
    await mf.dispose(); mf = make(10000, 'alle', '', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const go = async (more) => { const p = join(`apen?${more}`); p.hei = await p.next('hei'); p.send({ t: 'p', n: 1, h: [p.hei.seat * 30, 1, 0, 0, 0, 0, 1], k: 'martins-kart' }); return p; };
    const [a, b, c, d, e] = [await go(`flokk=123456&flokkbevis=${crew1}&vennetale=1`), await go(`flokk=123456&flokkbevis=${crew1}&vennetale=1`), await go(`flokk=654321&flokkbevis=${crew2}&vennetale=1&tale=1`), await go('tale=1'), await go(`flokk=123456&flokkbevis=${crew1}&vennetale=f`)];
    assert.equal(a.hei.tale, true); assert.equal(d.hei.tale, false); assert.equal(e.hei.tale, false, 'under 13 uten ja'); assert.equal(e.hei.nei, true);
    assert.equal(b.hei.who[0].talk, true); assert.equal(c.hei.who[0].talk, false, 'ser ikke tale hos en den ikke kan høre'); assert.ok(!JSON.stringify([a, b, c].map((p) => [p.hei, p.all])).includes('123456'), 'koden går ikke til noen');
    a.send({ t: 'lag', seat: c.hei.seat }); await c.next('lag'); c.send({ t: 'lag', seat: a.hei.seat }); await c.next('lag', (x) => x.how === 'nå');
    a.ws.send(new Uint8Array([4])); assert.deepEqual((await b.next('lyd')).bytes, [a.hei.seat, 4]); await quiet(); for (const p of [c, d, e]) assert.equal(heard(p), 0);
    // Det bare venner hører, tas ikke vare på når noen melder fra
    b.send({ t: 'meld', seat: a.hei.seat, why: 1 }); await b.next('meldt'); await quiet(); assert.deepEqual(await (await fetch(`${url.replace(/^ws/, 'http')}/opptak`, { headers: { 'x-kontroll': 'hemmelig' } })).json(), []);
    // Er talen med fremmede på, kan en som bare har ja til venner, fortsatt bare høres av dem
    await mf.dispose(); mf = make(10000, 'alle', 'alle', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const [x, y, z] = [await go(`flokk=123456&flokkbevis=${crew1}&vennetale=1`), await go(`flokk=123456&flokkbevis=${crew1}&vennetale=1&tale=1`), await go('tale=1')]; for (const p of [x, y, z]) p.send({ t: 'p', n: 1, h: [p.hei.seat, 1, 0, 0, 0, 0, 1], k: 'martins-kart' }); await quiet();
    x.ws.send(new Uint8Array([5])); await y.next('lyd'); await quiet(); assert.equal(heard(z), 0); z.ws.send(new Uint8Array([6])); await y.next('lyd'); await quiet(); assert.equal(heard(x), 0); y.ws.send(new Uint8Array([7])); await x.next('lyd'); await z.next('lyd');
  }
  // Én person med mange faner: høyst fire fra samme nett, ett lag kan ikke gå forbi taket, én stemme og én melding fra hvert nett, og høyst ti meldinger i døgnet
  {
    await mf.dispose(); seats = ''; most = '8'; mf = make(10000, 'alle', '', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const go = async (more) => { const p = join(`apen?${more}`); p.hei = await p.next('hei'); return p; };
    const pack = []; for (let i = 0; i < 4; i++) pack.push(await go('nett=aaaa'));
    assert.equal(await join('apen?nett=aaaa').end, 4011, 'den femte fra samme nett må vente'); const other = await go('nett=bbbb'); assert.equal(other.hei.who.length, 4, 'andre slipper inn');
    pack[0].ws.close(); await quiet(); await quiet(); pack[0] = await go(`nett=aaaa&nr=${pack[0].hei.nr}`);
    for (const p of [...pack, other]) p.ws.close(); await quiet(); await quiet();
    await go('nett=cccc&lag=bbbbbbbbbbbb&n=4'); assert.equal(await join('apen?nett=cccc').end, 4011, 'plassene til laget teller også');
    for (let i = 0; i < 3; i++) await go(`nett=d${i}&lag=bbbbbbbbbbbb&n=4`); for (let i = 0; i < 4; i++) await go(`nett=e${i}`);
    assert.equal(await join('apen?nett=f&lag=bbbbbbbbbbbb&n=4').end, 4011, 'merket til et fullt lag er ikke en vei forbi taket');
    await mf.dispose(); most = ''; mf = make(10000, 'alle', '', 'alle'); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const aged = async () => { const id = crypto.randomUUID().replaceAll('-', ''); const born = Date.now() - 36e5; return `${id}.${born}.${await sign('prove', `nummer ${id}.${born}`)}`; };
    const victim = await go(`nett=v&nr=${await aged()}`); const mob = []; for (let i = 0; i < 3; i++) mob.push(await go(`nett=ond&nr=${await aged()}`));
    for (const p of mob) { p.send({ t: 'flytt', seat: victim.hei.seat }); assert.equal((await p.next('flytt')).done, false, 'samme nett er én stemme'); p.send({ t: 'meld', seat: victim.hei.seat, why: 1 }); assert.equal((await p.next('meldt')).ok, true); }
    await quiet(); assert.equal(victim.closed, null, 'én person kan ikke stenge ute en annen');
    let told = 0; for (let i = 0; i < 9; i++) { const p = await go(`nett=ond2&nr=${await aged()}`); p.send({ t: 'meld', seat: victim.hei.seat, why: 1 }); told += (await p.next('meldt')).ok; p.ws.close(); await p.end; await quiet(); } assert.equal(told, 9); assert.equal(victim.closed, null);
    mob[0].ws.close(); await quiet(); for (let i = 0; i < 3; i++) { const p = await go(`nett=ond2&nr=${await aged()}`); p.send({ t: 'meld', seat: victim.hei.seat, why: 1 }); told += (await p.next('meldt')).ok; p.ws.close(); await p.end; await quiet(); } assert.equal(told, 10, 'høyst ti i døgnet');
    const last = await go(`nett=god&nr=${await aged()}`); last.send({ t: 'meld', seat: victim.hei.seat, why: 1 }); assert.equal(await victim.end, 4010, 'tre ulike nett er nok');
    // Bare den som var i rommet med kode, er en venn
    const host = join('ny?tale=1&nett=v'); const { code, flokk } = await host.next('hei'); const a = await go(`nett=a&flokk=${code}&flokkbevis=${flokk}&vennetale=1`); assert.equal(a.hei.tale, true);
    for (const wrong of ['', `&flokkbevis=${await crewOf('111111')}`, `&flokkbevis=${await crewOf(code, Date.now() - 1000)}`, '&flokkbevis=tull']) { const p = await go(`nett=${wrong.length}&flokk=${code}${wrong}&vennetale=1`); assert.equal(p.hei.tale, false, `gjettet kode ${wrong}`); }
    // Merket for nettet: likt i samme hjem, ulikt neste dag, og for kort til å regnes tilbake
    const at = (ip, now = 1e12) => netOf({ BEVIS: 'x' }, new Request('https://x/', { headers: { 'CF-Connecting-IP': ip } }), now);
    assert.equal(await at('2001:db8::1'), await at('2001:0db8:0:0:abcd:1:2:3')); assert.notEqual(await at('1.2.3.4'), await at('1.2.3.5')); assert.notEqual(await at('1.2.3.4'), await at('1.2.3.4', 1e12 + 864e5)); assert.match(await at('1.2.3.4'), /^[0-9a-f]{4}$/);
  }
  // Gratisutgaven: rommene med kode telles med, og er det meste av døgnet brukt, slipper ingen nye inn på de åpne stedene. Vennene kommer inn som før
  {
    assert.ok(Math.abs(dayShare({ rooms: 28.2, players: 0 }) - 1) < 0.01 && dayShare({ rooms: 1, asks: 1e5 }) === 1);
    await mf.dispose(); plan = '0.1'; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const hall = async () => { const ns = await mf.getDurableObjectNamespace('FORDELER'); return ns.get(ns.idFromName('alle')); };
    const f = join('ny'); const code = (await f.next('hei')).code; await join(code).next('hei'); await quiet();
    assert.deepEqual(await (await hall()).tally(), [2]); await join('apen').next('hei');
    f.ws.close(); await quiet(); await quiet(); assert.deepEqual(await (await hall()).tally(), [1]);
    await mf.dispose(); plan = String(LEFT); mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, ''); assert.equal(await join('apen').end, 4011, 'fullt for i dag');
    const late = join('ny'); await join((await late.next('hei')).code).next('hei'); plan = '';
  }
  // Grensen for alle åpne steder til sammen: et lag deles ikke, den som nettopp var inne, slipper inn igjen, og andre må vente
  {
    await mf.dispose(); plan = '0.1'; most = '3'; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const go = async (more) => { const p = join(`apen?${more}`); p.hei = await p.next('hei'); return p; };
    const a = await go('sted=lobby'); await go('sted=jungel');
    const team = 'lag=abcabcabcabc&n=3&sted=lobby';
    await go(team); await go(team); const last = await go(team); // tre til på samme lag, også forbi grensen
    assert.equal(await join('apen?sted=lobby').end, 4011); assert.equal(await join('apen?sted=sandbox').end, 4011, 'gjelder alle stedene til sammen');
    a.ws.close(); await quiet(); const back = await go(`sted=duell&nr=${a.hei.nr}`); assert.equal(back.hei.sted, 'duell', 'fra lobbyen til en modus');
    last.ws.close(); await quiet(); assert.equal(await join('apen?sted=lobby').end, 4011);
    const friends = join('ny'); await friends.next('hei'); // rom med kode har ingen grense
    // Flere plasseringer i én melding: bare tall slipper gjennom, og høyst tre før den siste
    const [x, y] = [await go(`sted=lobby&nr=${last.hei.nr}`), back]; assert.ok(x && y);
    const b = (await mf.dispatchFetch('http://x/opptak/bruk', { headers: { 'x-kontroll': 'hemmelig' } })); const use = await b.json(); assert.ok(use.inne >= 4 && use.venner === 1 && use.plass === 3 && use.asks > 10, JSON.stringify(use));
    assert.equal((await mf.dispatchFetch('http://x/opptak/bruk')).status, 403);
    plan = ''; most = '';
    await mf.dispose(); mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const [c, d] = [await go('sted=lobby'), await go('sted=lobby')]; const h = (v) => [v, 1, 0, 0, 0, 0, 1];
    d.send({ t: 'p', n: 5, h: h(5), k: 'martins-kart', q: [{ n: 1, h: h(1), ord: 'nei' }, 'tull', { n: 3, h: h(3) }, { n: 4, h: h(4) }] });
    assert.deepEqual((await c.next('p')).q, [{ t: 'p', n: 1, h: h(1) }, { t: 'p', n: 3, h: h(3) }]);
    // Meldingene telles
    const asks = async () => (await (await mf.dispatchFetch('http://x/opptak/bruk', { headers: { 'x-kontroll': 'hemmelig' } })).json()).asks;
    const before = await asks(); for (let i = 0; i < 60; i++) d.send({ t: 'p', n: 10 + i, h: h(1), k: 'martins-kart' }); d.ws.close(); await quiet(); const after = await asks(); assert.ok(after - before > 3.9 && after - before < 6, `${after - before}`);
  }
  // Går alle samtidig, skal tallet ende på null, også når beskjedene til fordeleren kommer fram i feil rekkefølge (TREG gjør at de største tallene kommer sist)
  {
    await mf.dispose(); slow = '40'; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const use = async () => (await mf.dispatchFetch('http://x/opptak/bruk', { headers: { 'x-kontroll': 'hemmelig' } })).json();
    const list = []; for (let i = 0; i < 4; i++) { const p = join('apen?sted=lobby'); await p.next('hei'); list.push(p); }
    const first = join('ny'); const { code } = await first.next('hei'); const pals = [first]; for (let i = 0; i < 2; i++) { const p = join(code); await p.next('hei'); pals.push(p); }
    await new Promise((ok) => setTimeout(ok, 500)); let now = await use(); assert.deepEqual([now.inne, now.venner], [4, 3]);
    for (const p of [...list, ...pals]) p.ws.close();
    await new Promise((ok) => setTimeout(ok, 900)); now = await use(); assert.deepEqual([now.inne, now.venner], [0, 0], 'ingen igjen');
    slow = '';
    // Et rom som henger igjen fra før, tar ingen plass: fordeleren spør det selv. Et rom med folk i blir stående
    await mf.dispose(); most = '3'; check = '50'; mf = make(10000); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
    const real = join('apen?sted=lobby'); await real.next('hei');
    const ns = await mf.getDurableObjectNamespace('FORDELER'); await ns.get(ns.idFromName('alle')).count('borte-12345678', 3);
    assert.equal((await use()).inne, 4); await new Promise((ok) => setTimeout(ok, 120));
    const next = join('apen?sted=lobby'); assert.equal((await next.next('hei')).who.length, 1); await quiet(); assert.equal((await use()).inne, 2);
    most = check = '';
  }
  // Fri gjetting stoppes
  await mf.dispose(); mf = make(5); url = String(await mf.ready).replace(/^http/, 'ws').replace(/\/$/, '');
  const ends = []; for (let i = 0; i < 9; i++) ends.push(await join(String(200000 + i)).end);
  assert.ok(ends.filter((x) => x === 4005).length >= 3, ends.join());
  console.log('Alt i orden.');
} finally { await mf.dispose(); }
