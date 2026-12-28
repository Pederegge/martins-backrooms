// Holdningen til Bo, Kiki og Pip, den samme på toppen og i modusene: Bo er den kule, Kiki erter, og Pip har alltid en plan (Peder 28.12.2026).
// Dette er bevegelser som de andre i apeliv.js, og legges til på Buddy i vennevaner.js og Bot i medspillere.js. Hva de sier og når, står i vennedag.js og ablegoyer.js.
import * as THREE from 'three';
import { gap } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const [FIRST, AGAIN] = [0.95, 0.95]; // sekunder til det første hoppet mot hånda, og mellom hoppene
const FALL = 0.5;                    // så lenge varer et hopp

export const FAKTER = {
  // Bo: armene i kors, og hodet gynger med i takten. act.beat() er takten, hvis det er musikk.
  chill(delta, act, eye) {
    if (gap(eye, this) < 7) this.turn(delta, eye.x, eye.z, 2);
    const b = act.beat?.() ?? act.time * 1.3;
    const up = smooth(act.time, 0, 0.4);
    const { heading } = this.chimp;
    const hand = (s) => Object.assign(this.at(s * (0.2 - 0.25 * up), 0.24 + (s > 0 ? 0.14 : 0.07) * up, s > 0 ? 0.34 : 0.28), { way: V(-s * Math.cos(heading), 0.3, s * Math.sin(heading)).normalize() }); // fingrene peker innover, og armene ligger utenpå magen
    const nod = 0.5 + 0.5 * Math.cos(2 * Math.PI * b);
    return { look: eye, nod: V(0.15 * nod - 0.05, 0, 0), roll: 0.04 * Math.sin(Math.PI * b), mood: 'brave', hands: { L: hand(1), R: hand(-1) } };
  },

  // Kiki: en hånd i siden, lener seg inn mot deg, og vifter med en finger.
  lean(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 7);
    const up = smooth(act.time, 0, 0.25);
    const sway = Math.sin(act.time * 3.4);
    const wag = act.time % 1.8 < 0.9 ? 0.07 * Math.sin(act.time * 14) : 0;
    act.high = 0.03 * Math.abs(sway);
    return { look: eye, nod: V(0.14 * up, 0, 0), roll: 0.2 * sway * up, mood: 'laugh', hands: { L: this.at(0.23, 0.3, 0.03), R: this.at(-0.16 + wag, 0.3 + 0.32 * up, 0.36) } };
  },

  // Kiki: tomlene i ørene og vifter med hendene.
  taunt(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 7);
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 0.8); }
    const { crown } = this.chimp.build;
    act.high = 0.1 * Math.abs(Math.sin(act.time * 7));
    const hand = (s) => this.at(s * (0.24 + 0.04 * Math.sin(act.time * 17)), crown - 0.1 + 0.03 * Math.sin(act.time * 17 + s), 0.04);
    return { look: eye, roll: 0.16 * Math.sin(act.time * 7), mood: 'laugh', hands: { L: hand(1), R: hand(-1) } };
  },

  // Pip: gnir seg i hendene. Han ser på den han skal lure, act.at, og så på deg for å sjekke at du følger med.
  scheme(delta, act, eye) {
    const you = !act.at || act.time % 2.4 > 1.3;
    const to = you ? eye : act.at;
    this.turn(delta, to.x, to.z, 4);
    const rub = 0.045 * Math.sin(act.time * 15);
    const bob = 0.012 * Math.sin(act.time * 7);
    return { look: to, nod: V(0.12, 0, 0), roll: 0.07 * Math.sin(act.time * 2.6), mood: you ? 'laugh' : 'busy', hands: { L: this.at(0.05, 0.44 + rub + bob, 0.28), R: this.at(-0.04, 0.44 - rub + bob, 0.3) } };
  },

  // High five med en av de andre. act.pal er den andre, og act.misses er hvor mange ganger den minste hopper uten å nå opp. Den som hopper, sier fra med act.onHit(stedet).
  clash(delta, act, eye) {
    const { pal, misses = 0 } = act;
    if (!pal) return null;
    this.turn(delta, pal.x, pal.z, 9);
    const hit = FIRST + AGAIN * misses + FALL / 2;
    const up = smooth(act.time, 0.1, 0.45) * (1 - smooth(act.time, hit + 0.35, hit + 0.65));
    const own = this.at(-0.13, 0.42 + 0.6 * up, 0.3);
    if (act.time > hit + 0.9) return null;
    const rest = this.at(0.18, 0.3, 0.2);
    const tall = this.size > pal.size;
    if (tall) { this.palm = own.clone(); own.y -= 0.1 * smooth(act.time, hit, hit + 0.05) * (1 - smooth(act.time, hit + 0.1, hit + 0.3)); return { look: pal.at(0, 0.7, 0), mood: 'happy', hands: { R: own, L: rest } }; }
    const to = pal.palm ?? own;
    const need = Math.max(0.04, to.y - (this.chimp.ground + 1.02 * this.size));
    const n = Math.floor((act.time - FIRST) / AGAIN);
    const t = act.time - FIRST - AGAIN * n;
    const jump = act.time > FIRST && n <= misses && t < FALL ? Math.sin(Math.PI * t / FALL) : 0;
    act.high = jump * need * (n < misses ? 0.55 : 1);
    if (act.time >= hit && !act.hit) { act.hit = true; act.onHit?.(to); this.cry('sjimp-glad', 0.9); }
    const reach = n === misses ? jump : 0.35 * jump;
    own.lerp(to.clone().setY(to.y - act.high), reach);
    return { look: to, mood: act.hit ? 'laugh' : 'busy', hands: { R: own, L: rest } };
  },
};
export const clashes = (misses) => FIRST + AGAIN * misses + FALL / 2 + 0.9; // så lenge varer det
