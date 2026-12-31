// Pip får kontakt midt i kampen mot sjømonsteret. Nå er du nær nok til å få signal, og mens monsteret er under vann, ser du hvem som ringer:
// Pip henger i et bur under et romskip som flyr gjennom det samme uværet, med en hemmelig klokke vaktene ikke har funnet (Peder 30. og 31.12.2026).
// Det første forsøket kommer alt i ruinbyen, men der er det mest støy, se StaticCall nederst og radiokontakt.js.
// Klippet gir deg også en pause i kampen. Den som har sett det før på samme tur, får det ikke igjen, se storm.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { Pile } from './ruinlys.js';
import { HIGH, Ufo } from './ufo.js';
import { voice } from './venneprat.js';

const PIP = FRIENDS[2];
const OVER = 46;             // så høyt over sjøen er gulvet i buret
const ROPE = 4.4;            // fra taket på buret og opp til skipet
const [WIDE, TALL, BARS] = [1.25, 1.25, 5]; // med fem felt er det en åpning midt på hver side, der ansiktet er
const FLIES = 2.6;           // meter i sekundet i det første bildet. I det neste er du med skipet, så det er uværet som farer forbi
const LINES = [
  [0, 1.1, '“Ace? It’s Pip!”', 'hei', 2.2],
  [1, 0.5, '“They missed\nmy secret watch!”', 'jubel', 2.4],
  [1, 3.1, '“They’re taking me\nto an island!”', 'hjelp', 2.7],
  [1, 6.0, '“Past the storm!”', 'hjelp', 1.6],
  [1, 7.9, '“Shh! Guards!”', 'redd', 1.6],
];
const LAMP = 7.4;            // da feier lyset fra skipet over buret, og klokka må vekk
const [FIRST, SECOND] = [3.7, 9.6];
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

// Et rustent bur med tau opp til skipet. Origo er midt på gulvet.
function cage(iron) {
  const box = new Pile();
  const [w, rust, rim] = [WIDE / 2, [2.0, 1.35, 0.95], [1.7, 1.25, 0.95]];
  const corners = [[-w, -w], [w, -w], [w, w], [-w, w]];
  corners.forEach(([ax, az], n) => {
    const [bx, bz] = corners[(n + 1) % 4];
    for (let i = 0; i < BARS; i++) box.rod([mix(ax, bx, i / BARS), 0, mix(az, bz, i / BARS)], [mix(ax, bx, i / BARS), TALL, mix(az, bz, i / BARS)], i ? 0.012 : 0.03, i ? rust : rim, 8);
    for (const h of [0.03, TALL * 0.62, TALL]) box.rod([ax, h, az], [bx, h, bz], h > 0.1 && h < TALL ? 0.012 : 0.03, rim, 8);
    box.rod([ax, TALL, az], [0, TALL + 0.55, 0], 0.018, rim, 8);
  });
  for (let i = 0; i < 8; i++) box.box([mix(-w, w, (i + 0.5) / 8), -0.01, 0], [WIDE / 8 - 0.02, 0.05, WIDE], { tint: [0.42, 0.34, 0.28] });
  // Kjettingen: hvert andre ledd står på tvers.
  for (let y = TALL + 0.55, i = 0; y < TALL + ROPE; y += 0.17, i++) for (const s of [-1, 1]) box.rod(i % 2 ? [s * 0.035, y, 0] : [0, y, s * 0.035], i % 2 ? [s * 0.035, y + 0.2, 0] : [0, y + 0.2, s * 0.035], 0.014, rim, 5);
  return box.mesh(iron);
}

// Klokka: en tykk urkasse på en slitt reim, med en liten grønn skjerm og en antenne av ståltråd som Pip har satt på selv. Origo er midt i reima.
function watch() {
  const group = new THREE.Group();
  const flat = (g) => { const f = g.index ? g.toNonIndexed() : g; f.setIndex(Array.from({ length: f.attributes.position.count }, (_, i) => i)); return f; };
  const solid = (list, colour, light, shine) => new THREE.Mesh(look.join(list.map(flat)), look.prop(colour, { light, shine }));
  group.add(solid([new THREE.TorusGeometry(0.047, 0.012, 8, 28).scale(1, 1, 1.9), new THREE.BoxGeometry(0.03, 0.012, 0.05).translate(0, -0.056, 0)], '#4a3324', [0.95, 0.85, 0.75], 0.25));
  group.add(solid([new THREE.CylinderGeometry(0.04, 0.043, 0.02, 28).translate(0, 0.06, 0), new THREE.TorusGeometry(0.038, 0.006, 8, 28).rotateX(Math.PI / 2).translate(0, 0.071, 0),
    new THREE.CylinderGeometry(0.007, 0.007, 0.014, 12).rotateZ(Math.PI / 2).translate(0.049, 0.06, 0), new THREE.CylinderGeometry(0.0022, 0.0028, 0.12, 8).rotateZ(-0.35).translate(-0.02, 0.12, -0.02), new THREE.SphereGeometry(0.006, 10, 8).translate(0, 0.177, -0.02)], '#7d8790', [1, 1.05, 1.1], 0.95));
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.034, 28).rotateX(-Math.PI / 2).translate(0, 0.0725, 0), new THREE.MeshBasicMaterial({ color: '#7dff9a', fog: false }));
  group.add(face);
  return group;
}

// Skipet, buret og klokka. De lages mens dere slåss, så klippet kan begynne med en gang.
export function aloft(game) {
  const set = new THREE.Group();
  game.world.group.add(set);
  set.visible = false;
  const ufo = new Ufo(set);
  const box = new THREE.Group();
  box.add(cage(game.world.mats.iron));
  const wrist = watch();
  set.add(box, wrist);
  game.sound.prepare?.('skurr', 'ufo');
  game.cold = true;
  return { set, ufo, box, wrist, dispose() { set.removeFromParent(); set.traverse((o) => o.geometry?.dispose()); } };
}

export class PipCall extends Cuts {
  constructor(ride, stage, done, shots = null) {
    const { game } = ride;
    super(game, shots ?? [
      { long: FIRST, lens: 52, go: (film) => film.wide(), play: (film, t, delta) => film.pass(t, delta) },
      { long: SECOND, lens: 34, go: (film) => film.close(), play: (film, t, delta) => film.whisper(t, delta) },
    ], done, { clear: true });
    this.ride = ride;
    this.lines = LINES;
    this.scene = 0;
    this.spot = V(ride.home.x, OVER, ride.z - 30); // rett opp, så sjøen og himmelen er der de skal
    this.stage = stage;
    Object.assign(this, { set: stage.set, ufo: stage.ufo, box: stage.box, wrist: stage.wrist });
    // Skipet lyser grønt og svakt på Pip, og lampa kommer hvitt og hardt ovenfra.
    this.beam = 0;
    const dim = evenLight([0.22, 0.27, 0.28], [0.38, 0.56, 0.5], [0.08, 0.09, 0.1]);
    this.light = { at: (...p) => { const c = dim.at(...p); const up = this.beam * (0.4 + 0.9 * Math.max(0, p[4])); c[0] += 1.2 * up; c[1] += 1.35 * up; c[2] += 1.15 * up; return c; } };
  }

  // Skipet hentes mens dere slåss, se storm.js. Kommer det ikke, går klippet uten.
  ready(delta) { this.waited = (this.waited ?? 0) + delta; return super.ready() && (this.ufo.ufo.children.length > 1 || this.waited > 2.5); }

  // Alt på plass for dette bildet: skipet, buret og Pip.
  build(n) {
    this.scene = n;
    this.set.visible = true;
    this.pip = this.hero({ x: this.spot.x, z: this.spot.z, y: OVER, heading: 0, who: PIP, light: this.light });
    if (this.pip) for (let i = 0; i < 8; i++) this.pose(0, 0.1, 0);
    if (n) this.noise?.set({ level: 0.1 });
  }

  wide() {
    this.hum = this.game.sound.hold?.('skurr', this.spot.toArray(), { reach: 9 });
    this.noise = this.hum;
    this.noise?.set({ level: 0.5 });
    this.build(0);
    this.stand(this.spot.x + 3, this.spot.z + 10.5, { x: this.spot.x + 0.9, z: this.spot.z }, 0.13);
    this.raise(OVER + 0.3);
    this.moves(0, 0, 0.12);
    this.game.sound.from('ufo', [this.spot.x, OVER + 6, this.spot.z], { level: 1, reach: 16 });
  }

  close() {
    this.build(1);
    this.stand(this.spot.x + 0.03, this.spot.z + 1.85, { x: this.spot.x - 0.01, z: this.spot.z }, 0.0);
    this.raise(OVER + 0.5);
    this.moves(0, 0, 0.022);
  }

  // Skipet og buret i dette bildet. along er hvor langt det er kommet, og swing er hvor mye buret svinger.
  place(t, along, swing) {
    const { spot, ufo, box, game } = this;
    const x = spot.x + along;
    ufo.update(t + 3, { spot: { x, y: spot.z }, ground: 0, come: 1, beam: 0, up: OVER + TALL + ROPE - HIGH + 0.4, head: game.head });
    ufo.on.value = 0.35 + 0.65 * this.beam;
    ufo.hole.material.uniforms.uOn.value = ufo.on.value;
    box.position.set(x + (TALL + ROPE) * swing, OVER, spot.z);
    box.rotation.z = swing;
    return box.position;
  }

  // hush er hvor langt Pip er kommet med å gjemme klokka, fra 0 til 1.
  pose(t, delta, hush) {
    const { pip, wrist: strap, box } = this;
    if (!pip) return;
    Object.assign(pip.chimp, { x: (box.position.x || this.spot.x) - 0.035, z: this.spot.z + 0.26 });
    pip.y = OVER + 0.03;
    pip.heading = pip.chimp.heading = 0.06;
    const talk = 0.012 * Math.sin(t * 13);
    const mouth = pip.at(0.2, 0.62 + talk, 0.4);
    const fur = pip.at(0.12, 0.42, 0.02);
    const R = mouth.clone().lerp(fur, hush);
    const bar = V((box.position.x || this.spot.x) - 0.375, OVER + 0.52, this.spot.z + WIDE / 2 - 0.03); // hånden holder i en stang
    const L = bar.lerp(pip.at(-0.2, 0.75, 0.42), hush);
    // Pip ser på deg gjennom klokka, kikker opp mot skipet innimellom, og så opp i lyset.
    const up = Math.max(smooth(t, 2.55, 2.8) * (1 - smooth(t, 3.2, 3.5)), smooth(t, LAMP, LAMP + 0.25));
    const { head } = this.game;
    const at = V(head.x, head.y - 0.08, head.z).lerp(V(box.position.x + 0.7, OVER + 3, this.spot.z + 1.6), up * 0.75);
    pip.to = at;
    pip.pose(delta, { high: 0.012 * Math.sin(t * 2.4), roll: box.rotation.z * 0.6, hands: { L: R, R: L }, mood: this.scene ? 'scared' : 'horror' });
    // Klokka sitter på håndleddet, med skiva mot munnen til Pip.
    strap.visible = hush < 0.85;
    strap.position.copy(R).add(V(0.03, -0.055, -0.01));
    strap.rotation.set(0.75, 0.2, -0.35);
  }

  speak(t) {
    for (const [scene, when, text, what, long] of this.lines) {
      if (scene !== this.scene || !this.at(when)) continue;
      this.game.say(text, long);
      voice(this.game, 'pip', text.replace(/[“”]/g, ''), what);
      this.pip?.chimp.alive?.say?.(0.9);
      this.noise?.set({ level: 0.1 });
    }
  }

  pass(t, delta) {
    this.place(t, FLIES * (t - FIRST / 2), 0.035 * Math.sin(t * 1.3) - 0.03);
    this.pose(t, delta, 0);
    this.speak(t);
    this.ride.weather(delta);
  }

  whisper(t, delta) {
    this.beam = smooth(t, LAMP, LAMP + 0.18);
    this.place(t, 0, 0.012 * Math.sin(t * 1.3));
    this.pose(t, delta, smooth(t, LAMP + 0.1, LAMP + 0.6));
    if (this.at(LAMP)) { this.game.sound.from('metall', [this.spot.x, OVER + 4, this.spot.z], { level: 1, rate: 0.7, reach: 8 }); this.noise?.stop(); this.noise = null; }
    this.speak(t);
    this.ride.weather(delta);
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    super.dispose();
    this.noise?.stop();
    this.stage.dispose();
  }
}

// ---- Det første forsøket, i ruinbyen ----

const TRIES = 8.2;           // så lenge er bildet framme
const CLEAR = [[1.1, 2.5], [4.6, 5.9]]; // sekundene der støyen letter så mye at du ser hvem det er
const BITS = [
  [1, 1.2, '“...Ace? Kssh...”', 'hei', 1.7],
  [1, 3.1, '“Kssh... cage... kssh...”', 'hjelp', 1.7],
  [1, 4.9, '“...the sea... kssh!”', 'redd', 1.9],
];

export class StaticCall extends PipCall {
  constructor(ride, stage, done) {
    super(ride, stage, done, [{ long: TRIES, lens: 34, go: (film) => film.tune(), play: (film, t, delta) => film.flicker(t, delta) }]);
    this.lines = BITS;
    // Støyen ligger som en flate mellom deg og buret: korn, linjer og brede striper som siger nedover. Den skifter mykt, så ingenting blinker.
    this.snow = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 3.2), new THREE.ShaderMaterial({
      uniforms: { uMuch: { value: 1 }, uTime: { value: 0 }, uNoise: look.shared.uNoise }, transparent: true, depthWrite: false, depthTest: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */`
        uniform float uMuch, uTime; uniform sampler2D uNoise; varying vec2 vUv;
        float grain(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main() {
          vec2 cell = floor(vUv * vec2(900.0, 660.0) * vec2(0.5, 1.0));
          float snow = grain(cell + floor(uTime * 24.0) * 7.31);
          float line = 0.82 + 0.18 * step(0.5, fract(vUv.y * 120.0));
          float band = smoothstep(0.42, 0.66, texture2D(uNoise, vec2(0.13, vUv.y * 0.55 + uTime * 0.11)).r);
          float much = clamp(uMuch * (0.8 + 0.3 * band) + 0.3 * band * (1.0 - uMuch), 0.0, 1.0);
          vec2 e = smoothstep(vec2(0.0), vec2(0.16), min(vUv, 1.0 - vUv));
          gl_FragColor = vec4(vec3(0.02, 0.032, 0.03) + vec3(0.5, 0.64, 0.6) * snow * snow * line * (0.35 + 0.65 * band), much * e.x * e.y);
          #include <colorspace_fragment>
        }`,
    }));
    this.snow.renderOrder = 8;
    this.snow.frustumCulled = false;
    this.set.add(this.snow);
  }

  tune() {
    this.close();
    this.hum = this.noise = this.game.sound.hold?.('skurr', this.spot.toArray(), { reach: 9 });
    this.snow.position.set(this.spot.x + 0.02, OVER + 0.55, this.spot.z + 0.98);
  }

  flicker(t, delta) {
    const clear = CLEAR.reduce((much, [a, b]) => Math.max(much, smooth(t, a, a + 0.35) * (1 - smooth(t, b, b + 0.4))), 0);
    const { uMuch, uTime } = this.snow.material.uniforms;
    uTime.value = t;
    uMuch.value = 1 - 0.86 * clear;
    this.place(t, 0, 0.02 * Math.sin(t * 1.3));
    this.pose(t, delta, 0);
    this.speak(t);
    this.noise?.set({ level: 0.55 - 0.35 * clear });
  }

  dispose() { if (!this.gone) this.snow.material.dispose(); super.dispose(); }
}
