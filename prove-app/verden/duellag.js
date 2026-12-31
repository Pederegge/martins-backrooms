// To lag i Gun Ape PvP: fargene, flaggene apene har på ryggen, leirene og den store bomben. Reglene står i duellregler.js.
// Flaggene er ett tegnekall for alle, leirene ett, og bomben ett.
import * as THREE from 'three';
import * as look from './flater.js';
import { Beam, SHAPES, lightAt, lit } from './duellting.js';
import { SIDES } from './lagfarger.js';
import { Pile } from './ruinlys.js';

const V = (...a) => new THREE.Vector3(...a);
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const FLAGS = 24;          // så mange flagg er det plass til
const CAMP = 1.5;          // så stor er ringen rundt en leir, i meter

// Ligger dette i leiren?
export const inCamp = (camp, at, y = at.y) => gap(camp, at) < CAMP && Math.abs((y ?? camp.y) - camp.y) < 1.1;

// Leirene er de to stedene på banen som er lengst fra hverandre. De regnes ut fra banen alene, så de er de samme hos alle.
// En bane kan også ha to faste leirer.
export function campsOf(places, fixed) {
  if (fixed) return [null, ...fixed];
  let best = [places[0], places[0], -1];
  places.forEach((a, i) => places.slice(i + 1).forEach((b) => { const far = gap(a, b) + 2 * Math.abs((a.y ?? 0) - (b.y ?? 0)); if (far > best[2]) best = [a, b, far]; }));
  return [null, best[0], best[1]];
}

// Bomben kommer der det er omtrent like langt til begge leirene.
export const midway = (spots, [, a, b]) => spots.map((s) => [Math.abs(gap(s, a) - gap(s, b)) + 0.3 * Math.max(gap(s, a), gap(s, b)) + (s.y ?? 0), s]).sort((x, y) => x[0] - y[0])[0][1];

// --- Flaggene ---

// En stang med en kule øverst og en vimpel med spiss innsnitt. cloth er 0 på stanga og ellers hvor langt ut på duken det er.
function banner() {
  const [position, normal, uv, cloth, index] = [[], [], [], [], []];
  const add = (g) => {
    const from = position.length / 3;
    const { position: p, normal: n } = g.attributes;
    for (let i = 0; i < p.count; i++) { position.push(p.getX(i), p.getY(i), p.getZ(i)); normal.push(n.getX(i), n.getY(i), n.getZ(i)); uv.push(0, 0); cloth.push(0); }
    for (const i of g.index.array) index.push(from + i);
  };
  add(new THREE.CylinderGeometry(0.009, 0.013, 0.74, 6).translate(0, 0.37, 0));
  add(new THREE.SphereGeometry(0.026, 8, 6).translate(0, 0.75, 0));
  const [wide, high, n, m] = [0.4, 0.27, 9, 4];
  const from = position.length / 3;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
    const [u, v] = [i / n, j / m];
    const cut = i === n ? 0.075 * (1 - Math.abs(2 * v - 1)) : 0; // innsnittet ytterst
    position.push(0, 0.71 - high * (v + (0.5 - v) * 0.18 * u), -(wide * u - cut));
    normal.push(1, 0, 0); uv.push(u * wide / high, 1 - v); cloth.push(Math.max(0.02, u));
    if (i < n && j < m) { const a = from + i * (m + 1) + j; index.push(a, a + 1, a + m + 1, a + 1, a + m + 2, a + m + 1); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2], ['cloth', cloth, 1]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return g.setIndex(index);
}

export class Flags {
  constructor(group, light) {
    Object.assign(this, { light, time: 0, lags: new Map() });
    const geometry = banner();
    const each = (size) => new THREE.InstancedBufferAttribute(new Float32Array(FLAGS * size), size).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('tone', each(3)).setAttribute('kind', each(2)).setAttribute('glim', each(3));
    this.mesh = new THREE.InstancedMesh(geometry, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, uniforms: { ...look.shared, uClock: { value: 0 } },
      vertexShader: /* glsl */`
        attribute vec3 tone, glim; attribute vec2 kind; attribute float cloth;
        uniform float uClock; varying vec3 vN, vW, vTone, vLit; varying vec2 vUv; varying float vCloth, vKind;
        void main() {
          vUv = uv; vTone = tone; vCloth = cloth; vKind = kind.x; vLit = glim;
          vec3 p = position, n = normal;
          if (cloth > 0.0) { // duken bølger mer jo lenger ut det er
            float a = cloth * 7.0 - uClock * 6.5 + kind.y + p.y * 5.0;
            p.x += 0.045 * cloth * sin(a); p.y -= 0.05 * cloth * cloth;
            n = normalize(vec3(1.0, 0.0, 0.8 * cos(a)));
          }
          mat4 m = modelMatrix * instanceMatrix;
          vN = mat3(m) * n; vec4 w = m * vec4(p, 1.0); vW = w.xyz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */`
        varying vec3 vN, vW, vTone, vLit; varying vec2 vUv; varying float vCloth, vKind;
        ${look.FINISH}
        void main() {
          vec3 n = normalize(vN), view = normalize(cameraPosition - vW);
          if (dot(n, view) < 0.0) n = -n;
          vec3 c = vec3(0.34, 0.2, 0.1);
          float own = 0.0;
          if (vCloth > 0.0) {
            vec2 q = vUv - vec2(0.68, 0.5);
            float soft = max(fwidth(q.y), 0.004) * 1.2;
            // Blå har en rund ring, og oransje en trekant.
            float ring = abs(length(q) - 0.2) - 0.065;
            float peak = max(abs(q.x) * 0.87 + (q.y - 0.05) * 0.5, 0.05 - q.y) - 0.15;
            float mark = 1.0 - smoothstep(-soft, soft, vKind < 1.5 ? ring : peak);
            float hem = smoothstep(0.075, 0.055, min(vUv.y, 1.0 - vUv.y));
            c = mix(vTone * (1.0 - 0.35 * hem), vec3(0.95, 0.93, 0.86), mark);
            c *= 0.94 + 0.06 * sin(vUv.x * 240.0) * sin(vUv.y * 240.0) * (1.0 - smoothstep(0.002, 0.012, fwidth(vUv.x)));
            own = 0.3; // så fargen synes i de mørke rommene også
          }
          vec3 lit = c * (vLit * (0.72 + 0.28 * n.y + 0.12 * n.x) + own);
          lit = mix(lit, uFogColour * 0.4, fogAmount(distance(vW, cameraPosition)) * 0.8);
          gl_FragColor = vec4(finish(lit, vW, c * 0.5), 1.0);
          #include <colorspace_fragment>
        }`,
    }), FLAGS);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    group.add(this.mesh);
  }

  // list er alle som skal ha flagg: { id, at (midt på ryggen), way (dit den ser), side, size }.
  update(delta, list) {
    const { mesh, lags } = this;
    this.time += delta;
    mesh.material.uniforms.uClock.value = this.time;
    const { tone, kind, glim } = mesh.geometry.attributes;
    let n = 0;
    for (const { id, at, way, side, size = 1 } of list) {
      if (n >= FLAGS) break;
      // Stanga henger litt etter når apen skifter fart.
      let lag = lags.get(id);
      if (!lag) lags.set(id, lag = { was: at.clone(), pull: V() });
      if (delta > 0) { lag.pull.lerp(V().subVectors(lag.was, at).divideScalar(delta).clampLength(0, 5), Math.min(1, delta * 5)); lag.was.copy(at); }
      const up = V(-Math.sin(way) * 0.28 + 0.07 * lag.pull.x, 1, -Math.cos(way) * 0.28 + 0.07 * lag.pull.z).normalize();
      const turn = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), up).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), way));
      const foot = at.clone().add(V(-Math.sin(way) * 0.13 * size, -0.12 * size, -Math.cos(way) * 0.13 * size));
      mesh.setMatrixAt(n, new THREE.Matrix4().compose(foot, turn, V(size, size, size)));
      const c = new THREE.Color(SIDES[side].tone);
      tone.setXYZ(n, c.r, c.g, c.b);
      kind.setXY(n, side, n * 1.7);
      if (!lag.next || lag.next < this.time) { lag.next = this.time + 0.2; lag.lit = lightAt(this.light, at.x, at.y, at.z); }
      glim.setXYZ(n, ...lag.lit);
      n++;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.needsUpdate = tone.needsUpdate = kind.needsUpdate = glim.needsUpdate = true;
  }

  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.dispose(); }
}

// --- Leirene og bomben ---

// Ringen på gulvet og lyset over leirene, og ananasen som er bomben. Bare med når dere spiller om bomben.
export class BombSite {
  constructor(group, camps, map, floor, roof) {
    Object.assign(this, { camps, time: 0, boom: [0, 0, 0] });
    this.rings = [1, 2].map((s) => {
      const { x, z } = camps[s];
      const y = floor(x, z, camps[s].y);
      const geometry = new THREE.PlaneGeometry(2 * CAMP + 0.5, 2 * CAMP + 0.5, 12, 12).rotateX(-Math.PI / 2).translate(x, 0, z);
      const p = geometry.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, Math.max(y - 0.3, Math.min(y + 0.3, floor(p.getX(i), p.getZ(i), y))) + 0.025); // ringen følger bakken
      const mesh = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, blending: THREE.AdditiveBlending,
        uniforms: { uTone: { value: new THREE.Color(SIDES[s].tone) }, uTime: { value: 0 }, uHot: { value: 0 }, uKind: { value: s } },
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: /* glsl */`
          uniform vec3 uTone; uniform float uTime, uHot, uKind; varying vec2 vUv;
          void main() {
            float r = length(vUv), a = atan(vUv.y, vUv.x);
            float edge = smoothstep(0.045, 0.0, abs(r - 0.86));
            float dash = smoothstep(0.03, 0.0, abs(r - 0.7)) * step(0.0, sin(a * 12.0 + uTime * 1.5));
            // Er bomben på vei hit, løper det ringer innover.
            float run = uHot * smoothstep(0.75, 1.0, sin(r * 14.0 + uTime * 7.0)) * smoothstep(0.86, 0.5, r);
            float wash = 0.16 * smoothstep(0.9, 0.2, r);
            gl_FragColor = vec4(uTone * (edge + 0.7 * dash + 0.6 * run + wash) * (0.75 + 0.35 * uHot), 1.0);
          }`,
      }));
      mesh.renderOrder = 5;
      const beam = new Beam(group, { x, y, z }, Math.max(1.5, Math.min(6, roof(x, z, y + 0.5) - y)), new THREE.Color(SIDES[s].tone));
      beam.mesh.scale.set(1.5, 1, 1.5);
      group.add(mesh);
      return { mesh, beam };
    });
    const pile = new Pile();
    SHAPES.pine(pile, new THREE.Matrix4());
    this.bomb = pile.mesh(lit(map, { pale: 0.9, bright: 1.7, shine: 0.45, glow: 0.12 }));
    this.bomb.visible = false;
    this.halo = look.billboards([{ place: [0, 0, 0, 0], size: [1, 1], tint: [1, 0.3, 0.06, 0] }], look.halo());
    this.halo.frustumCulled = false;
    this.halo.visible = false;
    Object.assign(this.halo.material, { depthTest: false }); // skinnet synes gjennom veggene, så alle vet hvor den er
    this.halo.renderOrder = 18;
    group.add(this.bomb, this.halo);
  }

  // at er der bomben er, held om noen bærer den, target leiren den er på vei til, og mine om det er du som bærer den.
  update(delta, on, at, held, target, mine, eye) {
    this.time += delta;
    this.rings.forEach(({ mesh, beam }, i) => {
      const { uTime, uHot } = mesh.material.uniforms;
      uTime.value = this.time;
      uHot.value += ((target === i + 1 ? 1 : 0) - uHot.value) * Math.min(1, delta * 5);
      mesh.visible = on;
      beam.update(delta, on && target !== i + 1, on && target === i + 1);
    });
    this.bomb.visible = this.halo.visible = on && Boolean(at) && !mine;
    if (!this.bomb.visible) return;
    const beat = Math.sin(this.time * 9); // den tikker
    this.bomb.position.copy(at).y += held ? 0 : 0.08 + 0.05 * Math.sin(this.time * 2.4);
    this.bomb.rotation.set(0, this.time * (held ? 0.6 : 1.4), 0.12 * Math.sin(this.time * 5));
    this.bomb.scale.setScalar((held ? 1.7 : 2.6) * (1 + 0.05 * Math.max(0, beat)));
    this.bomb.material.uniforms.uLit.value.setScalar(1 + 0.35 * Math.max(0, beat));
    const wide = Math.max(1.9, 0.17 * at.distanceTo(eye)) + 0.3 * beat;
    this.halo.geometry.attributes.place.setXYZ(0, ...this.bomb.position);
    this.halo.geometry.attributes.place.needsUpdate = true;
    this.halo.geometry.attributes.size.setXY(0, wide, wide);
    this.halo.geometry.attributes.size.needsUpdate = true;
  }

  dispose() { for (const { mesh, beam } of this.rings) { mesh.geometry.dispose(); mesh.material.dispose(); beam.dispose(); } this.bomb.geometry.dispose(); this.bomb.material.dispose(); }
}
