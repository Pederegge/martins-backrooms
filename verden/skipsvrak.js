// Skipet som står på grunn utenfor stranden ved ruinbyen, bare på Quest 3. Det er brukket på midten, og båten deres går rett forbi skroget.
// Alt er ett kall, og rust, plater, vinduer og navnet regnes ut i shaderen. Ingenting av det kan røres.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';
import { rollB as roll, smooth } from './smaatt.js';
import { shared } from './flater.js';

const [X, Z, LONG, TALL, WIDE] = [66, -14, 88, 21, 9];  // baugen, og hvor langt, høyt og bredt det er til hver side
const BREAK = 47;                                       // meter bak baugen der det er brukket
const [STEEL, PLAIN, GLASS, INSIDE] = [0, 1, 2, 3];

// Navnet på baugen, i slitt maling.
function name() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 64 }), pen = canvas.getContext('2d');
  pen.fillStyle = '#000'; pen.fillRect(0, 0, 512, 64);
  pen.fillStyle = '#fff'; pen.font = '900 54px "Arial Black", Impact, sans-serif'; pen.textBaseline = 'middle'; pen.textAlign = 'center';
  pen.fillText('BANANA QUEEN', 256, 35, 500);
  return new THREE.CanvasTexture(canvas);
}

export function shipwreck() {
  const [position, normal, tint, skin, index] = [[], [], [], [], []];
  const v = new THREE.Vector3(), turn = new THREE.Matrix3();
  // De to halvdelene heller hver sin vei.
  const place = new THREE.Matrix4().makeTranslation(X, -1.6, Z).multiply(new THREE.Matrix4().makeRotationY(0.13)); // hekken litt inn mot båtens vei, så du ser hele siden
  const fore = place.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0, -BREAK)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.075, 0, 0.1))).multiply(new THREE.Matrix4().makeTranslation(0, 0, BREAK));
  const aft = place.clone().multiply(new THREE.Matrix4().makeTranslation(0.6, -1.2, -BREAK - 3)).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.06, -0.05, 0.03))).multiply(new THREE.Matrix4().makeTranslation(0, 0, BREAK));
  const pour = (g, half, color, kind = PLAIN, uv = null) => {
    const first = position.length / 3, [p, n] = [g.attributes.position, g.attributes.normal]; turn.getNormalMatrix(half);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      tint.push(...color); skin.push(...(uv ? uv(x, y, z, i) : [z, y]), kind);
      v.set(x, y, z).applyMatrix4(half); position.push(v.x, v.y, v.z);
      v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize(); normal.push(v.x, v.y, v.z);
    }
    for (const i of g.index.array) index.push(i + first);
  };
  const box = (half, [x, y, z], [w, h, d], color, kind, lean = [0, 0]) => pour(new THREE.BoxGeometry(w, h, d).rotateX(lean[0]).rotateZ(lean[1]).translate(x, y, z), half, color, kind);
  const pole = (half, a, b, r, color) => { const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)], g = new THREE.CylinderGeometry(r * 0.7, r, p.distanceTo(q), 7, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), q.clone().sub(p).normalize())).translate(...p.clone().add(q).multiplyScalar(0.5).toArray()); pour(g, half, color); };
  // Skroget. t er hvor langt bak baugen, og h hvor høyt opp på siden.
  const beam = (t, h) => { const full = smooth(-2, 30, t) ** 0.8 * (1 - 0.35 * smooth(74, LONG, t)); return WIDE * full * (0.18 + 0.82 * Math.min(1, h) ** (0.35 + 0.9 * (1 - smooth(0, 30, t)))); };
  const rail = (t) => TALL + 4.2 * (1 - smooth(0, 26, t)) ** 2;
  const rake = (t, h) => t - 5.5 * h ** 1.6 * (1 - smooth(0, 22, t)); // stevnen faller framover
  const shell = (half, from, to, many) => {
    for (const s of [-1, 1]) {
      const g = new THREE.PlaneGeometry(1, 1, many, 9), p = g.attributes.position, along = [];
      for (let i = 0; i < p.count; i++) {
        const u = p.getX(i) + 0.5, h = p.getY(i) + 0.5, torn = (e) => 2.6 * (roll(Math.round(h * 9) * 3.7 + e * 11) - 0.3);
        const t = from + (to - from) * u + (to === BREAK && u > 0.999 ? torn(1) : 0) - (from === BREAK && u < 0.001 ? torn(2) : 0), dent = 0.5 * Math.sin(t * 0.37 + h * 3) * Math.sin(t * 0.91) * smooth(6, 20, t);
        along.push([t, h * rail(t)]); p.setXYZ(i, s * (beam(t, h) - 0.4 * Math.max(0, dent)), h * rail(t), -rake(t, h));
      }
      if (s > 0) g.index.array.reverse();
      g.computeVertexNormals(); { const n = g.attributes.normal; let w = 0; for (let i = 0; i < n.count; i++) w += n.getX(i) * s; if (w < 0) { for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); } }
      pour(g, half, [0.15, 0.215, 0.23], STEEL, (x, y, z, i) => along[i]);
    }
    // Dekket, litt under rekka.
    const g = new THREE.PlaneGeometry(1, 1, 2, Math.round(many / 2)), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const t = from + (to - from) * (p.getY(i) + 0.5); p.setXYZ(i, p.getX(i) * 2 * beam(t, 0.94), rail(t) * 0.94, -rake(t, 0.94)); n.setXYZ(i, 0, 1, 0); }
    pour(g, half, [0.24, 0.12, 0.07]);
  };
  shell(fore, 0, BREAK, 26); shell(aft, BREAK, LONG, 20);
  // Bruddet: mørkt innvendig, dekk etter dekk, og spantene som stikker ut.
  const [rust, white, red, dark] = [[0.2, 0.1, 0.06], [0.62, 0.57, 0.48], [0.5, 0.09, 0.05], [0.02, 0.022, 0.025]];
  for (const [half, t, s] of [[fore, BREAK - 2.2, -1], [aft, BREAK + 2.4, 1]]) {
    box(half, [0, TALL * 0.46, -t], [WIDE * 1.9, TALL * 0.88, 0.3], dark, INSIDE);
    for (let k = 1; k < 5; k++) box(half, [0, k * 4, -t + s * 1.1], [WIDE * (1.5 + 0.09 * k), 0.35, 3.2 + roll(k + t) * 2], rust);
    for (let k = 0; k < 4; k++) for (const q of [-1, 1]) pole(half, [q * WIDE * 0.72, 1, -t + s * (1 + k * 1.1)], [q * (WIDE - 0.4), TALL * (0.55 + 0.3 * roll(k * 3 + q + t)), -t + s * (1.3 + k * 1.1)], 0.3, rust);
  }
  // Overbygget bak, med vinduer på rekke, og skorsteinen.
  for (let k = 0; k < 4; k++) {
    const [w, d, y] = [15.5 - k * 1.7, 15 - k * 2.2, TALL - 1 + k * 3.5];
    box(aft, [0, y + 1.7, -76], [w, 3.5, d], white, GLASS); box(aft, [0, y + 3.45, -76], [w + 1.3, 0.3, d + 1.6], rust);
  }
  box(aft, [0, TALL + 12.2, -71.6], [19, 0.5, 2.4], white); // broa stikker ut på begge sider
  { const g = new THREE.CylinderGeometry(1.9, 2.3, 7.5, 14).rotateX(-0.12).translate(0, TALL + 16.4, -79); pour(g, aft, red); pour(new THREE.CylinderGeometry(2.02, 2.05, 1.6, 14).rotateX(-0.12).translate(0, TALL + 19.2, -79.35), aft, dark); pour(new THREE.CylinderGeometry(2.12, 2.16, 1.1, 14).rotateX(-0.12).translate(0, TALL + 16.9, -79.05), aft, [0.95, 0.66, 0.1]); }
  // Kranene, og lasten som har sklidd.
  for (const [t, lean] of [[19, 0.05], [34, -0.06]]) {
    pole(fore, [0, TALL - 1, -t], [lean * 20, TALL + 19, -t + 0.6], 0.62, rust); pole(fore, [-4, TALL + 13.5, -t], [4.4, TALL + 14.2, -t], 0.25, rust);
    pole(fore, [0, TALL + 2, -t], [-9.5, TALL + 13, -t - 5], 0.3, rust); pole(fore, [0.4, TALL + 2, -t], [6.5, TALL + 15, -t + 6], 0.3, rust);
    pole(fore, [-9.5, TALL + 13, -t - 5], [lean * 18, TALL + 18, -t], 0.06, dark); pole(fore, [-9.5, TALL + 13, -t - 5], [-9.7, TALL + 3.5, -t - 5], 0.06, dark);
  }
  const paints = [[0.5, 0.1, 0.05], [0.1, 0.24, 0.34], [0.62, 0.4, 0.06], [0.14, 0.27, 0.16]];
  for (let i = 0; i < 11; i++) { const row = i % 3, up = i > 7 ? 1 : 0, t = 24 + Math.floor((i % 8) / 2) * 3 + up * 3 + roll(i); box(fore, [-5.6 + row * 3.6 - up, TALL + 0.9 + up * 2.6, -t], [3, 2.6, 6], paints[i % 4], STEEL, [0, i % 4 === 1 ? 0.14 : 0.01]); }
  box(aft, [-7.4, TALL - 0.6, -60], [3, 2.6, 6], paints[2], STEEL, [0.1, 0.55]);
  for (let i = 0; i < 11; i++) { const t = 3 + i * 4, [a, b] = [beam(t, 1), beam(t + 4, 1)]; pole(fore, [-a, rail(t), -rake(t, 1)], [-a, rail(t) + 1.2, -rake(t, 1)], 0.07, rust); pole(fore, [-a, rail(t) + 1.15, -rake(t, 1)], [-b, rail(t + 4) + (i === 6 ? 0.1 : 1.15), -rake(t + 4, 1)], 0.06, rust); }
  // Ankeret og kjettingen på siden mot deg.
  { const t = 8, x = (h) => -beam(t, h / rail(t)) - 0.35, z = (h) => -rake(t, h / rail(t)); pour(new THREE.TorusGeometry(0.85, 0.28, 6, 14).rotateY(Math.PI / 2).translate(x(18), 18, z(18)), fore, rust);
    pole(fore, [x(18) - 0.1, 18, z(18)], [x(11) - 0.7, 11, z(11)], 0.16, dark); pole(fore, [x(11) - 0.7, 11.2, z(11)], [x(11) - 0.8, 6.6, z(11)], 0.3, rust);
    pour(new THREE.TorusGeometry(1.7, 0.34, 6, 12, Math.PI).rotateZ(Math.PI).rotateY(Math.PI / 2).translate(x(11) - 0.8, 8, z(11)), fore, rust); }
  // Banken det står på.
  { const g = new THREE.PlaneGeometry(1, 1, 18, 12).rotateX(-Math.PI / 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const [a, b] = [p.getX(i) * 2, p.getZ(i) * 2], r = Math.hypot(a, b); p.setXYZ(i, X - 5 + a * 17, 2.1 * (1 - r * r) * (0.7 + 0.6 * roll(Math.round(a * 5) + Math.round(b * 4) * 7)) - 0.5, Z - 4 + b * 20); } g.computeVertexNormals(); pour(g, new THREE.Matrix4(), [0.34, 0.26, 0.18]); }

  const g = new THREE.BufferGeometry();
  for (const [key, list] of Object.entries({ position, normal, tint, skin })) g.setAttribute(key, new THREE.Float32BufferAttribute(list, 3));
  g.setIndex(index); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uName: { value: name() } }, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      attribute vec3 tint, skin; varying vec3 vP, vN, vTint, vSkin;
      void main() { vP = position; vN = normal; vTint = tint; vSkin = skin; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`
      varying vec3 vP, vN, vTint, vSkin; uniform sampler2D uNoise, uName;
      ${DUSTY}
      float line(float a, float wide) { float w = fwidth(a) + 0.0001; return smoothstep(wide + w, wide, abs(fract(a) - 0.5)) * min(1.0, wide * 3.0 / w); }
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vP); if (!gl_FrontFacing) n = -n;
        vec2 q = vSkin.xy; vec3 c = vTint; float kind = floor(vSkin.z + 0.5);
        vec4 big = texture2D(uNoise, q * vec2(0.023, 0.03)), fine = texture2D(uNoise, q * 0.17);
        float run = texture2D(uNoise, vec2(q.x * 0.19, q.y * 0.012)).g * 0.6 + texture2D(uNoise, vec2(q.x * 0.55, q.y * 0.03)).r * 0.4; // rust som har rent nedover
        vec3 rust = mix(vec3(0.17, 0.06, 0.025), vec3(0.5, 0.21, 0.07), fine.r);
        float old = smoothstep(0.42, 0.57, big.r * 0.45 + run * 0.4 + fine.g * 0.15);
        if (kind < 0.5 && vSkin.x >= 0.0) { // skroget
          float low = 7.2 + 0.5 * (fine.r - 0.5);
          c = mix(vec3(0.36, 0.075, 0.04), c, smoothstep(low - 0.1, low + 0.1, q.y));                         // rødt under vannlinja
          c = mix(c, vec3(0.7, 0.66, 0.56), smoothstep(0.34, 0.28, abs(q.y - 7.9)) * step(0.4, fine.b + 0.1)); // hvit stripe
          c = mix(c, vec3(0.06, 0.09, 0.05), smoothstep(5.0, 1.5, q.y + 2.0 * big.g) * 0.75);                 // tang og skjell nederst
          vec2 at = vec2(1.0 - (q.x - 9.0) / 24.0, (q.y - 14.9) / 3.4);
          float letters = all(greaterThan(at, vec2(0.0))) && all(lessThan(at, vec2(1.0))) ? texture2D(uName, at).r : 0.0;
          c = mix(c, rust, old * 0.92);
          c = mix(c, vec3(0.86, 0.8, 0.66), smoothstep(0.35, 0.65, letters) * smoothstep(0.7, 0.45, fine.r * 0.5 + old * 0.35));
          float odd = mod(floor(q.y / 1.9), 2.0);
          float plate = fract(sin(dot(floor(vec2(q.x / 6.1 + odd * 0.37, q.y / 1.9)), vec2(12.9, 78.2))) * 43758.5);
          c *= 0.84 + 0.3 * plate;
          c *= 1.0 - 0.26 * max(line(q.y / 1.9 + 0.5, 0.014), 0.5 * line(q.x / 6.1 + odd * 0.37 + 0.5, 0.005));
          float drip = smoothstep(0.56, 0.7, texture2D(uNoise, vec2(q.x * 0.9, q.y * 0.02 + floor(q.x / 6.1))).r) * smoothstep(0.0, 9.0, 21.0 - q.y); c = mix(c, rust * 0.8, drip * 0.55); // renn fra rekka
        } else if (kind < 2.5) {
          c = mix(c, rust, old * (kind > 1.5 ? 0.6 : 0.75)) * (0.75 + 0.5 * fine.g);
          if (kind > 1.5 && abs(n.y) < 0.5) { // vinduer i overbygget
            vec2 w = vec2(fract((abs(n.x) > 0.5 ? vP.z : vP.x) / 1.9), fract((q.y - ${(TALL - 1).toFixed(1)}) / 3.5));
            float pane = smoothstep(0.24, 0.2, abs(w.x - 0.5)) * smoothstep(0.17, 0.14, abs(w.y - 0.52));
            c = mix(c, vec3(0.015, 0.02, 0.025), pane);
          }
        } else c *= 0.6 + 0.8 * fine.r;
        float foot = vP.y - 0.35 - 0.3 * sin(uTime * 0.9 + vP.z * 0.3 + vP.x * 0.2);
        c *= mix(0.3, 1.0, smoothstep(0.0, 1.0 + 2.4 * (1.0 - abs(n.y)), foot));                                                        // vått der bølgene når
        vec3 light = uSoft * (0.95 + 0.4 * n.y) + uSunny * (kind > 2.5 ? 0.0 : max(dot(n, uWay), 0.0)) + uSunny * 0.06 * max(0.4 - n.y, 0.0) + uBolt * vec3(0.5, 0.6, 0.7);
        c *= light * 1.5;
        c += uSunny * 0.1 * pow(max(dot(reflect(-uWay, n), v), 0.0), 12.0) * (1.0 - old) * (kind > 2.5 ? 0.0 : 1.0);
        c = mix(c, (uSoft + uSunny * 0.25) * 1.3, smoothstep(0.9, 0.1, foot) * smoothstep(-1.2, -0.3, foot) * smoothstep(0.35, 0.6, texture2D(uNoise, vP.xz * 0.4 + uTime * 0.03).r + 0.1) * 0.8 * (1.0 - abs(n.y))); // skum
        gl_FragColor = vec4(tone(mix(throughAir(c, vP), c, 0.2 + 0.3 * smoothstep(-1.0, 7.0, vP.y))), 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'skipsvrak';
  return mesh;
}
