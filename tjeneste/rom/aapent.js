// Den åpne lobbyen: hvem som slipper inn, hvilket rom de kommer i, og hvem som er stengt ute. Se LESMEG.md.
// Brillene har et tilfeldig nummer vi har signert, og ikke noe annet. Nummeret lagres bare hos spilleren.
import { DurableObject } from 'cloudflare:workers';
import { nameOf } from '../../verden/satser.js';
import { same, sign } from '../bevis.js';

export const SHUT = ['GB'];         // land den åpne lobbyen er stengt i
const SEATS = 4;                    // den samme som i rom.js
const DAY = 864e5;
const REPORTERS = 3;                // så mange ulike spillere må melde fra på ett døgn før en er stengt ute i et døgn
const GROWN = 10 * 60e3;            // et nummer må være så gammelt før meldinger fra det teller, så ingen lager tre nye for å stenge ut en annen
const [HOLD, TICKET] = [30e3, 10 * 60e3]; // så lenge holdes plassene til resten av laget, og så lenge finner de hverandre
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

const LIST = { h: 7, l: 9, r: 9 };
// Plasseringen til en spiller, bygget på nytt, så ingenting annet enn tall slipper gjennom til fremmede.
export function cleanPose(m) {
  const out = { t: 'p' };
  for (const [key, n] of Object.entries(LIST)) if (Array.isArray(m[key]) && m[key].length === n && m[key].every(Number.isFinite)) out[key] = m[key];
  for (const key of ['n', 'g', 's', 'v']) if (Number.isFinite(m[key])) out[key] = m[key];
  if (typeof m.k === 'string' && /^[\w:.-]{1,40}$/.test(m.k)) out.k = m.k;
  return out.h ? out : null;
}

// Fordeleren er én for alle. Den vet hvor mange det er i hvert rom, og ikke hvem.
export class Fordeler extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.rooms = {};  // koden til rommet: { n, at }
    this.teams = {};  // laget: { code, left, at }
    ctx.blockConcurrencyWhile(async () => Object.assign(this, await ctx.storage.get('stand')));
  }

  save() { return this.ctx.storage.put('stand', { rooms: this.rooms, teams: this.teams }); }

  // Rommet med flest folk der det er plass til hele laget. Svarer med koden, eller null når spilleren er stengt ute.
  async place({ who, team = null, size = 1, not = null }, now = Date.now()) {
    const until = await this.ctx.storage.get(`stengt:${who}`);
    if (until > now) return null;
    for (const [code, r] of Object.entries(this.rooms)) if (now - r.at > STALE) delete this.rooms[code];
    for (const [name, t] of Object.entries(this.teams)) if (now - t.at > TICKET) delete this.teams[name];
    const held = (code) => Object.entries(this.teams).reduce((sum, [name, t]) => sum + (name !== team && t.code === code && now - t.at < HOLD ? t.left : 0), 0);
    const room = (code) => SEATS - (this.rooms[code]?.n ?? 0) - held(code);
    const mine = team && this.teams[team];
    let code = mine && mine.code !== not && room(mine.code) > 0 ? mine.code : null;
    const need = Math.min(SEATS, Math.max(1, mine ? mine.left : size));
    code ??= Object.keys(this.rooms).filter((c) => c !== not && room(c) >= need).sort((a, b) => this.rooms[b].n - this.rooms[a].n)[0] ?? crypto.randomUUID().slice(0, 13);
    this.rooms[code] = { n: (this.rooms[code]?.n ?? 0) + 1, at: now };
    if (team) this.teams[team] = { code, left: Math.max(0, (mine?.code === code ? mine.left : need) - 1), at: mine?.at ?? now };
    await this.save();
    return code;
  }

  // Rommet sier hvor mange det er der nå.
  async count(code, n) {
    if (n > 0) this.rooms[code] = { n, at: Date.now() }; else delete this.rooms[code];
    await this.save();
  }

  // Noen har meldt fra. Svarer ja når den det gjelder, skal ut. Bare hvem det gjelder, hvem som sa fra og når, ligger her, og i ett døgn.
  async report({ about, from, born }, now = Date.now()) {
    if (now - born < GROWN) return false;
    const { storage } = this.ctx;
    await storage.put(`meldt:${about}:${from}`, now);
    if (!(await storage.getAlarm())) await storage.setAlarm(now + DAY);
    const all = [...(await storage.list({ prefix: `meldt:${about}:` })).values()].filter((at) => now - at < DAY);
    if (all.length < REPORTERS) return false;
    await storage.put(`stengt:${about}`, now + DAY);
    return true;
  }

  // Rydder bort det som er eldre enn et døgn.
  async alarm() {
    const { storage } = this.ctx;
    const now = Date.now();
    let more = false;
    for (const [prefix, over] of [['meldt:', (at) => now - at >= DAY], ['stengt:', (until) => until <= now]]) {
      for (const [key, value] of await storage.list({ prefix })) if (over(value)) await storage.delete(key); else more = true;
    }
    if (more) await storage.setAlarm(now + 36e5);
  }
}
