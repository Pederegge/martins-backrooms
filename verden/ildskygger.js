// Lyset fra ilden på sanden i arenaen, med faste slagskygger bak søylene og ruinene. Tønnene står lavt, så skyggene blir lange og peker inn mot deg.
// Regnes ut én gang på skjermkortet når banen er bygget, og leses av sanden (DUNES i flater.js) og steinhellene (monumenter.js). Det koster ingen tegnekall.
// I bildet er r roten av lyset fra tønnene, g hvor mye av lyset fra all ilden som slipper fram, og b og a er roten av lyset ut av munnen på masken, med og uten gitter.
import * as THREE from 'three';
import { shared } from './flater.js';

const SIZE = 1024;
const [FIRES, BLOCKS] = [16, 24];

// fires er { x, y, z, low }, der low er de som står på sanden. blocks er { x, z, r, high }.
// mouth er den store porten i masken, der det brenner innenfor gitteret: { x, z, out, half }, eller null.
export function bakeHearth(renderer, middle, wide, fires, blocks, mouth = null) {
  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false });
  const pack = (list, many, f) => Array.from({ length: many }, (_, i) => new THREE.Vector4(...(list[i] ? f(list[i]) : [0, 0, 0, 0])));
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: {
      uDoor: { value: mouth ? new THREE.Vector4(mouth.x, mouth.z, -mouth.out.x, -mouth.out.z) : new THREE.Vector4() }, uHalf: { value: mouth?.half ?? 0 },
      uAt: { value: new THREE.Vector3(middle, middle, wide) }, uFires: { value: pack(fires, FIRES, (f) => [f.x, f.y, f.z, f.low ? 2 : 1]) }, uBlocks: { value: pack(blocks, BLOCKS, (b) => [b.x, b.z, b.r, b.high]) },
    },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform vec3 uAt; uniform vec4 uFires[${FIRES}], uBlocks[${BLOCKS}]; varying vec2 vUv;
      uniform vec4 uDoor; uniform float uHalf;
      // Hvor mye av lyset fra f som kommer forbi alt som står i veien.
      float open_(vec2 at, vec3 f) {
        vec2 to = f.xz - at; float far2 = dot(to, to), open = 1.0;
        for (int k = 0; k < ${BLOCKS}; k++) {
          vec4 b = uBlocks[k]; if (b.w <= 0.0) continue;
          if (distance(b.xy, f.xz) < b.z + 0.3) continue; // ildfatet på sin egen søyle
          float t = clamp(dot(b.xy - at, to) / max(far2, 1e-3), 0.0, 1.0);
          float soft = 0.03 + 0.26 * t, rise = 0.06 + 0.5 * t; // skarp ved foten, og mykere jo lenger ut
          open *= 1.0 - (1.0 - smoothstep(b.z - soft, b.z + soft, distance(b.xy, at + to * t))) * smoothstep(b.w + rise, b.w - rise, f.y * t);
        }
        return open;
      }
      void main() {
        vec2 at = uAt.xy + (vUv - 0.5) * uAt.z;
        float pool = 0.0, all = 0.02, seen = 0.02;
        for (int i = 0; i < ${FIRES}; i++) {
          vec4 f = uFires[i]; if (f.w < 0.5) continue;
          float far2 = dot(f.xz - at, f.xz - at), far = sqrt(far2), open = open_(at, f.xyz);
          float w = pow(max(0.0, 1.0 - far / 19.0), 1.5) / (far2 * 0.07 + 1.6);
          if (f.w > 1.5) pool += w * open; else w *= 0.5;
          all += w; seen += w * open;
        }
        // Munnen: ilden står et stykke inne i gangen, og lyset går ut gjennom åpningen som en vifte.
        float gape = 0.0, barred = 0.0, front = dot(at - uDoor.xy, uDoor.zw);
        if (uHalf > 0.0 && front > 0.0) {
          const float IN = 3.4;
          vec2 aside = vec2(-uDoor.w, uDoor.z), source = uDoor.xy - uDoor.zw * IN;
          float t = IN / (front + IN), u = dot(at - source, aside) * t, far = distance(at, source);
          float soft = 0.05 + 0.16 * (1.0 - t);
          gape = smoothstep(uHalf + soft, uHalf - soft, abs(u)) * pow(max(0.0, 1.0 - far / 26.0), 1.1) * open_(at, vec3(source.x, 1.7, source.y));
          float step_ = 2.0 * uHalf / floor(2.0 * uHalf / 0.27 + 0.5), bar = abs(fract(u / step_ + 0.5) - 0.5) * step_, blur = 0.018 + 0.05 * (1.0 - t);
          barred = gape * (1.0 - 0.95 * smoothstep(0.05 + blur, 0.05 - blur, bar));
        }
        gl_FragColor = vec4(sqrt(min(pool, 1.0)), seen / all, sqrt(barred), sqrt(gape));
      }`,
  }));
  mesh.frustumCulled = false;
  const before = renderer.getRenderTarget(), { enabled } = renderer.xr;
  renderer.xr.enabled = false;
  renderer.setRenderTarget(target);
  renderer.render(mesh, new THREE.Camera());
  renderer.setRenderTarget(before);
  renderer.xr.enabled = enabled;
  mesh.geometry.dispose();
  mesh.material.dispose();
  shared.uHearth.value = target.texture;
  return target;
}
