// Mango i buret i lobbyen, og det som skjer til dere går ut døra. Mango roper, du holder hånda på platen, og så er den fri.
// Den forteller kort hva den vet, viser deg rommet, og flyr til døra. Kraftfeltet der er på til Mango har vist deg dit.
// Hele omvisningen er frivillig: går du rett til døra, kommer Mango etter. Stedene står i plantegning.js.
import * as THREE from 'three';
import * as look from './flater.js';
import { CELL, LOBBY } from './bane.js';
import { route } from './etterlatt.js';
import { tell, telling } from './fortell.js';
import { isOpen } from './laaser.js';
import { meetMango } from './lagret.js';
import { Choice } from './mangovalg.js';
import { mouse, plate, pressed } from './plate.js';
import { CAGE, TOUR, WAKE } from './plantegning.js';
import { pool, rays, shineAround, specks } from './portaler.js';
import { Pile } from './ruinlys.js';
import { gap } from './smaatt.js';
import { BAD, LAMP, WARN, blank, write } from './teknikk.js';
import { bubbleAt } from './venneprat.js';

const [WIDE, FLOOR, SIDES] = [0.36, 0.36, 14];  // hvor bredt buret er ut fra midten, hvor høyt bunnen står, og antall stenger
const [STRAIGHT, DOME] = [0.52, 0.26];          // så høye er stengene, og så høyt er taket over dem
const DOORS = 4;                                // så mange av stengene går opp
const SITS = FLOOR + 0.27;                      // der Mango sitter
const [CALLS, CLOSE] = [[10, 14], 2.2];         // sekunder mellom ropene, og når du er så nær at Mango sier hvordan
const SHOWS = 7;                                // er du nær, kommer bobla igjen så ofte, men uten lyd etter den første gangen
const [HEARD, FAINT, AWAY] = [0.42, 0.14, 10];  // hvor sterkt den roper når du er nær, og når du er så mange meter unna. Den bråkte for mye (Peder 30.12)
const FAR = ['Hey! Over here!', 'Psst! Down here!', 'Let me out! Please!'];
const PLATE = [0.56, 0.62, 0.2];                // platen står til høyre for buret, i brysthøyde for en ape
const [ARRIVES, WAITS] = [3.4, 13];             // så nær et stopp må du være, og så lenge venter Mango der
const CRIES = 3.4;                              // sekunder etter at Mango begynner å snakke ved døra, og så hører du Kiki langt borte
const [AT_DOOR, LAZY] = [3.2, 16];              // og det samme ved døra
const BEFORE = 2.3;                             // så langt inne i rommet er stedet foran døra du skal til
export const POST = [1.02, 1.5, 0.95];          // og der venter Mango, ved siden av åpningen, så den ikke står foran det du skal se
const HEIGHT = 1.35;                            // så høyt flyr Mango når den viser vei

const V = (...a) => new THREE.Vector3(...a);

// Lappen på kassa. Romvesenene har skrevet den.
function label() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 224 });
  const pen = canvas.getContext('2d');
  blank(pen, 512, 224);
  write(pen, 'SUBJECT NO. 212', 28, 46, 44, WARN, { weight: 700 });
  write(pen, 'SPECIES: PARROT', 28, 112, 34, LAMP);
  write(pen, 'TALKS TOO MUCH', 28, 170, 40, BAD, { weight: 700 });
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return new THREE.MeshBasicMaterial({ map });
}

// Metallet i buret og kassa, lyst opp av en varm lampe rett over.
function metal() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint; varying vec3 vN, vV, vTint; void main() { vTint = tint; vN = normalMatrix * normal; vec4 at = modelViewMatrix * vec4(position, 1.0); vV = -at.xyz; gl_Position = projectionMatrix * at; }',
    fragmentShader: /* glsl */`
      varying vec3 vN, vV, vTint;
      void main() {
        vec3 v = normalize(vV), n = normalize(vN); if (dot(n, v) < 0.0) n = -n;
        vec3 up = normalize((viewMatrix * vec4(0.25, 1.0, 0.2, 0.0)).xyz);
        float d = dot(n, up);
        vec3 c = vTint * (vec3(0.075, 0.08, 0.09) + vec3(0.3, 0.24, 0.16) * (0.5 + 0.5 * d));
        c += vTint * vec3(1.0, 0.8, 0.5) * 0.7 * pow(max(dot(reflect(-up, n), v), 0.0), 16.0) + vec3(0.07, 0.08, 0.09) * pow(1.0 - max(dot(n, v), 0.0), 3.0);
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// Kraftfeltet i døra: rødt og tett når det er på.
function field() {
  return new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uOn: { value: 1 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */`
      uniform float uTime, uOn; varying vec2 vAt;
      void main() {
        vec2 cell = vec2(vAt.x * 6.0 + mod(floor(vAt.y * 7.0), 2.0) * 0.5, vAt.y * 7.0);
        vec2 q = abs(fract(cell) - 0.5);
        float net = smoothstep(0.42, 0.5, max(q.x * 0.9 + q.y * 0.45, q.y));
        float wave = 0.5 + 0.5 * sin(vAt.y * 9.0 - uTime * 2.6 + 0.7 * sin(vAt.x * 3.0 + uTime));
        float hole = smoothstep(1.0 - uOn, 1.05 - uOn + 0.02, 0.5 + 0.5 * sin(floor(cell.x) * 12.99 + floor(cell.y) * 78.2)); // det går ut rute for rute
        vec3 c = mix(vec3(0.09, 0.006, 0.005), vec3(0.8, 0.07, 0.035), 0.14 * wave + 0.75 * net);
        gl_FragColor = vec4(c, (0.72 + 0.2 * net) * (uOn >= 1.0 ? 1.0 : hole * smoothstep(0.0, 0.1, uOn)));
        #include <colorspace_fragment>
      }`,
  });
}

const [NARROW, SOFT] = [3.4, 0.85]; // bredden på lyset rundt buret i meter, og styrken

// Mango flyr aldri rett mot en vegg: er stoppet bak et hjørne, venter den der du må svinge. to er stoppet, og there er der Mango setter seg.
export function leadTo(tour, to, there) {
  const { game: { head }, quest: { bane }, game } = tour;
  const sees = ({ x, z }) => [-0.35, 0.35].every((o) => !bane.wallsBetween(head.x + o, head.z + o, x + o, z + o) && !bane.wallsBetween(head.x + o, head.z - o, x + o, z - o));
  let goal = there;
  if (!sees(to)) {
    const cell = (p) => ({ x: Math.floor(p.x / CELL), y: Math.floor(p.z / CELL) });
    const way = route(bane, cell(head), cell(to)).map(([x, y]) => ({ x: (x + 0.5) * CELL, z: (y + 0.5) * CELL }));
    const seen = way.filter(sees).at(-1) ?? way[1];
    if (seen) goal = (tour.turn ??= V()).set(seen.x, HEIGHT, seen.z);
  }
  game.beckon = goal;
}

// Mango setter seg ikke foran deg når den forteller i lobbyen. Den flagrer rundt der den er, og snakker derfra. there er midten.
export function flutter(there, spot, time) {
  spot.set(there.x + 0.32 * Math.sin(1.1 * time), there.y + 0.1 * Math.sin(2.3 * time), there.z + 0.32 * Math.cos(1.1 * time));
  spot.stays = true;
  return spot;
}

export class MangoCage {
  // post er der Mango venter ved porten når omvisningen er over.
  constructor(quest, post) {
    const { game, lobby } = quest;
    Object.assign(this, { quest, game, lobby, post, state: 'bur', time: 0, open: 0, wait: 0.8, calls: 0, stop: -1 });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.build();
    this.makeField();
    // Stopp som ligger utenfor lobbyen slik den er nå, hoppes over.
    this.tour = TOUR.filter((t) => t.name !== 'garderobe' || isOpen('garderobe')).map((t) => ({ name: t.name, at: this.spot(t.x, t.z), see: this.spot(t.se[0], t.se[2], t.se[1]) })).filter(({ at }) => quest.bane.floorAt(Math.floor(at.x / CELL), Math.floor(at.z / CELL)) === LOBBY);
    this.door = lobby.gate.localToWorld(V(0, HEIGHT, 0.45));
    this.before = lobby.gate.localToWorld(V(0, HEIGHT, BEFORE));
    this.unmouse = mouse(game);
    game.mate.cell = { at: this.root.localToWorld(V(0, SITS, 0)) };
  }

  spot(x, z, y = 0) { return this.lobby.group.localToWorld(V(x, y, z)); }

  // Der du står når du våkner, med buret rett foran deg.
  get stands() {
    const [from, to] = [this.spot(WAKE.x, WAKE.z), this.root.position];
    return { x: from.x / CELL - 0.5, y: from.z / CELL - 0.5, turn: Math.atan2(to.x - from.x, from.z - to.z) / (Math.PI / 2) };
  }

  build() {
    const { group, lobby } = this;
    const iron = metal();
    const root = this.root = new THREE.Group();
    root.position.copy(this.spot(CAGE.x, CAGE.z));
    root.rotation.y = lobby.group.rotation.y + CAGE.turn;
    const [steel, brass] = [[0.95, 0.98, 1.0], [1.15, 0.86, 0.45]];
    const at = (i, r, y) => { const a = ((i + 0.5 - DOORS / 2) / SIDES) * Math.PI * 2; return [Math.sin(a) * r, y, Math.cos(a) * r]; }; // de fire første er midt foran
    const [low, high] = [FLOOR + 0.05, FLOOR + 0.05 + STRAIGHT];
    const box = new Pile();
    const gate = new Pile();
    const hinge = at(DOORS - 0.5, WIDE, 0);
    const off = ([x, y, z]) => [x - hinge[0], y, z - hinge[2]];
    const curve = (t) => [WIDE * Math.cos(t * Math.PI / 2), high + DOME * Math.sin(t * Math.PI / 2)];
    for (let i = 0; i < SIDES; i++) {
      const door = i < DOORS;
      if (door) gate.rod(off(at(i, WIDE, low + 0.03)), off(at(i, WIDE, high - 0.03)), 0.009, steel, 6);
      else box.rod(at(i, WIDE, low), at(i, WIDE, high), 0.009, steel, 6);
      for (let k = 0; k < 5; k++) { const [p, q] = [curve(k / 5), curve((k + 1) / 5)]; box.rod(at(i, p[0], p[1]), at(i, q[0], q[1]), 0.008, steel, 5); }
      for (const y of [low, high]) box.rod(at(i, WIDE, y), at(i + 1, WIDE, y), 0.016, brass, 6);
      if (!door) box.rod(at(i, WIDE, (low + high) / 2), at(i + 1, WIDE, (low + high) / 2), 0.01, brass, 6);
    }
    for (const y of [low + 0.03, (low + high) / 2, high - 0.03]) for (let i = 0; i < DOORS - 1; i++) gate.rod(off(at(i, WIDE, y)), off(at(i + 1, WIDE, y)), 0.012, brass, 6);
    box.add(new THREE.CylinderGeometry(WIDE + 0.03, WIDE + 0.05, 0.05, 28), new THREE.Matrix4().makeTranslation(0, FLOOR + 0.025, 0), brass);
    box.add(new THREE.TorusGeometry(0.05, 0.011, 8, 20), new THREE.Matrix4().makeTranslation(0, high + DOME + 0.05, 0), brass);
    box.rod([-WIDE * 0.75, SITS - 0.18, 0], [WIDE * 0.75, SITS - 0.18, 0], 0.014, [0.8, 0.55, 0.32], 8);
    box.rod([PLATE[0], 0, PLATE[2] - 0.06], [PLATE[0], PLATE[1], PLATE[2] - 0.06], 0.042, [0.3, 0.33, 0.36], 10); // stolpen platen henger på
    box.box(PLATE, [0.34, 0.44, 0.07], { tint: [0.3, 0.34, 0.36] });
    this.gate = new THREE.Group();
    this.gate.position.set(hinge[0], 0, hinge[2]);
    this.gate.add(gate.mesh(iron));
    box.box([0, FLOOR / 2, 0], [0.84, FLOOR, 0.84], { tint: [0.2, 0.23, 0.26] });
    for (const s of [-1, 1]) for (const t of [-1, 1]) box.box([0.41 * s, FLOOR / 2, 0.41 * t], [0.07, FLOOR + 0.01, 0.07], { tint: [0.5, 0.42, 0.24] });
    // Lobbyen er tung nok fra før, så alt av metall tegnes i ett.
    const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.245), label());
    paper.position.set(0, FLOOR / 2, 0.424);
    // Så lenge buret er stengt, tegnes døra sammen med resten.
    const open = box.index.length;
    const [hx, , hz] = hinge;
    const first = box.position.length / 3;
    gate.position.forEach((v, i) => box.position.push(v + [hx, 0, hz][i % 3]));
    for (const list of ['normal', 'uv', 'tint']) for (const v of gate[list]) box[list].push(v);
    for (const i of gate.index) box.index.push(i + first);
    const bars = box.mesh(iron);
    this.gate.visible = false;
    this.unbar = () => { bars.geometry.setDrawRange(0, open); this.gate.visible = true; };
    root.add(bars, this.gate, paper);
    group.add(root);
    root.updateWorldMatrix(true, true);
    const heading = root.rotation.y;
    const spot = root.localToWorld(V(...PLATE));
    this.lock = { at: spot, held: 0, wide: 0.6, beside: this.game.inVR ? null : this.root.position.clone().setY(spot.y), ...plate(spot, heading) };
    const [slab] = this.lock.group.children; // stålet er alt med i buret
    slab.removeFromParent();
    slab.geometry.dispose();
    slab.material.dispose();
    this.anchor = new THREE.Object3D(); // her henger det Mango roper
    this.anchor.position.copy(root.localToWorld(V(0, FLOOR + STRAIGHT + DOME + 0.12, 0)));
    this.anchor.position.y -= 1.28;
    group.add(this.lock.group, this.anchor);
    // Buret lyser i et mørkt rom, så du ser det med en gang.
    this.shine = shineAround([root.position.x, FLOOR + 0.4, root.position.z, 0.3], 0.02, [1.0, 0.72, 0.28], { rays: rays(), pool: pool(), specks: specks() });
    for (const spare of this.shine.children.slice(1)) { // gnistene og flekken på gulvet er det ikke plass til
      spare.removeFromParent();
      spare.geometry.dispose();
      spare.material.dispose();
    }
    // Lyset for en portal er så bredt at det ville dekket skiltene bak buret.
    const { size, tint } = this.shine.children[0].geometry.attributes;
    size.setXY(0, NARROW, NARROW);
    tint.setXYZ(0, tint.getX(0) * SOFT, tint.getY(0) * SOFT, tint.getZ(0) * SOFT);
    group.add(this.shine);
  }

  makeField() {
    const { gate } = this.lobby;
    this.field = new THREE.Mesh(new THREE.PlaneGeometry(1.62, 2.12), field());
    this.field.position.copy(gate.localToWorld(V(0, 1.06, -0.02)));
    this.field.quaternion.copy(gate.getWorldQuaternion(new THREE.Quaternion()));
    this.field.renderOrder = 5;
    this.group.add(this.field);
    const [a, b] = [-1, 1].map((x) => gate.localToWorld(V(x, 0, 0.1)));
    this.shut = [a.x, a.z, b.x, b.z];
    // Sokkelen, og stolpen med platen ved siden av.
    const corners = [[-0.3, -0.3], [0.3, -0.3], [PLATE[0], PLATE[2]], [-0.3, 0.3]].map(([x, z]) => this.root.localToWorld(V(x, 0, z)));
    this.around = corners.map((p, i) => { const q = corners[(i + 1) % 4]; return [p.x, p.z, q.x, q.z]; });
  }

  // Det man ikke kan gå gjennom.
  get fences() { return this.opened ? this.around : [...this.around, this.shut]; }

  // Er alt gjort, og døra åpen?
  get over() { return this.opened; }

  get free() { return this.state !== 'bur'; }

  // Bobla og flaksingen viser hvor den er, så lyden kan være lav. level 0 er uten lyd.
  call(text, level) {
    const { game } = this;
    const said = [];
    let at = 0.1;
    for (const word of text.split(' ')) { said.push(at); at += 0.16 + 0.12 * Math.max(1, (word.match(/[aeiouy]+/gi) ?? []).length); }
    bubbleAt(this.anchor, text, at + 2, said);
    game.mate.cell.called = game.mate.time;
    if (level) game.mate.murmur(game, text, level);
  }

  // Buret er åpent. Sang, vinger og flagrende fjær.
  release() {
    const { game, lock, root } = this;
    lock.front.material.color.setScalar(0.18);
    lock.bar.visible = false;
    this.anchor.visible = false; // da er bobla borte også
    game.sound?.from('port', [root.position.x, 0.8, root.position.z], { level: 1.1, rate: 1.7, reach: 4 });
    game.shudder?.(0.8, 140);
    this.next('ut');
    this.loose();
  }

  loose() {
    this.unbar();
    if (!this.game.inVR) this.lock.front.visible = this.lock.bar.visible = false; // et brukt skilt skal ikke be deg om å holde
    meetMango();
    this.game.mate.leave();
  }

  next(state) { Object.assign(this, { state, time: 0 }); }

  update(delta) {
    const { game } = this;
    this.time += delta;
    if (this.free && this.open < 1) {
      this.open = Math.min(1, this.open + delta * 2.2);
      this.gate.rotation.y = 2.0 * THREE.MathUtils.smoothstep(this.open, 0, 1);
    }
    // Lyset vender alltid mot deg, så det ville blitt tegnet også når buret er bak ryggen din.
    const { x, z } = this.root.position;
    this.shine.visible = this.open < 1 && (x - game.head.x) * game.forward.x + (z - game.head.z) * game.forward.z > -NARROW;
    // Bak det røde feltet synes ikke det grønne.
    if (!this.opened) this.green(false);
    if (this.opened && this.field.visible) {
      const { uOn } = this.field.material.uniforms;
      uOn.value = Math.max(0, uOn.value - delta * 1.3);
      this.field.visible = uOn.value > 0;
    }
    if (game.trip || game.quest.finale || game.seated) return;
    this[this.state]?.(delta);
  }

  bur(delta) {
    const { game, root, lock } = this;
    const far = gap(game.head, root.position);
    this.wait -= delta;
    const near = far < CLOSE;
    if (near && !this.near) this.wait = Math.min(this.wait, 0.7);
    this.near = near;
    if (this.wait <= 0 && !lock.held) {
      this.wait = near ? SHOWS : CALLS[0] + (CALLS[1] - CALLS[0]) * Math.random();
      const level = near && this.explained ? 0 : THREE.MathUtils.mapLinear(THREE.MathUtils.clamp(far, CLOSE, AWAY), CLOSE, AWAY, HEARD, FAINT);
      this.explained ||= near;
      this.call(near ? (game.inVR ? 'Put your hand on the plate!' : 'Look at the plate. Hold E!') : FAR[this.calls++ % FAR.length], level);
    }
    if (far < 3 && pressed(delta, game, lock, game.hands())) this.release();
  }

  // Mango flyr ut, setter seg foran deg og forteller.
  ut() {
    const { x, z } = this.root.position, { head } = this.game, far = Math.max(0.01, Math.hypot(head.x - x, head.z - z));
    this.hover((this.mid ??= V()).set(x + (0.7 * (head.x - x)) / far, HEIGHT - 0.1, z + (0.7 * (head.z - z)) / far));
    if (!this.told && this.time > 0.9) { this.told = true; tell(this.game, 'fri'); }
    if (this.told && !telling(this.game)) this.asks();
  }

  // Hjelpe vennene, eller se seg rundt først? Går du rett til døra, er det svar nok, og svarer du ikke, viser Mango deg rommet.
  asks() {
    this.next('valg');
    this.choice = new Choice(this.quest, this.root.position);
    this.group.add(this.choice.root);
    this.mid.copy(this.choice.perch);
    tell(this.game, 'valg');
  }

  valg(delta) {
    this.hover(this.mid);
    const answer = this.choice.update(delta);
    if (!answer && !this.hurries()) return;
    this.choice.dispose();
    this.choice = null;
    if (!answer) return;
    tell(this.game, answer);
    if (answer === 'hjelp') this.stop = this.tour.length - 1;
    this.go();
  }

  // Til neste stopp, og til slutt døra.
  go() {
    this.stop++;
    this.told = false;
    this.next(this.tour[this.stop] ? 'vis' : 'dit');
  }

  // Mango flyr i forveien til stoppet og venter. Kommer du ikke, går den videre.
  vis() {
    const { game } = this;
    const { name, at, see } = this.tour[this.stop];
    if (this.hurries()) return;
    if (this.told) { this.hover(this.mid); if (!telling(game)) this.go(); return; }
    this.guide(at, (this.show ??= V()).set(at.x + 0.45 * (see.x - at.x), HEIGHT, at.z + 0.45 * (see.z - at.z)));
    this.light(see);
    if (gap(game.head, at) > ARRIVES) { if (this.time > WAITS) this.go(); return; } // den snakker bare til deg når du er der
    if (telling(game)) return;
    (this.mid ??= V()).copy(this.show);
    this.told = true;
    tell(game, name);
  }

  guide(to, there) { if (there === this.show) there.stays = false; leadTo(this, to, there); }

  hover(at) { this.game.beckon = flutter(at, this.show ??= V(), this.time); }

  // Det Mango viser deg, våkner i mørket.
  light(at) { if (this.quest.dusk) this.quest.dusk.shows = at; }

  // Går du rett til døra, er omvisningen over.
  hurries() {
    if (gap(this.game.head, this.door) > 2.2 || telling(this.game)) return false;
    this.stop = this.tour.length;
    this.told = false;
    this.next('dit');
    return true;
  }

  dit() {
    const { game, before, door } = this;
    this.guide(before, this.post);
    this.light(null);
    // Et rop langt der ute før feltet går av.
    if (this.told && !this.heard && this.time > CRIES) {
      this.heard = true;
      const { x, y, z } = this.field.position;
      game.sound?.from('sjimp-skrik', [x, y, z], { level: 0.6, rate: 1.05, reach: 9 });
      game.shudder?.(0.3, 160);
    }
    if (this.told) { if (!telling(game) || this.time > 9) this.unlock(); return; }
    if (telling(game) === 'hjelp') return;
    if (gap(game.head, before) > AT_DOOR && gap(game.head, door) > AT_DOOR && this.time < LAZY) return;
    this.told = true;
    this.time = 0;
    tell(game, 'dora');
  }

  // Feltet slås av, og veien ut er åpen.
  unlock() {
    if (this.opened) return;
    this.opened = true;
    this.green(true);
    this.next('ferdig');
    const { x, y, z } = this.field.position;
    this.game.sound?.from('port', [x, y, z], { level: 1.2, rate: 1.1, reach: 6 });
    this.game.shudder?.(0.5, 200);
  }

  // Hopper over alt sammen.
  finish() {
    this.choice?.dispose();
    this.choice = null;
    if (!this.free) { this.next('ut'); this.loose(); }
    this.light(null);
    this.unlock();
  }

  green(on) { if (this.quest.field) this.quest.field.visible = on; }

  dispose() {
    this.unmouse();
    if (!this.opened) this.green(true);
    if (this.game.mate?.cell) this.game.mate.cell = null;
    if ([this.show, this.turn, this.post].includes(this.game.beckon)) this.game.beckon = null;
    this.group.removeFromParent();
    this.group.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); });
  }
}
