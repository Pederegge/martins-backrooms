// Når illusjonen har falt: lysene i gulvet som peker mot utgangen, og en søyle av lys over den.
import * as THREE from 'three';
import { CELL, SIZE, cellIndex } from './bane.js';
import * as look from './flater.js';
import { stepsFrom } from './steder.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Pilene i hver rute peker mot ruta som er ett skritt nærmere målet. Den korteste veien fra start lyser sterkest.
export function guide(bane) {
  const goal = bane.things.find((t) => t.type === 'pod') ?? bane.things.find((t) => t.type === 'portal');
  const start = bane.start();
  if (!goal || !start) return null;
  const steps = stepsFrom(bane, goal);
  const next = (x, y, last) => {
    const open = SIDES.map(([dx, dy], turn) => ({ x: x + dx, y: y + dy, turn, dx, dy })).filter((n) => bane.floorAt(n.x, n.y) && steps[cellIndex(n.x, n.y)] === steps[cellIndex(x, y)] - 1
      && !bane.edge(n.dx !== 0, Math.max(x, n.x), Math.max(y, n.y)));
    return open.find((n) => n.turn === last) ?? open[0];
  };
  const main = new Set();
  const path = []; // midten av rutene på den korteste veien, i meter
  let at = { x: start.x, y: start.y };
  for (let i = 0; at && steps[cellIndex(at.x, at.y)] > 0 && i < 400; i++) { main.add(cellIndex(at.x, at.y)); path.push({ x: (at.x + 0.5) * CELL, z: (at.y + 0.5) * CELL }); at = next(at.x, at.y, at.turn); }
  const [place, info] = [[], []];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const k = steps[cellIndex(x, y)];
    if (k <= 0) continue;
    const strong = main.has(cellIndex(x, y));
    if (!strong && (x + y) % 2) continue;
    const n = next(x, y, main.has(cellIndex(x, y)) ? undefined : -1);
    if (!n) continue;
    place.push((x + 0.5) * CELL, bane.waterAt(x, y) ? -0.04 : 0.015, (y + 0.5) * CELL, n.turn * -Math.PI / 2);
    info.push(k, strong ? 1 : 0.22);
  }
  const group = new THREE.Group();
  const flat = new THREE.PlaneGeometry(0.95, 2).rotateX(-Math.PI / 2);
  const g = new THREE.InstancedBufferGeometry();
  g.index = flat.index;
  for (const name of ['position', 'uv']) g.setAttribute(name, flat.attributes[name]);
  g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
  g.setAttribute('info', new THREE.InstancedBufferAttribute(new Float32Array(info), 2));
  g.instanceCount = place.length / 4;
  const uniforms = { ...look.shared, uOn: { value: 0 } };
  const more = { uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
  const arrows = new THREE.Mesh(g, new THREE.ShaderMaterial({
    ...more,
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
      varying vec2 vUv; varying float vLight;
      void main() {
        vec2 p = vUv * vec2(1.0, 2.0) - vec2(0.5, 0.0);
        float v = fract(p.y + abs(p.x) * 0.9);
        float arrow = smoothstep(0.3, 0.36, v) * smoothstep(0.62, 0.56, v) * smoothstep(0.42, 0.38, abs(p.x));
        float haze = 0.16 * smoothstep(0.5, 0.1, abs(p.x)) * smoothstep(0.0, 0.3, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        gl_FragColor = vec4(vec3(0.3, 1.0, 0.62) * (arrow * 1.15 + haze) * vLight, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  arrows.frustumCulled = false;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.3, 14, 20, 1, true).translate((goal.x + 0.5) * CELL, 7, (goal.y + 0.5) * CELL), new THREE.ShaderMaterial({
    ...more, depthTest: false, // den synes over veggene, så du alltid vet hvor du skal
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
  group.add(arrows, pillar);
  return { group, path, set(on) { uniforms.uOn.value = on; group.visible = on > 0.01; } };
}
