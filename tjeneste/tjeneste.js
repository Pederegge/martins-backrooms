// Kontoene og topplista for hele verden, som en Cloudflare Worker med databasen D1. Se LESMEG.md for hvordan den legges ut.
// Spillet sender hva spilleren har gjort, aldri hvor mange poeng det er. Tjenesten regner det ut selv med de samme satsene som spillet.
import { makePass, same, sign } from './bevis.js';
import { fault } from './feil.js';
import { answers } from './svarside.js';
import { numbers } from './tallside.js';
import { tell } from './tell.js';
import { dailyOf, dayOf, isName, sum, weekOf } from '../verden/satser.js';

const ORIGINS = ['https://pederegge.github.io', 'https://apeduction.com', 'https://www.apeduction.com', 'https://apeduction-prove.apeduction.workers.dev'];
const APES = ['blaa', 'r3', 'r4', 'anime', 'baby', 'loeve', 'natt', 'stjerne'];
const LEAGUE = 30;                    // så mange i hver liga
const STEPS = [500, 3000, 12000];     // poeng til sammen før man kommer i en liga med mer øvede
const [START, ROOM, PER_MINUTE] = [600, 2500, 40]; // poeng man kan levere første gang, det meste på én gang, og hvor fort det blir plass til flere
const GROUP = 30;                     // så mange i en vennegruppe
const TRIES = 10;                     // koder man kan prøve om dagen
const COUNTED = 1000;                 // lenger ned enn dette sies det bare 999+
const BIG = 60000;                    // det meste en pakke kan være, i tegn
const FORGET = 365 * 864e5;           // en spiller som ikke har vært innom på et år, slettes
const UNUSED = 30 * 864e5;            // og en konto uten et eneste poeng, etter en måned
const REPORTS = 90 * 864e5;           // så lenge ligger en melding om en spiller
const FAULTS = 90;                    // dager en melding om feil i spillet ligger
const COUNTS = 365;                   // dager summene fra tellingen ligger
const DEVICES = 8;                    // briller på én konto. Den som ikke er brukt på lengst, må ut når det blir flere
const SAVE = 300000;                  // det meste en spiller kan ha lagret, i tegn
const SAVES = 1500;                   // så mange kan ha noe lagret. Gratisutgaven av databasen er på 500 MB, og blir den full, kan heller ingen melde fra om andre
const [BEFORE, BEFORE_WEEK] = [3000, 500]; // det meste som kan være med fra før kontoen fantes, til sammen og i uka som er
const BEFORE_ENDS = Date.UTC(2027, 1, 1);    // etter dette begynner nye kontoer på null, så ingen kan finne på en fortid

const seal = async (secret, id) => (await sign(secret, id)).slice(0, 40);

class Refused extends Error { constructor(status, why) { super(why); this.status = status; } }

// Hvilken konto brillene hører til. body.id er brillene, og svaret er kontoen.
async function who(env, body) {
  if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id) || !same(body.key, await seal(env.HEMMELIG, body.id))) throw new Refused(401, 'ukjent');
  if (!(await env.TAKT.limit({ key: body.id })).success) throw new Refused(429, 'vent litt');
  const found = await env.DB.prepare('SELECT spiller FROM enhet WHERE id = ?').bind(body.id).first();
  if (!found) throw new Refused(401, 'logget ut');
  return found.spiller;
}

// Gjetting av koder og masser av nye kontoer stoppes her. Adressen brukes bare til å telle i ett minutt, og lagres ikke.
async function calm(env, request) {
  const { success } = await env.FORSOK.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'ukjent' });
  if (!success) throw new Refused(429, 'vent litt');
}

// Koden på tolv sifre regnes ut av kontoen, så den kan vises igjen uten at den er lagret. I databasen ligger den bare forseglet.
async function codeOf(env, id, edition) {
  const code = String(BigInt(`0x${(await sign(env.HEMMELIG, `kode ${id} ${edition}`)).slice(0, 24)}`) % 10n ** 12n).padStart(12, '0');
  return { code, sealed: await sign(env.HEMMELIG, `forseglet ${code}`) };
}

async function device(env, player, now) {
  const id = crypto.randomUUID();
  await env.DB.batch([
    env.DB.prepare('INSERT INTO enhet (id, spiller, sist) VALUES (?, ?, ?)').bind(id, player, now),
    env.DB.prepare('DELETE FROM enhet WHERE spiller = ? AND id NOT IN (SELECT id FROM enhet WHERE spiller = ? ORDER BY sist DESC LIMIT ?)').bind(player, player, DEVICES),
  ]);
  return { id, key: await seal(env.HEMMELIG, id) };
}

const amount = (n, most) => (Number.isFinite(n) && n > 0 ? Math.min(most, Math.floor(n)) : 0);

async function create(env, body, now) {
  if (!isName(body.name)) throw new Refused(400, 'navn');
  const db = env.DB;
  const [a, b, n] = body.name;
  const id = crypto.randomUUID();
  const old = now < BEFORE_ENDS ? body.before : null;
  const total = amount(old?.total, BEFORE);
  const week = Math.min(total, amount(old?.week, BEFORE_WEEK));
  for (let edition = 1; ; edition++) {
    const { code, sealed } = await codeOf(env, id, edition);
    const made = await db.prepare('INSERT INTO spiller (id, a, b, n, ape, total, rom, sist, kode, utgave) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (kode) DO NOTHING RETURNING id')
      .bind(id, a, b, n, APES.includes(body.ape) ? body.ape : APES[0], total, START, now, sealed, edition).first();
    if (!made) continue;
    if (week) await db.prepare('INSERT INTO uke (uke, id, poeng, liga) VALUES (?, ?, ?, ?)').bind(weekOf(now), id, week, await place(db, weekOf(now), total - week)).run();
    return { ...await device(env, id, now), code };
  }
}

const card = (p) => ({ name: [p.a, p.b, p.n], ape: p.ape, total: p.total, voice: p.tale === 1 });

async function enter(env, body, now) {
  if (!/^\d{12}$/.test(body.code)) throw new Refused(400, 'kode');
  const p = await env.DB.prepare('SELECT * FROM spiller WHERE kode = ?').bind(await sign(env.HEMMELIG, `forseglet ${body.code}`)).first();
  if (!p) return { ok: false };
  return { ok: true, ...await device(env, p.id, now), ...card(p) };
}

// Viser koden. Med fresh får spilleren en ny, og alle andre briller logges ut.
async function showCode(env, body) {
  const id = await who(env, body);
  let { utgave: edition } = await env.DB.prepare('SELECT utgave FROM spiller WHERE id = ?').bind(id).first();
  if (!body.fresh) return { code: (await codeOf(env, id, edition)).code };
  for (;;) {
    const { code, sealed } = await codeOf(env, id, ++edition);
    const done = await env.DB.prepare('UPDATE OR IGNORE spiller SET kode = ?, utgave = ? WHERE id = ? RETURNING id').bind(sealed, edition, id).first();
    if (!done) continue;
    await env.DB.prepare('DELETE FROM enhet WHERE spiller = ? AND id <> ?').bind(id, body.id).run();
    return { code };
  }
}

// Henter og lagrer det som er samlet. Har andre briller lagret siden sist, får spillet det tilbake, slår det sammen med sitt og prøver igjen.
async function store(env, body) {
  const id = await who(env, body);
  const db = env.DB;
  if (body.data !== undefined) {
    const text = JSON.stringify(body.data);
    if (!body.data || typeof body.data !== 'object' || !Number.isInteger(body.rev)) throw new Refused(400, 'lagring');
    if (text.length > SAVE) throw new Refused(413, 'for stort');
    const kept = body.rev === 0
      ? await db.prepare(`INSERT INTO lagring (id, rev, data) SELECT ?, 1, ? WHERE (SELECT COUNT(*) FROM lagring) < ${SAVES} ON CONFLICT (id) DO NOTHING RETURNING rev`).bind(id, text).first()
      : await db.prepare('UPDATE lagring SET rev = rev + 1, data = ? WHERE id = ? AND rev = ? RETURNING rev').bind(text, id, body.rev).first();
    if (kept) return { ok: true, rev: kept.rev };
  }
  const now = await db.prepare('SELECT rev, data FROM lagring WHERE id = ?').bind(id).first();
  return { ok: false, rev: now?.rev ?? 0, data: now ? JSON.parse(now.data) : null };
}

// Kontoen hos Meta, når spillet er i butikken der. Den er av til META er satt til «OC|appnummer|hemmelighet».
// Spillet sender hvem spilleren er, og et engangstall som Meta går god for. Uten engangstallet kunne hvem som helst sagt at de var en annen.
// Er spilleren alt logget inn, knyttes kontoene sammen. Ellers logges den inn på kontoen som er knyttet til.
async function meta(env, body, now) {
  if (!env.META) throw new Refused(404, 'ikke på');
  if (!/^\d{1,24}$/.test(body.user) || typeof body.nonce !== 'string') throw new Refused(400, 'meta');
  const answer = await fetch(`${env.META_URL ?? 'https://graph.oculus.com'}/user_nonce_validate`, { method: 'POST', body: new URLSearchParams({ access_token: env.META, nonce: body.nonce, user_id: body.user }) });
  if (!answer.ok || (await answer.json()).is_valid !== true) throw new Refused(401, 'meta');
  const sealed = await sign(env.HEMMELIG, `meta ${body.user}`);
  const p = await env.DB.prepare('SELECT * FROM spiller WHERE meta = ?').bind(sealed).first();
  if (!body.id) return p ? { ok: true, ...await device(env, p.id, now), ...card(p) } : { ok: false };
  const id = await who(env, body);
  if (p) return { ok: p.id === id };
  await env.DB.prepare('UPDATE spiller SET meta = ? WHERE id = ?').bind(sealed, id).run();
  return { ok: true };
}

// En voksen har sagt ja eller nei til tale. Det følger kontoen.
async function voice(env, body) {
  await env.DB.prepare('UPDATE spiller SET tale = ? WHERE id = ?').bind(body.on === true ? 1 : 0, await who(env, body)).run();
  return { voice: body.on === true };
}

async function pass(env, body, now) {
  if (!env.BEVIS) throw new Refused(404, 'ikke på');
  const id = await who(env, body);
  const p = await env.DB.prepare('SELECT * FROM spiller WHERE id = ?').bind(id).first();
  return { pass: await makePass(env.BEVIS, { id, ...card(p) }, now) };
}

// En melding fra et av rommene om en spiller. Bare rommene kan segle den, så ingen kan sende den på egen hånd.
async function report(env, { text, seal: given }, now) {
  if (!env.BEVIS || typeof text !== 'string' || !same(given, await sign(env.BEVIS, `melding ${text}`))) throw new Refused(401, 'melding');
  const { room, from, about, name: [a, b, n], why, at } = JSON.parse(text);
  if (Math.abs(now - at) > 6e4) throw new Refused(400, 'melding');
  await env.DB.prepare('INSERT INTO melding (tid, rom, fra, mot, a, b, n, grunn) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').bind(at, room, from, about, a, b, n, why).run();
  return { ok: true };
}

const row = (r, rank, id) => ({ name: [r.a, r.b, r.n], ape: r.ape, points: r.poeng, rank, ...(r.id === id ? { you: true } : {}) });
const ranked = (rows, id, from = 1) => rows.map((r, i) => row(r, from + i, id));

// De tre øverste, spilleren selv og de nærmeste. over og under er spørringer som finner naboene.
async function around(db, id, mine, { top, count, above, below }) {
  const best = await db.prepare(`${top} LIMIT 7`).all().then((r) => r.results);
  if (mine === null || best.some((r) => r.id === id)) return { rows: ranked(best, id) };
  const [{ results: [{ m }] }, { results: up }, { results: down }] = await db.batch([count, above, below]);
  const rank = m + 1;
  const near = [...up.reverse(), { ...mine }, ...down];
  return { rows: [...ranked(best.slice(0, 3), id), ...ranked(near, id, Math.max(4, rank - up.length))] };
}

async function boards(env, id, me, now) {
  const db = env.DB;
  const [week, day] = [weekOf(now), dayOf(now)];
  const fields = 's.id, s.a, s.b, s.n, s.ape';
  const mine = (poeng) => ({ id, a: me.a, b: me.b, n: me.n, ape: me.ape, poeng });
  const [{ results: [mineWeek] }, { results: [mineDay] }] = await db.batch([
    db.prepare('SELECT poeng, liga FROM uke WHERE uke = ? AND id = ?').bind(week, id), db.prepare('SELECT poeng FROM dag WHERE dag = ? AND id = ?').bind(day, id),
  ]);
  const league = mineWeek ? await db.prepare(`SELECT ${fields}, u.poeng FROM uke u JOIN spiller s ON s.id = u.id WHERE u.liga = ? ORDER BY u.poeng DESC, s.id`).bind(mineWeek.liga).all() : { results: [] };
  const all = await around(db, id, me.total ? mine(me.total) : null, {
    top: `SELECT ${fields}, s.total AS poeng FROM spiller s WHERE s.total > 0 ORDER BY s.total DESC`,
    count: db.prepare(`SELECT COUNT(*) AS m FROM (SELECT 1 FROM spiller WHERE total > ? LIMIT ${COUNTED})`).bind(me.total),
    above: db.prepare(`SELECT ${fields}, s.total AS poeng FROM spiller s WHERE s.total > ? ORDER BY s.total ASC LIMIT 2`).bind(me.total),
    below: db.prepare(`SELECT ${fields}, s.total AS poeng FROM spiller s WHERE s.total < ? AND s.total > 0 ORDER BY s.total DESC LIMIT 1`).bind(me.total),
  });
  const best = mineDay?.poeng ?? null;
  const from = `FROM dag d JOIN spiller s ON s.id = d.id WHERE d.dag = ${day}`;
  const today = await around(db, id, best === null ? null : mine(best), {
    top: `SELECT ${fields}, d.poeng ${from} ORDER BY d.poeng DESC`,
    count: db.prepare(`SELECT COUNT(*) AS m FROM (SELECT 1 FROM dag WHERE dag = ${day} AND poeng > ? LIMIT ${COUNTED})`).bind(best ?? 0),
    above: db.prepare(`SELECT ${fields}, d.poeng ${from} AND d.poeng > ? ORDER BY d.poeng ASC LIMIT 2`).bind(best ?? 0),
    below: db.prepare(`SELECT ${fields}, d.poeng ${from} AND d.poeng < ? ORDER BY d.poeng DESC LIMIT 1`).bind(best ?? 0),
  });
  let group = null;
  if (me.gruppe) {
    const { results } = await db.prepare(`SELECT ${fields}, COALESCE(u.poeng, 0) AS poeng FROM spiller s LEFT JOIN uke u ON u.id = s.id AND u.uke = ? WHERE s.gruppe = ? ORDER BY poeng DESC, s.id`).bind(week, me.gruppe).all();
    group = { code: me.gruppe, rows: ranked(results, id) };
  }
  return { week: { rows: ranked(league.results, id) }, day: today, all, group };
}

// Finner en liga med plass, eller lager en ny.
async function place(db, week, total) {
  const step = STEPS.filter((s) => total >= s).length;
  const free = await db.prepare('UPDATE liga SET folk = folk + 1 WHERE navn = (SELECT navn FROM liga WHERE uke = ? AND trinn = ? AND folk < ? ORDER BY folk DESC LIMIT 1) RETURNING navn').bind(week, step, LEAGUE).first();
  if (free) return free.navn;
  const name = `${week}-${step}-${crypto.randomUUID().slice(0, 8)}`;
  await db.prepare('INSERT INTO liga (navn, uke, trinn, folk) VALUES (?, ?, ?, 1)').bind(name, week, step).run();
  return name;
}

async function play(env, body, now) {
  const id = await who(env, body);
  const db = env.DB;
  // Navnet sendes bare når det er byttet, så to briller ikke bytter det fram og tilbake.
  if (body.name && !isName(body.name)) throw new Refused(400, 'navn');
  if (!Number.isInteger(body.seq) || body.seq < 1) throw new Refused(400, 'nummer');
  let me = await db.prepare('SELECT * FROM spiller WHERE id = ?').bind(id).first();
  const [a, b, n] = body.name ?? [me.a, me.b, me.n];
  const room = Math.min(ROOM, me.rom + (Math.max(0, now - me.sist) / 6e4) * PER_MINUTE);
  const points = Math.floor(Math.min(room, Math.max(0, sum(body.loot))));
  // Den samme pakken fra de samme brillene teller bare første gang.
  const [{ results: [took] }] = await db.batch([
    db.prepare('UPDATE spiller SET a = ?, b = ?, n = ?, ape = ?, total = total + ?, rom = ?, sist = ? WHERE id = ? AND (SELECT seq FROM enhet WHERE id = ?) < ? RETURNING *')
      .bind(a, b, n, APES.includes(body.ape) ? body.ape : me.ape, points, room - points, now, id, body.id, body.seq),
    db.prepare('UPDATE enhet SET seq = ?, sist = ? WHERE id = ? AND seq < ?').bind(body.seq, now, body.id, body.seq),
  ]);
  if (took) {
    me = took;
    if (points) {
      const week = weekOf(now);
      const had = await db.prepare('UPDATE uke SET poeng = poeng + ? WHERE uke = ? AND id = ? RETURNING poeng').bind(points, week, id).first();
      if (!had) await db.prepare('INSERT INTO uke (uke, id, poeng, liga) VALUES (?, ?, ?, ?)').bind(week, id, points, await place(db, week, me.total - points)).run();
    }
    // Dagens runde må være fra i dag og være mulig.
    const { day } = body;
    if (day && day.day === dayOf(now) && Number.isFinite(day.score) && day.score > 0 && day.score <= dailyOf(day.day).top) {
      await db.prepare('INSERT INTO dag (dag, id, poeng) VALUES (?, ?, ?) ON CONFLICT (dag, id) DO UPDATE SET poeng = excluded.poeng WHERE excluded.poeng > dag.poeng').bind(day.day, id, Math.floor(day.score)).run();
    }
  }
  const kept = await db.prepare('SELECT rev FROM lagring WHERE id = ?').bind(id).first();
  return { me: card(me), rev: kept?.rev ?? 0, ...await boards(env, id, me, now) };
}

async function friends(env, body, now) {
  const id = await who(env, body);
  const db = env.DB;
  const me = await db.prepare('SELECT gruppe, forsok, forsokdag FROM spiller WHERE id = ?').bind(id).first();
  const move = (code) => db.prepare('UPDATE spiller SET gruppe = ? WHERE id = ?').bind(code, id).run();
  if (body.what === 'ut') { await move(null); return { ok: true, code: null }; }
  // Både å lage og å prøve koder teller, så ingen kan gå gjennom alle.
  const day = dayOf(now);
  const tries = me.forsokdag === day ? me.forsok : 0;
  if (tries >= TRIES) return { ok: false, code: me.gruppe };
  await db.prepare('UPDATE spiller SET forsok = ?, forsokdag = ? WHERE id = ?').bind(tries + 1, day, id).run();
  if (body.what === 'ny') {
    for (let i = 0; i < 6; i++) {
      const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0');
      const made = await db.prepare('INSERT INTO gruppe (kode, laget) VALUES (?, ?) ON CONFLICT (kode) DO NOTHING RETURNING kode').bind(code, now).first();
      if (made) { await move(code); return { ok: true, code }; }
    }
    return { ok: false, code: me.gruppe };
  }
  const code = String(body.what);
  if (!/^\d{6}$/.test(code)) throw new Refused(400, 'kode');
  const found = await db.prepare('SELECT (SELECT COUNT(*) FROM spiller WHERE gruppe = kode) AS folk FROM gruppe WHERE kode = ?').bind(code).first();
  if (!found || found.folk >= GROUP) return { ok: false, code: me.gruppe };
  await move(code);
  return { ok: true, code };
}

const wipe = (db, id) => db.batch([
  db.prepare('UPDATE liga SET folk = folk - 1 WHERE navn IN (SELECT liga FROM uke WHERE id = ?)').bind(id),
  db.prepare('DELETE FROM enhet WHERE spiller = ?').bind(id),
  ...['uke', 'dag', 'lagring', 'spiller'].map((t) => db.prepare(`DELETE FROM ${t} WHERE id = ?`).bind(id)),
]);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = ORIGINS.includes(origin) || (env.PROVE && origin?.startsWith('http://localhost:'));
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const answer = (what, status = 200) => new Response(JSON.stringify(what), { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    const read = request.method === 'GET' && { '/svar': answers, '/tall': numbers }[new URL(request.url).pathname];
    if (read) {
      try { return await read(env, request, Date.now(), calm); } catch (error) {
        if (error instanceof Refused) return new Response('Vent et minutt og prøv igjen.', { status: error.status, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
        console.error(error);
        return new Response('Noe gikk galt.', { status: 500 });
      }
    }
    const inner = new URL(request.url).pathname === '/melding'; // fra rommene, som ikke er en nettside
    if (request.method !== 'POST' || !(allowed || inner)) return answer({ why: 'nei' }, 403);
    try {
      const text = await request.text();
      const { pathname } = new URL(request.url);
      if (text.length > (pathname === '/lagring' ? SAVE + 1000 : BIG)) throw new Refused(413, 'for stort');
      let body;
      try { body = JSON.parse(text); } catch { throw new Refused(400, 'ikke json'); }
      if (!body || typeof body !== 'object') throw new Refused(400, 'ikke json');
      const now = Date.now() + (env.PROVE ? Number(body.later) || 0 : 0);
      switch (pathname) {
        case '/ny': await calm(env, request); return answer(await create(env, body, now));
        case '/inn': await calm(env, request); return answer(await enter(env, body, now));
        case '/meta': await calm(env, request); return answer(await meta(env, body, now));
        case '/kode': return answer(await showCode(env, body));
        case '/lagring': return answer(await store(env, body));
        case '/tale': return answer(await voice(env, body));
        case '/bevis': return answer(await pass(env, body, now));
        case '/melding': return answer(await report(env, body, now));
        case '/feil': { const status = await fault(env, body, now); return answer({ ok: status === 200 }, status); }
        case '/tell': { const status = await tell(env, text.length, body, now); return answer({ ok: status === 200 }, status); }
        case '/spill': return answer(await play(env, body, now));
        case '/gruppe': return answer(await friends(env, body, now));
        case '/ut': await who(env, body); await env.DB.prepare('DELETE FROM enhet WHERE id = ?').bind(body.id).run(); return answer({ ok: true });
        case '/slett': await wipe(env.DB, await who(env, body)); return answer({ ok: true });
        default: return answer({ why: 'finnes ikke' }, 404);
      }
    } catch (error) {
      if (error instanceof Refused) return answer({ why: error.message }, error.status);
      console.error(error);
      return answer({ why: 'feil' }, 500);
    }
  },

  // Rydder hver natt: spillere som er borte, og gamle uker og dager.
  async scheduled(_, env) {
    const now = Date.now();
    await env.DB.batch([
      env.DB.prepare('DELETE FROM uke WHERE uke < ?').bind(weekOf(now) - 4), env.DB.prepare('DELETE FROM liga WHERE uke < ?').bind(weekOf(now) - 4),
      env.DB.prepare('DELETE FROM dag WHERE dag < ?').bind(dayOf(now) - 7),
      env.DB.prepare('DELETE FROM melding WHERE tid < ?').bind(now - REPORTS),
      ...['DELETE FROM enhet WHERE spiller IN', 'DELETE FROM lagring WHERE id IN', 'DELETE FROM spiller WHERE id IN'].map((q) => env.DB.prepare(`${q} (SELECT id FROM spiller WHERE total = 0 AND sist < ?)`).bind(now - UNUSED)),
      env.DB.prepare('DELETE FROM feil WHERE dag < ?').bind(dayOf(now) - FAULTS),
      env.DB.prepare('DELETE FROM telling WHERE dag < ?').bind(dayOf(now) - COUNTS),
      ...['DELETE FROM enhet WHERE spiller IN', 'DELETE FROM lagring WHERE id IN'].map((q) => env.DB.prepare(`${q} (SELECT id FROM spiller WHERE sist < ?)`).bind(now - FORGET)),
      env.DB.prepare('DELETE FROM spiller WHERE sist < ?').bind(now - FORGET),
      env.DB.prepare('DELETE FROM gruppe WHERE laget < ? AND kode NOT IN (SELECT gruppe FROM spiller WHERE gruppe IS NOT NULL)').bind(now - 7 * 864e5),
    ]);
  },
};
