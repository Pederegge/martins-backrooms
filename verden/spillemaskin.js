// Spillemaskinen i stua i lobbyen, for én spiller: Hungry Bo og Kiki Up. Ta på skjermen, så er du i gang.
// I brillene bruker du fingeren rett på glasset. På skjerm styrer musa en liten hånd, og WASD og J virker også.
// Spillene ligger i retro/ og vet ingenting om rommet. Kabinettet er slått sammen med sofakroken, så det ikke koster et eget tegnekall.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL } from './bane.js';
import { paint } from './formfarge.js';
import { CHROME, LACQUER, PLASTIC } from './stoffer.js';
import { playing } from './navn.js';
import { ARCADE } from './plantegning.js';
import { Arcade } from './retro/automat.js';
import { HIGH, WIDE } from './retro/frukt.js';
import { C, Pixels } from './retro/piksler.js';
import { Pipes } from './retro/pipelyd.js';
import { screenMaterial, sendColours } from './retro/skjerm.js';
import { clamp } from './smaatt.js';
import { enter, openList, topOf } from './toppliste.js';

const STORE = 'chimps.spillemaskin';   // rekordene til hver spiller
const SIGN = 48;                       // punkter i høyden på skiltet, som ligger under spillet i det samme bildet
const GLASS = { wide: 0.54, high: 0.72, y: 0.82, z: 0.5 }; // målt ut fra veggen
const TITLE = { wide: 0.64, high: 0.16, y: 1.345, z: 0.672 };
const TALL = 1.56;
const [SEEN, WATCHED, NEAR] = [8, 5.5, 2.4]; // så nær må du være for at bildet skal vises, røre seg, og kunne startes med musa
const STAND = 0.54;                    // så langt fra glasset står du når du spiller på skjerm
const FINGER = 0.15;                   // fra håndleddet til fingertuppen
const [ON, OFF, DEEP] = [0.012, 0.035, -0.22]; // fingeren tar på glasset, slipper det, og er for langt inni
const AWAY = [1.15, 0.85];             // går du lenger unna enn dette, er du ferdig
const [WALK, HARD] = [0.2, 0.7];       // sekunder stikka må holdes for å gå: i menyen, og midt i et spill
const IDLE = 40;                       // sekunder uten at du gjør noe i menyen

// Det som står i veien, i lobbyens mål. Brukes av sofakrok.js sammen med møblene der.
// Kassen slutter ved glasset, så hånden når fram til det, og bordet med spaken stikker ut under.
export const BLOCKS = [
  { x: ARCADE.x + 0.245, z: ARCADE.z, wide: 0.49, deep: 0.78, high: TALL, over: true },
  { x: ARCADE.x + 0.36, z: ARCADE.z, wide: 0.68, deep: 0.78, high: 0.43 },
];

const V = (...a) => new THREE.Vector3(...a);
const [tip, eye] = [V(), V()];

// --- Kabinettet ---

// Delene, alt på plass i lobbyen. x er bortover veggen og z er ut i rommet til de snus til slutt.
export function cabinet() {
  const parts = [];
  const put = (g, colour, uneven = 0.05, stuff = colour === '#ffc13d' ? CHROME : /^#(1f7a4d|14493a|17191d|2a2e35)$/.test(colour) ? LACQUER : PLASTIC) => {
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    parts.push(paint(g, colour, uneven, stuff));
  };
  const box = (w, h, d, at, colour, uneven, tilt = 0) => put(new THREE.BoxGeometry(w, h, d).rotateX(tilt).translate(...at), colour, uneven);
  const [side, dark, trim, black] = ['#1f7a4d', '#14493a', '#ffc13d', '#17191d'];
  // Sidene er skåret ut etter den samme linjen, og kanten på dem er gul.
  const line = [[0.04, 0], [0.55, 0], [0.55, 0.3], [0.7, 0.35], [0.69, 0.42], [0.55, 0.45], [0.53, 1.2], [0.69, 1.25], [0.69, 1.45], [0.56, TALL], [0.04, TALL]];
  const shape = new THREE.Shape(line.map(([z, y]) => new THREE.Vector2(z, y)));
  for (const s of [-1, 1]) {
    const at = s > 0 ? 0.33 : -0.37;
    put(new THREE.ExtrudeGeometry(shape, { depth: 0.04, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(at + 0.04, 0, 0), side, 0.1);
    for (let i = 1; i < line.length - 1; i++) {
      const [a, b] = [V(s * 0.35, line[i][1], line[i][0]), V(s * 0.35, line[i + 1][1], line[i + 1][0])];
      const g = new THREE.BoxGeometry(0.05, 0.016, a.distanceTo(b) + 0.012);
      put(g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), b.clone().sub(a).normalize())).translate(...a.lerp(b, 0.5)), trim, 0.02);
    }
    // Store blader og en banan på hver side, så man kjenner den igjen fra resten av rommet.
    const out = s * 0.373;
    const flat = (points, colour, up) => { const g = new THREE.ShapeGeometry(new THREE.Shape(points.map(([z, y]) => new THREE.Vector2(z, y))), 6).rotateY(-Math.PI / 2).translate(out + s * up, 0, 0); put(g, colour, 0.08); };
    for (const [z, y, long, turn, colour] of [[0.1, 0.12, 0.62, 1.15, '#2fa866'], [0.12, 0.1, 0.5, 0.62, '#58c46a'], [0.1, 0.62, 0.5, 1.3, '#2fa866'], [0.12, 0.6, 0.42, 0.75, '#58c46a']]) {
      const edge = Array.from({ length: 17 }, (_, i) => { const t = (i <= 8 ? i : 16 - i) / 8; const w = (i <= 8 ? 1 : -1) * 0.2 * long * Math.sin(Math.PI * t ** 0.8); return [z + Math.cos(turn) * long * t - Math.sin(turn) * w, y + Math.sin(turn) * long * t + Math.cos(turn) * w]; });
      flat(edge, colour, 0.001 * (1 + long));
    }
    const curve = (r, k) => Array.from({ length: 13 }, (_, i) => { const a = 3.5 + (i / 12) * 2.1; return [0.33 + Math.cos(a) * (r + k * Math.sin((i / 12) * Math.PI)), 1.36 + Math.sin(a) * (r + k * Math.sin((i / 12) * Math.PI))]; });
    flat([...curve(0.15, 0.03), ...curve(0.15, -0.03).reverse()], trim, 0.004);
  }
  // Kroppen mellom sidene.
  box(0.67, 0.31, 0.49, [0, 0.155, 0.29], dark);
  box(0.67, 1.1, 0.42, [0, 0.98, 0.25], black, 0.02);
  box(0.67, 0.08, 0.17, [0, 0.355, 0.605], dark, 0.05, 0.3);
  box(0.67, 0.012, 0.15, [0, 0.424, 0.622], black, 0.02, 0.2);
  box(0.67, 0.34, 0.45, [0, 1.385, 0.27], dark);
  box(0.67, 0.2, 0.2, [0, TITLE.y, 0.565], black, 0.02);
  // Rammen rundt skjermen.
  const [w, h] = [GLASS.wide / 2, GLASS.high / 2];
  for (const s of [-1, 1]) {
    box(0.065, GLASS.high + 0.05, 0.05, [s * (w + 0.0325), GLASS.y, GLASS.z], '#2a2e35', 0.02);
    box(0.67, 0.03, 0.05, [0, GLASS.y + s * (h + 0.015), GLASS.z], '#2a2e35', 0.02);
  }
  // Fra langt unna vises ikke bildet. Da står det et mørkt spill med noen farger der i stedet.
  box(GLASS.wide, GLASS.high, 0.01, [0, GLASS.y, GLASS.z - 0.015], '#0d1420', 0);
  box(TITLE.wide, TITLE.high, 0.01, [0, TITLE.y, TITLE.z - 0.012], '#7d2f2b', 0);
  ['#f4c542', '#e0567a', '#6fc24a', '#4a7fd6', '#e8e2d2'].forEach((c, i) => { for (let k = 0; k < 6; k++) box(0.05, 0.05, 0.004, [((i * 2 + k * 3) % 7 - 3) * 0.072, GLASS.y - 0.27 + ((i + k * 5) % 8) * 0.066, GLASS.z - 0.009], c, 0); });
  // Spaken har en banan på toppen, og knappene er frukter.
  put(new THREE.CylinderGeometry(0.008, 0.01, 0.07, 10).translate(-0.17, 0.462, 0.625), '#c9ced4', 0, CHROME);
  put(new THREE.SphereGeometry(0.024, 18, 14).translate(-0.17, 0.505, 0.625), trim, 0.03);
  for (const [x, z, c] of [[0.08, 0.64, '#e0567a'], [0.16, 0.61, '#58c46a'], [0.24, 0.64, '#4a7fd6']]) { put(new THREE.CylinderGeometry(0.028, 0.03, 0.012, 24).translate(x, 0.436, z), black, 0); put(new THREE.CylinderGeometry(0.021, 0.022, 0.018, 24).translate(x, 0.443, z), c, 0.02); }
  box(0.5, 0.025, 0.02, [0, 0.03, 0.545], trim, 0.02);
  const g = mergeGeometries(parts).rotateY(ARCADE.turn).translate(ARCADE.x, 0, ARCADE.z);
  parts.forEach((p) => p.dispose());
  return g;
}

// Skiltet over skjermen.
function title(s) {
  s.rect(0, 0, WIDE, SIGN, C.wine);
  s.dither(0, 0, WIDE, SIGN, C.red, (u, v) => 0.9 - Math.abs(v - 0.5) * 2);
  for (const [x, y, r] of [[4, 6, 15], [16, 46, 13], [WIDE - 5, 8, 15], [WIDE - 18, 46, 13], [0, 30, 10], [WIDE, 32, 10]]) { s.disc(x, y, r, C.deep); s.disc(x - 1, y - 2, r - 3, C.moss); s.line(x - r + 5, y + 2, x + r - 5, y - 4, C.leaf); }
  s.text('JUNGLE', WIDE / 2, 6, C.gold, { size: 3, align: 'center', shadow: C.black });
  s.text('ARCADE', WIDE / 2, 30, C.white, { size: 2, align: 'center', shadow: C.black });
  s.frame(0, 0, WIDE, SIGN, C.gold);
}

// --- Rekordene ---

function records() { try { return JSON.parse(localStorage.getItem(STORE)) ?? {}; } catch { return {}; } }
// Ditt eget beste. Topplista har bare plass til fem, så det huskes her også.
function bestOf(key) {
  const who = playing();
  return Math.max(0, Number(records()[who]?.[key]) || 0, ...topOf(key).filter((r) => r.who === who).map((r) => r.score));
}
function finish(key, run) {
  if (run.best) { const all = records(); const who = playing(); try { localStorage.setItem(STORE, JSON.stringify({ ...all, [who]: { ...all[who], [key]: run.score } })); } catch { /* da huskes den ikke */ } }
  openList(key);
  enter(key, run);
}

export class ArcadeMachine {
  constructor(lobby) {
    const { game, group } = lobby;
    Object.assign(this, { game, lobby, time: 0, seated: null, buttons: {}, down: false, clicked: false, clear: {} });
    this.root = lobby.wall(group, ARCADE.x, ARCADE.z, ARCADE.turn);
    this.root.updateWorldMatrix(true, false);
    this.arcade = new Arcade({ say: (name) => this.hear(name), onRun: finish, best: bestOf });
    this.arcade.read = () => this.read();
    this.pipes = new Pipes(this.root.localToWorld(V(0, 0.9, 0.55)).toArray());
    // Spillet og skiltet er ett bilde, så de tegnes i ett.
    this.data = new Uint8Array(WIDE * (HIGH + SIGN));
    const sign = new Pixels(WIDE, SIGN);
    title(sign);
    this.data.set(sign.data, WIDE * HIGH);
    this.picture = screenMaterial(this.data, WIDE, HIGH + SIGN, HIGH);
    const part = ({ wide, high, y, z }, from, to) => {
      const g = new THREE.PlaneGeometry(wide, high).translate(0, y, z);
      const { uv } = g.attributes;
      for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (uv.getY(i) > 0.5 ? from : to) / (HIGH + SIGN));
      return g;
    };
    this.glass = new THREE.Mesh(mergeGeometries([part(GLASS, 0, HIGH - 0.02), part(TITLE, HIGH + 0.02, HIGH + SIGN)]), this.picture.material);
    this.root.add(this.glass);
    this.press = (e) => { if (document.pointerLockElement && e.button === 0) { this.clicked = true; this.down = true; } };
    this.lift = (e) => { if (e.button === 0) this.down = false; };
    this.slide = (e) => {
      if (!this.seated || !this.pointer || !document.pointerLockElement || Math.abs(e.movementX) > 300 || Math.abs(e.movementY) > 300) return;
      this.pointer.x = clamp(this.pointer.x + e.movementX * 0.32, 2, WIDE - 4);
      this.pointer.y = clamp(this.pointer.y + e.movementY * 0.32, 2, HIGH - 4);
      this.last = this.time;
    };
    addEventListener('mousedown', this.press);
    addEventListener('mouseup', this.lift);
    addEventListener('mousemove', this.slide);
  }

  hear(name) {
    if (eye.copy(this.game.head).distanceTo(this.glass.getWorldPosition(tip)) < 7) this.pipes.play(name);
    if (this.seated && ['ko', 'heavy', 'tukan', 'win', 'guard'].includes(name)) this.game.shudder?.(name === 'ko' ? 0.6 : 0.35, 80);
  }

  // Et punkt i verden som punkter på skjermen, og z er meter ut fra glasset.
  spot(p) {
    this.root.worldToLocal(tip.copy(p));
    return { x: (tip.x / GLASS.wide + 0.5) * WIDE, y: (0.5 - (tip.y - GLASS.y) / GLASS.high) * HIGH, z: tip.z - GLASS.z };
  }

  // --- Å begynne og å gå ---

  engage() {
    const { game } = this;
    if (this.seated || game.seated || game.trip || game.travelling) return;
    this.seated = { since: this.time };
    this.last = this.time;
    this.buttons = {};
    game.seated = this;
    game.stuck = true;
    game.arms.letGo();
    this.sword = game.sword?.root.visible ? game.sword.root : null;
    if (!game.inVR) {
      const p = this.root.localToWorld(V(0, 0, GLASS.z + STAND));
      const out = V(0, 0, 1).transformDirection(this.root.matrixWorld);
      game.place({ x: p.x / CELL - 0.5, y: p.z / CELL - 0.5, turn: -Math.atan2(out.x, out.z) / (Math.PI / 2) });
      this.pointer = this.arcade.pointer = { x: WIDE / 2, y: HIGH / 2 };
      this.gaze = null;
    }
    this.down = false;
    this.arcade.come();
    if (!this.told) { this.told = true; game.say(game.inVR ? 'Walk away to stop.' : 'X to stop.', 4); }
  }

  leave() {
    if (!this.seated) return;
    const { game } = this;
    this.seated = this.pointer = this.arcade.pointer = null;
    game.seated = null;
    game.stuck = false;
    this.touch = null;
    this.arcade.leave();
    if (this.sword) this.sword.visible = true;
    this.lock = this.time + 0.8;
    this.clear = {}; // hånden må bort fra glasset før den kan starte på nytt
  }

  // --- Knappene ---

  // Kalles fra readControllers i spill.js. Stikka er til å gå med også her, så det er bare å gå sin vei.
  feel(sources, delta = 1 / 72) {
    let push = 0;
    const held = {};
    for (const { gamepad: pad, handedness } of sources) {
      if (!pad) continue;
      const on = (i) => Boolean(pad.buttons[i]?.pressed);
      push = Math.max(push, Math.hypot(pad.axes[2] ?? 0, pad.axes[3] ?? 0));
      if (handedness === 'right') Object.assign(held, { a: on(4) || on(0) });
      else Object.assign(held, { up: on(5), c: on(4) || on(0) });
    }
    if (held.up && !this.buttons.up && this.time - this.seated.since > 0.5) this.leaving = true;
    this.buttons = held;
    if (held.a || held.c) this.last = this.time;
    this.push = push > 0.7 ? (this.push ?? 0) + delta : 0;
    if (this.push > (this.arcade.playing ? HARD : WALK)) this.leaving = true;
  }

  read() {
    const { game, touch, buttons } = this;
    if (game.inVR) return { touch, a: buttons.a || buttons.c };
    const on = (...codes) => codes.some((c) => game.keys.has(c));
    const pad = { touch: this.down && this.pointer ? { ...this.pointer } : null, x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y: on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), a: on('KeyJ', 'Enter', 'Space'), b: on('KeyK') };
    if (pad.touch || pad.x || pad.y || pad.a || pad.b) this.last = this.time;
    return pad;
  }

  // Kalles i hvert bilde når hendene er på plass, som i sofakrok.js.
  carry(delta, hands, here) {
    const { game, clicked } = this;
    this.clicked = false;
    if (!here || game.trip || (game.seated && !this.seated) || this.time < (this.lock ?? 0)) { this.touch = null; this.busy = false; return; }
    if (!game.inVR) {
      if (this.seated || !clicked || this.lobby.toys.held.R) return;
      const p = this.root.worldToLocal(eye.copy(game.head));
      if (Math.hypot(p.x, p.z - GLASS.z) > NEAR || p.z < GLASS.z) return;
      const way = this.root.worldToLocal(tip.copy(game.head).add(game.forward)).sub(p);
      if (way.z > -0.05) return;
      const t = (GLASS.z - p.z) / way.z;
      if (Math.abs(p.x + way.x * t) < 0.4 && Math.abs(p.y + way.y * t - GLASS.y) < 0.6) this.engage();
      return;
    }
    // Den hånden som tok på glasset først, har det til den slipper.
    // Er en av dem oppe ved skjermen, skal heller ikke den andre skyve på noe, for den henger gjerne inn mot maskinen.
    this.busy = Object.values(hands).some((h) => { if (!h) return false; this.root.worldToLocal(tip.copy(h.position)); return Math.abs(tip.x) < 0.45 && tip.y > 0.45 && tip.y < 1.4 && tip.z < GLASS.z + 0.4; });
    const now = {};
    for (const side of ['L', 'R']) {
      const h = hands[side];
      if (!h) continue;
      const at = this.spot(tip.copy(h.position).addScaledVector(h.direction, FINGER));
      const inside = at.x > -8 && at.x < WIDE + 8 && at.y > -8 && at.y < HIGH + 8;
      const on = inside && at.z > DEEP && at.z < (this.by === side ? OFF : ON);
      if (!on) this.clear[side] = true;
      if (on && this.clear[side]) now[side] = at;
    }
    if (!now[this.by]) this.by = now.R ? 'R' : now.L ? 'L' : null;
    const at = this.by && now[this.by];
    if (at && !this.touch) game.shudder?.(0.35, 25, this.by);
    this.touch = at ? { x: at.x, y: at.y } : null;
    if (!at) return;
    this.last = this.time;
    if (!this.seated) this.engage();
  }

  // Er hånden ved forsiden av maskinen? Da skal den ta på skjermen, og ikke skyve deg bakover.
  near(palm) {
    if (this.seated || this.busy) return true;
    this.root.worldToLocal(tip.copy(palm));
    return Math.abs(tip.x) < 0.5 && tip.y > 0.25 && tip.y < 1.5 && tip.z > GLASS.z - 0.25 && tip.z < GLASS.z + 0.45;
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    const { game, arcade, pipes } = this;
    const p = this.root.worldToLocal(eye.copy(game.head));
    const gap = Math.hypot(p.x, p.z - GLASS.z);
    if (this.seated) {
      if (this.sword) this.sword.visible = false;
      if (!game.inVR) {
        // Musa flytter hånden på skjermen, og ikke hodet.
        this.gaze ??= Math.atan2(p.y - GLASS.y, STAND);
        game.camera.rotation.x = -this.gaze;
        game.camera.rotation.y = this.facing ??= game.camera.rotation.y;
      }
      const idle = !arcade.playing && this.time - this.last > IDLE;
      if (idle || (!game.inVR && game.keys.has('Turn')) || (this.time - this.seated.since > 0.5 && (p.z - GLASS.z > AWAY[0] || Math.abs(p.x) > AWAY[1])) || this.lobby.panic > 0) this.leaving = true;
      if (this.leaving) this.leave();
    } else this.facing = null;
    this.leaving = false;
    const seen = gap < SEEN && p.z > GLASS.z - 0.05;
    this.glass.visible = seen;
    if (pipes.plug(game.sound)) pipes.sing(this.seated && arcade.playing && !arcade.game.over ? arcade.key : null);
    if (arcade.update(delta, seen && (gap < WATCHED || !this.shown))) { this.shown = true; this.data.set(arcade.screen.data); sendColours(this.picture, arcade.screen); }
    if (!this.seated && gap < 1.7 && p.z > GLASS.z && !this.hinted && !game.trip && !(game.quest.way && !game.quest.way.done) && !(game.noteLeft > 0)) { this.hinted = true; game.say(game.inVR ? 'Touch the screen to play.' : 'Click the screen to play.', 4); }
  }

  dispose() {
    removeEventListener('mousedown', this.press);
    removeEventListener('mouseup', this.lift);
    removeEventListener('mousemove', this.slide);
    if (this.seated) { this.game.seated = null; this.game.stuck = false; if (this.sword) this.sword.visible = true; }
    this.seated = null;
    this.pipes.dispose();
    this.glass.geometry.dispose();
    for (const k of ['material', 'map', 'colours']) this.picture[k].dispose();
    this.root.removeFromParent();
  }
}
