// Lar deg gå rundt i en bane, både på skjermen og i VR.
import { gather, guard } from './sammekall.js';
import { BehindWalls } from './bakvegg.js';
import * as THREE from 'three';
import { shared } from './flater.js';
import { CELL, LAMP_COLOURS, LOBBY, POOL, loadMap } from './bane.js';
import { Atmosphere } from './stemning.js';
import { buildWorld, loadMaterials } from './verden.js';
import { Soundscape } from './lyd.js';
import { AFLOAT, Arms, FALLS, groundOf, nose, stopAt, stopAtTrunk, stretch, trunkAt } from './armer.js';
import { Water } from './vann.js';
import { sealed } from './laaser.js';
import { isMode, leadsBack } from './moduser.js';
import { PauseMenu } from './pausemeny.js';
import { Quest } from './oppdrag.js';
import { Together } from './sammen.js';
import { Signs } from './gester.js';
import { NameTag } from './eier.js';
import { Passage, standAt } from './portaler.js';
import { Mist } from './taake.js';
import { WaitingLights } from './ventelys.js';
import { Ahead } from './forut.js';
import { Shake } from './rist.js';
import { DROP, Plunge } from './dypet.js';
import { RiseFilm, SleepFilm } from './sover.js';
import { Waking } from './vaakne.js';
import { leapsIn } from './gaainn.js';
import { follow } from './prikker.js';
import { TossedFilm } from './stupfilm.js';
import { RATE, ScreenSharpness, Sharpness } from './skarphet.js';
import { Reflections } from './gjenskinn.js';
import { Traces } from './avtrykk.js';
import { hold } from './senere.js';
import { Comfort } from './komfort.js';
import { Screening } from './skjerming.js';
import { Arrivals } from './ankomst.js';
import { loadJungle } from './jungel.js';
import { BehindMenu } from './bakmenyen.js';
import { Breath, Patience, Readying, hiddenPicture, drawHidden } from './klargjoring.js';
import { Beforehand } from './paaforhand.js';
import { Companion, reading, voiceOf } from './folge.js';
import { carried } from './ihaanden.js';
import { Room } from './plass.js';
import { card } from './metall.js';
import { onSetting, setting, turning } from './innstillinger.js';
import { Pad, worded } from './handkontroll.js';
import { Typing } from './tastatur.js';
import { ScreenGait } from './skjermgang.js';
import { PictureStore } from './bildelager.js';
import { LIGHT } from './svake.js';
import { thinFoes } from './grovt.js';
import { Light } from './lys.js';

const WALK = 2.5;             // meter i sekundet på skjerm, omtrent som med stikka i brillene. Over 2,7 hører monstrene deg, se jaktspill.js
const RUN = 4.1;
const SPRING = 3.3;           // hoppet på skjerm der banen ikke har kløfter: drøyt en halv meter
const RAISED = 0.55;                  // i brillene står teksten så mye nærmere midten av blikket enn på skjerm (Peder 27.12.2026: den var for langt nede)
const [sunk, bowed] = [new THREE.Matrix4(), new THREE.Vector3()];
const BOWS = 0.3;                   // så langt under taket holder et høyt monster øynene, i meter
const DANGLE = [0.35, 1.1];         // henger hånden så langt under øynene, begynner armen til et høyt monster å bli lengre, og her når den gulvet
export const EYES = 0.75;            // så høyt over bakken er øynene. Du har ikke bein, så kroppen ligger på gulvet
const CREEP = [2.8, 2.3];     // farten med styrespaken i VR: vanlig, og med mest COMFORT. Det er fortere å bruke armene
const HURRY = [1.45, 0.2, 0.9]; // holder du spaken helt fram, går det så mye fortere, og det kommer jevnt mellom så mange sekunder
const EDGES = [0.4, 0.65];    // så mørk er kanten av bildet når spaken er helt inne: med COMFORT på, og med mest COMFORT
// Slik kjennes det å ta i forskjellige ting: hvor hardt støtet er, og hvor lenge det varer. Hardt er kort, mykt er langt.
const FEEL = { metall: [1.25, 0.7], flis: [1.15, 0.75], betong: [1.15, 0.85], grus: [1, 1.3], tre: [1, 1.1], teppe: [0.75, 1.4], gress: [0.65, 1.6], sand: [0.6, 1.8], vann: [0.4, 2.2] };
const PALM = 0.07;            // håndflaten er litt foran kontrolleren
const CHEST = 0.45;           // så langt under øynene er brystet
const BODY = 0.28;            // så nær en vegg man kommer
const SPIN = 1.9;             // radianer i sekundet når du har valgt å snu deg jevnt
const BED = 0.35;             // så nær bunnen kommer øynene når man dykker
const SLIP = 1.1;             // farten du glir rundt noe på bunnen med
const LID = 0.4;              // og så langt under flaten må de være der det er lokk over vannet
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // opp, høyre, ned og venstre på kartet
const CALM = 400;              // millisekunder mellom hvert lysskifte, så knappene ikke kan lage blinking
// Sekunder til det er helt dekket, til det begynner å åpne seg, og til du er framme.
const DARKNESS = [0.3, 0.4, 0.8];
const TUNNEL = [0.45, 1.6, 2.3];
const LINGER = 14;              // sekunder musikken fra kampen spiller videre etter at tåken har lagt seg
const DRESSES = 4000;          // så mange millisekunder venter vi i mørket på det banen selv henter
const PLAYING = 0.6;          // og så mye av det som gjøres på forhånd mens du leker
const BESIDE = 2;               // så mye av den neste banen gjøres klart i hvert bilde bak tavla, der det er lite å tegne
const IN_FILM = 0.5;            // og så mye av lobbyen mens du ser en film
const TOO_LONG = 30;            // sekunder i tunnelen før du sendes tilbake dit du kom fra
const FLYING = 1.7;             // så mye fortere går det å fly enn å gå
const THROWN = 7; // meter over sanden når romvesenene slipper deg i arenaen
const [HANG, GRAVITY] = [0.5, 9.8]; // du henger et øyeblikk i lufta før du faller ned i havet
const CLIMB = 2.1;            // farten opp en stamme på skjerm
// Så høyt over føttene kan en kant være når du drar deg opp på den på skjerm: i et hopp, når du klatrer uten å gå framover, når du går rett mot den, og opp av vannet. over er noe smalt du hopper over, som en vinduskarm, og heng er når kanten stikker ut over hodet ditt.
const LEDGE = { hopp: 1.25, klatrer: 0.9, gaar: 0.62, vann: 1.2, over: 0.7, heng: 1.5 };
const LEANS = 0.14;           // så lenge går du mot kanten før du drar deg opp uten å ha hoppet
const [GRIPS, RISES] = [0.2, 1.6]; // sekunder du holder mellomrom før du griper, og farten oppover da hoppet er nesten på topp
const LEAP = 3.9;             // farten oppover i et hopp på skjerm, på kartene med kløfter
const JUMPS = 0.16;   // så lenge husker spillet at du trykket på hoppeknappen, i sekunder
const HOIST = 2.4;            // så fort løftes du når bakken er høyere enn der du er, for eksempel opp av vannet, i meter i sekundet
const STEER = 0.15;           // så mye av styrespaken virker i lufta når du alt er på vei mot en sopp
const STRAYED = 2.5;          // har du vært så langt unna portalen hjem, virker den med en gang du går inn i den
const RUNS_BY = 0.6;          // på skjerm løper man lett innom den midt i runden, så der må du være i den så lenge
const LINGER_HERE = 1.3;      // så lenge må du stå i portalen hjem fra en modus, i sekunder
const STRIDE = 0.2;           // lengre enn dette flyttes du aldri uten at det sjekkes om noe er i veien, i meter
const LOWLY = 0.36;           // lavere ting enn dette på gulvet stopper deg ikke, i meter
const [HIGH_WORDS, HIGH_VR] = [0.36, 0.2]; // så høyt står teksten på skjerm og i brillene, målt en og en halv meter fram
const RELOCK = 1400;           // ms fra nettleseren sa nei til å låse musa, til vi spør igjen
const DEAD = 0.15;            // små bevegelser på styrespaken teller ikke
const GIVE_UP = 4;            // så mange sekunder kan hvert bilde feile før du sendes til forsiden
const EMPTY = 3;              // så mange sekunder uten en eneste kontroller før spillet venter på deg

// Et svart slør foran øynene, til portaler og hull. Teksten vises bare når det er helt mørkt.
function makeVeil() {
  const dark = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0, side: THREE.BackSide, depthTest: false, depthWrite: false });
  const veil = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), dark);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext('2d');
  const map = new THREE.CanvasTexture(canvas);
  const write = (text) => {
    pen.clearRect(0, 0, 1024, 256);
    pen.font = '700 100px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.fillStyle = '#c9b98a';
    pen.fillText(text, 512, 128);
    map.needsUpdate = true;
  };
  map.colorSpace = THREE.SRGBColorSpace;
  const words = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  words.position.z = -1.5;
  veil.renderOrder = 990;
  words.renderOrder = 991;
  veil.visible = words.visible = false;
  return { veil, words, write };
}

// En kort beskjed foran øynene, til oppdraget og evnene.
function makeNote() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const note = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.275), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  note.position.set(0, -0.28, -1.5);
  note.renderOrder = 980;
  note.visible = false;
  return { note, notePen: canvas.getContext('2d') };
}

const crowned = new THREE.Vector3(); // veien issen din peker, til lyden
export class Game {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.xr.enabled = true;
    this.renderer.xr.multiview = new URLSearchParams(location.search).has('multiview'); // begge øynene i ett tegnekall, der nettleseren kan det
    this.renderer.xr.setReferenceSpaceType('local-floor');
    this.around = new Reflections(this.renderer); // det metallet speiler
    follow(this.renderer); // støv og gnister er like store uansett skarphet
    this.onScreen = new ScreenSharpness(this.renderer); // det samme på skjerm
    this.sharp = new Sharpness(this.renderer); // så skarpt som brillene rekker å tegne
    container.append(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0);
    this.camera = new THREE.PerspectiveCamera(72, 1, 0.05, 170);
    this.camera.rotation.order = 'YXZ';
    this.body = new THREE.Group();
    this.body.add(this.camera);
    Object.assign(this, makeVeil());
    Object.assign(this, makeNote());
    this.water = new Water(this.scene);
    this.traces = new Traces(this.scene);

    this.camera.add(this.veil, this.words, this.note);
    this.mist = new Mist(this.scene);
    this.comfort = new Comfort(this.camera);
    this.arrivals = new Arrivals(this);
    this.pictures = new PictureStore(this.renderer);
    card.renderer = this.renderer;
    this.tag = new NameTag(this.scene);
    this.flying = false; // slås på ved datamaskinen bak speilet
    this.quest = null; // oppdraget følger med fra kart til kart
    this.trip = null; // på vei gjennom en portal eller ned i et hull
    this.travelling = null; // turen til et annet kart, mens det bygges
    this.opened = new Set(); // låste portaler som er åpnet, også i kart man har gått ut av
    this.scene.add(this.body);
    this.together = new Together(this); // venner over nett
    this.signs = new Signs(this); // gester på skjerm
    this.mate = new Companion(this); // papegøya som snakker til deg
    this.passage = new Passage(this.scene); // tunnelen mellom portalene
    this.waits = new WaitingLights(this); // ildfluene når det er svart lenge
    this.ahead = new Ahead(this); // henter filene til den neste banen
    this.shake = new Shake(this);
    this.keys = new Set();
    this.typing = new Typing(this.keys);
    this.gait = new ScreenGait();
    this.head = new THREE.Vector3();
    this.forward = new THREE.Vector3();
    this.low = 0;
    this.lift = 0;
    this.light = false; // lyset er på, og spillet har pause
    this.menu = new PauseMenu(this);
    this.arms = new Arms();
    this.gripping = { L: false, R: false };
    this.clinging = { L: false, R: false }; // avtrekkeren holder deg fast i stedet for å skyte
    this.pulled = { L: false, R: false };
    this.stuck = false; // et monster har tak i deg
    this.slings = null; // tauene og ringene her, se slenge.js
    this.gliding = null; // farten bortover når du har sluppet et tau, på skjerm
    this.journey = null; // den siste turen til et annet kart. Går du ut av spillet, er det ingen
    this.asleep = false; // brillene er tatt av, eller Meta-menyen er åpen
    this.shifted = 0;   // når lyset sist ble skrudd av eller på
    this.fps = 0;
    this.counter = null; // teller hvordan spillet brukes, se teller.js. Er av til noen har sagt ja
    this.meter = null;  // måler hvor det hakker, se maaler.js. Slås på fra forsiden
    this.onLight = () => {};
    this.onLock = () => {};
    this.onEnd = () => {};
    guard(this.renderer);
    this.onTrouble = () => {}; // et kart lastet ikke
    this.onBroken = () => {};  // hvert bilde feilet, og spillet måtte stoppe
    this.listen();
    this.pad = new Pad(this); // håndkontroll på skjerm
    onSetting((id) => { this.sound?.tune(); if (id === 'view') this.resize(); });
    loadMaterials(this.renderer).catch(() => {});
  }

  get inVR() { return this.renderer.xr.isPresenting; }

  resize = () => {
    if (this.inVR) return;
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.camera.aspect = w / h;
    this.camera.fov = setting('view');
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  listen() {
    const canvas = this.renderer.domElement;
    new ResizeObserver(this.resize).observe(this.container);
    addEventListener('keydown', (e) => {
      if (!this.running || e.metaKey || e.ctrlKey || e.target.closest?.('input, textarea, select')) return;
      if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat && this.quest?.gates?.panel.key(e.code)) return; if (!e.repeat && !this.light && !this.inVR && this.quest?.chapter?.building) this.quest.chapter.hut.nextTab(); return; } // ellers havner man på en knapp på siden, og neste Enter trykker på den
      if ((this.starts ?? this.menu).key(e.code)) { e.preventDefault(); return; }
      if (!e.repeat && this.quest?.gates?.panel.key(e.code)) { e.preventDefault(); return; }
      // Tallene er også våpen og kort, så en gest skal ta tasten alene.
      if (!this.inVR && !this.starts && this.signs.key(e.code, e.repeat)) { e.preventDefault(); e.stopImmediatePropagation(); return; }
      if (e.code === 'KeyE' && !this.light && (e.repeat ? this.keys.has('Grab') : this.slings?.claims())) { this.typing.grab(); e.preventDefault(); e.stopImmediatePropagation(); return; } // hånden er på en liane, se slenge.js
      this.typing.press(e.code, e.repeat);
      if (this.seated) { if (['KeyP', 'Escape'].includes(e.code) && !e.repeat) { this.seated.leaving = true; this.shifted = performance.now(); } e.preventDefault(); return; } // ut av spillet på TV-en eller maskinen
      if (e.code === 'Escape' && !e.repeat && !this.light && !this.inVR && document.pointerLockElement !== canvas) this.pressLight(); // er musa alt fri, sier ikke nettleseren fra om Esc
      if ((e.code === 'KeyL' || e.code === 'KeyP') && !e.repeat) this.pressLight();
      if (e.code === 'KeyF' && !e.repeat && !this.quest?.lobby?.hatch.press()) this.pressUse?.();
      if (e.code === 'KeyX' && !e.repeat) this.turnRound();
      if (e.code === 'KeyN' && !e.repeat) this.quest?.help?.call();
      if (e.code === 'KeyE' && !e.repeat) this.pressSwing?.();
      if (e.code === 'Space' && !e.repeat && !this.light) this.quest?.chapter?.pressJump?.();
      if (e.code === 'KeyR' && !e.repeat && !this.reloads?.()) this.pressFire?.();
      if (e.code === 'KeyG' && !e.repeat) this.pressNext?.();
      if (!e.repeat) this.press?.(e.code);
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    addEventListener('keyup', (e) => {
      this.typing.lift(e.code);
      this.signs.lift(e.code);
      if (e.code === 'KeyR') this.releaseFire?.();
      if (e.code === 'KeyR' || e.code === 'KeyE') this.quest?.chapter?.archery?.lift?.();
    });
    addEventListener('blur', () => this.typing.clear());
    canvas.addEventListener('click', (e) => {
      if (!this.running || this.inVR) return;
      if (this.signed) { this.signed = false; e.stopImmediatePropagation(); return; } // klikket valgte en gest
      if (this.starts) { this.starts.click(e); return; }
      const free = document.pointerLockElement !== canvas;
      if (this.light) { this.menu.click(free ? e : null); return; } // musa låses igjen når menyen går bort
      if (free) this.lock();
      if (this.quest?.gates?.panel.click(free ? e : null)) return;
      else if (free || this.shot) return; // klikket var et skudd
      else this.pressSwing?.();
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // Har du noe å skyte med, skyter venstre knapp og høyre slår. Ellers er det omvendt.
    canvas.addEventListener('mousedown', (e) => {
      if (e.button === 0) this.shot = this.signed = false;
      if (!this.running || this.inVR || this.seated || this.light || document.pointerLockElement !== canvas) return;
      if (e.button === 0 && this.signs.click()) { this.signed = true; e.stopImmediatePropagation(); return; }
      if (e.button === 0 && this.clickShoots) { this.shot = true; this.firing = 0; this.pressFire?.(); }
      if (e.button !== 2) return;
      if (this.clickShoots) this.pressSwing?.(); else { this.firing = 2; this.pressFire?.(); }
    });
    addEventListener('mouseup', (e) => {
      if (e.button !== this.firing) return;
      this.firing = null;
      if (this.running && !this.inVR) this.releaseFire?.();
    });
    document.addEventListener('visibilitychange', () => { if (!this.inVR && this.running) this.setAsleep(document.hidden); });
    document.addEventListener('pointerlockchange', () => {
      const locked = document.pointerLockElement === canvas;
      if (!locked && this.seated && performance.now() > (this.swapping ?? 0) && this.running && !this.inVR) { this.seated.leaving = true; this.shifted = performance.now(); }
      if (!locked && performance.now() > (this.swapping ?? 0) && this.running && !this.inVR && !this.light && !this.seated && !this.asleep) this.pressLight(); // Esc er pause
      this.onLock(locked);
    });
    addEventListener('mousemove', (e) => {
      if (this.running && !this.inVR) (this.starts ?? (this.light && document.pointerLockElement !== canvas ? this.menu : null))?.hover(e);
      if (document.pointerLockElement !== canvas) return;
      // Nettlesere melder av og til et kjempehopp. Det hopper vi over.
      // Kommer bildene sjelden, er en vanlig rask bevegelse også et langt hopp, og den skal med.
      const most = 300 * Math.max(1, 60 * (this.beat ?? 0));
      if (Math.abs(e.movementX) > most || Math.abs(e.movementY) > most) return;
      if (this.signs.steer(e.movementX, e.movementY)) return;
      const pace = 0.0022 * setting('look');
      const over = setting('invert');
      this.camera.rotation.y -= e.movementX * pace;
      this.camera.rotation.x = THREE.MathUtils.clamp(this.camera.rotation.x - e.movementY * pace * over, -1.45, 1.45);
    });
  }

  // X på skjerm: snu deg helt rundt, for det tar mange drag på en styreflate.
  turnRound() { if (!this.spins && !this.light && !this.seated && !this.scare && !this.stuck && !(this.trip && !this.trip.free)) this.spins = Math.PI; }
  spinRound(delta) {
    if (!this.spins) return;
    const step = Math.min(this.spins, delta * Math.PI / 0.22);
    this.spins -= step;
    if (this.spins < 1e-4) this.spins = 0;
    this.camera.rotation.y -= step;
  }

  // Startmenyen, mens den styrer tastene og musa.
  get starts() { return this.quest?.finale?.choices ?? null; }

  lock() {
    if (this.inVR || !this.running || this.light || (this.starts && !this.starts.chosen) || this.quest?.opening === 'lek') return; // i startmenyen er musa fri, også like før den kommer
    const { domElement: canvas } = this.renderer;
    if (document.pointerLockElement === canvas) return;
    clearTimeout(this.lockSoon);
    // Rett etter Esc sier nettleseren nei i litt over ett sekund. Da prøver vi én gang til mens klikket ennå gjelder.
    const ask = (last) => {
      const no = () => { if (!last) this.lockSoon = setTimeout(() => { if (this.running && !this.light && !this.starts) ask(true); }, RELOCK); };
      try { canvas.requestPointerLock()?.catch?.(no); } catch { no(); }
    };
    ask(false);
  }

  // Slipper musa, så den kan brukes i en meny.
  freeMouse() {
    if (this.pad?.active) return; // da velger du med kontrolleren
    clearTimeout(this.lockSoon);
    if (document.pointerLockElement === this.renderer.domElement) document.exitPointerLock();
  }

  pressLight() {
    if (this.starts || performance.now() - this.shifted < CALM || this.trip?.kind === 'hull') return; // midt i et fall ville det blitt helt svart
    this.setLight(!this.light);
  }

  // Lyset er også pause. Mens det er på, står alt stille, også du, men du kan se deg rundt.
  setLight(on) {
    this.light = on;
    this.shifted = performance.now();
    this.arms.letGo();
    this.world?.setSafe(on);
    this.menu.show(on);
    if (!this.inVR) if (on) this.freeMouse(); else this.lock();
    this.onLight(on);
  }

  // Tar du av brillene eller åpner Meta-menyen, stopper både spillet og lyden.
  setAsleep(on) {
    if (this.asleep === on) return;
    this.asleep = on;
    if (on) {
      this.meter?.save();
      this.counter?.end();
      this.typing.clear();
      this.context?.suspend();
    } else if (this.running && !this.handless) this.context?.resume();
    this.arms.letGo();
  }

  async open(bane) {
    const start = bane.start();
    if (!start) throw new Error('The room has no floor yet.');
    const { travelling } = this;
    if (travelling && (travelling.target.resume || travelling.target.again)) this.resume = travelling.target.resume ?? null; // du valgte å fortsette i startmenyen, eller du begynner forfra og skal ikke ha den gamle turen med
    // I Ett liv begynner alt på nytt, eller der den turen slapp.
    const { single = null } = bane;
    bane.single = null;
    if (single) this.resume = single.map ? single : null;
    // Spillet går videre i det gamle kartet til det nye er ferdig bygget.
    if (!travelling) {
      this.journey = null;
      this.close();
    }
    this.pictures.begin();
    if (!travelling && bane.key === 'martins-kart') loadJungle(this.renderer); // du begynner der, så den hentes ved siden av
    let carried = null; // musikken som skal fortsette gjennom tåken
    const world = this.forehand?.bane === bane ? this.forehand.world : await buildWorld(bane, this.renderer, !travelling);
    if (travelling) {
      if (this.trip !== travelling) {
        world.dispose();
        throw new Error('The game was closed on the way.');
      }
      if (travelling.target.mist || travelling.target.marched) carried = this.sound?.carry();
      this.close();
      bane.freeze(); // det kan være det samme rommet på nytt
    }
    const over = Boolean(this.quest?.storyDone) && bane.key === 'martins-kart'; // historien er ferdig, så nøkkelen, klokka og resten av turen er glemt
    if (!travelling || travelling.target.again || single || over) {
      this.opened.clear();
      if (over) this.resume = null; // turen du fortsatte på, er også ferdig
      this.quest = new Quest(this, Boolean(travelling || single));
      const { resume } = this;
      if (resume) Object.assign(this.quest, { core: resume.core, midway: resume.fight ?? null, key: true, stage: resume.stage ?? undefined, keeps: new Set(resume.keeps), ...(resume.lives && { lives: resume.lives }) });
      if (single) Object.assign(this.quest, { single: true, lives: 1, run: resume?.time ?? 0 });
    }
    this.bane = bane;
    this.stuck = false; // det som holdt deg fast, ble igjen på det forrige stedet
    this.sharp.reset();
    this.onScreen.reset();
    this.around.reset();
    this.world = world;
    this.figureLight = world.light ?? new Light(bane); // før kapitlene lager figurene sine. Ellers får de lyset fra forrige bane, og er nesten svarte her
    this.screening = new Screening(bane, world, this); // det som står bak vegger, tegnes ikke
    this.around.screening = this.screening;
    for (const tint of [shared.uShade, shared.uGrade]) tint.value.set(1, 1, 1); // banen setter sin egen fargetone
    world.use();
    this.atmosphere = new Atmosphere(bane, world, this); // farge, dis og alt det lille som gir stedet stemning
    this.atmosphere.use();
    this.scene.add(world.group);
    this.walls = null;
    await this.breathe(travelling);
    // Lydsystemet må startes av et klikk, og det er nettopp det som har skjedd når vi kommer hit.
    this.context ??= new AudioContext();
    if (!this.asleep || !travelling) this.context.resume();
    hold(bane.key === 'martins-kart' && this.quest.starts(travelling?.target)); // musikken og monstrene her er langt unna ennå
    this.sound = new Soundscape(this.context, bane, carried);
    if (carried && !travelling.target.marched) this.sound.shine('stor', LINGER); // marsjen inn i arenaen og musikken når ufoen tar deg, går bare videre
    if (world.fittings) world.fittings.onKnock = (at) => this.sound.from('banking', at, { level: 0.9, reach: 3 });
    this.humming = new Map(); // lyden fra portalene som er åpnet her
    // Fortsetter du en tur forbi rommene, er nøkkelen alt laget, og da står porten der åpen.
    const solved = this.quest.key && bane.things.some((t) => t.type === 'base');
    for (const t of bane.things) {
      if (solved && t.type === 'portal' && t.locked) this.opened.add(this.nameOf(t));
      if (this.opened.has(this.nameOf(t))) this.showOpen(t);
    }
    await this.breathe(travelling);
    this.endTrip();
    this.quest.enter(bane);
    if (this.inVR || this.entering) for (const { group } of [world, this.quest]) gather(group, this.renderer); // like ting tegnes i ett kall. På skjerm er det ikke prøvd med ekte skjermkort, og der trengs det ikke
    this.place(this.quest.chapter?.begins ?? start);
    if (!travelling) this.setAsleep(false); // er brillene av mens du reiser, venter spillet til de er på igjen
    this.setLight(false);
    this.water.reset();
    this.traces.clear();
    this.menu.forget();
    this.running = true;
    this.cold = true;
    this.resize();
    this.last = performance.now();
    if (!travelling) this.renderer.setAnimationLoop((time) => this.turn(time));
  }

  // Hvor høyt skal gulvet i stua ligge her, så øynene kommer rett over bakken? I dypt vann flyter du med hodet over vannet.
  baseAt(x, z) {
    const water = this.bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL));
    const eyes = this.tall ?? EYES;
    if (water > 1) return (this.bane.groundAt?.(x, z) ?? 0) + AFLOAT - eyes;
    return (this.bane.groundAt?.(x, z) ?? 0) + (this.quest?.lobby?.seatAt(x, z) ?? 0) - (water ? POOL : 0) + EYES - eyes + this.upAt(x, z);
  }

  // Er du et høyt monster, er øynene så mye høyere oppe enn apen sine, se raised i jaktspill.js. tall er høyden din i stua, og standing er den spillet regner fra.
  get standing() { return this.tall === undefined ? undefined : this.tall - this.lift; }

  // Så mye høyere er de her. Under lave tak bøyer du deg, og i vannet flyter du som alle andre.
  upAt(x, z) {
    if (!this.lift || this.seated || this.bane.waterAt(Math.floor(x / CELL), Math.floor(z / CELL)) > 1) return 0;
    return THREE.MathUtils.clamp(this.bane.headroomAt(x, z) - (this.bane.groundAt?.(x, z) ?? 0) - BOWS - EYES, 0, this.lift);
  }

  // Bakken der føttene dine er, uansett hvor høy du er i stua og i spillet.
  floorAt(x, z) { return this.baseAt(x, z) - this.upAt(x, z) + (this.tall ?? EYES) - EYES; }

  // Hodet der det ville vært om du var en ape. Det er det banene måler høyder fra.
  get level() { return this.head.y - this.lift; }

  // Blir du et monster, eller deg selv igjen, skifter høyden med en gang. Å stige sakte gjør en uvel i brillene.
  rise() {
    const more = (this.raised ?? 0) - this.lift;
    if (!more) return;
    this.lift += more;
    this.low += more;
    this.body.position.y += more;
  }

  // Øynene slik de teller når det avgjøres hva du står på. Bøyer du deg, eller lander på huk, er dekket fortsatt under deg:
  // det er kroppen som avgjør, der den var da bildet begynte, så du ikke faller tvers igjennom i stor fart.
  get aloft() { return Math.max(this.level, this.body.position.y + (this.standing ?? EYES) - EYES + 0.45); }

  // Er øynene under vannflaten?
  get under() { return this.water.under; }

  footing(x, y) { return this.baseAt((x + 0.5) * CELL, (y + 0.5) * CELL); }

  place(start) {
    const facing = () => this.body.rotation.y + (this.inVR ? 0 : this.camera.rotation.y);
    const before = facing();
    // Du kan sitte eller stå i stua. Høyden din måles her, og øynene kommer like høyt over bakken uansett.
    this.tall = this.inVR ? Math.max(0.3, this.camera.position.y) : EYES;
    this.lift = this.raised ?? 0;
    this.sinking = 0;
    this.fitting = false;
    this.arms.reset();
    this.gait.reset();
    this.low = this.footing(start.x, start.y);
    this.lastSafe = null;
    const x = (start.x + 0.5) * CELL;
    const z = (start.y + 0.5) * CELL;
    const turn = -(start.turn ?? 0) * (Math.PI / 2);
    if (this.inVR) {
      // I VR kan man stå hvor som helst på stuegulvet. Flytt verden så hodet havner på start.
      this.body.rotation.set(0, turn, 0);
      const offset = this.camera.position.clone().setY(0).applyEuler(this.body.rotation);
      this.body.position.set(x - offset.x, this.low, z - offset.z);
    } else {
      this.body.rotation.set(0, 0, 0);
      this.body.position.set(x, this.low, z);
      this.camera.position.set(0, EYES, 0);
      this.camera.rotation.set(0, turn, 0);
    }
    this.passage.mesh.rotation.y += facing() - before; // tunnelen snur seg sammen med deg
  }

  close() {
    // På vei til et nytt kart går løkka videre. Startes den på nytt i brillene, går spillet dobbelt og mister hendene.
    if (!this.travelling) this.renderer.setAnimationLoop(null);
    this.running = this.handless = false;
    this.empty = 0;
    this.wellAt = null;
    this.readying?.stop();
    this.behind?.stop();
    this.aside?.stop();
    this.readying = this.behind = this.aside = null;
    if (!this.travelling) this.forget();
    this.slings = null;
    this.quest?.finale?.dispose();
    if (this.quest) this.quest.finale = null;
    this.quest?.leave();
    this.note.visible = false;
    this.endTrip();
    this.typing.clear();
    this.sound?.stop();
    this.sound = null;
    if (this.world) {
      this.scene.remove(this.world.group);
      this.world.dispose();
      this.world = null;
    }
    if (document.pointerLockElement && !this.travelling) document.exitPointerLock();
    if (!this.travelling) { this.mist.clear(); this.together.leave(); }
    this.travelling = null;
  }

  // --- VR ---

  static async canVR() {
    if (!navigator.xr) return false;
    // Svarer ikke brillene, går vi ut fra at Quest-nettleseren har VR. Ellers blir siden stående og vente.
    const silent = new Promise((done) => setTimeout(done, 5000, /OculusBrowser|Quest/.test(navigator.userAgent)));
    return Boolean(await Promise.race([navigator.xr.isSessionSupported('immersive-vr').catch(() => false), silent]));
  }

  // Må kalles rett fra et knappetrykk, ellers sier nettleseren nei.
  async enterVR(bane) {
    const early = window.appStart; // i appen er vi alt inne, se vrstart.js
    const session = early?.session ?? await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    if (early) early.session = null;
    session.addEventListener('visibilitychange', () => this.setAsleep(session.visibilityState !== 'visible'));
    session.addEventListener('end', () => {
      try { this.close(); this.resize(); } catch (error) { console.error(error); } // forsiden må komme uansett
      this.onEnd();
    });
    const stop = early?.stop ?? await window.waitInVR?.(session).catch(() => null); // logoen til spillet er klart
    this.entering = true; // bildene før økten er i gang, ses ikke i brillene
    try {
      await this.open(bane);
    } catch (error) {
      this.entering = false;
      stop?.();
      session.end();
      throw error;
    }
    // Null betyr at brillene ikke har meldt fra hvor hodet er ennå. step() venter på det.
    this.camera.position.set(0, 0, 0);
    this.placed = false;
    stop?.();
    await this.renderer.xr.setSession(session);
    this.entering = false;
    // Målet er 72 bilder i sekundet på alle briller. Kan de ikke det, tar vi det nærmeste over.
    const rate = [...session.supportedFrameRates ?? []].sort((a, b) => a - b).find((r) => r >= RATE) ?? RATE;
    session.updateTargetFrameRate?.(rate)?.catch(() => {});
  }

  readControllers(move, delta) {
    if (this.seated) { this.seated.feel(this.renderer.xr.getSession().inputSources, delta); return; } // du spiller i lobbyen, se sofakrok.js og spillemaskin.js
    for (const source of this.renderer.xr.getSession().inputSources) {
      const pad = source.gamepad;
      if (!pad) continue;
      const x = pad.axes[2] ?? 0;
      const y = pad.axes[3] ?? 0;
      if (source.handedness === 'left') {
        if (Math.hypot(x, y) > DEAD) move.set(x, y);
      } else if (source.handedness === 'right') {
        const step = THREE.MathUtils.degToRad(turning()); // hvor mye man snur seg per dytt, eller 0 når det skal gå jevnt
        const still = this.light || this.quest?.finale?.flight?.flying;
        this.spun = !step && !still && Math.abs(x) > DEAD ? x : 0;
        if (this.spun) this.turnBody(-this.spun * SPIN * delta);
        if (step && Math.abs(x) > 0.6 && !this.turned && !still) {
          this.turned = true;
          this.turnBody(x > 0 ? -step : step);
        }
        if (Math.abs(x) < 0.3) this.turned = false;
      }
      if (source.handedness === 'left' || source.handedness === 'right') this.gripping[source.handedness === 'left' ? 'L' : 'R'] = Boolean(pad.buttons[1]?.pressed);
      if (source.handedness === 'left' || source.handedness === 'right') this.cling(source.handedness === 'left' ? 'L' : 'R', Boolean(pad.buttons[0]?.pressed));
      // Hver knapp har én jobb, og den bytter aldri. Høyre: A bruker en evne, B hopper, trykk på stikka lader. Venstre: X bytter evne, Y er pause, trykk på stikka bytter våpen.
      // Bildet i kontrollbilde.js og listen i side.js sier det samme.
      const names = source.handedness === 'left' ? [[4, 'pressNext'], [5, 'pressLight'], [3, 'pressSwap']] : [[4, 'pressUse'], [5, 'pressJump'], [3, 'pressLoad']];
      const side = source.handedness === 'left' ? 'L' : 'R';
      if (side === (this.gunHand ?? 'L')) names.push([0, 'pressFire']); // avtrekkeren på hånden med pistolen, se gunSide i kampspill.js
      for (const [button, press] of names) {
        const pressed = Boolean(pad.buttons[button]?.pressed) && !(press === 'pressFire' && this.clinging[side]);
        const key = `${press}-${source.handedness}`;
        if (pressed && !this[key] && ((!this.light && !this.quest?.gates?.open) || press === 'pressLight') && !(press === 'pressUse' && this.quest?.lobby?.hatch.press())) this[press]?.(); // i pausen er knappene menyens, og ved en portal er de panelets
        if (!pressed && this[key] && press === 'pressFire') this.releaseFire?.();
        this[key] = pressed;
      }
    }
  }

  // Hoppeknappen i brillene. Trykker du like før du lander, hopper du når du er nede. Kapittelet kan ha sitt eget hopp.
  pressJump() {
    if (this.light || this.asleep || this.scare || this.stuck || (this.trip && !this.trip.free)) return;
    if (this.quest?.chapter?.pressJump) { this.quest.chapter.pressJump(); return; }
    this.jumping = JUMPS;
  }

  // Er avtrekkeren på denne hånden opptatt av et våpen, eller av byggingen?
  armed(side) {
    const { chapter } = this.quest ?? {};
    if (chapter?.building || chapter?.match || this.loose?.held) return true;
    if (this.blaster?.owned && side === this.gunHand) return true;
    return side === 'R' && Boolean(this.bow?.owned || chapter?.gun?.owned || chapter?.arms?.gat?.owned || chapter?.archery || this.launcher?.owned || this.fencing);
  }

  // Er sverdet i hånden? Da lader avtrekkeren det, og du griper med sideknappen.
  get fencing() { return Boolean(this.sword?.owned && this.sword.root.visible && !this.laidDown); }

  // Klemmer hånden? Pekefingeren griper som sideknappen, så lenge den ikke har et våpen.
  holding(side) { return this.gripping[side] || (this.pulled[side] && !this.armed(side)); }

  // Knappen som skal vises når du skal gripe med denne hånden.
  graspKey(side) { return this.armed(side) ? 'grip' : 'trigger'; }

  // Det hånden får vite: sant holder også i gulvet. Med pekefingeren går og løper du på gulvet som ellers, men når hånden treffer noe du kan klatre i, sitter den.
  clutch(side) {
    if (this.laden(side)) return false;
    return this.gripping[side] || this.clinging[side] || (this.holding(side) ? 'finger' : false);
  }

  // Har hånden et våpen, holder avtrekkeren deg fast bare når hånden alt er inntil noe du kan klatre i idet du trykker.
  cling(side, pressed) {
    const { quest, bow } = this;
    const { chapter } = quest ?? {};
    const taken = chapter?.building || (side === 'R' && (bow?.owned || chapter?.gun?.owned || chapter?.arms?.gat?.owned || this.launcher?.owned || this.fencing));
    if (!pressed) this.clinging[side] = false;
    else if (!this.pulled[side] && this.arms.hands[side].near && !taken) this.clinging[side] = true;
    this.pulled[side] = pressed;
  }

  // Har hånden noe i seg, holder den det og ikke deg.
  laden(side) {
    const { chapter, lobby, smash } = this.quest ?? {};
    return Boolean(chapter?.throwing?.held?.[side] || chapter?.play?.held?.[side] || chapter?.camp?.held?.[side] || chapter?.village?.play.held[side] || smash?.throwing?.held?.[side] || lobby?.toys?.held?.[side] || lobby?.hatch.play?.busy(side) || lobby?.hammer?.side === side || this.banner?.side === side || (side === 'R' && this.launcher?.owned) || (side !== (this.gunHand ?? 'L') && (this.racking || this.blaster?.wants)) || (this.loose?.held && this.loose.side === side));
  }

  // Hvor kontrollerne er akkurat nå, sett fra stuegulvet, og hvilken vei de peker.
  readHands() {
    const out = {};
    const { xr } = this.renderer;
    const frame = xr.getFrame();
    const space = xr.getReferenceSpace();
    if (!this.inVR || !frame || !space) return out;
    for (const source of xr.getSession().inputSources) {
      if (!source.gripSpace || source.handedness === 'none') continue;
      const grip = frame.getPose(source.gripSpace, space);
      const ray = frame.getPose(source.targetRaySpace, space);
      if (!grip || !ray) continue;
      const p = grip.transform.position;
      const o = ray.transform.orientation;
      const turn = new THREE.Quaternion(o.x, o.y, o.z, o.w);
      const direction = new THREE.Vector3(0, 0, -1).applyQuaternion(turn);
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(turn);
      out[source.handedness === 'left' ? 'L' : 'R'] = { position: new THREE.Vector3(p.x, p.y, p.z), direction, up, grip: new THREE.Quaternion().copy(grip.transform.orientation) };
    }
    return out;
  }

  // Når hånden får tak, kjennes det i den kontrolleren, og du hører hva du tok i.
  buzz() {
    const { hands } = this.arms;
    for (const source of this.renderer.xr.getSession()?.inputSources ?? []) {
      const hand = hands[source.handedness === 'left' ? 'L' : 'R'];
      if (!hand.fresh) continue;
      const force = hand.touch ? hand.force ?? 0.4 : 0.4;
      const side = source.handedness === 'left' ? 'L' : 'R';
      if (this.felt?.[side]?.until > performance.now()) continue; // et slag går foran
      const [hard, long] = FEEL[this.under ? 'vann' : this.ground?.[side]] ?? [1, 1];
      const much = setting('rumble');
      if (much) source.gamepad?.hapticActuators?.[0]?.pulse?.(Math.min(1, much * hard * (0.18 + 0.6 * force + 0.2 * this.arms.rhythm)), long * (15 + 25 * force));
    }
    if (this.arms.leapt) { this.arms.leapt = false; this.shudder?.(0.45, 45); }
  }

  // Lyden av hendene. Kalles når hendene er på plass.
  touches() {
    const { hands: grips } = this.arms;
    if (!this.sound || !this.inVR || !(grips.L.fresh || grips.R.fresh)) return;
    const hands = this.hands();
    for (const side of ['L', 'R']) {
      const hand = grips[side];
      if (hand.fresh && hand.touch && hands[side]) (this.ground ??= {})[side] = this.sound.touch(side, hands[side].position, hand.force, { wall: hand.wall, trunk: hand.trunk ?? hand.over, under: this.under });
      if (hand.fresh && hand.touch && hands[side] && !this.under && !this.trip) {
        const trunk = hand.trunk ?? hand.over;
        this.traces.touch(this.world, this.bane, side, hands[side].position, hands[side].direction, hand.force, { against: trunk ? (trunk.stand ? 'vegg' : 'stamme') : hand.wall ? 'vegg' : null, from: this.head });
      }
    }
  }

  // Det som skyver gresset til side: deg selv, hendene dine og de monstrene som er nærmest.
  pushGrass() {
    const spots = shared.uPush.value;
    const { x, y, z } = this.head;
    spots[0].set(x, y - 0.55, z, 0.75);
    const hands = this.inVR ? this.hands() : {};
    ['L', 'R'].forEach((side, i) => { const p = hands[side]?.position; if (p) spots[1 + i].set(p.x, p.y, p.z, 0.42); else spots[1 + i].w = 0; });
    const near = (this.monsters ?? []).filter((m) => m.root.visible && m.sunk < 0.9).sort((a, b) => a.root.position.distanceToSquared(this.head) - b.root.position.distanceToSquared(this.head));
    for (let i = 0; i < 3; i++) { const m = near[i]; if (m) spots[3 + i].set(m.root.position.x, m.root.position.y + 0.2, m.root.position.z, 0.95 * m.kind.size); else spots[3 + i].w = 0; }
  }

  // De samme hendene ute i rommet, på enden av de lange armene. De stopper foran vegger og gulv.
  // Mange spør i samme bilde, så svaret huskes til hendene eller kroppen har flyttet seg. Hver får sin egen kopi.
  hands() {
    const { elements: e } = this.body.matrixWorld;
    const { x, y, z } = this.head;
    const w = (this.where ??= {});
    if (w.held !== this.held || w.trip !== this.trip || w.bane !== this.bane || w.x !== x || w.y !== y || w.z !== z || w.a !== e[12] || w.b !== e[13] || w.c !== e[14] || w.d !== e[0] || w.e !== e[8]) {
      Object.assign(w, { held: this.held, trip: this.trip, bane: this.bane, x, y, z, a: e[12], b: e[13], c: e[14], d: e[0], e: e[8], at: this.findHands() });
    }
    const out = {};
    for (const side in w.at) { const h = w.at[side]; out[side] = { position: h.position.clone(), direction: h.direction.clone(), up: h.up?.clone(), grip: h.grip?.clone() }; }
    return out;
  }

  findHands() {
    const out = {};
    for (const [side, h] of Object.entries(this.held ?? {})) {
      const direction = h.direction.clone().transformDirection(this.body.matrixWorld);
      const palm = h.position.clone().addScaledVector(h.direction, PALM);
      const position = stretch(palm, this.camera.position);
      if (this.lift) { // lange armer, så du når det som ligger på gulvet
        const { x, z } = this.head;
        position.y -= this.upAt(x, z) * THREE.MathUtils.clamp((this.camera.position.y - position.y - DANGLE[0]) / (DANGLE[1] - DANGLE[0]), 0, 1);
      }
      position.applyMatrix4(this.body.matrixWorld);
      if (this.trip?.kind !== 'slutt' || this.trip.free) { // romjageren er utenfor kartet
        stopAt(this.bane, this.head, position);
        stopAtTrunk(this.bane, this.head, position, this.arms.hands[side].over);
      }
      position.addScaledVector(direction, -PALM);
      out[side] = { position, direction, up: h.up?.clone().transformDirection(this.body.matrixWorld), grip: h.grip && this.body.quaternion.clone().multiply(h.grip) };
    }
    return out;
  }

  // Snur deg der hodet er, ikke rundt midten av stua.
  turnBody(angle) {
    const before = this.camera.position.clone().applyEuler(this.body.rotation);
    this.body.rotation.y += angle;
    const after = this.camera.position.clone().applyEuler(this.body.rotation);
    this.body.position.x += before.x - after.x;
    this.body.position.z += before.z - after.z;
  }

  // --- Hvert bilde ---

  // En feil i koden skal ikke fryse bildet foran øynene. Rommet tegnes likevel, og går det ikke over, kommer du til forsiden.
  turn(time) {
    const { renderer } = this;
    const [target, enabled] = [renderer.getRenderTarget(), renderer.xr.enabled];
    const now = performance.now();
    try {
      this.frame(time);
      this.wellAt = now;
    } catch (error) {
      this.wellAt ??= now;
      const what = String(error?.stack ?? error);
      if (!(this.slips ??= new Set()).has(what)) { this.slips.add(what); console.error(error); }
      if (!this.running) return;
      if (now - this.wellAt > GIVE_UP * 1000) { this.fall(error); return; }
      // Feilen kan ha kommet midt i et speil eller et annet lite bilde.
      renderer.xr.enabled = enabled;
      renderer.setRenderTarget(target);
      try { renderer.render(this.scene, this.camera); } catch { /* da står det forrige bildet */ }
    }
  }

  // Ut av spillet når det ikke går videre. Turen er lagret, så du fortsetter på den samme banen.
  fall(error) {
    this.running = false; // så ingen flere bilder prøver
    this.wellAt = null;
    const session = this.inVR ? this.renderer.xr.getSession() : null;
    if (session) session.end().catch(() => {}).then(() => this.onBroken(error));
    else {
      try { this.close(); } catch (more) { console.error(more); }
      this.onEnd();
      this.onBroken(error);
    }
  }

  // Bak Meta-menyen skal ikke hendene og det de holder ses, for menyen har sine egne.
  drawEmptyHanded() {
    const mine = this.inVR ? [this.me?.root, this.disguise?.root, this.bracelet?.root, ...Object.values(this.menu.rays), ...[...carried(this)].map(([, model]) => model)].filter((o) => o?.visible) : [];
    for (const o of mine) o.visible = false;
    try { this.renderer.render(this.scene, this.camera); } finally { for (const o of mine) o.visible = true; }
  }

  // Er begge kontrollerne borte, for eksempel tomme for strøm, venter spillet til en av dem er på igjen. Film og reiser går videre.
  missHands(delta) {
    if (!this.inVR) return false;
    const there = [...this.renderer.xr.getSession()?.inputSources ?? []].some((s) => s.handedness !== 'none');
    this.empty = there || this.trip || this.quest?.finale ? 0 : (this.empty ?? 0) + delta;
    if (this.empty > EMPTY && !this.handless) { this.handless = true; this.arms.letGo(); this.context?.suspend(); this.sayPlain('Pick up your controllers.', 1); this.note.material.opacity = 1; }
    if (there && this.handless) { this.handless = false; if (!this.asleep) this.context?.resume(); }
    return Boolean(this.handless);
  }

  // time er når bildet skal vises. Den går jevnt, mens klokka hopper litt etter hvor fort vi slipper til, og på skjerm ser man det når man går og snur seg.
  frame(time) {
    const now = this.inVR || !(Math.abs(time - performance.now()) < 100) ? performance.now() : time;
    const gap = Math.max(0, now - this.last) / 1000;
    const delta = Math.min(0.1, Math.max(0.001, gap)); // etter et hakk kan to bilder få samme tid, og gangen på skjerm deler på delta
    this.last = now;
    if (this.asleep) {
      this.meter?.rest();
      this.screening?.showBehind(true);
      this.drawEmptyHanded();
      return;
    }
    if (!this.readying && this.missHands(delta)) {
      this.meter?.rest();
      this.screening?.showBehind(true);
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.meter?.begin(now);
    if (this.readying) { this.prepare(now, delta); return; }
    this.count = (this.count ?? 0) + 1;
    if (now - (this.since ?? 0) > 1000) {
      this.fps = Math.round((this.count * 1000) / (now - (this.since ?? now - 1000)));
      this.count = 0;
      this.since = now;
    }
    this.step(delta);
    this.menu.update();
    this.quest.update(delta);
    this.fadeNote(delta);
    if (!this.running) return;
    this.counter?.frame(gap);
    this.mate.update(delta);
    this.together.update(delta);
    this.touches();
    this.traces.update(delta);
    this.pushGrass();
    if (LIGHT) thinFoes([...(this.monsters ?? []), ...(this.quest?.chapter?.horde?.foes ?? []).map((f) => f.m)], this.head);
    this.comfort.update(delta, this, Math.min(1, Math.max(this.carried ?? 0, this.trip ? 0 : this.dragged ?? 0)), this.inVR && !this.light ? setting('comfort') : 0);
    this.world.update(now / 1000, delta, this.head);
    this.atmosphere.update(delta, this.head);
    this.water.tint(this);
    this.world.arena?.follow(this, delta);
    if (!this.light) this.mist.update(delta, this.head);
    if (this.bane.sight) {
      this.walls ??= new BehindWalls(this.bane.sight, this.world.group, this.quest.group, this.quest.lobby?.group);
      if ((this.trip && !this.quest.finale?.indoors) || this.cold) this.walls.release(this); // i en film inne i rommene skjules det bak veggene som ellers
      else this.walls.update(delta, this.head);
    }
    const early = Boolean(this.quest.opening); // det er helt mørkt til startmenyen eller filmen er laget
    const board = Boolean(this.quest.finale?.board); // tavla og bladene dekker alt, så det bak tegnes ikke
    const { aside } = this; // den neste banen gjøres klar bak tavla, se regnskap.js
    const next = !early && (!this.behind || (this.quest.finale?.chosen ? this.behind.near : this.behind.done)) && this.quest.finale?.next;
    if (next) (this.beforehand ??= new Beforehand(this, next)).update(now, this.quest.finale.covered ? BESIDE : PLAYING);
    else if (this.beforehand && !this.travelling && this.trip?.kind !== 'kart') this.forget();
    if (early || this.quest.finale?.covered) {
      this.behind ??= new BehindMenu(this, this.late?.drawn);
      this.cold = false;
      if (!early && (!next || this.beforehand.done)) this.behind.update(now); // lobbyen kommer sist
    } else if (this.behind && this.quest.finale?.distant) {
      if (this.cold) { // noe nytt i filmen skal vises, og det er mørkt imens
        this.cold = false;
        this.readying = this.behind.first(this.quest.finale.unseen);
        this.prepare(now, 0);
        return;
      }
      this.behind.update(now);
    }
    if (aside?.update(now)) {
      this.late = aside;
      this.aside = aside.more() ? Object.assign(new Readying(this, aside), aside.calm && { calm: true, holds: Infinity }) : null;
    }
    if (this.cold && this.warmed === this.world && !(this.veil.visible && this.veil.material.opacity > 0.95)) { this.cold = false; this.arrivals.search(now); } // midt i spillet: litt om gangen
    if (this.cold && !aside && this.late?.more() && (this.passage.mesh.visible || (this.veil.visible && this.veil.material.opacity > 0.95))) {
      // Noe lages først når spillet på det nye stedet har begynt. Det gjøres klart på samme måte.
      this.readying = new Readying(this, this.late);
      this.late = null;
      this.prepare(now, 0);
      return;
    }
    if (this.cold && !aside) this.warm();
    this.screening.update(delta, this.head, this.trip?.kind === 'slutt' && !this.quest.finale?.indoors, this.quest.group);
    if (!aside && (!this.behind || this.behind.near)) this.arrivals.update(now);
    this.sound?.update(delta, this.head, this.forward, { ...(this.feeling = this.quest.mood()), day: this.world.sun.day, low: this.world.sun.low, alarm: this.light || this.trip?.kind === 'slutt' ? 0 : this.world.alarm }, crowned.set(0, 1, 0).transformDirection(this.camera.matrixWorld));
    this.voicing?.(delta);
    if (!early && (!this.trip || this.quest.finale?.mirrored)) {
      // Du ser aldri inn i to på én gang, for de henger i hvert sitt rom.
      for (const mirror of this.quest.lobby?.mirrors ?? []) mirror.reflect(this);
    }
    this.walls?.face(this);
    if (!this.light && !early && !board) this.around.update(this.world.group, this.head, delta, Boolean(this.trip));
    this.sharp.update(now, Boolean(this.trip || this.travelling));
    if (!this.inVR) this.onScreen.update(now, Boolean(this.trip || this.travelling));
    this.ahead.update(delta);
    this.waits.update(delta);
    this.meter?.draw();
    if (early || board) this.drawLittle(); else this.renderer.render(this.scene, this.camera);
    this.meter?.end();
  }

  // Er alt gjort klart bak tavla, trenger det ikke å tegnes en gang til. Det er et tungt bilde, og tavla ville stoppet.
  get prepared() { return Boolean(this.quest?.finale?.board && this.late && !this.late.short && !this.late.more()); }

  // Du er i tunnelen, og stedet den fører til, gjøres klart. Spillet der begynner først når det er ferdig.
  prepare(now, delta) {
    if (this.trip?.kind === 'kart') this.playTrip(delta);
    else if (this.passage.mesh.visible) this.passage.update(delta, this.head, 1, 0);
    this.mist.update(delta, this.head);
    shared.uTime.value = now / 1000; // klokka tunnelen og tåken går etter
    this.sharp.update(now, true);
    this.body.updateMatrixWorld(true); // du er alt flyttet til det nye stedet
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
    this.waits.update(delta);
    this.drawLittle();
    if (this.readying.update(now) && this.trip?.kind !== 'kart') { // en senere runde
      this.late = this.readying;
      this.readying = null;
    }
    this.meter?.end();
  }

  // Bare tunnelen, eller mørket med ildfluene, tegnes. Resten er ikke klart ennå.
  drawLittle() {
    const { scene, body, camera, quest } = this;
    const board = quest?.finale?.board ? quest.finale.sees ?? [quest.finale.mesh, quest.finale.leaves.group] : [];
    const shown = new Set([body, camera, this.passage.mesh, this.mist.mesh, this.veil, this.words, this.note, ...this.waits.shown, ...board]);
    const hidden = [scene, body, camera].flatMap((o) => o.children).filter((o) => o.visible && !shown.has(o));
    for (const o of hidden) o.visible = false;
    try { this.renderer.render(scene, camera); } finally { for (const o of hidden) o.visible = true; }
  }

  // Venter i mørket til lobbyen er klar, hvis den ikke ble det bak menyen. Svarer med sant så lenge det trengs.
  // Det som ble laget på forhånd, trengs ikke likevel.
  forget() {
    this.beforehand?.drop();
    this.beforehand = null;
  }

  waitsBehind() {
    const { behind } = this;
    if (!behind || behind.done) return false;
    behind.hurry();
    this.veil.visible = true;
    this.veil.material.opacity = 1;
    this.readying = behind;
    return true;
  }

  // Holder deg i tunnelen til work er ferdig. Det banen selv har satt i gang, får gå videre etterpå. Svarer med usant når du har gått ut imens.
  async inTunnel(trip, work) {
    const { trip: own, veil, words } = this;
    const [dark, much, told] = [veil.visible, veil.material.opacity, words.visible];
    this.trip = trip;
    this.readying = work;
    await work.done;
    if (this.readying !== work || this.journey !== trip) return false;
    this.readying = null;
    this.endTrip();
    this.trip = own;
    veil.visible = dark;
    veil.material.opacity = much;
    words.visible = told;
    return true;
  }

  // Slipper til ett bilde av tunnelen mens et kart settes opp, så den ikke stopper.
  async breathe(trip) {
    if (trip && !(await this.inTunnel(trip, new Breath()))) throw new Error('The game was closed on the way.');
  }

  // Tegner alt i rommet én gang til et lite bilde ingen ser. Da er flater, bilder og figurer klare i skjermkortet,
  // og spillet stopper ikke opp første gang du snur deg eller et monster dukker opp.
  warm() {
    this.cold = false;
    const { renderer, scene } = this;
    const changed = [];
    scene.traverse((o) => {
      if (o.userData.within) return; // tegnes av sammekall.js
      changed.push([o, o.visible, o.frustumCulled]);
      o.visible = true;
      o.frustumCulled = false;
    });
    const target = hiddenPicture(renderer);
    if (!this.prepared) {
      this.rehearse?.();
      drawHidden(renderer, scene, this.camera, target);
    }
    for (const [o, visible, culled] of changed) {
      o.visible = visible;
      o.frustumCulled = culled;
    }
    if (this.warmed !== this.world) this.pictures.tidy(scene, shared);
    this.warmed = this.world;
    this.late = null;
    this.arrivals.reset();
    target.dispose();
  }

  // Viser en beskjed foran spilleren. \n gir ny linje.
  // who er vennen som sier det mens Mango sitter i buret: 'pip', 'bo' eller 'kiki'.
  say(text, seconds = 3, who = null) {
    if (!this.inVR) {
      this.lastSaid = { text: text?.replace?.('Pull out the sword.', 'Stand by the sword\nto pull it out.'), who }; // på skjerm holder det å stå inntil
      text = worded(this.lastSaid.text);
    }
    if (!text || this.mate.holds(text, seconds, who)) return;
    if (!this.quest?.finale || this.trip?.free) seconds = Math.max(seconds, reading(text)); // i filmene bestemmer klippene
    this.mate.saying = text;
    if (this.mate.tell(this.notePen, voiceOf(text, this, who))) this.showNote(seconds);
    else this.sayPlain(text, seconds);
  }

  // Begynte du å bruke håndkontrollen, eller gikk du tilbake til tastene? Da skal beskjeden som står der, vise de rette knappene.
  reword() {
    if (!this.inVR) this.quest?.chapter?.relabel?.();
    if (this.inVR || !this.note.visible || !this.lastSaid?.text) return;
    const text = worded(this.lastSaid.text);
    if (text === this.mate.saying) return;
    this.mate.saying = text;
    if (this.mate.tell(this.notePen, voiceOf(text, this, this.lastSaid.who))) this.showNote(this.noteLeft); else this.sayPlain(text, this.noteLeft);
  }

  // Teksten uten noen som sier den: beskjeder fra selve spillet, og replikker fra andre.
  sayPlain(text, seconds) {
    const pen = this.notePen;
    pen.clearRect(0, 0, 1024, 256);
    pen.font = '700 58px ui-rounded, system-ui, sans-serif';
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.lineJoin = 'round';
    const lines = text.split('\n');
    // En mørk plate bak, så det går an å lese på lys bakgrunn også.
    const wide = Math.min(1000, Math.max(...lines.map((l) => pen.measureText(l).width))) + 76;
    const tall = lines.length * 76 + 30;
    pen.fillStyle = 'rgba(7, 8, 8, .62)';
    pen.beginPath();
    pen.roundRect(512 - wide / 2, 128 - tall / 2, wide, tall, 26);
    pen.fill();
    pen.lineWidth = 8;
    pen.strokeStyle = 'rgba(0, 0, 0, .7)';
    pen.fillStyle = '#ece6d4';
    lines.forEach((line, i) => {
      const y = 128 + (i - (lines.length - 1) / 2) * 76;
      pen.strokeText(line, 512, y, 1000);
      pen.fillText(line, 512, y, 1000);
    });
    this.showNote(seconds);
  }

  showNote(seconds) {
    this.note.material.map.needsUpdate = true;
    if (!this.note.visible) { this.note.material.opacity = 0; this.gaze = null; }
    this.noteLeft = seconds;
    this.note.visible = true;
  }

  fadeNote(delta) {
    if (!this.note.visible) return;
    if (this.light && !this.dimmed) this.noteLeft = Math.min(this.noteLeft, 0.2); // pausen skal ikke ha tekst og Mango foran seg
    this.dimmed = Boolean(this.light);
    this.noteLeft -= delta;
    this.note.material.opacity = Math.min(this.note.material.opacity + delta * 6, THREE.MathUtils.clamp(this.noteLeft * 2, 0, 1));
    // I brillene følger den blikket litt etter, i stedet for å sitte klistret til øynene.
    const now = this.camera.quaternion;
    if (this.wordsOn) { this.pin(this.wordsOn); return; }
    this.gaze ??= now.clone();
    if (this.inVR) this.gaze.slerp(now, 1 - Math.exp(-7 * delta));
    else this.gaze.copy(now);
    this.note.quaternion.copy(now).invert().multiply(this.gaze);
    // Midt i en kamp holder Mango seg til venstre, så monsteret foran deg ikke blir skjult.
    const fights = this.quest?.fight?.state === 'slag';
    const caption = this.inVR ? this.mate.caption : null;
    const aside = this.wordsAside; // [til siden, ned], når noe annet skal være midt i bildet
    const spot = this.spot ??= new THREE.Vector2(0, -0.28);
    const usual = this.inVR ? HIGH_VR : HIGH_WORDS; // omtrent to tredjedeler opp i bildet, over det du sikter på (Peder 31.12)
    const [side, low] = [fights ? -0.5 : aside?.[0] ?? 0, this.wordsAt ?? (fights ? usual : aside?.[1] ?? usual)];
    let [x, y] = [side, this.inVR && low < 0 ? low * RAISED : low];
    const free = this.seated || !(fights || aside || this.wordsAt !== undefined || caption || this.light);
    if (free) [x, y] = (this.room ??= new Room(this)).choose(delta, [x, y]);
    if (this.note.material.opacity < 0.2 && free) spot.set(x, y);
    else if (free || aside || spot.x) spot.set(THREE.MathUtils.damp(spot.x, x, 9, delta), THREE.MathUtils.damp(spot.y, y, 9, delta)); else spot.set(x, y);
    if (fights || (Math.abs(spot.x - x) < 0.01 && (!free || Math.abs(spot.y - y) < 0.01))) spot.set(x, y);
    // Flyr Mango foran deg mens den snakker, står teksten under den, like langt unna og like stor å lese.
    const deep = this.deep = caption ? THREE.MathUtils.damp(this.deep ?? 1.5, caption[2], 9, delta) : 1.5;
    if (caption) spot.set(THREE.MathUtils.damp(spot.x, caption[0], 14, delta), THREE.MathUtils.damp(spot.y, caption[1], 14, delta));
    this.note.scale.setScalar(deep / 1.5);
    if (caption) { this.note.quaternion.identity(); this.gaze.copy(now); }
    this.note.position.set(spot.x, spot.y, -1.5).multiplyScalar(deep / 1.5).applyQuaternion(this.note.quaternion);
    this.note.visible = this.noteLeft > 0;
  }

  // Teksten står fast på noe i rommet, som lerretet i kino.js, like stor å lese som ellers.
  pin(spot) {
    const { note, camera } = this;
    camera.updateWorldMatrix(true, false);
    spot.updateWorldMatrix(true, false);
    const there = new THREE.Matrix4().copy(camera.matrixWorld).invert().multiply(spot.matrixWorld);
    there.decompose(note.position, note.quaternion, new THREE.Vector3());
    note.scale.setScalar(note.position.length() / 1.5);
    this.gaze = null;
    note.visible = this.noteLeft > 0;
  }

  // Spillet er ferdig. Tilbake til menyen.
  finish() {
    if (this.inVR) {
      this.quest.finale?.dispose();
      this.quest.finale = null;
      this.renderer.xr.getSession().end();
      return;
    }
    this.close();
    this.onEnd();
  }

  // Introen er over, og du våkner på bordet i lobbyen.
  wake() {
    this.quest.finale?.dispose();
    this.quest.finale = null;
    this.veil.visible = false;
    const wakes = (then) => { this.veil.visible = false; this.quest.finale = new Waking(this, then); };
    if (!this.quest.lobby) this.up();
    else if (this.slept) wakes();
    else { // bare den første gangen: rommet, du våkner, og du hopper ned fra bordet
      this.slept = true;
      const rises = () => { this.quest.finale?.dispose(); this.quest.finale = new RiseFilm(this, () => this.up()); };
      this.quest.finale = new SleepFilm(this, () => wakes(rises));
    }
  }

  // Du er våken, står på gulvet foran speilet og kan styre selv.
  up() {
    this.quest.finale?.dispose();
    this.quest.finale = null;
    this.endTrip();
    this.place(this.quest.way?.stands ?? this.bane.start()); // første gang står du foran buret, se mangobur.js
    // Du ser samme vei som du gjorde på bordet, også om hodet er vridd i stua.
    if (this.inVR) {
      const look = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
      this.turnBody(-Math.atan2(-look.x, -look.z));
    }
    this.arrive(true);
    this.quest.greet();
  }

  // --- Låste portaler og andre kart ---

  nameOf(portal) { return `${this.bane.key ?? ''}:${portal.x},${portal.y}`; }

  isShut(portal) { return sealed(portal) || (Boolean(portal.locked) && !this.opened.has(this.nameOf(portal))); }

  // Kalles når gåten er løst. Åpner alle de låste portalene i kartet, eller bare dem med en bestemt farge.
  unlock(colour) {
    for (const t of this.bane.things) {
      if (t.type !== 'portal' || !this.isShut(t) || sealed(t) || (colour && t.colour !== colour)) continue;
      this.opened.add(this.nameOf(t));
      this.showOpen(t);
      // Du hører hvor porten er.
      const { sound } = this;
      if (t.to) setTimeout(() => sound.from('port', [(t.x + 0.5) * CELL, (this.bane.groundAt?.((t.x + 0.5) * CELL, (t.y + 0.5) * CELL) ?? 0) + 1.4, (t.y + 0.5) * CELL], { level: 0.7, rate: 0.8, reach: 9 }), 700);
    }
  }

  showOpen(portal) {
    this.world.openPortal(portal);
    this.humming.set(portal, this.sound.add('portal', [(portal.x + 0.5) * CELL, 1.4, (portal.y + 0.5) * CELL]));
  }

  // Banen begynner på nytt. Portalene som ikke var åpne da du kom hit, stenges igjen.
  relock(before) {
    for (const t of this.bane.things) {
      const name = this.nameOf(t);
      if (t.type !== 'portal' || !this.opened.has(name) || before.has(name)) continue;
      this.opened.delete(name);
      this.world.closePortal(t);
      this.sound.remove(this.humming.get(t));
      this.humming.delete(t);
    }
  }

  // Bytter kart mens det er mørkt. VR-økten fortsetter.
  async travel(trip) {
    const portal = trip.target;
    const from = this.bane;
    this.travelling = this.journey = trip;
    this.world.group.visible = false; // det er mørkt likevel, og da går byggingen raskere
    let late;
    try {
      await Promise.race([this.reach(trip), new Promise((_, fail) => { late = setTimeout(fail, TOO_LONG * 1000, new Error('It took too long.')); })]);
      this.travelled = true;
    } catch (error) {
      if (this.journey !== trip) return; // du har gått ut av spillet
      if (portal.mist) this.mist.lift(); // og så prøver den igjen, se kamp.js
      console.error(error);
      this.onTrouble(error);
      // Uten dette ble man hengende i tunnelen.
      if (this.running && this.bane === from) {
        this.travelling = null;
        this.world.group.visible = true;
        this.place(portal.again || portal.x === undefined ? this.bane.start() : this.front(portal)); // kom ikke fram, så du går ut igjen der du gikk inn
      } else if (!(await this.goBack(trip, from))) return;
      this.say('That did not load. Try again.', 8);
    } finally {
      clearTimeout(late);
      if (this.travelling === trip) this.travelling = null;
    }
    if (this.running) {
      const { trip: open } = this;
      const dressed = this.quest?.chapter?.dressed ?? this.quest?.studio?.ready; // våpen, kasser og aper som lages etter at banen er åpnet
      if (dressed && !(await this.inTunnel(trip, new Patience(dressed, DRESSES)))) return;
      const readying = new Readying(this);
      if (this.forehand) readying.drawn = this.forehand.drawn; // det er alt gjort klart
      this.forehand = null;
      // På vei til den neste banen telles det opp i mørket, se regnskap.js. Tavla vises med en gang, og banen gjøres klar bak den. Etterpå er tunnelen borte.
      if (this.bane !== from && !portal.wakes && !portal.mist && this.quest?.reckon(() => { this.trip = open; this.settleIn(portal, true, from); })) {
        this.aside = Object.assign(readying, { calm: true, pace: BESIDE, holds: Infinity });
        return;
      }
      if (this.quest?.opening && portal.film) { // filmen er et annet sted, så lobbyen kan vente til du ser på den
        this.behind = new BehindMenu(this, undefined, IN_FILM);
        this.cold = false;
      } else {
        if (!(await this.inTunnel(trip, readying))) return;
        this.late = readying;
      }
    }
    this.settleIn(portal, trip.plain, from);
  }

  // Du er framme, og det er mørkt.
  settleIn(portal, plain, from) {
    if (portal.wakes) {
      // Alt begynner på nytt, og de har tatt det du hadde med deg.
      this.resetSword?.({ owned: false, power: 0 });
      this.keepSkills?.([], []);
      this.wake();
    } else if (portal.mist) this.mist.lift(); // du står alt der, og ser det når tåken letter
    else if (portal.thrown) this.throwIn();
    else if (portal.film && this.bane !== from) return; // det er mørkt til filmen begynner, se oppdrag.js
    else if (portal.bed && this.bane !== from) this.wake();
    else if (this.quest?.between && this.bane !== from && !this.bane.sea) {
      // Filmen om stedet kommer først, i det samme mørket. Ellers så du banen et øyeblikk før den begynte.
      this.endTrip();
      this.quest.tell(true);
    } else if (this.quest?.between && this.bane !== from && this.bane.sea && this.travelled && !this.quest.finale) {
      // Du ser deg selv rulle ut av portalen først, og så faller du med egne øyne.
      this.endTrip();
      this.quest.finale = new TossedFilm(this, () => { this.trip = null; this.plunge(true, true); });
    } else this.arrive(plain);
  }

  // En ny UFO har tatt deg hjemme i jungelen. Du våkner på bordet i lobbyen igjen, uten introen.
  wakeInLobby() { this.whisk({ to: 'martins-kart', again: true, wakes: true }); }

  // Det er mørkt alt, og når det blir lyst, er du et annet sted. target er som en portal.
  whisk(target) {
    this.quest.finale?.dispose();
    this.quest.finale = null;
    this.startTrip('kart', target);
    this.trip.time = DARKNESS[0];
    this.veil.visible = true;
    this.veil.material.opacity = 1;
  }

  // Henter kartet en portal fører til, og åpner det.
  async reach(trip) {
    const portal = trip.target;
    const early = this.beforehand?.suits(portal) ? await this.beforehand.take() : null; // laget mens du lekte, se paaforhand.js
    this.forehand = early && { ...early, drawn: this.beforehand.drawn };
    if (early) this.beforehand = null; else this.forget();
    const next = early ? early.bane : portal.again && !this.bane.key ? this.bane : (this.quest?.visit?.key === portal.to && this.quest.visit.bane) || await loadMap(portal.to, portal); // tilbake fra en bonusverden er det det samme kartet
    // Fører en portal der tilbake hit, kommer man ut av den. Ellers begynner man på start.
    const back = !portal.again && !portal.dark && !next.single && this.bane.key && portal.to !== this.bane.key && next.things.find((t) => t.type === 'portal' && leadsBack(t, this.bane.key) && next.floorAt(t.x, t.y));
    if (back) next.arrival = this.front(back, next);
    if (this.trip !== trip) throw new Error('The game was closed on the way.');
    this.together.convoy.beside(next);
    await this.open(next);
  }

  // Det nye kartet gikk i stykker etter at det gamle var lukket. Da åpnes det gamle igjen.
  async goBack(trip, bane) {
    this.trip = this.travelling = trip;
    try {
      await this.open(bane);
      return true;
    } catch (error) {
      if (this.journey !== trip) return false;
      console.error(error);
      this.finish();
      return false;
    }
  }

  // Bildet blir mørkt, du flyttes, og så blir det lyst igjen. I et hull faller du først.
  startTrip(kind, target, why = 'You fell!') {
    if (kind === 'hull') this.write(why);
    // Gjennom en portal ser du tunnelen. Faller du, eller begynner alt på nytt, blir det bare mørkt.
    const plain = kind === 'hull' || Boolean(target?.again || target?.mist || target?.thrown || target?.dark);
    this.trip = { kind, target, time: 0, moved: false, speed: 0, plain, why };
    if (!plain) this.passage.start(this.head, this.forward, this.doorColour());
    if (!target?.mist && !target?.dark) this.sound?.once(plain ? 'fall' : 'gjennom');
  }

  // Fargen på portalen du nettopp gikk inn i.
  doorColour() {
    const near = this.bane.things.filter((t) => t.type === 'portal').sort((a, b) => Math.hypot((a.x + 0.5) * CELL - this.head.x, (a.y + 0.5) * CELL - this.head.z) - Math.hypot((b.x + 0.5) * CELL - this.head.x, (b.y + 0.5) * CELL - this.head.z))[0];
    return LAMP_COLOURS[near?.colour]?.rgb ?? [0.6, 0.3, 1];
  }

  // Du er framme, og det er bare det siste av turen igjen: det blir lyst.
  arrive(plain) {
    if (this.bane.sea && this.travelled) { this.plunge(plain); return; }
    this.trip = { kind: 'portal', target: null, time: plain ? DARKNESS[1] : TUNNEL[1] - 0.25, moved: true, speed: 0, plain };
    this.veil.visible = plain;
    this.veil.material.opacity = 1;
  }

  // Til havet kommer du høyt oppe i lufta. Et øyeblikk henger du der, og så faller du. Med tossed har du sett deg selv henge der alt, se stupfilm.js.
  plunge(plain, tossed = false) {
    const top = this.low;
    this.travelled = false;
    this.trip = { kind: 'stup', target: null, time: 0, speed: 0, plain, top, age: -1, hang: tossed ? 0 : HANG };
    this.low = top + DROP;
    this.plunging = new Plunge(this.scene, new THREE.Vector3(this.body.position.x, 0, this.body.position.z));
    this.veil.visible = true;
    this.veil.material.opacity = 1;
    this.passage.hide();
    this.sound?.once('fallvind');
  }

  // Dere kastes ned i arenaen, og lander i sanden så det støver.
  throwIn() {
    const top = this.low;
    this.trip = { kind: 'kast', target: null, time: 0, speed: 0, top };
    this.low = top + THROWN;
    this.veil.visible = true;
    this.veil.material.opacity = 1;
    this.sound?.once('fallvind');
  }

  crash(delta, trip) {
    trip.time += delta;
    this.veil.material.opacity = THREE.MathUtils.clamp(1 - trip.time / 0.35, 0, 1);
    this.veil.visible = this.veil.material.opacity > 0;
    trip.speed += GRAVITY * delta;
    this.low = Math.max(trip.top, this.low - trip.speed * delta);
    this.carried = Math.min(1, trip.speed / 8);
    if (this.low > trip.top) return;
    this.sound?.once('kroppsfall');
    this.shudder?.(1, 400);
    this.crowd?.slam({ x: this.head.x, z: this.head.z }, 2.4, 5); // bare støv
    this.world.arena?.react('tapt');
    this.endTrip();
  }

  fallIn(delta, trip) {
    trip.time += delta;
    this.veil.material.opacity = THREE.MathUtils.clamp(1 - trip.time / 0.35, 0, 1);
    this.veil.visible = this.veil.material.opacity > 0;
    if (trip.age < 0) {
      if (trip.time > trip.hang) trip.speed += GRAVITY * delta;
      this.low -= trip.speed * delta;
      this.carried = Math.min(1, trip.speed / 8);
      this.plunging.update(-1, this.low - trip.top);
      if (this.low > trip.top) return;
      trip.age = 0;
      this.sound?.once('plaskstor');
      this.shudder?.(1, 500);
      this.water.splash(this, this.head.x + this.forward.x * 0.4, 0, this.head.z + this.forward.z * 0.4, 1);
      trip.speed = 8;
    }
    // Vannet bremser deg, og du blir hengende noen meter nede i mørket.
    trip.age += delta;
    trip.speed *= Math.exp(-1.7 * delta);
    this.low -= trip.speed * delta;
    this.carried = Math.min(1, trip.speed / 8);
    this.plunging.update(trip.age, 0);
    if (trip.age < 2.6) return;
    this.endTrip();
  }

  endTrip() {
    this.plunging?.dispose();
    this.plunging = null;
    this.passage.hide();
    this.trip = null;
    this.carried = 0;
    this.veil.visible = this.words.visible = false;
  }

  playTrip(delta) {
    const trip = this.trip;
    if (trip.kind === 'slutt' || trip.kind === 'holdt') return; // romjageren flyr, se flukt.js, eller romvesenene har deg, se arrest.js
    if (trip.kind === 'kast') { this.crash(delta, trip); return; }
    if (trip.kind === 'stup') { this.fallIn(delta, trip); return; }
    const fell = trip.kind === 'hull';
    const [shut, open, done] = fell ? [0.65, 2.3, 3] : trip.plain ? DARKNESS : TUNNEL;
    trip.time += delta;
    if (fell && !trip.moved) {
      trip.speed += 9 * delta;
      this.low -= trip.speed * delta;
    }
    if (trip.time > shut && !trip.moved) {
      trip.moved = true;
      if (trip.kind === 'kart') this.travel(trip);
      else {
        if (fell && !trip.target?.saved) this.quest.lose(false, trip.why);
        this.place(trip.target);
      }
    }
    if (trip.kind === 'kart') trip.time = Math.min(trip.time, open); // mørkt til det nye kartet er klart
    const dark = trip.time < open ? trip.time / shut : 1 - (trip.time - open) / (done - open);
    const cover = THREE.MathUtils.clamp(dark, 0, 1);
    this.veil.visible = Boolean(fell || trip.plain) && !trip.target?.mist;
    this.veil.material.opacity = cover;
    if (!trip.plain) {
      // Ett blink når du går inn, og ett når du er framme. Det er alltid mer enn et sekund mellom dem.
      const blink = (at, wide) => Math.exp(-(((trip.time - at) / wide) ** 2));
      const flash = (trip.target ? blink(shut, 0.13) : 0) + (trip.kind === 'kart' ? 0 : blink(open + 0.12, 0.14));
      this.shake.update(delta, Math.min(1, 0.85 * cover + 0.5 * flash));
      // Du kan nettopp ha blitt flyttet, og da må tunnelen være med i det samme bildet.
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
      this.passage.update(delta, this.head, cover, flash * 0.9);
      this.shake.move(this.passage.mesh, 0.02, 0.05);
    }
    this.words.visible = fell && trip.time > shut && trip.time < open;
    if (trip.time >= done) this.endTrip();
  }

  // Har du gått inn i en portal eller ut over kanten på et hull?
  // aloft er sant når du flyr, henger i noe eller er midt i et hopp. Da faller du ikke i hullene.
  lookForTrips(x, z, aloft = false) {
    // I havet fyller porten hele åpningen mellom søylene, for der svømmer man inn i alle høyder.
    const [wide, tall] = this.bane.sea ? [1.9, 7] : [0.7, 3.4];
    const over = !aloft && [[-1, -1], [1, -1], [-1, 1], [1, 1]].every(([a, b]) => this.bane.holeAt(Math.floor((x + a * 0.15) / CELL), Math.floor((z + b * 0.15) / CELL)));
    if (over) {
      this.startTrip('hull', this.quest?.seized?.rescue ?? this.bane.start());
      return;
    }
    // Rygger du inn i porten bak deg, blir du ikke sendt av gårde. Du må gå inn i den med ansiktet først.
    let inside = null;
    if (this.strayed?.bane !== this.bane) this.strayed = { bane: this.bane, from: new Set() };
    for (const t of this.bane.things) {
      if (t.type === 'portal' && t.to && Math.hypot((t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z) > STRAYED) this.strayed.from.add(t);
      if (t.type !== 'portal' || t.gate || this.isShut(t) || this.head.y - groundOf(this.bane, (t.x + 0.5) * CELL, (t.y + 0.5) * CELL) > tall || Math.hypot((t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z) > wide) continue;
      if (t.to && this.quest?.seized?.busy) continue;
      if (t.to) {
        inside = t;
        if (isMode(this.bane.key) && this.quest.time < 12 && !this.strayed.from.has(t)) continue; // du er nettopp kommet, og skal ikke rett ut igjen
        const [px, pz] = [(t.x + 0.5) * CELL - x, (t.y + 0.5) * CELL - z];
        const ahead = px * this.forward.x + pz * this.forward.z > 0.1;
        if (this.reversing || (this.shy === t && !ahead)) { this.shy = t; continue; }
        if (isMode(this.bane.key) && t.to === 'martins-kart' && !this.lingers(t)) return;
        if (!(this.quest && leapsIn(this.quest, t))) this.startTrip('kart', t);
        return;
      }
      const other = this.bane.portalFrom(t);
      if (!other) continue;
      this.startTrip('portal', this.front(other));
      return;
    }
    if (!inside) this.shy = this.doorstep = null;
  }

  // Portalen hjem fra en modus står ofte rett bak deg når du kommer. Har du ikke vært borte fra den, må du bli stående litt, så ingen mister runden sin fordi de gikk feil.
  // Ellers virker den med en gang i brillene, og nesten med en gang på skjerm (Peder 28.12.2026).
  lingers(portal) {
    const { quest } = this;
    const back = this.strayed?.from.has(portal);
    if (back && this.inVR) return true;
    if (quest.chapter?.doorway > (this.inVR ? 1.5 : 4)) return true; // i Gun Ape PvP og Sandbox har du alt stått der, se gate() i gullape.js
    const now = quest.time;
    if (this.doorstep?.portal !== portal || now - this.doorstep.seen > 0.5) {
      this.doorstep = { portal, since: now };
      if (!back) this.say('Stay here to go home.', LINGER_HERE);
    }
    this.doorstep.seen = now;
    return now - this.doorstep.since > (back ? RUNS_BY : LINGER_HERE);
  }

  // Ruta foran portalen, med ryggen til den. Der kommer du ut.
  front(portal, bane = this.bane) {
    const turn = this.wayOut(portal, bane);
    const [dx, dy] = SIDES[turn];
    return { x: portal.x + dx, y: portal.y + dy, turn };
  }

  // Den valgte retningen hvis den er åpen, ellers den veien det er best plass.
  wayOut(portal, bane) {
    const views = SIDES.map(([dx, dy]) => bane.steps(portal.x, portal.y, dx, dy));
    return views[portal.turn] ? portal.turn : views.indexOf(Math.max(...views));
  }

  step(delta) {
    this.beat = delta; // så lenge siden forrige bilde
    if (!this.trip) this.rise();
    const move = new THREE.Vector2();
    let fast = false;
    if (this.inVR) {
      // Kameraet får riktig plass først når brillene har meldt fra hvor de er.
      if (!this.placed && this.camera.position.lengthSq() > 0) {
        this.placed = true;
        this.place(this.bane.start());
      }
      this.readControllers(move, delta);
      this.byStick = move.lengthSq() > 0;
    } else {
      this.pad.update();
      const down = (...codes) => codes.some((c) => this.keys.has(c));
      move.set(down('KeyD') - down('KeyA'), down('KeyS') - down('KeyW'));
      if (this.pad.active && (this.pad.x || this.pad.y)) move.set(this.pad.x, this.pad.y);
      if (move.lengthSq() > 1) move.normalize();
      const turn = this.seated ? 0 : down('ArrowLeft') - down('ArrowRight');
      if (this.pad.active && !this.seated) {
        this.camera.rotation.y += this.pad.turn * delta;
        this.camera.rotation.x = THREE.MathUtils.clamp(this.camera.rotation.x + this.pad.nod * delta, -1.45, 1.45);
      }
      this.spinRound(delta);
      const tilt = this.seated || (this.trip && !this.trip.free) ? 0 : down('ArrowUp') - down('ArrowDown'); // i filmene og cockpiten styrer pilene noe annet
      const [round, nod] = this.gait.look(delta, turn, tilt * setting('invert'));
      this.camera.rotation.y += round;
      if (nod) this.camera.rotation.x = THREE.MathUtils.clamp(this.camera.rotation.x + nod, -1.45, 1.45);
      fast = this.typing.running(move.lengthSq() > 0);
    }

    // I jungelen i starten styrer du selv, selv om det er en film.
    const free = Boolean(this.trip?.free);
    if (this.trip && !free) {
      move.set(0, 0);
      if (!this.light) this.playTrip(delta);
      if (this.trip?.kind === 'slutt') { // du sitter i romjageren
        this.body.updateMatrixWorld(true);
        this.head.setFromMatrixPosition(this.camera.matrixWorld);
        this.forward.set(0, 0, -1).transformDirection(this.camera.matrixWorld);
        this.held = this.readHands();
        this.arms.letGo();
        return;
      }
      this.body.position.y = this.low;
    }

    this.body.updateMatrixWorld(true);
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
    this.forward.set(0, 0, -1).transformDirection(this.camera.matrixWorld);
    standAt(this.head, delta);
    const still = this.light || (this.trip && !free) || this.stuck;
    // Kapittelet kan holde deg fast, som når du er vakt i mørket i Be a statue.
    if (!this.light && this.quest?.chapter?.steer?.(delta, move, fast)) {
      this.arms.letGo();
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
      this.forward.set(0, 0, -1).transformDirection(this.camera.matrixWorld);
      this.held = this.readHands();
      return;
    }
    const heading = Math.atan2(-this.forward.x, -this.forward.z);
    const wading = this.bane.waterAt(Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL));
    const swimming = this.swims = wading > 1;
    const flying = this.flying && !swimming && !this.trip;
    const surface = this.bane.groundAt?.(this.head.x, this.head.z) ?? 0;
    this.hurried = this.inVR && !still && !swimming && move.y < -0.85 && setting('comfort') < 2 ? (this.hurried ?? 0) + delta : 0;
    const hurry = 1 + (HURRY[0] - 1) * THREE.MathUtils.smoothstep(this.hurried, HURRY[1], HURRY[2]);
    const speed = (this.inVR ? CREEP[Number(setting('comfort') > 1)] * hurry : fast ? RUN : WALK) * (swimming ? 0.7 * (this.inVR ? 1.35 : this.me?.strokes?.surge ?? 1) : wading ? 0.6 : 1) * (this.webbed > 0 ? 0.45 : 1) * this.arms.boost * (this.quest?.chapter?.burden ?? 1) * delta;
    let dx = still ? 0 : (move.x * Math.cos(heading) + move.y * Math.sin(heading)) * speed;
    let dz = still ? 0 : (move.y * Math.cos(heading) - move.x * Math.sin(heading)) * speed;

    if (!this.inVR) {
      if (still || this.seated || flying) this.gait.stop();
      else { const { x, z } = this.gait.walk(delta, dx / delta, dz / delta, swimming); dx = x * delta; dz = z * delta; }
    }

    if (this.homing) { dx *= STEER; dz *= STEER; } // på vei mot neste sopp, se sprett.js

    if (swimming && !still) {
      // Med styrespaken og tastene svømmer du også dit du ser. På skjerm dukker du med C og stiger med V.
      const way = nose(this.forward, this.head.y > surface - 0.1, new THREE.Vector3());
      const level = Math.hypot(way.x, way.z);
      const climb = this.inVR ? 0 : this.keys.has('KeyV') - this.keys.has('KeyC');
      dx *= level;
      dz *= level;
      this.low -= way.y * move.y * speed;
      this.low += (climb * 1.2 + (this.inVR || climb || (move.y && way.y) ? 0 : 0.3)) * delta;
      // I bassengene flyter du opp av deg selv når du bruker stikka og ikke ser ned. Ellers kommer du ikke over kanten.
      if (this.inVR && !this.bane.sea && move.y < 0 && this.forward.y > -0.35) this.low += 0.6 * delta;
    }

    if (flying && !still) {
      // Du flyr dit du ser. På skjerm går V rett opp og C rett ned.
      const level = Math.hypot(this.forward.x, this.forward.z);
      const lift = this.inVR ? 0 : this.keys.has('KeyV') - this.keys.has('KeyC');
      dx *= level * FLYING;
      dz *= level * FLYING;
      this.low += (lift * 2 * delta) - this.forward.y * move.y * speed * FLYING;
    }

    const before = this.rushing;
    this.reversing = false;
    this.held = this.readHands();
    this.dragged = 0; // hvor fort du flyttes av noe annet enn dine egne armer
    const swung = this.slings?.update(delta, still || flying) ?? null;
    if (swung) { // du henger i et tau, og da er det tauet som bestemmer
      this.arms.letGo();
      this.fallSpeed = 0;
      this.gliding = null;
      dx = swung.x;
      dz = swung.z;
      this.low += swung.y;
    } else if (still || flying) this.arms.letGo();
    else if (this.inVR) {
      const palms = {};
      for (const [side, h] of Object.entries(this.held)) {
        const palm = h.position.clone().addScaledVector(h.direction, PALM);
        const { sofa, arcade, toys } = this.quest?.lobby ?? {};
        const pets = this.quest?.lobby?.pets ?? this.quest?.chapter?.pets; // hånda klapper dyret, den drar deg ikke bortover
        if (!sofa?.near(palm) && !arcade?.near(palm) && !toys?.pong.plays(side) && !pets?.near?.(palm)) palms[side] = palm; // racketen skal ikke dra deg bortover når du slår lavt
      }
      // Et høyt monster drar seg fram som apen, med gulvet like langt under skuldrene. Ellers nådde ikke hendene ned.
      const up = this.upAt(this.head.x, this.head.z);
      const pull = this.arms.update(delta, this.bane, {
        palms, eyes: this.camera.position, matrix: up ? sunk.copy(this.body.matrixWorld).setPosition(this.body.position.x, this.body.position.y - up, this.body.position.z) : this.body.matrixWorld, turn: this.body.rotation.y, head: up ? bowed.copy(this.head).setY(this.head.y - up) : this.head,
        look: this.forward, low: this.low - up, standing: this.tall,
        squeeze: { L: this.clutch('L'), R: this.clutch('R') }, surface: swimming ? surface : null, busy: move.lengthSq() > 0, base: this.baseAt(this.head.x, this.head.z) - up, jump: this.jumping > 0,
        grounded: !swimming && this.low <= this.baseAt(this.head.x, this.head.z) + 0.04,
      });
      this.jumping = this.arms.leapt ? 0 : Math.max(0, (this.jumping ?? 0) - delta);
      this.buzz();
      dx += pull.x;
      dz += pull.z;
      this.low += pull.y;
    }

    if (this.gliding && !swung) {
      if (still || swimming || !this.fallSpeed) this.gliding = null;
      else { dx = dx * (this.bane.leaps ? 0.8 : 0.5) + this.gliding.x * delta; dz = dz * (this.bane.leaps ? 0.8 : 0.5) + this.gliding.z * delta; }
    }

    this.reversing = !swimming && !swung && dx * this.forward.x + dz * this.forward.z < -0.3 * Math.hypot(dx, dz) - 0.001;
    this.leans = !still && move.y < -0.3; // framover, med W eller stikka
    if (this.inVR || still || flying || swung || this.seated) this.ledging = null;
    else {
      this.ledging ??= this.findLedge(delta, dx, dz, move, swimming);
      if (this.clung && move.y < 0) { dx = dz = 0; this.gait.stop(); } // du klatrer rett opp til du når kanten
    }
    const [fromX, fromZ] = [this.head.x, this.head.z];
    const fixed = this.seated ? { x: this.head.x, z: this.head.z } : this.ledging ? this.ledgeStep(delta) : this.glide(dx, dz);
    if (swung) this.slings.bump(Math.abs(fixed.x - this.head.x - dx) > 0.001, Math.abs(fixed.z - this.head.z - dz) > 0.001);
    // Traff du noe, mister du bare farten rett inn i det. Langs veggen og rundt stammen fortsetter du.
    // På vei mot en sopp eller et dekk beholder du alt, ellers falt du rett ned midt i hoppet.
    const [offX, offZ] = [fixed.x - this.head.x - dx, fixed.z - this.head.z - dz];
    const off = Math.hypot(offX, offZ);
    if (!this.inVR && !this.homing && !this.ledging) this.gait.hit(offX, offZ);
    this.pushing = off > 0.6 * Math.hypot(dx, dz) && !this.ledging ? (this.pushing ?? 0) + delta : 0; // så lenge har du gått rett mot noe
    if (swung) this.gait.stop();
    this.moved = Math.hypot(fixed.x - this.head.x, fixed.z - this.head.z) / delta;
    if (!this.homing && off > 0.001) {
      const { velocity } = this.arms;
      const into = Math.min(0, (velocity.x * offX + velocity.z * offZ) / off);
      velocity.x -= (into * offX) / off;
      velocity.z -= (into * offZ) / off;
    }
    this.body.position.x += fixed.x - this.head.x;
    this.body.position.z += fixed.z - this.head.z;
    const aimed = this.low;
    if (flying && !still) this.hover(delta, fixed);
    else if (swung) this.dangle(fixed);
    else if (this.ledging) this.ledgeRise(delta);
    else if (!still) this.settle(delta, fixed, swimming);
    this.slings?.draw();
    this.falls(before, still || flying || swimming);
    if (!still) this.dragged = (flying ? 0.8 : EDGES[Number(setting('comfort') > 1)]) * Math.min(1, move.length()) + Math.min(1, this.rushing / 6);
    // Farten i et tau, og i lufta rett etterpå.
    if (!still && (swung || this.arms.flung)) this.dragged = Math.max(this.dragged, 0.7 * Math.min(1, (this.slings?.held?.speed ?? this.arms.velocity).length() / 6));
    // Kom du ikke dit armene ville, flytter taket seg med.
    const { arms } = this;
    arms.blocked = arms.climbing && (Math.hypot(fixed.x - this.head.x - dx, fixed.z - this.head.z - dz) > 0.002 || Math.abs(this.low - aimed) > 0.002);
    this.body.position.y = this.low;
    this.body.updateMatrixWorld(true);
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
    if (swimming && !still) this.squeeze(delta);
    if (this.trip?.kind === 'stup') this.water.feel(delta, this);
    if (!still) {
      this.water.feel(delta, this);
      if (!this.trip && !flying && !swung && (swimming || Math.abs(this.low - this.baseAt(fixed.x, fixed.z)) < 0.05)) this.menu.walked(fixed);
      this.menu.pushes(delta, move.length() > 0.5 && !swung && !this.seated, Math.hypot(fixed.x - fromX, fixed.z - fromZ));
      if (!free) this.lookForTrips(fixed.x, fixed.z, this.slings?.hanging || this.low > this.baseAt(fixed.x, fixed.z) + (flying ? 0.3 : 0.12));
    }
  }

  // Det under vann er fast. Hodet og brystet er hver sin kule som skyves ut igjen. shoved er noe levende som dytter deg.
  squeeze(delta) {
    const { massive } = this.bane;
    const { velocity } = this.arms;
    const was = this.head.clone();
    const at = was.clone();
    const shove = this.shoved?.(at, BODY, delta);
    if (massive) {
      const hit = massive.push(at, BODY);
      const chest = at.clone();
      chest.y -= CHEST;
      const from = chest.clone();
      const low = massive.push(chest, BODY);
      if (low) at.add(chest.sub(from));
      this.slip(at, hit || low, delta);
    }
    const off = at.clone().sub(was);
    if (off.lengthSq() < 1e-8) return;
    const fixed = this.collide(at.x, at.z);
    this.body.position.x += fixed.x - was.x;
    this.body.position.z += fixed.z - was.z;
    const bed = groundOf(this.bane, fixed.x, fixed.z) + BED;
    this.low += Math.max(at.y, Math.min(bed, was.y)) - was.y;
    this.body.position.y = this.low;
    this.body.updateMatrixWorld(true);
    this.head.setFromMatrixPosition(this.camera.matrixWorld);
    // Du mister farten inn i det du traff, og glir videre langs det.
    if (!shove) velocity.addScaledVector(off.normalize(), -Math.min(0, velocity.dot(off)));
  }

  // Står du og svømmer rett mot et ribbein eller en stein, glir du sakte til den siden der det er fritt videre.
  slip(at, hit, delta) {
    const { massive } = this.bane;
    this.wedged = THREE.MathUtils.clamp((this.wedged ?? 0) + (hit ? delta : -0.5 * delta), 0, 1);
    if (this.wedged < 0.5) { this.slipWay = null; return; }
    if (!hit && !this.slipWay) return;
    this.slipLook = (this.slipLook ?? 0) - delta;
    if (this.slipLook <= 0) {
      this.slipLook = 0.4;
      const side = new THREE.Vector3(-this.forward.z, 0, this.forward.x).normalize();
      const up = side.clone().cross(this.forward);
      this.slipWay = null;
      for (const far of [0.5, 0.9, 1.4]) {
        for (let i = 0; i < 8 && !this.slipWay; i++) {
          const way = side.clone().multiplyScalar(Math.cos(i * Math.PI / 4)).addScaledVector(up, Math.sin(i * Math.PI / 4));
          const beside = at.clone().addScaledVector(way, far);
          if (massive.sees(at, beside) && massive.sees(beside, beside.clone().addScaledVector(this.forward, 2))) this.slipWay = way;
        }
        if (this.slipWay) break;
      }
    }
    if (this.slipWay) at.addScaledVector(this.slipWay, SLIP * delta);
  }

  // Hvor fort du faller, i meter i sekundet. Når det tar slutt, har du landet. Bildet ristes aldri av det.
  falls(before, calm) {
    const now = calm ? 0 : this.inVR ? Math.max(0, -this.arms.velocity.y) : this.fallSpeed ?? 0;
    this.rushing = now > 1.5 ? now : 0;
    if (!calm && before > 3 && now < 1 && !this.arms.climbing) this.landed(before);
  }

  // Et tungt dunk. Høyden koster ingenting.
  landed(speed) {
    if (!this.inVR) this.gait.landed(speed);
    const heavy = THREE.MathUtils.clamp((speed - 3) / 7, 0, 1);
    const { atmos } = this.sound ?? {};
    if (atmos?.wild) { // i den store jungelen hører du hva du lander på, og dyrene hører deg
      const { x, y, z } = this.head;
      const high = y - 1.4 > (this.bane.earth?.(x, z) ?? -99) + 0.9;
      this.sound.from(high ? 'gren-land' : 'mose-land', [x, y - 1.1, z], { level: 0.6 + 0.5 * heavy, rate: 1.04 - 0.16 * heavy + 0.06 * Math.random(), reach: 3 });
      if (heavy > 0.3) this.sound.from('kroppsfall', [x, y - 1.1, z], { level: 0.35 + 0.7 * heavy, rate: 0.95 - 0.2 * heavy, reach: 3 });
      atmos.wild.startle(this.head, heavy);
    } else this.sound?.from('kroppsfall', [this.head.x, this.head.y - 1.1, this.head.z], { level: !this.inVR && speed < 3.8 ? 0.3 : 0.7 + 1.6 * heavy, rate: 1.05 - 0.25 * heavy, reach: 3 });
    this.shudder?.(0.45 + 0.55 * heavy, 120 + 200 * heavy);
  }

  // Når du flyr, stopper bare gulvet og taket deg.
  hover(delta, at) {
    const eyes = this.camera.position.y;
    const bottom = this.baseAt(at.x, at.z);
    const roof = Math.max(bottom, this.bane.headroomAt(at.x, at.z) - 0.2 - eyes);
    this.low += (THREE.MathUtils.clamp(this.low, bottom, roof) - this.low) * Math.min(1, delta * 12);
    this.arms.velocity.set(0, 0, 0);
    if (!this.inVR) { this.camera.position.y += (EYES - eyes) * Math.min(1, delta * 14); this.gait.offset = 0; }
  }

  // På skjerm: noe å klatre på rett foran deg.
  holdNear() {
    if (!this.bane.holdAt) return null;
    const flat = Math.hypot(this.forward.x, this.forward.z) || 1;
    for (const d of [0.35, 0.55]) for (const y of [-0.45, 0, 0.2]) {
      const hold = this.bane.holdAt(this.head.x + this.forward.x / flat * d, this.head.y + y, this.head.z + this.forward.z / flat * d);
      if (hold) return hold;
    }
    return null;
  }

  // Når du henger i et tau, er det bare gulvet og taket som stopper deg.
  dangle(at) {
    const eyes = this.camera.position.y;
    const bottom = this.baseAt(at.x, at.z);
    if (this.low < bottom) this.slings.land();
    this.low = Math.max(bottom, Math.min(this.low, Math.max(bottom, this.bane.headroomAt(at.x, at.z) - 0.15 - eyes)));
    if (!this.inVR) { this.camera.position.y += (EYES - eyes) * 0.2; this.gait.offset = 0; }
  }

  // Det du kan klatre i der du står, på skjerm. En stokk på bakken hopper du over.
  get climbable() {
    const trunk = trunkAt(this.bane, this.head.x, this.head.y - 1.1, this.head.z, 0.5);
    return (trunk?.log ? null : trunk) ?? this.holdNear();
  }

  // Et trykk på mellomrom er alltid et hopp. Holder du tasten inne ved noe du kan klatre i, griper du det og klatrer til du slipper.
  clings(delta, swimming) {
    const down = this.keys.has('KeyV');
    this.gripped = down ? (this.gripped ?? 0) + delta : 0;
    const hold = down && !swimming && !this.seated && this.climbable;
    if (!hold) return false;
    if (this.clung) return true;
    if (this.gripped < GRIPS || this.fallSpeed < -RISES) return false; // først hoppet, så grepet
    return hold.r === undefined || (hold.x - this.head.x) * this.forward.x + (hold.z - this.head.z) * this.forward.z > 0; // stammer bak deg griper du ikke
  }

  // Svarer som om du var så mye høyere oppe. Banene regner ut gulv, tak og vegger fra hvor øynene dine er.
  asIf(up, f) {
    const { head, body } = this;
    const [eyes, feet] = [head.y, body.position.y];
    head.y += up;
    body.position.y += up;
    try { return f(); } finally { head.y = eyes; body.position.y = feet; }
  }

  // Høyden på brygga du svømmer inntil, eller null.
  shoreAhead() {
    const { bane, head: { x, y, z }, forward } = this, long = Math.hypot(forward.x, forward.z) || 1;
    if (!bane.floorFor || !this.leans) return null;
    const top = bane.floorFor(x + (forward.x / long) * 0.6, z + (forward.z / long) * 0.6, y + 0.7);
    return top > this.low + 0.3 && top < this.low + 1.3 && !(top < y - 0.6) ? top + 0.02 : null;
  }

  // På skjerm: er det en kant foran deg som du når, drar du deg opp på den av deg selv. Svarer med veien dit, eller null.
  findLedge(delta, dx, dz, move, swimming) {
    const { gait, clung } = this;
    const going = move.lengthSq() > 0.1 && Math.hypot(dx, dz) + (this.pushing ?? 0) > 0.001;
    if (clung ? move.y > 0 : !going || (swimming && this.under)) return null;
    const aloft = !clung && !swimming && gait.airborne;
    const walks = !clung && !swimming && !aloft;
    if (walks && !(this.pushing > LEANS)) return null;
    const reach = clung ? (move.y < 0 ? LEDGE.hopp : LEDGE.klatrer) : aloft ? LEDGE.hopp : swimming ? LEDGE.vann : LEDGE.gaar;
    const way = Math.atan2(-this.forward.x, -this.forward.z);
    const [side, on] = clung || !going ? [0, -1] : [move.x, move.y];
    const [mx, mz] = [side * Math.cos(way) + on * Math.sin(way), on * Math.cos(way) - side * Math.sin(way)];
    const long = Math.hypot(mx, mz) || 1;
    const [ux, uz] = [mx / long, mz / long];
    const rising = Math.max(0, -(this.fallSpeed || 0));
    const least = this.low + Math.max(0.2, aloft ? (rising * rising) / (2 * GRAVITY * (this.arms?.pull ?? 1)) : 0); // kommer du opp med hoppet alene, får du gjøre det
    const safe = this.lastSafe;
    let { x, z } = this.head, out = null;
    const ahead = (up) => this.asIf(up, () => {
      const steps = [];
      let at = { x, z };
      for (let i = 1; i <= (out ? 9 : 5); i++) {
        const to = this.collide(at.x + ux * 0.2, at.z + uz * 0.2);
        const [sx, sz] = [to.x - at.x, to.z - at.z];
        if (sx * ux + sz * uz < 0.13) break;
        at = { x: to.x, z: to.z };
        steps.push({ ...at, y: this.baseAt(at.x, at.z), roof: this.bane.headroomAt(at.x, at.z) });
      }
      return steps;
    });
    const fits = (s) => s.roof - s.y > EYES + 0.15 && !(this.bane.waterAt(Math.floor(s.x / CELL), Math.floor(s.z / CELL)) > 1); // vannflaten er ikke en kant, ellers kom du aldri under den
    try {
      const flat = ahead(0);
      const roofed = (up, a, b) => this.asIf(up, () => this.bane.headroomAt(a, b)) < this.low + up + EYES + 0.05;
      let most = reach;
      if (clung && roofed(0.2, x, z)) { // du henger under noe som stikker ut, så du svinger deg litt ut først
        out = [0.35, 0.6, 0.85].map((d) => ({ x: x - ux * d, z: z - uz * d })).find((o) => { const c = this.collide(o.x, o.z); return Math.hypot(c.x - o.x, c.z - o.z) < 0.05 && !roofed(0.9, o.x, o.z); });
        if (!out) return null;
        ({ x, z } = out);
        most = LEDGE.heng;
      }
      for (let up = 0.2; up <= most + 0.01; up += 0.16) {
        if (roofed(up, x, z)) break;
        const steps = ahead(up);
        let i = steps.findIndex((s) => s.y > least && s.y <= this.low + Math.min(most, up + 0.1) && fits(s));
        if (i >= 0) {
          if (steps[i + 1] && Math.abs(steps[i + 1].y - steps[i].y) < 0.15 && fits(steps[i + 1])) i++; // litt inn på den, så du ikke står på tærne
          return this.ledgePath(steps[i], steps[i].y, out);
        }
        // Noe smalt i veien, med gulv på den andre siden.
        const last = steps.at(-1);
        if (!walks && up <= LEDGE.over && flat.length < 2 && steps.length === 5 && fits(last) && last.y > this.low - 1.2 && last.y <= this.low + 0.2) return this.ledgePath(last, this.low + up);
      }
      return null;
    } finally { this.lastSafe = safe; }
  }

  ledgePath(to, top, out = null) {
    const from = { x: this.head.x, y: this.low, z: this.head.z };
    return { from, out, to: { x: to.x, y: top, z: to.z }, t: 0, time: (out ? 0.35 : 0.2) + 0.24 * Math.max(0, top - from.y) + 0.1 * Math.hypot(to.x - from.x, to.z - from.z) };
  }

  // Først opp, så inn over kanten.
  ledgeStep(delta) {
    const { from, to, out, time } = this.ledging;
    const t = this.ledging.t = Math.min(1, this.ledging.t + delta / time);
    const k = THREE.MathUtils.smoothstep(t, 0.3, 1);
    const via = (axis) => { const at = out ? from[axis] + (out[axis] - from[axis]) * THREE.MathUtils.smoothstep(t, 0, 0.3) : from[axis]; return at + (to[axis] - at) * k; };
    return { x: via('x'), z: via('z') };
  }

  ledgeRise(delta) {
    const { from, to, out, t, time } = this.ledging;
    this.low = from.y + (to.y - from.y) * THREE.MathUtils.smoothstep(t, out ? 0.12 : 0, 0.75);
    this.fallSpeed = 0;
    this.clung = this.gait.airborne = false;
    this.gait.climb = 0;
    this.gripped = 0;
    this.gait.stop();
    this.camera.position.y += (EYES - this.camera.position.y) * Math.min(1, delta * 14);
    this.gait.offset = 0;
    if (t < 1) return;
    const far = Math.hypot(to.x - from.x, to.z - from.z) || 1; // farten blir med videre
    this.gait.x = ((to.x - from.x) / far) * Math.min(WALK, far / time);
    this.gait.z = ((to.z - from.z) / far) * Math.min(WALK, far / time);
    this.gait.landed(2.2);
    this.lastSafe = { x: to.x, z: to.z };
    this.ledging = null;
  }

  // Holder kroppen over bakken og under taket.
  settle(delta, at, swimming) {
    const bottom = this.baseAt(at.x, at.z);
    const slow = Math.min(1, delta * 12);
    if (!this.inVR) {
      const trunk = this.clings(delta, swimming);
      if (trunk && !this.clung) this.gait.climb = Math.max(0, -(this.fallSpeed || 0)); // farten fra hoppet blir med
      this.clung = trunk;
      const over = this.low - bottom;
      const falling = !swimming && !trunk && (this.fallSpeed < 0 || over > (this.fallSpeed ? 0 : 0.35)); // små kanter og bakker går du mykt ned
      this.fallSpeed = falling ? Math.min(FALLS, (this.fallSpeed || 0) + GRAVITY * (this.arms?.pull ?? 1) * delta) : 0;
      if (swimming) {
        const deck = this.keys.has('KeyV') && this.shoreAhead();
        if (deck) this.low = Math.min(deck, this.low + CLIMB * delta); // du heiser deg opp på en brygge eller en flåte
        else this.float(delta, at, bottom);
        const roof = this.bane.headroomAt(at.x, at.z) - 0.15 - EYES; // under en brygge er det brygga som er taket
        if (this.low > roof) this.low = Math.max(roof, this.low - HOIST * delta);
      } else if (trunk && !trunk.log) this.low = Math.min(this.low + this.gait.climbing(delta, true, CLIMB) * delta, Math.max(this.low, this.bane.headroomAt(at.x, at.z) - 0.15 - EYES));
      else if (falling) {
        this.low = Math.max(bottom, this.low - this.fallSpeed * delta);
        if (this.fallSpeed < 0) this.low = Math.min(this.low, Math.max(bottom, this.bane.headroomAt(at.x, at.z) - 0.15 - EYES));
        if (this.low === bottom) this.fallSpeed = 0;
      } else this.low += (bottom - this.low) * Math.min(1, delta * 7);
      if (!trunk) this.gait.climbing(delta, false);
      // Hoppet er et ordentlig hopp, og høyere på kart der man må over kløfter. I brillene gjør du det selv.
      const grounded = !swimming && !this.seated && !trunk && !this.fallSpeed && Math.abs(this.low - bottom) < 0.35;
      this.gait.airborne = !swimming && !trunk && !grounded;
      if (this.gait.jumps(delta, this.keys.has('KeyV'), grounded, swimming || trunk || this.fallSpeed < 0)) {
        this.fallSpeed = -(this.bane.leaps ? LEAP : SPRING) * Math.sqrt(this.arms?.spring ?? 1);
        this.jumps = (this.jumps ?? 0) + 1;
        this.gliding = null; // farten du løp med, blir med i hoppet
        this.gait.airborne = true;
      }
      // Du dukker med C.
      const calm = this.camera.position.y - this.gait.offset;
      const goal = EYES - (!swimming && this.keys.has('KeyC') ? 0.35 : 0);
      this.camera.position.y = calm + (goal - calm) * Math.min(1, delta * 14) + this.gait.sway(delta, this.moved ?? 0, grounded);
      return;
    }
    // Setter eller reiser du deg i stua, finner spillet rolig den nye høyden din.
    const off = this.camera.position.y - this.tall;
    // Det gjelder også når en annen får brillene. Har den først begynt, går den helt fram. Er du gjemt i kassen, venter den.
    this.ducking = Math.max(0, (this.ducking ?? 0) - delta);
    if (this.ducking || Math.abs(off) < 0.03) this.fitting = false;
    this.sinking = Math.abs(off) > 0.3 && !this.ducking ? this.sinking + delta : 0;
    if (this.sinking > 1.5) this.fitting = true;
    if (this.fitting) this.tall = Math.max(0.3, this.tall + Math.sign(off) * Math.min(Math.abs(off), delta * 0.4));
    if (swimming) this.float(delta, at, bottom);
    else if (this.low <= bottom) {
      const up = bottom - this.low;
      if (this.arms.climbing && up < 0.2) this.low = bottom;
      else this.low += up > 0.35 && this.head.y > bottom + this.standing - EYES ? Math.min(up * slow, HOIST * delta) : up * slow; // er hodet oppe, løftes du rolig
      if (this.arms.velocity.y < -3) this.low = bottom; // lander du, stopper du på bakken og ikke under den
      this.arms.rest();
    }
    const roof = this.bane.headroomAt(at.x, at.z) - 0.15;
    if (this.low + this.camera.position.y > roof) {
      this.low = swimming ? Math.max(roof - this.camera.position.y, this.low - HOIST * delta) : roof - this.camera.position.y; // under en brygge dukker du rolig
      this.arms.velocity.y = Math.min(0, this.arms.velocity.y);
    }
  }

  // Holder deg mellom bunnen og vannflaten. top er høyden der du flyter.
  float(delta, at, top) {
    const { velocity } = this.arms;
    const eyes = this.camera.position.y;
    const cell = [Math.floor(at.x / CELL), Math.floor(at.z / CELL)];
    const lid = this.bane.airAt && !this.bane.airAt(...cell);
    const high = lid ? (this.bane.groundAt?.(at.x, at.z) ?? 0) - LID - eyes : top;
    if (this.low > high && !this.arms.propped && !this.arms.climbing) {
      if (!this.inVR && !lid && this.low - high > 0.4) { // på skjerm faller du også ut over vannet som i luft
        this.plummet = Math.min(FALLS, (this.plummet ?? 0) + GRAVITY * delta);
        this.low = Math.max(high, this.low - this.plummet * delta);
        return;
      }
      this.plummet = 0;
      if (!this.inVR || lid) this.low += (high - this.low) * Math.min(1, delta * 5);
      else if (velocity.y > 1 || this.low - high > 0.06) return; // du drar deg opp eller slenger deg ut av vannet, og faller ned igjen som i luft
      else if (velocity.y >= 0) this.low = high;
      velocity.y = Math.min(0, velocity.y);
    }
    const bed = groundOf(this.bane, at.x, at.z) + BED - eyes;
    if (this.low < bed) {
      this.low = bed;
      velocity.y = Math.max(0, velocity.y);
    }
  }

  // Flytter deg så langt. Henger bildet, eller har du stor fart, deles veien opp, ellers kunne ett langt steg havne på den andre siden av en vegg.
  glide(dx, dz) {
    const parts = Math.min(12, Math.ceil(Math.hypot(dx, dz) / STRIDE)) || 1;
    let at = this.head;
    for (let i = 0; i < parts; i++) at = this.collide(at.x + dx / parts, at.z + dz / parts);
    return at;
  }

  // Dytter deg ut av vegger. Hemmelige vegger slipper deg gjennom.
  collide(x, z) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    // Under vann er bassengkanten en vegg. Den kommer litt gradvis, så du ikke rykker til når du dukker inntil den.
    const sides = this.under ? BODY * Math.min(1, this.water.time * 2) : 0;
    // Og oppe i et lufthull er det vegg der lokket begynner.
    const above = this.bane.waterAt(cx, cz) > 1 ? BODY * THREE.MathUtils.clamp((this.head.y + 0.38) / 0.3, 0, 1) : 0;
    const lid = (i, j) => this.bane.airAt(i, j);
    const step = (i, j) => !this.bane.abyss && groundOf(this.bane, (i + 0.5) * CELL, (j + 0.5) * CELL) > this.head.y - 0.3;
    const push = (ax, az, bx, bz, reach) => {
      const lx = bx - ax;
      const lz = bz - az;
      const t = lx || lz ? THREE.MathUtils.clamp(((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz), 0, 1) : 0;
      const ox = x - ax - lx * t;
      const oz = z - az - lz * t;
      const d = Math.hypot(ox, oz);
      if (d >= reach || d === 0) return;
      x += (ox / d) * (reach - d);
      z += (oz / d) * (reach - d);
    };
    const walls = [...this.bane.wallsAt?.(x, z, this.head.y) ?? [], ...this.quest?.way?.fences ?? []]; // buret og feltet i døra i lobbyen
    for (let round = 0; round < 2; round++) {
      for (let j = cz - 1; j <= cz + 2; j++) {
        for (let i = cx - 1; i <= cx + 2; i++) {
          const corner = this.bane.cornerAt(i, j);
          if (corner) {
            const [[ax, az], [bx, bz]] = corner % 2 ? [[0, 1], [1, 0]] : [[0, 0], [1, 1]];
            push((i + ax) * CELL, (j + az) * CELL, (i + bx) * CELL, (j + bz) * CELL, BODY);
          }
          const v = this.bane.edge(true, i, j);
          const h = this.bane.edge(false, i, j);
          if (v === 1 || v === 3) push(i * CELL, j * CELL, i * CELL, (j + 1) * CELL, BODY + (v === 1 ? 0.1 : 0));
          if (h === 1 || h === 3) push(i * CELL, j * CELL, (i + 1) * CELL, j * CELL, BODY + (h === 1 ? 0.1 : 0));
          if (above && !v && lid(i, j) !== lid(i - 1, j)) push(i * CELL, j * CELL, i * CELL, (j + 1) * CELL, above);
          if (above && !h && lid(i, j) !== lid(i, j - 1)) push(i * CELL, j * CELL, (i + 1) * CELL, j * CELL, above);
          if (!sides) continue;
          if (!v && step(i, j) !== step(i - 1, j)) push(i * CELL, j * CELL, i * CELL, (j + 1) * CELL, sides);
          if (!h && step(i, j) !== step(i, j - 1)) push(i * CELL, j * CELL, (i + 1) * CELL, j * CELL, sides);
        }
      }
      // Husveggene i ruinbyen. De er bare i veien nede på gata, og oppe er hele huset i veien.
      for (const [ax, az, bx, bz] of walls) push(ax, az, bx, bz, 0.15 + BODY);
      // Stammer stopper deg til du er oppe over kanten.
      for (const t of this.bane.trunks ?? []) if (!this.bane.above?.(t)) push(t.x, t.z, t.x, t.z, t.r + BODY);
      for (const { x: mx, z: mz, r } of this.bulky ?? []) push(mx, mz, mx, mz, r); // bossene, på skjerm
      if (this.bane.furniture) ({ x, z } = this.bane.furniture.push(x, z, BODY, LOWLY)); // det lave skritter du over
      for (const t of this.bane.things) {
        // Bordet i lobbyen er to meter langt, med en krakk på hver side.
        if (t.type === 'base' && this.bane.floorAt(t.x, t.y) === LOBBY) push((t.x + 0.5) * CELL - 0.3, (t.y + 0.5) * CELL, (t.x + 0.5) * CELL + 0.3, (t.y + 0.5) * CELL, BODY + 0.75);
        if (t.type === 'ild' && Math.abs(t.x - cx) < 2 && Math.abs(t.y - cz) < 2) {
          push((t.x + 0.5) * CELL, (t.y + 0.5) * CELL, (t.x + 0.5) * CELL, (t.y + 0.5) * CELL, BODY + 0.35);
        }
      }
    }
    // Skulle man likevel havne utenfor (for eksempel ved å gå gjennom veggen i stua), flyttes man tilbake.
    if (!this.bane.isInside(x, z)) {
      return this.lastSafe ?? { x: (this.bane.start().x + 0.5) * CELL, z: (this.bane.start().y + 0.5) * CELL };
    }
    this.lastSafe = { x, z };
    return this.lastSafe;
  }
}
