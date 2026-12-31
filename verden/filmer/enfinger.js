// «Én finger»: apen kutter tre monstre så fort at de ikke merker det. Så velter den dem med én finger.
// Brukes når to eller tre faller nesten samtidig. Tidene følger lydsporet, som er laget til akkurat dette opplegget.
import * as THREE from 'three';
import { loadApes } from '../ape.js';
import * as fx from '../reprisefx.js';
import { clamp, curve, FilmLight, lerp, loadVictims, shoot, smooth, Star, track, V, Victim } from '../reprisescene.js';

// Når hodet har stoppet ved kneet, står bildet til man har rukket å le. Alt etter det kommer så mye senere, også i lydsporet.
export const PAUSE = [10.79, 1.1];
export const LONG = 14 + PAUSE[1];
const HITS = [2.2, 1.8, 1.4];           // liten, vanlig, stor
const THUDS = [8.2, 8.58, 9.52];
const FALLS = [7.8, 8.12, 8.98];
const PLACES = [[0.64, -0.62], [0.1, -1.75], [-0.6, -2.85]];
const SIZES = [0.72, 1, 1.28];
const DOWN = 2.6;
const TAU = Math.PI * 2;

// Svevet: midten av kroppen. Den ene saltoen er unnagjort for hvert hode, og farten faller idet bladet går gjennom.
const FLIGHT = curve([[0.9, [-1.0, 0.42, -4.12]], [1.12, [-0.86, 1.75, -3.7]], [1.4, [-0.5, 2.8, -2.95]], [1.8, [0, 2.5, -1.85]], [2.2, [0.34, 1.95, -0.75]], [2.44, [0.14, 1.05, -0.16]], [2.6, [0, 0.24, 0]]]);
function spin(t) {
  if (t < 1.4) return Math.PI * smooth(t, 0.92, 1.4 + 0.5) / smooth(1.4, 0.92, 1.9);
  if (t > 2.2) return 5 * Math.PI + Math.PI * (1 - (1 - clamp((t - 2.2) / 0.34, 0, 1)) ** 1.6);
  const u = (t - 1.4) / 0.4;
  return Math.PI + TAU * (u - 0.1 * Math.sin(TAU * u));
}

const SHOTS = [
  { from: 0, to: 0.9, fov: 52, fov2: 50, at: [-4.7, 0.26, -4.3], at2: [-4.5, 0.55, -4.0], look: [-0.6, 1.0, -3.95], look2: [0, 1.3, -3.95] },
  { from: 0.9, to: DOWN, fov: 50, path: (t) => { const z = track([[0.9, -3.45], [1.4, -2.7], [2.2, -0.75], [2.6, -0.2]])(t); return [-4.5, 0.55, z - 0.55]; },
    aim: (t) => { const p = FLIGHT(t); return [0, track([[0.9, 1.3], [1.3, 1.85], [2.1, 1.6], [2.6, 1.0]])(t), lerp(p[2], track([[0.9, -3.78], [1.4, -2.9], [2.6, -0.3]])(t), 0.5)]; }, roll: (t) => 0.13 * Math.sin(Math.PI * smooth(t, 0.9, 2.6)) },
  { from: DOWN, to: 4.8, until: 3.8, ease: (k) => 1 - (1 - k) ** 3, fov: 40, at: [-0.05, 0.25, 4.6], at2: [-0.05, 0.4, 3.8], look: [-0.08, 0.95, 0], look2: [-0.08, 0.88, 0], shake: (t) => 0.03 * Math.max(0, 1 - (t - DOWN) / 0.22) },
  { from: 4.8, to: 6.6, fov: 44, at: [1.0, 1.1, 1.2], at2: [0.97, 1.1, 1.08], look: [0.3, 1.0, -1.5], look2: [0.3, 1.0, -1.5] },
  { from: 6.6, to: 9.8, until: 7.2, fov: 45, at: [0.1, 0.95, 3.9], at2: [0.1, 0.98, 3.62], look: [0, 0.78, 0], look2: [0, 0.76, 0] },
  { from: 9.8, to: 10.8, fov: 45, at: [0.3, 0.44, 2.25], at2: [0.28, 0.44, 2.08], look: [0.2, 0.45, 0.1], look2: [0.2, 0.45, 0.1] },
  { from: 10.8, to: 11.3, fov: 30, still: true, at: [-0.95, 1.95, -5.3], look: [-1.3, 2.03, -7] },
  { from: 11.3, to: 99, until: 13.1, ease: (k) => 1 - (1 - k) ** 3, fov: 50, at: [0.1, 0.18, 2.4], at2: [0.1, 0.35, 4.3], look: [-0.05, 0.95, 0], look2: [-0.08, 1.2, 0] },
];

export class Take {
  // set: { scene, camera, renderer, crowd, mango, origin }. ape er hvem som spilles, sword et ferdig sverd, viewers seertallet.
  constructor(set, { ape = undefined, sword = null, viewers = [18200, 43650], title = 'DOWN THEY GO!' } = {}) {
    Object.assign(this, { ...set, ape, viewers, title, own: sword, t: 0, props: [] });
    this.origin ??= V(43.3, 0, 33);
  }

  async load() {
    const [file, kinds] = await Promise.all([loadApes(this.ape), loadVictims(['monster-liten', 'monster', 'monster-stor']), fx.loadFont()]);
    const { scene, origin } = this;
    const W = this.W = (x, y, z) => V(x, y, z).add(origin);
    this.group = new THREE.Group();
    scene.add(this.group);
    this.lit = new FilmLight();
    this.star = new Star(file, this.lit, { ape: this.ape, sword: this.own });
    this.group.add(this.star.root);
    this.monsterLight = new FilmLight();
    this.victims = kinds.map((kind, i) => { const m = new Victim(kind, this.monsterLight, { size: SIZES[i], x: origin.x + PLACES[i][0], y: origin.y, z: origin.z + PLACES[i][1] }); this.group.add(m.root); return m; });
    const add = (o) => { this.group.add(o.root); return o; };
    this.trail = add(new fx.BladeTrail({ life: 0.3, wide: 0.75, over: 0.04 }));
    this.cuts = HITS.map((_, i) => add(new fx.CutLine({ cut: 0, wide: 0.085 * SIZES[i], deep: 0.09 * SIZES[i], turn: i, thick: 0.007 })));
    this.landing = add(new fx.Dust({ at: W(0, 0, 0), start: DOWN, kind: 'landing', scale: 1 }));
    this.puff = add(new fx.Dust({ at: W(-1.0, 0, -4.2), start: 0.88, kind: 'landing', scale: 0.6, seed: 4 }));
    this.thuds = THUDS.map((start, i) => add(new fx.Dust({ at: W(PLACES[i][0], 0, PLACES[i][1] - 0.9 * SIZES[i]), start, kind: 'fall', scale: 0.8 * SIZES[i], seed: 5 + i })));
    this.rays = add(new fx.Rays({ at: W(0, 0.75, 0), start: 11.35, back: 0.9 }));
    this.confetti = add(new fx.Confetti({ at: W(0, 0, 0), start: 11.4, count: 420, wide: 3.2, high: 3.8 }));
    this.embers = add(new fx.Embers({ at: W(0, 0, 0), count: 110 }));
    this.aura = add(new fx.Aura(this.star.body.root, { wide: 0.05 }));
    return this;
  }

  shot(t) { return SHOTS.find((s) => t < s.to) ?? SHOTS.at(-1); }

  // Lampene flyttes med hvert bilde, slik en fotograf gjør det. Tallene er sterkere enn i spillet, for her er det bare film.
  lamps(shot) {
    const i = SHOTS.indexOf(shot);
    const lamp = (rgb, much, x, y, z) => ({ amount: 1, group: 0, rgb: rgb.map((c) => c * much), x: this.origin.x + x, y: this.origin.y + y, z: this.origin.z + z });
    const [gold, warm] = [[1, 0.6, 0.2], [1, 0.8, 0.55]];
    const rim = lamp(gold, [1.7, 2.1, 1.7, 1.5, 1.7, 1.6, 1.6, 2.2][i], 6, 5.5, -7);
    const key = i < 2 ? lamp(warm, 1.3, -7, 4, -4) : lamp(warm, i === 5 ? 1.05 : 1.2, -5, 5, 7);
    this.lit.lamps = [key, rim];
    this.monsterLight.lamps = [i < 2 ? lamp(warm, 0.9, -7, 4, -4) : lamp(warm, i === 3 ? 1.1 : 0.62, i === 3 ? 4 : -5, 4, 6), rim];
    for (const f of [this.star.body.figure, ...this.victims.map((m) => m.figure)]) { f.wait = 0; if (this.was !== i) f.uniforms.uKey.value.forEach((k) => k.set(0, 0, 0)); }
    this.was = i;
  }

  // Hvor apen er og hvordan den står.
  hero(t) {
    const now = this.now ?? t;
    const W = this.W;
    const flat = { chest: [0, 0, 0], look: null, flash: 0.25 };
    if (t < 0.9) {
      const load = smooth(t, 0.55, 0.76);
      const go = smooth(t, 0.84, 0.9);
      const breath = 0.012 * Math.sin(t * 9);
      const [x, z] = [-1.0, -4.2];
      const hip = 0.21 + breath - 0.07 * load + 0.28 * go;
      return { ...flat, at: W(x, hip, z - 0.06 * load + 0.1 * go), turn: [0, 0.35 + 0.3 * load - 0.5 * go, 0], spine: [0.15 + 0.12 * load, -0.25, 0], head: [-0.45 - 0.25 * load, 0.1, 0], mood: 'brave', look: W(0, 1.4, -2),
        hands: { R: { at: W(x - 0.42 - 0.04 * load, 0.42 - 0.06 * load + 0.3 * go, z - 0.34 - 0.08 * load), elbow: V(-0.6, 0.6, -0.4) }, L: { at: W(x + 0.26, 0.1 + 0.35 * go, z + 0.34 + 0.1 * go), way: V(0, -1, 0.35), thumb: V(-1, 0, 0.2), hold: 0.9 } },
        blade: V(0.02, 0.94, -0.34 - 0.16 * load), edge: V(0, -1, -0.3),
        feet: { L: { at: W(x + 0.2, 0.05, z + 0.14), knee: V(0.5, 0.4, 1) }, R: { at: W(x - 0.2, 0.05, z - 0.2), knee: V(-0.6, 0.3, 1) } } };
    }
    if (t < DOWN) {
      const at = V(...FLIGHT(t)).add(this.origin);
      const pitch = spin(t);
      const land = smooth(t, 2.4, 2.6);
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(pitch, 0, 0, 'YXZ'));
      const R = (x, y, z) => V(x, y, z).applyQuaternion(turn);
      const reach = smooth(t, 0.9, 1.15);
      const tuck = smooth(t, 1.05, 1.3) * (1 - smooth(t, 2.25, 2.5));
      const hand = V(-0.32, 0.2, 0.1).lerp(V(-0.05, 0.92, 0.32), reach).lerp(V(-0.42, 0.42, 0.05), land);
      const blade = V(-0.5, 0.5, -0.6).lerp(V(0, 0.95, 0.32), reach).lerp(V(-0.42, 0.88, -0.1), land).normalize();
      const foot = (s) => at.clone().add(R(s * lerp(0.14, 0.2, land), lerp(-0.3, lerp(-0.2, -0.17, land), tuck), lerp(-0.12 + 0.1 * s, 0.2, tuck)));
      return { ...flat, at, turn: [0, pitch, 0], spine: [0.1 + 0.25 * tuck, 0, 0], head: [-0.2 * tuck, 0, 0], mood: 'brave', flash: 0.6,
        hands: { R: { at: at.clone().add(R(hand.x, hand.y, hand.z)), elbow: R(-1, 0.2, 0.2) }, L: { grip: land < 0.05 && reach > 0.8, at: at.clone().add(R(lerp(0.3, 0.05, reach) + 0.25 * land, lerp(0.3, 0.8, reach) - 0.9 * land, 0.3)), way: R(0, 1 - 2 * land, 0.2), thumb: R(-1, 0, 0), hold: 0.9, elbow: R(1, 0.2, 0.2) } },
        blade: R(blade.x, blade.y, blade.z), edge: R(0, 0, 1),
        feet: { L: { at: foot(1), knee: R(0.3, 0.2, 1), tip: pitch }, R: { at: foot(-1), knee: R(-0.3, 0.2, 1), tip: pitch } } };
    }
    if (t < 11.3) {
      const s = t - DOWN;
      const squash = Math.exp(-s * 9) * Math.cos(s * 16);
      const lift = smooth(t, 3.8, 4.25);
      const back = smooth(t, 6.6, 6.98);               // den venstre hånden går bakover mens den ser på oss
      const push = smooth(t, 7.2, 7.29) - 0.35 * smooth(t, 7.5, 8);
      const smile = smooth(t, 10.15, 10.45);
      const glance = smooth(t, 10.5, 10.62) * (1 - smooth(now, 11.42, 11.52)); // ned på hodet, og så tilbake på oss
      const breath = 0.006 * Math.sin(now * 2.2);
      const left = V(0.32, 0.075, 0.3).lerp(V(0.5, 0.5, 0.12), Math.sin(Math.PI * back) * 0.6).lerp(V(0.56, 0.5, -0.33), back);
      left.z -= 0.075 * push;
      const way = V(0.05, -1, 0.15).lerp(V(0.12, 0.02, -1), back);
      return { ...flat, at: W(0, 0.215 - 0.05 * squash + breath, -0.03), turn: [-0.12 * (1 - back) + 0.16 * back, 0.3 - 0.22 * lift, 0], spine: [0.12 * (1 - lift) + 0.1 * squash, 0.1 + 0.4 * back, 0], chest: [0, 0, 0],
        head: [0.42 * (1 - lift) - 0.16 * lift + 0.1 * glance, 0.1 * (1 - back) - 0.62 * back + 0.16 * glance, -0.14 * smile], mood: t > 10.12 ? 'cosy' : t > 3.8 ? 'brave' : 'calm', blink: (t > 9 && t < 9.7) || (now > 11.36 && now < 11.5),
        look: glance > 0.5 ? W(0.4, 0.1, 0.45) : W(0, 0.5, 4),
        hands: { R: { at: W(-0.43, 0.47 + breath - 0.04 * squash, 0.05), elbow: V(-1, 0.1, -0.5) }, L: { at: W(left.x, left.y, left.z), way, thumb: V(-1, 0.2, 0).lerp(V(0, 1, 0), back), hold: 0.95 * (1 - back), point: back > 0.5 ? 1 : 0, elbow: V(1, -0.2 + 0.3 * back, 0.2) } },
        blade: V(-0.36, 0.92, -0.12), edge: V(-1, -0.3, 0.2), flash: 0.2,
        feet: { L: { at: W(0.2, 0.05, 0.24), knee: V(0.45, 0.8, 0.6), yaw: 0.3 }, R: { at: W(-0.15, 0.06, -0.26), knee: V(-0.5, -0.25, 1), tip: 0.9, yaw: -0.3 } } };
    }
    const rise = track([[11.3, 0], [11.75, 1, 'out']])(t);
    const bob = Math.sin((t - 11.9) * 7) * 0.012 * smooth(t, 12.2, 12.5);
    const hip = lerp(0.22, 0.37, rise) + bob;
    return { ...flat, at: W(0, hip, 0), turn: [0.1 * rise, lerp(0.15, -0.06, rise), 0], spine: [-0.1 * rise, -0.08, 0], chest: [-0.08 * rise, 0, 0], head: [-0.04 - 0.1 * rise, 0.02, 0.05 * Math.sin((t - 12) * 3.5) * smooth(t, 12.3, 12.6)], mood: t > 12.3 ? 'laugh' : 'brave', look: W(0, 0.6, 4),
      hands: { R: { at: W(lerp(-0.43, -0.4, rise), lerp(0.47, 1.12, rise) + bob, lerp(0.05, 0.1, rise)), elbow: V(-1, 0.1, 0) }, L: { at: W(lerp(0.35, 0.25, rise), lerp(0.3, 0.42, rise) + bob, lerp(0.2, 0.06, rise)), way: V(-0.75, -0.6, 0.15), thumb: V(-0.2, 0.3, -1), hold: 0.9, elbow: V(1, 0.1, -0.25) } },
      blade: V(-0.36, 0.92, -0.12).lerp(V(-0.34, 0.94, 0.02), rise), edge: V(-1, -0.3, 0.2).lerp(V(-1, 0, 0.5), rise), flash: 0.35,
      feet: { L: { at: W(lerp(0.2, 0.24, rise), 0.05, 0.08), knee: V(0.35, 0.2, 1), yaw: 0.45 }, R: { at: W(lerp(-0.15, -0.24, rise), 0.05, -0.02), knee: V(-0.35, 0.2, 1), yaw: -0.45 } } };
  }

  // Hva hvert monster gjør.
  victim(i, t) {
    const hit = HITS[i];
    const seen = [0.03, 0.055, 0.04][i];
    if (t < hit + 0.06) {
      const turn = Math.PI * (1 - smooth(t, hit - 0.34, hit - 0.02));
      const jump = Math.max(0, Math.sin(Math.PI * clamp((t + 0.35 + 0.1 * i) / 1.1, 0, 1)));
      return { clip: t < hit - 0.3 ? 'Angrep' : 'Stå', speed: 0.8, turn, lift: 0.55 * jump * SIZES[i], slide: 0.1 * (1 - smooth(t, 0, 0.7)), lean: 0.18 * jump, nod: [-0.5 * smooth(t, hit - 0.4, hit - 0.1), 0, 0] };
    }
    const looks = [[5.4, 0.55], [5.1, 0.6], [4.85, 0.6]][i];          // stor merker det først
    const down = smooth(t, looks[0], looks[0] + 0.16) * (1 - smooth(t, 5.86, 6));
    const other = smooth(t, 5.95, 6.1) * (1 - smooth(t, 6.42, 6.55));
    const sigh = i === 0 ? smooth(t, 6.28, 6.42) * (1 - smooth(t, 6.55, 6.8)) : 0;
    const nod = [-0.5 * (1 - smooth(t, 2.9, 3.4)) * 0.3 + looks[1] * down - 0.2 * sigh, [-0.75, i === 1 && t > 6.22 ? -0.6 : 0.75, 0.7][i] * other, [0.12, -0.1, 0.1][i] * down];
    const fall = clamp((t - FALLS[i]) / (THUDS[i] - FALLS[i]), 0, 1) ** 2.4;
    const after = t - THUDS[i];
    const hop = after > 0 && after < 0.3 ? 0.07 * Math.sin((Math.PI * after) / 0.3) : 0;
    const sway = i === 2 ? 0.05 * Math.sin((t - 8.55) * 9.5) * smooth(t, 8.55, 8.75) * (1 - fall) : 0;
    const nudge = i === 0 ? 0.028 * smooth(t, 7.2, 7.3) : 0;
    return { clip: 'Stå', speed: t < 4.8 ? 0 : 0.35, fade: 0.05, turn: 0, lean: nudge + sway + (Math.PI / 2 - 0.06 - nudge) * fall - hop, lift: 0.13 * SIZES[i] * fall, nod: fall > 0 ? [0, 0, 0] : nod, gap: seen * 0.4 * smooth(t, hit + 0.02, hit + 0.12) };
  }

  // Hodene som spretter av når kroppene lander. Den minste triller helt fram til kneet.
  heads(t) {
    this.victims.forEach((m, i) => {
      const s = t - THUDS[i];
      if (s < 0) return;
      const fresh = !m.head;
      const bone = m.behead(this.group, i === 0);
      if (fresh) m.off = bone.position.clone();
      const size = SIZES[i];
      const radius = 0.13 * size;
      if (i === 0) {
        // Den lille: høyt opp, ned bak apen, og så rundt på høyre side.
        const p = curve([[0, m.off.clone().sub(this.origin).toArray()], [0.45, [0.72, 1.05, -1.35]], [0.95, [0.86, radius, -1.05]], [1.2, [0.86, 0.3, -0.8]], [1.45, [0.84, radius, -0.5]], [1.85, [0.68, radius, 0.12]], [2.32, [0.4, radius, 0.42]], [2.42, [0.38, radius, 0.43]]])(Math.min(s, 2.42));
        p[1] = Math.max(radius, p[1]);
        bone.position.set(...p).add(this.origin);
        const left = clamp(1 - s / 2.42, 0, 1);
        const rest = Math.PI / 2 - 0.3;        // hodet ble løsnet mens det lå med ansiktet opp
        bone.rotation.set(rest + (4 * Math.PI - rest) * left ** 1.4, -0.12 * (1 - left) + 0.9 * Math.sin(Math.PI * left), 0.2 * (1 - left), 'YXZ');
        // Issen peker bakover når kroppen ligger. Er den nederst mens hodet triller, må hele hodet løftes så det ikke går ned i sanden.
        bone.position.y = Math.max(bone.position.y, this.origin.y + radius + 0.2 * Math.max(0, -V(0, 0, -1).applyQuaternion(bone.quaternion).y));
        const open = t > 10.72;      // og så faller kjeven
        for (const o of bone.userData.meshes) o.visible = !open;
        for (const o of m.agape.userData.meshes) o.visible = open;
        m.agape.position.copy(bone.position); m.agape.quaternion.copy(bone.quaternion); m.agape.updateMatrixWorld(true);
      } else {
        const side = i === 1 ? -1 : 1;
        const [vx, vy, vz] = i === 1 ? [-0.75, 3.7, 0.5] : [0.35, 4.6, 0.7];
        const flight = (2 * vy) / 9.8;
        const u = Math.min(s, flight);
        const more = Math.max(0, Math.min(s - flight, 0.8));
        const slow = more - more * more / 1.6;
        bone.position.set(m.off.x + vx * (u + slow), Math.max(radius, m.off.y + vy * u - 4.9 * u * u) + 0.16 * Math.abs(Math.sin(more * 8)) * Math.exp(-more * 5), m.off.z + vz * (u + slow));
        bone.rotation.set(-5 * (u + slow), side * 2 * u, side * 3 * (u + slow));
      }
      bone.updateMatrixWorld(true);
    });
  }

  // Går fram til t. Ansiktene og sporet etter bladet trenger alle bildene på veien, så tiden må gå framover.
  to(t, dt = 1 / 30) {
    const { camera, star } = this;
    this.now = t;
    t = t < PAUSE[0] ? t : Math.max(PAUSE[0], t - PAUSE[1]);
    const shot = this.shot(t);
    this.t = t;
    this.lamps(shot);
    shoot(camera, shot, t, this.origin);
    const eye = camera.position;
    this.victims.forEach((m, i) => m.pose(dt, this.victim(i, t), eye));
    // Bladet går så fort at sporet trenger flere punkter enn det er bilder.
    if (t > 0.8 && t < 2.75) for (let k = 3; k > 0; k--) { star.pose(0, this.hero(t - (k * dt) / 4), eye); this.trail.add(star.hilt.clone(), star.tip.clone(), t - (k * dt) / 4); }
    star.pose(dt, this.hero(t), eye);
    if (t > 0.8 && t < 2.75) this.trail.add(star.hilt.clone(), star.tip.clone(), t);
    this.trail.update(t, t < DOWN ? 1 : 0);
    this.trail.root.visible = t > 0.9 && t < DOWN;
    this.heads(t);
    this.cuts.forEach((c, i) => {
      this.victims[i].neck(c.root.position).y += 0.015;
      c.root.visible = t >= HITS[i] && t < FALLS[i];
      c.update(t - HITS[i], { camera, much: 1 });
    });
    for (const d of [this.landing, this.puff, ...this.thuds]) d.update(t, camera, 1);
    const end = t >= 11.3;
    for (const o of [this.rays, this.confetti, this.aura]) o.root.visible = end;
    if (end) { this.rays.update(t, camera, 0.8); this.confetti.update(t, 1); this.aura.update(t, camera, smooth(t, 11.35, 11.8)); }
    this.embers.update(this.now, 0.8);
    this.mango?.(t, this.W(-1.3, 1.74, -7), camera, t >= 10.8);
    this.crowd?.(track([[0, 0.55], [2.6, 0.5], [2.9, 0, 'out'], [11.25, 0], [11.6, 1]])(t));
  }

  // Titlene, tegnet oppå bildet.
  paint(ctx, w, h) {
    const { t } = this;
    // Dommerne holder opp skiltene sine blant publikum.
    [[0.68, 0.425, 1], [0.8, 0.365, 2], [0.92, 0.435, 3]].forEach(([x, y, seed], i) => { const s = t - 11.8 - 0.14 * i; if (s > 0) fx.drawScore(ctx, w * x, h * y, w * 0.075, s, { value: '10', seed }); });
    if (t < 12) return;
    const box = fx.drawTitle(ctx, w, h, t - 12, { text: this.title, size: 0.8, top: 0.05 });
    if (t > 12.35) fx.drawViewers(ctx, w, h, t - 12.35, { from: this.viewers[0], to: this.viewers[1], last: 0.9, y: (box?.bottom ?? h * 0.2) / h + 0.022, size: 0.9 });
    if (t > 12.8) fx.drawSignature(ctx, w, h, t - 12.8);
  }

  dispose() { this.star.dispose(); this.victims.forEach((m) => m.dispose()); this.group.removeFromParent(); for (const o of [this.trail, ...this.cuts, this.landing, this.puff, ...this.thuds, this.rays, this.confetti, this.embers, this.aura]) o.dispose(); }
}
