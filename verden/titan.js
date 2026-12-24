// Titanen i ruinbyen. Her bestemmes hvor den går og hvor den tramper. Figuren får bare vite hvor føttene skal stå.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';

// Alle tider er i sekunder, og avstander i meter.
export const TITAN = {
  tall: 26,
  sole: [1.35, 2.3],   // halve bredden og lengden på fotsålen
  stride: 8.5,         // det lengste steget
  walk: 1.5,           // så lenge varer et vanlig steg
  follow: 0.75,        // skyggen følger deg så lenge
  locked: 1.45,        // og så lenge står den stille før foten kommer
  slam: 0.3,           // den siste delen av det, når foten faller
  rest: [2.4, 1.5],    // pusten mellom hvert tramp, til å begynne med og når alle håndtakene er nede
  reach: 14,           // så nær må den være for å trampe
  lost: 4,             // så lenge må du være under tak før den mister deg
  search: 13,          // og så lenge leter den et annet sted
};

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// --- Figuren som brukes til den ordentlige er ferdig ---

// Et ledd: en lem fra ett punkt til et annet, med tykkelse r0 og r1.
function limb(r0, r1, sides = 10) {
  const g = new THREE.CylinderGeometry(r1, r0, 1, sides, 5, false).translate(0, 0.5, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = p.getY(i);
    const swell = 1 + 0.2 * Math.sin(Math.PI * Math.min(1, Math.max(0, t * 1.2 - 0.05)));
    p.setXYZ(i, p.getX(i) * swell, t, p.getZ(i) * swell);
  }
  g.computeVertexNormals();
  return g;
}

function skin() {
  return new THREE.ShaderMaterial({
    uniforms: { ...air },
    vertexShader: /* glsl */`
      varying vec3 vN, vP, vO;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vO = position; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      varying vec3 vN, vP, vO;
      ${DUSTY}
      float rnd(vec3 p) { return fract(sin(dot(floor(p), vec3(12.99, 78.23, 37.7))) * 43758.5); }
      void main() {
        vec3 n = normalize(vN);
        float vein = smoothstep(0.93, 1.0, sin(vP.y * 1.3 + 2.5 * sin(vO.x * 3.0 + vO.z * 2.0)));
        vec3 c = vec3(0.86, 0.84, 0.82) * (0.88 + 0.12 * sin(vP.y * 0.9 + vO.x * 4.0)) * (1.0 - 0.18 * vein);
        gl_FragColor = vec4(dusty(c, n, vP), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Setter en lem mellom to punkter.
const [up, way, spin] = [new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Quaternion()];
function stretch(mesh, from, to, side) {
  way.subVectors(to, from);
  const long = way.length();
  mesh.position.copy(from);
  mesh.quaternion.setFromUnitVectors(up, way.divideScalar(long || 1));
  if (side) mesh.quaternion.multiply(spin.setFromAxisAngle(up, side));
  mesh.scale.set(1, long, 1);
}

// Kneet eller albuen: midt mellom a og b, bøyd ut den veien bend peker.
function joint(a, b, one, two, bend, out) {
  const d = Math.min(a.distanceTo(b), (one + two) * 0.999);
  const along = (one * one - two * two + d * d) / (2 * d);
  const off = Math.sqrt(Math.max(0, one * one - along * along));
  const dir = out.subVectors(b, a).normalize().clone();
  const side = bend.clone().addScaledVector(dir, -bend.dot(dir)).normalize();
  return out.copy(a).addScaledVector(dir, along).addScaledVector(side, off);
}

export function placeholderTitan() {
  const root = new THREE.Group();
  const look = skin();
  const add = (g, parent = root) => { const m = new THREE.Mesh(g, look); m.frustumCulled = false; parent.add(m); return m; };
  const legs = ['L', 'R'].map((side) => ({ side, thigh: add(limb(1.5, 1.05)), shin: add(limb(1.0, 0.62)), foot: add(new THREE.SphereGeometry(1, 14, 8).scale(1.25, 0.62, 2.3)) }));
  const trunk = add(limb(1.75, 2.7, 14));
  const hips = add(new THREE.SphereGeometry(1.95, 14, 10).scale(1.15, 0.8, 0.9));
  const arms = ['L', 'R'].map((side) => ({ side, upper: add(limb(0.95, 0.62)), lower: add(limb(0.68, 0.45)), hand: add(new THREE.SphereGeometry(0.75, 10, 8).scale(0.8, 1.5, 0.6)) }));
  const head = new THREE.Group();
  root.add(head);
  add(new THREE.SphereGeometry(1.5, 18, 14).scale(0.85, 1.15, 0.95), head);
  const dark = new THREE.MeshBasicMaterial({ color: 0x030303 });
  const eyes = [-0.5, 0.5].map((x) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.27, 10, 8), dark); m.position.set(x, 0.25, 1.22); head.add(m); return m; });
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.55, 14, 10).scale(1, 0.5, 0.4), dark);
  mouth.position.set(0, -0.75, 1.12);
  head.add(mouth);
  const [hip, knee, ankle, chest, hand, elbow, aim] = Array.from({ length: 7 }, () => new THREE.Vector3());
  const pelvis = new THREE.Vector3();
  let time = 0;
  return {
    root,
    update(delta, { feet, heading, look: target, roar = 0 }) {
      time += delta;
      const f = new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading));
      const r = new THREE.Vector3(f.z, 0, -f.x);
      pelvis.copy(feet.L).add(feet.R).multiplyScalar(0.5);
      const low = Math.min(feet.L.y, feet.R.y);
      const wide = feet.L.distanceTo(feet.R);
      pelvis.y = low + 12.4 - Math.min(2.6, wide * wide * 0.022);
      hips.position.copy(pelvis);
      hips.rotation.y = heading;
      for (const { side, thigh, shin, foot } of legs) {
        const s = side === 'L' ? 1 : -1;
        hip.copy(pelvis).addScaledVector(r, s * 1.35);
        ankle.copy(feet[side]).addScaledVector(f, -0.9);
        ankle.y += 1.1;
        joint(hip, ankle, 6.4, 6.4, f, knee);
        stretch(thigh, hip, knee);
        stretch(shin, knee, ankle);
        foot.position.copy(feet[side]);
        foot.position.y += 0.55;
        foot.rotation.set(Math.min(0.5, Math.max(0, feet[side].y - low) * 0.06), heading, 0, 'YXZ');
      }
      chest.copy(pelvis).addScaledVector(f, 1.9 + 0.5 * roar);
      chest.y += 7.6 - 0.8 * roar;
      stretch(trunk, pelvis, chest);
      for (const { side, upper, lower, hand: palm } of arms) {
        const s = side === 'L' ? 1 : -1;
        const swing = f.dot(way.subVectors(feet[side === 'L' ? 'R' : 'L'], pelvis)) * 0.45;
        hip.copy(chest).addScaledVector(r, s * 2.7);
        hip.y -= 0.6;
        hand.copy(hip).addScaledVector(r, s * (1.0 + roar)).addScaledVector(f, 1.4 + swing + 1.5 * roar);
        hand.y -= 9.2 - 1.5 * roar;
        joint(hip, hand, 5, 5, way.copy(f).negate().clone(), elbow);
        stretch(upper, hip, elbow);
        stretch(lower, elbow, hand);
        palm.position.copy(hand);
        palm.position.y -= 0.7;
        palm.rotation.y = heading;
      }
      head.position.copy(chest).addScaledVector(f, 0.9);
      head.position.y += 1.7;
      head.lookAt(aim.copy(target));
      head.rotateZ(0.09 * Math.sin(time * 0.7));
      mouth.scale.set(1 + 0.2 * roar, 1 + 2.2 * roar, 1);
      for (const e of eyes) e.scale.setScalar(1 + 0.15 * roar);
    },
    dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); root.removeFromParent(); },
  };
}

// Skyggen på bakken der foten kommer. Den legger seg etter bakken under.
function warning() {
  const g = new THREE.PlaneGeometry(1, 1, 8, 12).rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 0 }, uClose: { value: 0 } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uMuch, uClose, uTime; varying vec2 vAt;
      void main() {
        float r = length(vAt * vec2(1.0 + 0.12 * vAt.y, 1.0));
        float soft = mix(0.75, 0.12, uClose);
        float a = smoothstep(1.0, 1.0 - soft, r) * uMuch * mix(0.45, 0.9, uClose);
        float rim = smoothstep(0.1, 0.0, abs(r - 0.93)) * uMuch * (0.35 + 0.65 * uClose);
        gl_FragColor = vec4(mix(vec3(0.0), vec3(0.42, 0.03, 0.01), rim), max(a, rim * 0.85));
        #include <colorspace_fragment>
      }`,
  }));
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.renderOrder = 3;
  const start = g.attributes.position.array.slice();
  return {
    mesh,
    lay(at, heading, bane, sole) {
      const p = g.attributes.position;
      const [c, s] = [Math.cos(heading), Math.sin(heading)];
      for (let i = 0; i < p.count; i++) {
        const [u, v] = [start[i * 3] * 2 * sole[0] * 1.25, -start[i * 3 + 2] * 2 * sole[1] * 1.2];
        const [x, z] = [at.x + u * c + v * s, at.z - u * s + v * c];
        p.setXYZ(i, x, bane.topAt(x, z) + 0.06, z);
      }
      p.needsUpdate = true;
    },
  };
}

export class Titan {
  // onStep(sted, tungt, traff) kalles hver gang en fot treffer bakken.
  constructor(game, bane, scene, { figure = placeholderTitan(), onStep = () => {} } = {}) {
    Object.assign(this, { game, bane, figure, onStep });
    this.shadow = warning();
    scene.add(figure.root, this.shadow.mesh);
    this.hide();
  }

  hide() {
    this.state = 'borte';
    this.figure.root.visible = this.shadow.mesh.visible = false;
  }

  // Dukker opp et sted. fierce går fra 0 til 1 og gjør pausene kortere.
  appear(x, z, heading = Math.PI) {
    const r = { x: Math.cos(heading), z: -Math.sin(heading) };
    const foot = (s) => new THREE.Vector3(x + r.x * s * 1.7, this.bane.topAt(x + r.x * s * 1.7, z + r.z * s * 1.7), z + r.z * s * 1.7);
    this.feet = { L: foot(1), R: foot(-1) };
    this.heading = heading;
    this.swing = null;
    this.wait = 1;
    this.roar = 0;
    this.calling = 0;
    this.under = 0;
    this.lost = 0;
    this.turn = 'L';
    this.state = 'går';
    this.fierce ??= 0;
    this.goal = null;
    this.stomps = 0;
    this.before = null;
    this.speed = new THREE.Vector3();
    this.figure.root.visible = true;
    this.figure.update(0, { feet: this.feet, heading, look: this.game.head, roar: 0 });
  }

  get at() { return { x: (this.feet.L.x + this.feet.R.x) / 2, z: (this.feet.L.z + this.feet.R.z) / 2 }; }

  // Hvor nær er den, fra 0 til 1?
  get near() { return this.state === 'borte' ? 0 : 1 - smooth(flat(this.at, this.game.head), 10, 60); }

  call(seconds = 2.4) {
    this.calling = seconds;
    this.game.sound?.from('titanbrol', [this.at.x, 22, this.at.z], { level: 2.6, reach: 26 });
  }

  update(delta, { reach = TITAN.reach, limit = null } = {}) {
    if (this.state === 'borte') return;
    const { game, bane } = this;
    const { head } = game;
    // Farten din, litt jevnet ut.
    if (this.before && delta) this.speed.lerp(way.subVectors(head, this.before).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 5));
    this.before = (this.before ?? new THREE.Vector3()).copy(head);
    // Er du under tak lenge nok, går den og leter et annet sted.
    this.under = bane.covered(head.x, head.z) ? this.under + delta : Math.max(0, this.under - delta * 2);
    if (this.lost > 0) {
      this.lost -= delta;
      if (this.lost <= 0 || (!bane.covered(head.x, head.z) && flat(this.at, head) < 24 && this.lost < TITAN.search - 5)) { this.lost = 0; this.goal = null; this.call(); }
    } else if (this.under > TITAN.lost && !this.stomping) {
      this.lost = TITAN.search;
      const a = Math.atan2(this.at.x - head.x, this.at.z - head.z) + (Math.random() - 0.5) * 1.6;
      this.goal = { x: THREE.MathUtils.clamp(head.x + Math.sin(a) * 34, 6, 58), z: THREE.MathUtils.clamp(head.z + Math.cos(a) * 34, 36, 146) };
    }
    this.calling = Math.max(0, this.calling - delta);
    this.roar += ((this.calling > 0 ? 1 : 0) - this.roar) * Math.min(1, delta * 4);
    const target = this.goal ?? head;
    if (this.swing) this.move(delta);
    else {
      this.wait -= delta;
      if (this.wait <= 0) this.choose(target, reach, limit);
    }
    // Kroppen snur seg sakte mot målet.
    const want = Math.atan2(target.x - this.at.x, target.z - this.at.z);
    this.heading += Math.atan2(Math.sin(want - this.heading), Math.cos(want - this.heading)) * Math.min(1, delta * 0.9);
    this.figure.update(delta, { feet: this.feet, heading: this.heading, look: this.goal ? way.set(this.goal.x, 0, this.goal.z).clone() : head, roar: this.roar });
  }

  get stomping() { return this.swing?.kind === 'tramp'; }

  choose(target, reach, limit) {
    const { feet, bane, game } = this;
    const side = this.turn;
    const stand = feet[side === 'L' ? 'R' : 'L'];
    const far = flat(stand, target);
    if (!this.goal && far < reach && !game.trip && !game.scare) {
      // Foten som er lengst unna, blir løftet over deg.
      this.stomps++;
      const ahead = this.fierce > 0 && this.stomps % 4 === 0; // etter det første håndtaket er det noen tramp som kommer der du er på vei, så da må du svinge
      this.swing = { kind: 'tramp', side, time: 0, from: feet[side].clone(), to: new THREE.Vector3(game.head.x, 0, game.head.z), ahead, way: Math.atan2(game.head.x - stand.x, game.head.z - stand.z) };
      this.shadow.mesh.visible = true;
      this.game.sound?.from('titanloft', [game.head.x, 8, game.head.z], { level: 1.1, reach: 8 });
      return;
    }
    // Vanlig steg mot målet. Den holder seg litt bak deg, så den ikke går forbi.
    const long = THREE.MathUtils.clamp(far - (this.goal ? 0 : 6), 0, TITAN.stride);
    if (long < 1.5) { this.wait = 0.4; if (this.goal && this.lost < 6) this.goal = null; return; }
    const way_ = Math.atan2(target.x - stand.x, target.z - stand.z);
    const s = side === 'L' ? 1.7 : -1.7;
    let to = null;
    for (const [turn, part] of [[0, 1], [0.35, 1], [-0.35, 1], [0, 0.6], [0.8, 0.8], [-0.8, 0.8]]) {
      const [x, z] = [stand.x + Math.sin(way_ + turn) * long * part + Math.cos(way_) * s, stand.z + Math.cos(way_ + turn) * long * part - Math.sin(way_) * s];
      to ??= new THREE.Vector3(x, 0, z);
      if (bane.isInside(x, z)) { to.set(x, 0, z); break; }
    }
    if (limit) to.z = Math.max(limit, to.z);
    to.y = bane.topAt(to.x, to.z);
    // Den tramper ikke på deg uten å sikte først.
    if (flat(to, game.head) < 4.5) { const a = Math.atan2(to.x - game.head.x, to.z - game.head.z); to.x = game.head.x + Math.sin(a) * 5; to.z = game.head.z + Math.cos(a) * 5; to.y = bane.topAt(to.x, to.z); }
    this.swing = { kind: 'steg', side, time: 0, from: feet[side].clone(), to, lift: bane.hurdle?.(feet[side], to) ?? 4.2, long: TITAN.walk * (0.85 + 0.15 * Math.random()) };
  }

  move(delta) {
    const { swing: w, feet, bane, game } = this;
    w.time += delta;
    const foot = feet[w.side];
    if (w.kind === 'steg') {
      const t = Math.min(1, w.time / w.long);
      const s = t * t * (3 - 2 * t);
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, w.to.y, s) + w.lift * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.9;
      if (t >= 1) this.land(false);
      return;
    }
    const { follow, locked, slam, sole } = TITAN;
    const { shadow } = this;
    if (w.time < follow || !w.set) {
      w.to.x = game.head.x + (w.ahead ? this.speed.x * locked * 0.95 : 0);
      w.to.z = game.head.z + (w.ahead ? this.speed.z * locked * 0.95 : 0);
      if (w.time >= follow) w.set = true;
      w.to.y = bane.topAt(w.to.x, w.to.z);
      shadow.lay(w.to, w.way, bane, sole);
    }
    const { uMuch, uClose } = shadow.mesh.material.uniforms;
    uMuch.value = smooth(w.time, 0, 0.35);
    uClose.value = smooth(w.time, follow * 0.6, follow + locked);
    const end = follow + locked;
    const over = Math.min(1, w.time / (end - slam));
    const s = over * over * (3 - 2 * over);
    const high = w.to.y + 8.5;
    if (w.time < end - slam) {
      foot.lerpVectors(w.from, w.to, s);
      foot.y = mix(w.from.y, high, Math.sin(over * Math.PI / 2));
    } else {
      const d = Math.min(1, (w.time - end + slam) / slam);
      foot.copy(w.to);
      foot.y = mix(high, w.to.y, d * d);
      if (d >= 1) this.land(true);
    }
  }

  land(heavy) {
    const { swing: w, game, bane } = this;
    this.feet[w.side].copy(w.to);
    this.swing = null;
    this.turn = w.side === 'L' ? 'R' : 'L';
    this.shadow.mesh.visible = false;
    let hit = false;
    if (heavy) {
      const [dx, dz] = [game.head.x - w.to.x, game.head.z - w.to.z];
      const along = dx * Math.sin(w.way) + dz * Math.cos(w.way);
      const across = dx * Math.cos(w.way) - dz * Math.sin(w.way);
      const inside = (across / (TITAN.sole[0] + 0.15)) ** 2 + (along / (TITAN.sole[1] + 0.1)) ** 2 < 1;
      // Er det et dekk mellom deg og foten, er det dekket som får støyten.
      hit = inside && game.head.y > w.to.y - 0.4 && !bane.covered(game.head.x, game.head.z);
      this.wait = mix(...TITAN.rest, this.fierce) * (0.85 + 0.3 * Math.random());
      if (this.stomps % 4 === 0) this.call(1.8);
    } else this.wait = 0.12;
    this.onStep(w.to, heavy, hit);
  }

  dispose() {
    this.figure.dispose();
    this.shadow.mesh.geometry.dispose();
    this.shadow.mesh.material.dispose();
    this.shadow.mesh.removeFromParent();
  }
}

