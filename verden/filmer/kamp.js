// En ekte kamp, filmet på nytt fra siden. Alt som skjer, kommer fra opptaket: hvor hodet, hendene og sverdet var, og hver knokkel i monstrene.
// Bare det opptaket mangler, lages her: ryggen, beina og ansiktet til apen. Ingen slag, treff eller fall er lagt til eller flyttet.
// Kameraet går langs kampen i ett bilde. Filmen går fort mellom slagene og nesten står når bladet treffer.
import * as THREE from 'three';
import { Figure, loadFigure, looseHead } from '../../monstre/figur.js';
import { MOODS } from '../../monstre/liv.js';
import { loadApes } from '../ape.js';
import * as fx from '../reprisefx.js';
import { clamp, FilmLight, lerp, smooth, Star, V } from '../reprisescene.js';

const FILES = { vanlig: 'monster', liten: 'monster-liten', stor: 'monster-stor', kryper: 'monster-kryper', kriger: 'monster-kriger', hornet: 'monster-hornet', spytter: 'monster-spytter', sag: 'monster-sag' };
const FPS = 30;
const RATE = 90;                     // så tett er kroppen regnet ut
const FAST = 1.5;                    // farten mellom slagene
const RUSH = 2.1;                    // og når det er langt mellom dem
const SLOW = 0.12;                  // og når bladet treffer
const [EARLY, LATE] = [0.055, 0.06]; // så lenge før og etter treffet det går sakte, i kampens tid
const LAST = 0.22;                   // etter det siste treffet varer det lenger
const REST = 3.9;                    // så lenge står bildet til slutt
const RISE = 0.17;                   // øynene i brillene er lavere enn når apen står på beina
const UP = V(0, 1, 0);
const Q = (a, i = 0) => new THREE.Quaternion(a[i], a[i + 1], a[i + 2], a[i + 3]);
const flat = (v) => V(v.x, 0, v.z);

function glide(list, wide) { // myker opp en rekke tall eller punkter
  const n = Math.ceil(wide * RATE * 2.5);
  const w = Array.from({ length: 2 * n + 1 }, (_, i) => Math.exp(-0.5 * ((i - n) / (wide * RATE)) ** 2));
  return list.map((v, i) => {
    let sum = 0;
    const out = typeof v === 'number' ? [0] : [0, 0, 0];
    for (let k = -n; k <= n; k++) {
      const o = list[clamp(i + k, 0, list.length - 1)];
      sum += w[k + n];
      if (typeof o === 'number') out[0] += o * w[k + n]; else { out[0] += o.x * w[k + n]; out[1] += o.y * w[k + n]; out[2] += o.z * w[k + n]; }
    }
    return typeof v === 'number' ? out[0] / sum : V(out[0] / sum, out[1] / sum, out[2] / sum);
  });
}

// Gnister og sand som slås ut der bladet går gjennom. Små streker langs farten.
class Sparks {
  constructor({ at, way, start, count = 90, seed = 1 }) {
    Object.assign(this, { at, start, count });
    const rnd = (n) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5; return x - Math.floor(x); };
    this.all = Array.from({ length: count }, (_, i) => {
      const spread = V(rnd(i) - 0.5, rnd(i + 200) - 0.35, rnd(i + 400) - 0.5).multiplyScalar(2);
      return { v: way.clone().multiplyScalar(1.4 + 5 * rnd(i + 600) ** 2).addScaledVector(spread, 1.1 + 1.6 * rnd(i + 800)), life: 0.16 + 0.5 * rnd(i + 1000) ** 1.5, size: 0.004 + 0.009 * rnd(i + 1200) ** 2, gold: rnd(i + 1400) };
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', this.position = new THREE.BufferAttribute(new Float32Array(count * 12), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', this.color = new THREE.BufferAttribute(new Float32Array(count * 16), 4).setUsage(THREE.DynamicDrawUsage));
    g.setIndex(this.all.flatMap((_, i) => [0, 1, 2, 2, 1, 3].map((k) => k + i * 4)));
    this.root = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    this.root.frustumCulled = false; this.root.renderOrder = 23;
  }

  update(t, camera) {
    const s = t - this.start;
    this.root.visible = s > 0 && s < 0.7;
    if (!this.root.visible) return;
    this.all.forEach(({ v, life, size, gold }, i) => {
      const drag = (u) => (1 - Math.exp(-4 * u)) / 4;
      const spot = (u) => this.at.clone().addScaledVector(v, drag(u)).add(V(0, -3.2 * u * u, 0));
      const [a, b] = [spot(s), spot(Math.max(0, s - 0.022 - 0.02 * gold))];
      const side = b.clone().sub(a).cross(camera.position.clone().sub(a)).normalize().multiplyScalar(size);
      const on = s < life ? (1 - s / life) ** 0.7 : 0;
      [[a, 1], [a, -1], [b, 0.4], [b, -0.4]].forEach(([p, k], n) => {
        this.position.setXYZ(i * 4 + n, p.x + side.x * k, Math.max(0.01, p.y + side.y * k), p.z + side.z * k);
        this.color.setXYZW(i * 4 + n, 1.6, lerp(0.75, 1.35, gold), lerp(0.25, 0.9, gold), on * (n < 2 ? 1 : 0.15));
      });
    });
    this.position.needsUpdate = this.color.needsUpdate = true;
  }

  dispose() { this.root.removeFromParent(); this.root.geometry.dispose(); this.root.material.dispose(); }
}

MOODS.fierce = [0, 0, -1, 0.12]; MOODS.proud = [0.5, 0, -0.55, 0.1];

export class Take {
  // log er opptaket, og from og until er stykket som vises, i kampens tid.
  constructor(set, { log, from, until, ape = undefined, sword = null, viewers = [21400, 68900] }) { Object.assign(this, { ...set, log, from, until, ape, own: sword, viewers, t: 0 }); }

  async load() {
    const { log, scene } = this;
    this.rows = log.rec;
    this.hits = log.ev.filter(([t, what]) => t > this.from && t < this.until && ['felt', 'treff'].includes(what)).map(([t, what, slot, kind, at]) => ({ t, what, slot, kind, at: V(...at) }));
    const strong = this.hits.filter((h) => h.what === 'felt');
    this.beats = this.hits.filter((h) => h.what === 'felt' || !strong.some((s) => Math.abs(s.t - h.t) < 0.25));
    this.last = this.beats.at(-1).t;
    this.times();
    this.group = new THREE.Group(); scene.add(this.group);
    const seen = new Set(this.rows.filter((r) => r.t > this.from - 0.3 && r.t < this.until).flatMap((r) => r.m.map((m) => m[0])));
    const [file, ...kinds] = await Promise.all([loadApes(this.ape), ...[...seen].map((n) => loadFigure(new URL(`../../monstre/figurer/${FILES[log.names[n].figure]}.glb`, import.meta.url).href)), fx.loadFont()]);
    this.lit = new FilmLight(); this.monsterLight = new FilmLight();
    this.star = new Star(file, this.lit, { ape: this.ape, sword: this.own });
    this.group.add(this.star.root);
    this.foes = new Map([...seen].map((n, i) => {
      const figure = new Figure(kinds[i], this.monsterLight, { own: true, wet: 1 });
      const root = new THREE.Group(); root.matrixAutoUpdate = false; figure.root.matrixAutoUpdate = false;
      root.add(figure.root); this.group.add(root);
      return [n, { figure, root, bones: log.names[n].bones.map((b) => figure.bones[b]) }];
    }));
    this.loose = new Map();
    this.skulls();
    this.body();
    this.dolly();
    const add = (o) => { this.group.add(o.root); return o; };
    this.trail = add(new fx.BladeTrail({ life: 0.1, wide: 0.6, over: 0.02, slow: 4, fast: 11 }));
    const paint = this.trail.root.material.uniforms; paint.uSea.value.setRGB(0.55, 0.22, 0.06); paint.uDeep.value.setRGB(0.16, 0.06, 0.02); paint.uAmber.value.setRGB(0.75, 0.3, 0.07); paint.uGold.value.setRGB(1, 0.66, 0.26);
    this.sparks = this.beats.map((h, i) => { const s = this.at(h.t); const b = this.at(h.t - 0.03); const way = s.tip.clone().sub(b.tip).normalize(); return add(new Sparks({ at: this.contact(h), way, start: h.t - 0.004, count: h.what === 'felt' ? 120 : 60, seed: i + 1 })); });
    this.dust = this.beats.filter((h) => h.what === 'felt').map((h, i) => add(new fx.Dust({ at: this.landed(h).setY(0), start: this.landed(h).w ?? h.t + 0.45, kind: 'fall', scale: 0.85, seed: 5 + i })));
    this.steps = this.stamps.map(([t, p], i) => add(new fx.Dust({ at: p, start: t, kind: 'fall', scale: 0.42, seed: 40 + i })));
    this.embers = add(new fx.Embers({ at: V(), count: 130, wide: 3.4 }));
    return this;
  }

  // Klokka i filmen. For hvert bilde: hvor i kampen vi er, og hvor fort den går.
  times() {
    const pace = (T) => {
      const on = this.beats.map((h, i) => { const end = h.t + (i === this.beats.length - 1 ? LAST : LATE); return smooth(T, h.t - EARLY - 0.03, h.t - EARLY) * (1 - smooth(T, end, end + 0.035)); });
      const slow = Math.max(0, ...on);
      const next = this.beats.find((h) => h.t > T); const was = this.beats.findLast((h) => h.t <= T);
      const quick = T > this.last ? 1 : next && next.t - (was?.t ?? this.from) > 1.1 ? RUSH : FAST;
      // Et treff som ikke feller noen, får bare et kort blikk.
      const light = this.beats.find((h) => Math.abs(T - h.t) < 0.13)?.what === 'treff';
      return Math.exp(lerp(Math.log(quick), Math.log(light ? 0.4 : SLOW), slow));
    };
    this.clock = [];
    let T = this.from; let left = Infinity;
    while (left > 0 && T < this.until) {
      this.clock.push([T, pace(T)]);
      for (let k = 0; k < 24; k++) T += pace(T) / FPS / 24;
      if (T > this.last + LAST + 0.05) left = Math.min(left, REST) - 1 / FPS;
    }
    this.long = this.clock.length / FPS;
  }

  when(T) { const i = this.clock.findIndex(([x]) => x >= T); return (i < 0 ? this.clock.length : i) / FPS; } // når i filmen noe skjer

  rowAt(T) {
    const { rows } = this;
    let [a, b] = [0, rows.length - 1];
    while (b - a > 1) { const m = (a + b) >> 1; if (rows[m].t <= T) a = m; else b = m; }
    this.place = a;
    return [rows[a], rows[b], clamp((T - rows[a].t) / Math.max(1e-6, rows[b].t - rows[a].t), 0, 1)];
  }

  // Opptaket akkurat da: øynene, sverdet og den andre hånden.
  at(T) {
    const [a, b, k] = this.rowAt(T);
    const mix = (x, y, i = 0) => V(lerp(x[i], y[i], k), lerp(x[i + 1], y[i + 1], k), lerp(x[i + 2], y[i + 2], k));
    const turn = Q(a.s, 3).slerp(Q(b.s, 3), k);
    // Buen er rund også mellom målingene.
    const n = this.place; const [o, c] = [this.rows[Math.max(0, n - 1)], this.rows[Math.min(this.rows.length - 1, n + 2)]];
    const round = (f) => { const [p0, p1, p2, p3] = [o, a, b, c].map(f); return p1.clone().multiplyScalar(2).addScaledVector(p2.clone().sub(p0), k).addScaledVector(p0.clone().multiplyScalar(2).addScaledVector(p1, -5).addScaledVector(p2, 4).sub(p3), k * k).addScaledVector(p1.clone().multiplyScalar(3).addScaledVector(p2, -3).add(p3).sub(p0), k ** 3).multiplyScalar(0.5); };
    const hilt = round((x) => V(...x.s));
    const blade = round((x) => UP.clone().applyQuaternion(Q(x.s, 3))).normalize();
    const look = V(0, 0, -1).applyQuaternion(Q(a.q).slerp(Q(b.q), k));
    return { head: mix(a.h, b.h), hilt, blade, edge: V(1, 0, 0).applyQuaternion(turn), tip: hilt.clone().addScaledVector(blade, 1), look, left: a.L && b.L ? mix(a.L, b.L) : null };
  }

  // Hvor hodet til hvert monster er gjennom hele stykket. Kroppene krabber, så hodet er langt foran stedet de står på.
  skulls() {
    this.heads = [];
    for (let T = this.from - 0.5; T < this.until + 0.6; T += 1 / 30) {
      this.crowdOf(T, 0, V(), true);
      this.heads.push([T, Object.fromEntries([...this.foes].filter(([, f]) => f.root.visible).map(([n, f]) => [this.log.names[n].slot, f.figure.bones.Hode.getWorldPosition(V())]))]);
    }
  }

  skull(T, slot) { const x = clamp((T - this.heads[0][0]) * 30, 0, this.heads.length - 1.001); const i = Math.floor(x); const [a, b] = [this.heads[i][1][slot], this.heads[i + 1][1][slot]]; return a && b ? a.clone().lerp(b, x - i) : a ?? b; }

  contact(h) {
    const neck = this.skull(h.t - 0.01, h.slot);
    if (neck) { const s = this.at(h.t); return Array.from({ length: 9 }, (_, i) => s.hilt.clone().addScaledVector(s.blade, 0.2 + i * 0.1)).sort((a, b) => a.distanceTo(neck) - b.distanceTo(neck))[0].lerp(neck, 0.35); }
    return this.contactOld(h);
  }

  contactOld(h) { const s = this.at(h.t); let best = s.tip; let d = 9; for (let i = 2; i <= 10; i++) { const p = s.hilt.clone().addScaledVector(s.blade, i / 10); const far = Math.hypot(p.x - h.at.x, p.z - h.at.z); if (far < d) { d = far; best = p; } } return best.lerp(V(h.at.x, best.y, h.at.z), 0.5); }

  // Der kroppen legger seg: midten av den et halvt sekund etter treffet.
  landed(h) {
    const [r] = this.rowAt(h.t); const n = r.m.find((m) => this.log.names[m[0]].slot === h.slot)?.[0];
    const [late] = this.rowAt(h.t + 0.55); const m = late.m.find((o) => o[0] === n);
    return m ? V(m[1][12], 0, m[1][14]) : h.at.clone();
  }

  // Ryggen og beina, regnet ut for hele stykket før det filmes.
  body() {
    const n = Math.ceil((this.until - this.from + 1) * RATE);
    const T = (i) => this.from - 0.5 + i / RATE;
    this.T0 = T(0);
    const raw = Array.from({ length: n }, (_, i) => this.at(T(i)));
    const ways = glide(raw.map((r) => flat(r.look).normalize()), 0.07).map((v) => v.normalize());
    const heads = glide(raw.map((r) => r.head), 0.09);
    const speed = glide(heads.map((h, i) => h.distanceTo(heads[Math.max(0, i - 1)]) * RATE), 0.08);
    // Hvor mye den står på: farten, og hvor langt ute hånden er.
    const done = this.last + LAST;
    const eager = glide(raw.map((_, i) => Math.max(clamp(speed[i] / 3, 0, 1), ...this.beats.map((h) => 1 - smooth(Math.abs(T(i) - h.t), 0.25, 0.6))) * (1 - 0.9 * smooth(T(i), done, done + 0.5))), 0.08);
    const lean = eager.map((e) => 0.08 + 0.5 * e);
    const twist = glide(raw.map((r, i) => { const f = ways[i]; const o = flat(r.hilt).sub(flat(heads[i])); const right = V(-f.z, 0, f.x); const far = o.length(); return -clamp(Math.atan2(o.dot(right), Math.max(0.15, o.dot(f))), -1.5, 1.5) * smooth(far, 0.12, 0.4); }), 0.035);
    const hips = glide(raw.map((r, i) => {
      const f = ways[i]; const right = V(-f.z, 0, f.x);
      const eye = heads[i].clone().add(V(0, RISE + 0.12 * (1 - eager[i]), 0));
      const hip = eye.addScaledVector(UP, -0.67 * Math.cos(lean[i])).addScaledVector(f, -0.67 * Math.sin(lean[i]));
      const shoulder = hip.clone().addScaledVector(UP, 0.43 * Math.cos(lean[i])).addScaledVector(f, 0.43 * Math.sin(lean[i])).addScaledVector(right, 0.15);
      const to = r.hilt.clone().addScaledVector(r.blade, -0.05).sub(shoulder);
      const more = Math.max(0, to.length() - 0.52);
      return hip.addScaledVector(to.normalize(), more * 0.85);
    }), 0.045).map((v) => { v.y = clamp(v.y, 0.17, 0.39); return v; });
    this.pose_ = { ways, heads, speed, eager, lean, twist, hips, raw };
    this.walk(n, T);
  }

  // Beina: en fot står til kroppen har gått fra den, og så tar den et skritt dit kroppen er på vei.
  walk(n, T) {
    const { ways, hips, eager } = this.pose_;
    const going = glide(hips.map((h, i) => flat(hips[Math.min(n - 1, i + 3)]).sub(flat(hips[Math.max(0, i - 3)])).multiplyScalar(RATE / 6)), 0.06);
    const ideal = (i, s, ahead = 0) => { const f = ways[i]; const out = V(f.z, 0, -f.x).multiplyScalar(s); return flat(hips[i]).addScaledVector(out, 0.15 + 0.05 * eager[i]).addScaledVector(f, s * (0.05 + 0.13 * eager[i])).addScaledVector(going[i], ahead); };
    const feet = { L: { s: 1, at: ideal(0, 1) }, R: { s: -1, at: ideal(0, -1) } };
    this.feet = { L: [], R: [] }; this.stamps = [];
    for (let i = 0; i < n; i++) {
      const fast = going[i].length();
      for (const [k, other] of [['L', 'R'], ['R', 'L']]) {
        const f = feet[k];
        if (!f.go) {
          const far = f.at.distanceTo(ideal(i, f.s));
          const free = !feet[other].go || i - feet[other].go.from > feet[other].go.long * (fast > 1.6 ? 0.6 : 0.95);
          if (far > 0.16 + 0.05 * fast && free && far >= feet[other].at.distanceTo(ideal(i, -f.s)) - 0.02) { const long = Math.round(RATE * clamp(0.24 - 0.028 * fast, 0.13, 0.24)); f.go = { from: i, long, was: f.at.clone() }; }
        }
        let [lift, tip] = [0, 0];
        if (f.go) {
          const u = (i - f.go.from) / f.go.long;
          const end = ideal(Math.min(n - 1, f.go.from + f.go.long), f.s, clamp(0.1, 0, 0.1));
          f.at = f.go.was.clone().lerp(end, smooth(u, 0, 1));
          lift = Math.sin(Math.PI * clamp(u, 0, 1)) * (0.06 + 0.035 * fast); tip = 0.9 * Math.sin(Math.PI * clamp(u * 1.1, 0, 1)) * (u < 0.5 ? 1 : -0.35) * Math.min(1, fast / 2);
          if (u >= 1) { if (fast > 1.7 && T(i) > this.from && T(i) < this.until && this.stamps.length < 14) this.stamps.push([T(i), f.at.clone()]); f.go = null; lift = tip = 0; }
        }
        this.feet[k].push({ at: f.at.clone().setY(0.05 + lift), tip });
      }
    }
  }

  // Kameraet: langs linja fra første til siste slag, på den siden der sverdarmen er.
  dolly() {
    const { heads } = this.pose_;
    const i = (T) => clamp(Math.round((T - this.T0) * RATE), 0, heads.length - 1);
    const run = this.beats.length > 2 ? this.beats.slice(-3) : this.beats;
    const way = flat(this.at(this.last).head).sub(flat(this.at(this.beats.length > 3 ? run[0].t - 1 : this.from).head)).normalize();
    this.way = way; this.side = V(-way.z, 0, way.x);
    // De løse søylene på sanden tas ut av bildet når de står mellom kameraet og kampen, slik man flytter kulisser på et filmsett.
    const inside = this.middle && flat(this.middle).sub(flat(this.at(this.last).head)).dot(this.side) < 0 ? this.side.clone().negate() : this.side;
    this.strike((this.ruins ?? []).filter((p) => { const o = V(p.x, 0, p.z); return [{ t: this.from }, { t: this.from + 0.5 }, ...this.beats].some((h) => { const d = o.clone().sub(flat(this.at(h.t).head)); return d.dot(inside) > -0.4 && d.dot(inside) < 7.5 && Math.abs(d.dot(way)) < 3.4; }); }));
    // Den siden med fri sikt. Er det likt, den siden der sverdet er.
    const shut = (side) => this.beats.reduce((n, h) => n + this.hides(flat(this.at(h.t).head), side), 0);
    if (shut(this.side.clone().negate()) < shut(this.side)) this.side.negate();
    const face = this.sample(this.pose_.ways, this.last + 1.2);
    this.turned = [0.86, 0.7, 0.5, 0.3, 0.1, -0.15].find((k) => !this.hides(flat(this.sample(this.pose_.hips, this.last + 1.2)), face.clone().multiplyScalar(k).addScaledVector(this.side, 1 - Math.abs(k) * 0.55).normalize())) ?? 0;
    const foe = (T) => this.beats.find((h) => T < h.t + (h.t === this.last ? 9 : LATE + 0.02)) ?? this.beats.at(-1);
    const spots = heads.map((h, k) => { const T = this.T0 + k / RATE; const f = foe(T); const [r] = this.rowAt(T); const m = r.m.find((o) => this.log.names[o[0]].slot === f.slot); const p = m ? V(m[1][12], 0, m[1][14]) : f.at.clone(); const far = p.distanceTo(flat(h)); return flat(h).lerp(p, 0.46 * (1 - smooth(far, 1.8, 3.4)) + 0.12 * smooth(far, 1.8, 3.4)); });
    // Midten og bredden av bildet: apen og den som står for tur, med litt luft.
    const frames = heads.map((_, k) => {
      const T = this.T0 + k / RATE; const f = foe(T); const [r] = this.rowAt(T);
      const m = r.m.find((o) => this.log.names[o[0]].slot === f.slot); const p = m ? V(m[1][12], 0, m[1][14]) : f.at.clone();
      const front = this.skull(T, f.slot); if (front && T < f.t + 0.05) p.lerp(flat(front), 0.7);
      const [a, b] = [flat(this.pose_.hips[k]), p].map((v) => v.dot(way));
      const near = 1 - smooth(Math.abs(b - a), 1.9, 3.6);
      const [low, top] = [Math.min(a - 0.4, lerp(a, b, near) - 0.45), Math.max(a + lerp(0.7, 0.4, near), lerp(a, b, near) + 0.5)];
      return { mid: (low + top) / 2, wide: top - low, deep: lerp(spots[k].dot(this.side), flat(this.pose_.hips[k]).dot(this.side), 0.4) };
    });
    const [mid, deep] = ['mid', 'deep'].map((k) => glide(frames.map((f) => f[k]), 0.1));
    this.path = mid.map((v, k) => way.clone().multiplyScalar(v).addScaledVector(this.side, deep[k]));
    this.wide = glide(frames.map((f) => f.wide), 0.1);
    this.idx = i;
  }

  strike(list) {
    this.struck = [];
    if (!list.length) return;
    this.scene.traverse((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.geometry.index || !o.geometry.attributes.position) return;
      const { index, attributes: { position: p } } = o.geometry; const keep = []; let gone = 0;
      if (index.count > 300000) return;
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox(); if (o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).max.y < 1.2) return; // sanden blir liggende
      const at = V(); o.updateWorldMatrix(true, false);
      for (let i = 0; i < index.count; i += 3) {
        const c = [0, 1, 2].map((k) => index.getX(i + k)); let near = false;
        at.fromBufferAttribute(p, c[0]).applyMatrix4(o.matrixWorld);
        if (at.y > -0.05 && at.y < 6) near = list.some((q) => Math.hypot(at.x - q.x, at.z - q.z) < 1.15);
        if (near) gone++; else keep.push(...c);
      }
      if (!gone || gone * 3 > index.count * 0.7) return;
      const was = o.geometry; o.geometry = was.clone(); o.geometry.setIndex(keep); this.struck.push([o, was]);
    });
  }

  // Så mye som står i veien mellom kameraet og det vi skal se.
  hides(spot, way) {
    const ray = this.ray ??= new THREE.Raycaster(); let n = 0;
    const aside = V(-way.z, 0, way.x);
    for (const [x, y] of [[-0.8, 0.5], [0, 0.4], [0.8, 0.5], [0, 1.4], [-0.6, 1.8], [0.6, 1.8]]) {
      const from = spot.clone().addScaledVector(aside, x).setY(y); const to = spot.clone().addScaledVector(way, 6.5).setY(0.6).addScaledVector(aside, x * 0.2);
      ray.set(from, to.clone().sub(from).normalize()); ray.far = 6.5; ray.near = 0.9;
      const things = this.scene.children.filter((o) => o !== this.group && !o.isCamera && o.visible);
      if (ray.intersectObjects(things, true).some(({ object: o }) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return !o.isSprite && !o.isPoints && !o.isSkinnedMesh && !o.material.transparent; })) n++;
    }
    return n;
  }

  sample(list, T) { const x = clamp((T - this.T0) * RATE, 0, list.length - 1.001); const i = Math.floor(x); const [a, b] = [list[i], list[i + 1]]; return typeof a === 'number' ? lerp(a, b, x - i) : a.clone().lerp(b, x - i); }

  hero(T) {
    const p = this.pose_; const now = this.at(T);
    const [way, lean, twist, hip, eager] = ['ways', 'lean', 'twist', 'hips', 'eager'].map((k) => this.sample(p[k], T));
    const yaw = Math.atan2(way.x, way.z);
    const end = smooth(T, this.last + LAST, this.last + LAST + 0.6);
    const foot = (k) => { const x = clamp((T - this.T0) * RATE, 0, this.feet[k].length - 1.001); const i = Math.floor(x); const [a, b] = [this.feet[k][i], this.feet[k][i + 1]]; const s = k === 'L' ? 1 : -1; const out = V(way.z, 0, -way.x).multiplyScalar(s); return { at: a.at.clone().lerp(b.at, x - i), tip: lerp(a.tip, b.tip, x - i), yaw: yaw + s * 0.3, knee: way.clone().addScaledVector(out, 0.35).add(V(0, 0.15, 0)) }; };
    const left = now.left ?? hip.clone().add(V(0, 0.2, 0));
    const shoulder = hip.clone().addScaledVector(UP, 0.43).addScaledVector(V(way.z, 0, -way.x), 0.16);
    left.sub(shoulder).clampLength(0, 0.5).add(shoulder); left.y = Math.max(0.12, left.y);
    const near = this.beats.reduce((a, h) => Math.min(a, Math.abs(T - h.t)), 9);
    const target = this.beats.find((h) => T < h.t + 0.15);
    const right = V(-way.z, 0, way.x);
    return { at: hip, turn: [yaw + twist * 0.22, lean * 0.45, 0], spine: [lean * 0.35, twist * 0.28, 0], chest: [lean * 0.2, twist * 0.3, 0], head: [-lean * 0.85 - 0.04, -twist * 0.72, 0],
      mood: end > 0.9 && T > this.last + 1.4 ? 'proud' : 'fierce', look: target ? target.at.clone().setY(0.9) : hip.clone().add(way).add(V(0, 0.7, 0)), blink: false, flash: 0.22 + 0.7 * (1 - smooth(near, 0.02, 0.16)), power: 1,
      hands: { R: { at: now.hilt.clone().addScaledVector(now.blade, -0.055), elbow: right.clone().add(V(0, -0.35, 0)).addScaledVector(way, -0.5) }, L: { at: left, way: way.clone().multiplyScalar(0.7).add(V(0, -0.5 * (1 - end), 0)), thumb: UP.clone(), hold: 0.85, elbow: right.clone().multiplyScalar(-1).add(V(0, -0.1, 0)).addScaledVector(way, -0.4) } },
      blade: now.blade, edge: now.edge, feet: { L: foot('L'), R: foot('R') } };
  }

  // Monstrene settes knokkel for knokkel, slik de var.
  crowdOf(T, dt, eye, plain = false) {
    const [a, b, k] = this.rowAt(T);
    const [p, q, s, p2, q2, s2] = [V(), Q([0, 0, 0, 1]), V(), V(), Q([0, 0, 0, 1]), V()];
    const [M, N] = [new THREE.Matrix4(), new THREE.Matrix4()];
    const blend = (o, x, y) => { M.fromArray(x).decompose(p, q, s); N.fromArray(y).decompose(p2, q2, s2); o.matrix.compose(p.lerp(p2, k), q.slerp(q2, k), s.lerp(s2, k)); o.matrixWorldNeedsUpdate = true; };
    for (const [n, foe] of this.foes) {
      const x = a.m.find((m) => m[0] === n); const y = b.m.find((m) => m[0] === n) ?? x;
      foe.root.visible = Boolean(x) && x[6] < 0.98;
      if (!foe.root.visible) continue;
      const { figure, root, bones } = foe;
      root.updateMatrixWorld(true);
      figure.spot = V(x[1][12], x[1][13], x[1][14]);
      figure.update(dt, eye);
      blend(root, x[1], y[1]); blend(figure.root, x[2], y[2]);
      bones.forEach((bone, i) => {
        if (!bone) return;
        const j = i * 10; const [u, w] = [x[3], y[3]];
        bone.position.set(lerp(u[j], w[j], k), lerp(u[j + 1], w[j + 1], k), lerp(u[j + 2], w[j + 2], k));
        bone.quaternion.copy(Q(u, j + 3)).slerp(Q(w, j + 3), k);
        bone.scale.set(u[j + 7], u[j + 8], u[j + 9]);
      });
      root.updateMatrixWorld(true);
      figure.uniforms.uCut.value = x[4];
      for (const [t, what, slot, id] of this.log.ev) if (what === 'hode' && !plain && this.log.names[n].slot === slot && T >= t && T < t + 0.2 && !this.loose.has(id)) {
        figure.uniforms.uCut.value = 0;
        const head = looseHead(figure); figure.uniforms.uCut.value = 1;
        if (head) { this.group.add(head, ...head.userData.meshes); this.loose.set(id, head); }
      }
    }
    for (const [id, head] of this.loose) {
      const x = a.k.find((o) => o[0] === id); const y = b.k.find((o) => o[0] === id) ?? x;
      for (const o of head.userData.meshes) o.visible = Boolean(x);
      if (!x) continue;
      head.position.set(lerp(x[1], y[1], k), lerp(x[2], y[2], k), lerp(x[3], y[3], k));
      head.quaternion.copy(Q(x, 4)).slerp(Q(y, 4), k);
      head.userData.fade.value = lerp(x[8], y[8], k);
      head.updateMatrixWorld(true);
    }
  }

  // Utsnittet hopper inn når det går sakte og ut når det går fort. Alt i ett bilde, uten klipp.
  film(t, T, rate) {
    const { camera } = this;
    const beat = this.beats.findIndex((h) => T < h.t + (h.t === this.last ? 9 : LATE + 0.03));
    const i = beat < 0 ? this.beats.length - 1 : beat;
    const slow = 1 - smooth(Math.log(rate), Math.log(SLOW), Math.log(FAST));
    const goal = Math.max(this.sample(this.wide, T) / 0.5625, 2.5) * lerp(1.34, [0.9, 0.95, 0.86, 0.9][i % 4], slow); // så høyt er bildet der de står, i meter
    const u = clamp((t - this.when(this.last + LAST * 0.55)) / 2.1, 0, 1);
    const end = u * u * (3 - 2 * u);
    this.high = this.high === undefined ? goal : lerp(this.high, goal, 1 - Math.exp(-0.36 * (slow > 0.5 ? 1.1 : 0.8)));
    if (slow > 0.9) this.high -= 0.0055;
    const spot = this.sample(this.path, T);
    const hero = flat(this.sample(this.pose_.hips, T));
    const face = this.sample(this.pose_.ways, this.last + 1.2);
    const front = face.clone().multiplyScalar(this.turned).addScaledVector(this.side, 1 - Math.abs(this.turned) * 0.55).normalize();
    const angle = this.side.clone().addScaledVector(this.way, -0.1).normalize().lerp(front, end).normalize();
    const high = lerp(this.high, 2.75, end);
    camera.fov = lerp(33, 36, end);
    const far = high / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const middle = spot.lerp(hero, end).addScaledVector(this.side.clone().multiplyScalar(0), 0);
    const y = lerp(high * 0.5 - 0.62, 1.08, end);
    camera.position.copy(middle).addScaledVector(angle, far).setY(lerp(0.62, 0.42, end));
    // Et lite rykk i treffet, som dør med en gang.
    const jolt = this.beats.reduce((s, h) => { const d = t - this.when(h.t); return s + (d >= 0 && d < 0.3 ? Math.exp(-d * 16) : 0); }, 0);
    camera.up.set(0, 1, 0);
    camera.lookAt(middle.clone().setY(y));
    camera.rotateZ(-0.05 * slow * (1 - end) * (i % 2 ? -1 : 1) + 0.012 * jolt * Math.sin(t * 70));
    camera.position.y += 0.02 * jolt * Math.sin(t * 90);
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    this.end = end;
    // Lampene følger kameraet: en varm forfra, og to sterke bakfra som gir kant på kropp og sverd.
    const lamp = (rgb, much, s, y2, w) => { const p = middle.clone().addScaledVector(angle, s).addScaledVector(this.way, w); return { amount: 1, group: 0, rgb: rgb.map((c) => c * much), x: p.x, y: y2, z: p.z }; };
    const rim = lamp([1, 0.62, 0.24], 3.4, -6, 5.2, 2);
    this.lit.lamps = [lamp([1, 0.82, 0.6], lerp(0.62, 0.85, end), 5, 4.6, 5), rim];
    this.monsterLight.lamps = [lamp([1, 0.82, 0.62], 0.6, 5, 4, -4), rim];
    for (const f of [this.star.body.figure, ...[...this.foes.values()].map((o) => o.figure)]) f.wait = 0;
  }

  to(t, dt = 1 / FPS) {
    const f = clamp(Math.round(t * FPS), 0, this.clock.length - 1);
    const [T, rate] = this.clock[f]; const before = this.clock[Math.max(0, f - 1)][0];
    Object.assign(this, { t, T, rate });
    this.film(t, T, rate);
    const { camera, star } = this; const eye = camera.position;
    this.crowdOf(T, dt * Math.min(1, rate), eye);
    star.pose(dt * Math.min(1, rate), this.hero(T), eye);
    // Hånden til apen kan være litt innenfor der hånden var i opptaket. Sporet følger bladet man ser.
    const real = this.at(T); const off = star.hilt.clone().sub(real.hilt); const was = this.off ?? off;
    for (let k = 7; k >= 0; k--) { const x = lerp(T, before, k / 8); const s = this.at(x); const from = s.hilt.addScaledVector(off.clone().lerp(was, k / 8), 1); this.trail.add(from, from.clone().addScaledVector(s.blade, star.sword.length), x); }
    this.off = off;
    this.trail.update(T, 0.62);
    for (const s of this.sparks) s.update(T, camera);
    for (const d of this.dust) d.update(T, camera, 0.6);
    for (const d of this.steps) d.update(T, camera, 0.75);
    this.embers.root.position.copy(this.sample(this.path, T)); this.embers.update(T * 0.8 + t * 0.2, 0.9);
    this.crowd?.(clamp(0.45 + 0.55 * smooth(T, this.last + 0.05, this.last + LAST), 0, 1));
  }

  // Fargene: mye mørkt, varm bronse og litt korn, som en gammel film. Så seertallet, lite og nederst.
  paint(ctx, w, h) {
    const { t } = this;
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light'; ctx.globalAlpha = 0.75; ctx.drawImage(ctx.canvas, 0, 0);
    ctx.globalCompositeOperation = 'color'; ctx.globalAlpha = 0.3; ctx.fillStyle = '#a8743c'; ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = 1;
    const v = ctx.createRadialGradient(w / 2, h * 0.52, h * 0.2, w / 2, h * 0.52, h * 0.66); v.addColorStop(0, '#ffffff'); v.addColorStop(1, '#4b3226'); ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    if (!this.grain) { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); const d = g.createImageData(256, 256); for (let i = 0; i < d.data.length; i += 4) { const x = Math.random() * 2 - 1; d.data[i] = d.data[i + 1] = d.data[i + 2] = 128 + 110 * x; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); this.grain = c; }
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.13; const k = w / 540; const f = Math.round(t * FPS); ctx.setTransform(k * 1.3, 0, 0, k * 1.3, -((f * 97) % 200), -((f * 61) % 200)); ctx.fillStyle = ctx.createPattern(this.grain, 'repeat'); ctx.fillRect(0, 0, 1000, 1500);
    ctx.restore();
    const s = t - this.when(this.last + LAST) - 1.75;
    if (s > 0) { fx.drawViewers(ctx, w, h, s, { from: this.viewers[0], to: this.viewers[1], last: 0.9, y: 0.905, size: 0.85 }); fx.drawSignature(ctx, w, h, s); }
  }

  dispose() { for (const [o, was] of this.struck) { o.geometry.dispose(); o.geometry = was; } this.star.dispose(); for (const { figure } of this.foes.values()) figure.dispose(); for (const o of [this.trail, ...this.sparks, ...this.dust, ...this.steps, this.embers]) o.dispose(); for (const head of this.loose.values()) for (const o of head.userData.meshes) o.geometry.dispose(); this.group.removeFromParent(); }
}
