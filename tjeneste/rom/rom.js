// Rommene der venner spiller sammen. En Cloudflare Worker, og ett Durable Object for hvert rom. Se LESMEG.md.
// Alle kobler seg hit og aldri til hverandre, så ingen får se IP-adressen til de andre. Ingenting lagres: når den siste går, er rommet borte.
// Den som har vært der lengst, er sjef. Hos sjefen kjører botene og reglene i en modus. Går sjefen, tar den neste over.
import { DurableObject } from 'cloudflare:workers';

const ORIGINS = ['https://pederegge.github.io'];
const SEATS = 4;               // så mange i hvert rom
const PROTO = 1;               // økes når meldingene endres, så gamle og nye utgaver ikke havner i samme rom
const LONGEST = 4000;                 // tegn i en melding
const [EACH_SECOND, BURST] = [40, 120]; // meldinger fra én spiller
const MAKES = 8;                      // koder vi prøver før vi gir opp å finne en ledig
// Hvorfor forbindelsen ble lukket. Spillet leser tallene, se WHY i verden/rom.js.
const NO = { full: 4001, none: 4002, locked: 4003, kicked: 4004, many: 4005, old: 4006, rude: 4007 };

// Nettleseren får ikke vite hvorfor en forbindelse nektes, så den slippes inn og lukkes med en grunn.
function refuse(code) {
  const [theirs, ours] = Object.values(new WebSocketPair());
  ours.accept();
  ours.close(code, '');
  return new Response(null, { status: 101, webSocket: theirs });
}

const roomOf = (env, code) => { const id = env.PROVE ? env.ROM : env.ROM.jurisdiction('eu'); return id.get(id.idFromName(code)); }; // rommet ligger i EU
const newCode = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (!ORIGINS.includes(origin) && !(env.PROVE && origin?.startsWith('http://localhost:'))) return new Response('nei', { status: 403 });
    if (request.headers.get('Upgrade') !== 'websocket') return new Response('nei', { status: 426 });
    const url = new URL(request.url);
    if (Number(url.searchParams.get('v')) !== PROTO) return refuse(NO.old);
    const { success } = await env.FORSOK.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'ukjent' });
    if (!success) return refuse(NO.many);
    const knock = (code, how) => roomOf(env, code).fetch(`https://rom/${code}/${how}`, { headers: { Upgrade: 'websocket' } });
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
  constructor(ctx, env) {
    super(ctx, env);
    this.pace = new WeakMap();
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // vekker ikke rommet
  }

  // De som er her, den som har vært her lengst først. Hver har { seat, order, me, locked }.
  people(but = null) {
    return this.ctx.getWebSockets().filter((ws) => ws !== but && ws.readyState === WebSocket.OPEN)
      .map((ws) => ({ ws, ...ws.deserializeAttachment() })).filter((p) => p.seat !== undefined && !p.gone).sort((a, b) => a.order - b.order);
  }

  async fetch(request) {
    const [, code, how] = new URL(request.url).pathname.split('/');
    const here = this.people();
    if (how === 'ny' && here.length) return new Response('opptatt', { status: 409 });
    if (how === 'inn' && !here.length) return refuse(NO.none);
    if (here.length >= SEATS) return refuse(NO.full);
    if (here[0]?.locked) return refuse(NO.locked);
    const [theirs, ours] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(ours);
    const seat = [...Array(SEATS).keys()].find((i) => !here.some((p) => p.seat === i));
    ours.serializeAttachment({ seat, order: (here.at(-1)?.order ?? 0) + 1, me: null, locked: false });
    ours.send(JSON.stringify({ t: 'hei', code, seat, boss: here[0]?.seat ?? seat, who: here.map((p) => ({ seat: p.seat, me: p.me })) }));
    this.tell({ t: 'inn', seat }, ours);
    return new Response(null, { status: 101, webSocket: theirs });
  }

  tell(what, but = null) {
    const text = JSON.stringify(what);
    for (const { ws } of this.people(but)) this.send(ws, text);
  }

  send(ws, text) { try { ws.send(text); } catch { /* den er på vei ut */ } }

  // Er det for mye fra én, er det ikke spillet som sender.
  tooFast(ws) {
    const now = Date.now();
    const p = this.pace.get(ws) ?? { left: BURST, at: now };
    p.left = Math.min(BURST, p.left + ((now - p.at) / 1000) * EACH_SECOND) - 1;
    p.at = now;
    this.pace.set(ws, p);
    return p.left < 0;
  }

  webSocketMessage(ws, text) {
    const mine = ws.deserializeAttachment();
    if (mine.gone) return;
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
    const [next] = this.people(ws);
    if (!next) return;
    if (was === mine && mine.locked) next.ws.serializeAttachment({ ...next.ws.deserializeAttachment(), locked: true });
    this.tell({ t: 'borte', seat: mine.seat, boss: next.seat }, ws);
  }

  webSocketClose(ws) { this.left(ws); try { ws.close(); } catch { /* den er alt lukket */ } }
  webSocketError(ws) { this.left(ws); }
}
