// Missilene på romjageren. Venstre avtrekker skyter dem, og på skjerm er det E eller høyre museknapp (Peder 29.12.2026: «missiler i venstre hånd»).
// De slippes under vingen, tenner og finner målet selv. Ett tar mye mer enn et skudd fra kanonene, men det tar litt tid før det neste er klart.
// Kanonene står i jagerskudd.js, og eksplosjonene er de samme.
import * as THREE from 'three';
import { shared } from './flater.js';
import { look, shader } from './missilflate.js';

const AGAIN = 1.5;             // sekunder før det neste er klart
const HARM = 6;                // så mange skudd tilsvarer det mot skipet
const DROPS = 0.3;            // sekunder det faller før motoren tenner
const [SLOW, FAST, PUSH] = [16, 150, 130]; // farten i starten og på det meste, og hvor fort den øker, i tillegg til jagerens egen
const TURNS = 2.6;             // så fort svinger det mot målet, i radianer i sekundet
const LIVES = 3.4;
const [MANY, PUFFS] = [4, 90];
const UNDER = [2.1, -1.5, -5]; // der det henger, i forhold til deg
const NEAR = 2.2;              // så nær målet må det være, i tillegg til størrelsen
const SMOKE = 0.85;            // sekunder røyken varer

const [v, w] = [new THREE.Vector3(), new THREE.Vector3()];
const ahead = new THREE.Vector3(0, 0, -1);
const place = new THREE.Matrix4();
const turn = new THREE.Quaternion();
const size = new THREE.Vector3();
const none = new THREE.Quaternion();

export class Missiles {
  constructor(game, flight, guns) {
    Object.assign(this, { game, flight, guns, wait: 0, side: -1, shots: 0, list: [], puffs: [] });
    this.sun = guns.sun;
    this.bodies = new THREE.InstancedMesh(look(), shader.body(this.sun), MANY);
    this.smoke = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), shader.smoke(shared), PUFFS);
    for (let i = 0; i < PUFFS; i++) this.smoke.setColorAt(i, new THREE.Color(1, 0, 0));
    for (const [m, order] of [[this.bodies, -6], [this.smoke, -5]]) { Object.assign(m, { frustumCulled: false, renderOrder: order, count: 0, visible: false }); flight.field.add(m); }
    this.down = (e) => { if (e.button === 2) this.click = true; };
    this.menu = (e) => e.preventDefault();
    addEventListener('mousedown', this.down);
    addEventListener('contextmenu', this.menu);
  }

  pressed() {
    const { game } = this;
    if (!game.inVR) { const on = this.click || game.keys.has('KeyE'); this.click = false; return on; }
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'left' && s.gamepad?.buttons[0]?.pressed) return true;
    return false;
  }

  fire() {
    const { game, flight } = this;
    this.wait = AGAIN;
    this.shots++;
    this.side *= -1;
    const at = v.set(UNDER[0] * this.side, UNDER[1], UNDER[2]).applyQuaternion(flight.quaternion).add(flight.at).clone();
    if (this.list.length >= MANY) this.list.shift();
    this.list.push({ at, way: flight.way.clone(), pace: SLOW, age: 0, goal: this.guns.target(), left: 0 });
    game.sound.from('kast', [game.head.x + this.side, game.head.y - 0.5, game.head.z - 0.6], { level: 1.6, rate: 0.6, reach: 5 });
    game.shudder?.(0.7, 130, game.inVR ? 'L' : undefined);
  }

  boom(m, o) {
    const { guns, game, flight } = this;
    if (!o.ship) { guns.burst(o); guns.flash(m.at, 6); return; }
    for (let i = 0; i < 3; i++) guns.flash(w.randomDirection().multiplyScalar(2.4).add(m.at), (o.dome ? 0.55 : 1) * (4 + 3 * Math.random()));
    guns.chip(m.at, 1.6, 12, [0.3, 0.3, 0.34]);
    game.sound.from('eksplosjon', flight.field.localToWorld(m.at.clone()).setLength(9).toArray(), { level: 1.8, rate: 0.9, reach: 11 });
    game.shudder?.(0.6, 160);
    o.health -= HARM - 1;
    o.hit(m.at);
  }

  update(delta, { able }) {
    const { flight, guns, bodies, smoke } = this;
    this.wait -= delta;
    if (able && this.wait <= 0 && this.pressed()) this.fire();
    const speed = flight.speed;
    this.list = this.list.filter((m) => {
      m.age += delta;
      if (m.age < DROPS) { m.at.addScaledVector(flight.way, (speed + m.pace) * delta).addScaledVector(v.set(0, -1, 0).applyQuaternion(flight.quaternion), 5 * delta); return true; }
      if (!m.lit) { m.lit = true; this.game.sound.from('susing', [this.game.head.x + 0.6 * this.side, this.game.head.y - 0.4, this.game.head.z - 1.5], { level: 1.6, rate: 1.7, reach: 5 }); }
      m.pace = Math.min(FAST, m.pace + PUSH * delta);
      if (m.goal && (m.goal.ship ? !m.goal.ready : !flight.list.includes(m.goal))) m.goal = null;
      m.goal ??= m.age < 1.2 ? guns.target() : null;
      if (m.goal) {
        v.subVectors(m.goal.at, m.at).normalize();
        const off = m.way.angleTo(v);
        if (off > 0.001) m.way.lerp(v, Math.min(1, (TURNS * delta * (1 + 2 * m.age)) / off)).normalize();
      }
      const step = (speed + m.pace) * delta;
      for (const o of [...guns.foes.filter((f) => f.ready), ...flight.list]) {
        v.subVectors(o.at, m.at);
        const along = THREE.MathUtils.clamp(v.dot(m.way), 0, step);
        if (v.addScaledVector(m.way, -along).length() > o.size * 0.8 + NEAR) continue;
        m.at.addScaledVector(m.way, along);
        this.boom(m, o);
        return false;
      }
      m.at.addScaledVector(m.way, step);
      // Røyken legger seg tett bak, også når det går fort.
      for (m.left += step; m.left > 2.4; m.left -= 2.4) {
        if (this.puffs.length >= PUFFS) this.puffs.shift();
        this.puffs.push({ at: m.at.clone().addScaledVector(m.way, -m.left - 1.3).add(w.randomDirection().multiplyScalar(0.12)), age: 0, seed: Math.random() });
      }
      return m.age < LIVES;
    });
    this.list.forEach((m, i) => bodies.setMatrixAt(i, place.compose(m.at, turn.setFromUnitVectors(ahead, m.way), size.setScalar(1.15))));
    this.puffs = this.puffs.filter((p) => (p.age += delta / SMOKE) < 1);
    this.puffs.forEach((p, i) => { smoke.setMatrixAt(i, place.compose(p.at, none, size.setScalar(0.45 + 1.3 * Math.sqrt(p.age)))); smoke.instanceColor.setXY(i, p.age, p.seed); });
    for (const [m, list] of [[bodies, this.list], [smoke, this.puffs]]) { m.count = list.length; m.visible = list.length > 0; m.instanceMatrix.needsUpdate = true; }
    smoke.instanceColor.needsUpdate = true;
  }

  dispose() {
    removeEventListener('mousedown', this.down);
    removeEventListener('contextmenu', this.menu);
    for (const m of [this.bodies, this.smoke]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); m.dispose(); }
  }
}
