// Den åpne lobbyen: hvem som slipper inn, hvilket rom de kommer i, og hvem som er stengt ute. Se LESMEG.md.
// Brillene har et tilfeldig nummer vi har signert, og ikke noe annet. Nummeret lagres bare hos spilleren.
import { DurableObject } from 'cloudflare:workers';
import { nameOf } from '../../verden/satser.js';
import { same, sign } from '../bevis.js';
import { LASTS, WAITING, memory } from './forelder.js';
import { LEFT, PER, dayShare, weightOf } from './tak.js';

export const SHUT = ['GB'];         // land den åpne lobbyen er stengt i
const TEAM = 4;                     // på det meste i et lag
const SEATS = { lobby: 24, jungel: 24, sandbox: 8, duell: 8, ting: 8, monsteret: 6, kokos: 4, gladiator: 4, overlev: 4, uendelig: 4, bossjakt: 4 }; // så mange på hvert åpent sted, som placesIn i verden/rom.js. Lobbyen og jungelen er møteplasser, og modusene er mindre
export const seatsOf = (env, place) => (env.PROVE && Number(env.PLASSER)) || (SEATS[place] ?? TEAM);
const DAY = 864e5;
const REPORTERS = 3;                // så mange ulike spillere må melde fra på ett døgn før en er stengt ute i et døgn
const GROWN = 10 * 60e3;            // et nummer må være så gammelt før meldinger fra det teller, så ingen lager tre nye for å stenge ut en annen
const [HOLD, TICKET] = [30e3, 10 * 60e3]; // så lenge holdes plassene til resten av laget, og så lenge finner de hverandre
// Et rom kan flytte en bråkmaker til et annet rom. Det er ingen straff, og den kan ikke bli tatt bort av en vennegjeng: et lag har én stemme til sammen.
const VOTES = 2;                    // så mange som ikke er på samme lag, må være enige
const STANDS = 3 * 60e3;            // så lenge gjelder en stemme
const [CASTS, WITHIN] = [3, 10 * 60e3]; // så mange ulike kan én stemme mot på ti minutter
const EACH_NET = 4;                 // så mange fra samme nett på de åpne stedene, som et helt lag. Ellers kan én med mange faner fylle dem og stenge alle andre ute
const TELLS = 10;                   // meldinger om andre fra samme nett på ett døgn
const SETTLED = 20e3;               // så lenge må dere ha vært i samme rom først
// all er de som er i rommet. Svarer null når stemmen ikke gjelder, og ellers { votes, cast }: hvor mange som er enige, og stemmene til den som stemte.
export function vote(mine, them, all, now, settled = SETTLED) {
  if ((mine.team && mine.team === them.team) || now - mine.born < GROWN || now - Math.max(mine.since, them.since) < settled) return null;
  const cast = Object.fromEntries(Object.entries(mine.cast ?? {}).filter(([, at]) => now - at < WITHIN));
  if (!(them.who in cast) && Object.keys(cast).length >= CASTS) return null;
  cast[them.who] = now;
  const agree = [mine, ...all].filter((p) => p.who !== them.who && (!them.team || p.team !== them.team) && now - ((p.who === mine.who ? cast : p.cast)?.[them.who] ?? -Infinity) < STANDS);
  // Et lag har én stemme, og det har de som sitter på det samme nettet også.
  const votes = Math.min(...[(p) => p.team ?? p.who, (p) => p.net ?? p.who].map((of) => new Set(agree.map(of)).size));
  return { votes, enough: votes >= VOTES, cast };
}
const LADDER = [DAY, 7 * DAY, Infinity]; // så lenge er man ute den første, andre og tredje gangen
const FORGIVEN = 365 * DAY;         // så lenge huskes det at noen har vært ute
const KEPT = 30 * DAY;              // og så lenge ligger lyden fra den som ble meldt
// Rom koster mest, også når få er i dem. 4600 timer med åtte i rommet i måneden er rundt 500 kroner (regnet 29.12.2026, se LESMEG.md).
// Hver spiller til koster litt mer, så et fullt rom teller mer og et nesten tomt mindre: med åtte teller en time som én, og med 24 som 1,73.
// Nærmer vi oss, blir det færre rom, og de siste må vente litt. Praten går som før.
const HOURS = 4600;
const ROOMS = [[0.8, 400], [1, 12], [Infinity, 3]]; // hvor mye av timene som er brukt, og så mange rom kan det da være på likt
export const ROUNDS = ['gladiator', 'duell', 'overlev', 'kokos', 'ting', 'monsteret', 'uendelig', 'bossjakt']; // modusene man kan spille med noen man ikke kjenner
export const PLACES = ['lobby', 'sandbox', 'jungel', ...ROUNDS]; // de åpne stedene. Et rom er på ett av dem hele tiden
const AWAY_FOR = 90e3;              // går du fra lobbyen til en modus, eller ryker nettet, har du plassen din så lenge
const CHECK = 5 * 60e3;             // har vi ikke hørt fra et rom på så lenge, spør vi det før noen nye slipper inn
const STALE = 6 * 36e5;             // et rom ingen har kommet til eller gått fra på så lenge, regnes som borte

// Er lobbyen åpen for denne? AAPEN er en hemmelighet på tjenesten: borte er stengt for alle, 'alle' er åpent, og ellers er det ordet de som prøver den, må ha.
export const isOpen = (env, word) => env.AAPEN === 'alle' || Boolean(env.AAPEN && word && same(word, env.AAPEN));

// Leser nummeret til brillene, eller lager et nytt. Svarer { text, who, name, born }. who er merket de andre spillerne og meldingene bruker.
export async function numberOf(secret, text, now = Date.now()) {
  const [, id, born, seal] = String(text ?? '').match(/^([0-9a-f]{32})\.(\d{13})\.([0-9a-f]{64})$/) ?? [];
  const known = id && same(seal, await sign(secret, `nummer ${id}.${born}`));
  const mine = known ? { id, born } : { id: crypto.randomUUID().replaceAll('-', ''), born: String(now) };
  const mark = await sign(secret, `merke ${mine.id}`);
  return { text: known ? text : `${mine.id}.${mine.born}.${await sign(secret, `nummer ${mine.id}.${mine.born}`)}`, who: `n${mark.slice(0, 23)}`, name: nameOf(parseInt(mark.slice(24, 36), 16)), born: Number(mine.born) };
}

// Pratingen med fremmede har sin egen bryter, TALE_APEN: 'alle' er på, og alt annet er av.
export const talkOpen = (env) => env.TALE_APEN === 'alle';
// Pratingen i rom med kode har også sin egen, TALE_VENNER. Er den av, kan de som har ordet til de åpne stedene, fortsatt prate med vennene sine.
export const friendsOpen = (env, word) => Boolean(env.BEVIS) && (env.TALE_VENNER === 'alle' || (talkOpen(env) && isOpen(env, word)));

const MINUTE = 60e3;
// Det siste minuttet av praten til én spiller, i minnet. Det forsvinner av seg selv, og lagres bare når spilleren blir meldt.
export class Minute {
  constructor() { this.list = []; }

  add(data, now = Date.now()) {
    this.list.push([now, new Uint8Array(data)]);
    this.trim(now);
  }

  trim(now) { while (this.list.length && now - this.list[0][0] > MINUTE) this.list.shift(); }

  // Alle pakkene etter hverandre: når den kom, i millisekunder fra den første (4 byte), hvor lang den er (2 byte), og lyden.
  packed(now = Date.now()) {
    this.trim(now);
    if (!this.list.length) return null;
    const out = new Uint8Array(this.list.reduce((sum, [, d]) => sum + 6 + d.length, 0));
    const view = new DataView(out.buffer);
    let i = 0;
    for (const [at, d] of this.list) {
      view.setUint32(i, at - this.list[0][0]);
      view.setUint16(i + 4, d.length);
      out.set(d, i + 6);
      i += 6 + d.length;
    }
    return out;
  }
}

const LIST = { h: 7, l: 9, r: 9 };
// Det spilleren holder: 11 tall for hver ting. Slag, hvor den sitter, en ekstra verdi, størrelse, plass (3) og retning (4). Ingen kan fylle rommet med noe enormt.
const [THING, THINGS, BIG, AWAY] = [11, 4, 4, 3];
function cleanHeld(list) {
  if (!Array.isArray(list) || !list.length || list.length % THING || list.length > THING * THINGS || !list.every(Number.isFinite)) return null;
  for (let i = 0; i < list.length; i += THING) if (![0, 1, 2].includes(list[i + 1]) || Math.abs(list[i + 3]) > BIG || list.slice(i + 4, i + 7).some((v) => Math.abs(v) > AWAY)) return null;
  return list;
}

// Plasseringen til en spiller, bygget på nytt, så ingenting annet enn tall slipper gjennom til fremmede.
export function cleanPose(m) {
  const out = { t: 'p' };
  for (const [key, n] of Object.entries(LIST)) if (Array.isArray(m[key]) && m[key].length === n && m[key].every(Number.isFinite)) out[key] = m[key];
  for (const key of ['n', 'g', 's', 'v']) if (Number.isFinite(m[key])) out[key] = m[key];
  if (typeof m.k === 'string' && /^[\w:.-]{1,40}$/.test(m.k)) out.k = m.k;
  const held = cleanHeld(m.b);
  if (held) out.b = held;
  return out.h ? out : null;
}

// Det en modus sier til fremmede: tall, ja og nei, og korte ord uten mellomrom, for eksempel navnet på en bot. Setninger slipper ikke gjennom.
const [DEEP, WIDEST] = [7, 200];
export function cleanNews(d, deep = 0) {
  if (d === null || typeof d === 'boolean' || Number.isFinite(d)) return d;
  if (typeof d === 'string') return /^[\p{L}\d:._?-]{0,20}$/u.test(d) ? d : null;
  if (typeof d !== 'object' || deep > DEEP) return null;
  if (Array.isArray(d)) return d.slice(0, WIDEST).map((v) => cleanNews(v, deep + 1));
  return Object.fromEntries(Object.entries(d).filter(([k]) => /^[\w-]{1,12}$/.test(k) && k !== '__proto__').slice(0, 60).map(([k, v]) => [k, cleanNews(v, deep + 1)]));
}

// Fordeleren er én for alle. Den vet hvor mange det er i hvert rom, og merkene til brillene som er inne nå, men ikke hvem noen er.
export class Fordeler extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = {};  // koden til rommet: { n, at, place }
    this.friends = {}; // rommene med kode: { n, at }. De telles, men stoppes aldri herfra. Vi har et merke for rommet, og ikke koden
    this.inside = {}; // merket til de som er inne på et åpent sted: { code, at, gone }. MANGE er hvor mange det kan være til sammen
    this.day = null;  // { day, rooms, players, asks }: timer og forespørsler i dag, til gratisutgaven
    this.teams = {};  // laget: { code, left, at }
    this.moved = {};  // den som ble flyttet: { code, at }. Den kommer ikke tilbake til det samme rommet med en gang
    this.used = null; // { month, hours, at }
    ctx.blockConcurrencyWhile(async () => Object.assign(this, await ctx.storage.get('stand')));
  }

  save() { return this.ctx.storage.put('stand', { rooms: this.rooms, friends: this.friends, teams: this.teams, moved: this.moved, inside: this.inside, used: this.used, day: this.day }); }

  // Rommet med flest folk der det er plass til hele laget. Med own er rommet bare for laget, og ingen andre settes inn der.
  // Svarer { code }, { out } når spilleren er stengt ute, eller { wait } når det ikke er flere rom.
  async place({ who, team = null, size = 1, not = null, place = PLACES[0], own = false, net = null }, now = Date.now()) {
    if ((await this.ctx.storage.get(`dom:${who}`))?.until > now) return { out: true };
    this.tick(now, 2); // hit, og inn i rommet
    await this.look(now);
    for (const [name, p] of Object.entries(this.inside)) if (now - (p.gone ?? p.at) > (p.gone ? AWAY_FOR : STALE)) delete this.inside[name];
    for (const list of [this.rooms, this.friends]) for (const [code, r] of Object.entries(list)) if (now - r.at > STALE) delete list[code];
    if (this.env.PLAN === 'gratis' && dayShare(this.day) + (this.env.PROVE ? Number(this.env.BRUKT ?? 0) : 0) >= LEFT) return { wait: true };
    for (const [name, t] of Object.entries(this.teams)) if (now - t.at > TICKET) delete this.teams[name];
    for (const [name, m] of Object.entries(this.moved)) if (now - m.at > TICKET) delete this.moved[name];
    const shun = (code) => code === not || code === this.moved[who]?.code;
    const held = (code) => Object.entries(this.teams).reduce((sum, [name, t]) => sum + (name !== team && t.code === code && now - t.at < HOLD ? t.left : 0), 0);
    const room = (code) => seatsOf(this.env, place) - (this.rooms[code]?.n ?? 0) - held(code);
    const mine = this.teams[team]?.place === place && Boolean(this.teams[team].own) === own ? this.teams[team] : null;
    // Fra samme nett: de som er inne, og plassene som holdes til laget til noen der.
    const near = net === null ? 0 : Object.entries(this.inside).filter(([name, p]) => name !== who && p.net === net && !p.gone && this.rooms[p.code]).length
      + Object.entries(this.teams).reduce((sum, [name, t]) => sum + (name !== team && t.net === net && now - t.at < HOLD ? t.left : 0), 0);
    if (near >= EACH_NET) { await this.save(); return { wait: true }; }
    let code = mine && !shun(mine.code) && room(mine.code) > 0 ? mine.code : null;
    // Er det fullt til sammen, må nye vente. Den som var inne nettopp, og resten av et lag, slipper alltid inn, så ingen blir skilt fra laget sitt.
    if (!mine?.left && !this.inside[who] && this.crowd(now) >= (Number(this.env.MANGE) || Infinity)) { await this.save(); return { wait: true }; }
    const need = Math.min(TEAM, Math.max(1, mine ? mine.left : size));
    if (!own) code ??= Object.keys(this.rooms).filter((c) => !shun(c) && !this.rooms[c].own && (this.rooms[c].place ?? PLACES[0]) === place && room(c) >= need).sort((a, b) => this.rooms[b].n - this.rooms[a].n)[0];
    if (!code && Object.keys(this.rooms).length >= this.most) return { wait: true };
    code ??= crypto.randomUUID().slice(0, 13);
    this.rooms[code] = { n: (this.rooms[code]?.n ?? 0) + 1, at: now, place, ...(own && { own }) };
    this.inside[who] = { code, at: now, ...(net !== null && { net }) };
    if (team) this.teams[team] = { code, place, ...(own && { own }), net: mine?.net ?? net, left: Math.max(0, (mine?.code === code ? mine.left : need) - 1), at: mine?.at ?? now };
    await this.save();
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + DAY); // merkene til dem som var inne, ryddes bort da
    return { code };
  }

  // Rom vi ikke har hørt fra på en stund, spørres hvor mange det er der. Kom en beskjed bort, blir det rettet her, så ingen står utenfor for noen som ikke finnes.
  async look(now) {
    const { env } = this;
    const after = env.PROVE && env.SJEKK ? Number(env.SJEKK) : CHECK;
    const from = (space) => (env.PROVE ? space : space.jurisdiction('eu'));
    const old = [[this.rooms, from(env.AAPENROM), 'idFromName'], [this.friends, from(env.ROM), 'idFromString']].flatMap(([list, space, id]) => Object.entries(list).filter(([, r]) => now - r.at > after).map(([code, r]) => ({ list, code, r, at: r.at, ask: () => space.get(space[id](code)).names() })));
    if (!old.length) return;
    this.day.asks += old.length;
    await Promise.all(old.map(async ({ list, code, r, at, ask }) => {
      try {
        const names = await ask();
        const n = names.length;
        if (list[code] !== r || r.at !== at) return; // den sa fra selv imens
        if (list === this.rooms) for (const [who, p] of Object.entries(this.inside)) if (p.code === code && p.at <= at && !p.gone && !names.includes(who)) p.gone = now;
        if (n > 0) Object.assign(r, { n, at: now }); else delete list[code];
      } catch { /* prøves igjen neste gang */ }
    }));
  }

  // Hvor mange som er på de åpne stedene, med dem som er på vei inn med laget sitt.
  crowd(now) { return Object.values(this.rooms).reduce((sum, r) => sum + r.n, 0) + Object.values(this.teams).reduce((sum, t) => sum + (now - t.at < HOLD ? t.left : 0), 0); }

  // Hva som er brukt i dag, til den voksne som følger med.
  use() { this.tick(Date.now()); const [rooms, friends] = [this.rooms, this.friends].map((list) => Object.values(list).reduce((sum, r) => sum + r.n, 0)); return { ...this.day, brukt: dayShare(this.day), inne: rooms, venner: friends, plass: Number(this.env.MANGE) || null }; }

  // Teller timene alle rommene har stått åpne denne måneden og i dag, etter hvor mange som er i dem.
  tick(now, asks = 1) {
    const month = new Date(now).toISOString().slice(0, 7);
    if (this.used?.month !== month) this.used = { month, hours: 0, at: now };
    const day = new Date(now).toISOString().slice(0, 10);
    if (this.day?.day !== day) this.day = { day, rooms: 0, players: 0, asks: 0 };
    this.day.asks = (this.day.asks ?? 0) + asks;
    const all = [...Object.values(this.rooms), ...Object.values(this.friends)];
    const hours = Math.max(0, now - this.used.at) / 36e5;
    this.used.hours += all.reduce((sum, r) => sum + weightOf(r.n ?? 1), 0) * hours;
    this.day.rooms += all.length * hours;
    this.day.players += all.reduce((sum, r) => sum + (r.n ?? 1), 0) * hours;
    this.used.at = now;
  }

  // Hvor mange det er i rommene med kode, til prøvene.
  tally() { return Object.values(this.friends).map((r) => r.n); }

  // Et rom med kode sier hvor mange det er der nå.
  async friendly(id, n, got = 0) {
    this.tick(Date.now(), 2 + got / PER);
    if (n > 0) this.friends[id] = { n, at: Date.now() }; else delete this.friends[id];
    await this.save();
  }

  get most() { return ROOMS.find(([part]) => this.used.hours < part * HOURS)[1]; }

  // Rommet flyttet disse. De finner et nytt, og et lag finner det samme.
  async move(code, names, now = Date.now()) {
    for (const who of names) this.moved[who] = { code, at: now };
    await this.save();
    if (!(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(now + DAY);
  }

  // Rommet sier hvor mange det er der nå.
  async count(code, n, got = 0, gone = []) {
    const now = Date.now();
    this.tick(now, 1 + got / PER);
    for (const who of gone) if (this.inside[who]?.code === code) this.inside[who].gone = now;
    if (n > 0) this.rooms[code] = { place: PLACES[0], ...this.rooms[code], n, at: Date.now() }; else delete this.rooms[code];
    await this.save();
  }

  // Noen har meldt fra. Svarer ja når den det gjelder, skal ut. Bare hvem det gjelder, hvem som sa fra og når, ligger her, og i ett døgn.
  async report({ about, from, born, net = null, since = 0 }, now = Date.now()) {
    if (now - born < GROWN || now - since < (this.env.PROVE ? 0 : SETTLED)) return false;
    const { storage } = this.ctx;
    await storage.put(`meldt:${about}:${from}`, { at: now, net: net ?? from });
    if (!(await storage.getAlarm())) await storage.setAlarm(now + DAY);
    const all = [...(await storage.list({ prefix: `meldt:${about}:` })).values()].map((m) => (typeof m === 'number' ? { at: m, net: m } : m)).filter(({ at }) => now - at < DAY);
    if (new Set(all.map((m) => m.net)).size < REPORTERS) return false;
    const n = ((await storage.get(`dom:${about}`))?.n ?? 0) + 1;
    await storage.put(`dom:${about}`, { n, at: now, until: now + LADDER[Math.min(n, LADDER.length) - 1] });
    for (const key of (await storage.list({ prefix: `meldt:${about}:` })).keys()) await storage.delete(key); // neste gang må det tre nye til
    return true;
  }

  // Kan det komme en melding til fra dette nettet i dag? Ellers kan én fylle lageret og innboksen til den voksne.
  async mayTell(net, now = Date.now()) {
    if (net === null || net === undefined) return true;
    const { storage } = this.ctx;
    const had = await storage.get(`sagt:${net}`);
    const said = had && now - had.at < DAY ? had : { at: now, n: 0 };
    if (said.n >= TELLS) return false;
    await storage.put(`sagt:${net}`, { at: said.at, n: said.n + 1 });
    if (!(await storage.getAlarm())) await storage.setAlarm(now + DAY);
    return true;
  }

  // Det siste minuttet av praten til en som ble meldt. Bare den som har hemmeligheten KONTROLL, kan hente det, se hor.mjs.
  async keep({ about, why, room, sound }, now = Date.now()) {
    const { storage } = this.ctx;
    await storage.put(`lyd:${now}:${about}`, { about, why, room, at: now, sound });
    if (!(await storage.getAlarm())) await storage.setAlarm(now + DAY);
  }

  async kept(key = null) {
    if (key) return this.ctx.storage.get(`lyd:${key}`);
    return [...await this.ctx.storage.list({ prefix: 'lyd:' })].map(([k, { about, why, room, at, sound }]) => ({ key: k.slice(4), about, why, room, at, bytes: sound.byteLength }));
  }

  // Foreldresjekken. what er navnet på det som skal gjøres, se memory i forelder.js.
  async parent(what, about) {
    const answer = await memory[what](this.ctx.storage, about);
    if (['ask', 'answer'].includes(what) && !(await this.ctx.storage.getAlarm())) await this.ctx.storage.setAlarm(Date.now() + DAY);
    return answer;
  }

  // Rydder bort det som er for gammelt.
  async alarm() {
    const { storage } = this.ctx;
    const now = Date.now();
    let more = false;
    for (const [who, m] of Object.entries(this.moved)) if (now - m.at > TICKET) delete this.moved[who]; else more = true;
    for (const [who, p] of Object.entries(this.inside)) if (now - (p.gone ?? p.at) > (p.gone ? AWAY_FOR : STALE)) delete this.inside[who]; else more = true;
    await this.save();
    for (const [prefix, over] of [['meldt:', (m) => now - (m.at ?? m) >= DAY], ['sagt:', ({ at }) => now - at >= DAY], ['dom:', ({ at, until }) => until !== Infinity && now - at > FORGIVEN], ['lyd:', ({ at }) => now - at >= KEPT], ['spurt:', ({ at }) => now - at >= WAITING], ['ja:', ({ at }) => now - at >= LASTS], ['av:', ({ at }) => now - at >= LASTS]]) {
      for (const [key, value] of await storage.list({ prefix })) if (over(value)) await storage.delete(key); else more = true;
    }
    if (more) await storage.setAlarm(now + 36e5);
  }
}
