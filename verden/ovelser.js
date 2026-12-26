// Øvelsene i jungelen: en banan å ta, og to lysende hender som viser hvordan du beveger deg.
import * as THREE from 'three';
import { LOG, TREE } from './jungel.js';
import { isOpen } from './laaser.js';
import { GLOWING, canvasTexture, shader, solid } from './kosmos.js';
import { Buttons } from './knapper.js';
import { ghost, handShape } from './viserhender.js';

const PATIENCE = [20, 12, 22, 26]; // sekunder før du får gå videre uten bananen
const AFTER = 0.2;             // sekunder etter at du er oppe i løvet, før dere er på toppen
const LEAVES = 2.3;            // så høyt må øynene dine opp fra bakken før løvet lukker seg rundt deg
const ANSWER = 25;             // svarer du ikke, begynner øvelsene
// Det første du velger når du ikke er ny. go er dit du skal: turen med vennene dine, den store jungelen eller rett til lobbyen.
const CHOICES = [
  { go: 'learn', words: ['PLAY', 'THE START'], ink: '#ffd257', colour: '#ffc83a' },
  { go: 'jungle', words: ['PLAY IN', 'THE JUNGLE'], ink: '#7dffb0', colour: '#35e07a' },
  { go: 'lobby', words: ['SKIP TO', 'THE LOBBY'], ink: '#8fd0ff', colour: '#3aa0ff' },
];
const WIDE = 960;
const across = (i, many) => (i - (many - 1) / 2) * 0.31; // meter fra midten av skiltet
const PAST = 1;                // meter forbi, så teller det også. Den som løper fra bananen, skal ikke løpe fra vennene sine
const AGAIN = 9;               // så ofte kommer beskjeden på nytt
const smooth = THREE.MathUtils.smoothstep;

// Øvelsene i rekkefølge. x og z er stedet, og up er hvor høyt over det bananen henger.
const LESSONS = [
  { show: 'walk', x: 31.4, z: 45.9, up: 0.75, vr: 'Pull yourself forward\nwith your hands!', screen: 'W A S D to walk' },
  { show: 'fast', x: 31, z: LOG + 1.9, up: 0.75, vr: 'Faster!\nLeft, right, left, right.', screen: 'Hold SHIFT to run' },
  { show: 'push', x: 31, z: LOG, up: 1.85, vr: 'Push down with both hands!', screen: 'V to jump' },
  { show: 'climb', x: TREE.x, z: TREE.z + TREE.r + 0.3, up: 2.9, vr: 'Up to the top with Pip!\nSqueeze and pull.', screen: 'Up to the top with Pip!\nHold V to climb.' },
];

function bananaShape() {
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
  // Er du helt ny, er det ingenting å velge. Da begynner det bare.
  constructor(game, bane, group, fresh = false) {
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
    if (fresh) this.answer = 'learn'; else this.ask();
  }

  // Først får du velge. Den store jungelen står der bare når den er låst opp.
  ask() {
    const { pen, map } = canvasTexture(WIDE, 440);
    pen.fillStyle = '#17120c';
    pen.fillRect(0, 0, WIDE, 440);
    pen.strokeStyle = '#8a7347';
    pen.lineWidth = 8;
    pen.strokeRect(14, 14, WIDE - 28, 412);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#f1e6cc';
    pen.font = '800 62px system-ui, sans-serif';
    pen.fillText('What do you want to do?', WIDE / 2, 78, WIDE - 80);
    const board = new THREE.Group();
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.44), new THREE.MeshBasicMaterial({ map }));
    board.add(sign);
    const { game } = this;
    this.choices = CHOICES.filter(({ go }) => go !== 'jungle' || isOpen('jungel'));
    this.choice = new Buttons(game, this.choices.map(({ words, ink, colour }, i, { length }) => {
      const x = WIDE / 2 + across(i, length) * 1000;
      pen.fillStyle = ink;
      pen.font = '800 44px system-ui, sans-serif';
      words.forEach((word, k) => pen.fillText(word, x, 296 + 48 * k, 280));
      if (!game.inVR) {
        pen.font = '600 28px system-ui, sans-serif';
        pen.fillStyle = '#b9a888';
        pen.fillText(`press ${i + 1}`, x, 396);
      }
      const material = solid(colour, { light: [0.7, 0.6, 0.4], shine: 1, glow: 0.35 });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.05, 24), material);
      const place = new THREE.Vector3(across(i, length), 0.035, 0.035);
      mesh.rotation.x = Math.PI / 2;
      mesh.position.copy(place);
      board.add(mesh);
      return { mesh, material, place, down: 0, wall: true };
    }), 0.11);
    this.board = board;
    this.boardMap = map;
    board.visible = false;
    this.group.parent.add(board);
    this.group.visible = false;
  }

  // Skiltet henger foran deg til du svarer eller går din vei.
  choose(delta) {
    const { game, board } = this;
    this.waited = (this.waited ?? 0) + delta;
    if (this.waited < 1) return;
    if (!board.visible) {
      const away = game.inVR ? 0.62 : 1.05;
      const level = Math.hypot(game.forward.x, game.forward.z) || 1;
      board.position.set(game.head.x + (game.forward.x / level) * away, game.head.y - (game.inVR ? 0.22 : 0.05), game.head.z + (game.forward.z / level) * away);
      board.lookAt(game.head.x, board.position.y, game.head.z);
      board.visible = true;
      this.choice.clicked = false;
    }
    let answer = this.choice.read();
    this.choice.spring(delta);
    if (answer < 0 && (this.waited > ANSWER || Math.hypot(game.head.x - board.position.x, game.head.z - board.position.z) > 2.6)) answer = 0;
    if (answer < 0) return;
    game.sound.once('knapp');
    this.close();
    this.answer = this.choices[answer].go;
    if (this.answer === 'learn') this.group.visible = true;
  }

  close() {
    if (!this.choice) return;
    this.choice.dispose();
    this.boardMap.dispose();
    this.board.removeFromParent();
    this.choice = null;
  }

  // Er det nå du skal opp i treet? Du faller ikke ned igjen mens det blir mørkt.
  get climbs() { return !this.hold && !this.choice && this.now >= LESSONS.length - 1; }

  get done() { return this.now >= LESSONS.length && this.free > AFTER; }

  spot(l = LESSONS[this.now]) { return new THREE.Vector3(l.x, this.bane.earthAt(l.x, l.z) + l.up, l.z); }

  update(delta) {
    const { game } = this;
    this.clock += delta;
    if (this.done) { this.group.visible = false; this.close(); return; }
    if (this.choice) { this.choose(delta); return; }
    if (this.now >= LESSONS.length) { this.free = (this.free ?? 0) + delta; this.group.visible = false; return; }
    const l = LESSONS[this.now];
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
    this.show(l, at);
    const hands = Object.values(game.hands()).map((h) => h.position);
    const got = l.show === 'climb' ? game.head.y > this.bane.earthAt(l.x, l.z) + LEAVES : game.head.distanceTo(at) < 0.8 || game.head.z < l.z - PAST || hands.some((h) => h.distanceTo(at) < 0.38);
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
      } else {
        const u = (t * 0.55 + i * 0.5) % 1;
        const pull = u < 0.55 ? smooth(u, 0, 0.55) : 1 - smooth(u, 0.55, 1);
        const out = u < 0.55 ? 0 : Math.sin(((u - 0.55) / 0.45) * Math.PI);
        const low = this.bane.earthAt(TREE.x, TREE.z);
        put(hand, side * 0.26, 0, TREE.r + 0.1 + 0.16 * out, 1.35, new THREE.Vector3(TREE.x, 0, TREE.z));
        const reach = Math.min(3.4, Math.max(1.5, head.y - low + 0.75));
        hand.position.y = low + reach - 0.75 * pull;
      }
    });
  }
}
