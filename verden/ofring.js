// Kiki skal ofres. Buret hennes henger høyt over en åpen grop i arenaen, og det senkes litt for hver bølge dere slår.
// Hun venter ikke på deg: hun filer på gulvet og kaster kokosnøtter i hodet på monstrene.
// Før den siste bølgen faller garn over Pip og Bo, buret begynner å falle, og det går opp en dør til jungelen: ONE APE MAY LEAVE.
// Kiki roper det samme som den gangen, og du husker resten. Så griper du kjettingen, og buret er tomt.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Chimp, bodyOf, loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import * as look from './flater.js';
import { pool, rays, shineAround, specks } from './portaler.js';
import { Recall } from './minne.js';
import { Shout } from './rop.js';
import { wear } from './pynt.js';
import { gap } from './smaatt.js';

export const PIT = { x: 16, y: 12 };          // ruta med gropa, se rom/arena.json
const [X, Z] = [(PIT.x + 0.5) * CELL, (PIT.y + 0.5) * CELL];
const [TOP, LOW] = [8, 3.9];   // så høyt henger gulvet i buret først, og før den siste bølgen
const [WIDE, TALL] = [1.5, 1.7];
const LONG = 26;                 // kjettingen går opp i mørket
const THROWS = [9, 14];          // sekunder mellom hver nøtt
const FLIES = 0.85;
const AIMS = 0.6;                // så lenge tar hun sikte
const STUNS = 1.8;
// Det siste valget, i sekunder.
const [NETS, SLIPS, OPENS, CRIES, RECALLS] = [0.6, 2.2, 3.2, 5, 6.6];
const FALLS = 17;                // så lenge bruker buret på å falle
const GRIP = { x: X + 2.1, z: Z + 1.9 };      // kjettingen du kan gripe henger ved siden av gropa
const [NEAR, HAND] = [1.7, 0.36];
const SWINGS = 1.7;              // og så lenge svinger hun seg
const DOOR = { x: 33, z: 47.75 };             // døra går opp i veggen bak deg
const [BROAD, HIGH] = [2.5, 2.9];

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

const rod = (a, b, r) => {
  const [p, q] = [V(...a), V(...b)];
  const g = new THREE.CylinderGeometry(r, r, p.distanceTo(q), 6);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), q.clone().sub(p).normalize()));
  return g.translate(...p.add(q).multiplyScalar(0.5).toArray());
};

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

function cage() {
  const w = WIDE / 2;
  const all = [];
  for (const [ax, az, bx, bz] of [[-w, -w, w, -w], [w, -w, w, w], [w, w, -w, w], [-w, w, -w, -w]]) {
    for (let i = 0; i < 5; i++) all.push(rod([mix(ax, bx, i / 5), 0, mix(az, bz, i / 5)], [mix(ax, bx, i / 5), TALL, mix(az, bz, i / 5)], i ? 0.014 : 0.03));
    for (const h of [0, TALL]) all.push(rod([ax, h, az], [bx, h, bz], 0.028));
    all.push(rod([ax, TALL, az], [0, TALL + 0.6, 0], 0.018));
  }
  // Gulvet er stenger, så du ser henne nedenfra. De to midterste er filt nesten over.
  for (let i = 1; i < 7; i++) all.push(rod([mix(-w, w, i / 7), 0, -w], [mix(-w, w, i / 7), 0, w], 0.016));
  return look.join([...all, ...links(0, 0, TALL + 0.65, LONG)]);
}

// Et bilde av jungelen slik du husker den, med sol mellom trærne.
function outside() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 320 });
  const pen = canvas.getContext('2d');
  const sky = pen.createLinearGradient(0, 0, 0, 320);
  for (const [t, c] of [[0, '#8fd0ee'], [0.45, '#f7efc0'], [0.62, '#b9d978'], [1, '#3d7a35']]) sky.addColorStop(t, c);
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 256, 320);
  const sun = pen.createRadialGradient(150, 110, 4, 150, 110, 130);
  sun.addColorStop(0, 'rgba(255,250,215,1)');
  sun.addColorStop(1, 'rgba(255,240,180,0)');
  pen.fillStyle = sun;
  pen.fillRect(0, 0, 256, 320);
  // Trærne: de fjerneste er lyse og disige, de nærmeste mørke.
  for (const [far, colour] of [[0, '#9dbf86'], [1, '#5f9450'], [2, '#28552b']]) {
    pen.fillStyle = colour;
    for (let i = 0; i < 9 - 2 * far; i++) {
      const x = ((i * 67 + far * 41) % 300) - 20;
      if (far === 2 && x > 60 && x < 190) continue; // stien står åpen
      const w = 5 + far * 6;
      pen.fillRect(x, 0, w, 205 + far * 22);
      for (let k = 0; k < 7; k++) { pen.beginPath(); pen.ellipse(x + w / 2 + ((k * 29) % 60) - 30, 8 + k * (8 + 3 * far), 24 + 8 * far, 11 + 4 * far, (k % 3) - 1, 0, 7); pen.fill(); }
    }
  }
  pen.fillStyle = '#c9b276';
  pen.beginPath(); pen.moveTo(120, 205); pen.lineTo(142, 205); pen.lineTo(196, 320); pen.lineTo(64, 320); pen.fill();
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

function words() {
  const canvas = Object.assign(document.createElement('canvas'), { width: 512, height: 96 });
  const pen = canvas.getContext('2d');
  pen.fillStyle = '#0c0d0c';
  pen.fillRect(0, 0, 512, 96);
  pen.strokeStyle = '#ffd36b';
  pen.lineWidth = 5;
  pen.strokeRect(6, 6, 500, 84);
  pen.fillStyle = '#ffd36b';
  pen.font = '800 46px ui-monospace, Menlo, monospace';
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillText('ONE APE MAY LEAVE', 256, 51, 470);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

export class Offering {
  // done er hvor mange bølger som er slått når du kommer.
  constructor(fight, done) {
    const { quest } = fight;
    const { game } = quest;
    Object.assign(this, { fight, quest, game, time: 0, wait: 5, sent: 0, nut: null, act: 'fil', acted: 0, phase: 'henger', clock: 0, fallen: 0, swing: 0, nets: [] });
    this.group = new THREE.Group();
    quest.group.add(this.group);
    const iron = look.prop('#4a3f36', { light: [0.62, 0.5, 0.38], shine: 0.6 });
    this.cage = new THREE.Mesh(cage(), iron);
    this.cage.frustumCulled = false;
    this.glare = look.billboards([{ place: [0, 0.9, 0, 0], size: [4.6, 4.6], tint: [0.55, 0.48, 0.34, 3] }], look.halo());
    this.cage.add(this.glare);
    this.group.add(this.cage);
    this.high = this.goal(done, 0);
    // Kjettingen du kan gripe er den andre enden av den som holder buret. Den er løs til buret faller.
    this.rope = new THREE.Mesh(look.join([...links(0, 0, 0, LONG, 0.06), new THREE.TorusGeometry(0.13, 0.026, 8, 18).translate(0, -0.18, 0)]), iron);
    this.rope.frustumCulled = false;
    this.rope.position.set(GRIP.x, 1.1, GRIP.z);
    this.group.add(this.rope);
    // Nede i gropa gløder det, og piggene står opp.
    const spikes = [];
    for (let i = 0; i < 9; i++) spikes.push(new THREE.ConeGeometry(0.13, 1.5 + (i % 3) * 0.3, 6).translate(X + ((i % 3) - 1) * 0.6, -3.2, Z + (Math.floor(i / 3) - 1) * 0.6));
    this.group.add(new THREE.Mesh(look.join(spikes), look.prop('#2b211c', { light: [1.3, 0.5, 0.16], shine: 0.7 })));
    this.group.add(look.billboards([{ place: [X, -3.4, Z, 0], size: [3.4, 3], tint: [2.6, 0.9, 0.2, 3] }, { place: [X, 0.1, Z, 0], size: [3.6, 2.6], tint: [1.3, 0.42, 0.1, 3] }], look.halo()));
    this.coconut = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 9), look.prop('#5b4128', { light: [0.6, 0.5, 0.4], shine: 0.2 }));
    this.coconut.visible = false;
    this.group.add(this.coconut);
    game.sound.prepare?.('apeop-kiki', 'kjetting', 'kokos', 'kast', 'metall', 'spenn', 'atmos-jungel', 'sjimp-skrik', 'sjimp-glad', 'port', 'ras');
    // En lyskaster følger henne, så du ser hvem det er. Romvesenene vil at alle skal se.
    const spot = { at: (x, y, z, nx, ny, nz) => new Float32Array(10).map((_, i) => (i < 3 ? [0.3, 0.29, 0.3][i] + [0.62, 0.55, 0.46][i] * (0.5 + 0.5 * (0.5 * ny + 0.8 * nz)) : 0)) };
    loadApes().then((file) => {
      if (this.gone) return;
      this.kiki = new Chimp(bodyOf(file, FRIENDS[1]), spot, this.group, { x: X, z: Z, heading: 0, whole: true });
      wear(this.kiki, FRIENDS[1].wears);
      this.kiki.root.scale.setScalar(FRIENDS[1].size);
      this.kiki.figure.uniforms.uAura.value.set(0.05, 0.045, 0.04); // så du ser henne der oppe i mørket
      game.cold = true;
    }).catch((error) => console.error(error));
  }

  // Så høyt skal buret henge når done bølger er slått, og du er kommet share inn i den neste.
  goal(done, share) { return mix(TOP, LOW, Math.min(1, (done + 0.7 * share) / 4)); }

  noise(name, at, more) { this.game.sound.from(name, [at.x, at.y, at.z], more); }

  // Kjettingen du skal gripe, så lenge buret faller.
  get grip() { return this.away && !this.held ? this.hold ??= V(GRIP.x, 1.5, GRIP.z) : null; }

  get done() { return this.phase === 'ferdig'; }

  // Alt som skjer før den siste bølgen, begynner her.
  begin() {
    const { game } = this;
    Object.assign(this, { phase: 'valg', clock: 0 });
    game.world.arena?.cheer(4);
    game.sound.once('horn');
    if (game.leftDoor) { this.again(); return; }
    this.door();
  }

  // Du har sett dette før og døde i den siste bølgen. Da er det rett på kjettingen, uten dør og minne.
  again() {
    this.trap();
    Object.assign(this, { clock: RECALLS, from: this.high, closed: true, away: true, swing: 0.09 });
    this.noise('kjetting', this.cage.position, { level: 1.8, reach: 10 });
    this.game.say('Grab the chain!', 5);
  }

  door() {
    const { game } = this;
    const g = this.exit = new THREE.Group();
    g.position.set(DOOR.x, 0, DOOR.z);
    g.rotation.y = Math.PI; // den vender inn mot sanden
    const view = new THREE.Mesh(new THREE.PlaneGeometry(BROAD, HIGH).translate(0, HIGH / 2, 0), new THREE.MeshBasicMaterial({ map: outside() }));
    const stone = look.prop('#8d7a5c', { light: [0.6, 0.48, 0.32], shine: 0.1 });
    const [w, t] = [BROAD / 2, 0.24];
    const frame = new THREE.Mesh(look.join([new THREE.BoxGeometry(t, HIGH + t, 0.4).translate(-w - t / 2, (HIGH + t) / 2, 0), new THREE.BoxGeometry(t, HIGH + t, 0.4).translate(w + t / 2, (HIGH + t) / 2, 0), new THREE.BoxGeometry(BROAD + 2 * t, t, 0.4).translate(0, HIGH + t / 2, 0)]), stone);
    // To steinplater som glir til hver sin side.
    this.leaves = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, HIGH, 0.08).translate(s * w / 2, HIGH / 2, 0.06), stone); g.add(m); return m; });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.49).translate(0, HIGH + 0.58, 0.12), new THREE.MeshBasicMaterial({ map: words() }));
    g.add(view, frame, sign);
    this.sun = shineAround([DOOR.x, 1.4, DOOR.z - 0.5, 0.4], 0.03, [1, 0.86, 0.5], { rays: rays(), pool: pool(), specks: specks() });
    this.sun.visible = false;
    this.group.add(g, this.sun);
    this.birds = game.sound.hold?.('atmos-jungel', [DOOR.x, 1.6, DOOR.z], { reach: 7 });
    this.birds?.set({ level: 0 });
    this.open = 0;
    game.cold = true;
  }

  // Garn over de som er med deg. De kommer ikke fram, og du må klare dette selv.
  trap() {
    const { friends } = this.fight;
    friends.netted = true;
    this.mesh ??= new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(0.62, 12, 6, 0, 2 * Math.PI, 0, Math.PI / 2)), new THREE.LineBasicMaterial({ color: '#b9a37a' }));
    for (const mate of friends.left) {
      mate.leave();
      const net = this.mesh.clone();
      net.position.set(mate.x, 5, mate.z);
      this.group.add(net);
      this.nets.push({ net, mate });
      this.noise('spenn', { x: mate.x, y: 2, z: mate.z }, { level: 1.4, reach: 6 });
      mate.cry('sjimp-skrik', 1.4);
    }
  }

  // Skjer dette i dette bildet?
  now(at, delta) { return this.clock >= at && this.clock - delta < at; }

  update(delta) {
    const { game, fight, cage: box } = this;
    this.time += delta;
    if (this.phase === 'valg') this.choose(delta);
    else if (this.phase === 'henger') {
      const beaten = fight.state === 'slag' ? fight.wave - 1 : fight.wave;
      const share = fight.state === 'slag' && this.many ? 1 - game.foes / this.many : 0;
      const goal = this.goal(beaten, Math.max(0, share));
      const step = THREE.MathUtils.clamp(goal - this.high, -0.55 * delta, 1.6 * delta);
      this.high += step;
      if (Math.abs(step) > 0.2 * delta) {
        this.rattle = (this.rattle ?? 0) - delta;
        if (this.rattle < 0) { this.rattle = 1.1; this.noise('kjetting', box.position, { level: 1.3, reach: 9 }); }
      }
    } else if (this.phase === 'ferdig' && this.high > -30) this.high += 6 * delta * (this.high < 20 ? 1 : 0); // det tomme buret dras opp igjen
    this.swing *= Math.exp(-delta * 0.5);
    const lean = (0.02 + this.swing) * Math.sin(this.time * 1.6);
    box.position.set(X, this.high, Z);
    box.rotation.set(0.6 * lean, 0.25 * Math.sin(this.time * 0.23), lean);
    box.visible = this.high < 19;
    this.live(delta);
    this.throwing(delta);
    for (const n of this.nets) {
      const floor = n.mate.chimp.ground;
      if (n.torn) { n.torn += delta; n.net.scale.setScalar(Math.max(0.01, 1 - n.torn * 3)); n.net.visible = n.torn < 0.3; continue; }
      n.net.position.set(n.mate.x, Math.max(floor + 0.02, n.net.position.y - 11 * delta), n.mate.z);
      n.net.scale.setScalar(1.05 * n.mate.size + 0.02 * Math.sin(this.time * 17));
    }
    if (this.exit) this.doors(delta);
  }

  // Det hun gjør i buret: filer, ser på deg og tar sikte.
  live(delta) {
    const { kiki, game, fight } = this;
    if (!kiki || this.free) return;
    const { head } = game;
    this.acted += delta;
    kiki.root.visible = this.phase !== 'ferdig' && !this.away;
    if (!kiki.root.visible) return;
    const floor = this.high + 0.03;
    const { position: p } = this.cage;
    Object.assign(kiki, { x: p.x, z: p.z, ground: floor });
    const watching = this.act !== 'fil' || this.phase === 'valg';
    const aim = this.mark ? this.mark.root.position : head;
    const want = Math.atan2(aim.x - kiki.x, aim.z - kiki.z);
    kiki.heading += Math.atan2(Math.sin(want - kiki.heading), Math.cos(want - kiki.heading)) * Math.min(1, delta * 5);
    const t = this.time;
    let pose;
    if (this.mark) { const back = smooth(this.acted, 0, AIMS * 0.7); pose = { look: V(aim.x, 0.8, aim.z), mood: 'brave', hands: { R: kiki.spot(-0.3, 0.75 + 0.45 * back, 0.3 - 0.4 * back), L: kiki.spot(0.25, 0.8, 0.42) } }; }
    else if (watching) pose = { look: head, mood: this.phase === 'valg' ? 'horror' : 'happy', hands: { L: kiki.spot(0.42, 0.72, 0.5), R: kiki.spot(-0.38, 1.1 + 0.12 * Math.sin(t * 11), 0.42) } };
    else pose = { look: kiki.spot(0.05, 0, 0.5), mood: 'busy', nod: null, hands: { L: kiki.spot(0.12, 0.1, 0.34 + 0.12 * Math.sin(t * 13)), R: kiki.spot(-0.1, 0.1, 0.34 + 0.12 * Math.sin(t * 13)) } };
    kiki.update(delta, head, pose);
    if (this.phase === 'valg') return;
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
    if (!kiki || this.phase !== 'henger' || fight.state !== 'slag') return;
    this.wait -= delta;
    if (this.wait > 0) return;
    const able = game.monsters.filter((m) => m.root.visible && m.sunk === 0 && m.away <= 0 && m.tip === null && !m.kind.title && m.hunter.stun <= 0 && !m.boss);
    if (!able.length) { this.wait = 1; return; }
    this.mark = able.sort((a, b) => gap(a.hunter, game.head) - gap(b.hunter, game.head))[0];
    this.acted = 0;
    this.wait = THROWS[0] + (THROWS[1] - THROWS[0]) * Math.random();
    if (!this.told) { this.told = true; this.noise('sjimp-glad', this.cage.position, { level: 2, reach: 10 }); game.say('Kiki helps you!', 2); }
  }

  choose(delta) {
    const { game, fight } = this;
    this.clock += delta;
    const { head } = game;
    const { position: p } = this.cage;
    if (this.now(NETS, delta)) this.trap();
    if (this.now(SLIPS, delta)) {
      this.noise('metall', p, { level: 2.2, reach: 10 });
      this.noise('kjetting', p, { level: 1.8, reach: 10 });
      game.shudder?.(0.8, 400);
      this.swing = 0.09;
      this.from = this.high;
    }
    if (this.now(OPENS, delta)) { this.noise('port', { x: DOOR.x, y: 1.5, z: DOOR.z }, { level: 1.8, reach: 9 }); this.open = 0.001; this.sun.visible = true; }
    if (this.now(CRIES, delta)) {
      this.noise('sjimp-skrik', p, { level: 2.4, rate: 1.1, reach: 14 });
      if (this.kiki) this.shout = new Shout(this.kiki.root, 1.5, 2.2);
      game.sound.listen?.(2);
    }
    if (this.now(RECALLS, delta)) {
      this.shout?.dispose();
      this.shout = null;
      this.quest.finale = new Recall(game, 'door', () => {
        const { travelled } = game;
        game.travelled = false; // ellers kastes du ned i sanden på nytt
        game.arrive(true);
        game.travelled = travelled;
        game.leftDoor = true;
        this.away = true; // da du så bort, kom hun seg ut
        game.say('Grab the chain!', 5);
      });
      return;
    }
    if (this.clock > SLIPS && !this.held) {
      const t = (this.clock - SLIPS) / FALLS;
      this.high = this.from - (this.from + 2.2) * (0.35 * t + 0.65 * t * t);
      this.rope.position.y = 1.1 + 0.9 * t + 0.04 * Math.sin(this.time * 31);
      this.rattle = (this.rattle ?? 0) - delta;
      if (this.rattle < 0) { this.rattle = 0.75; this.noise('kjetting', { x: GRIP.x, y: 1.4, z: GRIP.z }, { level: 1.2, reach: 7 }); }
      if (!this.away) return;
      this.leaving(head);
      // Hånden din på kjettingen. På skjermen holder det å gå bort til den.
      const hands = game.inVR ? game.grips?.() ?? [] : [];
      const near = game.inVR ? hands.some((h) => Math.hypot(h.position.x - GRIP.x, h.position.z - GRIP.z) < HAND && h.position.y < 2.6) : gap(GRIP, head) < NEAR;
      if (near) { this.stop(true); return; }
      if (this.clock > SLIPS + 13 && !this.reminded) { this.reminded = true; game.say('Grab the chain!', 4); }
      if (t >= 1) this.stop(false);
    }
    if (this.held) this.rescue(delta);
  }

  // Du går mot sola. Lenger enn hit kommer du ikke, for denne gangen vil du ikke.
  leaving(head) {
    if (this.closed || Math.hypot(head.x - DOOR.x, head.z - DOOR.z) > 1.7) return;
    this.closed = true;
    this.game.say('“Not this time.”', 2.4);
    this.noise('port', { x: DOOR.x, y: 1.5, z: DOOR.z }, { level: 1.8, reach: 9 });
  }

  // Buret står stille i hendene dine, eller det har truffet bunnen. Uansett er det ingen i det.
  stop(yours) {
    const { game } = this;
    Object.assign(this, { held: 0.001, yours, closed: true });
    this.noise(yours ? 'metall' : 'ras', this.cage.position, { level: 2.4, reach: 12 });
    this.noise('kjetting', { x: GRIP.x, y: 1.4, z: GRIP.z }, { level: 2, reach: 8 });
    game.shudder?.(1, yours ? 500 : 900);
    this.swing = 0.16;
    if (yours) game.world.arena?.react('stor');
  }

  // Hun kommer svingende i en kjetting ovenfra, sparker det første monsteret og lander hos deg.
  rescue(delta) {
    const { game, fight, kiki } = this;
    const { head, forward: f } = game;
    const before = this.held;
    this.held += delta;
    const at = (t) => before < t && this.held >= t;
    if (at(1.1)) fight.release();              // den siste bølgen kommer nå
    if (this.held < 2.2) return;
    if (!this.arc) {
      this.prey = game.monsters.filter((m) => m.root.visible && m.sunk < 0.4 && m.away <= 0 && m.tip === null).sort((a, b) => gap(a.hunter, head) - gap(b.hunter, head))[0] ?? null;
      if (!this.prey && this.held < 6) return;
      const l = Math.hypot(f.x, f.z) || 1;
      const goal = this.prey ? { x: this.prey.hunter.x, z: this.prey.hunter.z } : { x: head.x + (3 * f.x) / l, z: head.z + (3 * f.z) / l };
      const side = { x: -f.z / l, z: f.x / l };
      this.arc = { time: 0, from: V(goal.x + 9 * side.x, 6.5, goal.z + 9 * side.z), hit: V(goal.x, 0.75, goal.z) };
      if (kiki) { kiki.root.visible = true; this.free = true; }
      this.noise('apeop-kiki', this.arc.from, { level: 2, reach: 12 });
    }
    const { arc } = this;
    arc.time += delta;
    const t = Math.min(1, arc.time / SWINGS);
    if (!kiki) { if (t === 1) this.land(arc.hit); return; }
    const s = t * t * (3 - 2 * t);
    Object.assign(kiki, { x: mix(arc.from.x, arc.hit.x, s), z: mix(arc.from.z, arc.hit.z, s), ground: arc.hit.y + (arc.from.y - arc.hit.y) * (1 - Math.sin((s * Math.PI) / 2)) });
    kiki.heading = Math.atan2(arc.hit.x - arc.from.x, arc.hit.z - arc.from.z);
    kiki.update(delta, head, { look: arc.hit, mood: 'brave', hands: { L: kiki.spot(0.12, 1.5, 0.1), R: kiki.spot(-0.12, 1.35, 0.1) } });
    if (t < 1) return;
    this.land(arc.hit);
  }

  land(at) {
    const { game, fight, prey } = this;
    const { friends } = fight;
    if (prey) {
      prey.hunter.stun = Math.max(prey.hunter.stun, 3);
      prey.hunter.knock?.(this.arc.from.x, this.arc.from.z, 1.6);
      prey.shaking = true;
      this.noise('stot', at, { level: 2, reach: 8 });
      game.spark?.(at.clone(), 40);
      game.world.arena?.react('stor');
    }
    this.kiki?.dispose();
    this.kiki = null;
    // Hun lander mellom deg og det hun sparket.
    const { head } = game;
    const spots = [0.45, 0.3, 0.6, 0.15, 0.8].map((k) => ({ x: mix(at.x, head.x, k), z: mix(at.z, head.z, k) }));
    const spot = spots.find((s) => gap(s, head) > 1.2 && friends.free(s.x, s.z)) ?? spots.find((s) => friends.free(s.x, s.z)) ?? { x: head.x, z: head.z };
    const mate = friends.join(1, { ...spot, heading: Math.atan2(head.x - spot.x, head.z - spot.z) });
    mate.begin('beat', { length: 2 });
    mate.cry('sjimp-glad', 2);
    game.say('“What took you\nso long?”', 3.5);
    // Bo river garnet av dem.
    friends.netted = false;
    for (const n of this.nets) { n.torn = 0.001; n.mate.begin('hop', { length: 1.4 }); }
    this.phase = 'ferdig';
  }

  doors(delta) {
    const shut = this.closed || this.phase === 'ferdig';
    this.wide = THREE.MathUtils.clamp((this.wide ?? 0) + (this.open && !shut ? 0.7 : -1.1) * delta, 0, 1);
    const w = smooth(this.wide, 0, 1);
    this.leaves.forEach((m, i) => { m.visible = w < 1; m.scale.x = Math.max(0.02, 1 - 0.98 * w); m.position.x = (i ? 1 : -1) * w * 0.98 * BROAD / 2; });
    this.sun.visible = w > 0.3;
    this.birds?.set({ level: 1.4 * w });
    if (shut && !this.wide && this.held) this.shutDoor();
  }

  shutDoor() {
    this.birds?.stop();
    for (const g of [this.exit, this.sun]) { g.removeFromParent(); g.traverse((o) => { o.geometry?.dispose(); o.material?.map?.dispose(); o.material?.dispose(); }); }
    this.exit = this.sun = this.birds = null;
  }

  dispose() {
    this.gone = true;
    this.shout?.dispose();
    if (this.exit) this.shutDoor();
    this.fight.friends.netted = false;
    this.kiki?.dispose();
    this.group.removeFromParent();
    this.group.traverse((o) => { if (!o.isSkinnedMesh) { o.geometry?.dispose(); } });
  }
}
