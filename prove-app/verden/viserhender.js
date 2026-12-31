// Lysende hender som viser en bevegelse, i øvelsene i jungelen og når spilleren trenger et tips.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';

// En hånd med fingrene framover (-z) og håndflaten ned.
export function handShape(side) {
  const parts = [new THREE.SphereGeometry(0.055, 12, 8).scale(0.85, 0.42, 1.05)];
  for (let i = 0; i < 4; i++) {
    const long = [0.075, 0.09, 0.084, 0.062][i];
    parts.push(new THREE.CapsuleGeometry(0.0115, long, 3, 8).rotateX(-Math.PI / 2).translate(0, 0, -long / 2).rotateY(-(i - 1.5) * 0.11).translate((i - 1.5) * 0.025, 0, -0.045));
  }
  parts.push(new THREE.CapsuleGeometry(0.013, 0.05, 3, 8).rotateX(-Math.PI / 2).translate(0, 0, -0.03).rotateY(0.85).translate(-0.04, -0.004, 0.005));
  parts.push(new THREE.CylinderGeometry(0.026, 0.032, 0.16, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.12));
  const g = mergeGeometries(parts.map((p) => p.index ? p.toNonIndexed() : p)).scale(side * 1.7, 1.7, 1.7);
  for (const p of parts) p.dispose();
  return g;
}

export const ghost = () => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uShow: { value: 0 } }, transparent: true, depthWrite: false,
  vertexShader: 'varying vec3 vN, vV; varying float vZ; void main() { vec4 v = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -v.xyz; vZ = position.z; gl_Position = projectionMatrix * v; }',
  fragmentShader: `uniform float uShow, uTime; varying vec3 vN, vV; varying float vZ;
    void main() {
      float rim = 1.0 - abs(dot(normalize(vN), normalize(vV)));
      gl_FragColor = vec4(mix(vec3(0.02, 0.5, 0.36), vec3(0.5, 1.0, 0.8), rim * rim), (0.5 + 0.45 * rim) * (0.88 + 0.12 * sin(uTime * 3.0)) * smoothstep(0.34, 0.1, vZ) * uShow);
      #include <colorspace_fragment>
    }`,
});
