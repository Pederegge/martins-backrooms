// Blekksprutmonsteret i stormen, slik Martin tegnet det: hode med to store øyne, digre tenner, lang kropp og armer med sugekopper.
// Dette er en enkel utgave. Den bestemmer ikke noe selv, men setter armene der stormen sier de skal være.
import * as THREE from 'three';
import { DUSTY, air } from './ruinlys.js';

const SKIN = /* glsl */`
  float cell(vec2 p) { return fract(sin(dot(floor(p), vec2(41.3, 289.1))) * 43758.5); }
  vec3 hide(vec2 uv, float pale) {
    vec3 violet = vec3(0.2, 0.045, 0.34), blue = vec3(0.03, 0.09, 0.42), deep = vec3(0.012, 0.018, 0.09), nut = vec3(0.42, 0.62, 0.26);
    float a = 0.5 + 0.5 * sin(uv.x * 6.283 + 3.0 * sin(uv.y * 9.0)), b = 0.5 + 0.5 * sin(uv.y * 23.0 + 2.0 * sin(uv.x * 12.566));
    vec3 c = mix(mix(violet, blue, a), deep, 0.55 * b);
    vec2 g = uv * vec2(14.0, 26.0); vec2 f = fract(g) - 0.5;
    float spot = smoothstep(0.32, 0.18, length(f)) * step(0.86, cell(g));
    return mix(c, nut, spot * 0.7 + pale);
  }`;
const wetLight = /* glsl */`
  vec3 wet(vec3 c, vec3 n, vec3 p, float shine) {
    vec3 v = normalize(cameraPosition - p);
    vec3 l = lightOn(n) * 1.5 + 0.1 * uSoft;
    vec3 o = c * l + (uSunny + uSoft * 2.0 + uBolt) * pow(max(dot(reflect(-uWay, n), v), 0.0), 26.0) * shine;
    o += (uSoft * 1.3 + uBolt * 0.4) * pow(1.0 - max(dot(n, v), 0.0), 3.0) * vec3(0.5, 0.45, 0.8);
    return tone(throughAir(o, p));
  }`;

function solid(fragment, uniforms = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, ...uniforms }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 vN, vP; varying vec2 vUv; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; vN = mat3(modelMatrix) * normal; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vP; varying vec2 vUv; ${DUSTY} ${SKIN} ${wetLight} void main() { vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; ${fragment}
      #include <colorspace_fragment>
    }`,
  });
}

// En arm fra skulderen til tuppen. Bøyen regnes ut i skjermkortet, fra fire punkter.
function arm(material) {
  const [along, around] = [26, 9];
  const g = new THREE.BufferGeometry();
  const at = [];
  const index = [];
  for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) {
    at.push(j / along, i / around, 0);
    if (j < along && i < around) { const k = j * (around + 1) + i; index.push(k, k + 1, k + around + 1, k + 1, k + around + 2, k + around + 1); }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setIndex(index);
  const m = new THREE.Mesh(g, material);
  m.frustumCulled = false;
  return m;
}

const armMaterial = () => new THREE.ShaderMaterial({
  uniforms: { ...air, uA: { value: new THREE.Vector3() }, uB: { value: new THREE.Vector3() }, uC: { value: new THREE.Vector3() }, uD: { value: new THREE.Vector3() }, uSpit: { value: 0 } },
  side: THREE.DoubleSide,
  vertexShader: /* glsl */`
    uniform vec3 uA, uB, uC, uD; uniform float uTime, uSpit; varying vec3 vN, vP; varying vec2 vUv; varying float vUnder;
    vec3 curve(float t) { float s = 1.0 - t; return s * s * s * uA + 3.0 * s * s * t * uB + 3.0 * s * t * t * uC + t * t * t * uD; }
    void main() {
      float t = position.x, a = position.y * 6.28318;
      vec3 c = curve(t), way = normalize(curve(min(t + 0.02, 1.0)) - curve(max(t - 0.02, 0.0)) + 1e-4);
      vec3 side = normalize(cross(way, vec3(0.13, 1.0, 0.21))), up = cross(side, way);
      c += (side * sin(uTime * 1.6 + t * 9.0) + up * cos(uTime * 1.3 + t * 7.0)) * 0.5 * t * (1.0 - t) * 4.0;
      float r = mix(1.35, 0.2, pow(t, 0.75)) * (1.0 + uSpit * 0.9 * exp(-pow((t - 0.93) * 11.0, 2.0)));
      vN = side * cos(a) + up * sin(a); vP = c + vN * r; vUv = vec2(position.y, t * 2.4); vUnder = -sin(a);
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform float uSpit; varying vec3 vN, vP; varying vec2 vUv; varying float vUnder;
    ${DUSTY} ${SKIN} ${wetLight}
    void main() {
      vec3 n = normalize(vN);
      vec3 c = hide(vUv, 0.0);
      float under = smoothstep(0.35, 0.75, vUnder);
      c = mix(c, vec3(0.3, 0.2, 0.42), under);
      // Sugekoppene, to rader på undersiden.
      vec2 q = vec2((vUv.x - 0.75) * 9.0, vUv.y * 15.0); q.y += step(0.0, q.x) * 0.5;
      vec2 f = vec2(abs(q.x) - 0.6, fract(q.y) - 0.5);
      float r = length(f * vec2(1.0, 0.85));
      float cup = under * smoothstep(0.46, 0.4, r);
      c = mix(c, mix(vec3(0.05, 0.02, 0.1), vec3(0.62, 0.74, 0.5), smoothstep(0.16, 0.28, r)), cup);
      vec3 o = wet(c, n, vP, 0.7);
      o += vec3(0.2, 0.75, 0.05) * uSpit * smoothstep(1.9, 2.4, vUv.y) * uDim;
      gl_FragColor = vec4(o, 1.0);
      #include <colorspace_fragment>
    }`,
});

export const ARMS = 8;

export function placeholderKraken() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const skin = solid('gl_FragColor = vec4(wet(hide(vUv, 0.0), n, vP, 0.6), 1.0);');
  const pale = solid('gl_FragColor = vec4(wet(vec3(0.8, 0.76, 0.6) * (0.5 + 0.5 * vUv.y), n, vP, 0.5), 1.0);');
  const dark = solid('gl_FragColor = vec4(wet(vec3(0.05, 0.005, 0.02), n, vP, 0.3), 1.0);');
  const add = (g, m, parent = body) => { const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; parent.add(mesh); return mesh; };
  // Kroppen: smal nede, bred ved kjeven, og en lang spiss bakover på hodet.
  const shape = [[2.9, -6], [2.7, 0], [2.5, 4], [2.9, 8], [3.9, 11], [4.5, 13.6], [4.4, 16], [3.7, 18.4], [2.5, 20.6], [1.2, 22.4], [0.05, 23.6]].map(([r, y]) => new THREE.Vector2(r, y));
  const trunk = new THREE.LatheGeometry(new THREE.SplineCurve(shape).getPoints(30), 26);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const lean = Math.max(0, y - 16) ** 1.5 * 0.13; // toppen av hodet henger bakover
    const lump = 1 + 0.05 * Math.sin(p.getX(i) * 2.1 + y * 1.3) * Math.sin(p.getZ(i) * 1.9);
    p.setXYZ(i, p.getX(i) * lump, y, p.getZ(i) * lump - lean);
  }
  trunk.computeVertexNormals();
  add(trunk, skin);
  // Øynene: store og gule med en smal, loddrett pupill.
  const eyeMaterial = solid(/* glsl */`
    vec2 e = (vUv - vec2(0.25, 0.5)) * vec2(4.2, 2.6);
    float r = length(e);
    float slit = smoothstep(0.0, 0.05, abs(e.x) - 0.13 * sqrt(max(0.0, 1.0 - e.y * e.y * 1.6)));
    vec3 c = mix(vec3(0.95, 0.8, 0.2), vec3(0.55, 0.75, 0.22), smoothstep(0.2, 0.75, r));
    c = mix(vec3(0.004), c, slit); c = mix(c, vec3(0.1, 0.03, 0.16), smoothstep(0.86, 1.0, r));
    gl_FragColor = vec4(mix(wet(c, n, vP, 1.0), tone(throughAir(c * 0.42, vP)), 0.55), 1.0);`);
  const eyes = [-1, 1].map((s) => {
    const eye = add(new THREE.SphereGeometry(1.35, 24, 16).rotateY(-Math.PI / 2 + Math.PI), eyeMaterial);
    eye.position.set(s * 2.15, 16.1, 3.1);
    const lid = add(new THREE.SphereGeometry(1.55, 18, 8, 0, Math.PI * 2, 0, 1.05), skin);
    lid.position.copy(eye.position);
    lid.rotation.set(0.35, 0, s * 0.42);
    return eye;
  });
  // Gapet, med spisse tenner oppe og nede.
  const jaw = new THREE.Group();
  jaw.position.set(0, 12.2, 2.4);
  body.add(jaw);
  const throat = add(new THREE.SphereGeometry(2.7, 20, 12).scale(1, 0.62, 0.8), dark);
  throat.position.set(0, 11.9, 2.15);
  const teeth = (parent, down) => {
    for (let i = 0; i < 9; i++) {
      const a = (i / 8 - 0.5) * 2.3;
      const long = 1.0 + 0.7 * Math.abs(Math.sin(i * 2.3));
      const t = add(new THREE.ConeGeometry(0.3, long, 6).translate(0, long / 2, 0), pale, parent);
      t.position.set(Math.sin(a) * 2.75, 0, Math.cos(a) * 2.35);
      t.rotation.set(down ? Math.PI : 0, 0, (i % 2 ? 0.12 : -0.12));
    }
  };
  const upper = new THREE.Group();
  upper.position.set(0, 13.5, 2.0);
  body.add(upper);
  teeth(upper, true);
  teeth(jaw, false);
  add(new THREE.SphereGeometry(2.95, 20, 8, 0, Math.PI * 2, Math.PI * 0.52, Math.PI * 0.3).scale(1, 0.75, 0.95), skin, jaw).position.set(0, 0.35, -0.15);
  const arms = Array.from({ length: ARMS }, () => arm(armMaterial()));
  root.add(...arms);
  const [v, out] = [new THREE.Vector3(), new THREE.Vector3()];
  return {
    root,
    update(delta, { at, heading, look, mouth = 0, arms: goals }) {
      body.position.copy(at);
      body.rotation.y = heading;
      jaw.position.y = 12.2 - 1.6 * mouth;
      jaw.rotation.x = 0.35 * mouth;
      throat.scale.y = 1 + 0.7 * mouth;
      for (const e of eyes) { e.lookAt(look); }
      arms.forEach((m, i) => {
        const { tip, power = 0, spit = 0 } = goals[i];
        const { uA, uB, uC, uD, uSpit } = m.material.uniforms;
        const a = heading + ((i + 0.5) / ARMS) * Math.PI * 2;
        uA.value.set(at.x + Math.sin(a) * 2.2, at.y + 5.5 + (i % 3), at.z + Math.cos(a) * 2.2);
        uD.value.copy(tip);
        out.set(Math.sin(a), 0, Math.cos(a));
        const far = v.subVectors(tip, uA.value).length();
        uB.value.copy(uA.value).addScaledVector(out, 0.25 * far).y += far * (0.18 + 0.4 * power);
        uC.value.copy(tip).lerp(uA.value, 0.24).y += far * (0.1 + 0.42 * power);
        uSpit.value = spit;
      });
    },
    dispose() { root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); root.removeFromParent(); },
  };
}
