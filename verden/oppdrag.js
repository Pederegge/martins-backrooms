// Oppdraget: finn de fire bitene, sett sammen nøkkelen i basen, kom deg gjennom banene, redd vennene dine, og flykt fra arenaen i romjageren.
import { Studio } from './studio.js';
import { BoCopies } from './bokopier.js';
import { FoundFilm, hasFound } from './funnfilm.js';
import { Recall } from './minne.js';
import { Between, hasFilm } from './mellomfilm.js';
import { Tally } from './regnskap.js';
import * as THREE from 'three';
import { inFront } from './forrest.js';
import { CELL, HEIGHT, LOBBY, cellIndex } from './bane.js';
import { panes } from './ute.js';
import * as look from './flater.js';
import { Finale } from './flukt.js';
import { BoardFilm } from './tilskipet.js';
import { loadJungle } from './jungel.js';
import { loadSpace } from './kosmos.js';
import { loadWindowAttack } from '../monstre/vindu.js';
import { Intro } from './intro.js';
import { release } from './senere.js';
import { Clues, note } from './spor.js';
import { noted } from './funn.js';
import { EASE, EASIEST, HURRY, LEAST, LIVES, LUCK, PRANKS, ORDER, TIME, TIMES } from './lett.js';
import { begins, livesOf, rules } from './nivaa.js';
import { hello, lost } from './ett-liv.js';
import { earn, isOpen, played, sealed } from './laaser.js';
import { cables } from './jaktbygg.js';
import { chains, lands, wires } from './jaktvei.js';
import { Flight } from './jakten.js';
import { cartridge, goldenNut } from './laasting.js';
import { PLACES, beginStory, isNew, saveTrip, wasHome } from './lagret.js';
import { Tempo } from './tempo.js';
import { LeftBehind } from './etterlatt.js';
import { Claps } from './klapp.js';
import { FarCalls } from './aperop.js';
import { Chase } from './jaktkiki.js';
import { NightBeasts } from './nattdyr.js';
import { Help } from './hjelp.js';
import { FirstCard } from './forstekort.js';
import { firstTime } from './forklart.js';
import { Wonders } from './undring.js';
import { LampSmash } from './lampeknus.js';
import { Lobby, TOP } from './lobby.js';
import { Dusk } from './skumring.js';
import { StartWay } from './startvei.js';
import { Unease } from './uhygge.js';
import { loadCockpit } from './cockpit.js';
import { fighterModel } from './jager.js';
import { Dive, nacre } from './hav.js';
import { Hidden } from './gjemt.js';
import { newSpots } from './steder.js';
import { Fight } from './kamp.js';
import { Friends } from './venner.js';
import { ShipGuards } from './skipsvakter.js';
import { SmallTalk } from './smaaprat.js';
import { RadioCall } from './radiokontakt.js';
import { Watchers } from './tilskuere.js';
import { foundIn, hasNugget, nuggetMesh } from './nuggets.js';
import { pause, resume, takeNugget } from './hemmelig.js';
import { FINDS, findMesh, findOf, inSight } from './utforsk.js';
import { Plaques, emptied } from './kiste.js';
import { SecretTrail } from './bonusspor.js';
import { CHAINS, HIDDEN, NUGGETS, isBonus, isSecret } from './skjult.js';
import { Slings, indoors } from './slenge.js';
import { FloorLasers, LASERS } from './gulvlaser.js';
import { isMode } from './moduser.js';
import { Gates } from './portalhall.js';
import { placed } from './navn.js';
import { bonus, findHere, foe, onTheWay, owns, place, roundDue, tallied, visited } from './oppgaver.js';
import { settle } from './samlet.js';
import { Outfit } from './antrekk.js';
import { swordPartMesh } from '../monstre/sverd.js';
import { blasterMesh, sewn } from '../monstre/blaster.js';
import { kiteMesh } from '../monstre/ridderskjold.js';
import { bowMesh } from '../monstre/bue.js';
import { memoryCard } from '../monstre/armband.js';
import { SKILLS } from '../monstre/evner.js';
import { BAD, DIM, ON, blank, cells, ghost, heart, piece, plasma, write } from './teknikk.js';
import { COLOURS, keyCard } from './porter.js';
import { clock, wrap } from './smaatt.js';

const PIECES = 4;
const MOST_LIVES = 7;    // så mange kan du ha hvis du er heldig
const BOWS = ['martins-kart', 'bum', 'romskip']; // og på disse kan det ligge en bue
const BOW = 0.12;    // så ofte på hver plass der det ikke ligger et liv, og høyst én på hvert kart
const SPOTTED = 4.5;     // så nær en bonusportal må du være før Mango forteller hva den er
const TOUCH = 0.95;      // så nær hodet må en ting være for at du tar den
const GRAB = 0.4;        // og så nær en hånd
const [WINDS, HOLDS, ALONE] = [1.25, 0.9, 14]; // så langt vris nøkkelen, i radianer, så mange sekunder tar det på skjerm, og så lenge venter den før den vrir seg selv
const UPRIGHT = 0.98;    // så høyt over bordet står nøkkelen, i meter
const TABLE = 2.3;       // så nær bordet må du være for å sette på bitene
const FLIGHT = 0.24;     // sekunder tingen du tar, bruker på å fly inn i hånden
const SHOWS = 1.1;       // så lenge henger en perle foran deg før den flyr inn i hånden
const SLOT = 0.4;        // og så lenge bruker en nøkkelbit på å gli på plass
const CLIMBS = 14;       // så nær jageren må du være før vennene klatrer opp på den, i meter
const MANY_FALLS = 2;    // tatt så mange ganger på den første banen, og bare ett av monstrene leter etter deg
const NEWCOMER = 40;     // sekunder monstrene venter på en som aldri har spilt, hvis ingenting er funnet
const [BREATHER, SHAKEN] = [12, 28]; // og så lenge venter de etter hver nøkkeldel, og når du er tatt
const FAR = 58;          // meter fra porten til romjageren i romskipet
const GREEN = '#46ff8c';
const CALMLY = 2.5;      // sekunder fra porten åpner til klokka spinner ned
const SPIN = 1.1;        // og så lenge spinner den
const GOLDEN = { x: 56, z: 97 }; // gullkokosnøtten i ruinbyen ligger ytterst på den brukne motorveien
const KNOCK = 4.5;       // så nær en stengt port får du vite hva den venter på

// Det som sies når tiden er ute. Fra da av vet alt som jager på kartet hvor du er, til du mister et liv eller kommer deg videre.
const TOO_LATE = {
  havet: 'It is coming!', storm: 'It is angry!', arena: 'More of them!',
};

// En perle i et åpent skjell.
function pearlShell() {
  const g = new THREE.Group();
  const shell = nacre(true);
  for (const s of [-1, 1]) {
    const half = new THREE.SphereGeometry(0.26, 44, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    const { position } = half.attributes;
    for (let i = 0; i < position.count; i++) {
      const ribs = 1 + 0.07 * Math.cos(Math.atan2(position.getZ(i), position.getX(i)) * 11);
      position.setXYZ(i, position.getX(i) * ribs, position.getY(i) * 0.45, position.getZ(i) * ribs);
    }
    half.computeVertexNormals();
    const m = new THREE.Mesh(half, shell);
    m.rotation.x = s > 0 ? Math.PI : -0.85;
    m.position.set(0, s > 0 ? 0 : 0.08, s > 0 ? 0 : -0.16);
    g.add(m);
  }
  const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.1, 28, 18), nacre());
  pearl.position.y = 0.03;
  g.add(pearl);
  return g;
}

// En fjerdedel av nøkkelen på skjermen, midt på høyden y. De fire rutene ved siden av hverandre blir en hel nøkkel.
function keyPart(pen, i, x, y, colour) {
  pen.strokeStyle = pen.fillStyle = colour;
  pen.lineWidth = 9;
  if (i) pen.fillRect(x, y - 5, i === 3 ? 62 : 78, 10);
  if (i === 3) for (const at of [28, 50]) pen.fillRect(x + at, y, 12, 20);
  if (i) return;
  pen.beginPath();
  pen.arc(x + 36, y, 15, 0, Math.PI * 2);
  pen.stroke();
  pen.fillRect(x + 52, y - 5, 26, 10);
}

const REMEMBERS = 'kopiene'; // på veien hit husker dere kvelden da UFO-en tok dere, se door i minne.js
const pearlsIn = (bane) => bane.things.some((t) => t.type === 'perle');

function heartShape(size) {
  const s = new THREE.Shape();
  s.moveTo(0, -1);
  s.bezierCurveTo(-0.5, -0.55, -1, -0.15, -1, 0.35);
  s.bezierCurveTo(-1, 0.95, -0.25, 1, 0, 0.45);
  s.bezierCurveTo(0.25, 1, 1, 0.95, 1, 0.35);
  s.bezierCurveTo(1, -0.15, 0.5, -0.55, 0, -1);
  return new THREE.ExtrudeGeometry(s, { depth: 0.45, bevelEnabled: true, bevelThickness: 0.16, bevelSize: 0.12, bevelSegments: 2, curveSegments: 8 }).translate(0, 0, -0.22).scale(size, size, size);
}

export class Quest {
  constructor(game, again = false) { // uten introen når again er sant
    this.game = game;
    this.outfit = game.outfit ??= new Outfit(game); // det du har på deg fra butikken
    game.onFell ??= foe;
    this.watched = new Set(); // filmene du har sett, se mellomfilm.js
    this.carried = new Set();
    this.placed = new Set();
    this.key = false;     // nøkkelen er satt sammen
    this.core = false;    // strømkjernen til romjageren
    this.midway = null;   // så langt var du i arenaen da du gikk ut av spillet
    this.lives = livesOf(LIVES);
    this.single = false;  // modusen Ett liv, se ett-liv.js
    this.run = 0;         // sekunder du har spilt i den
    this.dead = false;    // det ene livet er brukt opp
    this.eased = new Map(); // hvor mye lettere hver bane er blitt fordi livene tok slutt der
    this.tempo = new Tempo();
    this.left = TIME;
    this.started = false;
    this.fresh = !again;  // spillet har nettopp begynt, og introen skal vises
    this.claps = new Claps(game); // når du klapper i hendene, se klapp.js
    this.pointed = new Set(); // bonusportalene Mango har fortalt om
    this.places = new Map(); // hvor tingene ligger på hvert kart
    this.makePanel();
  }

  // Kalles når kartet lukkes.
  leave() {
    // Går du inn i en hemmelig verden, står alt her stille til du er tilbake.
    const { to } = this.game.travelling?.target ?? {};
    if (isSecret(to)) pause(this);
    else if (this.parked?.map === this.bane?.key && to === 'martins-kart') { // en tur i lobbyen fra pausemenyen. Det du har funnet, ligger ikke der igjen når du kommer tilbake
      pause(this);
      this.parked.visit = this.visit;
      this.visit = null;
    }
    else if (this.wasOpen) this.tempo.finish();
    if (!(this.table && this.started)) this.tempo.key = null;
    this.chapter?.leave();
    this.chapter = null;
    this.seized?.dispose();
    this.calls = this.seized = null;
    if (this.fight) this.fight.dispose(); else this.friends?.dispose();
    this.friends = null;
    this.dusk?.dispose();
    this.patrol?.dispose();
    this.studio?.dispose();
    this.clones?.dispose();
    this.flight?.dispose();
    this.radio?.dispose();
    this.beasts?.dispose();
    this.lasers?.dispose();
    this.dusk = this.flight = this.studio = this.clones = this.patrol = this.beasts = this.lasers = null;
    this.unease?.dispose();
    this.unease = null;
    this.way?.dispose();
    this.way = null;
    this.lobby?.dispose();
    this.lobby = null;
    this.gates?.dispose();
    this.gates = null;
    this.smash?.dispose();
    this.smash = null;
  }

  // Kalles hver gang et kart åpnes.
  enter(bane) {
    if (!(this.single && this.run) && !(bane.level > 1)) begins(); // i Ett liv og nedover i Endless halls er det den samme runden
    settle(); // poengene fra forrige bane er dine
    this.wasDay = this.knocked = false;
    this.slack = 0; // så mye mer viser klokka enn det som er igjen, mens den spinner ned
    this.arrived = null;
    this.ticking = false; // klokka går akkurat nå
    const { game } = this;
    this.bane = bane;
    if (this.parked?.map === bane.key) {
      this.visit = this.parked.visit ?? null;
      this.midway ??= this.parked.midway;
      this.parked = null;
    } else if (bane.key === 'martins-kart' && this.parked) {
      const gate = bane.things.find((t) => t.type === 'portal' && t.locked);
      if (gate) gate.to = this.parked.map; // porten går dit du slapp
      this.reminds = 2;
    }
    this.time = 0;
    this.hurried = undefined;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.items = [];
    this.houses = [];
    this.slots = null; // bordet fra forrige bane er borte
    this.field = this.table = this.pod = this.fight = this.lobby = this.dive = this.trail = null;
    this.nearExit = 0; // hvor nær romjageren du er, fra 0 til 0,5. Monstrene blir sintere av det
    this.humming = null;
    const at = (t, h = 0) => {
      const x = (t.x + 0.5) * CELL;
      const z = (t.y + 0.5) * CELL;
      return new THREE.Vector3(x, bane.groundAt(x, z) + h - (bane.waterAt(t.x, t.y) === 4 ? bane.deepAt(x, z) : 0), z);
    };
    if (bane.key === 'martins-kart' && this.fresh && !game.journey?.target?.film) { beginStory(); this.keeps = null; } // historien begynner helt forfra
    // På kartene i spillet ligger tingene på nye steder hver gang. De flytter seg ikke om du bare er en tur i en hemmelig verden, eller mens du leter etter nøkkelen.
    const kept = this.visit?.key === bane.key || (bane.key === 'martins-kart' && this.started && !this.key);
    if (bane.key && !(kept && this.places.has(bane.key))) this.places.set(bane.key, [...newSpots(bane)].map(([t, at]) => [bane.things.indexOf(t), at]));
    for (const [i, at] of this.places.get(bane.key) ?? []) Object.assign(bane.things[i], at);
    // I labyrinten kommer det første kortet når du har funnet to deler, se forstekort.js. De hemmelige kortene ligger der de lå.
    const first = bane.key === 'martins-kart' && !this.single;
    const moved = new Set((this.places.get(bane.key) ?? []).map(([i]) => bane.things[i]));
    let n = 0;
    let pearls = 0;
    this.needs = bane.things.filter((t) => t.type === 'celle').length; // cellene romjageren mangler
    let cells = 0;
    if (pearlsIn(bane)) this.dive = new Dive(this);
    if (bane.key === 'havet' && this.core) bane.things.find((t) => t.type === 'portal').to = 'ruinbyen'; // en eldre tur der husene er unnagjort
    for (const t of bane.things) {
      if (t.type === 'bit' && n < PIECES) this.addItem('bit', at(t, 0.55), n++).thing = t;
      if (t.type === 'evne' && !(first && moved.has(t))) this.addItem('evne', at(t, 0.55), t.skill).thing = t;
      if (t.type === 'liv') {
        // Der det ikke ligger et liv, kan det av og til ligge en bue i stedet.
        if (!this.single && (!bane.key || Math.random() < LUCK(bane.key))) this.addItem('liv', at(t, 0.55)).thing = t;
        else if (BOWS.includes(bane.key) && !this.items.some((i) => i.kind === 'bue') && Math.random() < BOW) this.addItem('bue', at(t, 0.75));
      }
      if (t.type === 'perle') this.addItem('perle', at(t, 0.7), pearls++);
      if (t.type === 'celle') this.addItem('celle', at(t, 0.55), cells++).thing = t;
      if (t.type === 'sverddel') this.addItem('sverddel', at(t, 0.6));
      if (t.type === 'sverd' && game.wave && !bane.chapter) {
        this.fight = new Fight(this, at(t, 0.6).add(new THREE.Vector3(0, 0, 3.4)), this.midway?.wave, this.midway ?? {});
        this.midway = null;
      }
      if (t.type === 'base') this.makeTable(at(t));
      if (t.type === 'pod') {
        this.makePod(at(t));
        this.crew(at(t));
      }
      if (t.type === 'hus' && !bane.friendly && bane.floorAt(t.x, t.y) && !bane.outdoorsAt(t.x, t.y)) this.houses.push(t);
    }
    this.count = n;
    this.boxes = new Hidden(this);
    for (const [i, [x, z, up]] of (HIDDEN[bane.key] ?? []).entries()) {
      const wet = bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) === 4 ? bane.deepAt(x, z) : 0;
      this.addItem('nugget', new THREE.Vector3(x, (bane.topAt?.(x, z) ?? bane.groundAt(x, z)) - wet + up, z), `${bane.key}-${i}`);
    }
    const find = findOf(bane.key);
    if (find && !owns(find.id)) {
      const [x, z, up, floor = bane.topAt?.(x, z) ?? bane.groundAt(x, z)] = FINDS[bane.key];
      const wet = bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) === 4 ? bane.deepAt(x, z) : 0;
      this.addItem('funn', new THREE.Vector3(x, floor - wet + up, z), find.id);
    }
    if (bane.key === 'ruinbyen' && !noted('skatt-gullnott')) this.addItem('gullnott', new THREE.Vector3(GOLDEN.x, bane.topAt(GOLDEN.x, GOLDEN.z) + 0.75, GOLDEN.z));
    if (bane.key === 'romskip') game.slings = new Slings(game, this.group, [...wires(), ...chains], { ...cables(), lands: lands() });
    else if (CHAINS[bane.key]) game.slings = new Slings(game, this.group, CHAINS[bane.key], indoors(['romskip', 'kopiene'].includes(bane.key) ? [0.5, 0.54, 0.58] : undefined));
    this.lasers = LASERS[bane.key] ? new FloorLasers(this, LASERS[bane.key]) : null; // på gulvet, der du må slenge deg over
    this.lightPod();
    // Huset med portalen er aldri et prankhus.
    this.houses = this.houses.filter((h) => !bane.things.some((t) => t.type === 'portal' && inHouse(h, t.x, t.y)));
    this.shuffle();
    if (this.table && this.left > 0) this.raiseField();
    this.traces = (bane.key === 'martins-kart' ? this.table : ['havet', 'bum', 'ruinbyen'].includes(bane.key)) ? new LeftBehind(this, bane) : null; // også når du har vært hjemme, for da blir Kiki tatt på nytt
    this.traces?.addTo(this.group);
    this.calls = ['martins-kart', 'bum', 'oya'].includes(bane.key) && !wasHome() ? new FarCalls(this) : null;
    this.dusk = this.lobby && isNew() ? new Dusk(this) : null; // første gang er lobbyen mørk
    this.unease = this.lobby && this.table ? new Unease(this) : null;
    this.way = this.lobby && this.table && !this.key && !this.carried.size && !this.placed.size ? new StartWay(this) : null;
    this.smash = this.table && bane.key === 'martins-kart' ? new LampSmash(this) : null; // kokosnøtter og lamper
    this.patrol = bane.key === 'romskip' ? new ShipGuards(this) : null; // vaktene som er etter dere
    this.studio = bane.key === 'romskip' ? new Studio(this) : null; // kontrollrommet dere løper gjennom
    this.clones = this.studio && new BoCopies(this); // og kopiene av Bo som står foran romjageren
    if (this.clones) this.studio.ready = Promise.all([this.studio.ready, this.clones.ready]);
    this.beasts = bane.key === 'bum' ? new NightBeasts(this) : null; // ulver når det er mørkt
    this.flight = bane.key === 'romskip' ? new Flight(this) : null; // jakten fra der dere våkner til romjageren
    this.group.add(this.panel);
    if (this.visit?.key === bane.key) this.stage ??= this.visit.stage; // så langt var du før bonusverdenen
    // Kapittelet er det som skjer på kartene som er laget i kode: hva du skal gjøre, og hva som er etter deg.
    this.chapter = bane.chapter?.(this) ?? null;
    // Kommer du hit med nøkkelen alt laget, er labyrinten bak deg. Da er det ingen klokke, og ingen vakt som løper av sted med Kiki.
    if (this.table) this.maze = !this.key || (this.visit?.key === bane.key && this.maze !== false);
    this.timed = this.table ? this.maze : bane.key in TIMES;
    this.small = new SmallTalk(this); // hver bane har sine egne replikker
    this.watchers = new Watchers(this);
    this.radio = bane.key === 'ruinbyen' ? new RadioCall(this) : null; // Pip får kontakt med deg
    this.help = new Help(this); // når tiden er ute
    this.plaques = new Plaques(this); // over portalene til bonusverdenene
    this.trail = new SecretTrail(this);
    if (first) this.card = new FirstCard(this);
    this.wonders = first ? new Wonders(this) : null;
    this.wasOpen = this.unlocked;
    // Kommer du tilbake til lobbyen etter at porten er åpnet, er det ingen ny runde.
    if (this.timed && !(this.table && this.started)) this.left = this.tempo.begin(bane.key, TIMES[bane.key] ?? TIME);
    const back = resume(this);
    this.refresh();
    const { film, wakes, bed, finds } = game.journey?.target ?? {};
    this.opening = bane.key === 'martins-kart' && (film ?? (this.fresh && 'lek')); // hvor i introen du begynner
    this.fresh = false;
    const met = back && !this.unmet; // kommer du rett fra jungelen i starten, vet du ikke hva du skal her
    if (bane.key === 'martins-kart') this.unmet = false;
    this.finds = Boolean(finds);
    if (this.opening) {
      // Introen venter på bildene til jungelen, men aldri mer enn ti sekunder.
      this.ready = false;
      Promise.race([Promise.all([loadJungle(game.renderer), film && loadSpace(game.renderer)]), new Promise((done) => { setTimeout(done, 10000); })]).then(() => { this.ready = true; });
      // Det er mørkt til brillene vet hvor du er, og så begynner introen.
      game.veil.visible = true;
      game.veil.material.opacity = 1;
    } else if (finds && !hasFound()) {
      this.between = true;
    } else if (!met && !wakes && !bed) {
      this.between = !this.single && !this.begun && hasFilm(bane.key) && !(this.fight && !this.fight.offering) && !this.watched.has(bane.key); // først en kort film om hvor du er
      if (!this.between) this.greet();
    }
  }

  // Begynner spillet i jungelen her?
  starts(target) { return this.fresh && !target?.film; }

  // Alle livene er brukt opp. Det du ikke har tatt, ligger på nye steder når banen begynner på nytt.
  scatter() {
    const { bane } = this;
    const spots = newSpots(bane);
    if (!bane.key || !spots.size) return;
    this.places.set(bane.key, [...spots].map(([t, at]) => [bane.things.indexOf(t), at]));
    this.boxes.dispose();
    for (const item of this.items) {
      const at = spots.get(item.thing);
      if (!at) continue;
      Object.assign(item.thing, at);
      const [x, z] = [(at.x + 0.5) * CELL, (at.y + 0.5) * CELL];
      this.move(item, x, bane.groundAt(x, z) + 0.55 - (bane.waterAt(at.x, at.y) === 4 ? bane.deepAt(x, z) : 0), z);
    }
    this.boxes = new Hidden(this);
  }

  // Flytter en ting og lyset rundt den.
  move(item, x, y, z) {
    item.home.set(x, y, z);
    item.mesh.position.copy(item.home);
    const { place } = item.halo.geometry.attributes;
    item.halo.position.set(x - place.getX(0), 0, z - place.getZ(0));
  }

  // Det du hadde med deg da du kom til banen. Er alle livene brukt opp, begynner banen på nytt med akkurat dette.
  remember() {
    const { game } = this;
    this.arrived = {
      carried: new Set(this.carried), placed: new Set(this.placed), key: this.key, core: this.core, left: this.left, started: this.started,
      opened: new Set(game.opened), skills: game.skills ? [...game.skills.owned.keys()] : [], waiting: [...(game.bracelet?.waiting ?? [])],
      sword: game.sword && { owned: game.sword.owned, power: game.sword.power, blaster: Boolean(game.blaster?.owned), shield: game.kite?.level ?? 0 },
    };
    this.save();
  }

  // Hit kommer du med «Continue» på forsiden. stage er hvor langt du er på en bane som har flere deler.
  save(stage = this.stage) {
    const { bane: { key }, game, lives, core } = this;
    if (!key || key === 'martins-kart' || isMode(key) || isSecret(key)) return;
    const { sword } = game;
    place(key, key === ORDER[1]);
    saveTrip({
      map: key, lives, core, stage, fight: this.fight?.kept ?? null, skills: game.skills ? [...game.skills.owned.keys()] : [], waiting: [...(game.bracelet?.waiting ?? [])], time: this.run, keeps: [...this.keeps ?? []],
      sword: sword && { owned: sword.owned, power: sword.power, blaster: Boolean(game.blaster?.owned), shield: game.kite?.level ?? 0 },
    }, this.single);
  }

  // Du begynner et stykke tilbake, og da skal du ha litt tid.
  extend() { this.left = Math.max(LEAST(this.bane.key), this.left); }

  // Du mistet et liv. Det du har funnet, er fortsatt ditt.
  // Du har byttet vanskelighetsgrad, og får liv mer eller mindre. Er det for få til å ta fra, huskes resten, så ingen får flere liv av å bytte fram og tilbake.
  graded(more) {
    if (this.single) return;
    const lives = this.lives + (this.short ?? 0) + more;
    this.lives = Math.max(1, lives);
    this.short = Math.min(0, lives - 1);
    if (this.aside) this.aside.lives = Math.max(1, this.aside.lives + more);
  }

  retry() {
    const { game } = this;
    this.quiet = this.time + 12; // du har ikke gått bort til en port, du ble satt her
    const fallen = this.table && !this.left;
    this.extend();
    Object.assign(this, { nearExit: 0, wasDay: false });
    if (fallen) this.raiseField();
    this.dive?.breathe();
    this.chapter?.reset();
    if (this.fight) {
      const left = game.foesLeft;
      game.clearFoes?.();
      this.fight.retry(left);
    }
    game.world.morning();
  }

  reset() {
    const { game, arrived: a } = this;
    if (!a) return;
    this.carried = new Set(a.carried);
    this.placed = new Set(a.placed);
    Object.assign(this, { key: a.key, core: a.core, left: a.left, started: a.started, nearExit: 0, wasDay: false });
    game.relock(a.opened);
    game.keepSkills?.(a.skills, a.waiting);
    const waves = this.fight?.beaten ?? 0; // i arenaen er bølgene du har slått, slått, og da er sverdet ditt også
    if (a.sword && !this.fight?.wave) game.resetSword?.(a.sword);
    // Ekstra liv kommer ikke tilbake, ellers kunne man hente det samme om og om igjen.
    for (const item of this.items) if (!['liv', 'nugget', 'funn'].includes(item.kind)) this.show(item);
    for (const item of this.items) if (item.kind === 'bit' && (this.key || this.carried.has(item.id) || this.placed.has(item.id))) this.hide(item);
    this.fillSlots();
    this.lightPod();
    this.hideCore();
    this.scatter();
    this.boxes.reset();
    this.dive?.reset();
    this.chapter?.reset();
    if (this.table && this.left > 0) this.raiseField();
    if (this.fight) {
      for (const item of this.items.filter((i) => ['sverddel', 'blaster', 'skjold'].includes(i.kind))) this.group.remove(item.mesh, item.halo);
      this.items = this.items.filter((i) => !['sverddel', 'blaster', 'skjold'].includes(i.kind));
      if (!this.single) this.fight.retry(game.foesLeft); // tok alle livene slutt, går bølgen videre der du var
      game.clearFoes?.();
      if (game.targets) game.targets.length = 0;
      this.fight.dispose();
      const { falls, left, boss, spot, chains: cut } = this.fight;
      this.fight = new Fight(this, spot, waves, this.single ? {} : { falls, left, boss, cut });
    }
    game.world.morning();
  }

  // Du har slått på gongen etter slutten. Før en ny runde ser du litt av det som fortsatt er gjemt, én gang.
  discover(done) {
    if (!this.finds || hasFound()) return false;
    this.finds = false;
    this.finale?.dispose(); // introen har skogen sin framme
    this.finale = new FoundFilm(this.game, done);
    return true;
  }

  // Er en bane i historien nettopp ferdig, telles det du gjorde der, opp før du ser det nye stedet. Da kalles done når det er gjort.
  reckon(done) {
    if (!this.arrived) this.remember();
    const sum = this.finale ? null : tallied() ?? this.modeSum();
    if (sum) this.finale = new Tally(this.game, sum, done);
    return Boolean(sum);
  }

  // Det du tjente i modusen du går ut av, også når du går midt i. Begynner du på nytt der med venner, kan de ikke vente, og da kommer det lille kortet i stedet.
  modeSum() {
    const { bane, game } = this;
    return isMode(bane.key) && !game.together.room.alone ? null : visited(bane.key);
  }

  // Filmen når du kommer hit, og så får du vite hva du skal.
  // dark er sant når du kommer rett fra en annen bane, og det ikke har blitt lyst ennå.
  tell(dark = false) {
    const { game, bane: { key } } = this;
    this.between = false;
    if (key === REMEMBERS && !this.watched.has(key) && !game.leftDoor) {
      game.leftDoor = true;
      this.finale = new Recall(game, 'door', () => this.tell(true), { dark });
      return;
    }
    if (this.discover(() => { game.arrive(true); this.greet(); })) return;
    this.watched.add(key);
    this.finale = new Between(game, key, () => {
      if (this.chapter?.film && this.chapter.premiere) { this.chapter.premiere(true); return; } // den neste filmen begynner i det samme mørket
      const { travelled } = game;
      game.travelled = false; // ellers falt du ned i havet en gang til
      game.arrive(true);
      game.travelled = travelled;
      this.greet();
    }, { dark });
  }

  // Mango sier hva de hvite portalene er når du kommer bort til en av dem, én gang per portal.
  pointOut(delta) {
    const { game, bane } = this;
    this.peeks = (this.peeks ?? 0) - delta;
    if (this.peeks > 0 || game.trip || this.seized) return;
    this.peeks = 0.4;
    const t = bane.things.find((o) => o.type === 'portal' && isBonus(o.to) && !this.pointed.has(o.to) && Math.hypot((o.x + 0.5) * CELL - game.head.x, (o.y + 0.5) * CELL - game.head.z) < SPOTTED);
    if (!t || Math.abs(game.head.y - (bane.topAt ?? bane.groundAt).call(bane, (t.x + 0.5) * CELL, (t.y + 0.5) * CELL)) > 2.4) return;
    this.pointed.add(t.to);
    game.say(emptied(t.to) ? 'We have the treasure\nfrom in there!' : foundIn(t.to) ? `Go back in! We need\n${NUGGETS[t.to] - foundIn(t.to)} more for the chest.` : 'A secret world! Open the\ntreasure chest in there.', 5);
  }

  // Har du alt gjort noe her? Da er oppgaven du fikk først, feil å gjenta.
  get begun() { return this.unlocked || this.done > 0 || this.carried.size > 0 || Boolean(this.fight && this.game.sword?.owned); }

  greet() {
    if (this.begun && !this.chapter && !this.fight) return;
    const goal = this.chapter?.hello ?? {
      'martins-kart': !this.way ? 'Find the 4 key pieces.' : wasHome() && !this.way.cage && !this.way.home && !this.way.begins ? 'The story starts here!\nOut that door.' : '',
      romskip: 'Follow Mango!',
      arena: this.fight?.wave ? 'Get ready!' : this.fight?.headsman ? '' : 'Pull out the sword.', // bøddelen snakker for seg
      havet: 'Find 5 pearls to\nopen the gate!',
      bum: 'Look inside the houses.\nOne hides the core.',
    }[this.bane.key] ?? '';
    this.game.say(this.single && !this.greeted ? hello(goal) : goal, 6);
    this.greeted = true;
  }

  addItem(kind, position, id) {
    const colour = { evne: '#58b8ff', sverddel: '#7fd8ff', blaster: '#38b8ff', liv: '#ff2438', perle: '#e6f2ff', celle: '#ffa436', nokkel: COLOURS[id] }[kind] ?? GREEN;
    const material = look.prop(colour, { glow: 0.55 });
    const mesh = new THREE.Group();
    const old = kind === 'nugget' && hasNugget(id); // den fant du en annen gang
    if (kind === 'kassett') mesh.add(cartridge());
    else if (kind === 'gullnott') mesh.add(goldenNut());
    else if (kind === 'funn') mesh.add(findMesh(findOf(this.bane.key)));
    else if (kind === 'nugget') {
      mesh.add(nuggetMesh(old));
    } else if (kind === 'bit') {
      const part = piece('teknikk', `bit-${id}`, { colour: GREEN, glow: 1.1, lit: 0, light: [0.5, 0.56, 0.52] });
      part.position.y = [-0.16, -0.16, 0.05, 0.22][id]; // alle er tegnet rundt midten av den ferdige nøkkelen
      mesh.add(part);
      mesh.scale.setScalar(1.5);
    } else if (kind === 'evne') {
      mesh.add(memoryCard(SKILLS[id] ? id : 'fart'));
      mesh.scale.setScalar(3);
    } else if (kind === 'sverddel' || kind === 'blaster') {
      const part = kind === 'blaster' ? blasterMesh({ still: true }).root : swordPartMesh(this.game.swordPower ?? 0);
      mesh.add(part.root ?? part);
    } else if (kind === 'skjold') {
      mesh.add(kiteMesh((this.game.kite?.level ?? 0) + 1));
    } else if (kind === 'bue') {
      const bow = sewn(bowMesh().root);
      bow.rotation.z = 0.5;
      mesh.add(bow);
    } else if (kind === 'celle') {
      mesh.add(piece('teknikk', 'kjerne', { colour: '#ffa436', glow: 1.2, lit: 0, light: [0.5, 0.52, 0.54] }), plasma('#ffa436', 0.088, 0.25));
      mesh.scale.setScalar(1.25);
    } else if (kind === 'perle') {
      mesh.add(pearlShell());
      mesh.scale.setScalar(2.2); // stor nok til at du ser den før du tar den
    } else if (kind === 'nokkel') {
      mesh.add(keyCard(colour)); // nøkkelkortet på øya
      mesh.scale.setScalar(1.7);
    } else if (kind === 'liv') {
      mesh.add(piece('teknikk', 'ampulle', { light: [0.5, 0.52, 0.52] }), new THREE.Mesh(heartShape(0.024), material));
      mesh.scale.setScalar(2);
    } else {
      mesh.add(piece('teknikk', 'kjerne', { colour: GREEN, glow: 1.2, lit: 0, light: [0.5, 0.54, 0.52] }), plasma(GREEN, 0.088, 0.25));
      mesh.scale.setScalar(1.25);
    }
    mesh.position.copy(position);
    const rgb = { evne: [0.25, 0.6, 1], sverddel: [0.3, 0.75, 1], blaster: [0.15, 0.65, 1], bue: [1, 0.42, 0.1], skjold: [1, 0.62, 0.2], liv: [1, 0.12, 0.15], perle: [0.32, 0.4, 0.46], celle: [1, 0.55, 0.15], nokkel: new THREE.Color(colour).toArray(), nugget: [0.4, 0.27, 0.06], kassett: [0.9, 0.55, 0.12], gullnott: [1, 0.68, 0.14], funn: [0.34, 0.25, 0.1] }[kind] ?? [0.2, 1, 0.4];
    // Nøkkelkortene ligger ute i mørket, så de har både et vidt og et smalt lys.
    const glows = kind === 'nokkel' ? [[1.9, 0.75], [0.8, 0.6]] : [[2.6, 2]];
    const halo = look.billboards(glows.map(([wide, much]) => ({ place: [position.x, position.y, position.z, 0], size: [wide, wide], tint: [...rgb.map((c) => c * much), 0] })), look.halo());
    this.group.add(mesh, halo);
    const item = { kind, id, mesh, halo, from: position.clone(), home: position.clone(), taken: false };
    this.items.push(item);
    if (kind === 'bit' && (this.key || this.carried.has(id) || this.placed.has(id))) this.hide(item);
    if (old) { item.taken = true; halo.visible = false; }
    return item;
  }

  hide(item) { item.taken = true; item.mesh.visible = item.halo.visible = false; }

  show(item) {
    this.flying = this.flying?.filter((f) => f.item !== item);
    if (item.size) { item.mesh.scale.copy(item.size); item.mesh.position.copy(item.home); item.size = null; }
    item.taken = false;
    if (item.kind === 'perle') this.shells(item, true);
    item.mesh.visible = item.halo.visible = true;
  }

  // Skjellet rundt en perle.
  shells(item, on) { for (const half of item.mesh.children.at(-1).children.slice(0, 2)) half.visible = on; }

  // Tingen du tok, flyr inn i hånden din. hand er stedet den skal.
  fetch(item, side) {
    this.hide(item);
    if (this.game.scare) return;
    item.size = item.mesh.scale.clone();
    item.mesh.visible = true;
    (this.flying ??= []).push({ item, side, from: item.mesh.position.clone(), time: 0 });
  }

  // Der tingen skal: hånden som tok den, eller brystet ditt.
  goal(side) {
    const { game } = this;
    const hand = side && game.hands()[side]?.position;
    return hand || game.head.clone().addScaledVector(game.forward, 0.25).setY(game.head.y - 0.3);
  }

  carryIn(delta) {
    for (const f of [...(this.flying ?? [])]) {
      const { mesh, kind } = f.item;
      if (kind === 'perle' && (f.shown = (f.shown ?? 0) + delta) < SHOWS) { // perlen stopper foran deg, så du ser at du har den
        const look = this.game.camera.getWorldDirection(new THREE.Vector3());
        mesh.position.lerp(this.game.head.clone().addScaledVector(look, 0.95).add(new THREE.Vector3(-look.z, 0, look.x).multiplyScalar(0.22)), 1 - Math.exp(-delta * 9));
        f.from.copy(mesh.position);
        this.shells(f.item, false);
        mesh.scale.copy(f.item.size).multiplyScalar(0.5); // bare perlen, ikke skjellet, så den ikke fyller hele synet
        mesh.rotation.y += delta * 4;
        continue;
      }
      f.time += delta / FLIGHT;
      const t = Math.min(1, f.time);
      mesh.position.lerpVectors(f.from, this.goal(f.side), t * t);
      mesh.position.y += 0.12 * Math.sin(Math.PI * t);
      mesh.scale.copy(f.item.size).multiplyScalar((kind === 'perle' ? 0.5 : 1) * (1 - 0.75 * t * t));
      mesh.rotation.y += delta * 9;
      if (t < 1) continue;
      mesh.visible = false;
      this.flying.splice(this.flying.indexOf(f), 1);
      this.game.shudder?.(0.45, 50, f.side);
    }
    // Nøkkelbitene glir på plass, en etter en.
    for (const s of this.slots ?? []) {
      if (!s.from) continue;
      s.time += delta;
      const t = THREE.MathUtils.clamp(s.time / SLOT, 0, 1);
      s.real.position.lerpVectors(s.from, s.rest, 1 - (1 - t) ** 3);
      if (t < 1) continue;
      s.from = null;
      this.game.sound.from('knapp', this.table.position.toArray(), { level: 0.9, rate: 1.2, reach: 2 });
      this.game.shudder?.(0.35, 30);
    }
  }

  // Hvilke hus er vanlige, hvilke er prankhus, og hvor ligger kjernen? Det trekkes når du kommer til kartet.
  // Dør du, er husene de samme, så du kan huske hvor du ble spist.
  shuffle() {
    if (!this.houses.length) return;
    this.clues = new Clues(this.bane, this.houses, PRANKS);
    this.hideCore();
  }

  hideCore() {
    if (!this.houses.length) return;
    for (const item of this.items.filter((i) => i.kind === 'kjerne')) this.group.remove(item.mesh, item.halo);
    this.items = this.items.filter((i) => i.kind !== 'kjerne');
    for (const sheet of this.notes ?? []) sheet.removeFromParent();
    this.notes = [];
    this.visited = new Set();
    this.safe = 0;
    this.clues.reset();
  }

  middle(h, up) {
    const [x, z] = [(h.x + h.w / 2) * CELL, (h.y + h.h / 2) * CELL];
    return new THREE.Vector3(x, this.bane.groundAt(x, z) + up, z);
  }

  // --- Basen ---

  makeTable(position) {
    const cell = [Math.floor(position.x / CELL), Math.floor(position.z / CELL)];
    if (this.bane.floorAt(...cell) === LOBBY && this.bane.things.some((t) => t.type === 'speil')) {
      this.lobby = new Lobby(this, position, this.bane);
      this.group.add(this.lobby.group);
      this.gates = new Gates(this, this.bane);
      this.lobby.group.attach(this.gates.group);
    }
    const table = new THREE.Group();
    const light = this.lobby ? [0.46, 0.5, 0.48] : [0.42, 0.52, 0.47];
    table.add(piece('teknikk', 'stasjon', { light, colour: GREEN, glow: 0.8, lit: 0 }));
    if (!this.lobby) table.add(piece('teknikk', 'fot', { light }));
    this.slots = [];
    const key = new THREE.Group();
    for (let i = 0; i < PIECES; i++) {
      // En bit som mangler, vises bare som et svakt lysbilde.
      const slot = { real: piece('teknikk', `bit-${i}`, { light, colour: GREEN, glow: 0.9, lit: 0 }), hint: ghost('teknikk', `bit-${i}`) };
      key.add(slot.real, slot.hint);
      this.slots.push(slot);
    }
    key.position.y = UPRIGHT;
    key.scale.setScalar(1.25);
    table.add(key);
    // I lobbyen står nøkkelen på det store bordet, ved siden av øksene.
    table.position.copy(position).add(this.lobby ? new THREE.Vector3(-0.45, TOP - 0.425, 0) : new THREE.Vector3(0, 0, -0.45));
    this.table = table;
    this.keyModel = key;
    this.group.add(table);
    this.fillSlots();
  }

  fillSlots() {
    this.slots?.forEach(({ real, hint }, i) => {
      real.visible = this.key || this.placed.has(i);
      hint.visible = !real.visible;
    });
  }

  raiseField() {
    const { bane, game } = this;
    const cells = bane.baseCells();
    bane.shield = cells;
    if (this.field) this.field.visible = true;
    else {
      const inside = (x, y) => cells.has(cellIndex(x, y));
      const open = (x, y, ox, oy) => !inside(x, y) && bane.floorAt(x, y) && bane.edge(x !== ox, Math.max(x, ox), Math.max(y, oy)) === 0;
      const geometry = panes(bane, inside, open, HEIGHT, 0);
      if (!geometry) return;
      this.field = new THREE.Mesh(geometry, look.field([0.2, 1, 0.45], 0.55));
      this.group.add(this.field);
    }
    this.field.material.uniforms.uPower.value = 1;
    this.falling = false;
    this.humming ??= game.sound.add('felt', [(this.table.position.x), 1.2, this.table.position.z]);
  }

  dropField() {
    this.bane.shield = null;
    this.falling = true;
    this.game.sound.once('feltav');
    this.game.sound.once('alarm');
    if (this.humming) this.game.sound.remove(this.humming);
    this.humming = null;
    this.game.say('The force field is gone!', 5);
  }

  // --- Romjageren ---

  makePod(position) {
    loadSpace(this.game.renderer); // så det er klart når du setter deg i den
    loadCockpit(this.game.renderer);
    loadWindowAttack().catch(() => {});
    this.podLight = look.prop('#ff3a2a', { glow: 1.2 });
    const pod = fighterModel(this.podLight, this.game.renderer);
    pod.position.copy(position);
    this.pod = pod;
    this.group.add(pod);
    this.lightPod();
  }

  // Vennene som klarte seg i arenaen, er med deg gjennom skipet. Er jageren klar, løper de foran og klatrer opp på den.
  crew(pod) {
    const { game, bane } = this;
    const { x, y } = bane.start();
    this.friends = new Friends(this, null, { home: { x: (x + 0.5) * CELL, z: (y + 0.5) * CELL, r: 3 } });
    this.friends.scares = () => game.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0).map((m) => m.hunter);
    this.friends.ready = () => this.unlocked && Math.hypot(pod.x - game.head.x, pod.z - game.head.z) < CLIMBS;
  }

  // Det stedet på jageren som er nærmest deg. Den er lang, med nesa mot +z.
  beside({ x, y, z }) { return new THREE.Vector3(x, y, THREE.MathUtils.clamp(this.game.head.z, z - 3, z + 5)); }

  // Hvor mange celler jageren fortsatt mangler.
  get missing() { return this.items.filter((i) => i.kind === 'celle' && !i.taken).length; }

  lightPod() { this.podLight?.uniforms.uColour.value.set(this.unlocked ? GREEN : '#ff3a2a'); }

  // --- Skjermen på håndleddet, eller nede til venstre når man spiller uten briller ---

  makePanel() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 352;
    this.pen = canvas.getContext('2d');
    this.screen = new THREE.CanvasTexture(canvas);
    this.screen.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.MeshBasicMaterial({ map: this.screen, transparent: true, depthTest: false, depthWrite: false });
    this.panel = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.0894), material);
    this.panel.renderOrder = 900;
    this.panel.add(this.casing = piece('teknikk', 'klokke', { colour: ON, glow: 1, light: [0.42, 0.46, 0.45], fade: 0, renderer: this.game.renderer }));
  }

  refresh() {
    const { pen } = this;
    const map = this.bane?.key;
    const text = this.timed ? clock(Math.ceil(this.left + this.slack)) : '';
    const short = this.left + this.slack <= HURRY;
    const state = `${text}|${[...this.carried]}|${[...this.placed]}|${this.key}|${this.core}|${map}|${this.lives}|${this.fight?.lines}|${this.dive && [Math.round(this.dive.air * 2), this.dive.found.size]}|${this.chapter?.lines}|${this.chapter?.below}|${this.clues?.known}|${this.missing}`;
    if (state === this.shown) return;
    this.shown = state;
    blank(pen, 512, 352);
    if (text && !(this.table && !this.key)) {
      write(pen, 'TIME', 28, 50, 34, short ? BAD : DIM, { weight: 700 });
      write(pen, text, 486, 52, 84, short ? BAD : ON, { align: 'right', weight: 700 });
      pen.fillStyle = DIM;
      pen.fillRect(28, 98, 456, 2);
    }
    if (this.dive) this.dive.draw(pen);
    else if (this.table && !this.key) {
      write(pen, 'FIELD', 28, 50, 30, short ? BAD : DIM, { weight: 700 });
      write(pen, text, 486, 82, 122, short ? BAD : ON, { align: 'right', weight: 700 });
      write(pen, 'KEY', 28, 188, 30, DIM, { weight: 700 });
      // Helt tent er satt på plass. Bare rammen og en stripe er en bit du bærer på.
      for (let i = 0; i < PIECES; i++) {
        const x = 122 + i * 92;
        const [placed, carried] = [this.placed.has(i), this.carried.has(i)];
        pen.strokeStyle = placed || carried ? ON : DIM;
        pen.lineWidth = 4;
        pen.strokeRect(x, 162, 78, 52);
        pen.fillStyle = placed ? ON : '#0c1a12';
        pen.fillRect(x + 2, 164, 74, 48);
        keyPart(pen, i, x, 188, placed ? '#0b130e' : carried ? ON : DIM);
      }
    } else {
      const lines = this.chapter ? this.chapter.lines : this.fight ? this.fight.lines : !this.table && !map ? ['Lives', 'left'] : this.table ? ['Gate is open', this.maze ? 'Hurry!' : 'No rush'] : this.flight ? (this.clones?.on ? ['Pip is hacking', `${Math.round(100 * this.clones.hack.share)}%`] : this.unlocked ? ['It is open', 'Get in!'] : ['Run', 'to the jet']) : this.core ? ['Find', this.pod ? 'the fighter' : 'the portal'] : map === 'bum' ? this.clues.lines : ['Find', 'the gate'];
      write(pen, lines[0].toUpperCase(), 28, text ? 128 : 64, text ? 34 : 46, DIM, { weight: 700 });
      write(pen, lines[1].toUpperCase(), 28, text ? 194 : 144, lines[1].length > 9 ? 66 : 78, this.chapter?.hurry ? BAD : ON, { weight: 700 });
      // Noen moduser har to tall til, og de står til høyre.
      if (lines[2]) write(pen, lines[2].toUpperCase(), 486, 64, 46, DIM, { align: 'right', weight: 700 });
      if (lines[3]) write(pen, lines[3].toUpperCase(), 486, 144, 78, '#ffc46a', { align: 'right', weight: 700 });
    }
    // Ett felt for hvert liv. De du har mistet, er mørke.
    pen.fillStyle = DIM;
    pen.fillRect(28, 246, 456, 2);
    if (this.chapter?.below) write(pen, this.chapter.below.toUpperCase(), 28, 298, 46, '#ffc46a', { weight: 700 }); // en modus uten liv
    else {
      heart(pen, 54, 298, 25, '#ff5a4a');
      cells(pen, 100, 274, 392, 48, this.single ? 1 : Math.max(livesOf(LIVES), this.lives), this.lives, '#ff5a4a', '#3a1512');
    }
    this.screen.needsUpdate = true;
  }

  placePanel() {
    const { game, panel } = this;
    panel.visible = (!game.trip || Boolean(this.finale?.timed)) && !game.scare && !game.seated && !this.bane?.bare && (game.inVR || !this.lobby?.rooms?.near); // I jungelen har man ikke klokke på. I sofaen skal klokka ikke ligge oppå TV-bildet.
    if (!panel.visible) return;
    const grip = game.inVR ? game.hands?.().L : null;
    if (game.inVR) {
      panel.visible = Boolean(grip);
      if (!grip) return;
      panel.position.copy(grip.position);
      panel.position.y += 0.09;
      panel.lookAt(game.head);
      for (const print of this.casing.children) print.visible = panel.position.distanceTo(game.head) < 0.6; // trykket er for smått til å se med armen nede
    } else {
      // Øverst til venstre, så den ikke ligger over våpenet du holder.
      const high = Math.tan(THREE.MathUtils.degToRad(game.camera.fov / 2)) * 0.5;
      panel.visible = !game.light;
      panel.position.set(0.095 - high * game.camera.aspect, high - 0.07, -0.5).applyMatrix4(game.camera.matrixWorld);
      panel.quaternion.setFromRotationMatrix(game.camera.matrixWorld);
      inFront(panel, game);
    }
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game } = this;
    if (this.opening && this.ready && !game.entering && (!game.inVR || game.placed)) {
      const from = this.opening;
      this.opening = false;
      game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
      this.finale = new Intro(game, from);
      game.cold = true; // skogen og UFO-en gjøres klare før de skal vises
    }
    if (this.opening) return;
    if (this.group) this.radio?.update(delta);
    if (!this.finale && !game.trip) release();
    if (!this.arrived) this.remember();
    if (this.single && !game.light) this.run += delta;
    if (this.dead && !game.scare && (!game.trip || game.trip.kind === 'slutt')) { this.startOver(); return; }
    if (game.trip?.kind === 'slutt') {
      // Stormen og flukten hjem er en del av banen, og teller med i tiden i regnskapet. Filmene og regnskapet selv gjør det ikke.
      if (this.finale && !this.finale.wantsOut && !(this.finale instanceof Tally) && !game.light) onTheWay(delta);
      if (game.light && !game.inVR) return; // på skjerm er pausen pause her også
      if (this.finale && !this.finale.timed) this.outfit.pops?.hush(); // ellers henger tallene i lufta gjennom hele filmen
      this.finale?.update(delta);
      if (!this.finale?.timed) return;
      if (!game.light) this.spend(delta * this.tempo.rate(delta, this.left, this.finale.done ?? null)); // i stormen
      this.placePanel();
      this.refresh();
      return;
    }
    if (!game.running || !this.group) return;
    this.placePanel();
    if (game.light) return; // lyset er pause for alt
    if (this.reminds > 0 && !game.trip && (this.reminds -= delta) <= 0 && this.parked) game.say(`Pause and pick GO BACK\nto return to ${PLACES[this.parked.map].replace(/^The/, 'the')}.`, 6);
    this.time += delta;
    if (!game.trip) this.claps.update(delta);
    for (const item of this.items) {
      if (item.taken || item.stowed) continue;
      if (!item.lies) item.mesh.rotation.y += delta * 1.1;
      if (item.kind === 'funn') item.mesh.visible = item.halo.visible = inSight(this, item);
      item.mesh.position.y = item.home.y + (item.lies ? 0 : 0.05 * Math.sin(this.time * 1.7 + item.home.x));
    }
    this.pointOut(delta);
    this.plaques.update();
    this.trail.update(delta);
    this.carryIn(delta);
    if (this.keyModel && !this.key && !this.winds) this.keyModel.rotation.y += delta * 0.5;
    this.windKey(delta);
    if (this.falling && this.field) {
      const power = this.field.material.uniforms.uPower;
      power.value = Math.max(0, power.value - delta / 2.2);
      if (!power.value) { this.field.visible = false; this.falling = false; }
    }
    // Romvesenene har dere, eller dere er i lufta over arenaen. Da går bare det videre.
    if (['holdt', 'kast'].includes(game.trip?.kind)) { this.friends?.update(delta); this.chapter?.update(delta); }
    if (game.trip?.kind === 'portal' && !this.finale && !this.between) this.fight?.headsman?.wait(); // det blir lyst
    if (game.zap) { game.zap.update(delta); if (game.zap) return; } // en laser har tatt deg, se laserdod.js
    if (game.trip || game.scare) return;
    if (this.between) { this.tell(); return; }
    // Når himmelen skifter farge. At bamsene forandrer seg, skal du oppdage selv (Peder 28.12.2026).
    const { low } = game.world;
    if (low < 0.02) this.wasDay = 2;
    for (const [left, when, what] of [[2, 0.12, 'The sun is going down.'], [1, 0.42, null]]) {
      if (this.wasDay !== left || low < when) continue;
      this.wasDay = left - 1;
      if (what && !this.late && !(this.core && left === 2)) game.say(what, 4.5);
    }
    // Er du helt ny, får du finne den første nøkkeldelen i fred, og litt pusterom etter hver del og hver gang du er tatt.
    if (this.table && !this.single && !wasHome()) {
      const now = `${this.carried.size} ${this.lives}`;
      if (now !== this.breath) {
        const old = +(this.breath?.split(' ')[1] ?? 0);
        const taken = this.lives < old || (old === 1 && this.lives === livesOf(LIVES));
        if (taken) this.falls = (this.falls ?? 0) + 1;
        Object.assign(this, { breath: now, rested: Math.max(this.rested ?? 0, this.time + (!this.carried.size ? NEWCOMER : taken ? SHAKEN : BREATHER)) });
      }
      const calm = this.time < this.rested;
      for (const [i, { hunter }] of (game.monsters ?? []).entries()) {
        if (hunter.state === 'jager') continue;
        // Er du tatt to ganger, er det bare ett av dem som bryr seg om deg. Etter fire ganger går det i tillegg saktere.
        if (calm || (this.falls >= MANY_FALLS && i)) hunter.wait = Math.max(hunter.wait, 2);
        if (this.falls >= 2 * MANY_FALLS && !hunter.slowed) { hunter.slowed = true; hunter.choices = { ...hunter.choices, chase: hunter.choices.chase * 0.8 }; }
      }
    }
    const cx = Math.floor(game.head.x / CELL);
    const cy = Math.floor(game.head.z / CELL);
    this.feelWall(cx, cy);
    this.tick(delta, cx, cy);
    this.spinDown(delta);
    this.knock();
    this.fight?.update(delta);
    if (!this.fight) this.friends?.update(delta);
    if (this.friends?.ready?.() && !this.friends.ride) this.friends.aboard(this.pod);
    this.boxes.update(delta);
    this.dive?.update(delta);
    this.chapter?.update(delta);
    if (!this.opening && !game.trip && !this.chapter?.story) played(delta);
    this.lobby?.update(delta);
    this.gates?.update(delta);
    if (!this.opening) this.way?.update(delta);
    this.dusk?.update(delta); // etter tavlene, for den demper dem
    this.unease?.update(delta);
    if (!roundDue()) placed(game, delta); // plassen står på kortet, se rundetavle.js
    this.outfit.update(delta);
    if (!this.seized?.flees) this.traces?.update(delta); // ingen minner midt i jakten
    this.calls?.update(delta);
    if (!this.opening) this.small?.update(delta);
    this.watchers.update(delta);
    this.seize(delta);
    this.help.update(delta);
    this.card?.update();
    this.wonders?.update(delta);
    this.smash?.update(delta);
    this.flight?.update(delta);
    this.patrol?.update(delta);
    this.studio?.update(delta);
    this.clones?.update(delta);
    this.beasts?.update(delta);
    this.lasers?.update(delta);
    if (this.needs) game.world.showWay(!this.missing); // Mango viser veien langs gulvet, og romjageren har en søyle av lys
    if (this.pod && !this.fight) this.nearExit = 0.5 * Math.max(0, 1 - this.pod.position.distanceTo(game.head) / FAR);
    this.reach();
    this.lookAround(cx, cy);
    this.refresh();
  }

  // Er oppgavene gjort, så du kan komme deg videre?
  get unlocked() {
    const { chapter } = this;
    if (chapter) return chapter.found ?? chapter.stage === 'båt';
    if (this.fight) return this.fight.done;
    if (this.dive) return this.dive.ready;
    if (this.table) return this.key;
    if (this.flight) return this.clones?.done !== false; // Pip må hacke jageren først
    return this.core && !this.missing;
  }

  // Hvor mye av banen er gjort, fra 0 til 1? Ingenting når vi ikke vet det.
  get done() {
    if (this.chapter) return this.chapter.done ?? null;
    if (this.fight) return this.fight.share;
    if (this.dive) return this.dive.found.size / this.dive.many;
    if (this.table) return (this.carried.size + this.placed.size) / Math.max(1, this.count) * 0.9;
    if (this.clues) return Math.min(0.9, this.clues.known / 4);
    return this.needs ? 1 - this.missing / this.needs : null;
  }

  // Porten har nettopp åpnet seg. Nå er det om å gjøre å rekke fram.
  hasten() {
    const { bane, game } = this;
    if (!this.left || this.fight || this.dive || this.chapter?.stage || this.chapter?.taken) return; // i havet jager ålen deg til porten, og det er nok
    const out = bane.things.filter((t) => t.type === 'pod' || (t.type === 'portal' && t.locked));
    if (!out.length) return;
    const far = Math.min(...out.map((t) => Math.hypot((t.x + 0.5) * CELL - game.head.x, (t.y + 0.5) * CELL - game.head.z)));
    const before = this.left;
    this.left = this.tempo.last(this.left, far, this.table || this.needs ? this.walk(out) : this.chapter?.run ?? 0);
    if (before - this.left > 5) Object.assign(this, { slack: before - this.left, over: before - this.left, spin: -CALMLY });
  }

  // Meterne du må gå gjennom gangene til den nærmeste av tingene i goals. I Martins kart er omveien mange ganger luftlinjen. 0 er at det ikke finnes noen vei.
  walk(goals) {
    const { bane, game } = this;
    const at = [Math.floor(game.head.x / CELL), Math.floor(game.head.z / CELL)];
    const steps = new Map([[at.join(), 0]]);
    for (const line = [at]; line.length;) {
      const [x, y] = line.shift();
      const far = steps.get(`${x},${y}`);
      if (goals.some((t) => t.x === x && t.y === y)) return far * CELL * 0.8; // du skjærer hjørnene
      for (const [nx, ny, open] of [[x - 1, y, bane.edge(true, x, y)], [x + 1, y, bane.edge(true, x + 1, y)], [x, y - 1, bane.edge(false, x, y)], [x, y + 1, bane.edge(false, x, y + 1)]]) {
        if (open !== 0 || steps.has(`${nx},${ny}`) || !bane.floorAt(nx, ny) || bane.holeAt(nx, ny)) continue;
        steps.set(`${nx},${ny}`, far + 1);
        line.push([nx, ny]);
      }
    }
    return 0;
  }

  // Klokka på hånda spinner ned til den nye tiden, så du ser at det skjer og at det haster.
  spinDown(delta) {
    if (!this.slack) return;
    const { game } = this;
    const before = this.spin;
    this.spin += delta;
    if (this.spin <= 0) return;
    if (before <= 0) game.say(this.core && this.bane.key === 'bum' ? 'You took the core!\nThey are coming. Hurry!' : 'They heard us!\nLess time now. Hurry!', 4); // først hvorfor, og så ser du klokka gå ned
    if (Math.floor(before / 0.11) !== Math.floor(this.spin / 0.11)) { game.flat?.('klikk', 0.35); game.shudder(0.25, 25, 'L'); }
    this.slack = this.over * Math.max(0, 1 - this.spin / SPIN) ** 2;
    if (this.spin >= SPIN) { this.slack = 0; this.hurried = this.time; }
  }

  // Gikk du nettopp gjennom en vegg som ikke er en vegg? Speilet i lobbyen teller ikke.
  feelWall(cx, cy) {
    const { bane, stood } = this;
    this.stood = { cx, cy, bane };
    if (bane.key !== 'martins-kart' || stood?.bane !== bane || Math.abs(cx - stood.cx) + Math.abs(cy - stood.cy) !== 1) return;
    if (bane.floorAt(cx, cy) === LOBBY && bane.floorAt(stood.cx, stood.cy) === LOBBY) return;
    if (bane.edge(cx !== stood.cx, Math.max(cx, stood.cx), Math.max(cy, stood.cy)) === 2) earn('uendelig');
  }

  // Kommer du til en stengt port, får du vite hva den venter på.
  knock() {
    const { bane, game } = this;
    if (this.dive || this.time < 8 || (this.quiet > this.time) || (this.way && !this.way.done)) return; // havet sier det selv, og første gang i lobbyen er det bare døra det gjelder
    let [near, shut] = [Infinity, false];
    for (const t of bane.things) {
      if (t.type !== 'portal' || !t.to || t.gate || !game.isShut(t)) continue;
      const far = Math.hypot((t.x + 0.5) * CELL - game.head.x, (t.y + 0.5) * CELL - game.head.z);
      if (far < near && far < KNOCK * 2 && !bane.wallsBetween(game.head.x, game.head.z, (t.x + 0.5) * CELL, (t.y + 0.5) * CELL)) [near, shut] = [far, sealed(t)]; // porten i rommet ved siden av gjelder ikke deg
    }
    if (near > KNOCK * 2) this.knocked = false;
    if (near > KNOCK || this.knocked || game.note.visible) return;
    this.knocked = true;
    const words = shut ? 'Finish the story first.' : this.chapter ? this.chapter.shut : this.fight ? 'Beat them all first!' : this.table ? 'It needs the key.' : this.clues ? 'It needs the core.' : '';
    if (!words) return;
    game.flat?.('klikk', 0.5);
    game.say(words, 3.5);
  }

  // Tiden er ute, og du er fortsatt her.
  get late() { return (this.ticking && !this.left) || Boolean(this.chapter?.late); }

  // Klokka går på alle kartene i spillet, men bare når du er utenfor det trygge området og det er noe som jager deg.
  tick(delta, cx, cy) {
    const { game, fight } = this;
    if (this.unlocked && !this.wasOpen) { this.hasten(); this.help?.show(); }
    this.wasOpen = this.unlocked;
    this.ticking = this.timed && !(fight && fight.state !== 'slag') && !this.bane.sheltered(cx, cy);
    if (!fight) for (const m of game.hunters ?? []) m.hungry = this.late;
    if (!this.ticking) return;
    if (this.late) for (const eel of game.eels ?? []) eel.wait = Math.min(eel.wait, 5); // ålen kommer tett
    if (this.table && !this.started) {
      this.started = true;
      if (!this.way) this.game.say(`${clock(this.left)}. Go!`, 4); // går du ut for første gang, er det nok å høre hva du leter etter
    }
    this.spend(delta * this.tempo.rate(delta, this.left, this.done));
  }

  // Teller ned. Alarmen går når det er ett minutt igjen.
  spend(delta) {
    const { game } = this;
    if (!this.left || game.seated) return; // klokka står mens du spiller i sofakroken
    delta *= rules().clock;
    const before = this.left;
    this.left = Math.max(0, this.left - delta);
    if (before > HURRY && this.left <= HURRY) {
      if (!(this.time - this.hurried < 12)) game.say('1 minute left!', 3); // du har nettopp hørt at det haster
      game.sound.once('alarm');
    }
    if (this.left) return;
    if (this.table) { this.dropField(); return; }
    game.sound.once('alarm');
    game.say(this.chapter?.overtime ?? TOO_LATE[this.finale ? 'storm' : this.bane.key] ?? 'They found you. RUN!', 5);
    if (this.fight) { game.most++; game.queue?.push('kryper'); } // én til kommer ut i arenaen
    game.world.sun?.fall?.(); // monstrene ute kommer bare i mørket
  }

  // Er du nær nok til å ta noe?
  reach() {
    const { game } = this;
    const hands = Object.entries(game.hands());
    const near = (p, body = TOUCH, hand = GRAB, tall = 1.6) => (Math.hypot(p.x - game.head.x, p.z - game.head.z) < body && Math.abs(p.y - game.head.y) < tall) || hands.some(([, h]) => h.position.distanceTo(p) < hand);
    // Til du har sverdet, er det sverdet som skal lyse i arenaen.
    if (this.fight) for (const item of this.items) if (item.kind === 'liv' && !item.taken && Boolean(item.stowed) !== (this.fight.state === 'sverd')) item.stowed = !(item.mesh.visible = item.halo.visible = this.fight.state !== 'sverd');
    for (const item of this.items) {
      if (item.taken || item.stowed || !(item.kind === 'nugget' ? near(item.mesh.position, game.inVR ? 0.7 : 1.3, 0.36, game.inVR ? 0.8 : 1.4) : near(item.mesh.position, item.body, item.hand, item.tall))) continue;
      this.fetch(item, hands.sort(([, a], [, b]) => a.position.distanceTo(item.mesh.position) - b.position.distanceTo(item.mesh.position))[0]?.[0] ?? null);
      if (item.kind === 'nugget') { game.say(takeNugget(this, item.id, item.home), 4); continue; }
      if (item.kind === 'funn') { game.sound.once('jubel'); game.shudder?.(0.8, 160); game.say(`You found a secret!\n${findHere(this.bane.key)?.name ?? ''}`, 4); continue; }
      if (item.kind === 'kassett' || item.kind === 'gullnott') { this.keepsake(item.kind); continue; }
      game.sound.once(item.kind === 'liv' ? 'liv' : 'bit');
      if (item.kind === 'bit') {
        this.carried.add(item.id);
        const left = this.count - this.carried.size - this.placed.size;
        game.say(left ? `${left} left` : 'Back to the base!', 3.5);
      } else if (item.kind === 'liv') {
        // Har du så mange du kan ha, tar du det likevel og får poeng i stedet.
        if (this.lives >= MOST_LIVES) { bonus('igjen', item.home); game.say('Lives are full!\nPoints instead.', 3); continue; }
        this.lives++;
        game.say(firstTime('liv') ? 'An extra life! If they catch\nus, we get one more try.' : 'An extra life!', 4);
      } else if (item.kind === 'celle') {
        game.say(this.missing ? `${this.missing} left` : 'Now to our ship!', 4);
        this.lightPod();
      }
      else if (item.kind === 'perle') this.dive.take(item.id);
      else if (item.kind === 'nokkel') this.chapter.take(item.id);
      else if (item.kind === 'evne') game.gainSkill?.(item.id);
      else if (item.kind === 'sverddel') game.gainSwordPart?.();
      else if (item.kind === 'blaster') game.gainBlaster();
      else if (item.kind === 'skjold') game.gainShield();
      else if (item.kind === 'bue') game.gainBow?.();
      else {
        this.core = true;
        game.world.sun?.fall?.(true); // med kjernen i hånden er det plutselig natt
        game.unlock();
        game.say('You have the core!\nFind the portal.', 5);
        this.help.show();
      }
    }
    if (this.table && this.carried.size && near(this.table.position.clone().setY(game.head.y), TABLE, 0.6)) this.assemble();
    if (this.pod && near(this.beside(this.pod.position).setY(game.head.y), 2.2, 1.1)) this.board();
  }

  // Den første porten er åpen. På veien dit ser du hvem som ble tatt med gjennom den, se bortfort.js.
  seize(delta) {
    const { bane, game } = this;
    if (bane.key !== 'martins-kart' || this.single || !this.maze) return;
    const gate = this.unlocked && !this.seized && bane.things.find((t) => t.type === 'portal' && t.to === 'havet');
    if (gate) this.seized = new Chase(this, gate);
    else if (!this.unlocked && this.seized) { this.seized.dispose(); this.seized = null; } // banen begynte på nytt
    if (!game.trip) this.seized?.update(delta);
  }

  // Kassetten åpner spillene på TV-en, se laaser.js. Kokosnøtten er en skatt i samleboka.
  keepsake(kind) {
    const { game } = this;
    game.sound.once('nokkel');
    game.say(kind === 'kassett' ? 'A game for the TV!' : 'The golden coconut!\nA treasure for your book.\nBonus points for the shop!', kind === 'kassett' ? 3.5 : 5.5);
    if (kind === 'kassett') earn('retro');
  }

  assemble() {
    // Bitene kommer fra hendene dine og setter seg selv på plass.
    let turn = 0;
    for (const i of this.carried) {
      this.placed.add(i);
      const slot = this.slots[i];
      slot.rest ??= slot.real.position.clone();
      slot.from = this.keyModel.worldToLocal(this.goal(turn % 2 ? 'L' : 'R'));
      slot.real.position.copy(slot.from);
      slot.time = -0.14 * turn++;
    }
    this.carried.clear();
    if (this.placed.size >= this.count) {
      this.game.sound.once('nokkel');
      this.wind = null; // nå skal den vris om, se windKey
    } else {
      this.game.sound.once('bit');
      this.game.say(`${this.count - this.placed.size} left`, 3);
    }
    this.fillSlots();
  }

  // Er alle bitene på plass, synker nøkkelen ned i låsen på bordet, og så vrir du den om. Da ser du at det er du som åpner porten (Peder 31.12.2026).
  get winds() { return Boolean(this.table && !this.key && this.placed.size >= this.count && !this.slots.some((s) => s.from)); }

  windKey(delta) {
    const { game, keyModel: key } = this;
    if (!this.winds) return;
    const w = (this.wind ??= { time: 0, much: 0, from: key.rotation.y % (Math.PI * 2), hands: {} });
    const before = w.much;
    w.time += delta;
    const at = this.table.localToWorld(new THREE.Vector3(0, UPRIGHT, 0));
    const near = Math.hypot(at.x - game.head.x, at.z - game.head.z) < TABLE + 0.4;
    if (w.time > 0.5 && !w.told) { w.told = true; game.sound.from('stalslag', at.toArray(), { level: 0.6, rate: 1.5, reach: 3 }); game.shudder?.(0.5, 60); game.say(game.inVR ? 'Turn the key!' : 'Turn the key!\nHold E', 4); }
    let turning = false;
    if (w.told && game.inVR) {
      // Hånden rundt nøkkelen: både å vri håndleddet og å dra den rundt teller, begge veier.
      for (const [side, h] of Object.entries(game.hands())) {
        const palm = h.position.clone().addScaledVector(h.direction, 0.08);
        if (Math.hypot(palm.x - at.x, palm.z - at.z) > (w.hands[side] ? 0.45 : 0.34) || Math.abs(palm.y - at.y) > 0.6) { delete w.hands[side]; continue; }
        const now = { turn: Math.atan2(h.direction.x, h.direction.z), roll: h.up ? Math.atan2(h.up.x, h.up.y) : 0, x: palm.x - at.x, z: palm.z - at.z };
        const was = w.hands[side];
        if (!was) game.shudder?.(0.35, 40, side);
        else {
          const moved = Math.hypot(now.x - was.x, now.z - was.z) * 5;
          w.much += Math.min(4 * delta, Math.max(Math.abs(wrap(now.turn - was.turn)), Math.abs(wrap(now.roll - was.roll)), moved)) / WINDS + 0.12 * delta;
        }
        w.hands[side] = now;
        turning = true;
      }
    } else if (w.told && near && (game.keys.has('KeyE') || game.keys.has('Space') || game.keys.has('Enter') || game.mouseDown)) { w.much += delta / HOLDS; turning = true; }
    if (!turning && w.time > ALONE) w.much += delta / HOLDS; // ingen blir stående fast
    w.much = Math.min(1, w.much);
    const down = THREE.MathUtils.smoothstep(w.time, 0, 0.5);
    key.position.y = UPRIGHT - 0.1 * down;
    key.rotation.y = THREE.MathUtils.lerp(w.from, -WINDS, down) + WINDS * w.much; // den ender med flaten mot rommet
    if (Math.floor(before * 6) !== Math.floor(w.much * 6)) { game.sound.from('spak', at.toArray(), { level: 0.6, rate: 1.3 + 0.4 * w.much, reach: 3 }); game.shudder?.(0.3 + 0.4 * w.much, 35); }
    if (w.much < 1) return;
    this.key = true;
    game.sound.once('nokkel');
    game.sound.from('stalbrak', at.toArray(), { level: 0.8, rate: 1.3, reach: 5 });
    game.shudder?.(1, 220);
    game.spark?.(at, 26);
    game.unlock();
    game.sound.shine('rolig', 25);
    game.say(this.quiet > this.time ? 'They got you!\nBut now the gate is open!' : 'The gate is open!', 3); // ble du tatt på veien hit, skal du vite det
    this.fillSlots();
  }

  board() {
    const { game } = this;
    if (!this.unlocked) {
      if (this.time - (this.told ?? -99) > 8) game.say(this.flight ? 'Beat the copies first!' : 'It needs a power core.', 4);
      this.told = this.time;
      return;
    }
    this.launch();
  }

  // Podden tar av, og flukten hjem begynner.
  launch() {
    this.tempo.finish();
    this.patrol?.clear();
    this.game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
    this.finale = new BoardFilm(this.game, this.pod, () => {
      this.game.trip = { kind: 'slutt', time: 0, moved: true, speed: 0 };
      this.finale = new Finale(this.game, { seated: true });
    });
  }

  // Husene der noe venter på deg akkurat nå.
  get traps() { return this.core || !this.clues ? [] : this.houses.filter((h) => !this.visited.has(h) && this.clues.secrets.get(h) === 'prank'); }

  // Går du inn i et prankhus, blir du spist.
  lookAround(cx, cy) {
    const house = this.houses.find((h) => inHouse(h, cx, cy));
    if (!house || this.visited.has(house)) return;
    const { clues, game } = this;
    this.visited.add(house);
    // Spillkassetten ligger i det andre trygge huset du går inn i, og blir liggende der til du tar den.
    if (clues.secrets.get(house) !== 'prank' && ++this.safe === 2 && !(isOpen('retro') && noted('skatt-kassett'))) this.addItem('kassett', this.middle(house, 0.7).add(new THREE.Vector3(0.7, 0, 0.5)));
    if (this.core) return;
    if (clues.secrets.get(house) === 'kjerne' && (this.help.on || this.help.hinted || !clues.dodge(this.visited))) {
      // Først nå ser du den. Utenfra er alle husene like mørke.
      this.addItem('kjerne', this.middle(house, 0.6));
      game.sound.once('ping');
      return;
    }
    const what = clues.secrets.get(house);
    if (what === 'prank') {
      // Om dagen er det ingen der ennå, og da er huset like farlig neste gang.
      if (!game.ambush) this.lose();
      else if (game.ambush(game.head.x, game.head.z) === false) {
        this.visited.delete(house);
        if (!clues.warned.has(house)) { clues.warned.add(house); game.say('Something sleeps in here.', 5); }
      }
      return;
    }
    const text = clues.next();
    if (!text) { game.say('Empty.', 2); return; }
    const sheet = note();
    sheet.position.copy(this.middle(house, 0.03));
    this.group.add(sheet);
    this.notes.push(sheet);
    game.sound.once('ping');
    game.say(text, 6);
  }

  // Spilleren døde og mister et liv, men beholder det som er funnet. Er alle livene brukt opp, får du nye,
  // og bare denne banen begynner på nytt.
  // told er sant når du alt har sett hvor mange liv du har igjen. Da får du heller vite hva du skal gjøre.
  // why sier hva som tok deg, for skjermen er alt mørk når det skjer.
  lose(told = false, why = '') {
    const { game } = this;
    if (this.chapter?.lose) {
      const lost = this.chapter.lose();
      if (lost !== false) game.counter?.died();
      return lost;
    }
    game.counter?.died();
    this.lives--;
    if (this.single) {
      if (!this.dead) lost(this);
      this.dead = true;
      this.lives = 0;
    } else if (this.lives > 0) {
      this.retry();
      if (told) { if (!this.begun) this.greet(); else if (this.fight && this.fight.falls <= 2) game.say('Red glow?\nStep back!', 5); }
      else if (!told) game.say(`${why ? `${why}\n` : ''}${this.lives} ${this.lives > 1 ? 'lives' : 'life'} left`, 4);
    } else {
      this.lives = livesOf(LIVES);
      this.quiet = this.time + 12;
      const keeps = Boolean(this.table) && this.arrived; // nøkkeldelene du har funnet, beholder du
      if (keeps) Object.assign(this.arrived, { carried: new Set(this.carried), placed: new Set(this.placed), key: this.key });
      const { key } = this.bane;
      this.eased.set(key, Math.max(EASIEST, (this.eased.get(key) ?? 1) * EASE));
      this.reset();
      game.relax?.();
      // I havet, i ruinbyen og i arenaen beholder du det du har gjort.
      game.say(this.dive || keeps || ['ruinbyen', 'arena'].includes(this.bane.key) ? `You died.\n${this.lives} new lives.` : 'You died.\nThis map starts over.', 5);
    }
    this.refresh();
  }

  // Det ene livet er borte. Det blir mørkt, og historien begynner helt forfra.
  startOver() {
    this.dead = false;
    this.game.startTrip('kart', { ...this.bane.start(), to: 'ettliv', again: true });
  }

  // Hvor spent er det nå? Brukes av musikken. left er sekundene som er igjen på klokka, eller null når den står.
  mood() {
    const going = this.game.trip?.kind === 'slutt' ? this.finale?.timed : this.ticking;
    const feel = this.feel();
    return { ...feel, left: going && !this.game.light ? this.left : null, theme: this.single ? 'ettliv' : feel.theme ?? this.chapter?.theme ?? null };
  }

  feel() {
    const { game } = this;
    if (game.trip?.kind === 'slutt') return this.finale?.mood ?? { only: this.finale?.music ?? 'hjem', act: this.finale?.locked && this.finale.part === 'sikte' ? 'laast' : this.finale?.part };
    if (this.opening === 'lek') return { only: 'stille' };
    if (this.chapter) return game.light ? { tension: 0, hunted: false } : this.chapter.mood;
    let tension = this.table && this.started && !this.key ? 0.25 * Math.max(0, 1 - this.left / TIME) + (this.left < HURRY ? 0.35 : 0) : 0.15;
    if (this.unlocked && this.pod) tension = 0.6;
    if (this.flight) tension = this.clones?.on ? 0.8 : 0.45;
    if (this.fight) tension = this.fight.state === 'slag' ? 0.6 : 0.2;
    let hunted = false;
    for (const m of game.hunters ?? (game.hunter ? [game.hunter] : [])) {
      if (m.state === 'borte') continue;
      if (m.state === 'jager') hunted = true;
      tension = Math.max(tension, 1 - Math.hypot(m.x - game.head.x, m.z - game.head.z) / 16);
    }
    // Når romjageren er klar, begynner musikken til flukten, også om noen er etter deg.
    const act = this.unlocked && this.pod && !game.light ? 'inn' : null;
    if (!act && (this.seized?.flees || (this.patrol?.close && !game.light))) return { tension: 0.9, hunted: true };
    if (game.light) return { tension: 0, hunted: false };
    if (this.fight?.headsman?.mood) return this.fight.headsman.mood;
    if (this.bane.sea) { // i havet er det bare låta fra havlaat.js, og den tier først når en ål jager deg
      const after = (game.eels ?? []).filter((e) => e.chasing);
      const dread = Math.max(0, ...after.map((e) => e.dread));
      return { tension: dread, hunted: dread > 0.3, watched: after.length > 0 };
    }
    // Lobbyen har sin egen musikk så lenge kraftfeltet holder. Bak speilet er den uhyggelig.
    const where = this.left > 0 ? this.lobby?.where() : null;
    if (where === 'lobby' || where === 'bak') return { only: where === 'bak' ? 'uro' : 'lobby', quiet: game.seated ? 0.3 : this.dusk?.quiet ?? 1 }; // TV-en har sin egen musikk
    return { tension: Math.min(1, tension), hunted, act, heat: this.fight ? Math.min(1, this.fight.wave / 4) : 0 };
  }
}

const inHouse = (h, x, y) => x >= h.x && y >= h.y && x < h.x + h.w && y < h.y + h.h;
