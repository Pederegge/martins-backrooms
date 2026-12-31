// Små ting i lufta som hører til stedet: løv, aske, gnister, drypp fra taket, og møll rundt lampene. Hver sort tegnes i ett.
import * as THREE from 'three';

// Følger deg, og kommer inn igjen på den andre siden når du går ut av boksen. way er veien og farten, i meter i sekundet.
// size er i meter, blink er hvor mye de glimter, glow er 1 for det som lyser og 0 for det som bare er noe mørkt eller lyst i lufta.
export function drifting({ many, tint, tint2 = tint, size, way = [0, -0.1, 0], sway = 0.2, blink = 0, glow = 1, wide = 12, tall = 4, low = 0, flat = 0, roll }) {
  const g = new THREE.BufferGeometry();
  const at = new Float32Array(many * 3).map((_, i) => roll(i + 0.37));
  g.setAttribute('position', new THREE.BufferAttribute(at, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(many).map((_, i) => roll(i * 3.1 + 7)), 1));
  const f = (v) => v.map((n) => n.toFixed(4)).join(', ');
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uAt: { value: new THREE.Vector3() }, uTime: { value: 0 }, uMuch: { value: 0 }, uFloor: { value: 0 } },
    transparent: true, depthWrite: false, blending: glow ? THREE.AdditiveBlending : THREE.NormalBlending,
    vertexShader: /* glsl */`
      attribute float seed; uniform vec3 uAt; uniform float uTime, uMuch, uFloor; varying float vOn, vSeed; varying vec3 vTint;
      void main() {
        const float wide = ${wide.toFixed(1)}, tall = ${tall.toFixed(1)};
        vec3 p = position * vec3(wide, tall, wide) + vec3(${f(way)}) * uTime * (0.6 + 0.8 * seed);
        p += ${sway.toFixed(3)} * vec3(sin(uTime * (0.5 + seed) + seed * 40.0), 0.3 * sin(uTime * (0.9 + seed) + seed * 90.0), cos(uTime * (0.4 + 0.6 * seed) + seed * 70.0));
        p.xz = uAt.xz + mod(p.xz - uAt.xz, wide) - 0.5 * wide;
        float up = mod(p.y, tall); p.y = uFloor + ${low.toFixed(2)} + up;
        vec4 v = viewMatrix * vec4(p, 1.0);
        float away = -v.z, px = projectionMatrix[1][1] * ${size.toFixed(4)} * (0.6 + 0.8 * seed) * 900.0 / max(away, 0.1);
        gl_PointSize = clamp(px, 1.5, ${flat ? '26.0' : '12.0'});
        vOn = uMuch * smoothstep(0.5 * wide, 0.34 * wide, length(p.xz - uAt.xz)) * smoothstep(0.35, 1.0, away) * min(1.0, px / 1.5) * smoothstep(0.0, 0.12 * tall, up) * smoothstep(tall, 0.85 * tall, up);
        vOn *= mix(1.0, 0.5 + 0.5 * sin(uTime * (1.1 + 1.4 * seed) + seed * 50.0), ${blink.toFixed(2)});
        vSeed = seed * 6.2832 + uTime * (seed - 0.5) * 2.0; vTint = mix(vec3(${f(tint)}), vec3(${f(tint2)}), fract(seed * 7.3));
        gl_Position = vOn > 0.003 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying float vOn, vSeed; varying vec3 vTint;
      void main() {
        vec2 q = (gl_PointCoord - 0.5) * 2.0;
        ${flat ? 'float c = cos(vSeed), s = sin(vSeed); q = mat2(c, -s, s, c) * q; q.y *= 1.4 + 1.2 * abs(s); float r = length(q) + 0.5 * q.x * q.x; float a = smoothstep(1.0, 0.8, r);' : 'float a = smoothstep(1.0, 0.1, length(q));'}
        gl_FragColor = ${glow ? 'vec4(vTint * vOn * a, 1.0)' : 'vec4(vTint, vOn * a)'};
        #include <colorspace_fragment>
      }`,
  }));
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.name = 'svev';
  return points;
}

// Møll som svermer rundt lampene. lamps er stedene, [x, y, z].
export function moths(lamps, each, roll) {
  const g = new THREE.BufferGeometry();
  const many = lamps.length * each;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lamps.flatMap((p) => Array.from({ length: each }, () => p).flat())), 3));
  g.setAttribute('seed', new THREE.BufferAttribute(new Float32Array(many).map((_, i) => roll(i * 1.7 + 2)), 1));
  const points = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uMuch: { value: 0 } }, transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute float seed; uniform float uTime, uMuch; varying float vOn;
      void main() {
        float t = uTime * (1.3 + seed) + seed * 60.0, r = 0.16 + 0.34 * fract(seed * 9.0);
        vec3 p = position + vec3(cos(t) * r + 0.1 * sin(t * 2.7), -0.12 - 0.22 * fract(seed * 5.0) + 0.1 * sin(t * 1.9), sin(t * 1.15) * r + 0.1 * cos(t * 3.1));
        vec4 v = viewMatrix * vec4(p, 1.0);
        vOn = uMuch * smoothstep(13.0, 8.0, -v.z);
        gl_PointSize = clamp(projectionMatrix[1][1] * 0.012 * 900.0 / max(-v.z, 0.1) * (0.6 + 0.4 * abs(sin(uTime * 19.0 + seed * 9.0))), 1.5, 14.0);
        gl_Position = vOn > 0.01 ? projectionMatrix * v : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: 'varying float vOn; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(0.5, 0.44, 0.33), vOn * smoothstep(1.0, 0.5, r)); }',
  }));
  points.frustumCulled = false;
  points.renderOrder = 6;
  points.name = 'moll';
  return points;
}
