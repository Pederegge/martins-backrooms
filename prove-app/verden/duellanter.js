// Apene du spiller mot når alle er mot alle. De er ikke noe bedre enn andre spillere: de ser bare det som er foran dem, bruker tid på å reagere, bommer,
// går tomme for skudd og løper etter gullet når de burde latt være. De kjenner bare reglene og det de selv har sett, så en ekte spiller kan ta plassen til en av dem.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import { fill } from './flokk.js';
import { level, rules } from './nivaa.js';
import { lighten } from './flertall.js';
import { Bot, PALS, PLAYERS, Squad, between, gap, nameTag } from './medspillere.js';
import { Furniture } from './moebler.js';
import { litMaterial } from '../monstre/figur.js';
import { paint } from '../monstre/smie.js';
import { crafted, hammerCraft, launcherCraft, pipeCraft, pistolCraft, swordCraft } from '../monstre/vaapenformer.js';
import { chosenApe } from '../monstre/valgt.js';
import { stars } from './duellting.js';
import { pick } from './smaatt.js';

const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;
const AIMS = 0.45;        // sekunder fra den løfter pistolen til det første skuddet, så du rekker å se det
const TALL = 0.7;         // kasser høyere enn dette kan ingen se over
const EASY = [2.6, 7.5];  // så langt unna liker de å stå når de skyter
const FALLS = 1.9;        // sekunder den ligger der før den er borte
const LINE = 6;           // omrisset tegnes ikke lenger unna enn dette
const CLEAR = 16;         // og med boble ikke lenger unna enn dette, for der skal du se dem godt på alle avstander
const FEW = 4;            // så mange aper er det ikke noe å spare på
const INKED = 3;          // og er det flere, har så mange strek
export const EDGE = 0.34; // hvor sterkt de lyser i kanten i sin egen farge

// Fargen på pistolen og kulene til hver av dem, så du ser hvem som skyter.
const COLOURS = { Ooka: '#ff5fa8', Gombe: '#7be04a', Howla: '#b06bff', Lulu: '#ff9a2e', Rumba: '#ff4a30', Saki: '#ffe14a', Bo: '#e2603c', Kiki: '#ff86ad', Pip: '#5fe0d0' };

// Vanen til hver av dem, i reglene med boble. Den er den samme hver gang, så du kan lære deg hvem som gjør hva. role står under navnet før runden.
// likes er hvor langt unna de helst står, hides hvor lett de går i dekning når boblen er sprukket, og nuts hvor ofte de kaster i stedet for å skyte.
// charges løper rett mot deg, high vil opp og bli der, rocket venter på det store våpenet, flank går rundt deg, og weak går etter den som nettopp mistet boblen.
const HABITS = {
  Ooka: { role: 'ROCKET FAN', rocket: true },
  Gombe: { role: 'LOOKOUT', high: 14, likes: [5, 12] },
  Howla: { role: 'HUNTER', weak: 9, likes: [2.6, 6] },
  Lulu: { role: 'THROWER', nuts: 0.95, likes: [4, 9], hides: 1.2 },
  Rumba: { role: 'CHARGER', charges: true, likes: [1.3, 3.5], hides: 0.35 },
  Saki: { role: 'SNEAK', flank: 3.5, likes: [2.6, 7] },
  // Vennene dine. De skyter ikke på laget ditt, se friend().
  Bo: { role: 'BODYGUARD', charges: true, likes: [1.5, 4], hides: 0.2 },
  Kiki: { role: 'DAREDEVIL', flank: 4, likes: [2, 6], hides: 0.5 },
  Pip: { role: 'HACKER', high: 10, likes: [6, 13], hides: 1.3 },
};
const PLAIN = {};
// Med vaner er alle like lette å kjenne igjen, så da trekkes det likt mellom dem.
const drawn = (n) => fill(PLAYERS.filter((p) => p.ape !== chosenApe()).map((p) => [Math.random(), p.name]).sort((a, b) => a[0] - b[0]).map(([, name]) => name), n);
// Til to fulle lag trengs det flere enn dem. Da er vennene fra historien også med, bortsett fra den du er selv.
const cast = (names, n) => { const list = fill(names, n); return [...list, ...PALS.filter((p) => p.ape !== chosenApe() && !list.includes(p.name)).map((p) => p.name)].slice(0, n); };
const SAME = { quick: 1, dodge: 1, hide: 1, cover: 0, rocket: 0, crowd: 0, press: 0, hunt: 0, brawl: 1 };

// Våpnene er smidd (smie.js), og har stål, tre, lær og lys i ett materiale. Det andre en figur holder, får det samme lyset som figuren.
export const held = (geometry, uniforms) => new THREE.Mesh(geometry, geometry.attributes.gloss ? paint({ six: uniforms.uSix }) : litMaterial(new THREE.MeshBasicMaterial({ vertexColors: true }), uniforms));
// Løpet peker langs minus z.
export const pistol = (colour) => crafted(pistolCraft, { far: true }, colour).geometry();
export const launcher = () => crafted(launcherCraft, { far: true }).geometry().translate(0, -0.05, 0);

export const tinted = (g) => {
  const flat = g.index ? g.toNonIndexed() : g;
  if (flat.attributes.tint) {
    flat.setAttribute('color', new THREE.BufferAttribute(new Float32Array(flat.attributes.tint.array.map((c) => Math.min(1, 0.62 * c))), 3));
    flat.deleteAttribute('tint');
  }
  flat.deleteAttribute('uv');
  return flat;
};

// Sverdet og hammeren ser ut som dem du finner, men er litt mindre i de små hendene. Skaftet er i origo, og de peker langs minus z.
export const blade = (kind, big) => (kind === 'sword' ? crafted(swordCraft, { far: true }).geometry().translate(0, 0.08, 0) : crafted(kind === 'pipe' ? pipeCraft : hammerCraft, { far: true }).geometry()).scale(big, big, big).rotateX(-Math.PI / 2);
// Buen og skjoldet lar de ligge til deg.
const TOLD = ['shoot', 'lob', 'smack', 'dodge']; // det venner over nett også skal se
const LEAVES = ['bow', 'shield', 'gatling'];

class Duellist extends Bot {
  constructor(...how) {
    super(...how);
    this.tone = COLOURS[this.name] ?? '#ff4a30';
    this.gun = this.hold(pistol(this.tone));
    this.tubes = this.hold(launcher());
    this.blades = { sword: this.hold(blade('sword', 0.9)), hammer: this.hold(blade('hammer', 0.72)), pipe: this.hold(blade('pipe', 0.85)) };
    this.shoved = V(0, 0, 0); // farten den fikk av jernrøret
    this.dizzy = stars();
    this.dizzy.visible = false;
    this.squad.group.add(this.dizzy);
    Object.assign(this, { barrel: V(0, 0, 1), load: between(0.3, 1.5), foe: null, goal: null, rethink: 0, seenAt: new Map(), glow: 0, away: false, shape: 1 });
  }

  hold(geometry) {
    const mesh = held(geometry, this.chimp.figure.uniforms);
    mesh.frustumCulled = false;
    mesh.visible = false;
    this.squad.group.add(mesh);
    return mesh;
  }

  // Laget sin farge på pistolen, kulene og kanten.
  wears(tone) {
    if (this.tone === tone) return;
    this.tone = tone;
    this.edge = null;
    this.gun.geometry.dispose();
    this.gun.geometry = pistol(tone);
  }

  get habit() { return this.squad.law.bubble ? HABITS[this.name] ?? PLAIN : PLAIN; }

  // Vanen står under navnet.
  label(eye) {
    const { role } = this.habit;
    if (role && this.said !== role) {
      this.said = role;
      const old = this.plate;
      this.plate = nameTag(this.name, undefined, role);
      this.squad.group.add(this.plate);
      old.removeFromParent();
      old.material.map.dispose();
      old.material.dispose();
    }
    super.label(eye);
    const { tall } = this.plate.userData;
    if (!role || !this.plate.visible) return;
    this.plate.scale.y *= tall;
    this.plate.position.y += 0.06 * (tall - 1) * this.plate.scale.x / 0.48;
  }

  // Det en kule må treffe, og høyden på den.
  get tall() { return 0.95 * this.size; }

  get chest() { return V(this.x, this.chimp.ground + 0.5 * this.size, this.z); }

  update(delta, eye, wish) {
    this.slides(delta);
    super.update(delta, eye, wish);
    const { chimp, squad } = this;
    const golden = squad.match.isGold(this.name);
    this.glow = Math.max(0, this.glow - delta * 5);
    if (this.risen >= 1) {
      const beat = golden ? 0.42 + 0.1 * Math.sin(this.time * 7) : 0;
      const aura = chimp.figure.uniforms.uAura.value.set(beat + 1.1 * this.glow, 0.6 * beat + 0.8 * this.glow, 0.04 * beat + 0.7 * this.glow);
      if ((squad.law.bubble || squad.match.teams) && !this.away) { const { r, g, b } = this.edge ??= new THREE.Color(this.tone); aura.x += EDGE * r; aura.y += EDGE * g; aura.z += EDGE * b; }
    }
    const lying = this.act?.name === 'bonked';
    if (this.away) this.shape = Math.max(0.01, this.shape - delta * 5); else this.shape = 1;
    if (this.shape < 1) chimp.root.scale.multiplyScalar(this.shape);
    const seen = chimp.root.visible = this.shape > 0.02 && gap(this, eye) < 40;
    this.secret = !seen || (squad.fighting && gap(this, eye) > 6 && !lying);
    // Er dere mange, har bare de nærmeste strek, og de langt unna har færre flater. Slik er åtte aper ikke mye tyngre enn fire.
    const crowd = squad.bots.length > FEW;
    this.inked(gap(this, eye) < (squad.law.bubble ? CLEAR : LINE) && !(crowd && this.rank >= INKED));
    const less = crowd && gap(this, eye) > (this.less ? 6.5 : 7.5) ? 2 : 0;
    if (less !== this.less) { this.less = less; lighten(chimp, less); }
    this.dizzy.visible = lying && seen;
    if (this.dizzy.visible) {
      chimp.figure.bones.Hode.getWorldPosition(this.dizzy.position).y += 0.16;
      this.dizzy.rotation.y = this.time * 5;
    }
    // Pistolen følger hånden. Går den på hendene, henger den på ryggen.
    const wields = squad.fighting && !lying && (this.act?.name === 'smack' ? this.act.with : this.charges > squad.clock ? this.weapon : null);
    for (const [kind, m] of Object.entries(this.blades)) m.visible = seen && wields === kind;
    const rockets = squad.fighting && (squad.match.get(this.name)?.rockets ?? 0) > 0 && !golden;
    this.gun.visible = seen && !lying && squad.armed && !rockets && !wields;
    this.tubes.visible = seen && !lying && squad.armed && rockets && !wields;
    const mesh = this.blades[wields] ?? (rockets ? this.tubes : this.gun);
    if (!mesh.visible) return;
    const root = V(this.x, chimp.ground, this.z);
    const walking = chimp.pace > 0.3 && !this.aims && !wields;
    if (wields) this.aims ??= chimp.spot(-0.1, 1, 0.5).sub(root); // løftet, så du ser det komme
    const want = walking ? chimp.spot(0.3, 0.9, -0.3).sub(root) : this.aims ?? chimp.spot(-0.05, 0.25, 0.6).sub(root);
    this.barrel.lerp(want.normalize(), Math.min(1, delta * (this.aims ? 24 : 9))).normalize();
    if (walking) chimp.figure.bones.Bryst.getWorldPosition(mesh.position).add(chimp.spot(-0.06, 0.06, -0.17).sub(root));
    else chimp.figure.bones.HåndR.getWorldPosition(mesh.position).addScaledVector(this.barrel, 0.04);
    mesh.quaternion.setFromUnitVectors(V(0, 0, -1), this.barrel);
    mesh.scale.setScalar(this.size * (golden ? 1.25 : 1));
    this.aims = null;
  }

  // Midt i en runde tuller den ikke. Står den stille, står den på vakt og følger den andre med pistolen.
  choose(...how) {
    if (this.squad.law.bubble && this.squad.fighting) this.begin('guard', { length: 0.6 }); else super.choose(...how);
  }

  guard(delta) {
    const at = this.watch;
    if (at) this.turn(delta, at.x, at.z, 6);
    const hand = this.at(-0.13, 0.5, 0.38);
    if (at) this.aims = at.clone().sub(hand);
    return { look: at ?? this.gaze, hands: { R: hand, L: this.at(0.26, 0.4, 0.22) } };
  }

  begin(name, more = {}) {
    super.begin(name, more);
    if (TOLD.includes(name)) this.squad?.range?.net.acts(this, name, more);
  }

  // Skyter på noen: løfter våpenet, venter litt, og fyrer av en rekke skudd. Den flytter seg litt til siden mens den skyter.
  shoot(delta, act) {
    const { squad } = this;
    const foe = squad.find(act.foe);
    if (!foe || foe.down) return null;
    this.turn(delta, foe.at.x, foe.at.z, act.time < AIMS ? 9 : 5);
    act.way ??= pick([-1, 0, 1]) * between(0.4, 0.9) * (squad.skill.strafe ?? 1);
    const h = this.chimp.heading;
    const go = act.way * delta;
    const [x, z] = [this.x + Math.cos(h) * go, this.z - Math.sin(h) * go];
    if (squad.free(x, z, this)) Object.assign(this.chimp, { x, z }); else act.way *= -1;
    act.fired ??= 0;
    const hand = this.at(-0.13, 0.56, 0.42 - 0.08 * smooth(act.time - (act.shotAt ?? -9), 0.12, 0));
    this.aims = foe.chest.clone().sub(hand);
    const next = AIMS * (act.how === 'rakett' ? 1.7 : 1) + act.fired * this.squad.law.every;
    if (act.time > next && act.fired < act.shots) {
      act.fired++;
      act.shotAt = act.time;
      if (!squad.fire(this, foe, hand, act.how)) act.fired = act.shots;
    }
    if (act.fired >= act.shots && act.time > next + 0.25) act.length = act.time;
    return { look: foe.chest, hands: { R: hand, L: act.how === 'rakett' ? this.at(0.05, 0.6, 0.5) : this.at(0.28, 0.4, 0.2) } };
  }

  // Kaster en kokosnøtt: armen bakover, og så over hodet.
  lob(delta, act) {
    const foe = this.squad.find(act.foe);
    if (!foe) return null;
    this.turn(delta, foe.at.x, foe.at.z, 8);
    const go = smooth(act.time, 0.45, 0.62);
    if (go > 0.6 && !act.done) { act.done = true; this.squad.toss(this, foe, this.at(-0.16, 0.95, 0.25), act.kind); }
    return { look: foe.chest, hands: { R: this.at(-0.22, 0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, act.time / 0.62)), -0.25 + 0.75 * go), L: this.at(0.24, 0.6, 0.35) } };
  }

  // Et slag med det den har i hånden: våpenet løftes høyt først, så du rekker å rygge eller holde opp skjoldet.
  smack(delta, act) {
    const foe = this.squad.find(act.foe);
    if (!foe) return null;
    const { ready } = this.squad.law.melee;
    if (act.time < ready) this.turn(delta, foe.at.x, foe.at.z, 7);
    const up = smooth(act.time, 0, ready * 0.7);
    const go = smooth(act.time, ready, ready + 0.13);
    if (go > 0.6 && !act.done) { act.done = true; this.squad.swing(this, foe, act); }
    const root = V(this.x, this.chimp.ground, this.z);
    this.aims = this.at(0, 1 - 0.9 * go, -0.35 * up + 1.25 * go).sub(root).normalize();
    return { look: foe.chest, hands: { R: this.at(-0.16, 0.55 + 0.4 * up - 0.5 * go, 0.15 - 0.2 * up + 0.5 * go), L: act.with === 'hammer' ? this.at(-0.05, 0.5 + 0.4 * up - 0.5 * go, 0.12 - 0.2 * up + 0.5 * go) : this.at(0.3, 0.5, 0.2) } };
  }

  // Det beste den har til å slå med, eller null når det bare er hånden.
  get weapon() { const p = this.squad.match.get(this.name); return p?.hammer ? 'hammer' : p?.sword ? 'sword' : p?.pipe ? 'pipe' : null; }

  // Hopper til siden.
  dodge(delta, act) {
    const t = act.time / act.length;
    const go = 4.6 * (1 - t) * delta;
    const [x, z] = [this.x + Math.sin(act.way) * go, this.z + Math.cos(act.way) * go];
    if (this.squad.free(x, z, this)) Object.assign(this.chimp, { x, z });
    act.high = 0.24 * Math.sin(Math.PI * Math.min(1, t));
    return { look: act.from ?? this.gaze, hands: { L: this.at(0.36, 0.7, 0.1), R: this.at(-0.36, 0.7, 0.1) } };
  }

  // Dunket: den flyr bakover i en bue, ruller, og ligger med stjerner rundt hodet til den er borte.
  bonked(delta, act) {
    const t = Math.min(1, act.time / 0.55);
    const go = act.force * (1 - t) * delta;
    const [x, z] = [this.x + act.dir.x * go, this.z + act.dir.z * go];
    if (this.squad.free(x, z, this)) Object.assign(this.chimp, { x, z });
    act.high = act.lift * Math.sin(Math.PI * t) - 0.14 * smooth(t, 0.6, 1);
    this.chimp.spin = -act.rolls * smooth(t, 0, 1);
    if (t === 1 && !act.landed) { act.landed = true; this.sound?.from('stot', [this.x, this.chimp.ground + 0.2, this.z], { level: 0.8, rate: 1.3, reach: 5 }); }
    if (act.time > FALLS && !this.away) { this.away = true; this.squad.flash(this, 0.9); }
    return { hands: { L: this.at(0.42, 0.1, -0.2), R: this.at(-0.42, 0.1, -0.2) } };
  }

  // Et slag med jernrøret sender den bakover, til den stopper selv eller mot en vegg eller en kant.
  slides(delta) {
    const { shoved, squad, chimp } = this;
    if (shoved.lengthSq() < 0.05) return;
    for (const [dx, dz] of [[shoved.x * delta, 0], [0, shoved.z * delta]]) if (squad.free(this.x + dx, this.z + dz, this)) Object.assign(chimp, { x: this.x + dx, z: this.z + dz }); else if (dx) shoved.x = 0; else shoved.z = 0;
    shoved.multiplyScalar(Math.exp(-delta * 4.5));
  }

  // Den fikk en og må samle seg et øyeblikk.
  flinch(delta, act) {
    const k = Math.sin(Math.PI * Math.min(1, act.time / act.length));
    this.chimp.spin = -0.3 * k;
    return { look: act.from, hands: { L: this.at(0.3, 0.62, 0.22), R: this.at(-0.3, 0.62, 0.22) } };
  }

  face() {
    if (this.act?.name === 'bonked') return 'sad';
    if (['shoot', 'lob', 'smack'].includes(this.act?.name)) return 'brave';
    return super.face();
  }

  dispose() {
    for (const m of [this.gun, this.tubes, ...Object.values(this.blades)]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.dizzy.removeFromParent();
    this.dizzy.material.dispose();
    super.dispose();
  }
}

// Alle apene som styres av spillet. range er kapittelet: find(), fire() og toss() gjør det samme for dem som for deg.
export class Duellists extends Squad {
  constructor(range, door) {
    super(range.game, range.group, { guide: range.bane.duel.guide, count: Math.max(range.many, range.most ?? 0), door, Kind: Duellist, names: range.teams ? cast(drawn(range.many), range.many) : range.law.bubble ? drawn(Math.max(range.many, range.most ?? 0)) : null, blind: (bot, at) => this.hidden(bot, at) });
    Object.assign(this, { range, law: range.law, match: range.match, armed: true, ease: 1, aimed: new Map() });
  }

  // Hvor mange aper som er nærmere deg enn denne.
  ranks(head) { [...this.bots].map((b) => [gap(b, head), b]).sort((a, b) => a[0] - b[0]).forEach(([, b], i) => { b.rank = i; }); }

  get fighting() { return this.match.state === 'runde'; }

  // Hvor snille de er mot deg: varselet når du ikke ser dem, pausen etterpå, og hvor mange skudd de får.
  get kind() { return { ...this.law.fair, ...this.skill.fair }; }

  // Hvor flinke de er på denne graden. Uten boble er alle like.
  get skill() { return this.law.skill?.[level()] ?? SAME; }

  // Gulvet under en som er her, på det nivået den er.
  // I et grunt basseng står de på bunnen.
  ground(x, z, who) { return this.bane.floorFor(x, z, who?.chimp?.ground ?? who?.y ?? 0) - this.range.sunk(x, z); }

  // Kan den stå her? who er apen, eller et sted med y. Uten den gjelder det der du er.
  free(x, z, who) {
    const { bane } = this;
    if (!bane.isInside(x, z) || bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 1 || this.guide.fires.has(cellIndex(Math.floor(x / CELL), Math.floor(z / CELL)))) return false;
    const y = who?.chimp?.ground ?? who?.y;
    const floor = y === undefined ? bane.groundAt(x, z) : bane.floorFor(x, z, y);
    if (y !== undefined && Math.abs(floor - y) > 0.65) return false; // ingen av dem går ut over en kant
    if (bane.furniture.stands(x, floor, z, 0.22)) return false;
    return [[0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]].every(([dx, dz]) => bane.isInside(x + dx, z + dz) && !bane.wallsBetween(x, z, x + dx, z + dz));
  }

  route(bot, goal) {
    this.guide.y = bot.chimp.ground;
    return super.route(bot, goal);
  }

  // Hvor langt det er å gå herfra til andre steder.
  ranges(at) { return this.guide.ranges({ x: at.x, y: at.chimp?.ground ?? at.y, z: at.z }); }

  flash(at, size) {
    super.flash(at, size);
    this.flashes.at(-1).halo.position.y += at.chimp?.ground ?? at.y ?? 0;
  }

  // Stedene oppe der man ser mest av banen. Midt på et loft ser man bare loftet, så det er kantene som teller.
  get perches() {
    if (this.found) return this.found;
    const { places, ground } = this.range;
    const below = [...places, ...this.match.spots].filter((s) => !s.up);
    const list = ground.lookouts.flatMap((o) => [-0.65, 0, 0.65].flatMap((dx) => [-0.65, 0, 0.65].map((dz) => ({ ...o, x: o.x + dx, z: o.z + dz })))).filter((o) => this.free(o.x, o.z, o))
      .map((o) => ({ ...o, sees: below.filter((s) => gap(s, o) < 17 && this.clear(o, s)).length })).sort((a, b) => b.sees - a.sees);
    this.found = [];
    for (const o of list) if (this.found.length < 5 && this.found.every((f) => gap(f, o) > 3)) this.found.push(o);
    return this.found;
  }

  // Høyden den ser fra. Et punkt i lufta er der det er.
  sight(p) { return p.isVector3 ? p.y : (p.chimp?.ground ?? p.y ?? this.bane.groundAt(p.x, p.z)) + TALL; }

  // Blikket går i rett linje fra øynene til den ene til den andre. Står en av dem høyt, ser den over mer. Et loft mellom dem skjuler alt.
  hidden(a, b) {
    const [low, high] = [this.sight(a), this.sight(b)];
    if (this.bane.lofts.between({ x: a.x, y: low, z: a.z }, { x: b.x, y: high, z: b.z })) return true;
    const top = Math.min(low, high);
    const [dx, dz] = [b.x - a.x, b.z - a.z];
    const long = dx * dx + dz * dz || 1;
    // En bakke eller en rampe mellom dem skjuler også.
    const steps = Math.min(12, Math.floor(Math.sqrt(long) / 1.5));
    for (let i = 1; i < steps; i++) if (this.bane.lofts.solid(a.x + dx * i / steps, a.z + dz * i / steps) > low + (high - low) * i / steps) return true;
    return this.bane.furniture.boxes.some((o) => {
      if (o.high <= top || (o.lift ?? -Infinity) >= Math.max(low, high) || !Furniture.crosses(o, a.x, a.z, b.x, b.z)) return false;
      const t = THREE.MathUtils.clamp(((o.x - a.x) * dx + (o.z - a.z) * dz) / long, 0, 1);
      const y = low + (high - low) * t;
      return y < o.high && y > (o.lift ?? -Infinity);
    });
  }

  // Går et skudd i brystehøyde fram herfra og dit? Lave kasser stopper det ikke, men høye gjør.
  clear(a, b) { return !this.bane.wallsBetween(a.x, a.z, b.x, b.z) && !this.hidden(a, b); }

  find(id) { return this.range.find(id); }

  // Et ledig sted i nærheten av her.
  near(at) {
    for (let i = 0; i < 30; i++) {
      const [a, r] = [Math.random() * 6.28, between(1, 2.6)];
      const to = { x: at.x + Math.sin(a) * r, z: at.z + Math.cos(a) * r };
      if (this.free(to.x, to.z, at) && !this.bane.wallsBetween(at.x, at.z, to.x, to.z) && gap(to, this.game.head) > 1.2) return { ...to, y: at.y };
    }
    return { x: at.x, y: at.y, z: at.z };
  }

  // Kommer inn på banen et nytt sted.
  enter(b, at) {
    if (b.act) b.leave();
    b.chimp.spin = 0;
    Object.assign(b.chimp, { x: at.x, z: at.z, ground: this.bane.floorFor(at.x, at.z, at.y ?? 0), heading: at.heading ?? between(-3, 3) });
    b.forget();
    b.seenAt.clear();
    Object.assign(b, { away: false, shape: 1, foe: null, goal: null, rethink: 0, load: between(0.5, 1.4), way: null, pause: 0, wary: null, shotBy: null, warned: 0, charges: 0, hides: 0, perch: 0, bored: 0 });
    b.join();
  }

  knock(b, from, how) {
    const dir = V(b.x - from.x, 0, b.z - from.z);
    if (dir.length() < 0.01) dir.set(1, 0, 0);
    if (b.act) b.leave();
    const hard = ['pistol', 'dask', 'skjold', 'sverd'].includes(how) ? 0 : 1;
    b.pause = 0;
    b.begin('bonked', { length: 60, dir: dir.normalize(), force: 5 + 3 * hard, lift: 0.55 + 0.5 * hard, rolls: Math.PI * (hard ? 2.5 : 0.5) });
    b.cry(pick(['sjimp-skrik', 'sjimp-skrik2']), 1.2);
  }

  // Den ble truffet, men står.
  hurt(b, from, by) {
    if (this.law.bubble && this.match.get(b.name).bubble <= 0 && !(b.hides > this.clock) && Math.random() < (1.35 - b.who.nerve) * this.skill.hide * (b.habit.hides ?? 1)) b.hides = this.clock + between(3.5, 5.5);
    b.glow = 1;
    b.cry('sjimp-klynk2', 0.9);
    if (by && by !== b.name) b.shotBy = { id: by, at: this.clock };
    if (b.act?.name !== 'dodge' && Math.random() < 0.45) b.stop('flinch', 0.28, { from: V(from.x, b.chimp.ground + 0.6, from.z) });
  }

  // Den ble slått bakover med jernrøret.
  shove(b, from) {
    const { speed, lasts } = this.law.shove;
    b.shoved.set(b.x - from.x, 0, b.z - from.z).normalize().multiplyScalar(speed);
    b.stop('flinch', lasts, { from: V(from.x, b.chimp.ground + 0.6, from.z) });
  }

  update(delta) {
    super.update(delta);
    const { game, match } = this;
    const { head } = game;
    const { net } = this.range;
    if (net.leads) this.crew(delta); else this.follow(net.names);
    const around = this.range.around;
    Object.assign(this.place.home, { x: around.x, z: around.z, r: 2.4 });
    this.ranks(head);
    this.jokes(delta, !['teller', 'runde', 'slutt'].includes(match.state));
    for (const b of this.bots) {
      if (!net.leads) { this.puppet(b, delta); continue; }
      b.load -= delta;
      const p = match.get(b.name);
      const wish = !this.fighting ? this.relax(b, delta) : p.down > 0 ? { x: b.x, z: b.z } : this.think(b, p, delta);
      b.watch = wish?.look ?? null;
      if (wish && this.law.bubble && this.fighting) wish.slack ??= 0.15; // korte skritt til siden også, ellers står de stille mens de skyter
      b.update(delta, head, this.stairs(b, wish));
    }
  }

  // Er målet rett over eller under den, må den gå en omvei. Da er neste sted på veien det den skal til.
  stairs(b, wish) {
    if (!wish || wish.y === undefined || Math.abs(wish.y - b.chimp.ground) < 0.8 || gap(b, wish) > 1.6) return wish;
    const to = this.route(b, wish);
    return { ...wish, x: to.x, y: to.y, z: to.z, close: 0.05 };
  }

  // Mens det er mørkt på vei hit, kommer de inn alle sammen, én for hvert bilde. Ellers ville det hakket hver gang en av dem kom.
  async settle() {
    const { range } = this;
    await this.fetching;
    while (!this.gone && !range.clock && !range.net.company && this.waiting?.length && this.bots.length < range.many) {
      this.match.join(this.admit(true).name);
      await new Promise((next) => setTimeout(next, 20));
    }
  }

  // Botene kommer inn én om gangen. En venn tar plassen til en av dem, og går vennen, kommer den tilbake.
  crew(delta) {
    const { net } = this.range;
    const { match } = this;
    const room = Math.max(0, this.range.many - net.pals.length);
    if (net.company) this.shared = true;
    if (this.bots.length > room) {
      const looks = net.pals.map((p) => p.guest?.look?.ape);
      const worth = (b) => (match.isGold(b.name) ? 99 : 0) + (b.who.pal === undefined ? 0 : 200) + (match.get(b.name)?.score ?? 0) - (looks.includes(b.who.ape) ? 50 : 0) - (match.teams && match.members(match.get(b.name)?.side).length > match.teams ? 500 : 0);
      this.part([...this.bots].sort((a, b) => worth(a) - worth(b))[0]);
      return;
    }
    const playing = match.state === 'runde';
    if (!this.waiting?.length || this.bots.length >= room || (playing && !this.shared) || (this.queue = (this.queue ?? 0.5) - delta) >= 0) return;
    this.queue = 0.7;
    const b = this.admit();
    if (!b) return;
    match.join(b.name);
    if (playing) this.enter(b, this.range.door(b.name));
  }

  part(b) {
    if (this.range.net.leads) this.match.drop(b.name);
    super.part(b);
  }

  // En bot som tenker hos den som leder. Her går den bare dit den er der.
  puppet(b, delta) {
    const { head } = this.game;
    const s = this.range.net.spots.get(b.name);
    if (!s) { b.update(delta, head, { x: b.x, z: b.z }); return; }
    const flying = b.act?.name === 'bonked';
    const far = gap(b, s);
    const away = Math.abs((s.y ?? 0) - b.chimp.ground) > 0.9;
    if ((far > 2.5 || away) && !flying) Object.assign(b.chimp, { x: s.x, z: s.z, heading: s.heading, ...(away && { ground: s.y ?? 0 }) });
    if (s.charges) b.charges = this.clock + 0.3;
    const busy = b.pause > 0;
    if (busy && !flying) { const k = Math.min(1, 4 * delta); b.chimp.x += (s.x - b.x) * k; b.chimp.z += (s.z - b.z) * k; }
    const still = far < 0.15;
    b.update(delta, head, busy ? null : still ? { x: b.x, z: b.z, ...(s.pose && { act: s.pose }) } : { x: s.x, z: s.z, close: 0.1, speed: THREE.MathUtils.clamp(far * 5, 0.8, 4) });
    if (!busy && still) { const turn = s.heading - b.chimp.heading; b.chimp.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, 6 * delta); }
  }

  relax(b, delta) {
    if (b.pause > 0) return null;
    const { state } = this.match;
    const here = { x: b.x, z: b.z };
    if (state === 'teller') return { ...here, act: b.who.nerve > 0.7 ? 'beat' : 'hop' };
    if (state === 'slutt' && this.range.cheers > 0) return { ...here, act: this.match.table[0].id === b.name ? 'beat' : b.who.nerve > 0.6 ? 'sit' : 'hop' };
    const { around } = this.range;
    if (this.range.inTheWay(b)) return { ...around, close: 0.5, speed: b.who.speed }; // ikke stå mellom deg og tavlene
    if (this.greet(b, delta)) return null;
    return gap(b, around) > 2.3 || (b.coming && gap(b, around) > 1.3) ? { ...around, close: 1.1, speed: b.who.speed * 0.9 } : null;
  }

  // --- Slik tenker de ---

  think(b, p, delta) {
    if (this.duck(b, delta) || b.pause > 0) return null;
    // Ligger det en ananas og piper, løper den.
    const bomb = this.range.throws?.ticking.find((at) => gap(at, b) < this.law.blast.granat + 0.6 && this.clear(at, b));
    if (b.notices('ananas', Boolean(bomb), delta, 0.8) && bomb) { b.feeling = 'scared'; return { ...this.flight(b, bomb), close: 0.3, speed: b.who.speed * 1.25 }; }
    const rivals = this.range.fighters.filter((f) => f.id !== b.name && !f.down && !this.friend(b, f));
    const golden = this.match.isGold(b.name);
    const errand = this.match.bombs ? this.errand(b) : null;
    // Hvem den ser akkurat nå. Den husker hvor den sist så dem.
    const seen = rivals.filter((f) => b.notices(f.id, b.sees(f.at, 17) || (b.shotBy?.id === f.id && this.clock - b.shotBy.at < 1 && this.clear(b, f.at)), delta, 1 / this.skill.quick));
    for (const f of seen) b.seenAt.set(f.id, { x: f.at.x, y: f.at.y, z: f.at.z, time: this.clock });
    const weak = this.law.bubble ? p.bubble <= 0 : p.health < 1.6;
    b.feeling = weak && !golden ? 'scared' : golden ? 'happy' : null;
    if ((b.rethink -= delta) < 0 || (b.foe && !seen.some((f) => f.id === b.foe))) { b.rethink = between(1.2, 2.8); b.foe = this.target(b, seen); }
    const foe = seen.find((f) => f.id === b.foe);
    // Sprakk boblen, går den i dekning og venter der til den er hel igjen.
    if (b.hides > this.clock) {
      if (foe) return { ...this.flight(b, foe.at), close: 0.3, speed: b.who.speed * 1.2 };
      const { shotBy } = b;
      const from = shotBy && this.find(shotBy.id);
      return { x: b.x, z: b.z, ...(from && { look: from.chest }) };
    }
    // Den andre er gullape. Da er det lurt å løpe, men ikke alle er lure.
    if (foe?.gold && b.who.nerve < 0.75 && gap(b, foe.at) < 9) {
      b.feeling = 'scared';
      if (b.load > 0 || Math.random() > 0.02) return { ...this.flight(b, foe.at), close: 0.4, speed: b.who.speed * 1.15 };
    }
    // Ligger gullkokosnøtten og venter, er det nesten alltid verdt å løpe.
    // Den som har bomben, eller skal hente den, løper og skyter bare når det passer.
    if (errand && !(foe && b.load <= 0)) return { ...errand, speed: b.who.speed * (errand.carries ? 1.05 : 1.15), close: 0.2, look: foe && !errand.carries ? foe.chest : undefined };
    const loose = this.range.goldAt && !this.match.gold.owner && b.who.nerve > 0.3 && !(foe && gap(b, foe.at) < 4);
    if (foe) {
      const far = gap(b, foe.at);
      const { weapon } = b;
      // Helt inntil slår den. Har den et sverd eller en hammer og er modig nok, løper den mot deg for å få brukt det.
      if (far < this.law.melee.reach && b.load <= 0.5 && this.clear(b, foe.at) && this.fair(b, foe)) {
        b.load = between(...this.law.rest) * (weapon === 'hammer' ? 1.3 : 0.9) * (foe.bot ? 1 : rules().pause);
        b.stop('smack', this.law.melee.ready + 0.45, { foe: foe.id, with: weapon });
        return null;
      }
      if (weapon && far < 6 && b.who.nerve > 0.4 && (!weak || golden) && this.clear(b, foe.at) && !this.taken(b, foe)) {
        b.charges = this.clock + 0.6;
        return { x: foe.at.x, y: foe.at.y, z: foe.at.z, close: 1, speed: b.who.speed * 1.15, look: foe.chest };
      }
      if (b.habit.charges && !weak && far > 2.2 && far < 9 && b.load > 0.15 && !this.taken(b, foe)) return { x: foe.at.x, y: foe.at.y, z: foe.at.z, close: 1.1, speed: b.who.speed * 1.2, look: foe.chest };
      if (b.load <= 0 && this.clear(b, foe.at) && this.fair(b, foe)) {
        b.load = between(...this.law.rest) * (golden ? 0.6 : 1.25 - 0.4 * b.who.nerve) * (this.open(foe) ? 1 - 0.07 * this.skill.press : 1) * (foe.bot ? 1 : rules().pause);
        // Med boble får den bare noen få skudd når du ikke ser den, og så må den rope igjen.
        if (b.behind && !foe.bot && this.kind.few) {
          b.warned = 0;
          if (p.rounds && Math.random() < b.who.nerve) b.stop('shoot', 4, { foe: foe.id, shots: this.kind.few, how: 'pistol' });
          return null;
        }
        if (p.rockets && far > 3) { b.stop('shoot', 4, { foe: foe.id, shots: 1, how: 'rakett' }); return null; }
        const kind = pick(['nuts', 'pines', 'spears', 'mines', 'gas'].filter((k) => p[k] > 0));
        if (kind && far > 3.4 && far < 9.5 && Math.random() < (b.habit.nuts ?? 0.55)) { b.stop('lob', 0.95, { foe: foe.id, kind }); return null; }
        if (p.rounds) { b.stop('shoot', 4, { foe: foe.id, shots: Math.round(between(...this.law.shots)), how: 'pistol' }); return null; }
      }
      // Mellom rekkene flytter den seg rundt, nærmere eller lenger unna. Den som er skadet, ser etter bananer først.
      if (!loose && !errand && (!weak || golden)) {
        if (!b.wary || b.wary.until < this.clock || gap(b.wary, b) < 0.5) b.wary = { ...this.angle(b, foe.at, golden, foe), until: this.clock + between(0.8, 1.7) };
        return { x: b.wary.x, z: b.wary.z, close: 0.3, speed: b.who.speed, look: foe.chest };
      }
    }
    return errand ? { ...errand, close: 0.2, speed: b.who.speed * 1.05 } : this.roam(b, p, delta);
  }

  // Hva denne apen skal gjøre med bomben, eller ingenting når den heller skal slåss.
  errand(b) {
    const { match, range } = this;
    const { bomb } = match;
    if (!bomb) return null;
    const { side } = match.get(b.name);
    if (bomb.owner === b.name) return { ...range.camps[3 - side], carries: true };
    const ours = this.bots.filter((o) => match.get(o.name)?.side === side && match.up(o.name));
    if (!bomb.owner) {
      if (!bomb.spot) return null;
      // Den nærmeste på laget henter den. Er et menneske på laget nesten framme, får de den.
      const people = range.fighters.filter((f) => !f.bot && !f.down && match.get(f.id)?.side === side);
      if (people.some((f) => gap(f.at, bomb.spot) < 5)) return null;
      return ours.sort((x, y) => gap(x, bomb.spot) - gap(y, bomb.spot))[0] === b ? { x: bomb.spot.x, y: bomb.spot.y, z: bomb.spot.z } : null;
    }
    const f = range.find(bomb.owner);
    if (!f) return null;
    const mate = match.mates(b.name, bomb.owner);
    // Den nærmeste følger den som bærer bomben på laget sitt. Er det de andre som har den, løper to etter, og resten slåss.
    const rank = ours.filter((o) => o.name !== bomb.owner).sort((x, y) => gap(x, f.at) - gap(y, f.at)).indexOf(b);
    if (rank < 0 || rank >= (mate ? 1 : 2) || gap(b, f.at) < (mate ? 2 : 4)) return null;
    return { x: f.at.x, y: f.at.y, z: f.at.z };
  }

  // Hvilken vei den ser, i radianer.
  faces(foe) {
    if (foe.bot) return foe.bot.chimp.heading;
    const { forward } = foe.pal?.guest ?? this.game;
    return Math.atan2(forward.x, forward.z);
  }

  // Har den mistet boblen? Da er det nå det gjelder.
  open(f) { return Boolean(this.law.bubble) && this.match.get(f.id)?.bubble <= 0; }

  // Er det en annen bot som skyter på denne spilleren nå?
  taken(b, foe) { const a = this.aimed.get(foe.id); return Boolean(a) && a.who !== b && a.until > this.clock; }

  // Får den skyte på deg nå? Bare én om gangen, og ikke rett etter en annen. Ser du den ikke, roper den først og venter litt, så du rekker å snu deg.
  fair(b, foe) {
    if (foe.bot) return true;
    const { head, forward } = foe.pal?.guest ?? this.game;
    const { warn, calm, together } = this.kind;
    if (!together && this.taken(b, foe)) return false;
    const off = Math.atan2(b.x - head.x, b.z - head.z) - Math.atan2(forward.x, forward.z);
    b.behind = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))) > this.law.fair.side;
    if (b.behind && !(b.warned && this.clock - b.warned < 5)) {
      b.warned = this.clock;
      b.load = warn;
      b.cry('sjimp-rop', 1.2);
      if (foe.pal) this.range.net.warn(foe.pal, b); else this.range.sting.warn(b);
      this.aimed.set(foe.id, { who: b, until: this.clock + warn + 0.3 });
      return false;
    }
    this.aimed.set(foe.id, { who: b, until: this.clock + AIMS + 3 * this.law.every + calm });
    return true;
  }

  // Kommer det en kule rett mot den, hopper den unna, om den rekker å se den.
  duck(b, delta) {
    if (b.pause > 0 && b.act?.name === 'dodge') return false;
    const { bolts } = this.game.blaster;
    const near = bolts.find((o) => o.live && !(o.who === b) && o.at.distanceTo(b.chest) < 5 && b.sees(o.at, 6) && V().subVectors(b.chest, o.at).normalize().dot(o.way) > 0.985);
    if (!b.notices('kule', Boolean(near), delta, (0.45 + 1.1 * (1 - b.who.wits)) / this.skill.quick) || !near) return false;
    b.noticed.delete('kule');
    if (Math.random() > (0.35 + 0.35 * b.who.wits) * this.skill.dodge) return false;
    const side = Math.atan2(near.way.x, near.way.z) + (Math.PI / 2) * pick([-1, 1]);
    const way = [side, side + Math.PI].find((w) => this.free(b.x + Math.sin(w) * 0.9, b.z + Math.cos(w) * 0.9, b));
    if (way === undefined) return false;
    b.stop('dodge', 0.42, { way, from: near.at.clone() });
    return true;
  }

  // Plukker de opp dette?
  uses(spot) { return !LEAVES.includes(spot.kind); }

  // Slaget er framme. Den som har rygget unna i tide, går fri.
  swing(b, foe, act) {
    this.game.sound.from('kast', b.chest.toArray(), { level: 0.8, rate: act.with === 'hammer' ? 0.7 : 1.3, reach: 5 });
    if (!this.range.net.leads || foe.down || foe.safe || gap(b, foe.at) > this.law.melee.reach + 0.15 || !this.clear(b, foe.at)) return;
    this.range.whack(b, foe, act.with === 'hammer' ? 'hammer' : act.with === 'sword' ? 'sverd' : act.with === 'pipe' ? 'rør' : 'dask');
  }

  // Hvem den går etter. Ingen får alle mot seg, og helst ikke du.
  // Vennene du har bedt med, er på lag med dere så lenge det er noen andre å slåss mot.
  friend(b, f) {
    if (this.match.teams) return this.match.mates(b.name, f.id);
    if (b.who.pal === undefined) return false;
    const pal = (o) => o?.who.pal !== undefined;
    return (!f.bot || pal(f.bot)) && this.bots.some((o) => !pal(o));
  }

  target(b, seen) {
    if (this.peace) return null; // i Sandbox, når dere bare leker
    const rivals = (f) => this.bots.filter((o) => o !== b && o.foe === f.id).length;
    const leader = this.match.leader?.id;
    const worth = (f) => 12 - gap(b, f.at) + (f.id === b.shotBy?.id ? 4 : 0) + (f.gold ? 6 * b.who.nerve : 0) + (f.id === leader ? this.skill.lead ?? 2 : 0) + (this.match.get(b.name).nemesis === f.id ? 3 : 0) + (this.match.bomb?.owner === f.id ? 8 : 0) + (f.bot ? 0 : this.skill.hunt) + (this.open(f) ? this.skill.press + (b.habit.weak ?? 0) : 0) - (!f.bot && rivals(f) >= this.law.onYou + this.skill.crowd ? 9 : 0) + between(-3, 3);
    return seen.filter((f) => !f.safe).map((f) => [worth(f), f.id]).sort((x, y) => y[0] - x[0])[0]?.[1] ?? null;
  }

  // Et nytt sted å skyte fra, i passe avstand og med fri sikt.
  // Mens den venter på neste skudd, går den gjerne bak noe, og kommer fram igjen når den er klar.
  angle(b, at, bold, foe) {
    const covers = !bold && b.load > 0.5 && Math.random() < this.skill.cover;
    const { flank, likes } = b.habit;
    let best = { x: b.x, z: b.z, good: -99 };
    const far = gap(b, at);
    for (let i = 0; i < 9; i++) {
      const [a, r] = [Math.random() * 6.28, between(1.2, 3.2)];
      const to = { x: b.x + Math.sin(a) * r, z: b.z + Math.cos(a) * r };
      if (!this.free(to.x, to.z, b) || this.bane.wallsBetween(b.x, b.z, to.x, to.z)) continue;
      to.y = b.chimp.ground;
      const d = gap(to, at);
      const [low, high] = bold ? [1.5, 4] : likes ?? EASY;
      const good = -Math.max(0, low - d) - Math.max(0, d - high) + (this.clear(to, at) !== covers ? 2 : 0) - 0.3 * Math.abs(d - far) + Math.random()
        - (flank && foe ? flank * Math.max(0, Math.cos(Math.atan2(to.x - at.x, to.z - at.z) - this.faces(foe))) : 0);
      if (good > best.good) best = { ...to, good };
    }
    return best;
  }

  flight(b, from) {
    if (b.wary && b.wary.until > this.clock && gap(b.wary, b) > 0.6) return b.wary;
    const spots = this.range.places.map((s) => [gap(s, from) - 0.6 * gap(s, b) + (this.clear(s, from) ? -4 : 2) + between(-1, 1), s]).sort((x, y) => y[0] - x[0]);
    b.wary = { x: spots[0][1].x, y: spots[0][1].y, z: spots[0][1].z, until: this.clock + 1.6 };
    return b.wary;
  }

  // Ingen i sikte: gullkokosnøtten, noe den trenger, der den sist så noen, eller bare rundt i rommene.
  roam(b, p, delta) {
    const gold = this.range.goldAt;
    if (gold && !this.match.gold?.owner && (b.who.nerve > 0.3 || gap(b, gold) < 8)) return { x: gold.x, y: this.match.gold.spot.y, z: gold.z, close: 0.2, speed: b.who.speed * 1.1 };
    // Den som er der den ville, blir der litt: på utkikk i høyden, eller ved det store våpenet til det kommer.
    const big = this.law.big && this.match.spots.find((s) => s.big);
    if (b.goal?.stays && gap(b, b.goal) < 0.8 && Math.abs(b.goal.y - b.chimp.ground) < 0.8) {
      b.perch ||= this.clock + between(7, 12);
      if (b.goal.big ? big.away > 0 && big.away < this.law.big.horn : b.perch > this.clock) {
        const way = this.clock * 0.9 + 9 * b.who.id;
        b.turn(delta, b.x + Math.sin(way), b.z + Math.cos(way), 2);
        return { x: b.x, z: b.z };
      }
      b.goal = null;
      b.bored = this.clock + between(15, 25); // så den ikke blir sittende der hele runden
    }
    if (b.rests > b.time) b.goal = null; // den kom ikke fram dit
    const near = b.goal?.spot ? 0.7 : 1.2; // skal den ikke plukke opp noe, er det nok å være i nærheten. Ellers går to aper rundt hverandre
    if (b.goal && ((gap(b, b.goal) < near && Math.abs((b.goal.y ?? b.chimp.ground) - b.chimp.ground) < 0.8) || b.goal.until < this.clock || (b.goal.spot && b.goal.spot.away > 0))) b.goal = null;
    if (!b.goal) {
      const steps = this.ranges(b);
      const far = (s) => { const n = steps(s); return n >= 0 ? n : 40; };
      const need = { ammo: p.rounds < 6 ? 16 : p.rounds < 20 ? 5 : -9, bananas: (this.law.health - p.health) * 6 - 4, nuts: b.habit.nuts ? 14 : 5, pines: b.habit.nuts ? 12 : 5, gas: b.habit.nuts ? 12 : 5, mines: 4, spears: 5, sword: 7, pipe: 6, hammer: 8, bazooka: p.rockets ? -9 : this.law.big ? 16 : 9 };
      const list = this.match.spots.filter((s) => s.away <= 0 && this.uses(s) && this.match.wants(b.name, s.kind)).map((s) => [need[s.kind] + (s.up ? 6 : 0) - far(s) * 0.8 + between(-3, 3), { x: s.x, y: s.y, z: s.z, spot: s }]);
      for (const [, at] of b.seenAt) if (this.clock - at.time < 7 && !this.peace && gap(at, b) > 2) list.push([4 + 5 * b.who.nerve - far(at) * 0.6 + between(-2, 2), { x: at.x, y: at.y, z: at.z }]);
      // Er den hel og har skudd, går den dit den hører at det slåss. Den vet omtrent hvor, ikke nøyaktig.
      if (this.law.bubble && p.bubble > 0 && p.rounds > 5) for (const f of this.range.fighters) {
        if (f.id === b.name || f.down) continue;
        const at = this.range.places.concat(this.match.spots).reduce((a, o) => (gap(o, f.at) + Math.abs((o.y ?? 0) - f.at.y) < gap(a, f.at) + Math.abs((a.y ?? 0) - f.at.y) ? o : a));
        list.push([9 + 3 * b.who.nerve + (f.bot ? 0 : this.skill.hunt) - far(at) * 0.35 + between(-3, 3), { x: at.x, y: at.y, z: at.z }]);
      }
      const s = pick(this.range.places);
      list.push([between(-7, 1), { x: s.x, y: s.y, z: s.z }]);
      // Oppe på et loft ser man mye, så dit vil de gjerne.
      if (this.range.ground.lookouts.length) { const up = pick(b.habit.high ? this.perches : this.range.ground.lookouts); list.push([between(-6, 8) - far(up) * 0.2 + (b.bored > this.clock ? -20 : b.habit.high ?? 0), { ...up, stays: Boolean(b.habit.high) }]); }
      // Når hornet går, vet alle hvor det store våpenet kommer. En av dem løper alltid dit.
      if (big && big.away < this.law.big.horn && !p.rockets) { const keen = b.habit.rocket ? 40 : this.skill.rocket; if (keen) list.push([keen - far(big) * 0.6, { x: big.x, y: big.y, z: big.z, stays: true, big: true }]); }
      b.goal = { ...list.sort((x, y) => y[0] - x[0])[0][1], until: this.clock + between(6, 10) };
      b.seenAt.clear();
      b.perch = 0;
    }
    return { x: b.goal.x, y: b.goal.y, z: b.goal.z, close: 0.25, speed: b.who.speed };
  }

  // Et skudd fra en av dem. Den sikter litt feil, og mer feil på en som er i fart.
  fire(b, foe, from, how) {
    if (!this.range.net.leads) return true; // skuddet kommer fra den som leder
    const { match } = this;
    if (how === 'pistol' && !match.spend(b.name, 'rounds')) { this.game.sound.from('knapp', from.toArray(), { level: 0.6, reach: 4 }); return false; }
    if (how === 'rakett' && !match.spend(b.name, 'rockets')) return false;
    const far = foe.chest.distanceTo(from);
    const to = foe.chest.clone().addScaledVector(foe.speed, (far / this.law.bolt) * b.who.wits * between(0.4, 1.05));
    const off = (this.law.miss[1] + (this.law.miss[0] - this.law.miss[1]) * b.who.wits) * (1 + 0.35 * foe.speed.length()) * (foe.bot ? this.skill.brawl : ((foe.pal ? 1 : Math.min(this.ease, this.skill.mercy ?? 9)) * (b.behind ? this.kind.miss : 1)) / rules().aim);
    const way = to.sub(from).normalize();
    const side = V(-way.z, 0, way.x);
    way.addScaledVector(side, off * (Math.random() + Math.random() - 1) * 1.5).add(V(0, off * 0.5 * (Math.random() - 0.5), 0)).normalize();
    this.range.shot(b, from.clone().addScaledVector(way, 0.24), way, how);
    return true;
  }

  toss(b, foe, from, kind = 'nuts') {
    if (!this.range.net.leads || !this.match.spend(b.name, kind)) return;
    const at = foe.chest.clone().addScaledVector(foe.speed, 0.4 * b.who.wits).add(V(between(-0.6, 0.6), 0, between(-0.6, 0.6)));
    this.range.lobbed(b, from, at, kind);
  }
}

