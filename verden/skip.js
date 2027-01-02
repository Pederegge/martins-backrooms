// Det som gjør romskipet fremmed: ribber langs veggene, tanker med noe levende i, og hologrammer.
import * as THREE from 'three';
import { CELL, SHIP } from './bane.js';
import * as look from './flater.js';
import { buildTanks, foot, lid } from './tanker.js';
import { tankColour } from './lys.js';

const TALL = 4.1;       // så høyt går ribbene før de forsvinner i mørket
const SPAN = 2;         // en ribbe for hver andre rute
// Hvor langt ribba stikker ut fra veggen, i ulike høyder. Øverst bøyer den seg innover, som i en hvalkjeft.
const CURVE = [[0, 0.3], [0.16, 0.2], [0.7, 0.13], [1.5, 0.13], [2.3, 0.24], [3, 0.55], [3.6, 1.05], [TALL, 1.6]];

const smooth = THREE.MathUtils.smoothstep;

export function buildShip(parts, bane, set) {
  parts.base = 0;
  for (let y = 0; y <= 31; y++) {
    for (let x = 0; x <= 31; x++) {
      for (const [vertical, into] of [[true, 1], [true, -1], [false, 1], [false, -1]]) {
        const [cx, cy] = vertical ? [into > 0 ? x : x - 1, y] : [x, into > 0 ? y : y - 1];
        // Hemmelige vegger får ingen ribber.
        if (bane.airy?.(cx, cy) || (!vertical && into < 0 && bane.glazed?.(x, y)) || bane.floorAt(cx, cy) !== SHIP || bane.edge(vertical, x, y) % 2 !== 1 || (vertical ? y : x) % SPAN) continue;
        rib(parts, bane, vertical, x, y, into, [cx, cy]);
      }
    }
  }
  const tanks = [];
  const holos = [];
  const iron = [];
  const place = new THREE.Matrix4();
  const put = (geometry, x, y, z) => iron.push(geometry.applyMatrix4(place.makeTranslation(x, y, z)));
  bane.things.forEach((t, i) => {
    const x = (t.x + 0.5) * CELL;
    const z = (t.y + 0.5) * CELL;
    if (t.type === 'tank') {
      put(foot(), x, 0, z);
      put(lid(), x, 0, z);
      tanks.push({ place: [x, 1.45, z, (i * 0.618) % 1], tint: tankColour(i) });
    }
    if (t.type === 'hologram') {
      put(new THREE.CylinderGeometry(0.42, 0.58, 0.5, 6), x, 0.25, z);
      put(new THREE.TorusGeometry(0.44, 0.04, 6, 24).rotateX(Math.PI / 2), x, 0.52, z);
      holos.push({ place: [x, 1.4, z, (i * 0.618) % 1], size: [1.7, 1.7], tint: [0.15, 0.85, 1, i % 3] });
    }
  });
  const meshes = [];
  if (iron.length) meshes.push(new THREE.Mesh(look.join(iron), look.prop('#34373a', { light: [0.42, 0.47, 0.5], shine: 1.2 })));
  if (tanks.length) meshes.push(...buildTanks(tanks));
  if (holos.length) meshes.push(look.billboards(holos, set.holo));
  return meshes;
}

function rib(parts, bane, vertical, x, y, into, cell) {
  const part = parts.get(`wall${SHIP}`, ...cell);
  const line = (vertical ? x : y) * CELL + into * 0.06;
  const middle = ((vertical ? y : x) + 0.5) * CELL;
  const wide = 0.15;
  const curve = bane.airy?.(...cell) || bane.tallRoom?.(...cell) ? CURVE.slice(0, 5) : CURVE; // er det åpent over veggen, slutter ribba der, se jaktvei.js
  const at = (side, out, h) => (vertical ? [line + into * out, h, middle + side] : [middle + side, h, line + into * out]);
  const turn = (side, out, up = 0) => (vertical ? [into * out, up, side] : [side, up, into * out]);
  // Tre flater: venstre side, forkant og høyre side.
  for (const [s0, s1, back, n, u] of [[-wide * 1.5, -wide * 0.6, true, turn(-0.8, 0.6), 0], [-wide * 0.6, wide * 0.6, false, turn(0, 1), 0.1], [wide * 0.6, wide * 1.5, true, turn(0.8, 0.6), 0.2]]) {
    const first = part.position.length / 3;
    curve.forEach(([h, out]) => {
      const dark = (1 - smooth(h, 1.9, TALL)) * (0.6 + 0.4 * smooth(h, 0, 0.5));
      [s0, s1].forEach((s, k) => {
        const flush = back && (s < 0 ? k === 0 : k === 1);
        const p = at(s, flush ? Math.max(0, out - 0.22) : out, h);
        const l = parts.light.at(...at(s * 0.5, 0.22, Math.min(h, 2.4)), ...n);
        // Utsnittet er rørbeltet nederst i bildet, så ribba ser ut som sener.
        parts.point(part, p, [h * 0.1 + (x + y) * 0.13, 0.01 + (u + k * 0.1) * 0.16], l, dark * (flush ? 0.45 : 1.25));
      });
    });
    for (let j = 0; j < curve.length - 1; j++) {
      const k = first + j * 2;
      if (vertical === into > 0) part.index.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      else part.index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
}

// Hologrammer over sokler i gulvet: jorda, en hånd eller et kart. tint.a sier hvilket.
export function holo() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */`
      ${look.BILLBOARD}
      void main() {
        vUv = uv; vSeed = place.w; vTint = tint;
        gl_Position = projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, true), 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise;
      varying vec2 vUv; varying vec4 vTint; varying float vSeed, vDist;
      ${look.FINISH}
      float ring(float d, float w) { return smoothstep(w, 0.0, abs(d)); }
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        float t = uTime * 0.5 + vSeed * 20.0;
        float r = length(p), v = 0.0;
        if (vTint.a < 0.5) {                                       // kloden vår, med et sikte på
          float z = sqrt(max(0.0, 0.36 - r * r));
          float turn = atan(p.x, z) + t * 0.6;
          if (r < 0.6) {
            float land = smoothstep(0.52, 0.56, texture2D(uNoise, vec2(turn * 0.159 * 2.0, p.y * 0.6)).r);
            v = 0.12 + 0.5 * land + 0.3 * ring(fract(turn * 1.91) - 0.5, 0.05) + 0.3 * ring(fract(p.y * 5.0) - 0.5, 0.06);
          }
          v += ring(r - 0.62, 0.02) + 0.7 * ring(r - 0.78, 0.012) * step(0.3, fract(atan(p.y, p.x) * 1.59 + t));
          v += ring(max(abs(p.x - 0.18), abs(p.y - 0.2)) - 0.12, 0.015) * step(0.35, fract(uTime * 0.8));
        } else if (vTint.a < 1.5) {                                // et menneske, uten bein
          float x = p.x / max(0.35, abs(cos(t)));
          float body = min(length(vec2(x, p.y - 0.5)) - 0.15, max(abs(x) - 0.2 + 0.08 * (0.3 - p.y), abs(p.y - 0.08) - 0.25));
          vec2 a = vec2(abs(x) - 0.2, p.y - 0.28);
          body = min(body, max(abs(a.x - 0.35 * -a.y) - 0.05, abs(a.y + 0.28) - 0.28));
          v = 0.25 * smoothstep(0.01, 0.0, body) + ring(body, 0.03);
          v += 0.5 * ring(p.y + 0.18 - 0.03 * sin(t * 6.0), 0.02) * step(abs(p.x), 0.5) + 0.6 * ring(r - 0.8, 0.012) * step(0.5, fract(p.y * 9.0));
        } else {                                                   // stjernekart
          for (int i = 0; i < 7; i++) {
            float k = float(i);
            float a = t * (0.9 - 0.1 * k) + k * 2.4;
            vec2 o = (0.12 + 0.1 * k) * vec2(cos(a), 0.45 * sin(a));
            v += smoothstep(0.045, 0.01, length(p - o)) + 0.22 * ring(length(vec2(p.x, p.y / 0.45)) - 0.12 - 0.1 * k, 0.012);
          }
        }
        v *= 0.7 + 0.3 * step(0.4, fract(vUv.y * 60.0 - uTime * 1.5));                    // linjer
        v += 0.1 * smoothstep(1.0, -1.0, p.y) * smoothstep(0.75, 0.2, abs(p.x) / (0.45 + 0.3 * (p.y + 1.0))); // strålen fra sokkelen
        gl_FragColor = vec4(vTint.rgb * v * smoothstep(1.0, 0.85, r) * (1.0 - 0.7 * fogAmount(vDist)), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
