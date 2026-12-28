// Regnskapet mellom banene: det du fant, tiden, vennene og poengene, linje for linje. Så renner poengene over i summen din, og apen din tar et steg på kartet.
// Det kommer i mørket når du er på vei mellom to baner, før noe av det nye stedet eller en film vises. A, Enter eller mellomrom gjør tellingen ferdig, og én gang til går videre.
// Tavla henger stille i rommet foran deg. Den følger ikke hodet, men svinger rolig etter hvis du snur deg bort.
import { named } from './handkontroll.js';
import * as THREE from 'three';
import { APES, homeApe } from '../monstre/valgt.js';
import { canvasTexture } from './kosmos.js';
import { PLACES } from './lagret.js';
import { ORDER as ALL } from './lett.js';
import { clock } from './moduser.js';
import { NUGGETS, SECRETS } from './skjult.js';
import { foundIn } from './nuggets.js';
import { EXTRAS } from './satser.js';

const [W, H] = [1024, 1024];
const WIDE = 1.5;                       // meter
const [AWAY, CLOSE] = [1.9, 1.3];       // så langt foran deg den henger i brillene, og på skjermen
const [TURNED, SWING] = [0.7, 2.5];     // snur du deg mer enn dette, i radianer, kommer den etter
const [IN, OUT] = [0.35, 0.3];          // sekunder den bruker på å komme og gå
const [FIRST, APART, COUNTS] = [0.45, 0.62, 0.42]; // når den første linja kommer, hvor lenge det er til den neste, og hvor lenge den teller
const [POUR, STEP, STAYS] = [1.3, 0.8, 5];         // sekunder poengene renner over i summen, steget på kartet tar, og tavla står til slutt
const TICK = 0.07;                      // sekunder mellom hvert klakk
const [GOLD, CREAM, LEAF, SHADE] = ['#ffd35c', '#fff4d6', '#8be07a', '#0c1a10'];
const ORDER = ALL.filter((key) => key !== 'storm'); // stormen er andre halvdel av ruinbyen, og har ikke noe eget regnskap
// Vennen du finner på hver av disse banene. Du kommer ikke videre uten.
const FOUND = { oya: 'Pip', kopiene: 'Bo', arena: 'Kiki' };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19]; // trinnene i melodien, i halvtoner

const clamp = THREE.MathUtils.clamp;
const smooth = (t) => THREE.MathUtils.smoothstep(t, 0, 1);

// Et slag på et trestykke, eller en tone som klinger litt. Lydene lages her og trenger ingen fil.
function knock(sound, step, level = 0.12, long = 0.12, wait = 0) {
  const { context, master } = sound ?? {};
  if (!context || context.state !== 'running') return;
  const at = context.currentTime + wait;
  const pitch = 392 * 2 ** (step / 12);
  for (const [times, much, last] of [[1, 1, long], [3.93, 0.28, long * 0.35]]) {
    const tone = new OscillatorNode(context, { type: 'sine', frequency: pitch * times });
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * much, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + last);
    tone.connect(gain).connect(master);
    tone.start(at);
    tone.stop(at + last + 0.02);
  }
}

// Linjene for en bane. leg er det du gjorde der, se oppgaver.js.
export function linesOf({ from, points, nuggets, done = 0, time }) {
  const from2 = Object.keys(SECRETS).filter((key) => SECRETS[key].from === from && NUGGETS[key] && foundIn(key));
  const places = [from, ...from2].filter((key) => NUGGETS[key]);
  const gold = nuggets * EXTRAS.nugget;
  const friends = Object.entries(FOUND).filter(([key]) => ORDER.indexOf(key) <= ORDER.indexOf(from));
  const lines = [];
  if (places.length) lines.push({ name: 'GOLD NUGGETS', count: places.reduce((n, key) => n + foundIn(key), 0), of: places.reduce((n, key) => n + NUGGETS[key], 0), gives: gold });
  lines.push({ name: 'TIME', count: Math.floor(time), clock: true });
  lines.push({ name: FOUND[from] ? `${FOUND[from].toUpperCase()} FOUND! FRIENDS` : 'FRIENDS FOUND', count: friends.length, of: Object.keys(FOUND).length, glad: Boolean(FOUND[from]) });
  if (done > 0) lines.push({ name: 'LEVEL DONE', count: done, plus: true }); // like mye på hver bane, og mer på de høyere gradene
  const rest = points - done - (places.length ? gold : 0);
  if (rest > 0) lines.push({ name: 'BATTLES AND MORE', count: rest, plus: true });
  return lines;
}

export class Tally {
  // done kalles i mørket når den er ferdig.
  constructor(game, sum, done) {
    Object.assign(this, { game, sum, done, lines: linesOf(sum), time: 0, ticked: 0, heard: 0, over: false, down: true });
    const { pen, map } = canvasTexture(W, H);
    Object.assign(this, { pen, map });
    map.anisotropy = 4;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, (WIDE * H) / W), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    this.mesh.renderOrder = 992; // over mørket
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
    this.pours = FIRST + this.lines.length * APART + 0.25;
    this.steps = this.pours + POUR + 0.2;
    this.ends = this.steps + STEP + STAYS;
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    game.passage?.hide();
    this.dark();
    const faces = new Image();
    faces.onload = () => { this.faces = faces; };
    faces.src = new URL('../monstre/figurer/aper.webp', import.meta.url).href;
  }

  get alone() { return true; } // Mango er ikke med i bildet
  get board() { return true; } // tavla henger i mørket, se ventelys.js
  get mood() { return { tension: 0, hunted: false }; }

  dark() {
    const { veil, words } = this.game;
    veil.visible = true;
    veil.material.opacity = 1;
    if (words) words.visible = false;
  }

  hang(delta) {
    const { game, mesh } = this;
    const way = Math.atan2(game.forward.x, game.forward.z);
    this.way ??= way;
    const off = Math.atan2(Math.sin(way - this.way), Math.cos(way - this.way));
    if (Math.abs(off) > TURNED) this.after = true;
    if (Math.abs(off) < 0.08) this.after = false;
    if (this.after) this.way += off * (1 - Math.exp(-SWING * delta));
    this.at ??= game.head.clone();
    if (this.at.distanceTo(game.head) > 0.6) this.at.copy(game.head);
    const away = game.inVR ? AWAY : CLOSE;
    mesh.position.set(this.at.x + Math.sin(this.way) * away, this.at.y - 0.03, this.at.z + Math.cos(this.way) * away);
    mesh.rotation.set(0, this.way + Math.PI, 0);
  }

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
    if (this.pressed()) {
      if (this.time < this.steps + STEP) { this.time = this.steps + STEP; this.heard = this.lines.length; this.finale(); } else this.ends = Math.min(this.ends, this.time + OUT);
    }
    const left = this.ends - this.time;
    mesh.material.opacity = Math.min(1, this.time / IN, Math.max(0, left / OUT));
    this.listen(delta);
    this.draw();
    if (left <= 0) this.finish();
  }

  // Klakkene mens det telles, en tone for hver linje, og en liten melodi når summen er i mål.
  listen(delta) {
    const { game: { sound }, time, lines } = this;
    const at = (time - FIRST) / APART;
    this.ticked -= delta;
    const i = Math.floor(at);
    if (i >= 0 && i < lines.length && at - i < COUNTS / APART && lines[i].count > 1 && this.ticked <= 0) { this.ticked = TICK; knock(sound, SCALE[i] + 12, 0.05, 0.05); }
    if (this.heard < lines.length && at > this.heard + COUNTS / APART) {
      const { glad } = lines[this.heard];
      knock(sound, SCALE[this.heard], 0.16, 0.4);
      if (glad) { knock(sound, 12, 0.14, 0.5, 0.12); knock(sound, 16, 0.14, 0.6, 0.24); sound?.once('sjimp-glad'); }
      this.heard++;
    }
    if (time > this.pours && time < this.pours + POUR && this.sum.points > 0 && this.ticked <= 0) {
      this.ticked = TICK;
      knock(sound, SCALE[Math.min(SCALE.length - 1, Math.floor(((time - this.pours) / POUR) * SCALE.length))] + 5, 0.08, 0.07);
    }
    if (time > this.pours + POUR) this.finale();
  }

  finale() {
    if (this.rung) return;
    this.rung = true;
    [0, 4, 7, 12].forEach((step, i) => knock(this.game.sound, step + 5, 0.15, 0.35 + 0.15 * i, i * 0.11));
    this.game.shudder?.(0.4, 120);
  }

  words(text, x, y, size, colour, align = 'left', room = 900) {
    const { pen } = this;
    pen.font = `900 ${size}px "Arial Rounded MT Bold", ui-rounded, system-ui, sans-serif`;
    Object.assign(pen, { textAlign: align, textBaseline: 'middle', lineJoin: 'round', lineWidth: size * 0.18, strokeStyle: SHADE });
    pen.strokeText(text, x, y, room);
    pen.fillStyle = colour;
    pen.fillText(text, x, y, room);
  }

  draw() {
    const { pen, sum, lines, time } = this;
    pen.clearRect(0, 0, W, H);
    // En tavle av blader og tre, med gull rundt.
    pen.fillStyle = '#14301c';
    pen.strokeStyle = '#8a6426';
    pen.lineWidth = 14;
    pen.beginPath();
    pen.roundRect(14, 14, W - 28, H - 28, 54);
    pen.fill();
    pen.stroke();
    this.words(sum.key ? `${(PLACES[sum.from] ?? 'The maze').toUpperCase()}` : 'YOU MADE IT HOME!', W / 2, 84, 66, GOLD, 'center');
    if (sum.key) this.words('DONE!', W / 2, 150, 50, LEAF, 'center');
    lines.forEach((line, i) => {
      const t = (time - FIRST - i * APART) / COUNTS;
      if (t <= 0) return;
      const y = 236 + i * (lines.length > 4 ? 62 : 74);
      const n = Math.round(line.count * smooth(clamp(t, 0, 1)));
      this.words(line.name, 70, y, 46, line.glad ? LEAF : CREAM, 'left', 510);
      const gives = line.gives > 0;
      const value = line.clock ? clock(n) : line.of ? `${n} / ${line.of}` : `+${n}`;
      const swell = 1 + 0.25 * Math.max(0, 1 - Math.abs(t - 1) * 4);
      this.words(value, gives ? 770 : 954, y, 54 * swell, line.plus ? GOLD : line.of && line.count >= line.of ? LEAF : CREAM, 'right', 330);
      if (gives && t >= 1) this.words(`+${line.gives}`, 954, y, 54, GOLD, 'right', 180);
    });
    this.total();
    this.trail();
    if (time > this.steps + STEP) {
      const pulse = 0.65 + 0.35 * Math.cos((time - this.steps - STEP) * 3);
      pen.globalAlpha = pulse;
      this.words(`PRESS ${this.game.inVR ? 'A' : named('ENTER')}`, 70, 962, 38, CREAM);
      pen.globalAlpha = 1;
    }
    this.map.needsUpdate = true;
  }

  // Poengene for banen blir færre mens summen din vokser.
  total() {
    const { pen, sum, time } = this;
    const t = clamp((time - this.pours) / POUR, 0, 1);
    if (time < this.pours - 0.25) return;
    const over = Math.round(sum.points * t);
    pen.fillStyle = '#8a6426';
    pen.fillRect(70, 546, W - 140, 6);
    this.words('LEVEL POINTS', 70, 594, 46, CREAM, 'left', 510);
    this.words(`+${sum.points - over}`, 954, 594, 54, GOLD, 'right');
    this.words('YOUR POINTS', 70, 672, 54, GOLD, 'left', 510);
    const swell = 1 + 0.2 * Math.max(0, 1 - Math.abs(time - this.pours - POUR) * 4);
    this.words(`\u2605 ${sum.total - sum.points + over}`, 954, 672, 74 * swell, GOLD, 'right');
    if (t >= 1 && sum.good) this.words(sum.good, W / 2, 742, 38, LEAF, 'center');
  }

  // Hele historien som en sti. Apen din står på den banen du er kommet til.
  trail() {
    const { pen, sum, time } = this;
    const stops = ORDER.length + 1; // den siste er hjemme
    const spot = (i) => [90 + (i * (W - 180)) / (stops - 1), 890 + 12 * Math.sin(i * 1.7)];
    const from = ORDER.indexOf(sum.from);
    const to = sum.key ? ORDER.indexOf(sum.key) : stops - 1;
    const t = smooth(clamp((time - this.steps) / STEP, 0, 1));
    const now = from + (to - from) * t;
    for (let i = 1; i < stops; i++) {
      const [[x, y], [u, v]] = [spot(i - 1), spot(i)];
      pen.strokeStyle = i <= now ? LEAF : '#2c4a30';
      pen.lineWidth = 10;
      pen.beginPath(); pen.moveTo(x, y); pen.lineTo(u, v); pen.stroke();
    }
    for (let i = 0; i < stops; i++) {
      const [x, y] = spot(i);
      pen.fillStyle = i <= now ? LEAF : '#2c4a30';
      pen.beginPath(); pen.arc(x, y, i === stops - 1 ? 24 : 15, 0, 7); pen.fill();
    }
    const i = Math.min(stops - 2, Math.floor(now));
    const [[x, y], [u, v]] = [spot(i), spot(i + 1)];
    const part = now - i;
    const [ax, ay] = [x + (u - x) * part, y + (v - y) * part - 54 - 22 * Math.sin(Math.PI * t)];
    const n = Math.max(0, APES.indexOf(homeApe()));
    pen.save();
    pen.beginPath(); pen.arc(ax, ay, 42, 0, 7);
    pen.fillStyle = pen.strokeStyle = GOLD;
    pen.lineWidth = 8; pen.stroke(); pen.fill(); pen.clip();
    if (this.faces) pen.drawImage(this.faces, (n % 4) * 256, Math.floor(n / 4) * 256, 256, 256, ax - 44, ay - 44, 88, 88);
    pen.restore();
    if (sum.key) this.words(`NEXT: LEVEL ${to + 1} OF ${ORDER.length}`, 954, 962, 38, LEAF, 'right');
  }

  // Du går ut av spillet midt i.
  dispose() {
    this.over = true;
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
