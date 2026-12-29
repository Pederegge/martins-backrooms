// Mange aper på én gang, uten at det blir tungt. Hver ape har få flater og farge på punktene i stedet for bilder, og bevegelsene er regnet ut på forhånd,
// så skjermkortet trenger bare å vite hvor apen står og hvor langt den er kommet. Alle av samme slag tegnes i ett kall, og alle tingene de holder på med i ett.
// Formene og bevegelsene ligger i modeller/mylder-2.bin, som lages med verktoy/mylder.cjs. Tingene står i mylderting.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { shape } from './mylderting.js';

const NEAR = 6.5;        // så nær må de være for å tegnes med strek og alle flatene, i meter
const MOST = 6;          // men aldri flere enn så mange
const REACH = 38;        // lenger unna enn dette tegnes de ikke
const BEHIND = [3.5, -0.1, 14, 0.25]; // og ikke når de er bak deg og lenger unna enn dette, eller langt ute til siden og langt unna. Hodet snur seg fort i brillene, så det er god margin
const FADE = 0.35;       // sekunder fra en bevegelse til den neste
const RELIT = 3;         // sekunder mellom hver gang lyset på en ape regnes ut på nytt
const COLS = 9;          // tall om hver ape: sted, bevegelse, den forrige bevegelsen, og lyset fra seks kanter
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const DAY = new THREE.Vector3(1, 1, 1);
const { max, min, sin, cos, atan2, floor, hypot, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a));

let file = null;
export function loadThrong() {
  return (file ??= fetch(new URL('./modeller/mylder-2.bin', import.meta.url).href).then(async (answer) => {
    if (!answer.ok) throw new Error(`mylder-2.bin (${answer.status})`);
    const data = await answer.arrayBuffer();
    const long = new DataView(data).getUint32(0, true);
    const head = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, long)));
    const from = 4 + long;
    const part = (Kind, [at, count]) => new Kind(data, from + at, count);
    const wide = head.rows * 3;
    const moves = new Uint16Array(wide * head.frames * head.sets.length * 4);
    head.sets.forEach((s, i) => moves.set(part(Uint16Array, s), i * wide * head.frames * 4));
    const geometry = (g) => ({
      place: new THREE.BufferAttribute(part(Float32Array, g.place), 3), normal4: new THREE.BufferAttribute(part(Int8Array, g.normal), 4, true),
      colour: new THREE.BufferAttribute(part(Uint8Array, g.colour), 4, true), bones: new THREE.BufferAttribute(part(Uint8Array, g.bones), 4), index: new THREE.BufferAttribute(part(Uint16Array, g.index), 1),
    });
    return { ...head, wide, moves, kinds: head.kinds.map((k) => ({ ...k, near: geometry(k.near), far: geometry(k.far), speck: geometry(k.speck) })) };
  }).catch((error) => { file = null; throw error; }));
}

const SHARED = /* glsl */`
  precision highp sampler2D;
  uniform sampler2D uMoves, uWho;
  varying vec3 vN, vWorld, vTint, vSix, vAround; varying float vLine, vEye;
  vec4 about(int who, int i) { return texelFetch(uWho, ivec2(i, who), 0); }
  mat3x4 one(int bone, float from, float many, float t) {
    float a = floor(t), k = t - a;
    int y0 = int(from + mod(a, many)), y1 = int(from + mod(a + 1.0, many)), x = bone * 3;
    return mat3x4(
      mix(texelFetch(uMoves, ivec2(x, y0), 0), texelFetch(uMoves, ivec2(x, y1), 0), k),
      mix(texelFetch(uMoves, ivec2(x + 1, y0), 0), texelFetch(uMoves, ivec2(x + 1, y1), 0), k),
      mix(texelFetch(uMoves, ivec2(x + 2, y0), 0), texelFetch(uMoves, ivec2(x + 2, y1), 0), k));
  }
  mat3x4 bent(int bone, vec4 now, vec4 was) {
    mat3x4 m = one(bone, now.x, now.y, now.z);
    return was.w > 0.0 ? m * (1.0 - was.w) + one(bone, was.x, was.y, was.z) * was.w : m;
  }
  void stand(int who, vec3 p, vec3 n) {
    vec4 at = about(who, 0); float size = about(who, 1).w;
    float s = sin(at.w), c = cos(at.w);
    mat3 turn = mat3(c, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, c);
    vN = normalize(turn * n);
    vWorld = turn * p * size + at.xyz;
    vec3 sq = vN * vN;
    vec3 x0 = about(who, 3).rgb, x1 = about(who, 4).rgb, y0 = about(who, 5).rgb, y1 = about(who, 6).rgb, z0 = about(who, 7).rgb, z1 = about(who, 8).rgb;
    vSix = sq.x * (vN.x > 0.0 ? x0 : x1) + sq.y * (vN.y > 0.0 ? y0 : y1) + sq.z * (vN.z > 0.0 ? z0 : z1);
    vAround = (x0 + x1 + y0 + y1 + z0 + z1) / 6.0;
  }`;

// Samme tegneseriestil som figurene, se toon i strek.js: lys og skygge i to trinn.
const PAINT = /* glsl */`
  varying vec3 vN, vWorld, vTint, vSix, vAround; varying float vLine, vEye;
  ${look.FINISH}
  void main() {
    vec3 n = normalize(vN), view = vWorld - cameraPosition; float d = length(view); view /= d;
    float high = dot(vSix, vec3(0.33)) / max(dot(vAround, vec3(0.33)), 0.0001) + 0.16 * n.y;
    float edge = 1.0 - max(0.0, -dot(view, n)), lit = smoothstep(0.90, 0.96, high);
    vec3 flat_ = vAround * (mix(0.74, 1.12, lit) + 0.16 * smoothstep(0.64, 0.70, edge) * lit);
    vec3 c = vTint * mix(flat_, vSix, 0.25);
    c *= 1.0 - 0.35 * smoothstep(0.72, 0.86, edge) * smoothstep(6.0, 9.0, d) * (1.0 - vLine); // de som ikke har strek, er mørkere i kanten
    // Et lite blink i øyet, så blikket lever.
    c += vEye * smoothstep(0.955, 0.975, dot(n, normalize(vec3(-0.25, 0.42, 0.0) - view))) * (0.25 + vAround);
    c = mix(c, vec3(0.0033, 0.0052, 0.03) * vAround, step(0.5, vLine));
    c = mix(c, uFogColour * (0.02 + vSix * 0.55), fogAmount(d));
    gl_FragColor = vec4(finish(c), 1.0);
    #include <colorspace_fragment>
  }`;

// Alle som ikke er helt nær, og alle tingene de holder på med, i ett eneste kall. Hver ape har punktene sine for seg selv, både slik den er litt unna og slik den er langt unna,
// og lista over trekantene skrives på nytt når noen kommer til eller blir borte.
class Joined {
  constructor(throng) {
    const { people, data } = throng;
    const parts = []; // [punktene, hvem, forskyvning av knoklene for ting]
    const made = {};
    let count = 0;
    const take = (g) => { const from = count; count += g.place.count; parts.push(g); return from; };
    this.lists = people.map((p) => {
      const kind = data.kinds[p.n];
      const [far, speck] = ['far', 'speck'].map((level) => { const from = take({ ...kind[level], who: p.i }); return kind[level].index.array.reduce((list, i) => { list.push(from + i); return list; }, []); });
      const goods = [];
      data.clips[p.clip].ting.forEach((name, k) => {
        const s = (made[name] ??= shape(name));
        const n = s.position.length / 3;
        const from = take({ place: { array: s.position, count: n }, goods: s, bone: data.bones + k, who: p.i });
        for (let i = 0; i < n; i++) goods.push(from + i);
      });
      return { far, speck, goods };
    });
    const [place, normal, colour, bones, who] = [new Float32Array(count * 3), new Int8Array(count * 4), new Uint8Array(count * 4), new Uint8Array(count * 4), new Float32Array(count)];
    let at = 0;
    for (const g of parts) {
      const n = g.place.count;
      place.set(g.place.array, 3 * at);
      who.fill(g.who, at, at + n);
      if (g.goods) for (let i = 0; i < n; i++) { // tingene: én knokkel, og 1 bakerst så de beholder fargen sin
        for (let k = 0; k < 3; k++) { normal[4 * (at + i) + k] = Math.round(127 * g.goods.normal[3 * i + k]); colour[4 * (at + i) + k] = Math.round(255 * Math.sqrt(min(1, g.goods.colour[3 * i + k]))); }
        bones.set([g.bone, g.bone, 255, 1], 4 * (at + i));
      } else { normal.set(g.normal4.array, 4 * at); colour.set(g.colour.array, 4 * at); bones.set(g.bones.array, 4 * at); }
      at += n;
    }
    const g = new THREE.BufferGeometry();
    for (const [name, array, size, even] of [['place', place, 3], ['normal4', normal, 4, true], ['colour', colour, 4, true], ['bones', bones, 4], ['who', who, 1]]) g.setAttribute(name, new THREE.BufferAttribute(array, size, even));
    // Så mange som det kan bli på en gang. Flere enn dette er aldri i nærheten.
    this.index = new THREE.BufferAttribute(new Uint32Array(this.lists.reduce((sum, l) => sum + l.far.length + l.goods.length, 0)), 1).setUsage(THREE.DynamicDrawUsage);
    g.setIndex(this.index);
    g.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(g, throng.fur);
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.name = 'mylder alle';
  }

  // seen er de som synes, og close de som tegnes med alle flatene.
  lay(seen, close, { speck, trifles }) {
    let key = '';
    for (const p of seen) {
      p.speck = p.gap > speck - (p.speck ? 0.7 : 0);
      p.busyHands = p.gap < trifles - (p.busyHands ? 0 : 0.7); // tingene er små, så de blir borte først
      key += `${p.i}${close.has(p) ? 'n' : p.speck ? 's' : 'f'}${p.busyHands ? 't' : ''} `;
    }
    if (key === this.key) return;
    this.key = key;
    let n = 0;
    const { array } = this.index;
    for (const p of seen) {
      const { far, speck: tiny, goods } = this.lists[p.i];
      if (!close.has(p)) { const list = p.speck ? tiny : far; array.set(list, n); n += list.length; }
      if (p.busyHands) { array.set(goods, n); n += goods.length; }
    }
    this.mesh.geometry.setDrawRange(0, n);
    this.mesh.visible = n > 0;
    this.index.clearUpdateRanges();
    this.index.addUpdateRange(0, n);
    this.index.needsUpdate = n > 0;
  }
}

export class Throng {
  // people er [{ kind, clip, at: [x, h, z], face, size, phase, rate, path, speed, greets, tint }]. path er punkter den går fram og tilbake langs, eller i ring med loop.
  // joined gir alle som ikke er helt nær, i ett kall: { speck: hvor langt unna de har færrest flater, trifles: hvor langt unna tingene deres synes }.
  // near, most, reach og behind er som NEAR, MOST, REACH og BEHIND, for steder der det må være lettere.
  constructor(data, people, light, { near = NEAR, most = MOST, reach = REACH, behind = BEHIND, joined = null } = {}) {
    Object.assign(this, { data, light, near, most, reach, behind, joined, time: 0, group: new THREE.Group() });
    this.moves = new THREE.DataTexture(data.moves, data.wide, data.frames * data.sets.length, THREE.RGBAFormat, THREE.HalfFloatType);
    this.about = new Float32Array(COLS * people.length * 4);
    this.who = new THREE.DataTexture(this.about, COLS, people.length, THREE.RGBAFormat, THREE.FloatType);
    this.moves.needsUpdate = this.who.needsUpdate = true;
    const uniforms = { ...look.shared, uMoves: { value: this.moves }, uWho: { value: this.who } };
    this.fur = new THREE.ShaderMaterial({ uniforms, fragmentShader: PAINT, vertexShader: /* glsl */`
      attribute vec3 place; attribute vec4 colour, bones, normal4; attribute float who;
      ${SHARED}
      void main() {
        int w = int(who + 0.5);
        vec4 now = about(w, 1), was = about(w, 2);
        now = vec4(now.xyz, 0.0);
        mat3x4 m = bent(int(bones.x + 0.5), now, was);
        float k = bones.z / 255.0, ting = bones.w; // ting er 1 på det de holder på med, og det blir borte når de gjør noe annet
        if (ting > 0.5 && (about(w, 2).w > 0.5)) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        if (k < 0.99) m = m * k + bent(int(bones.y + 0.5), now, was) * (1.0 - k);
        vec4 p = vec4(place, 1.0);
        vLine = step(0.001, colour.a);
        vTint = colour.rgb * colour.rgb;
        vTint = max(vec3(0.0), mix(vec3(dot(vTint, vec3(0.3, 0.6, 0.1))), vTint, 1.2)) * 1.35 + 0.012 * (1.0 - vLine); // litt klarere enn figurene, så de synes mot skogen
        if (ting > 0.5) vTint = colour.rgb * colour.rgb;
        vec3 n = normalize(vec4(normal4.xyz, 0.0) * m), q = p * m;
        vEye = normal4.w;
        stand(w, q, n);
        if (vLine > 0.5) { vWorld += vN * colour.a * clamp(distance(vWorld, cameraPosition) * 0.0026, 0.0012, 0.009); vN = -vN; }
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }` });
    this.goods = new THREE.ShaderMaterial({ uniforms, fragmentShader: PAINT, vertexShader: /* glsl */`
      attribute vec3 colour; attribute vec2 whose;
      ${SHARED}
      void main() {
        int w = int(whose.x + 0.5);
        vec4 now = about(w, 1), was = about(w, 2);
        vLine = vEye = 0.0; vTint = colour;
        if (now.w <= 0.0 || was.w > 0.5) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        mat3x4 m = one(int(whose.y + 0.5), now.x, now.y, now.z);
        stand(w, vec4(position, 1.0) * m, vec4(normal, 0.0) * m);
        gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }` });
    this.people = people.map((p, i) => this.person(p, i));
    this.flocks = data.kinds.map((kind, n) => {
      const many = this.people.filter((p) => p.n === n).length;
      return (joined ? ['near'] : ['near', 'far']).map((name) => {
        const g = new THREE.InstancedBufferGeometry();
        for (const key of ['place', 'normal4', 'colour', 'bones']) g.setAttribute(key, kind[name][key]);
        g.setIndex(kind[name].index);
        g.setAttribute('who', new THREE.InstancedBufferAttribute(new Float32Array(max(1, many)), 1).setUsage(THREE.DynamicDrawUsage));
        g.instanceCount = 0;
        const mesh = new THREE.Mesh(g, this.fur);
        mesh.frustumCulled = mesh.visible = false;
        mesh.name = `mylder ${kind.kind} ${name}`;
        this.group.add(mesh);
        return mesh;
      });
    });
    if (!joined) { this.stock(); return; }
    this.rest = new Joined(this);
    this.group.add(this.rest.mesh);
  }

  person(p, i) {
    const n = max(0, this.data.kinds.findIndex((k) => k.kind === p.kind));
    const out = { size: 1, rate: 1, speed: 0, face: 0, ...p, i, n, set: this.data.kinds[n].set, x: p.at?.[0] ?? p.path[0][0], h: p.at?.[1] ?? p.path[0][1], z: p.at?.[2] ?? p.path[0][2], mix: 0, light: -9 };
    out.t = (p.phase ?? (i * 0.618) % 1) * this.data.clips[p.clip].many;
    out.turn = out.face;
    out.doing = p.clip;
    if (p.path) {
      out.legs = p.path.slice(1).concat(p.loop ? [p.path[0]] : []).map((b, k) => { const a = p.path[k]; return { a, b, long: hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }; });
      out.whole = out.legs.reduce((s, l) => s + l.long, 0);
      out.far = (p.start ?? 0) * out.whole * (p.loop ? 1 : 2);
    }
    return out;
  }

  // Tingene de holder på med, i én form. Hvert punkt vet hvem det hører til.
  stock() {
    const [position, normal, colour, whose] = [[], [], [], []];
    const made = {};
    for (const p of this.people) { const from = position.length / 3; this.data.clips[p.clip].ting.forEach((name, k) => {
      const s = (made[name] ??= shape(name));
      for (const [to, from] of [[position, s.position], [normal, s.normal], [colour, s.colour]]) for (const v of from) to.push(v);
      for (let i = 0; i < s.position.length; i += 3) whose.push(p.i, this.data.bones + k);
    }); p.goods = [from, position.length / 3]; }
    const g = new THREE.BufferGeometry();
    for (const [name, list, size] of [['position', position, 3], ['normal', normal, 3], ['colour', colour, 3], ['whose', whose, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
    this.things = new THREE.Mesh(g, this.goods);
    this.things.frustumCulled = false;
    this.things.name = 'mylder ting';
    this.group.add(this.things);
  }

  // En annen bevegelse, mykt fra den forrige.
  play(p, clip) {
    if (p.doing === clip) return;
    p.before = { clip: p.doing, t: p.t };
    p.doing = clip;
    p.t = 0;
    p.mix = 1;
  }

  // Videre langs veien sin. Den snur i enden når veien ikke går i ring.
  walk(p, delta) {
    p.far = (p.far + delta * p.speed) % (p.loop ? p.whole : 2 * p.whole);
    const back = p.far > p.whole;
    let left = back ? 2 * p.whole - p.far : p.far;
    let leg = p.legs[0];
    for (leg of p.legs) { if (left <= leg.long) break; left -= leg.long; }
    const k = min(1, left / (leg.long || 1));
    const { a, b } = leg;
    p.x = a[0] + (b[0] - a[0]) * k;
    p.h = a[1] + (b[1] - a[1]) * k;
    p.z = a[2] + (b[2] - a[2]) * k;
    p.turn += wrap(atan2(b[0] - a[0], b[2] - a[2]) + (back ? PI : 0) - p.turn) * min(1, delta * 7);
  }

  // Lyset på apen, regnet ut på samme måte som for figurene, se update i figur.js.
  lit(p) {
    const { uLevels: { value: level }, uGain: { value: gain }, uAmbient: { value: ambient }, uDaylight } = look.shared;
    const outside = this.light.bane?.outdoorsAt?.(floor(p.x / CELL), floor(p.z / CELL));
    const day = (outside && uDaylight?.value) || DAY;
    SIX.forEach((n, i) => {
      const s = this.light.at(p.x, p.h + 1.2, p.z, ...n);
      const sum = (c, fire) => (s[c] * level.x * day.getComponent(c) + s[3 + c] * level.y + s[6 + c] * level.z + fire * s[9] * level.w) * gain;
      this.about.set([sum(0, 1) + ambient.r, sum(1, 0.42) + ambient.g, sum(2, 0.1) + ambient.b, 1], 4 * (p.i * COLS + 3 + i));
    });
  }

  update(delta, head, forward) {
    this.time += delta;
    const flat = hypot(forward.x, forward.z) || 1;
    const { behind, data: { clips, frames } } = this;
    const seen = [];
    let relit = 0;
    for (const p of this.people) {
      if (p.legs) this.walk(p, delta);
      const [dx, dy, dz] = [p.x - head.x, p.h + 0.6 - head.y, p.z - head.z];
      p.gap = hypot(dx, dy, dz);
      const ahead = (dx * forward.x + dz * forward.z) / (flat * (hypot(dx, dz) || 1));
      const shows = !p.away && p.gap < this.reach && (p.gap < behind[0] || ahead > (p.gap < behind[2] ? behind[1] : behind[3]));
      const now = clips[p.doing];
      p.t = (p.t + (delta * p.rate * now.many) / now.long) % now.many;
      p.mix = max(0, p.mix - delta / FADE);
      const at = 4 * p.i * COLS;
      this.about[at + 7] = shows ? p.size : 0;
      if (!shows) continue;
      if (p.greets && !p.busy) this.greet(p, head, delta);
      if (this.time - p.light > RELIT && relit < 4 || p.light < 0) { p.light = this.time + p.i * 0.01; relit++; this.lit(p); }
      this.about.set([p.x, p.h, p.z, p.turn, clips[p.doing].from + p.set * frames, clips[p.doing].many, p.t, p.size], at);
      if (p.mix > 0) this.about.set([clips[p.before.clip].from + p.set * frames, clips[p.before.clip].many, p.before.t, p.mix * p.mix * (3 - 2 * p.mix)], at + 8);
      else this.about[at + 11] = 0;
      seen.push(p);
    }
    this.who.needsUpdate = true;
    const close = new Set(seen.filter((p) => p.gap < this.near).sort((a, b) => a.gap - b.gap).slice(0, this.most));
    this.flocks.forEach((pair, n) => pair.forEach((mesh, far) => {
      const { who } = mesh.geometry.attributes;
      let many = 0;
      for (const p of seen) if (p.n === n && close.has(p) === !far) who.array[many++] = p.i;
      mesh.geometry.instanceCount = many;
      mesh.visible = many > 0;
      who.needsUpdate = many > 0;
    }));
    if (this.rest) { this.rest.lay(seen, close, this.joined); return; }
    // Bare tingene fra den første til den siste som synes.
    let [first, last] = [Infinity, 0];
    for (const { goods: [a, b] } of seen) if (b > a) { first = min(first, a); last = max(last, b); }
    this.things.visible = last > 0;
    if (last) this.things.geometry.setDrawRange(first, last - first);
  }

  // Ser den deg komme, snur den seg og vinker, og så går den tilbake til sitt. Har den tricks, viser den deg dem etter tur.
  greet(p, head, delta) {
    const near = hypot(p.x - head.x, p.z - head.z) < p.greets;
    p.met = near ? (p.met ?? 0) + delta : 0;
    const waves = near && p.met < (p.tricks ? 14 : 5);
    p.turn += wrap((waves ? atan2(head.x - p.x, head.z - p.z) : p.face) - p.turn) * min(1, delta * 6);
    this.play(p, !waves ? p.clip : p.tricks ? p.tricks[floor(p.met / 2.4) % p.tricks.length] : p.i % 2 ? 'vink' : 'rop');
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of this.group.children) mesh.geometry.dispose();
    for (const o of [this.fur, this.goods, this.moves, this.who]) o.dispose();
  }
}
