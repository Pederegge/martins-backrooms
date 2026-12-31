// Marinen: to mindre krigsskip som kjemper sammen med det store krigsskipet i skipet.js, og kanonene på alle tre.
// De skyter med alt de har, og blekkspruten senker dem ett for ett. Da skjønner du hvorfor bazookaen er alt som er igjen.
import * as THREE from 'three';
import { Pile, air } from './ruinlys.js';
import * as look from './flater.js';
import { LEVEL, heightAt } from './sjo.js';
import { Blaze, DARK, PLACES, STEEL, Smoke, number } from './krigsskrog.js';
import { START, decal } from './skipet.js';
import { Searchlights, crisp } from './sokelys.js';

const smooth = THREE.MathUtils.smoothstep;
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());
const QUICK = 110;    // granatene, i meter i sekundet
const FLASH = 0.2;    // så lenge lyser det i munningen
export const BEHIND = { x: -20, z: -66 }; // der blekkspruten ligger, målt fra det store skipet
const KICK = 0.55;    // så langt slår tårnet tilbake
// Hvor de ligger, målt fra det store skipet, hvilken vei de ligger, når armen løftes og når den slår. De er borte GONE sekunder etter slaget.
export const ESCORTS = [
  { x: -53, z: -4, turn: 0.75, size: 1.4, lift: 4.6, slam: 6 },
  { x: 51, z: 8, turn: -0.95, size: 1.4, lift: 8.6, slam: 10 },
];
export const GONE = 7;
const EARLY = 65;     // så mange meter før blekkspruten reiser seg, begynner de å skyte på det som er under vannet
const PACE = [0.7, 0.36]; // sekunder mellom hver salve før og etter at den er oppe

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
  root.add(pile.mesh(crisp(mats.iron)));
  root.rotation.order = 'YXZ';
  return root;
}

// Munningsflammen: en varm glød som alltid snur seg mot deg.
function flame() {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    uniforms: { ...air, uMuch: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); p.xy += position.xy * 21.0; p.z += 1.0; gl_Position = projectionMatrix * p; }',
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
    this.deep = new THREE.Vector3();
    const { ride } = ship;
    const { mats } = ride.world;
    const half = (part) => { const g = new THREE.Group(); g.rotation.order = 'YXZ'; g.add(part.children[0].clone()); return g; };
    const glow = ship.halo.material.clone();
    Object.assign(glow.uniforms, air);
    this.boats = [];
    for (const plan of ESCORTS) {
      const [root, fore, aft, gun] = [new THREE.Group(), half(ship.fore), half(ship.aft), turret(mats)];
      root.rotation.order = 'YXZ';
      root.scale.setScalar(plan.size);
      gun.position.set(...PLACES.guns.bow);
      const second = turret(mats);
      second.position.set(...PLACES.guns.high);
      fore.add(gun, second, decal(...number(this.boats.length + 1)));
      const halo = new THREE.Mesh(ship.halo.geometry, glow);
      halo.position.copy(ship.halo.position);
      fore.add(new THREE.Mesh(ship.panes.geometry, ship.lit), halo); // vinduene og lanterna
      root.add(fore, aft);
      root.visible = false;
      ride.group.add(root);
      this.boats.push({ plan, root, fore, aft, halo, guns: [gun, second].map((g) => ({ gun: g, kick: 0 })) });
    }
    // Kanonene på det store skipet: to tårn framme og ett akter.
    this.guns = Object.entries(PLACES.guns).map(([name, at]) => { const gun = turret(mats); gun.position.set(...at); ship[name === 'stern' ? 'aft' : 'fore'].add(gun); return { gun, kick: 0 }; });
    this.flames = [0, 1, 2, 3].map(() => flame());
    ride.group.add(...this.flames);
    const shell = new THREE.CylinderGeometry(0.05, 0.17, 9, 8).rotateX(Math.PI / 2);
    const hot = look.prop('#ffb45a', { glow: 2.4 });
    this.shells = Array.from({ length: 14 }, () => { const mesh = new THREE.Mesh(shell, hot); mesh.visible = false; ride.group.add(mesh); return { mesh, goal: new THREE.Vector3(), far: 0 }; });
    this.beams = new Searchlights(ride.group, 3);
    this.smoke = new Smoke(ride.group, look.shared.uNoise);
    this.blaze = new Blaze(ride.group, look.shared.uNoise);
    this.reset();
  }

  reset() {
    this.smoke.clear();
    this.beams.show(false);
    this.blaze.clear();
    this.later = [];      // smellene som kommer etter det første, når noe om bord tar fyr
    this.wait = 0.7;
    this.turn = 0;
    this.sunk = 0;
    for (const o of this.boats) { o.root.visible = false; o.broke = o.lifted = false; o.arm = null; }
    for (const s of this.shells) s.mesh.visible = false;
    for (const f of this.flames) { f.visible = false; f.left = 0; }
  }

  // Alle tårnene som fortsatt kan skyte.
  ready(t, slam) {
    const out = this.boats.filter((o) => t < o.plan.slam).flatMap((o) => o.guns);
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
      o.root.updateMatrixWorld(true);
      if (o.broke && down < 0.9 && Math.random() < delta * 8) ride.spray.puff(x + (Math.random() - 0.5) * 9, 0.4, z + (Math.random() - 0.5) * 5, 2.6, 1.3, 0, 2.4, 0);
    }
    // Før den er oppe, sikter de på vannet der den ligger.
    const goal = t < 0 ? this.deep.set(at.x + BEHIND.x, 0, at.z + BEHIND.z) : ride.kraken.head;
    for (const o of [...this.boats.flatMap((q) => q.guns), ...this.guns]) {
      o.kick = Math.max(0, o.kick - delta * 1.6);
      o.gun.children[0].position.z = o.kick; // rekylen
      o.gun.getWorldPosition(a);
      o.gun.lookAt(b.copy(a).multiplyScalar(2).sub(goal));
    }
    // De skyter etter tur, så du ser hver flamme for seg.
    if (t < slam && ride.z - at.z < START + EARLY) {
      this.wait -= delta;
      const ready = this.wait < 0 ? this.ready(t, slam) : [];
      if (ready.length) { this.wait = PACE[t < 0 ? 0 : 1]; this.turn++; this.shoot(ready[(this.turn * 2) % ready.length], goal, t < 0); }
    }
    this.search(delta, t, slam, near);
    this.burn(delta, t, slam, near);
    for (const f of this.flames) {
      if (!f.visible) continue;
      f.left -= delta;
      f.material.uniforms.uMuch.value = smooth(f.left, 0, FLASH);
      f.visible = f.left > 0;
    }
    for (const s of this.shells) this.fly(s, delta);
  }

  // Lyskasterne på broene. Før den er oppe, leter de over sjøen, hver i sin takt. De slukner når skipet knekker.
  search(delta, t, slam, near) {
    const { ship } = this;
    [{ fore: ship.fore, slam }, ...this.boats.map((o) => ({ fore: o.fore, slam: o.plan.slam }))].forEach(({ fore, slam: hit }, i) => {
      const on = near ? 1 - smooth(t, hit, hit + 0.4) : 0;
      if (on) fore.localToWorld(a.set(0, 7.2, -6.4)); else a.set(0, -50, 0);
      if (t < 0) { const turn = 0.5 * Math.sin(ship.ride.time * 0.45 + i * 2.1); b.set(this.deep.x + 60 * turn, 1, this.deep.z + 22 + 14 * Math.cos(ship.ride.time * 0.37 + i)); }
      else b.copy(ship.ride.kraken.head).add(c.set((i - 1) * 3, i ? -9 : -2, 0));
      this.beams.set(i, a, b, on, delta);
    });
    this.beams.show(near && t < slam + 0.5);
  }

  // En salve: begge løpene, en flamme og røyk. De treffer kroppen og armene, men biter nesten ikke på. Noen går i sjøen.
  shoot(o, goal, blind) {
    const { ship: { ride } } = this;
    const wide = blind || this.turn % 4 === 0;
    const limb = ride.limbs.map((on, i) => (on ? i : -1)).filter((i) => i >= 0);
    const at = wide ? c.set(this.ship.at.x + BEHIND.x, 0, this.ship.at.z + BEHIND.z + 6) : c.copy(this.turn % 3 ? ride.sores[limb[this.turn % limb.length]]?.position ?? goal : goal);
    o.kick = KICK;
    for (const side of [-0.45, 0.45]) {
      const s = this.shells.find((q) => !q.mesh.visible);
      if (!s) break;
      o.gun.localToWorld(s.mesh.position.set(side, 0.5, -4.6));
      const spread = wide ? 26 : 5;
      s.goal.set(at.x + (Math.random() - 0.5) * spread, at.y, at.z + (Math.random() - 0.5) * (wide ? 14 : 0));
      s.wide = wide;
      s.quiet = side > 0;
      s.mesh.visible = true;
      s.mesh.lookAt(s.goal);
    }
    const f = this.flames[this.turn % this.flames.length];
    o.gun.localToWorld(f.position.set(0, 0.5, -5));
    f.left = FLASH;
    f.visible = true;
    const { x, y, z } = f.position;
    for (let i = 0; i < 2; i++) ride.spray.puff(x, y, z, 3, 1.8, (Math.random() - 0.5) * 2, 0.8, -1 - 3 * i);
    ride.sound.from('eksplosjon', [x, y, z], { level: blind ? 1.9 : 1.6, rate: (blind ? 1 : 1.3) + 0.2 * Math.random(), reach: blind ? 60 : 40 });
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
    if (s.wide) for (let i = 0; i < 5; i++) ride.spray.puff(position.x + Math.random() - 0.5, 0.5 + i, position.z, 3.4 + 0.5 * i, 2, (Math.random() - 0.5) * 2, 6 + 5 * i, 0); // en søyle av vann
    else if (!s.quiet) ride.gun.blasts.burst(position, 4.4, true); // begge treffer samme sted, så ett smell holder
  }

  // Flere smell bortover skipet etter det første. root og size er skipet, og big hvor store de er.
  chain(root, size, big) {
    [[-6, 0.35], [7, 0.8], [-10, 1.35], [2, 1.9], [10, 2.7]].forEach(([z, wait], i) => { this.later.push({ at: root.localToWorld(new THREE.Vector3(0, 2.5, z)).setY(3 + 0.8 * size), wait, size: big * (i % 2 ? 0.7 : 1) }); });
  }

  // Røyk fra skorsteinene så lenge de lever, og brann og svart røyk når de er truffet. Alt går ut når skipet er under.
  burn(delta, t, slam, near) {
    const { ship: { ride } } = this;
    for (const q of [...this.later]) {
      if ((q.wait -= delta) > 0) continue;
      this.later.splice(this.later.indexOf(q), 1);
      ride.gun.blasts.burst(q.at, q.size, false);
      ride.sound.from('eksplosjon', q.at.toArray(), { level: 1.9, rate: 0.75 + 0.3 * Math.random(), reach: 40 });
    }
    const all = [{ fore: this.ship.fore, aft: this.ship.aft, slam, sunk: this.ship.sunk, size: 1.25 }, ...this.boats.map((o) => ({ fore: o.fore, aft: o.aft, slam: o.plan.slam, sunk: o.plan.slam + GONE, size: 1 }))];
    all.forEach(({ fore, aft, slam: hit, sunk, size }, i) => {
      ['fore', 'aft'].forEach((name, k) => {
        const part = k ? aft : fore;
        const on = near && t < sunk;
        const hot = on && t > hit ? smooth(t, hit, hit + 0.8) : 0;
        if (hot) part.localToWorld(b.set(...PLACES.fire[name])); else part.localToWorld(b.set(0, k ? 7 : 7.6, k ? 3.8 : -0.8));
        const dry = hot ? smooth(b.y, -1, 2.5) : 1; // vannet slokker den
        this.blaze.set(i * 2 + k, b, 4.2 * size * hot * dry);
        this.smoke.set(i * 2 + k, b, !on ? 0 : hot ? (0.3 + 0.7 * hot) * dry : 0.3);
      });
    });
    this.smoke.show();
    this.blaze.show();
  }

  wreck(o, x, z) {
    const { ship: { ride } } = this;
    o.broke = true;
    this.sunk++;
    for (let i = 0; i < 14; i++) ride.spray.puff(x + (Math.random() - 0.5) * 12, 0.5 + 2 * Math.random(), z + 2 + (Math.random() - 0.5) * 5, 4.4, 1.7, (Math.random() - 0.5) * 8, 6 + 6 * Math.random(), 3 * Math.random());
    ride.gun.blasts.burst(b.set(x, 4, z), 7.5, false); // granatene om bord
    this.chain(o.root, o.plan.size, 5.5);
    for (const [name, level, rate] of [['armslag', 2.6, 0.8], ['eksplosjon', 2, 0.9], ['plaskstor', 2, 0.8]]) ride.sound.from(name, [x, 2, z], { level, rate, reach: 40 });
    ride.game.shudder(0.6, 300);
    ride.roar = 1.2;
  }

  dispose() { for (const o of [...this.boats.map((q) => q.root), ...this.flames, ...this.shells.map((s) => s.mesh), this.beams.mesh, this.smoke.mesh, this.blaze.mesh]) o.removeFromParent(); }
}
