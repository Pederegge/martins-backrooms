// Sjakten i Endless halls, bare på Quest 3: midt i gangene er taket borte, og du ser rett opp gjennom et hus uten slutt. En heis går opp og ned der oppe.
// Den står over de rutene som alt var uten tak, så du går akkurat der du gikk før. Alt er ett kall, og lyset ned på gulvet ett.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL, HEIGHT, cellIndex } from './bane.js';
import { shafts } from './gangformer.js';
import { rollB as roll } from './smaatt.js';

const REACH = 2;                       // ruter til hver side av midten
const [STOREY, STOREYS, DEEP] = [3.5, 13, 1.35]; // høyden på en etasje, hvor mange, og hvor bred svalgangen er
const LOW = HEIGHT + 0.12;

// Et åpent sted nær der du kommer inn, så alle ser den. Ingenting trekkes her, for gangene må bli like for alle.
export function site(bane, fallback) {
  const score = (c) => { let n = 0; for (let y = -REACH; y <= REACH; y++) for (let x = -REACH; x <= REACH; x++) if (bane.floorAt(c.x + x, c.y + y)) n += (x || y ? 1 : 2) + (bane.edge(true, c.x + x, c.y + y) || x === -REACH ? 0 : 1) + (bane.edge(false, c.x + x, c.y + y) || y === -REACH ? 0 : 1); return n - c.far * 0.6 - 7 * bane.things.filter((t) => t.type === 'lampe' && Math.max(Math.abs(t.x - c.x), Math.abs(t.y - c.y)) < 2).length; };
  return [...bane.inside].filter((c) => c.far > 3 && c.far < 12 && !bane.waterAt(c.x, c.y)).sort((a, b) => score(b) - score(a))[0] ?? fallback;
}
export const around = (bane, c) => new Set(bane.inside.concat(bane.cut).filter((q) => Math.max(Math.abs(q.x - c.x), Math.abs(q.y - c.y)) <= REACH).map((q) => cellIndex(q.x, q.y)));

const [WALL, SLAB, IRON, DOOR, LIFT, ROPE, LAMP, WEIGHT, EYES] = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const LAMPS = [-2.7, 0, 2.7];          // der dørene er langs en side

export function shaft(bane, c) {
  const [cx, cz, half] = [(c.x + 0.5) * CELL, (c.y + 0.5) * CELL, (REACH + 0.5) * CELL], top = LOW + STOREY * STOREYS;
  const [position, normal, skin, index] = [[], [], [], []];
  const quad = (a, b, d, e, n, kind, uv = [[0, 0], [0, 0], [0, 0], [0, 0]], seed = 0) => { const k = position.length / 3; [a, b, d, e].forEach((p, i) => { position.push(...p); normal.push(...n); skin.push(...uv[i], kind, seed); }); index.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const box = ([x, y, z], [w, h, d], kind, seed = 0, faces = 'xXyYzZ') => {
    const [a, b, e, f, g, i] = [x - w / 2, x + w / 2, y - h / 2, y + h / 2, z - d / 2, z + d / 2], uv = (u, v) => [[0, 0], [u, 0], [u, v], [0, v]];
    if (faces.includes('x')) quad([a, e, g], [a, e, i], [a, f, i], [a, f, g], [-1, 0, 0], kind, uv(d, h), seed); if (faces.includes('X')) quad([b, e, i], [b, e, g], [b, f, g], [b, f, i], [1, 0, 0], kind, uv(d, h), seed);
    if (faces.includes('y')) quad([a, e, g], [b, e, g], [b, e, i], [a, e, i], [0, -1, 0], kind, uv(w, d), seed); if (faces.includes('Y')) quad([a, f, i], [b, f, i], [b, f, g], [a, f, g], [0, 1, 0], kind, uv(w, d), seed);
    if (faces.includes('z')) quad([b, e, g], [a, e, g], [a, f, g], [b, f, g], [0, 0, -1], kind, uv(w, h), seed); if (faces.includes('Z')) quad([a, e, i], [b, e, i], [b, f, i], [a, f, i], [0, 0, 1], kind, uv(w, h), seed);
  };
  // Fire sider: vegg, svalgang, rekkverk og dører. along er langs siden, og inn er inn mot midten.
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2, [ix, iz] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))], [ax, az] = [-iz, ix];
    const at = (u, y, out) => [cx - ix * (half - out) + ax * u, y, cz - iz * (half - out) + az * u];
    const size = (u, h, out) => (ix ? [out, h, u] : [u, h, out]), put = (u, y, out, s, kind, seed, faces) => box(at(u, y, out), size(...s), kind, seed, faces);
    const inner = half - DEEP;
    for (let f = 0; f < STOREYS; f++) {
      const y = LOW + f * STOREY, seed = f + side * 20;
      quad(at(half, y, 0), at(-half, y, 0), at(-half, y + STOREY, 0), at(half, y + STOREY, 0), [ix, 0, iz], WALL, [[half, 0], [-half, 0], [-half, STOREY], [half, STOREY]], seed);
      const long = ix ? half * 2 : inner * 2; // to av sidene går helt ut i hjørnene
      put(0, y + 0.02, DEEP / 2, [long, 0.3, DEEP], SLAB, seed);
      put(0, y - 0.24, DEEP - 0.13, [inner * 2 + 0.26, 0.26, 0.24], SLAB, seed);
      for (const h of [0.55, 1.05]) put(0, y + 0.16 + h, DEEP - 0.06, [inner * 2, 0.055, 0.055], IRON, seed);
      for (let k = 0; k <= 5; k++) { const u = -inner + (k / 5) * inner * 2; if (k < 5 || side % 2) put(u, y + 0.7, DEEP - 0.06, [0.05, 1.05, 0.05], IRON, seed, 'xXzZ'); }
      for (const [k, u] of LAMPS.entries()) {
        const d = seed * 3 + k + 1;
        quad(at(u + 0.55, y + 0.17, 0.05), at(u - 0.55, y + 0.17, 0.05), at(u - 0.55, y + 2.35, 0.05), at(u + 0.55, y + 2.35, 0.05), [ix, 0, iz], DOOR, [[0.55, 0], [-0.55, 0], [-0.55, 2.18], [0.55, 2.18]], d);
        for (const s of [-1, 1]) put(u + s * 0.65, y + 1.3, 0.12, [0.2, 2.35, 0.24], SLAB, seed, 'xXzZ');
        put(u, y + 2.48, 0.14, [1.6, 0.24, 0.28], SLAB, seed);
      }
      if (roll(seed * 3.3) > 0.45) put(-inner * 0.62 + 0.3, y + STOREY / 2, 0.16, [0.14, STOREY, 0.14], IRON, seed, 'xXzZ'); // rør
    }
    // Skinnene heisen går i
    put(0, (LOW + top) / 2, DEEP + 0.02, [0.12, top - LOW, 0.1], IRON, side, 'xXzZ');
  }
  // Heisen: et bur av stål med en varm lampe i taket. Den flyttes i shaderen.
  const [w, h] = [2.1, 2.5];
  box([cx, 0, cz], [w, 0.14, w], LIFT); box([cx, h, cz], [w + 0.1, 0.2, w + 0.1], LIFT); box([cx, h + 0.32, cz], [0.7, 0.42, 1.1], LIFT); box([cx, h - 0.14, cz], [0.9, 0.06, 0.9], LAMP);
  for (const s of [-1, 1]) for (const t of [-1, 1]) box([cx + s * (w / 2 - 0.05), h / 2, cz + t * (w / 2 - 0.05)], [0.1, h, 0.1], LIFT, 0, 'xXzZ');
  for (const s of [-1, 1]) for (let k = -3; k <= 3; k++) { box([cx + k * 0.27, h / 2, cz + s * (w / 2 - 0.05)], [0.028, h, 0.028], LIFT, 0, 'xXzZ'); if (s < 0) box([cx + s * (w / 2 - 0.05), h / 2, cz + k * 0.27], [0.028, h, 0.028], LIFT, 0, 'xXzZ'); }
  for (const s of [-1, 1]) box([cx + s * 0.25, 0.5, cz], [0.05, 1, 0.05], ROPE, 0, 'xXzZ');
  box([cx, 0, cz - half + DEEP + 0.35], [1.1, 2, 0.3], WEIGHT); box([cx, 0.5, cz - half + DEEP + 0.35], [0.05, 1, 0.05], ROPE, 1, 'xXzZ');

  // Bunnen av heisen er et kors av bjelker med en plate i hver rute, og døra er et gitter.
  for (const s of [-1, 0, 1]) { box([cx + s * (w / 2 - 0.1), -0.14, cz], [0.16, 0.16, w + 0.14], LIFT); box([cx, -0.15, cz + s * (w / 2 - 0.1)], [w + 0.14, 0.12, 0.16], LIFT); }
  for (const s of [-1, 1]) { box([cx + s * (w / 2 + 0.2), h / 2, cz], [0.3, 0.34, 0.5], LIFT); box([cx + s * (w / 2 + 0.06), h / 2, cz], [0.08, h, 0.2], LIFT, 0, 'xXzZ'); }
  box([cx, -0.1, cz + 0.52], [0.34, 0.06, 0.34], LAMP);
  // Langt der oppe er det noe som ser ned.
  quad([cx - 5, top, cz - 5], [cx + 5, top, cz - 5], [cx + 5, top, cz + 5], [cx - 5, top, cz + 5], [0, -1, 0], EYES, [[-1, -1], [1, -1], [1, 1], [-1, 1]]);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3)); g.setAttribute('skin', new THREE.Float32BufferAttribute(skin, 4)); g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(cx, (LOW + top) / 2, cz), (top - LOW) / 2 + half);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uMid: { value: new THREE.Vector3(cx, LOW, cz) } },
    vertexShader: /* glsl */`
      attribute vec4 skin; uniform float uTime; varying vec3 vP, vN, vLamp; varying vec4 vSkin;
      void main() {
        float swing = sin(uTime * 0.13), lift = ${(LOW + 12).toFixed(1)} + 7.0 * swing, other = ${(LOW + 14).toFixed(1)} - 7.0 * swing; // den ene går opp når den andre går ned
        vec3 p = position; float k = skin.z;
        if (k > 3.5 && k < 4.5 || k > 5.5 && k < 6.5) p.y += lift; else if (k > 6.5 && k < 7.5) p.y += other; else if (k > 4.5 && k < 5.5) p.y = mix(skin.w > 0.5 ? other + 1.0 : lift + 2.9, ${top.toFixed(1)}, step(0.5, position.y));
        vP = p; vN = normal; vSkin = skin; vLamp = vec3(${cx.toFixed(1)}, lift + 1.9, ${cz.toFixed(1)});
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vN, vLamp; varying vec4 vSkin; uniform sampler2D uNoise; uniform vec3 uMid;
      ${look.FINISH}
      float pick(float n) { return fract(sin(n * 12.9898 + 4.1) * 43758.5453); }
      // Hva som lyser bak en dør: litt over halvparten er svarte, noen er kalde og få er varme.
      vec3 behind(float door) { float r = pick(door); vec3 c = r > 0.9 ? vec3(1.0, 0.46, 0.14) : r > 0.62 ? vec3(0.2, 0.62, 0.7) : vec3(0.0); float f = pick(door + 7.0); return c * (f > 0.8 ? 0.35 + 0.65 * step(0.25, texture2D(uNoise, vec2(uTime * 0.11, f)).r * 1.6 - 0.45) : 1.0); }
      void main() {
        vec3 n = normalize(vN), c; float k = floor(vSkin.z + 0.5), seed = floor(vSkin.w + 0.5), high = vP.y - uMid.y;
        vec4 big = texture2D(uNoise, (abs(n.y) > 0.5 ? vP.xz : vec2(vP.x + vP.z, vP.y)) * 0.11), fine = texture2D(uNoise, (abs(n.y) > 0.5 ? vP.xz : vec2(vP.x + vP.z, vP.y)) * 0.47);
        vec3 glow = vec3(0.0);
        if (k < 0.5) { // betong i store plater, med renn nedover
          vec2 q = vSkin.xy; float run = texture2D(uNoise, vec2(q.x * 0.35 + seed, vP.y * 0.03)).g;
          c = vec3(0.34, 0.35, 0.34) * (0.55 + 0.7 * big.r) * (1.0 - 0.45 * smoothstep(0.5, 0.7, run)) * (0.85 + 0.3 * fine.g);
          vec2 seam = abs(fract(vec2(q.x / 2.7 + 0.5, q.y / 1.75)) - 0.5); c *= 1.0 - 0.5 * smoothstep(0.488, 0.494, max(seam.x, seam.y * 0.99));
          for (int i = 0; i < 3; i++) { float u = float(i) * 2.7 - 2.7; vec2 d = (q - vec2(u, 1.25)) * vec2(1.0, 0.75); glow += behind(seed * 3.0 + float(i) + 1.0) * exp(-dot(d, d) * 0.9) * 0.5; }
          c *= mix(0.45, 1.0, smoothstep(0.0, 0.5, q.y) * smoothstep(${STOREY.toFixed(1)}, ${(STOREY - 0.9).toFixed(1)}, q.y)); // mørkt under svalgangen
        } else if (k < 1.5) {
          c = vec3(0.3, 0.31, 0.3) * (0.45 + 0.8 * big.g) * (0.75 + 0.5 * fine.r);
          if (n.y < -0.5) { // undersiden: forskalingsbord, skjøter og fukt
            vec2 q = vP.xz * vec2(2.2, 0.37); float odd = floor(q.x); q.y += odd * 0.37; vec2 f = abs(fract(q) - 0.5);
            c *= (0.72 + 0.5 * pick(odd * 3.1 + floor(q.y))) * (1.0 - 0.5 * smoothstep(0.455, 0.49, f.x)) * (1.0 - 0.45 * smoothstep(0.49, 0.497, f.y)) * (1.0 - 0.6 * smoothstep(0.5, 0.7, big.r));
          }
        }
        else if (k < 2.5) c = mix(vec3(0.07, 0.075, 0.08), vec3(0.3, 0.12, 0.05), smoothstep(0.42, 0.6, big.b * 0.5 + fine.r * 0.5));
        else if (k < 3.5) { // en døråpning. I noen få står det noen, og de er ikke der hele tiden
          vec3 light = behind(seed); vec2 q = vSkin.xy; float who = pick(seed + 31.0), there = step(0.5, who) * smoothstep(0.52, 0.5, fract(uTime * 0.021 + who * 3.0));
          vec2 m = q - vec2(0.05, 0.0); float torso = max(abs(m.x) - mix(0.17, 0.25, smoothstep(0.2, 1.25, m.y)) + 0.22 * smoothstep(1.3, 1.5, m.y), m.y - 1.5) * 5.0, body = min(length((m - vec2(0.015, 1.63)) / vec2(0.115, 0.155)) - 1.0, torso);
          c = light * (0.5 + 0.5 * smoothstep(2.3, 0.4, q.y)) * (0.75 + 0.35 * big.r) * smoothstep(0.56, 0.47, abs(q.x));
          c *= 1.0 - there * smoothstep(0.12, -0.05, body);
          c = mix(finish(c * 0.95), finish(c, vP, vec3(1.0)), 0.3) * exp(-max(high, 0.0) * 0.022);
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
          return;
        } else if (k > 5.5 && k < 6.5) { gl_FragColor = vec4(finish(vec3(1.5, 0.95, 0.5)), 1.0);
          #include <colorspace_fragment>
          return; }
        else if (k > 7.5) {
          vec2 q = vSkin.xy; float lid = smoothstep(0.0, 0.05, abs(fract(uTime * 0.13) - 0.5) - 0.015); vec3 e = vec3(0.0);
          for (int i = 0; i < 2; i++) { vec2 d = (q - vec2(float(i) * 0.62 - 0.31, 0.05)) / vec2(0.2, 0.11); d.y /= max(lid, 0.02); float r = length(d), slit = smoothstep(0.06, 0.16, abs(d.x + 0.25 * sin(uTime * 0.2)) + 0.1 * d.y * d.y); e += vec3(1.0, 0.45, 0.1) * (smoothstep(1.0, 0.75, r) * slit * (1.15 - 0.6 * r) + 0.16 * exp(-r * 1.3)) * lid; }
          gl_FragColor = vec4(finish(e * 0.8), 1.0);
          #include <colorspace_fragment>
          return;
        }
        else { c = vec3(0.13, 0.135, 0.14) * (0.6 + 0.8 * fine.r); c = mix(c, vec3(0.3, 0.13, 0.05), smoothstep(0.56, 0.68, texture2D(uNoise, (vP.xz + vP.y) * 0.9).b) * 0.6); }
        // Lyset: litt fra rommet under, litt kaldt langt ovenfra, og den varme lampa i heisen som glir forbi.
        vec3 to = vLamp - vP; float far = dot(to, to), face = max(dot(n, normalize(to)), 0.0);
        bool cage = k > 3.5 && k < 4.5;
        vec3 light = vec3(0.25, 0.26, 0.25) * exp(-max(high, 0.0) * 0.3) * (0.7 - 0.25 * n.y) + vec3(0.05, 0.1, 0.12) * (0.8 + 0.4 * n.y) + glow;
        light += vec3(1.0, 0.58, 0.24) * (cage ? (vP.y > vLamp.y + 0.5 ? 0.06 : vP.y < vLamp.y - 1.95 ? 0.16 + 0.9 * exp(-3.0 * length(vP.xz - vLamp.xz - vec2(0.0, 0.52))) : 0.75) : 9.0 * face / (2.5 + far));
        vec3 done = c * light * 2.4;
        gl_FragColor = vec4(mix(finish(done), finish(done, vP, light), 0.3) * mix(0.4, 1.0, exp(-max(high - 6.0, 0.0) * 0.045)), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'heissjakt'; mesh.userData.tall = true;
  // Lyset som faller ned på gulvet under.
  const ray = shafts([{ foot: [cx + 0.6, 0.03, cz - 0.4], head: [cx - 0.2, LOW + 7, cz + 0.2] }, { foot: [cx - 1.7, 0.03, cz + 1.5], head: [cx - 0.9, LOW + 6, cz + 0.7] }], false, 3);
  ray.userData.tall = true; ray.name = 'sjaktlys';
  for (const m of [mesh, ray]) m.userData.hall = (head) => { if (Math.max(Math.abs(head.x - cx), Math.abs(head.z - cz)) < half + 9) m.layers.enable(0); else m.layers.disable(0); };
  return [mesh, ray];
}
