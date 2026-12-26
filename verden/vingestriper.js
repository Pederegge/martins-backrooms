// Det jageren etterlater seg når den flyr: striper fra vingespissene, ilden fra motorene, og skallet av tåke når farten tar av.
// Alt henger på jageren og er sett fra pilotsetet, der nesa peker mot -z.
import * as THREE from 'three';
import { shared } from './flater.js';

const [STEPS, STEP] = [44, 0.9]; // så mange ledd i hver stripe, og meter mellom dem
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

// To striper som følger veien jageren har svingt. De er tynne ved vingen og løser seg opp bakover.
export class Trails {
  constructor(parent) {
    const g = new THREE.BufferGeometry();
    const n = STEPS * 2;
    this.at = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    this.along = new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3).setUsage(THREE.DynamicDrawUsage);
    const side = new Float32Array(n * 2 * 2);
    const index = [];
    for (let w = 0; w < 2; w++) for (let i = 0; i < STEPS; i++) {
      const k = (w * STEPS + i) * 2;
      side.set([-1, i / (STEPS - 1), 1, i / (STEPS - 1)], k * 2);
      if (i < STEPS - 1) index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
    g.setAttribute('position', this.at);
    g.setAttribute('along', this.along);
    g.setAttribute('side', new THREE.BufferAttribute(side, 2));
    g.setIndex(index);
    this.uniforms = { uTime: shared.uTime, uNoise: shared.uNoise, uMuch: { value: 0 }, uFlown: { value: 0 }, uTint: { value: new THREE.Color(0.55, 0.78, 1) } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...GLOW,
      vertexShader: /* glsl */`
        attribute vec3 along; attribute vec2 side; varying vec2 vSide;
        void main() {
          vSide = side;
          vec4 p = modelViewMatrix * vec4(position, 1.0);
          vec3 way = mat3(modelViewMatrix) * along, wide = normalize(cross(way, p.xyz) + 1e-5);
          p.xyz += wide * side.x * (0.035 + 0.22 * sqrt(side.y));
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uMuch, uFlown; uniform vec3 uTint; varying vec2 vSide;
        void main() {
          // Lufta tvinner seg rundt en smal kjerne, og tvinnen løsner bakover.
          float back = vSide.y * ${(STEPS * STEP).toFixed(1)}, twist = 0.3 * sin(back * 2.4 - uFlown * 2.4) * smoothstep(0.0, 0.3, vSide.y);
          float torn = texture2D(uNoise, vec2((back - uFlown) * 0.05, 0.3 + vSide.x * 0.05)).r;
          float core = exp(-pow((vSide.x - twist) * 3.2, 2.0)), veil = exp(-vSide.x * vSide.x * 4.0) * (1.0 - vSide.x * vSide.x);
          float fade = pow(1.0 - vSide.y, 1.6) * smoothstep(0.0, 0.015, vSide.y);
          float a = (core * 0.75 + veil * 0.35 * smoothstep(0.25, 0.65, torn)) * fade * uMuch * mix(1.0, 0.4 + 1.1 * torn, smoothstep(0.05, 0.5, vSide.y));
          gl_FragColor = vec4(mix(uTint, vec3(1.0), core * 0.5) * a, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
    this.path = []; // hvor nesa pekte for hvert ledd bakover: [yaw, pitch]
    this.flown = 0;
    this.left = 0;
  }

  // tips er vingespissene sett fra setet. much er hvor tydelige stripene er, speed meter i sekundet, og yaw og pitch dit nesa peker.
  update(delta, { tips, much, speed, yaw = 0, pitch = 0 }) {
    const { uniforms, path, at, along } = this;
    uniforms.uMuch.value += (much - uniforms.uMuch.value) * Math.min(1, delta * 3);
    this.mesh.visible = tips.length === 2 && uniforms.uMuch.value > 0.01;
    this.flown += speed * delta;
    uniforms.uFlown.value = this.flown % 400;
    if (!path.length) for (let i = 0; i < STEPS; i++) path.push([yaw, pitch]);
    this.left += speed * delta;
    for (let n = 0; this.left > STEP && n < STEPS; n++) { this.left -= STEP; path.unshift([yaw, pitch]); path.length = STEPS; }
    this.left %= STEP;
    if (!this.mesh.visible) return;
    for (let w = 0; w < 2; w++) {
      let { x, y, z } = tips[w];
      for (let i = 0; i < STEPS; i++) {
        const [a, b] = path[i];
        const turn = [(a - yaw) * STEP, -(b - pitch) * STEP, i ? STEP : 0];
        if (i) { x += turn[0]; y += turn[1]; z += turn[2]; }
        const k = (w * STEPS + i) * 2;
        for (const j of [k, k + 1]) { at.setXYZ(j, x, y, z); along.setXYZ(j, turn[0], turn[1], STEP); }
      }
    }
    at.needsUpdate = along.needsUpdate = true;
  }
}

// Ilden bak en motor. Trykket i den gir en rad med lyse diamanter, tettest ved dysen.
export function plume(uniforms) {
  const group = new THREE.Group();
  const CELLS = 6;
  const LONG = 4.6;
  const shell = [];
  const core = [];
  for (let i = 0; i <= 72; i++) {
    const t = i / 72;
    shell.push(new THREE.Vector2((0.36 - 0.27 * t) * (1 + 0.13 * Math.sin(t * CELLS * Math.PI * 2 + 1.2) * (1 - t)), t * LONG));
  }
  for (let i = 0; i <= 96; i++) {
    const t = i / 96;
    const cell = (t * CELLS) % 1;
    core.push(new THREE.Vector2(0.012 + 0.19 * (1 - 0.75 * t) * Math.sin(Math.PI * cell ** 0.7) ** 1.5, t * LONG * 0.85));
  }
  const vertexShader = /* glsl */`
    varying vec3 vN, vV; varying float vT;
    void main() {
      vec4 p = modelViewMatrix * vec4(position, 1.0);
      vN = normalMatrix * normal; vV = -p.xyz; vT = position.z / ${LONG.toFixed(1)};
      gl_Position = projectionMatrix * p;
    }`;
  const make = (points, fragment) => {
    const g = new THREE.LatheGeometry(points, 20).rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms, ...GLOW, vertexShader, fragmentShader: /* glsl */`
      uniform float uTime, uMuch; varying vec3 vN, vV; varying float vT;
      void main() {
        float face = abs(dot(normalize(vN), normalize(vV)));
        float wave = 0.93 + 0.07 * sin(vT * 9.0 - uTime * 11.0);
        ${fragment}
        #include <colorspace_fragment>
      }` }));
    group.add(m);
  };
  make(shell, `float a = face * face * pow(max(1.0 - vT / (0.55 + 0.4 * min(uMuch, 1.2)), 0.0), 1.3) * wave * min(uMuch, 1.7);
    gl_FragColor = vec4(mix(vec3(0.05, 0.2, 0.85), vec3(0.3, 0.65, 1.0), exp(-vT * 7.0)) * a * 0.8, 1.0);`);
  make(core, `float a = pow(face, 2.6) * pow(max(1.0 - vT * 1.12, 0.0), 1.3) * wave * smoothstep(0.25, 1.0, uMuch) * min(uMuch, 1.5);
    gl_FragColor = vec4(mix(vec3(0.75, 0.9, 1.0), vec3(0.4, 0.5, 1.0), vT) * a * 0.6, 1.0);`);
  return group;
}

// Skallet av tåke som slår ut rundt jageren når farten tar av, og når den kommer inn i lufta. uAt går fra 0 til 1.
export class Vapour {
  constructor(parent) {
    this.uniforms = { uTime: shared.uTime, uNoise: shared.uNoise, uAt: { value: 0 }, uMuch: { value: 0 } };
    const line = Array.from({ length: 15 }, (_, i) => { const t = i / 14; return new THREE.Vector2(1.7 + 3.6 * t ** 0.75, t * 3.4); });
    this.mesh = new THREE.Mesh(new THREE.LatheGeometry(line, 48).rotateX(Math.PI / 2).translate(0, -0.4, -2.2), new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...GLOW,
      vertexShader: /* glsl */`
        uniform float uAt; varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          vUv = uv;
          vec4 p = modelViewMatrix * vec4(position * vec3(vec2(0.75 + 0.5 * uAt), 1.0) + vec3(0.0, 0.0, 3.5 * uAt), 1.0);
          vN = normalMatrix * normal; vV = -p.xyz;
          gl_Position = projectionMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uMuch; varying vec2 vUv; varying vec3 vN, vV;
        void main() {
          float turn = abs(vUv.x * 2.0 - 1.0); // likt på begge sider, så det ikke blir en skjøt
          float streak = texture2D(uNoise, vec2(turn * 1.6, vUv.y * 0.25 - uTime * 0.5)).r, fine = texture2D(uNoise, vec2(turn * 5.0, vUv.y * 0.4 - uTime * 0.8)).g;
          float a = smoothstep(0.0, 0.25, vUv.y) * pow(1.0 - vUv.y, 1.2) * smoothstep(0.25, 0.75, streak * 0.65 + fine * 0.4) * uMuch * (0.35 + 0.65 * (1.0 - abs(dot(normalize(vN), normalize(vV)))));
          gl_FragColor = vec4(vec3(0.62, 0.76, 0.95) * a, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    parent.add(this.mesh);
  }

  update(at, much) {
    this.uniforms.uAt.value = at;
    this.uniforms.uMuch.value = much;
    this.mesh.visible = much > 0.005;
  }
}
