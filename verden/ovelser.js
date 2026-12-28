// Øvelsene i jungelen: en banan å ta, og to lysende hender som viser hvordan du beveger deg.
import * as THREE from 'three';
import { CURTAIN, LOG } from './jungel.js';
import { GLOWING, shader, solid } from './kosmos.js';
import { KeySheet, fetchPicture } from './kontrollbilde.js';
import { PAUSED, keep, kept } from './trener.js';
import { ghost, handShape } from './viserhender.js';

const PATIENCE = [20, 12, 22, 11, 26]; // sekunder før du får gå videre uten bananen
const PRESSES = 45;            // og så lenge venter den i brillene på at du trykker på hoppeknappen
const AFTER = 0.1;             // sekunder etter at du er framme ved løvet, før det lukker seg rundt deg
const PAST = 1;                // meter forbi, så teller det også. Den som løper fra bananen, skal ikke løpe fra vennene sine
const PASSED = 8;              // men er du alt over stokken, bare så lenge
const STICK = 9;               // sekunder du ser stikka du går med
const BIG = 1.4;               // så mye større enn i pausen er arket med knappene
const STOPS = 1.5;             // så langt fra arket med knappene stopper du
const AGAIN = 9;               // så ofte kommer beskjeden på nytt
const smooth = THREE.MathUtils.smoothstep;

// Øvelsene i rekkefølge. x og z er stedet, og up er hvor høyt over det bananen henger.
const LESSONS = [
  { show: 'walk', x: 31.4, z: 45.9, up: 0.75, vr: 'Walk with the left stick,\nor pull with your hands!', screen: 'W A S D to walk' },
  { show: 'fast', x: 31, z: LOG + 1.9, up: 0.75, vr: 'Faster!\nLeft, right, left, right.', screen: 'Tap W twice to run' },
  { show: 'push', x: 31, z: LOG, up: 1.85, vr: 'Press B to jump\nover the log!', screen: 'SPACE to jump' },
  { show: 'keys', x: 31, z: CURTAIN + 0.5, up: 1.15, vr: 'These are your buttons.\nPress Y to see them again!', screen: 'These are your keys.\nPress P to see them again!' },
  { show: 'walk', x: 31, z: CURTAIN, up: 0.75, vr: 'Through the leaves!', screen: 'Through the leaves!' },
];

export function bananaShape() {
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(-0.13, 0.06, 0), new THREE.Vector3(0, -0.11, 0), new THREE.Vector3(0.13, 0.06, 0));
  const g = new THREE.TubeGeometry(curve, 14, 0.036, 6);
  const at = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    const u = Math.floor(i / 7) / 14;
    const mid = curve.getPoint(u);
    v.fromBufferAttribute(at, i).sub(mid).multiplyScalar(Math.max(0.22, Math.sin(Math.PI * Math.min(0.94, 0.06 + u * 0.88)) ** 0.5)).add(mid);
    at.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export class Lessons {
  constructor(game, bane, group) {
    Object.assign(this, { game, bane, now: 0, time: 0, clock: 0, told: 99, eaten: 0 });
    this.banana = new THREE.Mesh(bananaShape(), solid('#ffcf2a', { light: [0.75, 0.6, 0.35], shine: 0.9, glow: 0.35 }));
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shader({ uShow: { value: 1 } }, `uniform float uShow; void main() {
      vec2 p = vUv * 2.0 - 1.0; float r = length(p);
      float rays = 0.6 + 0.4 * sin(atan(p.y, p.x) * 9.0 + uTime * 0.7);
      gl_FragColor = vec4(vec3(1.0, 0.8, 0.25) * pow(max(1.0 - r, 0.0), 2.4) * 0.75 * rays * uShow, 1.0);
      #include <colorspace_fragment>
    }`, GLOWING));
    this.glow = ghost();
    this.hands = [-1, 1].map((side) => {
      const m = new THREE.Mesh(handShape(side), this.glow);
      m.rotation.order = 'YXZ';
      m.frustumCulled = false;
      return m;
    });
    this.group = new THREE.Group();
    this.group.add(this.banana, this.halo, ...this.hands);
    group.add(this.group);
    this.turn = 0;
    if (game.inVR) fetchPicture().catch(() => {}); // så bildet er klart når du kommer til arket
  }

  get done() { return this.now >= LESSONS.length && this.free > AFTER; }

  spot(l = LESSONS[this.now]) { return new THREE.Vector3(l.x, this.bane.earthAt(l.x, l.z) + l.up, l.z); }

  update(delta) {
    const { game } = this;
    this.clock += delta;
    if (this.done) { this.group.visible = false; return; }
    if (this.now >= LESSONS.length) { this.free = (this.free ?? 0) + delta; this.group.visible = false; return; }
    const l = LESSONS[this.now];
    if (l.show === 'keys') { this.board(delta, l); return; }
    if (this.hold) { this.group.visible = false; return; } // Bo rydder veien først
    this.group.visible = true;
    this.time += delta;
    this.told += delta;
    if (this.told > AGAIN && this.time > 1.2 && !game.note.visible) { this.told = 0; game.say(game.inVR ? l.vr : l.screen, 5); }
    const at = this.spot(l);
    this.banana.position.copy(at).y += 0.05 * Math.sin(this.clock * 2);
    this.banana.rotation.set(0.3, this.clock * 1.4, 0.2);
    this.halo.position.copy(this.banana.position);
    this.halo.lookAt(game.head);
    const button = l.show === 'push' && game.inVR; // ett trykk på knappen, og da skal du ikke se på noe annet enn den
    for (const hand of this.hands) hand.visible = !button;
    if (button) {
      this.leaps ??= game.arms.jumps ?? 0;
      if ((game.arms.jumps ?? 0) === this.leaps) { game.keyshow?.need('b', 'R'); if (this.time < (game.head.z < l.z - PAST ? PASSED : PRESSES)) return; }
    } else this.show(l, at);
    if (!this.now && this.time < STICK) game.keyshow?.need('stick', 'L');
    const hands = Object.values(game.hands()).map((h) => h.position);
    const got = game.head.distanceTo(at) < 0.8 || game.head.z < l.z - PAST || hands.some((h) => h.distanceTo(at) < 0.38);
    if (!got && this.time < PATIENCE[this.now]) return;
    if (got) {
      this.eaten++;
      game.sound.once('bit');
      game.shudder?.(0.5, 90);
    }
    this.now++;
    this.time = 0;
    this.told = got ? AGAIN - 1.2 : AGAIN;
  }

  // Et ark med alle knappene foran løvet, og hvilken som er pause. Der blir du stående til du har prøvd den, eller en liten stund. Bare første gang.
  board(delta, l) {
    const { game, sheet } = this;
    if (!this.time && kept(PAUSED)) { this.now++; this.told = AGAIN - 1.2; return; }
    this.group.visible = false;
    this.time += delta;
    const at = this.spot(l);
    if (!sheet) {
      this.shifts = game.shifted;
      this.sheet = new KeySheet();
      this.sheet.mesh.material.depthTest = true; // vennene kan gå foran det
      this.sheet.mesh.position.copy(at);
      this.sheet.mesh.scale.setScalar(game.inVR ? BIG : 1);
      this.sheet.mesh.onBeforeRender = (r, s, c, g, material) => { material.opacity = game.light ? 0 : smooth(this.time, 0, 0.5); }; // i pausen henger det et ark til
      this.sheet.show(Boolean(game.inVR));
      this.group.parent.add(this.sheet.mesh);
      game.say(game.inVR ? l.vr : l.screen, 7);
    }
    if (this.time > 2) game.keyshow?.need('y', 'L');
    const past = l.z + STOPS - game.head.z;
    if (past > 0) { game.body.position.z += past; game.body.updateMatrixWorld(true); game.head.setFromMatrixPosition(game.camera.matrixWorld); }
    if (game.shifted === this.shifts && this.time < PATIENCE[this.now]) return;
    keep(PAUSED);
    this.clear();
    this.now++;
    this.time = 0;
    this.told = AGAIN - 1.2;
  }

  clear() {
    const { sheet } = this;
    if (!sheet) return;
    sheet.mesh.removeFromParent();
    sheet.mesh.geometry.dispose();
    sheet.mesh.material.dispose();
    sheet.map.dispose();
    this.sheet = null;
  }

  // Hendene viser bevegelsen der du skal gjøre den.
  show(l, at) {
    const { head } = this.game;
    const t = this.clock;
    const toward = Math.atan2(head.x - at.x, head.z - at.z); // hendene peker bort fra deg
    const away = Math.hypot(head.x - at.x, head.z - at.z);
    this.glow.uniforms.uShow.value = smooth(this.time, 0.5, 1.5) * (this.game.inVR ? 1 : 0.6);
    const put = (hand, x, y, z, tilt, from) => {
      hand.position.set(x, 0, z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, toward).add(from);
      hand.position.y = y;
      hand.rotation.set(tilt, toward, 0);
    };
    this.hands.forEach((hand, i) => {
      const side = i ? 1 : -1;
      if (l.show === 'walk' || l.show === 'fast') {
        // Rett foran deg på stien, vekselvis: ned i bakken, dra bakover, løft fram igjen.
        const u = (t * (l.show === 'fast' ? 1.15 : 0.62) + i * 0.5) % 1;
        const pull = u < 0.55 ? smooth(u, 0, 0.55) : 1 - smooth(u, 0.55, 1);
        const lift = u < 0.55 ? 0 : Math.sin(((u - 0.55) / 0.45) * Math.PI);
        const from = new THREE.Vector3(at.x, 0, at.z).lerp(new THREE.Vector3(head.x, 0, head.z), Math.max(0, 1 - 1.7 / Math.max(away, 0.1)));
        put(hand, side * 0.27, 0, 0.42 * (pull - 0.5) * 2, 0.35 * lift, from);
        hand.position.y = this.bane.earthAt(hand.position.x, hand.position.z) + 0.05 + 0.24 * lift;
      } else if (l.show === 'push') {
        // Begge hendene oppå stokken: ned, og hele deg opp.
        const u = (t * 0.5) % 1;
        const down = smooth(u, 0.1, 0.5) * (1 - smooth(u, 0.85, 1));
        const front = Math.sign(head.z - LOG) || 1;
        put(hand, side * 0.3, 0, 0, -0.5 * (1 - down), new THREE.Vector3(at.x, 0, LOG + 0.1 * front));
        hand.position.y = 0.5 + 0.5 * (1 - down);
      }
    });
  }
}
