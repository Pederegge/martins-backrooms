// Det som skjer i ruinbyen: titanen er stengt inne sammen med deg og leter. Du reparerer strømmen så porten kan åpnes,
// og på stranden trenger du bensin til båten.
import * as THREE from 'three';
import * as look from './flater.js';
import { START, BEACH, BLOCKS, CANS, JETTY, LONG, STATION, STONES, WALL, WIDE, base } from './ruinby.js';
import { Pile, Puffs, many, setMood } from './ruinlys.js';
import { GateAlarm } from './portalarm.js';
import { Titan } from './titan.js';
import { Taken } from '../monstre/grep.js';
import { Throwing } from './kast.js';
import { BoatFilm } from './baatfilm.js';
import { Pipe, beat } from './ror.js';
import { Guard, loadGuards, outside } from './vakter.js';
import { boatModel, canModel } from './baat.js';
import { Ride } from './storm.js';
import { boat, heightAt, wet, wild } from './sjo.js';
import { PARTS as NEEDED, TIMES, TITAN as COMES } from './lett.js';
import { Eye } from './snik.js';
import { NEAR, PARTS, Power } from './strom.js';
import { CityWays } from './byveier.js';
import { Front } from './uvaer.js';
import { LampRow } from './lykterad.js';
import { firstTime } from './forklart.js';
import { tell } from './fortell.js';
import { PrisonShip } from './fangeskip.js';
import { PrisonFilm } from './fengselsfilm.js';
import { FreeFilm, RunFilm } from './portfilm.js';
import { NoticeFilm, StompFilm, lookout } from './kjempefilm.js';

const [AFTER, PATIENT] = [3, 25]; // sekunder etter minnet før Mango forteller om kjempen, og så lenge venter den på at du skal finne skjerfet
const AWAKE = 4;      // så langt må du gå fra der du begynner før titanen leter etter deg
const SCENT = 9;      // sekunder etter det får den ferten av deg
const FAR = 320;
const KIKI = 40;      // sekunder i byen før romskipet med Kiki kommer over takene
const MIDDLE = { x: 16, y: 43, turn: 0 }; // hit kommer du tilbake når du har funnet en del. Det er rett ved transformatoren
const PIPES = [[35, 138], [26, 98], [33, 60]]; // der jernrøret kan ligge: ved start, midtveis og ved muren
export const MOORED = { x: 35.5, z: 4 };

const HERE = [[33, 48], [8, 60], [55, 56], [33, 66], [8, 96], [33, 122], [54, 128], [8, 126]]; // steder titanen kan komme fram
const flat = (x, z, at) => Math.hypot(x - at.x, z - at.z);
const pick = (list, n) => [...list].map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).slice(0, n).map(([, v]) => v);

const ELSEWHERE = 6; // så langt unna er et annet tak
const SHUT = 0.65;    // så langt inn i fallet er det helt mørkt, se playTrip i spill.js
const MEET = 3.5;     // sekunder titanen står og brøler første gang den ser deg
const SETTLE = 12;    // sekunder du får i fred etter at du går fra stedet der du begynte på nytt
const HEAD_START = { film: 3, again: [16, 40, 75] }; // sekunder på stranden før titanen begynner å lete etter deg: rett etter filmen, og når den har tatt deg der én, to og flere ganger
const INSIDE = { x: 32, z: 72 }; // så langt inne i byen er den til du har sett at båten er tom for bensin

export class City {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    this.game = game;
    this.bane = bane;
    this.far = game.camera.far;
    game.camera.far = FAR;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.aloft;
    bane.arrival = null;
    bane.tide = (x, z) => { if (z > 16 || (x > JETTY.x0 && x < JETTY.x1 && z < JETTY.z1)) return null; const y = heightAt(x, z, 2); return base.at(x, z) < y ? y : null; }; // så det spruter når du går uti
    bane.air = 'by';
    bane.gate(true);
    wild.value = 0.07;
    wet.value = 0;
    boat.value.set(0, 0, 0, 0);
    this.world = game.world;
    this.group = new THREE.Group();
    this.world.group.add(this.group);
    this.stage = 'by';      // by, strand, båt
    this.time = 0;
    this.can = null;        // null, 'ligger' eller 'med'
    this.gone = false;
    this.gotten = 0;       // så mange ganger du er tatt i byen etter at porten gikk opp
    this.falls = 0;        // så mange ganger titanen har tatt deg på stranden
    this.hello = '';
    this.film = true;      // først ser du at titanen er stengt inne sammen med deg
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.titan = new Titan(game, bane, this.group, {
      figure: this.world.titan, houses: BLOCKS, area: { x0: 5, x1: WIDE - 5, z0: WALL.z1 + 5, z1: LONG - 4 }, onStep: (...how) => this.step(...how), onSeen: (seen) => this.spotted(seen),
      roads: this.world.roads, onPeek: (what, bow) => this.peeking(what, bow),
    });
    this.eye = new Eye(game);
    this.map = new CityWays(bane, WIDE, LONG);
    const kept = quest.visit?.key === bane.key ? quest.visit.kept : null; // du er tilbake fra en bonusverden
    this.power = new Power(game, bane, this.group, this.world.mats, kept?.parts?.map((p) => p.place) ?? PARTS.slice(0, NEEDED).map((spots) => pick(spots, 1)[0]));
    const cell = ({ x, y }) => ({ x: 2 * x + 1, z: 2 * y + 1 });
    const [begin, middle, machine, gate] = [cell(START), cell(MIDDLE), { x: STATION.x - 0.5, z: STATION.z - 1.6 }, { x: 32, z: WALL.z1 + 1.5 }];
    const parts = this.power.parts.map((p) => p.place);
    this.row = new LampRow(this.group, this.map, this.world.mats.posts, [...parts.map((p, i) => [p, begin, ...(i ? [middle, parts[i - 1]] : [])]), [machine, middle, parts.at(-1)], [gate, middle, machine]]);
    this.front = new Front(this.group, game.sound);
    this.siren = new GateAlarm(this.group, game.sound);
    this.prowl();
    this.guards = [];
    loadGuards().then((file) => {
      if (this.gone) return;
      for (const p of this.power.parts) {
        const g = new Guard(file, game, bane, this.group, this.beside(p), { round: 1.8 });
        this.guards.push(g);
        if (p.state !== 'ligger') g.crush();
      }
      game.cold = true; // gjør dem klare i skjermkortet
      this.aims();
    }).catch(console.error);
    this.layStones();
    this.pipe = new Pipe(game, this.group, PIPES.map(([x, z]) => this.free(x, z)));
    if (game.sword?.owned) this.pipe.drop(); // du har noe bedre
    if (kept) this.recall(kept);
    this.mooring();
    this.mouse = (e) => { if (e.button === 0) game.mouseDown = e.type === 'mousedown'; };
    addEventListener('mousedown', this.mouse);
    addEventListener('mouseup', this.mouse);
    if (quest.stage === 'strand') this.fromBeach();
  }

  // Det som er gjort i byen, så det er gjort når du kommer tilbake fra en bonusverden.
  keep() {
    const { power, pipe, stage, met } = this;
    return { stage, met, pipe: pipe.owned, on: Boolean(this.open), parts: [...power.parts].sort((a, b) => power.sockets.findIndex((s) => s.kind === a.kind) - power.sockets.findIndex((s) => s.kind === b.kind)).map(({ place, state, side }) => ({ place, state, side })) };
  }

  recall(kept) {
    this.film = false;
    this.met = kept.met;
    if (kept.stage === 'by') this.power.recall(kept.parts, kept.on);
    if (kept.pipe && !this.pipe.owned) this.pipe.take();
    if (kept.on && kept.stage === 'by') { this.open = true; this.world.gate.goal = 1; this.furious(); }
  }

  // Du kom til stranden sist gang, og fortsetter der.
  fromBeach() {
    this.begins = this.bane.arrival = BEACH;
    this.stage = 'strand';
    this.film = false;
    this.hello = 'Get to the boat!';
    this.titan.hide();
    this.fresh = true;
    this.showCan();
  }

  // Filmen ved porten. dark er sant når den kommer rett etter en annen film, og det alt er mørkt.
  premiere(dark = false) {
    this.film = false;
    this.world.gate.group.visible = this.boat.root.visible = true;
    this.quest.finale = new PrisonFilm(this.game, this, { dark });
  }

  // Mango forteller om kjempen og porten. Ligger skjerfet til Bo foran deg, kommer minnet først, så det ikke står noe annet over det.
  explain(delta) {
    if (this.explains === undefined || this.quest.finale || this.game.trip) return;
    const waits = this.quest.traces?.traces.some((t) => t.memory);
    this.waited = (this.waited ?? 0) + delta;
    if (waits && this.waited < PATIENT) return;
    if (!waits && (this.explains -= delta) > 0) return;
    this.explains = undefined;
    if (firstTime('kjempen')) tell(this.game, 'kjempen'); else this.game.say('Open the gate!\nFind the light beam.', 5);
  }

  // Filmen er slutt, og du er tilbake der du var.
  filmed() {
    this.film = false;
    this.explains = AFTER; // se explain()
    this.prowl();
  }

  // Titanen er i byen fra starten av, et godt stykke fra deg. calm er tiden før den begynner å lete.
  prowl() {
    this.titan.trust = false;
    const { head } = this.game;
    const far = HERE.map(([x, z]) => [Math.abs(Math.hypot(x - head.x, z - head.z) - 55), x, z]).sort((a, b) => a[0] - b[0]);
    const [, x, z] = far[Math.floor(Math.random() * 3)];
    this.titan.fierce = this.titan.fierce ?? 0;
    this.titan.appear(x, z, Math.atan2(head.x - x, head.z - z));
    this.wait = COMES;
    this.from = null; // der du begynner. Den leter ikke før du har gått litt derfra
  }

  // Første gang i byen: når du har gått litt, får den ferten av deg. Du ser at den oppdager deg, og så er jakten i gang.
  scent(delta, head, blind) {
    if (this.met || (this.smells = (this.smells ?? SCENT) - delta) > 0 || blind || this.power.busy) return;
    this.wait = Math.max(this.wait, 0.5); // den venter på at du er ute i det fri
    const spot = this.bane.covered(head.x, head.z) || this.bane.perched(head.x, head.z) ? null : lookout(this.titan, head, this.game.forward);
    if (!spot) { this.smells = 0.5; if ((this.tries = (this.tries ?? 0) + 1) > 40) this.smells = Infinity; return; }
    this.quest.finale = new NoticeFilm(this.game, this, spot, () => {
      const { titan, game } = this;
      titan.appear(spot.x, spot.z, Math.atan2(game.head.x - spot.x, game.head.z - spot.z));
      this.wait = 0;
      titan.hunt(game.head);
      game.arrive(true);
    });
  }

  // Titanen har fått øye på deg, eller den har mistet deg.
  spotted(seen) {
    const { game } = this;
    if (seen) {
      game.shudder(0.8, 400);
      // Mango kan ikke både snakke og fly foran, så den sier det bare første gang. Da står titanen og brøler litt, så du rekker å se hva som skjer.
      if (!this.bane.covered(game.head.x, game.head.z) && !(this.met && this.map.hides)) game.say('Hide under a roof!\nFollow me!', 2);
      if (!this.met) { this.met = true; this.meet = MEET; game.shudder(1, 700); }
    } else if (this.titan.bow?.trail) game.say('It will look in here!\nSneak away!', 3);
    else { this.safe = 2.5; game.say('It lost you!\nYou are safe.', 3); }
  }

  // Øyet er rødt når den ser deg, og grønt straks du er under et tak. Når den har mistet deg, lukker det seg.
  watched(delta) {
    const { titan, game } = this;
    if (this.meet > 0) { this.meet -= delta; titan.wait = Math.max(titan.wait, this.meet); }
    const hunted = titan.state === 'jager';
    const found = titan.bow?.time >= 0 && titan.seen; // den har bøyd seg ned og sett deg under taket
    const roof = hunted && !found && this.bane.covered(game.head.x, game.head.z);
    if (!hunted) this.told = false;
    else if (roof && !this.told) { this.told = true; game.say('Good! Keep low.', 3); }
    this.safe = hunted ? 0 : Math.max(0, (this.safe ?? 0) - delta);
    this.flee(delta, found ? titan.bow.at : null, hunted && !this.bane.covered(game.head.x, game.head.z));
    this.eye.update(delta, titan.blinded ? 0.65 * titan.level + 0.1 : titan.level, found || (hunted && !roof && !titan.blinded), roof || this.safe > 0);
  }

  // Taket Mango flyr til når titanen jager deg. Den bytter bare når du har gått et annet sted.
  // caught er stedet der titanen har bøyd seg ned og sett deg. Da må det være et annet tak.
  flee(delta, caught, open) {
    const { head } = this.game;
    if (!(open || caught) || (caught && this.bane.covered(head.x, head.z) && flat(caught.x, caught.z, head) > ELSEWHERE)) { this.refuge = null; return; }
    this.sought = (this.refuge && caught === this.caught ? this.sought : 0) - delta;
    this.caught = caught;
    if (this.sought > 0) return;
    this.sought = 2;
    const at = this.map.hide(head, this.titan.at, caught, ELSEWHERE);
    if (at && !(this.refuge && Math.hypot(at.x - this.refuge.x, at.z - this.refuge.z) < 3)) this.refuge = new THREE.Vector3(at.x, at.y, at.z);
  }

  // Titanen har gått ned på huk for å se inn til deg. Du får tid til å løpe før hånden kommer.
  peeking(what, bow) {
    const { game, titan } = this;
    const at = [titan.at.x, 6, titan.at.z];
    if (what === 'ned') { game.sound?.from('titanloft', at, { level: 1.6, rate: 0.6, reach: 12 }); game.shudder(0.6, 500); }
    if (what === 'ser') { game.sound?.from('titanbrol', titan.figure.head.toArray(), { level: 0.9, rate: 0.6, reach: 6 }); game.shudder(0.8, 300); game.say('Run!', 1.2); }
    if (what === 'borte') { this.safe = 2.5; if (!game.trip) game.say('It lost you!\nYou are safe.', 3); }
    if (what === 'hånd') game.sound?.from('titanloft', at, { level: 1.4, rate: 0.9, reach: 8 });
    if (what === 'bom') { game.sound?.from('titansteg', [bow?.at.x ?? at[0], 1, bow?.at.z ?? at[2]], { level: 2, reach: 8 }); game.shudder(0.7, 200); }
    if (what !== 'tatt' || game.trip || game.scare) return;
    if (game.skills?.use?.('sjokk')) { game.say('Shock! Run!', 2.5); return; }
    this.throwing.drop();
    this.taken = new Taken(game, titan.figure, { feet: titan.feet, heading: titan.heading, side: 'R', much: bow.reach });
  }

  // Vakten står noen meter fra delen, på det samme dekket.
  beside(l) {
    const { bane } = this;
    for (let i = 0; i < 40; i++) {
      const [a, r] = [Math.random() * 6.28, 3.4 - i * 0.05];
      const [x, z] = [l.place.x + Math.sin(a) * r, l.place.z + Math.cos(a) * r];
      const y = bane.floorFor(x, z, l.y + 1.2);
      if (bane.clearAt(x, z) && Math.abs(y - l.y) < 0.6 && !bane.trunks.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 0.5)) return { x, y, z };
    }
    return { x: l.place.x, y: l.y, z: l.place.z + 1 };
  }

  // Nærmeste ledige sted på bakken.
  free(x, z) {
    const { bane } = this;
    for (let i = 0; i < 60; i++) {
      const [px, pz] = [x + Math.sin(i * 2.4) * i * 0.08, z + Math.cos(i * 2.4) * i * 0.08];
      const y = bane.floorFor(px, pz, base.at(px, pz) + 1.7);
      if (bane.clearAt(px, pz) && Math.abs(y - base.at(px, pz)) < 0.3 && !bane.trunks.some((t) => Math.hypot(t.x - px, t.z - pz) < t.r + 0.6)) return new THREE.Vector3(px, y, pz);
    }
    return new THREE.Vector3(x, base.at(x, z), z);
  }

  // Kalles for hvert bilde med hendene som tegnes, så grepet følger hånden din.
  armed(delta, hands, camera) {
    const { game, pipe } = this;
    if (this.stage === 'båt') return;
    if (pipe.find(hands)) {
      game.sound.once('metall');
      game.shudder(0.7, 110);
      game.say(game.inVR ? 'Swing it hard!' : game.clickShoots ? 'Press E to swing' : 'Click to swing', 4);
    }
    this.throwing.busy = pipe.owned && game.inVR ? 'R' : null;
    pipe.carry(delta, hands.R ?? null, game.inVR && !hands.R ? null : camera, Math.sqrt(game.big ?? 1));
    // På skjermen slår du når du klikker, om du ikke holder en stein eller står ved en.
    if (pipe.owned && !game.inVR && this.throwing.clicked && !this.throwing.holding && (this.guards.some((g) => g.up && flat(g.x, g.z, game.head) < 3) || !this.throwing.reachable)) {
      this.throwing.clicked = false;
      pipe.slash();
    }
    const weapon = pipe.owned ? pipe : game.sword;
    pipe.sings();
    if (weapon?.owned && beat(game, weapon, this.guards)) this.aims();
  }

  // Når noe annet tar over bildet, er røret borte.
  sheathe() { this.pipe.root.visible = this.eye.mesh.visible = false; this.power.sheathe(); }

  aims() { this.throwing.targets = this.guards.filter((g) => g.up); }

  layStones() {
    const { game, bane } = this;
    const shape = () => { const p = new Pile(); p.add(new THREE.DodecahedronGeometry(0.1, 0), new THREE.Matrix4().makeScale(1.15, 0.85, 1), [1, 0.97, 0.92]); return p.geometry(); };
    const spots = STONES.map(([x, z]) => new THREE.Vector3(x, base.at(x, z) + 0.09, z));
    // Ved hver del ligger det tre steiner et stykke unna, på veien dit.
    for (const l of this.power.parts) for (let i = 0; i < 3; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const [a, r] = [Math.random() * 6.28, 6 + Math.random() * 4];
        const [x, z] = [l.place.x + Math.sin(a) * r, l.place.z + Math.cos(a) * r];
        const y = bane.floorFor(x, z, l.y + 1.2);
        if (!bane.clearAt(x, z) || Math.abs(y - l.y) > 1.2) continue;
        spots.push(new THREE.Vector3(x, y + 0.09, z));
        break;
      }
    }
    const { mats } = this.world;
    this.throwing = new Throwing(game, this.group, {
      make: () => new THREE.Mesh(shape(), mats.concrete), spots, floor: (x, z, eyes) => bane.floorFor(x, z, eyes),
      onLand: (at) => this.world.puffs.puff(at.x, at.y, at.z, 0.5, 0.7, 0, 0.4, 0),
    });
    // Tre steiner i hver haug, og et svakt skinn så du finner dem.
    const heap = shape();
    this.heaps = many(heap, spots.flatMap((s, i) => [0, 1, 2].map((k) => ({ at: [s.x + 0.13 * Math.cos(k * 2.1 + i), s.y, s.z + 0.13 * Math.sin(k * 2.1 + i)], size: 0.8 + 0.4 * ((i * 7 + k * 3) % 5) / 5, turn: new THREE.Quaternion().setFromEuler(new THREE.Euler(i + k, k * 2, i)), tone: 1.5 }))), mats.chips);
    this.group.add(this.heaps, look.billboards(spots.map((s) => ({ place: [s.x, s.y + 0.1, s.z, 0], size: [0.9, 0.9], tint: [0.5, 0.42, 0.3, 0] })), look.halo()));
  }

  // Båten ved brygga, og jerrykannen et sted på stranden.
  mooring() {
    this.boat = boatModel(this.world.mats, this.world.props);
    this.boat.root.position.set(MOORED.x, 0, MOORED.z);
    this.group.add(this.boat.root);
    this.hull = [-1.7, -1, -0.3, 0.4, 1.1, 1.75].map((t) => ({ x: MOORED.x, z: MOORED.z + t, r: 1.05, top: 1.1 })).concat({ x: MOORED.x, z: MOORED.z + 2.6, r: 0.5, top: 1.5 }); // du svømmer ikke gjennom den
    this.bane.trunks.push(...this.hull);
    const [x, z] = CANS[Math.floor(Math.random() * CANS.length)];
    this.canAt = new THREE.Vector3(x, base.at(x, z), z);
    this.canMesh = canModel();
    this.canMesh.position.copy(this.canAt);
    this.canMesh.rotation.set(0.2, 1, 0.12);
    this.canGlow = look.billboards([{ place: [x, this.canAt.y + 0.3, z, 0], size: [2.6, 2.6], tint: [2, 0.6, 0.2, 0] }], look.halo());
    // Et nødbluss står og brenner ved kannen. Den røde røyken går høyt opp over skurene, så du ser den med en gang du er ute av porten.
    this.flare = new THREE.Group();
    const spark = look.billboards([[0.35, 0.7, [3, 0.7, 0.3]], [0.5, 3.4, [0.9, 0.12, 0.05]]].map(([up, size, tint]) => ({ place: [x + 0.55, this.canAt.y + up, z + 0.2, 0], size: [size, size], tint: [...tint, 0] })), look.halo());
    spark.renderOrder = 3;
    this.smoke = new Puffs(look.shared.uNoise, 60, [1, 0.05, 0.03]);
    this.flare.add(spark, this.smoke.mesh);
    this.group.add(this.flare);
    this.boatGlow = look.billboards([{ place: [MOORED.x, 0.9, MOORED.z, 0], size: [3.4, 3.4], tint: [0.4, 1.6, 0.8, 0] }], look.halo());
    this.canGlow.renderOrder = this.boatGlow.renderOrder = 3; // etter sjøen
    this.group.add(this.canMesh, this.canGlow, this.boatGlow);
    this.can = 'ligger';
    this.showCan();
  }

  showCan() {
    this.canGlow.visible = this.flare.visible = this.can === 'ligger' && this.stage === 'strand' && Boolean(this.empty);
    this.boatGlow.visible = this.can === 'med';
    if (this.can === 'ligger') { this.canMesh.position.copy(this.canAt); this.canMesh.rotation.set(0.2, 1, 0.12); }
  }

  // Det som sies når tiden er ute. På stranden er det ingen som jager deg.
  get overtime() { return this.stage === 'strand' ? 'Hurry!' : null; }

  // Det porten sier når den er stengt.
  get shut() { return 'It needs power.'; }

  // Hvor mye av byen er unnagjort, fra 0 til 1? Klokka retter seg etter det.
  get done() { return this.stage === 'by' ? 0.5 * Math.min(1, this.power.found / NEEDED) + (this.open ? 0.2 : 0) : 0.8; }

  // Veien Mango flyr langs, når kartet er ferdig.
  get ways() { return this.map.ready ? this.map : null; }

  // Det ene du skal til nå.
  get wanted() {
    const { power } = this;
    const lever = ({ x, z }) => new THREE.Vector3(x, base.at(x, z) + 1, z);
    if (this.stage === 'strand') return [this.can === 'med' || !this.empty ? new THREE.Vector3(JETTY.x1 - 0.7, JETTY.h + 0.75, MOORED.z) : this.canAt] /* ytterst på brygga, for båten ligger utenfor kanten */;
    if (this.stage !== 'by') return [];
    if (this.open) return [new THREE.Vector3(32, base.at(32, WALL.z0) + 1, WALL.z0 - 2)];
    if (power.next) return [power.next.mesh.position];
    return [lever(STATION)];
  }

  get lines() {
    if (this.quest.radio?.saying) return ['Your watch', 'Kssh'];
    if (this.stage === 'by') {
      const { power } = this;
      if (this.open) return ['The gate', 'is open'];
      if (power.stage === 'bryter') return ['Big lever', 'All down'];
      return power.next ? ['Find the', 'light beam'] : power.placed ? ['Machine', `${power.placed} of ${NEEDED}`] : ['Fix the', 'machine'];
    }
    if (this.stage === 'båt') return ['Cross', 'the sea'];
    return this.can === 'med' || !this.empty ? ['Get to', 'the boat'] : ['Find the', 'fuel can'];
  }


  get mood() {
    const { titan } = this;
    const alarm = this.open && this.stage === 'by'; // alarmen går, og musikken jager
    return { tension: alarm ? 1 : Math.max(0.25, titan.near * 0.7, titan.level), hunted: titan.state === 'jager' || (alarm && this.siren.time > 2) };
  }

  // En fot traff bakken.
  step(at, heavy, hit, hand) {
    const { game, world } = this;
    const far = flat(at.x, at.z, game.head);
    game.sound?.from(heavy ? 'titantramp' : 'titansteg', [at.x, at.y + 0.5, at.z], { level: heavy ? 2.6 : 2, rate: 0.92 + 0.14 * Math.random(), reach: heavy ? 9 : 14 });
    game.shudder(Math.min(1, (heavy ? 9 : 5) / Math.max(4, far)), heavy ? 260 : 110);
    world.puffs.ring(at.x, at.y, at.z, heavy ? 5 : 3, heavy ? { many: 12, size: 4.2, seconds: 2.8, up: 1.4 } : { many: 6, size: 3, seconds: 2 });
    // Er du under et dekk når det smeller over deg, drysser det.
    if (heavy && far < 6 && this.bane.covered(game.head.x, game.head.z)) for (let i = 0; i < 5; i++) world.puffs.puff(game.head.x + (Math.random() - 0.5) * 4, game.head.y + 1.3, game.head.z + (Math.random() - 0.5) * 4, 1.1, 1.8, 0, -0.9, 0);
    if (heavy) for (const g of this.guards) if (g.up && flat(at.x, at.z, g) < 1.7 && Math.abs(g.y - at.y) < 1) { g.crush(); this.aims(); }
    if (hit && !(this.meet > 0)) this.die('The giant stepped on you!', hand ? () => this.grabbed(hand) : () => this.stomped(at));
  }

  // Trampet på. Du ser det utenfra, og så begynner du på nytt. Har du sett hele før, vises bare slutten.
  stomped(at) {
    const { game } = this;
    this.quest.finale = new StompFilm(game, this, new THREE.Vector3(at.x, at.y, at.z), { short: this.squashed }, () => {
      this.squashed = true;
      this.titan.hide();
      game.startTrip('hull', this.bane.start(), 'The giant stepped on you!');
      game.trip.time = SHUT;
    });
  }

  // Hånden som slo i taket, tar deg med seg opp.
  grabbed(side) {
    const { titan, game } = this;
    this.taken = new Taken(game, titan.figure, { feet: titan.feet, heading: titan.heading, side, much: 0.8, peek: 0 });
  }

  // how er det du ser når den tar deg. Uten det blir det bare mørkt.
  die(why, how = null) {
    const { game, bane } = this;
    if (game.trip || game.scare) return;
    if (game.skills?.use?.('sjokk')) { game.say('Shock! Run!', 2.5); for (const g of this.guards) if (flat(g.x, g.z, game.head) < 3) g.hit({ x: g.x - game.head.x, z: g.z - game.head.z }); this.aims(); return; }
    if (this.open && this.stage === 'by') this.gotten++;
    this.throwing.drop();
    game.shudder(1, 500);
    game.flat('sjokk', 0.9);
    if (how) how(); else game.startTrip('hull', bane.start(), why);
  }

  // Livet er borte, og du begynner på nytt et stykke tilbake.
  reset() {
    this.titan.hide();
    this.fresh = this.stage !== 'båt'; // titanen settes ut igjen når du er på plass
    this.throwing?.drop();
    // En vakt som jager, må også hjem når delen er tatt, ellers står den over deg og dreper deg igjen og igjen.
    this.guards.forEach((g, i) => { if (g.up || this.power.parts[i]?.state === 'ligger') g.reset(); });
    this.aims();
    this.home = null; // der du begynner på nytt, se rest
    this.showCan(); // har du funnet kannen, har du den fortsatt
  }

  // Så lenge du blir stående der du begynte på nytt, lar titanen deg være. Du får også SETTLE sekunder etter at du går derfra.
  rest(head) {
    if (this.stage === 'båt' || this.home === false) return;
    this.home ??= { x: head.x, z: head.z };
    if (Math.hypot(head.x - this.home.x, head.z - this.home.z) > 3) this.home = false;
    else this.wait = Math.max(this.wait, SETTLE);
  }

  // Du brukte menyen for å komme løs. Titanen settes ut igjen et stykke unna.
  calm() {
    this.titan.hide();
    this.fresh = this.stage !== 'båt';
  }

  // Smått som er for langt unna til å synes, tegnes ikke. Lysstrålene over delene ses alltid.
  thin(head) {
    const near = (x, z, far = 38) => Math.hypot(x - head.x, z - head.z) < far;
    const beach = this.open || head.z < WALL.z1;
    this.boat.root.visible = head.z < 58 && beach; // bak muren til porten går opp
    if (this.can === 'ligger') this.canMesh.visible = beach;
    this.world.gate.group.visible = head.z < 95;
    for (const g of this.guards) g.figure.root.visible = near(g.x, g.z, 30);
    this.power.main.group.visible = near(STATION.x, STATION.z);
    for (const p of this.power.parts) {
      const close = near(p.at.x, p.at.z, 30);
      for (const m of p.home.children) if (m !== p.beam) m.visible = close;
      if (p.state === 'ligger') p.mesh.visible = p.glow.visible = close;
    }
  }

  update(delta) {
    const { game, titan, world } = this;
    const { head } = game;
    this.time += delta;
    this.map.grow();
    this.row.update(delta, this.stage !== 'by' || this.film ? -1 : this.open ? this.power.parts.length + 1 : this.power.next ? this.power.parts.indexOf(this.power.next) : this.power.parts.length);
    world.fires.listen(game.sound, head);
    world.birds(delta, game, !titan.figure.root.visible ? null : { at: titan.at, reach: 8 });
    this.thin(head);
    if (this.film && this.time > 0.8) { this.premiere(); return; }
    if (this.fresh) { this.fresh = false; if (this.stage === 'by') { this.prowl(); this.titan.rage = Boolean(this.open) && this.gotten < 2; } else if (this.empty) this.follow(HEAD_START.again[Math.min(this.falls++, 2)]); else this.lurk(); }
    this.explain(delta);
    if (this.time > 1 && !this.quest.finale) this.quest.traces?.settle({ x: head.x, z: head.z, forward: game.forward }); // skjerfet til Bo ligger foran deg også uten film
    this.rest(head);
    if (this.taken) {
      if (this.taken.update(delta)) { this.taken.close(); this.taken = null; game.startTrip('hull', this.bane.start(), 'The giant got you!'); }
      else titan.shine(delta);
      return;
    }
    const { late } = this.quest; // tiden er ute, og alt leter etter deg
    const blind = Boolean(game.skills?.active('usynlig'));
    if (this.stage === 'by') {
      this.from ??= head.clone();
      if (this.from !== true && Math.hypot(head.x - this.from.x, head.z - this.from.z) > AWAKE) this.from = true;
      if (late) this.wait = 0;
      else if (this.from === true) { this.wait -= delta; this.scent(delta, head, blind); }
      titan.fierce = late || this.open ? 1 : 0.3 + 0.6 * (this.power.found / NEEDED);
      titan.update(delta, { blind, calm: this.wait > 0 });
      this.watched(delta);
    } else {
      this.wait -= delta;
      titan.update(delta, { blind, calm: this.wait > 0 || !this.empty });
      this.watched(delta);
    }
    // Vaktene.
    for (const g of this.guards) {
      g.hungry = late;
      if (g.update(delta, head, { blind }) !== 'tatt') continue;
      this.die('A guard got you!');
      return;
    }
    if (!this.kiki && this.stage === 'by' && this.time > KIKI && titan.state !== 'jager') this.kiki = new PrisonShip(game, this.group, world.mats.iron);
    this.kiki?.update(delta);
    if (this.kiki && !this.kiki.over) this.kiki.group.visible = true;
    if (this.throwing.targets.some((g) => !g.up)) this.aims();
    this.throwing.update(delta);
    if (this.stage === 'by') this.city(delta, world, head);
    else this.beach(delta, head);
    // Uværet du skal ut i, brygger opp over sjøen. Det ligger der når porten går opp, og har kommet nærmere når du har bensinen.
    this.front.update(delta, { much: this.open && !this.dived ? 1 : 0, near: this.can === 'med' ? 1 : this.stage === 'by' ? 0 : 0.35, at: head });
    if (this.stage === 'strand' && head.z < 22 && this.front.much > 0.9 && !this.warned && !game.note.visible) { this.warned = true; game.say('A storm is coming!', 3); }
    this.boat.idle();
    if (this.can === 'med') this.carry();
  }

  city(delta, world, head) {
    const { game, power } = this;
    const hands = game.inVR ? game.hands() : {};
    const event = power.update(delta, hands);
    const { x, z } = power.main.place;
    const here = Math.hypot(head.x - x + 2, head.z - z) < 5;
    if ((game.inVR ? here : Math.hypot(head.x - x, head.z - z) < NEAR) && power.parts.some((p) => p.state === 'med') && !this.helped) { this.helped = true; game.say(game.inVR ? 'Put the part in!' : 'Put the part in!\nHold E', 5); }
    if (event?.what === 'funnet') {
      game.sound.once('metall');
      game.shudder(0.7, 110);
      this.bane.arrival = MIDDLE;
      game.say(power.next ? 'One more!\nFind the next beam.' : 'Take them to\nthe big machine!', 4);
      if (!power.next) this.quest.help?.show(); // den neste delen får du lete etter selv først
    } else if (event?.what === 'satt inn') {
      world.gate.show(power.placed);
    } else if (event?.what === 'klikk') {
      game.sound.from('spak', event.part.mesh.position.toArray(), { level: 0.9, reach: 4 });
      game.shudder(1, 160);
      this.sparks(event.part.mesh.position);
      if (power.stage === 'bryter' || power.parts.every((p) => p.slide === 1)) game.say(game.inVR ? 'Open the gate!\nPull the big lever\nall the way down.' : 'Open the gate!\nHold E by the lever', 4);
    } else if (event?.what === 'strøm') {
      game.sound.from('loft', power.main.grip.toArray(), { level: 1.3, reach: 6 });
      game.shudder(1, 500);
      world.gate.show(3);
      this.sparks(power.main.grip);
      this.hum ??= game.sound.hold('summing', [x - 2.6, 1, z], { reach: 3 });
      this.hum.set({ level: 0.6 });
      // Strømmen åpner porten med en gang, og vekker titanen.
      this.open = true;
      world.gate.goal = 1;
      game.sound.shine('stor', 16);
      this.titan.call(2.6);
      this.furious();
      game.say('The gate opens!\nGet to the boat!', 5);
    }
    if (this.open) { this.siren.update(delta, head); this.opening(delta); }
    if (this.open && head.z < WALL.z0 - 1) {
      this.stage = 'strand';
      this.bane.arrival = BEACH;
      this.quest.save('strand');
      this.siren.stop();
      this.titan.hide();
      this.showCan();
      if (game.trip || this.quest.finale) this.outside();
      else {
        this.kiki?.dispose(); // nå flyr de med henne ut i stormen, se portfilm.js
        this.quest.finale = new RunFilm(game, this, () => { game.arrive(true); this.outside(); });
      }
    }
  }

  // Porten går opp, og kjempen hører det. Alarmen går, og den kommer dit du er. Har den tatt deg to ganger etter det, er den roligere.
  furious() {
    const { titan, game } = this;
    this.siren.start();
    titan.rage = this.gotten < 2;
    if (!titan.rage || game.trip) return;
    titan.leaving = this.wait = 0;
    titan.last = game.head.clone();
    titan.warm = 25;
  }

  // Du er ute av porten. Titanen er fortsatt langt inne i byen, så du rekker fram til båten.
  outside() {
    this.game.say('Get to the boat!', 3.5);
    this.lurk();
  }

  // Den leter videre inne i byen. Du hører den, og ser den gjennom porten.
  lurk() {
    const { titan, world } = this;
    titan.roads = world.roads;
    titan.area = { x0: 5, x1: WIDE - 5, z0: WALL.z1 + 24, z1: LONG - 40 };
    titan.trust = true;
    titan.rage = false;
    titan.appear(INSIDE.x, INSIDE.z, 0);
  }

  // Båten er tom for bensin. Da bryter titanen ut, og nå er den etter deg.
  drained() {
    const { game } = this;
    this.empty = true;
    this.showCan();
    const go = () => {
      this.follow(HEAD_START.film, 32);
      game.say('Find the fuel can!\nRed smoke!', 4.5);
    };
    if (game.trip || this.quest.finale) { go(); return; }
    this.quest.finale = new FreeFilm(game, this, () => { game.arrive(true); go(); });
  }

  // Titanen på stranden. Den går mellom porten og vannet, og leter med lyset. Begynner du på nytt her, er den på motsatt side av kannen.
  follow(wait, x = this.canAt.x < 32 ? 50 : 14) {
    const { titan, world } = this;
    titan.roads = world.shore;
    titan.area = { x0: 6, x1: WIDE - 6, z0: 4, z1: WALL.z0 - 2 };
    titan.rage = this.falls < 2; // har den tatt deg to ganger, er den roligere
    titan.fierce = this.falls > 1 ? 0.2 : 0.7;
    titan.trust = true; // skurene er trygge
    titan.appear(x, WALL.z0 - 4, Math.PI);
    this.wait = wait;
  }

  // Porten går tungt opp: låsene slipper, dørene rykker løs, og så ruller de jevnt til siden med støv under.
  opening(delta) {
    const { game, world: { gate, puffs } } = this;
    if (gate.open >= 1) return;
    this.bane.gate(true, gate.gap - 0.25);
    const far = Math.hypot(game.head.x - 32, game.head.z - WALL.z1);
    if (!this.freed && gate.time > 0.9) {
      this.freed = true;
      game.sound.from('porttung', [32, 5, WALL.z1], { level: 3, reach: 24 });
      game.shudder(Math.min(1, 12 / far), 260);
      for (let i = 0; i < 8; i++) puffs.puff(28.5 + i, 0.4 + 8 * Math.random(), WALL.z1 - 0.6, 1.8, 2.2, 0, -0.6, 0.8);
    }
    if (!gate.speed) return;
    this.rolled = (this.rolled ?? 0) - delta;
    if (this.rolled > 0) return;
    this.rolled = 0.16;
    game.shudder(Math.min(0.35, 4 / far), 120);
    const s = Math.random() < 0.5 ? -1 : 1;
    puffs.puff(32 + s * (gate.gap + 0.3), 0.3, WALL.z1 - 0.7, 1.3, 1.8, s * 0.6, 0.3, 0.7);
  }

  sparks(at) { for (let i = 0; i < 4; i++) this.world.puffs.puff(at.x, at.y, at.z, 0.5, 0.8, (Math.random() - 0.5) * 2, 0.8, -1); }

  // Ett slag i muren ved porten. Dørene rister, og det drysser.
  slam(x, much = 1) {
    const { game, world } = this;
    const far = Math.max(6, Math.hypot(game.head.x - x, game.head.z - WALL.z0));
    game.sound?.from('titantramp', [x, 12, WALL.z0 + 4], { level: 2.4 * much, rate: 0.7 + 0.12 * Math.random(), reach: 12 });
    game.sound?.from('porttung', [32, 5, WALL.z0], { level: 1.2 * much, rate: 1.2, reach: 12 });
    game.shudder(Math.min(0.6, (6 * much) / far), 200);
    world.gate.rattle = much;
    for (let i = 0; i < 7; i++) {
      const out = i % 2 ? 1 : -1; // på begge sider av muren
      world.puffs.puff(x + (Math.random() - 0.5) * 9, 3 + 16 * Math.random(), out > 0 ? WALL.z1 + 0.8 : WALL.z0 - 0.8, 3.2, 2.6, 0, -1.6, 1.2 * out);
    }
  }

  // Uti sjøen: bølgene skvulper rundt deg når du går. Lenger ute svømmer du, og ytterst bærer en strøm deg rolig inn igjen.
  bathe(delta, head) {
    const { game, bane } = this;
    const before = this.waded ?? { x: head.x, z: head.z, far: 0 };
    const far = before.far + Math.hypot(head.x - before.x, head.z - before.z);
    this.waded = { x: head.x, z: head.z, far };
    const tide = bane.tide(head.x, head.z);
    if (tide === null || game.low > tide - 0.05) return;
    if (far > 0.75) { this.waded.far = 0; game.water.splash(game, head.x + 0.3 * game.forward.x, tide, head.z + 0.3 * game.forward.z, 0.16); }
    this.deep = Math.max(0, (this.deep ?? 0) - delta);
    if (head.z > 4.4 || !game.swims) return;
    game.body.position.z += 1.9 * delta * THREE.MathUtils.smoothstep(4.4 - head.z, 0, 1.8);
    if (head.z < 3.4 && !this.deep) { this.deep = 25; game.say('Too far!\nTake the boat.', 3); }
  }

  // Røyken fra blusset ved kannen, så lenge den ligger der.
  signal(delta) {
    if (!this.flare.visible) return;
    this.fume = (this.fume ?? 0) - delta;
    if (this.fume > 0) return;
    this.fume = 0.1;
    const { x, y, z } = this.canAt;
    this.smoke.puff(x + 0.55 + (Math.random() - 0.5) * 0.3, y + 0.5, z + 0.2, 2.1, 5.8, 1 + Math.random(), 4 + 15 * Math.random(), 0.6 * (Math.random() - 0.5));
  }

  beach(delta, head) {
    const { game } = this;
    this.signal(delta);
    this.bathe(delta, head);
    // Under vann er sjøen grønn og tett, og ikke som lufta over.
    if (game.under !== this.dived) { this.dived = game.under; setMood(this.dived ? 'dykk' : 'by'); }
    if (this.can === 'ligger') {
      const hands = Object.values(game.hands());
      const near = Math.hypot(this.canAt.x - head.x, this.canAt.z - head.z) < 1.4 && Math.abs(this.canAt.y - head.y) < 2; // også når du står oppå kisten ved siden av
      if (!near && !hands.some((h) => h.position.distanceTo(this.canAt) < 0.6)) {
        this.dry = Math.max(0, (this.dry ?? 0) - delta);
        const aboard = Math.hypot(head.x - MOORED.x, (head.z - MOORED.z) * 0.6) < 3.4;
        if (aboard && !this.empty) this.drained();
        else if (aboard && !this.dry) { this.dry = 20; game.say('The tank is empty!\nFind the fuel can.', 4); }
        return;
      }
      this.can = 'med';
      this.showCan();
      game.sound.once('metall');
      game.shudder(0.6, 90);
      game.say('Fuel! Now the boat!', 4);
      if (!this.empty) { this.empty = true; this.follow(HEAD_START.film, 32); } // du fant kannen først
    } else if (Math.hypot(head.x - MOORED.x, (head.z - MOORED.z) * 0.6) < 2.6) this.board();
  }

  // Kannen henger i hånden din.
  carry() {
    const { game, canMesh } = this;
    const hands = game.hands();
    const h = (this.pipe.owned ? hands.L : null) ?? hands.R ?? hands.L; // røret er i høyre hånd
    if (h) {
      canMesh.position.copy(h.position).add(new THREE.Vector3(0, -0.42, 0));
      canMesh.rotation.set(0, Math.atan2(h.direction.x, h.direction.z), 0);
    } else {
      canMesh.position.set(0.36, -0.62, -0.62).applyMatrix4(game.camera.matrixWorld);
      canMesh.rotation.set(0, Math.atan2(game.forward.x, game.forward.z), 0);
    }
  }

  board() {
    const { game, quest } = this;
    if (game.trip) return;
    this.stage = 'båt';
    this.bane.trunks = this.bane.trunks.filter((t) => !this.hull.includes(t));
    if (this.dived) { this.dived = false; setMood('by'); }
    this.titan.hide();
    this.throwing.drop();
    this.sheathe();
    this.canMesh.visible = this.canGlow.visible = this.flare.visible = this.boatGlow.visible = false;
    game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    // Byen er unnagjort, og turen over havet får sin egen klokke.
    if (quest.tempo.key === quest.bane.key) quest.tempo.finish();
    quest.left = Math.max(quest.left, quest.tempo.begin('storm', TIMES.storm)); // klokka skal aldri hoppe nedover
    quest.wasOpen = true;
    quest.finale = new BoatFilm(game, this, () => { quest.finale = new Ride(game, this); });
  }

  leave() {
    const { game } = this;
    this.quest.stage = undefined;
    this.taken?.close(); // ellers sitter du fast på neste bane også
    this.taken = null;
    this.gone = true;
    removeEventListener('mousedown', this.mouse);
    removeEventListener('mouseup', this.mouse);
    game.mouseDown = false;
    this.throwing.dispose();
    this.titan.dispose();
    this.kiki?.dispose();
    this.eye.dispose();
    this.front.dispose();
    this.siren.stop();
    this.hum?.stop();
    for (const g of this.guards) g.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}
