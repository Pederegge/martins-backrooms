// Moderskipet som jager dere etter at dere er ute av tunnelen. Det kommer bakfra, rett over kalesjen, og legger seg foran dere. Det er bare ett, og det er enormt.
// Først må de seks kanonene bort. For hver av dem går skjoldene rundt kuppelen litt mer opp, og bak glasset sitter et av de store romvesenene.
// Når skjoldene er åpne, skyter dere på glasset til kommandosenteret ryker. Da brenner skipet og går i lufta, se romsmell.js. Hvordan det ser ut, står i moderskip.js.
// En kanon lyser rødt og vokser før hvert skudd, og svinger du unna, bommer det. Treffer det, smeller det i cockpiten og glasset sprekker, men det koster ikke liv.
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
const ARMOUR = 8;            // skudd en kanon tåler
const GLASS = 40;            // og kuppelen
const HELPS = [15, 8];       // går det så lenge uten at en kanon ryker, tar en komet den: første gang, og de neste
const LAST = 17;             // og så lenge for kuppelen
const TRIES = 9;             // treffer dere selv, venter den så mye lenger
const AIDS = 0.2;            // så langt fra siktet kan en kanon være og fortsatt bli truffet, i radianer
const [TURRET, DOME] = [4.4, 11]; // så store er de for skuddene, i meter
const [BACK, OVER, OUT] = [105, 25, 4]; // der det kommer fra: bak dere, over dere og til siden
const [FAR, NEAR, AWAY] = [71, 53, 92]; // så langt foran dere ligger det, så nær kommer det når skjoldene er åpne, og så langt unna driver det når det brenner
const [LOW, LOWER] = [-5, -14]; // så langt under kursen er midten av skipet da
const [LEANS, FLATTER] = [0.5, 0.3]; // så mye heller det mot dere, så dere ser dekket
const [WIDE, HIGH] = [10, 3]; // så langt fra kursen driver det, i meter
const AIMS = 0.9;            // så lenge vokser lyset før det smeller
const AGAIN = [1.4, 2.5];    // sekunder mellom skuddene
const LOCKS = 0.4;           // så lenge før skuddet har den bestemt seg for hvor det går, så du rekker å svinge unna
const FAST = 70;             // så fort kommer skuddet mot deg, i meter i sekundet
const HITS = 2.7;            // så nær deg må det være for å treffe
const BOLTS = 6;
const CRACKS = 5;            // så mange sprekker blir det i glasset
const GUTS = 1.3;            // sekunder fra kommandosenteret ryker til hele skipet brenner
const SMELL = 3;             // hvor stor den siste smellen er

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const between = ([a, b]) => a + (b - a) * Math.random();
const [v, place, turn, size, UP] = [new THREE.Vector3(), new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, -1)];

export const loadPursuers = loadMothership;

export class Pursuers {
  // onHit kalles når et skudd treffer dere, og onChange når noe på skipet er ødelagt og når det er over. onWave er når ringen av ild når dere. glass er { group, width, height }: ruta foran deg.
  constructor(game, flight, guns, glass, { onHit, onChange, onWave }) {
    Object.assign(this, { game, flight, guns, onHit, onChange, onWave, ships: [], bolts: [], sent: false, wait: FIRST, time: 0, downed: 0, hits: 0, luck: false, left: GUNS.length });
    this.sun = { value: new THREE.Vector3(0, 1, 0) };
    this.crack = { ...crackedGlass(glass.width, glass.height), count: 0 };
    glass.group.add(this.crack.mesh);
    this.red = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.42, 6, 3, 8).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a1c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), BOLTS);
    Object.assign(this.red, { frustumCulled: false, count: 0, visible: false, renderOrder: -2 });
    flight.field.add(this.red);
    game.sound.prepare?.('ufo', 'laser', 'sirene');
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
    const ship = this.ship = { model, side: Math.random() < 0.5 ? -1 : 1, at: new THREE.Vector3(), pace: new THREE.Vector3(), age: 0, state: 'kommer', phase: Math.random() * 6.28, wait: 1.2, near: 0, gone: 0, burns: 0, since: 0, tried: 99, helped: 0 };
    // Det dere kan skyte på. Kanonene sikter jagerskudd.js og missilene på av seg selv.
    this.turrets = GUNS.map((_, i) => {
      const whole = Math.max(2, Math.round(ARMOUR * tough));
      const o = { ship: true, i, at: new THREE.Vector3(), pace: ship.pace, size: TURRET, health: whole, whole, aim: 0, hurt: 0, dead: false, ready: false };
      o.hit = (at) => this.struck(o, at);
      return o;
    });
    const whole = Math.max(8, Math.round(GLASS * tough));
    this.dome = { ship: true, dome: true, at: new THREE.Vector3(), pace: ship.pace, size: DOME, health: whole, whole, ready: false, hit: (at) => this.shatter(at) };
    this.guns.foes = [...this.turrets, this.dome];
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
    if (ship.shooter === o) { ship.shooter = null; ship.mark = null; ship.wait = Math.max(ship.wait, AIMS + 0.6); }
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
    guns.flash(at ?? dome.at, 1.3);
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
    const marks = [...turrets, dome].filter((o) => o.ready).map((o) => ({ at: o.at, big: o.dome ? 11 : 5.2, lit: o === aimed ? 1 : 0 }));
    for (const o of turrets) o.hurt = Math.max(0, o.hurt - 6 * delta);
    const gone = GUNS.length - this.left;
    model.update(delta, { guns: turrets, marks, burn: ship.burns, open: ship.state === 'kuppel' || ship.state === 'ryker' ? 1 : 0.62 * smooth(gone, 0.5, GUNS.length), anger: ship.state === 'kuppel' ? 1 : 0.5 * smooth(gone, 2, 6) });
  }

  // En av kanonene velges ut, lyser opp og skyter. Jo færre det er igjen, jo oftere.
  aim(ship, delta) {
    ship.wait -= delta;
    if (ship.wait > AIMS) return;
    if (!ship.shooter) {
      const able = this.turrets.filter((o) => !o.dead);
      ship.shooter = able[Math.floor(Math.random() * able.length)] ?? null;
      if (!ship.shooter) return;
    }
    ship.shooter.aim = smooth(-ship.wait, -AIMS, 0);
    const { flight } = this;
    if (ship.wait <= LOCKS) ship.mark ??= { at: flight.at.clone(), way: flight.way.clone() };
    if (ship.wait > 0) return;
    this.shoot(ship);
    ship.shooter.aim = 0;
    ship.shooter = ship.mark = null;
    ship.wait = AIMS + between(AGAIN) * rules().pause * (this.left <= 3 ? 0.7 : 1);
  }

  shoot(ship) {
    const { flight, game } = this;
    const from = this.model.muzzle(ship.shooter.i);
    // Det går dit dere hadde vært hvis kursen var den samme som da den siktet. Holder du kursen, treffer det.
    const pace = FAST;
    const goal = ship.mark.at.clone().addScaledVector(ship.mark.way, flight.speed * (LOCKS + from.distanceTo(flight.at) / (pace + flight.speed)));
    if (this.bolts.length >= BOLTS) this.bolts.shift();
    this.bolts.push({ at: from, way: goal.sub(from).normalize(), pace, left: 2.4, near: Infinity });
    this.guns.flash(from, 3);
    game.sound.from('laser', flight.field.localToWorld(from.clone()).setLength(9).toArray(), { level: 1.5, rate: 0.7, reach: 10 });
  }

  // Dere er truffet.
  land(at) {
    const { crack, flight, game } = this;
    this.hits++;
    crack.mesh.visible = true;
    crack.at[crack.count++ % CRACKS].set((Math.random() - 0.5) * 1.15, 0.05 + 0.26 * Math.random(), 0.16 + 0.14 * Math.random());
    game.sound.from('eksplosjon', flight.field.localToWorld(at.clone()).setLength(3).toArray(), { level: 1.3, rate: 1.25, reach: 6 });
    this.onHit();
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
    const { flight, crack, red } = this;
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
    if (ship && !this.over) {
      const was = ship.age;
      ship.age += delta;
      if (was < 0.3 * COMES && ship.age >= 0.3 * COMES) this.passes(ship);
      if (ship.state === 'kommer' && ship.age > COMES) ship.state = 'kanoner';
      if (ship.state === 'kanoner') this.aim(ship, delta);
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
    this.bolts.forEach((b, i) => red.setMatrixAt(i, place.compose(b.at, turn.setFromUnitVectors(UP, b.way), size.setScalar(1))));
    red.count = this.bolts.length;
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
