// Lekene i lobbyen: en kasse med baller, bananer og en gummiand, en kurv på veggen, og det som ligger i krokene (kroker.js).
// Ingenting må gjøres, og ingenting kan gå galt. Ta dem med håndtaket eller avtrekkeren, kast dem, eller dytt til dem med hendene.
// Alt regnes ut i lobbyens egne mål: x er mot høyre når du ser i speilet, og z er utover i rommet.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { PingPong } from './bordtennis.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import * as look from './flater.js';
import { Corners, BLOCKS as SHOP, PROPS } from './kroker.js';
import { CHROME, CLOTH, FOOD, LACQUER, PLASTIC, WOOD, block as chamfered } from './stoffer.js';
import { STAGE as BAND, gapTo, sizeOf } from './scene.js';
import { ToyNet } from './lekenett.js';
import { LIGHT, giants } from './lobbyleker.js';
import { bonus, did } from './oppgaver.js';
import { BLOCKS } from './sofakrok.js';
import { ICE, SOFT as DIM, SUN as ON, backdrop, write } from './tavlestil.js';
import { STAGE } from './butikk.js';
import { BACKDOOR, CABINET, DECK, SHOP as STORE, HALL, OPENING, WARDROBE, beside } from './plantegning.js';

// Hele lobbyen med portalhallen, garderoben og soldekket. Veggene inne i dette er i SOLID.
const ROOM = { min: new THREE.Vector3(-2.96, 0, WARDROBE.z[0] + 0.1), max: new THREE.Vector3(HALL.x[1] - 0.04, 2.25, DECK.x[1] - 10.05) };
const wall = (x0, x1, z0, z1) => new THREE.Box3(new THREE.Vector3(x0, -1, z0), new THREE.Vector3(x1, 3, z1));
// Rundt soldekket: endeveggen bak stua, veggen ved siden av døra, og veggen bak plantene. Døra er for seg, se dekkdor.js.
const AFT = [wall(-4, 5.04, HALL.z[1] - 0.05, 35), wall(7, 14, HALL.z[1] - 0.05, HALL.z[1] + 0.25), wall(4, 7.05, DECK.bay.x[1] - 10.05, 35)];
export const HATCH = wall(5, 7, HALL.z[1] - 0.05, HALL.z[1] + 0.15);
const SOLID = [...AFT, wall(-3, 5.04, WARDROBE.z[0], 0.12), wall(4.96, 5.04, 0, OPENING.z[0]), wall(4.96, 5.04, OPENING.z[1], BACKDOOR.z[0]), wall(5, WARDROBE.door.x[0], HALL.z[0] - 0.04, HALL.z[0] + 0.04), wall(WARDROBE.door.x[1], 13, HALL.z[0] - 0.04, HALL.z[0] + 0.04)];
export const CRATE = new THREE.Vector3(4.4, 0, 0.55);   // midten av kassa
export const [CW, CD, CH] = [0.46, 0.34, 0.3];  // halve bredden, halve dybden og høyden
export const FLOOR = 0.13;            // bunnen i kassa er hevet, så du når dem
export const HOOP = new THREE.Vector3(4.46, 1.42, 1.3); // midten av ringen
const RING = 0.25;
export const FALL = 8;
const POWER = 1.2;             // kastet går litt lenger enn hånden din skulle tilsi
const FASTEST = 11;            // meter i sekundet
const GRAB = 0.2;              // så nær må håndflaten være, utenom lekens egen størrelse
const EARLY = 0.35;            // sekunder du kan ha lukket hånden før du når fram
const SLAP = 2;                // så fort må hånden gå før den dytter, ellers ruller leken unna når du skal ta den
const NEAR = 1.9;              // og så nær du må være på skjermen
const AIM = 0.24;              // så skjevt kan du kaste og fortsatt få litt hjelp til å treffe, i radianer
const LOST = 25;               // sekunder før en leke som ligger langt unna, er tilbake i kassa

const [v, w, n] = Array.from({ length: 3 }, () => new THREE.Vector3());
const turn = new THREE.Quaternion();
const euler = new THREE.Euler();
const grip = new THREE.Matrix4();

// fine er hvor mange biter formen er delt i. De store lekene har flere, ellers ser man kantene.
const bananaOf = (fine) => () => {
  const line = new THREE.CatmullRomCurve3([[-0.13, 0.045], [-0.085, 0], [0, -0.03], [0.085, 0], [0.135, 0.055]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const [long, round] = [24 * fine, 10 * fine];
  const g = new THREE.TubeGeometry(line, long, 1, round);
  const at = g.attributes.position;
  for (let k = 0; k < at.count; k++) {
    const t = Math.floor(k / (round + 1)) / long;
    const p = line.getPointAt(t);
    const [a, b, c] = [at.getX(k) - p.x, at.getY(k) - p.y, at.getZ(k)];
    // En banan er ikke rund, men har fem kanter som er avrundet. Den er tynn i stilken og butt i den andre enden.
    const ridge = 1 + 0.055 * Math.cos(5 * Math.atan2(c, Math.hypot(a, b) * Math.sign(b || 1)));
    const r = (t > 0.93 ? 0.009 + 0.012 * ((1 - t) / 0.07) : 0.006 + 0.03 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.9)) ** 0.6) * ridge;
    at.setXYZ(k, p.x + a * r, p.y + b * r, c * r);
  }
  g.computeVertexNormals();
  const cap = (t, r) => { const p = line.getPointAt(t); return paint(new THREE.SphereGeometry(r, 12, 8).translate(p.x, p.y, p.z), '#4d3a16', 0.1, FOOD); };
  return [paint(g, (x) => (Math.abs(x) > 0.126 ? '#5a4218' : Math.abs(x) > 0.112 ? '#c9b52a' : '#ffcf2a'), 0.06, FOOD), cap(0, 0.0095), cap(1, 0.0095)];
};
const banana = bananaOf(1);

const striped = (r, colours, bands) => [paint(new THREE.SphereGeometry(r, 48, 24), (x, y, z) => (Math.abs(y) > r * 0.94 ? colours[0] : colours[Math.floor((Math.atan2(z, x) / (2 * Math.PI) + 0.5) * bands) % colours.length]), 0.04, PLASTIC)];

const duckOf = (fine) => () => {
  const yellow = '#ffd21f';
  const ball = (r, w = 20) => new THREE.SphereGeometry(r, w * fine, Math.round(w * 0.65) * fine);
  // Kroppen er rund foran og svinger opp i en stjert bak.
  const body = ball(0.075, 24).scale(1, 0.78, 1.25);
  const at = body.attributes.position;
  for (let i = 0; i < at.count; i++) { const back = Math.max(0, -at.getZ(i) - 0.03) / 0.064; at.setXYZ(i, at.getX(i) * (1 - 0.45 * back), at.getY(i) + 0.052 * back * back, at.getZ(i) * (1 + 0.16 * back)); }
  body.computeVertexNormals();
  const parts = [paint(body.translate(0, -0.02, 0), yellow, 0.03, PLASTIC), paint(ball(0.05).translate(0, 0.07, 0.045), yellow, 0.03, PLASTIC)];
  // Nebbet har en over- og en underdel som er litt åpen.
  parts.push(paint(ball(0.024, 14).scale(1.15, 0.34, 1.25).rotateX(-0.16).translate(0, 0.066, 0.1), '#f07a1a', 0, PLASTIC));
  parts.push(paint(ball(0.02, 12).scale(1.05, 0.3, 1.1).rotateX(0.2).translate(0, 0.055, 0.096), '#cf5a10', 0, PLASTIC));
  for (const s of [-1, 1]) {
    parts.push(paint(ball(0.0105, 10).scale(0.8, 1.15, 0.8).translate(s * 0.0225, 0.085, 0.0855), '#17130c', 0, PLASTIC));
    parts.push(paint(ball(0.0033, 6).translate(s * 0.0225 + 0.003, 0.0905, 0.0937), '#ffffff', 0, PLASTIC));
    // Vingen ligger inntil og ender i en spiss.
    const wing = ball(0.04, 16).scale(0.32, 0.68, 1.25);
    const w = wing.attributes.position;
    for (let i = 0; i < w.count; i++) { const back = Math.max(0, -w.getZ(i)) / 0.05; w.setY(i, w.getY(i) * (1 - 0.5 * back) + 0.022 * back * back); }
    wing.computeVertexNormals();
    parts.push(paint(wing.translate(s * 0.07, -0.008, -0.005), '#f2bd12', 0.03, PLASTIC));
  }
  return parts;
};
const duck = duckOf(1);
export const LARGE = { duck: duckOf(2), banana: bananaOf(2) }; // til dem som er fem ganger så store og mer

// r er størrelsen, spring hvor høyt den spretter, og air hvor mye lufta bremser.
export const TOYS = [
  { make: () => striped(0.1, ['#d8402e', '#f4ead2'], 6), r: 0.1, spring: 0.78, voice: 'ball' },
  { make: () => striped(0.17, ['#f4ead2', '#e2432f', '#f4ead2', '#2b7fd0', '#f4ead2', '#f3b921'], 12), r: 0.17, spring: 0.72, air: 1.1, voice: 'ball' },
  { make: () => striped(0.075, ['#37b36b', '#d7f25a'], 4), r: 0.075, spring: 0.88, voice: 'ball' },
  { make: banana, r: 0.055, spring: 0.3, voice: 'banan' },
  { make: banana, r: 0.055, spring: 0.3, voice: 'banan' },
  { make: duck, r: 0.075, spring: 0.5, voice: 'and' },
];
const PLANKS = { x: BAND.x, z: BAND.z, wide: BAND.wide, deep: BAND.long, high: BAND.high }; // gulvet på scenen
const HOMES = [[-0.28, 0.12], [0.22, 0.1], [-0.05, -0.18], [-0.32, -0.14], [0.02, 0.16], [0.3, -0.2]];

// Det som står i veien: midten og halve størrelsen.
const block = (x, y, z, a, b, c) => new THREE.Box3(new THREE.Vector3(x - a, y - b, z - c), new THREE.Vector3(x + a, y + b, z + c));

export class Toys {
  // lobby har gruppen alt ligger i. table er hvor langt ut bordet står.
  constructor(lobby, table) {
    const { game, group } = lobby;
    Object.assign(this, { game, group, lobby, score: 0, theirs: 0, shown: '', clicked: false });
    this.was = { L: true, R: true };
    this.shut = { L: 9, R: 9 };
    this.held = { L: null, R: null };
    this.trail = { L: [], R: [] };
    this.room = new THREE.Box3(ROOM.min.clone().subScalar(0.2), ROOM.max.clone().addScalar(0.2));
    this.toys = [...TOYS, ...PROPS, ...giants({ ball: TOYS[1], banana: { ...TOYS[3], make: LARGE.banana }, duck: { ...TOYS[5], make: LARGE.duck } })].map((kind, i) => {
      const mesh = new THREE.Mesh(mergeGeometries(kind.make()), roomPaint());
      mesh.userData.loose = true; // se bakvegg.js
      group.add(mesh);
      return { ...kind, i, mesh, at: mesh.position, speed: new THREE.Vector3(), spin: new THREE.Vector3(), rest: 0, quiet: 0, last: 0 };
    });
    for (const t of this.toys) this.home(t);
    const stage = beside(STORE, STAGE.x, 0.45);
    this.boxes = [
      block(0, 0.42, table, 0.75, 0.05, 1.5), block(-0.78, 0.13, table, 0.2, 0.13, 1), block(0.78, 0.13, table, 0.2, 0.13, 1),
      block(-2.7, 1.05, 1.7, 0.28, 1.05, 0.38),
      block(stage.x, 0.6, stage.z, 0.45, 0.6, STAGE.wide / 2), ...BLOCKS.map((b) => block(b.x, b.high / 2, b.z, b.wide / 2, b.high / 2, b.deep / 2)),
      block(CABINET.x, 1.07, CABINET.z - 0.05, 0.95, 1.07, 0.05), ...[...SHOP, PLANKS].map((b) => block(b.x, b.high / 2, b.z, b.wide / 2, b.high / 2, b.deep / 2)), block(4.93, HOOP.y + 0.3, HOOP.z, 0.05, 0.36, 0.5),
      ...[-1, 1].map((s) => block(CRATE.x + s * CW, CH / 2, CRATE.z, 0.02, CH / 2, CD)), ...[-1, 1].map((s) => block(CRATE.x, CH / 2, CRATE.z + s * CD, CW, CH / 2, 0.02)), block(CRATE.x, FLOOR / 2, CRATE.z, CW, FLOOR / 2, CD),
    ];
    this.build();
    this.corners = new Corners(this);
    this.net = new ToyNet(this);
    this.pong = new PingPong(this);
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement) this.clicked = true; };
    addEventListener('mousedown', this.click);
    this.key = (e) => { if (e.code === 'KeyE' && !e.repeat && !e.metaKey && !e.ctrlKey && game.running && !game.light) this.threw = true; };
    addEventListener('keydown', this.key);
  }

  // Lokket er på kassa.
  close() {
    this.closed = true;
    this.pong.close();
    for (const t of this.toys) t.mesh.removeFromParent();
  }

  home(t) {
    if (t.home ?? t.den) t.at.set(...(t.home ?? t.den));
    else { const [x, z] = HOMES[t.i]; t.at.set(CRATE.x + x, FLOOR + t.r + 0.01, CRATE.z + z); }
    t.speed.set(0, 0, 0);
    t.spin.set(0, 0, 0);
    t.mesh.quaternion.setFromEuler(new THREE.Euler(0, t.turn ?? t.i * 1.7, t.lean ?? t.roll ?? 0));
    t.eaten = t.quiet = 0;
    t.mesh.scale.set(...sizeOf(t));
    t.rest = t.hangs || t.den ? 1 : 0; // det som henger i et stativ, faller ikke
  }

  // Apene i lobbyen tar og kaster også. who er navnet på den som holder, og den flytter leken selv.
  lend(who, t) {
    this.held[who] = t;
    t.mine = false; // apene er bare hos deg
    t.rest = t.quiet = 0;
    t.speed.set(0, 0, 0);
  }

  drop(who, speed = null, sure = false) {
    const t = this.held[who];
    if (!t) return;
    delete this.held[who];
    t.by = who;
    t.speed.set(0, 0, 0);
    if (!speed) return;
    t.speed.copy(speed);
    t.sure = sure;
    t.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
  }

  // Hvem som har den, om noen: L og R er hendene dine.
  holder(t) { return Object.keys(this.held).find((k) => this.held[k] === t) ?? null; }

  // Det linja nederst på skjermen skal vise når du holder noe eller ser på noe, se tastatur.js.
  get keys() {
    const t = this.held.R;
    if (t && this.aim) return [['CLICK', this.aim]];
    if (t) return [...(t.food ? [['CLICK', 'Eat']] : t.verb ? [['CLICK', t.verb]] : t.stick ? [['CLICK', 'Drum']] : []), [t.food || t.home && t.voice !== 'panne' ? 'E' : 'CLICK', 'Throw']];
    return this.aim ? [['CLICK', this.aim]] : null;
  }

  // Kassa, kurven og skyggene.
  build() {
    const parts = [];
    let plank = 0;
    const wood = () => ['#7a5430', '#6a4727', '#735030', '#614022'][plank % 4];
    const put = (size, place, colour = wood, stuff = WOOD) => parts.push(paint(chamfered(...size, 0.006).translate(...place), typeof colour === 'function' ? colour(plank++) : colour, 0.12, stuff));
    for (const s of [-1, 1]) for (const y of [0.065, 0.2]) {
      put([0.025, 0.115, CD * 2], [CRATE.x + s * CW, y, CRATE.z]);
      put([CW * 2, 0.115, 0.025], [CRATE.x, y, CRATE.z + s * CD]);
    }
    put([CW * 2, 0.02, CD * 2], [CRATE.x, FLOOR - 0.01, CRATE.z], '#4c3620');
    for (const a of [-1, 1]) for (const b of [-1, 1]) put([0.05, 0.29, 0.05], [CRATE.x + a * (CW - 0.01), 0.145, CRATE.z + b * (CD - 0.01)], '#4c5c60', LACQUER);
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const y of [0.04, 0.09, 0.175, 0.225]) parts.push(paint(new THREE.SphereGeometry(0.007, 8, 5).translate(CRATE.x + a * (CW - 0.06), y, CRATE.z + b * (CD + 0.0135)), '#c9ced2', 0, CHROME)); // spikerne
    // Kurven: plate, ring og et nett av tau.
    const back = 4.93;
    put([0.04, 0.72, 1], [back, HOOP.y + 0.3, HOOP.z], '#3a4346', LACQUER);
    parts.push(paint(new THREE.TorusGeometry(RING, 0.017, 8, 36).rotateX(Math.PI / 2).translate(...HOOP), '#ff6a1f', 0.03, LACQUER));
    put([back - HOOP.x - RING, 0.03, 0.12], [(back + HOOP.x + RING) / 2, HOOP.y - 0.005, HOOP.z], '#ff6a1f', LACQUER);
    const cord = (points) => parts.push(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 8, 0.006, 4), '#e9e0c8', 0, CLOTH));
    const on = (a, y) => { const r = RING * (1 - 0.42 * y); return new THREE.Vector3(HOOP.x + r * Math.cos(a), HOOP.y - 0.34 * y, HOOP.z + r * Math.sin(a)); };
    for (let i = 0; i < 12; i++) for (const s of [-1, 1]) cord([0, 0.35, 0.7, 1].map((y) => on((i * Math.PI) / 6 + s * y * 0.78, y)));
    this.set = new THREE.Mesh(mergeGeometries(parts), roomPaint());
    this.group.add(this.set);

    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 176 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.6), new THREE.MeshBasicMaterial({ map: this.map }));
    sign.rotation.y = -Math.PI / 2;
    sign.position.set(back - 0.022, HOOP.y + 0.31, HOOP.z);
    this.group.add(sign);
    this.draw();

    this.shade = look.contacts([...this.toys.map((t) => ({ at: [0, 0.014, 0], wide: [t.r, t.r] })), { at: [0, 0.013, 0], wide: [0.7, 0.7] }, { at: [0, 0.013, 0], wide: [0, 0] }]); // den siste er bordtennisballen
    this.group.parent?.add(this.shade);
    v.copy(CRATE).setY(0.013).applyMatrix4(this.group.matrixWorld);
    this.shade.geometry.attributes.place.setXYZ(this.toys.length, v.x, v.y, v.z);
  }

  draw() {
    const now = `${this.score} ${this.theirs}`;
    if (this.shown === now) return;
    this.shown = now;
    backdrop(this.pen, 256, 176, ICE);
    write(this.pen, String(this.score), 128, this.theirs ? 112 : 96, this.theirs ? 100 : 120, this.score ? ON : DIM, { align: 'center', weight: 800 });
    if (this.theirs) write(this.pen, `APES ${this.theirs}`, 128, 30, 28, DIM, { align: 'center', weight: 700 });
    this.map.needsUpdate = true;
  }

  pads() {
    const out = { L: false, R: false };
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) {
      const side = { left: 'L', right: 'R' }[s.handedness];
      if (side) out[side] = Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
    }
    return out;
  }

  // Med ballongene i hånden hopper du høyt og daler sakte ned.
  float(here) {
    const { arms } = this.game;
    const on = here && ['L', 'R'].some((s) => this.held[s]?.lifts);
    if (arms && on !== Boolean(this.floats)) { this.floats = on; arms.pull = on ? LIGHT : 1; }
  }

  // Kalles i hvert bilde når hendene er på plass. here er om du er i lobbyen.
  carry(delta, hands, camera, here) {
    if (!this.group.visible || this.closed) { this.clicked = this.threw = false; this.float(false); return; }
    if (!this.shade.parent) this.group.parent?.add(this.shade);
    const { game } = this;
    const dt = Math.min(delta, 0.05);
    const inside = (p, out) => this.group.worldToLocal(out.copy(p));
    const head = inside(game.head, new THREE.Vector3());
    const hitters = [];
    const palms = {};
    if (game.inVR) {
      const down = this.pads();
      for (const side of ['L', 'R']) {
        const hand = hands[side];
        const busy = this.lobby.hammer?.side === side || (side === 'R' && game.sword?.owned);
        if (!hand || !here || busy) { this.release(side, false); this.trail[side].length = 0; this.was[side] = true; continue; }
        const palm = inside(v.copy(hand.position).addScaledVector(hand.direction, 0.09), new THREE.Vector3());
        palms[side] = palm;
        const trail = this.trail[side];
        trail.push({ at: palm, left: delta });
        while (trail.length > 7) trail.shift();
        const t = this.held[side];
        this.shut[side] = down[side] ? (this.was[side] ? this.shut[side] + delta : 0) : 9;
        if (t) {
          hand.hold = 1;
          t.at.copy(palm);
          if (t.giant) this.bear(t, w.copy(hand.direction));
          this.point(t, w.copy(hand.direction).applyQuaternion(this.group.quaternion.clone().invert()), hand.up);
          if (!down[side]) this.release(side, true, head);
        } else if (this.shut[side] < EARLY) {
          const near = this.toys.map((o) => [o, gapTo(o, (p) => p.distanceTo(palm))]).filter(([o, off]) => o !== this.held.L && o !== this.held.R && off < GRAB + o.r).sort((a, b) => a[1] - b[1])[0]?.[0];
          if (near) this.take(side, near);
        } else if (trail.length > 2) hitters.push({ at: palm, r: 0.075, side, speed: this.pace(trail, 2) });
        this.was[side] = down[side];
      }
      const { side, model } = this.lobby.hammer ?? {};
      if (side && here) { // hammeren er også et balltre
        const at = inside(v.set(0, 0.57, 0).applyQuaternion(model.quaternion).add(model.position), new THREE.Vector3());
        if (this.bat) hitters.push({ at, r: 0.17, side, speed: at.clone().sub(this.bat).divideScalar(Math.max(delta, 0.001)) });
        this.bat = at;
      } else this.bat = null;
    } else {
      const t = this.held.R;
      if (t) {
        inside(v.set(0.22, -0.2, -0.5).applyMatrix4(camera.matrixWorld), t.at);
        if (t.giant) this.bear(t, w.copy(game.forward));
        if (t.home) this.point(t, w.copy(game.forward).applyQuaternion(this.group.quaternion.clone().invert()));
      }
      // På skjerm: et klikk tar det du ser på, eller bruker det du holder. E kaster. Slik går alt med styreflate.
      this.aim = null;
      if (t && !here) this.release('R', false);
      else if (here) {
        const back = this.group.quaternion.clone().invert();
        const ray = new THREE.Ray(head, w.copy(game.forward).applyQuaternion(back).clone());
        const drum = this.corners.aimed(head, ray, t);
        const past = drum ? ray.distanceToPoint(v.set(drum.x, drum.y, drum.z)) : Infinity; // det du ser rettest på, gjelder
        const near = t ? null : this.toys.map((o) => [o, gapTo(o, (p) => ray.distanceToPoint(p))]).filter(([o, off]) => o.at.distanceTo(head) < NEAR && off < Math.min(past, o.r + 0.1)).sort((a, b) => a[1] - b[1])[0]?.[0];
        this.aim = near ? 'Take' : drum ? drum.verb ?? 'Drum' : null;
        if (this.clicked && drum && !near) this.corners.hit(drum.i, 0.8, true);
        else if (this.clicked && t && this.corners.use(t)) { /* maten er spist, eller du sang */ } else if (t && (this.threw || (this.clicked && !t.stick))) {
          this.held.R = null;
          this.net.touch(t);
          t.by = 'you';
          t.speed.copy(game.forward).multiplyScalar(6).add(v.set(0, 2.4, 0)).applyQuaternion(back);
          this.toss(t);
        } else if (near && (this.clicked || this.threw)) this.take('R', near);
      }
    }
    this.threw = false;
    this.clicked = false;
    this.float(here);
    this.corners.update(delta, palms, head);
    this.net.update(delta);
    this.pong.update(delta, head);
    this.hitters = hitters;
    this.pushed = this.wasAt ? Math.hypot(head.x - this.wasAt.x, head.z - this.wasAt.z) / Math.max(dt, 0.001) : 0;
    this.wasAt = { x: head.x, z: head.z };
    const held = Object.values(this.held);
    const steps = Math.ceil(dt / 0.012);
    for (const t of this.toys) if (!held.includes(t)) {
      for (const h of hitters) this.bump(t, h);
      this.kick(t, head);
      if (!t.rest) for (let i = 0; i < steps; i++) this.move(t, dt / steps);
      t.quiet = t.at.distanceTo(head) > 2.5 && t.at.distanceTo(t.home ?? t.den ? v.set(...(t.home ?? t.den)) : CRATE) > 0.8 ? t.quiet + dt : 0;
      if (t.quiet > LOST) { this.home(t); if (!t.hangs && !t.den) t.rest = 0; }
      if (t.home) this.settle(t, dt);
    }
    this.apart(held);
    const { place } = this.shade.geometry.attributes;
    const { shape } = this.shade.geometry.attributes;
    this.toys.forEach((t, i) => {
      v.copy(t.at).setY(this.under(t)).applyMatrix4(this.group.matrixWorld);
      place.setXYZ(i, v.x, v.y, v.z);
      const s = t.r * 1.25 * Math.max(0.25, 1 - 0.45 * (t.at.y - t.r - this.under(t)));
      shape.setXYZW(i, s, s, 0, 0);
    });
    place.needsUpdate = shape.needsUpdate = true;
  }

  // Det store ligger foran hånda, ikke inni den, og ballongene henger over.
  bear(t, way) {
    if (t.lifts) { t.at.y += 0.42; return; }
    t.at.addScaledVector(way.applyQuaternion(turn.copy(this.group.quaternion).invert()), t.r - 0.04);
  }

  // Slik ligger den i hånda. Maten holdes rett, og resten peker dit hånda peker.
  point(t, way, up = null) {
    if (t.racket && up) { // racketen følger hånda når den vris
      n.copy(up).applyQuaternion(turn.copy(this.group.quaternion).invert());
      const side = n.cross(way).normalize();
      if (side.lengthSq() > 0.5) t.mesh.quaternion.setFromRotationMatrix(grip.makeBasis(side, v.copy(way).cross(side), way));
      return;
    }
    if (t.lifts) { t.mesh.quaternion.identity(); return; }
    if (t.level) way.setY(0);
    if (way.lengthSq() < 1e-4) return;
    if (t.home) t.mesh.quaternion.setFromEuler(euler.set(-Math.asin(THREE.MathUtils.clamp(way.y / way.length(), -1, 1)), Math.atan2(way.x, way.z), 0, 'YXZ'));
    else t.mesh.quaternion.copy(turn.setFromUnitVectors(n.set(0, 0, 1), way));
  }

  // Ting med flat bunn legger seg flatt når de stopper.
  settle(t, dt) {
    if (t.speed.length() > 0.8 || (t.lean && this.racked(t))) return; // gitaren henger på skrå i stativet
    w.set(0, 0, 1).applyQuaternion(t.mesh.quaternion);
    t.mesh.quaternion.slerp(turn.setFromEuler(euler.set(t.lean ? -Math.PI / 2 : 0, t.lean ? this.yawOf(t) : Math.atan2(w.x, w.z), t.roll ?? 0, 'YXZ')), Math.min(1, dt * 12));
  }

  // Gitaren legger seg på ryggen, og halsen peker dit den pekte.
  yawOf(t) {
    n.set(1, 0, 0).applyQuaternion(t.mesh.quaternion);
    return Math.atan2(-n.z, n.x);
  }

  // Ligger den i kassa? Der skal hånden ta den, ikke slå den ut.
  crated(t) { return Math.abs(t.at.x - CRATE.x) < CW && Math.abs(t.at.z - CRATE.z) < CD && t.at.y < 0.6; }

  // Henger den i stativet sitt? Da velter den ikke når du går forbi eller vifter.
  racked(t) { return Boolean(t.hangs && t.rest) && t.at.distanceTo(v.set(...t.home)) < 0.02; }

  // Høyden på det skyggen faller på.
  under(t) {
    const onTable = Math.abs(t.at.x) < 0.75 && t.at.y > 0.46 && Math.abs(t.at.z - (this.boxes[0].min.z + this.boxes[0].max.z) / 2) < 1.5;
    const desk = [...SHOP, PLANKS].find((b) => t.at.y > b.high && Math.abs(t.at.x - b.x) < b.wide / 2 && Math.abs(t.at.z - b.z) < b.deep / 2);
    return desk ? desk.high + 0.006 : onTable ? 0.475 : this.crated(t) ? FLOOR + 0.006 : 0.014;
  }

  // Farten til hånden, der den raskeste delen av svingen gjelder, for man slipper ofte litt sent.
  pace(trail, from = 0) {
    const best = new THREE.Vector3();
    for (let i = Math.max(2, trail.length - (from || 9)); i < trail.length; i++) {
      const s = w.copy(trail[i].at).sub(trail[i - 2].at).divideScalar(Math.max(trail[i].left + trail[i - 1].left, 0.001));
      if (s.length() > best.length()) best.copy(s);
    }
    return best;
  }

  take(side, t) {
    delete this.held[this.holder(t)]; // du kan også ta den fra en ape
    this.held[side] = t;
    this.net.touch(t);
    this.shut[side] = 9;
    t.rest = 0;
    t.quiet = 0;
    this.trail[side].length = 0;
    this.game.shudder?.(0.4, 40, side);
    this.voice(t, 0.7);
  }

  release(side, thrown) {
    const t = this.held[side];
    if (!t) return;
    this.held[side] = null;
    t.speed.set(0, 0, 0);
    t.by = 'you';
    t.free = this.lobby.time + 0.3; // hånden som slapp, skal ikke dytte til den etterpå
    if (!thrown) return;
    t.speed.copy(this.pace(this.trail[side])).multiplyScalar(POWER);
    this.toss(t);
  }

  toss(t) {
    if (t.speed.length() > FASTEST) t.speed.setLength(FASTEST);
    if (t.speed.length() < 1.6) return;
    t.spin.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(14);
    this.game.sound?.once('kast');
    // Er kastet på vei mot kurven, rettes det litt inn.
    const [dx, dz] = [HOOP.x - t.at.x, HOOP.z - t.at.z];
    const far = Math.hypot(dx, dz);
    const flat = Math.hypot(t.speed.x, t.speed.z);
    const off = Math.abs(Math.atan2(dx * t.speed.z - dz * t.speed.x, dx * t.speed.x + dz * t.speed.z));
    if (far < 0.35 || far > 6 || flat < 1 || t.speed.y < 0 || off > AIM) return;
    const rise = HOOP.y + 0.05 - t.at.y;
    const best = Math.sqrt(FALL * (rise + Math.hypot(rise, far))); // den minste farten som når fram
    const quick = THREE.MathUtils.clamp(t.speed.length(), best * 1.04, best * 1.3);
    if (t.speed.length() < best * 0.62 || t.speed.length() > best * 2) return;
    const up = Math.atan((quick * quick + Math.sqrt(Math.max(0, quick ** 4 - FALL * (FALL * far * far + 2 * rise * quick * quick)))) / (FALL * far));
    t.speed.set((dx / far) * quick * Math.cos(up), quick * Math.sin(up), (dz / far) * quick * Math.cos(up));
    t.sure = true; // og da skal lufta ikke bremse
  }

  // En hånd dytter til en leke.
  bump(t, h) {
    const gap = n.copy(t.at).sub(h.at).length();
    if (h.speed.length() < SLAP || this.crated(t) || this.racked(t) || this.lobby.time < (t.free ?? 0) || gap > t.r + h.r || gap < 1e-4) return;
    n.divideScalar(gap);
    const into = h.speed.dot(n) - t.speed.dot(n);
    t.at.addScaledVector(n, t.r + h.r - gap);
    this.net.touch(t);
    t.rest = 0;
    if (into < 0.25) return;
    t.speed.addScaledVector(n, Math.min(9, into * 1.35));
    t.spin.set(n.z, 0, -n.x).multiplyScalar(into * 4);
    this.game.shudder?.(Math.min(0.8, 0.15 + into * 0.12), 40, h.side);
    this.voice(t, Math.min(1, into / 4));
  }

  // Kroppen din dytter det som ligger på gulvet.
  kick(t, head) {
    if (t.at.y > 0.6) return;
    const [dx, dz] = [t.at.x - head.x, t.at.z - head.z];
    const far = Math.hypot(dx, dz);
    const fast = this.pushed;
    if (far > 0.26 + t.r || far < 1e-3 || fast < 0.3) return;
    if (this.crated(t) || this.racked(t)) return;
    const push = Math.min(5, fast * 1.25);
    if ((t.speed.x * dx + t.speed.z * dz) / far > push) return;
    t.speed.set((dx / far) * push, Math.max(t.speed.y, 0.25 * push), (dz / far) * push);
    t.rest = 0;
    this.net.touch(t);
    this.voice(t, Math.min(0.8, push / 5));
  }

  move(t, dt) {
    const { at, speed } = t;
    const before = at.y;
    speed.y -= (t.lifts ? -1.6 : FALL) * dt;
    if (t.lifts) { t.spin.set(0, 0, 0); t.mesh.quaternion.slerp(turn.identity(), Math.min(1, 5 * dt)); if (at.y > ROOM.max.y - t.r - 0.01 && speed.length() < 0.25) { speed.set(0, 0, 0); t.rest = 1; } } // under taket blir den hengende
    if (t.air && !t.sure) speed.multiplyScalar(Math.exp(-t.air * 0.5 * dt));
    at.addScaledVector(speed, dt);
    // Gjennom ringen, ovenfra.
    if (before >= HOOP.y && at.y < HOOP.y && Math.hypot(at.x - HOOP.x, at.z - HOOP.z) < RING) this.goal(t);
    // Veggene, gulvet og taket.
    for (const axis of ['x', 'y', 'z']) {
      const [low, high] = [ROOM.min[axis] + t.r, ROOM.max[axis] - t.r];
      if (at[axis] < low) { at[axis] = low; this.bounce(t, n.set(0, 0, 0).setComponent('xyz'.indexOf(axis), 1)); }
      if (at[axis] > high) { at[axis] = high; this.bounce(t, n.set(0, 0, 0).setComponent('xyz'.indexOf(axis), -1)); }
    }
    for (const b of [...this.boxes, ...SOLID, ...(this.lobby.hatch?.open ? [] : [HATCH])]) {
      b.clampPoint(at, v);
      const gap = v.distanceTo(at);
      if (gap >= t.r) continue;
      if (gap < 1e-5) { at.y = b.max.y + t.r; this.bounce(t, n.set(0, 1, 0)); continue; }
      n.copy(at).sub(v).divideScalar(gap);
      at.addScaledVector(n, t.r - gap);
      this.bounce(t, n);
    }
    // Kanten av ringen.
    const out = Math.hypot(at.x - HOOP.x, at.z - HOOP.z);
    if (out > 1e-3 && Math.abs(at.y - HOOP.y) < 0.3 && !t.sure) {
      v.set(HOOP.x + ((at.x - HOOP.x) / out) * RING, HOOP.y, HOOP.z + ((at.z - HOOP.z) / out) * RING);
      const gap = v.distanceTo(at);
      if (gap < t.r * 0.8 && gap > 1e-4) { n.copy(at).sub(v).divideScalar(gap); at.addScaledVector(n, t.r * 0.8 - gap); this.bounce(t, n); }
    }
    const spin = t.spin.length();
    if (spin > 0.05) t.mesh.quaternion.premultiply(turn.setFromAxisAngle(n.copy(t.spin).divideScalar(spin), spin * dt));
  }

  bounce(t, normal) {
    const into = -t.speed.dot(normal);
    if (into <= 0) return;
    t.sure = false;
    const spring = into > 0.5 ? t.spring : 0;
    t.speed.addScaledVector(normal, into * (1 + spring));
    if (into > 0.7) this.voice(t, Math.min(1, into / 6));
    if (normal.y < 0.7) return;
    // Den ruller bortover og stopper etter hvert.
    const grip = into > 0.5 ? 0.94 : t.voice === 'ball' ? 0.994 : 0.95;
    t.speed.x *= grip;
    t.speed.z *= grip;
    t.spin.set(t.speed.z / t.r, 0, -t.speed.x / t.r).multiplyScalar(t.voice === 'ball' ? 1 : 0.4);
    if (t.speed.length() < 0.12) { t.speed.set(0, 0, 0); t.spin.set(0, 0, 0); t.rest = 1; }
  }

  // To leker kan ikke være på samme sted.
  apart(held) {
    const { toys } = this;
    for (let i = 0; i < toys.length; i++) for (let k = i + 1; k < toys.length; k++) {
      const [a, b] = [toys[i], toys[k]];
      const far = n.copy(b.at).sub(a.at).length();
      const deep = a.r + b.r - far;
      if (deep <= 0 || far < 1e-4 || (a.rest && b.rest)) continue;
      n.divideScalar(far);
      const into = a.speed.dot(n) - b.speed.dot(n);
      for (const [t, s] of [[a, -1], [b, 1]]) {
        if (held.includes(t)) continue;
        t.at.addScaledVector(n, (s * deep) / 2);
        if (into > 0.2) { t.speed.addScaledVector(n, s * into * 0.8); t.rest = 0; }
      }
    }
  }

  goal(t) {
    const { game } = this;
    const mine = !t.by || t.by === 'you';
    if (mine) { this.score++; bonus('kurv', v.copy(HOOP).applyMatrix4(this.group.matrixWorld)); did('kurv'); } else this.theirs++;
    this.onGoal?.(t);
    this.draw();
    t.speed.x *= 0.25;
    t.speed.z *= 0.25;
    const at = v.copy(HOOP).applyMatrix4(this.group.matrixWorld).clone();
    game.sound?.from('jubel', at.toArray(), { level: mine ? 0.7 : 0.35, reach: 5 });
    if (mine) {
      game.sound?.once(this.score % 5 ? 'ping' : 'sjimp-glad');
      game.shudder?.(0.5, 120);
    }
    game.sparks?.burst(22, 0, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(4);
    });
  }

  // Lyden når en leke treffer noe. Anda piper.
  voice(t, force) {
    const { sound } = this.game;
    const now = this.lobby.time;
    if (!sound || now - t.last < 0.07 || force < 0.08) return;
    t.last = now;
    const at = v.copy(t.at).applyMatrix4(this.group.matrixWorld).toArray();
    if (t.voice === 'and') squeak(sound, at, force);
    else if (t.voice === 'ball') boing(sound, at, force, t.r);
    else if (t.voice === 'panne') sound.from('metall', at, { level: 0.5 * force, rate: 1.5 });
    else if (t.voice === 'pinne' || t.voice === 'mik') sound.from('kokos', at, { level: 0.35 * force, rate: t.voice === 'mik' ? 1 : 1.9 });
    else sound.from('bit', at, { level: 0.5 * force, rate: 0.8 });
  }

  dispose() {
    this.float(false);
    removeEventListener('mousedown', this.click);
    removeEventListener('keydown', this.key);
    for (const t of this.toys) t.mesh.geometry.dispose();
    this.pong.dispose();
    this.net.dispose();
    this.corners.dispose();
    this.set.geometry.dispose();
    this.map.dispose();
    this.shade.geometry.dispose();
    this.shade.removeFromParent();
  }
}

// En tone som bøyer seg fra den ene høyden til den andre.
function tone(sound, at, { type, from, to, long, level }) {
  const { context } = sound;
  if (!context || context.state === 'closed') return;
  const [note, gain, now] = [new OscillatorNode(context, { type, frequency: from }), new GainNode(context, { gain: 0 }), context.currentTime];
  note.frequency.exponentialRampToValueAtTime(to, now + long);
  gain.gain.linearRampToValueAtTime(level, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + long);
  const panner = sound.way(at, 3);
  note.connect(gain).connect(panner);
  note.start(now);
  note.stop(now + long + 0.02);
  note.onended = () => panner.disconnect();
}

export const boing = (sound, at, force, r) => tone(sound, at, { type: 'sine', from: 34 / r, to: 15 / r, long: 0.16, level: 0.5 * force });

export function squeak(sound, at, force) {
  tone(sound, at, { type: 'triangle', from: 900, to: 1750, long: 0.11, level: 0.3 * force });
  setTimeout(() => { if (!sound.stopped) tone(sound, at, { type: 'triangle', from: 1650, to: 1000, long: 0.13, level: 0.22 * force }); }, 120);
}
