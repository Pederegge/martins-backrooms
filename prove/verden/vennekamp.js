// Vennene slåss sammen med deg i arenaen. Bo har en klubbe, Kiki en lang pinne, og Pip kaster kokosnøtter.
// De går rett på monstrene, slår, hopper unna og går på igjen. De står aldri og ser på deg mens det er kamp.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { litMaterial } from '../monstre/figur.js';
import { Mate } from './apeliv.js';
import { between, gap, wrap } from './smaatt.js';

const [WIND, HITS, DONE] = [0.4, 0.52, 0.92]; // sekunder i et slag: når det kommer, når det treffer, og når det er over
const [LOADS, THROWN] = [0.45, 0.85];          // og i et kast
const FLIES = 0.45;                           // så lenge er nøtta i lufta
// Hva hver av dem slåss med. rest er pausen mellom slagene, og force hvor hardt det er, der 1 er et slag med sverdet ditt.
const KITS = {
  0: { arm: 'klubbe', rest: [1.4, 2.6], force: 0.12, speed: 4.4 },
  1: { arm: 'pinne', rest: [1.1, 2.2], force: 0.08, speed: 5 },
  2: { arm: 'kokos', rest: [2.2, 3.8], force: 0.06, stun: 0.3, speed: 4.2 },
};
const [NEAR, FAR, SPOT] = [2.4, 7, 4.2];       // Pip løper når noe er nærmere enn det første, kaster ikke lenger enn det andre, og vil helst stå så langt unna
const BIG = 10;                               // livet til dem som regnes som bosser
const DODGES = 0.35;                          // så ofte hopper de unna et slag
const FIGHTS = ['swat', 'toss', 'dodge'];
const FINISH = [...FIGHTS, 'reach'];           // dette gjør de ferdig før de velger noe nytt

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const up = V(0, 1, 0);

const shapes = {};
function weapon(kind) {
  const paint = (g, colour) => {
    const c = new THREE.Color(colour);
    const flat = g.toNonIndexed();
    flat.deleteAttribute('uv');
    flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes.position.count * 3).map((_, i) => [c.r, c.g, c.b][i % 3]), 3));
    return flat;
  };
  const knot = (x, y, z, r) => paint(new THREE.SphereGeometry(r, 6, 5).translate(x, y, z), '#5a3c22');
  return shapes[kind] ??= mergeGeometries({
    klubbe: () => [
      paint(new THREE.CylinderGeometry(0.034, 0.028, 0.3, 8).translate(0, 0.05, 0), '#6b4a2b'),
      paint(new THREE.CylinderGeometry(0.085, 0.036, 0.4, 9).translate(0, 0.39, 0), '#7d5834'),
      paint(new THREE.SphereGeometry(0.087, 9, 6).scale(1, 0.6, 1).translate(0, 0.59, 0), '#8d6840'),
      knot(0.07, 0.44, 0.02, 0.028), knot(-0.05, 0.52, 0.05, 0.03), knot(0.01, 0.36, -0.055, 0.024),
    ],
    pinne: () => [
      paint(new THREE.CylinderGeometry(0.02, 0.026, 1.15, 7).translate(0, 0.32, 0), '#94703f'),
      paint(new THREE.CylinderGeometry(0.008, 0.013, 0.16, 5).rotateZ(-0.8).translate(0.06, 0.6, 0), '#7a5a32'),
      knot(0.012, 0.2, 0.01, 0.026), knot(-0.01, 0.72, 0, 0.022),
    ],
    kokos: () => [paint(new THREE.SphereGeometry(0.085, 10, 8), '#5b4128'), ...[-1, 0, 1].map((i) => paint(new THREE.SphereGeometry(0.014, 5, 4).translate(0.028 * i, 0.075, 0.03 * (i ? -0.4 : 1)), '#2a1b0f'))],
  }[kind]());
}

export class Buddy extends Mate {
  // brawl er kampen de er med i, eller null der det ikke er noen kamp.
  constructor(brawl, ...how) {
    super(...how);
    Object.assign(this, { brawl, kit: KITS[this.who.id], foe: null, ready: 0, rethink: 0, side: 1 });
    if (!brawl) return;
    const material = litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), this.chimp.figure.uniforms);
    const thing = () => { const m = new THREE.Mesh(weapon(this.kit.arm), material); m.frustumCulled = m.visible = false; brawl.group.add(m); return m; };
    this.arm = thing();
    if (this.kit.arm === 'kokos') this.nut = thing(); // den som er i lufta
    this.edge = V(0, 1, 0);
  }

  get busy() { return super.busy || FIGHTS.includes(this.act?.name); }
  // Står den bak det den slåss mot, er den ikke i veien for deg.
  get apart() { return Boolean(this.armed && this.foe && this.eye && gap(this.foe.hunter, this.eye) < gap(this, this.eye)); }

  face() {
    if (!this.armed || ['knocked', 'cower', 'type', 'hop'].includes(this.act?.name)) return super.face();
    return this.who.id !== 2 || this.act?.name === 'toss' ? 'brave' : 'scared';
  }

  update(delta, eye, wish) {
    super.update(delta, eye, wish);
    const { arm, chimp, nut } = this;
    if (!arm) return;
    if (nut) this.fly(delta);
    arm.visible = Boolean(this.armed) && chimp.root.visible && !this.task?.zap && !(nut && this.act?.name === 'toss' && this.act.gone) && !['knocked', 'type'].includes(this.act?.name);
    if (!arm.visible) return;
    const here = V(this.x, chimp.ground, this.z);
    const walking = chimp.pace > 0.3;
    // Går den på hendene, henger våpenet på ryggen.
    const want = walking ? chimp.spot(0.5, 0.85, -0.12).sub(here) : this.aim ?? chimp.spot(-0.05, 0.9, 0.35).sub(here);
    this.edge.lerp(want.normalize(), Math.min(1, delta * (this.aim ? 26 : 9))).normalize();
    if (walking) chimp.figure.bones.Bryst.getWorldPosition(arm.position).add(chimp.spot(-0.12, -0.05, -0.17).sub(here));
    else chimp.figure.bones.HåndR.getWorldPosition(arm.position).addScaledVector(this.edge, 0.05);
    arm.quaternion.setFromUnitVectors(up, this.edge);
    arm.scale.setScalar(this.size);
    this.aim = null;
  }

  // Slår: løfter våpenet over skulderen og fører det ned i det som står foran.
  swat(delta, act) {
    const { foe } = act;
    const { brawl } = this;
    this.turn(delta, foe.hunter.x, foe.hunter.z, act.time < WIND ? 10 : 2);
    const go = smooth(act.time, WIND, HITS + 0.06);
    const back = smooth(act.time, 0, WIND * 0.7) * (1 - smooth(act.time, HITS + 0.15, DONE));
    const side = act.side ??= Math.random() < 0.5 ? 1 : -1;
    const hand = this.at(-0.24 + side * 0.32 * (go - 0.4), 0.45 + 0.5 * back - 0.55 * go * back, 0.2 + 0.32 * go * back);
    this.aim = this.at(-0.1 + side * 0.5 * (go - 0.3), 1.2 - 1.05 * go, -0.35 + 1.2 * go).sub(V(this.x, this.chimp.ground, this.z));
    act.high = 0.14 * Math.sin(Math.PI * smooth(act.time, 0.2, HITS)); // et lite hopp inn i slaget
    if (act.time > WIND && !act.swung) {
      act.swung = true;
      brawl.game.sound.from('kast', [hand.x, hand.y, hand.z], { level: 0.7, rate: this.kit.arm === 'klubbe' ? 0.7 : 1, reach: 5 });
      if (Math.random() < 0.35) this.cry('sjimp-rop', 0.8);
    }
    if (act.time > HITS && !act.done) { act.done = true; brawl.land(this, foe); }
    return { look: V(foe.hunter.x, foe.root.position.y + 0.9 * foe.kind.size, foe.hunter.z), hands: { R: hand, L: this.at(0.26, 0.4 + 0.1 * back, 0.24) } };
  }

  // Kaster en kokosnøtt.
  toss(delta, act) {
    const { foe } = act;
    this.turn(delta, foe.hunter.x, foe.hunter.z, 9);
    const back = smooth(act.time, 0, LOADS * 0.8);
    const go = smooth(act.time, LOADS, LOADS + 0.12);
    const hand = this.at(-0.26 + 0.1 * go, 0.6 + 0.5 * back - 0.25 * go, 0.1 - 0.25 * back + 0.7 * go);
    if (act.time > LOADS + 0.05 && !act.gone) {
      act.gone = true;
      this.shot = { foe, time: 0, from: hand.clone() };
      this.brawl.game.sound.from('kast', [hand.x, hand.y, hand.z], { level: 1, reach: 6 });
    }
    return { look: V(foe.hunter.x, foe.root.position.y + foe.kind.size, foe.hunter.z), hands: { R: hand, L: this.at(0.36, 0.75 - 0.25 * go, 0.3) } };
  }

  fly(delta) {
    const { nut, shot } = this;
    nut.visible = Boolean(shot);
    if (!shot) return;
    shot.time += delta;
    const t = Math.min(1, shot.time / FLIES);
    const { foe } = shot;
    nut.position.copy(shot.from).lerp(V(foe.hunter.x, foe.root.position.y + 0.85 * foe.kind.size, foe.hunter.z), t).y += 0.5 * Math.sin(Math.PI * t);
    nut.rotation.x += 14 * delta;
    if (t < 1) return;
    this.shot = null;
    this.brawl.land(this, foe, nut.position.clone());
  }

  // Kaster seg unna. act.way er veien.
  dodge(delta, act) {
    const t = Math.min(1, act.time / act.length);
    const go = 4.4 * (1 - t) * delta;
    const [x, z] = [this.x + Math.sin(act.way) * go, this.z + Math.cos(act.way) * go];
    if (this.place.free(x, z)) Object.assign(this.chimp, { x, z });
    act.high = 0.22 * Math.sin(Math.PI * t);
    return { look: act.from, hands: { L: this.at(0.36, 0.7, 0.1), R: this.at(-0.36, 0.7, 0.1) } };
  }

  // På vakt: gynger på føttene med våpenet foran seg og ser på det den skal slåss mot. Er det ingen der, ser den utover, vekk fra deg.
  ward(delta, act, eye) {
    const { foe } = this;
    const out = Math.atan2(this.x - eye.x, this.z - eye.z) + 0.7 * Math.sin(this.time * 0.8 + this.who.id * 2);
    const to = foe ? foe.hunter : { x: this.x + 4 * Math.sin(out), z: this.z + 4 * Math.cos(out) };
    this.turn(delta, to.x, to.z, foe ? 8 : 3);
    act.high = 0.045 * Math.abs(Math.sin(this.time * (foe ? 6 : 3)));
    const sway = 0.03 * Math.sin(this.time * 3);
    this.aim = this.at(0.1, 0.85, 0.5).sub(V(this.x, this.chimp.ground, this.z));
    return { look: V(to.x, foe ? foe.root.position.y + foe.kind.size : 0.9, to.z), hands: { R: this.at(-0.14, 0.46 + sway, 0.32), L: this.at(0.3, 0.34 - sway, 0.22) } };
  }

  dispose() {
    this.arm?.removeFromParent();
    this.nut?.removeFromParent();
    this.arm?.material.dispose();
    super.dispose();
  }
}

export class Brawl {
  constructor(friends) { Object.assign(this, { friends, game: friends.game, posts: new Map() }); }

  get group() { return this.friends.group; }

  // De har våpen så snart du har fått sverdet, og helt til kampen er vunnet.
  get on() { return !['sverd', 'ferdig', undefined].includes(this.friends.quest.fight?.state); }

  // Det de passer på: deg, eller Pip ved datamaskinen.
  get core() { return this.friends.quest.fight.hack?.desk ?? this.game.head; }

  get foes() { return this.game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.tip === null && m.away <= 0); }

  // Det de skal slå på nå. Mens festene til Kiki står, og det er nesten stille, hamrer de løs på dem. Da ser du hva som må gjøres.
  targets(mate) {
    const { fight } = this.friends.quest;
    const { foes } = this;
    if (fight.state === 'slag' && !(mate.id === 0 && fight.chained && foes.length < 2)) return foes;
    const anchors = (fight.state === 'valg' || fight.chained) && mate.id !== 2 ? fight.offering?.left ?? [] : [];
    const far = anchors.at(-1); // det du står nærmest, er ditt
    if (!far) return fight.state === 'slag' ? foes : [];
    if (!this.posts.has(far)) this.posts.set(far, { iron: true, hunter: { x: far.x, z: far.z }, root: { visible: true, position: V(far.x, far.floor, far.z) }, kind: { size: 0.7, health: 1 } });
    return [this.posts.get(far)];
  }

  choose(mate) {
    const all = this.targets(mate);
    if (mate.hunter && all.includes(mate.hunter)) return mate.hunter;
    if (all.includes(mate.foe) && mate.time < mate.rethink) return mate.foe;
    mate.rethink = mate.time + between(2.5, 5);
    const head = this.core;
    const cost = (m) => 0.7 * gap(m.hunter, head) + 0.6 * gap(m.hunter, mate) + (this.friends.left.some((o) => o !== mate && o.foe === m) ? 3 : 0);
    return all.map((m) => [cost(m), m]).sort((a, b) => a[0] - b[0])[0]?.[1] ?? null;
  }

  // Hva en av dem vil nå.
  wish(mate) {
    const { name } = mate.act ?? {};
    if (FINISH.includes(name)) return null;
    const foe = mate.foe = this.choose(mate);
    const here = { x: mate.x, z: mate.z };
    if (!foe) {
      if (name === 'hop') return null; // de jubler når bølgen er slått
      const head = this.core;
      return gap(mate, head) > 6 || mate.coming ? { x: head.x, z: head.z, close: 3.6, speed: mate.kit.speed } : { ...here, act: 'ward' };
    }
    const { hunter } = foe;
    const far = gap(hunter, mate);
    // Slår det etter den, hopper den unna. Av og til er den for sen.
    const blow = foe.prey?.mate === mate ? foe.attack : null;
    if (blow && !blow.done && mate.saw !== blow && far < 2.6) {
      mate.saw = blow;
      if (Math.random() < DODGES) {
        const away = Math.atan2(mate.x - hunter.x, mate.z - hunter.z);
        const way = [away + 1.3, away - 1.3, away].sort(() => Math.random() - 0.5).find((w) => this.friends.free(mate.x + 1.1 * Math.sin(w), mate.z + 1.1 * Math.cos(w))) ?? away;
        mate.begin('dodge', { length: 0.42, way, from: V(hunter.x, 1, hunter.z) });
        mate.ready = Math.max(mate.ready, mate.time + 0.5);
        return null;
      }
    }
    const { speed, rest } = mate.kit;
    if (mate.nut) {
      if (far < NEAR) return { ...this.friends.away(mate, hunter), speed };
      if (mate.time > mate.ready && far < FAR && !mate.shot && !mate.coming) {
        mate.ready = mate.time + THROWN + between(...rest);
        mate.begin('toss', { length: THROWN, foe });
        return null;
      }
      return far > FAR - 1 || (mate.coming && far > SPOT + 0.5) ? { ...hunter, x: hunter.x, z: hunter.z, close: SPOT, speed } : { ...here, act: 'ward' };
    }
    const reach = 0.75 + 0.36 * foe.kind.size;
    if (mate.time > mate.ready && far < reach + 0.3) {
      mate.ready = mate.time + DONE + between(...rest);
      mate.side = Math.random() < 0.5 ? 1 : -1;
      mate.begin('swat', { length: DONE, foe });
      return null;
    }
    // De går på fra siden og baksiden, så du har fri bane forfra. Venter de på neste slag, trekker de seg et skritt ut.
    const ring = mate.time > mate.ready ? reach * 0.9 : reach + 0.5;
    if (mate.time < mate.ready && far < ring + 0.7) return { ...here, act: 'ward' };
    const { head } = this.game;
    const a = Math.atan2(hunter.x - head.x, hunter.z - head.z) + 1.1 * mate.side;
    const at = { x: hunter.x + Math.sin(a) * ring, z: hunter.z + Math.cos(a) * ring };
    if (this.friends.free(at.x, at.z)) return { ...at, close: 0.2, slack: 0.1, speed };
    mate.side *= -1;
    return { x: hunter.x, z: hunter.z, close: ring, slack: 0.1, speed };
  }

  // Slaget eller nøtta er framme. at er der nøtta traff.
  land(mate, foe, at = null) {
    const { game } = this;
    const { hunter, kind, root } = foe;
    if (foe.iron) {
      const spot = V(mate.x, root.position.y + 0.9, mate.z).lerp(V(hunter.x, root.position.y + 0.9, hunter.z), 0.75);
      game.spark?.(spot, 14);
      game.sound.from('metall', [spot.x, spot.y, spot.z], { level: 1, rate: 1.25, reach: 7 });
      return;
    }
    if (!root.visible || foe.sunk > 0.5 || foe.away > 0 || foe.tip !== null) return;
    if (!at) {
      const off = Math.abs(wrap(Math.atan2(hunter.x - mate.x, hunter.z - mate.z) - mate.chimp.heading));
      if (gap(mate, hunter) > 1.25 + 0.42 * kind.size || off > 0.9) return; // bom
    }
    const y = root.position.y + 0.75 * kind.size;
    const spot = at ?? V(mate.x, y, mate.z).lerp(V(hunter.x, y, hunter.z), 0.7);
    const dull = foe.blocks(mate.x, mate.z) || foe.armour > 0 || foe.roar > 0;
    if (dull) game.spark?.(spot, 8); else game.glint?.(spot, 8);
    game.sound.from(at ? 'kokos' : 'stot', [spot.x, spot.y, spot.z], { level: at ? 1.3 : 1, rate: 1.1, reach: 6 });
    if (dull) return;
    if (foe.aid(mate.x, mate.z, game.sword.power, mate.kit.force)) { game.fell(foe, V(hunter.x - mate.x, 0, hunter.z - mate.z).normalize(), false); mate.cry('sjimp-glad', 1.2); return; }
    if (mate.kit.stun && kind.health < BIG) hunter.stun = Math.max(hunter.stun, mate.kit.stun);
  }
}
