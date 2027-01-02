// Vinden på havet: regn som pisker på skrå, dråper og skum som blir revet av bølgetoppene, sprøyt over baugen, og lyden av det.
// Foran deg jager det vannstøv lavt over sjøen, bølgene slår over baugen og renner av dekket, og lenger ute går det skypumper.
// Alt kommer i kast, så det tar tak og slipper. Båten og bølgene rører den ikke: de er dempet for magens skyld.
import * as THREE from 'three';
import { wash } from './baat.js';
import { FOAM, SWELL } from './bolger.js';
import { shared } from './flater.js';
import { RICH } from './svake.js';
import { CloudWall } from './skyvegg.js';
import { DUSTY, air, falling } from './ruinlys.js';
import { LEVEL, SOOTHE, blow, boat as calm, heightAt, wild } from './sjo.js';

const smooth = THREE.MathUtils.smoothstep;
const { lerp: mix } = THREE.MathUtils;

// Vannstøvet som blåser av bølgene: lange, lave slør som jager med vinden rett over flaten. Alt regnes i skjermkortet, så det er ett tegnekall.
// De går aldri nærmere enn åtte meter, så du ser alltid hvor du kjører.
function drift(count) {
  const g = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  g.index = plane.index;
  g.setAttribute('position', plane.attributes.position);
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4));
  g.instanceCount = count;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, ...FOAM, uNoise: shared.uNoise, uWild: wild, uBoat: calm, uMuch: { value: 0 }, uBlown: { value: 0 } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec4 seed; uniform float uTime, uWild, uBlown; uniform vec4 uBoat; varying vec2 vAt; varying float vFade, vSeed; varying vec3 vP;
      ${SWELL}
      ${SOOTHE}
      void main() {
        const float W = 96.0;
        vec2 wind = vec2(0.55, 0.835);
        // Boksen ligger mest foran båten.
        vec2 mid = uBoat.xy + vec2(0.0, -22.0);
        vec2 p = mid + mod(seed.xz * W + wind * uBlown * (0.8 + 0.4 * seed.w) - mid, W) - 0.5 * W;
        float away = distance(p, cameraPosition.xz);
        Swell s = swellAt(p, uTime, calmAt(p, uBoat), away, uWild);
        float long_ = 6.0 + 8.0 * seed.w, high = 0.9 + 2.1 * seed.y;
        vec3 at = vec3(p.x, ${LEVEL.toFixed(2)}, p.y) + s.move + vec3(0.0, high * 0.38, 0.0);
        vec3 view = normalize(at - cameraPosition), right = normalize(vec3(wind.x, 0.06, wind.y) - view * dot(vec3(wind.x, 0.06, wind.y), view) + vec3(0.35, 0.0, 0.0));
        vP = at + right * position.x * long_ + vec3(0.0, 1.0, 0.0) * position.y * high;
        vAt = position.xy * 2.0; vSeed = seed.w * 7.0 + seed.x * 3.0;
        // Det kommer mest av toppene.
        vFade = smoothstep(8.0, 16.0, away) * smoothstep(48.0, 34.0, away) * (0.35 + 0.65 * smoothstep(-0.1, 0.35, s.fold));
        gl_Position = vFade > 0.01 ? projectionMatrix * viewMatrix * vec4(vP, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise, uFoam; uniform float uMuch; varying vec2 vAt; varying float vFade, vSeed; varying vec3 vP;
      ${DUSTY}
      void main() {
        float n = texture2D(uNoise, vec2(vAt.x * 0.16 - uTime * 0.35, vAt.y * 0.12) + vSeed).r, fine = texture2D(uFoam, vec2(vAt.x * 0.22 - uTime * 0.5, vAt.y * 0.3) + vSeed).r;
        float body = smoothstep(1.0, 0.2, abs(vAt.x)) * smoothstep(1.0, 0.1, abs(vAt.y + 0.25 * (n - 0.5)));
        float a = body * (0.3 * smoothstep(0.3, 0.65, n) + 0.75 * smoothstep(0.45, 0.85, n * 0.6 + fine * 0.5)) * vFade * uMuch;
        vec3 c = uSoft * 2.5 + uSunny * 0.8 + uBolt * 0.5;
        gl_FragColor = vec4(tone(throughAir(c, vP)), a * 0.95);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 5;
  return m;
}

// Skypumpene: to søyler av vann mellom sjøen og skyene, langt til side for der du skal. De lyses opp når det lyner. Ett tegnekall.
const SPOUTS = [[-150, -150, 1], [205, -120, 0.8]];
function spouts() {
  const [position, turn, index] = [[], [], []];
  const [rows, sides] = [22, 14];
  for (const [n, [, , size]] of SPOUTS.entries()) for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    const up = j / rows;
    const k = position.length / 3;
    const wide = size * (4.2 + 6 * (1 - up) ** 14 * 2 + 30 * up ** 3.4 + 5 * up);
    const a = (i / sides) * Math.PI * 2;
    position.push(Math.cos(a) * wide, up * 125, Math.sin(a) * wide);
    turn.push(i / sides, up, n);
    if (j < rows && i < sides) index.push(k, k + 1, k + sides + 1, k + 1, k + sides + 2, k + sides + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('turn', new THREE.Float32BufferAttribute(turn, 3));
  g.setIndex(index);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...air, uNoise: shared.uNoise, uMuch: { value: 0 }, uAt: { value: SPOUTS.map(() => new THREE.Vector2()) } },
    transparent: true, depthWrite: false,
    vertexShader: /* glsl */`
      attribute vec3 turn; uniform float uTime; uniform vec2 uAt[${SPOUTS.length}]; varying vec3 vTurn, vP, vN;
      void main() {
        vTurn = turn;
        float up = turn.y, t = uTime * 0.35 + turn.z * 2.0;
        vec2 at = turn.z < 0.5 ? uAt[0] : uAt[1];
        // Den bukter seg og heller med vinden.
        vec2 sway = vec2(sin(up * 4.2 - t), cos(up * 3.1 - t * 0.8)) * 7.0 * up * (1.3 - up) + vec2(26.0, 16.0) * up * up;
        vP = vec3(position.x + at.x + sway.x, position.y - 2.0, position.z + at.y + sway.y);
        vN = vec3(normalize(position.xz), 0.0).xzy;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uNoise; uniform float uMuch; varying vec3 vTurn, vP, vN;
      ${DUSTY}
      void main() {
        vec3 way = normalize(vP - cameraPosition);
        float up = vTurn.y, facing = abs(dot(normalize(vN), normalize(vec3(way.x, 0.0, way.z))));
        float swirl = texture2D(uNoise, vec2(vTurn.x * 1.0 + up * 0.5 - uTime * 0.22, up * 0.45 - uTime * 0.1) + vTurn.z * 0.37).r * 0.65 + texture2D(uNoise, vec2(vTurn.x * 2.0 + up * 1.4 - uTime * 0.5, up * 1.2)).g * 0.35;
        vec3 sky = clearAir(way);
        float foot = smoothstep(0.13, 0.0, up);
        vec3 c = mix(sky * 0.26, sky * 1.3 + uSoft * 0.1, smoothstep(0.35, 0.7, swirl) * 0.55 + 0.35 * (1.0 - facing));
        c = mix(c, uSoft * 1.1 + uSunny * 0.2, foot * 0.7) + uBolt * vec3(0.22, 0.27, 0.32) * (0.4 + swirl);
        float a = smoothstep(0.08, 0.6, facing) * (0.8 + 0.2 * smoothstep(0.3, 0.6, swirl)) * smoothstep(1.0, 0.55, up + 0.3 * (swirl - 0.5)) * mix(1.0, smoothstep(0.3, 0.6, swirl), foot * 0.8);
        gl_FragColor = vec4(tone(c), a * uMuch * 0.94);
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  m.renderOrder = 0; // før sjøen og spruten, så foten står i dem
  return m;
}

export class Gale {
  constructor(group, sound, spray) {
    Object.assign(this, { sound, spray, time: 0, due: 2, crest: 0, gust: 0, blown: 0, flood: 0, slams: 3 });
    // Regnet: et jevnt lag, et tungt lag som kommer til, og dråper som flyr nesten vannrett i kastene.
    this.rain = falling(900, { speed: 13, wide: 18, size: 0.014, long: 90, tint: [1.05, 1.2, 1.3], alpha: 0.95, wind: [0.6, 0.55] });
    this.heavy = falling(1900, { speed: 16, wide: 15, size: 0.016, long: 115, tint: [1.6, 1.8, 1.9], alpha: 1, wind: [1.0, 0.85] });
    this.flying = falling(620, { speed: 8, wide: 15, size: 0.013, long: 70, tint: [1.6, 1.75, 1.85], alpha: 0.85, wind: [5.2, 2.6] });
    for (const m of [this.rain, this.heavy, this.flying]) { m.material.uniforms.uMuch.value = 0; group.add(m); }
    this.drift = drift(150);
    this.spouts = spouts();
    group.add(this.drift, this.spouts);
    if (RICH) this.wall = new CloudWall(group);
  }

  // much er hvor langt ut i uværet du er, p hvor ille det er, still når alt legger seg, og boat er båten.
  update(delta, { much, p, still, boat, out }) {
    this.time += delta;
    const t = this.time;
    // To langsomme svingninger som av og til treffer samtidig. Da kommer kastet.
    const goal = smooth(0.5 * Math.sin(t * 0.61) + 0.35 * Math.sin(t * 0.97 + 1.3) + 0.25 * Math.sin(t * 1.71 + 4), -0.35, 0.85);
    this.gust += (goal - this.gust) * Math.min(1, delta * 2.5);
    const { gust } = this;
    const calm = 1 - still;
    const hard = much * calm * mix(0.75, 1, smooth(p, 0, 0.5));
    const set = (m, v) => { m.material.uniforms.uMuch.value = v; m.visible = v > 0.01; };
    set(this.rain, much * mix(0.75, 1, p) * (1 - 0.6 * still));
    set(this.heavy, much * smooth(p, 0.02, 0.5) * mix(0.55, 1, gust) * calm);
    set(this.flying, hard * smooth(gust, 0.25, 0.9));
    blow.value = hard * mix(0.75, 1, gust);
    air.uRainy.value = much * calm * mix(0.5, 1, p);
    this.blown += delta * mix(11, 24, gust);
    this.drift.material.uniforms.uBlown.value = this.blown;
    set(this.drift, hard * mix(0.45, 1, gust) * (shared.uFine.value ? 1 : 0.5));
    const { uAt } = this.spouts.material.uniforms;
    SPOUTS.forEach(([x, z], i) => uAt.value[i].set(boat.x + x + 24 * Math.sin(t * 0.05 + i * 2), boat.z + z));
    set(this.spouts, smooth(p, 0, 0.12) * much * calm);
    this.wall?.update(delta, air.uRainy.value, this.blown);
    this.deck(delta);
    this.noise(much, hard, boat);
    if (!out || !much) return;
    // Skum som rives av toppene foran båten og blåser over. Aldri så nær at det dekker synet.
    this.crest += delta * hard * mix(6, 24, gust);
    for (; this.crest > 1; this.crest--) {
      // Av fire steder tas det høyeste, så skummet ryker av toppene og ikke av dalene.
      let [x, z, y] = [0, 0, -99];
      for (let k = 0; k < 4; k++) { const [q, r] = [boat.x + (Math.random() - 0.62) * 52, boat.z - 13 - 34 * Math.random() ** 1.3]; const h = heightAt(q, r); if (h > y) [x, z, y] = [q, r, h]; }
      this.spray.puff(x, y + 0.4, z, 1.8 + 2.8 * Math.random(), 1 + 0.7 * Math.random(), 9 + 9 * gust, 0.8 + 1.4 * Math.random(), 5 + 3 * gust);
    }
    // Store topper brekker til siden for deg: en vegg av skum som står opp og blir revet bort.
    this.slams -= delta * hard;
    if (this.slams < 0) {
      this.slams = 1.6 + 2.2 * Math.random();
      const [x, z] = [boat.x + (Math.random() < 0.5 ? -1 : 1) * (11 + 14 * Math.random()), boat.z - 12 - 16 * Math.random()];
      for (let i = 0; i < 9; i++) this.spray.puff(x + (i - 4) * 1.3, heightAt(x + (i - 4) * 1.3, z) + 0.2, z + Math.random(), 2.4 + 1.6 * Math.random(), 1.4 + 0.5 * Math.random(), 3 + 6 * gust, 5.5 + 4.5 * Math.random(), 3);
      this.sound.from('bolge', [x, 1, z], { level: 0.7 + 0.6 * hard, rate: 0.95 + 0.25 * Math.random(), reach: 14 });
    }
    // Baugen slår i en sjø: to vifter som står opp på hver side og blåser bakover, og vannet går over dekket.
    this.due -= delta * mix(0.7, 1.3, hard);
    if (this.due > 0 || boat.speed < 4) return;
    this.due = 2.2 + 2.2 * Math.random();
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) this.spray.puff(boat.x + s * (0.9 + 0.26 * i), boat.y + 0.15, boat.z - 3 - 0.3 * i, 1.1 + 0.24 * i, 1 + 0.4 * Math.random(), s * (2.4 + 0.8 * i) + 1.5, 3.6 + 3.4 * Math.random() * (0.6 + 0.6 * hard), -boat.speed * 0.45);
    // Over rekka: et slør av hvitt som slår inn mot dekket, og dråper som spretter. Det dør før det når ansiktet ditt.
    for (let i = 0; i < 5; i++) { const s = i % 2 ? 1 : -1; this.spray.puff(boat.x + s * (1.25 - 0.1 * i), boat.y + 0.7, boat.z - 2.6 + 0.35 * i, 0.9 + 0.3 * Math.random(), 0.75, -s * 1.5, 2.6 + 1.4 * Math.random(), 0.6); }
    for (let i = 0; i < 16; i++) this.spray.puff(boat.x + (Math.random() - 0.5) * 2.4, boat.y + 0.7, boat.z - 1.4 - 1.8 * Math.random(), 0.1 + 0.16 * Math.random(), 0.6 + 0.3 * Math.random(), (Math.random() - 0.5) * 2.5, 2.6 + 2.6 * Math.random(), 0.8);
    this.flood = 0.001;
    this.wet = mix(0.6, 1, hard);
    this.sound.from('plaskstor', [boat.x, 0, boat.z - 5], { level: 0.45 + 0.5 * hard, rate: 1.15 + 0.3 * Math.random(), reach: 5 });
  }

  // Vannet på dekket: det slår inn over baugen, siger bakover og er borte etter et par sekunder.
  deck(delta) {
    if (this.flood) { this.flood += delta / 2.3; if (this.flood >= 1) this.flood = 0; }
    wash.value.set(this.flood || 1, this.flood ? this.wet * smooth(this.flood, 0, 0.08) * (1 - smooth(this.flood, 0.6, 1)) : 0);
  }

  noise(much, hard, { x, z }) {
    if (much > 0.02 && !this.wind) { this.wind = this.sound.hold('vind', [x, 3, z - 4], { reach: 12 }); this.drum = this.sound.hold('regn', [x, 1, z - 2], { reach: 8 }); }
    this.wind?.set({ level: 1.5 * hard * mix(0.35, 1, this.gust), rate: mix(0.85, 1.2, this.gust), at: [x - 5, 4, z - 4] });
    this.drum?.set({ level: 0.75 * hard * mix(0.6, 1, this.gust), at: [x, 1, z - 2] });
  }

  dispose() {
    blow.value = air.uRainy.value = wash.value.y = 0;
    this.wind?.stop(); this.drum?.stop(); this.wind = this.drum = null; }
}
