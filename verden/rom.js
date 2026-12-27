// Forbindelsen til vennene dine: et rom med en kode på seks sifre. Alt går gjennom tjenesten i tjeneste/rom, så ingen ser hvor de andre er på nettet.
// Rommet er bare på hos familien, se familie.js. Hos alle andre er heller ikke tavla i lobbyen der.
// Her er ingen tekst fra andre. Det som kommer inn, er tall og valg fra faste lister, og resten kastes. Lyden er for seg, se tale.js.
import { familyOnly } from './familie.js';
import { isName, spell } from './satser.js';

const ROOMS = globalThis.APE_ROOMS ?? familyOnly('wss://ape-rom.apeduction.workers.dev'); // adressen til tjenesten, bare for familien til videre. globalThis er bare for prøvene
const PROTO = 1;                            // den samme som i tjeneste/rom/rom.js
export const SEATS = 4;

// Navnene følger plassen i rommet. Ingen kan skrive sitt eget, så ingen kan røpe hvem de er.
export const NAMES = [{ name: 'Rocket', colour: '#ff8a5c' }, { name: 'Biscuit', colour: '#ffd257' }, { name: 'Turbo', colour: '#7fd0ff' }, { name: 'Noodle', colour: '#c79bff' }];

const WHY = { 4001: 'The room is full.', 4002: 'No room with that code.', 4003: 'The room is locked.', 4004: 'You were taken out.', 4005: 'Wait a minute.', 4006: 'Restart the game to update.', 4007: 'Something went wrong.', 4008: 'You blocked someone there.' };
const LOST = 'No contact. Try again.';
const TRIES = [0.5, 1, 2, 4, 8, 8];         // sekunder mellom forsøkene når nettet ryker
const PATIENCE = 12;                        // sekunder før et forsøk gis opp
const PING = 20;
const SILENT = 45;                          // så lenge kan det være helt stille før forbindelsen regnes som død

// Rommet du var i. Tar du av brillene, eller laster siden seg på nytt, kommer du tilbake dit uten å taste koden.
const LAST = 'chimps.rom';
const FRESH = 30 * 60000;                   // så lenge huskes det, i millisekunder
function remember(code) {
  try { if (code) localStorage.setItem(LAST, JSON.stringify({ code, at: Date.now() })); else localStorage.removeItem(LAST); } catch { /* da må koden tastes igjen */ }
}
function remembered() {
  try {
    const { code, at } = JSON.parse(localStorage.getItem(LAST)) ?? {};
    return /^\d{6}$/.test(code) && Math.abs(Date.now() - at) < FRESH ? code : null;
  } catch { return null; }
}

export const roomsOpen = () => Boolean(ROOMS);

export class Room {
  constructor() {
    Object.assign(this, { state: 'ute', code: '', seat: null, boss: null, locked: false, people: new Map(), problem: '', stamp: 0, line: null, me: null, tries: 0, ears: new Map() });
  }

  get inside() { return this.state === 'inne'; }
  get leads() { return this.inside && this.seat === this.boss; }  // kjøres botene og reglene her?
  get alone() { return this.people.size === 0; }
  // Navnet på kontoen, eller på plassen hvis spilleren ikke har noen.
  nameOf(seat) { const name = seat === this.seat ? this.name : this.people.get(seat)?.name; return name ?? NAMES[seat]?.name ?? ''; }

  make() { this.enter('ny'); }
  join(code) { if (/^\d{6}$/.test(code)) this.enter(code); }

  // Tilbake til rommet du var i sist, hvis det ikke er lenge siden. Er det ikke lenger plass, blir du bare stående utenfor.
  back() {
    const code = remembered();
    if (!ROOMS || !code || this.state !== 'ute') return;
    Object.assign(this, { state: 'leter', code, problem: '', tries: 0 });
    this.connect(code, true);
  }

  enter(path) {
    if (!ROOMS) return;
    this.leave();
    this.problem = '';
    this.tries = 0;
    this.state = 'kobler';
    this.connect(path);
  }

  connect(path, again = false) {
    let line;
    try { line = new WebSocket(`${ROOMS}/rom/${path}?v=${PROTO}${again ? '&igjen' : ''}`); } catch { this.fail(LOST); return; }
    line.binaryType = 'arraybuffer';
    this.line = line;
    this.heard = Date.now();
    clearInterval(this.beat);
    this.beat = setInterval(() => this.pulse(line), 5000);
    line.onmessage = ({ data }) => { if (this.line === line) this.take(data); };
    line.onclose = ({ code }) => { if (this.line === line) this.lost(code); };
    this.stamp++;
  }

  pulse(line) {
    if (this.line !== line) return;
    const quiet = (Date.now() - this.heard) / 1000;
    if (quiet > (this.inside ? SILENT : PATIENCE)) { this.drop(); this.lost(0); return; }
    if (this.inside) remember(this.code);
    if (this.inside && quiet > PING) this.post('ping');
  }

  post(what) { if (this.line?.readyState === 1) this.line.send(typeof what === 'string' ? what : JSON.stringify(what)); }

  // Legger på uten at noen får vite det her hos oss.
  drop() {
    const { line } = this;
    this.line = null;
    clearInterval(this.beat);
    try { line?.close(); } catch { /* den er alt borte */ }
  }

  // Går du selv, glemmes rommet. keep er når spillet bare lukkes.
  leave(keep = false) {
    if (!keep) remember(null);
    clearTimeout(this.retry);
    this.drop();
    const was = this.state;
    Object.assign(this, { state: 'ute', code: '', seat: null, boss: null, locked: false });
    this.empty();
    if (was !== 'ute') this.shout('ut');
  }

  fail(problem) {
    this.leave(problem === LOST);
    this.problem = problem;
  }

  empty() {
    const gone = [...this.people.keys()];
    this.people.clear();
    for (const seat of gone) this.shout('borte', { seat });
    this.stamp++;
  }

  // Forbindelsen er brutt. Var du inne, prøver vi å komme tilbake til det samme rommet.
  lost(code) {
    clearInterval(this.beat);
    this.line = null;
    if (WHY[code] || !this.code || this.tries >= TRIES.length) { this.fail(WHY[code] ?? LOST); return; }
    this.empty();
    this.state = 'leter';
    this.retry = setTimeout(() => this.connect(this.code, true), TRIES[this.tries++] * 1000);
  }

  take(data) {
    this.heard = Date.now();
    if (data instanceof ArrayBuffer) { const [seat] = new Uint8Array(data, 0, 1); if (this.people.has(seat)) this.shout('lyd', seat, data.slice(1)); return; }
    let m;
    try { m = JSON.parse(data); } catch { return; } // også svaret på ping
    if (!m || typeof m !== 'object') return;
    const known = Number.isInteger(m.f) && this.people.has(m.f);
    switch (m.t) {
      case 'hei': {
        const back = this.state === 'leter';
        Object.assign(this, { state: 'inne', code: String(m.code), seat: m.seat, boss: m.boss, tries: 0, problem: '', name: null, talk: false });
        for (const p of m.who ?? []) this.people.set(p.seat, { seat: p.seat, me: p.me, ...this.known(p) });
        if (this.me) this.post({ t: 'jeg', me: this.me });
        remember(this.code);
        this.shout('inne', { back });
        break;
      }
      case 'inn': this.people.set(m.seat, { seat: m.seat, me: null }); this.shout('kom', { seat: m.seat }); break;
      case 'borte': this.boss = m.boss; this.people.delete(m.seat); this.shout('borte', { seat: m.seat }); break;
      case 'las': this.locked = Boolean(m.on); break;
      case 'navn':
        if (m.f === this.seat) Object.assign(this, this.known(m));
        else if (known) Object.assign(this.people.get(m.f), this.known(m));
        this.shout('navn', { seat: m.f });
        break;
      case 'sperr': if (this.people.has(m.seat) && isName(m.name)) this.shout('sperr', m); break;
      case 'meldt': this.shout('meldt', m); break;
      case 'snakk': if (known) this.shout('snakk', { seat: m.f, on: m.on === true }); return;
      case 'jeg': if (known) { this.people.get(m.f).me = m.me; this.shout('jeg', { seat: m.f }); } break;
      case 'p': if (known) this.shout('p', m); return;
      case 'm': if (known && typeof m.k === 'string') this.shout(`m:${m.k}`, m.d, m.f); return;
      default: return;
    }
    this.stamp++;
  }

  // Bare navn fra ordlistene slipper gjennom.
  known({ name, talk }) { return { name: isName(name) ? spell(name) : null, talk: talk === true }; }

  // Lyd fra mikrofonen. Se tale.js.
  voice(data) { if (this.line?.readyState === 1 && this.line.bufferedAmount < 20000) this.line.send(data); }

  // Hvordan du ser ut. Sendes bare når noe er endret.
  dress(me) {
    if (JSON.stringify(me) === JSON.stringify(this.me)) return;
    this.me = me;
    if (this.inside) this.post({ t: 'jeg', me });
  }

  pose(p) { if (this.inside && !this.alone) this.post({ ...p, t: 'p' }); }

  // Til spillmodusene: si noe til alle de andre, eller bare til plassen to. De hører det med hear(kind, (data, seat) => {}).
  tell(kind, data, to) { if (this.inside) this.post({ t: 'm', k: kind, d: data, to }); }
  hear(kind, f) { return this.on(`m:${kind}`, f); }

  lock(on) { if (this.leads) this.post({ t: 'las', on }); }
  remove(seat) { if (this.leads) this.post({ t: 'ut', seat }); }

  // Blokkere en av de andre, og melde fra om den. Virker for dem som har konto. why er nummeret på grunnen.
  block(seat) { if (this.inside) this.post({ t: 'sperr', seat }); }
  report(seat, why) { if (this.inside) this.post({ t: 'meld', seat, why }); }

  // Svarer med en funksjon som slutter å lytte.
  on(what, f) {
    if (!this.ears.has(what)) this.ears.set(what, new Set());
    this.ears.get(what).add(f);
    return () => this.ears.get(what).delete(f);
  }

  shout(what, ...all) { for (const f of [...this.ears.get(what) ?? []]) f(...all); }
}
