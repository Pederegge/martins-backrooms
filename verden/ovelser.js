// Øvelsene i jungelen: en banan å ta, og to lysende hender som viser hvordan du beveger deg.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { LOG, STUMP } from './jungel.js';
import { GLOWING, canvasTexture, shader, solid } from './kosmos.js';
import { Buttons } from './knapper.js';

const PATIENCE = [26, 30, 40]; // sekunder før du får gå videre uten bananen
const [LEARN, PLAY] = [0, 1];
const ROAM = 12;               // sekunder du har jungelen for deg selv når du hopper over øvelsene
const ANSWER = 25;             // svarer du ikke, begynner spillet uten øvelser
const AGAIN = 9;               // så ofte kommer beskjeden på nytt
const smooth = THREE.MathUtils.smoothstep;

// Øvelsene i rekkefølge. x og z er stedet, og up er hvor høyt over det bananen henger.
const LESSONS = [
  { show: 'walk', x: 31.4, z: 45, up: 0.75, vr: 'Hands on the ground.\nPull yourself forward!', screen: 'Walk with W A S D.\nGet the banana!' },
  { show: 'push', x: 31, z: LOG, up: 1.85, vr: 'Push down with both hands\nto lift yourself up!', screen: 'Press V to jump!' },
  { show: 'climb', x: STUMP.x, z: STUMP.z, up: STUMP.top + 0.6, vr: 'Grab the tree high up\nand pull down to climb!', screen: 'Walk to the tree stump.\nHold V to climb!' },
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

// En hånd med fingrene framover (-z) og håndflaten ned.
function handShape(side) {
  const parts = [new THREE.SphereGeometry(0.055, 12, 8).scale(0.85, 0.42, 1.05)];
  for (let i = 0; i < 4; i++) {
    const long = [0.075, 0.09, 0.084, 0.062][i];
    parts.push(new THREE.CapsuleGeometry(0.0115, long, 3, 8).rotateX(-Math.PI / 2).translate(0, 0, -long / 2).rotateY(-(i - 1.5) * 0.11).translate((i - 1.5) * 0.025, 0, -0.045));
  }
  parts.push(new THREE.CapsuleGeometry(0.013, 0.05, 3, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.03).rotateY(0.85).translate(-0.04, -0.004, 0.005));
  parts.push(new THREE.CylinderGeometry(0.026, 0.032, 0.16, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.12));
  const g = mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p)).scale(side * 1.7, 1.7, 1.7);
  for (const p of parts) p.dispose();
  return g;
}

const ghost = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uShow: { value: 0 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; vZ = position.z; gl_Position = projectionMatrix * v; }',
  fragmentShader: `uniform float uShow, uTime; varying vec3 vN, vV; varying float vZ;
    void main() {
      float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      gl_FragColor = vec4(mix(vec3(0.02, 0.5, 0.36), vec3(0.5, 1.0, 0.8), rim * rim), (0.5 + 0.45 * rim) * (0.88 + 0.12 * sin(uTime * 3.0)) * smoothstep(0.34, 0.1, vZ) * uShow);
      #include <colorspace_fragment>
    }`,
});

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
    this.ask();
  }

  // Først får du velge: lære å bevege deg, eller spille med en gang.
  ask() {
    const { pen, map } = canvasTexture(768, 420);
    pen.fillStyle = '#17120c';
    pen.fillRect(0, 0, 768, 420);
    pen.strokeStyle = '#8a7347';
    pen.lineWidth = 8;
    pen.strokeRect(14, 14, 740, 392);
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#f1e6cc';
    pen.font = '800 58px system-ui, sans-serif';
    pen.fillText('Do you know how to move?', 384, 84, 700);
    pen.font = '800 50px system-ui, sans-serif';
    pen.fillStyle = '#ffd257';
    pen.fillText('TEACH ME', 200, 330);
    pen.fillStyle = '#7dffb0';
    pen.fillText('JUST PLAY', 568, 330);
    if (!this.game.inVR) {
      pen.font = '600 32px system-ui, sans-serif';
      pen.fillStyle = '#b9a888';
      pen.fillText('press 1', 200, 374);
      pen.fillText('press 2', 568, 374);
    }
    const board = new THREE.Group();
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.46), new THREE.MeshBasicMaterial({ map }));
    board.add(sign);
    const { game } = this;
    this.choice = new Buttons(game, ['#ffc83a', '#35e07a'].map((colour, i) => {
      const material = solid(colour, { light: [0.7, 0.6, 0.4], shine: 1, glow: 0.35 });
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.056, 0.05, 24), material);
      const place = new THREE.Vector3(i ? 0.2 : -0.2, 0, 0.035);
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
    if (answer < 0 && (this.waited > ANSWER || Math.hypot(game.head.x - board.position.x, game.head.z - board.position.z) > 2.6)) answer = PLAY;
    if (answer < 0) return;
    game.sound.once('knapp');
    game.shudder?.(0.4, 60);
    this.answer = answer;
    this.close();
    if (answer === LEARN) this.group.visible = true;
  }

  close() {
    if (!this.choice) return;
    this.choice.dispose();
    this.boardMap.dispose();
    this.board.removeFromParent();
    this.choice = null;
  }

  get done() { return this.now >= LESSONS.length; }

  spot(l = LESSONS[this.now]) { return new THREE.Vector3(l.x, this.bane.earthAt(l.x, l.z) + l.up, l.z); }

  update(delta) {
    const { game } = this;
    this.clock += delta;
    if (this.done) { this.group.visible = false; this.close(); return; }
    if (this.choice) { this.choose(delta); return; }
    if (this.answer === PLAY) {
      this.time += delta;
      if (this.time > ROAM) this.now = Infinity;
      return;
    }
    const l = LESSONS[this.now];
    this.time += delta;
    this.told += delta;
    if (this.told > AGAIN && this.time > 1.2) { this.told = 0; game.say(game.inVR ? l.vr : l.screen, 5); }
    const at = this.spot(l);
    this.banana.position.copy(at).y += 0.05 * Math.sin(this.clock * 2);
    this.banana.rotation.set(0.3, this.clock * 1.4, 0.2);
    this.halo.position.copy(this.banana.position);
    this.halo.lookAt(game.head);
    this.show(l, at);
    const hands = Object.values(game.hands()).map((h) => h.position);
    const got = game.head.distanceTo(at) < 0.8 || hands.some((h) => h.distanceTo(at) < 0.38);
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
      if (l.show === 'walk') {
        // Rett foran deg på stien, vekselvis: ned i bakken, dra bakover, løft fram igjen.
        const u = (t * 0.62 + i * 0.5) % 1;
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
        const low = this.bane.earthAt(STUMP.x, STUMP.z);
        put(hand, side * 0.26, 0, STUMP.r + 0.1 + 0.16 * out, 1.35, new THREE.Vector3(STUMP.x, 0, STUMP.z));
        const reach = Math.min(STUMP.top - 0.4, Math.max(1.5, head.y - low + 0.75));
        hand.position.y = low + reach - 0.75 * pull;
      }
    });
  }
}
