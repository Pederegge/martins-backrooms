// Max, hunden. Figuren er laget med verktoy/lag_max.py og har ingen bevegelser i seg: alt regnes ut her.
// Kroppen bestemmer hvor hofter og skuldre er, og så bøyes beina så potene står der de skal på bakken.
//
// Alle mål er i meter i figurens eget rom: x er mot hans venstre side, y er opp og z er framover.
import * as THREE from 'three';
import { Figure, litMaterial, loadFigure } from './figur.js';
import { toon } from './strek.js';
import { wrap } from '../verden/smaatt.js';

const FILE = 'figurer/max.glb';
export const loadMax = () => loadFigure(FILE);

const LEGS = [ // step er når i skrittet poten løftes, først i trav og så i galopp
  { names: ['OverarmL', 'UnderarmL', 'PoteL'], front: true, side: 1, step: [0, 0.5] },
  { names: ['OverarmR', 'UnderarmR', 'PoteR'], front: true, side: -1, step: [0.5, 0.62] },
  { names: ['LårL', 'LeggL', 'BakfotL'], front: false, side: 1, step: [0.5, 0] },
  { names: ['LårR', 'LeggR', 'BakfotR'], front: false, side: -1, step: [0, 0.1] },
];
const TAIL = ['Hale1', 'Hale2', 'Hale3', 'Hale4'];
const GALLOP = [2.2, 3.4];       // fra trav til galopp, i meter i sekundet
const BITE = [0.16, 0.30, 0.62]; // sekunder: han samler seg, biter sammen, og er ferdig
const SHUT = 0.16;               // sekunder et blunk tar
const LID = 'vec3(0.050, 0.048, 0.058)';

// Stillingene. drop er hvor mye kroppen synker, tip hvor mye den heller (pluss er nesa ned), ahead hvor langt fram den flyttes,
// neck og head er det samme for halsen og hodet, og fore og hind er hvor langt fram potene står, og wide hvor langt ut bakpotene står.
const POSES = {
  stand: {},
  sit: { drop: 0.105, tip: -0.62, ahead: 0.035, neck: 0.36, head: 0.24, fore: 0.0, hind: 0.135, wide: 0.032 },
  lie: { drop: 0.195, tip: -0.04, ahead: 0, neck: -0.10, head: 0.12, fore: 0.115, hind: 0.12, wide: 0.045 },
  bow: { drop: 0.055, tip: 0.40, ahead: -0.045, neck: -0.42, head: -0.10, fore: 0.09, hind: 0, wide: 0.012 },
  tense: { drop: 0.030, tip: 0.06, ahead: 0.012, neck: 0.10, head: -0.06, fore: 0.015, hind: -0.02, wide: 0.012 },
};
const FIELDS = ['drop', 'tip', 'ahead', 'neck', 'head', 'fore', 'hind', 'wide'];

const V = (...a) => new THREE.Vector3(...a);
const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const [v, w, to, pole, foot] = Array.from({ length: 5 }, () => V());
const [q, back] = [new THREE.Quaternion(), new THREE.Quaternion()];
const e = new THREE.Euler();

// Lampene legger et grått slør over det svarte når de treffer rett på. På ham får de bare gi litt glans, så pelsen forblir svart.
function deep(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('(0.09 + 0.3 * outgoingLight)', '(0.022 + 0.6 * outgoingLight)').replace('(0.04 + 0.12 * uWet) * spot', '0.014 * spot');
}
const coats = new Map(); // én for hver måte delene er sydd sammen på, så like deler deler program
function coat(first) {
  if (!coats.has(first)) coats.set(first, { [`pels ${first?.name ?? ''}`]: (shader) => { first?.(shader); deep(shader); } }[`pels ${first?.name ?? ''}`]);
  return coats.get(first);
}

// Øyelokkene er svarte som resten av ham, ikke hudfargede som på apene.
function darkLids(shader) { deep(shader); shader.fragmentShader = shader.fragmentShader.replaceAll('vec3(0.86, 0.60, 0.46)', LID); }

// Et skjelett som bøyes med regning, uten bevegelser fra Blender. Dyrene i smaadyr.js bruker det samme.
export class Rigged {
  // Husker hvordan skjelettet står når ingenting er bøyd. legs er beina, og endOf svarer med hvor enden av poten er i figurens mål.
  learn(legs, endOf) {
    this.root.updateMatrixWorld(true);
    const inverse = this.root.matrixWorld.clone().invert();
    this.rest = {};
    const m = new THREE.Matrix4();
    for (const bone of Object.values(this.figure.bones)) {
      const p = V();
      const turn = new THREE.Quaternion();
      m.multiplyMatrices(inverse, bone.matrixWorld).decompose(p, turn, V());
      this.rest[bone.name] = { bone, p, turn, home: bone.position.clone(), now: V(), bent: new THREE.Quaternion() };
    }
    for (const r of Object.values(this.rest)) r.up = this.rest[r.bone.parent.name] ?? null;
    this.legs = legs.map((l) => {
      const [a, b, c] = l.names.map((n) => this.rest[n]);
      const end = endOf(l);
      return { ...l, a, b, c, end, long: [a.p.distanceTo(b.p), b.p.distanceTo(c.p)], reach: c.p.clone().sub(end) };
    });
  }

  // Bøyer en knokkel. Vinklene er i figurens akser, og kommer oppå det knokkelen over er bøyd.
  bend(name, x, y = 0, z = 0, move = null) { this.turn(name, q.setFromEuler(e.set(x, y, z, 'YXZ')), move); }

  turn(name, by, move = null) {
    const r = this.rest[name];
    const { up } = r;
    if (up) { r.bent.copy(up.bent).multiply(by); r.now.copy(r.p).sub(up.p).applyQuaternion(up.bent).add(up.now); } else { r.bent.copy(by); r.now.copy(r.p); }
    if (move) r.now.add(move);
    this.set(r);
    if (move) r.bone.position.copy(r.home).add(v.copy(move).applyQuaternion(back.copy(up?.turn ?? q.identity()).invert()));
  }

  set(r) {
    const { up, bone } = r;
    bone.quaternion.copy(r.bent).multiply(r.turn);
    if (up) bone.quaternion.premultiply(back.copy(up.bent).multiply(up.turn).invert());
  }

  // Snur en knokkel så den peker fra der den er mot to.
  point(r, from, end, target) {
    r.bent.setFromUnitVectors(v.copy(end).sub(from).normalize(), w.copy(target).sub(r.now).normalize());
    this.set(r);
  }

  // Bøyer beinet så poten havner på foot, i figurens mål. lift er hvor mye poten vippes når den er i lufta.
  step(leg, lift, foot) {
    const { a, b, c, long } = leg;
    a.now.copy(a.p).sub(a.up.p).applyQuaternion(a.up.bent).add(a.up.now);
    to.copy(leg.reach).applyAxisAngle(w.set(1, 0, 0), lift).add(foot);
    const way = v.copy(to).sub(a.now);
    const far = clamp(way.length(), 0.05, long[0] + long[1] - 0.002);
    way.normalize();
    to.copy(a.now).addScaledVector(way, far);
    // Kneet bøyes den veien det gjør i ro.
    pole.copy(b.p).sub(a.p).addScaledVector(w.copy(c.p).sub(a.p).normalize(), -w.dot(pole));
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const turn = clamp((long[0] ** 2 + far ** 2 - long[1] ** 2) / (2 * long[0] * far), -1, 1);
    const knee = pole.multiplyScalar(Math.sqrt(1 - turn * turn) * long[0]).addScaledVector(way, turn * long[0]).add(a.now);
    const ankle = to.clone();
    b.now.copy(knee);
    this.point(a, a.p, b.p, knee);
    this.point(b, b.p, c.p, ankle);
    c.now.copy(ankle);
    this.point(c, c.p, leg.end, foot);
  }

  // Et sted i verden, målt fra bakken under ham: bortover, oppover og framover.
  spot(right, up, ahead, out = V()) {
    const [s, c] = [Math.sin(this.heading), Math.cos(this.heading)];
    return out.set(this.x + right * c + ahead * s, this.ground + this.high + up, this.z - right * s + ahead * c);
  }
}

export class Dog extends Rigged {
  constructor(file, light, group, { x = 0, z = 0, heading = 0 } = {}) {
    super();
    this.figure = new Figure(file, light, { own: true, whole: () => true });
    const { figure } = this;
    const { uniforms } = figure;
    uniforms.uWet.value = 0.15; // pelsen er blank
    uniforms.uFlesh.value.set(0, 0, 0);
    uniforms.uRim.value = 0.9;
    for (const m of figure.meshes) {
      if (m.name.endsWith('strek')) continue;
      const extra = m.name.includes('øyne') ? darkLids : coat(m.userData.sewn ?? toon);
      m.material.dispose();
      m.material = litMaterial(m.userData.original, uniforms, extra);
      if (m.geometry.attributes._strek && extra !== darkLids) m.material.side = THREE.DoubleSide; // se toon i strek.js
    }
    this.root = figure.root;
    group.add(this.root);
    Object.assign(this, { x, z, heading, ground: 0, high: 0, speed: 0, phase: 0, time: Math.random() * 20, spin: 0, yaw: 0, pitch: 0, roll: 0, jaw: 0, wag: 0, ears: 0, blink: 2, bite: 9, bark: 9, shake: 9, pose: 'sit', held: Object.fromEntries(FIELDS.map((f) => [f, 0])) });
    // Enden av poten er ikke en egen knokkel, så den regnes ut fra målene i lag_max.py.
    this.learn(LEGS, (l) => (l.front ? V(0.108 * l.side, 0.022, 0.185) : V(0.104 * l.side, 0.022, -0.240)));
    this.last = { x, z, heading };
    this.update(0, V(x, 1, z + 2));
  }

  // Der hodet er nå, og der snuten er.
  get head() { return this.figure.bones.Hode.getWorldPosition(V()); }
  get mouth() { return this.figure.bones.Kjeve.getWorldPosition(V()).add(this.spot(0, 0, 0.13)).sub(this.spot(0, 0, 0)); }

  snap() { this.bite = 0; }
  woof() { this.bark = 0; }
  shiver() { this.shake = 0; }

  // pose er en av POSES. look er stedet han ser på. happy er hvor glad han er fra 0 til 1, og angry hvor sint.
  // pant er om han peser, closed om øynene er lukket, og tilt om han legger hodet på skakke.
  update(delta, eye, { pose = 'stand', look = null, happy = 0.4, angry = 0, pant = false, closed = false, tilt = 0, sniff = 0 } = {}) {
    const { figure, held: at, last } = this;
    const { uniforms } = figure;
    const soft = (k) => 1 - Math.exp(-k * delta);
    this.time += delta;
    const t = this.time;
    if (delta > 0) {
      const [dx, dz] = [this.x - last.x, this.z - last.z];
      const moved = Math.hypot(dx, dz) < 0.8 ? (dx * Math.sin(this.heading) + dz * Math.cos(this.heading)) / delta : 0;
      this.speed += (clamp(moved, -2, 6) - this.speed) * soft(12);
      this.spin += (clamp(wrap(this.heading - last.heading) / delta, -7, 7) - this.spin) * soft(9);
      Object.assign(last, { x: this.x, z: this.z, heading: this.heading });
    }
    for (const k of FIELDS) at[k] += ((POSES[pose][k] ?? 0) - at[k]) * (delta ? soft(8) : 1);
    this.pose = pose;
    const quick = Math.max(Math.abs(this.speed), Math.abs(this.spin) * 0.12);
    const go = smooth(quick, 0.05, 0.5);
    const run = smooth(quick, ...GALLOP);
    const whole = lerp(lerp(0.62, 0.42, smooth(quick, 0.5, 2.2)), 0.36, run); // sekunder for et helt skritt
    const down = lerp(0.58, 0.36, run); // så mye av skrittet står poten på bakken
    this.phase = (this.phase + (go > 0.01 ? delta / whole : 0)) % 1;
    const beat = 2 * Math.PI * this.phase;
    this.bite += delta;
    this.bark += delta;
    this.shake += delta;
    // Bittet: han trekker seg litt tilbake, kaster seg fram og biter sammen.
    const gather = smooth(this.bite, 0, BITE[0] * 0.7) * (1 - smooth(this.bite, BITE[0] * 0.8, BITE[1]));
    const lunge = smooth(this.bite, BITE[0] * 0.8, BITE[1]) * (1 - smooth(this.bite, BITE[1] + 0.08, BITE[2]));
    const voice = Math.max(0, Math.sin(Math.PI * clamp(this.bark / 0.24, 0, 1)));
    const wring = this.shake < 0.9 ? Math.sin(Math.PI * this.shake / 0.9) * Math.sin(this.shake * 42) : 0;

    // Kroppen. I galopp krummer og strekker ryggen seg.
    const bend = go * run * 0.20 * Math.sin(beat);
    const bob = go * lerp(0.008 * Math.sin(2 * beat), 0.032 * Math.sin(beat + 0.9), run);
    const breath = (pant ? 0.012 * Math.sin(t * 17) : 0.007 * Math.sin(t * 2.1)) * (1 - go);
    const lean = -clamp(this.spin * this.speed * 0.028, -0.22, 0.22);
    this.root.position.set(this.x, this.ground + this.high, this.z);
    this.root.rotation.set(0, this.heading, 0);
    figure.sway?.rest();
    this.bend('Rot', 0);
    this.bend('Kropp', at.tip + go * run * 0.10 * Math.cos(beat) + 0.10 * gather - 0.20 * lunge - 0.04 * voice, 0, lean + 0.12 * wring, V(0, bob - at.drop - 0.03 * gather + 0.035 * lunge, at.ahead - 0.05 * gather + 0.11 * lunge));
    this.bend('Bakkropp', -bend - 0.5 * breath, clamp(-this.spin * 0.035, -0.2, 0.2), 0.10 * wring + go * (1 - run) * 0.05 * Math.sin(beat));
    this.bend('Bryst', bend * 0.7 + breath, clamp(this.spin * 0.035, -0.2, 0.2), -0.18 * wring);

    // Hodet søker det han ser på, med halsen først.
    let [turn, nod] = [clamp(this.spin * 0.10, -0.4, 0.4), 0.10 * run + sniff];
    if (look) {
      const [dx, dz] = [look.x - this.x, look.z - this.z];
      const far = Math.max(0.15, Math.hypot(dx, dz) - 0.28);
      turn = clamp(wrap(Math.atan2(dx, dz) - this.heading), -1.5, 1.5);
      if (Math.abs(wrap(Math.atan2(dx, dz) - this.heading)) > 2.4) turn *= 0.3; // rett bak seg ser han ikke
      nod = -clamp(Math.atan2(look.y - (this.ground + this.high + 0.58 - at.drop * 0.6), far), -0.6, 0.85);
    }
    this.yaw += (turn - this.yaw) * soft(7);
    this.pitch += (nod - this.pitch) * soft(7);
    this.roll += (tilt - this.roll) * soft(5);
    const level = -(at.tip) * 0.15; // litt av hellingen rettes opp av seg selv
    this.bend('Hals', at.neck + level + 0.45 * this.pitch + 0.16 * gather - 0.12 * lunge - 0.10 * voice - go * 0.05 * Math.sin(2 * beat + 0.6) + 0.12 * run, 0.5 * this.yaw, 0.2 * wring);
    this.bend('Hode', at.head + 0.55 * this.pitch - 0.20 * gather - 0.10 * lunge - 0.22 * voice + 0.015 * Math.sin(t * 1.3), 0.5 * this.yaw, this.roll + 0.5 * wring);
    const open = Math.max(pant ? 0.26 + 0.05 * Math.sin(t * 17) : 0, 0.10 * angry, 0.42 * voice, 0.62 * smooth(this.bite, 0.03, BITE[0]) * (1 - smooth(this.bite, BITE[1] - 0.05, BITE[1])));
    this.jaw += (open - this.jaw) * (delta ? soft(open < this.jaw ? 34 : 22) : 1);
    this.bend('Kjeve', this.jaw);
    // Ørene: bakover når han løper eller er sint, og opp når noe er spennende.
    const ear = clamp(0.5 * run + 0.5 * angry - 0.5 * Math.abs(tilt) * 2 - 0.2 * voice + (figure.sway?.ears.at ?? 0), -0.6, 0.8);
    this.ears += (ear - this.ears) * soft(9);
    for (const [name, s] of [['ØreL', 1], ['ØreR', -1]]) this.bend(name, -0.25 * this.ears, -s * 0.55 * this.ears, s * (-0.25 * this.ears + 0.5 * wring));
    // Halen: jo gladere, jo fortere og høyere. Hele bakparten er med når han er veldig glad.
    const much = happy * (1 - 0.8 * angry) * (1 - 0.5 * run);
    this.wag += delta * (6 + 13 * happy);
    const flat = pose === 'sit' || pose === 'lie';
    TAIL.forEach((name, i) => this.bend(name, (i ? 0.02 : (flat ? -at.tip * 0.9 : 0) + 0.10) + (flat ? 0 : 0.38 * much + 0.30 * angry + 0.25 * run) * (i ? 0.35 : 1), (0.18 + 0.36 * much) * much * 1.6 * Math.sin(this.wag - 0.7 * i), 0));

    // Beina. I hvert skritt står poten stille på bakken mens kroppen går over den.
    const pace = clamp(this.speed, -1.2, 4.5);
    for (const leg of this.legs) {
      const f = (this.phase + lerp(leg.step[0], leg.step[1], run)) % 1;
      const long = pace * whole * down;
      let [along, lift, curl] = [0, 0, 0];
      if (f < down) along = long * (0.5 - f / down);
      else {
        const u = (f - down) / (1 - down);
        along = long * (-0.5 + (u * u * (3 - 2 * u)));
        lift = go * Math.sin(Math.PI * u) * lerp(0.045, 0.085, run);
        curl = go * Math.sin(Math.PI * Math.min(1, u * 1.3)) * (leg.front ? 1.0 : 0.6);
      }
      if (this.high > 0.03) { along += leg.front ? 0.05 : -0.07; lift += 0.03; curl += 0.5 * smooth(this.high, 0.03, 0.12); } // i et sprang trekkes beina inn
      foot.copy(leg.end);
      foot.z += along * (this.high > 0.03 ? 0.6 : 1) + (leg.front ? at.fore + 0.10 * lunge : at.hind) + (leg.front ? 0.02 : -0.02) * run;
      foot.x += leg.front ? 0 : leg.side * at.wide;
      foot.y += lift + (leg.front ? 0.07 * lunge : 0);
      this.step(leg, curl, foot);
    }

    // Ansiktet.
    this.blink -= delta;
    if (this.blink < -SHUT) this.blink = Math.random() < 0.15 ? 0.12 : 1.6 + Math.random() * 4;
    uniforms.uBlink.value = closed ? 1 : this.blink < 0 ? Math.sin(Math.PI * -this.blink / SHUT) : 0.55 * smooth(Math.abs(wring), 0, 0.3);
    uniforms.uMood.value.set(0.55 * smooth(happy, 0.5, 1) * (1 - angry), 0, -0.45 * angry, 0);
    uniforms.uGaze.value.set(clamp((turn - this.yaw) * 0.3, -0.2, 0.2), 0);
    figure.update(delta, eye);
    this.root.updateWorldMatrix(true, true);
  }

  dispose() { this.figure.dispose(); }
}
