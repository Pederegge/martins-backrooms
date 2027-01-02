// Tyngden i monstrene: de lener seg inn i farten og svingene, hodet finner deg før kroppen snur, kjeven følger stemmen,
// de puster, og hendene som bærer dem, står fast i gulvet til de løftes. Alt legges oppå bevegelsene fra Blender.
import * as THREE from 'three';
import { Spring } from './fjaer.js';
import { bendArm } from './kropp.js';

const NOTICE = 9;        // så nær må du være før det ser på deg mens det lusker, i meter
const NECK = 1.05;       // så langt til siden kan hodet snu seg, i radianer
const LEAN = 0.055;      // framover for hver meter i sekundet
const RUSH = 0.045;      // og for hver meter i sekundet farten øker
const BANK = 0.05;       // inn i svingen
const DOWN = 0.10;       // så lavt må hånden være for å bære, i meter
const SLIP = 0.75;       // så langt kan kroppen gå fra en hånd som står fast
const REACH = 0.96;      // og så mye av armen kan være strukket ut
const TUCKS = 14;        // så langt unna hendene passer seg for veggene, i meter
const SPACE = 0.07;      // og så mye luft er det mellom hånden og veggen
const LIFT = 0.18;       // sekunder fra hånden slipper til den er tilbake i bevegelsen
const LOUD = { hyl: 1, hyl2: 1, hyl3: 1, uhyre: 1, knurr: 0.45, sug: 0.7, skrik: 1, skrik2: 1, skrik3: 1, glefs: 0.9, spytt: 0.8, mumle: 0.3 }; // hvor mye kjeven åpnes av hver lyd

const { clamp, lerp } = THREE.MathUtils;
const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const q = new THREE.Quaternion();
const [v, w, way] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
const [X, Y, Z] = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];

// Kjeven åpner seg når det kommer lyd ut av den.
function speaks(voice, own) {
  const { once } = voice;
  voice.once = (name, volume, ...more) => {
    const much = LOUD[name];
    if (much) { own.mouth = Math.max(own.mouth, much * Math.min(1, 0.4 + volume)); own.said = name.startsWith('hyl') || name === 'uhyre' ? 0.9 : 0.45; }
    return once.call(voice, name, volume, ...more);
  };
}

// Det samme for vaktene, som går på to bein: de lener seg i farten og svingene, hodet følger deg, og kjeven og pusten lever.
export class Poise {
  constructor(figure, voice) {
    this.figure = figure;
    this.mouth = this.said = 0;
    this.lean = new Spring(80, 11);
    this.bank = new Spring(80, 10);
    this.yaw = new Spring(80, 12);
    this.nod = new Spring(80, 12);
    this.jaw = new Spring(210, 17);
    this.glance = { side: 0, wait: 1 };
    this.air = Math.random() * 6;
    speaks(voice, this);
  }

  reset() {
    for (const s of [this.lean, this.bank, this.yaw, this.nod, this.jaw]) s.at = s.speed = 0;
    this.last = null;
    this.mouth = 0;
  }

  // look er stedet den ser på, om noe. eager er sant når den er på vei etter deg. Figuren retter ut knoklene selv før neste bevegelse.
  update(delta, { x, y, z, heading, look = null, eager = false }) {
    const { bones, now } = this.figure;
    if (!now || delta <= 0 || !bones.Hode) return;
    const was = this.last ?? { x, z, heading, speed: 0 };
    const [dx, dz] = [x - was.x, z - was.z];
    const ahead = Math.hypot(dx, dz) > 0.6 ? 0 : clamp((dx * Math.sin(heading) + dz * Math.cos(heading)) / delta, -6, 6);
    const pace = lerp(was.speed, ahead, Math.min(1, delta * 10));
    const spin = clamp(wrap(heading - was.heading) / delta, -5, 5);
    this.last = { x, z, heading, speed: pace };
    const lean = this.lean.step(delta, clamp(pace * 0.045 + ((pace - was.speed) / delta) * 0.012, -0.2, 0.28));
    const bank = this.bank.step(delta, clamp(-spin * 0.05 * (0.4 + Math.min(1, Math.abs(pace))), -0.2, 0.2));
    this.air += delta * (eager ? 4.6 : 1.7);
    const breath = Math.sin(this.air) * (eager ? 0.035 : 0.018);
    let [side, up] = [0, 0];
    if (look) {
      side = clamp(wrap(Math.atan2(look.x - x, look.z - z) - heading), -1, 1);
      up = clamp(-Math.atan2(look.y - (y + 1.7), Math.max(0.5, Math.hypot(look.x - x, look.z - z))), -0.4, 0.5);
    } else {
      this.glance.wait -= delta;
      if (this.glance.wait < 0) { this.glance.wait = 0.8 + Math.random() * 2.4; this.glance.side = Math.random() < 0.4 ? 0 : (Math.random() - 0.5) * 0.9; }
      side = this.glance.side;
    }
    const [yaw, nod] = [this.yaw.step(delta, side), this.nod.step(delta, up)];
    for (const [name, a, b, c] of [['Rygg', 0.5 * lean + breath * 0.5, 0, 0.5 * bank], ['Bryst', 0.5 * lean - breath, 0.25 * yaw, 0.5 * bank], ['Hode', nod - 0.7 * lean + breath * 0.5, 0.72 * yaw, -0.7 * bank]]) {
      bones[name]?.quaternion.multiply(q.setFromAxisAngle(Y, b)).multiply(q.setFromAxisAngle(X, a)).multiply(q.setFromAxisAngle(Z, c));
    }
    this.said -= delta;
    if (this.said < 0) this.mouth *= Math.exp(-7 * delta);
    const open = this.jaw.step(delta, clamp(this.mouth * 0.34 + (eager ? 0.06 + 0.05 * Math.sin(this.air) : 0), 0, 0.42));
    bones.Kjeve?.quaternion.multiply(q.setFromAxisAngle(X, open));
  }
}

export class Weight {
  constructor(monster) {
    this.m = monster;
    // Det tunge svinger sakte etter, og det lette er med en gang.
    this.lean = new Spring(60, 10);
    this.bank = new Spring(60, 9);
    this.dip = new Spring(120, 10);
    this.yaw = new Spring(95, 13);
    this.nod = new Spring(95, 13);
    this.jaw = new Spring(210, 17);
    this.mouth = this.said = 0;
    this.feet = { L: { hold: 0, off: new THREE.Vector3() }, R: { hold: 0, off: new THREE.Vector3() } };
    this.glance = { side: 0, wait: 1 };
    speaks(monster.voice, this);
  }

  // Nytt slag, nytt sted eller rett opp igjen: ingenting skal svinge videre fra før.
  reset() {
    for (const s of [this.lean, this.bank, this.dip, this.yaw, this.nod, this.jaw]) s.at = s.speed = 0;
    for (const f of Object.values(this.feet)) { f.hold = 0; f.at = null; }
    const heavy = this.m.kind.size;
    this.lean.stiff = this.bank.stiff = 70 / heavy ** 1.5;
    this.lean.soft = this.bank.soft = 11 / heavy;
    this.last = null;
    this.mouth = this.weak = this.rage = 0;
  }

  // En hånd traff gulvet. De store synker sammen under sin egen vekt.
  step(hard) { this.dip.speed -= hard * 0.55 * this.m.kind.size ** 1.6; }

  // Kalles etter at bevegelsen er spilt, og før armene i et slag er lagt på. bend(knokkel) husker hvordan den sto.
  update(delta, eye, bend) {
    const { m } = this;
    const { hunter, figure } = m;
    const { Rygg, Bryst, Hode, Kjeve } = figure.bones;
    if (!Bryst || delta <= 0) return;
    const was = this.last ?? { x: hunter.x, z: hunter.z, turn: hunter.turn, speed: 0 };
    const [dx, dz] = [hunter.x - was.x, hunter.z - was.z];
    const jumped = Math.hypot(dx, dz) > 0.6;
    const [s, c] = [Math.sin(hunter.turn), Math.cos(hunter.turn)];
    const ahead = jumped || hunter.stun > 0 ? 0 : clamp((dx * s + dz * c) / delta, -6, 6);
    const pace = lerp(was.speed, ahead, Math.min(1, delta * 12));
    const spin = jumped ? 0 : clamp(wrap(hunter.turn - was.turn) / delta, -5, 5);
    this.last = { x: hunter.x, z: hunter.z, turn: hunter.turn, speed: pace };
    const { size } = m.kind;
    const free = m.tip === null && m.sunk === 0;
    const loose = free && !(hunter.stun > 0);

    const lean = this.lean.step(delta, loose ? clamp(pace * LEAN + (pace - was.speed) / delta * RUSH * 0.2, -0.22, 0.34) : 0);
    const bank = this.bank.step(delta, loose ? clamp(-spin * BANK * (0.4 + Math.min(1, Math.abs(pace))), -0.22, 0.22) : 0);
    const dip = clamp(this.dip.step(delta), -0.13 * size, 0.05);
    m.root.position.y += free ? dip : 0;

    // Pusten går fort når det har løpt, og er tung når det er slått ut av balanse.
    const worn = m.opened > 0 || this.weak > 0.5 || this.rage > 0.5 || hunter.tired > 0 ? 1 : hunter.state === 'jager' ? 0.6 : 0;
    this.air = (this.air ?? Math.random() * 6) + delta * lerp(1.5, 5.2, worn) / size ** 0.5;
    // Lite igjen: det henger med hodet og drar seg skjevt av gårde. Rasende: lavt, framover og skjelvende.
    const part = m.kind.health > 1 ? m.health / (m.full ?? m.kind.health) : 1;
    const ease = 1 - Math.exp(-3 * delta);
    this.weak = lerp(this.weak ?? 0, loose && part < 0.4 && !m.fury ? 1 : 0, ease);
    this.rage = lerp(this.rage ?? 0, loose && m.fury && !m.roar ? 1 : 0, ease);
    const limp = this.weak * 0.13 * Math.sin((m.figure.now ? m.figure.now.time / m.figure.now.getClip().duration : 0) * 2 * Math.PI);
    const shake = this.rage * (m.wild ? 0.035 : 0.02) * Math.sin(m.time * 37);
    const breath = Math.sin(this.air) * lerp(0.022, 0.05, worn);

    // Hodet finner deg først. Lusker det, ser det seg rundt i rykk, som et dyr som lytter.
    const [ex, ez] = [eye.x - m.root.position.x, eye.z - m.root.position.z];
    const far = Math.hypot(ex, ez);
    const onto = hunter.state === 'jager' || m.attack || m.roar > 0;
    let [side, up] = [0, 0];
    if (free && (onto || (far < NOTICE && hunter.wait <= 0 && hunter.state === 'lusker' && !hunter.bane.wallsBetween(m.root.position.x, m.root.position.z, eye.x, eye.z)))) {
      const off = wrap(Math.atan2(ex, ez) - hunter.turn);
      if (onto || Math.abs(off) < 1.5) {
        side = clamp(off, -NECK, NECK) * (onto ? 1 : 0.6);
        up = clamp(-Math.atan2(eye.y - (m.root.position.y + 1.35 * size), Math.max(far, 0.4)), -0.35, 0.5);
      }
    }
    if (!side && free) {
      this.glance.wait -= delta;
      if (this.glance.wait < 0) { this.glance.wait = 0.5 + Math.random() * 2.6; this.glance.side = Math.random() < 0.35 ? 0 : (Math.random() - 0.5) * 1.5; }
      side = this.glance.side * (hunter.stun > 0 ? 0 : 1);
    }
    const yaw = this.yaw.step(delta, side);
    const nod = this.nod.step(delta, up);

    for (const [bone, x, y, z] of [
      [Rygg, 0.45 * lean + breath * 0.5 + 0.10 * this.weak + 0.12 * this.rage, 0, 0.5 * bank + limp],
      [Bryst, 0.55 * lean - breath + 0.12 * this.weak + 0.10 * this.rage, 0.22 * yaw, 0.5 * bank + 0.5 * limp + shake],
      [Hode, breath * 0.6 - 0.75 * lean + nod + 0.22 * this.weak - 0.2 * this.rage, m.kind.saw ? 0 : 0.78 * yaw, 0.2 * this.weak - 0.7 * bank - limp + shake],
    ]) {
      if (!bone) continue;
      bend(bone);
      bone.quaternion.multiply(q.setFromAxisAngle(Y, y)).multiply(q.setFromAxisAngle(X, x)).multiply(q.setFromAxisAngle(Z, z));
    }

    // Kjeven: åpen når det skriker eller tar sats, og igjen med et smell når slaget er over.
    this.said -= delta;
    if (this.said < 0) this.mouth *= Math.exp(-7 * delta);
    const { attack } = m;
    const wide = attack ? (attack.done || attack.landed !== undefined ? -0.28 : 0.30 * Math.min(1, attack.time / attack.wind)) : 0;
    const tremble = this.mouth > 0.3 ? 0.05 * Math.sin(m.time * 43) * this.mouth : 0;
    const jaw = this.jaw.step(delta, clamp(this.mouth * 0.34 + wide + (m.hurt > 0.2 ? 0.2 : 0) + (worn && !attack ? 0.08 * Math.sin(this.air) : 0), -0.3, 0.42)) + tremble;
    if (Kjeve) { bend(Kjeve); Kjeve.quaternion.multiply(q.setFromAxisAngle(X, jaw)); }
    if (free && !hunter.swimming && !m.kind.upright) this.stand(delta, eye);
    else for (const f of Object.values(this.feet)) { f.at = null; f.hold = 0; }
  }

  // Hånden som bærer, står der den ble satt. Den slipper når bevegelsen løfter den, eller når kroppen er kommet for langt.
  stand(delta, eye) {
    const { m, feet } = this;
    const { bones } = m.figure;
    const { root, hunter } = m;
    if (!m.figure.meshes[0]?.visible || Math.hypot(root.position.x - eye.x, root.position.z - eye.z) > 14) { for (const f of Object.values(feet)) { f.at = null; f.hold = 0; } return; }
    root.updateWorldMatrix(true, true);
    const { size, low = 1 } = m.kind;
    const floor = root.position.y;
    for (const side of 'LR') {
      const palm = bones[`Hånd${side}`];
      const foot = feet[side];
      if (!palm) continue;
      const arm = ['Overarm', 'Underarm', 'Hånd'].map((name) => bones[`${name}${side}`]);
      const busy = m.attack && !['Løp', 'Stå'].includes(m.attack.clip); // da styrer slaget armene
      palm.getWorldPosition(v);
      const [shoulder, elbow] = [arm[0].getWorldPosition(new THREE.Vector3()), arm[1].getWorldPosition(new THREE.Vector3())];
      const long = shoulder.distanceTo(elbow) + elbow.distanceTo(v);
      const high = v.y - floor;
      foot.low = Math.min(foot.low ?? high, high) + 0.02 * delta; // så lavt kommer håndleddet i denne bevegelsen
      const bears = !busy && !(m.slip.lengthSq() > 0.004) && high < foot.low + DOWN * size * low;
      if (bears && !foot.at && !foot.hold) foot.at = v.clone();
      // Når den slipper, er det bare avstanden som er igjen, og den blir borte mens hånden følger kroppen.
      if (foot.at && (!bears || foot.at.distanceTo(v) > SLIP * size || foot.at.distanceTo(shoulder) > Math.max(REACH * long, shoulder.distanceTo(v) + 0.01))) { foot.off.copy(foot.goal ?? v).sub(v); foot.at = null; }
      foot.hold = clamp(foot.hold + (foot.at ? delta / 0.08 : -delta / LIFT), 0, 1);
      if (!foot.hold) continue;
      if (foot.at) foot.goal = w.copy(foot.at).setY(Math.min(foot.at.y, v.y + 0.03)).clone(); else w.copy(v).add(foot.off);
      if (w.distanceTo(v) < 0.004) continue;
      way.set(0, 1, 0).applyQuaternion(palm.getWorldQuaternion(q)).normalize();
      const was = arm.map((bone) => { m.keep(bone); return bone.quaternion.clone(); });
      // Albuen peker dit den alt peker, så armen ikke snur seg rundt når hånden settes fast.
      bendArm(bones, side, { position: w, direction: way, elbow: elbow.sub(shoulder.lerp(v, 0.5)).normalize() }, hunter.turn, 1);
      if (arm[0].scale.x !== 1) arm[0].scale.setScalar(1);
      const much = smooth(foot.hold);
      arm.forEach((bone, i) => bone.quaternion.slerpQuaternions(was[i], bone.quaternion.clone(), much));
    }
  }

  // Går en hånd gjennom en vegg eller et møbel, trekkes den inn til den er på denne siden. Slagene styrer armene selv.
  tuck(delta, eye) {
    const { m, feet } = this;
    const { root, hunter, room } = m;
    const { bones } = m.figure;
    const calm = !m.attack && m.tip === null && m.sunk < 0.3 && !hunter.swimming && m.figure.meshes[0]?.visible && Math.hypot(root.position.x - eye.x, root.position.z - eye.z) < TUCKS;
    if (!calm) { for (const f of Object.values(feet)) f.pull = f.fold = 0; return; }
    root.updateWorldMatrix(true, true);
    const { x, z } = hunter; // der den går, er det alltid gulv
    for (const side of 'LR') {
      const arm = ['Overarm', 'Underarm', 'Hånd'].map((name) => bones[`${name}${side}`]);
      if (arm.some((bone) => !bone)) continue;
      const foot = feet[side];
      const palm = arm[2].getWorldPosition(v);
      let free = 1;
      if (room.solid(x, z, palm.x, palm.z)) {
        // Leter seg fram til det ytterste stedet som er fritt.
        let blocked = 1;
        free = 0;
        for (let i = 0; i < 5; i++) {
          const mid = (free + blocked) / 2;
          if (room.solid(x, z, x + (palm.x - x) * mid, z + (palm.z - z) * mid)) blocked = mid; else free = mid;
        }
        free = Math.max(0, free - SPACE / Math.max(0.2, Math.hypot(palm.x - x, palm.z - z)));
      }
      // Trekkes fort inn, og slippes rolig ut igjen.
      const need = 1 - free;
      foot.pull = need > (foot.pull ?? 0) ? lerp(foot.pull ?? 0, need, 1 - Math.exp(-22 * delta)) : lerp(foot.pull ?? 0, need, 1 - Math.exp(-5 * delta));
      const shoulder = arm[0].getWorldPosition(new THREE.Vector3());
      const elbow = arm[1].getWorldPosition(new THREE.Vector3());
      // Er det albuen som er i veggen, brettes den inn over kroppen.
      const jammed = room.solid(x, z, elbow.x + (elbow.x - x) * 0.12, elbow.z + (elbow.z - z) * 0.12) ? 1 : 0;
      foot.fold = lerp(foot.fold ?? 0, jammed, 1 - Math.exp(-(jammed ? 22 : 4) * delta));
      if (foot.pull < 0.01 && foot.fold < 0.01) continue;
      w.set(x + (palm.x - x) * (1 - foot.pull), palm.y, z + (palm.z - z) * (1 - foot.pull));
      way.set(0, 1, 0).applyQuaternion(arm[2].getWorldQuaternion(q)).normalize();
      for (const bone of arm) m.keep(bone);
      // Albuen bøyes opp og bakover, så den ikke går ut i veggen i stedet for hånden.
      const bend = elbow.sub(shoulder.lerp(palm, 0.5)).normalize();
      bend.lerp(new THREE.Vector3(-Math.sin(hunter.turn) * 0.7, 0.7, -Math.cos(hunter.turn) * 0.7), Math.min(1, foot.pull * 2));
      const home = new THREE.Vector3(x - shoulder.x, 0, z - shoulder.z).normalize().setY(0.45);
      bend.lerp(home, foot.fold);
      bendArm(bones, side, { position: w, direction: way, elbow: bend }, hunter.turn, 1);
      if (arm[0].scale.x !== 1) arm[0].scale.setScalar(1);
    }
  }
}
