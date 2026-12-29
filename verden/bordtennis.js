// Bordtennis midt i portalhallen. Ta en racket, så går en av apene bort til den andre enden og spiller mot deg. Tar en venn den andre racketen, spiller dere to.
// Ballen er rolig, og treffer du den, lander den på bordet. Farten og veien på slaget ditt avgjør hvor. Den første til sju vinner.
// På skjerm slår du med et klikk, og ballen går dit du ser. Racketene er leker i leker.js, så vennene ser dem i hånda di.
// Alt er i lobbyens egne mål. Side 0 er enden mot speilet, og 1 den andre.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { tone } from './bandlyd.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { PINGPONG } from './plantegning.js';
import { between, clamp } from './smaatt.js';
import { LEAF as ON, SOFT as DIM, SUN as LAMP, backdrop, write } from './tavlestil.js';

const [WIDE, LONG, HIGH, NET] = [1.1, 2.1, 0.46, 0.09]; // bordet og nettet. Øynene er 75 cm over gulvet
const COLOURS = ['#ff7a2e', '#3aa7ff'];
const NAMES = ['ORANGE', 'BLUE'];
const [BALL, PULL, SPRING] = [0.028, 4.2, 0.8];  // størrelsen på ballen, tyngden og spretten. Den faller roligere enn en ekte ball
const BLADE = 0.15;                              // fra hånda til midten av racketen
const REACH = [0.19, 1.05];                      // så nær racketen må ballen være i brillene, og så langt fra deg på skjermen
const EARLY = 0.35;                              // sekunder du kan klikke for tidlig på skjermen
const GAME = 7;                                  // poeng for å vinne
const PLAYS = { x: 1.7, z: 3.1 };                // så nær bordet er du med
const LAZY = 9;                                  // sekunder før stillingen glemmes når ingen spiller
const LAG = 1.6;                                 // og så lenge venter vi på at vennen sier om ballen gikk tapt
const { x: X, z: Z } = PINGPONG;
const out = (side) => (side ? 1 : -1);
const V = (...a) => new THREE.Vector3(...a);
const box = (...size) => new THREE.BoxGeometry(...size);

const racket = (colour) => () => [
  paint(new THREE.CylinderGeometry(0.013, 0.015, 0.11, 10).rotateX(Math.PI / 2), '#c99a5c', 0.12),
  paint(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 28).rotateZ(Math.PI / 2).scale(1, 1, 1.12).translate(0, 0, BLADE), colour, 0.03),
  paint(new THREE.CylinderGeometry(0.089, 0.089, 0.01, 28).rotateZ(Math.PI / 2).scale(1, 1, 1.12).translate(0, 0, BLADE), '#e8cf9c', 0.05),
];
// De ligger på hver sin ende av bordet til noen tar dem.
export const RACKETS = COLOURS.map((colour, side) => ({
  make: racket(colour), r: 0.03, spring: 0.25, voice: 'pinne', flat: true, racket: true, verb: 'Hit',
  home: [X + 0.3 * out(side), HIGH + 0.03, Z + out(side) * (LONG / 2 - 0.16)], hangs: true, turn: Math.PI / 2, roll: Math.PI / 2,
}));
export const TABLE = { x: X, z: Z, wide: WIDE, deep: LONG, high: HIGH, open: true };

// Bordet, nettet og stolpen til tavla. put er som i kroker.js.
export function buildTable(put) {
  put(box(WIDE, 0.035, LONG).translate(X, HIGH - 0.018, Z), '#1c5f9e', 0.05);
  for (const s of [-1, 1]) {
    put(box(0.025, 0.004, LONG).translate(X + s * (WIDE / 2 - 0.013), HIGH + 0.001, Z), '#f4f6f2', 0);
    put(box(WIDE, 0.004, 0.025).translate(X, HIGH + 0.001, Z + s * (LONG / 2 - 0.013)), '#f4f6f2', 0);
    put(box(WIDE - 0.1, 0.05, 0.03).translate(X, HIGH - 0.06, Z + s * (LONG / 2 - 0.14)), '#23292c', 0.05);
    put(box(WIDE, 0.012, 0.04).translate(X, HIGH - 0.02, Z + s * (LONG / 2 + 0.004)), COLOURS[s > 0 ? 1 : 0], 0); // enden har fargen til racketen
    for (const t of [-1, 1]) put(box(0.05, HIGH - 0.04, 0.05).translate(X + s * (WIDE / 2 - 0.12), (HIGH - 0.04) / 2, Z + t * (LONG / 2 - 0.2)), '#23292c', 0.05);
    put(box(0.02, NET + 0.02, 0.03).translate(X + s * (WIDE / 2 + 0.03), HIGH + NET / 2, Z), '#23292c', 0.05);
  }
  put(box(0.014, 0.004, LONG).translate(X, HIGH + 0.001, Z), '#f4f6f2', 0);
  put(box(WIDE + 0.06, 0.014, 0.008).translate(X, HIGH + NET, Z), '#f4f6f2', 0);
  for (let i = 0; i <= 22; i++) put(box(0.003, NET, 0.003).translate(X - WIDE / 2 + (i * WIDE) / 22, HIGH + NET / 2, Z), '#d5dade', 0);
  for (let k = 1; k < 4; k++) put(box(WIDE, 0.003, 0.003).translate(X, HIGH + (NET * k) / 4, Z), '#d5dade', 0);
  put(box(0.04, 0.8, 0.04).translate(X + WIDE / 2 + 0.34, 0.4, Z), '#23292c', 0.05);
  put(box(0.3, 0.03, 0.3).translate(X + WIDE / 2 + 0.34, 0.015, Z), '#23292c', 0.05);
}

const [v, w, to] = Array.from({ length: 3 }, () => V());

export class PingPong {
  // toys er lekene i leker.js.
  constructor(toys) {
    const { game, group } = toys;
    Object.assign(this, { toys, game, group, score: [0, 0], server: 0, state: 'idle', time: 0, idle: 0, rally: 0, bot: null, wish: 0, swung: 0, was: {} });
    this.rackets = toys.toys.filter((t) => t.racket);
    this.at = V();
    this.speed = V();
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(BALL, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff8e0' }));
    this.ball.userData.loose = true; // se bakvegg.js
    group.add(this.ball);
    const canvas = Object.assign(document.createElement('canvas'), { width: 640, height: 352 });
    this.pen = canvas.getContext('2d');
    this.map = new THREE.CanvasTexture(canvas);
    this.map.colorSpace = THREE.SRGBColorSpace;
    const faces = [0, Math.PI].map((turn) => new THREE.PlaneGeometry(0.58, 0.32).translate(0, 0, 0.021).rotateY(turn));
    this.board = new THREE.Mesh(mergeGeometries(faces), new THREE.MeshBasicMaterial({ map: this.map }));
    this.board.position.set(X + WIDE / 2 + 0.34, 0.92, Z);
    group.add(this.board);
    this.rest();
    this.draw();
    const { room } = game.together ?? {};
    this.room = room;
    this.deaf = room ? [room.hear('pong', (d, seat) => { if (toys.net.near(seat)) this.heard(d); })] : [];
  }

  close() { for (const m of [this.ball, this.board]) m.removeFromParent(); this.closed = true; }

  // Ballen ligger ved nettet.
  rest() {
    this.state = 'idle';
    this.speed.set(0, 0, 0);
    this.at.set(X, HIGH + BALL, Z - 0.1);
  }

  // --- Hvem som spiller ---

  sideOf(at) { return Math.abs(at.x - X) < PLAYS.x && Math.abs(at.z - Z) < PLAYS.z ? Number(at.z > Z) : null; }

  // Hånda di som har en racket, om noen.
  get hand() { return ['R', 'L'].find((h) => this.toys.held[h]?.racket) ?? null; }

  people(head) {
    this.me = this.hand ? this.sideOf(head) : null;
    const friend = this.rackets.find((t) => t.seat !== undefined && this.sideOf(t.at) !== null);
    this.friend = friend ? (this.me === null ? this.sideOf(friend.at) : 1 - this.me) : null;
    const wanted = this.me !== null && this.friend === null && !(this.toys.lobby.panic > 0);
    if (wanted && this.bot?.side !== 1 - this.me) { this.dismiss(); this.hire(1 - this.me); }
    if (!wanted && this.bot) this.dismiss();
  }

  // En av apene kommer bort og tar den andre racketen. Er det ingen aper her, spiller racketen av seg selv.
  hire(side) {
    const racket = this.rackets.find((t) => !['L', 'R'].includes(this.toys.holder(t)));
    const at = V(X, HIGH + 0.2, Z + out(side) * (LONG / 2 + 0.2));
    const head = this.group.worldToLocal(this.game.head.clone());
    const mates = this.toys.lobby.pals?.mates ?? [];
    const mate = [...mates].sort((a, b) => this.far(a, head) - this.far(b, head))[0] ?? null;
    this.bot = { side, racket, at, mate, ready: !mate, waited: 0, swing: 0, will: true };
    if (!mate) this.toys.lend('pong', racket);
    else mate.begin('pong', { length: Infinity, game: this });
  }

  far(mate, p) { const q = this.group.worldToLocal(w.set(mate.x, 0, mate.z)); return Math.hypot(q.x - p.x, q.z - p.z); }

  // Apen går hjem igjen.
  dismiss() {
    const { bot, toys } = this;
    if (!bot) return;
    if (toys.held.pong) { toys.drop('pong'); toys.home(bot.racket); }
    if (bot.mate?.act?.name === 'pong') Object.assign(bot.mate.act, { over: true });
    this.bot = null;
  }

  // Der apen står, i lobbyens mål.
  get stand() { return this.bot && { x: this.bot.at.x - 0.14 * out(this.bot.side), z: Z + out(this.bot.side) * (LONG / 2 + 0.62) }; }

  // Apen er framme.
  arrive() {
    if (!this.bot || this.bot.ready) return;
    this.bot.ready = true;
    this.toys.lend('pong', this.bot.racket);
  }

  // --- Hvert bilde ---

  // Kalles fra carry i leker.js når det du holder, er på plass.
  update(delta, head) {
    if (this.closed) return;
    const dt = Math.min(delta, 0.05);
    this.time += dt;
    this.wish -= dt;
    this.people(head);
    if (this.bot) this.think(dt);
    const both = this.me !== null && (this.friend !== null || this.bot?.ready);
    if (both) this.idle = 0; else this.idle += dt;
    if (this.state === 'idle' && both) this.serve(this.bot ? this.me : this.server);
    else if (this.state === 'serve') {
      if (!both && this.idle > 1.5) this.rest(); else this.at.set(X, HIGH + 0.24 + 0.02 * Math.sin(this.time * 4), Z + out(this.server) * (LONG / 2 - 0.12));
      if (this.bot?.side === this.server && this.time > 1.3) this.strike(this.server, between(-0.7, 0.7), between(0.05, 0.35));
    } else if (this.state === 'fly') this.fly(dt);
    else if (this.state === 'point' && this.time > 1.2) this.serve(this.server);
    else if (this.state === 'won' && this.time > 4) { this.score = [0, 0]; this.serve(this.server); }
    if (['point', 'won'].includes(this.state) && this.at.y > BALL) { // ballen faller ferdig
      this.speed.y -= PULL * dt;
      this.at.addScaledVector(this.speed, dt).setY(Math.max(BALL, this.at.y));
    }
    if (this.idle > LAZY && (this.score[0] || this.score[1] || this.state !== 'idle')) { this.score = [0, 0]; this.rest(); }
    if (this.me !== null) this.mine(dt, head); else this.was = {};
    this.theirs(dt);
    this.ball.position.copy(this.at);
    this.ball.scale.setScalar(this.state === 'serve' && this.server === this.me ? 1.15 + 0.15 * Math.sin(this.time * 6) : 1);
    this.draw();
  }

  serve(side) {
    Object.assign(this, { state: 'serve', server: side, rally: 0, time: 0 });
  }

  // Racketen din mot ballen.
  mine(dt, head) {
    const side = this.hand;
    const t = this.toys.held[side];
    const free = (this.state === 'serve' && this.server === this.me && this.time > 0.25) || (this.state === 'fly' && this.goal === this.me && this.bounced);
    if (!this.game.inVR) {
      // På skjerm holder det å klikke når ballen kommer. Racketen går bort til den.
      this.swung = Math.max(0, this.swung - dt * 4);
      if (this.wish > 0 && free && this.at.distanceTo(head) < REACH[1] + (this.state === 'serve' ? 1.2 : 0)) {
        this.wish = 0;
        this.swung = 1;
        w.copy(this.game.forward).applyQuaternion(this.group.quaternion.clone().invert());
        const deep = Z - out(this.me) * LONG * 0.35 - head.z;
        this.touched = this.at.clone();
        this.strike(this.me, (head.x + (w.x / Math.max(0.3, Math.abs(w.z))) * Math.abs(deep) - X) / (WIDE * 0.4), between(0.3, 0.5));
      }
      if (this.swung > 0 && this.touched) t.at.lerp(v.copy(this.touched).sub(to.set(0, 0, BLADE).applyQuaternion(t.mesh.quaternion)), Math.sin(this.swung * Math.PI) * 0.8);
      return;
    }
    const blade = to.set(0, 0, BLADE).applyQuaternion(t.mesh.quaternion).add(t.at);
    const was = this.was[side];
    this.was = { [side]: blade.clone() };
    if (!was || !free) return;
    const near = new THREE.Line3(was, blade).closestPointToPoint(this.at, true, v).distanceTo(this.at);
    if (near > REACH[0]) return;
    const pace = this.toys.pace(this.toys.trail[side]);
    const ahead = -pace.z * out(this.me);
    this.strike(this.me, this.bounced || this.state === 'serve' ? clamp((pace.x / Math.max(0.9, Math.abs(ahead))) * 1.1, -1, 1) : 0, clamp((pace.length() - 0.8) / 4, 0, 1));
    this.game.shudder?.(0.45, 45, side);
  }

  // Vennen slo. Racketen svinger bort til ballen her også, for meldingene om hvor den er, kommer for sjelden til å vise et slag.
  theirs(dt) {
    const { swing } = this;
    if (!swing) return;
    swing.left -= dt * 4;
    const t = this.rackets.find((r) => r.seat !== undefined && this.sideOf(r.at) === swing.side);
    if (swing.left <= 0 || !t) { this.swing = null; if (t?.goal) t.at.copy(t.goal); return; }
    t.at.copy(t.goal).lerp(v.copy(swing.at).sub(to.set(0, 0, BLADE).applyQuaternion(t.mesh.quaternion)), Math.sin(swing.left * Math.PI) * 0.8);
    this.toys.net.grasp(t);
  }

  // Et klikk på skjermen.
  click() { if (this.me === null) return false; this.wish = EARLY; if (this.swung <= 0) { this.swung = 1; this.touched = null; } return true; }

  // Ballen slås over på den andre siden. aim er fra -1 til 1 på tvers, og power fra 0 til 1.
  strike(side, aim, power) {
    const { at, speed } = this;
    at.y = Math.max(at.y, HIGH + 0.06);
    const goal = v.set(X + clamp(aim, -1, 1) * WIDE * 0.4, HIGH + BALL, Z - out(side) * (LONG / 2) * (0.5 + 0.34 * power));
    let long = (0.98 - 0.3 * power) * Math.max(0.78, 1 - 0.02 * this.rally);
    for (let i = 0; i < 12; i++, long += 0.05) {
      speed.copy(goal).sub(at).divideScalar(long);
      speed.y += (PULL * long) / 2;
      const t = (Z - at.z) / speed.z;
      if (at.y + speed.y * t - (PULL * t * t) / 2 > HIGH + NET + 0.04) break; // over nettet
    }
    this.away(side);
    this.sound(at, 760, 0.3);
    this.tell(['h', side, ...at, ...speed, this.rally - 1, ...this.score, this.server]);
  }

  away(side) {
    Object.assign(this, { state: 'fly', goal: 1 - side, bounced: false, time: 0, late: 0, rally: this.rally + 1 });
    if (this.bot?.side === this.goal) this.bot.will = Math.random() < this.skill();
  }

  // Apen bommer oftere når ballen er rask, og når den leder.
  skill() {
    const [own, yours] = [this.score[this.bot.side], this.score[1 - this.bot.side]];
    return clamp(0.95 - 0.03 * Math.abs(this.speed.z) - 0.012 * this.rally - 0.09 * Math.max(0, own - yours) + 0.03 * Math.max(0, yours - own), 0.5, 0.95);
  }

  fly(dt) {
    const { at, speed } = this;
    const steps = Math.ceil(dt / 0.01);
    for (let i = 0; i < steps && this.state === 'fly' && !this.late; i++) {
      const d = dt / steps;
      speed.y -= PULL * d;
      at.addScaledVector(speed, d);
      const over = Math.abs(at.x - X) < WIDE / 2 + BALL && Math.abs(at.z - Z) < LONG / 2 + BALL;
      if (over && speed.y < 0 && at.y < HIGH + BALL && at.y > HIGH - 0.1) {
        if (this.bounced) { this.lost(); break; }
        at.y = HIGH + BALL;
        speed.y *= -SPRING;
        this.bounced = true;
        this.sound(at, 1250, 0.2);
      }
      if (at.y < BALL || (at.z - Z) * out(this.goal) > LONG / 2 + 1.6) this.lost();
    }
    if (this.late) { this.late += dt; if (this.late > LAG) this.point(this.goal); }
  }

  // Ballen er tapt for den som skulle ta den. Er det vennen, er det vennen som sier det.
  lost() {
    const own = this.goal === this.me || this.goal === this.bot?.side;
    if (!own) { this.late = 0.01; return; }
    this.point(this.goal);
    this.tell(['p', this.server, ...this.score]);
  }

  point(loser, score = null) {
    if (score) this.score = score; else this.score[1 - loser]++;
    Object.assign(this, { server: loser, state: 'point', time: 0, late: 0 });
    const winner = 1 - loser;
    const { sound, sparks } = this.game;
    const { mate } = this.bot ?? {};
    if (mate?.act?.name === 'pong') Object.assign(mate.act, { mood: winner === this.bot.side ? 1 : -1, since: 0 });
    if (winner === this.me) sound?.once('ping'); else this.sound(this.at, 240, 0.25, 0.25);
    if (this.score[winner] < GAME) return;
    this.state = 'won';
    const from = this.group.localToWorld(V(X, HIGH + 0.4, Z));
    sound?.from('jubel', from.toArray(), { level: 0.8, reach: 7 });
    sparks?.burst(40, 0, (d) => { d.at.copy(from); d.speed.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4.5); });
  }

  // Apens racket følger ballen, og slår når den har spratt opp.
  think(dt) {
    const { bot, at } = this;
    if (!bot.ready) { bot.waited += dt; return; }
    const coming = this.state === 'fly' && this.goal === bot.side;
    const [x, y] = coming ? [clamp(at.x, X - 0.6, X + 0.6), clamp(at.y, HIGH + 0.08, HIGH + 0.5)] : [X, HIGH + 0.2];
    bot.at.x += clamp(x - bot.at.x, -2.4 * dt, 2.4 * dt);
    bot.at.y += clamp(y - bot.at.y, -2 * dt, 2 * dt);
    bot.swing = Math.max(0, bot.swing - dt * 4);
    bot.at.z = Z + out(bot.side) * (LONG / 2 + 0.2 - 0.25 * Math.sin(bot.swing * Math.PI));
    if (coming && this.bounced && !bot.swing && (at.z - Z) * out(bot.side) > LONG / 2 + 0.02) {
      bot.swing = 1;
      if (bot.will && Math.abs(at.x - bot.at.x) < 0.35) this.strike(bot.side, between(-0.8, 0.8), between(0, 0.45));
    }
    const { racket } = bot;
    racket.mesh.rotation.set(-0.9, out(bot.side) > 0 ? Math.PI : 0, Math.PI / 2, 'YXZ'); // flata mot deg
    racket.at.copy(bot.at).sub(to.set(0, 0, BLADE).applyQuaternion(racket.mesh.quaternion));
  }

  // --- Lyd, tavle og nett ---

  sound(at, high, level, long = 0.06) { tone(this.game.sound, this.group.localToWorld(w.copy(at)).toArray(), { type: 'triangle', from: high, to: high * 0.7, long, level }); }

  get words() {
    if (this.state === 'won') return `${NAMES[1 - this.server]} WINS!`;
    if (this.me === null) return this.friend === null ? 'GRAB A PADDLE' : `FIRST TO ${GAME}`;
    if (this.bot && !this.bot.ready) return 'WAIT';
    if (this.state === 'serve') return this.server === this.me ? 'HIT THE BALL' : 'GET READY';
    return `FIRST TO ${GAME}`;
  }

  draw() {
    const { words, score, pen } = this;
    const now = `${words}${score}`;
    if (now === this.shown) return;
    this.shown = now;
    pen.setTransform(2, 0, 0, 2, 0, 0); // dobbelt så skarpt
    backdrop(pen, 320, 176, LAMP);
    write(pen, 'PING PONG', 160, 22, 22, DIM, { align: 'center', weight: 700 });
    write(pen, String(score[0]), 92, 82, 86, COLOURS[0], { align: 'center', weight: 800 });
    write(pen, ':', 160, 76, 60, DIM, { align: 'center', weight: 800 });
    write(pen, String(score[1]), 228, 82, 86, COLOURS[1], { align: 'center', weight: 800 });
    write(pen, words, 160, 150, 30, this.state === 'won' ? ON : LAMP, { align: 'center', weight: 800, room: 296 });
    this.map.needsUpdate = true;
  }

  tell(d) { if (this.toys.net.company) this.room.tell('pong', d.map((x) => (typeof x === 'number' ? Math.round(x * 1000) / 1000 : x))); }

  heard(d) {
    if (!Array.isArray(d) || !d.slice(1).every((x) => Number.isFinite(x) && Math.abs(x) < 100)) return;
    const [kind, side, ...rest] = d;
    if (side !== 0 && side !== 1) return;
    const good = (n) => Number.isInteger(n) && n >= 0 && n <= GAME;
    if (kind === 'h' && rest.length === 10 && good(rest[7]) && good(rest[8])) {
      this.at.set(...rest.slice(0, 3));
      this.swing = { side, at: this.at.clone(), left: 1 };
      this.speed.set(...rest.slice(3, 6)).clampLength(0, 9);
      this.score = rest.slice(7, 9);
      this.server = rest[9] ? 1 : 0;
      this.rally = Math.max(0, rest[6]);
      this.idle = 0;
      this.away(side);
      this.sound(this.at, 760, 0.3);
    } else if (kind === 'p' && rest.length === 2 && rest.every(good)) { this.idle = 0; this.point(side, rest); }
  }

  dispose() {
    for (const off of this.deaf) off();
    this.dismiss();
    for (const m of [this.ball, this.board]) { m.geometry.dispose(); m.material.dispose(); m.removeFromParent(); }
    this.map.dispose();
  }
}
