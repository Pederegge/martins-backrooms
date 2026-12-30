// Måleren: hvor det hakker, og hvor mye som er ledig, på hver bane. Fila lastes bare når den er slått på fra forsiden.
// Alt blir liggende i nettleseren og sendes ingen steder.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { PLACES } from './lagret.js';
import { MODES } from './moduser.js';
import { RATE } from './skarphet.js';
import { LIGHT } from './svake.js';

const STORE = 'chimps.maaler';
const PART = 0.5;           // millisekunder i hver søyle når vi teller hvor lang tid bildene tok
const PARTS = 80;
const LONGEST = 5000;       // et opphold som er lengre enn dette, er ikke hakking
const SETTLE = 1000;        // det første sekundet på en bane hører til lastingen
const CLIMB = 20_000;       // så lenge får skarpheten på å finne nivået sitt
const EVERY = 30_000;       // så ofte lagres tallene mens du spiller
const ASK = 10;             // skjermkortet spørres om tiden på hvert tiende bilde
const SHOWN = 1000;         // så ofte skifter tallene foran deg
const LEVELS = 4;           // trinnene i skarphet.js
const WORST = 2;            // så mange av de lengste stoppene huskes på hver bane
const KEPT = 3;             // så mange eldre utgaver av spillet huskes, så en ny utgave midt på dagen ikke sletter noe
const FULL = 0.8;           // bruker koden mer av tiden enn dette, er det den som er for treg

const NAMES = { ...PLACES, ...Object.fromEntries(MODES.map((m) => [m.key, m.name])), 'martins-kart': 'Lobby and halls' };

const fresh = (name) => ({ name, time: 0, frames: 0, lost: 0, byCode: 0, stops: 0, long: 0, load: 0, code: Array(PARTS).fill(0), card: Array(PARTS).fill(0), calls: 0, tris: 0, levels: Array(LEVELS).fill(0), flat: 0, spots: {}, worst: [] });

function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(STORE));
    return all?.places ? all : null;
  } catch {
    return null;
  }
}

const count = (list, ms) => { list[Math.min(PARTS - 1, Math.floor(ms / PART))]++; };

// Tiden som 95 av 100 bilder holder seg under. Null når ingenting er målt.
function most(list) {
  const all = list.reduce((a, b) => a + b, 0);
  let sum = 0;
  for (let i = 0; i < list.length; i++) {
    sum += list[i];
    if (all && sum >= all * 0.95) return (i + 1) * PART;
  }
  return null;
}

// --- Tallene foran øynene ---

const LETTERS = '0123456789 fpsto';
const LONG = 18;

// Bokstavene tegnes én gang. Etterpå flyttes bare hjørnene, så ingen bilder må sendes til skjermkortet mens du spiller.
function makeBoard() {
  const canvas = Object.assign(document.createElement('canvas'), { width: LETTERS.length * 32, height: 48 });
  const pen = canvas.getContext('2d');
  pen.font = '700 40px ui-monospace, monospace';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.lineWidth = 7;
  pen.fillStyle = '#fff';
  [...LETTERS].forEach((c, i) => { pen.strokeText(c, i * 32 + 16, 25); pen.fillText(c, i * 32 + 16, 25); });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.BufferGeometry();
  const [wide, high] = [0.026, 0.039];
  const position = [];
  const index = [];
  for (let i = 0; i < LONG; i++) {
    const x = (i - LONG / 2) * wide;
    position.push(x, 0, 0, x + wide, 0, 0, x + wide, high, 0, x, high, 0);
    index.push(...[0, 1, 2, 0, 2, 3].map((k) => i * 4 + k));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(LONG * 8), 2));
  g.setIndex(index);
  const board = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false, fog: false }));
  board.position.set(0, -0.62, -1.5);
  board.renderOrder = 1002;
  board.frustumCulled = false;
  return board;
}

function writeBoard(board, text, colour) {
  const { uv } = board.geometry.attributes;
  const line = text.padStart(Math.ceil((LONG + text.length) / 2)).padEnd(LONG);
  for (let i = 0; i < LONG; i++) {
    const at = LETTERS.indexOf(line[i]) / LETTERS.length;
    const end = at + 1 / LETTERS.length;
    uv.setXY(i * 4, at, 0);
    uv.setXY(i * 4 + 1, end, 0);
    uv.setXY(i * 4 + 2, end, 1);
    uv.setXY(i * 4 + 3, at, 1);
  }
  uv.needsUpdate = true;
  board.material.color.set(colour);
}

// --- Målingen ---

export class Meter {
  // build er utgaven av spillet. Er den ny, begynner tellingen forfra, og det gamle legges nederst.
  // Med quiet står det ingen tall foran øynene, så de ikke forstyrrer den som prøver spillet.
  constructor(game, build = () => '', quiet = false) {
    Object.assign(this, { game, build });
    this.all = readAll();
    this.board = makeBoard();
    this.board.visible = !quiet;
    game.camera.add(this.board);
    this.gl = game.renderer.getContext();
    this.clock = this.gl.getExtension('EXT_disjoint_timer_query_webgl2'); // finnes ikke på alle brillene
    this.turn = 0;
    this.saved = 0;
    this.rest();
    this.start();
  }

  // Ingenting skal telles fra forrige bilde til det neste.
  rest() {
    this.last = null;
    this.work = null;
    this.shown = { time: 0, frames: 0, stops: 0 };
  }

  // Noen begynner å spille. Flere kan spille etter hverandre, og hver får sin egen linje.
  start() {
    this.renew();
    this.run = { at: Date.now(), time: 0, lost: 0, stops: 0, long: 0, place: '' };
    this.key = null;
    this.loading = 0;
  }

  // Tallene for denne utgaven av spillet.
  renew() {
    const build = this.build() && `${this.build()}${LIGHT ? ' light' : ''}`; // den lette utgaven telles for seg
    if (this.all && build && this.all.build && this.all.build !== build) {
      const older = [[this.all.build, ...details(this.all)].join('\n'), ...(this.all.older ?? [])].slice(0, KEPT);
      this.all = { places: {}, runs: [], older };
    }
    this.all ??= { places: {}, runs: [], older: [] };
    if (build) this.all.build = build;
  }

  begin(now) {
    const { game } = this;
    const { info } = game.renderer;
    // Speilet og gjenskinnet tegnes for seg selv i det samme bildet, og de skal telle med.
    info.autoReset = false;
    info.reset();
    this.now = now;
    const gap = this.last === null ? 0 : now - this.last;
    this.last = now;
    if (gap > 0 && gap < LONGEST) this.note(gap);
    this.work = null; // et bilde som ikke blir ferdig, har ingen tid
    if (now - this.saved > EVERY) this.save();
  }

  // Banen du er på. Filmene har sin egen linje, for der er alt annerledes.
  place() {
    const { bane, trip } = this.game;
    const film = trip?.kind === 'slutt' && !trip.free;
    const key = `${bane.key ?? 'eget'}${film ? ' film' : ''}`;
    if (key !== this.key || bane !== this.bane) Object.assign(this, { key, bane, since: 0, settled: 0 });
    return (this.all.places[key] ??= fresh(`${NAMES[bane.key] ?? bane.name}${film ? ', film' : ''}`));
  }

  note(gap) {
    const { game } = this;
    const { trip } = game;
    // I tunnelen mellom to baner lastes det. Det lengste oppholdet der hører til banen du kommer til.
    if (game.travelling || (trip && trip.kind !== 'slutt' && !trip.free)) {
      this.loading = Math.max(this.loading ?? 0, gap);
      this.settled = 0;
      return;
    }
    const p = this.place();
    const { run } = this;
    this.settled += gap;
    if (this.settled < SETTLE) {
      this.loading = Math.max(this.loading ?? 0, gap);
      return;
    }
    if (this.loading) {
      p.load = Math.max(p.load, Math.round(this.loading));
      this.loading = 0;
    }
    const rate = (game.inVR && game.renderer.xr.getSession()?.frameRate) || (game.inVR ? RATE : 60);
    const usual = 1000 / rate;
    this.all.rate = rate;
    const lost = Math.max(0, Math.round(gap / usual) - 1);
    if (!run.time) this.all.runs.push(run); // den som snur på forsiden, teller ikke
    run.time += gap;
    run.lost += lost;
    run.stops += lost > 1;
    run.long = Math.max(run.long, Math.round(gap));
    run.place = p.name;
    p.time += gap;
    p.frames++;
    p.long = Math.max(p.long, Math.round(gap));
    if (this.work !== null) count(p.code, this.work);
    p.calls = Math.max(p.calls, this.calls ?? 0);
    p.tris = Math.max(p.tris, this.tris ?? 0);
    this.since += gap;
    if (game.inVR && game.sharp.able && this.since > CLIMB) {
      p.levels[game.sharp.step] += gap;
      if (!game.sharp.fine) p.flat += gap;
    }
    if (lost) this.late(p, gap, lost, usual);
    this.show(gap, lost, rate);
  }

  // Et bilde kom for sent. Hvor du var, og om det var koden eller skjermkortet som brukte tiden.
  late(p, gap, lost, usual) {
    const { head, monsters = [] } = this.game;
    p.lost += lost;
    if (this.work > usual * FULL) p.byCode += lost;
    const at = `${Math.floor(head.x / CELL)},${Math.floor(head.z / CELL)}`;
    p.spots[at] = (p.spots[at] ?? 0) + lost;
    if (lost < 2) return; // ett bilde for lite merkes nesten ikke
    p.stops++;
    this.shown.stops++;
    if (p.worst.length === WORST && p.worst.at(-1).ms >= gap) return;
    p.worst.push({ ms: Math.round(gap), code: Math.round(this.work), at, after: Math.round(this.since / 1000), monsters: monsters.filter((m) => m.root.visible).length });
    p.worst.sort((a, b) => b.ms - a.ms);
    p.worst.length = Math.min(p.worst.length, WORST);
  }

  show(gap, lost, rate) {
    const s = this.shown;
    s.time += gap;
    s.frames++;
    if (s.time < SHOWN) return;
    const fps = Math.min(Math.round(rate), Math.round((s.frames * 1000) / s.time));
    const text = `${fps} fps  ${s.stops} stop`;
    const colour = s.stops ? '#ff6a4d' : fps < rate * 0.96 ? '#ffd24a' : '#7dff9a';
    if (text !== this.text) writeBoard(this.board, this.text = text, colour);
    this.shown = { time: 0, frames: 0, stops: 0 };
  }

  // Rett før og rett etter at bildet tegnes.
  draw() {
    const { clock, gl } = this;
    if (!clock) return;
    if (this.waiting) {
      if (!gl.getQueryParameter(this.waiting, gl.QUERY_RESULT_AVAILABLE)) return;
      const ms = gl.getQueryParameter(this.waiting, gl.QUERY_RESULT) / 1e6;
      if (!gl.getParameter(clock.GPU_DISJOINT_EXT) && ms > 0 && this.asked) count(this.asked.card, ms);
      gl.deleteQuery(this.waiting);
      this.waiting = null;
    }
    if (++this.turn % ASK || !this.key || this.settled < SETTLE) return;
    this.asked = this.all.places[this.key];
    this.asking = gl.createQuery();
    gl.beginQuery(clock.TIME_ELAPSED_EXT, this.asking);
  }

  end() {
    if (this.asking) {
      this.gl.endQuery(this.clock.TIME_ELAPSED_EXT);
      this.waiting = this.asking;
      this.asking = null;
    }
    const { calls, triangles } = this.game.renderer.info.render;
    this.calls = calls;
    this.tris = triangles;
    this.work = performance.now() - this.now;
  }

  save() {
    this.saved = this.now ?? 0;
    if (!this.all) return;
    if (this.game.inVR) {
      const size = this.game.renderer.getDrawingBufferSize(new THREE.Vector2());
      this.all.size = `${size.x}x${size.y}`;
      this.all.rates = [...(this.game.renderer.xr.getSession()?.supportedFrameRates ?? [])].join(' ');
    }
    this.all.device = /Quest \w+/.exec(navigator.userAgent)?.[0] ?? 'Screen';
    try { localStorage.setItem(STORE, JSON.stringify(this.all)); } catch { /* da finnes tallene bare til siden lukkes */ }
  }

  wipe() {
    this.all = null;
    try { localStorage.removeItem(STORE); } catch { /* ingenting å slette */ }
  }

  dispose() {
    this.game.camera.remove(this.board);
    this.board.geometry.dispose();
    this.board.material.map.dispose();
    this.board.material.dispose();
    this.game.renderer.info.autoReset = true;
  }
}

// --- Oppsummeringen på forsiden ---

const free = (ms, usual) => (ms === null ? null : Math.max(0, Math.round(100 - (100 * ms) / usual)));
const SEEN = 3000; // var du der kortere enn dette, sier tallene ingenting
const spotOf = (p) => Object.entries(p.spots).sort((a, b) => b[1] - a[1])[0];

// Hvordan det gikk på én bane.
function judge(p, rate) {
  const usual = 1000 / rate;
  const share = p.lost / (p.frames + p.lost);
  const seen = p.levels.reduce((a, b) => a + b, 0);
  const level = seen ? p.levels.reduce((sum, ms, i) => sum + ms * (i + 1), 0) / seen : null;
  const card = free(most(p.card), usual);
  const heavy = share > 0.02;
  // Uten klokke i skjermkortet er skarpheten det vi har å gå etter. Den går opp så lenge det er plass.
  const graphics = card !== null ? `${card}% free` : level === null ? '?' : heavy && p.byCode < p.lost / 2 ? 'too heavy' : level > 3.7 ? 'room left' : level > 2 ? 'nearly full' : 'full';
  return { share, level, heavy, graphics, fps: Math.min(rate, (p.frames * 1000) / p.time), code: free(most(p.code), usual), byCode: p.byCode >= p.lost / 2 };
}

// Det som trengs for å finne stedet i koden, og én linje for hver som har spilt.
function details(all) {
  const rate = Math.round(all.rate);
  const places = Object.values(all.places).filter((p) => p.time > SEEN).map((p) => {
    const { share, level } = judge(p, rate);
    const spot = spotOf(p);
    return [`${p.name}: ${Math.round(p.time / 1000)} s`, `${p.calls} calls`, `${Math.round(p.tris / 1000)}k tri`, `lost ${(share * 100).toFixed(1)}%`, level && `sharp ${level.toFixed(1)}/4`, p.flat > 1000 && 'flat', `load ${p.load}`, spot && `at ${spot[0]} x${spot[1]}`, ...p.worst.map((w) => `${w.ms}/${w.code} ms at ${w.at} after ${w.after} s, ${w.monsters} m`)].filter(Boolean).join(' · ');
  });
  const runs = all.runs.map((r, i) => `Player ${i + 1}, ${new Date(r.at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}: ${(r.time / 60_000).toFixed(1)} min, ${r.stops} stops, longest ${r.long} ms, ended at ${r.place}`);
  return [...places, ...runs];
}

export function report() {
  const box = document.createElement('div');
  const add = (tag, text, to = box) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; };
  const all = readAll();
  const places = Object.values(all?.places ?? {}).filter((p) => p.time > SEEN);
  if (!places.length) {
    add('p', 'The meter is on. Play, then come back here.');
    return box;
  }
  const rate = Math.round(all.rate);
  const judged = places.map((p) => ({ p, j: judge(p, rate) }));
  const bad = judged.filter(({ j }) => j.heavy).sort((a, b) => b.j.share - a.j.share)[0];
  add('p', bad ? `Heaviest: ${bad.p.name}. ${Math.round(bad.j.fps)} of ${rate} pictures a second. Most likely the ${bad.j.byCode ? 'code' : 'graphics'}.` : `It ran well everywhere you went. ${rate} pictures a second.`);
  const table = add('table', '');
  const head = add('tr', '', table);
  for (const name of ['', `of ${rate}`, 'Stops', 'Longest', 'Code', 'Graphics']) add('th', name, head);
  for (const { p, j } of judged) {
    const row = add('tr', '', table);
    row.className = j.heavy ? 'bad' : '';
    for (const text of [p.name, Math.round(j.fps), p.stops, `${p.long} ms`, `${j.code ?? '?'}% free`, j.graphics]) add('td', text, row);
  }
  add('pre', [[all.device, all.size, all.rates && `${all.rates} Hz`, all.build].filter(Boolean).join(' · '), ...details(all), ...(all.older ?? []).map((text) => `\n${text}`)].join('\n'));
  return box;
}
