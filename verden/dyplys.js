// Det dype, mørke havet i filmen etter tsunamien: helt svart rundt deg, ett lys ved flaten, og strålen fra det ned til apen.
// Støvet i vannet stiger forbi deg, så du skjønner at du synker, og hvor stort det er. Midten er der apen er. Lyden følger tiden i filmen.
import * as THREE from 'three';
import { shared } from './flater.js';
import { GLOWING, shader } from './kosmos.js';
import { FilmSound } from './filmspraak.js';
import { air } from './ruinlys.js';
import { streaks } from './striper.js';
import { laughFile } from './venneprat.js';

const LIGHT = new THREE.Vector3(0, 16, -7); // der lyset er
const FAR = 45;                             // så langt ut går havet
const [WIDE, FOOT] = [[1.1, 4.2], 34];      // så bred er strålen øverst og nederst, og så lang
const [MANY, ROOM] = [520, 15];             // støvet, og hvor stor plass det har rundt deg
export const BEAM = [0.42, 0.86, 0.88];     // fargen på strålen
// Tidene i filmen, i sekunder etter at bildet ble svart.
const [SEEN, NEAR, HOLDS, SWIMS, ENDS] = [2.5, 9, 18, 21, 27];
const smooth = THREE.MathUtils.smoothstep;
const memory = (who) => (who === 'bo' ? 'apeop-bo' : laughFile(who)); // den dype latteren til Bo blir skummel langt borte i mørket, så der roper han
// Vennemelodien, to klapp og et svar, med ett svar for hver av dem. Til slutt kommer hele.
const answer = (clap, reply, last) => [[clap, 0, 0.75], [clap, 0.42, 0.8], [reply, 1], [last, 1.9, 0.6]];
const TUNES = { kiki: answer(-5, 3, 2), pip: answer(-5, 2, -2), bo: answer(-4, 5, 3) };
const HOME = [[-5, 0, 0.8], [-5, 0.5, 0.85], [3, 1.1], [2, 2, 0.8], [-5, 2.6, 0.85], [-5, 3.1, 0.9], [7, 3.7], [12, 4.6]];

// Avstanden fra strålen, så støvet og vannet lyser der den går.
const IN_BEAM = /* glsl */`
  uniform vec3 uLight, uDown;
  float inBeam(vec3 p) {
    vec3 a = p - uLight; float s = clamp(dot(a, uDown), 0.0, ${FOOT.toFixed(1)});
    float r = length(a - uDown * s) / mix(${WIDE[0].toFixed(2)}, ${WIDE[1].toFixed(2)}, s / ${FOOT.toFixed(1)});
    return exp(-r * r * 1.6) * mix(1.0, 0.35, s / ${FOOT.toFixed(1)});
  }`;

export class DeepSea {
  constructor(game, group) {
    this.game = game;
    this.group = new THREE.Group();
    group.add(this.group);
    this.audio = new FilmSound(game.sound);
    for (const name of ['kiki', 'pip', 'bo']) game.sound?.prepare?.(memory(name));
    this.at = 0;
    const down = LIGHT.clone().negate().normalize();
    const uniforms = this.uniforms = { uBeam: { value: 0 }, uGlow: { value: 0 }, uRise: { value: 0 }, uLight: { value: LIGHT.clone() }, uDown: { value: down } };
    this.group.add(this.water(uniforms), this.surface(uniforms), this.shaft(uniforms, down), this.dust(uniforms));
    this.flare = streaks([{ at: LIGHT.toArray(), size: [0.95, 0.03], tint: [0.16, 0.5, 0.56], pull: 4 }, { at: LIGHT.toArray(), size: [7, 7], tint: [0.12, 0.3, 0.31], pull: 4, round: true }], { uniforms: { uBeam: uniforms.uBeam }, level: 'uniform float uBeam; float level(vec3 at, float kind) { return uBeam; }' });
    this.group.add(this.flare);
    this.group.children.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = i ? 6 + i : -10; });
    // Vannet tegnes først. Figurene som tegnes etterpå, skal forsvinne i mørket her nede, og ikke i lufta på kartet. Etterpå settes alt tilbake.
    const own = [[air.uLow, 0.001, 0.004, 0.006], [air.uGlowing, 0.002, 0.008, 0.01], [air.uHigh, 0.004, 0.016, 0.02], [shared.uFogColour, 0.003, 0.012, 0.015]].map(([u, ...c]) => ({ u, c, was: u.value.clone() }));
    const was = {};
    this.group.children[0].onBeforeRender = () => {
      for (const o of own) { o.was.copy(o.u.value); o.u.value.set(...o.c); }
      Object.assign(was, { thick: air.uThick.value, fog: shared.uFog.value });
      air.uThick.value = 0.03;
      shared.uFog.value = 0;
    };
    this.flare.onAfterRender = () => {
      for (const o of own) o.u.value.copy(o.was);
      air.uThick.value = was.thick;
      shared.uFog.value = was.fog;
    };
  }

  // Vannet rundt. Det er nesten svart, og litt lysere mot lyset. Kornet hindrer at det blir striper i det mørke.
  water(uniforms) {
    return new THREE.Mesh(new THREE.SphereGeometry(FAR, 32, 20), new THREE.ShaderMaterial({
      uniforms, side: THREE.BackSide,
      vertexShader: 'uniform vec3 uLight; varying vec3 vWay, vLight; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vWay = p.xyz - cameraPosition; vLight = (modelMatrix * vec4(uLight, 1.0)).xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: `uniform float uBeam, uGlow; varying vec3 vWay, vLight;
      void main() {
        vec3 way = normalize(vWay);
        float near = max(dot(way, normalize(vLight)), 0.0);
        vec3 c = vec3(0.0012, 0.0048, 0.0075) * (0.85 + 0.5 * way.y) + vec3(0.012, 0.05, 0.058) * (pow(near, 5.0) * 0.7 + pow(near, 40.0) * 1.6) * uBeam;
        c = mix(c, mix(vec3(0.02, 0.11, 0.12), vec3(0.34, 0.72, 0.7), pow(near, 3.0)), uGlow * uGlow * smoothstep(-0.7, 0.9, near + uGlow - 0.4));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 160.0;
      }`,
    }));
  }

  // Flaten sett nedenfra, der lyset bryter gjennom.
  surface(uniforms) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(7, 48).rotateX(Math.PI / 2), shader(uniforms, `uniform float uBeam, uGlow;
      void main() {
        float r = length(vP.xz) / 7.0;
        vec2 p = vP.xz * 0.05;
        float a = texture2D(uNoise, p + uTime * vec2(0.011, 0.007)).r, b = texture2D(uNoise, p * 1.7 - uTime * vec2(0.009, 0.013)).g;
        float net = pow(1.0 - abs(a - b) * 2.4, 6.0);
        float v = exp(-r * r * 5.0) * (0.35 + 1.1 * max(net, 0.0)) + exp(-r * r * 40.0) * 1.3;
        gl_FragColor = vec4(vec3(0.5, 0.95, 0.94) * v * smoothstep(1.0, 0.7, r) * uBeam * (0.6 + 0.5 * uGlow), 1.0);
        #include <colorspace_fragment>
      }`, { ...GLOWING, side: THREE.DoubleSide }));
    m.position.copy(LIGHT);
    return m;
  }

  // Strålen: en bred og tre smale, som sprer seg nedover.
  shaft(uniforms, down) {
    const cone = (top, foot, lean, turn) => new THREE.CylinderGeometry(top, foot, FOOT, 40, 1, true).translate(0, -FOOT / 2, 0).rotateZ(lean).rotateY(turn);
    const parts = [cone(...WIDE, 0, 0), cone(0.35, 1.3, 0.05, 0.4), cone(0.3, 1.1, 0.06, 2.6), cone(0.25, 1.5, 0.07, 4.4)];
    const g = new THREE.BufferGeometry();
    const list = (name, size) => new THREE.Float32BufferAttribute(parts.flatMap((p) => [...p.attributes[name].array]), size);
    g.setAttribute('position', list('position', 3));
    g.setAttribute('normal', list('normal', 3));
    g.setAttribute('uv', list('uv', 2));
    let from = 0;
    g.setIndex(parts.flatMap((p) => { const index = [...p.index.array].map((i) => i + from); from += p.attributes.position.count; return index; }));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...shared, ...uniforms }, ...GLOWING, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vUv; varying vec3 vN, vV; varying float vFar; void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; vFar = length(p.xyz); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uBeam, uGlow; varying vec2 vUv; varying vec3 vN, vV; varying float vFar;
      void main() {
        float slow = texture2D(uNoise, vec2(vUv.x * 1.0 + uTime * 0.006, uTime * 0.012)).r, fine = texture2D(uNoise, vec2(vUv.x * 3.0 - uTime * 0.01, 0.3 + uTime * 0.017)).g;
        float v = 0.25 + 1.1 * smoothstep(0.35, 0.75, slow) * (0.4 + 0.9 * fine);
        float side = abs(dot(normalize(vN), normalize(vV)));
        v *= pow(side, 1.8) * smoothstep(0.0, 0.75, vUv.y) * smoothstep(1.0, 0.93, vUv.y) * smoothstep(0.8, 9.0, vFar);
        gl_FragColor = vec4(vec3(${BEAM.join(', ')}) * 0.05 * v * uBeam * (1.0 + 0.3 * uGlow), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    m.position.copy(LIGHT);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), down);
    return m;
  }

  // Støv og små bobler. De som er i strålen, lyser.
  dust(uniforms) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: MANY * 3 }, () => Math.random()), 3));
    return new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...uniforms, uTime: shared.uTime }, ...GLOWING,
      vertexShader: `uniform float uTime, uRise, uBeam, uGlow; varying float vC; ${IN_BEAM}
        void main() {
          vec3 eye = cameraPosition;
          float own = fract(position.x * 91.7);
          vec3 p = position * ${ROOM.toFixed(1)} + vec3(0.2 * sin(uTime * 0.4 + own * 20.0), uRise * (0.7 + 0.6 * own), 0.2 * cos(uTime * 0.3 + own * 30.0));
          p = eye + mod(p - eye, ${ROOM.toFixed(1)}) - ${(ROOM / 2).toFixed(1)};
          vec4 v = viewMatrix * vec4(p, 1.0);
          float far = -v.z;
          vC = (0.05 + 0.95 * inBeam(p - modelMatrix[3].xyz)) * smoothstep(0.35, 1.2, far) * smoothstep(${(ROOM / 2).toFixed(1)}, ${(ROOM / 3).toFixed(1)}, length(p - eye)) * (0.3 + 0.7 * own) * uBeam;
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((6.0 + 14.0 * own * own * own) * projectionMatrix[1][1] / max(far, 0.4), 2.0, 14.0);
        }`,
      fragmentShader: `varying float vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.5, 0.85, 0.85) * vC * smoothstep(0.5, 0.1, d) * 0.55, 1.0);
        #include <colorspace_fragment>
      }`,
    }));
  }

  // beam er styrken på strålen, og glow er hvor mye lyset fyller i det siste bildet. sinks er hvor fort apen synker, i meter i sekundet.
  update(delta, t, { beam = 1, glow = 0, sinks = 0.35 } = {}) {
    this.uniforms.uBeam.value = beam;
    this.uniforms.uGlow.value = glow;
    this.uniforms.uRise.value += delta * sinks;
  }

  // Lyden etter tiden i filmen. Alt annet er stille hele veien.
  sound(t) {
    const { audio, at } = this;
    const delta = Math.max(0, t - at);
    this.at = t;
    const now = (when) => at <= when && t > when;
    if (!audio.muted && t < ENDS) audio.mute(true);
    if (now(0.7) || now(1.8)) audio.beat(1);
    if (now(20.1)) audio.beat(0.8);
    if (now(SWIMS + 0.4)) audio.bells(HOME, 1.1);
    if (t >= ENDS) { audio.cut(); return; }
    const up = smooth(t, SWIMS, ENDS);
    const drone = t < HOLDS - 0.5 ? 0.75 * smooth(t, SEEN, SEEN + 3) - 0.3 * smooth(t, NEAR - 1, NEAR + 1) : 0.8 * up;
    audio.update(delta, { drone, rise: up, pulse: t > SWIMS ? 1.1 + 2.2 * up : 0 });
  }

  // Når en av tingene til vennene kommer fram: en latter eller et rop langt borte, og tre toner. who er 'kiki', 'pip' eller 'bo'.
  recall(who) {
    this.audio.far(memory(who), 0.55);
    this.audio.bells(TUNES[who], 0.8);
  }

  dispose() {
    this.audio.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
