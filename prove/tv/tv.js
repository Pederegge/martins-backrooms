// Nettsiden til TV-sjefen. Den går inn i rommet med koden, blir godkjent av den i brillene, og styrer så banen derfra.
// Alt som skjer, avgjøres i spillet (verden/tvsjef.js og tvganger.js). Her er det bare kartet, knappene og hva du trykker på.
import { play } from './lyd.js';
import { app } from './app.js';
import { spill } from './spill.js';
import { APES, Alone, PLACES, early as ahead } from './alene.js';
import { nameOfCard } from './kortet.js';
import { canFilm, Reel } from './filmen.js';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const asked = new URLSearchParams(location.search);
const ROOMS = (LOCAL && asked.get('rom')) || 'wss://rooms.apeduction.com'; // som HOME i verden/rom.js
const WHY = { 4001: 'The room is full. There is space for four.', 4002: 'No room with that code.', 4003: 'The room is locked.', 4004: 'You were taken out.', 4005: 'Too many tries. Wait a minute.', 4006: 'Load this page again.', 4009: 'The rooms are closed right now.' };
const [GONE, MANY] = [4002, 4005];
const CELL = 2; // meter per rute, som i bane.js
const AGAIN = [2, 3, 5, 5, 5, 8, 8, 8, 12, 12, 20]; // sekunder mellom forsøkene når forbindelsen ryker

const icon = (d) => `<svg viewBox="0 0 32 32" aria-hidden="true">${d}</svg>`;
// spot er at du må peke på kartet først.
const ACTS = {
  port: { name: 'Gate', kind: 'bad', spot: 'Tap an opening', icon: icon('<path d="M5 27V6h22v21M8 10h16M8 14h16M8 18h16M8 22h16M8 27h16"/>') },
  monster: { name: 'Monster', kind: 'bad', spot: 'Tap where it should go', icon: icon('<path d="M7 27V14a9 9 0 0 1 18 0v13l-4-3-5 3-5-3zM12 14v1M20 14v1M12 20h8"/>') },
  lys: { name: 'Lights out', kind: 'bad', icon: icon('<path d="M11 21a8 8 0 1 1 10 0v3H11zM13 28h6M5 5l22 22"/>') },
  fart: { name: 'Faster', kind: 'grow', icon: icon('<path d="M6 8l8 8-8 8M16 8l8 8-8 8"/>') },
  sans: { name: 'Sharper', kind: 'grow', icon: icon('<path d="M3 16s5-8 13-8 13 8 13 8-5 8-13 8S3 16 3 16z"/><circle cx="16" cy="16" r="4"/>') },
  mutant: { name: 'Mutate', kind: 'bad', icon: icon('<circle cx="16" cy="17" r="8"/><path d="M10 10L6 4M22 10l4-6M8 22l-4 4M24 22l4 4M13 16v1M19 16v1M12 21h8"/>') },
  roer: { name: 'Iron pipe', kind: 'help', spot: 'Tap where to drop it', icon: icon('<path d="M7 25L22 10M19 7l6 6M5 23l4 4"/>') },
  venn: { name: 'Friend', kind: 'help', icon: icon('<circle cx="13" cy="12" r="5"/><path d="M4 27c0-6 4-9 9-9s9 3 9 9M25 9v8M21 13h8"/>') },
  reklame: { name: 'Ad break', kind: 'fun', icon: icon('<path d="M4 8h24v14H4zM12 27h8M10 18l3-6 3 6M11 16h4M19 12v6c4 0 4-6 0-6z"/>') },
  tid: { name: '+10 seconds', kind: 'help', icon: icon('<circle cx="16" cy="17" r="10"/><path d="M16 11v6l4 3M13 3h6"/>') },
  liv: { name: 'Extra life', kind: 'help', spot: 'Tap where to drop it', icon: icon('<path d="M16 27S5 20 5 12a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 8-11 15-11 15z"/>') },
  alarm: { name: 'Alarm plate', kind: 'bad', spot: 'Tap where to put it', icon: icon('<circle cx="16" cy="19" r="8"/><circle cx="16" cy="19" r="2.5"/><path d="M16 6v2M6 9l2 2M26 9l-2 2"/>') },
  lyd: { name: 'Spooky noise', kind: 'bad', spot: 'Tap where it comes from', icon: icon('<path d="M5 13v6h5l7 6V7l-7 6zM21 12c2 2 2 6 0 8M25 8c4 4 4 12 0 16"/>') },
  skall: { name: 'Banana peel', kind: 'help', spot: 'Tap where to drop it', icon: icon('<path d="M16 5v8M16 13c-7 1-11 6-11 12 4-1 8-4 11-9 3 5 7 8 11 9 0-6-4-11-11-12zM16 16v11"/>') },
  en: { name: 'One more', kind: 'bad', icon: icon('<path d="M7 25V13a7 7 0 0 1 14 0v12l-3.5-2.5L14 25l-3.5-2.5zM25 5v8M21 9h8"/>') },
  raseri: { name: 'Rage', kind: 'bad', icon: icon('<path d="M16 3c1 6 8 8 8 16a8 8 0 0 1-16 0c0-4 2-6 4-8 0 3 1 4 2 5 2-3 2-8 2-13z"/>') },
  evne: { name: 'Power card', kind: 'help', spot: 'Tap where to drop it', icon: icon('<rect x="8" y="4" width="16" height="24" rx="3"/><path d="M17 9l-5 8h4l-1 6 5-8h-4z"/>') },
  jubel: { name: 'Cheer', kind: 'fun', icon: icon('<path d="M5 27l6-16 10 10zM19 9c0-3 3-3 3-6M23 13c3 0 3-3 6-3M22 17l5 2"/>') },
};
// Rekkefølgen på knappene: trøbbel, utvikling, hjelp og moro. Den er den samme hele tiden, også når noe er låst.
const ORDER = ['port', 'monster', 'lys', 'alarm', 'lyd', 'mutant', 'en', 'raseri', 'fart', 'sans', 'tid', 'liv', 'evne', 'skall', 'roer', 'venn', 'reklame', 'jubel'];
const KEYS = '1234567890+-qwe';
const reel = new Reel(); // de beste øyeblikkene, til filmen etter sendingen

const $ = (id) => document.getElementById(id);
const page = (name) => { const was = document.body.dataset.page; document.body.dataset.page = name; dress(name === 'spill'); if (name === 'studio' && was !== 'studio') requestAnimationFrame(draw); };
// Kortspillet (spill.js) har sitt eget stilark. Bare ett av dem er på om gangen.
function dress(cards) { $('stil-tv').media = cards ? 'not all' : 'all'; $('stil-spill').media = cards ? 'all' : 'not all'; $('kortspillet').hidden = !cards; }
spill.link({ page: (name) => page(name), leave: () => stop(), plan: () => show.plan, cut: (utsnitt) => { if (eyes.ready) eyes.post({ utsnitt }); }, reel: () => reel, more: () => net.line?.more?.(), solo: () => APES.find(({ k }) => k === net.ape)?.name, film: (clip, says) => eyes.film(clip, says) });
const digits = (text) => text.replace(/\D/g, '').slice(0, 6);

// --- Rommet ---

const net = { line: null, seat: null, host: null, code: '', tries: 0, beat: 0, retry: 0, silent: 0, hello: null, pass: null, ape: null, folk: new Map() };

function join() {
  clearTimeout(net.retry);
  let line;
  try { line = net.ape ? alone() : new WebSocket(`${ROOMS}/rom/${net.code}?v=1`); } catch { stop('No contact. Try again.'); return; }
  net.line = line;
  clearInterval(net.beat);
  net.beat = setInterval(() => { if (line.readyState === 1) line.send('ping'); }, 20000);
  line.onmessage = ({ data }) => { if (net.line === line && data !== 'pong' && typeof data === 'string') { try { take(JSON.parse(data)); } catch (error) { console.error(error); } } };
  line.onclose = ({ code }) => { if (net.line === line) lost(code); };
}

function drop() {
  const { line } = net;
  Object.assign(net, { line: null, seat: null, host: null });
  clearInterval(net.beat);
  clearTimeout(net.retry);
  clearTimeout(net.silent);
  line?.close();
}

// Runden uten noen i brillene. Den som begynte å hente da stedet ble valgt, brukes først. Faller den ut, lages en ny.
const early = { line: null, place: 'gladiator' };
function prepare(place) {
  if (early.line?.place === place && early.line.readyState !== 3) return;
  early.line?.close();
  Object.assign(early, { place, line: new Alone(place, progress) });
}
function alone() {
  if (!early.line || early.line.readyState === 3) prepare(early.place);
  const { line } = early;
  early.line = null;
  line.cast(net.ape, bubble);
  return line;
}
function progress(part) { $('fram').firstElementChild.style.transform = `scaleX(${part})`; $('about').dataset.fram = part >= 0.8 ? 'bygger' : 'henter'; if (document.body.dataset.page === 'vent' && net.ape && !net.host) $('about').textContent = part >= 0.8 ? 'Setting the stage' : 'Loading the show'; }

// Tilbake til forsiden, med en forklaring.

function stop(problem = '') {
  drop();
  net.tries = 0;
  show.reset();
  eyes.shut();
  $('problem').textContent = problem;
  spill.shut();
  page('kode');
  step(net.ape ? 'sted' : problem ? 'kode' : 'hjem');
  ready();
  app.end();
}

function lost(code) {
  const been = net.tries > 0 || net.host !== null || ['studio', 'spill'].includes(document.body.dataset.page);
  if ((WHY[code] && !([GONE, MANY].includes(code) && been)) || net.tries >= AGAIN.length || !been) { stop(WHY[code] ?? 'No contact. Try again.'); return; }
  drop();
  eyes.shut();
  waits('Lost the signal', 'Trying to get back to the game.');
  net.retry = setTimeout(join, AGAIN[net.tries++] * 1000);
}

function waits(title, about) { $('fram').hidden = !net.ape; $('wait').textContent = title; $('about').textContent = about; page('vent'); }

const tell = (d, to) => { if (net.line?.readyState === 1) net.line.send(JSON.stringify({ t: 'm', k: 'tv', d, to })); };

function take(m) {
  if (m.t === 'hei') {
    net.seat = m.seat;
    net.hello = m;
    net.folk = new Map((m.who ?? []).map((p) => [p.seat, p]));
    if (m.boss === m.seat) { net.tries ||= 1; lost(GONE); return; } // ingen spiller her. Siden skal aldri holde et rom åpent alene
    net.line.send(JSON.stringify({ t: 'jeg', me: { tv: 1, ...(net.pass && { r: net.pass }) } }));
    waits('Calling the studio', '');
    net.silent = setTimeout(() => stop('This game cannot be on TV yet. It needs the newest version.'), 6000);
  }
  if (m.t === 'inn') net.folk.set(m.seat, { ...m, t: undefined });
  if (m.t === 'jeg' && net.folk.has(m.f)) net.folk.get(m.f).me = m.me;
  if (m.t === 'borte') net.folk.delete(m.seat);
  if (['inn', 'jeg', 'borte', 'p'].includes(m.t)) eyes.friend(m);
  if (m.t === 'borte') {
    if (m.boss === net.seat) { net.tries ||= 1; lost(GONE); return; }
    if (m.seat === net.host) { net.host = null; show.reset(); join2(); }
  }
  if (m.t === 'm' && m.k === 'tv' && m.d && typeof m.d === 'object') hear(m.d, m.f);
}

// Den som slapp deg inn, gikk. Spør de andre.
function join2() { drop(); eyes.shut(); waits('Calling the studio', ''); net.tries = 1; net.retry = setTimeout(join, 500); }

function hear(d, from) {
  if (d.a === 'av') { if (net.host === null && document.body.dataset.page === 'vent') { stop('TV is not turned on in this game.'); } return; }
  if (d.a === 'vent' && net.host === null) { clearTimeout(net.silent); net.tries = 0; waits('Waiting for a yes', 'Your friend got a question in the game. If they are busy, they open the pause menu and press YES.'); return; }
  if (d.a === 'opptatt') { stop('This show already has a TV boss.'); return; }
  if (d.a === 'nei') { net.pass = null; if (net.host === null || from === net.host) stop('The player said no this time.'); return; }
  // Beviset gjør at spillet slipper oss inn igjen uten å spørre hvis nettet ryker.
  if (d.a === 'ja' && (net.host === null || from === net.host) && typeof d.r === 'string') { net.pass = d.r; net.line.send(JSON.stringify({ t: 'jeg', me: { tv: 1, r: d.r } })); }
  if (d.a === 'ja' && from === net.host) { app.equip(); tell({ a: 'kart?' }, net.host); eyes.ask(); return; } // spillet mistet nettet, men ikke vi
  if (d.a === 'ja' && net.host === null) { clearTimeout(net.silent); net.host = from; net.tries = 0; show.begin(); app.begin((what) => tell(what, net.host)); page('spill'); spill.begin(); awake(); return; }
  if (from !== net.host) return;
  if (d.a === 'kart') show.map(d);
  if (d.a === 'er') { show.state(d); if (canFilm()) reel.watch(d); }
  if (d.a === 'syn') eyes.see(d);
  if (d.a === 'bok') app.book(d);
  if (d.a === 'minne') app.remembers(d.s);
  if (d.a === 'nix') { show.hint(d.y, 'bad'); spill.no(d.k, d.y); app.answered(d.k, d.y); }
  if (d.a === 'gjor') { show.done(d); spill.did(d); app.answered(d.k); }
  if (d.a === 'kombo') app.combo(d.k);
}

// Skjermen på mobilen skal ikke slukke midt i en runde.
async function awake() { try { await navigator.wakeLock?.request('screen'); } catch { /* da slukker den som vanlig */ } }
document.addEventListener('visibilitychange', () => { if (!document.hidden && net.host !== null) { awake(); tell({ a: 'kart?' }, net.host); eyes.ask(); } });

// --- Studioet ---

const canvas = $('map');
const pen = canvas.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const show = {
  plan: null, now: null, picked: null, still: null, at: null, view: null, spots: { p: [], m: [] }, seen: '', told: 0, flash: [],

  reset() { Object.assign(this, { plan: null, now: null, picked: null, still: null, at: null, seen: '', flash: [], spots: { p: [], m: [] } }); this.hint(''); },

  begin() { this.reset(); ratings.reset(); this.buttons({}); this.hint('Waiting for the player to go in'); },

  hint(words, tone = '') {
    clearTimeout(this.told);
    $('hint').textContent = words;
    $('hint').className = tone;
    if (tone) this.told = setTimeout(() => this.hint(this.asks()), 2200);
  },

  asks() { const act = this.picked && this.act(this.picked); return act ? act.spot : !this.plan ? 'Ask the player to go into Endless halls or The Colosseum' : ''; },

  act(k) { return ACTS[k]; },

  // Knappene lages når det er andre enn sist, og ellers endres bare tallene på dem.
  buttons(costs) {
    const shut = this.now?.o ?? {};
    const keys = ORDER.filter((k) => k in costs || k in shut);
    if (keys.join() !== this.seen) {
      this.seen = keys.join();
      $('acts').replaceChildren(...keys.map((k, i) => {
        const act = this.act(k);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = act.kind;
        b.dataset.k = k;
        b.innerHTML = `${act.icon}<span>${act.name}</span><em></em><kbd>${KEYS[i]}</kbd>`;
        b.onclick = () => this.press(k);
        return b;
      }));
    }
    const { now } = this;
    for (const b of $('acts').children) {
      const { k } = b.dataset;
      const wait = now?.c?.[k] ?? 0;
      const step = now?.u?.[k];
      const locked = !(k in costs);
      if (locked) b.dataset.locked = shut[k] ? people(shut[k]) : 'Done'; else delete b.dataset.locked;
      b.children[2].textContent = locked ? b.dataset.locked : `${costs[k] || 'Free'}${step === 1 ? ' · level 2' : ''}`;
      b.setAttribute('aria-pressed', this.picked === k);
      b.setAttribute('aria-disabled', locked || !now?.l || now.w < costs[k] || wait > 0);
      b.style.setProperty('--wait', Math.min(1, wait / 10));
    }
  },

  press(k) {
    const { now } = this;
    if (!now?.l) { this.hint('Not right now', 'bad'); return; }
    if (!(k in now.b)) { this.hint(now.o?.[k] ? `Get ${people(now.o[k])} people watching first` : 'They are as good as they get', 'bad'); return; }
    if (now.w < now.b[k]) { this.hint('Not enough budget yet', 'bad'); return; }
    if (now.c?.[k] > 0) { this.hint('Wait a moment', 'bad'); return; }
    if (this.act(k).spot) { this.picked = this.picked === k ? null : k; if (this.picked) eyes.aside(true); this.buttons(now.b); this.hint(this.asks()); return; }
    this.picked = null;
    this.send(k);
  },

  send(k, at) { tell({ a: 'gjor', k, ...(k === 'mutant' && app.strain && { s: app.strain }), ...at }, net.host); navigator.vibrate?.(12); },

  map(d) { this.plan = { ...d, doors: doorways(d) }; this.still = null; this.picked = null; this.spots = { p: [], m: [] }; this.hint(this.asks()); },

  state(d) {
    const was = this.now;
    this.now = d;
    app.watch(d);
    // Gangene styres på kartet. Alt annet er kortspillet, også ventingen og det som kommer etter sendingen.
    const want = d.g && !d.x && !spill.busy ? 'studio' : 'spill';
    if (document.body.dataset.page !== want) { page(want); if (want === 'studio') spill.rest(); else if (!spill.busy) spill.front(); }
    $('swap').hidden = !d.g || Boolean(d.x); // i kampene ligger bildet i hjørnet av kartet, se spill.js
    eyes.map(Boolean(d.g && d.x));
    if (d.k === 'ute' || !d.g) {
      eyes.shut(); if (this.plan || !was) { this.plan = null; this.still = null; this.picked = null; this.buttons({}); this.hint(this.asks()); } $('power').style.transform = `scaleX(${d.w / 100})`; return; }
    if (this.plan && this.plan.g !== d.g) this.plan = null; // det nye kartet er på vei
    $('floor').textContent = d.e;
    $('time').textContent = d.q ? 'RUN!' : `${Math.floor(d.t / 60)}:${String(d.t % 60).padStart(2, '0')}`;
    $('time').className = d.t <= 10 && !d.x ? 'short' : ''; // i arenaen teller klokka opp
    const what = $('floor').previousSibling; // ordet foran tallet
    if (what) what.textContent = d.x ? 'Wave' : 'Floor';
    $('lives').textContent = d.h;
    $('points').textContent = d.n;
    $('power').style.transform = `scaleX(${d.w / 100})`;
    $('power').parentElement.setAttribute('aria-valuenow', d.w);
    $('much').textContent = `BUDGET ${d.w}`;
    if (this.picked && !(this.picked in d.b)) this.picked = null;
    ratings.take(d, was);
    this.buttons(d.b);
    for (const list of ['p', 'm']) this.spots[list] = d[list].map((to, i) => { const old = this.spots[list][i]; return { to, x: old && Math.hypot(old.x - to[0], old.z - to[1]) < 6 ? old.x : to[0], z: old && Math.hypot(old.x - to[0], old.z - to[1]) < 6 ? old.z : to[1], a: old?.a ?? to[2] ?? 0 }; });
  },

  done(d) {
    if (this.picked === d.k) this.picked = null;
    if (!this.picked) eyes.aside(false);
    if (d.k === 'port') eyes.post({ gjor: 'port', r: d.r, l: d.l });
    if (Number.isFinite(d.x)) this.flash.push({ x: d.x, z: d.z, k: d.k, from: performance.now() });
    this.hint({ port: 'The gate is coming down', monster: 'It is on its way', lys: 'Lights out!', tid: `+${d.l ?? 10} seconds`, alarm: 'The plate is ready', lyd: 'They heard something', skall: 'Banana peel dropped', utlost: d.t ? 'It slipped!' : 'Somebody stepped on the alarm!', liv: 'Extra life dropped', mutant: 'Something is growing out there', roer: 'Iron pipe dropped', evne: 'Power card dropped', en: 'One more is on its way', raseri: 'They are ANGRY!', neste: 'The next wave is ready', venn: 'A friend is on the way', reklame: 'We will be right back!', jubel: 'They heard you!', fart: 'The monsters are faster now', sans: 'They see and hear better now' }[d.k] ?? '', 'good');
  },
};

// Seertallet regnes ut i spillet (verden/seertall.js). Her er tallet, kurven og grunnen.
const people = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : `${Math.round(n / 1000)}K`);
const whole = new Intl.NumberFormat('en-US');
const KEEPS = 90;  // sekunder kurven viser
const ratings = {
  shown: 0, to: 0, best: 0, dots: [], word: 0, since: 0,

  reset() { Object.assign(this, { shown: 0, to: 0, best: 0, dots: [], word: 0, since: 0 }); $('why').textContent = ''; },

  take(d, was) {
    if (!d.f) return;
    [this.to, this.best] = d.f;
    this.shown ||= this.to;
    const now = performance.now();
    if (now - this.since >= 480) { this.since = now; this.dots = [...this.dots.filter((p) => now - p[0] < KEEPS * 1000), [now, this.to]]; }
    if (d.y && d.y[0] !== this.word) {
      const [id, words, change] = d.y;
      this.word = id;
      $('why').textContent = `${change ? `${change > 0 ? '+' : '-'}${people(Math.abs(change))}  ` : ''}${words}`;
      $('why').className = change > 0 ? 'good' : change < 0 ? 'bad' : '';
    }
    // Ble noe åpnet nå?
    const fresh = was?.o && Object.keys(d.b).find((k) => was.o[k] > 0);
    if (fresh && ACTS[fresh]) { show.hint(`New: ${ACTS[fresh].name}!`, 'good'); setTimeout(() => { const b = $('acts').querySelector(`[data-k=${fresh}]`); b?.classList.add('fresh'); setTimeout(() => b?.classList.remove('fresh'), 4000); }); }
  },

  draw(delta) {
    this.shown += (this.to - this.shown) * (1 - Math.exp(-delta * 3));
    $('viewers').textContent = whole.format(Math.round(this.shown));
    const back = this.dots.at(-9) ?? this.dots[0];
    const way = back ? this.to / back[1] - 1 : 0;
    $('trend').dataset.way = way > 0.03 ? 'up' : way < -0.03 ? 'down' : 'flat';
    const sheet = $('curve');
    const dots = Math.min(3, devicePixelRatio || 1);
    const [w, h] = [Math.round(sheet.clientWidth * dots), Math.round(sheet.clientHeight * dots)];
    if (sheet.width !== w || sheet.height !== h) Object.assign(sheet, { width: w, height: h });
    const ink = sheet.getContext('2d');
    ink.clearRect(0, 0, w, h);
    if (this.dots.length < 2) return;
    // Samme trinn for hver dobling, ellers ser alt under en million helt flatt ut.
    const steps = this.dots.map((p) => Math.log2(p[1]));
    const [low, high] = [Math.min(...steps) - 0.3, Math.max(...steps, Math.min(...steps) + 1.5) + 0.3];
    const now = performance.now();
    const at = (p, i) => [w - ((now - p[0]) / (KEEPS * 1000)) * w, h - ((steps[i] - low) / (high - low)) * h];
    const tone = '#ffb02e';
    ink.beginPath();
    this.dots.forEach((p, i) => ink.lineTo(...at(p, i)));
    ink.lineTo(w, at(this.dots.at(-1), steps.length - 1)[1]);
    Object.assign(ink, { strokeStyle: tone, lineWidth: 3 * dots, lineJoin: 'round', lineCap: 'round' });
    ink.stroke();
    ink.lineTo(w, h);
    ink.lineTo(at(this.dots[0], 0)[0], h);
    Object.assign(ink, { globalAlpha: 0.2, fillStyle: tone });
    ink.fill();
    ink.globalAlpha = 1;
  },
};

// Det spilleren ser. Spillet tegnes i en ramme, se verden/tvblikk.js. Den hentes først når noen vil se, for den er tung for gamle mobiler.
// Knappen til det andre bildet har en liten utgave av det: gangene når du ser kartet, og kartet når du ser det spilleren ser.
const halls = Object.assign(new Image(), { src: '../verden/bilder/portal-uendelig-1.webp', alt: '' });
const small = Object.assign(document.createElement('canvas'), { width: 320, height: 200 });

// Siden begynner alltid på kartet, for noe av det man ser i brillene, er skummelt.
const eyes = {
  on: false, away: false, ground: '', ready: false, late: 0, corner: false, broken: 0, tries: 0, heardAt: 0,

  // I kampene er det en egen ramme i hjørnet av kartet, som står på av seg selv. I gangene velger man det med knappen.
  get frame() { return $(this.corner ? 'blikk' : 'eyes'); },
  map(corner) {
    if (this.corner !== corner) { this.shut(); this.corner = corner; }
    if (!corner || this.broken > performance.now()) return;
    const now = performance.now();
    if (this.on === spill.wantsEyes) { if (this.on && now - this.heardAt > 4000) { this.heardAt = now; this.ask(); } return; }
    this.heardAt = now;
    if (spill.wantsEyes) this.turn(true); else { this.shut(); this.ask(); }
  },
  post(what) { if (this.ground) this.frame.contentWindow?.postMessage(what, location.origin); },
  ask() { tell({ a: 'se', on: this.on }, net.host); },

  turn(on) {
    Object.assign(this, { on, away: false });
    show.picked = null;
    if (show.now?.b) show.buttons(show.now.b);
    this.ask();
    this.draw();
    show.hint(on && !this.ready ? 'Building the picture' : show.asks());
  },

  // Skal du peke på kartet, vises det så lenge.
  aside(away) { if (this.on && this.away !== away) { this.away = away; this.draw(); } },

  draw() {
    if (this.corner) { $('oyne').hidden = !this.on; $('oyne').classList.toggle('bygger', !this.ready); return; }
    const shown = this.on && !this.away;
    this.frame.hidden = !shown;
    $('swap').replaceChildren(shown ? small : halls, Object.assign(document.createElement('b'), { textContent: shown ? 'MAP' : 'THEIR EYES' }));
    $('swap').setAttribute('aria-pressed', shown);
    if (!shown) $('caught').hidden = true;
  },

  see(d) {
    if (this.filming) { this.heardAt = performance.now(); return; }
    if (!this.on) return;
    if (this.corner && canFilm()) reel.take(d);
    this.heardAt = performance.now();
    if (d.g !== this.ground) this.build(d);
    if (this.ready !== null) this.post({ syn: d });
    if (!this.corner) $('caught').hidden = !d.x || this.frame.hidden;
  },

  build({ g, y, v }) {
    const [place, seed, floor] = String(g).split(':');
    Object.assign(this, { ground: g, ready: false });
    spill.live(false);
    show.hint('Building the picture');
    clearTimeout(this.late);
    this.late = setTimeout(() => { if (!this.ready) this.fail(); }, 60000);
    // Jungelen i Build to survive er det tyngste stedet, så en mobil får den lette utgaven med en gang.
    this.frame.src = `../verden/tvblikk.html?${new URLSearchParams(place === 'uendelig' ? { tall: seed, etasje: floor, ape: y, nivaa: v } : { sted: g, ape: y, nivaa: v, ...((this.tries || (place === 'overlev' && matchMedia('(pointer: coarse)').matches)) && { light: '' }) })}`;
  },

  // Går det ikke i hjørnet av kartet, prøver den på nytt med den lette utgaven to ganger, og så en gang i minuttet.
  fail() {
    if (this.corner && !this.filming && ++this.tries % 3) { this.empty(); this.draw(); show.hint('Building the picture'); return; }
    this.broken = this.corner ? performance.now() + 60000 : 0;
    this.turn(false);
    this.empty();
    show.hint('This phone or computer cannot show it. Use the map', 'bad');
  },

  // De andre apene i rommet, uten den du ser gjennom.
  friend(m) { const seat = m.f ?? m.seat; if (this.on && this.ready && seat !== net.host && seat !== net.seat) this.post({ rom: m }); },

  heard({ blikk }) {
    if (blikk === 'feil') this.fail();
    if (blikk === 'kart' && this.ready && this.corner) { spill.live(true); net.line?.shown?.(); }
    if (blikk !== 'klar') return;
    this.ready = true;
    clearTimeout(this.late);
    this.draw();
    show.hint(show.asks());
    if (this.corner) this.post({ utsnitt: spill.cut });
    this.post({ rom: { ...net.hello, who: [...net.folk.values()].filter((p) => p.seat !== net.host && p.me?.tv !== 1) } });
  },

  // Lager en film av et øyeblikk i den samme rammen. Imens står kartet stille. Svarer med fila.
  film(clip, says) {
    if (this.filming) return Promise.reject(new Error('en om gangen'));
    return new Promise((ok, no) => {
      const ends = (then) => { clearTimeout(late); clearInterval(feeds); this.filming = null; if (this.on) this.ask(); else this.empty(); then(); };
      const late = setTimeout(() => ends(() => no(new Error('for sent'))), 180_000);
      const send = () => this.post({ film: { syns: clip.syns, at: clip.at, words: clip.words, gain: clip.gain } });
      if (!this.ready || this.ground !== clip.g) { this.corner = true; this.build(clip.syns[0][1]); }
      this.filming = (what) => { if (what.p !== undefined) says(what.p); else if (what.blob) ends(() => ok(what.blob)); else ends(() => no(new Error('gikk ikke'))); };
      let sent = false;
      const feeds = setInterval(() => { if (!this.ready) this.post({ syn: clip.syns[0][1] }); else if (!sent) { sent = true; send(); } }, 250);
    });
  },

  empty() { if (this.filming) return; clearTimeout(this.late); spill.live(false); if (this.ground) this.frame.src = 'about:blank'; Object.assign(this, { ground: '', ready: false }); },
  shut() { if (!this.on && !this.ground) return; this.empty(); Object.assign(this, { on: false, away: false }); this.draw(); },
};
addEventListener('message', ({ data, origin, source }) => { if (origin !== location.origin || source !== eyes.frame.contentWindow) return; if (data?.blikk) eyes.heard(data); if (data?.film) eyes.filming?.(data.film); });
$('swap').onclick = () => (eyes.on && eyes.away ? eyes.aside(false) : eyes.turn(!eyes.on));
eyes.draw();

// Åpningene en port kan stå i: vegg i begge ender, og gulv på begge sider. Som opening() i tvganger.js, som har det siste ordet.
function doorways(d) {
  const floor = (x, y) => (x < 0 || y < 0 || x >= d.w || y >= d.h ? 0 : Number(d.f[y * d.w + x]));
  const v = (x, y) => (x < 0 || y < 0 || x > d.w || y >= d.h ? 0 : Number(d.v[y * (d.w + 1) + x]));
  const o = (x, y) => (x < 0 || y < 0 || x >= d.w || y > d.h ? 0 : Number(d.o[y * d.w + x]));
  const out = [];
  for (let y = 0; y <= d.h; y++) for (let x = 0; x <= d.w; x++) {
    if (floor(x, y) === 1 && floor(x - 1, y) === 1 && !v(x, y) && (v(x, y - 1) || o(x, y) || o(x - 1, y)) && (v(x, y + 1) || o(x, y + 1) || o(x - 1, y + 1))) out.push([1, x + d.x0, y + d.y0]);
    if (floor(x, y) === 1 && floor(x, y - 1) === 1 && !o(x, y) && (o(x - 1, y) || v(x, y) || v(x, y - 1)) && (o(x + 1, y) || v(x + 1, y) || v(x + 1, y - 1))) out.push([0, x + d.x0, y + d.y0]);
  }
  return out;
}
const middle = ([v, x, y]) => (v ? [x * CELL, (y + 0.5) * CELL] : [(x + 0.5) * CELL, y * CELL]);

// --- Tegningen ---

// Passer hele kartet inn i skjermen. Punkter per meter, og hvor (0, 0) havner.
function fit() {
  const dots = Math.min(3, devicePixelRatio || 1);
  const [wide, high] = [canvas.clientWidth, canvas.clientHeight];
  if (canvas.width !== Math.round(wide * dots) || canvas.height !== Math.round(high * dots)) { canvas.width = Math.round(wide * dots); canvas.height = Math.round(high * dots); show.still = null; }
  const { plan } = show;
  if (!plan) return { dots, wide, high };
  const [w, h] = [plan.w * CELL, plan.h * CELL];
  const box = (x, y, bw, bh) => { const size = Math.min(bw / w, bh / h); return { dots, wide, high, size, left: x + (bw - w * size) / 2 - plan.x0 * CELL * size, top: y + (bh - h * size) / 2 - plan.y0 * CELL * size }; };
  // Beskjeden og bildet står øverst. Kartet ligger under dem, eller til venstre for bildet om det blir større der.
  const [swap, hint] = [$('swap'), $('hint')];
  const line = getComputedStyle(hint).position === 'fixed' ? 14 : hint.offsetTop + 32; // på mobil står beskjeden over skjermen
  const under = Math.max(line, swap.offsetTop + swap.offsetHeight + 8, 14);
  const [a, b] = [box(14, under, wide - 28, high - under - 14), box(14, line, (swap.offsetLeft || wide) - 28, high - line - 14)];
  return b.size > a.size ? b : a;
}

const CORNERS = [[[1, 0], [1, 1], [0, 1]], [[0, 0], [1, 1], [0, 1]], [[0, 0], [1, 0], [0, 1]], [[0, 0], [1, 0], [1, 1]]]; // gulvet som er igjen i en skrå rute

// Gulvet og veggene tegnes én gang for hvert kart.
function still(v) {
  const { plan } = show;
  const sheet = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
  const ink = sheet.getContext('2d');
  ink.setTransform(v.dots * v.size, 0, 0, v.dots * v.size, v.dots * v.left, v.dots * v.top);
  const { x0, y0, w, h } = plan;
  const floor = new Path2D();
  for (let i = 0; i < w * h; i++) {
    const kind = Number(plan.f[i]);
    const [x, y] = [(x0 + (i % w)) * CELL, (y0 + Math.floor(i / w)) * CELL];
    if (kind === 1) floor.rect(x - 0.02, y - 0.02, CELL + 0.04, CELL + 0.04);
    if (kind > 1) { CORNERS[kind - 2].forEach(([a, b], n) => floor[n ? 'lineTo' : 'moveTo'](x + a * CELL, y + b * CELL)); floor.closePath(); }
  }
  // Rommet lyser opp fra midten, og kanten av gulvet er mørk, så det ser ut som du kikker ned i det.
  const glow = ink.createRadialGradient((x0 + w / 2) * CELL, (y0 + h / 2) * CELL, 2, (x0 + w / 2) * CELL, (y0 + h / 2) * CELL, Math.max(w, h) * CELL * 0.62);
  glow.addColorStop(0, '#f3d8a2');
  glow.addColorStop(1, '#dcb676');
  ink.save();
  Object.assign(ink, { shadowColor: '#120a03', shadowBlur: 14 * v.dots, fillStyle: glow });
  ink.fill(floor);
  ink.restore();
  ink.save();
  ink.clip(floor);
  ink.strokeStyle = '#a8763a55';
  ink.lineWidth = 0.05;
  ink.beginPath();
  for (let x = x0 * CELL; x <= (x0 + w) * CELL; x += 1) { ink.moveTo(x, y0 * CELL); ink.lineTo(x, (y0 + h) * CELL); }
  for (let y = y0 * CELL; y <= (y0 + h) * CELL; y += 1) { ink.moveTo(x0 * CELL, y); ink.lineTo((x0 + w) * CELL, y); }
  ink.stroke();
  const [walls, secret] = [new Path2D(), new Path2D()];
  const line = (kind, ax, ay, bx, by) => { if (kind === '0') return; const p = kind === '2' ? secret : walls; p.moveTo(ax, ay); p.lineTo(bx, by); };
  for (let y = 0; y < h; y++) for (let x = 0; x <= w; x++) line(plan.v[y * (w + 1) + x], (x0 + x) * CELL, (y0 + y) * CELL, (x0 + x) * CELL, (y0 + y + 1) * CELL);
  for (let y = 0; y <= h; y++) for (let x = 0; x < w; x++) line(plan.o[y * w + x], (x0 + x) * CELL, (y0 + y) * CELL, (x0 + x + 1) * CELL, (y0 + y) * CELL);
  for (let i = 0; i < w * h; i++) { const k = Number(plan.f[i]); if (k > 1) { const [a, , c] = [[[1, 0], 0, [0, 1]], [[0, 0], 0, [1, 1]], [[1, 0], 0, [0, 1]], [[0, 0], 0, [1, 1]]][k - 2]; const [x, y] = [(x0 + (i % w)) * CELL, (y0 + Math.floor(i / w)) * CELL]; walls.moveTo(x + a[0] * CELL, y + a[1] * CELL); walls.lineTo(x + c[0] * CELL, y + c[1] * CELL); } }
  // Skyggen veggene kaster på gulvet.
  ink.translate(0.22, 0.42);
  Object.assign(ink, { strokeStyle: '#8a5c2a99', lineWidth: 0.55, lineCap: 'round' });
  ink.stroke(walls);
  ink.restore();
  // Veggene: en mørk side og en lys topp.
  for (const [colour, wide, down] of [['#150c04', 0.6, 0.3], ['#4c2a12', 0.52, 0], ['#a86a33', 0.24, -0.04]]) {
    ink.save();
    ink.translate(0, down);
    Object.assign(ink, { strokeStyle: colour, lineWidth: wide, lineCap: 'round' });
    ink.stroke(walls);
    ink.restore();
  }
  Object.assign(ink, { strokeStyle: '#4c2a12aa', lineWidth: 0.24, lineCap: 'butt' });
  ink.setLineDash([0.3, 0.3]);
  ink.stroke(secret);
  return sheet;
}

const disc = (x, y, r) => { pen.beginPath(); pen.arc(x, y, r, 0, Math.PI * 2); };

// Apen sett rett forfra, som på et klistremerke, så den er lett å finne.
const face = Object.assign(new Image(), { src: '../verden/bilder/side-acehode.webp' });
function ape({ x, z, a }, me, r) {
  if (me) {
    const cone = pen.createRadialGradient(x, z, 0, x, z, r * 5);
    cone.addColorStop(0, '#ff9d1fd0');
    cone.addColorStop(1, '#ff9d1f00');
    pen.fillStyle = cone;
    pen.beginPath();
    pen.moveTo(x, z);
    pen.arc(x, z, r * 5, Math.PI / 2 - a - 0.55, Math.PI / 2 - a + 0.55);
    pen.fill();
  }
  Object.assign(pen, { shadowColor: '#120a03', shadowBlur: 8, fillStyle: me ? '#ffb02e' : '#54822a' });
  disc(x, z, r * 1.32); pen.fill();
  Object.assign(pen, { shadowBlur: 0, fillStyle: '#fff2d4' });
  disc(x, z, r * 1.1); pen.fill();
  if (!face.naturalWidth) return;
  pen.save();
  disc(x, z, r * 1.1); pen.clip();
  pen.drawImage(face, x - r * 1.3, z - r * 1.06, r * 2.6, r * 2.6 * face.naturalHeight / face.naturalWidth);
  pen.restore();
}

const TINT = { kjempe: '#4a2a63', rask: '#1f6f9c', lyser: '#2f7a1c', gull: '#b97a08' };
function monster({ x, z, to }, r, t) {
  const hunting = to[2] === 1;
  if (to[3] === 'kjempe') r *= 1.3;
  if (to[3] === 'rask') r *= 0.8;
  if (hunting) { pen.strokeStyle = '#d3240c'; pen.lineWidth = r * 0.22; pen.globalAlpha = 0.65 + 0.35 * Math.sin(t / 260); disc(x, z, r * 1.62); pen.stroke(); pen.globalAlpha = 1; }
  Object.assign(pen, { shadowColor: '#120a03', shadowBlur: 8, fillStyle: hunting ? '#d3240c' : TINT[to[3]] ?? '#7c2f3e', strokeStyle: '#fff2d4', lineWidth: r * 0.18 });
  disc(x, z, r * 1.12); pen.fill();
  pen.shadowBlur = 0;
  pen.stroke();
  pen.fillStyle = '#fff2d4';
  pen.beginPath();
  pen.arc(x, z - r * 0.1, r * 0.58, Math.PI, 0);
  for (let i = 0; i <= 4; i++) pen.lineTo(x + r * 0.58 - i * r * 0.29, z + r * (i % 2 ? 0.4 : 0.66));
  pen.closePath();
  pen.fill();
  pen.fillStyle = '#331c0c';
  for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(x + s * r * 0.23, z - r * 0.08, r * 0.12, r * 0.18, 0, 0, Math.PI * 2); pen.fill(); }
}

// Alarmplaten og bananskallet.
function laid(x, z, r, peel) {
  Object.assign(pen, { strokeStyle: '#2a1807', lineWidth: 2.5 });
  if (!peel) { pen.fillStyle = '#5b625f'; disc(x, z, r * 0.85); pen.fill(); pen.stroke(); pen.fillStyle = '#ff3a22'; disc(x, z, r * 0.42); pen.fill(); return; }
  pen.fillStyle = '#ffcf33';
  for (let i = 0; i < 4; i++) { pen.save(); pen.translate(x, z); pen.rotate(i * Math.PI / 2 + 0.4); pen.beginPath(); pen.ellipse(r * 0.55, 0, r * 0.55, r * 0.24, 0, 0, 7); pen.fill(); pen.stroke(); pen.restore(); }
}

let last = 0;
function draw(t) {
  if (document.body.dataset.page !== 'studio') return;
  requestAnimationFrame(draw);
  const delta = Math.min(0.1, (t - last) / 1000);
  last = t;
  ratings.draw(delta);
  const v = show.view = fit();
  const { plan, now } = show;
  pen.setTransform(1, 0, 0, 1, 0, 0);
  pen.clearRect(0, 0, canvas.width, canvas.height);
  if (!plan || !now?.g) { snow(v, t); return; }
  const spot = [v.left, v.top, v.size].join();
  if (show.still?.spot !== spot) show.still = Object.assign(still(v), { spot }); // kartet flytter seg når plassen under beskjeden og bildet endres
  pen.globalAlpha = now.d ? 0.4 : 1;
  pen.drawImage(show.still, 0, 0);
  pen.globalAlpha = 1;
  pen.setTransform(v.dots, 0, 0, v.dots, 0, 0);
  const px = (x) => v.left + x * v.size;
  const py = (z) => v.top + z * v.size;
  const r = Math.max(9, Math.min(22, v.size * 0.85));
  // Portalen de skal til.
  const [ux, uy] = !plan.u ? [-99, -99] : [px((plan.u[0] + 0.5) * CELL), py((plan.u[1] + 0.5) * CELL)];
  const light = pen.createRadialGradient(ux, uy, 0, ux, uy, r * 2.6);
  light.addColorStop(0, '#4f9d2fdd'); light.addColorStop(1, '#4f9d2f00');
  pen.fillStyle = light; disc(ux, uy, r * 2.6); pen.fill();
  pen.fillStyle = '#3f8524'; disc(ux, uy, r * 1.25); pen.fill();
  Object.assign(pen, { strokeStyle: '#eaffc4', lineWidth: 3 });
  for (const k of [0.55, 0.95]) { pen.beginPath(); pen.arc(ux, uy, r * k, calm.matches ? 0 : (t / 900) * (k > 0.6 ? -1 : 1), (calm.matches ? 0 : (t / 900) * (k > 0.6 ? -1 : 1)) + 4.7); pen.stroke(); }
  // Åpningene du kan velge.
  const near = show.picked === 'port' && show.at ? nearest(show.at) : null;
  if (show.picked === 'port') for (const d of plan.doors) {
    const [x, z] = middle(d);
    const half = v.size * 0.72;
    const thick = Math.max(2, Math.min(5, v.size * 0.4));
    const on = d === near;
    Object.assign(pen, { strokeStyle: '#3a2110', lineWidth: (on ? 1.6 : 1) * thick + 3, lineCap: 'round' });
    pen.beginPath();
    if (d[0]) { pen.moveTo(px(x), py(z) - half); pen.lineTo(px(x), py(z) + half); } else { pen.moveTo(px(x) - half, py(z)); pen.lineTo(px(x) + half, py(z)); }
    pen.stroke();
    Object.assign(pen, { strokeStyle: on ? '#fff3b0' : '#ffc01f', lineWidth: (on ? 1.6 : 1) * thick });
    pen.stroke();
  }
  // Portene som er nede eller på vei ned.
  for (const [d, x, y, down, left] of now.r) {
    const [mx, mz] = middle([d, x, y]);
    const half = v.size;
    pen.save();
    pen.translate(px(mx), py(mz));
    if (d) pen.rotate(Math.PI / 2);
    pen.globalAlpha = down ? 1 : 0.5;
    Object.assign(pen, { shadowColor: '#120a03', shadowBlur: 8, fillStyle: '#5a3214' });
    pen.fillRect(-half, -4.5, half * 2, 9);
    pen.shadowBlur = 0;
    pen.beginPath(); pen.rect(-half, -4.5, half * 2, 9); pen.clip();
    pen.strokeStyle = '#ffb02e'; pen.lineWidth = 4;
    pen.beginPath(); for (let i = -half - 9; i < half + 9; i += 10) { pen.moveTo(i, 6); pen.lineTo(i + 9, -6); } pen.stroke();
    pen.restore();
    if (left) { Object.assign(pen, { font: '15px Caprasimo, Georgia, serif', textAlign: 'center', textBaseline: 'middle', fillStyle: '#fff', strokeStyle: '#000', lineWidth: 4, lineJoin: 'round' }); const [tx, tz] = [px(mx) + (d ? 16 : 0), py(mz) + (d ? 0 : -14)]; pen.strokeText(left, tx, tz); pen.fillText(left, tx, tz); }
  }
  // Stedene monstre er på vei til.
  for (const [x, z] of now.s) { Object.assign(pen, { strokeStyle: '#b32a12', lineWidth: 3 }); pen.setLineDash([5, 5]); disc(px(x), py(z), r * 1.1); pen.stroke(); pen.setLineDash([]); }
  for (const o of now.j ?? []) laid(px(o[0]), py(o[1]), r, o[2] === 1);
  const k = 1 - Math.exp(-delta * 8);
  for (const s of [...show.spots.m, ...show.spots.p]) { s.x += (s.to[0] - s.x) * k; s.z += (s.to[1] - s.z) * k; if (s.to.length > 2) s.a += Math.atan2(Math.sin(s.to[2] - s.a), Math.cos(s.to[2] - s.a)) * k; }
  for (const s of show.spots.m) monster({ ...s, x: px(s.x), z: py(s.z) }, r, calm.matches ? 0 : t);
  show.spots.p.forEach((s, i) => ape({ ...s, x: px(s.x), z: py(s.z) }, i === 0, r));
  // Der du trykket.
  show.flash = show.flash.filter((f) => t - f.from < 700);
  for (const f of show.flash) { const m = Math.max(0, (t - f.from) / 700); Object.assign(pen, { strokeStyle: ['liv', 'roer', 'venn', 'skall', 'evne'].includes(f.k) ? '#3f8524' : '#b32a12', lineWidth: 4, globalAlpha: 1 - m }); disc(px(f.x), py(f.z), 8 + 34 * m); pen.stroke(); pen.globalAlpha = 1; }
  if (now.z) banner(v, 'PAUSE');
  if (!$('eyes').hidden && t - glimpsed > 200) glimpse(v, t);
}

// Kartet i knappen, fem ganger i sekundet, mens du ser det spilleren ser.
let glimpsed = 0;
function glimpse(v, t) {
  glimpsed = t;
  const [w, h] = [show.plan.w * CELL * v.size + 16, show.plan.h * CELL * v.size + 16];
  const size = Math.min(small.width / w, small.height / h);
  const ink = small.getContext('2d');
  ink.clearRect(0, 0, small.width, small.height);
  ink.drawImage(canvas, (v.left + show.plan.x0 * CELL * v.size - 8) * v.dots, (v.top + show.plan.y0 * CELL * v.size - 8) * v.dots, w * v.dots, h * v.dots, (small.width - w * size) / 2, (small.height - h * size) / 2, w * size, h * size);
}

function banner(v, words) { Object.assign(pen, { font: '40px Caprasimo, Georgia, serif', textAlign: 'center', textBaseline: 'middle', fillStyle: '#ffd97a', strokeStyle: '#2a1807', lineWidth: 9, lineJoin: 'round' }); pen.strokeText(words, v.wide / 2, v.high / 2); pen.fillText(words, v.wide / 2, v.high / 2); }

// Ingen sending ennå: rolige striper, ikke flimmer.
function snow(v, t) {
  pen.setTransform(v.dots, 0, 0, v.dots, 0, 0);
  for (let y = 0; y < v.high; y += 6) { pen.fillStyle = `rgba(255, 223, 156, ${0.04 + 0.03 * Math.sin(y / 38 - (calm.matches ? 0 : t / 1100))})`; pen.fillRect(0, y, v.wide, 3); }
}

// --- Fingre, mus og taster ---

const nearest = ([x, z]) => { let best = null; let far = 2.6; for (const d of show.plan.doors) { const m = middle(d); const f = Math.hypot(m[0] - x, m[1] - z); if (f < far) [best, far] = [d, f]; } return best; };
const place = (e) => { const v = show.view; const box = canvas.getBoundingClientRect(); return [(e.clientX - box.left - v.left) / v.size, (e.clientY - box.top - v.top) / v.size]; };
canvas.addEventListener('pointermove', (e) => { if (show.plan && show.view?.size) show.at = place(e); });
canvas.addEventListener('pointerleave', () => { show.at = null; });
canvas.addEventListener('pointerup', (e) => {
  if (!show.plan || !show.view?.size) return;
  const { picked } = show;
  if (!picked) { show.hint('Pick a button first', 'bad'); return; }
  let [x, z] = place(e);
  if (picked === 'port') { const d = nearest([x, z]); if (!d) { show.hint('Tap one of the yellow openings', 'bad'); return; } [x, z] = middle(d); }
  if (e.pointerType !== 'mouse') show.at = null;
  show.send(picked, { x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
});
addEventListener('keydown', (e) => {
  if (document.body.dataset.page !== 'studio' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Escape' && show.picked) { show.picked = null; show.buttons(show.now.b); show.hint(''); }
  if (KEYS.includes(e.key)) $('acts').children[KEYS.indexOf(e.key)]?.click();
});

const cells = [...document.querySelectorAll('.code i')];
const ready = () => {
  const { value } = $('code');
  $('go').disabled = value.length !== 6;
  cells.forEach((cell, i) => { cell.textContent = value[i] ?? ''; cell.className = i === Math.min(5, value.length) ? 'at' : ''; });
};
$('code').addEventListener('input', (e) => { e.target.value = digits(e.target.value); $('problem').textContent = ''; ready(); });
$('form').addEventListener('submit', (e) => {
  e.preventDefault();
  if ($('go').disabled) return;
  play('foresporsel');
  $('code').blur();
  Object.assign(net, { code: $('code').value, tries: 0, ape: null });
  waits('Calling the studio', '');
  join();
});
// Uten noen i brillene. Se alene.js.
let hush = 0;
const called = (kind) => { for (const k of [`a_${kind}`, `b_${kind}`]) { try { return nameOfCard(k); } catch { /* ikke det slaget */ } } return 'monster'; };
function bubble({ name, words, kind, long }) {
  const box = $('replikk');
  box.innerHTML = '<b></b><span></span>';
  box.firstChild.textContent = name;
  box.lastChild.textContent = words.replace('{m}', () => called(kind));
  box.hidden = false;
  clearTimeout(hush);
  hush = setTimeout(() => { box.hidden = true; }, long ? 6000 : 3500);
}
// --- Menyen ---
// Ett valg om gangen: hjem, så kode eller sted, så ape. Tilbakeknappen på telefonen går ett steg tilbake, akkurat som Back.
const STEPS = { hjem: null, kode: 'hjem', sted: 'hjem', ape: 'sted' };
function step(to, walks = false) {
  if (!Object.hasOwn(STEPS, to)) return;
  const was = document.body.dataset.steg;
  document.body.dataset.steg = to;
  if (to !== 'kode') $('problem').textContent = '';
  if (to === 'hjem') { early.line?.close(); early.line = null; net.ape = null; }
  if (walks && was !== to) { history.pushState({ steg: to, from: was }, ''); scrollTo(0, 0); $(to === 'kode' ? 'code' : 'kode').focus?.({ preventScroll: true }); } else history.replaceState({ steg: to }, '');
}
addEventListener('popstate', ({ state }) => { if (document.body.dataset.page === 'kode') { net.ape = null; step(state?.steg ?? 'hjem'); } });
$('steder').innerHTML = PLACES.map(({ k, name, says, picture }) => `<button type="button" data-alene="${k}"><img src="../verden/bilder/${picture}.webp" alt=""><b>${name}</b><span>${says}</span></button>`).join('');
$('apene').innerHTML = APES.map(({ k, name, says }) => `<button type="button" data-ape="${k}"><img src="../verden/bilder/side-${k}.webp" alt=""><b>${name}</b><span>${says}</span></button>`).join('');
$('kode').addEventListener('click', (e) => {
  const b = e.target.closest('[data-til], [data-alene], [data-ape]');
  if (!b) return;
  if (b.dataset.til) { if (b.classList.contains('back')) { if (history.state?.from === b.dataset.til) history.back(); else step(b.dataset.til); } else step(b.dataset.til, true); return; }
  if (b.dataset.alene) { prepare(b.dataset.alene); step('ape', true); return; }
  Object.assign(net, { ape: b.dataset.ape, tries: 0 });
  const part = early.line?.built ? 0.95 : 0.8 * (early.line?.done ?? 0);
  waits(`${b.querySelector('b').textContent} is getting ready`, '');
  progress(part);
  join();
});
$('leave').onclick = () => stop();
$('quit').onclick = () => stop();
$('mine').onclick = () => { page('spill'); spill.cards(); };
step(asked.has('kode') ? 'kode' : location.hash === '#alene' ? 'sted' : 'hjem');
if (!navigator.connection?.saveData) addEventListener('load', () => setTimeout(() => ahead(() => document.body.dataset.page === 'kode' && !early.line && !document.hidden).catch(() => { /* da hentes det når stedet er valgt */ }), 300));
if (asked.has('kode')) $('code').value = digits(asked.get('kode')); // lenken i en melding eller en QR-kode kan ha koden med
ready();
