// Det mørkeste øyeblikket. Bølgen har tatt båten, og apen synker alene i et stort, svart hav. Vennenes ting driver forbi, én om gangen.
// Han savner dem, åpner øynene, lover å finne dem og svømmer mot det eneste lyset som er igjen. Øya tar over i mørket etterpå, se oykapittel.js.
// Alt ligger langt under kartet, inne i en mørk kule. Øynene dine står stille, og det byttes bare i svart.
import * as THREE from 'three';
import { boatModel } from './baat.js';
import { BEAM, DeepSea } from './dyplys.js';
import { Hero, evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keepsake } from './pynt.js';

const DOWN = -200;                       // så langt under kartet
const SINKS = 0.25;                      // meter i sekundet, så støvet stiger forbi ham
const BLACK = 1.7;                       // så lenge er det helt svart
const PATIENCE = 4;                      // så lenge ventes det på at apen er hentet
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const LIT = evenLight([-0.12, -0.13, -0.12], BEAM.map((c) => c * 0.62 + 0.08));    // mørk under, og lys bare der strålen treffer

// Slapp i vannet: ryggen ned, og armene flyter opp foran ham.
function drifts(f, delta, t, { y = 0, spin = -1.0, awake = 0, mood = awake > 0.5 ? 'brave' : 'calm' } = {}) {
  const { me } = f;
  if (!me) return;
  const hand = (s) => me.at(s * (0.4 + 0.04 * Math.sin(t * 0.7 + s)), 0.62 + 0.05 * Math.sin(t * 0.9 + 1.4 * s), 0.36 + 0.04 * Math.sin(t * 0.6));
  me.y = f.c.y + y;
  me.pose(delta, { spin: spin + 0.07 * Math.sin(t * 0.55), roll: 0.12 * Math.sin(t * 0.4), nod: V(-0.28 + 0.2 * awake, 0.08 * Math.sin(t * 0.5), 0.1), hands: { L: hand(1), R: hand(-1) }, mood });
  me.chimp.closed = awake < 0.5;
  if (awake) me.chimp.figure.uniforms.uBlink.value = 1 - awake;
}

// En av tingene de hadde på seg, rett foran deg i mørket.
const thing = (kind, who, name, long, size, turn) => ({ long, go(f) {
  f.eyes(0, 0, 0.95, 0, 0);
  f.thing = f.things[kind];
  f.thing.scale.setScalar(size);
  f.thing.visible = true;
  f.away();
  f.beam = 0.22;
}, play(f, t) {
  // Den driver sakte forbi og snur seg.
  f.thing.position.set(-0.07 + 0.05 * t, 0.05 - 0.035 * t, 0);
  f.thing.rotation.set(turn[0] + 0.1 * t, turn[1] + 0.22 * t, turn[2] + 0.12 * t);
  if (f.at(0.3)) f.deep.recall?.(who);
  if (f.at(0.45)) f.words(name, long - 0.75);
}, end(f) { f.thing.visible = false; } });

// Lengdene henger sammen med tidene for lyden i dyplys.js.
const SHOTS = [
  // Alt stopper. Bare hjertet er igjen.
  { long: BLACK, go(f) { f.away(); }, play(f) { f.dip = 1; } },
  // Så liten er han.
  { long: 9 - BLACK, go(f) {
    f.eyes(0, 0.9, 9, 0, 0.5);
    f.wreck.visible = true;
    f.ape(Math.PI / 2 + 0.25);
  }, play(f, t, delta) {
    drifts(f, delta, t, { y: 1.55 - 0.24 * t });
    f.wreck.position.set(-5.5, 0.9 - 0.3 * t, -8);
    f.wreck.rotation.set(-0.95 + 0.035 * t, 0.7 + 0.03 * t, 0.42 + 0.05 * t);
    f.beam = smooth(t, 0, 1.1);
  } },
  { long: 2.4, go(f) { f.wreck.visible = false; f.eyes(0.25, 0.75, 2.05, 0, 0.55); f.ape(Math.PI / 2 + 0.35); f.beam = 0.55; }, play(f, t, delta) { drifts(f, delta, t + 7, { y: 0.1 - 0.05 * t }); } },
  thing('flower', 'kiki', 'Kiki...', 2.6, 1.5, [1.2, -0.3, 0]),
  thing('glasses', 'pip', 'Pip...', 2.2, 1.15, [0.5, -0.35, 0.1]),
  thing('scarf', 'bo', 'Bo...', 1.8, 0.95, [1.0, -0.2, 0.2]),
  // Helt stille, og så åpner han øynene.
  { long: 3, go(f) { f.eyes(0, 0.72, 1.35, 0, 0.7); f.moves(0, 0, 0.1); f.ape(0.55); f.beam = 0.4; }, play(f, t, delta) {
    drifts(f, delta, t + 12, { y: 0.02 - 0.03 * t, spin: mix(-0.55, -0.3, smooth(t, 1.8, 2.9)), awake: smooth(t, 1.9, 2.2), mood: t < 2.2 ? 'sad' : 'brave' });
    if (f.at(0.4)) f.words('I miss you.', 1.6);
  } },
  // Mot det eneste lyset som er igjen.
  { long: 6, go(f) { f.eyes(0, -1.5, 4.6, 0, 1.0); f.ape(Math.PI); f.beam = 0.8; }, play(f, t, delta) {
    const { me } = f;
    if (f.at(0.5)) f.words('I will find you.', 2.4);
    f.glow = 0.5 * smooth(t, 1.2, 5.8);
    if (!me) return;
    // Lange tak: armene fram, ut og ned, og så glir han.
    const go = Math.max(0, t - 0.9);
    const beat = (go * 0.62) % 1;
    const pull = smooth(beat, 0.25, 0.6) * (1 - smooth(beat, 0.8, 1));
    const far = 0.75 * go + 0.16 * Math.sin(2 * Math.PI * (go * 0.62 - 0.55));
    me.y = f.c.y - 0.6 + 0.8 * far;
    me.chimp.z = f.c.z + 0.6 - 0.85 * far;
    const hand = (s) => me.at(s * mix(0.16, 0.7, pull), mix(1.35, 0.35, pull), mix(0.42, 0.1, pull));
    me.pose(delta, { spin: mix(-0.3, 0.55, smooth(t, 0.4, 1.4)), nod: V(-0.5, 0, 0), hands: { L: hand(1), R: hand(-1) }, mood: 'brave' });
    me.chimp.closed = false;
  } },
];

export class DarkNight extends Cuts {
  constructor(game, done) {
    super(game, SHOTS, done);
    const { head, world } = game;
    this.c = V(head.x, DOWN, head.z);
    Object.assign(this, { beam: 0, glow: 0, waited: 0, dark: 0 });
    this.group = new THREE.Group();
    this.group.position.copy(this.c);
    world.group.add(this.group);
    // Byen tegnes ikke mens du er her nede.
    this.rest = world.group.children.filter((o) => o !== this.group && o.visible);
    this.deep = new DeepSea(game, this.group);
    this.wreck = this.sunken();
    this.things = {};
    for (const kind of ['flower', 'glasses', 'scarf']) {
      this.group.add(this.things[kind] = keepsake(kind, 0.42));
      this.things[kind].visible = false;
    }
    game.cold = true;
  }

  get mood() { return { tension: 0, hunted: false, theme: 'savn' }; }

  // Båten med sine egne farger, slik de ser ut så dypt nede. Lyset tar mykt i det som vender opp, og treverket har skjolder og fuger.
  sunken() {
    const { mats, props } = this.game.world;
    const { root } = boatModel(mats, props);
    const stuff = (painted) => new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexColors: painted,
      vertexShader: `varying vec3 vN, vP, vL, vC;
        void main() {
          vL = position; vN = mat3(modelMatrix) * normal; vC = vec3(0.45);
          #ifdef USE_COLOR
            vC = color;
          #endif
          vec4 p = modelMatrix * vec4(position, 1.0);
          vP = p.xyz;
          gl_Position = projectionMatrix * viewMatrix * p;
        }`,
      fragmentShader: `varying vec3 vN, vP, vL, vC;
        float hash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        float noise(vec3 p) {
          vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(mix(hash(i), hash(i + vec3(1, 0, 0)), f.x), mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
            mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x), mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
        }
        void main() {
          vec3 n = normalize(gl_FrontFacing ? vN : -vN);
          float up = 0.5 + 0.5 * n.y, far = distance(vP, cameraPosition);
          float worn = 0.6 * noise(vL * vec3(3.0, 5.0, 1.6)) + 0.4 * noise(vL * vec3(11.0, 13.0, 6.0));
          float row = fract(vL.y * 6.5 + 0.03 * worn), wide = fwidth(vL.y * 6.5) + 0.05;
          float seam = 1.0 - 0.55 * (1.0 - smoothstep(0.0, wide, min(row, 1.0 - row)));
          vec3 paint = mix(vec3(dot(vC, vec3(0.33))), vC, 0.6) * mix(0.25, 1.15, worn) * seam;
          vec3 c = paint * (vec3(0.02, 0.07, 0.085) + vec3(0.16, 0.38, 0.4) * up * up);
          gl_FragColor = vec4(mix(vec3(0.002, 0.012, 0.016), c, exp(-far * 0.03)), 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.stuff = [stuff(false), stuff(true)];
    root.traverse((o) => { if (o.isSprite || o.isPoints || o.isInstancedMesh || o.material?.transparent) o.visible = false; else if (o.isMesh) o.material = this.stuff[o.geometry.attributes.color ? 1 : 0]; });
    root.scale.setScalar(1.7);
    root.visible = false;
    this.group.add(root);
    return root;
  }

  // Mørkt til apen er hentet.
  ready(delta) { this.waited += delta; return this.file !== undefined || this.waited > PATIENCE; }

  // Setter øynene i x, y, z og snur deg mot midten. Alt er målt fra der apen synker.
  eyes(x, y, z, tx, ty) {
    const { c } = this;
    this.stand(c.x + x, c.z + z, { x: c.x + tx, z: c.z }, Math.atan2(ty - y, z) * 0.8);
    this.raise(c.y + y);
  }

  // Det er den samme apen i alle bildene. Den lages i mørket i begynnelsen, så ingen bilder må vente på den.
  arrive() {
    if (!this.me && this.file) {
      if (this.game.me) this.game.me.root.visible = false;
      this.me = new Hero(this.game, this.file, { ...this.c, light: LIT });
    }
    super.arrive();
    if (this.shot === SHOTS[0]) this.going = true; // det er svart uansett, så tiden går mens alt gjøres klart
  }

  away() { if (this.me) this.me.chimp.root.visible = false; }

  ape(heading) {
    const { me, c } = this;
    if (!me) return;
    Object.assign(me.chimp, { x: c.x, z: c.z, heading });
    me.chimp.root.visible = true;
  }

  // Mango er ikke her. Dette er bare det han tenker.
  words(text, seconds) { this.game.sayPlain(text, seconds); }

  play(delta) {
    for (const o of this.rest) o.visible = false;
    super.play(delta);
    this.deep.update(delta, this.time, { beam: this.beam, glow: this.glow, sinks: SINKS * (1 - this.glow) });
    this.deep.sound?.(this.time);
  }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.me?.dispose();
    this.deep.dispose();
    for (const m of this.stuff) m.dispose();
    this.wreck.traverse((o) => o.geometry?.dispose());
    this.group.removeFromParent();
    for (const o of this.rest) o.visible = true;
  }
}
