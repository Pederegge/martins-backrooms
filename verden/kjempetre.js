// Kjempetreet i enden av stien i Build to survive, bare på Quest 3. Det er så stort at en foss renner ned fra en grein. Monstrene kommer fram mellom røttene.
// Stamme, greiner og blader er ett kall, og fossen ett. Det følger lyset på banen, så det blir mørkt når natten kommer.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { rollB as roll, smooth } from './smaatt.js';
import { shared } from './flater.js';
import { ground } from './villmark.js';

export const TREE = { x: 119, z: 108, r: 8.5, tall: 62 };
const [BARK, LEAF] = [0, 1];
const ROOTS = [[0.25, 1], [1.05, 0.9], [1.85, 1.1], [2.5, 0.95], [3.78, 1.05], [4.4, 0.9], [5.15, 1], [5.75, 0.85]]; // retning og størrelse. Der fossen faller, er det ingen

const lean = (y) => [Math.sin(y * 0.05) * 2.6, Math.sin(y * 0.036 + 0.4) * -2.4 + 0.9]; // stammen bukter seg litt
function radius(a, y) {
  const t = y / TREE.tall, core = 7.4 * (1 - 0.5 * t) * (1 - 0.06 * Math.sin(y * 0.3));
  let root = 0;
  for (const [at, size] of ROOTS) { const d = Math.atan2(Math.sin(a - at), Math.cos(a - at)); root += size * Math.exp(-d * d * (11 + 16 * (1 - Math.min(1, y / 9)))) * (12.5 * Math.exp(-Math.max(0, y) / 4.2) + 1.5 * Math.exp(-y / 22)); }
  return core + root + 0.5 * Math.sin(a * 9 + y * 0.12 + Math.sin(a * 3) * 2) + 0.28 * Math.sin(a * 21 + y * 0.3);
}

export function giantTree() {
  const { x: X, z: Z, tall } = TREE, low = ground.at(X, Z) - 1.2;
  const [position, normal, tint, skin, index] = [[], [], [], [], []], v = new THREE.Vector3();
  const pour = (g, color, kind, uv) => {
    const first = position.length / 3, [p, n] = [g.attributes.position, g.attributes.normal];
    for (let i = 0; i < p.count; i++) { const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]; position.push(x, y, z); normal.push(n.getX(i), n.getY(i), n.getZ(i)); tint.push(...color(x, y, z, i)); skin.push(...uv(x, y, z, i), kind); }
    for (const i of g.index.array) index.push(i + first);
  };
  { // stammen med røttene
    const [many, rows] = [112, 34], g = new THREE.PlaneGeometry(1, 1, many, rows), p = g.attributes.position, uv = [];
    for (let i = 0; i < p.count; i++) {
      const a = (p.getX(i) + 0.5) * Math.PI * 2, y = (p.getY(i) + 0.5) ** 1.7 * tall, r = radius(a, y), [dx, dz] = lean(y);
      const at = [X + dx + Math.cos(a) * r, 0, Z + dz + Math.sin(a) * r], dip = y < 6 ? (ground.at(at[0], at[2]) - 0.7 - low) * (1 - y / 6) : 0;
      p.setXYZ(i, at[0], low + y + dip, at[2]); uv.push([a * 8, y]);
    }
    g.computeVertexNormals();
    { const n = g.attributes.normal; if (n.getX(20 * (many + 1)) < 0) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); g.index.array.reverse(); } for (let j = 0; j <= rows; j++) { const [a, b] = [j * (many + 1), j * (many + 1) + many]; v.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, v.x, v.y, v.z); n.setXYZ(b, v.x, v.y, v.z); } }
    pour(g, (x, y, z) => { const k = 0.55 + 0.45 * smooth(0, 8, y - low); return [0.34 * k, 0.225 * k, 0.15 * k]; }, BARK, (x, y, z, i) => uv[i]);
  }
  // Greinene, og hvor bladene sitter.
  const tufts = [];
  const limb = (h, a, long, up, r) => {
    const [dx, dz] = lean(h), from = new THREE.Vector3(X + dx, low + h, Z + dz), d = new THREE.Vector3(Math.cos(a), 0, Math.sin(a)), side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar((roll(h) - 0.5) * long * 0.5);
    const c = new THREE.CatmullRomCurve3([from, from.clone().addScaledVector(d, long * 0.45).add(side).setY(low + h + up * 0.25), from.clone().addScaledVector(d, long * 0.8).add(side).setY(low + h + up * 0.75), from.clone().addScaledVector(d, long).setY(low + h + up)]);
    const g = new THREE.TubeGeometry(c, 14, 1, 9), p = g.attributes.position, uv = [];
    for (let i = 0; i <= 14; i++) { const m = c.getPointAt(i / 14), k = r * (1 - 0.78 * (i / 14)) * (1 + 0.5 * Math.exp(-i * 0.6)); for (let j = 0; j <= 9; j++) { const q = i * 10 + j; v.fromBufferAttribute(p, q).sub(m).multiplyScalar(k).add(m); p.setXYZ(q, v.x, v.y, v.z); uv.push([(j / 9) * 6.28 * r, (i / 14) * long]); } }
    g.computeVertexNormals(); pour(g, () => [0.33, 0.22, 0.15], BARK, (x, y, z, i) => uv[i]);
    for (const [t, size] of [[0.62, 0.72], [0.82, 0.9], [1, 1]]) { const m = c.getPointAt(t); tufts.push([m.x + (roll(h + t) - 0.5) * 5, m.y + 2.5 * size, m.z + (roll(h * 2 + t) - 0.5) * 7, (7 + 2.6 * roll(h * 3 + t)) * size]); }
  };
  [[35, 3.25, 25, 8, 2.3], [37, 1.75, 27, 9, 2.3], [39, 4.75, 27, 9, 2.3], [43, 2.5, 25, 11, 2], [44, 4.0, 25, 12, 2], [46, 0.4, 24, 9, 1.9], [47, 5.6, 24, 10, 1.9], [51, 3.1, 19, 12, 1.7], [53, 1.5, 19, 12, 1.6], [54, 4.9, 19, 12, 1.6]].forEach((l) => limb(...l));
  { // hulen fossen kommer ut av, med en leppe av mose
    const [dx, dz] = lean(36), at = [X + dx - 5.6, low + 36.8, Z + dz + 0.3], lump = (p0, size, color) => { const g = new THREE.SphereGeometry(1, 16, 10), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], k = 1 + 0.14 * Math.sin(a * 6 + c * 5) * Math.sin(b * 5 + c * 3); p.setXYZ(i, p0[0] + a * k * size[0], p0[1] + b * k * size[1], p0[2] + c * k * size[2]); } g.computeVertexNormals(); pour(g, () => color, BARK, (x, y, z) => [x + z, y]); };
    lump([at[0] - 0.4, at[1] + 1.6, at[2]], [1.6, 2.3, 3.7], [0.02, 0.018, 0.015]); lump([at[0] - 0.9, at[1] - 1.2, at[2]], [2.2, 1, 5], [0.16, 0.24, 0.07]);
    for (const s of [-1, 1]) lump([at[0] - 0.5, at[1] + 1.4, at[2] + s * 4.3], [1.9, 3.2, 1.3], [0.3, 0.21, 0.13]); lump([at[0] - 0.2, at[1] + 4.3, at[2]], [2, 1.1, 4.6], [0.3, 0.21, 0.13]);
  }
  for (let i = 0; i < 9; i++) tufts.push([X + Math.cos(i * 2.4) * (3 + i * 1.5), low + tall + 7 + 6 * roll(i * 5) - i * 0.4, Z + Math.sin(i * 2.4) * (3 + i * 1.5), 8.5]);
  // Bladene: en mørk, klumpete kjerne og store blader utenpå, lysest øverst.
  for (const [n, [x, y, z, r]] of tufts.entries()) {
    const tone = (up) => { const k = 0.5 + 0.62 * smooth(-0.9, 0.9, up), warm = roll(n * 7) * 0.35; return [(0.16 + 0.14 * warm) * k, 0.3 * k, 0.07 * k]; };
    const g = new THREE.SphereGeometry(1, 13, 9), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)], k = r * 0.84 * (1 + 0.17 * Math.sin(a * 5 + n) * Math.sin(c * 5 + n * 2) + 0.1 * Math.sin(b * 8 + n)); p.setXYZ(i, x + a * k, y + b * k * 0.62, z + c * k); }
    g.computeVertexNormals(); pour(g, (a, b) => tone((b - y) / r - 0.15).map((k) => k * 0.62), LEAF, (a, b, c) => [a + c, b]);
    for (let i = 0; i < 420; i++) {
      const u = roll(i * 3.1 + n) * 1.9 - 0.9, a = roll(i * 1.7 + n * 5) * 6.283, w = Math.sqrt(Math.max(0, 1 - u * u)), far = r * (0.84 + 0.3 * roll(i + n * 3)), size = 0.5 + 0.55 * roll(i * 5 + n);
      const out = [w * Math.cos(a), u * 0.62, w * Math.sin(a)], at = [x + out[0] * far, y + out[1] * far, z + out[2] * far];
      const t = new THREE.Vector3(-out[2] + roll(i) - 0.5, -0.55 - roll(i * 2), out[0] + roll(i * 4) - 0.5).normalize(), s = new THREE.Vector3(...out).cross(t).normalize(), c = tone(u + 0.25 * (roll(i * 9) - 0.5)).map((k) => k * (0.85 + 0.45 * roll(i * 11 + n))), first = position.length / 3;
      const nn = new THREE.Vector3(...out).normalize().addScaledVector(s, (roll(i * 6) - 0.5) * 0.9).normalize();
      for (const [e, f, g_] of [[0, -1.1, 0], [0.62, 0, 0.12], [0, 1.25, -0.25], [-0.62, 0, 0.12]]) { position.push(at[0] + (s.x * e + t.x * f + out[0] * g_) * size, at[1] + (s.y * e + t.y * f + out[1] * g_) * size, at[2] + (s.z * e + t.z * f + out[2] * g_) * size); normal.push(nn.x, nn.y, nn.z); tint.push(...c); skin.push(e, f, 2); }
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [key, list] of Object.entries({ position, normal, tint, skin })) g.setAttribute(key, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(index); g.computeBoundingSphere();
  const tree = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 tint, skin; uniform float uTime; varying vec3 vP, vN, vTint, vSkin;
      void main() { vec3 p = position; if (skin.z > 1.5) p += vec3(0.16, 0.1, 0.14) * sin(uTime * 1.1 + p.x * 0.4 + p.z * 0.3 + skin.y); vP = p; vN = normal; vTint = tint; vSkin = skin; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vN, vTint, vSkin; uniform sampler2D uNoise;
      ${DUSTY}
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP), c = vTint; float through = 0.0;
        if (vSkin.z < 0.5) { // bark med dype furer og mose
          if (!gl_FrontFacing) n = -n;
          vec2 q = vSkin.xy; float twist = texture2D(uNoise, q * 0.03).g;
          float deep = texture2D(uNoise, vec2(q.x * 0.17 + twist * 0.9, q.y * 0.021)).r * 0.65 + texture2D(uNoise, vec2(q.x * 0.5 + twist, q.y * 0.07)).g * 0.35;
          float furrow = smoothstep(0.38, 0.58, deep), fine = texture2D(uNoise, q * 0.31).r;
          c *= mix(0.34, 1.45, furrow) * (0.75 + 0.5 * fine);
          float moss = smoothstep(0.5, 0.62, texture2D(uNoise, q * 0.045 + 0.4).b * 0.7 + 0.3 * fine + 0.22 * max(n.y, 0.0) + 0.12 * smoothstep(12.0, 0.0, q.y));
          c = mix(c, vec3(0.1, 0.19, 0.045) * (0.6 + 0.8 * fine), moss * 0.85);
          n = normalize(n + vec3(dFdx(furrow), 0.0, dFdy(furrow)) * 0.25);
        } else {
          if (dot(n, v) < 0.0 && vSkin.z > 1.5) through = 1.0;
          float fine = texture2D(uNoise, vP.xz * 0.11 + vP.y * 0.13).r;
          c *= 0.72 + 0.56 * fine; if (vSkin.z > 1.5) c *= 1.0 - 0.3 * smoothstep(0.09, 0.03, abs(vSkin.x));
        }
        float sun = max(dot(n, uWay), 0.0);
        vec3 light = uSoft * (0.95 + 0.45 * n.y) + uSunny * (sun + through * 0.35) + uSunny * 0.05 + uBolt * vec3(0.5, 0.6, 0.7);
        c *= light * 1.55;
        gl_FragColor = vec4(tone(mix(throughAir(c, vP), c, 0.38)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  tree.name = 'kjempetre';
  const all = new THREE.Group().add(tree, falls(low));
  return all;
}

// Fossen: to fall fra greina mot deg, og dis der vannet treffer bakken.
function falls(low) {
  const [position, skin, index] = [[], [], []], [dx, dz] = lean(35);
  const sheet = (x, z, wide, top, out, foot, seed) => {
    const first = position.length / 3, [cols, rows] = [8, 14];
    for (let j = 0; j <= rows; j++) for (let i = 0; i <= cols; i++) { const u = (i / cols) * 2 - 1, t = j / rows; position.push(x - out * Math.sqrt(t) - 0.7 * (1 - u * u), top + (foot - top) * t ** 1.25, z + u * wide * (0.8 + 0.3 * t)); skin.push(u, t, seed); if (i < cols && j < rows) { const q = first + j * (cols + 1) + i; index.push(q, q + 1, q + cols + 2, q, q + cols + 2, q + cols + 1); } }
  };
  const [x, z] = [TREE.x + dx - 7.2, TREE.z + dz + 0.6], foot = ground.at(x - 4, z) - 0.1;
  sheet(x, z, 3.6, low + 36.5, 3.4, foot, 0); sheet(x + 1, z - 5.6, 1, low + 35.5, 2, foot, 1);
  for (let i = 0; i < 14; i++) { const first = position.length / 3, at = [x - 3.4 - roll(i) * 2.5, foot + 0.8 + roll(i * 3) * 2.2, z + (roll(i * 5) - 0.5) * 10], r = 3.6 + 3.2 * roll(i * 7); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { position.push(...at); skin.push(a * r, b * r * 0.7, 10 + r); } index.push(first, first + 1, first + 2, first, first + 2, first + 3); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 3)); g.setIndex(index); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise }, side: THREE.DoubleSide, transparent: true, depthWrite: false, forceSinglePass: true,
    vertexShader: /* glsl */`
      attribute vec3 skin; varying vec3 vP, vSkin;
      void main() { vP = position; vSkin = skin; vec4 p = viewMatrix * vec4(position, 1.0); if (skin.z > 5.0) { p.xy += skin.xy; p.z += 2.0; } gl_Position = projectionMatrix * p; }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vSkin; uniform sampler2D uNoise;
      ${DUSTY}
      void main() {
        vec3 light = uSoft * 1.5 + uSunny * 0.55 + uBolt * vec3(0.4, 0.5, 0.6), c; float a;
        light = mix(light, dot(light, vec3(0.33)) * vec3(0.8, 1.0, 1.22), 0.75); // vannet er kaldere enn lyset på treet
        if (vSkin.z > 5.0) { vec2 q = vSkin.xy / (vSkin.z - 10.0); float d = length(vec2(q.x, q.y / 0.7)); a = smoothstep(1.0, 0.1, d) * 0.6 * (0.5 + texture2D(uNoise, vP.xz * 0.1 + q * 0.12 + vec2(0.0, -uTime * 0.03)).r); c = vec3(0.78, 0.86, 0.92); }
        else {
          float t = vSkin.y, fall = sqrt(t) * 2.4 - uTime * 0.62;
          float wander = (texture2D(uNoise, vec2(t * 0.35 + vSkin.z, uTime * 0.05)).r - 0.5) * 0.35 * t; // vannet spres og vrir seg nedover
          float s = texture2D(uNoise, vec2((vSkin.x + wander) * 0.3 + vSkin.z * 0.3, fall * 0.3)).r * 0.6 + texture2D(uNoise, vec2(vSkin.x * 1.3 + 0.4, fall * 0.34)).g * 0.4;
          float body = smoothstep(0.34, 0.62, s + 0.14 * (1.0 - t)), edge = smoothstep(1.0, 0.25 + 0.7 * s, abs(vSkin.x) + 0.12 * t);
          c = mix(vec3(0.2, 0.42, 0.5), vec3(0.95, 1.0, 1.0), body); a = edge * mix(0.5, 0.95, body) * smoothstep(0.0, 0.03, t);
        }
        gl_FragColor = vec4(tone(mix(throughAir(c * light, vP), c * light, 0.6)), a);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'kjempefoss'; mesh.renderOrder = 3;
  return mesh;
}
