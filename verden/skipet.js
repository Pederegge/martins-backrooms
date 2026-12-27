// Krigsskipet som leder marinen i kampen mot blekkspruten. Det er derfor det flyter en bazooka i vannet: den kom fra våpenkassen om bord.
// Du ser dem på lang avstand. Kanonene biter ikke på, men rakettene gjør vondt. Blekkspruten senker de to små først (marinen.js),
// så knekker den det store i to, og kassen flyter opp der det gikk ned.
import * as THREE from 'three';
import { DUSTY, LAMP, Pile, air } from './ruinlys.js';
import * as look from './flater.js';
import { LEVEL, heightAt } from './sjo.js';
import { Navy } from './marinen.js';

const START = 80;               // så langt unna er du når blekkspruten reiser seg
const SHOTS = [4.9, 6.4, 8.1];  // når skipet skyter
const [LIFT, SLAM, SUNK, LOOSE] = [9.2, 10.4, 14.9, 12.5]; // armene løftes, de slår, skipet er borte, og kassen flyter opp
const FAST = 24;                // rakettene, i meter i sekundet
const SIZE = 1.95;
const TURN = 1.12;              // skipet ligger med siden til
const smooth = THREE.MathUtils.smoothstep;
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

const STEEL = [0.5, 0.54, 0.56];
const RUST = [0.56, 0.36, 0.27];
const DARK = [0.26, 0.27, 0.27];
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
  return new THREE.Mesh(pile.geometry(), new THREE.ShaderMaterial({
    uniforms: { ...air, uMark: { value: picture() } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    vertexShader: 'varying vec2 vUv; varying vec3 vN, vP; void main() { vUv = uv; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `uniform sampler2D uMark; varying vec2 vUv; varying vec3 vN, vP; ${DUSTY}
      void main() { gl_FragColor = vec4(dusty(vec3(0.72, 0.7, 0.62), normalize(vN), vP), texture2D(uMark, vUv).a * 0.9);
        #include <colorspace_fragment>
      }`,
  }));
}

// Skroget i to deler, så det kan knekke. t går fra akterenden til baugen.
function hull(pile, from, to) {
  const n = 26;
  const rib = (t) => {
    const rise = smooth(t, 0.5, 1);
    const wide = 2.5 * Math.sqrt(Math.max(0, 1 - Math.max(0, (t - 0.5) / 0.5) ** 2.6)) * (0.9 + 0.1 * smooth(t, 0, 0.2)) + 0.04;
    return { z: 10 - 21.5 * t - 1.2 * rise, wide, top: 1.7 + 1.5 * rise ** 1.4, low: -0.1 + 0.5 * rise, keel: -1.5 + 1.2 * rise ** 2 };
  };
  for (let i = Math.round(from * n); i < Math.round(to * n); i++) {
    const [p, q] = [rib(i / n), rib((i + 1) / n)];
    for (const s of [-1, 1]) {
      const worn = 0.86 + 0.28 * Math.abs(Math.sin(i * 7.3 + s));
      const quads = [
        [[s * p.wide, p.top, p.z], [s * q.wide, q.top, q.z], [s * q.wide * 0.93, q.low, q.z], [s * p.wide * 0.93, p.low, p.z], STEEL],
        [[s * p.wide * 0.93, p.low, p.z], [s * q.wide * 0.93, q.low, q.z], [s * q.wide * 0.1, q.keel, q.z], [s * p.wide * 0.1, p.keel, p.z], RUST],
      ];
      for (const [k, l, m, o, tint] of quads) { const t = tint.map((v) => v * worn); if (s < 0) pile.quad(k, l, m, o, t, null, 0.4); else pile.quad(l, k, o, m, t, null, 0.4); }
      pile.tube([s * p.wide, p.top + 0.05, p.z], [s * q.wide, q.top + 0.05, q.z], 0.09, DARK, 7);
      // Rekka
      if (i % 2) pile.tube([s * p.wide * 0.95, p.top, p.z], [s * p.wide * 0.95, p.top + 0.95, p.z], 0.035, STEEL, 6);
      for (const h of [0.5, 0.95]) pile.tube([s * p.wide * 0.95, p.top + h, p.z], [s * q.wide * 0.95, q.top + h, q.z], 0.025, STEEL, 6);
    }
    pile.quad([-p.wide, p.top, p.z], [p.wide, p.top, p.z], [q.wide, q.top, q.z], [-q.wide, q.top, q.z], DARK.map((v) => v * (1.2 + 0.3 * (i % 2))), null, 0.4);
  }
  // Tverrskottene. Bruddet er revet stål.
  for (const [t, s] of [[from, 1], [to, -1]]) {
    const r = rib(t);
    const ends = [[-r.wide, r.top, r.z], [r.wide, r.top, r.z], [r.wide * 0.93, r.low, r.z], [0.1, r.keel, r.z], [-r.wide * 0.93, r.low, r.z]];
    const mid = [0, 0.6, r.z];
    for (let i = 0; i < 5; i++) { const [k, l] = [ends[i], ends[(i + 1) % 5]]; pile.quad(...(s > 0 ? [mid, l, k, k] : [mid, k, l, l]), i < 2 ? STEEL.map((v) => v * 0.6) : RUST.map((v) => v * 0.6)); }
    if (t > 0 && t < 1) for (let i = 0; i < 11; i++) { const x = (i / 10 - 0.5) * 4.6; const y = i % 2 ? r.top : 0.3 + 0.7 * Math.abs(Math.sin(i * 4)); pile.box([x, y, r.z + s * -0.25], [0.5, 0.08, 0.9], { tint: RUST, skew: 0.8, seed: i, turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.5 * Math.sin(i * 9), i, 0.6 * Math.cos(i * 5))) }); }
  }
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
    const [fore, aft, gear] = [new Pile(), new Pile(), new Pile()];
    hull(aft, 0, 0.5);
    hull(fore, 0.5, 1);
    // Styrhuset, skorsteinen og masta.
    aft.box([0, 2.7, 3.6], [3.5, 2.1, 5.2], { tint: STEEL.map((v) => v * 1.25), scale: 0.4 });
    aft.box([0, 4.55, 2.9], [2.9, 1.7, 2.9], { tint: STEEL.map((v) => v * 1.3), scale: 0.4 });
    aft.box([0, 5.46, 2.8], [3.4, 0.14, 3.5], { tint: DARK, scale: 0.4 });
    aft.tube([0, 3.7, 5.4], [0, 5.6, 5.8], 0.55, DARK, 16, 0.48);
    aft.tube([0, 5.4, 3.6], [0, 9.6, 3.9], 0.11, STEEL, 10, 0.06);
    aft.tube([-1.3, 7.6, 3.75], [1.3, 7.6, 3.75], 0.05, STEEL, 8);
    aft.box([0, 6.6, 3.55], [1.5, 0.22, 0.3], { tint: DARK });
    for (const s of [-1, 1]) aft.tube([s * 1.3, 7.6, 3.75], [s * 1.6, 1.8, 7.6], 0.02, DARK, 5);
    // Våpenkassene på dekket framme, og sokkelen til rakettstativet.
    for (const [x, z, t] of [[-0.9, -3.0, 0.1], [0.75, -2.6, -0.2], [-0.8, -2.2, 0.05]]) fore.box([x, 2.2, z], [1.3, 0.55, 0.6], { tint: OLIVE, turn: new THREE.Matrix4().makeRotationY(t), scale: 0.6 });
    fore.tube([0, 1.8, -5], [0, 3.3, -5], 0.42, DARK, 16, 0.32);
    fore.tube([0, 1.9, -8.1], [0, 3, -8.1], 0.95, DARK, 20);
    aft.tube([0, 1.6, 8], [0, 2.1, 8], 0.95, DARK, 20);
    // Stativet: seks rør av samme slag som bazookaen.
    for (let i = 0; i < 6; i++) { const [x, y] = [(i % 3 - 1) * 0.42, i > 2 ? 0.42 : 0]; gear.tube([x, y, 1.1], [x, y, -1.3], 0.18, OLIVE, 14); gear.tube([x, y, -1.28], [x, y, -1.36], 0.21, DARK, 14); }
    gear.box([0, 0.2, 0.1], [1.5, 0.16, 0.7], { tint: DARK });
    this.fore = new THREE.Group();
    this.aft = new THREE.Group();
    for (const [part, pile] of [[this.fore, fore], [this.aft, aft]]) { part.add(pile.mesh(mats.iron)); part.rotation.order = 'YXZ'; this.root.add(part); }
    this.rack = new THREE.Group();
    this.rack.position.set(0, 3.45, -5);
    this.rack.add(gear.mesh(mats.iron));
    this.fore.add(this.rack);
    this.fore.add(badges([[[2.47, 1.05, -2.6], 1.9, Math.PI / 2], [[-2.47, 1.05, -2.6], 1.9, -Math.PI / 2]]));
    this.aft.add(badges([[[1.78, 2.75, 4.2], 1.7, Math.PI / 2], [[-1.78, 2.75, 4.2], 1.7, -Math.PI / 2]]));
    // Vinduene og lyktene.
    this.lit = look.prop(LAMP, { glow: 1.3 });
    const panes = [];
    for (let i = 0; i < 3; i++) panes.push(new THREE.PlaneGeometry(0.72, 0.6).translate((i - 1) * 0.88, 4.75, 0).rotateY(Math.PI).translate(0, 0, 1.43));
    for (const s of [-1, 1]) for (let i = 0; i < 2; i++) panes.push(new THREE.PlaneGeometry(0.8, 0.6).rotateY((s * Math.PI) / 2).translate(s * 1.47, 4.75, 2.3 + i * 1.15));
    panes.push(new THREE.SphereGeometry(0.16, 10, 8).translate(0, 9.6, 3.9), new THREE.SphereGeometry(0.14, 10, 8).translate(0, 5.75, 1.3));
    this.panes = new THREE.Mesh(look.join(panes), this.lit);
    this.aft.add(this.panes);
    this.halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      uniforms: { ...air, uMuch: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `varying vec2 vAt; varying float vFar; void main() { vAt = position.xy * 2.0; vec4 p = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); vFar = length(p.xyz); p.xy += position.xy * 13.0; p.z += 1.5; gl_Position = projectionMatrix * p; }`,
      fragmentShader: `uniform float uMuch, uDim; varying vec2 vAt; varying float vFar; void main() { float k = max(1.0 - length(vAt), 0.0); gl_FragColor = vec4(vec3(1.0, 0.74, 0.42) * (0.16 * k * k + 0.5 * pow(k, 12.0)) * uMuch * uDim * exp(-vFar * 0.006), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.halo.position.set(0, 5.4, 0.9);
    this.aft.add(this.halo);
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
    for (const o of this.ride.course) { const { position: p } = o.mesh; if (p.z > z - 18 && p.z < z + START - 12 && Math.abs(p.x - x) < 44) p.x = x + (p.x < x ? -50 : 50); } // og ingen der de andre skipene ligger
  }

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
    this.root.visible = ride.z - z < 175 && this.time < SUNK;
    if (this.time < 0 && ride.z - z < START) this.time = 0;
    if (this.time >= 0) this.time += delta;
    const t = this.time;
    this.navy.update(delta, t, SLAM, ride.z - z < 175);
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
    this.lamp.level = power;
    this.halo.getWorldPosition(a).toArray(this.lamp.at);
    this.halo.visible = power > 0.01;
    if (t < 0) return;

    if (t < SLAM) {
      // Stativet følger blekkspruten.
      this.fore.worldToLocal(b.copy(ride.kraken.head)).sub(this.rack.position).normalize();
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
      ride.gun.blasts.burst(c.set(x + 2, 3, z), 4.2, false); // rakettene om bord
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
    const mesh = new THREE.Mesh(ride.gun.rocket, ride.world.mats.iron);
    mesh.scale.setScalar(2.2);
    this.rack.localToWorld(mesh.position.set((this.fired - 1) * 0.42, 0.2, -1.5));
    // To treffer armene, og den siste hodet.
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
      if (far > 1.5 && r.age < 2) continue;
      r.mesh.removeFromParent();
      this.shots.splice(this.shots.indexOf(r), 1);
      ride.gun.blasts.burst(position, 4.6, true);
      ride.sound.from('eksplosjon', position.toArray(), { level: 2.8, rate: 0.85, reach: 40 });
      ride.sound.from('blekkbrol', position.toArray(), { level: 2.2, rate: 1.15, reach: 40 });
      if (this.time < LIFT) { ride.hurt = 0.6; ride.roar = 0.9; } // det gjør vondt, så du ser at våpenet virker
    }
  }

  dispose() { this.reset(); this.navy.dispose(); this.root.removeFromParent(); }
}
