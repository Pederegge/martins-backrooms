// Bordtennis midt i portalhallen. Ta en racket, så går en av apene bort til den andre enden og spiller mot deg. Tar en venn den andre racketen, spiller dere to.
// Ballen er rolig, og treffer du den, lander den på bordet. Farten, veien og vinkelen på slaget ditt avgjør hvor. Den første til sju vinner.
// På skjerm følger racketen ballen. Du slår med et klikk, og ballen går dit du ser. Racketene er leker i leker.js, så vennene ser dem i hånda di.
// Alt er i lobbyens egne mål. Side 0 er enden mot speilet, og 1 den andre.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { fistAt } from '../monstre/kropp.js';
import { noise, tone } from './bandlyd.js';
import { paint } from './formfarge.js';
import { roomPaint } from './hatter.js';
import { PINGPONG } from './plantegning.js';
import { between, clamp } from './smaatt.js';
import { LEAF as ON, SOFT as DIM, SUN as LAMP, backdrop, write } from './tavlestil.js';

const [WIDE, LONG, HIGH, NET] = [1.1, 2.1, 0.46, 0.09]; // bordet og nettet. Øynene er 75 cm over gulvet
const COLOURS = ['#ff7a2e', '#3aa7ff'];
const NAMES = ['ORANGE', 'BLUE'];
const [BALL, PULL, SPRING, KEEP] = [0.028, 5.4, 0.7, 0.92]; // størrelsen på ballen, tyngden, spretten og farten den beholder når den spretter. Den faller litt roligere enn en ekte ball
const BLADE = 0.15;                              // fra hånda til midten av racketen
const [TOUCH, HELP] = [0.115, 0.21];             // så nær midten av racketen er et treff, og så nær holder det når du svinger mot ballen
const ARM = 0.95;                                // så langt til siden når du på skjermen
const EARLY = 0.45;                              // sekunder du kan klikke for tidlig på skjermen
const DEEP = 0.2;                                // så langt bak enden av bordet apen slår
const GRACE = 1.5;                               // sekunder man kan være borte fra bordet før runden er over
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

const [v, w, to, n, p0, p1] = Array.from({ length: 6 }, () => V());
const flat = new THREE.Quaternion();
const none = new THREE.Quaternion();
const grid = new THREE.Matrix4();
const [UP, AIDS] = [0.65, 0.6];                  // så mye bladet peker opp fra hånda, og så mye flata hjelpes mot den andre siden, fra 0 til 1

export class PingPong {
  // toys er lekene i leker.js.
  constructor(toys) {
    const { game, group } = toys;
    Object.assign(this, { toys, game, group, score: [0, 0], server: 0, state: 'idle', time: 0, idle: 0, rally: 0, bot: null, wish: 0, swung: 0, ready: 0, path: [], gone: { me: 9, friend: 9 }, slip: V(), ease: 18, nudge: V(), held: null, roll: V() });
    this.rackets = toys.toys.filter((t) => t.racket);
    this.at = V();
    this.speed = V();
    this.ball = new THREE.Mesh(mergeGeometries([
      paint(new THREE.SphereGeometry(BALL, 20, 14), '#fff3d6', 0),
      paint(new THREE.TorusGeometry(BALL * 0.985, BALL * 0.07, 6, 28), COLOURS[0], 0), // sømmen, så du ser at den snurrer
    ]), roomPaint());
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

  // Spiller du med denne hånda i brillene?
  plays(side) { return !this.closed && this.me !== null && this.hand === side; }

  people(head, dt) {
    const { gone } = this;
    // Et skritt for langt unna bordet avslutter ikke runden med en gang.
    const stay = (who, side, holds) => { gone[who] = side === null ? gone[who] + dt : 0; return side === null && holds && gone[who] < GRACE ? this[who] ?? null : side; };
    this.me = stay('me', this.hand ? this.sideOf(head) : null, this.hand);
    const theirs = this.rackets.filter((t) => t.seat !== undefined);
    const friend = theirs.find((t) => this.sideOf(t.at) !== null);
    const side = friend ? (this.me === null ? this.sideOf(friend.at) : 1 - this.me) : null;
    this.friend = stay('friend', side, theirs.length);
    // Spiller en venn mot en ape, går det en ape bort her også, så du ser hvem vennen spiller mot. Vennen avgjør hva som skjer.
    const guest = this.me === null && this.friend !== null && theirs.length === 1;
    const end = this.toys.lobby.panic > 0 ? null : guest ? 1 - this.friend : this.me !== null && this.friend === null ? 1 - this.me : null;
    if (this.bot && (this.bot.side !== end || this.bot.guest !== guest)) this.dismiss();
    if (end !== null && !this.bot) this.hire(end, guest);
    // Når to venner begynner, starter de likt hos begge.
    const pair = this.me !== null && this.friend !== null;
    if (pair && !this.pair) { this.score = [0, 0]; this.server = 0; if (this.state !== 'idle') this.serve(0); }
    this.pair = pair;
  }

  // Er det her det avgjøres om den siden rekker ballen?
  decides(side) { return side === this.me || (side === this.bot?.side && !this.bot.guest); }

  // En av apene kommer bort og tar den andre racketen. Er det ingen aper her, spiller racketen av seg selv.
  hire(side, guest = false) {
    const racket = this.rackets.find((t) => !['L', 'R'].includes(this.toys.holder(t)));
    const at = V(X, HIGH + 0.2, Z + out(side) * (LONG / 2 + 0.2));
    const head = this.group.worldToLocal(this.game.head.clone());
    const mates = this.toys.lobby.pals?.mates ?? [];
    const mate = [...mates].sort((a, b) => this.far(a, head) - this.far(b, head))[0] ?? null;
    this.bot = { side, guest, racket, at, mate, ready: !mate, swing: 0, will: true };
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
  get stand() { return this.bot && { x: this.bot.at.x - 0.3 * out(this.bot.side), z: Z + out(this.bot.side) * (LONG / 2 + 0.62) }; }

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
    this.people(head, dt);
    const both = this.me !== null && (this.friend !== null || this.bot?.ready);
    const live = both || (this.me === null && this.friend !== null); // eller du ser på
    if (both) this.idle = 0; else this.idle += dt;
    if (this.state === 'idle' && live) this.serve(this.bot ? 1 - this.bot.side : this.server);
    else if (this.state === 'serve') {
      if (!live && this.idle > 1.5) this.rest(); else this.at.set(X, HIGH + 0.24 + 0.02 * Math.sin(this.time * 4), Z + out(this.server) * (LONG / 2 - 0.1));
    } else if (this.state === 'fly') this.fly(dt);
    else if (this.state === 'point' && this.time > 1.2) this.serve(this.server);
    else if (this.state === 'won' && this.time > 4) { this.score = [0, 0]; this.serve(this.server); }
    if (['point', 'won'].includes(this.state)) this.loose(dt);
    if (this.bot) this.think(dt);
    if (this.idle > LAZY && (this.score[0] || this.score[1] || this.state !== 'idle')) { this.score = [0, 0]; this.rest(); }
    if (this.me !== null) this.mine(dt, head); else { this.path.length = 0; this.held = null; }
    this.theirs(dt);
    this.slip.multiplyScalar(Math.exp(-this.ease * dt));
    this.ball.position.copy(this.at).add(this.slip);
    const own = this.game.inVR ? null : this.toys.held.R;
    this.game.racket = own?.racket ? own.mesh : null; // se skjermhender.js
    this.turn(dt);
    this.dim();
    this.ball.scale.setScalar(this.state === 'serve' && this.server === this.me ? 1.15 + 0.15 * Math.sin(this.time * 6) : 1);
    this.draw();
  }

  serve(side) {
    Object.assign(this, { state: 'serve', server: side, rally: 0, time: 0 });
    this.glide(V(X, HIGH + 0.24, Z + out(side) * (LONG / 2 - 0.1)), 7);
  }

  // Ballen ruller i lufta. Den snurrer fram etter et hardt slag, og står nesten stille før serven.
  turn(dt) {
    const { roll } = this;
    if (this.state === 'serve') roll.set(0.4, 1.2, 0);
    else roll.set(this.speed.z, 0, -this.speed.x).multiplyScalar(7);
    const fast = roll.length();
    if (fast > 0.01) this.ball.quaternion.premultiply(flat.setFromAxisAngle(roll.divideScalar(fast), fast * dt));
  }

  // Ballen får en ny plass. Det du ser, glir dit i stedet for å hoppe.
  glide(goal, ease = 18) {
    this.slip.add(this.at).sub(goal);
    this.at.copy(goal);
    this.ease = ease;
  }

  // Skyggen viser hvor over bordet ballen er. Den er den siste i skyggene til lekene.
  dim() {
    const { shade, toys, group } = this.toys;
    const { place, shape } = shade.geometry.attributes;
    const { position: at } = this.ball;
    const under = this.over(at) && at.y > HIGH ? HIGH + 0.006 : 0.014;
    w.copy(at).setY(under).applyMatrix4(group.matrixWorld);
    place.setXYZ(toys.length + 1, w.x, w.y, w.z);
    const wide = BALL * 1.7 * (1 + clamp(at.y - under, 0, 0.6));
    shape.setXYZW(toys.length + 1, wide, wide, 0, 0);
  }

  over(at) { return Math.abs(at.x - X) < WIDE / 2 + BALL && Math.abs(at.z - Z) < LONG / 2 + BALL; }

  // Hvor og når ballen er kommet så langt bak enden av bordet som deep sier.
  ahead(deep) {
    const [at, speed] = [p0.copy(this.at), p1.copy(this.speed)];
    let { bounced } = this;
    const [d, side] = [0.01, out(this.goal)];
    for (let t = 0; t < 3; t += d) {
      if ((at.z - Z) * side >= LONG / 2 + deep) return { x: at.x, y: at.y, left: t };
      speed.y -= PULL * d;
      at.addScaledVector(speed, d);
      if (!bounced && this.over(at) && speed.y < 0 && at.y < HIGH + BALL) { at.y = HIGH + BALL; this.hop(speed); bounced = true; }
    }
    return { x: at.x, y: HIGH + 0.2, left: 3 };
  }

  hop(speed) { speed.set(speed.x * KEEP, -speed.y * SPRING, speed.z * KEEP); }

  // Racketen din mot ballen. Du kan også ta den før den spretter.
  mine(dt, head) {
    const side = this.hand;
    const t = this.toys.held[side];
    if (!t) return;
    const own = out(this.me);
    const serving = this.state === 'serve' && this.server === this.me;
    const coming = this.state === 'fly' && this.goal === this.me;
    if (!this.game.inVR) { this.onScreen(dt, head, t, serving, coming); return; }
    this.grip(dt, t, side, own);
    const blade = to.set(0, 0, BLADE).applyQuaternion(t.mesh.quaternion).add(t.at);
    const { path } = this;
    path.push({ at: blade.clone(), ball: this.at.clone(), dt });
    while (path.length > 4) path.shift();
    if (path.length < 2 || !(serving ? this.time > 0.4 : coming && (this.at.z - Z) * own > 0.12)) return;
    // Farten til selve bladet, så et vrikk med håndleddet teller.
    const pace = n.copy(blade).sub(path[0].at).divideScalar(path.slice(1).reduce((sum, p) => sum + p.dt, 0.001));
    const toward = -pace.z * own;
    if (toward < (serving ? 0.4 : -0.6)) return; // du løfter bare racketen, eller trekker den tilbake for å slå
    // Avstanden mellom de to på sitt minste siden forrige bilde.
    const last = path[path.length - 2];
    const [was, now] = [p0.copy(last.ball).sub(last.at), p1.copy(this.at).sub(blade)];
    const near = new THREE.Line3(was, now).closestPointToPoint(v.set(0, 0, 0), true, w).length();
    if (near > TOUCH && !(near < HELP && toward > 0.4 && now.length() >= was.length())) return;
    // Bladet peker dit ballen går, sammen med svingen.
    const face = w.set(1, 0, 0).applyQuaternion(t.mesh.quaternion);
    if (Math.abs(face.z) > 0.35) pace.addScaledVector(face, face.z * own < 0 ? 1.2 : -1.2);
    const hard = pace.length();
    const reach = this.at.z - (Z - own * LONG * 0.33);
    const land = this.at.x + clamp(pace.x / Math.max(0.6, Math.abs(pace.z)), -0.8, 0.8) * Math.abs(reach) * 0.8;
    this.nudge.copy(this.at).sub(blade).setZ(0).multiplyScalar(0.6);
    this.meetBlade(blade.add(this.nudge), own);
    this.strike(this.me, (land - X) / (WIDE * 0.4), clamp((hard - 1.6) / 4.5, 0, 1));
    this.game.shudder?.(clamp(0.3 + hard * 0.08, 0.3, 0.8), 45, side);
  }

  // Slik holder man en racket: bladet peker litt opp fra knyttneven, og flata vender mot den andre siden. Hånda di styrer resten.
  grip(dt, t, side, own) {
    const q = t.mesh.quaternion;
    q.multiply(flat.setFromAxisAngle(v.set(1, 0, 0), -UP));
    const face = v.set(1, 0, 0).applyQuaternion(q);
    const dot = face.z * -own;
    if (!this.held || this.held.side !== side) this.held = { side, sign: dot < 0 ? -1 : 1, way: q.clone() };
    const { held } = this;
    if (dot * held.sign < -0.3) held.sign *= -1; // du snudde den og slår med baksiden
    q.premultiply(flat.setFromUnitVectors(face.multiplyScalar(held.sign), w.set(0, 0, -own)).slerp(none, 1 - AIDS));
    held.way.slerp(q, 1 - Math.exp(-dt * 30));
    q.copy(held.way);
    // Rett etter treffet er racketen litt nærmere der ballen var, så du ser at de møttes.
    this.nudge.multiplyScalar(Math.exp(-dt * 14));
    t.at.add(this.nudge);
  }

  // Ballen spretter fra bladet, ikke fra et sted ved siden av.
  meetBlade(blade, own) {
    v.copy(blade).setZ(blade.z - own * (BALL + 0.012));
    v.y = clamp(v.y, this.over(v) ? HIGH + 0.05 : 0.1, HIGH + 1);
    this.glide(v, 25);
  }

  // På skjerm følger racketen ballen av seg selv, og klikket er slaget. Klikker du litt for tidlig, venter den til ballen er der.
  onScreen(dt, head, t, serving, coming) {
    const own = out(this.me);
    const deep = clamp((head.z - Z) * own - LONG / 2 - 0.55, 0, 0.6);
    const meet = serving ? { x: this.at.x, y: this.at.y, left: 0 } : coming ? this.ahead(deep) : null;
    const can = meet && Math.abs(meet.x - head.x) < ARM && head.distanceTo(this.at) < (serving ? 2 : 9);
    this.swung = Math.max(0, this.swung - dt * 4);
    this.ready += ((this.swung > 0 ? this.ready : can ? (serving ? 0.75 : this.bounced ? 1 : 0.3) : 0) - this.ready) * (1 - Math.exp(-dt * 11));
    if (can) (this.spot ??= V()).set(meet.x, clamp(meet.y, HIGH + 0.06, HIGH + 0.6), serving ? this.at.z + own * 0.06 : Z + own * (LONG / 2 + deep));
    if (can && this.wish > 0 && (serving ? this.time > 0.4 : meet.left < 0.03 && (this.at.z - Z) * own < LONG / 2 + deep + 0.4)) {
      this.wish = 0;
      this.swung = 1;
      w.copy(this.game.forward).applyQuaternion(this.group.quaternion.clone().invert());
      const far = Z - own * LONG * 0.35 - head.z;
      const aim = (head.x + (w.x / Math.max(0.3, Math.abs(w.z))) * Math.abs(far) - X) / (WIDE * 0.4);
      if (!serving) this.meetBlade(this.spot, own);
      this.strike(this.me, aim, between(0.3, 0.5));
    }
    // Ellers holdes den klar foran deg til høyre, så du ser ballen. Ser du bort fra bordet, er den som en vanlig leke i hånda.
    const ahead = w.copy(this.game.forward).applyQuaternion(this.group.quaternion.clone().invert());
    this.faces = (this.faces ?? 0) + ((ahead.z * -own > 0.4 ? 1 : 0) - (this.faces ?? 0)) * (1 - Math.exp(-dt * 8));
    if (this.faces < 0.01) return;
    const push = this.wish > 0 ? -0.1 : 0.2 * Math.sin(this.swung * Math.PI);
    const at = p0.set(head.x + 0.25 * own, head.y - 0.2, head.z - own * 0.62);
    if (this.spot) at.lerp(this.spot, this.ready);
    this.hold(t, at.setZ(at.z - own * push), this.me, p1.set(head.x + 0.24 * own, head.y - 0.5, head.z - own * 0.12), push * 5, this.faces);
  }

  // Racketen holdes med midten av bladet i at. Skaftet peker mot albuen, så vinkelen endrer seg med armen, og flata vender mot den andre siden.
  // swing er fra -1, trukket tilbake, til 1, helt gjennom slaget.
  hold(t, at, side, elbow, swing = 0, part = 1) {
    const way = v.copy(at).sub(elbow);
    way.setZ(way.z * 0.3).normalize(); // håndleddet er bøyd, så flata står opp og ikke ligger
    const face = w.set(0, 0.12 - 0.35 * swing, -out(side)); // åpen før slaget, og lukket over ballen etterpå
    face.addScaledVector(way, -face.dot(way)).normalize();
    flat.setFromRotationMatrix(grid.makeBasis(face, n.copy(way).cross(face), way));
    if (part < 1) t.mesh.quaternion.slerp(flat, part); else t.mesh.quaternion.copy(flat);
    t.at.lerp(to.set(0, 0, -BLADE).applyQuaternion(t.mesh.quaternion).add(at), part);
  }

  // Hånda til apen rundt skaftet. at er der håndleddet skal være, og clasp i neve.js vrir og lukker hånda når armen er på plass.
  get wrap() {
    const { mesh } = this.bot.racket;
    const q = this.group.getWorldQuaternion(new THREE.Quaternion()).multiply(mesh.quaternion);
    const [thumb, fingers, face] = [V(0, 0, 1), V(0, 1, 0), V(1, 0, 0)].map((a) => a.applyQuaternion(q));
    const net = V(0, 0, -out(this.bot.side)).applyQuaternion(this.group.getWorldQuaternion(new THREE.Quaternion()));
    if (face.dot(net) < 0) face.negate();
    // Håndflaten ligger mot baksiden av racketen: fingrene × tommelen gir retningen for høyre hånd.
    if (V().crossVectors(thumb, fingers).dot(net) < 0) fingers.negate();
    const { figure } = this.bot.mate.chimp;
    const at = mesh.getWorldPosition(V());
    fistAt('R', { position: V() }, fingers, thumb, 1, n);
    return { at: Object.assign(at.sub(n), { way: fingers }), fingers, thumb, figure };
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
  click() {
    if (this.me === null) return false;
    this.wish = EARLY;
    if (!(this.state === 'fly' && this.goal === this.me) && this.swung <= 0) this.swung = 1; // et slag i lufta
    return true;
  }

  // Ballen slås over på den andre siden. aim er fra -1 til 1 på tvers, og power fra 0 til 1.
  strike(side, aim, power) {
    const { at, speed } = this;
    at.y = Math.max(at.y, HIGH + 0.06);
    const goal = v.set(X + clamp(aim, -1, 1) * WIDE * 0.4, HIGH + BALL, Z - out(side) * (LONG / 2) * (0.5 + 0.34 * power));
    let long = (0.88 - 0.36 * power) * Math.max(0.78, 1 - 0.02 * this.rally);
    for (let i = 0; i < 12; i++, long += 0.05) {
      speed.copy(goal).sub(at).divideScalar(long);
      speed.y += (PULL * long) / 2;
      const t = (Z - at.z) / speed.z;
      if (at.y + speed.y * t - (PULL * t * t) / 2 > HIGH + NET + 0.04) break; // over nettet
    }
    this.away(side);
    this.knock(at, power);
    this.tell(['h', side, ...at, ...speed, this.rally - 1, ...this.score, this.server]);
  }

  away(side) {
    Object.assign(this, { state: 'fly', goal: 1 - side, bounced: false, time: 0, late: 0, rally: this.rally + 1 });
    const { bot } = this;
    if (bot?.side === side) bot.swing = 1;
    if (bot?.side !== this.goal) return;
    bot.will = bot.guest || Math.random() < this.skill();
    const meet = this.ahead(DEEP);
    bot.meet = { ...meet, miss: bot.will ? 0 : 0.24 * (Math.random() < 0.5 ? -1 : 1) };
  }

  // Apen bommer oftere når ballen er rask, og når den leder.
  skill() {
    const [own, yours] = [this.score[this.bot.side], this.score[1 - this.bot.side]];
    return clamp(0.95 - 0.03 * Math.abs(this.speed.z) - 0.012 * this.rally - 0.09 * Math.max(0, own - yours) + 0.03 * Math.max(0, yours - own), 0.5, 0.95);
  }

  fly(dt) {
    const { at, speed } = this;
    if (this.late) { this.loose(dt); this.late += dt; if (this.late > LAG) this.point(this.goal); return; }
    // Hos vennen er ballen litt bak det du ser. Når den er framme der, går den saktere her til vi hører om slaget.
    const slow = !this.decides(this.goal) && (at.z - Z) * out(this.goal) > LONG / 2 ? 0.4 : 1;
    const steps = Math.ceil(dt / 0.01);
    for (let i = 0; i < steps && this.state === 'fly' && !this.late; i++) {
      const d = (dt * slow) / steps;
      speed.y -= PULL * d;
      at.addScaledVector(speed, d);
      if (this.over(at) && speed.y < 0 && at.y < HIGH + BALL && at.y > HIGH - 0.1) {
        at.y = HIGH + BALL;
        this.hop(speed);
        this.tick(at, 1);
        if (this.bounced) this.lost();
        this.bounced = true;
      } else if (at.y < BALL || (at.z - Z) * out(this.goal) > LONG / 2 + 1.6) this.lost();
    }
  }

  // Poenget er over, og ballen spretter ferdig på bordet og gulvet.
  loose(dt) {
    const { at, speed } = this;
    const steps = Math.ceil(dt / 0.01);
    for (let i = 0; i < steps; i++) {
      const d = dt / steps;
      speed.y -= PULL * d;
      at.addScaledVector(speed, d);
      const floor = this.over(at) && at.y > HIGH - 0.1 ? HIGH + BALL : BALL;
      if (at.y > floor || speed.y > 0) continue;
      at.y = floor;
      if (speed.y < -0.35) { if (floor > HIGH || speed.y < -0.8) this.tick(at, Math.min(1, -speed.y * 0.4)); this.hop(speed); } else speed.set(speed.x * 0.985, 0, speed.z * 0.985);
    }
  }

  // Ballen er tapt for den som skulle ta den. Er det vennen, er det vennen som sier det.
  lost() {
    if (!this.decides(this.goal)) { this.late = 0.01; return; }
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

  // Apen ser hvor ballen kommer, går dit i ro, trekker racketen tilbake og slår gjennom ballen. Skal den bomme, er den litt for langt til siden.
  think(dt) {
    const { bot } = this;
    if (!bot.ready) return;
    const own = out(bot.side);
    const coming = this.state === 'fly' && this.goal === bot.side && bot.meet;
    const serving = this.state === 'serve' && this.server === bot.side;
    const left = coming ? bot.meet.left - this.time : serving ? 1.3 - this.time : 9;
    const [x, y, z] = coming ? [clamp(bot.meet.x + bot.meet.miss, X - 0.85, X + 0.85), clamp(bot.meet.y, HIGH + 0.05, HIGH + 0.6), DEEP + 0.03] : serving ? [X, HIGH + 0.24, -0.05] : [X + (bot.at.x - X) * 0.4 + 0.08 * own, HIGH + 0.08, DEEP];
    const ease = 1 - Math.exp(-dt * (coming || serving ? 8 : 4));
    if (!coming || this.time > 0.1) bot.at.lerp(v.set(x, y, bot.at.z), ease);
    bot.deep = (bot.deep ?? DEEP) + (z - (bot.deep ?? DEEP)) * ease;
    bot.swing = Math.max(0, bot.swing - dt * 3.5);
    const back = left < 0.35 && !bot.swing ? 0.13 * Math.sin(clamp((0.35 - left) / 0.35, 0, 1) * Math.PI) : 0;
    bot.at.z = Z + own * (LONG / 2 + bot.deep + back - 0.2 * Math.sin(bot.swing * Math.PI));
    // Albuen er ved siden av kroppen til apen, som følger litt etter.
    const { stand } = this;
    bot.body = (bot.body ?? stand.x) + (stand.x - (bot.body ?? stand.x)) * (1 - Math.exp(-dt * 5));
    this.hold(bot.racket, bot.at, bot.side, p1.set(bot.body + 0.26 * own, HIGH - 0.08, stand.z + own * 0.04), bot.swing ? Math.sin(bot.swing * Math.PI) : -back * 7);
    if (left > 0 || bot.guest || bot.swing) return;
    if (serving) this.strike(bot.side, between(-0.7, 0.7), between(0.05, 0.35));
    else if (coming && bot.will) { this.meetBlade(bot.at, own); this.strike(bot.side, between(-0.8, 0.8), between(0, 0.45)); } else if (coming) { bot.swing = 1; bot.meet = null; }
  }

  // --- Lyd, tavle og nett ---

  sound(at, high, level, long = 0.06) { tone(this.game.sound, this.group.localToWorld(w.copy(at)).toArray(), { type: 'triangle', from: high, to: high * 0.7, long, level }); }

  // Racketen mot ballen: et kort smell med litt tre i.
  knock(at, power) {
    const place = this.group.localToWorld(w.copy(at)).toArray();
    const { sound } = this.game;
    noise(sound, place, { type: 'bandpass', pitch: 2600, long: 0.025, level: 0.5 + 0.4 * power });
    tone(sound, place, { from: 980 + 160 * power, to: 700, long: 0.05, level: 0.4 + 0.2 * power });
    tone(sound, place, { from: 320, to: 210, long: 0.07, level: 0.22 });
  }

  // Ballen mot bordet: lysere og tørrere.
  tick(at, level) {
    const place = this.group.localToWorld(w.copy(at)).toArray();
    const { sound } = this.game;
    noise(sound, place, { type: 'bandpass', pitch: 3800, long: 0.015, level: 0.3 * level });
    tone(sound, place, { from: 1650, to: 1350, long: 0.04, level: 0.24 * level });
  }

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
      this.glide(v.set(...rest.slice(0, 3)), 14);
      this.swing = { side, at: this.at.clone(), left: 1 };
      this.speed.set(...rest.slice(3, 6)).clampLength(0, 9);
      this.score = rest.slice(7, 9);
      this.server = rest[9] ? 1 : 0;
      this.rally = Math.max(0, rest[6]);
      this.idle = 0;
      this.away(side);
      this.knock(this.at, 0.4);
    } else if (kind === 'p' && rest.length === 2 && rest.every(good)) { this.idle = 0; this.point(side, rest); }
  }

  dispose() {
    this.game.racket = null;
    for (const off of this.deaf) off();
    this.dismiss();
    for (const m of [this.ball, this.board]) { m.geometry.dispose(); m.removeFromParent(); }
    this.board.material.dispose();
    this.map.dispose();
  }
}
