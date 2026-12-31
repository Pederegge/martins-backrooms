// Kiki skal ofres. Hun henger i tre kjettinger rett over sverdet, og hele arenaen ser på.
// Hun venter ikke på deg: hun filer på jernet og kaster kokosnøtter i hodet på monstrene.
// Tre fester står i sanden fra første stund, ett for hver kjetting. De er mørke og tåler alt til runde tre. Da viser en kort film hva du må gjøre: hun roper, og festene begynner å gløde.
// Hver gang du slår ett av dem i stykker, synker hun et hakk. Når det siste ryker, svinger hun seg ned, sparker et monster og er fri.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import { FreedFilm } from './kikifri.js';
import { Cuts } from './klipp.js';
import * as look from './flater.js';
import { gap } from './smaatt.js';

const [X, Z] = [16.5 * CELL, 16.5 * CELL];   // sverdet står midt i dammen, se rom/arena.json
const HANGS = [3.9, 3.2, 2.5];                // så høyt henger ringen hun sitter i, etter hvor mange fester som er knust
const TOP = 9;                               // her møtes kjettingene, i et tungt jernhjul
const [WALLS, CREST, SAGS] = [22.05, 11.7, 0.7]; // fire grove kjettinger holder hjulet oppe. Så langt ut og så høyt sitter de i muren bak benkene, og så mye henger de
const HOOP = 0.5;
const [OUT, AROUND] = [8, [Math.PI / 3, Math.PI, -Math.PI / 3]]; // så langt fra sverdet står festene, og veien dit
const SINKS = 1.4;                            // et knust feste synker så dypt i sanden
const LIGHTS = 1.2;                           // sekunder til gløden er på sitt sterkeste
const COLD = 0.1;                             // så mørke er sprekkene før det
const POST = 0.4;                             // så tykt er festet. Verken du eller fiendene går gjennom det
const HEALTH = 3;                             // slag med sverdet, eller skudd
const THROWS = [8, 12];                       // sekunder mellom hver nøtt
const FLIES = 0.85;
const AIMS = 0.6;                             // så lenge tar hun sikte
const STUNS = 1.8;
const SWINGS = 1.5;                           // så lenge svinger hun seg ned
const BOUNCES = 0.9;                          // og så lenge er hoppet fra den hun sparker, og bort til deg
const LANDS = 3.6;                            // så langt foran deg lander hun

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const up = V(0, 1, 0);

// En kjetting fra y0 til y1. Leddene er store nok til å se på avstand.
function links(x, z, y0, y1, size = 0.055) {
  const all = [];
  const step = size * 2.5;
  for (let i = 0, y = y0; y < y1; i++, y += step) {
    const g = new THREE.TorusGeometry(size, size * 0.27, 4, 7).scale(0.72, 1.35, 1);
    if (i % 2) g.rotateY(Math.PI / 2);
    all.push(g.translate(x, y, z));
  }
  return all;
}

// Ringen hun sitter i, med to stenger over.
function hoop() {
  const flat = (r, t) => new THREE.TorusGeometry(r, t, 8, 28).rotateX(Math.PI / 2);
  const bar = (turn) => new THREE.CylinderGeometry(0.022, 0.022, 2 * HOOP, 6).rotateZ(Math.PI / 2).rotateY(turn);
  return look.join([flat(HOOP, 0.045), bar(0.4), bar(0.4 + Math.PI / 2)]);
}

// Et feste: en tung jernkloss med en krage og et øye på toppen, der kjettingen sitter.
function block() {
  return look.join([
    // Dreid jern med ringer, og fire klør som griper ned i plata.
    new THREE.LatheGeometry([[0.45, 0], [0.46, 0.09], [0.4, 0.13], [0.38, 0.24], [0.3, 0.33], [0.32, 0.37], [0.3, 0.41], [0.24, 0.45], [0.22, 0.86], [0.27, 0.9], [0.28, 0.95], [0.22, 1.0], [0.24, 1.04], [0.33, 1.08], [0.33, 1.16], [0.2, 1.2], [0, 1.2]].map((q) => new THREE.Vector2(...q)), 12),
    ...[0, 1, 2, 3].flatMap((i) => [[0.4, 0.3, 0.26, 0.62], [0.55, 0.1, 0.3, -0.35]].map(([out, up, long, lean]) => new THREE.BoxGeometry(0.11, 0.1, long).rotateX(lean).translate(0, up, out).rotateY((i + 0.5) * Math.PI / 2))),
    ...[0, 1, 2, 3, 4, 5].map((i) => new THREE.OctahedronGeometry(0.035).translate(0, 1.12, 0.335).rotateY(i * Math.PI / 3)).map((g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; }),
    new THREE.TorusGeometry(0.15, 0.045, 8, 18).translate(0, 1.32, 0),
  ]);
}

// Plata festet står i: en bred jernring som er boltet til bakken, så du ser hvor kjettingen er festet fra første stund.
function plate() {
  const bolts = Array.from({ length: 8 }, (_, i) => new THREE.CylinderGeometry(0.055, 0.065, 0.1, 6).translate(0.72 * Math.sin(i * Math.PI / 4), 0.11, 0.72 * Math.cos(i * Math.PI / 4)));
  return look.join([
    new THREE.CylinderGeometry(0.86, 0.95, 0.09, 24, 1, true).translate(0, 0.045, 0),
    new THREE.RingGeometry(0.44, 0.86, 24).rotateX(-Math.PI / 2).translate(0, 0.09, 0),
    new THREE.TorusGeometry(0.46, 0.05, 6, 24).rotateX(Math.PI / 2).translate(0, 0.1, 0), ...bolts,
  ]);
}

// Det som holder alt oppe: et jernhjul der kjettingene møtes, og fire grove kjettinger stramt ut til fester i muren rundt arenaen.
function rig() {
  const parts = [
    new THREE.TorusGeometry(0.75, 0.09, 8, 24).rotateX(Math.PI / 2), new THREE.CylinderGeometry(0.2, 0.24, 0.5, 10), new THREE.TorusGeometry(0.17, 0.05, 8, 14).translate(0, -0.36, 0),
    ...[0, 1].map((i) => new THREE.BoxGeometry(1.5, 0.12, 0.12).rotateY(i * Math.PI / 2)),
  ];
  const size = 0.15;
  for (let k = 0; k < 4; k++) {
    const way = (k + 0.5) * Math.PI / 2;           // mot hjørnene, så ingen av dem går rett over hodet ditt når du kommer inn
    const long = WALLS - 0.8;
    const n = Math.round(long / (size * 2.5));
    const at = (u) => [0.8 + long * u, (CREST - TOP) * u - 4 * SAGS * u * (1 - u)];
    for (let i = 0; i < n; i++) {
      const [[a, b], [c, d]] = [at(i / n), at((i + 1) / n)];
      const g = new THREE.TorusGeometry(size, size * 0.28, 3, 5).scale(1.4, 0.72, 1);
      if (i % 2) g.rotateX(Math.PI / 2);
      parts.push(g.rotateZ(Math.atan2(d - b, c - a)).translate((a + c) / 2, (b + d) / 2, 0).rotateY(way));
    }
    // Festet i muren: en plate, en krok og fire bolter.
    parts.push(new THREE.BoxGeometry(0.16, 1.5, 1.5).translate(WALLS + 0.1, CREST - TOP, 0).rotateY(way), new THREE.TorusGeometry(0.3, 0.09, 6, 12).translate(WALLS - 0.12, CREST - TOP, 0).rotateY(way));
    for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) parts.push(new THREE.BoxGeometry(0.12, 0.2, 0.2).translate(WALLS, CREST - TOP + 0.55 * a, 0.55 * b).rotateY(way));
  }
  return look.join(parts);
}

// Sprekker av glød rundt festet. Det er der det skal slås.
let cracks = null;
function ember() {
  if (cracks) return cracks;
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 64 });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#5a1604';
  pen.fillRect(0, 0, 256, 64);
  for (const [wide, colour] of [[9, 'rgba(255,90,10,0.35)'], [4, '#ff8a22'], [1.5, '#ffe9a8']]) {
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    for (let i = 0; i < 9; i++) {
      pen.beginPath();
      for (let k = 0; k < 6; k++) pen.lineTo(((i * 29 + 17 * Math.sin(i * 5 + k * 2.3)) % 256 + 256) % 256, k * 13);
      pen.stroke();
    }
    pen.beginPath();
    for (let x = 0; x <= 256; x += 16) pen.lineTo(x, 32 + 9 * Math.sin((x / 256) * 2 * Math.PI * 5));
    pen.stroke();
  }
  cracks = new THREE.CanvasTexture(canvas);
  cracks.colorSpace = THREE.SRGBColorSpace;
  return cracks;
}

class Anchor {
  constructor(offering, angle, iron) {
    const { game, group } = offering;
    const [x, z] = [X + OUT * Math.sin(angle), Z + OUT * Math.cos(angle)];
    Object.assign(this, { game, x, z, floor: game.bane.groundAt(x, z), health: HEALTH, full: HEALTH, state: 'kald', time: 0, seed: angle });
    this.root = new THREE.Group();
    this.root.position.set(x, this.floor, z);
    this.glow = new THREE.MeshBasicMaterial({ map: ember() });
    this.ember = new THREE.Mesh(new THREE.CylinderGeometry(0.245, 0.285, 0.34, 8, 1, true).translate(0, 0.66, 0), this.glow);
    this.glow.color.setScalar(COLD);
    this.root.add(new THREE.Mesh(block(), iron), this.ember);
    this.halo = look.billboards([{ place: [0, 0.75, 0, 0], size: [2.6, 2.6], tint: [2.2, 0.8, 0.15, 3] }], look.halo());
    this.halo.visible = false;                  // det lyser ikke før det kan knuses
    this.root.add(this.halo);
    // Kjettingen går fra toppen og ned til festet.
    this.peak = V(X, TOP, Z);
    this.long = this.path(this.floor).length();
    this.chain = new THREE.Mesh(look.join(links(0, 0, 0.3, this.long, 0.065)), iron);
    this.chain.frustumCulled = false;
    this.chain.position.copy(this.peak);
    this.way = this.path(this.floor).normalize();
    this.chain.quaternion.setFromUnitVectors(up, this.way);
    group.add(this.root, this.chain);
    this.root.visible = this.chain.visible = false; // til det gløder, tegnes alle de kalde festene i ett, se Offering
    this.box = { x, z, turn: 0, wide: POST, deep: POST, high: 1.2, slim: true };
    game.bane.furniture?.add([this.box]);
    this.target = { position: V(x, this.floor + 0.7, z), radius: 0.5, hit: (force = 1) => this.hurt(force) };
  }

  // Festet og kjettingen slik de står, til å slå sammen med de andre.
  get still() {
    this.chain.updateMatrix();
    return [block().translate(this.x, this.floor, this.z), this.chain.geometry.clone().applyMatrix4(this.chain.matrix)];
  }

  // Fra hjulet og ned til øyet på festet, når foten av det er i høyden y.
  path(y) { return V(this.x, y + 1.42, this.z).sub(this.peak); }

  get up() { return this.state === 'oppe' && this.time > LIGHTS * 0.5; }

  // Sprekkene begynner å gløde. Fra nå av kan det knuses.
  light() {
    Object.assign(this, { state: 'oppe', time: 0 });
    this.root.visible = this.chain.visible = this.halo.visible = true;
    this.game.targets?.push(this.target);
    this.game.sound.from('metall', [this.x, this.floor + 0.6, this.z], { level: 1.3, rate: 0.6, reach: 9 });
    this.game.spark?.(V(this.x, this.floor + 0.7, this.z), 30);
  }

  // Du slår på det før tiden. Det klinger i jernet, men det gir seg ikke.
  clank() {
    const { game } = this;
    game.sound.from('metall', [this.x, this.floor + 0.8, this.z], { level: 1.2, rate: 0.75, reach: 6 });
    game.spark?.(V(this.x, this.floor + 0.8, this.z), 10);
    game.shudder?.(0.5, 80, 'R');
  }

  // Treffer sverdet det nå?
  struck() {
    const { sword, laidDown, dazed } = this.game;
    return Boolean(sword?.owned) && !laidDown && !(dazed > 0) && sword.strikes(this, this.x, this.z, this.floor + 0.1, this.floor + 1.4, 0.34);
  }

  // Fiendene går rundt det. De som kommer rett på, sklir av til siden der det er kortest.
  part() {
    for (const m of this.game.monsters ?? []) {
      if (!m.root.visible || m.away > 0 || m.sunk > 0.6 || m.tip !== null) continue;
      const { hunter: h } = m;
      const room = POST + 0.3 * m.kind.size;
      const [dx, dz] = [h.x - this.x, h.z - this.z];
      const far = Math.hypot(dx, dz);
      if (far >= room) continue;
      const [s, c] = far > 0.01 ? [dx / far, dz / far] : [Math.sin(h.turn), Math.cos(h.turn)];
      const side = Math.sin(h.turn) * c - Math.cos(h.turn) * s < 0 ? -1 : 1;
      h.x = this.x + s * room + side * c * 0.03;
      h.z = this.z + c * room - side * s * 0.03;
    }
  }

  // Det står ikke i veien lenger.
  clear() { this.game.bane.furniture?.remove?.(this.box); }

  hurt(force = 1) {
    if (!this.up) return;
    const { game } = this;
    this.health -= force;
    this.flash = 1;
    this.target.at = this.time;
    game.sound.from('metall', [this.x, this.floor + 0.8, this.z], { level: 1.9, rate: 0.9 + 0.12 * (HEALTH - this.health), reach: 8 });
    game.spark?.(V(this.x, this.floor + 0.8, this.z), 26);
    if (this.health <= 0) this.snap();
  }

  snap() {
    const { game, target } = this;
    Object.assign(this, { state: 'knust', time: 0 });
    game.targets?.splice(game.targets.indexOf(target), 1);
    game.spark?.(V(this.x, this.floor + 0.9, this.z), 80);
    game.sound.from('kjetting', [this.x, this.floor + 1.2, this.z], { level: 2.2, reach: 12 });
    game.sound.from('ras', [this.x, this.floor + 0.4, this.z], { level: 1.6, reach: 10 });
    game.shudder?.(0.9, 350);
    game.world.arena?.react('stor');
    this.halo.visible = false;
    this.glow.color.setScalar(COLD);
    this.clear();
    this.broke?.();
  }

  // Er festet alt knust når du kommer, er det ikke der, og kjettingen heller ikke.
  skip() { this.state = 'borte'; this.root.visible = this.chain.visible = false; this.clear(); } // plata blir liggende

  update(delta) {
    this.time += delta;
    const { root, chain, state, time, game } = this;
    if (state === 'kald' || state === 'oppe') this.part();
    if (state === 'kald') { if (this.struck()) this.clank(); }
    else if (state === 'oppe') {
      const lit = smooth(time, 0, LIGHTS);
      this.halo.scale.setScalar(Math.max(0.01, lit));
      this.flash = Math.max(0, (this.flash ?? 0) - 3 * delta);
      this.glow.color.setScalar(mix(COLD, 0.95 + 0.25 * Math.sin(time * 3 + this.seed), lit) + 1.2 * this.flash);
      root.rotation.z = 0.08 * this.flash * Math.sin(time * 40);
      if (this.up && this.struck()) {
        this.hurt(1);
        game.shudder?.(0.8, 100, 'R');
      }
    } else if (state === 'knust') {
      // Klossen velter og synker, og kjettingen slenger inn og ruller seg opp på hjulet.
      root.rotation.x = -0.5 * smooth(time, 0, 0.5);
      root.position.y = this.floor - SINKS * smooth(time, 1.2, 3.4);
      const loose = smooth(time, 0, 0.8);
      const swing = 0.5 * Math.exp(-time * 1.5) * Math.sin(time * 6);
      chain.quaternion.setFromUnitVectors(up, V().copy(this.way).lerp(V(swing, -1, swing), 0.7 * loose).normalize());
      chain.scale.y = Math.max(0.02, 1 - smooth(time, 0.15, 1.6));
      if (time > 1.6) chain.visible = false;
      if (time > 3.5) this.skip();
    }
  }

  dispose() {
    const { targets } = this.game;
    if (targets?.includes(this.target)) targets.splice(targets.indexOf(this.target), 1);
    this.clear();
    this.glow.dispose();
  }
}

// Filmen før runde tre. Først Kiki, så festet som holder henne fast, med kjettingen opp til henne.
const chained = (o) => [
  { long: 3, go(f) {
    f.stand(X + 0.9, Z + 3.1, { x: X, z: Z }, 0.12);
    f.raise(HANGS[0]);
  }, play(f, t, delta) {
    o.update(delta);
    if (f.at(0.4)) o.noise('sjimp-skrik', o.cage.position, { level: 1.6, rate: 1.1, reach: 14 });
    if (f.at(0.7)) f.think('“Help me!”', 1.8);
  } },
  { long: 6, go(f) {
    const [a] = o.anchors;
    const [x, z] = [a.x - X, a.z - Z].map((c) => c / OUT); // utover fra midten
    f.stand(a.x + 3.6 * x + 1.5 * z, a.z + 3.6 * z - 1.5 * x, { x: a.x - 1.2 * x, z: a.z - 1.2 * z }, 0.16);
    f.raise(a.floor + 0.95);
  }, play(f, t, delta) {
    if (f.at(0.6)) o.raise();
    o.update(delta);
    if (f.at(2)) f.think('Break the 3 chains!\nFree Kiki!', 3.4);
  } },
];

export class Offering {
  // cut er hvor mange fester som alt er knust, og out sier at de skal gløde med en gang.
  constructor(fight, { cut = 0, out = false } = {}) {
    const { quest } = fight;
    const { game } = quest;
    // phase er henger, redd, fester, faller eller ferdig.
    Object.assign(this, { fight, quest, game, time: 0, wait: 5, nut: null, act: 'fil', acted: 0, phase: 'henger', clock: 0, swing: 0, cut, high: HANGS[Math.min(2, cut)] });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    const iron = look.prop('#4a3f36', { light: [0.62, 0.5, 0.38], shine: 0.6 });
    this.cage = new THREE.Mesh(hoop(), iron); // ringen
    this.cage.frustumCulled = false;
    this.cage.add(look.billboards([{ place: [0, 0.6, 0, 0], size: [4.2, 4.2], tint: [0.55, 0.48, 0.34, 3] }], look.halo()));
    // Tre kjettinger fra ringen og opp til hjulet. De strekker seg når hun synker.
    this.reach = TOP - HANGS[0];
    const lines = AROUND.flatMap((a) => links(0, 0, 0, Math.hypot(this.reach, HOOP - 0.12)).map((g) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, V(-(HOOP - 0.12) * Math.sin(a), this.reach, -(HOOP - 0.12) * Math.cos(a)).normalize())).translate(HOOP * Math.sin(a), 0, HOOP * Math.cos(a))));
    this.lines = new THREE.Mesh(look.join(lines), iron);
    // Hjulet og platene i sanden står stille, og tegnes i ett.
    const plates = AROUND.map((a) => { const [x, z] = [X + OUT * Math.sin(a), Z + OUT * Math.cos(a)]; return plate().translate(x, quest.game.bane.groundAt(x, z), z); });
    this.stem = new THREE.Mesh(look.join([rig().translate(X, TOP, Z), ...plates]), iron);
    this.lines.frustumCulled = this.stem.frustumCulled = false;
    this.group.add(this.cage, this.lines, this.stem);
    this.anchors = AROUND.map((a) => new Anchor(this, a, iron));
    this.anchors.forEach((a, i) => { a.broke = () => this.drop(); if (i < cut) a.skip(); });
    this.cold = new THREE.Mesh(look.join(this.anchors.filter((a) => a.state === 'kald').flatMap((a) => a.still)), iron);
    this.cold.frustumCulled = false;
    this.group.add(this.cold);
    if (out) this.raise();
    this.coconut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 9), look.prop('#5b4128', { light: [0.6, 0.5, 0.4], shine: 0.2 }));
    this.coconut.visible = false;
    this.group.add(this.coconut);
    game.sound.prepare?.('apeop-kiki', 'kjetting', 'kokos', 'kast', 'metall', 'sjimp-skrik', 'sjimp-glad', 'ras');
    // En lyskaster følger henne, så du ser hvem det er. Romvesenene vil at alle skal se.
    const spot = { at: (x, y, z, nx, ny, nz) => new Float32Array(10).map((_, i) => (i < 3 ? [0.3, 0.29, 0.3][i] + [0.62, 0.55, 0.46][i] * (0.5 + 0.5 * (0.5 * ny + 0.8 * nz)) : 0)) };
    loadApes().then((file) => {
      if (this.gone) return;
      this.kiki = new Chimp(bodyOf(file, FRIENDS[1]), spot, this.group, { x: X, z: Z, heading: 0, whole: true });
      // Blomsten har hun mistet på veien, så håret er tomt til hun er fri.
      this.kiki.root.scale.setScalar(FRIENDS[1].size);
      this.kiki.figure.uniforms.uAura.value.set(0.05, 0.045, 0.04); // så du ser henne der oppe i mørket
      game.cold = true;
    }).catch((error) => console.error(error));
  }

  noise(name, at, more) { this.game.sound.from(name, [at.x, at.y, at.z], more); }

  // Festene som står igjen, det nærmeste først.
  get left() { return this.anchors.filter((a) => a.state === 'oppe').sort((a, b) => gap(a, this.game.head) - gap(b, this.game.head)); }

  // Dit du skal nå.
  get grip() { return this.phase === 'fester' ? this.left[0]?.target.position ?? null : null; }

  get done() { return this.phase === 'ferdig'; }

  // Rett før runde tre.
  begin() {
    const { game } = this;
    if (game.shownChains) { this.raise(); this.fight.release(); return; } // du har sett det før
    this.phase = 'redd';
    const { quest, fight } = this;
    quest.finale = new Cuts(game, chained(this), () => {
      const { travelled } = game;
      game.travelled = false; // ellers kastes du ned i sanden på nytt
      game.arrive(true);
      game.travelled = travelled;
      game.shownChains = true;
      if (this.phase === 'redd') this.raise(); // filmen ble hoppet over
      fight.release();
    }, { clear: true });
  }

  // Festene gløder, og kan knuses.
  raise() {
    this.phase = 'fester';
    this.cold.visible = false;
    for (const a of this.anchors) if (a.state === 'kald') a.light();
    this.game.shudder?.(0.6, 500);
    this.say = 2.4; // når bølgen er ropt opp
  }

  // En kjetting røk. Hun synker et hakk, eller hun er fri.
  drop() {
    const { game } = this;
    this.cut++;
    this.swing = 0.14;
    this.noise('sjimp-skrik', this.cage.position, { level: 1.6, rate: 1.15, reach: 12 });
    const left = this.anchors.length - this.cut;
    if (left) { game.say(left === 2 ? '2 chains left!' : '1 chain left!', 2.5); return; }
    Object.assign(this, { phase: 'faller', held: 0, say: 0 });
  }

  update(delta) {
    const { game, cage: box } = this;
    this.time += delta;
    if (this.say > 0 && (this.say -= delta) <= 0) game.say(this.cut ? 'Break the chains!' : 'Break the 3 chains!\nFree Kiki!', 4);
    for (const a of this.anchors) a.update(delta);
    const goal = this.phase === 'faller' || this.done ? TOP + 6 : HANGS[Math.min(2, this.cut)];
    const step = THREE.MathUtils.clamp(goal - this.high, -2.6 * delta, (this.kiki && !this.free && this.phase === 'faller' ? 0 : 5) * delta);
    this.high += step;
    this.swing *= Math.exp(-delta * 0.5);
    const lean = (0.02 + this.swing) * Math.sin(this.time * 1.6);
    box.position.set(X, this.high, Z);
    box.rotation.set(0.6 * lean, 0.25 * Math.sin(this.time * 0.23), lean);
    this.lines.position.copy(box.position);
    this.lines.rotation.y = box.rotation.y;
    this.lines.scale.y = Math.max(0.05, (TOP - this.high) / this.reach);
    box.visible = this.lines.visible = this.high < TOP - 0.5;
    this.live(delta);
    this.throwing(delta);
    if (this.phase === 'faller') this.leap(delta);
  }

  // Det hun gjør mens hun henger der: filer på jernet, ser på deg og tar sikte.
  live(delta) {
    const { kiki, game, fight } = this;
    if (!kiki || this.free) return;
    const { head } = game;
    this.acted += delta;
    const { position: p } = this.cage;
    Object.assign(kiki, { x: p.x, z: p.z, ground: this.high + 0.04 });
    const scared = this.phase === 'redd' || this.swing > 0.09;
    const watching = this.act !== 'fil' || scared;
    const aim = this.mark ? this.mark.root.position : head;
    const want = Math.atan2(aim.x - kiki.x, aim.z - kiki.z);
    kiki.heading += Math.atan2(Math.sin(want - kiki.heading), Math.cos(want - kiki.heading)) * Math.min(1, delta * 5);
    const t = this.time;
    let pose;
    if (this.mark) { const back = smooth(this.acted, 0, AIMS * 0.7); pose = { look: V(aim.x, 0.8, aim.z), mood: 'brave', hands: { R: kiki.spot(-0.3, 0.75 + 0.45 * back, 0.3 - 0.4 * back), L: kiki.spot(0.4, 0.9, 0.1) } }; }
    else if (scared) pose = { look: head, mood: 'horror', hands: { L: kiki.spot(0.42, 0.95, 0.1), R: kiki.spot(-0.42, 0.95, 0.1) } };
    else if (watching) pose = { look: head, mood: 'happy', hands: { L: kiki.spot(0.42, 0.85, 0.1), R: kiki.spot(-0.38, 1.1 + 0.12 * Math.sin(t * 11), 0.42) } };
    else pose = { look: kiki.spot(0.05, 0, 0.5), mood: 'busy', nod: null, hands: { L: kiki.spot(0.12, 0.1, 0.34 + 0.12 * Math.sin(t * 13)), R: kiki.spot(-0.1, 0.1, 0.34 + 0.12 * Math.sin(t * 13)) } };
    kiki.update(delta, head, this.acting?.(kiki) ?? pose); // i en film bestemmer den hva hun gjør
    if (this.phase === 'redd') return;
    if (this.act === 'fil') { this.scrape = (this.scrape ?? 1) - delta; if (this.scrape < 0) { this.scrape = 0.5 + 0.9 * Math.random(); this.noise('knirk', p, { level: 0.5, rate: 2.2, reach: 7 }); } }
    if (!this.mark && this.acted > (this.act === 'fil' ? 6 : 2.6)) {
      this.acted = 0;
      this.act = this.act === 'fil' ? 'vink' : 'fil';
      if (this.act === 'vink' && fight.state !== 'slag') this.noise('apeop-kiki', p, { level: 1.3, reach: 10 });
    }
  }

  // Hun kaster på det nærmeste som er etter deg. Bossen bryr seg ikke.
  throwing(delta) {
    const { game, fight, kiki, nut, coconut } = this;
    if (nut) {
      nut.time += delta;
      const t = Math.min(1, nut.time / FLIES);
      const { position: to } = nut.m.root;
      coconut.position.set(mix(nut.from.x, to.x, t), mix(nut.from.y, 1.2 * nut.m.kind.size, t) + 0.9 * Math.sin(Math.PI * t), mix(nut.from.z, to.z, t));
      if (t < 1) return;
      this.nut = null;
      coconut.visible = false;
      this.noise('kokos', coconut.position, { level: 1.5, reach: 6 });
      const { m } = nut;
      if (!m.root.visible || m.sunk > 0.5 || m.away > 0) return;
      m.hunter.stun = Math.max(m.hunter.stun, STUNS);
      m.shaking = true;
      game.spark?.(coconut.position.clone(), 14);
      return;
    }
    if (this.mark) {
      if (this.acted < AIMS) return;
      this.nut = { m: this.mark, time: 0, from: kiki.spot(-0.2, 1.1, 0.35) };
      coconut.visible = true;
      this.noise('kast', this.nut.from, { level: 1.2, reach: 8 });
      Object.assign(this, { mark: null, acted: 0, act: 'vink' });
      return;
    }
    if (!kiki || !['henger', 'fester'].includes(this.phase) || this.free || fight.state !== 'slag') return;
    this.wait -= delta;
    if (this.wait > 0) return;
    const able = game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && m.tip === null && !m.kind.title && m.hunter.stun <= 0 && !m.boss);
    if (!able.length) { this.wait = 1; return; }
    this.mark = able.sort((a, b) => gap(a.hunter, game.head) - gap(b.hunter, game.head))[0];
    this.acted = 0;
    this.wait = THROWS[0] + (THROWS[1] - THROWS[0]) * Math.random();
    if (!this.told) { this.told = true; this.noise('sjimp-glad', this.cage.position, { level: 2, reach: 10 }); game.say('Kiki helps you!', 2); }
  }

  // Den siste kjettingen er av. Hun slipper seg, sparker det nærmeste monsteret og lander hos deg.
  leap(delta) {
    const { game, kiki } = this;
    const { head } = game;
    this.held += delta;
    if (this.held < 0.35) return;
    if (!this.arc) {
      this.prey = game.monsters.filter((m) => m.root.visible && m.sunk < 0.4 && m.away <= 0 && m.tip === null && gap(m.hunter, { x: X, z: Z }) < 12).sort((a, b) => gap(a.hunter, head) - gap(b.hunter, head))[0] ?? null;
      const goal = this.prey?.hunter ?? this.landing();
      this.arc = { time: 0, long: SWINGS, high: 0.9, from: V(X, this.high, Z), hit: V(goal.x, this.prey ? 0.75 : game.bane.groundAt(goal.x, goal.z), goal.z) };
      this.free = true;
      this.mark = null;
      this.noise('apeop-kiki', this.arc.from, { level: 2, reach: 12 });
    }
    const { arc, prey } = this;
    arc.time += delta;
    const t = Math.min(1, arc.time / arc.long);
    if (prey) { arc.hit.x = prey.hunter.x; arc.hit.z = prey.hunter.z; }
    if (kiki) {
      const s = t * t * (3 - 2 * t);
      Object.assign(kiki, { x: mix(arc.from.x, arc.hit.x, s), z: mix(arc.from.z, arc.hit.z, s), ground: mix(arc.from.y, arc.hit.y, t * t) + arc.high * Math.sin(Math.PI * t) });
      kiki.heading = Math.atan2(arc.hit.x - arc.from.x, arc.hit.z - arc.from.z);
      kiki.update(delta, head, { look: arc.hit, mood: 'brave', hands: { L: kiki.spot(0.4, 1.1, 0.1), R: kiki.spot(-0.4, 1.1, 0.1) } });
    }
    if (t < 1) return;
    if (!prey) { this.land(arc.hit); return; }
    this.kick(prey, arc);
    // Sparket sender henne videre bort til deg, i ett hopp til.
    const to = this.landing();
    this.prey = null;
    this.arc = { time: 0, long: BOUNCES, high: 1.3, from: arc.hit.clone(), hit: V(to.x, game.bane.groundAt(to.x, to.z), to.z) };
  }

  // Der hun lander: et stykke rett foran deg, med fri vei bort. Derfra løper hun til deg i filmen, se kikifri.js.
  landing() {
    const { head, forward: f } = this.game;
    const { friends } = this.fight;
    const ahead = Math.atan2(f.x, f.z);
    const at = (turn, far) => ({ x: head.x + far * Math.sin(ahead + turn), z: head.z + far * Math.cos(ahead + turn) });
    const good = (turn) => [0.5, 0.75, 1].every((k) => { const p = at(turn, k * LANDS); return friends.free(p.x, p.z); });
    return at([0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.2, -2.2, Math.PI].find(good) ?? 0, LANDS);
  }

  kick(prey, { from, hit: at }) {
    if (prey.away > 0) return;
    const { game } = this;
    prey.hunter.stun = Math.max(prey.hunter.stun, 3);
    prey.shove(from.x, from.z, 1.6);
    prey.shaking = true;
    this.noise('stot', at, { level: 2, reach: 8 });
    game.spark?.(at.clone(), 40);
    game.world.arena?.react('stor');
  }

  land(at) {
    const { game, fight } = this;
    const { friends } = fight;
    this.kiki?.dispose();
    this.kiki = null;
    const { head } = game;
    this.phase = 'ferdig';
    fight.freed();
    if (!friends.file) { friends.ids = [...friends.ids, 1]; return; } // figurene er ikke hentet ennå, og da kommer hun med dem
    const mate = friends.join(1, { x: at.x, z: at.z, heading: Math.atan2(head.x - at.x, head.z - at.z) });
    mate.begin('hop', { length: 1.2 });
    if (fight.quest.finale) return;
    fight.quest.finale = new FreedFilm(game, { x: at.x, z: at.z }, () => {
      const { travelled } = game;
      game.travelled = false; // du står der du sto, midt i kampen
      game.arrive(true);
      game.travelled = travelled;
      game.say('Kiki is free!', 3);
    });
  }

  dispose() {
    this.gone = true;
    for (const a of this.anchors) a.dispose();
    this.kiki?.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (!o.isSkinnedMesh) { o.geometry?.dispose(); } });
  }
}
