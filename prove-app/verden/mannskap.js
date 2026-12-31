// Vennene dine i cockpiten på vei hjem. De gjemmer seg når noe går galt, ser ut av ruta og feirer når dere er framme.
import * as THREE from 'three';
import { FRIENDS, Mate } from './apeliv.js';
import { loadApes } from './ape.js';

// Der de sitter, i samme rekkefølge som i FRIENDS: til siden, opp fra øynene dine, bakover og veien de er vendt, målt fra setet ditt. De er like store her som ellers.
// Kiki og Pip sitter på pulten til venstre, bak spaken og med beina ut over kanten. Den er 0,44 under øynene dine og går fra 0,6 til 0,92 ut. Bo sitter på gulvet til høyre, i hjørnet bak pulten der.
export const SEATS = [[0.6, -1.03, 0.47, 0.6], [-0.67, -0.44, 0.29, -1.1], [-0.74, -0.44, -0.08, -1.3]];
// Bo kommer sist. Han klatrer inn over kanten, setter seg fast oppå pulten, og blir dyttet ned på plass når kalesjen smeller igjen. Tidene er sekunder etter at jageren kom.
const EDGE = [0.95, -0.1, 0.42, 1.3];
const STUCK = [0.66, -0.62, 0.36, 1.0];
const [DROPS, JAMS, SLAM, SITS] = [4.0, 4.35, 5.6, 5.85];
const TIGHT = 0.8;        // så smal må han gjøre seg

const smooth = THREE.MathUtils.smoothstep;
const mix = (a, b, k) => a.map((v, i) => THREE.MathUtils.lerp(v, b[i], k));
const at = new THREE.Vector3();

const ROUND = 0.5; // så stor plass en av dem tar rundt magen, i meter
const [ahead, eye, gaze] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

export class Crew {
  constructor(game, seat) {
    Object.assign(this, { game, seat, mates: [], time: 0, done: new Set(), wild: 0, lean: 0, thin: 1 });
    this.group = new THREE.Group(); // i verden, for hendene settes i verden
    game.scene.add(this.group);
    const light = { at: (x, y, z, nx, ny, nz) => new Float32Array(10).map((_, i) => (i < 3 ? [0.16, 0.18, 0.2][i] * (0.8 + 0.4 * ny) + this.day * [0.2, 0.18, 0.15][i] : 0)) };
    this.day = 0;
    const place = { ground: () => this.floor ?? 0, free: () => false, home: { x: 0, z: 0, r: 0 }, pals: [] };
    loadApes().then((file) => {
      if (this.gone) return;
      FRIENDS.forEach((who, i) => {
        const mate = new Mate(file, light, this.group, { ...place, pals: [] }, { x: 0, z: 0, who, sound: game.sound });
        this.mates.push(Object.assign(mate, { seat: SEATS[i], big: !i }));
        if (!i) mate.wedge = (...a) => this.wedge(mate, ...a);
      });
      game.cold = true;
    }).catch((error) => console.error(error)); // da flyr du alene, men kommer deg hjem
  }

  // Bo har det trangt. wild er hvor mye han vrir seg, fra 0 til 1.
  wedge(mate, delta, act, eye) {
    const t = this.time * 13;
    const { wild } = this;
    const wide = this.jammed ? wild : 0.4 * wild; // på plassen sin holder han hendene unna deg
    const hand = (s) => mate.at(s * (0.2 + 0.16 * wide), 0.5 - 0.14 * wide + 0.09 * wide * Math.sin(t + s * 1.6), 0.2 + 0.08 * wide);
    return { look: eye, mood: wild > 0.3 ? 'scared' : 'laugh', roll: -0.3 + 0.16 * wild * Math.sin(t * 0.8), hands: { L: this.jammed ? hand(1) : mate.at(-0.04, 0.4 + 0.03 * wild * Math.sin(t), 0.34), R: hand(-1) } }; // den innerste hånda ligger på magen, ellers stikker den gjennom seteryggen din
  }

  // Hvor Bo er på vei inn, i sekunder siden jageren kom.
  squeeze(mate, t) {
    const { game } = this;
    const once = (name, when, f) => { if (t >= when && !this.done.has(name)) { this.done.add(name); f(); } };
    once('inn', DROPS, () => mate.cry('sjimp-rop', 1));
    once('fast', JAMS + 0.15, () => { mate.cry('sjimp-klynk2', 1); game.say('“I fit! I fit!”', 2.4); });
    once('smell', SLAM, () => { mate.cry('sjimp-skrik', 0.9); game.sound.once('kroppsfall'); });
    this.wild = t < DROPS ? 0.2 : t < SLAM ? 1 : 1 - 0.85 * smooth(t, SITS, SITS + 1.2);
    const [x, y, z, way] = t < SLAM ? mix(EDGE, STUCK, smooth(t, DROPS, JAMS)) : mix(STUCK, mate.seat, smooth(t, SLAM, SITS));
    this.jammed = t < SLAM;
    const work = this.jammed && t > JAMS ? 1 : 0;
    this.lean = 0.13 * work * Math.sin(t * 11);
    this.thin = 1 - (1 - TIGHT) * smooth(t, DROPS, JAMS);
    return [x + 0.02 * work * Math.sin(t * 11), y - 0.05 * work * smooth(t, JAMS, SLAM) + 0.03 * work * Math.sin(t * 17), z, way];
  }

  // scary er sant når noe er ved ruta eller dere traff noe.
  update(delta, part, scary, time) {
    const { seat, game } = this;
    this.time += delta;
    this.day += ((['inn', 'knapper', 'tunnel'].includes(part) ? 0 : 1) - this.day) * Math.min(1, delta);
    seat.updateWorldMatrix(true, false);
    const turned = Math.atan2(-seat.matrixWorld.elements[8], -seat.matrixWorld.elements[10]);
    game.camera.getWorldPosition(eye);
    game.camera.getWorldDirection(gaze);
    const { elements } = game.camera.projectionMatrix, sees = Math.max(1.1, Math.atan(Math.hypot(1 / elements[0], 1 / elements[5]))) + 0.05; // fra midten og ut i hjørnet av bildet
    for (const mate of this.mates) {
      const [x, y, z, way] = mate.big && part === 'inn' ? this.squeeze(mate, time) : mate.seat;
      at.set(x, y, z).applyMatrix4(seat.matrixWorld);
      const { chimp } = mate;
      Object.assign(chimp, { x: at.x, z: at.z, heading: turned + way });
      mate.place.ground = () => at.y;
      const glad = part === 'hjem';
      if (glad && !mate.act?.glad) mate.begin(mate.big ? 'beat' : 'hop', { glad: true, low: true, length: 4 });
      const act = mate.big && (part === 'inn' || !glad) ? 'wedge' : scary || part === 'hyper' ? 'cower' : null;
      if (!act && ['cower', 'wedge'].includes(mate.act?.name)) mate.leave();
      if (mate.act?.name === 'tumble') mate.begin('sit');
      if (mate.act?.name === 'hop') mate.act.low = true; // det er tak rett over
      mate.update(delta, game.head, { x: at.x, z: at.z, act });
      // De du ikke ser, tegnes først når du snur deg.
      ahead.subVectors(at, eye).y += 0.35;
      mate.chimp.root.visible = part !== 'fly' || gaze.angleTo(ahead) - Math.asin(Math.min(1, (mate.big ? 1.6 : 1) * ROUND / ahead.length())) < sees;
      if (!mate.big) continue;
      if (part !== 'inn') { this.wild += ((scary || part === 'hyper' ? 0.9 : 0.15) - this.wild) * Math.min(1, delta * 4); this.lean = 0.05 * this.wild * Math.sin(this.time * 11); this.thin = TIGHT; }
      const { root } = mate.chimp;
      root.scale.x *= this.thin;
      root.scale.y *= 1 + 0.4 * (1 - this.thin);
      root.rotation.z += this.lean;
    }
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    for (const mate of this.mates) mate.dispose();
    this.mates.length = 0;
    this.group.removeFromParent();
  }
}
