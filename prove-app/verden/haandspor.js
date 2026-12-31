// Sporet hendene dine tegner i lufta når de går fort: bobler, stjerner og det som er i pakkene fra butikken, og sommerfugler fra samleboka. Alt tegnes i ett kall, og ingenting når det er tomt.
import * as THREE from 'three';

const MANY = 110;
const LIVES = 1.5;          // sekunder hver av dem synes
const FAST = 1.1;           // meter i sekundet før hånden lager spor
const GAP = 0.075;          // meter mellom hver
const KINDS = { bobler: 0, stjerner: 1, sommerfugler: 2, mynter: 3, strossel: 4, piksler: 5 };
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
          p.y += uKind > 4.5 ? 0.12 * t : uKind > 2.5 ? -0.55 * t * t : uKind > 1.5 ? 0.0 : uKind < 0.5 ? 0.42 * t * (0.6 + 0.6 * seed) : -0.2 * t * t;
          if (uKind > 2.5) size *= uKind < 3.5 ? 1.15 : 1.05 * (1.0 - 0.6 * t * t);
          else if (uKind > 1.5) {                              // de flakser oppover i hver sin sving
            p += 0.16 * t * vec3(sin(seed * 63.0 + t * 7.0), 1.1 + 0.5 * sin(t * 13.0 + seed * 9.0), cos(seed * 81.0 + t * 6.0));
            size *= 1.7 * (1.0 - 0.6 * t * t);
          } else if (uKind > 0.5) size *= 1.25 * (1.0 - 0.8 * t * t);
          float a = uKind > 4.5 || (uKind > 2.5 && uKind < 3.5) ? 0.0 : uKind > 3.5 ? seed * 6.3 + t * 5.0 : uKind > 1.5 ? 0.7 * sin(seed * 30.0 + t * 4.0) : uKind < 0.5 ? 0.0 : seed * 6.0 + t * 3.0;
          vP = position.xy;
          if (uKind > 2.5) { if (uKind < 3.5) vP.x /= 0.12 + 0.88 * abs(cos(t * 9.0 + seed * 20.0)); } // myntene snurrer
          else if (uKind > 1.5) vP.x /= 0.3 + 0.7 * abs(cos(t * 24.0 + seed * 20.0)); // vingene slår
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
          } else if (uKind > 4.5) {                            // firkanter som slukkes trinn for trinn
            float d = max(abs(vP.x), abs(vP.y));
            vec3 tone = vSeed < 0.4 ? vec3(0.1, 1.0, 0.92) : vSeed < 0.75 ? vec3(1.0, 0.25, 0.68) : vec3(1.0, 0.62, 0.1);
            c = vec4(mix(tone, vec3(1.0), 0.55 * step(d, 0.42)), step(d, 0.8) * (0.35 + 0.65 * step(0.3, fract(vT * 7.0 + vSeed))));
          } else if (uKind > 3.5) {                            // strøssel
            float d = length(vec2(max(abs(vP.x) - 0.62, 0.0), vP.y)) - 0.28;
            vec3 tone = vSeed < 0.25 ? vec3(1.0, 0.3, 0.55) : vSeed < 0.5 ? vec3(1.0, 0.82, 0.2) : vSeed < 0.75 ? vec3(0.25, 0.85, 0.62) : vec3(0.3, 0.55, 1.0);
            c = vec4(tone + 0.4 * smoothstep(0.1, 0.0, abs(vP.y - 0.12)) * step(abs(vP.x), 0.6), smoothstep(0.05, -0.05, d));
          } else if (uKind > 2.5) {                            // gullmynter
            float d = r - 0.92, mark = min(length(vP * vec2(1.0, 0.75)) - 0.3, 1.0);
            c = vec4(mix(vec3(1.0, 0.76, 0.2), vec3(0.75, 0.42, 0.06), max(smoothstep(-0.26, -0.18, d) * smoothstep(-0.1, -0.16, d), smoothstep(0.05, 0.0, abs(mark)))), smoothstep(0.04, -0.04, d));
            c.rgb += 0.35 * smoothstep(0.16, 0.0, abs(vP.x + vP.y * 0.6 - 0.3));
          } else if (uKind > 1.5) {
            // To vinger på hver side av en mørk kropp.
            vec2 q = vec2(abs(vP.x), vP.y);
            float up = length((q - vec2(0.48, 0.36)) * mat2(0.8, -0.6, 0.6, 0.8) / vec2(0.36, 0.52)) - 1.0;
            float low = length((q - vec2(0.34, -0.38)) / vec2(0.31, 0.36)) - 1.0;
            float wing = min(up, low), body = max(q.x - 0.055, abs(vP.y) - 0.5);
            vec3 tone = 0.55 + 0.45 * cos(6.2832 * (vSeed + vec3(0.0, 0.33, 0.67)));
            c = vec4(mix(tone, vec3(0.05, 0.03, 0.12), max(smoothstep(-0.26, -0.18, wing), step(body, 0.0))), smoothstep(0.05, -0.05, min(wing, body * 6.0)));
            c.rgb += 0.5 * smoothstep(0.13, 0.08, length(q - vec2(0.55, 0.42)));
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
