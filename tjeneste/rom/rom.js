// Rommene der venner spiller sammen. En Cloudflare Worker, og ett Durable Object for hvert rom. Se LESMEG.md.
// Alle kobler seg hit og aldri til hverandre, så ingen får se IP-adressen til de andre. Ingenting lagres: når den siste går, er rommet borte.
// Den som har vært der lengst, er sjef. Hos sjefen kjører botene og reglene i en modus. Går sjefen, tar den neste over.
import { DurableObject } from 'cloudflare:workers';
import { readPass, same, sign } from '../bevis.js';
import { Minute, PLACES, ROUNDS, SHUT, cleanNews, cleanPose, friendsOpen, isOpen, numberOf, seatsOf, talkOpen, vote } from './aapent.js';
import { TOLD } from './tak.js';
import { netOf } from './nett.js';
import { fromGame, fromKws, offPage, parentPage, parentsReady } from './forelder.js';

export { Fordeler } from './aapent.js';

const ORIGINS = ['https://pederegge.github.io', 'https://apeduction.com', 'https://www.apeduction.com', 'https://apeduction-prove.apeduction.workers.dev'];
const fromOurs = (env, origin) => ORIGINS.includes(origin) || Boolean(env.PROVE && origin?.startsWith('http://localhost:'));
const SEATS = 4;               // så mange i hvert rom
const PROTO = 1;               // økes når meldingene endres, så gamle og nye utgaver ikke havner i samme rom
const LONGEST = 4000;                 // tegn i en melding
const [EACH_SECOND, BURST] = [40, 120]; // meldinger fra én spiller
// Tale: små pakker med lyd som sendes rett videre og aldri lagres. Bare de som har konto, og der en voksen har sagt ja til tale, sender og får lyd.
// TALE i wrangler.toml avgjør hvem det er åpent for: tom er av for alle, 'alle' er på, og ellers er det en liste med spillere.
const SOUND = 900;                    // byte i en pakke
const [SOUNDS, SOUND_BURST] = [25, 60]; // pakker i sekundet fra én spiller
const FLOOD = 500;                    // så mange for mye før vi regner med at det ikke er spillet som sender
const [BLOCKS, KEY] = [30, 12];       // så mange kan én ha blokkert, og så mye av who er merket til den som er blokkert
const GROUNDS = ['stygge ord', 'mobbing', 'spurte om private ting', 'voksenprat', 'noe annet'];
const REASONS = GROUNDS.length;       // så mange grunner å velge mellom når man melder fra, se verden/romtavle.js
const GRAVE = [2, 3];                 // spurte om private ting, og voksenprat. De får sin egen e-post, så de ikke venter bak en mindre alvorlig
const QUIET = 600e3;                  // så lenge mellom hver e-post fra samme rom
const MAKES = 8;                      // koder vi prøver før vi gir opp å finne en ledig
// Hvorfor forbindelsen ble lukket. Spillet leser tallene, se WHY i verden/rom.js.
const NO = { full: 4001, none: 4002, locked: 4003, kicked: 4004, many: 4005, old: 4006, rude: 4007, enemy: 4008, shut: 4009, pause: 4010, wait: 4011, moved: 4012 };
const STILL = 60e3;                   // så ofte sjekker vi at forelderen ikke har tatt jaet tilbake mens barnet prater
const [REACH, CLOSER, CROWD] = [14, 9, 8]; // meter. Lenger unna enn dette går ikke praten på et åpent sted. Er det flere enn CROWD der, når den kortere, så den ikke blir støy
// Et tall fra 1 til 999999 som er likt for alle i rommet, så de får den samme banen.
const seedOf = (code) => 1 + (parseInt(code.replaceAll('-', '').slice(0, 8), 16) % 999999);
// Det fremmede kan si til hverandre: at den bruker evnen sin, og apelyder. I Sandbox deler dere lekene, og i jungelen ser dere basen til den som kom først.
const HEARS = { lobby: ['evne', 'rop'], sandbox: ['evne', 'rop', 'sandbox'], jungel: ['evne', 'rop', 'eier', 'eier?', 'bygg', 'bygg?', 'endre', 'merke', 'gong', 'hogd', 'sisten'] };
// I en modus går bare meldingene til den modusen, og skuddene.
const TALKS = { gladiator: 'kamp', uendelig: 'kamp', bossjakt: 'kamp', overlev: 'borg', monsteret: 'monster' };
for (const mode of ROUNDS) HEARS[mode] = ['evne', 'rop', 'syn', TALKS[mode] ?? mode];
const MATES = 4;                      // så mange på et lag
const TEAM = /^[a-z0-9]{12}$/;        // merket til et lag som går inn i den åpne lobbyen sammen

// Vennene fra et rom med kode kan høre hverandre på de åpne stedene også. Rommet gir dem et bevis på at de var der, så ingen kan gjette seg til en kode og bli regnet som venn.
const CREW = 12 * 36e5;               // så lenge gjelder beviset
const crewPass = async (env, code) => { const until = Date.now() + CREW; return `${until}.${await sign(env.BEVIS, `flokk ${code}.${until}`)}`; };
async function crewOk(env, code, text) {
  const [, until, seal] = String(text ?? '').match(/^(\d{13})\.([0-9a-f]{64})$/) ?? [];
  return Boolean(until) && Number(until) > Date.now() && same(seal, await sign(env.BEVIS, `flokk ${code}.${until}`));
}

const keyOf = (p) => p.who?.slice(0, KEY);
// Har en av de to blokkert den andre?
const apart = (a, b) => Boolean((a.who && b.blocked?.includes(keyOf(a))) || (b.who && a.blocked?.includes(keyOf(b))));

// Nettleseren får ikke vite hvorfor en forbindelse nektes, så den slippes inn og lukkes med en grunn.
function refuse(code) {
  const [theirs, ours] = Object.values(new WebSocketPair());
  ours.accept();
  ours.close(code, '');
  return new Response(null, { status: 101, webSocket: theirs });
}

const roomOf = (env, code) => { const id = env.PROVE ? env.ROM : env.ROM.jurisdiction('eu'); return id.get(id.idFromName(code)); }; // rommet ligger i EU
const hall = (env) => { const id = env.PROVE ? env.FORDELER : env.FORDELER.jurisdiction('eu'); return id.get(id.idFromName('alle')); };
const openOf = (env, code) => { const id = env.PROVE ? env.AAPENROM : env.AAPENROM.jurisdiction('eu'); return id.get(id.idFromName(code)); };
const newCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

// Inn i den åpne lobbyen. Fordeleren velger rommet. Har det blitt fullt imens, velger den et annet.
// Basen i jungelen er det bare den som kom først, og laget til den, som kan si noe om.
const BASE = ['eier', 'bygg', 'merke', 'endre'];
async function enterOpen(request, env, asked) {
  const land = request.cf?.country;
  if (!env.BEVIS || !isOpen(env, asked.get('ord')) || SHUT.includes(env.PROVE ? asked.get('land') : land)) return refuse(NO.shut);
  const { text, who, name, born } = await numberOf(env.BEVIS, asked.get('nr'));
  if (String(env.STENGT ?? '').split(/[ ,]+/).includes(who)) return refuse(NO.pause);
  const team = TEAM.test(asked.get('lag') ?? '') ? asked.get('lag') : null;
  const place = PLACES.includes(asked.get('sted')) ? asked.get('sted') : PLACES[0];
  const own = Boolean(team) && ROUNDS.includes(place) && asked.get('bare') === '1'; // bare laget
  // Om spilleren er gammel nok, vet bare spillet. Er tale 'f', er den yngre, og da må tjenesten selv ha et ja fra en forelder.
  const child = asked.get('tale') === 'f';
  const yes = child && await parentSaid(env, who);
  const meets = talkOpen(env) && (yes || asked.get('tale') === '1'); // tale med fremmede
  // Vennene fra rommet med kode hører hverandre her også når talen med fremmede er av. flokk er koden dere kom fra, og vennetale er som tale, men gjelder bare dem.
  const flock = /^\d{6}$/.test(asked.get('flokk') ?? '') && await crewOk(env, asked.get('flokk'), asked.get('flokkbevis')) ? asked.get('flokk') : null;
  const net = await netOf(env, request);
  const how = flock && friendsOpen(env, asked.get('ord')) ? asked.get('vennetale') : null;
  const mates = how === '1' || (how === 'f' && await parentSaid(env, who, FRIENDS));
  const no = !mates && ((child && !yes) || how === 'f');
  const blocked = (asked.get('sperret') ?? '').split('.').filter((k) => k.length === KEY).slice(-BLOCKS);
  let not = null;
  for (let i = 0; i < 3; i++) {
    const { code, out, wait } = await hall(env).place({ who, team, size: Number(asked.get('n')) || 1, not, place, own, net });
    if (out) return refuse(NO.pause);
    if (wait) return refuse(NO.wait);
    const answer = await openOf(env, code).fetch(`https://rom/${code}/apen`, { headers: { Upgrade: 'websocket', 'x-spiller': JSON.stringify({ text, who, name, born, net, team, talk: meets || mates, meets, mates, flock, child: child || how === 'f', no, place, blocked }) } });
    if (answer.status === 101) return answer;
    not = code;
  }
  return refuse(NO.full);
}

// Et ja kan gjelde alle, eller bare venner i rom med kode.
const EVERYONE = ['ja'];
const FRIENDS = ['ja', 'venner'];
const parentSaid = async (env, who, enough = EVERYONE) => enough.includes(await hall(env).parent('state', { who }));

// Foreldresjekken: /forelder/spor, /stand og /av fra spillet, /svar fra Kids Web Services, og sidene /ja og /av som forelderen åpner.
async function parents(request, env, what, origin) {
  const ask = (name, about) => hall(env).parent(name, about);
  if (what === 'svar') return fromKws(request, env, ask);
  if (what === 'ja') return parentPage(request, env, ask);
  if (what === 'av' && !fromOurs(env, origin)) return offPage(request, ask);
  if (request.method !== 'POST' || !fromOurs(env, origin)) return new Response('nei', { status: 403 });
  const answer = (o) => Response.json(o, { headers: { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Cache-Control': 'no-store' } });
  const { success } = await env.FORSOK.limit({ key: `f${request.headers.get('CF-Connecting-IP') ?? 'ukjent'}` });
  if (!success) return answer({ feil: 'mange' });
  let asked;
  try { asked = JSON.parse((await request.text()).slice(0, LONGEST)); } catch { return answer({ feil: 'adresse' }); }
  const land = env.PROVE ? asked?.land ?? 'NO' : request.cf?.country;
  const { text, who } = await numberOf(env.BEVIS ?? '', asked?.nr);
  // Å ta jaet tilbake skal alltid gå.
  const everyone = talkOpen(env) && isOpen(env, asked?.ord);
  if (what !== 'av' && (!land || !parentsReady(env) || !friendsOpen(env, asked?.ord) || SHUT.includes(land))) return answer({ stand: 'stengt' });
  return answer({ nr: text, ...await fromGame(env, ask, what, { who, email: asked?.epost, land, everyone, net: await netOf(env, request) }) });
}

// Talen i et rom med venner. Den har de samme reglene for alder som talen med fremmede, og krever ingen konto. Uten den er spilleren med som før.
// Da følger også merket og navnet til brillene med, så de andre kan dempe, blokkere og melde fra. tale er '1' for dem over 13, og 'f' når tjenesten selv må ha et ja fra en forelder.
async function voiceOf(env, { tale: how, ord, nr }) {
  if (!['1', 'f'].includes(how) || !friendsOpen(env, ord)) return null;
  const { text, who, name } = await numberOf(env.BEVIS, nr);
  if (String(env.STENGT ?? '').split(/[ ,]+/).includes(who)) return null;
  const child = how === 'f';
  const talk = !child || await parentSaid(env, who, FRIENDS);
  return { text, who, name, mark: who, child, talk, no: !talk };
}

// Lyden fra dem som er meldt, til den voksne som følger med.
async function listen(request, env, key) {
  if (!env.KONTROLL || !same(request.headers.get('x-kontroll'), env.KONTROLL)) return new Response('nei', { status: 403 });
  if (key === 'bruk') return Response.json(await hall(env).use());
  if (!key) return Response.json(await hall(env).kept());
  const found = await hall(env).kept(key);
  return found ? new Response(found.sound) : new Response('finnes ikke', { status: 404 });
}

export default {
  async fetch(request, env) {
    const [, heard, key] = new URL(request.url).pathname.match(/^\/(opptak)(?:\/([\w:]+))?$/) ?? [];
    if (heard) return listen(request, env, key);
    const origin = request.headers.get('Origin');
    const [, what] = new URL(request.url).pathname.match(/^\/forelder\/(spor|stand|av|svar|ja)$/) ?? [];
    if (what) return parents(request, env, what, origin);
    if (!fromOurs(env, origin)) return new Response('nei', { status: 403 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('nei', { status: 426 });
    const url = new URL(request.url);
    if (Number(url.searchParams.get('v')) !== PROTO) return refuse(NO.old);
    const { success } = await env.FORSOK.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'ukjent' });
    if (!success) return refuse(NO.many);
    if (url.pathname === '/rom/apen') return enterOpen(request, env, url.searchParams);
    const shut = SHUT.includes(env.PROVE ? url.searchParams.get('land') : request.cf?.country); // her er talen av
    const voice = shut ? { shut } : await voiceOf(env, Object.fromEntries(url.searchParams));
    const net = await netOf(env, request);
    const knock = (code, how) => roomOf(env, code).fetch(`https://rom/${code}/${how}`, { headers: { Upgrade: 'websocket', ...(net && { 'x-nett': net }), ...(voice && { 'x-tale': JSON.stringify(voice) }) } });
    const [, code] = url.pathname.match(/^\/rom\/(\d{6})$/) ?? [];
    // Mistet du nettet, kommer du tilbake til det samme rommet, også om du var alene i det.
    if (code) return knock(code, url.searchParams.has('igjen') ? 'igjen' : 'inn');
    if (url.pathname !== '/rom/ny') return new Response('finnes ikke', { status: 404 });
    for (let i = 0; i < MAKES; i++) {
      const answer = await knock(newCode(), 'ny');
      if (answer.status === 101) return answer;
    }
    return refuse(NO.full);
  },
};

export class Rom extends DurableObject {
  enough() { return FRIENDS; } // hvilke ja fra en forelder som gjelder her

  constructor(ctx, env) {
    super(ctx, env);
    this.pace = new WeakMap();
    this.voices = new WeakMap();
    this.asked = new WeakMap(); // når vi sist sjekket jaet fra forelderen
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // vekker ikke rommet
  }

  // Fordeleren teller timene til taket på kostnaden. Den får et merke for rommet, og ikke koden. Svarer den ikke, går rommet som før.
  count(gone = null) {
    if (gone) this.parting.push(gone);
    this.changed = true;
    return this.telling ??= this.inTurn();
  }

  // Ett kall om gangen, og alltid med det siste tallet. Går flere samtidig og hvert kall går for seg, kan de komme fram i feil rekkefølge, og da tror fordeleren at noen er igjen.
  parting = [];
  telling = null;
  async inTurn() {
    for (let miss = 0; this.changed && miss < 3;) {
      this.changed = false;
      const [n, got, gone] = [this.people().length, this.read(), this.parting.splice(0)];
      try {
        if (this.env.TREG) await new Promise((ok) => { setTimeout(ok, n * Number(this.env.TREG)); }); // bare i prøvene
        await this.sayCount(n, got, gone);
        miss = 0;
      } catch {
        this.got += got; this.parting.unshift(...gone); this.changed = true;
        await new Promise((ok) => { setTimeout(ok, 300 * ++miss); });
      }
    }
    this.telling = null;
  }

  sayCount(n, got) { return hall(this.env).friendly(this.ctx.id.toString(), n, got); }

  // Fordeleren spør når den ikke har hørt noe på en stund.
  names() { return this.people().map((p) => p.who ?? null); }

  // Meldingene siden sist. De telles, for de bruker av gratisdøgnet.
  got = 0;
  read() { const n = this.got; this.got = 0; return n; }
  heard() { if (++this.got >= TOLD) this.ctx.waitUntil(this.count()); }

  // De som er her, den som har vært her lengst først. Hver har { seat, order, me, locked }.
  people(but = null) {
    return this.ctx.getWebSockets().filter((ws) => ws !== but && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, ...ws.deserializeAttachment() })).filter((p) => p.seat !== undefined && !p.gone).sort((a, b) => a.order - b.order);
  }

  async fetch(request) {
    const [, code, how] = new URL(request.url).pathname.split('/');
    const crew = this.env.BEVIS ? await crewPass(this.env, code) : null;
    const here = this.people();
    if (how === 'ny' && here.length) return new Response('opptatt', { status: 409 });
    if (how === 'inn' && !here.length) return refuse(NO.none);
    if (here.length >= SEATS) return refuse(NO.full);
    if (here[0]?.locked) return refuse(NO.locked);
    const [theirs, ours] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ours);
    const seat = [...Array(SEATS).keys()].find((i) => !here.some((p) => p.seat === i));
    const { text, no, ...voice } = JSON.parse(request.headers.get('x-tale') ?? '{}');
    ours.serializeAttachment({ seat, order: (here.at(-1)?.order ?? 0) + 1, me: null, locked: false, room: code, net: request.headers.get('x-nett'), ...voice });
    ours.send(JSON.stringify({ t: 'hei', code, ...(crew && { flokk: crew }), seat, boss: here[0]?.seat ?? seat, ...(text && { nr: text, name: voice.name, tale: voice.talk }), ...(no && { nei: true }), ...(this.env.EIER && { sikker: true }), who: here.map((p) => ({ seat: p.seat, me: p.me, name: p.name, talk: p.talk, eier: p.owner })) }));
    this.tell({ t: 'inn', seat, name: voice.name, talk: voice.talk }, ours);
    this.ctx.waitUntil(this.count());
    return new Response(null, { status: 101, webSocket: theirs });
  }

  tell(what, but = null) {
    const text = JSON.stringify(what);
    for (const { ws } of this.people(but)) this.send(ws, text);
  }

  send(ws, text) { try { ws.send(text); } catch { /* den er på vei ut */ } }

  // Er det for mye fra én, er det ikke spillet som sender.
  tooFast(ws, pace = this.pace, each = EACH_SECOND, burst = BURST) {
    const now = Date.now();
    const p = pace.get(ws) ?? { left: burst, at: now };
    p.left = Math.min(burst, p.left + ((now - p.at) / 1000) * each) - 1;
    p.at = now;
    pace.set(ws, p);
    return p.left < 0;
  }

  // Henger spillet, kan mye lyd komme på én gang. Det som er for mye, blir borte, og bare den som fortsetter lenge, må ut.
  tooLoud(ws, data) {
    const fast = this.tooFast(ws, this.voices, SOUNDS, SOUND_BURST);
    if (data.byteLength > SOUND || this.voices.get(ws).left < -FLOOD) { this.out(ws, NO.rude); return true; }
    return fast;
  }

  // Lyden fra en som snakker. Foran legges plassen den kom fra. Den går bare til dem som også har tale, og som ikke har dempet den som snakker.
  sound(ws, mine, data) {
    if (this.tooLoud(ws, data) || !mine.talk) return;
    this.check(ws, mine);
    const out = new Uint8Array(data.byteLength + 1);
    out[0] = mine.seat;
    out.set(new Uint8Array(data), 1);
    for (const p of this.people(ws)) if (p.talk && !p.muted?.includes(mine.who) && !apart(p, mine)) this.send(p.ws, out);
  }

  // Sjekker av og til at forelderen til en som prater, fortsatt sier ja.
  check(ws, mine) { if (mine.child && !(Date.now() - this.asked.get(ws) < STILL)) this.ctx.waitUntil(this.still(ws)); }

  // Har forelderen tatt jaet tilbake, er praten slutt.
  async still(ws) {
    this.asked.set(ws, Date.now());
    const { mark, who } = ws.deserializeAttachment();
    if (await parentSaid(this.env, mark ?? who, this.enough(ws.deserializeAttachment()))) return;
    const mine = { ...ws.deserializeAttachment(), talk: false, meets: false, mates: false };
    ws.serializeAttachment(mine);
    this.hush(ws, mine);
    this.send(ws, JSON.stringify({ t: 'taus' }));
  }

  // Slår talen på eller av mens man er i rommet. Den som har vist en konto, beholder navnet derfra.
  async speak(ws, m) {
    const voice = ws.deserializeAttachment().shut ? null : await voiceOf(this.env, m);
    const mine = ws.deserializeAttachment();
    if (mine.gone) return;
    const { text, no, ...more } = voice ?? { talk: false };
    if (mine.who && mine.who !== mine.mark) { delete more.who; delete more.name; }
    const now = { ...mine, ...more };
    ws.serializeAttachment(now);
    this.send(ws, JSON.stringify({ t: 'tale', on: now.talk, name: now.name, ...(text && { nr: text }), ...(no && { nei: true }) }));
    if (mine.talk && !now.talk) this.hush(ws, now);
    this.tell({ t: 'navn', f: mine.seat, name: now.name, talk: now.talk }, ws);
    this.clash(ws);
  }

  hush(ws, mine) { this.tell({ t: 'snakk', f: mine.seat, on: false }, ws); }

  listed(list, who) { return String(list ?? '').split(/[ ,]+/).filter(Boolean).includes(who); }
  allowed(who) { return String(this.env.TALE ?? '').trim() === 'alle' || this.listed(this.env.TALE, who); }

  // To der den ene har blokkert den andre, kommer ikke inn i samme rom. Den som kom sist, må gå.
  clash(ws) {
    const mine = ws.deserializeAttachment();
    for (const p of this.people(ws)) {
      if (!apart(p, mine)) continue;
      const [first, last] = p.order < mine.order ? [p, { ws, ...mine }] : [{ ws, ...mine }, p];
      this.out(last.ws, last.blocked?.includes(keyOf(first)) ? NO.enemy : NO.locked);
      if (last.ws === ws) return;
    }
  }

  // Blokkerer en av de andre. Lista ligger hos spilleren, så den får merket tilbake. Er den som blokkerer vert, må den andre ut.
  block(ws, mine, seat) {
    const them = this.people(ws).find((p) => p.seat === seat);
    if (!them?.who) return;
    const key = keyOf(them);
    ws.serializeAttachment({ ...mine, blocked: [...(mine.blocked ?? []).filter((k) => k !== key), key].slice(-BLOCKS) });
    this.send(ws, JSON.stringify({ t: 'sperr', seat, key, name: them.name }));
    if (this.people()[0]?.ws !== ws) return;
    this.lock(ws, true);
    this.out(them.ws, NO.kicked);
  }

  // Melder fra om en av de andre: hvem, hvor, når og hvorfor. Tjenesten til kontoene tar vare på det, se tjeneste.js. Ingen lyd og ingen tekst.
  async report(ws, mine, { seat, why }) {
    const them = this.people(ws).find((p) => p.seat === seat);
    if (!them?.who || !Number.isInteger(why) || why < 0 || why >= REASONS || mine.told?.includes(keyOf(them))) return;
    ws.serializeAttachment({ ...mine, told: [...(mine.told ?? []), keyOf(them)].slice(-8) });
    let ok = false;
    try {
      if (!await hall(this.env).mayTell(mine.net)) throw new Error('for mange');
      const text = JSON.stringify({ room: mine.room, from: mine.who ?? null, about: them.who, name: them.name, why, at: Date.now() });
      ok = (await this.env.KONTO.fetch('https://konto/melding', { method: 'POST', body: JSON.stringify({ text, seal: await sign(this.env.BEVIS, `melding ${text}`) }) })).ok;
      if (ok) this.ctx.waitUntil(this.mail(why, them.who, mine.room));
    } catch { /* spilleren får vite at det ikke gikk */ }
    if (!ok) { const now = ws.deserializeAttachment(); ws.serializeAttachment({ ...now, told: now.told?.filter((k) => k !== keyOf(them)) }); }
    this.send(ws, JSON.stringify({ t: 'meldt', seat, ok }));
    return ok;
  }

  // Sier fra til den voksne som følger med. Uten TIL og POST i oppsettet skjer det ingenting. Meldingen er lagret uansett.
  async mail(why, about, room) {
    const { POST, TIL } = this.env;
    const grave = GRAVE.includes(why);
    const last = grave ? 'mailedGrave' : 'mailed';
    if (!POST || !TIL || Date.now() - (this[last] ?? 0) < QUIET) return;
    this[last] = Date.now();
    try { await POST.send({ to: TIL, from: 'lobby@apeduction.com', subject: grave ? 'HASTER: melding om en spiller i APEduction' : 'Noen har meldt fra om en spiller i APEduction', text: `Grunn: ${GROUNDS[why]}\nSpiller: ${about}\nRom: ${room}\n\nEr det mange meldinger på én gang fra samme rom, får du bare den første. Skriv «hør på meldingene» i prosjektchatten, så hentes opptakene. De slettes etter 30 dager.` }); } catch { console.error('E-posten om meldingen ble ikke sendt'); }
  }

  // Skiltet «OWNER». Bare kontoene i EIER får det, også på åpne steder, og de andre får bare vite at skiltet er på.
  async owns(ws, text) {
    const pass = typeof text === 'string' ? await readPass(this.env.BEVIS, text) : null;
    const mine = ws.deserializeAttachment();
    const owner = Boolean(pass && this.listed(this.env.EIER, pass.who));
    if (mine.gone || owner === Boolean(mine.owner)) return;
    ws.serializeAttachment({ ...mine, owner });
    const out = JSON.stringify({ t: 'eier', f: mine.seat, on: owner });
    for (const p of this.people(ws)) if (!apart(p, mine)) this.send(p.ws, out);
  }

  // Kontoen til spilleren, signert av tjenesten til topplista. Da vises navnet på kontoen, og talen kan åpnes.
  async prove(ws, text) {
    const pass = typeof text === 'string' && text.length < 1000 ? await readPass(this.env.BEVIS, text) : null;
    const mine = ws.deserializeAttachment();
    if (!pass || mine.gone) return;
    const { who, name } = pass;
    if (this.listed(this.env.STENGT, who)) { this.out(ws, NO.kicked); return; }
    const talk = mine.talk === true || (pass.voice === true && this.allowed(who));
    ws.serializeAttachment({ ...mine, who, name, talk });
    this.clash(ws);
    if (ws.deserializeAttachment().gone) return;
    for (const p of this.people()) this.send(p.ws, JSON.stringify({ t: 'navn', f: mine.seat, name, talk }));
  }

  async webSocketMessage(ws, text) {
    this.heard();
    const mine = ws.deserializeAttachment();
    if (mine.gone) return;
    if (text instanceof ArrayBuffer) { this.sound(ws, mine, text); return; }
    if (typeof text !== 'string' || text.length > LONGEST || this.tooFast(ws)) { this.out(ws, NO.rude); return; }
    let m;
    try { m = JSON.parse(text); } catch { m = null; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) { this.out(ws, NO.rude); return; }
    const boss = this.people()[0]?.ws === ws;
    switch (m.t) {
      // Hvor hodet og hendene er. Sendes rett videre.
      case 'p': this.tell({ ...m, f: mine.seat }, ws); break;
      // Noe som skjer i spillet. Har den en mottaker, går den bare dit.
      case 'm': {
        const all = this.people(ws);
        const out = JSON.stringify({ ...m, f: mine.seat });
        for (const p of m.to === undefined ? all : all.filter((o) => o.seat === m.to)) this.send(p.ws, out);
        break;
      }
      // Hvordan du ser ut. Huskes så lenge du er her, til dem som kommer etterpå.
      case 'jeg':
        if (JSON.stringify(m.me ?? null).length > 600) { this.out(ws, NO.rude); return; }
        ws.serializeAttachment({ ...mine, me: m.me ?? null });
        this.tell({ t: 'jeg', me: m.me ?? null, f: mine.seat }, ws);
        break;
      case 'bevis': await this.prove(ws, m.b); break;
      case 'eier': await this.owns(ws, m.b); break;
      case 'tale': await this.speak(ws, m); break;
      // Slår talen av for seg selv, uten å gå ut.
      case 'stille':
        if (!mine.talk) break;
        ws.serializeAttachment({ ...mine, talk: false });
        this.tell({ t: 'navn', f: mine.seat, name: mine.name, talk: false });
        break;
      case 'snakk': if (mine.talk) this.tell({ t: 'snakk', f: mine.seat, on: m.on === true }, ws); break;
      // Demper en av de andre. Det følger spilleren, også om den går ut og kommer inn igjen.
      case 'demp': {
        const them = this.people(ws).find((p) => p.seat === m.seat)?.who;
        if (!them) break;
        const muted = (mine.muted ?? []).filter((w) => w !== them);
        ws.serializeAttachment({ ...mine, muted: m.on === true ? [...muted, them].slice(-12) : muted });
        break;
      }
      // De du har blokkert før. Sendes når du går inn.
      case 'sperret':
        if (!Array.isArray(m.list)) break;
        ws.serializeAttachment({ ...mine, blocked: m.list.filter((k) => typeof k === 'string' && k.length === KEY).slice(-BLOCKS) });
        this.clash(ws);
        break;
      case 'sperr': this.block(ws, mine, m.seat); break;
      case 'meld': await this.report(ws, mine, m); break;
      case 'las': if (boss) this.lock(ws, Boolean(m.on)); break;
      // Den som blir satt ut, kan koden. Derfor låses rommet samtidig.
      case 'ut': {
        const them = boss && this.people(ws).find((p) => p.seat === m.seat);
        if (them) { this.lock(ws, true); this.out(them.ws, NO.kicked); }
        break;
      }
      default: // en nyere utgave kan ha noe vi ikke kjenner
    }
  }

  lock(ws, on) {
    ws.serializeAttachment({ ...ws.deserializeAttachment(), locked: on });
    this.tell({ t: 'las', on });
  }

  out(ws, code) {
    this.left(ws);
    try { ws.close(code, ''); } catch { /* den er alt lukket */ }
  }

  left(ws) {
    const mine = ws.deserializeAttachment();
    if (!mine || mine.gone) return;
    const was = [...this.people(ws), mine].sort((a, b) => a.order - b.order)[0];
    ws.serializeAttachment({ ...mine, gone: true });
    this.ctx.waitUntil(this.count());
    const [next] = this.people(ws);
    if (!next) return;
    if (was === mine && mine.locked) next.ws.serializeAttachment({ ...next.ws.deserializeAttachment(), locked: true });
    this.tell({ t: 'borte', seat: mine.seat, boss: next.seat }, ws);
  }

  webSocketClose(ws) { this.left(ws); try { ws.close(); } catch { /* den er alt lukket */ } }
  webSocketError(ws) { this.left(ws); }
}

// Et rom i den åpne lobbyen, der ingen kjenner hverandre. Ingen er vert, ingen kan ta ut andre, og praten når bare dem som er i nærheten.
// To der den ene har blokkert den andre, er her begge to, men ser og hører ikke noe til hverandre.
export class Aapen extends Rom {
  enough(mine) { return mine.meets ? EVERYONE : FRIENDS; }

  // Er de to venner fra det samme rommet med kode, og har begge tale?
  pals(a, b) { return Boolean(a.mates && b.mates && a.flock === b.flock); }

  // Har p tale, slik mine ser det? Har mine bare tale med vennene sine, er det bare de som teller.
  talks(p, mine) { return this.pals(p, mine) || Boolean(p.meets && (mine.meets || !mine.talk)); }

  // Der hver av dem står, og det siste minuttet av praten deres. Bare i minnet.
  spots = new WeakMap();
  minutes = new WeakMap();

  // Alle den ene kan se.
  seenBy(ws, mine) { return this.people(ws).filter((p) => !apart(p, mine)); }

  say(ws, mine, what) {
    const text = JSON.stringify(what);
    for (const p of this.seenBy(ws, mine)) this.send(p.ws, text);
  }

  // Den av dem du ser, som kom først. I lobbyen er det ingen å lede.
  bossOf(ws, mine) { return mine.place === 'lobby' ? null : [mine, ...this.seenBy(ws, mine)].reduce((a, b) => (b.order < a.order ? b : a)).seat; }

  gone(ws, seat) { this.send(ws, JSON.stringify({ t: 'borte', seat, boss: this.bossOf(ws, ws.deserializeAttachment()) })); }

  sayCount(n, got, gone) { this.code ??= this.ctx.getWebSockets()[0]?.deserializeAttachment()?.room; return hall(this.env).count(this.code, n, got, gone); }

  async fetch(request) {
    const [, code] = new URL(request.url).pathname.split('/');
    this.code = code;
    const { text, no, ...me } = JSON.parse(request.headers.get('x-spiller'));
    // Samme brille to ganger: den gamle forbindelsen er den som røk.
    for (const p of this.people()) if (p.who === me.who) this.out(p.ws, NO.rude);
    const here = this.people();
    if (here.length >= seatsOf(this.env, me.place)) { await this.count(); return new Response('fullt', { status: 409 }); }
    const [theirs, ours] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ours);
    const seat = [...Array(seatsOf(this.env, me.place)).keys()].find((i) => !here.some((p) => p.seat === i));
    const mine = { seat, order: (here.at(-1)?.order ?? 0) + 1, me: null, room: code, since: Date.now(), ...me };
    ours.serializeAttachment(mine);
    const mate = (p) => Boolean(mine.team && p.team === mine.team);
    const seen = this.seenBy(ours, mine);
    ours.send(JSON.stringify({ t: 'hei', apen: true, nr: text, code: '', sted: mine.place, tall: seedOf(code), seat, boss: this.bossOf(ours, mine), name: mine.name, tale: mine.talk, ...(no && { nei: true }), ...(this.env.EIER && { sikker: true }), who: seen.map((p) => ({ seat: p.seat, me: p.me, name: p.name, talk: this.talks(p, mine), eier: p.owner, lag: mate(p) })) }));
    for (const p of seen) this.send(p.ws, JSON.stringify({ t: 'inn', seat, name: mine.name, talk: this.talks(mine, p), lag: mate(p) }));
    await this.count();
    return new Response(null, { status: 101, webSocket: theirs });
  }

  async webSocketMessage(ws, text) {
    this.heard();
    const mine = ws.deserializeAttachment();
    if (mine.gone) return;
    if (text instanceof ArrayBuffer) { this.sound(ws, mine, text); return; }
    if (typeof text !== 'string' || text.length > LONGEST || this.tooFast(ws)) { this.out(ws, NO.rude); return; }
    let m;
    try { m = JSON.parse(text); } catch { m = null; }
    if (!m || typeof m !== 'object' || Array.isArray(m)) { this.out(ws, NO.rude); return; }
    switch (m.t) {
      case 'p': { const p = cleanPose(m); if (p) {
        const before = Array.isArray(m.q) ? m.q.slice(0, 3).map((q) => q && typeof q === 'object' && cleanPose(q)).filter(Boolean) : [];
        if (before.length) p.q = before;
        this.spots.set(ws, { x: p.h[0], z: p.h[2], k: p.k }); this.minutes.get(ws)?.trim(Date.now()); this.say(ws, mine, { ...p, f: mine.seat }); } break; }
      case 'm': {
        const known = HEARS[mine.place].includes(m.k);
        const whole = known && ['sandbox', 'jungel'].includes(mine.place); // basen og lekene er for store til å vaskes her. Spillet sjekker dem selv
        const out = JSON.stringify({ t: 'm', k: m.k, d: whole ? m.d : cleanNews(m.d), f: mine.seat });
        if (mine.place === 'lobby' && out.length > 400) break;
        // Resten er bare for laget ditt, for eksempel hvilken portal dere går inn i.
        for (const p of this.seenBy(ws, mine)) if ((m.to === undefined || m.to === p.seat) && ((known && (!BASE.includes(m.k) || this.bossOf(p.ws, p) === mine.seat)) || (mine.team && p.team === mine.team))) this.send(p.ws, out);
        break;
      }
      case 'jeg':
        if (JSON.stringify(m.me ?? null).length > 600) { this.out(ws, NO.rude); return; }
        ws.serializeAttachment({ ...mine, me: m.me ?? null });
        this.say(ws, mine, { t: 'jeg', me: m.me ?? null, f: mine.seat });
        break;
      case 'snakk': if (mine.talk) this.say(ws, mine, { t: 'snakk', f: mine.seat, on: m.on === true }); break;
      case 'demp': {
        const them = this.seenBy(ws, mine).find((p) => p.seat === m.seat)?.who;
        if (!them) break;
        const muted = (mine.muted ?? []).filter((w) => w !== them);
        ws.serializeAttachment({ ...mine, muted: m.on === true ? [...muted, them].slice(-12) : muted });
        break;
      }
      case 'sperr': this.block(ws, mine, m.seat); break;
      case 'meld': await this.report(ws, mine, m); break;
      case 'flytt': await this.vote(ws, mine, m.seat); break;
      case 'lag': this.teamUp(ws, mine, m); break;
      case 'eier': await this.owns(ws, m.b); break;
      default:
    }
  }

  hush(ws, mine) {
    this.minutes.delete(ws);
    this.say(ws, mine, { t: 'snakk', f: mine.seat, on: false });
  }

  // Vil to være på lag, blir de det når begge har sagt ja. Da slås lagene deres sammen, og de blir med hverandre inn i modusene.
  // De er fortsatt fremmede: reglene for tale er de samme, og de er aldri i et rom med kode sammen. Uten seat går du ut av laget.
  teamUp(ws, mine, m) {
    const all = this.people();
    if (m.seat === undefined) {
      if (!mine.team) return;
      ws.serializeAttachment({ ...mine, team: null, asks: [] });
      this.sides(all.filter((p) => p.team === mine.team).map((p) => p.ws));
      return;
    }
    const them = this.seenBy(ws, mine).find((p) => p.seat === m.seat);
    if (!them || (mine.team && mine.team === them.team)) return;
    const group = all.filter((p) => p.who === mine.who || p.who === them.who || (p.team && (p.team === mine.team || p.team === them.team)));
    const say = (to, how) => this.send(to, JSON.stringify({ t: 'lag', seat: to === ws ? them.seat : mine.seat, how }));
    if (group.length > MATES || group.some((p) => group.some((q) => apart(p, q)))) { say(ws, 'fullt'); return; }
    if (!them.asks?.includes(mine.who)) {
      if (mine.asks?.includes(them.who)) return; // spurt fra før
      ws.serializeAttachment({ ...mine, asks: [...(mine.asks ?? []), them.who].slice(-8) });
      say(ws, 'spurt');
      say(them.ws, 'spør');
      return;
    }
    const team = [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('');
    for (const p of group) p.ws.serializeAttachment({ ...p.ws.deserializeAttachment(), team, asks: [] });
    this.sides(group.map((p) => p.ws));
  }

  // Sier til disse hvem de er på lag med nå. Merket på laget får bare de som er på det.
  sides(list) {
    const all = this.people();
    for (const ws of list) {
      const mine = ws.deserializeAttachment();
      this.send(ws, JSON.stringify({ t: 'lag', how: 'nå', merke: mine.team, l: mine.team ? all.filter((p) => p.ws !== ws && p.team === mine.team).map((p) => p.seat) : [] }));
    }
  }

  // Er de to nær nok til å høre hverandre? Står en så stille at vi ikke vet hvor den er, hører den ingenting ennå.
  near(a, b, reach = REACH) {
    const [p, q] = [this.spots.get(a), this.spots.get(b)];
    return Boolean(p && q && p.k === q.k && Math.hypot(p.x - q.x, p.z - q.z) < reach);
  }

  // Lyden går bare til laget og til dem i nærheten som også har tale. Det siste minuttet ligger i minnet, i tilfelle noen melder fra.
  sound(ws, mine, data) {
    if (this.tooLoud(ws, data) || !mine.talk) return;
    this.check(ws, mine);
    const all = this.seenBy(ws, mine);
    const reach = all.length >= CROWD ? CLOSER : REACH;
    const to = all.filter((p) => p.talk && !p.muted?.includes(mine.who) && (this.pals(mine, p) || (mine.meets && p.meets && ((mine.team && p.team === mine.team) || this.near(ws, p.ws, reach)))));
    if (!to.length) return;
    // Det bare vennene dine hører, tas det aldri vare på.
    if (to.some((p) => !this.pals(mine, p))) {
      if (!this.minutes.has(ws)) this.minutes.set(ws, new Minute());
      this.minutes.get(ws).add(data);
    }
    const out = new Uint8Array(data.byteLength + 1);
    out[0] = mine.seat;
    out.set(new Uint8Array(data), 1);
    for (const p of to) this.send(p.ws, out);
  }

  // Borte for hverandre med en gang. Den andre får ikke vite hvorfor.
  block(ws, mine, seat) {
    const them = this.seenBy(ws, mine).find((p) => p.seat === seat);
    if (!them) return;
    const key = keyOf(them);
    if (mine.team && mine.team === them.team) { this.teamUp(ws, mine, {}); mine.team = null; }
    ws.serializeAttachment({ ...mine, blocked: [...(mine.blocked ?? []).filter((k) => k !== key), key].slice(-BLOCKS) });
    this.send(ws, JSON.stringify({ t: 'sperr', seat, key, name: them.name }));
    this.gone(ws, seat);
    this.gone(them.ws, mine.seat);
  }

  // Noen vil ha en bråkmaker bort. Er to som ikke er på samme lag enige, flyttes den til et annet rom, sammen med laget sitt. Se vote i aapent.js.
  // Bare den som stemte, får vite noe, og den som flyttes, får ikke vite hvem det var.
  async vote(ws, mine, seat) {
    const all = this.people();
    const them = this.seenBy(ws, mine).find((p) => p.seat === seat);
    if (!them) return;
    const result = vote(mine, them, all, Date.now(), this.env.PROVE ? 0 : undefined);
    if (result) ws.serializeAttachment({ ...mine, cast: result.cast });
    this.send(ws, JSON.stringify({ t: 'flytt', seat, ok: Boolean(result), done: result?.enough === true }));
    if (!result?.enough) return;
    const go = all.filter((p) => p.who === them.who || (them.team && p.team === them.team));
    await hall(this.env).move(mine.room, go.map((p) => p.who));
    for (const p of go) this.out(p.ws, NO.moved);
  }

  // Meldingen lagres som ellers. Har nok ulike spillere meldt fra om den samme, er den ute i et døgn.
  async report(ws, mine, m) {
    const them = this.seenBy(ws, mine).find((p) => p.seat === m.seat);
    if (!them || !Number.isInteger(m.why) || m.why < 0 || m.why >= REASONS || mine.told?.includes(keyOf(them))) return;
    const sound = this.minutes.get(them.ws)?.packed();
    if (!await super.report(ws, mine, m)) return;
    if (sound) await hall(this.env).keep({ about: them.who, why: m.why, room: mine.room, sound });
    if (await hall(this.env).report({ about: them.who, from: mine.who, born: mine.born, net: mine.net, since: Math.max(mine.since, them.since) })) this.out(them.ws, NO.pause);
  }

  left(ws) {
    const mine = ws.deserializeAttachment();
    if (!mine || mine.gone) return;
    this.code ??= mine.room;
    ws.serializeAttachment({ ...mine, gone: true });
    for (const p of this.seenBy(ws, mine)) this.gone(p.ws, mine.seat);
    this.ctx.waitUntil(this.count(mine.who));
  }
}
