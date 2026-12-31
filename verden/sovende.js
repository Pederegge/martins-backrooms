// Blekkspruten som sover på bunnen av havet, i det mørkeste dypet. Den dekker nesten hele bunnen, og to av perlene ligger mellom armene.
// Svømmer du rolig, merker den deg ikke. Fort svømming og berøring vekker den litt etter litt: først går et øye opp, og så griper den etter deg med armene.
// Den tar aldri liv. Får den tak i deg, koster det luft, og så sovner den igjen. Ålen våger seg ikke bort til den.
import * as THREE from 'three';
import { ARMS, glide, makeKraken } from '../monstre/blekksprut.js';
import { CELL, SEA } from './bane.js';
import { TIPS } from './steder.js';
import { glowOf } from './dypet.js';
import { coarse } from './grovt.js';
import * as look from './flater.js';
import { rules } from './nivaa.js';
import { buildEdge } from './ytterkant.js';

export const SCALE = 1.5;        // så stor er den mot den i stormen, uten forstørrelsen der. Armene rekker fra den ene enden av bunnen til den andre
const SUNK = 3.5;                  // så langt nede i sanden er roten, i dens egne mål
const NEAR = [25, 12];            // meter fra hodet: her begynner den å merke deg, og her merker den alt
const FAST = [1.3, 3];           // meter i sekundet: så rolig er stille, og så fort er bråk
const RISE = { swim: 0.2, touch: 0.45, calm: -0.14 }; // hvor fort den våkner, og hvor fort den sovner igjen, i sekundet
const PEEKS = 0.42;              // da går det første øyet opp
const STRIKE = { warn: 1.9, hit: 0.4, wide: 2.8, reach: 31, rest: 10, tries: 3, pause: 1.3 }; // sekunder fra den løfter armen til den griper, grepet, hvor nær tuppen må komme, hvor langt fra hodet den når, hvor lenge den lar deg være etterpå, og hvor mange ganger den prøver før den sovner
const HOLD = { most: 4.2, pull: 1.7, need: 3.2, stop: 13 }; // har den deg: lengste tid i sekunder, farten inn mot munnen, hvor mange meter du må svømme imot før du er løs, og hvor nær munnen den drar deg
const FEARED = 19;               // så nær våger ikke ålen seg, i meter
const SKULL = [4.4, 6.2, 5.4];   // halve hodet i bredden, høyden og dybden, i dens egne mål, med plass til deg utenfor
const SEEN = 74;                 // lenger unna er den borte i mørket, og tegnes ikke

const ROUGH = [34, 38];           // meter fra hodet: nærmere enn det første er alt med, og lenger unna enn det andre er sugekoppene og de minste flatene borte

const { smoothstep: smooth, clamp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);
const [a, b, c] = Array.from({ length: 3 }, () => new THREE.Vector3());

// Lyset på havbunnen: et svakt blått skjær ovenfra, litt der du er, og fargen fra perlene.
const gems = { uGem: { value: [0, 1].map(() => new THREE.Vector4(0, -999, 0, 0)) }, uGemTint: { value: [0, 1].map(() => new THREE.Vector3()) }, uStir: { value: 0 } };
const DARK = /* glsl */`
  ${look.FINISH}
  uniform vec4 uGem[2]; uniform vec3 uGemTint[2]; uniform float uStir;
  uniform sampler2D uNoise;
  const vec3 uSunny = vec3(0.10, 0.20, 0.24), uSoft = vec3(0.012, 0.03, 0.04), uWay = vec3(0.25, 0.93, 0.27); const float uDim = 1.0, uBolt = 0.0;
  // Den er nesten svart og våt. Vannet mellom dere tar fargen først, og langt unna er den bare en skygge.
  vec3 seaside(vec3 c, vec3 n, vec3 p, vec3 shine) {
    vec3 view = cameraPosition - p; float d = length(view), facing = max(dot(n, view / d), 0.0), top = max(n.y, 0.0);
    c = mix(vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.8, 0.96, 1.0), c, 0.4);
    float net = texture2D(uNoise, p.xz * 0.055 + uTime * 0.011).r - texture2D(uNoise, p.xz * 0.07 - uTime * 0.009 + 0.4).r; // lyset fra flaten spiller over ryggen
    net = pow(max(1.0 - abs(net) * 3.2, 0.0), 5.0) * smoothstep(0.1, 0.8, n.y);
    vec3 light = vec3(0.09, 0.20, 0.26) * (0.16 + 0.75 * top * top + 0.8 * net) + vec3(0.7, 0.9, 1.0) * 0.5 * facing / (1.0 + 0.03 * d * d);
    for (int i = 0; i < 2; i++) {
      vec3 to = uGem[i].xyz - p; float far = length(to);
      light += uGemTint[i] * uGem[i].w * (0.25 + 0.75 * max(dot(n, to / far), 0.0)) * pow(max(1.0 - far / 11.0, 0.0), 1.6);
    }
    float edge = pow(1.0 - facing, 3.0);
    c = c * 1.5 * light + shine * mix(vec3(0.55, 0.8, 0.9), vec3(1.25, 0.62, 0.35), smoothstep(0.02, 0.12, shine.r - shine.b)) * (0.13 + 0.5 * uStir) + vec3(0.02, 0.075, 0.085) * edge * (0.15 + top);
    float clear_ = exp(-pow(d * uFog * 0.72, 1.35));
    vec3 far_ = waterAt(-view / max(d, 0.01)) * (1.0 - exp(-pow(d * 0.05, 1.35)));
    return finish(c * clear_ + far_ * mix(0.22, 1.0, smoothstep(30.0, 72.0, d)) * (1.0 + 0.5 * edge * top));
  }`;

export class Sleeper {
  static async make(bane) {
    const one = new Sleeper(bane);
    const kraken = one.kraken = await makeKraken({ DUSTY: DARK, air: { ...look.shared, ...gems } }, { own: true, tears: false });
    kraken.root.traverse((o) => { if (o.isMesh) o.material.fragmentShader = o.material.fragmentShader.replace('dusty(c, n, p) + shine', 'seaside(c, n, p, shine)'); });
    kraken.stand(1, 1);
    kraken.root.name = 'sover';
    kraken.root.position.copy(one.at);
    kraken.root.scale.setScalar(SCALE);
    kraken.root.rotation.y = one.turn;
    for (let i = 0; i < 40; i++) one.pose(0.1, null);
    one.edge = buildEdge(bane, gems.uStir, one.at.x, one.at.z);
    kraken.root.visible = false; // oppe ved flaten tegnes den ikke. update() viser den når du er dypt nok
    return one;
  }

  constructor(bane) {
    const [x, z] = [(bane.sleeper.x + 0.5) * CELL, (bane.sleeper.y + 0.5) * CELL];
    const bed = (px, pz) => -SEA - bane.abyss.extra(px, pz); // den ligger litt utenfor kartet
    this.at = new THREE.Vector3(x, bed(x, z), z);
    this.turn = 0.16 * bane.sleeper.side;
    this.low = new THREE.Vector3(0, -SUNK, 0);
    this.skull = new THREE.Vector3();
    this.arms = Array.from({ length: ARMS }, (_, i) => ({ i, tip: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3(), power: 0, spit: 0, curl: 0, whip: 0 }));
    // Armene ligger utover hele bunnen, og tuppene krøller seg. Fra høyre til venstre, sett fra den selv.
    const { side } = bane.sleeper;
    this.lies = (side > 0 ? TIPS : [...TIPS].reverse()).map(([dx, to], i) => {
      a.set(x + side * dx, 0, to);
      a.y = 1 + bed(a.x, a.z);
      return { at: this.own(a, new THREE.Vector3()), curl: CURLS[i] };
    });
    this.eye = new THREE.Vector3(0, 6, 30);
    Object.assign(this, { time: 0, stir: 0, lids: 1, strike: null, rest: 0 }); // ansiktet vender ut over bunnen, litt inn mot midten
  }

  // Fra verden til dens egne mål.
  own(p, to) { return to.copy(p).sub(this.at).applyAxisAngle(UP, -this.turn).divideScalar(SCALE); }

  // Og tilbake.
  out(p, to) { return to.copy(p).multiplyScalar(SCALE).applyAxisAngle(UP, this.turn).add(this.at); }

  // Armene ligger utover bunnen, og tuppene krøller seg litt når den puster. Er den våken, letes det med dem.
  pose(delta, head) {
    this.time += delta;
    const breath = Math.sin(this.time * 0.75);
    if (head) this.own(head, this.eye);
    this.up = (this.up ?? 0) + ((this.strike || this.held ? 1 : 0) - (this.up ?? 0)) * Math.min(1, delta * 1.2);
    for (const arm of this.arms) {
      const { i } = arm;
      const { at, curl: bent } = this.lies[i];
      let pace = 1.1;
      arm.goal.copy(at).y += 0.3 * Math.sin(this.time * 0.75 - i * 0.6) + this.up * (1.6 + 1.2 * Math.sin(this.time * 1.3 + i * 1.9));
      let [power, curl, whip, lie] = [0, bent + 0.12 * breath, 0, 1 - 0.35 * this.up];
      if (this.held?.arm === i) {
        this.own(this.held.at, arm.goal);
        [power, curl, pace, lie] = [0.45, 1.2, 9, 0];
      } else if (this.strike?.arm === i) {
        const { time, spot } = this.strike;
        lie = 0;
        if (time < STRIKE.warn) { arm.goal.copy(spot).multiplyScalar(0.82).y = spot.y + 6.5; [power, curl, pace] = [0.6 * smooth(time, 0, 1), 1.6, 2.4]; } else { arm.goal.copy(spot); [power, curl, whip, pace] = [0.1, 0, 1, 9]; }
      }
      arm.power += (power - arm.power) * Math.min(1, delta * 4);
      arm.lie = (arm.lie ?? 1) + (lie - (arm.lie ?? 1)) * Math.min(1, delta * 3);
      arm.whip = whip;
      arm.curl = curl;
      glide(arm.tip, arm.v, arm.goal, pace, delta);
    }
    this.kraken.update(delta, { at: this.low, heading: 0, look: this.eye, mouth: Math.max(0.1 + 0.08 * breath, 0.95 * this.up), sleep: 1 - 0.12 * smooth(this.stir, 0.5, 1) - 0.3 * this.up, lids: this.lids, arms: this.arms });
    this.out(this.kraken.head, this.skull);
  }

  // Er du borti en arm? push er hvor langt inni den du er, og b er stedet på armen som er nærmest.
  touched(head) {
    this.own(head, a);
    let push = 0;
    for (const { i } of this.arms) for (let t = 0.12; t < 0.97; t += 0.05) {
      const into = 1.75 * (1 - t) ** 0.72 + 0.5 - this.kraken.spot(i, t, c).distanceTo(a);
      if (into > push) { push = into; b.copy(c); }
    }
    return push;
  }

  // I mørket langt unna ser du bare omrisset, så da er den lettere å tegne.
  thin(far) {
    const rough = far > ROUGH[this.rough ? 0 : 1];
    if (rough === this.rough) return;
    this.rough = rough;
    this.kraken.root.traverse((m) => {
      if (m.isSkinnedMesh && (m.userData.fine ?? m.geometry).index.count > 9000) { m.userData.fine ??= m.geometry; m.geometry = rough ? coarse(m.userData.fine) : m.userData.fine; }
      if (m.geometry?.userData.tube) m.geometry.setDrawRange(0, rough ? m.geometry.userData.tube : Infinity);
    });
  }

  update(delta, dive) {
    const { game } = dive;
    const { head } = game;
    this.sound = game.sound;
    const { root } = this.kraken;
    const far = this.far = this.skull.distanceTo(head);
    root.visible = far < SEEN && head.y < -12;
    this.edge.visible = head.y < -12;
    const moved = this.was ? this.was.distanceTo(head) / Math.max(delta, 0.001) : 0;
    (this.was ??= new THREE.Vector3()).copy(head);
    if (!root.visible || !delta) return;
    this.thin(far);
    this.speed = (this.speed ?? 0) + (Math.min(moved, 8) - (this.speed ?? 0)) * Math.min(1, delta * 3);
    this.gems(dive);
    if (far < FEARED) for (const eel of game.eels ?? []) eel.held = Math.max(eel.held ?? 0, 1.5);

    const calm = dive.ready; // har du alle perlene, er det ålen som er etter deg, og da sover den
    const near = smooth(far, NEAR[1], NEAR[0]) * -1 + 1;
    this.rest = Math.max(0, this.rest - delta);
    const bumped = this.shove(game, delta);
    const inside = this.held ? 0 : this.touched(head);
    if (inside > 0.1 && !game.trip) { // armene er faste og glatte, så du glir utenom
      a.sub(b).normalize().applyAxisAngle(UP, this.turn).multiplyScalar(Math.min(1, inside * 2) * 4 * delta);
      game.body.position.x += a.x;
      game.body.position.z += a.z;
      game.low += Math.max(0, a.y);
    }
    let push = RISE.calm;
    if (!this.rest && !this.strike && !this.held && !calm) {
      const loud = near * smooth(this.speed, ...FAST);
      if (loud > 0.05) push = RISE.swim * loud * rules().tough;
      if (inside > 0 || bumped) push = Math.max(push, RISE.touch * rules().tough * smooth(this.speed, 0.2, 1.2));
    }
    if (!this.strike && !this.held) this.stir = clamp(this.stir + push * delta, 0, 1);
    const open = this.strike || this.held ? 1 : smooth(this.stir, PEEKS - 0.1, 0.9);
    this.lids += (1 - 0.85 * open - this.lids) * Math.min(1, delta * (open > 1 - this.lids ? 5 : 1.2));

    // Første gang du ser den, og når øyet går opp.
    if (!this.met && far < 30 && !game.note.visible) { this.met = true; game.say('Shh! It sleeps here.\nSwim slowly!', 4); }
    const peeks = this.stir > PEEKS;
    if (peeks && !this.peeked) {
      this.growl(1.1, 0.5);
      game.shudder?.(0.5, 500);
      if (!this.told) { this.told = true; game.say('It heard you!\nStay still!', 3); }
    }
    this.peeked = peeks || (this.peeked && this.stir > PEEKS - 0.15);
    if (this.stir >= 1 && !this.strike && !this.held) this.wake(head, game);
    if (this.held) this.drag(delta, dive);
    else if (this.strike) this.lash(delta, dive);
    this.snore = (this.snore ?? 1) - delta;
    if (this.snore < 0 && !this.strike && !this.held) { this.snore = 8.4; if (far < 45) this.growl(0.8, 0.28); } // like lang tid som et pust
    this.pose(delta, head);
  }

  // Hodet er fast. Svømmer du inn i det, glir du rolig ut igjen, og det merker den.
  shove(game, delta) {
    this.own(game.head, a);
    b.copy(this.kraken.head).add(c.set(0, 3, 0.6));
    const deep = 1 - Math.hypot((a.x - b.x) / SKULL[0], (a.y - b.y) / SKULL[1], (a.z - b.z) / SKULL[2]);
    if (deep <= 0) return false;
    a.sub(b).setY(0).normalize().applyAxisAngle(UP, this.turn).multiplyScalar(Math.min(1, deep * 4) * 5 * delta);
    game.body.position.x += a.x;
    game.body.position.z += a.z;
    return true;
  }

  growl(level, rate) { this.sound?.from('blekkbrol', this.skull.toArray(), { level, rate, reach: 20 }); }

  // Den løfter armen som er nærmest deg. Kommer du deg unna før den griper, bommer den, og da prøver den igjen med en annen.
  wake(head, game, tries = STRIKE.tries) {
    this.own(head, a);
    const last = this.strike?.arm;
    const arm = this.arms.filter(({ i }) => i !== last).reduce((p, q) => (q.tip.distanceTo(a) < p.tip.distanceTo(a) ? q : p)).i;
    this.strike = { time: 0, arm, spot: a.clone(), done: false, tries };
    this.growl(tries === STRIKE.tries ? 2.4 : 1.3, tries === STRIKE.tries ? 0.6 : 0.8);
    game.shudder?.(1, 700);
    if (tries === STRIKE.tries) game.say('It is awake!\nSwim away!', 2.5);
  }

  sleepy() { this.strike = this.held = null; this.stir = 0.3; this.rest = STRIKE.rest; }

  lash(delta, dive) {
    const { game } = dive;
    const s = this.strike;
    s.time += delta;
    if (s.time < STRIKE.warn - 0.3) this.own(game.head, s.spot);
    if (s.time > STRIKE.warn + STRIKE.hit && !s.done) {
      s.done = true;
      this.out(s.spot, a);
      this.sound?.from('armslag', a.toArray(), { level: 1.6, rate: 0.5, reach: 14 });
      game.shudder?.(0.6, 250);
      if (a.distanceTo(game.head) < STRIKE.wide && this.far < STRIKE.reach && !game.trip) {
        this.held = { arm: s.arm, at: game.head.clone(), time: 0, fought: 0 };
        this.strike = null;
        game.shudder?.(1, 900);
        this.growl(2, 0.9);
        game.say('It got you!\nSwim to get free!', 2.6);
        return;
      }
    }
    if (s.time < STRIKE.warn + STRIKE.pause) return;
    if (s.tries > 1 && this.far < STRIKE.reach && !dive.ready) this.wake(game.head, game, s.tries - 1);
    else this.sleepy();
  }

  // Den har deg, og drar deg rolig inn mot munnen. Svømmer du imot, slipper den. Gjør du ingenting, slipper den også, men da mister du mer luft.
  drag(delta, dive) {
    const { game } = dive;
    const h = this.held;
    h.time += delta;
    h.fought += Math.min(0.2, game.head.distanceTo(h.at)); // så langt har du flyttet deg selv siden sist
    this.out(a.copy(this.kraken.head).add(b.set(0, -1, HOLD.stop / SCALE)), c);
    b.subVectors(c, h.at);
    const left = b.length();
    if (left > 0.5) {
      a.copy(h.at).addScaledVector(b, Math.min(1, (HOLD.pull * smooth(h.time, 0, 0.8) * delta) / left));
      if (!game.bane.massive?.touches(a.x, a.y, a.z, 0.7)) h.at.copy(a);
    }
    game.body.position.x += h.at.x - game.head.x;
    game.body.position.z += h.at.z - game.head.z;
    game.low += h.at.y - game.head.y;
    game.arms?.velocity?.multiplyScalar(Math.exp(-3 * delta));
    this.squeeze = (this.squeeze ?? 0) - delta;
    if (this.squeeze < 0) { this.squeeze = 0.55; game.shudder?.(0.35 + 0.4 * (h.fought / HOLD.need), 180); }
    const free = h.fought > HOLD.need;
    if (!free && h.time < HOLD.most && !game.trip) return;
    if (!game.trip) {
      dive.sting(!free);
      c.subVectors(game.head, this.skull).setY(2).normalize();
      game.arms?.velocity?.addScaledVector(c, 3.5); // et dytt bort fra den
      if (free) game.say('You got free!', 2);
    }
    this.sleepy();
  }

  // Tar du en perle rett ved den, åpner den et øye og ser på deg. Er du rolig, lukker det seg igjen.
  robbed() { if (this.far < NEAR[0] && !this.strike && !this.held) { this.stir = Math.max(this.stir, 0.62); this.rest = 0; } }

  // Perlene som ligger igjen, lyser på huden.
  gems({ quest, found }) {
    let n = 0;
    for (const item of quest.items) {
      if (n > 1 || item.kind !== 'perle' || found.has(item.id) || item.home.distanceTo(this.skull) > 19) continue;
      gems.uGem.value[n].set(item.home.x, item.home.y + 0.4, item.home.z, 1.5);
      gems.uGemTint.value[n++].set(...glowOf(item.id));
    }
    for (; n < 2; n++) gems.uGem.value[n].w = 0;
    gems.uStir.value = this.stir;
  }

  reset() { Object.assign(this, { stir: 0, lids: 1, strike: null, held: null, rest: 3, was: null }); }
}

// Hvor mye tuppen av hver arm krøller seg.
const CURLS = [1.2, 0.9, 1.7, 2.2, 2, 1.4, 0.8, 1.3];
