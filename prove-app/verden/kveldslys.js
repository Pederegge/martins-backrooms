// Lyset og lyden i den siste filmen, der alle fire ser solnedgangen fra stedet der de ble tatt.
// Sola får en bred, gyllen stripe, og støvet i lufta lyser mot den. Så stopper vinden og musikken, akkurat som rett før UFO-en kom, og støvet henger stille.
// Men denne gangen er det bare et stjerneskudd. Etterpå kommer vennemelodien, i dur.
import * as THREE from 'three';
import { FilmSound } from './filmspraak.js';
import { GLOWING } from './kosmos.js';
import { air } from './ruinlys.js';
import { streaks } from './striper.js';

const AWAY = 1500;                       // så langt unna regnes sola å stå
const [MANY, ROOM] = [260, 11];
export const HUSH = [17, 22];            // sekunder: vinden stopper, og den kommer igjen
export const STAR = [18.5, 1.3];         // når stjerneskuddet kommer, og hvor lenge det varer
export const ENDS = 45;
const PATH = [[0.42, 0.52, -0.74], [-0.62, 0.2, -0.76]]; // veien det går over himmelen
const smooth = THREE.MathUtils.smoothstep;
const [C, AM, F, G] = [[3, 15, 22, 27, 31, 34], [0, 12, 19, 24, 27, 31], [-4, 8, 20, 24, 27, 31], [-2, 10, 17, 22, 26, 29]];
// Hver frase: når den kommer, akkorden, og tonene i halvtoner over a. To klapp og et svar, som ellers i spillet, men nå går svaret oppover.
const claps = (clap, reply, last) => [[clap, 0, 0.7], [clap, 0.5, 0.75], [reply, 1.15], [last, 2.1, 0.6]];
const SONG = [
  [22.6, C, claps(-5, 3, 2)], [25.6, AM, claps(-5, 3, 5)], [28.6, F, claps(0, 3, 0)], [31.6, G, claps(2, 5, 2)],
  [34.6, C, claps(-5, 7, 5)], [37.4, F, claps(0, 8, 7)], [40, G, [[2, 0, 0.8], [2, 0.5, 0.85], [5, 1.1]]], [42.2, C, [[7, 0, 0.8], [7, 0.5, 0.8], [15, 1.1]]],
];

export class LastLight {
  // group kan ligge hvor som helst. Midten av lyset er der spilleren står når filmen begynner.
  constructor(game, group) {
    this.game = game;
    this.group = new THREE.Group();
    group.add(this.group);
    this.audio = new FilmSound(game.sound);
    [this.at, this.clock, this.song] = [0, 0, [...SONG]];
    this.uniforms = { uClock: { value: 0 }, uMuch: { value: 0 }, uWay: air.uWay, uStar: { value: -1 } };
    this.sun = streaks([
      { at: [0, 0, 0], size: [1.25, 0.034], tint: [0.8, 0.4, 0.15], pull: AWAY * 0.7 },
      { at: [0, 0, 0], size: [AWAY * 0.32, AWAY * 0.32], tint: [0.15, 0.06, 0.012], pull: AWAY * 0.7, round: true },
    ], { uniforms: { uMuch: this.uniforms.uMuch }, level: 'uniform float uMuch; float level(vec3 at, float kind) { return uMuch; }' });
    this.star = this.shoot();
    this.group.add(this.dust(), this.sun, this.star);
    this.group.children.forEach((m, i) => { m.frustumCulled = false; m.renderOrder = 6 + i; });
  }

  // Støv og små frø i lufta. De lyser når du ser mot sola.
  dust() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: MANY * 3 }, () => Math.random()), 3));
    return new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, ...GLOWING,
      vertexShader: `uniform float uClock, uMuch; uniform vec3 uWay; varying float vC;
        void main() {
          float own = fract(position.x * 91.7), turn = own * 40.0;
          vec3 p = position * ${ROOM.toFixed(1)} + vec3(0.3 * uClock + 0.3 * sin(uClock * 0.7 + turn), 0.08 * uClock + 0.2 * sin(uClock * 0.9 + turn * 1.7), 0.12 * uClock);
          p = cameraPosition + mod(p - cameraPosition, ${ROOM.toFixed(1)}) - ${(ROOM / 2).toFixed(1)};
          vec3 way = p - cameraPosition; float far = length(way);
          vC = (0.12 + 0.88 * pow(max(dot(way / far, normalize(uWay)), 0.0), 3.0)) * smoothstep(0.5, 1.4, far) * smoothstep(${(ROOM / 2).toFixed(1)}, ${(ROOM / 3).toFixed(1)}, far) * (0.35 + 0.65 * own) * uMuch;
          vec4 v = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * v;
          gl_PointSize = clamp((6.0 + 12.0 * own * own * own) * projectionMatrix[1][1] / max(-v.z, 0.4), 2.0, 13.0);
        }`,
      fragmentShader: `varying float vC; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.66, 0.3) * vC * smoothstep(0.5, 0.08, d) * 0.7, 1.0);
        #include <colorspace_fragment>
      }`,
    }));
  }

  // Stjerneskuddet: en lang, smal hale langs en bue. Den er like langt unna for begge øyne.
  shoot() {
    const g = new THREE.PlaneGeometry(1, 2, 40, 1).translate(0.5, 0, 0);
    const [from, to] = PATH.map((p) => new THREE.Vector3(...p).normalize());
    return new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { ...this.uniforms, uFrom: { value: from }, uTo: { value: to } }, ...GLOWING, side: THREE.DoubleSide,
      vertexShader: `uniform float uStar; uniform vec3 uFrom, uTo; varying vec2 vAt;
        void main() {
          vAt = position.xy;
          float s = uStar * 1.25 - 0.3 * (1.0 - position.x);
          vec3 way = normalize(mix(uFrom, uTo, s)), side = normalize(cross(way, uTo - uFrom));
          vec3 p = cameraPosition + (way + side * position.y * 0.006 * (0.25 + 0.75 * position.x)) * 900.0;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: `uniform float uStar; varying vec2 vAt; void main() {
        float line = exp(-vAt.y * vAt.y * 9.0), tail = pow(vAt.x, 2.5) * smoothstep(1.0, 0.985, vAt.x);
        gl_FragColor = vec4(mix(vec3(1.0, 0.72, 0.5), vec3(1.0, 0.98, 0.92), vAt.x) * 1.5 * line * tail * smoothstep(0.0, 0.12, uStar) * smoothstep(1.0, 0.7, uStar), 1.0);
        #include <colorspace_fragment>
      }`,
    }));
  }

  // much er hvor sterkt sola og støvet lyser, fra 0 til 1.
  update(delta, t, { much = 1 } = {}) {
    const still = smooth(t, HUSH[0], HUSH[0] + 0.6) * (1 - smooth(t, HUSH[1], HUSH[1] + 1.5));
    this.clock += delta * (1 - still);
    this.uniforms.uClock.value = this.clock;
    this.uniforms.uMuch.value = much * smooth(t, 0, 1.5);
    this.group.updateWorldMatrix(true, false);
    this.sun.position.copy(this.group.worldToLocal(this.game.head.clone().addScaledVector(air.uWay.value.clone().normalize(), AWAY)));
    const s = (t - STAR[0]) / STAR[1];
    this.star.visible = s > 0 && s < 1;
    this.uniforms.uStar.value = s;
  }

  // Lyden etter tiden i filmen. Fram til stillheten er det musikken på toppen som spiller, og den kommer ikke igjen før filmen er slutt.
  sound(t) {
    const { audio, at, song } = this;
    const delta = Math.max(0, t - at);
    this.at = t;
    const now = (when) => at <= when && t > when;
    if (now(HUSH[0])) audio.mute(true, 0.12);
    if (now(STAR[0])) audio.bells([[24, 0, 0.5], [19, 0.18, 0.45], [15, 0.36, 0.4], [12, 0.54, 0.35]], 0.8);
    if (now(HUSH[1])) audio.mute('music');
    while (song.length && t > song[0][0]) { const [, chord, tune] = song.shift(); audio.harmony(chord); audio.bells(tune, 1.15); }
    if (t >= ENDS) { audio.cut(); return; }
    audio.update(delta, { drone: 0.8 * smooth(t, HUSH[1] + 0.4, HUSH[1] + 3) });
  }

  dispose() {
    this.audio.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }
}
