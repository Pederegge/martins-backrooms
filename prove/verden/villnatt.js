// Dag og natt i den store jungelen. Sola går ned, månen kommer opp, og da er det bålet, lyktene, soppene og ildfluene som lyser.
// Natten er til å leke i. Øynene i buskene ser på deg, men ingenting tar deg.
import * as THREE from 'three';
import { Fires } from './bakkelys.js';
import * as look from './flater.js';
import { shared } from './flater.js';
import { SHAPES } from './byggedeler.js';
import { Pile, air, gritMany, setMood } from './ruinlys.js';
import { rich } from './dagslys.js';
import { Smoke } from './villroyk.js';
import { DECKS, FIRE, MUSHROOMS, PIER, RUIN, ground } from './villmark.js';
import { night } from './villstoff.js';
import { Closest } from './naert.js';

// [sekunder, fra, til, hvor mye natt fra og til, hva som skygger etterpå]. Lyset bytter mellom sol og måne mens det er mørkest.
const DAY = [
  [330, 'jungeldag', 'jungeldag', 0, 0],
  [50, 'jungeldag', 'jungelkveld', 0, 0.08],
  [45, 'jungelkveld', 'jungelskumring', 0.08, 0.45],
  [14, 'jungelskumring', 'jungelmorke', 0.45, 0.7, 'moon'],
  [28, 'jungelmorke', 'jungelnatt', 0.7, 1],
  [280, 'jungelnatt', 'jungelnatt', 1, 1],
  [24, 'jungelnatt', 'jungelmorke', 1, 0.7],
  [14, 'jungelmorke', 'jungelskumring', 0.7, 0.45, 'sun'],
  [36, 'jungelskumring', 'jungelkveld', 0.45, 0.08],
  [40, 'jungelkveld', 'jungeldag', 0.08, 0],
];
const NIGHT = 5;
const HASTE = 20;   // så mye fortere går det når du slår på gongen
const FOG = [[0.4, 0.42, 0.34], [0.05, 0.08, 0.105]];
const LAMP = [2.2, 1.2, 0.48];
const MIST = { thick: 1.1, low: new THREE.Vector3(0.022, 0.085, 0.085), glow: new THREE.Vector3(0.05, 0.19, 0.18) }; // disen når UFO-en er her: hvor mye tettere det blir, og fargen lyset gir den
export const GONG = { x: 80.4, z: 86.4, turn: -2.07, high: 1.25 };

// Lyktene langs stiene, på brygga og oppe i trærne: x, z, veien de peker, og høyden når de ikke står på bakken.
const LAMPS = [
  [73, 74.6, 0], [83.2, 80.2, 2], [82, 91.4, 1], [69.4, 91.8, 3], [67.4, 82.6, 0], [56.6, 81.3, 1], [70.8, 63, 2], [90.4, 90, 0], [101, 108.6, 1], [55, 100.8, 2], [43, 107.6, 0],
  ...PIER.filter((p) => !p.raft).map((p) => [p.x0 + 0.3, p.z0 + 0.3, 0, p.h0]),
  ...DECKS.filter((_, i) => i % 3 === 0).map((p) => [p.x0 + 0.35, p.z0 + 0.35, 0, p.h0]),
  [RUIN.x - 3.4, RUIN.z + 8.6, 1],
];

// De største soppene lyser om natten, i sin egen farge.
const SHROOMS = [[1, [0.9, 0.35, 0.2]], [8, [0.15, 0.75, 0.95]], [12, [0.9, 0.6, 0.15]], [14, [0.15, 0.75, 0.95]]].map(([i, tint]) => { const [x, z, , h] = MUSHROOMS[i]; return [[x, ground.at(x, z) + h * 0.7, z + 0.9], tint]; });

let where = { step: 0, time: 0 }; // tiden på døgnet huskes når du går ut og inn igjen

export class Nightfall {
  // pace(steget) er hvor fort tiden går. Uten den går døgnet som det pleier, og fortsetter der det var sist.
  constructor(chapter, pace = null) {
    const { game, bane } = chapter;
    this.pace = pace;
    if (pace) { this.usual = where; where = { step: 0, time: 0 }; }
    Object.assign(this, { chapter, game, bane, haste: 0, ring: 0, fires: null });
    this.lamps = this.posts();
    this.gong = this.makeGong();
    const { group } = chapter;
    group.add(this.lamps, this.gong);
    if (!pace) group.add((this.smoke = new Smoke()).mesh);
    // Tar nettleseren en pause, settes lyset tilbake etterpå.
    bane.relight = () => { if (bane.aloft) { chapter.top.relight(); return; } this.shadow = null; this.light(); };
    this.light();
  }

  get dark() { return night.value; }

  get step() { return where.step; }

  // Sekunder til det begynner å bli mørkt.
  get daylight() { return where.step ? 0 : (DAY[0][0] - where.time) / this.pace(0); }

  // Rett til et steg: 0 er dag, og 6 er begynnelsen på morgenen.
  jump(step) { where = { step, time: 0 }; this.haste = 0; this.hurried = false; this.light(); }

  // Kommer du ned fra toppen, er det like sent her som der.
  to(step, time) { where = { step, time }; this.haste = 0; this.hurried = false; this.shadow = null; this.light(); }

  // Klokka i jungelen, slik den sendes til vennene, og slik den som eier stedet har den.
  get clock() { return [where.step, where.time]; }

  follow([step, time]) {
    if (this.pace || this.locked || this.bane.aloft || !DAY[step] || !(time >= 0) || time > DAY[step][0]) return;
    if (step === where.step && Math.abs(time - where.time) < 4) return;
    where = { step, time };
    this.light();
  }

  // Dis mellom trærne, fra 0 til 1. Den kommer og går med UFO-en, og lyset fra strålen gir den farge.
  haze(much) {
    if (much === (this.mist ?? 0)) return;
    this.mist = much;
    this.light();
  }

  // Det blir natt på noen sekunder, og ingenting kan stoppe det. Er det på vei mot morgen, snur det.
  fall() {
    this.locked = this.told = true;
    if (where.step === NIGHT) return;
    if (where.step === 0) where = { step: 1, time: 0 };
    else if (where.step > NIGHT) { const back = DAY.length - where.step; where = { step: back, time: DAY[back][0] * (1 - where.time / DAY[where.step][0]) }; }
    this.haste = NIGHT;
    this.hurried = true;
  }

  posts() {
    const pile = new Pile();
    SHAPES.lykt(pile);
    const base = pile.geometry();
    const g = new THREE.InstancedBufferGeometry();
    g.index = base.index;
    for (const [name, a] of Object.entries(base.attributes)) g.setAttribute(name, a);
    const [place, turn] = [[], []];
    this.spots = LAMPS.map(([x, z, d, y = ground.at(x, z)]) => {
      const a = (d * Math.PI) / 2;
      place.push(x, y, z, 1.25);
      turn.push(0, Math.sin(a / 2), 0, Math.cos(a / 2));
      return [x + Math.cos(a) * 0.375, y + 1.225, z - Math.sin(a) * 0.375];
    });
    g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(place), 4));
    g.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(turn), 4));
    g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(LAMPS.length).fill(1), 1));
    g.instanceCount = LAMPS.length;
    const mesh = new THREE.Mesh(g, rich(gritMany(this.bane.scenery.plank, { pale: 0.5, bright: 2.3 }), { relief: 0.02, moss: 0.2, worn: 0.3 }));
    mesh.frustumCulled = false;
    this.closest = new Closest(g, ['place', 'turn'], this.spots.map(([x, , z]) => ({ x, z })), 26);
    return mesh;
  }

  // Gongen i leiren. Slå på den, så skifter dag og natt.
  makeGong() {
    const group = new THREE.Group();
    const { mats } = this.bane.scenery;
    const frame = new Pile();
    for (const s of [-1, 1]) frame.tube([s * 0.72, -0.25, 0], [s * 0.66, 2.1, 0], 0.07, [0.85, 0.7, 0.52], 10);
    frame.tube([-0.95, 2, 0], [0.95, 2, 0], 0.075, [0.95, 0.75, 0.5], 10);
    for (const s of [-1, 1]) frame.rod([s * 0.26, 2, 0], [s * 0.26, GONG.high + 0.38, 0], 0.012, [1.4, 1.2, 0.8], 5);
    const disc = new Pile();
    const shape = [[0, 0.07], [0.09, 0.066], [0.12, 0.035], [0.38, 0.03], [0.46, 0.012], [0.47, -0.05], [0.44, -0.05], [0.42, 0], [0, 0]].map(([x, y]) => new THREE.Vector2(x, y));
    disc.add(new THREE.LatheGeometry(shape, 40).rotateX(Math.PI / 2), new THREE.Matrix4(), [2.6, 1.65, 0.6], 0.6);
    this.disc = disc.mesh(look.prop('#d79a35', { glow: 0.1, light: [0.8, 0.62, 0.35], shine: 2 }));
    this.disc.position.y = GONG.high;
    group.add(frame.mesh(mats.wood), this.disc);
    group.position.set(GONG.x, ground.at(GONG.x, GONG.z), GONG.z);
    group.rotation.y = GONG.turn;
    return group;
  }

  // Lysene bytter når noe bygges.
  relamp(more) {
    const { glows } = this.bane.scenery;
    const fire = { at: [FIRE.x, ground.at(FIRE.x, FIRE.z) + 0.12, FIRE.z], flame: 0.95, reach: 12, tint: [3, 1.3, 0.4] };
    const heard = this.fires?.crackle;
    if (heard) { this.fires.crackle = null; heard.stop(); }
    if (this.fires) { this.fires.dispose(); this.fires.group.removeFromParent(); for (const m of this.fires.group.children) m.geometry.dispose(); }
    this.fires = new Fires(this.chapter.group, [fire, ...glows, ...this.spots.map((at) => ({ at, tint: LAMP, reach: 8 })), ...SHROOMS.map(([at, tint]) => ({ at, tint, reach: 9, dark: true, bare: true })), ...more]);
    this.fires.fires.forEach((f) => { f.day = f.dark ? 0 : f.always ? 1 : f.flame ? 0.75 : 0.3; });
  }

  light() {
    const { bane } = this;
    if (bane.aloft) return; // oppe over løvet er det topp.js som styrer lyset
    const [seconds, a, b, from, to] = DAY[where.step];
    const part = where.time / seconds;
    const smooth = part * part * (3 - 2 * part);
    setMood(a, b, smooth);
    if (this.mist) {
      air.uThick.value *= 1 + MIST.thick * this.mist;
      air.uLow.value.lerp(MIST.low, this.mist);
      air.uGlowing.value.lerp(MIST.glow, this.mist);
    }
    night.value = from + (to - from) * smooth;
    const sun = where.step <= 3 || where.step > 7;
    const wanted = sun ? 'sun' : 'moon';
    if (this.shadow !== wanted) { this.shadow = wanted; bane.shine(wanted); }
    const n = night.value;
    shared.uFogColour.value.setRGB(...FOG[0].map((c, i) => c + (FOG[1][i] - c) * n), THREE.LinearSRGBColorSpace);
    const { rays, pollen, flutter, parrots, flies, eyes, sky } = bane.scenery;
    eyes.visible = Boolean(this.pace) && n > 0.01; // øyne i buskene er bare med der det kommer monstre
    rays.visible = where.step < 2 || where.step > 8;
    for (const m of [pollen, flutter, parrots.group]) m.visible = n < 0.6;
    for (const m of [flies, sky]) m.visible = n > 0.01;
    bane.air = n > 0.5 ? 'jungelnatt' : 'dag';
  }

  // Svarer ja hvis gongen er så nær at du kan slå på den.
  get near() { const { head } = this.game; return Math.hypot(head.x - GONG.x, head.z - GONG.z) < 2.1; }

  // tells er usant når det var en venn som slo.
  strike(hard = 0.7, tells = true) {
    if (this.locked || this.ring > 1.2 || (this.pace && where.step)) return;
    if (tells) this.onStrike?.();
    const { game } = this;
    const at = [GONG.x, this.gong.position.y + GONG.high, GONG.z];
    this.ring = 2.4;
    game.sound?.from('metall', at, { level: 0.9 + 0.5 * hard, rate: 0.42, reach: 8 });
    game.sound?.from('metall', at, { level: 0.5, rate: 0.63, reach: 8 });
    game.shudder?.(0.9, 260);
    game.world.puffs?.ring(at[0], at[1], at[2], 0.7, { many: 6, size: 0.3, seconds: 0.8, up: 0.2 });
    if (this.haste) return;
    // Rett til skiftet, og så går det fort til det er over.
    this.haste = where.step >= 1 && where.step <= NIGHT - 1 ? NIGHT : where.step > NIGHT ? 0 : where.step === NIGHT ? 0 : NIGHT;
    this.hurried = true;
    if (where.step === 0 || where.step === NIGHT) { where = { step: where.step + 1, time: 0 }; }
  }

  update(delta) {
    this.closest.update(this.game?.head ?? this.chapter.game.head);
    const { game } = this;
    this.smoke?.update(game.head, night.value);
    if (this.hurried && where.step === this.haste) { this.hurried = false; this.haste = 0; }
    const before = where.step;
    where.time += delta * (this.hurried ? HASTE : this.pace?.(where.step) ?? 1);
    while (where.time >= DAY[where.step][0]) { where.time -= DAY[where.step][0]; where.step = (where.step + 1) % DAY.length; if (this.hurried && where.step === this.haste) where.time = 0; }
    if (where.step !== before || (where.step !== 0 && where.step !== NIGHT)) this.light();
    if (before !== where.step) {
      if (where.step === 2 && !this.told) { this.told = true; game.say(this.pace ? 'Night is coming!\nGet up high.' : 'Night is coming!\nFollow the lights.', 4); }
      if (where.step === 9) game.sound?.from('papegoye', [game.head.x + 8, game.head.y + 6, game.head.z - 8], { level: 1.2, reach: 6 });
    }
    // Figurene får nytt lys når det skifter.
    this.wait = (this.wait ?? 0) - delta;
    if (this.wait < 0 && where.step !== 0 && where.step !== NIGHT) { this.wait = 0.5; if (game.me) game.me.figure.samples = null; this.chapter.relit?.(); }
    this.bane.scenery.flies.material.uniforms.uLow.value = Math.max(0, this.bane.groundAt(game.head.x, game.head.z));
    this.shake(delta);
    const { fires } = this;
    if (!fires) return;
    for (const f of fires.fires) f.level = f.day + (1 - f.day) * night.value;
    fires.update(this.chapter.time, game.head);
    fires.listen(game.sound, game.head);
  }

  shake(delta) {
    const { game } = this;
    if (this.ring > 0) {
      this.ring = Math.max(0, this.ring - delta);
      this.disc.rotation.x = 0.16 * Math.sin(this.ring * 13) * (this.ring / 2.4) ** 1.5;
    }
    if (!game.inVR || !this.near) { this.last = null; return; }
    const hands = game.hands();
    const at = new THREE.Vector3(GONG.x, this.gong.position.y + GONG.high, GONG.z);
    this.last ??= {};
    for (const [side, h] of Object.entries(hands)) {
      if (!h) continue;
      const was = this.last[side];
      const speed = was ? h.position.distanceTo(was) / Math.max(delta, 0.001) : 0;
      this.last[side] = h.position.clone();
      if (h.position.distanceTo(at) < 0.5 && speed > 1) this.strike(Math.min(1, speed / 4));
    }
  }

  leave() {
    this.bane.relight = null;
    if (this.usual) where = this.usual;
    night.value = 0;
    this.fires?.dispose();
  }
}
