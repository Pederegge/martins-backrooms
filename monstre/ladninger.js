// De tre spesielle ladningene til pistolen: ild, strøm og syre. Fiendene slipper dem av og til, og de brukes før det vanlige plasmaet.
// Ild brenner videre. Strøm hopper til dem som står ved siden av. Syre blir liggende i en dam, spiser panser og gjør dem trege.
// Her er det de gjør og det man ser. Pistolen selv er i blaster.js, og det som ligger på bakken, i ammo.js.
import * as THREE from 'three';

export const LOADS = {
  ild: { name: 'FIRE', colour: [1, 0.34, 0.04], css: '#ff7a24', pitch: 0.82 },
  strom: { name: 'SHOCK', colour: [0.72, 0.42, 1], css: '#c08cff', pitch: 1.3 },
  syre: { name: 'ACID', colour: [0.38, 1, 0.08], css: '#8dff3a', pitch: 0.7 },
};
export const GIVES = 3;    // så mange skudd er det i en patron
export const HOLDS = 6;    // og så mange av hvert slag kan du bære
const BURNS = 3;           // sekunder det brenner
const TICK = 0.5;          // så ofte biter ilden og syren
const HEAT = 0.32;         // og så hardt, der et vanlig skudd er 0.8
const BITE = 0.24;
const LEAPS = 4.5;         // så langt hopper strømmen
const NUMB = 0.9;          // sekunder den lammer
const LIES = 5;            // sekunder dammen ligger
const POOL = 1.15;         // og hvor stor den er, i meter

const NOISE = 'float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float soft(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }';
const v = new THREE.Vector3();

const make = (geometry, uniforms, vertexShader, fragmentShader, more = {}) => {
  const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: Math.random() * 9 }, uOn: { value: 0 }, ...uniforms }, vertexShader,
    fragmentShader: `uniform float uTime, uOn; varying vec2 vAt; ${NOISE} ${fragmentShader}`, transparent: true, depthWrite: false, ...more,
  }));
  mesh.visible = false;
  mesh.frustumCulled = false;
  return mesh;
};

// Flammene rundt den som brenner. Flaten snur seg mot øynene.
const flames = () => make(new THREE.PlaneGeometry(2, 1, 1, 1).translate(0, 0.5, 0), {},
  `varying vec2 vAt; uniform float uTime;
  void main() {
    vAt = position.xy;
    vec3 root = modelMatrix[3].xyz, way = cameraPosition - root;
    vec3 aside = normalize(vec3(way.z, 0.0, -way.x) + 1e-5);
    float wide = length(modelMatrix[0].xyz), high = length(modelMatrix[1].xyz);
    gl_Position = projectionMatrix * viewMatrix * vec4(root + aside * position.x * wide + vec3(0.0, position.y * high, 0.0) + normalize(way) * 0.25 * wide, 1.0);
  }`,
  `void main() {
    float y = vAt.y, sway = (soft(vec2(y * 3.0, uTime * 1.4)) - 0.5) * 0.5 * y;
    float n = 0.6 * soft(vec2((vAt.x + sway) * 4.0, y * 3.2 - uTime * 3.4)) + 0.4 * soft(vec2((vAt.x - sway) * 9.0, y * 7.0 - uTime * 5.6));
    float body = 1.0 - abs(vAt.x + sway) * (1.15 + 1.1 * y) - 1.05 * y;
    float f = smoothstep(0.0, 0.55, body + (n - 0.5) * 1.15) * smoothstep(0.0, 0.10, y);
    vec3 c = mix(vec3(0.75, 0.07, 0.0), vec3(1.0, 0.45, 0.04), smoothstep(0.15, 0.6, f)) + vec3(0.4, 0.42, 0.22) * smoothstep(0.65, 1.0, f);
    gl_FragColor = vec4(c * f * 0.85 * uOn * smoothstep(1.0, 0.8, abs(vAt.x)) * smoothstep(1.0, 0.85, y), 1.0);
    #include <colorspace_fragment>
  }`, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// Strømmen som hopper fra den ene til den andre.
const arc = () => make(new THREE.PlaneGeometry(1, 2, 24, 1), { uFrom: { value: new THREE.Vector3() }, uEnd: { value: new THREE.Vector3() } },
  `uniform vec3 uFrom, uEnd; varying vec2 vAt;
  void main() {
    vAt = vec2(position.x + 0.5, position.y);
    vec3 along = uEnd - uFrom, p = uFrom + along * vAt.x + vec3(0.0, 0.35 * sin(3.14159 * vAt.x), 0.0);
    gl_Position = projectionMatrix * viewMatrix * vec4(p + normalize(cross(along, cameraPosition - p) + 1e-5) * vAt.y * 0.28, 1.0);
  }`,
  `void main() {
    float s = floor(uTime * 14.0), hold = min(1.0, 8.0 * vAt.x * (1.0 - vAt.x)), light = 0.0;
    for (int i = 0; i < 2; i++) {
      float k = float(i) * 17.0 + s;
      float path = ((soft(vec2(vAt.x * 6.0, k)) - 0.5) * 1.1 + (soft(vec2(vAt.x * 19.0, k + 5.0)) - 0.5) * 0.5) * hold;
      light += 0.045 / (abs(vAt.y - path) + 0.03) - 0.06;
    }
    light = max(0.0, light) * smoothstep(1.0, 0.7, abs(vAt.y));
    gl_FragColor = vec4((vec3(0.45, 0.22, 1.0) * light + vec3(0.8, 0.75, 1.0) * smoothstep(0.8, 1.8, light)) * uOn, 1.0);
    #include <colorspace_fragment>
  }`, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

// Dammen av syre. Den bobler, og kanten eter seg utover.
const pool = () => make(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), {},
  'varying vec2 vAt; void main() { vAt = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  `void main() {
    float r = length(vAt), w = atan(vAt.y, vAt.x);
    float edge = 0.66 + 0.16 * soft(vec2(w * 2.0 + 9.0, uTime * 0.3)) + 0.10 * soft(vec2(w * 5.0 + 20.0, 3.0)) * step(-3.1, w);
    float on = smoothstep(edge, edge - 0.07, r);
    vec2 cell = floor(vAt * 6.0), q = fract(vAt * 6.0) - 0.5;
    float age = fract(uTime * (0.5 + 0.6 * hash(cell)) + hash(cell + 3.0));
    float b = length(q - 0.4 * (vec2(hash(cell + 1.0), hash(cell + 2.0)) - 0.5)), size = 0.30 * age;
    float bubble = smoothstep(0.05, 0.0, abs(b - size)) * (1.0 - age);
    float n = soft(vAt * 5.0 + uTime * 0.4);
    vec3 c = mix(vec3(0.05, 0.20, 0.0), vec3(0.32, 0.85, 0.03), n) + vec3(0.6, 1.0, 0.3) * (bubble + 0.7 * smoothstep(0.09, 0.0, abs(r - edge + 0.06)));
    float glow = exp(-3.0 * max(0.0, r - edge)) * smoothstep(1.0, 0.8, r) * 0.25;
    gl_FragColor = vec4((c * on + vec3(0.2, 0.7, 0.02) * glow * (1.0 - on)) * uOn, 0.88 * on * uOn);
    #include <colorspace_fragment>
  }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

export class Charges {
  constructor(game) {
    this.game = game;
    this.fires = Array.from({ length: 3 }, () => ({ mesh: flames(), who: null, left: 0, next: 0 }));
    this.arcs = Array.from({ length: 4 }, () => ({ mesh: arc(), left: 0 }));
    this.pools = Array.from({ length: 2 }, () => ({ mesh: pool(), left: 0, next: 0, at: new THREE.Vector3(), wide: POOL }));
    this.turn = 0;
    this.all = [...this.fires, ...this.arcs, ...this.pools];
    game.scene.add(...this.all.map((o) => o.mesh));
  }

  clear() { for (const o of this.all) { o.left = 0; o.who = null; o.mesh.visible = false; } }

  here(m) { return m.root.visible && m.sunk < 0.6 && m.away <= 0; }

  // Biter litt uten å dytte. Det kommer bakfra, så skjoldet dens hjelper ikke.
  bite(m, force) {
    const { game } = this;
    const { x, z, turn } = m.hunter;
    if (this.here(m) && m.health > 0 && m.strike(x - Math.sin(turn), z - Math.cos(turn), game.boltPower(m), force, 0)) game.fell(m, null);
  }

  // Kulen traff noen (m), eller en vegg eller gulvet når m mangler. heavy er hvor stort skuddet var.
  hit(load, at, m = null, heavy = 0) {
    const { game } = this;
    const voice = game.hitVoice(at);
    if (load === 'ild') {
      voice?.once('damp', 0.5, undefined, 0.7);
      const near = heavy ? game.monsters.filter((o) => this.here(o) && Math.hypot(o.hunter.x - at.x, o.hunter.z - at.z) < 2.2) : m ? [m] : [];
      for (const o of near.slice(0, 3)) {
        const fire = this.fires.find((f) => f.who === o && f.left > 0) ?? this.fires.reduce((p, q) => (q.left < p.left ? q : p));
        Object.assign(fire, { who: o, left: BURNS + (heavy ? 1.5 : 0), next: TICK });
      }
    } else if (load === 'strom') {
      voice?.once('elyn', 0.35, undefined, 1.7);
      if (m) m.hunter.stun = Math.max(m.hunter.stun, m.kind.health < 10 ? NUMB : 0.2);
      let from = at.clone();
      const been = new Set([m]);
      for (let i = 0; i < (heavy ? 4 : 2); i++) {
        const far = (o) => Math.hypot(o.hunter.x - from.x, o.hunter.z - from.z);
        const next = game.monsters.filter((o) => this.here(o) && !been.has(o) && far(o) < LEAPS).sort((p, q) => far(p) - far(q))[0];
        if (!next) break;
        been.add(next);
        const to = new THREE.Vector3(next.hunter.x, next.root.position.y + 0.9 * next.kind.size, next.hunter.z);
        this.leap(from, to);
        game.spark(to, 14);
        next.voice.once('sjokk', 0.4);
        next.hunter.stun = Math.max(next.hunter.stun, next.kind.health < 10 ? NUMB : 0.2);
        this.bite(next, 0.6);
        from = to;
      }
    } else if (load === 'syre') {
      voice?.once('spytt', 0.6, undefined, 0.8);
      if (m?.armour > 0 || m?.shield > 0) { const { x, z } = game.head; m.strike(x, z, 0, 3, 0); } // det eter seg gjennom panser og skjold
      const spill = this.pools[this.turn++ % this.pools.length];
      Object.assign(spill, { left: LIES + (heavy ? 2 : 0), next: TICK, wide: POOL * (heavy ? 1.6 : 1) });
      spill.at.set(m?.hunter.x ?? at.x, 0, m?.hunter.z ?? at.z);
      spill.at.y = game.bane.groundAt?.(spill.at.x, spill.at.z) ?? 0;
    }
  }

  leap(from, to) {
    const o = this.arcs.find((k) => k.left <= 0);
    if (!o) return;
    o.left = 0.4;
    o.mesh.material.uniforms.uFrom.value.copy(from);
    o.mesh.material.uniforms.uEnd.value.copy(to);
  }

  update(delta) {
    const { game } = this;
    for (const o of this.all) {
      if (o.left <= 0) { o.mesh.visible = false; continue; }
      o.left -= delta;
      o.mesh.material.uniforms.uTime.value += delta;
    }
    for (const o of this.fires) {
      if (o.left <= 0) continue;
      const { who: m } = o;
      if (!this.here(m)) { o.left = 0; o.mesh.visible = false; continue; }
      const s = m.kind.size;
      o.mesh.visible = true;
      o.mesh.position.copy(m.root.position);
      o.mesh.scale.set(0.62 * s, 2.1 * s, 1);
      o.mesh.material.uniforms.uOn.value = Math.min(1, o.left * 2);
      if ((o.next -= delta) > 0) continue;
      o.next = TICK;
      game.embers.burst(4, m.root.position.y, (d) => { d.at.copy(m.root.position).add(v.set((Math.random() - 0.5) * 0.6 * s, (0.5 + Math.random()) * s, (Math.random() - 0.5) * 0.6 * s)); d.speed.set(Math.random() - 0.5, 1.6 + Math.random(), Math.random() - 0.5); });
      this.bite(m, HEAT);
    }
    for (const o of this.arcs) if (o.left > 0) { o.mesh.visible = true; o.mesh.material.uniforms.uOn.value = Math.min(1, o.left * 5); }
    for (const o of this.pools) {
      if (o.left <= 0) continue;
      o.mesh.visible = true;
      o.mesh.position.copy(o.at).setY(o.at.y + 0.03);
      o.mesh.scale.setScalar(Math.min(o.wide, o.mesh.scale.x + (o.wide - o.mesh.scale.x) * Math.min(1, delta * 9)));
      o.mesh.material.uniforms.uOn.value = Math.min(1, o.left);
      if ((o.next -= delta) > 0) continue;
      o.next = TICK;
      for (const m of game.monsters) {
        if (!this.here(m) || Math.hypot(m.hunter.x - o.at.x, m.hunter.z - o.at.z) > o.wide * 0.8 + 0.3 * m.kind.size) continue;
        if (m.kind.health < 10) m.stall = Math.max(m.stall ?? 0, 0.2);
        this.bite(m, BITE);
      }
    }
  }
}
