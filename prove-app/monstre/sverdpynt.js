// Andre utseender på sverdet, fra pakkene i butikken. Sverdet er like langt, like sterkt og virker på samme måte.
// I stedet for delene som settes på, har hvert av dem seks lys. Ett tennes for hver del du har, så du fortsatt ser hvor sterkt det er.
// Skaftet er i origo, og bladet peker langs Y, som i klinge.js. Bladet strekkes når sverdet vokser, og derfor er det en egen form.
import * as THREE from 'three';
import { Kit, MIRROR, MIRROR_UNIFORMS, NOISE, lathe } from './klinge.js';

const ROOT = 0.05; // så langt over hånden begynner bladet
const [GOLD, STEEL, IRON, LEATHER, RED, CREAM, PINK, MINT, LEMON, METAL, DARK, ORANGE] = [
  [1.0, 0.6, 0.12], [0.72, 0.76, 0.82], [0.16, 0.17, 0.2], [0.2, 0.07, 0.035], [0.85, 0.03, 0.05], [0.95, 0.9, 0.8], [1.0, 0.3, 0.52], [0.25, 0.85, 0.62], [1.0, 0.8, 0.12], [0.45, 0.5, 0.58], [0.05, 0.06, 0.08], [1.0, 0.3, 0.03],
];
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// En form der noen av delene er lys. n er hvilken del av sverdet som tenner det.
class Lit extends Kit {
  constructor() { super(); this.lamp = []; }

  add(geometry, tint, more) { super.add(geometry, tint, more); while (this.lamp.length < this.position.length / 3) this.lamp.push(0); return this; }

  light(n, geometry, tint, more) { super.add(geometry, tint, more); while (this.lamp.length < this.position.length / 3) this.lamp.push(n); return this; }

  mesh(material) { const m = super.mesh(material); m.geometry.setAttribute('lamp', new THREE.Float32BufferAttribute(this.lamp, 1)); return m; }
}

const ball = (r, n = 14) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7));

// En flat form med skarp egg. points er omrisset.
function flat(points, deep, bevel) {
  const s = new THREE.Shape(new THREE.SplineCurve(points.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(points.length * 6));
  return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelThickness: deep, bevelSize: bevel, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -deep / 2);
}

// Et rør med striper som snor seg langs det.
function striped(kit, path, r, tints, twist, rows = 60, sides = 16) {
  const curve = new THREE.CatmullRomCurve3(path.map((p) => V(...p)));
  const { normals, binormals } = curve.computeFrenetFrames(rows);
  const at = (i, k) => {
    const [c, t] = [curve.getPointAt(k / rows), (i / sides) * 2 * Math.PI + k * twist];
    return c.addScaledVector(normals[k], Math.cos(t) * r).addScaledVector(binormals[k], Math.sin(t) * r);
  };
  tints.forEach((tint, n) => {
    const position = [];
    const normal = [];
    for (let k = 0; k < rows; k++) for (let i = 0; i < sides; i++) if (Math.floor((i / sides) * tints.length) === n) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const p = at(i + a, k + b);
      position.push(...p.toArray());
      normal.push(...p.sub(curve.getPointAt((k + b) / rows)).divideScalar(r).toArray());
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
    kit.add(g, tint);
  });
}

// colour er skinnet fra det når det får kraft, og shine er hvor blankt det er.
export const LOOKS = {
  sabel: {
    colour: [1.0, 0.62, 0.18], shine: 1,
    blade(k) { // bred og litt krum, med seks rubiner langs ryggen
      k.add(flat([[-0.024, 0], [-0.036, 0.25], [-0.034, 0.5], [-0.014, 0.78], [0.03, 1], [0.042, 0.93], [0.048, 0.76], [0.044, 0.5], [0.032, 0.25], [0.024, 0]], 0.0045, 0.0045), STEEL);
      for (const z of [-1, 1]) {
        k.add(flat([[-0.02, 0.02], [-0.03, 0.3], [-0.027, 0.52], [-0.009, 0.76], [0.002, 0.76], [-0.012, 0.52], [-0.013, 0.3], [-0.008, 0.02]], 0.001, 0.001), GOLD, { at: [0, 0, z * 0.0068] });
        for (let i = 0; i < 6; i++) k.light(i + 1, new THREE.OctahedronGeometry(0.0105, 1), RED, { at: [0.012 + 0.004 * Math.sin(i), 0.12 + i * 0.105, z * 0.0072], size: [0.8, 1.35, 0.5] });
      }
    },
    hilt(k) {
      k.add(lathe(Array.from({ length: 25 }, (_, i) => [0.0135 + 0.002 * Math.abs(Math.sin((i * Math.PI) / 3)), -0.125 + i * 0.0056]), 14), LEATHER);
      k.add(ball(0.023), GOLD, { at: [0, -0.142, 0] });
      k.add(lathe([[0.012, 0.012], [0.05, 0.016], [0.062, 0.03], [0.058, 0.034], [0.03, 0.026], [0.014, 0.05]], 26), GOLD, { size: [1.15, 1, 0.8] });
      k.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.058, 0.024, 0], [0.075, -0.03, 0], [0.062, -0.1, 0], [0.012, -0.142, 0]].map((p) => V(...p))), 26, 0.0068, 8), GOLD);
      k.add(ball(0.0135), GOLD, { at: [-0.07, 0.027, 0] });
    },
  },
  sukkerstav: {
    colour: [1.0, 0.35, 0.6], shine: 0.35,
    blade(k) { // en polkagris med krok i enden, og seks sukkertøy
      striped(k, [[0, -0.03, 0], [0, 0.3, 0], [0, 0.6, 0], [0, 0.82, 0], [0.012, 0.93, 0], [0.055, 0.985, 0], [0.105, 0.965, 0], [0.125, 0.9, 0], [0.122, 0.85, 0]], 0.027, [RED, CREAM, CREAM, MINT, RED, CREAM, CREAM, CREAM], 0.3, 72);
      k.add(ball(0.0275), CREAM, { at: [0.122, 0.849, 0] });
      for (let i = 0; i < 6; i++) { const a = i * 2.1; k.light(i + 1, ball(0.0165), [PINK, LEMON, MINT][i % 3], { at: [Math.cos(a) * 0.029, 0.09 + i * 0.12, Math.sin(a) * 0.029] }); }
    },
    hilt(k) {
      k.add(lathe([[0, -0.14], [0.016, -0.138], [0.0165, 0.02], [0, 0.022]], 16), CREAM);
      for (let i = 0; i < 6; i++) k.add(new THREE.TorusGeometry(0.0168, 0.0042, 8, 20), i % 2 ? PINK : RED, { at: [0, -0.115 + i * 0.022, 0], turn: [Math.PI / 2, 0, 0] });
      k.add(ball(0.027), PINK, { at: [0, -0.15, 0] });
      // Sløyfa er hjaltet.
      for (const m of [-1, 1]) {
        k.add(ball(0.04, 18), PINK, { at: [m * 0.052, 0.034, 0], turn: [0, 0, m * 0.25], size: [1.05, 0.72, 0.42] });
        k.add(flat([[0, 0], [m * 0.02, -0.03], [m * 0.055, -0.07], [m * 0.03, -0.078], [m * 0.004, -0.03]], 0.003, 0.002), RED, { at: [0, 0.03, 0.022] });
      }
      k.add(ball(0.022), RED, { at: [0, 0.034, 0], size: [1.1, 1.05, 1.55] });
    },
  },
  kretsblad: {
    colour: [0.1, 1.0, 0.95], shine: 0.75,
    blade(k) { // en kantete metallklinge med seks lysende felter i kjernen
      const outline = (w, top, cut) => new THREE.Shape([[-w, 0], [w, 0], [w, top - cut], [w - cut * 0.8, top], [-w, top - cut * 1.6]].map(([x, y]) => new THREE.Vector2(x, y)));
      const slab = (w, top, cut, deep, bevel) => new THREE.ExtrudeGeometry(outline(w, top, cut), { depth: deep, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1 }).translate(0, 0, -deep / 2);
      k.add(slab(0.036, 0.995, 0.05, 0.006, 0.004), METAL);
      k.add(slab(0.019, 0.9, 0.02, 0.012, 0.002), DARK, { at: [0, 0.03, 0] });
      for (const z of [-1, 1]) for (let i = 0; i < 6; i++) k.light(i + 1, new THREE.BoxGeometry(0.02, 0.115, 0.003), [0.1, 0.9, 0.85], { at: [0, 0.115 + i * 0.136, z * 0.0088] });
      for (const m of [-1, 1]) for (let i = 0; i < 5; i++) k.add(new THREE.BoxGeometry(0.007, 0.05, 0.02), i % 2 ? DARK : ORANGE, { at: [m * 0.038, 0.1 + i * 0.17, 0] });
    },
    hilt(k) {
      k.add(lathe([[0, -0.135], [0.017, -0.133], [0.017, 0.012], [0, 0.014]], 8), DARK);
      for (let i = 0; i < 7; i++) k.add(new THREE.CylinderGeometry(0.0195, 0.0195, 0.008, 8), METAL, { at: [0, -0.118 + i * 0.019, 0] });
      k.add(new THREE.CylinderGeometry(0.024, 0.02, 0.028, 8), ORANGE, { at: [0, -0.146, 0] });
      k.add(new THREE.BoxGeometry(0.19, 0.034, 0.042), METAL, { at: [0, 0.034, 0] });
      for (const m of [-1, 1]) { k.add(new THREE.BoxGeometry(0.036, 0.05, 0.05), ORANGE, { at: [m * 0.098, 0.036, 0] }); k.add(new THREE.CylinderGeometry(0.012, 0.012, 0.058, 12), DARK, { at: [m * 0.098, 0.036, 0], turn: [Math.PI / 2, 0, 0] }); }
      for (const z of [-1, 1]) k.light(1, new THREE.CylinderGeometry(0.0125, 0.0125, 0.004, 18), [0.1, 0.9, 0.85], { at: [0, 0.034, z * 0.022], turn: [Math.PI / 2, 0, 0] });
    },
  },
};

const material = (uniforms, shine) => new THREE.ShaderMaterial({
  uniforms: { ...MIRROR_UNIFORMS, ...uniforms, uShine: { value: shine } },
  vertexShader: `attribute vec3 tint; attribute float lamp; varying vec3 vTint, vAt, vN, vWorld; varying float vLamp;
    void main() { vTint = tint; vLamp = lamp; vAt = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: /* glsl */`
    uniform float uTime, uPower, uFlash, uShine; uniform vec3 uColour; varying vec3 vTint, vAt, vN, vWorld; varying float vLamp; ${NOISE} ${MIRROR}
    void main() {
      vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), r = reflect(-view, n);
      vec3 seen = room(r);
      float grain = 0.86 + 0.28 * cloud(vec2(vAt.x * 160.0 + vAt.z * 90.0, vAt.y * 60.0));
      // Det blanke speiler rommet i sin egen farge. Det matte er lyst av seg selv, med et lite glimt.
      vec3 c = vTint * mix(0.36 + 0.24 * n.y + 0.5 * dot(seen, vec3(0.33)), 0.0, uShine) + mix(vec3(0.5), vTint * 1.7 * grain, uShine) * seen * mix(0.35, 1.0, uShine) + vTint * 0.13 * uShine * (1.0 + n.y);
      if (vLamp > 0.5) {
        float on = clamp(uPower - vLamp + 1.0, 0.0, 1.0);
        c = vTint * mix(0.1, 1.15 + 0.25 * sin(uTime * 3.0 - vLamp * 0.9), on) + 0.25 * seen;
      }
      c += uColour * uFlash * 0.35;
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
});

// Bladet og skaftet i dette utseendet. uniforms er de samme som på sverdet, så lysene følger kraften.
export function swordLook(id, uniforms) {
  const { shine, colour, ...build } = LOOKS[id];
  const paint = material(uniforms, shine);
  const [blade, hilt] = ['blade', 'hilt'].map((name) => { const k = new Lit(); build[name](k); return k.mesh(paint); });
  blade.position.y = ROOT;
  return { blade, hilt, colour };
}
