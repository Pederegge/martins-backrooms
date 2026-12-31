// Regnskapet mellom banene: det du fant, tiden, vennene og poengene, linje for linje. Så renner poengene over i summen din, og apen din tar et steg på kartet.
// Det kommer i mørket når du er på vei mellom to baner, før noe av det nye stedet eller en film vises. A, Enter eller mellomrom gjør tellingen ferdig, og én gang til går videre.
// Tavla henger stille i rommet foran deg. Den følger ikke hodet, men svinger rolig etter hvis du snur deg bort.
import { named } from './handkontroll.js';
import * as THREE from 'three';
import { APES, homeApe } from '../monstre/valgt.js';
import { canvasTexture } from './kosmos.js';
import { PLACES } from './lagret.js';
import { ORDER as ALL } from './lett.js';
import { LeafRoom } from './loevrom.js';
import { MODES, clock } from './moduser.js';
import { ICE, glowing, pane, slot } from './lysramme.js';
import { ladderBar, levelOf } from './nivaaer.js';
import { NUGGETS, SECRETS, bonusOpen, isBonus } from './skjult.js';
import { foundIn } from './nuggets.js';
import { EXTRAS } from './satser.js';
import { LISTS } from './toppliste.js';
import { MONO } from './teknikk.js';
import { THEMES } from './tema.js';
import { OPINIONS } from './feilord.js';
import { PACKS, SHELF, TROPHIES } from './varer.js';
import { picture as shopPicture, sheetOf } from './rombilder.js';
import { asks, report } from './varsel.js';

const [W, H] = [1024, 1024];
const WIDE = 1.5;                       // meter
const BELOW = [0.03, 0.2];              // så langt under øynene midten av den henger, på skjermen og i brillene
const [AWAY, CLOSE] = [1.9, 1.3];       // så langt foran deg den henger i brillene, og på skjermen
const [TURNED, SWING] = [0.7, 2.5];     // snur du deg mer enn dette, i radianer, kommer den etter
const [LEVEL, DOWN] = [0.12, 0.8];      // ser du mer ned enn dette, kommer den etter, men aldri lenger ned enn hit
const [IN, OUT] = [0.35, 0.3];          // sekunder den bruker på å komme og gå
const [FIRST, APART, COUNTS] = [0.45, 0.62, 0.42]; // når den første linja kommer, hvor lenge det er til den neste, og hvor lenge den teller
const [POUR, STEP, STAYS] = [1.3, 0.8, 5];         // sekunder poengene renner over i summen, steget på kartet tar, og tavla står til slutt
const TICK = 0.07;                      // sekunder mellom hvert klakk
export const [GOLD, CREAM, LEAF] = ['#ffd35c', '#e8f7ff', '#7dffb8'];
const PATIENCE = 6000;                   // millisekunder den neste banen får til når tavla er ferdig
const LOOKS = 1.5;                       // og så mye lenger når du har fått en ting
const [MORE, ANSWERS] = [190, 7];        // spør vi hva du syntes: så mye høyere er tavla, i punkter, og så lenge står den
const CHOICES = Object.entries(OPINIONS);
const BRIEF = 3;                        // og så lenge etter en modus, der det er mindre å lese
const ORDER = ALL.filter((key) => key !== 'storm'); // stormen er andre halvdel av ruinbyen, og har ikke noe eget regnskap
// Jungelen rundt deg, lavt bak tellingen: når lyden kommer, hvilken, hvor sterk den er, og hvor den er i forhold til deg.
const NIGHT = 0.4;
const CALLS = [[1.6, 'blader', 0.3, [-3.5, -0.4, 2]], [4.4, 'sjimp-rop', 0.12, [9, 3, -12]]];
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // trinnene i melodien, i halvtoner
// Klangen i tellingen: trinnene, hvor mye høyere enn G den ligger, og tonene til slutt.
// Midt i historien går den i a moll, som den mørke musikken under. Den skal høres like tydelig der: Peder har savnet den to ganger.
const GLAD = { scale: SCALE, up: 5, ends: [5, 9, 12, 17, 12, 17] };
const GRIM = { scale: [0, 3, 5, 7, 10, 12, 15, 17, 19], up: 2, ends: [2, 5, 9, 14, 9, 14] };
const [TICKS, LANDS, POURS, ENDS] = [0.07, 0.15, 0.1, 0.16]; // hvor sterke de er: klakkene, linja som er talt, poengene som renner over, og fanfaren
const UNDER = [0.4, 0.22];               // så mye av musikken og av lydene i rommet er igjen mens det telles. Bølger, regn og sirisser druknet tellingen

const clamp = THREE.MathUtils.clamp;
const smooth = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

// En tone fra en gammel spillkonsoll: en smal firkantbølge med en ren tone under. Lydene lages her og trenger ingen fil.
// De må ligge høyt nok til at de små høyttalerne i brillene får dem med, og går rett til bryteren for lyd, så verken en ny bane som tones inn, eller en film kan gjøre dem stille.
let pulse = null;
const BREAK = [0.25, 24];                // hvor stor del av bølgen som er oppe, og hvor mange overtoner den har
export function knock(sound, step, level = 0.12, long = 0.12, wait = 0) {
  const { context, volume } = sound ?? {};
  if (!context || context.state !== 'running') return;
  if (pulse?.context !== context) {
    const real = new Float32Array(BREAK[1]).map((_, n) => (n ? (2 / (n * Math.PI)) * Math.sin(n * Math.PI * BREAK[0]) : 0));
    pulse = { context, wave: new PeriodicWave(context, { real, imag: new Float32Array(BREAK[1]) }) };
  }
  const at = context.currentTime + wait;
  const frequency = 392 * 2 ** (step / 12);
  const gain = new GainNode(context, { gain: 0 });
  gain.gain.setValueAtTime(0, at);
  gain.gain.linearRampToValueAtTime(level, at + 0.004);
  gain.gain.setValueAtTime(level, at + long * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + long);
  gain.connect(volume);
  for (const tone of [new OscillatorNode(context, { type: 'custom', periodicWave: pulse.wave, frequency }), new OscillatorNode(context, { type: 'triangle', frequency })]) {
    tone.connect(gain);
    tone.start(at);
    tone.stop(at + long + 0.02);
  }
}

// --- Det kortet i rundetavle.js og tavla her har felles ---

export const ladder = (t) => SCALE[Math.min(SCALE.length - 1, Math.floor(t * SCALE.length))];
export const count = (n, t) => Math.round(n * smooth(clamp(t, 0, 1)));

// Teksten på tavlene, med et svakt skjær i sin egen farge.
export function words(pen, text, x, y, size, colour, align = 'left', room = 900) {
  glowing(pen, colour, size * 0.3, () => {
    pen.font = `800 ${size}px ${MONO}`;
    Object.assign(pen, { textAlign: align, textBaseline: 'middle', fillStyle: colour });
    pen.fillText(text, x, y, room);
  });
}

// Nivået ditt, og hvor langt det er til det neste, mens poengene renner over. Svarer med om du kom et nivå opp.
export function climb(pen, sum, t, { x, y, wide, size }) {
  const level = ladderBar(pen, sum.earned - sum.points + Math.round(sum.points * t), { x, y, wide, size, write: (...what) => words(pen, ...what) });
  return level > levelOf(sum.earned - sum.points);
}
export const climbs = (sum) => levelOf(sum.earned) > levelOf(sum.earned - sum.points);

// Bildene av varene: de som selges for seg, de som hører til en pakke, og de som bare kan vinnes.
const picture = (name) => Object.assign(new Image(), { src: new URL(`bilder/${name}.webp`, import.meta.url).href });
export const icons = () => ({ shelf: picture('butikk-2'), packs: picture('pakker'), won: picture('trofeer-1'), get complete() { return this.shelf.complete && this.packs.complete && this.won.complete; } });
const [ACROSS, TILE] = [5, 192];
const COLUMN = { pack: 0, suit: 1, hat: 1, blade: 2, trail: 3, build: 4 }; // i pakker.webp har hver pakke sin rad

// Bildet av en vare, og hvor det er på arket.
export function tileOf({ shelf, packs, won }, good) {
  const row = PACKS.findIndex((p) => p.id === (good.pack ?? good.id));
  const list = TROPHIES.includes(good) ? TROPHIES : SHELF;
  const at = list.indexOf(good);
  const [sheet, x, y] = row >= 0 ? [packs, COLUMN[good.slot], row] : [list === SHELF ? shelf : won, at % ACROSS, Math.floor(at / ACROSS)];
  return (row >= 0 || at >= 0) && sheet.complete && sheet.naturalWidth ? [sheet, x * TILE, y * TILE, TILE, TILE] : null;
}

// Navnet på modusen, og hvordan det gikk.
export function titleOf({ key, row, rounds }) {
  const name = (MODES.find((m) => m.key === key)?.name ?? LISTS[key]?.name ?? '').toUpperCase();
  const text = rounds > 1 ? `${rounds} ROUNDS` : row && LISTS[key] ? LISTS[key].text(row).filter(Boolean).join('  \u00b7  ').toUpperCase() : '';
  return { name, text };
}

// Linjene etter en modus.
export function partsOf({ key, rounds, parts }) {
  const lines = [[rounds > 1 ? `${rounds} ROUNDS` : 'ROUND', parts.round], ['ENEMIES BEATEN', parts.foes], ['TASKS DONE', parts.tasks], [key === 'sandbox' ? 'FUN AND GAMES' : 'EXTRAS', parts.more]];
  return lines.filter(([, n]) => n > 0).map(([name, n]) => ({ name, count: n, plus: true }));
}

// Linjene for en bane: gullet og tiden. Alt annet du fikk poeng for, står samlet i LEVEL POINTS under, så det er lite å lese.
export function linesOf({ from, nuggets, time, key: to }) {
  const home = !to;
  const from2 = Object.keys(SECRETS).filter((key) => SECRETS[key].from === from && NUGGETS[key] && foundIn(key));
  const places = [from, ...from2].filter((key) => NUGGETS[key]);
  const gold = nuggets * EXTRAS.nugget;
  const lines = [];
  if (places.length) lines.push({ name: 'GOLD NUGGETS', count: places.reduce((n, key) => n + foundIn(key), 0), of: places.reduce((n, key) => n + NUGGETS[key], 0), gives: gold });
  // Bonusverdenene på banen, så du skjønner at de finnes. Første gang er de stengt, og når du er hjemme, åpner de.
  const worlds = Object.keys(SECRETS).filter((key) => SECRETS[key].from === from && isBonus(key));
  if (home) lines.push({ name: 'SECRET WORLDS', count: 0, text: 'NOW OPEN!' });
  else if (worlds.length) lines.push({ name: worlds.length > 1 ? 'SECRET WORLDS' : 'SECRET WORLD', count: worlds.filter((key) => foundIn(key)).length, of: worlds.length, ...(!bonusOpen() && { text: 'LOCKED' }) });
  lines.push({ name: 'TIME', count: Math.floor(time), clock: true });
  return lines;
}

export class Tally {
  // done kalles i mørket når den er ferdig.
  constructor(game, sum, done) {
    Object.assign(this, { game, sum, done, tune: sum.mode || !sum.key ? GLAD : GRIM, lines: sum.mode ? partsOf(sum) : linesOf(sum), time: 0, ticked: 0, heard: 0, over: false, down: true });
    // Etter en modus, og når hele historien er over, spør vi hva du syntes. Det går an å la være å svare.
    this.about = sum.mode ? sum.key : sum.key ? null : 'historien';
    this.asks = Boolean(this.about) && asks(this.about);
    this.tall = H + (this.asks ? MORE : 0);
    this.pick = -1;
    const { pen, map } = canvasTexture(W, this.tall);
    Object.assign(this, { pen, map });
    map.anisotropy = 4;
    const wide = (WIDE * H) / this.tall; // tavla er like høy uansett
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(wide, WIDE), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 992; // over mørket
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
    this.leaves = new LeafRoom(game.scene, game.head);
    this.night = game.sound?.hold?.('atmos-natt', [game.head.x, game.head.y + 2, game.head.z], { reach: 20 });
    this.calls = [...CALLS];
    this.pours = FIRST + this.lines.length * APART + 0.25;
    this.steps = this.pours + POUR + 0.2;
    this.ends = this.steps + STEP + (this.asks ? ANSWERS : sum.mode ? BRIEF : STAYS) + (sum.won?.length ? LOOKS : 0);
    if (sum.won?.length) sheetOf(() => {});
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.passage?.hide();
    // Det Mango var midt i å fortelle på den forrige banen, hører ikke hjemme her, og snakket over tellingen.
    if (game.mate?.tale) game.mate.told();
    if (game.mate) { game.mate.queue = []; game.mate.silence(); }
    this.dark();
    const faces = new Image();
    faces.onload = () => { this.faces = faces; };
    faces.src = new URL('../monstre/figurer/aper-2.webp', import.meta.url).href;
  }

  get alone() { return true; } // Mango er ikke med i bildet
  get board() { return true; } // tavla henger i mørket, se ventelys.js
  // Midt i historien ligger hjertet lavt under tellingen. Marsjen inn i arenaen går videre.
  get mood() {
    const calm = { tension: 0, hunted: false };
    if (this.tune === GLAD) return calm;
    return this.sum.key === 'arena' && THEMES.innmarsj ? { ...calm, theme: 'innmarsj' } : { ...calm, only: 'regnskap' };
  }

  dark() {
    const { veil, words } = this.game;
    veil.visible = true;
    veil.material.opacity = 1;
    if (words) words.visible = false;
  }

  hang(delta) {
    const { game, mesh } = this;
    const way = Math.atan2(game.forward.x, game.forward.z);
    if (this.way === undefined) { this.way = way; this.leaves.face(way); }
    const off = Math.atan2(Math.sin(way - this.way), Math.cos(way - this.way));
    if (Math.abs(off) > TURNED) this.after = true;
    if (Math.abs(off) < 0.08) this.after = false;
    if (this.after) this.way += off * (1 - Math.exp(-SWING * delta));
    this.at ??= game.head.clone();
    if (this.at.distanceTo(game.head) > 0.6) this.at.copy(game.head);
    const away = game.inVR ? AWAY : CLOSE;
    // Ser du ned på hendene, kommer den rolig etter ned, så toppen ikke havner utenfor bildet.
    const nod = game.inVR ? clamp(Math.asin(clamp(game.forward.y / game.forward.length(), -1, 1)) + LEVEL, -DOWN, 0) : 0;
    this.nod = this.nod === undefined ? nod : THREE.MathUtils.damp(this.nod, nod, SWING, delta);
    const out = away * Math.cos(this.nod);
    mesh.position.set(this.at.x + Math.sin(this.way) * out, this.at.y - BELOW[Number(game.inVR)] + away * Math.sin(this.nod), this.at.z + Math.cos(this.way) * out);
    mesh.rotation.set(this.nod, this.way + Math.PI, 0, 'YXZ');
  }

  // Svaret på hva du syntes: pek, eller stikka til siden, og A. På skjerm: piltastene og Enter, eller 1, 2 og 3.
  chooses() {
    const { game } = this;
    if (!this.asks || this.time < this.steps + STEP || this.left) return;
    const before = this.pick;
    let push = Number(game.keys.has('ArrowRight') || game.keys.has('KeyD')) - Number(game.keys.has('ArrowLeft') || game.keys.has('KeyA'));
    let squeezed = false;
    if (game.inVR) {
      const hands = game.hands();
      let seen = -1;
      this.seen ??= -1;
      for (const s of game.renderer.xr.getSession()?.inputSources ?? []) {
        if (!s.gamepad) continue;
        const x = s.gamepad.axes[2] ?? 0;
        if (Math.abs(x) > 0.6) push = Math.sign(x);
        const hand = hands[s.handedness === 'left' ? 'L' : 'R'];
        const i = hand ? this.pointed(hand) : -1;
        if (i >= 0) { seen = i; squeezed ||= Boolean(s.gamepad.buttons[0]?.pressed); }
      }
      if (seen !== this.seen) this.pick = seen; // peker du bort igjen, er ingenting valgt
      this.seen = seen;
    }
    if (push && !this.pushed) this.pick = this.pick < 0 ? (push > 0 ? 0 : CHOICES.length - 1) : (this.pick + push + CHOICES.length) % CHOICES.length;
    this.pushed = Boolean(push);
    const digit = CHOICES.findIndex((_, i) => game.keys.has(`Digit${i + 1}`));
    if (digit >= 0) this.pick = digit;
    if (this.pick !== before) { game.sound?.once?.('knapp'); this.ends = Math.max(this.ends, this.time + ANSWERS); }
    const fresh = squeezed && !this.squeezed;
    this.squeezed = squeezed;
    if (digit >= 0 || fresh) this.answers();
  }

  // Knappen en hånd peker på, eller -1.
  pointed({ position, direction }) {
    const { mesh } = this;
    mesh.updateMatrixWorld();
    const from = mesh.worldToLocal(position.clone());
    const way = mesh.worldToLocal(position.clone().add(direction)).sub(from);
    if (way.z > -0.05 || from.z < 0) return -1;
    from.addScaledVector(way, -from.z / way.z);
    const dots = this.tall / WIDE;
    const [x, y] = [W / 2 + from.x * dots, this.tall / 2 - from.y * dots];
    return CHOICES.findIndex((_, i) => { const [left, top, wide, high] = this.box(i); return x >= left && x <= left + wide && y >= top && y <= top + high; });
  }

  // Sender svaret og går videre. Kommer det ikke fram, merker du ingenting.
  answers() {
    if (this.left || this.pick < 0) return;
    report(CHOICES[this.pick][0], this.about);
    this.left = this.thanked = true;
    this.ends = this.time + 0.7 + OUT;
  }

  box(i) { const wide = (W - 120 - 2 * 20) / 3; return [60 + i * (wide + 20), H + 40, wide, 104]; }

  // A eller X i brillene, Enter eller mellomrom på skjermen. Den må slippes mellom hver gang.
  pressed() {
    const { game } = this;
    const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
    const down = pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter') || game.keys.has('Space');
    const fresh = down && !this.down;
    this.down = down;
    return fresh;
  }

  update(delta) {
    const { game, mesh } = this;
    if (game.light || this.over) return;
    this.dark();
    this.hang(delta);
    this.time += delta;
    this.chooses();
    if (this.pressed()) {
      if (this.time < this.steps + STEP) { this.time = this.steps + STEP; this.heard = this.lines.length; this.finale(); } else if (this.pick >= 0) this.answers(); else { this.ends = Math.min(this.ends, this.time + OUT); this.left = true; }
    }
    // Den neste banen gjøres klar bak tavla. Er den ikke ferdig, blir tavla hengende, og går du videre, står du mellom bladene så lenge.
    const { aside } = game;
    if (aside && this.ends - this.time <= OUT) { aside.hurry(PATIENCE); if (!this.left) this.ends = this.time + OUT; }
    const left = this.ends - this.time;
    mesh.material.opacity = Math.min(1, this.time / IN, Math.max(0, left / OUT));
    this.leaves.update(delta, game.head, aside && this.time > IN ? 1 : mesh.material.opacity);
    this.night?.set({ level: NIGHT * mesh.material.opacity });
    if (this.calls.length && this.time > this.calls[0][0]) {
      const [, name, level, [x, y, z]] = this.calls.shift();
      game.sound?.from?.(name, [game.head.x + x, game.head.y + y, game.head.z + z], { level });
    }
    this.listen(delta);
    this.draw();
    if (left <= 0 && !aside) this.finish();
  }

  // En tone i klangen til tellingen. step er halvtoner over der den begynner.
  knock(step, level, long, wait) { knock(this.game.sound, step + this.tune.up, level, long, wait); }

  // Musikken og rommet viker mens det telles.
  duck(on) {
    const { aside, beside, context } = this.game.sound ?? {};
    if (!aside || this.ducked === on || (!on && !this.ducked)) return;
    this.ducked = on;
    for (const [i, { gain }] of [aside, beside].entries()) gain.setTargetAtTime(on ? UNDER[i] : 1, context.currentTime, on ? 0.1 : 0.6);
  }

  // Klakkene mens det telles, to toner når linja er talt, et løp oppover mens poengene renner over, og en liten fanfare når summen er i mål.
  listen(delta) {
    const { time, lines, tune: { scale } } = this;
    const at = (time - FIRST) / APART;
    this.ticked -= delta;
    this.duck(time < this.pours + POUR + 1.2);
    const i = Math.floor(at);
    const part = ((at - i) * APART) / COUNTS;
    if (i >= 0 && i < lines.length && part < 1 && this.ticked <= 0) { this.ticked = TICK; this.knock(scale[Math.min(i, 4)] + (Math.floor(part * 6) % 2 ? 19 : 12), TICKS, 0.05); }
    if (this.heard < lines.length && at > this.heard + COUNTS / APART) {
      const step = scale[Math.min(this.heard, 4)];
      this.knock(step, LANDS, 0.1);
      this.knock(step + 12, LANDS, 0.32, 0.08);
      this.heard++;
    }
    if (time > this.pours && time < this.pours + POUR && this.sum.points > 0 && this.ticked <= 0) {
      this.ticked = TICK;
      this.knock(scale[Math.min(scale.length - 1, Math.floor(((time - this.pours) / POUR) * scale.length))] + ((this.odd = !this.odd) ? 12 : 0), POURS, 0.07);
    }
    if (time > this.pours + POUR) this.finale();
  }

  finale() {
    if (this.rung) return;
    this.rung = true;
    const { ends } = this.tune;
    ends.forEach((step, i) => { const last = i === ends.length - 1; this.knock(step - this.tune.up, ENDS, last ? 0.9 : 0.14, i * 0.1); if (last) this.knock(step - this.tune.up - 5, ENDS * 0.6, 0.9, i * 0.1); });
    if (climbs(this.sum)) [0, 4, 7, 12, 16, 19].forEach((step, i) => this.knock(step + 7 - this.tune.up, ENDS * 0.8, 0.12, 0.95 + i * 0.07));
    this.game.shudder?.(0.4, 120);
  }

  words(...what) { words(this.pen, ...what); }

  draw() {
    const { pen, sum, lines, time } = this;
    pane(pen, W, this.tall);
    const mode = sum.mode ? titleOf(sum) : null;
    this.words(mode ? mode.name : sum.key ? `${(PLACES[sum.from] ?? 'The maze').toUpperCase()}` : 'YOU MADE IT HOME!', W / 2, 92, 74, GOLD, 'center');
    if (mode ? mode.text : sum.key) this.words(mode ? mode.text : 'LEVEL CLEARED', W / 2, 158, 40, LEAF, 'center');
    const wide = lines.length < 3 && !sum.won?.length; // er det en premie, må linjene gi plass til den
    const [tall, apart] = wide ? [130, 148] : lines.length > 2 && sum.won?.length ? [48, 54] : [70, 82];
    lines.forEach((line, i) => {
      const t = (time - FIRST - i * APART) / COUNTS;
      if (t <= 0) return;
      const top = 206 + i * apart;
      const y = top + tall / 2;
      const n = Math.round(line.count * smooth(clamp(t, 0, 1)));
      const size = wide ? 66 : tall < 60 ? 40 : 50;
      slot(pen, 60, top, W - 120, tall, line.plus || line.gives > 0 ? GOLD : ICE);
      this.words(line.name, 92, y, size * 0.72, CREAM, 'left', 470);
      const gives = line.gives > 0;
      const value = line.text ? (t >= 1 ? line.text : '') : line.clock ? clock(n) : line.of ? `${n}/${line.of}` : `+${n}`;
      const swell = 1 + 0.25 * Math.max(0, 1 - Math.abs(t - 1) * 4);
      this.words(value, gives ? 750 : 936, y, size * swell, line.plus || line.text === 'NOW OPEN!' ? GOLD : line.of && line.count >= line.of ? LEAF : CREAM, 'right', 330);
      if (gives && t >= 1) this.words(`+${line.gives}`, 936, y, size, GOLD, 'right', 170);
    });
    this.prizes();
    this.total();
    if (!mode) this.trail();
    if (time > this.steps + STEP) {
      const pulse = 0.65 + 0.35 * Math.cos((time - this.steps - STEP) * 3);
      pen.globalAlpha = pulse;
      this.words(`PRESS ${this.game.inVR ? 'A' : named('ENTER')}`, 70, 962, 34, CREAM);
      pen.globalAlpha = 1;
    }
    if (this.asks) this.question();
    this.map.needsUpdate = true;
  }

  // Tingen du får for banen. Den står i skyggen mens det telles, og kommer fram med fanfaren.
  prizes() {
    const { pen, sum: { won = [] }, time } = this;
    if (!won.length || time < FIRST) return;
    const t = clamp((time - this.pours - POUR) / 0.45, 0, 1);
    const [top, tall, gap] = [370, 158, 16];
    const w = (W - 120 - gap * (won.length - 1)) / won.length;
    won.forEach((good, i) => {
      const x = 60 + i * (w + gap);
      slot(pen, x, top, w, tall, t ? GOLD : ICE, t ? 0.2 : undefined);
      const size = Math.min(146, w - 6) * (1 + 0.16 * Math.sin(Math.PI * t));
      const many = won.length > 2; // da er det bare plass til bildene
      const [mx, my] = [many ? x + w / 2 : x + 88, top + tall / 2];
      pen.save();
      if (t) {
        const glow = pen.createRadialGradient(mx, my, 0, mx, my, 86);
        glow.addColorStop(0, `rgba(255, 226, 140, ${0.55 * t})`);
        glow.addColorStop(1, 'rgba(255, 226, 140, 0)');
        pen.fillStyle = glow;
        pen.fillRect(mx - 86, my - 78, 172, 156);
      } else pen.filter = 'brightness(0.12)';
      shopPicture(pen, good.mark ? `mark-${good.mark}` : good.id, mx - size / 2, my - size / 2, size);
      pen.restore();
      if (many) return;
      const [left, room] = [x + 176, w - 200];
      this.words('STORY PRIZE', left, top + (t ? 40 : 79), 32, t ? LEAF : CREAM, 'left', room);
      if (!t) return;
      pen.globalAlpha = t;
      this.words(good.name.toUpperCase(), left, top + 84, won.length > 1 ? 44 : 60, GOLD, 'left', room);
      this.words('NOW IN THE SHOP', left, top + 128, 28, CREAM, 'left', room);
      pen.globalAlpha = 1;
    });
  }

  question() {
    const { pen } = this;
    this.words(this.thanked ? 'THANK YOU!' : 'DID YOU LIKE IT?', W / 2, H - 2, 42, this.thanked ? LEAF : GOLD, 'center');
    CHOICES.forEach(([, name], i) => {
      const [x, y, wide, high] = this.box(i);
      const on = i === this.pick;
      slot(pen, x, y, wide, high, on ? GOLD : ICE, on ? 0.45 : undefined);
      this.words(`${this.game.inVR ? '' : `${i + 1} `}${name.toUpperCase()}`, x + wide / 2, y + high / 2, 40, on ? GOLD : CREAM, 'center', wide - 30);
    });
  }

  // Poengene for banen blir færre mens summen din vokser. Etter en modus blir de stående, for der er det nettopp dem du vil se.
  total() {
    const { pen, sum, time } = this;
    const t = clamp((time - this.pours) / POUR, 0, 1);
    if (time < this.pours - 0.25) return;
    const over = Math.round(sum.points * t);
    slot(pen, 60, 540, W - 120, 176, GOLD, 0.2);
    this.words(sum.mode ? 'THIS GAME' : 'LEVEL POINTS', 92, 578, 40, CREAM, 'left', 510);
    this.words(`+${sum.mode ? sum.points : sum.points - over}`, 936, 578, 48, CREAM, 'right');
    this.words('YOUR POINTS', 92, 660, 48, GOLD, 'left', 430);
    const swell = 1 + 0.2 * Math.max(0, 1 - Math.abs(time - this.pours - POUR) * 4);
    this.words((sum.total - sum.points + over).toLocaleString('en'), 936, 658, 96 * swell, GOLD, 'right', 420);
    const place = sum.mode ? { x: 60, y: 826, wide: W - 120, size: 58 } : { x: 60, y: 772, wide: W - 120, size: 36 };
    if (climb(pen, sum, t, place) && sum.mode) this.words('NEW RANK!', W / 2, 914, 44, LEAF, 'center');
  }

  // Hele historien som en sti. Apen din står på den banen du er kommet til.
  trail() {
    const { pen, sum, time } = this;
    const stops = ORDER.length + 1; // den siste er hjemme
    const spot = (i) => [90 + (i * (W - 180)) / (stops - 1), 902 + 8 * Math.sin(i * 1.7)];
    const from = ORDER.indexOf(sum.from);
    const to = sum.key ? ORDER.indexOf(sum.key) : stops - 1;
    const t = smooth(clamp((time - this.steps) / STEP, 0, 1));
    const now = from + (to - from) * t;
    for (let i = 1; i < stops; i++) {
      const [[x, y], [u, v]] = [spot(i - 1), spot(i)];
      pen.strokeStyle = i <= now ? LEAF : '#1d4654';
      pen.lineWidth = 10;
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(u, v); pen.stroke();
    }
    for (let i = 0; i < stops; i++) {
      const [x, y] = spot(i);
      pen.fillStyle = i <= now ? LEAF : '#1d4654';
      pen.beginPath(); pen.arc(x, y, i === stops - 1 ? 24 : 15, 0, 7); pen.fill();
    }
    const i = Math.min(stops - 2, Math.floor(now));
    const [[x, y], [u, v]] = [spot(i), spot(i + 1)];
    const part = now - i;
    const [ax, ay] = [x + (u - x) * part, y + (v - y) * part - 46 - 14 * Math.sin(Math.PI * t)];
    const n = Math.max(0, APES.indexOf(homeApe()));
    pen.save();
    pen.beginPath(); pen.arc(ax, ay, 36, 0, 7);
    pen.fillStyle = pen.strokeStyle = GOLD;
    pen.lineWidth = 8; pen.stroke(); pen.fill(); pen.clip();
    if (this.faces) pen.drawImage(this.faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, ax - 38, ay - 38, 76, 76);
    pen.restore();
    if (sum.key) this.words(`NEXT: LEVEL ${to + 1} OF ${ORDER.length}`, 954, 962, 34, LEAF, 'right');
  }

  // Du går ut av spillet midt i.
  dispose() {
    this.over = true;
    this.duck(false);
    this.leaves.dispose();
    this.night?.stop();
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.map.dispose();
  }

  finish() {
    if (this.over) return;
    this.dispose();
    this.dark();
    this.game.quest.finale = null;
    this.done();
  }
}
