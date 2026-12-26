// To lyskastere høyt oppe på arenaen, som følger de monstrene som er nærmest deg. De gjør det lettere å se hvem som kommer.
// Figurene får lyset gjennom strongest() i lys.js, og sanden gjennom uSpots i flater.js.
import * as THREE from 'three';
import { STEADY } from './lys.js';
import { shared } from './flater.js';

const WIDE = 2.6;      // radien på flekken
const FAST = 5.5;      // meter i sekundet, saktere enn det raskeste monsteret
const POWER = 1.5;     // på figurene
const COLD = [0.72, 0.9, 1];
const down = new THREE.Vector3(0, -1, 0), way = new THREE.Vector3(), spot = new THREE.Vector3();

export class Spotlights {
  constructor(light, middle, from) {
    this.middle = middle;
    this.time = 0;
    this.lamps = from.map(([x, y, z], i) => ({ x, y, z, group: STEADY, rgb: COLD, wide: WIDE, power: 0, at: new THREE.Vector3(middle + (i ? 4 : -4), 0, middle), prey: null }));
    light.spots = this.lamps;
    const cone = new THREE.CylinderGeometry(0.1, 1, 1, 28, 1, true).translate(0, -0.5, 0);
    const lens = new THREE.CircleGeometry(0.34, 20).rotateX(Math.PI / 2);
    this.material = new THREE.ShaderMaterial({
      uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uMuch: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying float vDown; varying vec3 vN, vAt;
        void main() {
          vDown = -position.y; 
          vec3 wide = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));
          vN = mat3(modelMatrix) * (normal / (wide * wide));
          vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uMuch; varying float vDown; varying vec3 vN, vAt;
        void main() {
          vec3 to = cameraPosition - vAt; float far = length(to);
          float edge = abs(dot(normalize(vN), to / max(far, 1e-3))); // myk i kanten
          // Støv og røyk fra ildfatene driver gjennom lyset.
          float dust = texture2D(uNoise, vAt.xz * 0.07 + vec2(uTime * 0.008, vAt.y * 0.09 - uTime * 0.012)).b;
          float light = edge * edge * edge * mix(1.5, 0.3, smoothstep(0.0, 0.8, vDown)) * smoothstep(1.0, 0.7, vDown) * (0.4 + 1.2 * smoothstep(0.3, 0.7, dust)) * smoothstep(0.8, 4.0, far);
          gl_FragColor = vec4(vec3(${COLD.map((c) => c.toFixed(2))}) * light * uMuch * 0.075, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.group = new THREE.Group();
    this.glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(...COLD), fog: false });
    this.beams = this.lamps.map((l) => {
      const mesh = new THREE.Mesh(cone, this.material);
      mesh.frustumCulled = false;
      mesh.renderOrder = 4;
      mesh.position.set(l.x, l.y, l.z);
      const eye = new THREE.Mesh(lens, this.glass);
      eye.position.copy(mesh.position);
      this.group.add(mesh, eye);
      return { mesh, eye };
    });
  }

  // on er hvor mye av lyset som er på, fra 0 til 1.
  update(delta, game, on) {
    this.time += delta;
    const { head, bane } = game;
    const seen = game.monsters.filter((m) => m.root.visible && m.away !== Infinity && m.tip === null).map((m) => ({ m, far: Math.hypot(m.root.position.x - head.x, m.root.position.z - head.z) - (this.lamps.some((l) => l.prey === m) ? 1.5 : 0) })).sort((a, b) => a.far - b.far).slice(0, 2).map(({ m }) => m);
    // De bytter ikke mål med hverandre.
    for (const l of this.lamps) if (!seen.includes(l.prey)) l.prey = null;
    for (const m of seen) if (!this.lamps.some((l) => l.prey === m)) this.lamps.filter((l) => !l.prey).sort((a, b) => a.at.distanceTo(m.root.position) - b.at.distanceTo(m.root.position))[0].prey = m;
    this.lamps.forEach((l, i) => {
      if (l.prey) spot.copy(l.prey.root.position);
      else { const a = this.time * 0.22 + i * Math.PI; spot.set(this.middle + Math.cos(a) * 7.5, 0, this.middle + Math.sin(a * 1.3) * 7.5); } // leter over sanden
      way.set(spot.x - l.at.x, 0, spot.z - l.at.z);
      const far = way.length();
      if (far > 0.02) l.at.addScaledVector(way, Math.min(1, (Math.min(FAST, 0.6 + far * 2.2) * delta) / far));
      l.at.y = bane.groundAt(l.at.x, l.at.z);
      l.power = POWER * on;
      const { mesh, eye } = this.beams[i];
      way.set(l.at.x - l.x, l.at.y - l.y, l.at.z - l.z);
      const long = way.length();
      mesh.quaternion.setFromUnitVectors(down, way.divideScalar(long));
      mesh.scale.set(WIDE, long + 0.6, WIDE);
      eye.quaternion.copy(mesh.quaternion);
      shared.uSpots.value[i].set(l.at.x, l.at.z, WIDE, on);
    });
    this.material.uniforms.uMuch.value = on;
    this.group.visible = on > 0.01;
  }

  dispose() { for (const s of shared.uSpots.value) s.w = 0; }
}
