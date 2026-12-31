// Når illusjonen har falt: en søyle av lys over utgangen. På romskipet er det også en lysstripe i gulvet.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { isBonus } from './skjult.js';
import { stepsFrom } from './steder.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Ett flatt stykke lysstripe i hver rute. place er x, y, z og retningen, og info er skritt igjen og styrken.
function stripShape(place, info) {
  const flat = new THREE.PlaneGeometry(0.95, 2).rotateX(-Math.PI / 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = flat.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, flat.attributes[name]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 2));
  g.instanceCount = place.length / 4;
  return g;
}

const stripMaterial = (uniforms) => new THREE.ShaderMaterial({
  uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    uniform float uTime, uOn; attribute vec4 place; attribute vec2 info; varying vec2 vUv; varying float vLight;
    void main() {
      vUv = uv;
      float c = cos(place.w), s = sin(place.w);
      vec3 p = vec3(position.x * c + position.z * s, 0.0, -position.x * s + position.z * c) + place.xyz;
      float d = distance(p, cameraPosition);
      // En bølge av lys løper mot målet, omtrent én gang i sekundet.
      float wave = fract(info.x / 7.0 + uTime * 0.85);
      vLight = uOn * info.y * (0.28 + 0.9 * smoothstep(0.55, 1.0, wave)) * smoothstep(46.0, 20.0, d);
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uTint; varying vec2 vUv; varying float vLight;
    void main() {
      vec2 p = vUv * vec2(1.0, 2.0) - vec2(0.5, 0.0);
      // To smale lister i gulvet, og et svakt skjær mellom dem.
      float line = smoothstep(0.03, 0.015, abs(abs(p.x) - 0.3));
      float haze = 0.14 * smoothstep(0.5, 0.0, abs(p.x));
      gl_FragColor = vec4(uTint * (line * 1.3 + haze) * vLight, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Den korteste veien fra start til målet, som midten av rutene i meter. Romvesenene i taket slår etter deg langs den.
function route(bane, goal) {
  const steps = stepsFrom(bane, goal);
  const path = [];
  let at = bane.start();
  let last = -1;
  while (at && steps[cellIndex(at.x, at.y)] > 0) {
    path.push({ x: (at.x + 0.5) * CELL, z: (at.y + 0.5) * CELL });
    const open = nextTo(bane, steps, at);
    at = open.find((n) => n.turn === last) ?? open[0];
    last = at?.turn;
  }
  return path;
}

// Rutene ved siden av som er ett skritt nærmere målet.
export const nextTo = (bane, steps, { x, y }) => SIDES.map(([dx, dy], turn) => ({ x: x + dx, y: y + dy, turn, dx, dy }))
  .filter((n) => bane.floorAt(n.x, n.y) && steps[cellIndex(n.x, n.y)] === steps[cellIndex(x, y)] - 1 && !bane.edge(n.dx !== 0, Math.max(x, n.x), Math.max(y, n.y)));

// Søylen over utgangen. Den synes over veggene, så du alltid vet hvor du skal.
export function guide(bane) {
  const goal = bane.things.find((t) => t.type === 'pod') ?? bane.things.find((t) => t.type === 'portal' && !isBonus(t.to));
  if (!goal) return null;
  const uniforms = { ...look.shared, uOn: { value: 0 } };
  const more = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 14, 20, 1, true).translate((goal.x + 0.5) * CELL, 7, (goal.y + 0.5) * CELL), new THREE.ShaderMaterial({
    ...more, depthTest: false,
    vertexShader: 'varying vec2 vUv; varying vec3 vWorld, vOut; void main() { vUv = uv; vWorld = position; vOut = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uOn, uTime; varying vec2 vUv; varying vec3 vWorld, vOut;
      void main() {
        vec3 to = vWorld - cameraPosition; float d = length(to);
        float thin = pow(abs(dot(normalize(vOut), to / d)), 1.6);
        float ring = smoothstep(0.75, 1.0, fract(vUv.y * 5.0 - uTime * 0.6));
        gl_FragColor = vec4(vec3(0.3, 1.0, 0.62) * thin * (0.09 + 0.1 * ring) * pow(1.0 - vUv.y, 0.8) * uOn * smoothstep(3.0, 9.0, d), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  pillar.frustumCulled = false;
  return { mesh: pillar, path: route(bane, goal), set(on) { uniforms.uOn.value = on; pillar.visible = on > 0.01; } };
}

// En lysstripe i gulvet fra føttene dine til det nærmeste av flere mål. Det følger etter når du går.
const LONG = 11; // ruter foran deg
export class Trail {
  constructor(bane, { colour = [0.3, 1, 0.62], strong = 0.4 } = {}) {
    this.bane = bane;
    this.strong = strong;
    this.uniforms = { ...look.shared, uOn: { value: 0 }, uTint: { value: new THREE.Vector3(...colour) } };
    this.mesh = new THREE.Mesh(stripShape(Array(LONG * 4).fill(0), Array(LONG * 2).fill(0)), stripMaterial(this.uniforms));
    this.mesh.frustumCulled = false;
    this.maps = new Map(); // skritt til hvert mål, regnet ut én gang
  }

  stepsTo({ x, y }) {
    const key = cellIndex(x, y);
    if (!this.maps.has(key)) this.maps.set(key, stepsFrom(this.bane, { x, y }));
    return this.maps.get(key);
  }

  update(delta, at, goals, paused) {
    const { bane, mesh } = this;
    const from = cellIndex(at.x, at.y);
    const maps = goals.map((g) => this.stepsTo(g)).filter((steps) => steps[from] >= 0).sort((a, b) => a[from] - b[from]);
    const [steps] = maps;
    const { uOn } = this.uniforms;
    uOn.value += ((steps && !paused ? this.strong : 0) - uOn.value) * Math.min(1, delta * 2);
    if (!steps || (this.last === from && this.steps === steps)) return;
    Object.assign(this, { last: from, steps });
    const { place, info } = mesh.geometry.attributes;
    let [n, x, y, last] = [0, at.x, at.y, -1];
    while (n < LONG && steps[cellIndex(x, y)] > 0) {
      const here = steps[cellIndex(x, y)];
      const open = nextTo(bane, steps, { x, y });
      const next = open.find((s) => s.turn === last) ?? open[0];
      if (!next) break;
      place.setXYZW(n, (x + 0.5) * CELL, bane.waterAt(x, y) ? -0.04 : 0.015, (y + 0.5) * CELL, next.turn * -Math.PI / 2);
      info.setXY(n, here, 1 - 0.6 * (n / LONG));
      n++;
      ({ x, y } = next);
      last = next.turn;
    }
    mesh.geometry.instanceCount = n;
    place.needsUpdate = info.needsUpdate = true;
  }
}
