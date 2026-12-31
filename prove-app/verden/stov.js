// Støv, pollen og gnister som svever i lufta rundt deg. De følger ikke hodet, så du kjenner at du flytter deg forbi dem.
import * as THREE from 'three';
import { GRASS, HOUSE, SAND, SHIP } from './bane.js';

const WIDE = 7;   // rommet de svever i, i meter. Går du ut av det på én side, kommer de inn igjen på den andre
const [MANY, FLIES] = [110, 26];

// tint er fargen, size meter, drift hvor de er på vei, og glow hvor mye de blinker.
const KINDS = {
  stov: { tint: [0.5, 0.45, 0.33], size: 0.0055, drift: [0.03, -0.025, 0.02], glow: 0 },
  skip: { tint: [0.24, 0.42, 0.42], size: 0.005, drift: [0.02, 0.015, 0.05], glow: 0 },
  sand: { tint: [0.62, 0.4, 0.2], size: 0.0065, drift: [0.22, -0.03, 0.1], glow: 0 },
  pollen: { tint: [0.6, 0.6, 0.36], size: 0.0075, drift: [0.12, 0.02, 0.07], glow: 0 },
};

function cloud(count, kind, flies = false) {
  const g = new THREE.BufferGeometry();
  const at = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) { at.set([Math.random(), Math.random(), Math.random()], i * 3); seed[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const uniforms = { uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uMuch: { value: 0 }, uFloor: { value: 0 } };
  const { tint, size, drift } = kind;
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      attribute float seed; uniform vec3 uAt; uniform float uTime, uMuch, uFloor; varying float vOn; varying vec3 vTint;
      void main() {
        const float wide = ${(flies ? 16 : WIDE).toFixed(1)}, tall = ${(flies ? 1.8 : 3.2).toFixed(1)};
        vec3 p = position * vec3(wide, tall, wide) + vec3(${drift.map((d) => d.toFixed(3)).join(', ')}) * uTime * (0.5 + seed);
        p += ${flies ? '0.7' : '0.12'} * vec3(sin(uTime * (0.4 + seed) + seed * 40.0), 0.6 * sin(uTime * (0.7 + 0.5 * seed) + seed * 90.0), cos(uTime * (0.35 + 0.4 * seed) + seed * 70.0));
        p.xz = uAt.xz + mod(p.xz - uAt.xz, wide) - 0.5 * wide;
        p.y = uFloor + mod(p.y, tall);
        vec4 v = viewMatrix * vec4(p, 1.0);
        float away = -v.z;
        float edge = smoothstep(0.5 * wide, 0.32 * wide, length(p.xz - uAt.xz));
        float px = projectionMatrix[1][1] * ${(flies ? 0.03 : size).toFixed(4)} * 900.0 / max(away, 0.1);
        gl_PointSize = clamp(px, 1.5, ${flies ? '18.0' : '9.0'});
        // De små blir svakere i stedet for å flimre.
        vOn = uMuch * edge * smoothstep(0.25, 0.9, away) * min(1.0, px / 1.5) * (0.35 + 0.65 * seed)${flies ? ' * pow(max(0.0, sin(uTime * (0.6 + 0.5 * seed) + seed * 50.0)), 3.0) * 2.2' : ''};
        vTint = vec3(${tint.map((t) => t.toFixed(3)).join(', ')});
        gl_Position = vOn > 0.002 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: 'varying float vOn; varying vec3 vTint; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTint * vOn * smoothstep(1.0, 0.1, r), 1.0); }',
  }));
  m.frustumCulled = false;
  m.renderOrder = 6;
  return m;
}

export class Motes {
  constructor(bane, group) {
    this.bane = bane;
    this.clouds = {};
    const floors = new Set(bane.floor);
    const add = (name, ...how) => { this.clouds[name] = cloud(...how); group.add(this.clouds[name]); };
    if (bane.sea || !bane.key || ['ruinbyen', 'oya'].includes(bane.key)) return; // de har aske, bobler og sin egen luft
    if (floors.has(GRASS)) {
      add('pollen', MANY, KINDS.pollen);
      add('fluer', FLIES, { tint: [0.55, 0.62, 0.12], size: 0.03, drift: [0, 0, 0] }, true); // ildfluer om natta
    }
    if (floors.has(SAND)) add('sand', MANY, KINDS.sand);
    if ([...floors].some((f) => f && ![GRASS, SAND, SHIP].includes(f))) add('stov', MANY, KINDS.stov);
    if (floors.has(SHIP)) add('skip', MANY, KINDS.skip);
  }

  update(delta, head, night, on = true) {
    const floor = this.bane.floorAt(Math.floor(head.x / 2), Math.floor(head.z / 2));
    const inside = floor !== GRASS;
    const wanted = {
      pollen: inside ? 0 : 0.25 + 0.75 * (1 - night), fluer: inside ? 0 : night, sand: floor === SAND ? 1 : 0,
      skip: floor === SHIP ? 1 : 0, stov: floor && ![GRASS, SAND, SHIP].includes(floor) ? (floor === HOUSE ? 1.3 : 1) : 0,
    };
    for (const [name, m] of Object.entries(this.clouds)) {
      const u = m.material.uniforms;
      u.uMuch.value += ((on ? wanted[name] : 0) - u.uMuch.value) * Math.min(1, delta * 1.5);
      u.uTime.value += delta;
      u.uAt.value.copy(head);
      u.uFloor.value += ((this.bane.groundAt?.(head.x, head.z) ?? 0) - u.uFloor.value) * Math.min(1, delta * 3);
      m.visible = u.uMuch.value > 0.02;
    }
  }
}
