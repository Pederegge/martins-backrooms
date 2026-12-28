// Sofakroken i lobbyen: en TV med spillkonsollen APE-8, to kontrollere, og en sofa med tre plasser.
// Ta en kontroller, så sitter du i sofaen og spiller mot en av apene mens den andre ser på. Er du ikke med, spiller de av og til selv.
// Spillene ligger i retro/ og vet ingenting om rommet. Alt her er i lobbyens egne mål, som i leker.js: ser du på TV-en, er høyre mot minus x.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { chosenApe } from '../monstre/valgt.js';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { hintOf, isOpen } from './laaser.js';
import { TELLY } from './plantegning.js';
import { Console } from './retro/konsoll.js';
import { Pipes } from './retro/pipelyd.js';
import { COLOURS, H, W } from './retro/piksler.js';
import { enter, leaderOf, openList } from './toppliste.js';
import { within as between } from './smaatt.js';

const { x: MID, sofa: SOFA, tv: TV } = TELLY;
const [WIDE, DEEP] = [2.1, 0.74];  // sofaen
export const SEAT = 0.26;          // høyden på puta
const SPOTS = [MID + 0.62, MID, MID - 0.62]; // plassene, fra venstre når du ser på TV-en
const [GLASS, LOW] = [[1.12, 0.84], 0.5];    // skjermen, og hvor høyt den begynner
const BIG = { wide: 2.24, high: 1.68, y: 2.4, z: TV + 0.34 }; // storskjermen over TV-en, med det samme bildet på begge sidene
const POUFS = [[MID + 1.62, SOFA + 1.02, '#2f8f84'], [MID - 1.62, SOFA + 1.02, '#d99a2b']]; // til dem som ser på
const EYES = 0.98;                 // øynene dine når du sitter
const RESTS = [MID + WIDE / 2 - 0.1, MID - WIDE / 2 + 0.1]; // kontrollerne ligger på armlenene
const GRAB = 0.26;                 // så nær må hånden være
const NEAR = 2.6;                  // og så nær må du være på skjermen
const IDLE = [18, 50];             // sekunder mellom hver gang apene spiller for seg selv
const WATCHED = 13;                // så nær må du være for at bildet på TV-en skal tegnes
const LATE = 6;                    // så lenge venter vi på at en ape setter seg
const DEAD = 0.45;                 // så langt må stikka skyves

// Det som står i veien på gulvet: midten, størrelsen og høyden. Brukes av spilleren, lekene og apene.
export const BLOCKS = [
  { x: MID, z: SOFA - 0.03, wide: WIDE, deep: DEEP, high: SEAT },
  { x: MID, z: SOFA - 0.29, wide: WIDE, deep: 0.22, high: 0.56, over: true },
  ...RESTS.map((x) => ({ x, z: SOFA - 0.01, wide: 0.18, deep: DEEP - 0.02, high: 0.4, over: true })),
  { x: MID, z: TV, wide: 1.5, deep: 0.56, high: 1.45 },
  ...[-1, 1].map((s) => ({ x: MID + s * (BIG.wide / 2 + 0.06), z: BIG.z, wide: 0.14, deep: 0.3, high: 3.3 })),
  ...POUFS.map(([x, z]) => ({ x, z, wide: 0.5, deep: 0.5, high: 0.3 })),
];

const V = (...a) => new THREE.Vector3(...a);
const spot = V();

// En boks med runde kanter.
function soft(w, h, d, r, [x, y, z], turn = [0, 0, 0]) {
  const g = new THREE.BoxGeometry(w, h, d, 6, 6, 6);
  const at = g.attributes.position;
  const [p, q] = [V(), V()];
  const inner = V(w / 2 - r, h / 2 - r, d / 2 - r);
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i);
    // Punktene flyttes ut mot kantene, så rundingen får nok av dem.
    p.set(...['x', 'y', 'z'].map((k, n) => { const half = [w, h, d][n] / 2; const u = Math.min(1, Math.max(-1, p[k] / half)); return Math.sign(u) * half * (1 - (1 - Math.abs(u)) ** 1.6); }));
    q.copy(p).clamp(inner.clone().negate(), inner);
    p.sub(q);
    if (p.lengthSq() > 1e-9) p.setLength(r);
    at.setXYZ(i, ...p.add(q));
  }
  g.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z);
  g.computeVertexNormals();
  return g;
}

const tube = (points, r, n = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => V(...p))), n, r, 6);

// Skjermen. Punktene er tall i paletten, så hele bildet er 48 kB.
function screenMaterial(pixels) {
  const map = new THREE.DataTexture(pixels.data, W, H, THREE.RedFormat, THREE.UnsignedByteType);
  const colours = new THREE.DataTexture(new Uint8Array(COLOURS * 4).fill(255), COLOURS, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
  for (const t of [map, colours]) { t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; }
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: map }, uColours: { value: colours }, uLight: { value: new THREE.Vector3(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv; varying vec3 vEye; void main() { vUv = uv; vec4 at = modelViewMatrix * vec4(position, 1.0); vEye = normalize(normalMatrix * normal) * dot(normalize(-at.xyz), normalize(normalMatrix * normal)); gl_Position = projectionMatrix * at; }',
    fragmentShader: `uniform sampler2D uMap, uColours; uniform vec3 uLight; varying vec2 vUv; varying vec3 vEye;
      const vec2 SIZE = vec2(${W}.0, ${H}.0);
      vec3 dotAt(vec2 at) {
        float n = texture2D(uMap, (clamp(at, vec2(0.0), SIZE - 1.0) + 0.5) / SIZE).r * 255.0;
        return pow(texture2D(uColours, vec2((n + 0.5) / ${COLOURS}.0, 0.5)).rgb, vec3(2.2));
      }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        vec2 at = vec2(vUv.x, 1.0 - vUv.y) * SIZE - 0.5;
        vec2 wide = clamp(fwidth(at), 0.0, 1.0);
        vec2 f = fract(at);
        f = smoothstep(0.5 - 0.5 * wide - 0.08, 0.5 + 0.5 * wide + 0.08, f); // skarpe punkter uten taggete kanter
        vec2 i = floor(at);
        vec3 c = mix(mix(dotAt(i), dotAt(i + vec2(1.0, 0.0)), f.x), mix(dotAt(i + vec2(0.0, 1.0)), dotAt(i + vec2(1.0)), f.x), f.y);
        float lines = 0.5 + 0.5 * cos((at.y + 0.5) * 6.2832);
        c *= mix(1.0, 1.08 - 0.2 * lines, 1.0 - smoothstep(0.25, 0.6, wide.y));  // linjene i bildet, bare når du er nær
        c *= 1.0 - 0.35 * pow(max(abs(p.x), abs(p.y)), 6.0);
        c += 0.02 + 0.03 * smoothstep(0.35, 0.0, length(p - vec2(-0.55, 0.62)));  // glasset
        gl_FragColor = vec4(c * uLight, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return { material, map, colours };
}

export class SofaCorner {
  constructor(lobby) {
    const { game, group } = lobby;
    Object.assign(this, { game, group, lobby, time: 0, rest: 12, seated: null, show: null, buttons: {}, clicked: false, mood: [0, 0] });
    this.console = new Console({
      say: (name, more) => this.hear(name, more),
      leader: (key) => leaderOf(key),
      empty: () => !isOpen('retro'),
      onRun: (key, run) => { openList(key); enter(key, run); },
    });
    this.pipes = new Pipes(group.localToWorld(V(MID, 0.8, TV - 0.3)).toArray());
    this.build();
    this.down = (e) => { if (document.pointerLockElement) { if (e.button === 0) { this.clicked = true; this.buttons.a = true; } if (e.button === 2) this.buttons.b = true; } };
    this.up = (e) => { if (e.button === 0) this.buttons.a = false; if (e.button === 2) this.buttons.b = false; };
    addEventListener('mousedown', this.down);
    addEventListener('mouseup', this.up);
  }

  // --- Møblene ---

  build() {
    const parts = [];
    const put = (g, colour, uneven = 0.06) => parts.push(paint(g, colour, uneven));
    const box = (size, at, colour, uneven) => put(new THREE.BoxGeometry(...size).translate(...at), colour, uneven);
    // Teppet er ringer som ligger oppå hverandre.
    [['#5a2f22', 1.36], ['#c8642c', 1.27], ['#e6a23c', 1.0], ['#7a3b2a', 0.72], ['#e9d6a8', 0.42]].forEach(([c, r], i) => put(new THREE.CylinderGeometry(r, r, 0.006, 40).scale(1.6, 1, 1.05).translate(MID, 0.01 + i * 0.0035, SOFA + 0.55), c, 0.14));
    // Sofaen: ramme, tre puter, tre ryggputer og to armlener.
    const [cloth, light, dark] = ['#b4552a', '#c96a35', '#8d3f20'];
    put(soft(WIDE, 0.16, DEEP - 0.04, 0.04, [MID, 0.13, SOFA - 0.02]), dark);
    put(soft(WIDE, 0.42, 0.18, 0.07, [MID, 0.35, SOFA - DEEP / 2 + 0.06]), dark);
    SPOTS.forEach((x, i) => {
      put(soft(0.6, 0.13, 0.54, 0.05, [x, SEAT - 0.055, SOFA + 0.07]), i % 2 ? light : cloth, 0.1);
      put(soft(0.6, 0.32, 0.15, 0.06, [x, 0.43, SOFA - 0.2], [-0.16, 0, 0]), i % 2 ? cloth : light, 0.1);
    });
    for (const x of RESTS) put(soft(0.18, 0.34, DEEP - 0.02, 0.07, [x, 0.25, SOFA - 0.01]), cloth, 0.08);
    for (const a of [-1, 1]) for (const b of [-1, 1]) put(new THREE.CylinderGeometry(0.025, 0.018, 0.07, 8).translate(MID + a * (WIDE / 2 - 0.12), 0.035, SOFA + b * 0.28), '#3a2418', 0);
    put(soft(0.3, 0.28, 0.1, 0.045, [SPOTS[0] + 0.1, 0.42, SOFA - 0.07], [-0.3, 0.2, 0.25]), '#2f8f84', 0.1); // en løs pute
    // Benken under TV-en, og selve TV-en.
    const wood = (x, y) => (Math.sin(y * 90 + 2.4 * Math.sin(x * 5)) > 0.55 ? '#6e4326' : '#7d4e2c');
    const plank = (w, h, d, at) => put(new THREE.BoxGeometry(w, h, d, 24, 10, 1).translate(...at), wood, 0.1);
    plank(1.5, 0.05, 0.54, [MID, 0.35, TV]);
    plank(1.5, 0.04, 0.54, [MID, 0.06, TV]);
    for (const s of [-1, 1]) plank(0.05, 0.31, 0.54, [MID + s * 0.72, 0.2, TV]);
    const front = TV - 0.27;
    const middle = LOW + GLASS[1] / 2;
    plank(GLASS[0] + 0.22, GLASS[1] + 0.2, 0.36, [MID, middle, TV + 0.06]);
    const [bw, bh] = [GLASS[0] / 2, GLASS[1] / 2];
    for (const s of [-1, 1]) {
      put(soft(0.08, GLASS[1] + 0.14, 0.1, 0.03, [MID + s * (bw + 0.035), middle, front + 0.1]), '#211d1c', 0.02);
      put(soft(GLASS[0] + 0.14, 0.08, 0.1, 0.03, [MID, middle + s * (bh + 0.035), front + 0.1]), '#211d1c', 0.02);
      put(tube([[MID + s * 0.03, middle + bh + 0.1, TV + 0.08], [MID + s * 0.2, middle + bh + 0.26, TV + 0.12]], 0.006, 2), '#b9bec4', 0);
      put(new THREE.SphereGeometry(0.014, 8, 6).translate(MID + s * 0.2, middle + bh + 0.26, TV + 0.12), '#d9dde2', 0);
    }
    put(new THREE.CylinderGeometry(0.05, 0.07, 0.04, 14).translate(MID, middle + bh + 0.12, TV + 0.08), '#2b2626', 0);
    // Storskjermen: en ramme på to stolper bak TV-en.
    for (const s of [-1, 1]) {
      box([0.1, BIG.y + BIG.high / 2 + 0.06, 0.1], [MID + s * (BIG.wide / 2 + 0.06), (BIG.y + BIG.high / 2 + 0.06) / 2, BIG.z], '#23272a', 0.02);
      box([0.16, 0.05, 0.5], [MID + s * (BIG.wide / 2 + 0.06), 0.025, BIG.z], '#23272a', 0.02);
      box([BIG.wide + 0.2, 0.09, 0.12], [MID, BIG.y + s * (BIG.high / 2 + 0.045), BIG.z], '#23272a', 0.02);
      box([BIG.wide + 0.04, 0.025, 0.14], [MID, BIG.y + s * (BIG.high / 2 + 0.045), BIG.z], '#e0672a', 0);
    }
    for (const [x, z, colour] of POUFS) put(soft(0.52, 0.3, 0.52, 0.13, [x, 0.15, z]), colour, 0.1);
    // Konsollen står på hylla under, med en kassett i, og noen kassetter ved siden av.
    const [cx, cy, cz] = [MID + 0.2, 0.08, TV - 0.1];
    put(soft(0.42, 0.1, 0.27, 0.018, [cx, cy + 0.05, cz]), '#e4dcc8', 0.03);
    box([0.42, 0.022, 0.012], [cx, cy + 0.045, cz - 0.134], '#e0672a', 0);
    box([0.18, 0.03, 0.1], [cx, cy + 0.105, cz + 0.03], '#34343c', 0);
    if (isOpen('retro')) box([0.13, 0.09, 0.022], [cx, cy + 0.14, cz + 0.03], '#d8a02c', 0.02);
    for (const [dx, c] of [[-0.15, '#c93a32'], [-0.1, '#4a4a55']]) box([0.03, 0.014, 0.012], [cx + dx, cy + 0.075, cz - 0.134], c, 0);
    if (isOpen('retro')) [['#2f7dc4', 0], ['#45a457', 0.05], ['#8a4fc0', -0.06]].forEach(([c, a], i) => put(new THREE.BoxGeometry(0.15, 0.022, 0.12).rotateY(a).translate(MID - 0.42, 0.092 + i * 0.024, TV - 0.1), c, 0.03));
    put(tube([[cx - 0.1, cy + 0.03, cz + 0.13], [cx - 0.3, 0.09, TV + 0.2], [MID - 0.1, 0.3, TV + 0.26]], 0.007), '#1c1a1a', 0);
    this.set = new THREE.Mesh(mergeGeometries(parts), roomPaint());
    this.group.add(this.set);
    for (const g of parts) g.dispose();

    this.picture = screenMaterial(this.console.screen);
    const glass = new THREE.PlaneGeometry(...GLASS, 14, 10);
    const at = glass.attributes.position;
    for (let i = 0; i < at.count; i++) at.setZ(i, 0.028 * (1 - (at.getX(i) / bw) ** 2) * (1 - (at.getY(i) / bh) ** 2)); // litt buet
    glass.computeVertexNormals();
    this.glass = new THREE.Mesh(glass, this.picture.material);
    this.glass.rotation.y = Math.PI;
    this.glass.position.set(MID, middle, front + 0.105);
    this.group.add(this.glass);
    const sides = [Math.PI, 0].map((turn) => new THREE.PlaneGeometry(BIG.wide, BIG.high).translate(0, 0, 0.05).rotateY(turn));
    this.big = new THREE.Mesh(mergeGeometries(sides), this.picture.material);
    this.big.position.set(MID, BIG.y, BIG.z);
    this.group.add(this.big);
    this.send();

    this.pads = [0, 1].map((side) => {
      const mesh = new THREE.Mesh(padShape(side ? '#3aa7d8' : '#e0672a'), roomPaint());
      mesh.userData.loose = true; // se bakvegg.js
      this.group.add(mesh);
      return { side, mesh, by: null };
    });
    for (const p of this.pads) this.lay(p);

    const turned = Math.abs(Math.sin(this.group.rotation.y)) > 0.5;
    this.shade = look.contacts(BLOCKS.filter((b) => !b.over).map(({ x, z, wide, deep }) => { const [a, b] = [wide * 0.62, deep * 0.78]; return { at: this.group.localToWorld(V(x, 0.011, z)).toArray(), wide: turned ? [b, a] : [a, b] }; }));
    this.group.parent?.add(this.shade);
  }

  lay(pad) {
    pad.by = null;
    pad.mesh.position.set(RESTS[pad.side], 0.445, SOFA + 0.12);
    pad.mesh.rotation.set(0, Math.PI + (pad.side ? -0.35 : 0.3), 0);
  }

  // Sender bildet til skjermkortet.
  send() {
    const { map, colours } = this.picture;
    const { screen } = this.console;
    map.needsUpdate = true;
    if (!screen.changed) return;
    screen.changed = false;
    for (let i = 0; i < COLOURS; i++) for (let k = 0; k < 3; k++) colours.image.data[i * 4 + k] = screen.palette[i * 3 + k];
    colours.needsUpdate = true;
  }

  // --- Lyd og stemning ---

  hear(name, { side = null } = {}) {
    if (this.game.head.distanceTo(this.group.localToWorld(V(MID, 0.8, SOFA))) < 9) this.pipes.play(name);
    const good = { point: side, win: side, ko: side }[name];
    if (good === undefined || good < 0) return;
    this.mood = [0, 1].map((s) => (s === good ? 1 : -1) * (name === 'point' ? 1 : 1.6));
    if (this.seated) this.game.shudder?.(good === this.seated.side ? 0.6 : 0.25, 90);
    this.cheered = { side: good, at: this.time };
  }

  // --- Å sette seg og å gå ---

  // Du tar kontrolleren på denne siden. Er det en ape som har den, tar du over for den.
  take(side) {
    const { game, pads } = this;
    if (this.seated || game.trip || game.travelling) return;
    if (!isOpen('retro')) { game.sound.once('knapp'); game.say(`No game in it.\n${hintOf('retro')}.`, 4); return; }
    this.show = null;
    this.release(side);
    this.seated = { side, since: this.time };
    this.buttons = {};
    this.stick = { x: 0, y: 0 };
    pads[side].by = 'you';
    game.seated = this;
    game.stuck = true;
    game.arms.letGo();
    this.sword = game.sword?.root.visible ? game.sword.root : null;
    this.move(MID, SOFA + 0.06);
    game.low = EYES - game.camera.position.y;
    game.shudder?.(0.5, 60);
    this.console.join(side, { name: 'YOU', ape: chosenApe(), human: true, read: () => this.read() });
    this.invite(1 - side);
    if (!this.told) { this.told = true; game.say(game.inVR ? 'Y to get up.' : 'WASD, J and K.\nX to get up.', 5); }
  }

  // Setter deg et sted med ansiktet mot TV-en.
  move(x, z) {
    const { game, group } = this;
    const p = group.localToWorld(V(x, 0, z));
    game.place({ x: p.x / CELL - 0.5, y: p.z / CELL - 0.5, turn: -(group.rotation.y + Math.PI) / (Math.PI / 2) });
    if (!game.inVR) return;
    const way = V(0, 0, -1).applyQuaternion(game.camera.quaternion); // hodet kan være vridd i stua
    game.turnBody(-Math.atan2(-way.x, -way.z));
  }

  getUp() {
    if (!this.seated) return;
    const { game } = this;
    const { side } = this.seated;
    this.seated = null;
    game.seated = null;
    game.stuck = false;
    this.lay(this.pads[side]);
    this.console.leave(side);
    this.free();
    if (this.sword) this.sword.visible = true;
    this.move(MID + 1.6, SOFA + 0.05);
    this.rest = between(IDLE);
    this.lock = this.time + 0.6; // hånden er fortsatt lukket
  }

  // --- Apene ---

  get mates() { return this.lobby.pals?.mates ?? []; }

  // Ber den nærmeste ledige apen om å spille på denne siden, og den andre om å se på.
  invite(side) {
    const { mates } = this;
    const at = this.group.localToWorld(V(MID, 0, SOFA));
    const near = [...mates].sort((a, b) => (a.pad === side ? -9 : Math.hypot(a.x - at.x, a.z - at.z)) - (b.pad === side ? -9 : Math.hypot(b.x - at.x, b.z - at.z)));
    const [foe, fan] = near;
    const human = this.seated?.side;
    this.console.join(side, foe ? { name: foe.who.name.toUpperCase(), ape: foe.who.ape } : { name: 'LULU', ape: 'tamarin' });
    if (foe) this.sit(foe, side ? 2 : 0, side);
    if (fan && human !== undefined) this.sit(fan, human ? 2 : 0, null);
  }

  sit(mate, spot, side) {
    if (mate.act?.name === 'couch' && mate.act.spot === spot) { mate.pad = side; } else { mate.begin('couch', { length: Infinity, spot }); mate.pad = side; }
    if (side !== null) this.pads[side].by = mate;
  }

  release(side) {
    const { by } = this.pads[side];
    if (by && by !== 'you') by.pad = null;
    this.lay(this.pads[side]);
  }

  // Alle apene går ned fra sofaen igjen.
  free() {
    for (const m of this.mates) { if (m.act?.name === 'couch') m.act.length = 0; m.pad = null; }
    for (const p of this.pads) { if (p.by !== 'you') this.lay(p); }
    this.console.leave(0);
    this.console.leave(1);
    this.show = null;
  }

  // Når ingen spiller, tar apene en kamp mot hverandre innimellom.
  pass(delta) {
    const { console: machine, mates } = this;
    if (this.show) {
      this.show.time += delta;
      // Den som blir ledig sist, kommer etter. Den første sitter og venter.
      mates.forEach((m, side) => { if (!this.show.on[side] && !m.busy) this.seat(m, side); });
      const gone = mates.some((m, side) => this.show.on[side] && m.act?.name !== 'couch');
      if (machine.state === 'result') this.show.over = (this.show.over ?? 0) + delta;
      if (gone || this.show.over > 4 || this.show.time > 240) { this.free(); this.rest = between(IDLE); }
      return;
    }
    this.rest -= delta;
    if (!isOpen('retro')) return;
    if (this.rest > 0 || mates.length < 2 || mates.every((m) => m.busy) || this.lobby.panic > 0) return;
    this.show = { time: 0, on: [false, false] };
  }

  seat(mate, side) {
    this.show.on[side] = true;
    this.console.join(side, { name: mate.who.name.toUpperCase(), ape: mate.who.ape });
    this.sit(mate, side ? 2 : 0, side);
  }

  // Stedene apene trenger, i verdens mål: der de går opp, og der de sitter.
  way(spot) {
    const out = (x, y, z) => this.group.localToWorld(V(x, y, z));
    // Sitter du der, kommer den bakfra og over ryggen på sofaen, så den ikke går foran bildet.
    return { front: out(SPOTS[spot], 0, SOFA + (this.seated ? -0.8 : 0.86)), seat: out(SPOTS[spot], SEAT, SOFA + 0.06), glass: out(MID, LOW + GLASS[1] / 2, TV - 0.3) };
  }

  // Hvordan det går med den som sitter her: over null er glad. Den som bare ser på, blir glad uansett.
  feels(mate) { return mate.pad === null || mate.pad === undefined ? Math.abs(this.mood[0]) : this.mood[mate.pad]; }

  // --- Knappene ---

  // Kalles fra readControllers i spill.js i stedet for å gå og svinge.
  feel(sources) {
    const now = { x: 0, y: 0 };
    const held = {};
    for (const { gamepad: pad, handedness } of sources) {
      if (!pad) continue;
      const on = (i) => Boolean(pad.buttons[i]?.pressed);
      const [x, y] = [pad.axes[2] ?? 0, pad.axes[3] ?? 0];
      if (Math.hypot(x, y) > Math.hypot(now.x, now.y)) Object.assign(now, { x, y });
      if (handedness === 'right') Object.assign(held, { a: on(4) || on(0), b: on(5) });
      else Object.assign(held, { c: on(4) || on(0), up: on(5) });
    }
    this.stick = { x: Math.abs(now.x) > DEAD ? Math.sign(now.x) : 0, y: Math.abs(now.y) > DEAD ? -Math.sign(now.y) : 0 };
    this.buttons = held;
    if (held.up && !this.wasUp && this.time - this.seated.since > 0.5) this.leaving = true;
    this.wasUp = held.up;
  }

  read() {
    const { game, buttons } = this;
    if (game.inVR) return { ...this.stick, a: buttons.a, b: buttons.b, c: buttons.c };
    const on = (...codes) => codes.some((c) => game.keys.has(c));
    return { x: on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft'), y: on('KeyW', 'ArrowUp', 'Space') - on('KeyS', 'ArrowDown'), a: on('KeyJ', 'Enter') || Boolean(buttons.a), b: on('KeyK') || Boolean(buttons.b), c: on('KeyI') };
  }

  // Kalles i hvert bilde når hendene er på plass, som i leker.js. Her ser vi om du tar en kontroller.
  carry(delta, hands, here) {
    const { game } = this;
    if (this.seated) { this.hold(hands); this.clicked = false; return; }
    const { clicked } = this;
    this.clicked = false;
    if (!here || game.trip || this.time < (this.lock ?? 0)) return;
    const eye = this.group.worldToLocal(game.head.clone());
    if (Math.hypot(eye.x - MID, eye.z - SOFA) > NEAR) { this.shut = {}; return; }
    if (!game.inVR) {
      if (!clicked || this.lobby.toys.held.R) return;
      const ray = new THREE.Ray(game.head, game.forward);
      const spots = [...this.pads.map((p) => p.mesh.getWorldPosition(V())), this.glass.getWorldPosition(V())];
      const hit = spots.map((p, i) => ray.distanceToPoint(p) < (i < 2 ? 0.2 : 0.55));
      if (hit[0] || hit[1] || hit[2]) this.take(!hit[0] && hit[1] ? 1 : 0);
      return;
    }
    const down = this.lobby.toys.pads();
    this.shut ??= {};
    for (const side of ['L', 'R']) {
      const pressed = down[side] && !this.shut[side];
      this.shut[side] = down[side];
      if (!pressed || !hands[side] || this.lobby.toys.held[side]) continue;
      const palm = hands[side].position.clone().addScaledVector(hands[side].direction, 0.09);
      const near = this.pads.map((p) => p.mesh.getWorldPosition(V()).distanceTo(palm));
      const best = near[0] < near[1] ? 0 : 1;
      if (near[best] < GRAB) { this.take(best); return; }
    }
  }

  // Er hånden ved en ledig kontroller? Da skal den ta den, og ikke skyve deg vekk fra sofaen.
  near(palm) { return !this.seated && this.pads.some((p) => p.mesh.getWorldPosition(spot).distanceTo(palm) < GRAB + 0.04); }

  // Kontrolleren ligger mellom hendene dine.
  hold(hands) {
    const { game, group } = this;
    const { mesh } = this.pads[this.seated.side];
    const back = group.quaternion.clone().invert();
    const [l, r] = ['L', 'R'].map((s) => hands[s] && hands[s].position.clone().addScaledVector(hands[s].direction, 0.06));
    if (game.inVR && (l || r)) {
      for (const s of ['L', 'R']) if (hands[s]) hands[s].hold = 1;
      const both = l && r && l.distanceTo(r) < 0.45;
      const at = both ? l.clone().lerp(r, 0.5) : (l ?? r).clone();
      const over = both ? r.clone().sub(l).normalize() : V(1, 0, 0).applyQuaternion(game.camera.getWorldQuaternion(new THREE.Quaternion()));
      const ahead = (hands.L ?? hands.R).direction.clone().add((hands.R ?? hands.L).direction).normalize();
      const up = over.clone().cross(ahead).normalize();
      const z = over.clone().cross(up).normalize();
      mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(over, up, z)).premultiply(back);
      mesh.position.copy(group.worldToLocal(at));
      return;
    }
    mesh.position.copy(group.worldToLocal(V(0, -0.36, -0.52).applyMatrix4(game.camera.matrixWorld)));
    mesh.quaternion.copy(game.camera.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.7)).premultiply(back);
  }

  // --- Hvert bilde ---

  update(delta) {
    this.time += delta;
    const { game, console: machine, pipes } = this;
    if (this.shade && !this.shade.parent) this.group.parent?.add(this.shade);
    this.mood = this.mood.map((m) => m - Math.sign(m) * Math.min(Math.abs(m), delta * 0.6));
    if (this.seated) {
      if (this.sword) this.sword.visible = false;
      const at = this.group.worldToLocal(game.head.clone());
      if ((!game.inVR && game.keys.has('Turn')) || (this.time - this.seated.since > 0.5 && Math.hypot(at.x - MID, at.z - SOFA) > 1.3)) this.leaving = true; // også om du går fra den i stua
      if (this.leaving || this.lobby.panic > 0) { this.leaving = false; this.getUp(); }
    } else this.pass(delta);
    if (this.lobby.panic > 0) { this.free(); this.rest = 20; }
    // En ape som er på vei, skal rekke å sette seg før kampen begynner.
    machine.waiting = this.pads.some(({ by }) => by?.act?.name === 'couch' && !by.act.seated && by.act.time < LATE);
    const eye = game.head.distanceTo(this.group.localToWorld(V(MID, 0.8, SOFA)));
    if (pipes.plug(game.sound)) pipes.sing(machine.playing && eye < 7 ? machine.key : null);
    const to = this.glass.getWorldPosition(spot).sub(game.head);
    if (machine.update(delta, eye < WATCHED && to.dot(game.forward) > -0.5)) this.send();
    for (const { by, mesh } of this.pads) {
      if (!by?.act?.seated) continue;
      mesh.position.copy(this.group.worldToLocal(by.at(0, 0.37, 0.33)));
      mesh.rotation.set(-0.5, Math.PI, 0);
    }
    // Du begynner rett ved sofaen, så oppdraget skal få stå ferdig først.
    if (!this.seated && eye < 1.9 && !this.hinted && isOpen('retro') && !game.trip && !(game.quest.way && !game.quest.way.done) && !(game.noteLeft > 0)) { this.hinted = true; game.say(game.inVR ? 'Grab a pad to play.' : 'Click a pad to play.', 4); }
  }

  dispose() {
    removeEventListener('mousedown', this.down);
    removeEventListener('mouseup', this.up);
    if (this.seated) { this.game.seated = null; this.game.stuck = false; if (this.sword) this.sword.visible = true; }
    this.seated = null;
    this.pipes.dispose();
    this.set.geometry.dispose();
    this.glass.geometry.dispose();
    this.big.geometry.dispose();
    this.picture.material.dispose();
    this.picture.map.dispose();
    this.picture.colours.dispose();
    for (const p of this.pads) p.mesh.geometry.dispose();
    this.shade.geometry.dispose();
    this.shade.removeFromParent();
  }
}

// En kontroller: kryss til venstre, to knapper til høyre. x er mot høyre og z mot deg.
export function padShape(colour) {
  const parts = [];
  const put = (g, c) => parts.push(paint(g, c, 0.02));
  put(soft(0.2, 0.03, 0.09, 0.012, [0, 0, 0]), '#e4dcc8');
  put(new THREE.BoxGeometry(0.18, 0.004, 0.07).translate(0, 0.0155, 0), '#3a3a44');
  put(new THREE.BoxGeometry(0.05, 0.01, 0.016).translate(-0.056, 0.02, 0), '#15151a');
  put(new THREE.BoxGeometry(0.016, 0.01, 0.05).translate(-0.056, 0.02, 0), '#15151a');
  for (const x of [0.036, 0.066]) put(new THREE.CylinderGeometry(0.0115, 0.0115, 0.012, 16).translate(x, 0.02, 0.008 - (x - 0.036) * 0.5), colour);
  for (const x of [-0.012, 0.01]) put(new THREE.BoxGeometry(0.014, 0.006, 0.006).translate(x, 0.018, 0.018), '#9a9aa4');
  put(new THREE.BoxGeometry(0.06, 0.003, 0.012).translate(0, 0.018, -0.02), colour);
  return mergeGeometries(parts);
}
