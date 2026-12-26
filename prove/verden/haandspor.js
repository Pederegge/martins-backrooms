// Sporet hendene dine tegner i lufta når de går fort: bobler eller stjerner fra butikken. Alt tegnes i ett kall, og ingenting når det er tomt.
import * as THREE from 'three';

const MANY = 110;
const LIVES = 1.5;          // sekunder hver av dem synes
const FAST = 1.1;           // meter i sekundet før hånden lager spor
const GAP = 0.075;          // meter mellom hver
const KINDS = { bobler: 0, stjerner: 1 };
const at = new THREE.Vector3();

export class HandTrail {
  constructor(scene) {
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.spots = new THREE.InstancedBufferAttribute(new Float32Array(MANY * 4), 4).setUsage(THREE.DynamicDrawUsage); // stedet, og når den ble til
    this.spots.array.fill(-99);
    g.setAttribute('spot', this.spots);
    g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: MANY }, () => Math.random()), 1));
    this.uniforms = { uNow: { value: 0 }, uKind: { value: 0 } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: /* glsl */`
        attribute vec4 spot; attribute float seed; uniform float uNow, uKind; varying vec2 vP; varying float vT, vSeed;
        void main() {
          vT = (uNow - spot.w) / ${LIVES.toFixed(1)}; vSeed = seed;
          float t = clamp(vT, 0.0, 1.0), size = mix(0.017, 0.034, seed) * smoothstep(0.0, 0.12, t);
          vec3 p = spot.xyz + 0.05 * t * vec3(sin(seed * 40.0 + t * 5.0), 0.0, cos(seed * 57.0 + t * 4.0));
          p.y += uKind < 0.5 ? 0.42 * t * (0.6 + 0.6 * seed) : -0.2 * t * t;
          if (uKind > 0.5) size *= 1.25 * (1.0 - 0.8 * t * t);
          float a = uKind < 0.5 ? 0.0 : seed * 6.0 + t * 3.0;
          vP = position.xy;
          vec4 eye = viewMatrix * vec4(p, 1.0);
          size *= smoothstep(0.12, 0.3, -eye.z);               // ikke rett foran øynene
          eye.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * size * (vT < 0.0 || vT > 1.0 ? 0.0 : 1.0);
          gl_Position = projectionMatrix * eye;
        }`,
      fragmentShader: /* glsl */`
        uniform float uKind; varying vec2 vP; varying float vT, vSeed;
        void main() {
          float r = length(vP); vec4 c;
          if (uKind < 0.5) {
            float rim = smoothstep(1.0, 0.92, r) * smoothstep(0.55, 0.95, r), glint = smoothstep(0.2, 0.12, length(vP - vec2(-0.38, 0.42)));
            c = vec4(mix(vec3(0.55, 0.85, 1.0), vec3(1.0, 0.75, 0.95), 0.5 + 0.5 * sin(vSeed * 20.0 + vP.y * 3.0)) + glint, max(rim * 0.8, max(glint, 0.1 * step(r, 0.95))));
          } else {
            float a = atan(vP.x, vP.y), k = abs(fract(a / 1.2566 + 0.5) - 0.5) * 1.2566;     // fem tagger
            float d = r * cos(k) + r * sin(k) * 1.38 - 0.92;
            c = vec4(mix(vec3(1.0, 0.86, 0.3), vec3(1.0, 0.45, 0.12), smoothstep(-0.35, 0.0, d)), smoothstep(0.03, -0.03, d));
          }
          c.a *= smoothstep(1.0, 0.6, vT);
          if (c.a < 0.01) discard;
          gl_FragColor = c;
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 12;
    this.mesh.visible = false;
    this.next = 0;
    this.until = 0;
    this.was = {};
    scene.add(this.mesh);
  }

  put(p) {
    this.spots.setXYZW(this.next, p.x, p.y, p.z, this.uniforms.uNow.value);
    this.spots.needsUpdate = true;
    this.next = (this.next + 1) % MANY;
    this.until = this.uniforms.uNow.value + LIVES;
  }

  // kind er id-en fra varer.js, eller null. bones er knoklene til apen din.
  update(delta, kind, bones, still = false) {
    this.uniforms.uNow.value += delta;
    if (kind) this.uniforms.uKind.value = KINDS[kind] ?? 0;
    this.mesh.visible = this.uniforms.uNow.value < this.until;
    if (!kind || !bones || still) { this.was = {}; return; }
    for (const side of ['L', 'R']) {
      const bone = bones[`Fingre${side}`] ?? bones[`Hånd${side}`];
      if (!bone) continue;
      at.setFromMatrixPosition(bone.matrixWorld);
      const was = this.was[side] ??= { p: at.clone(), last: at.clone() };
      const speed = delta > 0 ? at.distanceTo(was.p) / delta : 0;
      was.p.copy(at);
      if (speed > 25) was.last.copy(at);                       // et sprang gjennom en portal er ikke et spor
      if (speed < FAST || speed > 25) continue;
      if (at.distanceTo(was.last) > GAP) { was.last.copy(at); this.put(at); }
    }
  }

  dispose() {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
