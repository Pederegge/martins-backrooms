// Krigsskipene skal synes gjennom uværet. Lyskasterne deres sveiper over sjøen til blekkspruten kommer, og så holder de lyset på den.
// Alle strålene og lyktene er én tegning.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { shared } from './flater.js';

// Det samme stoffet, men med mindre regn og dis foran seg, så skipene står mørke og skarpe mot himmelen.
const seen = new Map();
const thin = new THREE.Vector4();
const mist = { get value() { const v = shared.uDrift.value; return thin.set(v.x, v.y, v.z, v.w * 0.4); } };
export function crisp(material) {
  if (!seen.has(material)) {
    const { vertexShader, fragmentShader, defines, side, transparent, depthWrite } = material;
    seen.set(material, new THREE.ShaderMaterial({ vertexShader, fragmentShader, defines, side, transparent, depthWrite, uniforms: { ...material.uniforms, uThick: { value: 0.0085 }, uDrift: mist, uBeyond: { value: new THREE.Vector4() } } }));
  }
  return seen.get(material);
}

const LONG = 95; // meter før strålen er borte

export class Searchlights {
  constructor(group, many) {
    const plane = new THREE.PlaneGeometry(1, 1);
    const g = new THREE.InstancedBufferGeometry();
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    this.from = new THREE.InstancedBufferAttribute(new Float32Array(many * 8), 4); // sted, og hvor sterkt det lyser
    this.way = new THREE.InstancedBufferAttribute(new Float32Array(many * 8), 4);  // retning, og 0 for strålen eller 1 for lykta
    g.setAttribute('from', this.from);
    g.setAttribute('way', this.way);
    g.instanceCount = many * 2;
    this.aims = Array.from({ length: many }, () => new THREE.Vector3(0, 0, -1));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: air, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      vertexShader: /* glsl */`
        attribute vec4 from, way; varying vec2 vAt; varying float vMuch, vLamp;
        void main() {
          vAt = position.xy + 0.5; vLamp = way.w;
          vec3 eye = normalize(cameraPosition - from.xyz), at;
          if (way.w > 0.5) {
            vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), eye)), up = cross(eye, right);
            at = from.xyz + eye * 1.5 + (right * position.x + up * position.y) * (7.0 + 9.0 * pow(max(dot(eye, way.xyz), 0.0), 8.0));
          } else {
            vec3 across = normalize(cross(way.xyz, eye) + 1e-5);
            at = from.xyz + way.xyz * vAt.y * ${LONG.toFixed(1)} + across * position.x * mix(0.8, 13.0, vAt.y);
          }
          vMuch = from.w * smoothstep(4.0, 26.0, distance(at, cameraPosition));
          gl_Position = from.w > 0.0 ? projectionMatrix * viewMatrix * vec4(at, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform float uDim; varying vec2 vAt; varying float vMuch, vLamp;
        void main() {
          float side = 1.0 - abs(vAt.x * 2.0 - 1.0), r = length(vAt * 2.0 - 1.0), k = max(1.0 - r, 0.0);
          float a = vLamp > 0.5 ? 0.35 * k * k * k + 1.6 * smoothstep(0.12, 0.03, r) : 0.34 * pow(side, 1.5) * pow(1.0 - vAt.y, 1.7) * smoothstep(0.0, 0.02, vAt.y);
          gl_FragColor = vec4(vec3(0.86, 0.95, 1.0) * a * vMuch * uDim, 1.0);
          #include <colorspace_fragment>
        }`,
    }));
    Object.assign(this.mesh, { frustumCulled: false, visible: false, renderOrder: 5 });
    group.add(this.mesh);
  }

  // Lyskaster nummer i står i at og vil lyse mot goal. much er hvor sterkt.
  set(i, at, goal, much, delta) {
    const aim = this.aims[i];
    aim.lerp(want.subVectors(goal, at).normalize(), 1 - Math.exp(-delta * 1.8)).normalize();
    for (const k of [0, 1]) { this.from.setXYZW(i * 2 + k, at.x, at.y, at.z, much); this.way.setXYZW(i * 2 + k, aim.x, aim.y, aim.z, k); }
  }

  show(on) { this.mesh.visible = on; this.from.needsUpdate = this.way.needsUpdate = true; }
}
const want = new THREE.Vector3();
