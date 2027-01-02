// Krigsskipet som leder marinen i kampen mot blekkspruten. Det er derfor det flyter en bazooka i vannet: den kom fra våpenkassen om bord.
// Du ser dem på lang avstand. Kanonene biter ikke på, men rakettene gjør vondt. Blekkspruten senker de to små først (marinen.js),
// så knekker den det store i to, og kassen flyter opp der det gikk ned.
import * as THREE from 'three';
import { DUSTY, LAMP, Pile, air } from './ruinlys.js';
import * as look from './flater.js';
import { LEVEL, heightAt } from './sjo.js';
import { Navy } from './marinen.js';
import { crisp } from './sokelys.js';
import { DARK, PLACES, build, number, panes } from './krigsskrog.js';

export const START = 130;       // så langt unna er du når blekkspruten reiser seg
export const SEEN = 235;        // og så langt unna ser du skipene
const SHOTS = [2.6, 4.6, 7.6, 9.4, 11.8]; // når skipet skyter raketter
const [LIFT, SLAM, SUNK, LOOSE] = [12.8, 14.2, 20, 17]; // armene løftes, de slår, skipet er borte, og kassen flyter opp
const FAST = 32;                // rakettene, i meter i sekundet
const SIZE = 1.8;
const TURN = 1.12;              // skipet ligger med siden til
const smooth = THREE.MathUtils.smoothstep;
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

const OLIVE = [0.5, 0.52, 0.34];

// Merket: et apehode malt med sjablong. Det står på skipet og på kassene som flyter fra det.
let stencil = null;
function picture() {
  if (stencil) return stencil;
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 256 });
  const pen = canvas.getContext('2d');
  const spot = (x, y, w, h = w) => { pen.beginPath(); pen.ellipse(x, y, w, h, 0, 0, 7); pen.fill(); };
  pen.fillStyle = pen.strokeStyle = '#fff';
  pen.lineWidth = 15;
  pen.beginPath(); pen.arc(128, 128, 112, 0, 7); pen.stroke();
  spot(62, 122, 25); spot(194, 122, 25); // ørene
  spot(128, 112, 58, 56);
  spot(128, 154, 46, 38);
  pen.globalCompositeOperation = 'destination-out';
  spot(62, 122, 11); spot(194, 122, 11);
  spot(107, 108, 17, 20); spot(149, 108, 17, 20);
  spot(119, 142, 5, 7); spot(137, 142, 5, 7);
  pen.lineWidth = 8;
  pen.beginPath(); pen.arc(128, 146, 26, 0.5, Math.PI - 0.5); pen.stroke();
  // Broene i sjablongen, og maling som er slitt bort.
  pen.fillRect(123, 0, 10, 40); pen.fillRect(123, 216, 10, 40);
  for (let i = 0; i < 260; i++) { const r = (k) => { const s = Math.sin(i * 91.7 + k * 37.3) * 43758.5; return s - Math.floor(s); }; pen.globalAlpha = 0.35 + 0.65 * r(4); spot(256 * r(1), 256 * r(2), 1 + 5 * r(3) ** 3); }
  stencil = new THREE.CanvasTexture(canvas);
  stencil.anisotropy = 4;
  return stencil;
}

// spots er [sted, bredde, vendt rundt y, vendt rundt x].
export function badges(spots) {
  const pile = new Pile();
  for (const [at, wide, turn = 0, tip = 0] of spots) {
    pile.add(new THREE.PlaneGeometry(wide, wide), new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(tip, turn, 0, 'YXZ')), new THREE.Vector3(1, 1, 1)));
  }
  return decal(pile.geometry(), picture());
}

// Maling lagt oppå noe annet. Den er borte i disen sammen med det den er malt på.
export function decal(geometry, map) {
  return new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { ...air, uMark: { value: map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMark; varying vec2 vUv; varying vec3 vN, vP; ${DUSTY}
      void main() { gl_FragColor = vec4(dusty(vec3(0.72, 0.7, 0.62), normalize(vN), vP), texture2D(uMark, vUv).a * 0.9);
        #include <colorspace_fragment>
      }`,
  }));
}

export class Warship {
  // ride er turen i båten, se storm.js.
  constructor(ride) {
    this.ride = ride;
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.visible = false;
    this.root.scale.setScalar(SIZE);
    const { mats } = ride.world;
    const { fore, aft } = build();
    const gear = new Pile();
    // Stativet: seks rør av samme slag som bazookaen.
    for (let i = 0; i < 6; i++) { const [x, y] = [(i % 3 - 1) * 0.42, i > 2 ? 0.42 : 0]; gear.tube([x, y, 1.1], [x, y, -1.3], 0.18, OLIVE, 14); gear.tube([x, y, -1.28], [x, y, -1.36], 0.21, DARK, 14); }
    gear.box([0, 0.2, 0.1], [1.5, 0.16, 0.7], { tint: DARK });
    this.fore = new THREE.Group();
    this.aft = new THREE.Group();
    for (const [part, pile] of [[this.fore, fore], [this.aft, aft]]) { part.add(pile.mesh(crisp(mats.paint))); part.rotation.order = 'YXZ'; this.root.add(part); }
    this.rack = new THREE.Group();
    this.rack.position.set(...PLACES.rack);
    this.rack.add(gear.mesh(crisp(mats.iron)));
    this.aft.add(this.rack);
    this.aft.add(badges([[[1.62, 2.5, 8.2], 1.1, Math.PI / 2], [[-1.62, 2.5, 8.2], 1.1, -Math.PI / 2]]));
    this.fore.add(decal(...number(0)));
    // Vinduene og lyktene.
    this.lit = look.prop(LAMP, { glow: 1.3 });
    this.panes = new THREE.Mesh(look.join(panes()), this.lit);
    this.fore.add(this.panes);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { ...air, uMuch: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vAt; varying float vFar; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vFar = length(p.xyz); p.xy += position.xy * 13.0; p.z += 1.5; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uMuch, uDim; varying vec2 vAt; varying float vFar; void main() { float k = max(1.0 - length(vAt), 0.0); gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * (0.16 * k * k + 0.5 * pow(k, 12.0)) * uMuch * uDim * exp(-vFar * 0.006), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.halo.position.set(...PLACES.bridge);
    this.fore.add(this.halo);
    this.lamp = { at: [0, 0, 0], tint: [2.6, 1.7, 0.85], reach: 17, flame: 0, seed: 4, level: 0 };
    ride.group.add(this.root);
    this.navy = new Navy(this);
    this.reset();
  }

  reset() {
    this.at = null;
    this.time = -1;       // under 0 til blekkspruten kommer
    this.held = 0;        // hvor mye skipet holder blekkspruten her, fra 0 til 1
    this.grabs = [];
    this.root.visible = false;
    this.navy?.reset();
    for (const r of this.shots ?? []) r.mesh.removeFromParent();
    this.shots = [];
    this.fired = 0;
    this.broke = this.freed = this.gripped = this.groaned = false;
    this.lights(false);
  }

  lights(on) {
    const { fires } = this.ride.world.fires;
    const i = fires.indexOf(this.lamp);
    if (on && i < 0) fires.push(this.lamp); else if (!on && i >= 0) fires.splice(i, 1);
  }

  // Skipet ligger ved x og z, i det åpne løpet.
  place(x, z) {
    this.reset();
    this.at = { x, z };
    this.lights(true);
    // Du skal se kampen, så det står ingen vrak mellom deg og skipet.
    for (const o of this.ride.course) { const { position: p } = o.mesh; if (Math.abs(p.x - x) < 9.5 && p.z > z - 12 && p.z < z + START) p.x += (p.x < x ? -1 : 1) * 14; }
    for (const o of this.ride.course) { const { position: p } = o.mesh; if (p.z > z - 18 && p.z < z + START - 12 && Math.abs(p.x - x) < 78) p.x = x + (p.x < x ? -84 : 84); } // og ingen der de andre skipene ligger
  }

  get sunk() { return SUNK; }

  // Mens det står på, går båten saktere.
  get slow() { return this.at && this.time >= 0 ? smooth(this.time, 0, 1) * (1 - smooth(this.time, LOOSE, LOOSE + 2)) : 0; }

  // Svarer med hvor arm nummer i skal være, eller null når den er fri.
  arm(i, tip) {
    const k = this.grabs.indexOf(i);
    if (k < 0) return this.at && this.time >= 0 ? this.navy.arm(i, tip, this.time) : null;
    const { x, z } = this.at;
    const along = (k - 1) * 9;
    const [px, pz] = [x + along, z - 0.4 * along];
    const t = this.time;
    if (t < SLAM - 0.28) return { at: tip.set(px - 1, 25 + 1.5 * k, z - 7), pace: 4, curl: 0.7 };
    return { at: tip.set(px, t < SLAM + 0.5 ? 1.5 : 1.5 - 5 * smooth(t, SLAM + 0.5, SLAM + 3), pz + 1.5), pace: t < SLAM + 0.3 ? 13 : 3.5, curl: 0.2 };
  }

  update(delta) {
    if (!this.at) return;
    const { ride } = this;
    const { x, z } = this.at;
    const { sound } = ride;
    this.root.visible = ride.z - z < SEEN && this.time < SUNK;
    if (this.time < 0 && ride.z - z < START) this.time = 0;
    if (this.time >= 0) this.time += delta;
    const t = this.time;
    this.navy.update(delta, t, SLAM, ride.z - z < SEEN);
    this.held = t < 0 ? 0 : 1 - smooth(t, LOOSE - 0.6, LOOSE + 3.2);
    if (t > SUNK + 4) { this.reset(); return; }
    // Det vugger tungt. Etter slaget reiser begge halvdelene seg mot hverandre og går ned hver for seg.
    const [sea, wave] = [heightAt(x, z, 2), Math.sin(ride.time * 0.7)];
    const gone = smooth(t, SLAM, SLAM + 0.5), down = Math.max(0, t - SLAM) / (SUNK - SLAM);
    this.root.position.set(x, LEVEL + (sea - LEVEL) * 0.6 + 0.6, z);
    this.root.rotation.set(0.05 * wave, TURN, 0.06 * Math.sin(ride.time * 0.9 + 1) * (1 - gone));
    const steep = 0.28 * gone + 0.95 * smooth(down, 0.05, 0.75);
    this.fore.rotation.set(steep, 0, 0.3 * down);
    this.fore.position.set(0, -1.2 * gone - 13 * down ** 1.7, -0.6 * gone);
    this.aft.rotation.set(-steep * 0.85, 0, -0.45 * down);
    this.aft.position.set(0, -1.4 * gone - 14.5 * down ** 1.5, 0.8 * gone);
    // Lysene går når det knekker: to blaff, og så mørkt.
    const power = t < SLAM ? 1 : t < SLAM + 0.9 ? 0.35 + 0.35 * Math.sin((t - SLAM) * 14) : 0;
    this.lit.uniforms.uGlow.value = 1.3 * power;
    this.halo.material.uniforms.uMuch.value = power;
    this.root.updateMatrixWorld(true);
    // Når det brenner, er det brannen som lyser på sjøen.
    this.lamp.level = power + 1.1 * smooth(t, SLAM, SLAM + 0.8) * (1 - smooth(t, SUNK - 2.5, SUNK));
    this.halo.getWorldPosition(a).setY(Math.max(3, a.y)).toArray(this.lamp.at);
    this.halo.visible = power > 0.01;
    if (t < 0) return;

    if (t < SLAM) {
      // Stativet følger blekkspruten.
      this.aft.worldToLocal(b.copy(ride.kraken.head)).sub(this.rack.position).normalize();
      this.rack.lookAt(this.rack.getWorldPosition(a).multiplyScalar(2).sub(ride.kraken.head));
      if (this.fired < SHOTS.length && t > SHOTS[this.fired]) this.shoot();
    }
    this.fly(delta);
    if (!this.gripped && t > LIFT) {
      this.gripped = true;
      this.grabs = ride.arms.map((arm, i) => i).filter((i) => ride.limbs[i] && !this.navy.boats.some((o) => o.arm === i && t < o.plan.slam + 2)).sort((i, j) => Math.abs(ride.arms[i].tip.x - x) - Math.abs(ride.arms[j].tip.x - x)).slice(0, 3).sort((i, j) => ride.arms[i].tip.x - ride.arms[j].tip.x);
      ride.hurt = 0;
      sound.from('titanloft', [x, 10, z], { level: 2.4, reach: 40 });
    }
    if (!this.broke && t > SLAM) {
      this.broke = true;
      for (let i = 0; i < 22; i++) ride.spray.puff(x + (Math.random() - 0.5) * 26, 0.5 + 2 * Math.random(), z + 2 + (Math.random() - 0.5) * 6, 5, 1.8, (Math.random() - 0.5) * 9, 7 + 7 * Math.random(), 3 * Math.random());
      ride.gun.blasts.burst(c.set(x + 2, 4, z), 9, false); // rakettene om bord
      this.navy.chain(this.root, SIZE, 7);
      for (const [name, level, rate] of [['armslag', 3, 0.7], ['skrogslag', 3, 0.6], ['eksplosjon', 2.2, 0.8], ['plaskstor', 2.4, 0.7]]) sound.from(name, [x, 2, z], { level, rate, reach: 40 });
      ride.game.shudder(0.8, 420);
      ride.roar = 1.4;
    }
    if (t > SLAM + 1 && t < SUNK && Math.random() < delta * 14) ride.spray.puff(x + (Math.random() - 0.5) * 14, 0.3, z + (Math.random() - 0.5) * 6, 3, 1.4, 0, 2.5, 0);
    if (this.broke && t > SLAM + 1.6 && !this.groaned) { this.groaned = true; sound.from('knirk', [x, 0, z], { level: 3, rate: 0.5, reach: 40 }); }
    if (t > LOOSE && !this.freed) this.freed = true;
    if (t > LIFT && t > SLAM + 1.3 && t > LOOSE) this.grabs = [];
  }

  shoot() {
    const { ride } = this;
    const mesh = new THREE.Mesh(ride.gun.rocket, ride.gun.skin);
    mesh.scale.setScalar(2.2);
    this.rack.localToWorld(mesh.position.set((this.fired % 3 - 1) * 0.42, 0.2, -1.5));
    // To treffer armene, og resten hodet.
    const goal = this.fired < 2 ? ride.sores[[2, 5][this.fired]].position : ride.target.position;
    ride.group.add(mesh);
    this.shots.push({ mesh, goal, smoke: 0, age: 0 });
    this.fired++;
    const { x, y, z } = mesh.position;
    for (let i = 0; i < 4; i++) ride.spray.puff(x, y, z + 1, 1.8, 1.4, (Math.random() - 0.5) * 3, 0.5, 2 + 2 * i);
    ride.sound.from('bazooka', [x, y, z], { level: 2.6, reach: 40 });
  }

  fly(delta) {
    const { ride } = this;
    for (const r of [...this.shots]) {
      const { position } = r.mesh;
      r.age += delta;
      const far = a.subVectors(r.goal, position).length();
      const step = Math.min(FAST * delta, far);
      const was = b.copy(position);
      position.addScaledVector(a.divideScalar(far || 1), step);
      r.mesh.lookAt(c.copy(position).sub(a));
      if ((r.smoke -= delta) < 0) { r.smoke = 0.04; ride.spray.puff(was.x, was.y, was.z, 1.3, 1.5, 0, 0.3, 0); }
      if (far > 1.5 && r.age < 3) continue;
      r.mesh.removeFromParent();
      this.shots.splice(this.shots.indexOf(r), 1);
      ride.gun.blasts.burst(position, 7, true);
      ride.sound.from('eksplosjon', position.toArray(), { level: 2.8, rate: 0.85, reach: 40 });
      ride.sound.from('blekkbrol', position.toArray(), { level: 2.2, rate: 1.15, reach: 40 });
      if (this.time < LIFT) { ride.hurt = 0.6; ride.roar = 0.9; } // det gjør vondt, så du ser at våpenet virker
    }
  }

  dispose() { this.reset(); this.navy.dispose(); this.root.removeFromParent(); }
}
