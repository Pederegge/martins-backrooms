// Moderskipet som jager dere etter at dere er ute av tunnelen. Det kommer bakfra, rett over kalesjen, og legger seg foran dere. Det er bare ett, og det er enormt.
// Først må de seks kanonene bort. For hver av dem går skjoldene rundt kuppelen litt mer opp, og bak glasset sitter et av de store romvesenene.
// Når skjoldene er åpne, skyter dere på glasset til kommandosenteret ryker. Da brenner skipet og går i lufta, se romsmell.js. Hvordan det ser ut, står i moderskip.js.
// En kanon lyser rødt og vokser før hvert skudd, og en rød strek viser hvor det går. Svinger du unna, bommer det. Først ett om gangen, så flere på rad, så tre i bredden.
// Romvesenet kaster grønne kuler av plasma som følger etter dere. De kan skytes i stykker (Peder 31.12.2026: «litt mer kamp», og det skal få angrepet).
// Hvert treff tar av skjoldet til jeten. Er det tomt, er våpnene døde et øyeblikk, og skipet får reparert seg. Det koster ikke liv.
// Står dere fast, tar en komet en kanon, og til slutt kuppelen, så ingen blir sittende.
import * as THREE from 'three';
import { crackedGlass } from '../monstre/vindu.js';
import { GUNS, HEART, Mothership, loadMothership } from './moderskip.js';
import { rules } from './nivaa.js';
import { Doom } from './romsmell.js';

const FIRST = 14;            // sekunder ute i rommet før det kommer. Først flyr dere ut av steinene og vekk fra skipet deres (Peder 29.12.2026)
export const CLEAR = 8;      // og så lenge er det nye steiner
const GIVES = FIRST + 34;    // kommer det aldri fram, er det slutt på det uansett etter så lenge
const COMES = 5.2;           // så lenge bruker det på å fly over dere og legge seg foran
const ARMOUR = 13;            // skudd en kanon tåler
const GLASS = 60;            // og kuppelen
const HELPS = [15, 8];       // går det så lenge uten at en kanon ryker, tar en komet den: første gang, og de neste
const LAST = 24;             // og så lenge for kuppelen
const TRIES = 9;             // treffer dere selv, venter den så mye lenger
const AIDS = 0.2;            // så langt fra siktet kan en kanon være og fortsatt bli truffet, i radianer
const [TURRET, DOME] = [4.4, 11]; // så store er de for skuddene, i meter
const [BACK, OVER, OUT] = [105, 25, 4]; // der det kommer fra: bak dere, over dere og til siden
const [FAR, NEAR, AWAY] = [71, 53, 92]; // så langt foran dere ligger det, så nær kommer det når skjoldene er åpne, og så langt unna driver det når det brenner
const [LOW, LOWER] = [-5, -14]; // så langt under kursen er midten av skipet da
const [LEANS, FLATTER] = [0.5, 0.3]; // så mye heller det mot dere, så dere ser dekket
const [WIDE, HIGH] = [10, 3]; // så langt fra kursen driver det, i meter
const AIMS = 1.1;            // så lenge vokser lyset før det smeller
const AGAIN = [0.7, 1.4];    // sekunder fra et angrep er over til det neste
const BURST = 0.34;          // og mellom skuddene i en rekke
const ASIDE = 9;             // meter mellom skuddene når de kommer i bredden
const LOCKS = 0.55;          // så lenge før skuddet har den bestemt seg for hvor det går, så du rekker å svinge unna
const FAST = 62;             // så fort kommer skuddet mot deg, i meter i sekundet
const HITS = 2.7;            // så nær deg må det være for å treffe
const BOLTS = 8;
const LINES = 3;             // så mange røde streker synes samtidig
const [BOLT, ENDS] = [6.84, 20]; // hvor lang en bolt er, og så langt foran dere streken slutter, i meter
export const SHIELD = 5;            // treff dere tåler før våpnene dør
const SLIP = 8;              // meter i sekundet jeten glir til siden når dere svinger unna i kampen
const DEAD = 2.6;            // og så lenge er de døde, i sekunder
const HEALS = 0.35;          // så mye av det som er skutt bort, får skipet tilbake da
// Kulene: så fort de kommer nærmere, i meter i sekundet, så mye de kan svinge, så store er de, skuddene de tåler, og sekundene mellom hvert kast.
const ORB = { fast: 19, turns: 9, size: 2.1, tough: 2, every: [2.3, 3.4], most: 4, near: 13 };
const CRACKS = 5;            // så mange sprekker blir det i glasset
const GUTS = 1.3;            // sekunder fra kommandosenteret ryker til hele skipet brenner
const SMELL = 3;             // hvor stor den siste smellen er

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const between = ([a, b]) => a + (b - a) * Math.random();
const [v, turnTo, place, turn, size, UP] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];

export const loadPursuers = loadMothership;

export class Pursuers {
  // onHit kalles når et skudd treffer dere, og onChange når noe på skipet er ødelagt og når det er over. onWave er når ringen av ild når dere. glass er { group, width, height }: ruta foran deg.
  constructor(game, flight, guns, glass, { onHit, onChange, onWave }) {
    Object.assign(this, { game, flight, guns, onHit, onChange, onWave, ships: [], bolts: [], sent: false, wait: FIRST, time: 0, downed: 0, hits: 0, shield: SHIELD, dead: 0, orbs: [], luck: false, left: GUNS.length });
    this.sun = { value: new THREE.Vector3(0, 1, 0) };
    this.crack = { ...crackedGlass(glass.width, glass.height), count: 0 };
    glass.group.add(this.crack.mesh);
    // Boltene, og de tynne strekene som viser hvor de kommer til å gå.
    this.red = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 6, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), BOLTS + LINES);
    Object.assign(this.red, { frustumCulled: false, count: 0, visible: false, renderOrder: -2 });
    flight.field.add(this.red);
    game.sound.prepare?.('ufo', 'laser', 'sirene', 'feltav');
    loadPursuers(game.renderer).then((files) => {
      if (this.gone) return;
      this.model = new Mothership(game, flight, this.sun, files);
      this.model.onSmash = (side) => { game.flat?.('dunk', 0.7, 0.6 + 0.1 * Math.random()); if (Math.random() < 0.4) game.flat?.('knas', 0.4, 0.7); game.shudder?.(0.25, 90, side < 0 ? 'L' : 'R'); };
      this.blast = new Doom(game, flight, { hull: this.model.hull, scale: SMELL, drawn: this.model.root.scale.x, sun: this.sun });
      this.blast.onPop = (at, big) => guns.flash(at, 1.6 * big);
      game.cold = true; // alt til smellen gjøres klart nå, så det ikke hakker
    }).catch(console.error);
  }

  send() {
    const { model, game } = this;
    const { tough } = rules();
    const ship = this.ship = { model, side: Math.random() < 0.5 ? -1 : 1, at: new THREE.Vector3(), pace: new THREE.Vector3(), age: 0, state: 'kommer', phase: Math.random() * 6.28, wait: 0.3, attacks: 0, queue: [], throws: 1.2, near: 0, gone: 0, burns: 0, since: 0, tried: 99, helped: 0 };
    // Det dere kan skyte på. Kanonene sikter jagerskudd.js og missilene på av seg selv.
    this.turrets = GUNS.map((_, i) => {
      const whole = Math.max(2, Math.round(ARMOUR * tough));
      const o = { ship: true, i, at: new THREE.Vector3(), pace: ship.pace, size: TURRET, health: whole, whole, aim: 0, hurt: 0, dead: false, ready: false };
      o.hit = (at) => this.struck(o, at);
      return o;
    });
    const whole = Math.max(8, Math.round(GLASS * tough));
    this.dome = { ship: true, dome: true, at: new THREE.Vector3(), pace: ship.pace, size: DOME, health: whole, whole, ready: false, hit: (at) => this.shatter(at) };
    this.foes = [...this.turrets, this.dome];
    this.guns.foes = this.foes;
    this.guns.help = AIDS;
    this.ships.push(ship);
    model.root.visible = true;
    this.put(ship, 0);
    this.sent = true;
    game.sound.once('sirene');
    game.say('It is after us!\nBreak the cannons!', 3.5);
    this.onChange?.();
  }

  // Et sted i forhold til dere: til siden, opp og framover langs kursen.
  spot(x, y, far, out) {
    const { flight } = this;
    return out.copy(flight.heading(0, 0)).multiplyScalar(far).add(flight.at).add(v.set(x, y, 0));
  }

  put(ship, delta) {
    const { model: { root }, side, age, phase } = ship;
    const before = ship.at.clone();
    const come = smooth(age, 0, COMES);
    const there = smooth(come, 0.55, 1);
    ship.near += ((ship.state === 'kuppel' ? 1 : 0) - ship.near) * Math.min(1, delta * 0.8) * (ship.state === 'brenner' || ship.state === 'ryker' ? 0 : 1);
    const { near } = ship;
    if (this.downed) ship.gone += (1 - ship.gone) * Math.min(1, delta * 0.9);
    const calm = 1 - 0.5 * near;
    const sway = [calm * (WIDE * Math.sin(age * 0.42 + phase) + 0.25 * side * WIDE), mix(LOW, LOWER, near) + calm * HIGH * Math.sin(age * 0.6 + 2 * phase)];
    this.spot(mix(side * OUT, sway[0], there), mix(OVER, sway[1], there), mix(-BACK, mix(mix(FAR, NEAR, near), AWAY, ship.gone), come), ship.at);
    if (delta > 0) ship.pace.subVectors(ship.at, before).divideScalar(delta);
    root.position.copy(ship.at);
    // Det heller mot dere, så dere ser dekket og kuppelen, og krenger dit det driver.
    root.rotation.set(mix(-0.04, mix(LEANS, FLATTER, near), there) + 0.03 * Math.sin(age * 0.7 + phase), 0.12 * Math.sin(age * 0.33 + phase) * there, -0.1 * calm * Math.cos(age * 0.42 + phase) * there + 0.06 * ship.burns * Math.sin(age * 9), 'ZXY');
    const able = age > 0.86 * COMES;
    for (const o of this.turrets) { this.model.gun(o.i, 2.6, o.at); o.ready = able && !o.dead; }
    this.model.spot(HEART, this.dome.at);
    this.dome.ready = ship.state === 'kuppel';
  }

  clang(at, rate) { this.game.sound.from('metall', this.flight.field.localToWorld(at.clone()).setLength(10).toArray(), { level: 1.4, rate, reach: 10 }); }

  // Et av skuddene deres traff en kanon.
  struck(o, at) {
    if (o.dead) return;
    const { guns, ship } = this;
    ship.tried = 0;
    o.health--;
    o.hurt = 1;
    guns.flash(at ?? o.at, 2.4);
    if (at) guns.chip(at, 0.9, 3, [0.24, 0.25, 0.29]);
    this.clang(o.at, 1.1);
    if (o.health <= 0) this.wreck(o);
  }

  // En kanon ryker. Skjoldene går litt mer opp.
  wreck(o) {
    const { guns, ship, game, model } = this;
    Object.assign(o, { dead: true, ready: false, aim: 0, hurt: 1 });
    ship.queue = ship.queue.filter((q) => q.o !== o);
    ship.since = 0;
    this.left--;
    guns.blow(o.at, 2, [0.24, 0.25, 0.29]);
    const a = GUNS[o.i];
    model.ignite([33.5 * Math.sin(a), 7.5, 33.5 * Math.cos(a)]);
    game.shudder?.(0.8, 220);
    if (this.left === 3) { game.flat?.('uhyre', 0.6, 0.8); game.say('Look! An alien!', 2.5); }
    if (!this.left) {
      ship.state = 'kuppel';
      ship.tried = 99;
      game.flat?.('uhyre', 0.9, 0.7);
      game.say('Shoot the glass!', 3);
    }
    this.onChange?.();
  }

  // Et skudd traff glasset rundt romvesenet.
  shatter(at) {
    const { dome, guns, ship, model } = this;
    if (ship.state !== 'kuppel') return;
    ship.tried = 0;
    dome.health--;
    const gone = 1 - dome.health / dome.whole;
    guns.flash(at ?? dome.at, 0.9);
    guns.chip(at ?? dome.at, 0.6, 3, [0.5, 0.9, 0.75]);
    model.uniforms.uHurt.value = 1;
    if (Math.floor(gone * 7) > Math.floor((gone - 1 / dome.whole) * 7)) { model.crack(at ?? dome.at, gone); this.game.flat?.('knas', 0.7, 0.8); }
    this.clang(dome.at, 1.7);
    if (dome.health <= 0) this.gut();
  }

  // Kommandosenteret går i lufta, med romvesenet i.
  gut() {
    const { ship, guns, dome, model, game } = this;
    if (ship.state !== 'kuppel') return;
    Object.assign(ship, { state: 'ryker', gutted: 0 });
    for (const o of [...this.orbs]) this.pop(o);
    dome.ready = false;
    this.downed++;
    for (let i = 0; i < 4; i++) guns.flash(size.randomDirection().multiplyScalar(5).add(dome.at), 7 + 5 * Math.random());
    guns.chip(dome.at, 1.7, 60, [0.45, 0.8, 0.68]);
    guns.blow(dome.at, 2.6, [0.24, 0.25, 0.29]);
    model.gut();
    game.flat?.('uhyre', 1, 0.62);
    game.shudder?.(1, 420);
    this.onChange?.();
  }

  // Skipet brenner eller er i stykker.
  burn(ship, delta) {
    const { model } = this;
    const what = this.blast.update(delta);
    ship.burns = Math.min(1, ship.burns + delta / 1.2);
    if (!this.blast.blown) { this.put(ship, delta); this.show(delta); return; }
    if (what === 'smell') model.strip();
    model.root.position.copy(this.blast.at);
    if (what === 'ring') this.onWave?.();
    if (what === 'ferdig') { model.root.visible = false; this.ships.length = 0; this.guns.foes = []; this.over = true; this.onChange?.(); }
  }

  show(delta) {
    const { ship, model, turrets, dome, guns } = this;
    const aimed = guns.target();
    const marks = [...turrets, dome, ...this.orbs].filter((o) => o.ready).map((o) => ({ at: o.at, big: o.dome ? 11 : o.orb ? 4.4 : 5.2, lit: o === aimed ? 1 : 0 }));
    for (const o of turrets) o.hurt = Math.max(0, o.hurt - 6 * delta);
    const gone = GUNS.length - this.left;
    model.orbs = this.orbs;
    model.update(delta, { guns: turrets, marks, burn: ship.burns, open: ship.state === 'kuppel' || ship.state === 'ryker' ? 1 : 0.62 * smooth(gone, 0.5, GUNS.length), anger: ship.state === 'kuppel' ? 1 : 0.5 * smooth(gone, 2, 6) });
  }

  // Hvert angrep er en kø av skudd: { o, t, off }. t er sekunder til det går, og off hvor langt fra kursen deres det går, i meter.
  plan(ship) {
    const able = this.turrets.filter((o) => !o.dead).sort(() => Math.random() - 0.5);
    if (!able.length) return;
    const n = ship.attacks++;
    if (n % 3 === 2 && able.length > 1) {
      // Tre i bredden eller i høyden. Da må dere den andre veien.
      const flat = Math.random() < 0.5;
      ship.queue = [-1, 0, 1].map((k) => ({ o: able[(k + 1) % able.length], t: AIMS + 0.05 * k, off: flat ? [k * ASIDE, 0] : [0, k * ASIDE] }));
    } else {
      const many = n < 1 ? 1 : n < 4 ? 2 : 3;
      ship.queue = Array.from({ length: many }, (_, k) => ({ o: able[k % able.length], t: AIMS + k * BURST, off: [0, 0] }));
    }
  }

  // Kanonene lyser opp og skyter. Jo færre det er igjen, jo oftere.
  aim(ship, delta) {
    const { flight } = this;
    for (const o of this.turrets) o.aim = 0;
    if (!ship.queue.length) {
      ship.wait -= delta;
      if (ship.wait <= 0) this.plan(ship);
      return;
    }
    for (const q of ship.queue) {
      q.t -= delta;
      q.o.aim = Math.max(q.o.aim, smooth(-q.t, -AIMS, 0));
      if (q.t <= LOCKS) q.mark ??= { at: flight.at.clone(), way: flight.way.clone() };
      if (q.t <= 0) this.shoot(q);
    }
    ship.queue = ship.queue.filter((q) => q.t > 0);
    if (!ship.queue.length) ship.wait = between(AGAIN) * rules().pause * (this.left <= 3 ? 0.7 : 1);
  }

  // Det går dit dere hadde vært hvis kursen var den samme som da den siktet. Holder du kursen, treffer det.
  goal({ o, mark, off }, out) {
    const { flight } = this;
    const from = this.model.muzzle(o.i, size);
    const { at, way } = mark ?? flight;
    return out.copy(at).addScaledVector(way, flight.speed * (LOCKS + from.distanceTo(flight.at) / (FAST + flight.speed))).add(v.set(off[0], off[1], 0));
  }

  shoot(q) {
    const { flight, game } = this;
    const from = this.model.muzzle(q.o.i);
    const goal = this.goal(q, new THREE.Vector3());
    if (this.bolts.length >= BOLTS) this.bolts.shift();
    this.bolts.push({ at: from, way: goal.sub(from).normalize(), pace: FAST, left: 2.4 });
    this.guns.flash(from, 3);
    game.sound.from('laser', flight.field.localToWorld(from.clone()).setLength(9).toArray(), { level: 1.5, rate: 0.7, reach: 10 });
  }

  // Romvesenet kaster en kule plasma. Den kommer jevnt nærmere og følger etter dere, men den svinger tregt.
  throw(ship) {
    const { orbs, game, flight, dome } = this;
    const seed = Math.random();
    const o = { ship: true, orb: true, first: 0.12, ready: true, seed, at: dome.at.clone().add(v.set(10 * (seed - 0.5), 6, 0)), pace: new THREE.Vector3(), side: new THREE.Vector3(16 * (seed - 0.5), 7, 0), size: ORB.size, big: 0.5, health: Math.max(1, Math.round(ORB.tough * rules().tough)), hurt: 0, age: 0 };
    o.hit = () => { o.health--; o.hurt = 1; ship.tried = 0; if (o.health <= 0) this.pop(o); };
    orbs.push(o);
    this.guns.foes = [...this.foes, ...orbs];
    game.flat?.('uhyre', 0.45, 1.05 + 0.2 * seed);
    game.sound.from('laser', flight.field.localToWorld(o.at.clone()).setLength(9).toArray(), { level: 1.2, rate: 0.42, reach: 10 });
  }

  drop(o) {
    this.orbs.splice(this.orbs.indexOf(o), 1);
    o.ready = false;
    this.guns.foes = [...this.foes, ...this.orbs];
  }

  pop(o) {
    this.guns.flash(o.at, 3.4);
    this.guns.chip(o.at, 0.8, 10, [0.25, 1, 0.45]);
    this.clang(o.at, 1.9);
    this.drop(o);
  }

  // Farten regnes langs den faste kursen og ikke dit dere peker, så dere kommer unna når dere svinger.
  chases(ship, delta) {
    const { orbs, flight } = this;
    if (ship.state === 'kuppel' && (ship.throws -= delta) <= 0) {
      ship.throws = between(ORB.every) * rules().pause * (0.65 + 0.35 * (this.dome.health / this.dome.whole));
      if (orbs.length < ORB.most) this.throw(ship);
    }
    const along = flight.heading(0, 0);
    for (const o of [...orbs]) {
      o.age += delta;
      o.hurt = Math.max(0, o.hurt - 6 * delta);
      o.big = 4.4 * smooth(o.age, 0, 0.5);
      const to = v.subVectors(flight.at, o.at);
      const far = to.length();
      if (far > ORB.near) {
        // Mot dere, men bare litt om gangen. Tett på går den rett fram.
        const time = Math.max(0.3, far / ORB.fast);
        turnTo.copy(to).addScaledVector(along, -to.dot(along)).divideScalar(time).addScaledVector(flight.way, flight.speed).addScaledVector(along, -flight.speed * flight.way.dot(along)).sub(o.side);
        o.side.add(turnTo.clampLength(0, ORB.turns * delta));
      }
      o.pace.copy(along).multiplyScalar(flight.speed - ORB.fast * smooth(o.age, 0.1, 0.8)).add(o.side);
      o.at.addScaledVector(o.pace, delta);
      if (far < ORB.size + 1.4) { this.guns.flash(o.at, 3); this.drop(o); this.land(o.at); } else if (o.at.z > flight.at.z + 14) this.drop(o);
    }
  }

  // Dere er truffet.
  land(at) {
    const { crack, flight, game } = this;
    this.hits++;
    crack.mesh.visible = true;
    crack.at[crack.count++ % CRACKS].set((Math.random() - 0.5) * 1.15, 0.05 + 0.26 * Math.random(), 0.16 + 0.14 * Math.random());
    game.sound.from('eksplosjon', flight.field.localToWorld(at.clone()).setLength(3).toArray(), { level: 1.3, rate: 1.25, reach: 6 });
    this.onHit();
    if (this.hits === 1) game.say('Swing away from the red lines!', 3);
    if (this.dead <= 0 && --this.shield <= 0) this.blackout();
    this.onChange?.();
  }

  // Skjoldet er tomt: våpnene dør, og skipet får reparert seg mens dere må styre unna.
  blackout() {
    const { game, turrets, dome } = this;
    this.dead = DEAD;
    game.sound.once('feltav');
    game.say('Shields down! Dodge!', 2.4);
    for (const o of [...turrets.filter((t) => !t.dead), dome]) o.health += Math.round((o.whole - o.health) * HEALS);
  }

  // En komet tar det dere ikke klarer. Treffer dere selv, får dere mer tid.
  help(ship, delta) {
    ship.since += delta;
    ship.tried += delta;
    const patience = (ship.state === 'kuppel' ? LAST : HELPS[Math.min(1, ship.helped)]) + (ship.tried < 4 ? TRIES : 0);
    if (ship.since < patience) return;
    ship.helped++;
    if (ship.state === 'kuppel') {
      this.luck = true;
      this.game.say('A comet hit it!', 2.5);
      this.gut();
      return;
    }
    if (ship.helped === 1) this.game.say('A comet helped us!', 2.5);
    const o = this.turrets.filter((t) => !t.dead).sort((a, b) => Math.abs(GUNS[b.i]) - Math.abs(GUNS[a.i]))[0]; // de ytterste er vanskeligst
    this.guns.flash(o.at, 9);
    this.wreck(o);
  }

  update(delta, { sun }) {
    const { flight, crack, red, game } = this;
    this.sun.value.copy(sun);
    // Sprekkene blir borte når det er over, så rulleteksten kan leses.
    if (this.over && crack.mesh.visible) {
      for (const c of crack.at) c.z *= Math.exp(-1.6 * delta);
      crack.mesh.visible = crack.at.some((c) => c.z > 0.02);
    }
    this.time += delta;
    if (!this.model) { if (this.time > GIVES && !this.over) { this.over = true; this.onChange?.(); } return; } // skipet kom aldri fram
    if (!this.sent && (this.wait -= delta) <= 0) this.send();
    const { ship } = this;
    flight.slip = ship && (ship.state === 'kanoner' || ship.state === 'kuppel') && !this.over ? SLIP : 0;
    if (ship && !this.over) {
      const was = ship.age;
      ship.age += delta;
      if (was < 0.3 * COMES && ship.age >= 0.3 * COMES) this.passes(ship);
      if (ship.state === 'kommer' && ship.age > COMES) ship.state = 'kanoner';
      if (ship.state === 'kanoner') this.aim(ship, delta);
      this.chases(ship, delta);
      if (this.dead > 0 && (this.dead -= delta) <= 0) { this.shield = SHIELD; game.sound.once('ping'); this.onChange?.(); }
      if (ship.state === 'kanoner' || ship.state === 'kuppel') this.help(ship, delta);
      if (ship.state === 'ryker' && (ship.gutted += delta) > GUTS) { ship.state = 'brenner'; this.blast.begin(ship); }
      if (ship.state === 'brenner') this.burn(ship, delta);
      else { this.put(ship, delta); this.show(delta); }
    }
    this.bolts = this.bolts.filter((b) => {
      b.left -= delta;
      b.at.addScaledVector(b.way, b.pace * delta);
      const far = b.at.distanceTo(flight.at);
      if (far < Math.max(HITS, b.pace * delta * 0.6 + 1)) { this.land(b.at); return false; }
      if (far < 12 && !b.heard) { b.heard = true; this.game.sound.from('kast', flight.field.localToWorld(b.at.clone()).toArray(), { level: 1.4, rate: 1.4, reach: 5 }); }
      return b.left > 0;
    });
    let n = 0;
    for (const b of this.bolts) red.setMatrixAt(n++, place.compose(b.at, turn.setFromUnitVectors(UP, b.way), size.set(1, 1, 1).multiplyScalar(smooth(b.at.distanceTo(flight.at), 2, 26) * 0.9 + 0.1)));
    // Strekene. De følger dere til skuddet er låst, og da står de stille.
    for (const q of (ship && !this.over && ship.state === 'kanoner' ? ship.queue : []).filter((o) => o.t < AIMS).slice(0, LINES)) {
      const from = this.model.muzzle(q.o.i, new THREE.Vector3());
      const way = this.goal(q, new THREE.Vector3()).sub(from);
      const long = Math.max(4, way.length() - ENDS);
      way.normalize();
      const wide = (q.mark ? 0.55 : 0.2) * smooth(-q.t, -AIMS, -AIMS + 0.3);
      red.setMatrixAt(n++, place.compose(from.addScaledVector(way, long / 2), turn.setFromUnitVectors(UP, way), size.set(wide, wide, long / BOLT)));
    }
    red.count = n;
    red.visible = red.count > 0;
    red.instanceMatrix.needsUpdate = true;
  }

  // Det suser rett over hodet på dere, og det tar tid, for det er stort.
  passes(ship) {
    const { game } = this;
    game.sound.from('ufo', [game.head.x + 2 * ship.side, game.head.y + 2, game.head.z - 1], { level: 2.2, rate: 0.8, reach: 8 });
    game.sound.from('kast', [game.head.x + ship.side, game.head.y + 1.5, game.head.z], { level: 2.4, rate: 0.4, reach: 8 });
    game.shudder?.(0.8, 900);
  }

  dispose() {
    this.gone = true;
    for (const m of [this.red, this.crack.mesh]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); }
    this.blast?.dispose();
    this.model?.dispose();
  }
}
