// Livet i kroppen til apene. Alt legges oppå stillingen fra Blender, i hvert bilde:
// de flytter vekta fra side til side, ryggen følger med når hendene gjør noe, hodet kommer litt etter og går litt for langt,
// de lener seg inn i fart og svinger, og med bein går de på hender og føtter. Ingenting her tegnes, så det koster ingen tegnekall.
import * as THREE from 'three';
import { Spring } from '../monstre/fjaer.js';
import { aim } from '../monstre/kropp.js';
import { between, wrap } from './smaatt.js';

const SPINE = [['Rygg', 0.45], ['Bryst', 0.45], ['Nakke', 0.1]]; // hvor mye av bøyen hvert ledd tar
const LEAKS = 0.14;      // så mye av det ryggen gjør, merkes i hodet. Resten holder det igjen, så blikket står
const FAR = [11, 15];    // lenger unna enn dette, i meter, bøyer de seg ikke. Der synes det ikke
const UPRIGHT = 0.34;    // så høyt er hendene når de ikke gjør noe, i meter på en ape i full størrelse
const STANDS = 0.8;     // så strake er beina når den går, fra sittende (0) til helt strake (1)
const STOOP = 0.68;      // og så mye er ryggen bøyd fram da, i radianer
const LEG = { stride: 0.4, lift: 0.1, out: 0.115, ankle: 0.055 }; // skrittet til beina, i meter

// Holdningen når den kjenner på noe: fram, skuldrene opp, hvor fort den puster, og hvor dypt.
const AIRS = {
  calm: [0, 0, 1.9, 1], happy: [-0.05, 0, 2.3, 1], laugh: [-0.1, 0.008, 3, 1.2], cosy: [0.03, 0, 1.5, 1.2], busy: [0.1, 0, 2, 0.8],
  scared: [0.13, 0.022, 5.2, 0.9], horror: [-0.12, 0.03, 6.5, 1.1], sad: [0.2, -0.014, 1.3, 1.5], brave: [-0.1, 0.012, 2.6, 1.5], grin: [0.1, 0.02, 1, 0.3],
};
// Hvor en ledig hånd kan hvile: støttet i bakken, på kneet, i fanget, eller litt bak. Ut, opp og fram fra der den er tegnet.
const RESTS = [[0, 0, 0], [0, 0, 0], [-0.07, 0.13, 0.13], [-0.13, 0.08, 0.12], [0.03, 0, -0.1]];

const { clamp, lerp, smoothstep: smooth } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
const [v, w, hip, knee] = [V(), V(), V(), V()];
const [q, all, turn] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()];
const e = new THREE.Euler();
const NONE = new THREE.Quaternion();

export class Bearing {
  constructor(chimp, legs) {
    this.chimp = chimp;
    this.legs = legs && chimp.shanks.length > 0;
    // De tunge svinger sakte, og de små er kvikke.
    const heft = clamp(chimp.build.wide, 0.8, 1.6);
    const [stiff, soft] = [82 / heft ** 1.4, 9.6 / heft ** 0.6];
    this.heft = heft;
    this.pitch = new Spring(stiff, soft);
    this.yaw = new Spring(stiff, soft);
    this.roll = new Spring(stiff, soft);
    this.surge = new Spring(70 / heft, 8.5);    // kastes fram og tilbake når farten endrer seg
    this.bank = new Spring(60, 9);
    this.bob = new Spring(190, 13);     // synker når en hånd tar imot vekta
    this.side = new Spring(16, 6);  // vekta som flyttes i ro
    this.twist = new Spring(14, 5.5);
    this.slump = new Spring(12, 5.5);
    this.neck = [new Spring(75, 12.5), new Spring(75, 12.5), new Spring(60, 11)];
    this.air = Math.random() * 6;
    this.shift = { wait: between(0.2, 2), side: 0, twist: 0, slump: 0 };
    this.idle = ['L', 'R'].map(() => ({ wait: between(0.5, 5), to: RESTS[0], at: V() }));
    this.speed = 0;
    this.gait = between(0.9, 1.1);      // ingen av dem går i takt
    this.sprawl = { wait: between(1, 6), leg: -1, much: [0, 0] };
    this.kept = [];
    this.feet = [0, 1].map(() => ({ at: null, from: V(), step: 1 }));
  }

  // Farten og svingen siden sist. Ble den satt et nytt sted, skal ingenting svinge.
  measure(delta) {
    const { chimp } = this;
    const was = this.was ?? { x: chimp.x, z: chimp.z, heading: chimp.heading };
    const moved = Math.hypot(chimp.x - was.x, chimp.z - was.z);
    this.was = { x: chimp.x, z: chimp.z, heading: chimp.heading };
    if (delta <= 0) return;
    const fast = moved > 0.8 ? 0 : Math.min(7, moved / delta);
    const before = this.speed;
    this.speed += (fast - this.speed) * Math.min(1, delta * 9);
    this.push = lerp(this.push ?? 0, clamp((this.speed - before) / delta, -14, 14), Math.min(1, delta * 14));
    this.spin = clamp(wrap(chimp.heading - was.heading) / delta, -6, 6);
  }

  // Hvor høyt kroppen løftes, og hvor mye den heller, mens den går. Kalles før figuren settes på plass.
  carry(delta, free) {
    const { chimp } = this;
    this.measure(delta);
    const { pace, bare } = chimp;
    const size = chimp.root.scale.y;
    const surge = this.surge.step(delta, free ? clamp((this.push ?? 0) * 0.028, -0.2, 0.26) : 0);
    const bank = this.bank.step(delta, free ? clamp(-(this.spin ?? 0) * 0.05 * (0.25 + Math.min(1.6, this.speed)), -0.22, 0.22) : 0);
    const bob = clamp(this.bob.step(delta), -0.08, 0.08);
    // Kroppen går i en bue over hånda som bærer, høyest når den er rett over.
    const holds = chimp.own.slice(0, 2).filter((a) => a.foot && !(a.step < 1));
    const over = holds.length ? Math.max(...holds.map((a) => 1 - Math.min(1, (chimp.near(v.copy(a.foot)).z / 0.45) ** 2))) : 1;
    this.arch = lerp(this.arch ?? 0.5, over, 1 - Math.exp(-16 * delta)); // den bytter bærende hånd uten å rykke
    const run = smooth(this.speed, 1.6, 3.4);
    const stood = this.legs && !bare ? STANDS * chimp.rises * size : 0.07;
    chimp.height = pace * (stood + (0.035 + 0.05 * run) * this.arch + bob);
    chimp.tip = pace * (bare ? 0.5 : (this.legs ? STOOP : 0.2) + 0.13 * run) + surge * (0.35 + 0.65 * pace);
    chimp.bank = bank;
  }

  // En hånd tok i bakken, og kroppen synker ned på den.
  lands(hard = 1) { this.bob.speed -= 0.42 * hard * (0.7 + 0.3 * this.heft); }

  // Setter ryggen tilbake slik figuren hadde den. Trengs når tiden står stille, for da gjør ikke figuren det selv.
  undo() {
    for (const { bone, turn: was, at } of this.kept) { bone.quaternion.copy(was); bone.position.copy(at); }
    this.kept.length = 0;
  }

  keep(bone) { this.kept.push({ bone, turn: bone.quaternion.clone(), at: bone.position.clone() }); }

  // Hodet: nod er dit det skal, og det kommer dit med litt etterslep. quick er sant når noen har bestemt det nøyaktig.
  turns(delta, want, quick) {
    const { neck } = this;
    const [stiff, soft] = quick ? [300, 30] : [75, 12.5];
    return ['x', 'y', 'z'].map((k, i) => {
      Object.assign(neck[i], { stiff, soft });
      return neck[i].step(delta, want[k]);
    });
  }

  // Bøyer ryggen. Kalles etter at figuren har fått stillingen sin, og før hender og hode. hands er der hendene skal, om noe.
  bend(delta, { hands, mood, eye, still, calm }) {
    const { chimp } = this;
    const { bones } = chimp.figure;
    const { root } = chimp;
    this.near = 1 - smooth(chimp.root.position.distanceTo(eye), ...FAR);
    all.identity();
    if (this.near <= 0) return;
    const size = Math.max(0.05, root.scale.y);
    const [lean, shrug, pace, deep] = AIRS[mood] ?? AIRS.calm;
    const walking = chimp.pace;
    const rested = (1 - walking) * (still ? 0 : 1);
    this.air += delta * (pace + 1.6 * walking);
    this.mean = (this.mean ?? lean) + (lean - (this.mean ?? lean)) * Math.min(1, delta * 7);
    this.lift = (this.lift ?? shrug) + (shrug - (this.lift ?? shrug)) * Math.min(1, delta * 9);

    // I ro flytter den vekta av og til, synker sammen og retter seg opp igjen.
    const { shift } = this;
    shift.wait -= delta;
    if (shift.wait < 0) {
      shift.wait = between(1.6, 5) * (pace > 4 ? 0.4 : 1);
      shift.side = between(0.05, 0.15) * (shift.side > 0 ? -1 : 1);
      shift.twist = between(-0.17, 0.17);
      shift.slump = between(-0.05, 0.16);
    }
    const engaged = hands?.L || hands?.R ? 0.45 : 1;
    const own = rested * engaged * (calm ? 0.45 : 1);
    const side = this.side.step(delta, shift.side * own);
    const twist = this.twist.step(delta, shift.twist * own);
    const slump = this.slump.step(delta, shift.slump * own);
    const breath = 0.019 * deep * Math.sin(this.air) * (still ? 0 : 1);

    // Ryggen går dit hendene går: strekker den seg fram, lener den seg, og løfter den en hånd, går skulderen med.
    const L = this.reach(0, hands?.L, size);
    const R = this.reach(1, hands?.R, size);
    let [fore, round, tilt] = [0, 0, 0];
    if (L || R) {
      const [l, r] = [L ?? R, R ?? L];
      const both = L && R ? 1 : 0.55;
      const high = Math.max(0, (l.y + r.y) / 2 - 0.6);
      fore = both * clamp(0.42 * ((l.z + r.z) / 2 - 0.22) - 0.3 * high, -0.2, 0.26);
      const [lz, rz] = [L?.z ?? 0.16, R?.z ?? 0.16];
      round = clamp(0.75 * (rz - lz) + 0.3 * ((L?.x ?? 0.28) + (R?.x ?? -0.28)), -0.4, 0.4) * (walking > 0.5 ? 1 : 0.75);
      tilt = clamp(0.3 * ((L?.y ?? UPRIGHT) - (R?.y ?? UPRIGHT)), -0.2, 0.2);
    }
    if (walking > 0.05) {
      // Vekta ligger over den hånda som står i bakken.
      const [a, b] = chimp.own;
      tilt += walking * 0.1 * ((b.step < 1 ? 1 : 0) - (a.step < 1 ? 1 : 0)) * -1;
      fore -= 0.12 * walking;
    }
    const [nx, ny] = [this.neck[0].at, this.neck[1].at];
    const giggle = mood === 'laugh' ? 0.022 * Math.sin(this.air * 5.2) : 0;
    const shiver = mood === 'horror' || mood === 'scared' ? 0.006 * Math.sin(this.air * 6.3) : 0;
    const x = this.pitch.step(delta, this.mean * (1 - 0.6 * walking) + fore + 0.22 * nx * rested) + slump + breath + giggle;
    const y = this.yaw.step(delta, round + 0.36 * ny * rested - clamp(0.05 * (this.spin ?? 0), -0.25, 0.25)) + twist + shiver;
    const z = this.roll.step(delta, tilt - 0.35 * (chimp.bank ?? 0)) + side;
    for (const [name, part] of SPINE) {
      const bone = bones[name];
      if (!bone) continue;
      this.keep(bone);
      const k = part * this.near;
      q.setFromEuler(e.set(x * k, y * k, z * k, 'YXZ'));
      bone.quaternion.multiply(q);
      all.multiply(q);
    }
    // Skuldrene løftes når hånda er høyt, og med pusten.
    for (const [s, hand] of [['L', L], ['R', R]]) {
      const bone = bones[`Overarm${s}`];
      if (!bone) continue;
      this.keep(bone);
      const i = s === 'L' ? 0 : 1;
      const up = (this.shoulders ??= [new Spring(120, 15), new Spring(120, 15)])[i].step(delta, hand ? clamp(0.09 * (hand.y - 0.55), 0, 0.045) : 0);
      bone.position.y += this.near * (up + this.lift + 0.005 * deep * Math.sin(this.air - 0.5));
    }
    bones.Hofte?.updateWorldMatrix(false, true);
  }

  // Hånda sett fra kroppen, i meter på en ape i full størrelse. Uten et mål er den der den var sist, hvis den er på vei tilbake.
  reach(i, hand, size) {
    const arm = this.chimp.own[i];
    if (hand) return this.chimp.near(V().copy(hand)).divideScalar(size);
    if (arm?.foot && this.chimp.pace > 0.3) return this.chimp.near(V().copy(arm.foot)).divideScalar(size);
    return null;
  }

  // Det hodet må dreies for å holde blikket stille mens ryggen bøyer seg.
  steady() { return turn.copy(all).invert().slerp(NONE, LEAKS); }

  // Der en ledig hånd hviler nå. Den bytter stilling av og til, så to aper aldri sitter likt. home er der den er tegnet, sett fra kroppen.
  rest(delta, arm, home, size, fixed) {
    const own = this.idle[arm.side === 'L' ? 0 : 1];
    own.wait -= delta;
    if (own.wait < 0) { own.wait = between(3.5, 10); own.to = RESTS[Math.floor(Math.random() * RESTS.length)]; }
    const s = arm.side === 'L' ? 1 : -1;
    const wide = this.chimp.build.wide > 1.3 ? 1.25 : 1;
    const [x, y, z] = fixed ? RESTS[0] : own.to;
    const k = 1 - Math.exp(-3.4 * delta);
    own.at.lerp(v.set(s * x * wide, y * wide, z * wide), k);
    return home.addScaledVector(own.at, size);
  }

  // Beina når den går på hender og føtter. Foten settes i bakken og står der til kroppen er forbi, og går sammen med hånda på den andre siden.
  tread(delta) {
    const { chimp } = this;
    const much = smooth(chimp.pace, 0.05, 0.9);
    if (!this.legs || chimp.bare || much <= 0) { this.feet[0].at = this.feet[1].at = null; return; }
    const size = chimp.root.scale.y;
    const stride = this.gait * LEG.stride * size * (1 + 0.24 * Math.max(0, Math.min(3, this.speed) - 1.2));
    const lift = Math.min(0.2, (0.42 * stride) / Math.max(0.1, this.speed) + 0.04);
    const spot = (s) => chimp.spot(s * LEG.out * chimp.build.wide * size, LEG.ankle * size, stride * 0.52 - 0.02 * size + 0.05 * this.speed, V());
    chimp.root.updateWorldMatrix(true, false);
    for (const [i, side] of chimp.shanks.entries()) {
      const s = i ? -1 : 1;
      const foot = this.feet[i];
      const other = this.feet[1 - i];
      const goal = spot(s);
      const floor = chimp.ground + LEG.ankle * size;
      if (!foot.at) { foot.at = side[2].bone.getWorldPosition(V()); foot.from.copy(foot.at); foot.step = 0; }
      if (foot.step < 1) {
        foot.step = Math.min(1, foot.step + delta / lift);
        foot.at.lerpVectors(foot.from, goal, smooth(foot.step, 0, 1)).setY(floor + LEG.lift * size * Math.sin(Math.PI * foot.step));
      } else {
        foot.at.y = floor;
        const late = Math.hypot(foot.at.x - goal.x, foot.at.z - goal.z);
        if (late > stride * (chimp.own[1 - i].step < 0.3 ? 0.6 : 1.1) && !(other.step < 0.7)) { foot.from.copy(foot.at); foot.step = 0; }
      }
      this.bendLeg(side, foot, s, much);
    }
  }

  // Sitter den og har det rolig, strekker den ut et bein av og til.
  sits(delta, on) {
    const { chimp, sprawl } = this;
    if (!this.legs) return;
    sprawl.wait -= delta;
    if (sprawl.wait < 0) { sprawl.wait = between(5, 12); sprawl.leg = sprawl.leg < 0 ? Math.floor(Math.random() * 2) : -1; }
    for (const [i, side] of chimp.shanks.entries()) {
      const was = sprawl.much[i];
      sprawl.much[i] = clamp(was + (on && sprawl.leg === i ? 1.5 : -2.4) * delta, 0, 1);
      if (!was && !sprawl.much[i]) continue;
      const size = chimp.root.scale.y;
      chimp.root.updateWorldMatrix(true, false);
      const at = chimp.spot((i ? -1 : 1) * 0.15 * size, 0.06 * size, 0.4 * size, V());
      this.bendLeg(side, { at, step: 1, up: 0.9 }, i ? -1 : 1, smooth(sprawl.much[i], 0, 1));
    }
  }

  bendLeg([thigh, shin, foot], { at, step, up = 0 }, s, much) {
    for (const { bone, home } of [thigh, shin, foot]) { bone.quaternion.copy(home); }
    const { chimp: { root, heading } } = this;
    thigh.bone.updateWorldMatrix(true, true);
    thigh.bone.getWorldPosition(hip);
    const l1 = hip.distanceTo(shin.bone.getWorldPosition(knee));
    const l2 = knee.distanceTo(foot.bone.getWorldPosition(v));
    const dir = V().copy(at).sub(hip);
    const away = clamp(dir.length(), Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.985);
    dir.normalize();
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)];
    // Kneet peker framover og litt ut.
    const out = V(sin + 0.55 * s * cos, 0.1, cos - 0.55 * s * sin);
    out.addScaledVector(dir, -out.dot(dir)).normalize();
    const c = clamp((l1 * l1 + away * away - l2 * l2) / (2 * l1 * away), -1, 1);
    const target = V().copy(hip).addScaledVector(dir, away);
    const set = ({ bone, home }, way) => {
      aim(bone, way);
      if (much < 1) { bone.quaternion.copy(q.copy(home).slerp(bone.quaternion, much)); bone.updateWorldMatrix(false, true); }
    };
    set(thigh, out.multiplyScalar(Math.sqrt(1 - c * c)).addScaledVector(dir, c).normalize());
    set(shin, target.sub(shin.bone.getWorldPosition(w)).normalize());
    const toes = step < 1 ? -0.75 * Math.sin(Math.PI * Math.min(1, step * 1.3)) : -0.12; // tærne henger når foten er i lufta
    set(foot, V(sin + 0.2 * s * cos, toes + up, cos - 0.2 * s * sin).normalize());
    root.updateWorldMatrix(false, false);
  }
}
