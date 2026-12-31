// De som styres av spillet i ESCAPE: apene som skal ut, og vakten med nettet. Reglene står i romningsregler.js, og kartet i romningsoy.js.
// Alle vet bare det de har sett eller hørt. Apene roper til hverandre, så det en av dem har sett av kort og bur, vet alle.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { ESCAPE as E } from './lett.js';
import { Bot, Squad, between, gap, wrap } from './medspillere.js';
import { Furniture } from './moebler.js';
import { BOAT, FENCE, GATES, GRASS, LOCKS, PEN, ground } from './romningsoy.js';
import { rules as grade } from './nivaa.js';
import { Guard } from './vakter.js';
import { THINGS, Throws, throwable } from '../monstre/kastevaapen.js';

const [EYES, TALL] = [0.75, 1.75];      // øynene til en ape og til en vakt, over bakken
const HIDDEN = 1.15;                    // i gresset er du skjult når hodet ikke er høyere enn dette over bakken
const [NEAR, MOVES] = [2.2, 4.2];       // men så nær ser den deg likevel, og så nær når du løper
const PACE = 1.22;                      // så mye fortere enn ellers løper apene her
const SPOTS = 4.5;                      // så nær må en ape i spillet være for å se et kort
const READS = 2.2;                      // sekunder en ape bruker på å dra kortet
const [PICKS, OPENS] = [1.5, 1.7];      // sekunder en ape bruker på buret, minst og mest
const CONE = 1.15;                      // så langt til hver side ser vakten
const THROWS = [2.2, 9];                // så nær og så langt unna kaster den
const SHOWN = 34;
const POSTS = [[32, 14.6], [22.6, 18.6], [41.6, 18.4], [32.6, 21.6], [18.2, 23], [10.8, 26], [13, 35.6], [19, 33], [27, 30.6], [26.6, 38.8], [33.6, 33.6], [38.6, 32.6], [43.4, 36.6], [47.6, 24.6], [47.6, 36], [54, 28], [53.6, 38], [30, 42.4], [16, 42.2], [46, 42.4]];
const SANDS = [[18, 46.6], [28, 49.6], [32, 51.4], [37.6, 50.6], [45, 46.6]];

const V = (...a) => new THREE.Vector3(...a);
const { clamp, smoothstep: smooth } = THREE.MathUtils;
const pick = (list) => list[Math.floor(Math.random() * list.length)];

export const inGrass = (x, z) => GRASS.some(([a, b, r]) => Math.hypot(a - x, b - z) < r);
export const covered = (x, z, eye) => inGrass(x, z) && eye - ground.at(x, z) < HIDDEN;

// Er det fri sikt fra a til b? Begge har y. Murer, kasser, steiner og bakken er i veien når de er høyere enn linja mellom dem.
export function sightline(bane, a, b) {
  const { x: ax, y: ay, z: az } = a;
  const [dx, dy, dz] = [b.x - ax, b.y - ay, b.z - az];
  const far = Math.hypot(dx, dz);
  const n = Math.ceil(far / 0.9);
  for (let i = 1; i < n; i++) { const t = i / n; if (ground.at(ax + dx * t, az + dz * t) > ay + dy * t) return false; }
  const [mx, mz] = [ax + dx / 2, az + dz / 2];
  for (const box of bane.furniture.boxes) {
    if (box.rail || box.bars || Math.hypot(box.x - mx, box.z - mz) > far / 2 + box.far || !Furniture.crosses(box, ax, az, b.x, b.z)) continue;
    const t = clamp(((box.x - ax) * dx + (box.z - az) * dz) / (far * far || 1), 0, 1);
    const y = ay + dy * t;
    if (y < box.high && y > (box.lift ?? -9)) return false;
  }
  return true;
}

// Farten til en som flytter seg, jevnet ut. Et hopp fra et sted til et annet teller ikke.
export function pace(o, delta) {
  const last = o.stood ?? o;
  const now = delta > 0 ? Math.hypot(o.x - last.x, o.z - last.z) / delta : 0;
  o.stood = { x: o.x, z: o.z };
  return THREE.MathUtils.lerp(o.tempo ?? 0, now > 12 ? 0 : now, Math.min(1, delta * 6));
}

// --- Nettet ---

// Det folder seg ut mens det flyr, og det som henger igjen, er strukket rundt den det traff.
export class Nets extends Throws {
  update(delta) {
    super.update(delta);
    for (const { mesh, time } of this.flying) mesh.scale.setScalar(THINGS.nett.size * (1 + 2.4 * smooth(time, 0.05, 0.5)));
  }
}

let shroud = null;
// Tynne snorer som henger litt, med tvinn i fargen og en knute i hvert kryss.
function webShape() {
  if (shroud) return shroud;
  const pile = [];
  const [ROUND, DOWN] = [16, 9];
  const at = (i, j) => { const [a, b] = [((i + (j % 2) / 2) / ROUND) * Math.PI * 2, 0.12 + (j / DOWN) * Math.PI * 0.8]; const r = 0.5 + 0.035 * Math.sin((i % ROUND) * 2.3 + j); return V(Math.sin(a) * Math.sin(b) * r, 0.46 + 0.62 * Math.cos(b), Math.cos(a) * Math.sin(b) * r); };
  const dye = (g, tone) => { const [n, up] = [g.attributes.position.count, g.attributes.normal]; const c = new Float32Array(n * 3); for (let k = 0; k < n; k++) { const t = tone(k) * (0.42 + 0.26 * up.getY(k)); c.set([t, t * 0.93, t * 0.76], k * 3); } g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g.index ? g.toNonIndexed() : g; };
  const rope = (p, q) => {
    const low = p.clone().add(q).multiplyScalar(0.5); low.y -= p.distanceTo(q) * 0.12;
    const g = new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p, low, q), 4, 0.0062, 3, false);
    pile.push(dye(g, (k) => ((Math.floor(k / 4) + (k % 4)) % 2 ? 0.95 : 0.5)));
  };
  for (let j = 0; j < DOWN; j++) for (let i = 0; i < ROUND; i++) {
    const p = at(i, j);
    rope(p, at(i, j + 1)); rope(p, at(i + (j % 2 ? 1 : -1), j + 1));
    if (j) pile.push(dye(new THREE.TetrahedronGeometry(0.016).translate(p.x, p.y, p.z), () => 0.8));
  }
  for (let i = 0; i < ROUND; i++) rope(at(i, DOWN), at(i + 1, DOWN));
  shroud = mergeGeometries(pile);
  return shroud;
}
export function web() { const m = new THREE.Mesh(webShape(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.visible = false; return m; }
export { throwable };

// --- Apene ---

class Fugitive extends Bot {
  get id() { return this.name; }
  get y() { return this.chimp.ground + EYES; }
  face() { return this.scared > 0 ? 'horror' : this.seated ? 'sad' : super.face(); }
}

export class Fugitives extends Squad {
  constructor(chapter, names) {
    const { game, group, guides } = chapter;
    super(game, group, { guide: guides.ape, count: E.apes - 1, door: { x: 32, z: 10.4 }, Kind: Fugitive, names });
    Object.assign(this, { chapter, claims: new Map(), seen: new Set(), looked: new Set() });
    // Stedene de kan flykte til: gresset, og resten av øya.
    this.refuges = [...GRASS.filter((g) => g[1] < FENCE).map(([x, z]) => ({ x, z, grass: true })), ...POSTS.map(([x, z]) => ({ x, z }))].filter((p) => guides.ape.cell(p.x, p.z) >= 0);
  }

  get rules() { return this.chapter.rules; }
  get net() { return this.chapter.net; }
  get room() { return E.apes - 1 - this.net.pals.length; }
  get walkers() { return this.bots.filter((b) => !this.rules.get(b.id)?.guard); }

  ground(x, z, who) { return this.bane.floorFor(x, z, who?.chimp?.ground ?? who?.y ?? ground.at(x, z)); }

  free(x, z, who) {
    const { bane, chapter } = this;
    if (!bane.isInside(x, z)) return false;
    const y = who?.chimp?.ground ?? ground.at(x, z);
    if (Math.abs(bane.floorFor(x, z, y) - y) > 0.65) return false;
    return !chapter.boxes.ape.stands(x, bane.floorFor(x, z, y), z, 0.21);
  }

  route(bot, goal) {
    this.guide.y = bot.chimp.ground;
    return super.route(bot, { x: goal.x, z: goal.z, y: goal.y ?? ground.at(goal.x, goal.z) });
  }

  // De kommer inn i buret én om gangen den første gangen.
  arrive(delta) {
    if (this.bots.length > this.room) { const b = this.bots.at(-1); this.part(b); this.rules.drop(b.id); return null; }
    if (!this.waiting?.length || this.bots.length >= this.room || (this.next = (this.next ?? 0) - delta) > 0) return null;
    this.next = 0.4;
    const b = this.admit();
    if (b) this.sit(b, this.bots.length - 1);
    return b;
  }

  seat(i) { return [[-1.5, 0.9], [1.5, 0.9], [-1.7, -0.6], [1.7, -0.6], [0.1, -1.1], [0.8, 0.2]][i % 6].map((v, k) => v + (k ? (PEN.z0 + PEN.z1) / 2 : 32)); }

  // Inn i buret, med en gang.
  sit(b, i = this.bots.indexOf(b)) {
    const [x, z] = this.seat(i);
    b.leave();
    b.forget();
    for (const arm of b.chimp.own) arm.foot = null;
    Object.assign(b.chimp, { x, z, ground: ground.at(x, z), heading: between(-0.6, 0.6) });
    Object.assign(b, { goal: null, scared: 0, pause: 0, tired: 0, hold: 0, shown: 0, alarmed: 0, way: {}, task: null, refuge: null, guardSeen: null });
  }

  gather() { this.claims.clear(); this.seen.clear(); this.looked.clear(); this.bots.forEach((b, i) => { this.sit(b, i); b.lag = between(0.1, 1.6) * (1.3 - b.who.nerve * 0.6); }); }

  update(delta) {
    super.update(delta);
    const { head } = this.game;
    this.thinks = (this.thinks ?? 0) - delta;
    if (this.thinks < 0) { this.thinks = 0.25; this.share(); }
    for (const b of this.bots) {
      const p = this.rules.get(b.id);
      const away = !p || p.guard;
      if (away) { b.chimp.root.visible = b.plate.visible = false; continue; } // nå er den vakten
      b.seated = p.at === 'bur';
      b.scared = Math.max(0, (b.scared ?? 0) - delta);
      b.shown = Math.max(0, (b.shown ?? 0) - delta);
      const far = gap(b, head);
      b.secret = this.chapter.guards && p.at === 'fri' && covered(b.x, b.z, b.chimp.ground + EYES); // navnet skal ikke røpe hvor den ligger
      if (this.net.leads) b.update(delta, head, this.want(b, p, delta) ?? { x: b.x, z: b.z }); else this.net.puppet(b, delta);
      b.chimp.root.visible = far < SHOWN || b.shown > 0;
      b.tempo = pace(b, delta);
      b.inked(far < 5);
      this.colour(b, delta, head);
    }
  }

  // Etter hornet synes de gjennom murene.
  colour(b, delta, head) {
    const { uFront, uAura, uTorch } = (b.chimp ?? b).figure.uniforms;
    const glow = Math.min(1, b.shown / 0.8);
    uFront.value = glow > 0 ? 1 : 0;
    if (uTorch) uTorch.value = 0.2 * Math.max(0, 1 - gap(b, head) / 9);
    uAura.value.set(0.9 * glow, 0.5 * glow, 0.08 * glow);
  }

  // Det noen av dem ser nå.
  share() {
    const { rules, everyone } = this.chapter;
    const list = everyone.filter((o) => rules.get(o.id)?.at === 'fri' && !rules.get(o.id).guard);
    rules.cards.forEach((c, n) => { if (!c.by && !c.used && !this.seen.has(n) && list.some((o) => Math.hypot(o.x - c.x, o.z - c.z) < SPOTS && sightline(this.bane, { x: o.x, y: o.y, z: o.z }, { x: c.x, y: ground.at(c.x, c.z) + (c.up ? 2.6 : 0.8), z: c.z }))) this.seen.add(n); });
    rules.spots.forEach((s, i) => { if (list.some((o) => Math.hypot(o.x - s.x, o.z - s.z) < 3.4)) this.looked.add(i); });
  }

  // Hva den vil nå: { x, z, close, speed, act }.
  want(b, p, delta) {
    const { rules, chapter } = this;
    const here = { x: b.x, z: b.z };
    if (p.at === 'nett') return { ...here, act: 'freeze', more: { fear: 1 } };
    if (p.at === 'ute') return { ...here, act: b.who.nerve > 0.6 ? 'beat' : 'hop' };
    if (rules.state === 'klar' || rules.state === 'hjem') return { ...here, act: rules.wait < 2 ? 'hop' : undefined };
    if (rules.state !== 'runde') return { ...here, act: p.score && rules.table[0] === p ? 'beat' : 'sit' };
    if (p.at === 'bur') return this.jailed(b, delta);
    if (b.lag > 0) { b.lag -= delta; return here; }
    if (b.pause > 0) return null;
    const run = b.who.speed * PACE;
    const guard = this.danger(b, delta);
    if (guard) return this.flee(b, guard, run, delta);
    if (b.scared > 0 && inGrass(b.x, b.z)) return { ...here, act: 'freeze', more: { fear: 0.6 } };
    // Hva den skal, regnes ut et par ganger i sekundet, og med en gang når noe er gjort.
    if (!b.task || this.clock > b.rethinks) { b.task = this.job(b, p); b.rethinks = this.clock + between(0.35, 0.6); }
    return this.work(b, b.task, run, delta);
  }

  jailed(b, delta) {
    const { game } = this;
    b.hails = (b.hails ?? between(1, 4)) - delta;
    if (b.hails < 0) {
      b.hails = between(4, 9);
      const pal = this.chapter.everyone.filter((o) => { const r = this.rules.get(o.id); return r && !r.guard && r.at === 'fri' && gap(o, b) < 12; })[0];
      if (pal && b.sees(pal, 12)) b.stop('wave', 1.6, { at: V(pal.x, 1.4, pal.z) }); else if (gap(game.head, b) < 14) b.cry('sjimp-klynk2', 1);
    }
    return b.pause > 0 ? null : { x: b.x, z: b.z, act: b.who.nerve > 0.6 ? undefined : 'sit' };
  }

  // Ser den vakten, eller hører den ham løpe rett ved?
  danger(b, delta) {
    const { guardAt: g } = this.chapter;
    if (!g || this.rules.early) return null;
    const near = gap(b, g);
    const seen = near < 15 && b.sees(g, 15) && sightline(this.bane, { x: b.x, y: b.y, z: b.z }, { x: g.x, y: g.y ?? ground.at(g.x, g.z) + TALL, z: g.z });
    if (b.notices('vakt', seen || near < 3.4, delta, 0.8)) { b.guardSeen = { x: g.x, z: g.z, at: this.clock }; }
    const fresh = b.guardSeen && this.clock - b.guardSeen.at < 2.5;
    if (!fresh) return null;
    const after = g.after === b.id;
    return near < (after ? 13 : 6.5 + 2.5 * (1 - b.who.nerve)) ? { g, near, after, seen } : null;
  }

  flee(b, { g, near, after, seen }, run, delta) {
    b.scared = 1.6;
    if (!b.alarmed) { b.alarmed = 1; if (near < 9) b.cry(near < 5 ? 'sjimp-skrik' : 'sjimp-rop', 1); }
    // Vakten sikter: et raskt hopp til siden, hvis den er kjapp nok.
    if (after && g.aims && b.dodged !== g.aims && seen) {
      b.dodged = g.aims;
      if (Math.random() < 0.25 + 0.4 * b.who.wits) {
        const way = Math.atan2(b.x - g.x, b.z - g.z) + (Math.random() < 0.5 ? 1 : -1) * Math.PI / 2;
        for (const s of [1, -1]) { const at = { x: b.x + Math.sin(way) * 2.4 * s, z: b.z + Math.cos(way) * 2.4 * s }; if (this.free(at.x, at.z, b)) { b.refuge = { ...at, until: this.clock + 0.9 }; break; } }
      }
    }
    // Er den ute av syne og kommet til gresset, blir den liggende.
    if (!seen && inGrass(b.x, b.z) && near > 3) return { x: b.x, z: b.z, act: 'freeze', more: { fear: 0.9 } };
    if (!b.refuge || this.clock > b.refuge.until || gap(b, b.refuge) < 0.8) {
      const mine = this.guide.ranges({ x: b.x, y: b.chimp.ground, z: b.z });
      const his = this.guide.ranges({ x: g.x, y: ground.at(g.x, g.z), z: g.z });
      let [best, most] = [null, -Infinity];
      for (const r of this.refuges) {
        const [m, h] = [mine(r), his(r)];
        if (m < 1 || m > 13) continue;
        const score = Math.min(8, h - m) * 1.5 + (r.grass ? 2 : 0) + (this.bane.wallsBetween(g.x, g.z, r.x, r.z) ? 3 : 0) - 0.12 * m + between(0, 3) * (1.3 - b.who.wits);
        if (score > most) [best, most] = [r, score];
      }
      b.refuge = { ...(best ?? { x: 2 * b.x - g.x, z: 2 * b.z - g.z }), until: this.clock + between(1.6, 2.6) };
    }
    return { x: b.refuge.x, z: b.refuge.z, close: 0.4, speed: run * 1.08 };
  }

  // Det viktigste den kan gjøre nå.
  job(b, p) {
    const { rules, chapter } = this;
    const card = rules.cards.findIndex((c) => c.by === b.id);
    const range = this.guide.ranges({ x: b.x, y: b.chimp.ground, z: b.z });
    const { guardAt: g } = chapter;
    const risk = (at) => (g && b.guardSeen && this.clock - b.guardSeen.at < 8 ? Math.max(0, 9 - gap(b.guardSeen, at)) : 0);
    if (card >= 0) return { what: 'port', at: [0, 1].map((i) => { const [, c] = GATES[i]; const at = { x: c + 0.6, z: FENCE - 1.25, gate: i }; return [range(at) + risk(at), at]; }).sort((q, r) => q[0] - r[0])[0][1] };
    // Sitter det noen i buret, går den nærmeste av de modige. Du blir hentet først.
    const jailed = rules.caught;
    if (jailed.length) {
      const rescuers = this.walkers.filter((o) => rules.get(o.id)?.at === 'fri' && !rules.cards.some((c) => c.by === o.id)).sort((q, r) => gap(q, LOCKS[0]) - 9 * q.who.nerve - gap(r, LOCKS[0]) + 9 * r.who.nerve);
      const many = rules.open ? (jailed.length > 1 ? 1 : 0) : jailed.length > 2 || jailed.some((o) => o.real) ? 2 : 1;
      if (rescuers.slice(0, many).includes(b)) return { what: 'bur', at: LOCKS.map((l) => ({ x: l.x, z: l.z + (l.turn ? -0.5 : 0.5), lock: l })).map((at) => [range(at) + 1.4 * risk(at) + (at.lock.turn ? 0 : 2), at]).sort((q, r) => q[0] - r[0])[0][1] };
    }
    if (rules.open) return { what: 'baat', at: { x: BOAT.x - 1.3, z: BOAT.z - 1.4 } };
    const lies = rules.cards.map((c, n) => ({ ...c, n })).filter((c) => !c.by && !c.used && this.seen.has(c.n) && ![...this.claims].some(([id, o]) => o === `k${c.n}` && id !== b.id && rules.get(id)?.at === 'fri'));
    const near = lies.map((c) => [range({ x: c.x, y: c.up ? 2.6 : undefined, z: c.z }), c]).filter(([r]) => r >= 0).sort((q, r) => q[0] - r[0])[0];
    if (near) { this.claims.set(b.id, `k${near[1].n}`); return { what: 'kort', at: near[1] }; }
    // Leter der ingen har sett. Hver holder seg til sin del av øya så lenge det går.
    const claimed = this.claims.get(b.id);
    const left = rules.spots.map((s, i) => ({ ...s, i })).filter((s) => !this.looked.has(s.i));
    if (!left.length) this.looked.clear();
    let to = left.find((s) => claimed === `s${s.i}`);
    if (!to && left.length) {
      const others = [...this.claims].filter(([id]) => id !== b.id).map(([, c]) => c);
      to = left.map((s) => [range({ x: s.x, y: s.up ? 2.6 : undefined, z: s.z }) + (others.includes(`s${s.i}`) ? 14 : 0) + risk(s) + between(0, 8), s]).sort((q, r) => q[0] - r[0])[0][1];
      this.claims.set(b.id, `s${to.i}`);
    }
    return { what: 'leter', at: to ?? pick(this.refuges) };
  }

  work(b, { what, at }, run, delta) {
    const { rules } = this;
    const far = Math.hypot(at.x - b.x, at.z - b.z);
    const low = !at.up || b.chimp.ground > 2;
    const there = far < (what === 'baat' ? 1.7 : 0.8) && low;
    if (!there) { b.hold = 0; b.alarmed = 0; return { x: at.x, z: at.z, y: at.up ? 2.6 : undefined, close: 0.3, speed: run * (what === 'leter' ? 0.62 : what === 'baat' || what === 'port' ? 1.05 : 0.95) }; }
    if (what === 'kort') { b.task = null; rules.grab(b.id, at.n); this.claims.delete(b.id); return null; }
    if (what === 'baat') { rules.leave(b.id); return null; }
    if (what === 'leter') { b.task = null; this.looked.add(at.i); this.claims.delete(b.id); b.stop('search', between(1.4, 3.2)); return null; }
    b.hold += delta;
    const need = what === 'port' ? READS : between(PICKS, OPENS);
    const face = what === 'port' ? { x: at.x, z: FENCE + 1 } : { x: 32, z: 10 };
    b.turn(delta, face.x, face.z, 8);
    if (b.hold > need) { b.hold = 0; b.task = null; if (what === 'port') rules.use(b.id, at.gate); else rules.release(b.id); }
    return { x: b.x, z: b.z, act: 'point', more: { to: V(face.x, ground.at(b.x, b.z) + 0.9, face.z), cry: 'sjimp-klynk' } };
  }

  dispose() { super.dispose(); }
}

// --- Vakten ---

export class Keeper {
  // file er figuren, se loadGuards i vakter.js. Hos en venn som ikke leder, går den dit den er der.
  constructor(chapter, file) {
    const { game, bane, group } = chapter;
    Object.assign(this, { chapter, game, bane, guide: chapter.guides.guard, state: 'venter', aims: 0, clock: 0, cool: 0, seen: new Map(), visited: [], after: null, vx: 0, vz: 0 });
    this.body = new Guard(file, game, bane, group, { x: 32, y: ground.at(32, 42.4), z: 42.4 }, { round: 0 });
    this.body.watching = () => this.eyes;
    this.hand = throwable('nett');
    this.hand.scale.setScalar(THINGS.nett.size * 1.5);
    this.hand.visible = false;
    group.add(this.hand);
    this.hide();
  }

  get x() { return this.body.x; }
  get z() { return this.body.z; }
  get y() { return this.body.y + TALL; }
  get on() { return this.body.root.visible; }
  get plan() { return this.chapter.rules.plan; }

  hide() { this.body.root.visible = this.hand.visible = false; this.body.shadow.lay(0, -50, 0, 0, this.body.figure); this.on2 = false; }

  start({ x, z }) {
    Object.assign(this.body, { x, z, y: ground.at(x, z), heading: Math.PI, state: 'vakt' });
    Object.assign(this, { state: 'venter', after: null, aims: 0, cool: 1, goal: null, lost: 0, path: null, doing: null, on2: true });
    this.seen.clear();
    this.visited.length = 0;
    this.body.root.visible = true;
    this.play('Stå');
  }

  play(name, how) { if (this.doing === name) return; this.doing = name; this.body.figure.play(name, how); }

  hear(at) { if (['runde', 'leter', 'hører'].includes(this.state)) Object.assign(this, { state: 'hører', goal: { x: at.x, z: at.z }, left: 7 }); }

  // Går mot et sted. Svarer ja når den er framme.
  go(delta, to, speed, close = 0.5) {
    const b = this.body;
    if (gap(b, to) < close) { b.keen2 = 0; return true; }
    this.rethink = (this.rethink ?? 0) - delta;
    if (!this.path || this.rethink < 0 || gap(b, this.path) < 0.2) {
      Object.assign(this.guide, { x: b.x, y: b.y, z: b.z });
      this.path = this.guide.next({ x: to.x, z: to.z, y: to.y === undefined ? ground.at(to.x, to.z) : to.y - EYES }) ?? to;
      this.rethink = 0.25;
    }
    const want = Math.atan2(this.path.x - b.x, this.path.z - b.z);
    b.heading += wrap(want - b.heading) * Math.min(1, delta * 6);
    const step = Math.min(speed * delta * Math.max(0.35, Math.cos(wrap(want - b.heading))), gap(b, this.path));
    const at = this.slide(b.x + Math.sin(want) * step, b.z + Math.cos(want) * step);
    Object.assign(b, at);
    if (speed > 2.1) this.play('Jakt', { fade: 0.18, speed: 0.33 * speed }); else this.play('Gå', { fade: 0.2, speed: 1.02 * speed });
    return false;
  }

  // Skuldrene skal ikke gjennom hjørnene.
  slide(x, z) {
    const { boxes } = this.chapter;
    for (const b of boxes.guard.around(x, z)) {
      if (b.high < this.body.y + 0.4 || (b.lift ?? -9) > this.body.y + 1.9 || Furniture.distance(b, x, z) >= 0.27) continue;
      const [u, v] = Furniture.inside(b, x, z);
      const [ou, ov] = [u - clamp(u, -b.wide / 2, b.wide / 2), v - clamp(v, -b.deep / 2, b.deep / 2)];
      const d = Math.hypot(ou, ov);
      if (d < 1e-4) continue;
      const [nu, nv] = [u + (ou / d) * (0.27 - d), v + (ov / d) * (0.27 - d)];
      x = b.x + nu * b.cos + nv * b.sin;
      z = b.z - nu * b.sin + nv * b.cos;
    }
    return { x, z };
  }

  // Hvor godt den ser en ape, fra 0 til 1.
  sees(o) {
    const b = this.body;
    const far = gap(b, o);
    const { sight } = this.plan;
    if (far > sight * grade().seen) return 0;
    const off = Math.abs(wrap(Math.atan2(o.x - b.x, o.z - b.z) - b.heading));
    if (off > CONE && far > 1.6) return 0;
    if (covered(o.x, o.z, o.y) && far > (o.tempo > 1.4 ? MOVES : NEAR)) return 0;
    if (!sightline(this.bane, { x: b.x, y: this.y, z: b.z }, o)) return 0;
    return 0.35 + 0.65 * (1 - smooth(far, 3, sight));
  }

  // Alle den kan fange.
  get prey() {
    const { rules, everyone } = this.chapter;
    return everyone.filter((o) => { const p = rules.get(o.id); return p && !p.guard && p.at === 'fri'; });
  }

  update(delta) {
    if (!this.on2) return;
    const { body, chapter, plan } = this;
    const { rules } = chapter;
    this.clock += delta;
    this.cool -= delta;
    const { uRed, uMuch } = body.sign.material.uniforms;
    let [show, red] = [0, 0];
    if (rules.state !== 'runde' || rules.early) { this.state = 'venter'; this.play('Stå'); this.eyes = null; } else if (chapter.net.leads) {
      const prey = this.prey;
      let [target, best] = [null, Infinity];
      for (const o of prey) {
        const sure = this.sees(o);
        const n = clamp((this.seen.get(o.id) ?? 0) + (sure ? sure * delta * 2.4 * grade().seen : -delta * 0.7), 0, 1);
        this.seen.set(o.id, n);
        show = Math.max(show, n);
        if (n >= 1 && sure && gap(o, body) - (o.id === this.after ? 3 : 0) < best) [target, best] = [o, gap(o, body) - (o.id === this.after ? 3 : 0)];
      }
      this.act(delta, target, prey, plan);
      red = ['jager', 'sikter'].includes(this.state) ? 1 : 0;
      if (red) show = 1;
    } else { red = this.after ? 1 : 0; show = red; }
    uRed.value += (red - uRed.value) * Math.min(1, delta * 12);
    uMuch.value += (show - uMuch.value) * Math.min(1, delta * 8);
    body.state = 'vakt';
    body.keen2 = red;
    body.place(delta);
    this.carry();
  }

  act(delta, target, prey, plan) {
    const { body, chapter } = this;
    const { rules } = chapter;
    const { fierce } = grade();
    if (this.state === 'sikter') { this.aim(delta, prey, plan); return; }
    if (this.state === 'kastet') { if ((this.left -= delta) < 0) this.state = target ? 'jager' : 'leter'; if (this.left < -1) this.left = 5; return; }
    if (target) {
      if (this.state !== 'jager') { if (this.after !== target.id) { body.voice.once('knurr', 1, undefined, 1.25); chapter.spotted(target.id); } this.state = 'jager'; }
      this.after = target.id;
      this.last = { x: target.x, z: target.z, y: target.y };
      this.lost = 0;
      this.eyes = V(target.x, target.y, target.z);
      const far = gap(body, target);
      if (far < THROWS[1] && far > 0.6 && this.cool < 0) { Object.assign(this, { state: 'sikter', left: plan.aim / fierce, aims: this.clock }); this.play('Angrep', { once: true, fade: 0.12, speed: 0.62 }); body.voice.once('sving', 1.1, undefined, 0.7); return; }
      this.go(delta, target, plan.run * fierce, far < THROWS[0] ? 1.5 : 0.8);
      return;
    }
    if (this.state === 'jager') { this.state = 'leter'; this.left = plan.seek; this.goal = this.last; }
    if (this.state === 'leter' || this.state === 'hører') {
      this.left -= delta;
      if (this.left < 0) { Object.assign(this, { state: 'runde', after: null, goal: null }); this.seen.clear(); return; }
      if (this.goal && this.go(delta, this.goal, (this.state === 'leter' ? plan.run * 0.9 : plan.walk * 1.3) * fierce)) { this.goal = null; this.stare = 0.9; this.play('Stå'); }
      if (!this.goal && (this.stare -= delta) < 0) { const a = Math.random() * 6.3; this.goal = { x: body.x + Math.sin(a) * between(3, 6), z: body.z + Math.cos(a) * between(3, 6) }; if (this.guide.cell(this.goal.x, this.goal.z) < 0) this.goal = null; }
      if (!this.goal) body.heading += delta * 1.6 * (Math.sin(this.clock * 1.7) > 0 ? 1 : -1);
      this.after = this.state === 'leter' && this.left > plan.seek - 1.5 ? this.after : null;
      this.eyes = null;
      return;
    }
    this.state = 'runde';
    this.after = null;
    this.eyes = null;
    if (!this.goal) {
      if ((this.stare = (this.stare ?? 0) - delta) > 0) { body.heading += delta * 0.9 * Math.sin(this.clock * 1.3); this.play('Stå'); return; }
      this.goal = this.beat(rules);
    }
    if (this.go(delta, this.goal, (rules.open ? plan.run * 0.85 : plan.walk) * fierce)) { this.goal = null; this.stare = between(0.5, 1.8); }
  }

  // Portene gikk opp. Da må den ned på stranden før apene.
  rush() { if (!['jager', 'sikter', 'kastet'].includes(this.state)) { this.state = 'runde'; this.goal = null; this.stare = 0; } }

  // Neste sted på runden. Den ser innom buret når noen sitter der, og er porten åpen, holder den seg mest på stranden.
  beat(rules) {
    const r = Math.random();
    const list = rules.open && r < 0.85 ? SANDS : rules.caught.length && r < 0.3 ? [[32, 15], [28, 13.6], [36.4, 8.6], [27.4, 8.4]] : POSTS;
    const fresh = list.filter((p) => !this.visited.includes(p));
    const [x, z] = (fresh.length ? fresh : list).map((p) => [Math.hypot(p[0] - this.x, p[1] - this.z) * between(0.4, 1.4), p]).sort((a, b) => a[0] - b[0])[0][1];
    this.visited.push(list.find((p) => p[0] === x && p[1] === z));
    if (this.visited.length > 9) this.visited.shift();
    return { x, z };
  }

  // Den hever nettet, og da rekker du å komme deg unna.
  aim(delta, prey, plan) {
    const { body } = this;
    const o = prey.find((p) => p.id === this.after);
    this.left -= delta;
    if (o) {
      this.eyes = V(o.x, o.y, o.z);
      body.heading += wrap(Math.atan2(o.x - body.x, o.z - body.z) - body.heading) * Math.min(1, delta * 7);
      const k = Math.min(1, delta * 6);
      if (this.was?.id === o.id && delta > 0) { this.vx += ((o.x - this.was.x) / delta - this.vx) * k; this.vz += ((o.z - this.was.z) / delta - this.vz) * k; }
      this.was = { id: o.id, x: o.x, z: o.z };
    }
    if (this.left > 0) return;
    this.cool = E.cool * between(0.9, 1.3);
    this.doing = null;
    Object.assign(this, { state: 'kastet', left: 0.45 });
    if (!o || gap(o, body) > THROWS[1] * 1.3) return;
    const from = this.palm();
    const time = Math.max(0.12, gap(o, body) / plan.throw);
    const lead = 0.7 * Math.min(time, 0.6);
    const to = V(o.x + clamp(this.vx, -4, 4) * lead, o.y - 0.25, o.z + clamp(this.vz, -4, 4) * lead);
    const speed = to.sub(from).divideScalar(time);
    speed.y += 0.5 * THINGS.nett.weight * time;
    this.vx = this.vz = 0;
    this.was = null;
    this.chapter.cast(from, speed, 'vakt');
  }

  palm() {
    const hand = this.body.figure.bones['Hånd.R'] ?? this.body.figure.bones.HåndR ?? this.body.figure.bones['Hånd_R'];
    if (hand) return hand.getWorldPosition(V());
    const h = this.body.heading;
    return V(this.x + Math.sin(h) * 0.35 - Math.cos(h) * 0.3, this.y + 0.2, this.z + Math.cos(h) * 0.35 + Math.sin(h) * 0.3);
  }

  carry() {
    this.hand.visible = this.state === 'sikter' || (this.cool < 0.6 && this.state !== 'kastet' && this.state !== 'venter');
    if (this.hand.visible) this.hand.position.copy(this.palm());
  }

  dispose() { this.hand.removeFromParent(); this.body.dispose(); }
}
