// En figur som mister kraften og faller av seg selv. Kroppen er punkter i leddene med faste avstander mellom,
// og den faller fra akkurat den stillingen den er i. Da blir ingen fall like, og ingen stivner på veien.
import * as THREE from 'three';

const STEP = 1 / 90;
const ROUNDS = 9;
const GRAVITY = 9.8;

// Hvor punktet sitter, hvor tykt det er der, og hvor tungt det er. add er et sted ut fra knokkelen, i figurens egne akser.
const POINTS = {
  hofte: ['Hofte', 0.13, 3], bryst: ['Bryst', 0.15, 3], nakke: ['Hode', 0.1, 2], isse: ['Hode', 0.13, 1.6, [0, 0.3, 0.03]],
  larL: ['LårL', 0.1, 2], kneL: ['LeggL', 0.07, 1.2], fotL: ['FotL', 0.06, 1], taL: ['FotL', 0.03, 0.4, [0.02, -0.07, 0.16]],
  larR: ['LårR', 0.1, 2], kneR: ['LeggR', 0.07, 1.2], fotR: ['FotR', 0.06, 1], taR: ['FotR', 0.03, 0.4, [-0.02, -0.07, 0.16]],
  skulderL: ['OverarmL', 0.1, 1.6], albueL: ['UnderarmL', 0.08, 1], handL: ['HåndL', 0.07, 0.8], tuppL: ['TuppL', 0.04, 0.4],
  skulderR: ['OverarmR', 0.1, 1.6], albueR: ['UnderarmR', 0.06, 0.8], handR: ['HåndR', 0.05, 0.6],
};
// Spydet sitter i høyre hånd. Endene er målt i hånden.
const SPEAR = { framme: [0, -0.79, -1.06], bak: [0, 0.6, 0.63] };

// Avstander som alltid holdes, og hvor hardt: 1 er helt fast.
const TRUNK = [['hofte', 'larL', 'larR', 'bryst'], ['bryst', 'skulderL', 'skulderR', 'nakke']];
const FIXED = [
  ...TRUNK.flatMap((g) => g.flatMap((a, i) => g.slice(i + 1).map((b) => [a, b, 1]))),
  ['nakke', 'isse', 1], ['larL', 'kneL', 1], ['kneL', 'fotL', 1], ['fotL', 'taL', 1], ['larR', 'kneR', 1], ['kneR', 'fotR', 1], ['fotR', 'taR', 1],
  ['skulderL', 'albueL', 1], ['albueL', 'handL', 1], ['handL', 'tuppL', 1], ['skulderR', 'albueR', 1], ['albueR', 'handR', 1],
  ['handR', 'framme', 1], ['handR', 'bak', 1], ['framme', 'bak', 1],
  // Ryggen, nakken og anklene gir etter, men ikke helt.
  ['larL', 'skulderL', 0.06], ['larR', 'skulderR', 0.06], ['larL', 'skulderR', 0.06], ['larR', 'skulderL', 0.06], ['hofte', 'nakke', 0.05],
  ['isse', 'skulderL', 0.05], ['isse', 'skulderR', 0.05], ['isse', 'bryst', 0.08], ['kneL', 'taL', 0.2], ['kneR', 'taR', 0.2],
];
// Så nær hverandre kan de komme, som en del av avstanden når den står.
const APART = [
  ['larL', 'fotL', 0.5], ['larR', 'fotR', 0.5], ['skulderL', 'handL', 0.45], ['skulderR', 'handR', 0.5], ['hofte', 'nakke', 0.8], ['isse', 'bryst', 0.8],
  ['kneL', 'kneR', 0.55], ['fotL', 'fotR', 0.5], ['kneL', 'nakke', 0.45], ['kneR', 'nakke', 0.45], ['handL', 'hofte', 0.4], ['handR', 'hofte', 0.4], ['albueL', 'bryst', 0.7], ['albueR', 'bryst', 0.7],
];
// Knokkelen, hvilken den henger på, og de to punktene den peker mellom.
const LIMBS = [
  ['Hode', 'Bryst', 'nakke', 'isse'],
  ['LårL', 'Hofte', 'larL', 'kneL'], ['LeggL', 'LårL', 'kneL', 'fotL'], ['FotL', 'LeggL', 'fotL', 'taL'],
  ['LårR', 'Hofte', 'larR', 'kneR'], ['LeggR', 'LårR', 'kneR', 'fotR'], ['FotR', 'LeggR', 'fotR', 'taR'],
  ['OverarmL', 'Bryst', 'skulderL', 'albueL'], ['UnderarmL', 'OverarmL', 'albueL', 'handL'], ['HåndL', 'UnderarmL', 'handL', 'tuppL'],
  ['OverarmR', 'Bryst', 'skulderR', 'albueR'], ['UnderarmR', 'OverarmR', 'albueR', 'handR'], ['HåndR', 'UnderarmR', 'bak', 'framme'],
];

const [a, b, c, d] = Array.from({ length: 4 }, () => new THREE.Vector3());
const [q, r] = [new THREE.Quaternion(), new THREE.Quaternion()];
const m = new THREE.Matrix4();

// Retningen til en del av kroppen, ut fra hoftene eller skuldrene og veien opp.
function facing(left, right, low, high, out) {
  a.subVectors(left, right).normalize();
  b.subVectors(high, low);
  b.addScaledVector(a, -b.dot(a)).normalize();
  return out.setFromRotationMatrix(m.makeBasis(a, b, c.crossVectors(a, b)));
}

export class Limp {
  // push er farten kroppen får, i meter i sekundet, og along er farten den hadde fra før. floor(x, z, y) er høyden på bakken under et punkt.
  constructor(figure, push, along, { floor, inside, trunks = [], at = null, onLand = () => {} }) {
    Object.assign(this, { figure, floor, inside, onLand, left: 0, time: 0, calm: 0, landed: false });
    const { bones } = figure;
    figure.root.updateWorldMatrix(true, true);
    this.points = {};
    figure.root.getWorldQuaternion(q);
    const point = (name, p, thick, heavy) => { this.points[name] = { at: p, before: p.clone(), thick, light: 1 / heavy }; };
    for (const [name, [bone, thick, heavy, add]] of Object.entries(POINTS)) {
      const p = bones[bone].getWorldPosition(new THREE.Vector3());
      if (add) p.add(a.fromArray(add).applyQuaternion(q));
      point(name, p, thick, heavy);
    }
    for (const [name, spot] of Object.entries(SPEAR)) point(name, bones.HåndR.localToWorld(new THREE.Vector3(...spot)), 0.03, 2.2);
    const { points } = this;
    const gap = (x, y) => points[x].at.distanceTo(points[y].at);
    this.fixed = FIXED.map(([x, y, hard]) => [points[x], points[y], gap(x, y), hard]);
    this.apart = APART.map(([x, y, part]) => [points[x], points[y], gap(x, y) * part]);
    this.trunks = trunks.filter((t) => Math.hypot(t.x - points.hofte.at.x, t.z - points.hofte.at.z) < t.r + 4);
    // Overkroppen tar imot mest. Punktene nær treffet får litt ekstra, så kroppen vrir seg.
    const low = Math.min(points.fotL.at.y, points.fotR.at.y);
    for (const p of Object.values(points)) {
      const high = THREE.MathUtils.clamp((p.at.y - low) / 1.4, 0, 1.15);
      const near = at ? 0.75 + 0.7 * Math.exp(-((p.at.distanceTo(at) / 0.4) ** 2)) : 1;
      p.before.addScaledVector(push, -STEP * (0.12 + 0.88 * high) * near).addScaledVector(along, -STEP * (0.4 + 0.6 * high));
    }
    // Slik knoklene er vendt nå.
    this.turned = Object.fromEntries(Object.entries(bones).map(([n, bone]) => [n, bone.getWorldQuaternion(new THREE.Quaternion())]));
    this.hips = facing(points.larL.at, points.larR.at, points.hofte.at, points.bryst.at, new THREE.Quaternion()).invert();
    this.chest = facing(points.skulderL.at, points.skulderR.at, points.bryst.at, points.nakke.at, new THREE.Quaternion()).invert();
    this.ways = LIMBS.map(([, , x, y]) => points[y].at.clone().sub(points[x].at).normalize());
    this.delta = Object.fromEntries(['Hofte', 'Rygg', 'Bryst', ...LIMBS.map(([n]) => n)].map((n) => [n, new THREE.Quaternion()]));
    // Klippene skal ikke lenger styre knoklene. De små delene i ansiktet blir som de er.
    const face = ['Kjeve', 'Munn'].filter((n) => bones[n]).map((n) => [bones[n], bones[n].quaternion.clone()]);
    figure.mixer.stopAllAction();
    figure.now = null;
    for (const [bone, turn] of face) bone.quaternion.copy(turn);
    this.pose();
  }

  get done() { return this.calm > 0.5 || this.time > 6; }

  update(delta) {
    if (this.done) return;
    this.left = Math.min(this.left + delta, 0.1);
    while (this.left >= STEP) { this.left -= STEP; this.step(); }
    this.pose();
  }

  step() {
    this.time += STEP;
    const { points } = this;
    let most = 0;
    for (const p of Object.values(points)) {
      a.subVectors(p.at, p.before).multiplyScalar(0.994).clampLength(0, 12 * STEP);
      most = Math.max(most, a.length() / STEP);
      p.before.copy(p.at);
      p.at.add(a);
      p.at.y -= GRAVITY * STEP * STEP;
      p.low = this.floor(p.at.x, p.at.z, p.before.y + 0.6) + p.thick;
    }
    for (let i = 0; i < ROUNDS; i++) {
      this.bend('L');
      this.bend('R');
      for (const [x, y, long, hard] of this.fixed) this.pull(x, y, long, hard);
      for (const [x, y, long] of this.apart) if (x.at.distanceToSquared(y.at) < long * long) this.pull(x, y, long, 0.6);
      for (const p of Object.values(points)) if (p.at.y < p.low) p.at.y = Math.min(p.low, p.at.y + 0.05);
    }
    for (const p of Object.values(points)) {
      if (this.inside && !this.inside(p.at.x, p.at.z)) { p.at.x = p.before.x; p.at.z = p.before.z; }
      for (const t of this.trunks) {
        if (t.top < p.at.y) continue;
        const [dx, dz] = [p.at.x - t.x, p.at.z - t.z];
        const far = Math.hypot(dx, dz);
        if (far >= t.r + p.thick || far < 0.01) continue;
        p.at.x = t.x + (dx / far) * (t.r + p.thick);
        p.at.z = t.z + (dz / far) * (t.r + p.thick);
      }
      if (p.at.y > p.low + 0.004) continue;
      // Bakken holder igjen, og ingenting spretter.
      p.before.x += (p.at.x - p.before.x) * 0.3;
      p.before.z += (p.at.z - p.before.z) * 0.3;
      p.before.y += (p.at.y - p.before.y) * 0.8;
    }
    if (!this.landed && (points.bryst.at.y < points.bryst.low + 0.06 || points.hofte.at.y < points.hofte.low + 0.03)) { this.landed = true; this.onLand(points.bryst.at); }
    this.calm = this.landed && most < 0.22 ? this.calm + STEP : 0;
  }

  pull(x, y, long, hard) {
    d.subVectors(y.at, x.at);
    const far = d.length() || 1e-6;
    d.multiplyScalar(((far - long) / far) * hard / (x.light + y.light));
    x.at.addScaledVector(d, x.light);
    y.at.addScaledVector(d, -y.light);
  }

  // Knærne bøyer seg bare framover.
  bend(side) {
    const p = this.points;
    const [hip, knee, foot] = [p[`lar${side}`], p[`kne${side}`], p[`fot${side}`]];
    a.subVectors(p.larL.at, p.larR.at);
    b.subVectors(p.bryst.at, p.hofte.at);
    c.crossVectors(a, b).normalize();
    d.addVectors(hip.at, foot.at).multiplyScalar(0.5).sub(knee.at);
    const behind = d.dot(c) + 0.03;
    if (behind <= 0) return;
    knee.at.addScaledVector(c, behind * 0.4);
    foot.at.addScaledVector(c, -behind * 0.2);
    hip.at.addScaledVector(c, -behind * 0.1);
  }

  // Flytter knoklene dit punktene er.
  pose() {
    const { points, delta, figure } = this;
    const { bones } = figure;
    facing(points.larL.at, points.larR.at, points.hofte.at, points.bryst.at, delta.Hofte).multiply(this.hips);
    facing(points.skulderL.at, points.skulderR.at, points.bryst.at, points.nakke.at, delta.Bryst).multiply(this.chest);
    delta.Rygg.slerpQuaternions(delta.Hofte, delta.Bryst, 0.5);
    LIMBS.forEach(([name, parent, x, y], i) => {
      a.copy(this.ways[i]).applyQuaternion(delta[parent]);
      b.subVectors(points[y].at, points[x].at).normalize();
      delta[name].setFromUnitVectors(a, b).multiply(delta[parent]);
    });
    const hips = bones.Hofte;
    hips.parent.updateWorldMatrix(true, false);
    hips.position.copy(hips.parent.worldToLocal(a.copy(points.hofte.at)));
    for (const name of ['Hofte', 'Rygg', 'Bryst', ...LIMBS.map(([n]) => n)]) {
      const bone = bones[name];
      bone.parent.getWorldQuaternion(q).invert();
      bone.quaternion.copy(q.multiply(r.copy(delta[name]).multiply(this.turned[name])));
      bone.updateWorldMatrix(false, false);
    }
  }
}
