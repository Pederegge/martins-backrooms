// Medspillerne i arenaen. De slåss sammen med deg i Gladiator og Bossjakt, men de er ikke noe bedre enn andre spillere:
// de bommer, venter for lenge, tar for stor sjanse og blir slått ned. Da må du hjelpe dem opp, eller vente til bølgen er over.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL } from './bane.js';
import { Bot, Squad, between, gap, wrap } from './medspillere.js';
import { litMaterial } from '../monstre/figur.js';
import { attackOf } from '../monstre/angrep.js';
import { along } from './flokk.js';
import { callPartner, hasPartner } from './kampdyr.js';
import { pick } from './smaatt.js';

const HEALTH = 3;        // så mange slag tåler de før de blir liggende
const DOWN = 1.6;        // det første slaget slår dem over ende så lenge, i sekunder
const FORCE = 0.5;       // og så hardt slår de, der 1 er et vanlig slag med sverdet ditt
const [WIND, SWING, DONE] = [0.42, 0.56, 0.95]; // sekunder i et slag: når det kommer, når det treffer, og når det er over
const REACH = 1.15;      // så langt når de, i meter ut fra monsteret
const HELP = 1.35;       // så nær må du være for å hjelpe en opp
const WAITS = 5;         // så langt fra titanen eller sjømonsteret venter de når det ikke er noe å slå på, i meter
const LIFTS = 0.7;       // sekunder det tar
const PATIENCE = 11;     // så lenge er et monster etter en av dem før det velger på nytt
const TURN = [3, 6];     // sekunder mellom hver gang et monster får lyst på en av dem
const LINE = [4, 4.8];    // midt i kampen tegnes ikke omrisset lenger unna enn dette, for å spare brillene
const ALONE = 0.3;       // så ofte lar det siste monsteret, eller en boss, dem være i fred når det kunne valgt en av dem
const ROOM = 1.9;        // så langt fra deg holder de seg i kampen, så du kan svinge sverdet og rygge
const BIG = 10;          // livet til dem som regnes som bosser
const EASY = [0.3, 1.2]; // sekunder mellom slagene når det er en boss. Da slår de oftere og svakere, se aid i monstre/monster.js
const SHY = 3.5;         // så lenge holder den som nettopp ble slått av en boss, seg unna
const TEASE = 0.35;      // så ofte slår de seg på brystet for å lokke en stor en vekk fra deg, mens de venter på en åpning
// Vennene dine er bedre enn de tilfeldige på hver sin måte. health er slagene de tåler, force hvor hardt de slår, og lures hvor gjerne monstrene går etter dem.
// Bo tåler mye og slår monstrene over ende, Kiki er lett å bli irritert på og slår dem vekk fra deg, og Pip hacker, så lynet slår ned i dem som er nærmest deg.
const GIFTS = [
  { health: 6, force: 1.6, lures: 4, stun: 1.8, every: [7, 10], shove: 1.6 },
  { health: 3, force: 0.9, lures: 2.5, stun: 0.8, every: [4, 6], shove: 2.6 },
  { health: 2, force: 0.7, lures: -3, zap: [12, 16], types: 1.1, stun: 2.6, most: 3, far: 10 },
];
const NONE = { health: HEALTH, force: 1, lures: 0 };
const WARNS = [7, 14];   // sekunder mellom hver gang Pip sier fra om det som er bak deg
const CLOSE = 5.5;       // så langt fra deg går de når ingen er etter dem

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const up = V(0, 1, 0);

// Et kort bronsesverd med skaft av tre.
let shape = null;
function blade() {
  if (shape) return shape;
  const paint = (g, colour) => {
    const c = new THREE.Color(colour);
    const flat = g.toNonIndexed();
    flat.deleteAttribute('uv');
    flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return flat;
  };
  shape = mergeGeometries([
    paint(new THREE.CylinderGeometry(0.017, 0.02, 0.16, 8), '#5b3a20'),
    paint(new THREE.SphereGeometry(0.03, 8, 6).translate(0, -0.09, 0), '#a9793a'),
    paint(new THREE.BoxGeometry(0.17, 0.028, 0.045).translate(0, 0.09, 0), '#a9793a'),
    paint(new THREE.CylinderGeometry(0.036, 0.045, 0.4, 4).scale(1, 1, 0.3).translate(0, 0.3, 0), '#c9a15a'),
    paint(new THREE.ConeGeometry(0.036, 0.13, 4).scale(1, 1, 0.3).translate(0, 0.565, 0), '#d8b878'),
  ]);
  return shape;
}

class Fighter extends Bot {
  constructor(...how) {
    super(...how);
    this.sword = new THREE.Mesh(blade(), litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), this.chimp.figure.uniforms));
    this.sword.frustumCulled = false;
    this.sword.visible = false;
    this.squad.group.add(this.sword);
    this.edge = V(0, 1, 0); // veien bladet peker
    Object.assign(this, { rest: between(0.5, 2), foe: null, floored: false, trick: between(4, 7), warns: 3 });
    this.health = this.gift.health;
  }

  get gift() { return GIFTS[this.who.pal] ?? NONE; }

  // Pip taster på armbåndet.
  type(delta, act) {
    const { gift, squad } = this;
    if (!act.said) { act.said = true; this.says(pick(['Hacking... easy.', 'Watch the genius.', 'Zap time!']), 'undring'); }
    if (act.time > gift.types && !act.done) { act.done = true; squad.zap(this); }
    const tap = (s) => this.at(s * 0.1, 0.5 + 0.03 * Math.sin(act.time * 24 + s * 1.6), 0.28);
    return { look: this.at(0, 0.35, 0.4), hands: { L: tap(1), R: tap(-1) } };
  }

  update(delta, eye, wish) {
    super.update(delta, eye, wish);
    this.secret = this.squad.fighting && !this.floored; // navnet er borte mens de slåss
    const far = gap(this, eye);
    if (!this.squad.fighting || far < LINE[0]) this.inked(true); else if (far > LINE[1]) this.inked(false);
    // Bladet følger hånden. Går den på hendene, henger det på ryggen.
    const { sword, chimp } = this;
    sword.visible = this.armed && chimp.root.visible;
    if (!sword.visible) return;
    const walking = chimp.pace > 0.3;
    const want = walking ? chimp.spot(0.5, 0.85, -0.12).sub(V(this.x, chimp.ground, this.z)) : this.aim ?? chimp.spot(-0.05, 0.9, 0.35).sub(V(this.x, chimp.ground, this.z));
    this.edge.lerp(want.normalize(), Math.min(1, delta * (this.aim ? 26 : 9))).normalize();
    if (walking) chimp.figure.bones.Bryst.getWorldPosition(sword.position).add(chimp.spot(-0.12, -0.05, -0.17).sub(V(this.x, chimp.ground, this.z)));
    else chimp.figure.bones.HåndR.getWorldPosition(sword.position).addScaledVector(this.edge, 0.05);
    sword.quaternion.setFromUnitVectors(up, this.edge);
    sword.scale.setScalar(this.size);
    this.aim = null;
  }

  // Et slag: løfter sverdet over skulderen, og fører det ned foran seg.
  strike(delta, act) {
    const m = act.foe;
    this.turn(delta, m.hunter.x, m.hunter.z, act.time < WIND ? 9 : 2);
    const go = smooth(act.time, WIND, SWING + 0.06);
    const back = smooth(act.time, 0, WIND * 0.7) * (1 - smooth(act.time, SWING + 0.15, DONE));
    const side = act.side ??= Math.random() < 0.5 ? 1 : -1;
    const hand = this.at(-0.24 + side * 0.32 * (go - 0.4), 0.45 + 0.5 * back - 0.55 * go * back, 0.2 + 0.32 * go * back);
    this.aim = this.at(-0.1 + side * 0.5 * (go - 0.3), 1.2 - 1.05 * go, -0.35 + 1.2 * go).sub(V(this.x, this.chimp.ground, this.z));
    if (act.time > WIND && !act.swung) { act.swung = true; this.squad.game.hitVoice(hand)?.once(this.armed ? 'fsus' : 'sving', 0.25, undefined, 1.2); if (Math.random() < 0.3) this.cry('sjimp-rop', 0.8); }
    if (act.time > SWING && !act.done) { act.done = true; this.squad.land(this, m); }
    const at = V(m.hunter.x, m.root.position.y + 0.9 * m.kind.size, m.hunter.z);
    return { look: at, hands: { R: hand, L: this.at(0.26, 0.4 + 0.1 * back, 0.24) } };
  }

  // Kaster seg unna. act.way er veien.
  dodge(delta, act) {
    const t = act.time / act.length;
    const go = 4.4 * (1 - t) * delta;
    const [x, z] = [this.x + Math.sin(act.way) * go, this.z + Math.cos(act.way) * go];
    if (this.squad.free(x, z)) Object.assign(this.chimp, { x, z });
    act.high = 0.22 * Math.sin(Math.PI * Math.min(1, t));
    return { look: act.from, hands: { L: this.at(0.36, 0.7, 0.1), R: this.at(-0.36, 0.7, 0.1) } };
  }

  // Hopper over det som feier langs bakken.
  leap(delta, act) {
    act.high = 0.75 * Math.sin(Math.PI * Math.min(1, act.time / act.length));
    if (!act.said) { act.said = true; this.cry('sjimp-rop', 0.7); }
    return { look: this.at(0, 0.8, 3), hands: { L: this.at(0.34, 0.85, 0.12), R: this.at(-0.34, 0.85, 0.12) } };
  }

  // På vakt, med sverdet foran seg.
  guard(delta, act) {
    const m = act.foe;
    this.turn(delta, m.hunter.x, m.hunter.z, 6);
    const sway = 0.03 * Math.sin(this.time * 3);
    this.aim = this.at(0.1, 0.8, 0.5).sub(V(this.x, this.chimp.ground, this.z));
    return { look: V(m.hunter.x, m.root.position.y + m.kind.size, m.hunter.z), hands: { R: this.at(-0.14, 0.46 + sway, 0.32), L: this.at(0.3, 0.3 - sway, 0.22) } };
  }

  // Ligger nede og strekker en hånd etter hjelp.
  fallen(delta, act, eye) {
    const near = gap(eye, this) < 6;
    this.chimp.spin = -1.3 * smooth(act.time, 0, 0.4); // rett over på ryggen
    if (near) this.turn(delta, eye.x, eye.z, 2);
    act.call = (act.call ?? 1.2) - delta;
    if (act.call < 0) { act.call = between(3, 5); this.cry('sjimp-klynk', 1); }
    return { look: near ? eye : null, hands: { L: this.at(0.42, 0.04, -0.3), R: this.at(-0.12, 0.62 + 0.07 * Math.sin(act.time * 7), -0.1) } };
  }

  face() {
    if (this.floored) return 'sad';
    return this.act?.name === 'strike' ? 'brave' : super.face();
  }

  dispose() {
    this.sword.removeFromParent();
    this.sword.material.dispose();
    super.dispose();
  }
}

// Titanen og sjømonsteret er for store til å være vanlige monstre. For vennene er dette det de når av dem akkurat nå,
// og det oppfører seg som et monster: en ankel, nakken, eller en arm som ligger i sanden.
class Part {
  constructor(huge, mate) {
    Object.assign(this, { huge, mate, hit: null, away: 0, sunk: 0, armour: 0, roar: 0, opened: 0, attack: null, prey: null });
    this.kind = { size: 1.6, health: huge.boss.whole };
    this.hunter = { x: huge.x, z: huge.z, stun: 0 };
    this.root = { visible: true, position: V(0, 0, 0) };
    this.voice = { once: (...sound) => { if (this.hit) huge.game.hitVoice(this.hit.at)?.once(...sound); } };
  }

  get health() { return this.huge.boss.health; }

  blocks() { return false; }

  update() {
    const { huge, hunter, root } = this;
    this.hit = huge.within(this.mate);
    const { x, y = 0, z } = this.hit?.at ?? huge;
    Object.assign(hunter, { x, z });
    root.position.y = this.hit ? Math.max(0, Math.min(y - 0.6, 0.8)) : 1.5;
  }

  aid() { if (this.hit) this.huge.sting(this.hit, this.mate); return false; }
}

export class Team extends Squad {
  // Har du med Max eller et dyr som er stort nok, er det med i stedet for den ene av dem. Da er dere like mange uansett.
  constructor(chapter, count = Math.max(hasPartner() ? 1 : 2, along().length)) {
    const { game, quest } = chapter;
    super(game, quest.group, { count, door: { x: 16.5 * CELL, z: 21.4 * CELL }, Kind: Fighter });
    this.chapter = chapter;
    this.maxed = hasPartner() && count < 3; // er alle tre vennene med, er laget fullt
    this.place.yields = true;
    this.place.perches = (game.world.arena?.bowls ?? []).map(({ x, z }) => ({ x, z, r: 0.33, top: 2.2 }));
    this.block = (x, z) => this.place.perches.some((p) => gap(p, { x, z }) < p.r + 0.12);
    this.place.threat = (x, z) => (this.fighting ? Math.min(99, ...this.foes.map((m) => gap(m.hunter, { x, z }))) : 99);
    this.wait = 4;
    this.idle = 0;
    if (this.maxed) this.whistle().catch((error) => { console.error(error); });
  }

  async whistle() {
    const max = await callPartner(this.game, this.group, this.place, this.spawn());
    if (this.gone) { max.dispose(); return; }
    this.max = max;
    max.cheer();
  }

  get fighting() { return this.chapter.state === 'slag'; }
  // Det av titanen eller sjømonsteret som b kan slå på, hvis en av dem er her.
  part(b) {
    const { huge } = this.chapter;
    if (!huge?.alive || huge.state === 'opp') return b.part = null;
    if (b.part?.huge !== huge) b.part = new Part(huge, b);
    b.part.update();
    return b.part;
  }

  get foes() { return this.game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0); }

  // Alt begynner på nytt.
  begin() {
    this.calm();
    this.idle = 0;
    for (const b of this.bots) this.heal(b);
    this.max?.heal();
  }

  heal(b) {
    if (b.floored) b.leave();
    Object.assign(b, { health: b.gift.health, floored: false, foe: null, feeling: null, helped: 0 });
  }

  // Bølgen er slått. De som ligger nede, kommer seg opp igjen, og alle feirer.
  won() {
    this.calm();
    this.max?.cheer();
    for (const b of this.bots) {
      if (b.floored) { this.heal(b); b.stop('pant', between(1.5, 2.5)); }
      b.health = b.gift.health;
      Object.assign(b, { foe: null, joy: between(3, 5), late: between(0.2, 1.2), fived: Math.random() < (b.who.pal === 0 ? 0 : 0.35), feeling: null });
    }
  }

  update(delta) {
    super.update(delta);
    const { game } = this;
    const { head, forward } = game;
    if (this.waiting?.length && !this.fighting && (this.queue = (this.queue ?? 0.6) - delta) < 0) { this.queue = 0.9; this.admit(); }
    const foes = this.fighting ? this.foes : [];
    this.place.sight = foes.length && Math.hypot(forward.x, forward.z) > 0.2 ? { way: Math.atan2(forward.x, forward.z) } : null;
    this.place.room = this.fighting ? ROOM : undefined;
    if (this.fighting) this.hunt(delta, foes); else this.calm();
    this.jokes(delta, !this.fighting && this.bots.every((b) => !(b.joy > 0)));
    Object.assign(this.place.home, { x: head.x, z: head.z, r: 4 });
    for (const b of this.bots) {
      b.armed = this.chapter.state !== 'sverd';
      b.rest -= delta;
      b.shy = (b.shy ?? 0) - delta;
      const part = this.fighting && this.part(b);
      b.update(delta, head, b.floored ? this.lie(b, delta) : this.fighting ? this.fight(b, delta, foes, part) ?? { x: b.x, z: b.z } : this.relax(b, delta));
      if (part && !b.floored && !b.hunter) part.huge.fend({ x: b.x, z: b.z }, b.chimp);
      b.chimp.root.visible = gap(b, head) < 34;
    }
    const { max } = this;
    if (!max) return;
    const part = this.fighting && this.part(max);
    if (this.fighting) max.fight(delta, part?.hit ? [...foes, part] : foes, max.hunter); else max.follow(delta);
    max.root.visible = gap(max, head) < 34;
  }

  // --- Når det er rolig ---

  relax(b, delta) {
    const { head } = this.game;
    if (b.pause > 0) return null;
    const here = { x: b.x, z: b.z };
    if (b.joy > 0) {
      b.joy -= delta;
      if ((b.late -= delta) > 0) return here;
      // Noen vil slå i hånda di først.
      if (!b.fived && gap(b, head) < 12 && !this.bots.some((o) => o !== b && o.act?.name === 'five')) {
        b.joy += delta;
        if (gap(b, head) > 1.25) return { x: head.x, z: head.z, close: 1.15, speed: b.who.speed };
        b.fived = true;
        b.stop('five', 3);
        b.says(['Up top!', 'Did you see me?', 'All my plan!'][b.who.pal], 'jubel');
        return null;
      }
      return { ...here, act: b.who.nerve > 0.75 ? 'beat' : 'hop' };
    }
    if (this.greet(b, delta)) return null;
    // Venter vi på at du skal gjøre noe, viser den hva.
    this.idle += delta / this.bots.length;
    const goal = this.chapter.state === 'sverd' ? this.game.sword.stone : this.chapter.state === 'premie' ? this.chapter.prize?.mesh.position : null;
    if (!goal) this.idle = 0;
    if (goal && this.idle > 12 && b.sees(head, 12)) { this.idle = 0; b.stop('point', 2, { to: V(goal.x, 0.9, goal.z) }); return null; }
    return gap(b, head) > 7 || (b.coming && gap(b, head) > 3) ? { x: head.x, z: head.z, close: 3, speed: b.who.speed * 0.8 } : null;
  }

  // --- Kampen ---

  fight(b, delta, foes, part = null) {
    const { head } = this.game;
    if (b.pause > 0) return null;
    const run = part && this.clear(b, delta, part.huge);
    if (run) return run;
    // Et slag er på vei. Oppdager den det i tide, kaster den seg unna.
    const { hunter: mine } = b;
    if (mine?.attack && !mine.attack.done) {
      const { hunter } = mine;
      const how = attackOf(mine);
      const seen = gap(hunter, b) < (how.reach ?? how.dash?.far ?? how.charge?.far ?? 2) * mine.kind.size + 1 && b.sees(hunter, 8);
      // De modige venter litt for lenge.
      if (b.notices('slag', seen && (mine.attack.locked || b.who.nerve < 0.5), delta, 0.6 + 0.6 * b.who.nerve)) {
        b.forget();
        const away = Math.atan2(b.x - hunter.x, b.z - hunter.z);
        const ways = [away + 1.4, away - 1.4, away].sort(() => Math.random() - 0.5);
        const way = ways.find((w) => this.free(b.x + 1.1 * Math.sin(w), b.z + 1.1 * Math.cos(w))) ?? away;
        b.stop('dodge', 0.42, { way, from: V(hunter.x, 1.1, hunter.z) });
        b.rest = Math.max(b.rest, between(0.1, 0.7));
        return null;
      }
    } else if (b.noticed.has('slag')) b.noticed.delete('slag');
    // Er en annen nede, og ingen er helt nær, hjelper den.
    const mate = this.bots.find((o) => o !== b && o.floored);
    if (mate && !mine && b.who.nerve > 0.3 && foes.every((m) => gap(m.hunter, mate) > 2.6)) {
      if (gap(mate, b) > 0.95) return { x: mate.x, z: mate.z, close: 0.85, speed: b.who.speed };
      b.turn(delta, mate.x, mate.z);
      this.lift(mate, delta);
      return { x: b.x, z: b.z, act: 'point', more: { to: mate.head, cry: 'sjimp-klynk2', said: true } };
    }
    if (this.helps(b, delta, foes)) return null;
    const all = part ? [...foes, part] : foes;
    if (!b.foe || !all.includes(b.foe) || (b.rethink -= delta) < 0) this.target(b, all);
    const foe = b.foe;
    if (!foe) return gap(b, head) > CLOSE ? { x: head.x, z: head.z, close: 3, speed: b.who.speed } : { x: b.x, z: b.z, act: 'search' };
    const { hunter } = foe;
    const far = gap(b, hunter);
    const near = foes.filter((m) => gap(m.hunter, b) < 2.8).length;
    // Blir det for mange, eller er den skadet, trekker den seg mot deg.
    const boss = foe.kind.health >= BIG;
    if ((near > 1 && b.who.nerve < 0.6) || (boss ? b.shy > 0 : b.health < 2 && near && b.who.nerve < 0.9)) {
      b.feeling = 'scared';
      const at = this.retreat(b, hunter);
      return { ...at, close: 0.3, speed: b.who.speed * 1.1 };
    }
    b.feeling = null;
    const reach = REACH * 0.72 + 0.34 * foe.kind.size;
    if (b.rest <= 0) {
      // Den som er på vei til å slå, er farlig å gå inn på. Det ser ikke alle.
      const wild = foe === part && !part.hit ? true : foe.attack && !foe.attack.done && b.sees(hunter) && Math.random() < b.who.wits;
      if (far < reach + 0.2 && !wild) {
        b.stop('strike', DONE, { foe });
        b.rest = boss ? DONE + between(...EASY) + 0.6 * (1 - b.who.nerve) : between(0.7, 2.4) + (1 - b.who.nerve);
        b.side = Math.random() < 0.5 ? 1 : -1;
        return null;
      }
      if (!wild) return { x: hunter.x, z: hunter.z, close: reach * 0.95, speed: b.who.speed * 1.05, look: { x: hunter.x, y: 1, z: hunter.z } };
    }
    // Mens den venter på en åpning, går den rundt monsteret.
    const ring = foe === part && !part.hit ? WAITS : 1.7 + 0.7 * foe.kind.size;
    if (part && (b.tease = (b.tease ?? 3) - delta) < 0) {
      b.tease = between(3, 6);
      if (Math.random() < TEASE + 0.4 * b.who.nerve) { part.huge.stung = b; b.cry('sjimp-rop', 1.1); b.stop('beat', 1.1); return null; }
    }
    if (Math.abs(far - ring) < 0.8 && Math.sin(b.time * 0.9 + b.size * 40) > -0.2) return { x: b.x, z: b.z, act: 'guard', more: { foe } };
    const a = Math.atan2(b.x - hunter.x, b.z - hunter.z) + 0.55 * (b.side ??= 1);
    const at = { x: hunter.x + Math.sin(a) * ring, z: hunter.z + Math.cos(a) * ring };
    if (!this.free(at.x, at.z)) { b.side *= -1; return { x: b.x, z: b.z, act: 'guard', more: { foe } }; }
    return { ...at, close: 0.25, speed: b.who.speed * 0.8, look: { x: hunter.x, y: 1, z: hunter.z } };
  }

  // Det bare Pip kan: hacke, og si fra om det som er bak deg.
  helps(b, delta, foes) {
    b.trick -= delta;
    if (!b.gift.zap) return false;
    const { head, forward } = this.game;
    b.warns -= delta;
    if (b.warns < 0 && foes.some((m) => m.attack && !m.prey && gap(m.hunter, head) < 4 && (m.hunter.x - head.x) * forward.x + (m.hunter.z - head.z) * forward.z < 0)) { b.warns = between(...WARNS); b.says('Behind you!', 'redd'); }
    if (b.trick > 0 || !this.struck(b).length || foes.some((m) => gap(m.hunter, b) < 2.2)) return false;
    b.trick = between(...b.gift.zap);
    b.stop('type', b.gift.types + 0.4);
    return true;
  }

  // De lynet tar: de nærmeste deg.
  struck(b) { const { head } = this.game; return this.foes.filter((m) => m.hunter.stun <= 0 && gap(m.hunter, head) < b.gift.far).sort((p, q) => gap(p.hunter, head) - gap(q.hunter, head)).slice(0, b.gift.most); }

  zap(b) {
    const { game } = this;
    const list = this.struck(b);
    for (const [i, m] of list.entries()) {
      const { x, z } = m.hunter;
      game.might.strike(V(x, this.ground(x, z), z), 0.1 + 0.14 * i, () => { if (!this.gone && m.root.visible) { this.stagger(m, b.gift.stun); m.shaking = true; } });
    }
    if (list.length) game.flat('elyn', 0.5, 1.25);
  }

  stagger(m, seconds) { m.hunter.stun = Math.max(m.hunter.stun, seconds * (m.kind.health >= BIG ? 0.4 : 1)); }

  // Et merke på bakken: der kommer foten, hånden, armen eller en stein. Den som skjønner det i tide, løper ut av det, og en hånd som feier, hopper den over.
  clear(b, delta, huge) {
    const mark = huge.rocks.list.filter((o) => o.time > 0 && gap(o, b) < o.wide + 0.35).sort((x, y) => x.time - y.time)[0];
    if (!b.notices('merke', Boolean(mark), delta, 1 + 1.6 * b.who.nerve)) return null;
    if (!mark) return null;
    if (mark.swept) {
      if (mark.time > 0.22 || Math.random() > 0.5 + 0.5 * b.who.wits) return mark.time > 0.22 ? { x: b.x, z: b.z, act: 'guard', more: { foe: b.part } } : null;
      b.stop('leap', 0.75);
      return null;
    }
    const way = Math.atan2(b.x - mark.x, b.z - mark.z);
    const out = [way, way + 0.8, way - 0.8, way + 1.6, way - 1.6].map((a) => ({ x: mark.x + Math.sin(a) * (mark.wide + 0.9), z: mark.z + Math.cos(a) * (mark.wide + 0.9) })).find((o) => this.free(o.x, o.z));
    b.feeling = 'scared';
    return out && { ...out, close: 0.2, speed: b.who.speed * 1.25 };
  }

  // Noe stort traff bakken her. once er slaget, så ingen blir truffet to ganger av det samme.
  smashed(at, wide, once = null) {
    for (const b of [...this.bots, this.max]) {
      if (!b || b.floored || b.hunter || gap(b, at) > wide || b.act?.high > 0.15 || b.act?.name === 'knocked') continue;
      if (once && (once.met ??= new Set()).has(b)) continue;
      once?.met.add(b);
      if (b !== this.max || Math.random() < 0.4) this.hurt(b);
    }
  }

  // Velger hvem den går etter: den som er etter den, en som plager deg, eller den nærmeste den ser.
  target(b, foes) {
    b.rethink = between(2, 5);
    const { head } = this.game;
    const other = this.bots.find((o) => o !== b)?.foe;
    const worth = (m) => -gap(m.hunter, b) + (m === b.hunter ? 6 : 0) + (m.attack && !m.prey && gap(m.hunter, head) < 3 ? 3 * b.who.nerve : 0) - (m === other && foes.length > 1 ? 3 : 0) + (m.opened > 0 ? 2 : 0) + between(-2, 2) * (1.2 - b.who.wits);
    b.foe = foes.filter((m) => m === b.hunter || m === b.part || b.sees(m.hunter, 16) || gap(m.hunter, b) < 4).map((m) => [worth(m), m]).sort((x, y) => y[0] - x[0])[0]?.[1] ?? null;
  }

  retreat(b, from) {
    const { head } = this.game;
    let best = { x: b.x, z: b.z, good: -99 };
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * 2 * Math.PI;
      const at = { x: b.x + 2.4 * Math.sin(a), z: b.z + 2.4 * Math.cos(a) };
      const good = Math.min(5, gap(at, from)) - 0.5 * Math.abs(gap(at, head) - 3.2);
      if (good > best.good && this.free(at.x, at.z)) best = { ...at, good };
    }
    return best;
  }

  // Slaget er framme. Treffer det?
  land(b, m) {
    const { game } = this;
    const { hunter } = m;
    if (m.away > 0 || m.sunk > 0.5 || !m.root.visible || (m instanceof Part && !m.hit)) return;
    const off = Math.abs(wrap(Math.atan2(hunter.x - b.x, hunter.z - b.z) - b.chimp.heading));
    const hit = gap(b, hunter) < REACH + 0.42 * m.kind.size && off < 0.7 && Math.random() < 0.6 + 0.35 * b.who.wits;
    if (!hit) return;
    const at = V(b.x, m.root.position.y + 0.75 * m.kind.size, b.z).lerp(V(hunter.x, m.root.position.y + 0.75 * m.kind.size, hunter.z), 0.7);
    const dull = m.blocks(b.x, b.z) || m.armour > 0 || m.roar > 0;
    if (dull) game.spark(at, 10); else game.glint(at, 9);
    m.voice.once(dull ? 'dunk' : 'slag', 0.6, undefined, 1.2);
    if (!dull && Math.random() < 0.15) game.world.arena?.react('hei');
    const { gift } = b;
    const dead = m.aid(b.x, b.z, game.sword.power, FORCE * gift.force);
    if (gift.shove && !dead && !dull && b.trick < 0 && !(m instanceof Part)) { b.trick = between(...gift.every); m.shove(b.x, b.z, m.kind.health >= BIG ? 0.5 : gift.shove); this.stagger(m, gift.stun); b.cry('sjimp-rop', 1); }
    if (m.prey) m.prey.had = m.health;
    if (!dead) return;
    game.fell(m, V(hunter.x - b.x, 0, hunter.z - b.z).normalize(), false);
    b.foe = null;
    b.rest = 1.5;
    b.stop(b.who.nerve > 0.75 ? 'beat' : 'hop', 1);
  }

  // Noen av monstrene går etter dem i stedet for deg.
  hunt(delta, foes) {
    const { game } = this;
    this.wait -= delta;
    let busy = 0;
    for (const m of game.monsters) {
      const { prey } = m;
      if (!prey || m.twin) continue;
      const { mate } = prey;
      prey.time += delta;
      const you = m.health < prey.had - 0.01; // du slo det, og da er det deg det vil ha
      if (you || mate.floored || !foes.includes(m) || (prey.time > PATIENCE && !m.attack)) { this.release(m); continue; }
      busy++;
      Object.assign(prey.at, { x: mate.x, z: mate.z, lifted: (mate.act?.high ?? 0) > 0.15 });
      prey.eye.set(mate.x, mate.chimp.ground + 0.62 * mate.size, mate.z);
    }
    const standing = [...this.bots, this.max].filter((b) => b && !b.floored && !b.hunter);
    if (this.wait > 0 || !standing.length) return;
    this.wait = between(...TURN);
    // Er det flere av dem, går omtrent halvparten etter de andre. Er det bare én, er det helst deg.
    if (busy >= Math.max(1, Math.floor(foes.length / 2)) || (foes.length < 2 && Math.random() < ALONE)) return;
    const able = foes.filter((m) => !m.prey && !m.attack && !m.kind.shoots && !m.kind.spits && m.sunk === 0 && m.hunter.stun <= 0 && m.hunter.state === 'jager');
    const [best] = able.flatMap((m) => standing.map((b) => [gap(m.hunter, b) - (b.gift?.lures ?? 0) - 0.5 * gap(m.hunter, game.head), m, b])).sort((a, b) => a[0] - b[0]);
    if (!best) return;
    const [, m, b] = best;
    b.hunter = m;
    m.hunter.ring = null;
    m.prey = { mate: b, time: 0, had: m.health, at: { x: b.x, z: b.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(b.x, 0.62, b.z), hit: () => this.hurt(b, m) };
  }

  release(m) {
    const mate = m.prey?.mate;
    if (mate?.hunter === m) mate.hunter = null;
    m.prey = null;
    this.game.crowd.stop(m);
    m.rest = Math.max(m.rest ?? 0, 1);
  }

  calm() { for (const m of this.game.monsters ?? []) if (m.prey && !m.twin) this.release(m); }

  hurt(b, m = null) {
    const { game } = this;
    if (m) this.release(m);
    if (b === this.max) { b.hurt(); return; }
    b.health--;
    b.shy = m && m.kind.health < BIG ? 0 : SHY + DOWN;
    game.spark(V(b.x, b.chimp.ground + 0.5, b.z), 16);
    b.cry(pick(['sjimp-skrik', 'sjimp-skrik2']), 1.2);
    b.forget();
    b.rest = between(1, 2);
    if (b.health > 0) { b.stop('knocked', DOWN); return; }
    b.floored = true;
    b.helped = 0;
    b.leave();
    game.world.arena?.react('gisp');
    game.say(`${b.name} is down!${this.told ? '' : '\nGo and help.'}`, 3);
    this.told = true;
  }

  // Den ligger der til noen kommer. Du hjelper den opp ved å være hos den, i brillene med en hånd på den.
  lie(b, delta) {
    const { game } = this;
    const { head } = game;
    const near = game.inVR ? Object.values(game.hands()).some((h) => Math.hypot(h.position.x - b.x, h.position.z - b.z) < 0.55 && h.position.y < b.chimp.ground + 1.1) || gap(head, b) < 0.9 : gap(head, b) < HELP;
    if (near) { this.lift(b, delta); if (b.helped > 0) game.shudder?.(0.15, 40); } else b.helped = Math.max(0, (b.helped ?? 0) - 0.3 * delta);
    b.pause = 0;
    return { x: b.x, z: b.z, act: b.floored ? 'fallen' : 'hop' };
  }

  lift(b, delta) {
    b.helped = (b.helped ?? 0) + delta;
    if (b.helped < LIFTS) return;
    const { game } = this;
    this.heal(b);
    b.stop('hop', 1);
    this.flash(b, 1.2);
    game.sound.from('liv', [b.x, 0.8, b.z], { level: 0.7, rate: 1.2, reach: 5 });
  }

  dispose() {
    this.calm();
    this.max?.dispose();
    super.dispose();
  }
}
