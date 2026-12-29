// I lobbyen tegnes bare det som kan være i bildet. Mye der er støpt sammen til store stykker, og tre av fire er bak deg eller bak en vegg.
// three.js ser bare én kule rundt hvert stykke, og den er ofte like stor som hele labyrinten. Her sjekkes rutene hvert stykke faktisk står i.
// Veggene mellom stua, hallen og garderoben teller også: står du i den ene, ser du den andre bare gjennom åpningene.
// Speilet ser en annen vei enn du gjør, så det spør for seg selv, se speil.js.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL, SIZE } from './bane.js';
import { BACKDOOR, DECK, HALL, LOUNGE, OPENING, WARDROBE, onDeck } from './plantegning.js';

const EXTRA = 0.08;       // så mye bredere enn synsfeltet regnes det med, i radianer
const TALL = [-1, 7];     // fra under gulvet til over taket
const FEW = 64;           // så mange løse skjær og skygger sjekkes ett for ett, for de flytter seg. Er det flere, hører de til labyrinten og står stille
const HEAVY = 80000;      // trekanter. Er det flere, tar det for lang tid å finne rutene
const APE = 1.3;          // så stor er en ape med armene ut, i meter
const OFTEN = 30;         // bilder mellom hver gang det sjekkes om noe nytt er satt inn i rommene
const DRIFT = 2;          // så langt fra stedet sitt kommer dråper og støv, i meter
const BUDGET = 2;         // millisekunder per bilde til å gjøre klar lista når du kommer inn i lobbyen. Imens tegnes alt
const BITE = 1500;        // så mange punkter eller trekanter regnes det på før klokka sjekkes
const GAP = 0.25;         // så mye bredere enn de er, regnes åpningene, for øynene står litt fra hverandre
// Veggene mellom rommene: hvor de står, fra hvor til hvor, og åpningene i dem.
// Døra til soldekket er en åpning bare når den ikke er lukket, se dekkdor.js.
export const DECK_DOOR = [];
const ROOMS = /^(vegg|gulv|feil)/; // gangene, se gulerom.js
const MARKS = /^(flekker|henger)/; // flekkene og ledningene på veggene der
const HUGE = 20; // meter. Det som er større enn dette, hører til gangene
const WALLS = [
  { along: 'z', at: OPENING.x, span: HALL.z, open: [OPENING.z, BACKDOOR.z] },
  { along: 'x', at: WARDROBE.door.z, span: WARDROBE.x, open: [WARDROBE.door.x] },
  { along: 'x', at: HALL.z[1], span: [LOUNGE.x[0] - 30, HALL.x[1] + 30], open: DECK_DOOR },
];

const frustum = new THREE.Frustum();
const [wide, turned] = [new THREE.Matrix4(), new THREE.Matrix4()];
const box = new THREE.Box3();
const ball = new THREE.Sphere();
const [a, b, c] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];

const cellAt = (x, z) => Math.floor(z / CELL) * SIZE + Math.floor(x / CELL);
// Hver rute med den delen av den som er brukt: x, z og høyde, minst og størst.
const cover = (out, x0, x1, z0, z1, y0 = -Infinity, y1 = Infinity) => {
  for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) {
    if (i < 0 || j < 0 || i >= SIZE || j >= SIZE) continue;
    const n = j * SIZE + i;
    if (!out.has(n)) out.set(n, [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity]);
    const e = out.get(n);
    e[0] = Math.min(e[0], Math.max(x0, i * CELL));
    e[1] = Math.max(e[1], Math.min(x1, (i + 1) * CELL));
    e[2] = Math.min(e[2], Math.max(z0, j * CELL));
    e[3] = Math.max(e[3], Math.min(z1, (j + 1) * CELL));
    e[4] = Math.min(e[4], y0);
    e[5] = Math.max(e[5], y1);
  }
};

// Rutene trekantene står i, også de som bare går tvers over. Tar en pause innimellom, se BUDGET.
function* solid({ geometry: { index, attributes: { position } }, matrixWorld }) {
  const n = (index ?? position).count;
  if (n / 3 > HEAVY) return null;
  const { elements: m } = matrixWorld;
  const at = new Float64Array(3 * position.count);
  for (let i = 0; i < position.count; i++) {
    if (i % BITE === BITE - 1) yield;
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
    for (let k = 0; k < 3; k++) at[3 * i + k] = m[k] * x + m[k + 4] * y + m[k + 8] * z + m[k + 12];
  }
  const out = new Map();
  for (let i = 0; i + 2 < n; i += 3) {
    if (i % (3 * BITE) === 3 * BITE - 3) yield;
    const [p, q, r] = index ? [3 * index.getX(i), 3 * index.getX(i + 1), 3 * index.getX(i + 2)] : [3 * i, 3 * i + 3, 3 * i + 6];
    cover(out, Math.min(at[p], at[q], at[r]), Math.max(at[p], at[q], at[r]), Math.min(at[p + 2], at[q + 2], at[r + 2]), Math.max(at[p + 2], at[q + 2], at[r + 2]), Math.min(at[p + 1], at[q + 1], at[r + 1]), Math.max(at[p + 1], at[q + 1], at[r + 1]));
  }
  return out;
}
// Rutene til flere ting til sammen. Svarer null når en av dem er for tung til å regnes på.
const together = (maps) => {
  const out = new Map();
  for (const one of maps) {
    if (!one) return null;
    for (const [n, [x0, x1, z0, z1, y0, y1]] of one) {
      const e = out.get(n);
      out.set(n, e ? [Math.min(e[0], x0), Math.max(e[1], x1), Math.min(e[2], z0), Math.max(e[3], z1), Math.min(e[4], y0), Math.max(e[5], y1)] : [x0, x1, z0, z1, y0, y1]);
    }
  }
  return out;
};

const longest = (at, i) => (at ? Math.max(Math.abs(at.getX(i)), at.itemSize > 1 ? Math.abs(at.getY(i)) : 0, at.itemSize > 2 ? Math.abs(at.getZ(i)) : 0) : 0);
// Skyggene på gulvet har stedene sine målt i verden, og ikke i det de henger i.
const NOWHERE = new THREE.Matrix4();
const frame = ({ material: { vertexShader }, matrixWorld }) => (vertexShader && !/model(View)?Matrix/.test(vertexShader) ? NOWHERE : matrixWorld);
// Hvor langt ut fra midten et skjær, en skygge eller en flekk når.
const reach = ({ size, shape, across, over }, i) => (size || shape || across ? 0.6 : APE) + 1.5 * Math.max(longest(size, i), longest(shape, i), longest(across, i) + longest(over, i));

// Skilt og skjermer har ikke noe på baksiden. Svarer med retningen de vender, eller null når det ikke er en flat ting med bare én side.
function facing({ geometry: { index, attributes: { position } }, material }) {
  const n = (index ?? position).count;
  if (Array.isArray(material) || material.side !== THREE.FrontSide || n > 200 || (material.isShaderMaterial && !/modelViewMatrix\s*\*\s*vec4\(position/.test(material.vertexShader))) return null;
  const out = new THREE.Vector3();
  for (let i = 0; i + 2 < n; i += 3) {
    [a, b, c].forEach((p, k) => p.fromBufferAttribute(position, index ? index.getX(i + k) : i + k));
    c.sub(b).cross(a.sub(b));
    if (c.lengthSq() < 1e-14) continue;
    c.normalize();
    if (!out.lengthSq()) out.copy(c); else if (c.dot(out) < 0.999) return null;
  }
  return out.lengthSq() ? out : null;
}

// Gulvet, taket og veggene er delt i stykker på 16 meter, så gangene slipper å tegne alt. I lobbyen ser man flere av dem samtidig, og da er ett støpt stykke lettere.
// Svarer med de støpte stykkene, hva hvert av dem står for, og rutene det står i.
function* melt(all, sight) {
  const same = new Map();
  const cells = new Map();
  for (const o of all) {
    const { geometry: g, material: m, matrix: { elements: e } } = o;
    if (!(g.attributes.lightS || o.userData.still) || !o.visible || !o.frustumCulled || o.isInstancedMesh || o.isSkinnedMesh || g.isInstancedBufferGeometry || g.groups.length || o.children.length || m.transparent) continue;
    if (e[0] !== 1 || e[5] !== 1 || e[10] !== 1) continue; // bare flyttet, ikke snudd
    cells.set(o, yield* solid(o));
    if (g.attributes.lightS && ![...cells.get(o)?.keys() ?? []].some((n) => sight.lobby(n))) continue;
    const key = [o.parent.uuid, m.uuid, o.renderOrder, !!g.index, ...Object.keys(g.attributes).sort()].join();
    if (!same.has(key)) same.set(key, []);
    same.get(key).push(o);
  }
  const out = [];
  for (const every of same.values()) {
    if (every.length < 2) continue;
    yield;
    const list = every.filter((o) => o.parent); // noe kan være tatt bort imens
    if (list.length < 2) continue;
    const parts = list.map((o) => o.geometry.clone().translate(o.position.x, o.position.y, o.position.z));
    const whole = new THREE.Mesh(mergeGeometries(parts), list[0].material);
    whole.name = 'støpt';
    whole.renderOrder = list[0].renderOrder;
    whole.visible = false;
    list[0].parent.add(whole);
    whole.updateMatrixWorld(true);
    out.push({ whole, list, cells: together(list.map((o) => cells.get(o))) });
  }
  return out;
}

// Er streken rundt kroppen slått av? Det gjør lobby.js og butikk.js når du er langt unna.
const lines = (root, far) => far > 2.6 && !root.getObjectByName('Hodet Kropp Bein strek')?.visible && !root.getObjectByName('Hodet Kropp Stubber strek')?.visible;

export class InView {
  constructor(sight, fixed, others) {
    Object.assign(this, { sight, here: -1, big: [], loose: [], small: [], melted: [], parts: new Set(), ready: false, fronts: new WeakMap(), turn: 0, eye: new THREE.Vector3(), mine: new THREE.Matrix4(), seen: new Map(), rounds: new Map(), tested: new Map() });
    this.work = this.build(fixed, others);
  }

  // Gjør klar litt til. Svarer med om alt er klart.
  prepare() {
    const until = performance.now() + BUDGET;
    while (!this.ready && performance.now() < until) if (this.work.next().done) { this.ready = true; this.work = null; }
    return this.ready;
  }

  * build(fixed, others) {
    const melted = yield* melt(others, this.sight);
    this.parts = new Set(melted.flatMap(({ list }) => list));
    for (const { whole, cells } of melted) this.keep(whole, cells);
    for (const { o, cells } of fixed) if (!this.parts.has(o) && !o.geometry.attributes.place && o.geometry.attributes.position && cells.length > 3 && !o.isSkinnedMesh) this.keep(o, yield* solid(o));
    for (const o of others) {
      yield;
      const at = o.geometry.attributes;
      if (at.from && at.to && !at.place && o.geometry.instanceCount > 1 && o.name === 'henger') { // kabler, fra et sted til et annet
        const out = new Map();
        for (let i = 0; i < o.geometry.instanceCount; i++) {
          a.fromBufferAttribute(at.from, i).applyMatrix4(frame(o));
          b.fromBufferAttribute(at.to, i).applyMatrix4(frame(o));
          cover(out, Math.min(a.x, b.x), Math.max(a.x, b.x), Math.min(a.z, b.z), Math.max(a.z, b.z));
        }
        this.keep(o, out);
        continue;
      }
      if (!at.place?.isInstancedBufferAttribute || o.isInstancedMesh || !Number.isFinite(o.geometry.instanceCount)) continue;
      if (o.geometry.instanceCount <= FEW) { this.loose.push(o); continue; }
      const out = new Map();
      for (let i = 0; i < o.geometry.instanceCount; i++) {
        a.fromBufferAttribute(at.place, i).applyMatrix4(frame(o));
        const r = reach(at, i) + (o.material.vertexShader?.includes('uTime') ? DRIFT : 0);
        cover(out, a.x - r, a.x + r, a.z - r, a.z + r);
      }
      this.keep(o, out);
    }
    this.melted = melted;
  }

  // Rutene og det som er brukt av hver, seks tall på rad. Det er tusenvis av dem, så de ligger tett.
  keep(o, cells) { if (cells?.size) this.big.push({ o, cells: Int16Array.from(cells.keys()), boxes: Float32Array.from([...cells.values()].flat()) }); }

  // En rute uten gulv er en vegg, og den ser man fra rutene rundt.
  around(n) {
    let list = this.rounds.get(n);
    if (!list) this.rounds.set(n, list = Int16Array.from(this.beside(n)));
    return list;
  }

  beside(n) {
    const { inside } = this.sight;
    if (inside(n)) return [n];
    const [x, y] = [n % SIZE, Math.floor(n / SIZE)];
    const out = [];
    for (let j = Math.max(0, y - 1); j <= Math.min(SIZE - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(SIZE - 1, x + 1); i++) if (inside(j * SIZE + i)) out.push(j * SIZE + i);
    return out;
  }

  // Rutene som kan ses fra her, uansett hvilken vei du ser.
  from(here) {
    let list = this.seen.get(here);
    if (!list) {
      const known = new Map();
      // Inne i lobbyen er det veggene i WALLS som gjelder.
      const can = (n) => { if (!known.has(n)) known.set(n, (this.sight.lobby(here) && this.sight.lobby(n)) || this.sight.sees(here, n)); return known.get(n); };
      list = { can, near: this.big.map(({ cells }) => Int16Array.from(cells.keys()).filter((i) => this.around(cells[i]).some(can))) };
      this.seen.set(here, list);
    }
    return list;
  }

  // Hodet ditt. Synsfeltet er begge øynene til sammen.
  head(game) {
    if (!this.prepare()) return;
    if (game.inVR) game.renderer.xr.updateCamera(game.camera); // der hodet er i dette bildet, ikke i det forrige
    else game.camera.updateWorldMatrix(true, false);
    const views = game.inVR ? game.renderer.xr.getCamera().cameras : [game.camera]; // hvert øye ser lengst ut mot sin side
    const edge = (sign, at, by) => 0.05 * Math.tan(Math.min(1.45, Math.max(...views.map(({ projectionMatrix: { elements: e } }) => Math.atan((1 + sign * e[at]) / e[by]))) + EXTRA));
    wide.makePerspective(-edge(-1, 8, 0), edge(1, 8, 0), edge(1, 9, 5), -edge(-1, 9, 5), 0.05, 200);
    turned.makeTranslation(0, 0, 0.2).premultiply(game.camera.matrixWorld); // litt bak øynene, så begge er med
    this.look(wide.multiply(turned.invert()), a.setFromMatrixPosition(game.camera.matrixWorld).clone(), game);
  }

  // Det som ellers står i rommene. Leker og hatter kommer til og flyttes, så lista lages på nytt av og til.
  things({ quest, world }) {
    const known = new Set([...this.big.map(({ o }) => o), ...this.loose, ...this.parts]);
    this.small = [];
    for (const root of new Set([world.group, quest.group, quest.lobby?.group])) {
      root?.traverse((o) => { if (o.isMesh && o.frustumCulled && !o.isSkinnedMesh && !o.isInstancedMesh && !o.geometry.attributes.place && !known.has(o)) { known.add(o); this.small.push(o); } });
    }
  }

  // Står det en vegg mellom øynene og hele esken fra x0 til x1 og z0 til z1? Målt i lobbyen.
  walled(x0, x1, z0, z1) {
    for (const { along, at, span, open } of WALLS) {
      const [mine, side, near, far, from, to] = along === 'z' ? [this.eye.x - at, this.eye.z, x0 - at, x1 - at, z0, z1] : [this.eye.z - at, this.eye.x, z0 - at, z1 - at, x0, x1];
      if (Math.abs(mine) < 0.1 || (mine < 0 ? near <= 0 : far >= 0)) continue; // samme side, eller midt i veggen
      let [low, high] = [Infinity, -Infinity];
      for (const deep of [near, far]) for (const s of [from, to]) {
        const hit = side + (s - side) * (mine / (mine - deep));
        low = Math.min(low, hit);
        high = Math.max(high, hit);
      }
      if (low >= span[0] && high <= span[1] && !open.some(([a0, a1]) => high > a0 - GAP && low < a1 + GAP)) return true;
    }
    return false;
  }

  // Ser du baksiden av noe som bare har en forside?
  behind(o, eye) {
    let front = this.fronts.get(o.geometry);
    if (front === undefined) this.fronts.set(o.geometry, front = facing(o));
    if (!front || o.matrixWorld.determinant() < 0) return false;
    a.fromBufferAttribute(o.geometry.attributes.position, 0).applyMatrix4(o.matrixWorld);
    return b.copy(front).transformDirection(o.matrixWorld).dot(c.copy(eye).sub(a)) < -0.08; // begge øynene
  }

  // Kan en av rutene en liten ting står i, ses herfra?
  near({ center: { x, z }, radius: r }, can) {
    if (r > 4) return true;
    for (const i of [x - r, x + r]) for (const j of [z - r, z + r]) if (this.around(cellAt(i, j)).some(can)) return true;
    return r > CELL / 2 && this.around(cellAt(x, z)).some(can);
  }

  // inside er det som står inne i veggen, men bare er åpent mot stua.
  hidden({ center, radius: r }, inside = false) {
    a.copy(center).applyMatrix4(this.mine);
    return this.walled(a.x - r, inside ? OPENING.x - 0.01 : a.x + r, a.z - r, a.z + r);
  }

  // matrix er utsnittet, og at er der det ses fra.
  look(matrix, at, game, eye = at) {
    if (!this.ready) return;
    frustum.setFromProjectionMatrix(matrix);
    this.tested.clear();
    const { can, near } = this.from(cellAt(at.x, at.z));
    const spot = eye === at ? { x: at.x, z: at.z } : null; // speilet ser fra flere steder på en gang, så for det gjelder hele ruta
    this.clear = (n) => !spot || this.around(n).some((m) => can(m) && this.sight.clear(spot.x, spot.z, m));
    this.mine.copy(game.quest.lobby.group.matrixWorld).invert();
    this.eye.copy(eye).applyMatrix4(this.mine);
    if (this.turn++ % OFTEN === 0) this.things(game);
    for (const { whole, list } of this.melted) {
      whole.visible = true;
      for (const o of list) this.show(o, false);
    }
    // Gjennom glasset på soldekket skal du se verdensrommet, og ikke baksiden av gangene. Da gjelder bare det som står i selve lobbyen.
    const deck = onDeck(at.x, at.z);
    const space = deck || (DECK_DOOR.length && at.x > DECK.x[0] - 8);
    this.big.forEach(({ o, cells, boxes }, i) => this.show(o, near[i].some((k) => (!space || (this.sight.lobby(cells[k]) && !ROOMS.test(o.name) && !(deck && MARKS.test(o.name)))) && this.holds(cells[k]) && this.fits(boxes, 6 * k))));
    for (const o of this.loose) this.show(o, !(deck && MARKS.test(o.name)) && this.any(o, can));
    for (const o of this.small) {
      if (!o.geometry.attributes.position) continue; // formen er ikke kommet ennå, eller den lages i skyggeleggeren
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      ball.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      const { min, max } = o.geometry.boundingBox;
      if (space && ball.radius > HUGE) { this.show(o, false); continue; }
      this.show(o, (/uTime|uRise/.test(o.material.vertexShader ?? '') ? !this.hidden(ball) : this.fits(this.span(min, max, o.matrixWorld))) && !this.behind(o, eye) && this.near(ball, can));
    }
    for (const [root, r, inside] of this.folk(game)) {
      root.getWorldPosition(ball.center).y += 0.5 * r;
      ball.radius = r;
      const on = frustum.intersectsSphere(ball) && !this.hidden(ball, inside) && this.near(ball, can);
      const bare = lines(root, ball.center.distanceTo(eye)); // streken rundt kroppen er av på avstand, og da skal den rundt hatten også være det
      root.traverse((o) => { if (o.isMesh) this.show(o, on && !(bare && o.material.side === THREE.BackSide && /pynt$/i.test(o.name))); });
    }
    const { throng } = game.quest.lobby.folk ?? {};
    if (throng) this.crowd(throng, can);
    const { slings } = game; // kjettingene i gangene tegnes ellers alltid
    if (slings?.near) this.show(slings.near, slings.list.some((s) => {
      ball.center.copy(s.top).add(s.end).multiplyScalar(0.5);
      ball.radius = 0.5 * s.top.distanceTo(s.end) + 0.8;
      return frustum.intersectsSphere(ball) && !this.hidden(ball) && this.near(ball, can);
    }));
  }

  span(min, max, matrix) {
    box.min.copy(min);
    box.max.copy(max);
    box.applyMatrix4(matrix);
    return [box.min.x, box.max.x, box.min.z, box.max.z, box.min.y, box.max.y];
  }

  // Selve tingen, og ikke hele ruta den står i.
  fits(e, i = 0) {
    box.min.set(e[i] - 0.02, Math.max(e[i + 4], TALL[0]) - 0.02, e[i + 2] - 0.02);
    box.max.set(e[i + 1] + 0.02, Math.min(e[i + 5], TALL[1]) + 0.02, e[i + 3] + 0.02);
    if (!frustum.intersectsBox(box)) return false;
    box.applyMatrix4(this.mine);
    return !this.walled(box.min.x, box.max.x, box.min.z, box.max.z);
  }

  holds(n) {
    let on = this.tested.get(n);
    if (on === undefined) {
      const [x, z] = [(n % SIZE) * CELL, Math.floor(n / SIZE) * CELL];
      box.min.set(x, TALL[0], z);
      box.max.set(x + CELL, TALL[1], z + CELL);
      if ((on = frustum.intersectsBox(box))) {
        box.applyMatrix4(this.mine);
        on = !this.walled(box.min.x, box.max.x, box.min.z, box.max.z) && this.clear(n);
      }
      this.tested.set(n, on);
    }
    return on;
  }

  any(o, can) {
    const { attributes: at, instanceCount } = o.geometry;
    const place = frame(o);
    for (let i = 0; i < Math.min(instanceCount, at.place.count); i++) {
      ball.center.fromBufferAttribute(at.place, i).applyMatrix4(place);
      ball.radius = reach(at, i);
      if (frustum.intersectsSphere(ball) && !this.hidden(ball) && this.around(cellAt(ball.center.x, ball.center.z)).some(can)) return true;
    }
    return false;
  }

  // Apene i rommet. Hattene og streken deres tegnes ellers også når de er bak deg.
  // Flokken i lobbyen (mylder.js) tegnes ett slag om gangen, uansett hvor i rommet de står.
  crowd({ people, flocks, things }, can) {
    const here = people.map((p) => {
      ball.center.set(p.x, p.h + 0.6 * p.size, p.z); // målt i verden
      ball.radius = APE * Math.max(1, p.size);
      return frustum.intersectsSphere(ball) && !this.hidden(ball) && this.near(ball, can);
    });
    for (const mesh of flocks.flat()) {
      const { geometry: { attributes: { who }, instanceCount } } = mesh;
      let on = false;
      for (let i = 0; i < instanceCount && !on; i++) on = here[who.array[i]];
      this.show(mesh, on);
    }
    this.show(things, here.some(Boolean));
  }

  * folk({ quest: { lobby }, mate, camera, monsters, together }) {
    for (const { shown, body } of together?.guests.values() ?? []) if (shown && body) yield [body.root, APE];
    for (const m of [...(lobby?.pals?.mates ?? []), ...(lobby?.pals?.place?.pals ?? [])]) if (m.chimp?.root) yield [m.chimp.root, APE * Math.max(1, m.size ?? 1)];
    for (const d of lobby?.shop?.dolls ?? []) if (d.ape?.root) yield [d.ape.root, APE, true];
    if (lobby?.max?.max?.root) yield [lobby.max.max.root, 1];
    if (mate?.group?.parent && mate.group.parent !== camera) yield [mate.group, 0.8]; // Mango på skulderen din
    for (const m of monsters ?? []) if (m.shadow?.mesh) yield [m.shadow.mesh, 1.6];
  }

  // Alt synes igjen.
  release(game) {
    const { throng } = game.quest.lobby?.folk ?? {};
    if (throng) for (const o of [...throng.flocks.flat(), throng.things]) this.show(o, true);
    for (const { whole, list } of this.melted) {
      whole.visible = false;
      for (const o of list) this.show(o, true);
    }
    if (game.slings?.near) this.show(game.slings.near, true);
    for (const o of [...this.big.map((one) => one.o), ...this.loose, ...this.small]) this.show(o, true);
    for (const [root] of this.folk(game)) root.traverse((o) => { if (o.isMesh) this.show(o, true); });
  }

  // waits er det ankomst.js holder på å gjøre klart.
  // cut er det som er skjult her. Det andre har skjult, som scenen når du er langt unna, får stå.
  show(o, on) {
    if (o.userData.waits) return;
    if (!on && o.layers.mask) { o.layers.mask = 0; o.userData.cut = true; }
    else if (on && o.userData.cut) { o.userData.cut = false; o.layers.mask = 1; }
  }
}
