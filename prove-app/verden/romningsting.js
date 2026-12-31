// Tingene i ESCAPE som rører seg: døra i buret, de to portene med hver sin leser, og nøkkelkortene. Reglene står i romningsregler.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { mouse, plate, pressed } from './plate.js';
import { COLOURS, keyCard } from './porter.js';
import { FENCE, GATES, LOCKS, PEN, ground } from './romningsoy.js';
import { Pile } from './ruinlys.js';

const V = (...a) => new THREE.Vector3(...a);
const { smoothstep: smooth } = THREE.MathUtils;
const HIGH = 3.1;            // portene
const OPENS = 1.5;           // sekunder en port bruker på å slå opp
const WAY = [1.95, -1.95];   // så langt slår de
const NEAR = 4;              // så nær må du være før platen bryr seg om deg
const RUST = [1.3, 0.9, 0.62];

const bar = (x, z, wide, high) => ({ x, z, turn: 0, wide, deep: 0.24, high, bars: true, cos: 1, sin: 0 });

// Et blad av jernstenger. Origo er hengselen, og det går mot s langs x.
function leaf(iron, s, wide, high, plated) {
  const pile = new Pile();
  const many = Math.round(wide / 0.24);
  for (let i = 0; i <= many; i++) pile.rod([(s * i * wide) / many, 0.04, 0], [(s * i * wide) / many, high + (plated ? 0.24 * (i % 2) : 0), 0], i % many ? 0.021 : 0.045, RUST, 5);
  for (const h of [0.12, high * 0.5, high - 0.04]) pile.rod([0, h, 0], [s * wide, h, 0], 0.036, RUST, 5);
  if (plated) {
    pile.box([(s * wide) / 2, high * 0.26, 0], [wide - 0.06, high * 0.42, 0.035], { tint: [1.5, 1.45, 1.36], skew: 0.01, seed: s + 3, scale: 0.4 });
    pile.rod([0, 0.12, 0.03], [s * wide, high * 0.5, 0.03], 0.024, RUST, 5);
    for (let i = 0; i < 9; i++) pile.box([s * (0.1 + (i * (wide - 0.2)) / 8), high * 0.44, 0.024], [0.034, 0.034, 0.02], { tint: [2, 1.9, 1.7] }); // nagler
  }
  return pile.mesh(iron);
}

// En plate på en stolpe. where er { x, z, turn }.
function post(group, { x, z, turn }) {
  const at = V(x, ground.at(x, z) + 0.84, z);
  const lock = { at, held: 0, wide: 0.8, ...plate(at, turn) };
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1, 8), look.prop('#43484a', { light: [0.6, 0.66, 0.68], shine: 0.6 }));
  pole.position.set(x - Math.sin(turn) * 0.07, at.y - 0.42, z - Math.cos(turn) * 0.07);
  group.add(lock.group, pole);
  return lock;
}

// En lampe i en sokkel: lys midt på glasset, mørkere mot kanten, og en mørk ring av metall rundt.
function bulb() {
  const dye = (g, tone) => { const p = g.attributes.position; const c = new Float32Array(p.count * 3); for (let k = 0; k < p.count; k++) c.fill(tone(p.getX(k), p.getY(k), p.getZ(k)), k * 3, k * 3 + 3); return g.setAttribute('color', new THREE.BufferAttribute(c, 3)); };
  const R = 0.05;
  const glass = dye(new THREE.SphereGeometry(R, 14, 10), (x, y, z) => { const t = Math.max(0, Math.abs(z) / R); return 0.22 + 0.9 * t * t + (y > R * 0.45 && y < R * 0.8 && Math.abs(x) < R * 0.4 ? 0.7 : 0); });
  const ring = dye(new THREE.TorusGeometry(R * 1.12, 0.013, 6, 16), (x, y) => (y > 0 ? 0.13 : 0.05));
  return mergeGeometries([glass, ring]);
}

// --- Buret og portene ---

export class Works {
  // boxes er det som er i veien, for apene og for vakten.
  constructor(game, group, iron, boxes) {
    Object.assign(this, { game, group, boxes, pen: { shut: false, open: 1 }, gates: { shut: false, open: 1 } });
    const { x0, x1, z0, z1, door: [a, b], high } = PEN;
    const y = ground.at((x0 + x1) / 2, (z0 + z1) / 2) - 0.05;
    this.door = new THREE.Group();
    this.door.position.set(a, y, z1);
    this.door.add(leaf(iron, 1, b - a, high, false));
    group.add(this.door);
    this.leaves = GATES.flatMap(([p, q]) => [[p, 1], [q, -1]].map(([x, s]) => {
      const hinge = new THREE.Group();
      hinge.position.set(x, Math.min(ground.at(p, FENCE), ground.at(q, FENCE)) - 0.02, FENCE);
      hinge.add(leaf(iron, s, (q - p) / 2 - 0.03, HIGH, true));
      group.add(hinge);
      return { hinge, s };
    }));
    this.locks = LOCKS.map((l) => post(group, l));
    this.readers = GATES.map(([, q]) => post(group, { x: q + 0.6, z: FENCE - 0.62, turn: Math.PI }));
    // To lamper over hver leser: én for hvert kort.
    this.lamps = new THREE.InstancedMesh(bulb(), new THREE.MeshBasicMaterial({ fog: false, vertexColors: true }), 4);
    const m = new THREE.Matrix4();
    this.readers.forEach(({ at }, i) => [-0.12, 0.12].forEach((dx, k) => { this.lamps.setMatrixAt(i * 2 + k, m.makeTranslation(at.x + dx, at.y + 0.36, at.z)); this.lamps.setColorAt(i * 2 + k, new THREE.Color(1, 0.16, 0.05)); }));
    group.add(this.lamps);
    this.blocks = {
      pen: [bar((a + b) / 2, z1, b - a, y + high)],
      gates: GATES.map(([p, q]) => bar((p + q) / 2, FENCE, q - p, Math.max(ground.at(p, FENCE), ground.at(q, FENCE)) + HIGH)),
    };
    this.unmouse = mouse(game);
    this.read(0);
  }

  // Stenger eller åpner buret eller portene. Med now er det gjort med en gang.
  set(which, shut, now = false) {
    const it = this[which];
    if (it.shut !== shut) {
      it.shut = shut;
      for (const boxes of Object.values(this.boxes)) for (const b of this.blocks[which]) if (shut) boxes.add([b]); else boxes.remove(b);
    }
    if (now) it.open = shut ? 0 : 1;
  }

  // Så mange kort er lest. Lampene går fra rødt til grønt.
  read(n) {
    this.lit = n;
    for (let i = 0; i < 4; i++) this.lamps.setColorAt(i, i % 2 < n ? new THREE.Color(0.2, 1.4, 0.4) : new THREE.Color(1.3, 0.16, 0.05));
    this.lamps.instanceColor.needsUpdate = true;
  }

  // Du holder hånda på en plate. Svarer med { what, n } når den er holdt lenge nok. may(what) sier om den virker nå.
  press(delta, may) {
    const { game } = this;
    const { head } = game;
    let hands = null;
    for (const [what, list] of [['bur', this.locks], ['port', this.readers]]) for (const [n, lock] of list.entries()) {
      const works = may(what);
      const glow = works ? 1 : 0.3;
      if (lock.glow !== glow) { lock.glow = glow; lock.front.material.color.setScalar(glow); }
      if (!works || Math.hypot(head.x - lock.at.x, head.z - lock.at.z) > NEAR) { if (lock.held) { lock.held = 0; lock.bar.visible = false; lock.glow = null; } continue; }
      if (!pressed(delta, game, lock, hands ??= game.hands())) continue;
      Object.assign(lock, { held: 0, glow: null });
      lock.bar.visible = false;
      return { what, n };
    }
    return null;
  }

  update(delta) {
    for (const it of [this.pen, this.gates]) it.open = THREE.MathUtils.clamp(it.open + (it.shut ? -delta / 0.7 : delta / OPENS), 0, 1);
    const swing = (t) => smooth(t, 0, 1) + 0.05 * Math.sin(Math.min(1, t) * Math.PI * 3) * (1 - t); // tung, og den slår litt tilbake
    this.door.rotation.y = WAY[1] * swing(this.pen.open);
    for (const { hinge, s } of this.leaves) hinge.rotation.y = -s * WAY[0] * swing(this.gates.open);
  }

  dispose() { this.unmouse(); }
}

// --- Kortene ---

// Lyset rundt et kort, så du ser det på avstand uten at det er en pil.
const shine = (colour) => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
  uniforms: { uColour: { value: new THREE.Color(colour) }, uMuch: { value: 1 }, uTime: look.shared.uTime },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy; p.z += 0.12; gl_Position = projectionMatrix * p; }',
  fragmentShader: `varying vec2 vUv; uniform vec3 uColour; uniform float uMuch, uTime;
    void main() {
      float r = length(vUv);
      float a = atan(vUv.y, vUv.x);
      float rays = 0.72 + 0.28 * sin(a * 6.0 + uTime * 0.7) * sin(a * 4.0 - uTime * 0.5);
      gl_FragColor = vec4(uColour * uMuch * (0.55 * pow(max(0.0, 1.0 - r), 2.2) * rays + 0.35 * exp(-r * r * 40.0)), 1.0);
    }`,
});

export class Cards {
  constructor(game, group) {
    this.game = game;
    this.list = [0, 1].map((n) => {
      const root = new THREE.Group();
      const card = keyCard(COLOURS[n]);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), shine(COLOURS[n]));
      root.add(card, glow);
      root.visible = false;
      group.add(root);
      return { root, card, glow, at: V(0, 0, 0), size: 0 };
    });
  }

  // cards er kortene i reglene, og holder(id) er den som bærer: { x, y, z, heading, you }.
  update(delta, cards, holder) {
    const { game } = this;
    this.list.forEach((it, n) => {
      const c = cards[n];
      const on = Boolean(c) && !c.used;
      it.size = THREE.MathUtils.clamp(it.size + (on ? delta : -delta) * 4, 0, 1);
      it.root.visible = it.size > 0;
      if (!on) { if (it.root.visible) it.root.scale.setScalar(it.size); return; }
      const time = look.shared.uTime.value;
      const by = c.by && holder(c.by);
      const to = V(c.x, (c.up ? 2.6 : ground.at(c.x, c.z)) + 0.62 + 0.05 * Math.sin(time * 1.7 + n), c.z);
      let [scale, turn, glow] = [2.3, time * 1.1 + n, 1];
      if (by?.you) {
        // Ditt eget kort henger ved venstre side, der du kan se det uten at det er i veien.
        const { forward, head } = game;
        const flat = V(forward.x, 0, forward.z).normalize();
        const hand = game.hands().L;
        if (game.inVR && hand) to.copy(hand.position).addScaledVector(hand.direction, -0.04).add(V(0, 0.085, 0));
        else to.copy(head).addScaledVector(forward, 0.62).add(V(flat.z * 0.33, 0, -flat.x * 0.33)).add(V(0, 0.2, 0).applyQuaternion(game.camera.getWorldQuaternion(new THREE.Quaternion())).negate());
        [scale, turn, glow] = [game.inVR ? 0.75 : 0.8, Math.atan2(-flat.x, -flat.z), 0.12];
      } else if (by) {
        const back = by.heading ?? 0;
        to.set(by.x - Math.sin(back) * 0.24, by.y - 0.16, by.z - Math.cos(back) * 0.24);
        [scale, turn, glow] = [1.15, back, 0.5];
      }
      if (it.size < 0.3 || it.at.distanceTo(to) > 6 || by?.you) it.at.copy(to); else it.at.lerp(to, Math.min(1, delta * 14));
      it.root.position.copy(it.at);
      it.card.rotation.y = turn;
      it.big = THREE.MathUtils.lerp(it.big ?? scale, scale, Math.min(1, delta * 8));
      it.root.scale.setScalar(it.size);
      it.card.scale.setScalar(it.big);
      it.glow.material.uniforms.uMuch.value = glow;
      it.glow.visible = !by?.you;
    });
  }
}
