// Spor i sanden på arenaen: føtter, hender, det noen drar etter seg, og kratre der noe slår i bakken.
// Alle avtrykkene tegnes inn i ett bilde av hele gulvet, og blir liggende. Sanden leser høyden ut av bildet, se flater.js.
import * as THREE from 'three';
import { shared } from './flater.js';

const SIZE = 1024;
const MANY = 32; // så mange avtrykk kan komme i samme bilde
export const FOOT = 0, CRATER = 1, DRAG = 2;

export class Tracks {
  constructor(middle, wide) {
    this.middle = middle;
    this.wide = wide;
    this.queue = [];
    this.walkers = new Map();
    this.target = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false });
    this.camera = new THREE.Camera();
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4).setUsage(THREE.DynamicDrawUsage)); // sted, retning og slag
    g.setAttribute('size', new THREE.InstancedBufferAttribute(new Float32Array(MANY * 2), 2).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { uNoise: shared.uNoise }, side: THREE.DoubleSide, depthTest: false, depthWrite: false, transparent: true,
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: /* glsl */`
        attribute vec4 at; attribute vec2 size; varying vec2 vAt; flat varying float vKind, vSeed;
        void main() {
          vAt = position.xy; vKind = at.w; vSeed = fract(at.x * 17.3 + at.y * 9.1);
          float s = sin(at.z), c = cos(at.z);
          vec2 p = position.xy * size;
          gl_Position = vec4(at.xy + vec2(p.x * c + p.y * s, -p.x * s + p.y * c), 0.0, 1.0);
        }`,
      // r er hvor dypt det er, og g er sanden som er skjøvet opp rundt.
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; varying vec2 vAt; flat varying float vKind, vSeed;
        void main() {
          float n = texture2D(uNoise, vAt * 0.13 + vSeed).r - 0.5, d;
          if (vKind < 0.5) { // hæl, såle og tre klør
            d = length((vAt + vec2(0.0, 0.15)) / vec2(0.5, 0.55));
            for (float i = -1.0; i < 1.5; i++) d = min(d, length((vAt - vec2(i * 0.36, 0.55 - 0.1 * abs(i))) / vec2(0.17, 0.34)));
          } else if (vKind < 1.5) d = length(vAt) * 1.45 + 0.9 * n;
          else d = max(abs(vAt.x) * 1.7, abs(vAt.y) * 1.05) + 0.7 * n;
          float deep = vKind < 0.5 ? 0.75 : vKind < 1.5 ? 1.0 : 0.5;
          gl_FragColor = vec4(deep * smoothstep(1.02, 0.55, d), 0.8 * deep * smoothstep(0.75, 1.05, d) * smoothstep(1.45, 1.1, d), 0.0, 1.0);
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.fresh = true;
    shared.uTracks.value = this.target.texture;
    shared.uTracksAt.value.set(middle - wide / 2, middle - wide / 2, 1 / wide);
  }

  stamp(kind, x, z, turn, wide, long = wide) {
    if (this.queue.length < 200) this.queue.push([(2 * (x - this.middle)) / this.wide, (2 * (z - this.middle)) / this.wide, turn, kind, (2 * wide) / this.wide, (2 * long) / this.wide]);
  }

  // Noen går. Et avtrykk for hvert skritt, på hver sin side.
  walk(who, x, z, { size = 1, stride = 0.55, drags = false } = {}) {
    let w = this.walkers.get(who);
    if (!w) this.walkers.set(who, w = { x, z, side: 1 });
    const [dx, dz] = [x - w.x, z - w.z];
    const far = Math.hypot(dx, dz);
    if (far > 4) { Object.assign(w, { x, z }); return; } // flyttet, ikke gått
    if (far < stride * size) return;
    const turn = Math.atan2(dx, dz);
    const [sx, sz] = [Math.cos(turn), -Math.sin(turn)];
    if (drags) this.stamp(DRAG, (x + w.x) / 2, (z + w.z) / 2, turn, 0.16 * size, far * 0.7);
    for (const s of drags ? [-1, 1] : [w.side]) this.stamp(FOOT, x + sx * 0.17 * size * s, z + sz * 0.17 * size * s, turn + 0.15 * s, 0.13 * size, 0.2 * size);
    Object.assign(w, { x, z, side: -w.side });
  }

  forget(who) { this.walkers.delete(who); }

  render(renderer) {
    if (!this.fresh && !this.queue.length) return;
    const { at, size } = this.mesh.geometry.attributes;
    const now = this.queue.splice(0, MANY);
    now.forEach((s, i) => { at.setXYZW(i, s[0], s[1], s[2], s[3]); size.setXY(i, s[4], s[5]); });
    at.needsUpdate = size.needsUpdate = true;
    this.mesh.geometry.instanceCount = now.length;
    const { autoClear } = renderer;
    const { enabled } = renderer.xr;
    const before = renderer.getRenderTarget();
    renderer.xr.enabled = false;
    renderer.autoClear = false;
    renderer.setRenderTarget(this.target);
    if (this.fresh) {
      const colour = renderer.getClearColor(new THREE.Color());
      const alpha = renderer.getClearAlpha();
      renderer.setClearColor(0x000000, 1);
      renderer.clear(true, false, false);
      renderer.setClearColor(colour, alpha);
      this.fresh = false;
    }
    if (now.length) renderer.render(this.mesh, this.camera);
    renderer.setRenderTarget(before);
    renderer.autoClear = autoClear;
    renderer.xr.enabled = enabled;
  }

  dispose() {
    this.target.dispose();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
