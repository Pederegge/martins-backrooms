// Den lille klonen av deg: apen din i miniatyr, med de samme fargene, draktene og hatten, bare med større hode og kortere kropp.
// Du møter den i et glass på klonebanen og kan slippe den ut, og etter historien er den blant dyrene du kan velge, se velgdyr.js (Peder og Martin 29.12.2026).
// Den har de samme håndtakene som SmallPet i monstre/smaadyr.js, så den følger etter deg, spiser og blir klappet på samme måte. Den hermer etter deg: vinker du, vinker den.
import * as THREE from 'three';
import { GroundShadow } from '../monstre/bakkeskygge.js';
import { chosenApe } from '../monstre/valgt.js';
import { Chimp, loadApes } from './ape.js';
import { chosenHat, hatOff, putHat } from './hatter.js';
import { worn } from './oppgaver.js';
import { takeOff, wear } from './pynt-paa.js';
import { styled } from './stil.js';
import { clamp } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const { sin, cos, min, max } = Math;
const TINY = 0.46;           // så stor er den mot en vanlig ape
const HEAD = 1.34;           // og så mye større er hodet, så den ser ut som en unge
const LINED = 5;             // lenger unna enn dette tegnes ikke streken, i meter

// Slik ser du ut nå. Hos en venn er det vennen sitt utseende, se gjest.js.
export const myLook = () => ({ ape: chosenApe(), hat: chosenHat(), wears: worn(), style: styled() });
export const loadTiny = (look = myLook()) => loadApes(look.ape).then((file) => ({ file, look }));

export class TinyMe {
  constructor({ file, look }, kind, light, group, { x = 0, z = 0, heading = 0, ground = 0, size = 1 } = {}) {
    this.chimp = new Chimp(file, light, group, { x, z, heading });
    const { figure } = this.chimp;
    this.figure = figure;
    this.root = figure.root;
    const { face, hands, suit, hat, medal } = look.wears ?? {};
    this.hat = putHat(figure, this.root, look.hat);
    wear(this.chimp, { face, hands, suit, hat, medal, style: look.style }, { head: true, hatted: Boolean(look.hat) });
    this.lines = figure.meshes.filter((m) => m.name.endsWith('strek'));
    this.shadow = new GroundShadow(group);
    this.own = { crown: [0.40, 0.03], wide: 0.17 };
    Object.assign(this, { kind, x, z, heading, ground, size, air: 0, time: Math.random() * 20, speed: 0, hop: 9, shake: 9, phase: 0, joy: 0.4, eats: 0, low: 0, waves: 0, last: { x, z } });
    this.update(0, V(x, 1, z + 2));
  }

  get crown() { return this.spot(0, this.own.crown[0] * this.size + this.air, 0.03); }
  get head() { return this.figure.bones.Hode.getWorldPosition(V()); }
  spot(right, up, ahead) { const [s, c] = [sin(this.heading), cos(this.heading)]; return V(this.x + right * c + ahead * s, this.ground + up, this.z - right * s + ahead * c); }

  jump() { this.hop = 0; }
  shiver() { this.shake = 0; }
  wave() { this.waves = 1.8; }

  // Står dere overfor hverandre, gjør den det samme med hendene som deg, som et lite speil.
  copy(game) {
    if (!game.inVR) return null;
    const { head, forward } = game;
    const l = Math.hypot(forward.x, forward.z) || 1;
    const [fx, fz] = [forward.x / l, forward.z / l];
    const S = TINY * this.size;
    const out = {};
    for (const [side, h] of Object.entries(game.hands())) {
      const [x, y, z] = [h.position.x - head.x, h.position.y - head.y, h.position.z - head.z];
      if (y < -0.32) continue; // hånda henger bare ned
      const [right, ahead] = [z * fx - x * fz, x * fx + z * fz];
      out[side === 'R' ? 'L' : 'R'] = this.spot(right * S * 1.1, (0.74 + y) * S + this.air, clamp(ahead, 0.05, 0.6) * S);
    }
    return out;
  }

  // Det samme som update i SmallPet: pose, look, happy, closed og tilt.
  update(delta, eye, { pose = 'stand', look = null, happy = 0.4, closed = false, tilt = 0, hands = null } = {}) {
    const { chimp, figure, last, size } = this;
    const soft = (k) => (delta ? 1 - Math.exp(-k * delta) : 1);
    this.time += delta;
    const t = this.time;
    if (delta > 0) {
      const gone = Math.hypot(this.x - last.x, this.z - last.z);
      this.speed += ((gone < 0.8 ? gone / delta : 0) - this.speed) * soft(12);
      Object.assign(last, { x: this.x, z: this.z });
    }
    this.joy += (happy - this.joy) * soft(4);
    this.hop += delta;
    this.shake += delta;
    this.waves = max(0, this.waves - delta);
    const go = THREE.MathUtils.smoothstep(this.speed, 0.08, 0.5);
    const j = clamp(this.hop / 0.42, 0, 1);
    const leap = this.hop < 0.42 ? 4 * j * (1 - j) : 0;
    this.eats += ((pose === 'eat' ? 1 : 0) - this.eats) * soft(7);
    this.low += ((pose === 'lie' ? 1 : 0) - this.low) * soft(5);
    // Den bykser bortover på hendene: kroppen løftes når de to står i bakken, og svinger fram mellom dem.
    const pace = clamp(this.speed / (0.62 * size), 0, 4.2);
    this.phase = (this.phase + delta * pace) % 1;
    const w = 2 * Math.PI * this.phase;
    const up = go * Math.abs(sin(w)) * 0.10 * size;
    this.air = up + leap * 0.14 * size;
    const S = TINY * size;
    this.root.scale.setScalar(S);
    Object.assign(chimp, { x: this.x, z: this.z, heading: this.heading, ground: this.ground + this.air, closed });
    const wring = this.shake < 0.8 ? sin(Math.PI * this.shake / 0.8) * sin(this.shake * 40) : 0;
    const at = (side, right, high, ahead) => this.spot((side === 'L' ? 1 : -1) * right * S, high * S + this.air, ahead * S);
    const grip = {};
    for (const side of ['L', 'R']) {
      const s = side === 'L' ? 0 : 0.5;
      const idle = 0.02 * sin(t * 1.7 + 3 * s);
      const p = at(side, 0.30, 0.10 + idle, 0.16);
      let way = V(sin(this.heading), -0.9, cos(this.heading));
      if (go > 0.02) { // hendene settes foran og skyver bakover
        const f = (this.phase + 0.04 * s) % 1;
        const along = f < 0.5 ? 0.42 - 1.5 * f : -0.33 + 1.5 * (f - 0.5);
        const lift = f < 0.5 ? 0 : sin((f - 0.5) * 2 * Math.PI) * 0.26;
        const step = this.spot((side === 'L' ? 1 : -1) * 0.32 * S, (0.05 + lift) * S, along * S);
        p.lerp(step, go);
        way.lerp(V(sin(this.heading), -0.4, cos(this.heading)), go);
      }
      if (leap > 0) p.lerp(at(side, 0.40, 1.15, 0.1), leap);
      if (this.eats > 0.02) p.lerp(at(side, 0.10, 0.50 + 0.03 * sin(t * 15), 0.30), this.eats);
      if (this.waves > 0 && side === 'R') { const k = min(1, this.waves * 4, (1.8 - this.waves) * 5); p.lerp(at(side, 0.38 + 0.12 * sin(t * 11), 1.10, 0.14), k); way = way.lerp(V(0, 1, 0), k); }
      this.apes ??= { L: 0, R: 0 }; // hvor mye den hermer etter hver hånd
      this.apes[side] += ((hands?.[side] ? 1 : 0) - this.apes[side]) * soft(9);
      if (hands?.[side]) (this.copied ??= {})[side] = hands[side];
      if (this.apes[side] > 0.02 && this.copied?.[side]) { p.lerp(this.copied[side], this.apes[side]); way = way.lerp(V(0, 1, 0), this.apes[side]); }
      p.way = way.normalize();
      grip[side] = p;
    }
    const nod = pose === 'eat' ? V(0.28 + 0.06 * sin(t * 15), 0, 0) : this.low > 0.3 ? V(0.42 * this.low, 0, 0.2) : null;
    // Chimp regner i verden, så hodet må få sin egen størrelse før hendene festes.
    figure.bones.Hode.scale.setScalar(HEAD);
    this.lean(wring);
    chimp.update(delta, eye, { look, hands: grip, roll: tilt + 0.25 * wring, nod, mood: happy > 0.75 ? 'happy' : 'calm' });
    figure.bones.Hode.scale.setScalar(HEAD);
    if (this.hat?.blades) this.hat.blades.rotation.y += delta * 9;
    const far = Math.hypot(this.x - eye.x, this.z - eye.z);
    for (const m of this.lines) m.visible = far < LINED;
    if (this.root.visible) this.shadow.lay(this.x, this.ground + 0.006, this.z, this.own.wide * size * (1 - 0.4 * min(1, this.air / 0.3)), figure); else this.shadow.mesh.visible = false;
  }

  // Den rister på seg.
  lean(wring) { this.chimp.spin = 0; this.chimp.root.rotation.z = 0.2 * wring; }

  dispose() {
    if (this.hat) hatOff(this.hat);
    takeOff(this.chimp);
    this.shadow.mesh.removeFromParent();
    this.root.removeFromParent();
    this.chimp.dispose();
  }
}
