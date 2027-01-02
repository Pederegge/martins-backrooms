// Mange aper på én gang, uten at det blir tungt. Hver ape har få flater og farge på punktene i stedet for bilder, og bevegelsene er regnet ut på forhånd,
// så skjermkortet trenger bare å vite hvor apen står og hvor langt den er kommet. Alle av samme slag tegnes i ett kall, og alle tingene de holder på med i ett.
// Formene og bevegelsene ligger i modeller/mylder-3.bin, som lages med verktoy/mylder.cjs. Tingene står i mylderting.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import * as look from './flater.js';
import { shape } from './mylderting.js';

const NEAR = 6.5;        // så nær må de være for å tegnes med strek og alle flatene, i meter
const MOST = 6;          // men aldri flere enn så mange
const REACH = 38;        // lenger unna enn dette tegnes de ikke
const BEHIND = [3.5, -0.1, 14, 0.2]; // og ikke når de er bak deg og lenger unna enn dette, eller langt ute til siden og langt unna. Hodet snur seg fort i brillene, så det er god margin
const FADE = 0.35;       // sekunder fra en bevegelse til den neste
const RELIT = 3;         // sekunder mellom hver gang lyset på en ape regnes ut på nytt
const COLS = 9;          // tall om hver ape: sted, bevegelse, den forrige bevegelsen, og lyset fra seks kanter
const SIX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const COMES = 0.5;       // sekunder de bruker på å tones inn og ut langt unna, så ingen dukker opp i ett bilde
const [SPIN, SPUN, STEP] = [3.6, 20, 0.62]; // så fort snur de seg på stedet, så fort kommer de i gang, og så langt snur de seg på hvert lille hopp, i radianer
const [NECK, TWIST] = [1.05, 0.75]; // så langt går hodet rundt, og så langt må du være til siden før kroppen følger etter
const PACE = { ga: 1.4, lope: 2.8, baere: 0.8 }; // farten bevegelsen er laget for, se gait i mylder-klipp.js. Går apen i en annen fart, går bevegelsen saktere eller fortere, så hendene står fast i bakken
const [LANE, ROOM] = [0.32, 0.95];  // de går på høyre side av veien, og stopper når noen er så nær foran dem
const STIFF = new Set(['sove', 'haandstaa', 'sprett', 'hjul', 'rull', 'oppned', 'snurr']); // her snur ikke hodet seg etter deg
const clamp = (v, a, b) => min(b, max(a, v));
const BREAKS = ['klo', 'plukke', 'speide', 'klo', 'speide', 'daske']; // det de gjør innimellom, som aper
const KEEPS = new Set(['sove', 'henge', 'oppned', 'line', 'balanse', 'bade', 'fiske', 'ball', 'haandstaa', 'bryte', 'konga', 'sprett', 'sitte', 'baere', 'tromme']); // og disse blir ved sitt
const DAY = new THREE.Vector3(1, 1, 1);
const { max, min, sin, cos, abs, atan2, floor, hypot, sqrt, random, PI } = Math;
const wrap = (a) => atan2(sin(a), cos(a));
// Hjørnene på en vei skjæres av, så de ikke snur på en femøring.
const rounded = (way) => [0, 1].reduce((list) => list.flatMap((p, i) => (i === 0 || i === list.length - 1 ? [p] : [list[i - 1], list[i + 1]].map((o) => p.map((v, k) => v + 0.25 * (o[k] - v))))), way);

let file = null;
export function loadThrong() {
  return (file ??= fetch(new URL('./modeller/mylder-3.bin', import.meta.url).href).then(async (answer) => {
    if (!answer.ok) throw new Error(`mylder-3.bin (${answer.status})`);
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
    // Hjulet begynner der apen står, og ikke halvannen meter til siden. «rull» er det samme på stedet, for den som blir dyttet.
    const { hjul } = head.clips;
    const ease = (t, a, b) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };
    const more = new Uint16Array(wide * (head.frames + hjul.many) * head.sets.length * 4);
    const { toHalfFloat: pack, fromHalfFloat: open } = THREE.DataUtils;
    head.sets.forEach((_, i) => {
      const [was, now] = [i * wide * head.frames * 4, i * wide * (head.frames + hjul.many) * 4];
      more.set(moves.subarray(was, was + wide * head.frames * 4), now);
      for (let f = 0; f < hjul.many; f++) {
        const a = ease(f / hjul.many, 0.05, 0.45) - ease(f / hjul.many, 0.55, 0.95);
        const from = moves.subarray(was + (hjul.from + f) * wide * 4, was + (hjul.from + f + 1) * wide * 4);
        for (const [row, x] of [[hjul.from + f, 1.5], [head.frames + f, 1.5 - 3 * a]]) {
          more.set(from, now + row * wide * 4);
          for (let b = 0; b < head.bones; b++) { const at = now + (row * wide + b * 3) * 4 + 3; more[at] = pack(open(more[at]) + x); }
        }
      }
    });
    head.clips.rull = { ...hjul, from: head.frames };
    head.frames += hjul.many;
    // Hodet er det øynene sitter på, og halsen er der hodet går over i kroppen.
    const { normal, bones: on } = head.kinds[0].near;
    const eye = part(Int8Array, normal).findIndex((v, i) => i % 4 === 3 && v > 0) - 3;
    head.head = part(Uint8Array, on)[eye];
    const neck = (g) => {
      const [p, b] = [part(Float32Array, g.place), part(Uint8Array, g.bones)];
      const sum = [0, 0, 0, 0];
      for (let i = 0; i < p.length / 3; i++) if ((b[4 * i] === head.head || b[4 * i + 1] === head.head) && b[4 * i + 2] > 110 && b[4 * i + 2] < 200) { for (let k = 0; k < 3; k++) sum[k] += p[3 * i + k]; sum[3]++; }
      return sum.slice(0, 3).map((v) => v / max(1, sum[3]));
    };
    return { ...head, wide, moves: more, kinds: head.kinds.map((k) => ({ ...k, neck: neck(k.near), near: geometry(k.near), far: geometry(k.far), speck: geometry(k.speck) })) };
  }).catch((error) => { file = null; throw error; }));
}

const SHARED = /* glsl */`
  precision highp sampler2D;
  uniform sampler2D uMoves, uWho; uniform int uHead;
  varying vec3 vN, vWorld, vTint, vSix, vAround; varying float vLine, vEye, vSeen;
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
  // Hodet snur seg mot det apen ser på, rundt halsen. much er hvor mye av punktet som hører til hodet.
  void glance(int who, float much, vec4 now, vec4 was, inout vec3 p, inout vec3 n) {
    float a = about(who, 4).w * much;
    if (abs(a) < 0.003) return;
    vec3 c = vec4(about(who, 5).w, about(who, 6).w, about(who, 7).w, 1.0) * bent(uHead, now, was);
    float s = sin(a), k = cos(a);
    mat3 turn = mat3(k, 0.0, -s, 0.0, 1.0, 0.0, s, 0.0, k);
    p = turn * (p - c) + c; n = turn * n;
  }
  // En ting de holder på med. Den vokser fram når de begynner, og blir mindre og borte når de gjør noe annet.
  mat3x4 held(int bone, vec4 now, vec4 was, out float big) {
    mat3x4 m = one(bone, now.x, now.y, now.z);
    big = smoothstep(0.0, 0.7, 1.0 - was.w);
    if (was.w > 0.0 && dot(m[0], m[0]) < 0.01) { m = one(bone, was.x, was.y, was.z); big = smoothstep(0.3, 1.0, was.w); }
    return m;
  }
  void stand(int who, vec3 p, vec3 n) {
    vSeen = about(who, 3).w;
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
  varying vec3 vN, vWorld, vTint, vSix, vAround; varying float vLine, vEye, vSeen;
  ${look.FINISH}
  void main() {
    if (vSeen < 0.99 && vSeen < fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; // tones inn og ut langt unna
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
    const uniforms = { ...look.shared, uMoves: { value: this.moves }, uWho: { value: this.who }, uHead: { value: data.head } };
    this.fur = new THREE.ShaderMaterial({ uniforms, fragmentShader: PAINT, vertexShader: /* glsl */`
      attribute vec3 place; attribute vec4 colour, bones, normal4; attribute float who;
      ${SHARED}
      void main() {
        int w = int(who + 0.5);
        vec4 now = about(w, 1), was = about(w, 2);
        now = vec4(now.xyz, 0.0);
        float k = bones.z / 255.0, ting = bones.w, big = 1.0; // ting er 1 på det de holder på med
        mat3x4 m = ting > 0.5 ? held(int(bones.x + 0.5), now, was, big) : bent(int(bones.x + 0.5), now, was);
        if (k < 0.99) m = m * k + bent(int(bones.y + 0.5), now, was) * (1.0 - k);
        vec4 p = vec4(place * big, 1.0);
        vLine = step(0.001, colour.a);
        vTint = colour.rgb * colour.rgb;
        vTint = max(vec3(0.0), mix(vec3(dot(vTint, vec3(0.3, 0.6, 0.1))), vTint, 1.2)) * 1.35 + 0.012 * (1.0 - vLine); // litt klarere enn figurene, så de synes mot skogen
        if (ting > 0.5) vTint = colour.rgb * colour.rgb;
        vec3 n = normalize(vec4(normal4.xyz, 0.0) * m), q = p * m;
        if (ting < 0.5) { float much = (int(bones.x + 0.5) == uHead ? k : 0.0) + (int(bones.y + 0.5) == uHead ? 1.0 - k : 0.0); if (much > 0.01) glance(w, much, now, was, q, n); }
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
        if (now.w <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        float big; mat3x4 m = held(int(whose.y + 0.5), now, was, big);
        stand(w, vec4(position * big, 1.0) * m, vec4(normal, 0.0) * m);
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
    Object.assign(out, { turn: out.face, doing: p.clip, spin: 0, hops: 0, lift: 0, yaw: 0, look: 0, seen: 0, sun: new Float32Array(18), glances: 2 * random(), hurry: 1 });
    if (p.path) {
      const way = p.loop ? p.path : rounded(p.path);
      this.lay(out, way);
      const far = (p.start ?? 0) * out.whole * (p.loop ? 1 : 2);
      Object.assign(out, { heads: far > out.whole ? -1 : 1, far: far > out.whole ? 2 * out.whole - far : far, pace: 0, side: 0, pauses: 0, lane: p.lane ?? (p.loop || p.clip === 'line' ? 0 : LANE) });
      this.along(out, 0);
      out.turn = out.goes;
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

  // En annen bevegelse, mykt fra den forrige. Er den midt i å skifte, kommer den nye etterpå, så kroppen aldri hopper.
  play(p, clip) {
    if (clip === 'hjul' && p.doing !== 'hjul' && !this.room(p)) clip = 'snurr';
    p.wants = clip;
    this.shift(p);
  }

  shift(p) {
    const { wants: clip } = p;
    if (!clip || p.doing === clip) return;
    const now = { clip: p.doing, t: p.t };
    if (p.mix > 0.35) {
      if (p.before.clip !== clip) return;
      Object.assign(p, { doing: clip, t: p.before.t, before: now, mix: 1 - p.mix }); // tilbake til det den nettopp gjorde
    } else Object.assign(p, { doing: clip, t: 0, before: now, mix: 1 });
  }

  // Det den vanligvis gjør, med en pause innimellom der den klør seg, leter etter noe å spise eller speider.
  usual(p, delta) {
    if (KEEPS.has(p.clip)) return p.clip;
    p.next ??= 3 + 12 * random();
    if ((p.next -= delta) < 0) { p.off = this.breather(p); p.next = p.off.left + 7 + 12 * random(); }
    if (!p.off || (p.off.left -= delta) < 0) { p.off = null; return p.clip; }
    return p.off.clip;
  }

  // En pause varer like lenge som bevegelsen, én eller to ganger.
  breather(p) {
    const clip = BREAKS[floor(random() * (p.legs ? BREAKS.length - 1 : BREAKS.length))];
    return { clip, left: this.data.clips[clip].long * (clip === 'daske' || random() < 0.3 ? 2 : 1) };
  }

  // Er det plass til et hjul? free settes av stedet de bor, og svarer på om det går an å stå der.
  room(p) {
    return [0.6, 1.1, 1.6].every((a) => {
      const [x, z] = [p.x + a * p.size * cos(p.turn), p.z - a * p.size * sin(p.turn)];
      return (this.free?.(x, z, p.h) ?? true) && this.people.every((o) => o === p || abs(o.h - p.h) > 1 || hypot(o.x - x, o.z - z) > 0.6);
    });
  }

  // Snur seg mot en vei, med små hopp, og aldri i et rykk.
  face(p, way, delta, most = SPIN) {
    const off = wrap(way - p.turn);
    p.spin += clamp(clamp(off * 6, -most, most) - p.spin, -SPUN * delta, SPUN * delta);
    const go = p.spin * delta;
    p.turn += abs(go) > abs(off) && go * off > 0 ? off : go;
    p.spun = this.time;
    return off;
  }

  // Ser på noe. Hodet går først, og kroppen følger etter når det er for langt til siden.
  watch(p, at, delta) {
    const way = atan2(at.x - p.x, at.z - p.z);
    const off = wrap(way - p.turn);
    if (abs(off) > TWIST) p.follows = true; else if (abs(off) < 0.12) p.follows = false;
    if (p.follows) this.face(p, way, delta);
    this.looks(p, way);
  }

  looks(p, way) { p.look = way; p.looked = this.time; }

  // Hvor den er far meter ut på veien, og hvilken vei den går da.
  along(p, ahead) {
    const spot = (far) => {
      let left = p.loop ? ((far % p.whole) + p.whole) % p.whole : clamp(far, 0, p.whole);
      let leg = p.legs[0];
      for (leg of p.legs) { if (left <= leg.long || leg === p.legs.at(-1)) break; left -= leg.long; }
      const k = min(1, left / (leg.long || 1));
      return leg.a.map((v, i) => v + (leg.b[i] - v) * k);
    };
    const [a, b] = [spot(p.far - 0.3), spot(p.far + 0.3)];
    const [x, h, z] = spot(p.far);
    const [dx, dz] = [(b[0] - a[0]) * p.heads, (b[2] - a[2]) * p.heads];
    const long = hypot(dx, dz) || 1;
    p.goes = atan2(dx, dz);
    p.side += (p.lane - p.side) * min(1, 2 * ahead);
    Object.assign(p, { x: x - (p.side * dz) / long, h, z: z + (p.side * dx) / long });
  }

  // Veiene er tegnet før trærne og husene kom. Her legges de utenom det som står i veien, én ape per bilde til alle er sett på.
  // ways svarer på om det går an å stå et sted, og hvor høyt gulvet er, se villvei.js.
  mend(ways) {
    const p = (this.unmended ??= this.people.filter((o) => o.legs && o.clip !== 'line')).pop();
    if (!p) return;
    const many = max(4, Math.round(p.whole / 0.25));
    const { far, heads, whole } = p;
    const spots = Array.from({ length: p.loop ? many : many + 1 }, (_, i) => {
      Object.assign(p, { far: (i / many) * p.whole, heads: 1, side: 0 });
      this.along(p, 0);
      return [p.x, p.h, p.z, -cos(p.goes), sin(p.goes)];
    });
    const sides = p.lane ? [-p.lane, p.lane] : [0];
    const stand = ([x, h, z, a, b], o) => { const at = [x + o * a, z + o * b]; const floor = ways.floor(...at, h); return abs(floor - h) < 0.4 && ways.open(...at, floor) ? floor : null; };
    const shut = (s, o) => sides.filter((e) => stand(s, o + e) === null).length;
    if (spots.some((s) => shut(s, 0))) {
      // Den billigste veien: helst der den var, uten brå svinger, og aldri gjennom noe når det går an å komme utenom.
      const tries = Array.from({ length: 61 }, (_, k) => (k - 30) * 0.1);
      let cost = null;
      const back = spots.map((s) => {
        const here = tries.map((o) => 40 * shut(s, o) + 0.25 * o * o);
        const from = here.map((_, k) => { if (!cost) return k; let best = k; for (let j = max(0, k - 3); j <= min(60, k + 3); j++) if (cost[j] + 0.15 * (j - k) ** 2 < cost[best] + 0.15 * (best - k) ** 2) best = j; return best; });
        cost = here.map((c, k) => c + (cost ? cost[from[k]] + 0.15 * (from[k] - k) ** 2 : 0));
        return from;
      });
      let k = cost.indexOf(min(...cost));
      const [way, free] = [spots.map(() => null), spots.map(() => true)];
      for (let i = spots.length - 1; i >= 0; i--) { const [x, h, z, a, b] = spots[i]; const o = tries[k]; way[i] = [x + o * a, stand(spots[i], o) ?? h, z + o * b]; free[i] = !shut(spots[i], o); k = back[i][k]; }
      // Går det ikke an å komme forbi noe, snur de før det, og går den lengste biten som er fri.
      let [best, from] = [[0, way.length], 0];
      if (!p.loop) {
        best = [0, 0];
        for (let i = 0; i <= way.length; i++) if (i === way.length || (!free[i] && !free[i + 1])) { if (i - from > best[1] - best[0]) best = [from, i]; from = i + 1; }
        if (best[1] - best[0] < 8) best = [0, way.length];
      }
      way.splice(best[1]);
      way.splice(0, best[0]);
      this.lay(p, way);
    }
    Object.assign(p, { far: far * (p.whole / whole), heads, side: p.lane });
    this.along(p, 0);
  }

  lay(p, way) {
    p.legs = way.slice(1).concat(p.loop ? [way[0]] : []).map((b, k) => { const a = way[k]; return { a, b, long: hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }; });
    p.whole = p.legs.reduce((s, l) => s + l.long, 0);
  }

  // Videre langs veien sin. Den senker farten, stopper litt og snur seg før den går tilbake, og den venter på den som står i veien.
  walk(p, delta, head) {
    const { heads, whole, loop } = p;
    const still = p.pauses > 0;
    if (still) {
      p.pauses -= delta;
      p.pace = max(0, p.pace - 3 * delta);
      if (p.pauses < 0.9) { // på vei rundt. Siden den går på, byttes mens den snur seg
        if (!p.turned) { p.turned = true; p.heads = -heads; p.side = -p.side; }
        this.along(p, delta);
        if (abs(this.face(p, p.goes, delta)) > 0.35) p.pauses = max(p.pauses, 0.05);
      }
    } else {
      const left = loop ? 99 : heads > 0 ? whole - p.far : p.far;
      const [dx, dz] = [sin(p.goes), cos(p.goes)];
      const blocks = (x, z, h, room) => { const [a, b] = [x - p.x, z - p.z]; const d = hypot(a, b); return d < room && abs(h - p.h) < 1 && a * dx + b * dz > 0.5 * d; };
      const you = blocks(head.x, head.z, head.y - 1.2, ROOM + 0.25);
      const other = !you && this.people.some((o) => o !== p && o.seen && blocks(o.x, o.z, o.h, o.legs && o.heads === heads ? 0.75 : 0.6));
      p.waits = other ? (p.waits ?? 0) + delta : 0;
      // Noen ganger stopper den midt på veien også.
      if (p.clip === 'ga') {
        p.next ??= 4 + 10 * random();
        if ((p.next -= delta) < 0) { p.off = this.breather(p); p.next = p.off.left + 8 + 12 * random(); }
        if (p.off && !(p.pace > 0.12) && (p.off.left -= delta) < 0) p.off = null;
      }
      const want = you || p.off || (other && p.waits < 2.5) ? 0 : min(p.speed * p.hurry, sqrt(2 * 1.4 * max(0, left)) + 0.05);
      p.pace += clamp(want - p.pace, -5 * delta, 2.2 * delta);
      if (you) this.looks(p, atan2(head.x - p.x, head.z - p.z));
      p.far += p.pace * heads * delta;
      if (loop) p.far = ((p.far % whole) + whole) % whole;
      else if (left < 0.03) Object.assign(p, { far: clamp(p.far, 0, whole), pauses: 2.5 + 3 * random(), turned: false, idle: BREAKS[floor(random() * 4)] });
      this.along(p, delta);
      this.face(p, p.goes, delta, 1.25 * SPIN);
    }
    // Hendene holder følge med farten. Går den fort nok, løper den.
    if (p.clip === 'baere') p.rate = clamp(p.pace / (PACE.baere * p.size), 0.05, 1.8);
    else if (PACE[p.clip]) {
      const runs = p.pace > (p.doing === 'lope' ? 1.9 : 2.2);
      this.play(p, p.pace < 0.12 ? (still && p.pauses < 0.9 ? 'speide' : p.off?.clip ?? (still ? p.idle : 'sitte')) : runs ? 'lope' : 'ga');
      p.rate = PACE[p.doing] ? clamp(p.pace / (PACE[p.doing] * p.size), 0.35, 1.8) : 1;
    } else p.rate = p.clip === 'line' ? 1 : 0.45 + 0.55 * clamp(p.pace / p.speed, 0, 2);
  }

  // Lyset på apen, regnet ut på samme måte som for figurene, se update i figur.js.
  lit(p) {
    const { uLevels: { value: level }, uGain: { value: gain }, uAmbient: { value: ambient }, uDaylight } = look.shared;
    const outside = this.light.bane?.outdoorsAt?.(floor(p.x / CELL), floor(p.z / CELL));
    const day = (outside && uDaylight?.value) || DAY;
    SIX.forEach((n, i) => {
      const s = this.light.at(p.x, p.h + 1.2, p.z, ...n);
      const sum = (c, fire) => (s[c] * level.x * day.getComponent(c) + s[3 + c] * level.y + s[6 + c] * level.z + fire * s[9] * level.w) * gain;
      p.sun.set([sum(0, 1) + ambient.r, sum(1, 0.42) + ambient.g, sum(2, 0.1) + ambient.b], 3 * i);
    });
  }

  update(delta, head, forward) {
    this.time += delta;
    const { behind, data: { clips, frames, kinds } } = this;
    const seen = [];
    let relit = 0;
    for (const p of this.people) {
      if (p.legs) this.walk(p, delta, head);
      const [dx, dy, dz] = [p.x - head.x, p.h + 0.6 - head.y, p.z - head.z];
      p.gap = hypot(dx, dy, dz);
      // Det er hele retningen som teller. Ser du ned eller opp, synes også det som er langt til siden.
      const ahead = (dx * forward.x + dy * forward.y + dz * forward.z) / (p.gap || 1);
      const inside = p.gap < behind[0] || ahead > (p.gap < behind[2] ? behind[1] : behind[3]);
      const near = p.gap < this.reach + (p.seen ? 0.8 : 0);
      if (!inside || p.away) p.seen = near ? 1 : 0; // det ser du ikke, så den er klar når du snur deg
      else p.seen = clamp(p.seen + (near ? delta : -delta) / COMES, 0, 1);
      const shows = !p.away && inside && p.seen > 0;
      const now = clips[p.doing];
      p.t = (p.t + (delta * p.rate * now.many) / now.long) % now.many;
      p.mix = max(0, p.mix - delta / FADE);
      this.shift(p);
      const at = 4 * p.i * COLS;
      this.about[at + 7] = shows ? p.size : 0;
      if (!shows) { p.lit = false; continue; }
      if (p.greets && !p.busy) this.greet(p, head, delta);
      else if (!p.busy && !p.legs && !p.copies && !p.says) this.face(p, p.face, delta);
      this.glance(p, head, delta);
      if (this.time - p.light > RELIT && relit < 4 || p.light < 0) { p.light = this.time + p.i * 0.01; relit++; this.lit(p); }
      // Lyset på den endrer seg mykt.
      const k = p.lit ? min(1, delta * 2.5) : 1;
      p.lit = true;
      for (let i = 0; i < 6; i++) for (let c = 0; c < 3; c++) { const j = at + 12 + 4 * i + c; this.about[j] += (p.sun[3 * i + c] - this.about[j]) * k; }
      const { neck } = kinds[p.n];
      [p.seen, p.yaw, ...neck].forEach((v, i) => { this.about[at + 15 + 4 * i] = v; });
      this.about.set([p.x, p.h + p.lift, p.z, p.turn, clips[p.doing].from + p.set * frames, clips[p.doing].many, p.t, p.size], at);
      if (p.mix > 0) this.about.set([clips[p.before.clip].from + p.set * frames, clips[p.before.clip].many, p.before.t, p.mix * p.mix * (3 - 2 * p.mix)], at + 8);
      else this.about[at + 11] = 0;
      seen.push(p);
    }
    this.who.needsUpdate = true;
    // De som alt er tegnet med alle flatene, beholder plassen litt lenger, så to som står like langt unna, ikke bytter fram og tilbake.
    const rank = (p) => p.gap - (p.close ? 0.6 : 0);
    const close = new Set(seen.filter((p) => rank(p) < this.near).sort((a, b) => rank(a) - rank(b)).slice(0, this.most));
    for (const p of seen) p.close = close.has(p);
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
    const near = hypot(p.x - head.x, p.z - head.z) < p.greets + (p.met ? 0.7 : 0);
    p.met = near ? (p.met ?? 0) + delta : 0;
    const waves = near && p.met < (p.tricks ? 14 : 5);
    if (waves) this.watch(p, head, delta); else this.face(p, p.face, delta);
    if (waves && p.met < 0.35) return; // den ser deg først
    this.play(p, !waves ? this.usual(p, delta) : p.tricks ? p.tricks[floor(p.met / 2.4) % p.tricks.length] : ['vink', 'daske', 'rop', 'bryst'][p.i % 4]);
  }

  // Hodet: det følger den de ser på, og ellers kikker de på deg i ny og ne når du er nær. Og de små hoppene når de snur seg.
  glance(p, head, delta) {
    if ((p.glances -= delta) < 0) { p.glances = 1.4 + 2.6 * random(); p.peeks = random() < 0.6; }
    const off = wrap((this.time - (p.looked ?? -9) < 0.25 ? p.look : atan2(head.x - p.x, head.z - p.z)) - p.turn);
    const you = this.time - (p.looked ?? -9) < 0.25 || (p.peeks && p.gap < 6 && abs(off) < 1.7);
    const want = you && !STIFF.has(p.doing) ? clamp(off, -NECK, NECK) : 0;
    p.yaw += (want - p.yaw) * min(1, delta * 6);
    if (this.time - (p.spun ?? -9) > 0.1) p.spin = 0;
    const turns = !(p.pace > 0.2) && !p.fall && abs(p.spin) > 0.5;
    if (turns || p.hops % PI > 0.2) p.hops += delta * max(5, (abs(p.spin) * PI) / STEP); else p.hops = 0;
    p.lift = 0.05 * p.size * abs(sin(p.hops));
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of this.group.children) mesh.geometry.dispose();
    for (const o of [this.fur, this.goods, this.moves, this.who]) o.dispose();
  }
}
