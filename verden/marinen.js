// Marinen: to patruljeskip som kjemper sammen med det store krigsskipet i skipet.js, og kanonene på alle tre.
// De skyter med alt de har, og blekkspruten senker dem ett for ett. Da skjønner du hvorfor bazookaen er alt som er igjen.
import * as THREE from 'three';
import { Pile, air } from './ruinlys.js';
import * as look from './flater.js';
import { LEVEL, heightAt } from './sjo.js';

const smooth = THREE.MathUtils.smoothstep;
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
const [STEEL, DARK] = [[0.56, 0.6, 0.63], [0.2, 0.21, 0.22]];
const QUICK = 70;     // granatene, i meter i sekundet
const FLASH = 0.16;   // så lenge lyser det i munningen
const KICK = 0.55;    // så langt slår tårnet tilbake
// Hvor de ligger, målt fra det store skipet, hvilken vei de ligger, når armen løftes og når den slår. De er borte GONE sekunder etter slaget.
export const ESCORTS = [
  { x: -30, z: 6, turn: 0.8, size: 1.4, lift: 2.6, slam: 4.1 },
  { x: 29, z: 9, turn: -1, size: 1.4, lift: 5.6, slam: 7 },
];
export const GONE = 5;

// Et tårn med to lange løp. Løpene peker mot lavere z.
export function turret(mats) {
  const pile = new Pile();
  pile.box([0, 0.42, 0.25], [1.9, 0.95, 2.1], { tint: STEEL, skew: 0.12, scale: 0.5 });
  pile.box([0, 0.95, 0.55], [1.2, 0.14, 1.1], { tint: DARK });
  for (const s of [-0.45, 0.45]) {
    pile.tube([s, 0.5, -0.7], [s, 0.5, -1.7], 0.21, STEEL, 14, 0.17);
    pile.tube([s, 0.5, -1.7], [s, 0.5, -4], 0.12, DARK, 12, 0.1);
    pile.tube([s, 0.5, -3.85], [s, 0.5, -4.2], 0.16, DARK, 12);
  }
  const root = new THREE.Group();
  root.add(pile.mesh(mats.iron));
  root.rotation.order = 'YXZ';
  return root;
}

// Munningsflammen: en varm glød som alltid snur seg mot deg.
function flame() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * 15.0; p.z += 1.0; gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uMuch, uDim; varying vec2 vAt; void main() {
      float r = length(vAt), k = max(1.0 - r, 0.0), rays = 0.7 + 0.3 * sin(atan(vAt.y, vAt.x) * 5.0);
      gl_FragColor = vec4(vec3(1.0, 0.62, 0.26) * (0.5 * k * k * rays + 1.6 * pow(k, 7.0)) * uMuch * uDim, 1.0);
      #include <colorspace_fragment>
    }`,
  }));
  mesh.visible = false;
  return mesh;
}

export class Navy {
  // ship er det store skipet. Skroget deres er det samme, men mindre.
  constructor(ship) {
    this.ship = ship;
    const { ride } = ship;
    const { mats } = ride.world;
    const half = (part) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(part.children[0].clone()); return g; };
    const glow = ship.halo.material.clone();
    Object.assign(glow.uniforms, air);
    this.boats = ESCORTS.map((plan) => {
      const [root, fore, aft, gun] = [new THREE.Group(), half(ship.fore), half(ship.aft), turret(mats)];
      root.rotation.order = 'YXZ';
      root.scale.setScalar(plan.size);
      gun.position.set(0, 3.05, -5.6);
      fore.add(gun);
      const halo = new THREE.Mesh(ship.halo.geometry, glow);
      halo.position.copy(ship.halo.position);
      aft.add(new THREE.Mesh(ship.panes.geometry, ship.lit), halo); // vinduene og lanterna
      root.add(fore, aft);
      root.visible = false;
      ride.group.add(root);
      return { plan, root, fore, aft, gun, halo, kick: 0 };
    });
    // Kanonene på det store skipet: ett tårn framme og ett akter.
    this.guns = [[ship.fore, [0, 2.9, -8.1]], [ship.aft, [0, 2.05, 8]]].map(([part, at]) => { const gun = turret(mats); gun.position.set(...at); part.add(gun); return { gun, kick: 0 }; });
    this.flames = [0, 1, 2].map(() => flame());
    ride.group.add(...this.flames);
    const shell = new THREE.CylinderGeometry(0.2, 0.2, 5, 8).rotateX(Math.PI / 2);
    const hot = look.prop('#ffb45a', { glow: 2.4 });
    this.shells = Array.from({ length: 6 }, () => { const mesh = new THREE.Mesh(shell, hot); mesh.visible = false; ride.group.add(mesh); return { mesh, goal: new THREE.Vector3(), far: 0 }; });
    this.reset();
  }

  reset() {
    this.wait = 0.7;
    this.turn = 0;
    this.sunk = 0;
    for (const o of this.boats) { o.root.visible = false; o.broke = o.lifted = false; o.arm = null; o.kick = 0; }
    for (const s of this.shells) s.mesh.visible = false;
    for (const f of this.flames) { f.visible = false; f.left = 0; }
  }

  // Alle tårnene som fortsatt kan skyte.
  ready(t, slam) {
    const out = this.boats.filter((o) => t < o.plan.slam);
    if (t < slam) out.push(...this.guns);
    return out;
  }

  // Svarer med hvor arm nummer i skal være når den holder på å senke et av patruljeskipene, eller null.
  arm(i, tip, t) {
    const o = this.boats.find((q) => q.arm === i && t < q.plan.slam + 2);
    if (!o) return null;
    const { x, z } = o.root.position;
    const { slam } = o.plan;
    if (t < slam - 0.26) return { at: tip.set(x - 1, 24, z - 6), pace: 4, curl: 0.8 };
    return { at: tip.set(x, t < slam + 0.4 ? 1.2 : -4 * smooth(t, slam + 0.4, slam + 1.8), z + 1), pace: t < slam + 0.3 ? 13 : 3.5, curl: 0.2 };
  }

  // t er sekunder siden blekkspruten reiste seg, og under 0 før det. slam er når det store skipet knekker.
  update(delta, t, slam, near) {
    const { ship: { ride, at } } = this;
    for (const o of this.boats) {
      const { plan } = o;
      const [x, z] = [at.x + plan.x, at.z + plan.z];
      const down = Math.max(0, t - plan.slam) / GONE;
      o.root.visible = near && down < 1;
      if (!o.root.visible) continue;
      const hit = smooth(t, plan.slam, plan.slam + 0.5);
      const sea = heightAt(x, z, 2);
      o.halo.visible = !hit;
      o.root.position.set(x, LEVEL + (sea - LEVEL) * 0.7 + 0.5, z);
      o.root.rotation.set(0.07 * Math.sin(ride.time * 0.9 + x), plan.turn, 0.08 * Math.sin(ride.time * 1.1 + z) * (1 - hit));
      const steep = 0.35 * hit + 0.9 * smooth(down, 0.05, 0.7);
      o.fore.rotation.set(steep, 0, 0.35 * down);
      o.fore.position.set(0, -hit - 13 * down ** 1.6, -0.5 * hit);
      o.aft.rotation.set(-steep * 0.8, 0, -0.5 * down);
      o.aft.position.set(0, -1.2 * hit - 14 * down ** 1.4, 0.6 * hit);
      if (t > plan.lift && !o.lifted) {
        o.lifted = true;
        const busy = this.boats.map((q) => q.arm);
        o.arm = ride.arms.map((_, i) => i).filter((i) => ride.limbs[i] && !busy.includes(i)).sort((i, j) => Math.abs(ride.arms[i].tip.x - x) - Math.abs(ride.arms[j].tip.x - x))[0] ?? null;
        ride.sound.from('titanloft', [x, 10, z], { level: 2, rate: 1.1, reach: 40 });
      }
      if (t > plan.slam && !o.broke) this.wreck(o, x, z);
      if (o.broke && down < 0.9 && Math.random() < delta * 8) ride.spray.puff(x + (Math.random() - 0.5) * 9, 0.4, z + (Math.random() - 0.5) * 5, 2.6, 1.3, 0, 2.4, 0);
    }
    for (const o of [...this.boats, ...this.guns]) {
      o.kick = Math.max(0, o.kick - delta * 1.6);
      o.gun.children[0].position.z = o.kick; // rekylen
      if (t < 0) continue;
      o.gun.getWorldPosition(a);
      o.gun.lookAt(b.copy(a).multiplyScalar(2).sub(ride.kraken.head));
    }
    // De skyter etter tur, så du ser hver flamme for seg.
    if (t >= 0 && t < slam) {
      this.wait -= delta;
      const ready = this.wait < 0 ? this.ready(t, slam) : [];
      if (ready.length) { this.wait = 0.5; this.shoot(ready[this.turn++ % ready.length]); }
    }
    for (const f of this.flames) {
      if (!f.visible) continue;
      f.left -= delta;
      f.material.uniforms.uMuch.value = smooth(f.left, 0, FLASH);
      f.visible = f.left > 0;
    }
    for (const s of this.shells) this.fly(s, delta);
  }

  shoot(o) {
    const { ship: { ride } } = this;
    const s = this.shells.find((q) => !q.mesh.visible);
    if (!s) return;
    o.kick = KICK;
    o.gun.localToWorld(s.mesh.position.set(this.turn % 2 ? 0.45 : -0.45, 0.5, -4.6));
    // De treffer kroppen og armene, men biter nesten ikke på.
    const limb = ride.limbs.map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
    s.goal.copy(this.turn % 3 ? ride.sores[limb[this.turn % limb.length]]?.position ?? ride.kraken.head : ride.kraken.head);
    s.goal.x += (Math.random() - 0.5) * 4;
    s.mesh.visible = true;
    s.mesh.lookAt(s.goal);
    const f = this.flames[this.turn % this.flames.length];
    f.position.copy(s.mesh.position);
    f.left = FLASH;
    f.visible = true;
    const { x, y, z } = s.mesh.position;
    for (let i = 0; i < 2; i++) ride.spray.puff(x, y, z, 1.9, 1.5, (Math.random() - 0.5) * 2, 0.8, -1 - 2 * i);
    ride.sound.from('eksplosjon', [x, y, z], { level: 1.5, rate: 1.5 + 0.2 * Math.random(), reach: 40 });
  }

  fly(s, delta) {
    if (!s.mesh.visible) return;
    const { ship: { ride } } = this;
    const { position } = s.mesh;
    const far = c.subVectors(s.goal, position).length();
    const step = Math.min(QUICK * delta, far);
    position.addScaledVector(c.divideScalar(far || 1), step);
    if (far > 1.5) return;
    s.mesh.visible = false;
    ride.gun.blasts.burst(position, 2.1, true);
  }

  wreck(o, x, z) {
    const { ship: { ride } } = this;
    o.broke = true;
    this.sunk++;
    for (let i = 0; i < 14; i++) ride.spray.puff(x + (Math.random() - 0.5) * 12, 0.5 + 2 * Math.random(), z + 2 + (Math.random() - 0.5) * 5, 4.4, 1.7, (Math.random() - 0.5) * 8, 6 + 6 * Math.random(), 3 * Math.random());
    ride.gun.blasts.burst(b.set(x, 3, z), 3.6, false); // granatene om bord
    for (const [name, level, rate] of [['armslag', 2.6, 0.8], ['eksplosjon', 2, 0.9], ['plaskstor', 2, 0.8]]) ride.sound.from(name, [x, 2, z], { level, rate, reach: 40 });
    ride.game.shudder(0.6, 300);
    ride.roar = 1.2;
  }

  dispose() { for (const o of [...this.boats.map((q) => q.root), ...this.flames, ...this.shells.map((s) => s.mesh)]) o.removeFromParent(); }
}
