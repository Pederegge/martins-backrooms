// Topplista for hele verden, som en Cloudflare Worker med databasen D1. Se LESMEG.md for hvordan den legges ut.
// Spillet sender hva spilleren har gjort, aldri hvor mange poeng det er. Tjenesten regner det ut selv med de samme satsene som spillet.
import { dailyOf, dayOf, isName, sum, weekOf } from '../verden/satser.js';

const ORIGINS = ['https://pederegge.github.io'];
const APES = ['blaa', 'r3', 'r4', 'anime', 'baby', 'loeve', 'natt', 'stjerne'];
const LEAGUE = 30;                    // så mange i hver liga
const STEPS = [500, 3000, 12000];     // poeng til sammen før man kommer i en liga med mer øvede
const [START, ROOM, PER_MINUTE] = [600, 2500, 40]; // poeng man kan levere første gang, det meste på én gang, og hvor fort det blir plass til flere
const GROUP = 30;                     // så mange i en vennegruppe
const TRIES = 10;                     // koder man kan prøve om dagen
const COUNTED = 1000;                 // lenger ned enn dette sies det bare 999+
const BIG = 60000;                    // det meste en pakke kan være, i tegn
const FORGET = 365 * 864e5;           // en spiller som ikke har vært innom på et år, slettes

const encoder = new TextEncoder();
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function seal(secret, id) {
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, encoder.encode(id))).slice(0, 40);
}
function same(a, b) {
  if (typeof a !== 'string' || a.length !== b.length) return false;
  let off = 0;
  for (let i = 0; i < a.length; i++) off |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return !off;
}

class Refused extends Error { constructor(status, why) { super(why); this.status = status; } }

async function who(env, body) {
  if (typeof body.id !== 'string' || !/^[0-9a-f-]{36}$/.test(body.id) || !same(body.key, await seal(env.HEMMELIG, body.id))) throw new Refused(401, 'ukjent');
  return body.id;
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
  if (!isName(body.name)) throw new Refused(400, 'navn');
  if (!Number.isInteger(body.seq) || body.seq < 1) throw new Refused(400, 'nummer');
  const ape = APES.includes(body.ape) ? body.ape : APES[0];
  const [a, b, n] = body.name;
  await db.prepare('INSERT INTO spiller (id, a, b, n, ape, rom, sist) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT (id) DO NOTHING').bind(id, a, b, n, ape, START, now).run();
  let me = await db.prepare('SELECT * FROM spiller WHERE id = ?').bind(id).first();
  // Den samme pakken to ganger teller bare den første.
  if (body.seq > me.seq) {
    const room = Math.min(ROOM, me.rom + (Math.max(0, now - me.sist) / 6e4) * PER_MINUTE);
    const points = Math.floor(Math.min(room, Math.max(0, sum(body.loot))));
    const took = await db.prepare('UPDATE spiller SET a = ?, b = ?, n = ?, ape = ?, total = total + ?, seq = ?, rom = ?, sist = ? WHERE id = ? AND seq < ? RETURNING *').bind(a, b, n, ape, points, body.seq, room - points, now, id, body.seq).first();
    if (took) {
      me = took;
      if (points) {
        const week = weekOf(now);
        const had = await db.prepare('UPDATE uke SET poeng = poeng + ? WHERE uke = ? AND id = ? RETURNING poeng').bind(points, week, id).first();
        if (!had) await db.prepare('INSERT INTO uke (uke, id, poeng, liga) VALUES (?, ?, ?, ?)').bind(week, id, points, await place(db, week, me.total - points)).run();
      }
      // Dagens runde må være fra i dag, være mulig, og stå i den samme pakken eller en tidligere.
      const { day } = body;
      if (day && day.day === dayOf(now) && Number.isFinite(day.score) && day.score > 0 && day.score <= dailyOf(day.day).top) {
        await db.prepare('INSERT INTO dag (dag, id, poeng) VALUES (?, ?, ?) ON CONFLICT (dag, id) DO UPDATE SET poeng = excluded.poeng WHERE excluded.poeng > dag.poeng').bind(day.day, id, Math.floor(day.score)).run();
      }
    } else me = await db.prepare('SELECT * FROM spiller WHERE id = ?').bind(id).first();
  }
  return boards(env, id, me, now);
}

async function friends(env, body, now) {
  const id = await who(env, body);
  const db = env.DB;
  const me = await db.prepare('SELECT gruppe, forsok, forsokdag FROM spiller WHERE id = ?').bind(id).first();
  if (!me) throw new Refused(400, 'spill først');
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
  ...['uke', 'dag', 'spiller'].map((t) => db.prepare(`DELETE FROM ${t} WHERE id = ?`).bind(id)),
]);

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = ORIGINS.includes(origin) || (env.PROVE && origin?.startsWith('http://localhost:'));
    const headers = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin', ...(allowed ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' } : {}) };
    const answer = (what, status = 200) => new Response(JSON.stringify(what), { status, headers });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
    if (request.method !== 'POST' || !allowed) return answer({ why: 'nei' }, 403);
    try {
      const text = await request.text();
      if (text.length > BIG) throw new Refused(413, 'for stort');
      let body;
      try { body = JSON.parse(text); } catch { throw new Refused(400, 'ikke json'); }
      if (!body || typeof body !== 'object') throw new Refused(400, 'ikke json');
      const now = Date.now() + (env.PROVE ? Number(body.later) || 0 : 0);
      switch (new URL(request.url).pathname) {
        case '/ny': { const id = crypto.randomUUID(); return answer({ id, key: await seal(env.HEMMELIG, id) }); }
        case '/spill': return answer(await play(env, body, now));
        case '/gruppe': return answer(await friends(env, body, now));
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
      env.DB.prepare('DELETE FROM spiller WHERE sist < ?').bind(now - FORGET),
      env.DB.prepare('DELETE FROM gruppe WHERE laget < ? AND kode NOT IN (SELECT gruppe FROM spiller WHERE gruppe IS NOT NULL)').bind(now - 7 * 864e5),
    ]);
  },
};
