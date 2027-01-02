// To lyskastere høyt oppe på arenaen, som følger de monstrene som er nærmest deg. De gjør det lettere å se hvem som kommer.
// Figurene får lyset gjennom strongest() i lys.js, og sanden gjennom uSpots i flater.js.
import * as THREE from 'three';
import { STEADY } from './lys.js';
import { join, prop, shared } from './flater.js';
import { STREAK, STREAK_LIGHT, strip } from './striper.js';

const WIDE = 2.6;      // radien på flekken
const FAST = 5.5;      // meter i sekundet, saktere enn det raskeste monsteret
const POWER = 1.05;    // på figurene
const COLD = [0.8, 0.92, 1];
const down = new THREE.Vector3(0, -1, 0), way = new THREE.Vector3(), spot = new THREE.Vector3(), size = new THREE.Vector3(), turn = new THREE.Quaternion(), place = new THREE.Matrix4();

export class Spotlights {
  constructor(light, middle, from) {
    this.middle = middle;
    this.time = 0;
    this.lamps = from.map(([x, y, z], i) => ({ x, y, z, group: STEADY, rgb: COLD, wide: WIDE, power: 0, at: new THREE.Vector3(middle + (i ? 4 : -4), 0, middle), prey: null }));
    light.spots = this.lamps;
    // Kjeglen, og den lysende linsa øverst i den. Begge blir WIDE ganger så brede. De to lyskasterne tegnes i ett.
    const cone = new THREE.CylinderGeometry(0.1, 1, 1, 28, 1, true).translate(0, -0.5, 0);
    const lens = new THREE.CircleGeometry(0.075, 20).rotateX(Math.PI / 2).translate(0, 0.01, 0);
    const form = join([cone, lens, strip()]); // og stripa over linsa
    const g = new THREE.InstancedBufferGeometry();
    g.index = form.index;
    for (const name of ['position', 'normal']) g.setAttribute(name, form.attributes[name]);
    this.places = new THREE.InstancedBufferAttribute(new Float32Array(this.lamps.length * 16), 16).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('place', this.places);
    g.instanceCount = this.lamps.length;
    this.material = new THREE.ShaderMaterial({
      uniforms: { uNoise: shared.uNoise, uTime: shared.uTime, uMuch: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute mat4 place; varying float vDown; varying vec3 vN, vAt; varying vec2 vStrip;
        ${STREAK}
        void main() {
          vDown = -position.y;
          vec3 wide = vec3(length(place[0].xyz), length(place[1].xyz), length(place[2].xyz));
          vN = mat3(place) * (normal / (wide * wide));
          vec4 p = place * vec4(position, 1.0); vAt = p.xyz;
          vStrip = position.xz;
          if (position.y > 5.0) { // stripa er sterkest når lyset peker mot deg
            vec3 lamp = place[3].xyz;
            vN = vec3(streakSeen(lamp) * mix(0.45, 1.0, smoothstep(0.3, 0.95, dot(normalize(cameraPosition - lamp), -normalize(place[1].xyz)))));
            p.xyz = streak(lamp, position.xz, vec2(0.19, 0.014));
            p.xyz = cameraPosition + (p.xyz - cameraPosition) * 0.6; // den går foran publikum og muren, men ikke foran det som er nær deg
          }
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uNoise; uniform float uTime, uMuch; varying float vDown; varying vec3 vN, vAt; varying vec2 vStrip;
        ${STREAK_LIGHT}
        void main() {
          if (vDown < -5.0) {
            gl_FragColor = vec4(streakLight(vStrip, vec3(0.24, 0.46, 0.85)) * vN.x * 0.8 * uMuch, 1.0);
            #include <colorspace_fragment>
            return;
          }
          vec3 to = cameraPosition - vAt; float far = length(to);
          float edge = abs(dot(normalize(vN), to / max(far, 1e-3))); // myk i kanten
          // Støv og røyk fra ildfatene driver gjennom lyset.
          float light_;
          float dust = texture2D(uNoise, vAt.xz * 0.07 + vec2(uTime * 0.008, vAt.y * 0.09 - uTime * 0.012)).b;
          light_ = edge * edge; float light = light_ * light_ * mix(0.85, 0.4, smoothstep(3.0, 6.5, vAt.y)) * mix(1.5, 0.3, smoothstep(0.0, 0.8, vDown)) * smoothstep(1.0, 0.7, vDown) * (0.4 + 1.2 * smoothstep(0.3, 0.7, dust)) * smoothstep(0.8, 4.0, far);
          if (vDown < 0.0) light = 40.0; // linsa
          gl_FragColor = vec4(vec3(${COLD.map((c) => c.toFixed(2))}) * light * uMuch * 0.075, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    const rays = new THREE.Mesh(g, this.material);
    rays.frustumCulled = false;
    rays.renderOrder = 4;
    this.rays = rays;
    // Selve lampa: et rør med kant foran og kjøleribber bak. Den snur seg etter lyset.
    const tube = (r0, r1, long, y) => new THREE.CylinderGeometry(r0, r1, long, 18, 1, true).translate(0, y, 0);
    const body = join([tube(0.25, 0.27, 0.62, 0.27), tube(0.31, 0.31, 0.07, -0.02), new THREE.RingGeometry(0.2, 0.31, 18).rotateX(Math.PI / 2).translate(0, -0.055, 0), new THREE.CircleGeometry(0.25, 18).rotateX(-Math.PI / 2).translate(0, 0.58, 0),
      ...[0.36, 0.44, 0.52].map((y) => new THREE.CylinderGeometry(0.3, 0.3, 0.025, 18).translate(0, y, 0)), new THREE.BoxGeometry(0.72, 0.06, 0.09).translate(0, 0.25, 0)]).translate(0, 0.27, 0); // bak linsa
    const metal = prop('#3b3a36', { shine: 0.5, light: [0.34, 0.3, 0.26] });
    this.bodies = this.lamps.map((l) => { const m = new THREE.Mesh(body, metal); m.position.set(l.x, l.y, l.z); return m; });
    this.group = new THREE.Group().add(rays, ...this.bodies);
  }

  // on er hvor mye av lyset som er på, fra 0 til 1.
  update(delta, game, on) {
    this.time += delta;
    const { head, bane } = game;
    const { aim = null, dusk = 0 } = this; // under en entre peker begge på porten, se entre.js
    const seen = game.monsters.filter((m) => m.root.visible && m.away !== Infinity && m.tip === null).map((m) => ({ m, far: Math.hypot(m.root.position.x - head.x, m.root.position.z - head.z) - (this.lamps.some((l) => l.prey === m) ? 1.5 : 0) })).sort((a, b) => a.far - b.far).slice(0, 2).map(({ m }) => m);
    // De bytter ikke mål med hverandre.
    for (const l of this.lamps) if (!seen.includes(l.prey)) l.prey = null;
    for (const m of seen) if (!this.lamps.some((l) => l.prey === m)) this.lamps.filter((l) => !l.prey).sort((a, b) => a.at.distanceTo(m.root.position) - b.at.distanceTo(m.root.position))[0].prey = m;
    this.lamps.forEach((l, i) => {
      if (aim) spot.set(aim.x + (this.middle - aim.x) * 0.1, 0, aim.z + (this.middle - aim.z) * 0.1);
      else if (l.prey) spot.copy(l.prey.root.position);
      else { const a = this.time * 0.22 + i * Math.PI; spot.set(this.middle + Math.cos(a) * 7.5, 0, this.middle + Math.sin(a * 1.3) * 7.5); } // leter over sanden
      way.set(spot.x - l.at.x, 0, spot.z - l.at.z);
      const far = way.length();
      if (far > 0.02) l.at.addScaledVector(way, Math.min(1, (Math.min(aim ? 26 : FAST, 0.6 + far * (aim ? 4.5 : 2.2)) * delta) / far));
      l.at.y = bane.groundAt(l.at.x, l.at.z);
      l.power = POWER * on * (1 + 0.5 * dusk);
      way.set(l.at.x - l.x, l.at.y - l.y, l.at.z - l.z);
      const long = way.length();
      place.compose(spot.set(l.x, l.y, l.z), turn.setFromUnitVectors(down, way.divideScalar(long)), size.set(WIDE, long + 0.6, WIDE)).toArray(this.places.array, i * 16);
      this.bodies[i].quaternion.copy(turn);
      shared.uSpots.value[i].set(l.at.x, l.at.z, WIDE, on);
    });
    this.places.needsUpdate = true;
    this.material.uniforms.uMuch.value = on * (1 + 0.9 * dusk);
    this.rays.visible = on > 0.01;
  }

  dispose() { for (const s of shared.uSpots.value) s.w = 0; }
}
