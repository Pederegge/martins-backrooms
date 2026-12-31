// En ekte kamp, filmet på nytt fra siden. Alt som skjer, kommer fra opptaket: hvor hodet, hendene og sverdet var, og hver knokkel i monstrene.
// Bare det opptaket mangler, lages her: ryggen, beina og ansiktet til apen. Ingen slag, treff eller fall er lagt til eller flyttet.
// Kameraet er fritt: det følger øynene, neven, bladet og monsteret i ett bilde, og stedene velges ut fra hvert ekte hogg.
// Klokka går sakte i satsen, fort gjennom hogget, og nesten står i treffet.
import * as THREE from 'three';
import { Figure, loadFigure, looseHead } from '../../monstre/figur.js';
import { MOODS } from '../../monstre/liv.js';
import { pose as showFace } from '../../monstre/mimikk.js';
import { loadApes } from '../ape.js';
import * as fx from '../reprisefx.js';
import { clamp, FilmLight, lerp, smooth, Star, V } from '../reprisescene.js';

const FILES = { vanlig: 'monster', liten: 'monster-liten', stor: 'monster-stor', kryper: 'monster-kryper', kriger: 'monster-kriger', hornet: 'monster-hornet', spytter: 'monster-spytter', sag: 'monster-sag' };
const FPS = 30;
const RATE = 90;                     // så tett er kroppen regnet ut
const FAST = 1.35;                   // farten mellom slagene
const RUSH = 2.2;                    // og når det er langt mellom dem
const SLOW = 0.07;                   // og når bladet treffer
const LAST = 0.5;                    // etter det siste treffet varer det lenger
// Farten rundt hvert treff: [tid fra treffet i kampen, fart]. Satsen, piskeslaget, treffet og bladet som går videre. 0 er farten utenfor.
const PACE = {
  stor: [[-0.5, 0], [-0.38, 0.4], [-0.15, 0.3], [-0.11, 0.62], [-0.045, 0.5], [-0.018, 0.07], [0.02, 0.07], [0.05, 0.22], [0.2, 0.26], [0.34, 0.5], [0.44, 0]],
  rask: [[-0.3, 0], [-0.22, 0.75], [-0.05, 0.6], [-0.016, 0.12], [0.02, 0.12], [0.05, 0.3], [0.2, 0.42], [0.32, 0]],
  lett: [[-0.12, 0], [-0.02, 0.45], [0.05, 0.45], [0.14, 0]],
  siste: [[-0.62, 0], [-0.44, 0.36], [-0.17, 0.2], [-0.145, 0.045], [-0.13, 0.045], [-0.1, 0.5], [-0.04, 0.42], [-0.014, 0.045], [0.018, 0.045], [0.05, 0.16], [0.3, 0.2], [0.5, 0.6], [0.7, 1]],
};
const REST = 4.1;                    // så lenge står bildet til slutt
const RISE = 0;                      // øynene i brillene er lavere enn når apen står på beina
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

// En myk vei gjennom nøklene som aldri svinger forbi dem.
function steady(keys) {
  const cut = (a, b, i) => (b[1][i] - a[1][i]) / Math.max(1e-3, b[0] - a[0]);
  const slope = keys.map((k, n) => k[1].map((_, i) => { if (!n || n === keys.length - 1) return 0; const [p, q] = [cut(keys[n - 1], k, i), cut(k, keys[n + 1], i)]; return p * q <= 0 ? 0 : 3 * p * q / (Math.max(p / q, q / p) > 1e6 ? 1e9 : (p + q) * 1.5); }));
  return (t) => {
    let n = 0; while (n < keys.length - 2 && t >= keys[n + 1][0]) n++;
    const [[ta, a], [tb, b]] = [keys[n], keys[n + 1]]; const d = Math.max(1e-3, tb - ta); const k = clamp((t - ta) / d, 0, 1); const [k2, k3] = [k * k, k * k * k];
    return a.map((x, i) => x * (2 * k3 - 3 * k2 + 1) + slope[n][i] * d * (k3 - 2 * k2 + k) + b[i] * (3 * k2 - 2 * k3) + slope[n + 1][i] * d * (k3 - k2));
  };
}

// Gnister og sand som slås ut der bladet går gjennom. Små streker langs farten.
class Sparks {
  constructor({ at, way, start, count = 90, seed = 1 }) {
    Object.assign(this, { at, start, count });
    const rnd = (n) => { const x = Math.sin(n * 127.1 + seed * 311.7) * 43758.5; return x - Math.floor(x); };
    this.all = Array.from({ length: count }, (_, i) => {
      const spread = V(rnd(i) - 0.5, rnd(i + 200) - 0.35, rnd(i + 400) - 0.5).multiplyScalar(2);
      return { v: way.clone().multiplyScalar(1.4 + 5 * rnd(i + 600) ** 2).addScaledVector(spread, 1.1 + 1.6 * rnd(i + 800)), life: 0.16 + 0.5 * rnd(i + 1000) ** 1.5, size: 0.0016 + 0.0042 * rnd(i + 1200) ** 3, gold: rnd(i + 1400) };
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
      const [a, b] = [spot(s), spot(Math.max(0, s - 0.018 - 0.03 * gold))];
      const side = b.clone().sub(a).cross(camera.position.clone().sub(a)).normalize().multiplyScalar(size);
      const on = (s < life ? (1 - s / life) ** 0.7 : 0) * lerp(0.12, 1, smooth(s, 0, 0.06)) * smooth(a.distanceTo(camera.position), 0.6, 1.6);
      [[a, 1], [a, -1], [b, 0.06], [b, -0.06]].forEach(([p, k], n) => {
        this.position.setXYZ(i * 4 + n, p.x + side.x * k, Math.max(0.01, p.y + side.y * k), p.z + side.z * k);
        this.color.setXYZW(i * 4 + n, 1.7, lerp(0.62, 1.15, gold), lerp(0.14, 0.55, gold), on * (n < 2 ? 1 : 0));
      });
    });
    this.position.needsUpdate = this.color.needsUpdate = true;
  }

  dispose() { this.root.removeFromParent(); this.root.geometry.dispose(); this.root.material.dispose(); }
}

MOODS.fierce = [0, 0, -1, 0.12];

export class Take {
  // log er opptaket, og from og until er stykket som vises, i kampens tid.
  constructor(set, { log, from, until, ape = undefined, sword = null, viewers = [21400, 68900] }) { Object.assign(this, { ...set, log, from, until, ape, own: sword, viewers, t: 0 }); }

  async load() {
    const { log, scene } = this;
    this.rows = log.rec;
    this.hits = log.ev.filter(([t, what]) => t > this.from && t < this.until && ['felt', 'treff'].includes(what)).map(([t, what, slot, kind, at]) => ({ t, what, slot, kind, at: V(...at) }));
    const strong = this.hits.filter((h) => h.what === 'felt');
    this.beats = this.hits.filter((h) => h.what === 'felt' || !strong.some((s) => Math.abs(s.t - h.t) < 0.25));
    // Tar ett hogg to på en gang, er det ett øyeblikk i filmen.
    this.falls = this.beats.filter((h) => h.what === 'felt');
    this.beats = this.beats.filter((h, i, all) => { const was = all[i - 1]; if (!was || h.t - was.t > 0.06) return true; was.double = h; return false; });
    this.last = this.beats.at(-1).t;
    this.times();
    this.group = new THREE.Group(); scene.add(this.group);
    const seen = new Set(this.rows.filter((r) => r.t > this.from - 0.3 && r.t < this.until).flatMap((r) => r.m.map((m) => m[0])));
    const [file, ...kinds] = await Promise.all([loadApes(this.ape), ...[...seen].map((n) => loadFigure(new URL(`../../monstre/figurer/${FILES[log.names[n].figure]}.glb`, import.meta.url).href)), fx.loadFont()]);
    this.lit = new FilmLight(); this.monsterLight = new FilmLight();
    this.star = new Star(file, this.lit, { ape: this.ape, sword: this.own, legs: false });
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
    this.dust = this.falls.map((h, i) => add(new fx.Dust({ at: this.landed(h).setY(0), start: this.landed(h).w ?? h.t + 0.45, kind: 'fall', scale: 0.85, seed: 5 + i })));
    this.steps = this.stamps.map(([t, p], i) => add(new fx.Dust({ at: p, start: t, kind: 'fall', scale: 0.42, seed: 40 + i })));
    this.embers = add(new fx.Embers({ at: V(), count: 130, wide: 3.4 }));
    return this;
  }

  // Klokka i filmen. For hvert bilde: hvor i kampen vi er, og hvor fort den går.
  times() {
    const { beats } = this;
    // Hvor stort hvert treff skal være, etter hva som skjedde: det siste mest, så de der hodet gikk av, og aldri to store rett etter hverandre.
    beats.forEach((h, i) => {
      const off = this.log.ev.some(([t, what]) => what === 'hode' && Math.abs(t - h.t) < 0.02); const was = beats[i - 1];
      h.size = i === beats.length - 1 ? 'siste' : h.what === 'treff' ? 'lett' : ((off || !beats.slice(0, i).some((o) => o.what === 'felt')) && was?.size !== 'stor' && !this.crammed(h)) && !(was && h.t - was.t < 0.58) ? 'stor' : 'rask';
    });
    const pace = (T) => {
      const next = beats.find((h) => h.t > T); const was = beats.findLast((h) => h.t <= T);
      // Når sverdet er oppe, står tiden nesten stille, så han blir stående der han vant.
      const base = T > this.last ? clamp(1 - (T - this.last - 1.25) / 0.5, 0.05, 1) : next && next.t - (was?.t ?? this.from) > 1.1 ? RUSH : FAST;
      return beats.reduce((r, h) => {
        const keys = PACE[h.size]; const d = T - h.t; const i = keys.findIndex(([x]) => x > d);
        if (i < 1) return r;
        const [a, b] = [keys[i - 1], keys[i]].map(([x, v]) => [x, Math.log(v || base)]);
        return Math.min(r, Math.exp(lerp(a[1], b[1], smooth(d, a[0], b[0]))));
      }, base);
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

  // Står monsteret helt inntil ansiktet i satsen, er det ikke plass til et nærbilde.
  crammed(h) { return [-0.25, -0.1].some((d) => { const [r] = this.rowAt(h.t + d); return r.m.some((m) => m[7] && m[6] < 0.3 && Math.hypot(m[1][12] - r.h[0], m[1][14] - r.h[2]) < 0.75); }); }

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
    const twist = glide(raw.map((r, i) => { const f = ways[i]; const o = flat(r.hilt).sub(flat(heads[i])); const right = V(-f.z, 0, f.x); const far = o.length(); return -clamp(Math.atan2(o.dot(right), Math.max(0.15, o.dot(f))), -1.5, 1.5) * smooth(far, 0.12, 0.4); }), 0.03);
    const hips = glide(raw.map((r, i) => {
      const f = ways[i]; const right = V(-f.z, 0, f.x);
      const eye = heads[i].clone().add(V(0, RISE + 0.12 * (1 - eager[i]), 0));
      const hip = eye.addScaledVector(UP, -0.62 * Math.cos(lean[i])).addScaledVector(f, -0.62 * Math.sin(lean[i]));
      const shoulder = hip.clone().addScaledVector(UP, 0.43 * Math.cos(lean[i])).addScaledVector(f, 0.43 * Math.sin(lean[i])).addScaledVector(right, 0.15);
      const to = r.hilt.clone().addScaledVector(r.blade, -0.05).sub(shoulder);
      const more = Math.max(0, to.length() - 0.52);
      return hip.addScaledVector(to.normalize(), more * 0.85);
    }), 0.045).map((v) => { v.y = clamp(v.y, 0.12, 0.5); return v; });
    // Hvor høyt hånden er: over skulderen bøyes ryggen bakover, under hofta krummes den fram.
    const lift = glide(raw.map((r, i) => clamp((r.hilt.y - hips[i].y - 0.4) / 0.5, -1, 1)), 0.03);
    // Begge hendene er på skaftet når den venstre var der i opptaket.
    const both = glide(raw.map((r) => (r.left ? 1 - smooth(r.left.distanceTo(r.hilt.clone().addScaledVector(r.blade, -0.16)), 0.16, 0.34) : 0)), 0.03);
    this.pose_ = { ways, heads, speed, eager, lean, twist, hips, raw, lift, both };
    this.walk(n, T);
  }

  // Apen har ingen bein. Den spretter fram på stubbene, og de slenger litt etter kroppen.
  walk(n, T) {
    const { hips } = this.pose_; this.stamps = []; this.sling = []; let far = 0; let [at, speed] = [0, 0];
    const going = glide(hips.map((h, i) => flat(h).distanceTo(flat(hips[Math.max(0, i - 1)])) * RATE), 0.06);
    for (let i = 0; i < n; i++) {
      const was = Math.floor(far); far += going[i] / RATE / 0.62;
      if (Math.floor(far) > was && going[i] > 0.9 && T(i) > this.from && T(i) < this.until && this.stamps.length < 14) this.stamps.push([T(i), flat(hips[i])]);
      const up = Math.sin(Math.PI * (far % 1)) * Math.min(1, going[i] / 2.2);
      hips[i].y += 0.075 * up;
      const aim = 0.5 * up + 0.12 * Math.min(1, going[i] / 2.5); speed += ((aim - at) * 220 - speed * 16) / RATE; at += speed / RATE; this.sling.push(at);
    }
  }

  // Alt som kameraet kan følge, slik det er akkurat nå. I planen brukes opptaket, under filmingen figurene selv.
  spots(T, slot, live = false) {
    const p = this.pose_; const now = this.at(T); const hip = this.sample(p.hips, T); const way = this.sample(p.ways, T);
    const { star } = this; const head = live ? star.body.figure.bones.Hode.getWorldPosition(V()) : hip.clone().addScaledVector(UP, 0.55).addScaledVector(way, 0.15);
    const hilt = live ? star.hilt.clone() : now.hilt; const tip = live ? star.tip.clone() : now.tip;
    const foe = this.skull(T, slot) ?? head.clone().addScaledVector(way, 1);
    // Den som faller: midt mellom kroppen og hodet, om hodet er løst.
    const id = this.log.ev.find(([t, what, own]) => what === 'hode' && own === slot && t <= T)?.[3]; const off = id === undefined ? null : this.rowAt(T)[0].k.find((o) => o[0] === id);
    const dead = foe.clone(); if (off) { const p = V(off[1], off[2], off[3]); if (p.distanceTo(foe) < 1.8) dead.lerp(p, 0.55); } dead.y = Math.max(0.25, dead.y);
    const mid = hilt.clone().lerp(tip, 0.5);
    const eyes = head.clone().add(V(0, 0.07, 0)).addScaledVector(way, 0.08);
    return { eyes, hand: hilt, tip, foe, hip, blade: hilt.clone().lerp(tip, 0.55), edge: hilt.clone().lerp(tip, 0.68).lerp(foe, 0.14), dead, hero: hip.clone().add(V(0, 0.3, 0)).lerp(mid, 0.38), both: hip.clone().add(V(0, 0.3, 0)).lerp(foe, 0.45), feet: hip.clone().setY(0.3), clash: hip.clone().add(V(0, 0.35, 0)).lerp(foe, 0.62), sky: hip.clone().add(V(0, 0.62, 0)) };
  }

  // Planen for kameraet. Hvert treff får sine nøkler etter hvordan hogget gikk: hvor bladet kom fra, og om det gikk ned, opp eller på tvers.
  // En nøkkel er: når, hva det følger, hvor høyt bildet er i meter, retningen fra apen (0 er rett foran den, 90 på siden, 180 bak), hvor høyt kameraet står, og hvor mye det heller.
  dolly() {
    const { heads } = this.pose_;
    const road = this.beats.map((h) => flat(this.at(h.t).head)).concat([this.from, this.from + 0.5, this.last + 1].map((T) => flat(this.at(T).head)));
    // De løse søylene på sanden tas ut av bildet når de står mellom kameraet og kampen, slik man flytter kulisser på et filmsett.
    this.strike((this.ruins ?? []).filter((p) => road.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 5.5)));
    const keys = []; const end = this.when(this.last + LAST);
    const put = (f, h, aim, high, az, el, roll = 0, fov = 34) => keys.push({ f, slot: h.slot, T: this.clock[clamp(Math.round(f * FPS), 0, this.clock.length - 1)][0], aim, high, az, el, roll, fov });
    const first = this.beats[0];
    put(0, first, 'hero', 2.4, 62, -6, 0.1, 40);
    this.beats.forEach((h, i) => {
      const on = (d) => this.when(h.t + d);
      const [a, b] = [this.at(h.t - 0.05), this.at(h.t + 0.05)]; const way = this.sample(this.pose_.ways, h.t); const right = V(-way.z, 0, way.x);
      const cut = b.tip.clone().sub(a.tip); h.from = Math.sign(-cut.dot(right)) || 1; h.steep = clamp(cut.y / cut.length(), -1, 1);
      const r = 0.22 * h.from * (h.steep > 0.3 ? -1 : 1); // bildet heller med bladet
      const next = this.beats[i + 1]; const room = (d) => !next || h.t + d < next.t - 0.3; // er det tid til å se den falle før neste sats
      if (h.size === 'siste') { // langs egga i satsen, forbi hodet på apen og mot monsteret
        put(on(-0.6), h, 'hero', 2.6, 96, 6, 0, 36);
        put(on(-0.33), h, 'blade', 1.45, 138, 12, r * 0.6, 40);
        put(on(-0.142), h, 'edge', 0.95, 158, 5, r, 42);
        put(on(-0.127), h, 'edge', 0.86, 156, 4, r, 42);
        put(on(-0.04), h, 'blade', 1.8, 112, 6, -r, 40);
        put(on(0), h, 'clash', 1.6, 90, 4, -r * 1.2, 38);
        put(on(0.03), h, 'foe', 1.15, 82, 2, -r * 1.1, 38);
        put(on(0.2), h, 'dead', 1.45, 74, -4, -r * 0.4, 38);
        put(on(0.45), h, 'both', 2.3, 62, 2, 0, 38);
      } else if (h.size === 'stor') {
        // Det nærbildet som har fri sikt, og aldri det samme to ganger på rad: egga, monsteret, neven eller øynene.
        const views = [['edge', 0.95, 112, 5], ['foe', 0.95, 150, 6], ['hand', 0.72, 122, 12], ['eyes', 1.15, 48, -5]]; this.used ??= [0, 0, 0, 0];
        const price = views.map(([aim, size, az, el], n) => 1.3 * this.used[n] + 0.12 * n + [-0.34, -0.24, -0.15].reduce((sum, d) => sum + this.sight(h.t + d, h.slot, aim, size, az, el), 0));
        const kind = price.indexOf(Math.min(...price)); this.used[kind]++; const [aim, size, az, el] = views[kind];
        put(on(-0.36), h, aim, size * 1.25, az + 10, el, r * 0.7, 42); put(on(-0.13), h, aim, size, az, el, r, 42);
        put(on(-0.03), h, 'blade', 1.6, 84, 6, -r, 40); put(on(0.02), h, 'clash', 1.55, 94, 3, -r * 1.2, 38);
        put(on(0.1), h, 'dead', 1.25, 88, -2, -r * 0.8, 38); if (room(0.3)) put(on(0.3), h, 'both', 2.2, 72, 4, 0, 38);
      } else if (h.size === 'lett') put(on(0.04), h, 'clash', 2.3, 78, 5, r * 0.6, 38);
      else {
        const views = [[104, 30], [58, -8], [128, 10], [82, 14], [70, 42]]; this.seen ??= views.map(() => 0);
        const price = views.map(([a2, e2], n) => 0.7 * this.seen[n] + 0.02 * n + [[-0.15, 'hero', 2.3], [-0.05, 'hero', 2.2], [0, 'clash', 2.0], [0.08, 'both', 2.2]].reduce((sum, [d, aim, size]) => sum + this.sight(h.t + d, h.slot, aim, size, a2, e2), 0));
        const kind = price.indexOf(Math.min(...price)); this.seen[kind]++; const [az, el] = views[kind];
        put(on(-0.18), h, 'hero', 2.1, az, el, r * 0.7, 38); put(on(0), h, 'clash', 1.6, az - 14, el * 0.6, -r, 38); put(on(0.12), h, 'dead', 1.6, az - 26, el * 0.4, -r * 0.4, 38);
      }
    });
    const l = this.beats.at(-1);
    put(end + 0.5, l, 'hero', 2.1, 34, -5, 0.04, 38);
    put(end + 1.7, l, 'sky', 3.15, 16, 0, 0, 36); put(end + REST + 1, l, 'sky', 3.0, 12, 0, 0, 36);
    // Lange strekk mellom slagene: et bilde som løper med.
    for (let i = keys.length - 1; i > 0; i--) if (keys[i].f - keys[i - 1].f > 0.75 && keys[i].f < end) { const f = (keys[i].f + keys[i - 1].f) / 2; const n = keys.length; put(f, { slot: keys[i].slot }, 'hero', 2.7, i % 2 ? 80 : 118, i % 2 ? 3 : 9, 0, 40); keys.splice(i, 0, ...keys.splice(n, 1)); }
    // Sidene velges slik at sikten er fri, og kameraet slipper å rase rundt.
    let was = null;
    for (const k of keys) {
      const way = this.sample(this.pose_.ways, k.T); const yaw = Math.atan2(way.x, way.z); const spot = this.spots(k.T, k.slot)[k.aim]; const far = k.high / 2 / Math.tan(THREE.MathUtils.degToRad(k.fov / 2));
      let best = null;
      for (const s of [1, -1]) for (const more of [0, 18, -18, 36, -36, 54, -54]) {
        let turn = k.aim === 'edge' ? this.past(k.T, k.slot) - s * THREE.MathUtils.degToRad(12 + more * 0.6) : yaw - s * THREE.MathUtils.degToRad(k.az + more);
        if (was) turn = was.turn + Math.atan2(Math.sin(turn - was.turn), Math.cos(turn - was.turn));
        const el = THREE.MathUtils.degToRad(k.el); const eye = spot.clone().add(V(Math.sin(turn) * Math.cos(el), Math.sin(el), Math.cos(turn) * Math.cos(el)).multiplyScalar(far)); eye.y = Math.max(0.12, eye.y);
        const race = was ? Math.abs(turn - was.turn) / Math.max(0.12, k.f - was.f) : 0;
        const near = ['eyes', 'hand', 'hero', 'edge', 'sky'].includes(k.aim); const hidden = k.aim === 'eyes' ? 0 : 1.3 * this.veil(k.T, eye, k.slot); const cost = hidden + Math.abs(more) / (k.aim === 'eyes' ? 30 : 60) + 0.1 * Math.max(0, race - 2.5) ** 1.5 + 5 * this.blocked(k.T, spot, eye, k.aim === 'hand' || k.aim === 'edge' ? 'hand' : near ? -1 : k.slot) + (was ? [0.35, 0.7].reduce((n, x) => { const f = lerp(was.f, k.f, x); const T = this.clock[clamp(Math.round(f * FPS), 0, this.clock.length - 1)][0]; const at = this.spots(T, was.slot)[was.aim].lerp(this.spots(T, k.slot)[k.aim], smooth(x, 0, 1)); const w = lerp(was.turn, turn, x); const e = lerp(THREE.MathUtils.degToRad(was.el), el, x); const out = Math.exp(lerp(Math.log(was.high), Math.log(k.high), x)) / 2 / Math.tan(THREE.MathUtils.degToRad(k.fov / 2)); return n + 2 * this.blocked(T, at, at.clone().add(V(Math.sin(w) * Math.cos(e), Math.sin(e), Math.cos(w) * Math.cos(e)).multiplyScalar(out)), k.slot); }, 0) : 0);
        if (!best || cost < best.cost) best = { cost, turn };
      }
      k.turn = best.turn; k.cost = best.cost; was = k;
    }
    this.keys = keys;
    this.ride = steady(keys.map((k) => [k.f, [k.turn, THREE.MathUtils.degToRad(k.el), Math.log(k.high), k.roll, k.fov]]));
    this.idx = (T) => clamp(Math.round((T - this.T0) * RATE), 0, heads.length - 1);
  }

  // Hvor mye av bladet som er skjult av kroppene, eller som peker rett mot linsa.
  veil(T, eye, slot) {
    const now = this.at(T); const hip = this.sample(this.pose_.hips, T); const foe = this.skull(T, slot); const bodies = [hip.clone().add(V(0, 0.2, 0)), hip.clone().add(V(0, 0.55, 0)).addScaledVector(this.sample(this.pose_.ways, T), 0.12)];
    if (foe) bodies.push(foe, foe.clone().setY(foe.y * 0.6));
    const thin = Math.abs(now.blade.dot(eye.clone().sub(now.hilt).normalize()));
    return [0.3, 0.65, 1].reduce((n, x) => { const p = now.hilt.clone().addScaledVector(now.blade, x); const line = eye.clone().sub(p); const far = line.length(); return n + (bodies.some((b) => { const k = b.clone().sub(p).dot(line) / (far * far); return k > 0.03 && k < 1 && p.clone().addScaledVector(line, k).distanceTo(b) < 0.26; }) ? 0.33 : 0); }, 0) + 0.8 * thin ** 2;
  }

  // Retningen der egga ligger foran i bildet og monsteret står bak den.
  past(T, slot) { const { edge, foe } = this.spots(T, slot); const d = edge.clone().sub(foe); return Math.atan2(d.x, d.z); }

  // Den beste sikten et bilde kan få, fra høyre eller venstre.
  sight(T, slot, aim, high, az, el) {
    const way = this.sample(this.pose_.ways, T); const yaw = Math.atan2(way.x, way.z); const spot = this.spots(T, slot)[aim]; const far = high / 2 / Math.tan(THREE.MathUtils.degToRad(21)); const e = THREE.MathUtils.degToRad(el);
    return Math.min(...[1, -1].map((s) => { const w = aim === 'edge' ? this.past(T, slot) - s * 0.21 : yaw - s * THREE.MathUtils.degToRad(az); return this.blocked(T, spot, spot.clone().add(V(Math.sin(w) * Math.cos(e), Math.sin(e), Math.cos(w) * Math.cos(e)).multiplyScalar(far)), aim === 'hand' || aim === 'edge' ? 'hand' : aim === 'clash' || aim === 'both' || aim === 'foe' ? slot : -1); }));
  }

  // Så mye som står mellom kameraet og det vi skal se: monstrene, og alt i arenaen.
  blocked(T, spot, eye, slot) {
    const line = eye.clone().sub(spot); const far = line.length(); let n = 0;
    if (slot === 'hand') { const own = this.sample(this.pose_.hips, T).clone().add(V(0, 0.55, 0)).addScaledVector(this.sample(this.pose_.ways, T), 0.12); const k = clamp(own.clone().sub(spot).dot(line) / (far * far), 0, 1); if (k > 0.05 && spot.clone().addScaledVector(line, k).distanceTo(own) < 0.3) n += 0.8; }
    const [r] = this.rowAt(T);
    for (const m of r.m) {
      const own = this.log.names[m[0]].slot; if (own === slot || m[6] > 0.5) continue;
      const top = this.skull(T, own); if (!top) continue;
      for (const p of [top, V(m[1][12], 0.35, m[1][14])]) { const k = clamp(p.clone().sub(spot).dot(line) / (far * far), 0, 1); if (k > 0.12 && spot.distanceTo(p) > 0.3 && spot.clone().addScaledVector(line, k).distanceTo(p) < 0.42) { n += 0.6; break; } }
    }
    const ray = this.ray ??= new THREE.Raycaster(); ray.set(spot, line.normalize()); ray.near = 0.3; ray.far = far + 0.25;
    if (this.hit(ray)) n++;
    return n;
  }

  // Det første faste en stråle møter i arenaen.
  hit(ray) {
    this.solid ??= this.scene.children.filter((o) => o !== this.group && !o.isCamera && o.visible);
    return ray.intersectObjects(this.solid, true).find(({ object: o }) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return !o.isSprite && !o.isPoints && !o.isSkinnedMesh && !o.material.transparent; });
  }

  wall(from, way, far) { const ray = this.ray ??= new THREE.Raycaster(); ray.set(from, way); ray.near = 0.3; ray.far = far; return this.hit(ray)?.distance ?? far + 0.4; }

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

  sample(list, T) { const x = clamp((T - this.T0) * RATE, 0, list.length - 1.001); const i = Math.floor(x); const [a, b] = [list[i], list[i + 1]]; return typeof a === 'number' ? lerp(a, b, x - i) : a.clone().lerp(b, x - i); }

  hero(T) {
    const p = this.pose_; const now = this.at(T);
    const [way, lean, twist, hip, eager] = ['ways', 'lean', 'twist', 'hips', 'eager'].map((k) => this.sample(p[k], T));
    const yaw = Math.atan2(way.x, way.z);
    const end = smooth(T, this.last + LAST, this.last + LAST + 0.6);
    const left = now.left ?? hip.clone().add(V(0, 0.2, 0));
    const shoulder = hip.clone().addScaledVector(UP, 0.43).addScaledVector(V(way.z, 0, -way.x), 0.16);
    left.sub(shoulder).clampLength(0, 0.5).add(shoulder); left.y = Math.max(0.12, left.y);
    const near = this.beats.reduce((a, h) => Math.min(a, Math.abs(T - h.t)), 9);
    const target = this.beats.find((h) => T < h.t + 0.1);
    const right = V(-way.z, 0, way.x);
    // Hogget starter i hofta, går opp gjennom ryggen og kommer til slutt i hånden.
    const [hips, waist, chest] = [0.065, 0.035, 0.01].map((d) => this.sample(p.twist, T + d));
    const lift = this.sample(p.lift, T + 0.03); const both = this.sample(p.both, T);
    const [turn, bend, coil] = [hips * 0.3, waist * 0.3, chest * 0.36];
    const [arch, tilt] = [-0.3 * lift * eager, 0.24 * lift * chest / 1.5];
    const grip = now.hilt.clone().addScaledVector(now.blade, -0.13);
    return { at: hip, turn: [yaw + turn, lean * 0.42 + arch * 0.25, 0], spine: [lean * 0.35 + arch * 0.6, bend, tilt * 0.6], chest: [lean * 0.22 + arch * 0.5, coil, tilt], head: [-lean * 0.85 - arch * 1.1 - 0.04, -(turn + bend + coil) * 0.86, -tilt * 1.2],
      mood: 'fierce', look: target ? this.skull(T, target.slot) ?? target.at.clone().setY(0.9) : hip.clone().add(way).add(V(0, 0.7, 0)), blink: false, flash: 0.22 + 0.7 * (1 - smooth(near, 0.02, 0.16)), power: 1,
      hands: { R: { at: now.hilt.clone().addScaledVector(now.blade, -0.055), elbow: right.clone().add(V(0, -0.35 + 0.5 * Math.max(0, lift), 0)).addScaledVector(way, -0.5) }, L: { grip: both > 0.85, at: left.lerp(grip, smooth(both, 0, 0.85)), way: way.clone().multiplyScalar(0.7).add(V(0, -0.5 * (1 - end), 0)), thumb: UP.clone(), hold: 0.85, elbow: right.clone().multiplyScalar(-1).add(V(0, -0.1, 0)).addScaledVector(way, -0.4) } },
      blade: now.blade, edge: now.edge, feet: {}, swing: { L: this.sample(this.sling, T), R: this.sample(this.sling, T - 0.03) * 0.85 } };
  }

  // Ansiktet etter det som skjer: rolig og samlet, morsk i satsen, et kort rop når det treffer, pust etterpå, og stolt til slutt. Navnene står i LOOKS i monstre/mimikk.js.
  face(T) {
    let f = { brave: 0.6, fierce: 0.2 };
    const mix = (a, b, k) => { const o = {}; for (const n of new Set([...Object.keys(a), ...Object.keys(b)])) o[n] = lerp(a[n] ?? 0, b[n] ?? 0, k); return o; };
    for (const h of this.beats) {
      const d = T - h.t; const much = h.size === 'lett' ? 0.4 : h.size === 'rask' ? 0.65 : 0.85;
      f = mix(f, { fierce: 0.9 }, much * smooth(d, -0.42, -0.28) * (1 - smooth(d, -0.15, -0.09)));
      f = mix(f, { roar: 0.85 }, much * smooth(d, -0.14, -0.06) * (1 - smooth(d, 0.12, 0.3)));
    }
    const after = T - this.last;
    f = mix(f, { tired: 0.7, brave: 0.3 }, smooth(after, 0.28, 0.5));
    return mix(f, { proud: 0.65, happy: 0.35 }, smooth(after, 1.1, 1.7));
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
      head.userData.fade.value = Math.max(0, lerp(x[8], y[8], k) * 2 - 1);
      head.updateMatrixWorld(true);
    }
  }

  // Ett bilde fra start til slutt. Kameraet glir mellom nøklene og henger litt etter det det følger, som når noen bærer det.
  film(t, T) {
    const { camera, keys } = this;
    const i = clamp(keys.findIndex((k) => k.f > t), 1, keys.length - 1) || keys.length - 1; const [a, b] = [keys[i - 1], keys[i]];
    const k = smooth(t, a.f, b.f);
    const [p, q] = [this.spots(T, a.slot, true)[a.aim], this.spots(T, b.slot, true)[b.aim]]; const apart = p.distanceTo(q); const goal = p.lerp(q, k);
    // Den som holder kameraet, henger litt etter og går litt for langt før det retter seg.
    if (!this.aim) { this.aim = goal.clone(); this.drift = V(); } else for (let q = 0; q < 4; q++) { this.drift.addScaledVector(goal.clone().sub(this.aim), 210 / FPS / 4).multiplyScalar(Math.exp(-19 / FPS / 4)); this.aim.addScaledVector(this.drift, 1 / FPS / 4); }
    const [turn, el, size, roll, fov] = this.ride(t);
    // Er det langt mellom det vi forlater og det vi går til, trekker kameraet seg ut, så begge er med.
    const high = this.tall = Math.exp(size) + Math.min(0.7, 0.8 * Math.max(0, apart - 0.5)) * 4 * k * (1 - k); const far = high / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    // Håndholdt: pusten, tyngden som skifter, og små rykk i håndleddet. Roligere til slutt.
    const calm = 1 - 0.6 * smooth(t, this.when(this.last + LAST) + 1, this.when(this.last + LAST) + 2.2);
    const sway = (n) => calm * (0.42 * Math.sin(t * 2.1 + n * 1.7) + 0.3 * Math.sin(t * 5.3 + n * 2.9 + Math.sin(t * 1.3 + n)) + 0.2 * Math.sin(t * 9.7 + n * 4.3) * (0.6 + 0.4 * Math.sin(t * 1.9 + n)) + 0.12 * Math.sin(t * 17.3 + n * 6.1));
    const much = 0.35 + 0.65 * smooth(high, 0.4, 2);
    const jolt = this.beats.reduce((s, h) => { const d = t - this.when(h.t); return s + (d >= 0 && d < 0.3 && h.size !== 'lett' ? Math.exp(-d * 14) : 0); }, 0);
    // Står et monster i veien, glir kameraet forbi det og nærmere, med videre linse så utsnittet er det samme.
    const way = V(Math.sin(turn) * Math.cos(el), Math.sin(el), Math.cos(turn) * Math.cos(el)); let free = far;
    const lumps = [...this.foes.values()].filter((f) => f.root.visible).flatMap(({ figure: f }) => ['Hode', 'Bryst', 'Hofte'].map((n) => f.bones[n]?.getWorldPosition(V())).filter(Boolean)).concat([...this.loose.values()].map((h) => h.position));
    for (const p of lumps) { const d = p.clone().sub(this.aim); const along = d.dot(way); if (along > 0.55 && along < far + 0.45 && d.addScaledVector(way, -along).length() < 0.42) free = Math.min(free, along - 0.42); }
    // Det samme med det som står fast i arenaen. Der må det skje med en gang, ellers står linsa inni steinen.
    const wall = Math.min(1, ...[0, 0.08, -0.08].map((x) => this.wall(this.aim, way.clone().applyAxisAngle(UP, x), far + 0.4) - 0.4).map((d) => Math.max(0.35, d) / far));
    free = Math.max(free, high / 2 / Math.tan(THREE.MathUtils.degToRad(39))) / far;
    this.free = lerp(this.free ?? free, free, free < (this.free ?? 1) ? 0.45 : 0.12); this.free = Math.min(this.free, wall);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(high / 2 / (far * this.free)));
    camera.position.copy(this.aim).addScaledVector(way, far * this.free).add(V(sway(0), sway(1), sway(2)).multiplyScalar(0.034 * much));
    camera.position.y = Math.max(0.1, camera.position.y);
    camera.up.set(0, 1, 0);
    camera.lookAt(this.aim);
    camera.rotateX(0.016 * sway(3) + 0.016 * jolt * Math.sin(t * 60)); camera.rotateY(0.016 * sway(4) + 0.012 * jolt * Math.sin(t * 71)); camera.rotateZ(roll + 0.02 * sway(5) + 0.018 * jolt * Math.sin(t * 47));
    camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    this.end = smooth(t, this.when(this.last + LAST), this.when(this.last + LAST) + 1.5);
    // Lampene følger kameraet: en varm skrått forfra, og sterkt lys bakfra som gir kant på kropp og sverd.
    const front = flat(camera.position).sub(flat(this.aim)).normalize(); this.front = this.front ? this.front.lerp(front, 0.4).normalize() : front;
    const aside = V(-this.front.z, 0, this.front.x); const middle = flat(this.sample(this.pose_.hips, T));
    const lamp = (rgb, much2, s, y2, w) => { const p = middle.clone().addScaledVector(this.front, s).addScaledVector(aside, w); return { amount: 1, group: 0, rgb: rgb.map((c) => c * much2), x: p.x, y: y2, z: p.z }; };
    const rim = lamp([1, 0.62, 0.24], 3.4, -6, 5.2, 2);
    this.lit.lamps = [lamp([1, 0.82, 0.6], lerp(0.5, 0.78, this.end), 4, 3.6, lerp(6, 4.5, this.end)), rim];
    this.monsterLight.lamps = [lamp([1, 0.82, 0.62], 0.9, 5, 4, -4), lamp([1, 0.62, 0.24], 4.2, -6, 5.2, 2)];
    for (const f of [this.star.body.figure, ...[...this.foes.values()].map((o) => o.figure)]) f.wait = 0;
  }

  to(t, dt = 1 / FPS) {
    const f = clamp(Math.round(t * FPS), 0, this.clock.length - 1);
    const [T, rate] = this.clock[f]; const before = this.clock[Math.max(0, f - 1)][0];
    Object.assign(this, { t, T, rate });
    const { camera, star } = this; const eye = camera.position;
    this.crowdOf(T, dt * Math.min(1, rate), eye);
    star.pose(dt * Math.min(1, rate), this.hero(T), eye);
    showFace(star.body.figure, this.face(T)); star.body.figure.uniforms.uBlink.value = 0;
    this.film(t, T);
    // Hånden til apen kan være litt innenfor der hånden var i opptaket. Sporet følger bladet man ser.
    const real = this.at(T); const off = star.hilt.clone().sub(real.hilt); const was = this.off ?? off;
    for (let k = 7; k >= 0; k--) { const x = lerp(T, before, k / 8); const s = this.at(x); const from = s.hilt.addScaledVector(off.clone().lerp(was, k / 8), 1); this.trail.add(from, from.clone().addScaledVector(s.blade, star.sword.length), x); }
    this.off = off;
    this.trail.update(T, 0.62 * lerp(0.3, 1, smooth(this.tall ?? 2, 0.9, 1.7))); // tynnere i nærbilder, så ansiktet synes
    // Et løst hode som flyr rett mot linsa, tas bort et øyeblikk.
    for (const head of this.loose.values()) if (head.position.distanceTo(camera.position) < 0.85) for (const o of head.userData.meshes) o.visible = false;
    // Det samme med et monster som står helt inntil linsa, om det ikke er det vi ser på.
    this.gone ??= new Set(); const { slot, aim } = this.keys.findLast((k) => k.f <= t) ?? this.keys[0];
    for (const [n, { root, figure }] of this.foes) if (root.visible) { const near = Math.min(...['Hode', 'Bryst', 'Hofte'].map((b) => figure.bones[b]?.getWorldPosition(V()).distanceTo(camera.position) ?? 9)); const close = this.log.names[n].slot === slot && !['eyes', 'hero', 'hand', 'sky', 'edge'].includes(aim) ? 0.55 : 0.95; const was = this.gone.has(n); if (near < (was ? close + 0.55 : close)) { this.gone.add(n); root.visible = false; } else this.gone.delete(n); }
    for (const s of this.sparks) s.update(T, camera);
    for (const d of this.dust) d.update(T, camera, 0.6);
    for (const d of this.steps) d.update(T, camera, 0.75);
    this.embers.root.position.copy(flat(this.sample(this.pose_.hips, T))); this.embers.update(T * 0.8 + t * 0.2, 0.9);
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
