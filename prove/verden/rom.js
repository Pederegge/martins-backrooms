// Forbindelsen til vennene dine: et rom med en kode på seks sifre. Alt går gjennom tjenesten i tjeneste/rom, så ingen ser hvor de andre er på nettet.
// Rommet er bare på hos familien, se familie.js. Hos alle andre er heller ikke tavla i lobbyen der.
// Her er ingen tekst fra andre. Det som kommer inn, er tall og valg fra faste lister, og resten kastes. Lyden er for seg, se tale.js.
import { HELPER } from './kallenavn.js';
import { byPost, friendsOpen, parentSays, talksOpen } from './alder.js';
import { familyOnly } from './familie.js';
import { pass } from './nett.js';
import { isName, spell } from './satser.js';
import { blocked } from './sperret.js';

// Er de åpne stedene åpne for alle? Da er rommene med kode det også. Se lobbyOpen under.
export const FOR_ALL = false; // testutgaven har bare rom med kode
const HOME = 'wss://rooms.apeduction.com'; // adressen til tjenesten
const ROOMS = globalThis.APE_ROOMS ?? (FOR_ALL ? HOME : familyOnly(HOME)); // bare for familien til videre. globalThis er bare for prøvene
const PROTO = 1;                            // den samme som i tjeneste/rom/rom.js
// Det spillet sier til vennene, uten at tjenesten bryr seg. Økes når de meldingene endres. Den som har det laveste tallet, får beskjed om å hente den nye utgaven.
// Er tallet borte, er utgaven fra før 28. desember 2026.
export const TALKS = globalThis.APE_TALKS ?? 2;
export const GRAVE = [2, 3];                 // grunnene som skiller dere med en gang, se WHY i romtavle.js: spør om private ting, og voksenprat
export const SEATS = 4;                     // i et rom med kode, og på et lag

// Navnene følger plassen i rommet. Ingen kan skrive sitt eget, så ingen kan røpe hvem de er.
export const NAMES = [{ name: 'Rocket', colour: '#ff8a5c' }, { name: 'Biscuit', colour: '#ffd257' }, { name: 'Turbo', colour: '#7fd0ff' }, { name: 'Noodle', colour: '#c79bff' }, { name: 'Pickle', colour: '#8fe08a' }, { name: 'Waffle', colour: '#ff9ccf' }, { name: 'Pepper', colour: '#ff7474' }, { name: 'Bubble', colour: '#6fe3d2' },
  { name: 'Mochi', colour: '#ffb3a1' }, { name: 'Taco', colour: '#ffc56b' }, { name: 'Zippy', colour: '#a3b8ff' }, { name: 'Gizmo', colour: '#b7e36a' }, { name: 'Peanut', colour: '#e0b48a' }, { name: 'Jelly', colour: '#ff86e1' }, { name: 'Comet', colour: '#9fe8ff' }, { name: 'Pancake', colour: '#ffe58f' },
  { name: 'Bongo', colour: '#ff9f6e' }, { name: 'Sprout', colour: '#6fdc8c' }, { name: 'Muffin', colour: '#e3a7ff' }, { name: 'Pogo', colour: '#f5ff7a' }, { name: 'Radish', colour: '#ff8fa3' }, { name: 'Yoyo', colour: '#8fd3b6' }, { name: 'Dumpling', colour: '#f0d9c0' }, { name: 'Ziggy', colour: '#88a8ff' }];

const WHY = { 4001: 'The room is full.', 4002: 'No room with that code.', 4003: 'The room is locked.', 4004: 'You were taken out.', 4005: 'Wait a minute.', 4006: 'Press UPDATE GAME.', 4007: 'Something went wrong.', 4008: 'You blocked someone there.', 4009: 'The open lobby is closed.', 4010: 'You need a break from open places.' };
const OLD = 4006;                           // tjenesten vil ha en nyere utgave
const RUDE = 4007;                          // det kom noe tjenesten ikke godtar, for eksempel altfor mye på én gang etter at nettet sto stille
const AGAINS = 3;                           // så mange ganger går vi inn igjen etter det
const MOVED = 4012;                         // de andre i det åpne rommet ville at du skulle flyttes
const WAIT = 4011;                          // det er ikke plass til flere rom akkurat nå
const AGAIN = 45;                           // sekunder før vi spør igjen. Hvert spørsmål bruker av gratisdøgnet
const LOST = 'No contact. Try again.';
const TRIES = [0.5, 1, 2, 4, 8, 8, 8, 8, 8]; // sekunder mellom forsøkene når nettet ryker
const PATIENCE = 12;                        // sekunder før et forsøk gis opp
const PING = 20;
const OWNS = 5;                             // sekunder mellom hver gang vi prøver å vise at du er eieren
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

// Den åpne lobbyen, der du møter noen du ikke kjenner. Stengt for alle til FOR_ALL er sant. Den som prøver den, åpner siden med ?apen=<ordet> én gang.
// Tjenesten har sin egen bryter, så ordet hjelper ikke hvis den er av der. Se tjeneste/rom/LESMEG.md.
// Er det tale mellom fremmede for alle? Av er lobbyen åpen, men bare vennene dine hører deg. De med ordet prøver talen uansett. Tjenesten har sin egen bryter, TALE_APEN.
export const STRANGERS_TALK = true;
const [WORD, NUMBER] = ['chimps.apen', 'chimps.nummer'];
const stored = (key, value) => { try { if (value) localStorage.setItem(key, value); return localStorage.getItem(key) ?? ''; } catch { return value ?? ''; } };
const word = globalThis.APE_OPEN ?? stored(WORD, new URLSearchParams(location.search).get('apen'));
// De åpne stedene, og kartene de er på.
export const ROUNDS = ['gladiator', 'duell', 'overlev', 'kokos', 'ting', 'monsteret', 'uendelig', 'bossjakt']; // modusene, der en ny runde åpnes når de andre er fulle
export const OPEN_PLACES = { lobby: 'martins-kart', sandbox: 'sandbox', jungel: 'jungel', ...Object.fromEntries(ROUNDS.map((m) => [m, m])) };
// Så mange er det plass til med folk du ikke kjenner, som FEWER i tjeneste/rom/aapent.js.
export const placesIn = (place) => ({ lobby: 24, jungel: 24, monsteret: 6, kokos: 4, gladiator: 4, overlev: 4, uendelig: 4, bossjakt: 4 })[place] ?? 8;
export const lobbyOpen = () => roomsOpen() && (FOR_ALL || Boolean(word));
export const strangersTalk = () => lobbyOpen() && (STRANGERS_TALK || (!FOR_ALL && Boolean(word))); // er det åpent for alle, gjelder det samme for dem som har ordet fra før
// Kan du selv snakke med fremmede nå? Ikke de under 13 uten ja fra en forelder. De hører bare vennene sine, og de fremmede hører ikke dem.
export const meets = () => strangersTalk() && talksOpen();

// Et spørsmål til tjenesten utenom rommene. Svarer med null uten kontakt.
export async function askRooms(path, more = {}) {
  try {
    const answer = await fetch(`${ROOMS.replace(/^ws/, 'http')}/${path}`, { method: 'POST', body: JSON.stringify({ ord: word, nr: stored(NUMBER), ...more }), signal: AbortSignal.timeout(PATIENCE * 1000) });
    const said = await answer.json();
    if (typeof said.nr === 'string') stored(NUMBER, said.nr);
    return said;
  } catch { return null; }
}

export class Room {
  // open er sant på de åpne stedene, place er hvilket, there om du er kommet dit, og number er likt for alle i rommet.
  // squad er koden til rommet laget ditt går tilbake til etterpå.
  constructor() {
    Object.assign(this, { open: false, place: '', there: false, flee: null, number: 0, waiting: false, squad: '', from: '', own: false, team: null, crewPass: null, state: 'ute', code: '', seat: null, boss: null, locked: false, people: new Map(), tvs: new Set(), problem: '', old: false, stamp: 0, line: null, me: null, tries: 0, rude: 0, ears: new Map() });
  }

  get inside() { return this.state === 'inne'; }
  get leads() { return this.inside && this.seat === this.boss; }  // kjøres botene og reglene her?
  get alone() { return this.people.size === 0; }
  // Navnet på kontoen, eller på plassen hvis spilleren ikke har noen.
  nameOf(seat) { const p = this.people.get(seat); const name = seat === this.seat ? this.name : p?.me?.owner && p.me.helper === true ? HELPER : p?.name; return name ?? NAMES[seat]?.name ?? ''; }

  make() { this.enter('ny'); }
  join(code) { if (/^\d{6}$/.test(code)) this.enter(code); }

  // Tilbake til rommet du var i sist, hvis det ikke er lenge siden. Er det ikke lenger plass, blir du bare stående utenfor.
  back() {
    const code = remembered();
    if (!ROOMS || !code || this.state !== 'ute') return;
    Object.assign(this, { state: 'leter', code, problem: '', tries: 0 });
    this.connect(code, true, this.voicing());
  }

  enter(path) {
    if (!ROOMS) return;
    this.squad = '';
    this.leave();
    this.problem = '';
    this.tries = this.rude = 0;
    this.state = 'kobler';
    this.connect(path, false, this.voicing());
  }

  // Inn på et åpent sted. team er et merke laget deler, så dere havner i samme rom, og size er hvor mange dere er.
  // own er at runden bare er for laget. Går du fra et åpent sted til en runde, kommer du tilbake dit etterpå.
  openLobby(team = null, size = 1, place = 'lobby', own = false, crew = null) {
    if (!lobbyOpen() || (this.open && this.place === place)) return;
    const from = !this.open || place === 'lobby' ? '' : ROUNDS.includes(this.place) ? this.from : this.place;
    const squad = crew ?? (this.open ? this.squad : this.inside ? this.code : '');
    const called = !this.open && this.inside && !this.name ? this.seat : null; // navnet laget kjenner deg under
    this.leave(true);
    Object.assign(this, { from, own, open: true, place, there: false, toldFull: false, squad, team: { mark: team, size, called }, state: 'kobler', problem: '', tries: 0 });
    this.connectOpen();
  }

  // Talen med venner, i alle rom med kode. Uten den går du inn som før. '1' er at du er gammel nok, eller at familien har sagt ja. 'f' er at tjenesten må sjekke jaet.
  get speech() { return friendsOpen() ? byPost() ? 'f' : '1' : '0'; }
  voicing() {
    this.asked = this.speech;
    return this.asked === '0' ? '' : new URLSearchParams({ ord: word, tale: this.asked, nr: stored(NUMBER) });
  }

  // Slår du talen på eller av mens du er i rommet, får tjenesten vite det med en gang.
  sayVoice() {
    if (!this.inside || this.open || this.asked === this.speech) return;
    this.asked = this.speech;
    this.post({ t: 'tale', tale: this.asked, ord: word, nr: stored(NUMBER) });
  }

  // Er dette en av dine egne? I et rom med kode er alle det. På de åpne stedene er det laget du kom med.
  mate(seat) { return !this.open || this.people.get(seat)?.lag === true; }

  // De på laget ditt, der du er med noen du ikke kjenner.
  get mates() { return [...this.people.values()].filter((p) => p.lag).map((p) => p.seat); }

  // Spør en du har møtt om å være på lag, eller si ja når den har spurt. Uten seat går du ut av laget.
  teamUp(seat) { if (this.open && this.inside) this.post({ t: 'lag', seat }); }

  // På et åpent sted får du en ny plass. Laget ditt får vite hvilken du hadde, så du heter det samme for dem.
  recall(seat) {
    const { called } = this.team ?? {};
    if (!this.open || !Number.isInteger(called)) return;
    for (const s of seat === undefined ? this.people.keys() : [seat]) if (this.people.get(s)?.lag) this.tell('kalt', called, s);
  }

  connectOpen() {
    const { mark, size } = this.team;
    this.connect('apen', false, new URLSearchParams({ ord: word, sted: this.place, ...(this.own ? { bare: '1' } : {}), ...(talksOpen() ? { tale: byPost() ? 'f' : '1' } : {}), ...(this.squad && this.speech !== '0' ? { flokk: this.squad, vennetale: this.speech, ...(this.crewPass?.code === this.squad ? { flokkbevis: this.crewPass.text } : {}) } : {}), nr: stored(NUMBER), sperret: blocked().map((b) => b.key).join('.'), ...(mark ? { lag: mark, n: size } : {}) }));
  }

  // Ut av den åpne lobbyen, og tilbake til rommet til laget hvis du kom derfra.
  leaveOpen(problem = '') {
    if (!this.open) return;
    const { squad, from, team } = this;
    const size = team?.mark ? this.mates.length + 1 : 1; // merket er med også når de andre på laget gikk først, ellers mister dere hverandre
    this.leave(true);
    if (from && !problem) { this.openLobby(team?.mark ?? null, size, from, false, squad); return; }
    if (squad) { remember(squad); this.back(); }
    this.problem = problem;
  }

  connect(path, again = false, more = '') {
    let line;
    try { line = new WebSocket(`${ROOMS}/rom/${path}?v=${PROTO}${again ? '&igjen' : ''}${more ? `&${more}` : ''}`); } catch { this.fail(LOST); return; }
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
    if (this.inside && (this.squad || !this.open)) remember(this.squad || this.code);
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
    if (this.open && !keep) { this.from = ''; this.leaveOpen(); return; }
    if (!keep && !this.alone) this.tell('hade', 0); // så de andre vet at du gikk selv
    if (!keep) remember(null);
    clearTimeout(this.retry);
    this.drop();
    const was = this.state;
    Object.assign(this, { open: false, place: '', there: false, waiting: false, squad: '', from: '', own: false, team: null, state: 'ute', code: '', seat: null, boss: null, locked: false });
    this.empty();
    if (was !== 'ute') this.shout('ut');
  }

  fail(problem) {
    if (this.open) { this.leaveOpen(problem); return; }
    this.leave(problem === LOST);
    this.problem = problem;
  }

  empty() {
    const gone = [...this.people.keys()];
    this.people.clear();
    const shows = [...this.tvs];
    this.tvs.clear();
    for (const seat of gone) this.shout('borte', { seat });
    for (const seat of shows) this.shout('tvborte', { seat, cut: true }); // det var vi som mistet dem
    this.stamp++;
  }

  // Forbindelsen er brutt. Var du inne, prøver vi å komme tilbake til det samme rommet.
  lost(code) {
    clearInterval(this.beat);
    this.line = null;
    this.waiting = code === WAIT && this.open;
    if (this.waiting) { this.retry = setTimeout(() => this.connectOpen(), AGAIN * 1000); this.stamp++; if (!this.toldFull) this.shout('fullt'); this.toldFull = true; return; }
    if (code === OLD) this.old = true;
    if (code === MOVED && this.open) { this.empty(); this.state = 'leter'; this.shout('flyttet'); this.connectOpen(); return; }
    const again = code === RUDE && this.inside && !this.open && this.rude++ < AGAINS;
    if ((WHY[code] && !again) || !(this.code || this.open) || this.tries >= TRIES.length) { this.fail(WHY[code] ?? LOST); return; }
    this.empty();
    this.state = 'leter';
    this.retry = setTimeout(() => (this.open ? this.connectOpen() : this.connect(this.code, true, this.voicing())), TRIES[this.tries++] * 1000);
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
        if (this.open && m.sted !== this.place) { this.leaveOpen(); break; } // en eldre tjeneste har ikke runder
        const back = this.state === 'leter';
        Object.assign(this, { state: 'inne', code: String(m.code), seat: m.seat, boss: m.boss, tries: 0, problem: '', ...this.known(m), talk: m.tale === true, sure: m.sikker === true, owned: false, askedOwner: 0, number: Number.isInteger(m.tall) ? m.tall : 0, waiting: false });
        if (typeof m.nr === 'string') stored(NUMBER, m.nr);
        if (typeof m.flokk === 'string') this.crewPass = { code: this.code, text: m.flokk }; // så vennene hører deg på de åpne stedene også
        if (m.nei) parentSays(false); // forelderen har tatt jaet tilbake
        for (const p of m.who ?? []) { const owner = p.eier === true; this.people.set(p.seat, { seat: p.seat, me: this.signed(p.me, owner), ...this.known(p), lag: p.lag === true, owner }); }
        for (const p of m.who ?? []) this.watcher(p.seat, p.me);
        if (this.me) this.post({ t: 'jeg', me: this.me });
        this.recall();
        if (!this.open) remember(this.code);
        this.shout('inne', { back });
        break;
      }
      case 'inn': this.people.set(m.seat, { seat: m.seat, me: null, ...this.known(m), lag: m.lag === true }); this.recall(m.seat); this.shout('kom', { seat: m.seat }); break;
      case 'borte': this.boss = m.boss; if (this.tvs.delete(m.seat)) { this.shout('tvborte', { seat: m.seat }); break; } this.people.delete(m.seat); this.shout('borte', { seat: m.seat }); break;
      case 'las': this.locked = Boolean(m.on); break;
      case 'navn':
        if (m.f === this.seat) Object.assign(this, this.known(m));
        else if (known) Object.assign(this.people.get(m.f), this.known(m));
        this.shout('navn', { seat: m.f });
        break;
      case 'sperr': if (this.people.has(m.seat) && isName(m.name)) this.shout('sperr', m); break;
      case 'meldt':
        this.shout('meldt', m);
        if (m.ok && m.seat === this.flee) this.block(m.seat); // først når meldingen er lagret, for da er lyden med
        this.flee = null;
        break;
      case 'flytt': this.shout('flytt', m); break;
      case 'snakk': if (known) this.shout('snakk', { seat: m.f, on: m.on === true }); return;
      case 'tale':
        this.talk = m.on === true;
        if (isName(m.name)) this.name = spell(m.name);
        if (typeof m.nr === 'string') stored(NUMBER, m.nr);
        if (m.nei) parentSays(false);
        break;
      case 'taus': this.talk = false; parentSays(false); break;
      case 'lag': {
        if (!this.open) break;
        if (m.how === 'nå') {
          const was = this.mates;
          for (const p of this.people.values()) p.lag = Array.isArray(m.l) && m.l.includes(p.seat);
          this.team = { ...this.team, mark: typeof m.merke === 'string' ? m.merke : null, size: this.mates.length + 1 };
          this.shout('lag', { how: m.how, fresh: this.mates.filter((s) => !was.includes(s)) });
        } else if (this.people.has(m.seat)) {
          this.people.get(m.seat).asked = m.how;
          this.shout('lag', { how: m.how, seat: m.seat });
        }
        break;
      }
      case 'eier': if (known) { const p = this.people.get(m.f); p.owner = m.on === true; p.me = this.signed(p.me, p.owner); } break;
      case 'jeg': if (this.watcher(m.f, m.me)) break; if (known) { const p = this.people.get(m.f); p.me = this.signed(m.me, p.owner); this.shout('jeg', { seat: m.f }); } break;
      case 'p': if (known) this.shout('p', m); return;
      case 'm':
        if (m.k === 'tv' && this.tvs.has(m.f)) { this.shout('m:tv', m.d, m.f); return; }
        if (m.k === 'kalt' && known && this.open && this.people.get(m.f).lag && NAMES[m.d]) { this.people.get(m.f).name = NAMES[m.d].name; this.shout('navn', { seat: m.f }); return; }
        if (known && typeof m.k === 'string') this.shout(`m:${m.k}`, m.d, m.f); return;
      default: return;
    }
    this.stamp++;
  }

  // En TV-sjef på nettsiden tv/ tar en plass, men er ingen spiller. Den tas ut av people, så ingen modus teller den med. Se tvsjef.js.
  watcher(seat, me) {
    if (this.open || !this.people.has(seat) || me?.tv !== 1) return false;
    this.tvs.add(seat);
    this.people.delete(seat);
    this.shout('borte', { seat });
    this.shout('tv', { seat, me });
    return true;
  }

  // Bare navn fra ordlistene slipper gjennom.
  known({ name, talk }) { return { name: isName(name) ? spell(name) : null, talk: talk === true }; }

  // Skiltet «OWNER» kommer fra tjenesten, som bare gir det til kontoen til eieren. Er ikke det satt opp der ennå, tror vi på vennene i rom med kode.
  signed(me, owner) { return me && typeof me === 'object' ? { ...me, owner: this.open || this.sure ? owner === true : me.owner === true } : me; }

  // Slår du skiltet på eller av, viser vi tjenesten kontoen din.
  async sayOwner(on) {
    if (!this.inside || on === this.owned || Date.now() < this.askedOwner) return;
    this.askedOwner = Date.now() + OWNS * 1000;
    const { line } = this;
    const proof = on ? await pass() : null;
    if (this.line !== line || !this.inside || (on && !proof)) return;
    this.owned = on;
    this.post({ t: 'eier', b: proof });
  }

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
  report(seat, why) {
    if (!this.inside) return;
    this.flee = this.open && GRAVE.includes(why) ? seat : null;
    this.post({ t: 'meld', seat, why });
  }

  // På et åpent sted: be om at en bråkmaker flyttes til et annet rom. Tjenesten teller, se vote i tjeneste/rom/aapent.js.
  moveOut(seat) { if (this.inside && this.open) this.post({ t: 'flytt', seat }); }

  // Svarer med en funksjon som slutter å lytte.
  on(what, f) {
    if (!this.ears.has(what)) this.ears.set(what, new Set());
    this.ears.get(what).add(f);
    return () => this.ears.get(what).delete(f);
  }

  shout(what, ...all) { for (const f of [...this.ears.get(what) ?? []]) f(...all); }
}
