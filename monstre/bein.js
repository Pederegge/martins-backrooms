// Ferdige ganger under egne slag: beina går dit figuren faktisk flytter seg, mens overkroppen gjør noe annet, som å løfte spydet.
// Stegene er fra Mesh2Motion (CC0) og gjort om i verden/verktoy/vaktbein.cjs. Er filen ikke kommet, går figuren som før.
import * as THREE from 'three';
import { wrap } from '../verden/smaatt.js';

const MANY = 32;      // stillinger i hver runde
const WIDE = 17;      // tall i hver stilling: hoften, og stedet og vinkelen til hver fot
// Rekkefølgen i filen. go er hvor langt figuren kommer på én runde, i meter.
const GAITS = { walk: { go: 1.3 }, run: { go: 2.083 }, back: { go: 0.836 }, side: { go: 0.696 } };
const PACES = new Set(['Gå', 'Løp', 'Jakt']);
const ALSO = new Set(['Angrep', 'Stå']); // her går beina bare når den flytter seg
const LOW = [0.05, 0.09]; // så mye synker hoften når den går og løper
const READY = { low: 0.11, apart: 0.24, wide: 1.2 }; // klar til å storme: knærne bøyd og det ene beinet godt foran
const STEP = 0.45;        // hvor høyt den løfter føttene når den snur på stedet
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const [hipAt, joint, knee, way, pole, aim, was] = Array.from({ length: 7 }, V);
const [hipTurn, above, thigh, q] = Array.from({ length: 4 }, Q);

let steps = null;
const ready = fetch(new URL('./figurer/vaktbein-1.bin', import.meta.url)).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) steps = new Int16Array(b); }).catch(() => {});
export const legsReady = () => ready;

const pose = () => ({ hip: V(), feet: [0, 1].map(() => ({ at: V(), turn: Q() })) });
const one = pose();

// Stillingen i en gange på et sted i runden, 0 til 1. mirror bytter høyre og venstre.
function read(index, phase, mirror, out) {
  const t = (((phase + (mirror ? 0.5 : 0)) % 1) + 1) % 1 * MANY;
  const i = Math.floor(t) % MANY;
  const [a, b, k] = [(index * MANY + i) * WIDE, (index * MANY + ((i + 1) % MANY)) * WIDE, t - Math.floor(t)];
  const at = (n) => lerp(steps[a + n], steps[b + n], k);
  const flip = mirror ? -1 : 1;
  out.hip.set(at(0) * flip, at(1), at(2)).multiplyScalar(1e-4);
  for (const f of [0, 1]) {
    const n = 3 + 7 * (mirror ? 1 - f : f);
    out.feet[f].at.set(at(n) * flip, at(n + 1), at(n + 2)).multiplyScalar(1e-4);
    out.feet[f].turn.set(at(n + 3), at(n + 4) * flip, at(n + 5) * flip, at(n + 6)).normalize();
  }
}

export class Legs {
  // figure må stå i hvilestillingen sin når denne lages.
  constructor(figure) {
    this.figure = figure;
    const { bones, root } = figure;
    root.updateMatrixWorld(true);
    const back = root.matrixWorld.clone().invert();
    const place = (b) => b.getWorldPosition(V()).applyMatrix4(back);
    const turned = root.getWorldQuaternion(Q()).invert();
    const turn = (b) => turned.clone().multiply(b.getWorldQuaternion(Q()));
    this.sides = ['L', 'R'].map((s) => {
      const [a, b, c] = ['Lår', 'Legg', 'Fot'].map((n) => bones[n + s]);
      const [pa, pb, pc] = [a, b, c].map(place);
      return { bones: [a, b, c], home: pc, long: [pa.distanceTo(pb), pb.distanceTo(pc)], ways: [pb.clone().sub(pa).normalize(), pc.clone().sub(pb).normalize()], turns: [a, b, c].map(turn), at: V(), turn: Q() };
    });
    this.hip = { bone: bones.Hofte, up: bones.Hofte.parent, home: bones.Hofte.position.clone() };
    // Fra figuren til knokkelen over hoften, slik den står i ro. Der legges hoften opp og ned.
    this.upright = turn(this.hip.up).invert();
    this.gait = pose();
    this.much = 0;
    this.reset();
  }

  reset() {
    this.last = null;
    this.ahead = this.aside = this.spin = this.phase = this.moving = this.turning = 0;
    this.parts = [1, 0, 0, 0];
    this.running = 0;
    this.stretch = 1;
  }

  // Hvor figuren er nå. Svarer ikke, men husker hvilken vei og hvor fort den går.
  step(delta, x, z, heading, size) {
    if (delta <= 0) return;
    const before = this.last ?? { x, z, heading };
    let [dx, dz] = [(x - before.x) / size, (z - before.z) / size];
    if (Math.hypot(dx, dz) > 0.6) dx = dz = 0; // flyttet, ikke gått
    this.last = { x, z, heading };
    const soft = 1 - Math.exp(-14 * delta);
    const [s, c] = [Math.sin(heading), Math.cos(heading)];
    this.ahead += ((dx * s + dz * c) / delta - this.ahead) * soft;
    this.aside += ((dx * c - dz * s) / delta - this.aside) * soft;
    this.spin += (Math.abs(wrap(heading - before.heading)) / delta - this.spin) * soft;
    const speed = Math.hypot(this.ahead, this.aside);
    this.moving = smoothstep(speed, 0.08, 0.45);
    this.turning = smoothstep(this.spin, 0.5, 1.6) * (1 - this.moving);
    // Hvor mye det er av hver gange. Farten framover avgjør om den går eller løper.
    const all = Math.abs(this.ahead) + Math.abs(this.aside) || 1;
    const on = Math.max(0, this.ahead) / all;
    this.running = smoothstep(speed, 0.9, 2.4);
    this.parts = [on * (1 - this.running), on * this.running, Math.max(0, -this.ahead) / all, Math.abs(this.aside) / all];
    const own = Object.values(GAITS).reduce((sum, g, i) => sum + g.go * this.parts[i], 0) || 1.3;
    // Går det fortere enn i den ferdige gangen, blir skrittene både lengre og raskere.
    this.stretch = clamp(Math.sqrt(speed / (own * 1.15)), 0.8, 1.35);
    const go = own * this.stretch;
    this.phase = (this.phase + Math.max((speed / go) * Math.min(1, this.moving * 3), 1.3 * this.turning) * delta) % 1;
  }

  // Overkroppen går i takt med beina når den bare går.
  lead(action, name) { if (steps && PACES.has(name) && this.moving > 0.02) action.time = this.phase * action.getClip().duration; }

  // Legger beina på plass etter at bevegelsen er spilt.
  apply(delta, name) {
    const pace = PACES.has(name);
    const want = !steps ? 0 : pace ? 1 : ALSO.has(name) ? Math.max(this.moving, this.turning) : 0;
    this.much += (want - this.much) * (1 - Math.exp(-13 * delta));
    if (this.much < 0.01) return;
    const { much, gait, hip, moving, turning } = this;
    const ready = pace ? 1 - moving : 0;
    gait.hip.set(0, 0, 0);
    for (const f of gait.feet) { f.at.set(0, 0, 0); f.turn.set(0, 0, 0, 0); }
    const total = this.parts.reduce((a, b) => a + b, 0);
    const parts = total > 0.01 ? this.parts : [1, 0, 0, 0];
    parts.forEach((part, i) => {
      if (part < 0.01) return;
      read(i, this.phase, i === 3 && this.aside > 0, one);
      gait.hip.addScaledVector(one.hip, part);
      one.feet.forEach((f, k) => {
        const to = gait.feet[k];
        to.at.addScaledVector(f.at, part);
        const sign = to.turn.dot(f.turn) < 0 ? -part : part;
        to.turn.set(to.turn.x + f.turn.x * sign, to.turn.y + f.turn.y * sign, to.turn.z + f.turn.z * sign, to.turn.w + f.turn.w * sign);
      });
    });
    // Hoften. Helningen og vridningen er fra overkroppen sin bevegelse, høyden er fra beina.
    way.set(gait.hip.x * moving, gait.hip.y * moving - lerp(lerp(LOW[0], LOW[1], this.running), READY.low, ready), gait.hip.z * moving).applyQuaternion(this.upright).add(hip.home);
    hip.bone.position.lerp(way, much);
    this.chain(hip.bone, hipAt, hipTurn);
    this.sides.forEach((side, i) => {
      const { bones, home, long, ways, turns } = side;
      const foot = gait.feet[i];
      foot.turn.normalize();
      // Der foten står når den er i ro: den ene litt foran den andre.
      aim.set(home.x * READY.wide, home.y, home.z + (i ? -1 : 1) * READY.apart);
      const lift = (foot.at.y - home.y) * Math.max(moving, STEP * turning);
      aim.x = lerp(aim.x, home.x + (foot.at.x - home.x) * this.stretch, moving);
      aim.z = lerp(aim.z, foot.at.z * this.stretch, moving);
      aim.y = home.y + lift;
      q.identity().slerp(foot.turn, moving);
      // Der bevegelsen selv har foten.
      joint.copy(bones[0].position).applyQuaternion(hipTurn).add(hipAt);
      if (much < 0.995) {
        thigh.copy(hipTurn).multiply(bones[0].quaternion);
        was.copy(bones[1].position).applyQuaternion(thigh).add(joint);
        above.copy(thigh).multiply(bones[1].quaternion);
        was.add(way.copy(bones[2].position).applyQuaternion(above));
        aim.lerp(was, 1 - much);
        above.multiply(bones[2].quaternion).multiply(side.turn.copy(turns[2]).invert());
        q.slerp(above, 1 - much);
      }
      // To ledd fra hoften til foten, med kneet fram og litt ut. Rekker ikke beinet så langt, løftes hælen.
      way.copy(aim).sub(joint);
      const far = clamp(way.length(), 0.25, (long[0] + long[1]) * 0.998);
      way.normalize();
      pole.set(i ? -0.16 : 0.16, 0, 1).addScaledVector(way, -pole.dot(way)).normalize();
      const along = (long[0] ** 2 - long[1] ** 2 + far ** 2) / (2 * far);
      knee.copy(joint).addScaledVector(way, along).addScaledVector(pole, Math.sqrt(Math.max(0, long[0] ** 2 - along ** 2)));
      aim.copy(joint).addScaledVector(way, far);
      thigh.setFromUnitVectors(ways[0], way.copy(knee).sub(joint).normalize()).multiply(turns[0]);
      bones[0].quaternion.copy(above.copy(hipTurn).invert().multiply(thigh));
      side.turn.setFromUnitVectors(ways[1], way.copy(aim).sub(knee).normalize()).multiply(turns[1]);
      bones[1].quaternion.copy(above.copy(thigh).invert().multiply(side.turn));
      bones[2].quaternion.copy(above.copy(side.turn).invert().multiply(q).multiply(turns[2]));
    });
  }

  // Stedet og vinkelen til en knokkel, sett fra figuren.
  chain(bone, at, turn) {
    at.copy(bone.position);
    turn.copy(bone.quaternion);
    for (let o = bone.parent; o && o !== this.figure.root; o = o.parent) { at.multiply(o.scale).applyQuaternion(o.quaternion).add(o.position); turn.premultiply(o.quaternion); }
  }
}
