// Stemningen på hver bane: farge, dis, avstand, flekker, det som henger og det som svever. Oppskriftene står i stemninger.js.
// Lyset, veggene og alt annet er som før. Dette legges oppå når banen er bygget, og kan skrus ned hvis brillene ikke rekker det.
import * as THREE from 'three';
import { CELL, GRASS, HOUSE, LOBBY, SAND, SIZE } from './bane.js';
import { shared } from './flater.js';
import { stains } from './flekker.js';
import { hanging } from './henger.js';
import { drifting, moths } from './svev.js';
import { recipeOf } from './stemninger.js';

import { roll } from './smaatt.js';
import { LIGHT, RICH } from './svake.js';

const HALF = 0.1; // halve tykkelsen på veggene inne i rommet, som i verden.js
// 3 er alt, 2 er litt mindre av det som er gjennomsiktig, 1 er bare det som er gratis, og 0 er av. ?look=0 i adressen setter det for hånd.
const asked = new URLSearchParams(location.search).get('look');
const WEAK = /Quest( 2| Pro|;|\))/.test(navigator.userAgent);
export const strength = asked === null ? (WEAK || LIGHT ? 1 : 3) : THREE.MathUtils.clamp(Number(asked) || 0, 0, 3);
const PART = [0, 0, 0.6, 1][strength]; // hvor mye som er igjen av det som koster

const pick = ([a, b], r) => a + (b - a) * r;
const range = (v) => (Array.isArray(v) ? v : [v, v]);

// Alle tallene som kan gli fra ett sted til et annet. En sone arver det den ikke har selv.
function airOf(recipe, zone) {
  const { shade = [1, 1, 1], bright = [1, 1, 1], vivid = 0, punch = 0, ambient = 1, gain = 1, fog = 1, haze = [0, 0, 0], mist = { tint: [0, 0, 0], thick: 0 }, far = { tint: [0, 0, 0], much: 0 } } = { ...recipe, ...zone };
  return {
    shade: [...shade], bright: [...bright], vivid: [vivid], punch: [punch], ambient: [ambient], gain: [gain], fog: [fog], haze: [...haze],
    mist: [...mist.tint, mist.thick], mistAt: [mist.floor ?? 0, mist.high ?? 0.5, ...(mist.way ?? [0.12, 0.07])],
    far: [...far.tint, far.much], farAt: [...(far.between ?? [6, 26])],
  };
}

export class Atmosphere {
  constructor(bane, world, game) {
    Object.assign(this, { bane, world, game, on: 0, clouds: [], parts: [] });
    this.recipe = strength ? recipeOf(bane) : null;
    this.reset();
    if (!this.recipe) return;
    const { recipe } = this;
    this.outside = Boolean(bane.pieces); // disse banene har lufta fra ruinlys.js
    this.group = new THREE.Group();
    this.group.name = 'stemning';
    let n = 11;
    this.roll = () => roll(n += 1.618);
    if (PART && bane.floor) this.dress(recipe);
    recipe.extra?.({ bane, world, group: this.group, roll: this.roll, part: PART, parts: this.parts });
    world.group.add(this.group);
    if (RICH && ['bossjakt', 'gladiator'].includes(bane.key)) import('./maaner.js').then(({ omens }) => this.parts.push(omens(this)));
  }

  reset() {
    for (const name of ['uDrift', 'uBeyond']) shared[name].value.set(0, 0, 0, 0);
    for (const name of ['uVivid', 'uPunch']) shared[name].value = 0;
    for (const name of ['uToneLow', 'uToneHigh']) shared[name].value.set(0, 0, 0);
    shared.uDriftAt.value.set(0, 0.5, 0, 0);
  }

  // Går fra oppskriften på stedet du var, til den der du er nå. zones er deler av banen med sin egen stemning.
  use() {
    this.reset();
    if (!this.recipe) return;
    this.air = null;
    this.update(0, this.game.head);
  }

  zoneAt(head) { return this.omen ?? this.recipe.zones?.find((z) => z.on(this.bane, head)) ?? this.recipe; }

  // Lyset, disen og fargene glir over på et par sekunder når du går fra en del av banen til en annen.
  blend(delta, head) {
    const zone = this.zoneAt(head);
    if (zone !== this.zone || !this.air) { this.zone = zone; this.goal = airOf(this.recipe, zone); }
    if (!this.air) { this.air = airOf(this.recipe, zone); return; }
    const k = 1 - Math.exp(-delta * 1.4);
    for (const [name, to] of Object.entries(this.goal)) this.air[name].forEach((v, i, list) => { list[i] = v + (to[i] - v) * k; });
  }

  update(delta, head) {
    if (!this.recipe) return;
    const lit = Boolean(this.game.light); // lysknappen skal vise alt, uten dis og mørke kroker
    const fine = shared.uFine.value;
    this.on += ((lit ? 0 : 1) - this.on) * Math.min(1, delta * 4 + (delta ? 0 : 1));
    this.blend(delta, head);
    const { on, air } = this;
    const [low, high] = this.outside ? [shared.uToneLow, shared.uToneHigh] : [shared.uShade, shared.uGrade];
    const less = this.outside ? 1 : 0;
    low.value.fromArray(air.shade).subScalar(less);
    high.value.fromArray(air.bright).subScalar(less);
    shared.uVivid.value = air.vivid[0] * on;
    shared.uPunch.value = air.punch[0] * on;
    shared.uDrift.value.set(...air.mist.slice(0, 3), air.mist[3] * on * (0.3 + 0.7 * fine));
    shared.uDriftAt.value.fromArray(air.mistAt);
    shared.uBeyond.value.set(...air.far.slice(0, 3), air.far[3] * on);
    shared.uBeyondAt.value.fromArray(air.farAt);
    if (!lit) {
      shared.uAmbient.value.multiplyScalar(1 + (air.ambient[0] - 1) * on);
      shared.uGain.value *= 1 + (air.gain[0] - 1) * on;
      shared.uFog.value *= 1 + (air.fog[0] - 1) * on;
      if (this.recipe.haze && !(this.world.alarm > 0.01)) shared.uFogColour.value.setRGB(...air.haze, THREE.LinearSRGBColorSpace);
    }
    // Når brillene sliter, er det som svever og henger, det første som ryker.
    const spare = strength > 1 && fine > 0.02;
    for (const m of this.clouds) {
      const u = m.material.uniforms;
      const here = !m.userData.on || m.userData.on(this.bane, head);
      u.uMuch.value += ((!lit && spare && here ? m.userData.much ?? 1 : 0) - u.uMuch.value) * Math.min(1, delta * 1.5);
      u.uTime.value += delta;
      if (u.uAt) {
        u.uAt.value.copy(head);
        u.uFloor.value += (this.floorUnder(head) - u.uFloor.value) * Math.min(1, delta * 3);
      }
      m.visible = u.uMuch.value > 0.02;
    }
    for (const part of this.parts) part(delta, head, on);
  }

  floorUnder(head) { return this.bane.groundAt?.(head.x, head.z) ?? 0; }

  dress({ stains: marks = [], hangs = [], drifts = [], moth = 0 }) {
    const { bane } = this;
    const list = this.outside && !bane.wallThick ? [] : marks.flatMap((m) => this.marksOf(m));
    if (list.length) this.group.add(stains(list));
    const strings = this.outside ? hangs.flatMap((h) => this.under(h)) : hangs.flatMap((h) => this.stringsOf(h)).filter(({ from: [x, , z] }) => !(RICH && bane.tallRoom?.(Math.floor(x / CELL), Math.floor(z / CELL)))); // i de høye rommene er det ikke noe tak å henge i
    if (strings.length) this.group.add(hanging(strings, this.outside));
    for (const { on, much, ...d } of drifts) {
      const m = drifting({ ...d, many: Math.round(d.many * PART), roll: this.roll });
      Object.assign(m.userData, { on, much });
      this.clouds.push(m);
      this.group.add(m);
    }
    const lamps = moth ? bane.things.filter((t) => t.type === 'lampe' && t.mode !== 'odelagt' && !this.outdoors(t.x, t.y) && !bane.depthAt(t.x, t.y)).map((t) => [(t.x + 0.5) * CELL, bane.groundAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL) + 2.62, (t.y + 0.5) * CELL]).filter(() => this.roll() < moth) : [];
    if (lamps.length) { const m = moths(lamps, 5, this.roll); this.clouds.push(m); this.group.add(m); }
  }

  outdoors(x, y) { return [GRASS, SAND].includes(this.bane.floorAt(x, y)); }

  // Alle veggflatene i rommene, som { at, out, cell, style }. Regnes ut én gang.
  // Hemmelige vegger er ikke med, og heller ikke rutene ved portaler og andre ting man skal lese eller bruke.
  get walls() {
    if (this.faces) return this.faces;
    const { bane } = this;
    this.faces = [];
    if (this.outside) { // murene ute er streker fra a til b, med en høyde
      for (const [ax, az, bx, bz, top] of bane.walls) {
        const long = Math.hypot(bx - ax, bz - az);
        const many = Math.floor(long / CELL);
        const [ux, uz] = [(bx - ax) / long, (bz - az) / long];
        for (let i = 0; i < many; i++) for (const s of [-1, 1]) {
          const [x, z] = [ax + ux * long * (i + 0.5) / many, az + uz * long * (i + 0.5) / many];
          const out = [-uz * s, 0, ux * s];
          this.faces.push({ at: [x + out[0] * bane.wallThick / 2, bane.earth(x + out[0], z + out[2]), z + out[2] * bane.wallThick / 2], out, tall: top - bane.earth(x + out[0], z + out[2]), style: 'mur' });
        }
      }
      return this.faces;
    }
    const busy = new Set(bane.things.filter((t) => !['lampe', 'lyd', 'musikk', 'start', 'oyne', 'liv'].includes(t.type)).map((t) => t.y * SIZE + t.x));
    for (const o of bane.fittings?.boxes ?? []) if (o.cell !== undefined) busy.add(o.cell);
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (!bane.floorAt(x, y) || this.outdoors(x, y) || bane.cornerAt(x, y) || bane.depthAt(x, y) || busy.has(y * SIZE + x)) continue;
      for (const [vertical, ex, ey, out] of [[true, x, y, [1, 0, 0]], [true, x + 1, y, [-1, 0, 0]], [false, x, y, [0, 0, 1]], [false, x, y + 1, [0, 0, -1]]]) {
        const type = bane.edge(vertical, ex, ey);
        if (type !== 1 && type !== 3) continue;
        const gap = type === 1 ? HALF : 0;
        const at = vertical ? [ex * CELL + out[0] * gap, 0, (y + 0.5) * CELL] : [(x + 0.5) * CELL, 0, ey * CELL + out[2] * gap];
        at[1] = bane.groundAt((x + 0.5) * CELL, (y + 0.5) * CELL);
        this.faces.push({ at, out, cell: [x, y], style: bane.floorAt(x, y) });
      }
    }
    return this.faces;
  }

  get floors() {
    if (this.tiles) return this.tiles;
    const { bane } = this;
    this.tiles = [];
    if (this.outside) return this.tiles; // bakken ute er ikke flat
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      if (!bane.floorAt(x, y) || this.outdoors(x, y) || bane.cornerAt(x, y) || bane.waterAt(x, y)) continue;
      this.tiles.push({ at: [(x + 0.5) * CELL, bane.groundAt((x + 0.5) * CELL, (y + 0.5) * CELL), (y + 0.5) * CELL], cell: [x, y], style: bane.floorAt(x, y) });
    }
    return this.tiles;
  }

  edged([x, y]) {
    const { bane } = this;
    return [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]].some(([a, b]) => !bane.floorAt(a, b) || bane.waterAt(a, b)) || bane.edge(true, x, y) || bane.edge(true, x + 1, y) || bane.edge(false, x, y) || bane.edge(false, x, y + 1);
  }

  // share er hvor stor del av flatene som får en. on er vegg, gulv eller tak, y er høyden midt på flekken, i meter.
  marksOf({ kind, on = 'vegg', share, wide, high, y = [0.8, 1.8], tint, much = 0.7, turn = 0, style = null, near = null, lift = 0, not = [LOBBY] }) {
    const out = [];
    const r = this.roll;
    const kinds = Array.isArray(kind) ? kind : [kind];
    const lamps = near === 'lampe' ? new Set(this.bane.things.filter((t) => t.type === 'lampe' && t.mode !== 'odelagt').map((t) => t.y * SIZE + t.x)) : null;
    for (const f of on === 'vegg' ? this.walls : this.floors) {
      if (lamps && !lamps.has(f.cell[1] * SIZE + f.cell[0])) continue;
      if (style ? !style.includes(f.style) : not.includes(f.style)) continue;
      if (r() > share * (lamps ? 1 : PART)) continue;
      const w = lamps && this.edged(f.cell) ? CELL - 0.02 : pick(range(wide), r()); // lyset på gulvet går ikke gjennom veggen
      const h = high ? pick(range(high), r()) : w;
      const spare = Math.max(0, CELL / 2 - w / 2 - 0.02);
      const slide = lamps ? 0 : (r() - 0.5) * 2 * spare;
      const at = [...f.at];
      if (on === 'vegg') {
        at[1] += Math.min(Math.max(pick(range(y), r()), h / 2 + 0.01), (f.tall ?? 2.7) - 0.01 - h / 2);
        if (f.out[0]) at[2] += slide; else at[0] += slide;
        at[0] += f.out[0] * lift; at[2] += f.out[2] * lift;
      } else {
        at[0] += slide; at[2] += lamps ? 0 : (r() - 0.5) * 2 * spare;
        at[1] += on === 'tak' ? 2.7 : 0.004;
      }
      out.push({ kind: kinds[Math.floor(r() * kinds.length)], at, out: on === 'vegg' ? f.out : [0, on === 'tak' ? -1 : 1, 0], wide: w, high: h, turn: (on === 'vegg' ? (r() - 0.5) * 2 * turn : r() * 6.28), tint, much: much * (0.65 + 0.35 * r()) });
    }
    return out;
  }

  lightAt(x, y, z) {
    const l = this.world.light?.at?.(x, y, z, 0, 0, 0);
    return l ? [0, 1, 2].map((c) => 0.04 + 1.2 * (l[c] + l[3 + c] + l[6 + c]) + [2, 0.9, 0.3][c] * l[9] * 0.6) : [0.3, 0.3, 0.3];
  }

  // Inne: free henger ned ved veggen, og ellers går ledningen langs taket fra vegg til vegg.
  stringsOf({ free = true, share, sag, wide, tint, sway, rag, style = null, group = 1 }) {
    const out = [];
    const r = this.roll;
    for (const f of this.walls) {
      if (style ? !style.includes(f.style) : f.style === LOBBY) continue;
      if (r() > share * PART) continue;
      for (let i = 0; i < group; i++) {
        const [a, b] = [(r() - 0.5) * 1.5, 0.05 + 0.24 * r()];
        const put = (slide, off) => [f.at[0] + (f.out[0] ? f.out[0] * off : slide), f.at[1] + 2.69, f.at[2] + (f.out[2] ? f.out[2] * off : slide)];
        const from = put(a, b);
        const drop = pick(range(sag), r());
        out.push({ from, to: free ? null : put(a > 0 ? a - 0.9 - 0.4 * r() : a + 0.9 + 0.4 * r(), 0.05 + 0.3 * r()), sag: drop, wide: pick(range(wide), r()), tint, sway, rag, light: this.lightAt(from[0], from[1] - 0.6, from[2]) });
      }
    }
    return out;
  }

  // Ute: fra kantene på tak, bruer og dekk som er høyt nok oppe til at du ikke går inn i det.
  under({ share, sag, wide, tint, sway, rag, tall = 2.1 }) {
    const out = [];
    const r = this.roll;
    for (const p of this.bane.pieces) {
      if (p.solid || p.gone || p.moves || out.length > 260) continue;
      const long = 2 * (p.x1 - p.x0 + p.z1 - p.z0);
      for (let s = 0; s < long; s += 0.8) {
        if (r() > share * PART) continue;
        let k = (s + r()) % long;
        const [w, d] = [p.x1 - p.x0, p.z1 - p.z0];
        const [x, z] = k < w ? [p.x0 + k, p.z0 + 0.06] : (k -= w) < d ? [p.x1 - 0.06, p.z0 + k] : (k -= d) < w ? [p.x1 - k, p.z1 - 0.06] : [p.x0 + 0.06, p.z1 - (k - w)];
        const top = p.h0 + (p.h1 - p.h0) * (p.along === 'x' ? (x - p.x0) / w : (z - p.z0) / d) - (p.thick ?? 0.35) + 0.04;
        const free = top - this.bane.earth(x, z);
        const drop = Math.min(pick(range(sag), r()), free - tall + 0.5);
        if (free < tall || drop < 0.12) continue;
        out.push({ from: [x, top, z], sag: drop, wide: pick(range(wide), r()), tint: tint.map((c) => c * (0.7 + 0.6 * r())), sway, rag });
      }
    }
    return out;
  }
}
