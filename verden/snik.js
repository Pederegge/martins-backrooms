// Snikingen på øya: vakter som går patrulje, lyskastere som sveiper, piggtråd og øyet som viser hvor nær du er å bli oppdaget.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { GUARD, Guard } from './vakter.js';

export const RUSH = 3.6;        // så fort løper vaktene når alarmen går
const SIGHT = 12;               // så langt ser en vakt
const WIDE = 0.62;              // og så bredt, i radianer til hver side
const FEEL = 2.1;               // nærmere enn dette merker den deg uansett
const WALK = 1.05;
const [YELLOW, RED] = [new THREE.Color(1, 0.72, 0.25), new THREE.Color(1, 0.07, 0.03)];

const smooth = THREE.MathUtils.smoothstep;
const clamp = THREE.MathUtils.clamp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));

// Er det fri sikt fra øyet til hodet ditt? Steiner og kasser er i veien når de er høyere enn linjen mellom dere.
export function clear(bane, from, to) {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const long = dx * dx + dz * dz || 1e-6;
  for (const t of bane.trunks) {
    if (t.r < 0.5) continue; // en palme er for smal
    const k = ((t.x - from.x) * dx + (t.z - from.z) * dz) / long;
    if (k <= 0.02 || k >= 1) continue;
    if (Math.hypot(from.x + dx * k - t.x, from.z + dz * k - t.z) < t.r * 0.95 && from.y + (to.y - from.y) * k < t.top) return false;
  }
  return true;
}

// Et lys på bakken som følger bakkene. Hel sirkel for lyskasterne, og en vifte for det vakten ser.
const [RINGS, SIDES] = [5, 18];
export class Glow {
  // low er det laveste lyset legger seg, så det ikke havner under vannet.
  constructor(group, ground, strength, { low = -0.2, lift = 0.07 } = {}) {
    Object.assign(this, { ground, low, lift });
    const g = new THREE.BufferGeometry();
    const n = (RINGS + 1) * (SIDES + 1);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
    const place = [];
    const index = [];
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= SIDES; i++) {
      place.push(j / RINGS, (i / SIDES) * 2 - 1);
      if (j < RINGS && i < SIDES) { const a = j * (SIDES + 1) + i; index.push(a, a + 1, a + SIDES + 1, a + 1, a + SIDES + 2, a + SIDES + 1); }
    }
    g.setAttribute('place', new THREE.Float32BufferAttribute(place, 2));
    g.setIndex(index);
    this.uniforms = { uTint: { value: YELLOW.clone() }, uMuch: { value: strength }, uFan: { value: 0 }, uDim: air.uDim };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
      vertexShader: 'attribute vec2 place; varying vec2 vAt; void main() { vAt = place; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform vec3 uTint; uniform float uMuch, uFan, uDim; varying vec2 vAt;
        void main() {
          float round = (1.0 - smoothstep(0.75, 1.0, vAt.x)) * 0.8 + 0.5 * smoothstep(0.8, 0.9, vAt.x) * smoothstep(1.0, 0.95, vAt.x);
          float fan = (1.0 - vAt.x * vAt.x) * (0.55 + 0.45 * smoothstep(0.8, 1.0, abs(vAt.y))) * smoothstep(0.0, 0.1, vAt.x);
          gl_FragColor = vec4(uTint * mix(round, fan, uFan) * uMuch * uDim, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 3;
    group.add(this.mesh);
  }

  lay(x, z, radius, heading = 0, half = Math.PI) {
    const { position } = this.mesh.geometry.attributes;
    let k = 0;
    for (let j = 0; j <= RINGS; j++) for (let i = 0; i <= SIDES; i++) {
      const r = (j / RINGS) * radius;
      const a = heading + ((i / SIDES) * 2 - 1) * half;
      const [px, pz] = [x + Math.sin(a) * r, z + Math.cos(a) * r];
      position.setXYZ(k++, px, Math.max(this.ground(px, pz), this.low) + this.lift, pz);
    }
    position.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// En vakt som går mellom faste steder. Den undersøker lyder, og løper rett på deg når alarmen går.
export class Watch extends Guard {
  constructor(file, game, bane, group, route, { ground, hidden, pass }) {
    super(file, game, bane, group, { x: route[0][0], y: ground(...route[0]), z: route[0][1] }, { round: 0 });
    Object.assign(this, { route, hidden, pass });
    this.fan = new Glow(group, ground, 0.17);
    this.fan.uniforms.uFan.value = 1;
    this.next = 1;
  }

  reset() {
    super.reset();
    this.next = 1;
    this.strength = 0;
    this.lure = null;
    if (this.route?.[1]) this.heading = Math.atan2(this.route[1][0] - this.x, this.route[1][1] - this.z);
  }

  // Hvor tydelig ser den deg, fra 0 til 1?
  looks(head) {
    const far = flat(this, head);
    if (far > SIGHT || !this.up) return 0;
    if (Math.abs(wrap(Math.atan2(head.x - this.x, head.z - this.z) - this.heading)) > WIDE && far > FEEL) return 0;
    if (this.hidden(head) && far > FEEL) return 0;
    if (!clear(this.bane, { x: this.x, y: this.y + 1.65, z: this.z }, head)) return 0;
    return 0.3 + 0.7 * (1 - smooth(far, 3, SIGHT));
  }

  // Den hører noe, og går dit for å se.
  hear(at) {
    if (!this.up || ['alarm', 'stikk'].includes(this.state)) return;
    if (this.state !== 'hører') this.voice.once('knurr', 0.6, undefined, 1.5);
    this.state = 'hører';
    this.time = 0;
    this.lure = { x: at.x + (this.x - at.x) * 0.08, z: at.z + (this.z - at.z) * 0.08 };
    this.figure.play('Stå', { fade: 0.2 });
  }

  rush() {
    if (!this.up || this.state === 'alarm') return;
    this.state = 'alarm';
    this.time = 0;
    this.figure.play('Jakt', { fade: 0.2, speed: 1.35 });
  }

  walk(delta, to, speed) { return this.go(delta, this.pass(this, to), speed); }

  update(delta, head, { alarm = false } = {}) {
    if (this.state === 'borte') { this.fan.mesh.visible = false; return null; }
    this.time += delta;
    let what = null;
    if (this.state === 'nede') {
      this.limp?.update(delta);
      this.root.visible = this.time < GUARD.gone;
      if (this.time > GUARD.gone) this.state = 'borte';
    } else if (alarm && !['alarm', 'stikk'].includes(this.state)) this.rush();
    else if (this.state === 'vakt') {
      this.wait -= delta;
      if (this.wait < 0) {
        const to = { x: this.route[this.next][0], z: this.route[this.next][1] };
        if (!this.going) { this.going = true; this.figure.play('Gå', { speed: 1.15 }); }
        if (!this.walk(delta, to, WALK) || flat(this, to) < 0.25) { this.next = (this.next + 1) % this.route.length; this.wait = 1.8; this.going = false; this.figure.play('Stå'); }
      } else {
        // Den ser seg rolig rundt før den går videre.
        const to = this.route[this.next];
        const want = Math.atan2(to[0] - this.x, to[1] - this.z);
        if (this.wait < 1.1) this.heading += wrap(want - this.heading) * Math.min(1, delta * 2.6);
      }
    } else if (this.state === 'hører') {
      const want = Math.atan2(this.lure.x - this.x, this.lure.z - this.z);
      if (this.time < 0.8) this.heading += wrap(want - this.heading) * Math.min(1, delta * 5);
      else if (this.time < 14 && flat(this, this.lure) > 1.1 && !this.there) {
        if (!this.going) { this.going = true; this.figure.play('Gå', { speed: 1.4 }); }
        if (!this.walk(delta, this.lure, WALK * 1.4)) this.there = this.time;
      } else {
        if (!this.there) { this.there = this.time; this.figure.play('Stå'); }
        this.heading += Math.sin((this.time - this.there) * 1.6) * delta * 0.9;
        if (this.time - this.there > 4) { this.state = 'vakt'; this.there = 0; this.going = false; this.wait = 0.4; }
      }
    } else if (this.state === 'alarm') {
      this.walk(delta, head, RUSH);
      if (flat(this, head) < GUARD.stabs && Math.abs(head.y - 0.7 - this.y) < 1.6) { this.state = 'stikk'; this.time = 0; this.stuck = false; this.figure.play('Angrep', { once: true, fade: 0.08 }); this.voice.once('sving', 0.9); }
    } else if (this.state === 'stikk') {
      if (!this.stuck && this.time > GUARD.spear[0]) {
        this.stuck = true;
        if (flat(this, head) < GUARD.spear[1] + 0.3 && Math.abs(head.y - 0.7 - this.y) < 1.7) what = 'tatt';
      }
      if (this.time > 1) this.rush();
    }
    if (this.state !== 'hører') this.there = 0;
    this.strength = ['vakt', 'hører'].includes(this.state) ? this.looks(head) : 0;
    const mad = ['alarm', 'stikk'].includes(this.state);
    const { uRed, uMuch } = this.sign.material.uniforms;
    uRed.value = mad || this.strength ? 1 : 0;
    uMuch.value += ((mad || this.strength || this.state === 'hører' ? 1 : 0) - uMuch.value) * Math.min(1, delta * 10);
    this.fan.mesh.visible = this.up;
    this.fan.uniforms.uTint.value.lerp(mad || this.strength ? RED : YELLOW, Math.min(1, delta * 8));
    if (this.up) this.fan.lay(this.x, this.z, SIGHT, this.heading, WIDE);
    this.place(delta);
    return what;
  }

  dispose() { this.fan.dispose(); super.dispose(); }
}

// En kjegle av lys fra ett punkt til et annet.
export class Beam {
  constructor(group, strength) {
    this.uniforms = { uTint: { value: new THREE.Color(1, 0.92, 0.7) }, uMuch: { value: strength }, uDim: air.uDim };
    this.mesh = new THREE.Mesh(new THREE.CylinderGeometry(1, 0.07, 1, 40, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vY; varying vec3 vN, vV; void main() { vY = uv.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform vec3 uTint; uniform float uMuch, uDim; varying float vY; varying vec3 vN, vV;
        void main() { float e = abs(dot(normalize(vN), normalize(vV)));
          gl_FragColor = vec4(uTint * uMuch * uDim * e * e * mix(1.6, 0.35, vY) * smoothstep(1.0, 0.82, vY) * smoothstep(0.5, 3.0, length(vV)), 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
    group.add(this.mesh);
  }

  aim(from, to, radius) {
    const way = to.clone().sub(from);
    const long = way.length();
    this.mesh.position.copy(from);
    this.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize());
    this.mesh.scale.set(radius, long, radius);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}

// En lyskaster på et tårn. Lyset går rolig fra sted til sted og venter litt på hvert.
export class Lamp {
  constructor(group, ground, { at, high = 5.6, path, radius = 2.7, speed = 2.6 }) {
    Object.assign(this, { path, radius, speed, next: 1, wait: 1 });
    this.top = new THREE.Vector3(at[0], ground(...at) + high, at[1]);
    this.spot = new THREE.Vector3(path[0][0], 0, path[0][1]);
    this.pool = new Glow(group, ground, 0.28);
    this.ground = ground;
    this.beam = new Beam(group, 0.11);
    this.head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xfff2cc, fog: false }));
    this.head.position.copy(this.top);
    group.add(this.head);
  }

  reset() { this.next = 1; this.wait = 1; this.spot.set(this.path[0][0], 0, this.path[0][1]); }

  // Svarer med hvor tydelig du står i lyset.
  update(delta, head, { bane, hidden, alarm = false, off = false }) {
    const { spot } = this;
    const [x, z] = alarm ? [head.x, head.z] : this.path[this.next];
    const far = Math.hypot(x - spot.x, z - spot.z);
    if (this.wait > 0 && !alarm) this.wait -= delta;
    else if (far > 0.1) { const s = Math.min(1, (this.speed * (alarm ? 5 : 1) * Math.min(1, 0.25 + far * 0.6) * delta) / far); spot.x += (x - spot.x) * s; spot.z += (z - spot.z) * s; } else if (!alarm) { this.next = (this.next + 1) % this.path.length; this.wait = 1.3; }
    spot.y = Math.max(0, this.ground(spot.x, spot.z));
    this.beam.mesh.visible = this.pool.mesh.visible = this.head.visible = !off;
    if (off) return 0;
    this.pool.lay(spot.x, spot.z, this.radius);
    this.beam.aim(this.top, spot, this.radius * 0.8);
    const inside = Math.hypot(head.x - spot.x, head.z - spot.z) < this.radius * 0.92;
    const lit = inside && !hidden(head) && clear(bane, this.top, head);
    const tint = alarm || lit ? RED : null;
    this.pool.uniforms.uTint.value.lerp(tint ?? new THREE.Color(1, 0.9, 0.62), Math.min(1, delta * 8));
    this.beam.uniforms.uTint.value.lerp(tint ?? new THREE.Color(1, 0.92, 0.7), Math.min(1, delta * 8));
    return lit ? 0.85 : 0;
  }

  dispose() { this.pool.dispose(); this.beam.dispose(); this.head.geometry.dispose(); this.head.material.dispose(); this.head.removeFromParent(); }
}

// Øyet foran deg. Det åpner seg mens du blir sett, fylles opp, og blir rødt når du er oppdaget.
export class Eye {
  constructor(game) {
    this.game = game;
    this.uniforms = { uFull: { value: 0 }, uOpen: { value: 0 }, uRed: { value: 0 }, uTime: air.uTime };
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = (uv * 2.0 - 1.0) * vec2(1.7, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uFull, uOpen, uRed; varying vec2 vAt;
        void main() {
          // To buer møtes i hver ende. Mellom dem er øyet, og det fylles nedenfra.
          float lid = 0.78 * uOpen * (1.0 - vAt.x * vAt.x / 2.2);
          float inside = lid - abs(vAt.y);
          float soft = fwidth(vAt.y) * 1.5;
          vec3 tone = mix(mix(vec3(1.0, 0.95, 0.7), vec3(1.0, 0.6, 0.08), smoothstep(0.2, 0.7, uFull)), vec3(1.0, 0.06, 0.03), max(uRed, smoothstep(0.7, 1.0, uFull)));
          float line = smoothstep(0.1 + soft, 0.1, abs(inside)) * step(abs(vAt.x), 1.5);
          float r = length(vAt);
          float ball = smoothstep(0.43 + soft, 0.43, r) * smoothstep(0.0, soft, inside);
          float slit = smoothstep(0.1, 0.1 - soft, abs(vAt.x) + 0.16 * abs(vAt.y));
          float full = smoothstep(soft, -soft, vAt.y - mix(-0.45, 0.45, uFull));
          float a = max(line, ball * (0.25 + 0.75 * full) * (1.0 - slit));
          float back = 0.42 * smoothstep(-0.12, 0.1, inside);
          gl_FragColor = vec4(tone * a / max(max(a, back), 0.001), max(a, back) * smoothstep(0.02, 0.15, uOpen));
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.renderOrder = 930;
    this.mesh.frustumCulled = false;
    game.scene.add(this.mesh);
  }

  update(delta, level, alarm) {
    const { uFull, uOpen, uRed } = this.uniforms;
    uFull.value = level;
    uRed.value = alarm ? 1 : 0;
    uOpen.value += ((alarm ? 1 : clamp(level * 2.4, 0, 1)) - uOpen.value) * Math.min(1, delta * 9);
    this.mesh.visible = uOpen.value > 0.03;
    const { camera } = this.game;
    camera.updateWorldMatrix(true, false);
    this.mesh.position.set(0, 0.3, -1.25).applyMatrix4(camera.matrixWorld);
    camera.getWorldQuaternion(this.mesh.quaternion);
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
