// Lar være å tegne det som står bak vegger. Fra hodet går det stråler ut til alle kanter i rutene på kartet,
// og ting som bare står i ruter ingen stråle når, hoppes over. Svaret er romslig: naborutene teller alltid med for vegger og ting, og for figurer og skinn når det er åpent dit.
// Gjelder bare baner der veggene er tette og høyere enn deg. Tingene i baner som har en ferdig liste, tar bakvegg.js seg av.
// De store formene, som vegger og gulv, tegnes bare med de bitene du kan se og som ikke er bak ryggen din.
// Figurene får i tillegg en kule rundt seg som følger knoklene. Da hoppes de over når de står bak deg, på alle baner.
import * as THREE from 'three';
import { CELL, GRASS, HEIGHT, HOUSE, SAND, SIZE, cellIndex, edgeIndex } from './bane.js';
import { halo } from './flater.js';
import { LIGHT } from './svake.js';

const RAYS = 360;
const REACH = 0.35;        // så langt til siden for hodet begynner noen av strålene, for øynene står ikke midt i det, og du er i fart
const EVERY = 0.1;         // sekunder mellom hver gang alt sjekkes
const TOP = HEIGHT + 1.45; // rett over der veggene slutter når det ikke er noe tak
const WAYS = Array.from({ length: RAYS }, (_, i) => [Math.cos((i / RAYS) * 2 * Math.PI), Math.sin((i / RAYS) * 2 * Math.PI)]);
const FROM = [[0, 0], [REACH, 0], [-REACH, 0], [0, REACH], [0, -REACH]];
const box = new THREE.Box3();
const sum = new THREE.Vector3();
const one = new THREE.Vector3();
const back = new THREE.Matrix4();
const NEAR = [-1, 0, 1].flatMap((b) => [-1, 0, 1].map((a) => [a, b])); // ruta selv og de åtte rundt
const LOOSE = 0.25;        // luft rundt figurene, for pels og strek og det som svinger
const AWAY = new THREE.Sphere(new THREE.Vector3(0, -1e7, 0), 0); // en kule ingen kan se

const lengths = new WeakMap(); // hvor langt ut fra hver knokkel figuren går
function lengthsOf({ geometry, skeleton: { boneInverses }, bindMatrix }) {
  let known = lengths.get(geometry);
  if (!known) lengths.set(geometry, known = new Map());
  let far = known.get(boneInverses);
  if (far) return far;
  far = new Float32Array(boneInverses.length).fill(-1);
  const { position, skinIndex, skinWeight } = geometry.attributes;
  const used = geometry.index ? new Set(geometry.index.array) : Array.from({ length: position.count }, (_, i) => i);
  for (const i of used) {
    one.fromBufferAttribute(position, i).applyMatrix4(bindMatrix);
    for (let k = 0; k < 4; k++) {
      if (!(skinWeight.getComponent(i, k) > 0)) continue;
      const b = skinIndex.getComponent(i, k);
      far[b] = Math.max(far[b], sum.copy(one).applyMatrix4(boneInverses[b]).length());
    }
  }
  known.set(boneInverses, far);
  return far;
}

const wrapped = new WeakSet();
let now = null; // skjermingen som er i bruk

// Gir figuren kulen. Den regnes ut når bildet tegnes, for da er knoklene der de skal være.
function wrap(mesh, info) {
  const ball = new THREE.Sphere();
  let made = -1;
  let hidden = false;
  wrapped.add(mesh);
  Object.defineProperty(mesh, 'boundingSphere', {
    configurable: true,
    set() {},
    get() {
      if (made === info.render.frame) return hidden ? AWAY : ball;
      made = info.render.frame;
      const far = lengthsOf(mesh);
      box.makeEmpty();
      mesh.skeleton.bones.forEach(({ matrixWorld }, i) => {
        if (far[i] < 0) return;
        const r = far[i] * matrixWorld.getMaxScaleOnAxis() + LOOSE;
        one.setFromMatrixPosition(matrixWorld);
        box.expandByPoint(sum.copy(one).addScalar(r)).expandByPoint(sum.copy(one).addScalar(-r));
      });
      hidden = Boolean(now?.covers(box));
      if (hidden) return AWAY;
      box.getBoundingSphere(ball);
      ball.applyMatrix4(back.copy(mesh.matrixWorld).invert());
      return ball;
    },
  });
  mesh.frustumCulled = true;
}

const FAR = LIGHT ? [4, 8] : [6.5, 13];     // lenger unna enn dette, i meter, tegnes utgavene med færre flater der de finnes, se fit i ombord.js
const TINY = [0.6, 12];    // og er en ting mindre enn det første, synes den ikke lenger unna enn det andre der banen har hides. Skinnet rundt den synes fortsatt
const BACK = 0.8;          // så mange meter bak øynene må en bit av en stor form være før den tas bort
const WIDE = [Math.sin(1.31), Math.cos(1.31)]; // det du ser, og litt til: 75 grader ut til hver side og opp og ned. Brillene ser ikke 60
const TURN = Math.cos(0.2); // og snur du deg mer enn dette, sjekkes det på nytt med en gang
const MANY = 3000;         // så mange trekanter må en form ha for at det lønner seg å dele den

// Rutene en trekant er i, langs én av veiene. Står den på streken mellom to ruter, som en vegg, hører den til begge.
function cellsOf(a, b, c) {
  const [low, high] = [Math.min(a, b, c), Math.max(a, b, c)];
  const air = high - low < 0.03 ? 0.06 : -0.01;
  return [Math.floor(low - air), Math.floor(high + air)];
}

// Legger trekantene i en stor form i samme rekkefølge som rutene de står i. Da kan vi tegne bare bitene av den man kan se.
function sortByCell(o) {
  const { geometry } = o;
  const { position } = geometry.attributes;
  const old = geometry.index;
  const count = Math.floor((old?.count ?? position.count) / 3);
  const { fine = Infinity, far = Infinity, owner } = geometry.userData;
  if (count < MANY || geometry.groups.length || geometry.drawRange.start || geometry.drawRange.count !== fine || o.material.transparent) return null;
  const points = new Float32Array(position.count * 2); // i ruter
  for (let i = 0; i < position.count; i++) {
    one.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld);
    points[2 * i] = one.x / CELL;
    points[2 * i + 1] = one.z / CELL;
  }
  const at = (k) => (old ? old.array[k] : k);
  const bits = new Map();
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [2 * at(3 * t), 2 * at(3 * t + 1), 2 * at(3 * t + 2)];
    const [i0, i1] = cellsOf(points[a], points[b], points[c]);
    const [j0, j1] = cellsOf(points[a + 1], points[b + 1], points[c + 1]);
    const level = fine === Infinity ? 0 : 3 * t < fine ? 1 : 3 * t < far ? 2 : 3;
    const home = owner?.[t] ?? 0;
    const key = level * 1e10 + home * 1e6 + i0 * 1000 + j0;
    let bit = bits.get(key);
    if (!bit) bits.set(key, bit = { key, level, x: ((home % SIZE) + 0.5) * CELL, z: (Math.floor(home / SIZE) + 0.5) * CELL, i0, i1, j0, j1, list: [] });
    bit.i1 = Math.max(bit.i1, i1);
    bit.j1 = Math.max(bit.j1, j1);
    bit.list.push(t);
  }
  const sorted = [...bits.values()].sort((a, b) => a.key - b.key);
  const index = position.count > 65535 ? new Uint32Array(count * 3) : new Uint16Array(count * 3);
  let n = 0;
  for (const bit of sorted) {
    bit.from = n;
    for (const t of bit.list) for (let k = 0; k < 3; k++) index[n++] = at(3 * t + k);
    bit.to = n;
    bit.list = null;
  }
  geometry.setIndex(new THREE.BufferAttribute(index, 1).setUsage(THREE.DynamicDrawUsage));
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  box.copy(geometry.boundingBox).applyMatrix4(o.matrixWorld);
  return { list: sorted, home: index.slice(), fine: Math.min(fine, index.length), low: box.min.y, high: box.max.y, now: '', ahead: 0, all: 0 };
}

// Mange like ting i ett kall, som tankene med figurer i. Her er det plassene som sorteres, så de du kan se, ligger først.
class Crowd {
  constructor(place) {
    this.place = place;
    this.shapes = [];
    this.lists = new Map(); // hver liste slik den var fra start
    this.now = '';
  }

  add(geometry) {
    this.shapes.push(geometry);
    for (const a of Object.values(geometry.attributes)) if (a.isInstancedBufferAttribute) this.lists.set(a, a.array.slice());
    this.home ??= this.lists.get(this.place);
  }

  get heavy() { return this.shapes.reduce((sum, g) => sum + ((g.index ?? g.attributes.position).count / 3) * this.place.count, 0) > 2 * MANY; }

  show(wanted) {
    const kept = [];
    for (let i = 0; i < this.place.count; i++) if (wanted(this.home[4 * i], this.home[4 * i + 2])) kept.push(i);
    const now = kept.join();
    if (now === this.now) return;
    this.now = now;
    for (const [{ array, itemSize }, first] of this.lists) kept.forEach((from, to) => { for (let k = 0; k < itemSize; k++) array[to * itemSize + k] = first[from * itemSize + k]; });
    for (const a of this.lists.keys()) a.needsUpdate = true;
    for (const g of this.shapes) g.instanceCount = kept.length;
  }
}

// Skinnet rundt lamper og ting er likt overalt, så alt du kan se av det, tegnes i ett kall. Det som skifter styrke eller flytter seg, tegner seg selv.
class Shine {
  constructor(group) {
    this.group = group;
    this.mesh = null;
    this.now = '';
  }

  // Kan dette skinnet være med her?
  takes({ material, renderOrder, parent, geometry: { attributes: { place, size, tint } } }) {
    if (!material.alike || !material.depthTest || renderOrder || place.version || size.version || tint.version) return false;
    for (let p = parent; p; p = p.parent) if (!p.visible) return false;
    return true;
  }

  show(list) {
    const now = list.map((o) => o.id).join();
    if (now === this.now) return;
    this.now = now;
    const many = list.reduce((sum, o) => sum + o.geometry.instanceCount, 0);
    if (many > (this.mesh?.geometry.attributes.place.count ?? 0)) this.make(list[0], many + 32);
    if (!this.mesh) return;
    const { geometry } = this.mesh;
    for (const name of ['place', 'size', 'tint']) {
      const to = geometry.attributes[name];
      let n = 0;
      for (const o of list) { to.array.set(o.geometry.attributes[name].array, n); n += o.geometry.attributes[name].array.length; }
      to.needsUpdate = true;
    }
    geometry.instanceCount = many;
    this.mesh.visible = many > 0;
  }

  make({ geometry: { index, attributes: { position, uv } } }, room) {
    this.mesh?.geometry.dispose();
    this.mesh?.removeFromParent();
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.index = index.clone(); // egne utgaver, for den det kom fra, kan bli tatt bort
    geometry.setAttribute('position', position.clone());
    geometry.setAttribute('uv', uv.clone());
    for (const [name, size] of [['place', 4], ['size', 2], ['tint', 4]]) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(room * size), size).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(geometry, this.material ??= halo());
    this.mesh.name = 'skinn';
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
  }
}

export class Screening {
  constructor(bane, { group }, { scene, renderer, camera }) {
    Object.assign(this, { group, scene, renderer, camera });
    now = this;
    this.bane = bane;
    this.works = Boolean(bane.drawn) && !bane.sea && !bane.wallsAt && !bane.leaps && ![GRASS, HOUSE, SAND].some((style) => bane.floor.includes(style));
    this.on = false; // om wide gjelder akkurat nå
    this.seen = new Uint8Array(SIZE * SIZE);
    this.wide = new Uint8Array(SIZE * SIZE);
    this.open = new Uint8Array(SIZE * SIZE); // det samme, uten naborutene som ligger bak en vegg
    this.boxes = new WeakMap(); // rutene hver ting står i, og hvor den sto da de ble regnet ut
    this.wait = 0;
    this.hidden = new Set();
    this.last = new THREE.Vector3(Infinity, 0, 0); // der hodet var sist
    this.bits = new Map(); // de store formene, med rutene hver bit av dem står i
    this.rear = new Set(); // de av dem som bare har biter bak deg
    this.sides = Array.from({ length: 4 }, () => new THREE.Vector3()); // se aim
    this.way = new THREE.Vector3(); // dit du så da de sist ble sjekket
    this.whole = false; // om det bak deg også er med akkurat nå
    this.crowds = [];
    this.shine = bane.hides ? new Shine(group) : null;
    this.lit = new Set(); // skinnet som er med der akkurat nå
    if (!this.works) return;
    group.updateMatrixWorld(true);
    const crowds = new Map();
    group.traverse(({ geometry, matrixWorld }) => {
      const place = geometry?.isInstancedBufferGeometry && geometry.attributes.place;
      if (!place || place.itemSize !== 4 || place.count < 2 || geometry.instanceCount !== place.count || place.usage !== THREE.StaticDrawUsage || !matrixWorld.equals(back.identity())) return;
      if (!crowds.has(place)) crowds.set(place, new Crowd(place));
      crowds.get(place).add(geometry);
    });
    this.crowds = [...crowds.values()].filter((c) => c.heavy);
    if (bane.sight) return;
    const shared = new Set();
    const twice = new Set();
    group.traverse((o) => { if (o.isMesh) (shared.has(o.geometry) ? twice : shared).add(o.geometry); });
    group.traverse((o) => {
      if (!this.fits(o) || twice.has(o.geometry)) return;
      const bits = sortByCell(o);
      if (bits) this.bits.set(o, bits);
    });
  }

  // off er når du ser alt fra et annet sted, som i filmene.
  // things er det som hører til spillet på stedet, som forheng og ting å ta. Det er med der banen har hides, og der må også naborutene være åpne hit.
  update(delta, head, off, things = null) {
    const clear = !this.works || off || head.y > HEIGHT || !this.bane.floorAt(Math.floor(head.x / CELL), Math.floor(head.z / CELL));
    if (clear && this.on) this.showAll();
    if (this.whole) this.showBehind(false);
    if ((this.wait -= delta) > 0 && (clear || (this.on && this.last.distanceToSquared(head) < 0.3))) {
      if (!clear && this.bits.size && this.camera.getWorldDirection(one).dot(this.way) < TURN) this.turn();
      return;
    }
    this.wait = EVERY;
    this.scene.traverse((o) => { if (o.isSkinnedMesh && !wrapped.has(o) && o.bindMode === 'attached') wrap(o, this.renderer.info); });
    if (clear) return;
    this.on = true;
    this.last.copy(head);
    this.look(head);
    this.aim();
    for (const c of this.crowds) c.show((x, z) => this.sees({ i0: Math.floor(x / CELL), i1: Math.floor(x / CELL), j0: Math.floor(z / CELL), j1: Math.floor(z / CELL) }));
    if (this.bane.sight) return;
    this.group.updateMatrixWorld(); // det som nettopp er satt ut eller flyttet, skal regnes der det står nå
    this.lit = new Set(); // things kan henge i group, og da spørres det to ganger
    this.group.traverse((o) => this.check(o));
    if (this.bane.hides) things?.traverse((o) => this.check(o));
    this.shine?.show([...this.lit]);
  }

  // Du har snudd deg, men står på samme sted.
  turn() {
    this.aim();
    for (const o of this.bits.keys()) if (!this.hidden.has(o) || this.rear.has(o)) this.check(o);
  }

  // Tar med det bak deg så lenge noe ser den veien, som bildet metallet speiler, eller når spillet står stille og ingen sjekker.
  showBehind(on) {
    if (!this.on || this.whole === on) return;
    this.whole = on;
    for (const [o, b] of this.bits) {
      if (this.hidden.has(o) && !this.rear.has(o)) continue;
      if (o.userData.runs) o.userData.runs = on ? b.both : b.near; else o.geometry.setDrawRange(0, on ? b.all : b.ahead);
    }
    for (const o of this.rear) o.layers.mask = on ? 1 : 0;
  }

  wall(vertical, x, y) { return x < 0 || y < 0 || x > SIZE || y > SIZE ? 0 : this.bane.drawn[vertical ? 1 : 0][edgeIndex(x, y)]; }

  // Rutene du kan se, og de ved siden av.
  look({ x, z }) {
    const { bane, seen, wide, open } = this;
    seen.fill(0);
    open.fill(0);
    for (const [dx, dz] of FROM) {
      const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      const [sx, sz] = [Math.floor((x + dx) / CELL), Math.floor((z + dz) / CELL)];
      if (!bane.floorAt(sx, sz) || (sx !== cx && this.wall(true, Math.max(sx, cx), cz)) || (sz !== cz && this.wall(false, cx, Math.max(sz, cz)))) continue;
      for (const way of WAYS) this.cast((x + dx) / CELL, (z + dz) / CELL, ...way);
    }
    wide.fill(0);
    for (let j = 0; j < SIZE; j++) for (let i = 0; i < SIZE; i++) {
      if (!seen[cellIndex(i, j)]) continue;
      for (const [a, b] of NEAR) {
        if (i + a < 0 || j + b < 0 || i + a >= SIZE || j + b >= SIZE) continue;
        const c = cellIndex(i + a, j + b);
        wide[c] = 1;
        if (this.leads(i, j, a, b)) open[c] = 1;
      }
    }
  }

  // Kommer man fra ruta til naboen uten å gå gjennom en vegg? Gjør man ikke det, kan ingen se inn dit herfra. På skrå er det nok at én av veiene er åpen.
  leads(i, j, a, b) {
    const side = (y) => !a || !this.wall(true, i + Math.max(a, 0), y);
    const ahead = (x) => !b || !this.wall(false, x, j + Math.max(b, 0));
    if (!a || !b) return side(j) && ahead(i);
    const { bane } = this;
    return (Boolean(bane.floorAt(i + a, j)) && side(j) && ahead(i + a)) || (Boolean(bane.floorAt(i, j + b)) && ahead(i) && side(j + b));
  }

  // Går fra rute til rute til strålen treffer en vegg.
  cast(x, z, dx, dz) {
    const { bane, seen } = this;
    let [i, j] = [Math.floor(x), Math.floor(z)];
    const [si, sj] = [Math.sign(dx), Math.sign(dz)];
    let ti = dx ? ((si > 0 ? i + 1 : i) - x) / dx : Infinity;
    let tj = dz ? ((sj > 0 ? j + 1 : j) - z) / dz : Infinity;
    while (bane.floorAt(i, j)) {
      seen[cellIndex(i, j)] = 1;
      if (ti < tj) {
        if (this.wall(true, si > 0 ? i + 1 : i, j)) return;
        i += si;
        ti += Math.abs(1 / dx);
      } else {
        if (this.wall(false, i, sj > 0 ? j + 1 : j)) return;
        j += sj;
        tj += Math.abs(1 / dz);
      }
    }
  }

  // userData.tall er det som er så høyt at det synes over veggene, som hvelvet i duelltak.js
  fits(o) { return o.isMesh && !o.userData.tall && !o.isSkinnedMesh && !o.isInstancedMesh && !o.geometry.isInstancedBufferGeometry && o.frustumCulled && o.material.depthTest !== false; }

  check(o) {
    if (o === this.shine?.mesh) return;
    const lit = !this.fits(o) && this.glows(o);
    if (!lit && !this.fits(o)) return;
    const mine = this.hidden.has(o);
    if (!o.layers.mask && !mine) return; // noen andre har skjult den
    let hide = lit ? !this.shines(o) : !this.reaches(o);
    if (lit && !hide && this.shine?.takes(o)) { hide = true; this.lit.add(o); }
    this.rear.delete(o);
    if (!hide && this.bits.has(o) && !this.trim(o)) { hide = true; this.rear.add(o); }
    if (hide === mine) return;
    o.layers.mask = hide ? 0 : 1;
    if (hide) this.hidden.add(o); else this.hidden.delete(o);
  }

  // Skinn, røyk og flammer: flater som vender seg mot deg, og som bare vet hvor de står og hvor store de er.
  glows({ isMesh, geometry, matrixWorld }) {
    const { place, size } = (isMesh && geometry.isInstancedBufferGeometry && geometry.attributes) || {};
    return Boolean(place && size) && place.itemSize === 4 && size.itemSize === 2 && place.count === geometry.instanceCount && matrixWorld.equals(back.identity());
  }

  shines({ geometry: { attributes: { place, size } } }) {
    for (let k = 0; k < place.count; k++) {
      const [x, y, z] = [place.getX(k), place.getY(k), place.getZ(k)];
      const r = Math.max(size.getX(k), size.getY(k)) / 2 + LOOSE;
      if (y + size.getY(k) / 2 > TOP) return true;
      const at = { i0: Math.floor((x - r) / CELL), i1: Math.floor((x + r) / CELL), j0: Math.floor((z - r) / CELL), j1: Math.floor((z + r) / CELL) };
      if (this.sees(at, this.open)) return true;
    }
    return false;
  }

  reaches(o) {
    const e = o.matrixWorld.elements;
    let at = this.boxes.get(o);
    if (!at || at.x !== e[12] || at.y !== e[13] || at.z !== e[14] || at.a !== e[0] || at.b !== e[5] || at.c !== e[8] || at.geometry !== o.geometry) {
      const { geometry } = o;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      box.copy(geometry.boundingBox).applyMatrix4(o.matrixWorld);
      const low = (v) => Math.floor((v + 0.05) / CELL);
      const high = (v) => Math.floor((v - 0.05) / CELL);
      at = { x: e[12], y: e[13], z: e[14], a: e[0], b: e[5], c: e[8], tall: box.isEmpty() || !(box.max.y < TOP), geometry, i0: low(box.min.x), i1: Math.max(low(box.min.x), high(box.max.x)), j0: low(box.min.z), j1: Math.max(low(box.min.z), high(box.max.z)) };
      at.tiny = !box.isEmpty() && box.getSize(sum).length() < TINY[0];
      at.tall ||= at.i0 < 0 || at.j0 < 0 || at.i1 >= SIZE || at.j1 >= SIZE;
      this.boxes.set(o, at);
    }
    if (at.tall) return true;
    if (at.tiny && this.bane.hides && Math.hypot(at.x - this.last.x, at.z - this.last.z) > TINY[1]) return false;
    return this.sees(at, this.bane.hides ? this.open : this.wide); // det som står utenfor rommene, for eksempel bak et vindu, vises alltid
  }

  // Legger bitene du kan se, først i formen, og dem bak deg etter dem. Svarer med om noe av den er foran deg.
  trim(o) {
    const b = this.bits.get(o);
    if (o.userData.runs && !o.userData.within) { o.userData.runs = null; b.now = ''; } // den tegner seg selv igjen
    const [front, behind] = [[], []];
    for (const bit of b.list) if (this.suits(bit) && this.sees(bit, this.open)) (this.ahead(bit, b) ? front : behind).push(bit);
    const none = !front.length && !behind.length;
    const now = none ? 'alt' : `${front.map((bit) => bit.from)}|${behind.map((bit) => bit.from)}`;
    if (now !== b.now) {
      b.now = now;
      if (o.userData.within) { this.runs(o, b, none ? b.list.filter((bit) => bit.level < 2) : front, none ? [] : behind); return b.ahead > 0; }
      const { index } = o.geometry;
      let n = 0;
      const put = (from, to) => { index.array.set(b.home.subarray(from, to), n); n += to - from; };
      if (none) put(0, b.fine);
      for (const bit of front) put(bit.from, bit.to);
      b.ahead = n;
      for (const bit of behind) put(bit.from, bit.to);
      b.all = n;
      index.clearUpdateRanges();
      index.addUpdateRange(0, n);
      index.needsUpdate = true;
      o.geometry.setDrawRange(0, b.ahead);
    }
    return b.ahead > 0;
  }

  // Tegnes formen av sammekall.js, må den stå som den er. Da sies det i stedet hvilke strekk av den som skal med.
  runs(o, b, front, behind) {
    const joined = (list) => {
      const out = [];
      for (const { from, to } of list) { const last = out.at(-1); if (last && last[1] === from) last[1] = to; else out.push([from, to]); }
      return out;
    };
    const every = [...front, ...behind].sort((p, q) => p.from - q.from);
    Object.assign(b, { ahead: front.length, all: every.length, near: joined(front), both: joined(every) });
    o.userData.runs = b.near;
  }

  // Er dette utgaven som passer til hvor langt unna den er?
  suits({ level, x, z }) {
    const away = level && Math.hypot(x - this.last.x, z - this.last.z);
    return !level || level === (away > FAR[1] ? 3 : away > FAR[0] ? 2 : 1);
  }

  // Er noe av biten der øynene ser? Det er god plass til å snu seg før det sjekkes på nytt.
  ahead({ i0, i1, j0, j1 }, { low, high }) {
    const { last } = this;
    const most = (w, a, c) => Math.max(w * a, w * c);
    return this.sides.every((n) => most(n.x, i0 * CELL - last.x, (i1 + 1) * CELL - last.x) + most(n.y, low - last.y, high - last.y) + most(n.z, j0 * CELL - last.z, (j1 + 1) * CELL - last.z) > -BACK);
  }

  // Retningen du ser i, og de fire kantene rundt.
  aim() {
    const { way, sides, camera } = this;
    camera.getWorldDirection(way);
    [[0, 1], [0, -1], [1, 1], [1, -1]].forEach(([axis, sign], k) => sides[k].setFromMatrixColumn(camera.matrixWorld, axis).normalize().multiplyScalar(sign * WIDE[1]).addScaledVector(way, WIDE[0]));
  }

  sees({ i0, i1, j0, j1 }, cells = this.wide) {
    let floor = false;
    for (let j = Math.max(0, j0); j <= Math.min(SIZE - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(SIZE - 1, i1); i++) {
      if (!this.bane.floorAt(i, j)) continue;
      floor = true;
      if (cells[cellIndex(i, j)]) return true;
    }
    return !floor;
  }

  // Står alt i boksen bak vegger?
  covers({ min, max }) {
    if (!this.on || max.y > TOP) return false;
    return !this.sees({ i0: Math.floor(min.x / CELL), i1: Math.floor(max.x / CELL), j0: Math.floor(min.z / CELL), j1: Math.floor(max.z / CELL) }, this.open);
  }

  showAll() {
    this.on = false;
    for (const o of this.hidden) o.layers.mask = 1;
    this.whole = false;
    this.rear.clear();
    for (const [{ geometry, userData }, b] of this.bits) {
      if (userData.runs) userData.runs = null;
      else if (b.now && b.now !== 'alt') { geometry.index.array.set(b.home); geometry.index.clearUpdateRanges(); geometry.index.needsUpdate = true; }
      b.now = '';
      geometry.setDrawRange(0, geometry.userData.fine ?? Infinity);
    }
    for (const c of this.crowds) c.show(() => true);
    this.shine?.show([]);
    this.hidden.clear();
  }
}
