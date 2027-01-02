// Turen fra stranden til øya: først starter du motoren, og så styrer du gjennom stormen mens blekkspruten er etter deg.
// Et væpnet skip kjemper mot den før deg og går ned. Bazookaen flyter opp derfra. Du kommer ikke til land før du har senket blekkspruten med den.
// Det er alltid bare én ting å gjøre: dra i snora, styr unna vrakene, ta bazookaen, skyt.
// Når du har bazookaen, er det ikke flere vrak i veien, men du styrer fortsatt selv. Den tåler alt bortsett fra i det den angriper:
// armen som lyser, ryker når du treffer den, og når den ikke har flere, er det munnen mens den står åpen. Ellers preller rakettene av.
// Hvert angrep kan stoppes med et treff i tide, eller du kan kjøre unna: skummet i vannet viser hvor det kommer.
// Den slår ovenfra, feier inn fra siden, kaster vrak og spytter syre, og aldri det samme to ganger på rad.
// Hodet ditt holdes i vater hele veien, og bølgene er lave rett ved båten. Det er for at man ikke skal bli sjøsyk i brillene.
import * as THREE from 'three';
import * as look from './flater.js';
import { shared } from './flater.js';
import { LANTERN, SEAT } from './baat.js';
import { HELP } from './bazooka.js';
import { SeaGun } from './sjosmell.js';
import { earn } from './laaser.js';
import { loadBaked } from './metall.js';
import { PipCall, aloft } from './pipkall.js';
import { ARMS, SORE, glide } from '../monstre/blekksprut.js';
import { HEAD, HULL, ROCKETS } from './lett.js';
import { rules } from './nivaa.js';
import { bunch } from './uteting.js';
import { LAMP, Pile, Puffs, air, setMood } from './ruinlys.js';
import { Drench } from './blekkvann.js';
import { Lightning } from './uvaer.js';
import { Gale } from './blaast.js';
import { halos } from './skyvegg.js';
import { RICH } from './svake.js';
import { pillar } from './strom.js';
import { HOLE, LEVEL, SOOTHE, boat, heightAt, hull, wet, wild } from './sjo.js';
import { Breaker } from './brott.js';
import { FOAM, SWELL, swellHeight } from './bolger.js';
import { Drowning } from './under.js';
import { DarkNight } from './dypnatt.js';
import { COMES, Chase } from './innhenting.js';
import { Acid } from './syre.js';
import { Warship, badges } from './skipet.js';
import { BEHIND } from './marinen.js';

const SPEED = 8;                 // meter i sekundet
const FIRST = -78;                 // der hindringene begynner
const MOST = 0.82;                 // så ille blir uværet mens blekkspruten lever
const CALM = 240;                  // så mange meter bruker uværet på å komme ordentlig i gang
// Kampen: arms er hvor mange armer den må ha igjen for å være i denne delen. windup er hvor lenge den varsler før den slår, og wait er sekunder mellom slagene.
// Den siste delen er bare hodet, som spytter.
const PARTS = [
  { arms: 5, windup: 4.8, wait: 3.2, kinds: ['slag', 'feie', 'kast', 'syre'] },
  { arms: 1, windup: 4.1, wait: 2.6, kinds: ['slag', 'feie', 'kast', 'syre'] },
  { arms: 0, windup: 3.6, wait: 2.4, kinds: ['syre', 'vifte'] },
];
const WHOLE = ARMS + HEAD;         // så mange treff tåler den i alt
const LOCK = 1.15;                 // så lenge før slaget har den bestemt seg for hvor det skal treffe. Etter det kan du kjøre unna
const WIDE = { slag: 2.8, feie: 2.4, kast: 3.3, syre: 2.4 }; // så nær må du være for å bli truffet, i meter til siden
const FLIGHT = { kast: 1.45, syre: 1.6 }; // så lenge er vraket og syren i lufta
const SPITS = 0.75;                // sekunder mellom klumpene når den spytter flere etter hverandre
const OPEN = 0.7;                  // så lenge har den varslet før den kan skades
const DIVE = 4.6;                  // så lenge er den under når den dykker for å komme opp på den andre siden. Det første sekundet krøller den seg
const BIG = 5.4;                   // så mange ganger større er den ute på havet enn i arenaen. Den er godt over hundre meter høy
const CLEAR = [0.5, 1];          // så mye av tåka gjelder den, og så mye lyser den selv. Ellers går den i ett med skyene
const ROCKET = { fast: 90, left: 3 }; // rakettene flyr fortere og lenger her enn ellers, så de når fram
const AWAY = 128;                   // så langt foran båten er den
const FACE = 2.6 * BIG;                  // så stort mål er hodet, i meter
// Tsunamien: hvor høy den er (tjue etasjer), hvor langt unna foten kommer til syne, og hvor lenge etter at blekkspruten er død.
// climb er sekundene båten bruker opp forsiden, top er hvor langt opp den kommer, og fall er sekundene fra den tipper til bølgen har slukt deg.
const CHURNS = 1.7;                // så lenge er du inne i skummet før alt blir svart og stille
const FALL = [1.1, 3.5];            // sekunder etter siste treff: da velter den bakover, og da treffer den vannet. Smellet lager tsunamien
const WAVE = { high: 66, far: 300, after: 4.4, climb: 5.4, top: 0.94, fall: 2.3 };
const SIGHT = 900;                 // så langt ser du ute på havet
const RAFT = { first: -270, next: 70, reach: 3.4 }; // der bazookaen flyter og vrakene slutter, hvor langt det er til den neste, og hvor nær du må kjøre
const SIDE = 17;                 // så langt til sidene kan du styre
const STEER = 7;                 // farten sideveis
const LANES = [-13.5, -6.75, 0, 6.75, 13.5];
const SAFE = 2.4;                // så lenge er båten trygg etter et støt
const NIGHT = [-6, -85];         // der dagslyset i byen glir over i stormen

const smooth = THREE.MathUtils.smoothstep;
// Båten kjører mot lavere z. Går fra 0 ved from til 1 ved to.
const past = (z, from, to) => smooth(-z, -from, -to);
const mix = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
const [v, b, c, depth, depth2] = Array.from({ length: 5 }, () => new THREE.Vector3());

// Det som skal til for å starte motoren. Bensinen renner i av seg selv, og så er det bare snora. Gassen går fram når motoren fenger.
const STEPS = [
  { part: 'tank', time: 1.5 },
  { part: 'cord', times: 1, again: 2, easy: 1, vr: 'Pull the red handle!', screen: 'Pull the red handle!\nPress SPACE' },
];
const CORD = 1;                    // nummeret på snora i lista over
const TAKE = 0.34;                 // så nær må hånden være for å ta tak i en del
const SLIP = 0.85;                 // og så langt fra den før taket ryker, i meter
const LINE = [0.14, 0.08];          // så langt må snora ut før det teller som et drag, og så langt inn igjen før neste. Målt fra der hånden snudde


// Blekkspruten regner i sine egne mål. Her blir den stor: alt som går inn, deles, og alt som kommer ut, ganges.
function giant(kraken, big) {
  const { root } = kraken;
  root.scale.setScalar(big);
  kraken.stand(...CLEAR);
  const [at, look, fling] = [0, 0, 0].map(() => new THREE.Vector3());
  const arms = Array.from({ length: ARMS }, () => ({ tip: new THREE.Vector3() }));
  return {
    root,
    head: new THREE.Vector3(),
    eyes: kraken.eyes, // i målene til root
    spot: (i, t, to) => kraken.spot(i, t, to).multiplyScalar(big),
    sore: (much, which) => kraken.sore(much, which),
    cut: (i, way) => kraken.cut(i, way && fling.copy(way).multiplyScalar(1.4 / big)),
    whole: () => kraken.whole(),
    // fall er hvor langt den har veltet bakover, i radianer.
    update(delta, { fall = 0, ...how }) {
      how.arms.forEach((arm, i) => { const own = arms[i]; for (const k of ['power', 'spit', 'curl', 'whip']) own[k] = arm[k]; own.tip.copy(arm.tip).divideScalar(big); });
      kraken.update(delta, { ...how, at: at.copy(how.at).divideScalar(big), look: look.copy(how.look).divideScalar(big), arms });
      this.head.copy(kraken.head).multiplyScalar(big);
      root.rotation.set(-fall, 0, 0);
      root.position.copy(how.at).sub(at.copy(how.at).applyQuaternion(root.quaternion));
    },
  };
}

// Ringen i vannet rundt det du skal hente. Den ligger oppå bølgene og følger dem.
function marker(colour, rim = colour) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 14, 30).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: { ...air, ...FOAM, uWild: wild, uBoat: boat, uHull: hull, uMuch: { value: 0 }, uTint: { value: new THREE.Vector3(...colour) }, uRim: { value: new THREE.Vector3(...rim) } },
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    vertexShader: `uniform float uTime, uWild; uniform vec4 uBoat; varying vec2 vAt; varying vec3 vP;
      ${SWELL}
      ${SOOTHE}
      void main() {
        vAt = uv * 2.0 - 1.0;
        vec2 p = (modelMatrix * vec4(position, 1.0)).xz;
        vP = vec3(p.x, ${(LEVEL + 0.07).toFixed(2)}, p.y) + swellAt(p, uTime, calmAt(p, uBoat), distance(p, uBoat.xy), uWild).move;
        gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
      }`,
    fragmentShader: `uniform float uMuch, uTime, uDim; uniform vec3 uTint, uRim; uniform sampler2D uFoam; varying vec2 vAt; varying vec3 vP;
      ${HOLE}
      void main() {
        if (inBoat(vP)) discard;
        // Skummet i vannet lyser. Kanten er ujevn, men tydelig nok til at du ser hvor den går.
        float froth = texture2D(uFoam, vP.xz * 0.16 + uTime * vec2(0.03, 0.05)).r * 0.6 + texture2D(uFoam, vP.xz * 0.43 - uTime * vec2(0.06, 0.02)).r * 0.4;
        float e = length(vAt) + 0.22 * (froth - 0.45);
        float edge = smoothstep(0.6, 0.85, e);
        float a = smoothstep(1.0, 0.88, e) * (0.22 + 0.5 * smoothstep(0.35, 0.7, froth) + edge * (0.45 + 0.4 * froth)) * uMuch;
        gl_FragColor = vec4(mix(uTint, uRim, edge) * (0.75 + 0.8 * froth) * uDim, min(a, 1.0) * 0.85);
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 2;
  m.frustumCulled = false;
  m.visible = false;
  return m;
}

// Det som stikker opp av vannet: skjær, vrak og husene fra byen som sank.
// Hver av dem svarer til noe du kan kjenne igjen: en skute som går under med baugen til værs, en klippe, og et sjømerke av jern.
export function shapes({ props, mats }) {
  const iron = new Pile();
  const [rust, bare] = [[0.62, 0.4, 0.3], [0.62, 0.6, 0.58]];
  const lean = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.1, 0.3, -0.13));
  const at = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(lean).toArray();
  const leg = (y) => 1.75 - 0.125 * y; // så langt fra midten står beina
  const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [i, [x, z]] of corners.entries()) {
    iron.tube(at(x * leg(-3), -3, z * leg(-3)), at(x * leg(7.6), 7.6, z * leg(7.6)), 0.13, rust, 12, 0.1);
    const [p, q] = corners[(i + 1) % 4];
    for (const y of [0.4, 2.8, 5.2]) {
      iron.tube(at(x * leg(y), y, z * leg(y)), at(p * leg(y), y, q * leg(y)), 0.07, rust, 8);
      if (y < 5 || i !== 2) iron.tube(at(x * leg(y), y, z * leg(y)), at(p * leg(y + 2.4), y + 2.4, q * leg(y + 2.4)), 0.045, bare, 7);
      if (i !== 1 || y > 3) iron.tube(at(p * leg(y), y, q * leg(y)), at(x * leg(y + 2.4), y + 2.4, z * leg(y + 2.4)), 0.045, bare, 7);
    }
    const w = 1.15;
    for (const h of [8.25, 8.75]) if (i !== 1) iron.tube(at(x * w, h, z * w), at(p * w, h, q * w), 0.03, bare, 7);
    iron.tube(at(x * w, 7.6, z * w), at(x * w, 8.75, z * w), 0.035, bare, 7);
  }
  iron.box(at(0, 7.65, 0), [2.4, 0.12, 2.4], { turn: lean, tint: rust, skew: 0.04 });
  iron.box(at(0, 2.9, 0), [2.5, 0.08, 2.3], { turn: lean, tint: rust, skew: 0.06, seed: 3 });
  for (let y = 0; y < 18; y++) iron.tube(at(-0.22, y * 0.42, leg(y * 0.42) + 0.08), at(0.22, y * 0.42, leg(y * 0.42) + 0.08), 0.02, bare, 6);
  for (const x of [-0.22, 0.22]) iron.tube(at(x, -1, leg(-1) + 0.08), at(x, 7.6, leg(7.6) + 0.08), 0.025, bare, 6);
  // Klokka som henger der, og lampehuset på toppen. Den har ikke lyst på lenge.
  iron.tube(at(0, 9, 0), at(0, 10.1, 0), 0.34, [0.5, 0.48, 0.46], 16, 0.3);
  iron.tube(at(0, 10.1, 0), at(0, 10.6, 0), 0.42, rust, 16, 0.05);
  iron.tube(at(0, 7.7, 0), at(0, 9, 0), 0.09, rust, 10);
  iron.tube(at(0, 6.3, 0), at(0, 6.9, 0), 0.42, [0.8, 0.66, 0.42], 18, 0.2);
  const mark = new THREE.LOD();
  mark.addLevel(iron.mesh(mats.iron), 0);
  const make = (list, far) => bunch(props, mats.soaked, list, far);
  const dark = [0.6, 0.74, 0.84];
  return [
    { mesh: make([['skute', [0, -3.7, 0.6], { size: 0.5, tilt: -1.12, turn: 0, roll: 0.16, tint: 1.35 }]], 34), r: 2.5 },
    { mesh: make([['skute', [0.3, -4.2, 0], { size: 0.56, tilt: 0.86, turn: 0, roll: -0.34, tint: 1.35 }]], 34), r: 2.7 },
    { mesh: make([['stein', [0, -2.6, 0], { size: 2.5, tilt: 1.35, turn: 0.3, tint: dark }], ['blokk', [1.3, -1.7, 0.7], { size: 1.45, turn: 2, tint: dark }], ['stein', [-1.4, -1.8, -0.6], { size: 1.7, tilt: 1.2, turn: 2.4, tint: dark }], ['strandstein', [0, -1.1, 1.3], { size: 1.1, turn: 1, tint: dark }]], 40), r: 2.4 },
    { mesh: make([['blokk', [0, -1.6, 0], { size: 2.2, turn: 0.7, tint: dark }], ['stein', [0.7, -1.4, -0.7], { size: 2.1, tilt: 1.5, turn: 1.4, tint: dark }], ['blokk', [-1.5, -1.4, 0.8], { size: 1.2, turn: 4, tint: dark }]], 40), r: 2.4 },
    { mesh: mark, r: 2.5 },
  ];
}

const BREAK = { glow: new THREE.Vector3(0.17, 0.17, 0.19), sun: new THREE.Vector3(0.52, 0.54, 0.56) }; // lyset gjennom skyene

const CALLS = 2.6;                 // så lenge etter at den dykket første gang, får Pip kontakt, se pipkall.js. Da er den under
export class Ride {
  constructor(game, city) {
    Object.assign(this, { game, city });
    this.stage = 'om bord';  // om bord, start, knust, fart, synker, velter
    this.time = 0;
    this.step = 0;
    this.value = 0;
    this.told = 99;
    this.boat = city.boat;
    this.sound = game.sound;
    const { world } = game;
    this.world = world;
    this.group = new THREE.Group();
    world.group.add(this.group);
    // Byen er borte når du er langt nok ute.
    this.town = world.group.children.filter((c) => ![world.sea.mesh, world.sky, this.group, city.group].includes(c));
    this.cityThings = city.group.children.filter((c) => c !== this.boat.root && c.visible);
    this.home = this.boat.root.position.clone();
    this.shapes = shapes(world);
    // Lykta på baugen lyser på dekket, på det du kjører forbi og på det du holder.
    this.lantern = { at: [0, 0, 0], tint: [0.85, 0.56, 0.3], reach: 10, flame: 0, seed: 1, level: 1 };
    world.fires.fires.push(this.lantern);
    world.fires.open = true;
    this.spray = new Puffs(shared.uNoise, 420, [1.15, 1.25, 1.28], FOAM.uFoam);
    this.group.add(this.spray.mesh);
    this.gale = new Gale(this.group, this.sound, this.spray);
    this.bolts = new Lightning(this.group, this.sound);
    if (RICH) this.group.add(this.halos = halos());
    this.breaker = new Breaker(shared.uNoise);
    this.group.add(this.breaker.group);
    this.near = game.camera.far;
    game.camera.far = SIGHT;
    game.camera.updateProjectionMatrix();
    this.kraken = giant(world.kraken, BIG); // hører til kartet, så den er klar hver gang du går om bord
    this.kraken.root.visible = false;
    this.group.add(this.kraken.root);
    this.drench = new Drench(this.group, this.kraken, BIG);
    this.arms = Array.from({ length: ARMS }, () => ({ tip: new THREE.Vector3(), power: 0, spit: 0, curl: 0, whip: 0, want: new THREE.Vector3(), speed: new THREE.Vector3() }));
    this.acid = new Acid(this.group);
    this.canMesh = city.canMesh;
    this.weapon();
    this.sit();
    this.lay();
    this.boat.show(HULL);
    this.click = (e) => { if (e.button === 0) this.clicked = true; };
    addEventListener('mousedown', this.click);
    this.caught = 0;         // så mange ganger titanen har tatt deg mens du startet motoren
    loadBaked('ufo').catch((error) => console.error(error)); // skipet Pip henger under, se pipkall.js
    this.chase = new Chase(this, 0, () => this.crushed());
    game.cold = true; // blekkspruten gjøres klar i skjermkortet før den dukker opp
    game.veil.visible = true;
    game.veil.material.opacity = 1;
  }

  get hands() { return !this.call; } // armene synes i brillene
  get alone() { return Boolean(this.call); } // Mango er ikke med i klippet

  // Du setter deg i båten og ser framover.
  sit() {
    const { game } = this;
    Object.assign(this, { x: this.home.x, z: this.home.z, y: this.home.y, side: 0, speed: 0, turn: 0, hull: HULL, safe: 0, rough: 0, sunk: this.sunk ?? 0, dry: 0 });
    game.body.rotation.y -= Math.atan2(-game.forward.x, -game.forward.z);
    if (!game.inVR) { game.body.rotation.y = 0; game.camera.rotation.set(-0.32, 0, 0); game.camera.position.set(0, 0.75, 0); }
    this.sat = game.camera.position.clone();
    this.ride(0);
  }

  // Trekker ut hvor hindringene ligger. Det er alltid minst to åpne løp ved siden av hverandre, og aldri for langt fra de forrige.
  lay() {
    for (const o of this.course ?? []) o.mesh.removeFromParent();
    this.course = [];
    this.rows = [];
    this.free = 2;
    this.further = FIRST;
    this.more(RAFT.first - 60); // skipet skal ha et sted å ligge
  }

  // Legger ut flere hindringer fram til z, så turen kan vare så lenge blekkspruten lever.
  more(end) {
    while (this.further > end) {
      const z = this.further;
      const row = this.rows.length;
      this.free = clamp(this.free + [-1, 0, 1][Math.floor(Math.random() * 3)], 0, LANES.length - 2);
      const { free } = this;
      this.rows.push({ z, x: (LANES[free] + LANES[free + 1]) / 2 });
      this.further -= 27 - 3 * Math.min(1, row / 14);
      const shut = LANES.map((_, i) => i).filter((i) => i !== free && i !== free + 1).sort(() => Math.random() - 0.5).slice(0, row < 6 || this.ease > 0.75 || (this.ease > 0.5 && row % 2) ? 1 : 2);
      if (this.gun?.owned || z < RAFT.first + 20) continue; // fra skipet og ut er det åpent hav
      for (const i of shut) {
        const shape = this.shapes[Math.floor(Math.random() * this.shapes.length)];
        const mesh = shape.mesh.clone();
        const size = 0.85 + 0.25 * Math.random();
        mesh.scale.setScalar(size);
        mesh.rotation.y = Math.random() * 6.28;
        mesh.position.set(this.home.x + LANES[i] + (Math.random() - 0.5) * 1.2, LEVEL - 0.6, z + (Math.random() - 0.5) * 7);
        mesh.visible = false;
        this.group.add(mesh);
        this.course.push({ mesh, r: shape.r * size, hit: false });
      }
    }
  }

  // Hvor langt du er kommet, fra 0 til 1. Så lenge blekkspruten lever, stopper det litt før land.
  get progress() {
    if (this.dead) return mix(this.dead.p, 1, clamp(this.dead.time / 10, 0, 1));
    return Math.min(MOST, 0.32 * clamp((FIRST - this.z) / CALM, 0, 1) + 0.5 * (1 - this.health / WHOLE));
  }

  // Hvor mye av kampen er unnagjort? Klokka retter seg etter det.
  get done() { return this.progress / MOST; }

  // --- Bazookaen ---

  // En flåte av vrakgods med bazookaen på. Den ligger alltid der det er fritt å kjøre, og kjører du forbi, kommer det en til.
  weapon() {
    const { game } = this;
    this.limbs = Array(ARMS).fill(true); // armene den har igjen
    this.skull = HEAD;                    // og det hodet tåler
    const planks = new Pile();
    for (let i = 0; i < 7; i++) planks.box([-1.1 + i * 0.37, 0.07 + 0.03 * Math.sin(i * 5), 0.1 * Math.sin(i * 3)], [0.34, 0.08, 2.3 + 0.4 * Math.sin(i * 7)], { tint: [1.0, 0.84, 0.68].map((c) => c * (0.75 + 0.3 * Math.abs(Math.sin(i * 4)))), skew: 0.05, seed: i });
    for (const z of [-0.8, 0.75]) planks.tube([-1.35, -0.06, z], [1.4, -0.06, z], 0.13, [0.7, 0.58, 0.46], 12);
    this.raft = new THREE.Group();
    this.raft.add(planks.mesh(this.world.mats.wood), bunch(this.world.props, this.world.mats.things, [['vaapenkasse', [-0.1, 0.14, 0.5], { turn: 0.25, size: 0.95 }], ['tonne', [0.7, 0.12, -0.5], { turn: 1 }], ['rusttonne', [-0.62, 0.42, -0.62], { roll: 1.57, turn: 0.5 }]], 26), pillar(new THREE.Color(LAMP)));
    // Merket fra skipet, på lokket og langsidene av kassen.
    const mark = badges([[[-0.1, 0.59, 0.5], 0.36, 0.25, -Math.PI / 2], [[-0.036, 0.36, 0.75], 0.32, 0.25], [[-0.164, 0.36, 0.25], 0.32, 0.25 + Math.PI]]);
    this.raft.add(mark);
    this.raftRing = marker([0.8, 0.62, 0.38]);
    this.raftRing.material.uniforms.uMuch.value = 0.8;
    this.raftRing.scale.set(5, 1, 5);
    this.raft.visible = false;
    this.group.add(this.raft, this.raftRing);
    this.target = { position: new THREE.Vector3(), radius: FACE, closed: true, hit: (at) => this.wound(at) };
    this.sores = this.limbs.map((_, i) => ({ position: new THREE.Vector3(), radius: 0.95 * BIG, hit: (at) => this.sever(i, at) }));
    this.glow = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), new THREE.ShaderMaterial({
      uniforms: { uMuch: { value: 0 }, uTint: { value: new THREE.Vector3() }, uDim: air.uDim }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN, vV; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform float uMuch, uDim; uniform vec3 uTint; varying vec3 vN, vV; void main() {
        gl_FragColor = vec4(uTint * pow(max(dot(normalize(vN), normalize(vV)), 0.0), 2.2) * uMuch * uDim, 1.0);
        #include <colorspace_fragment>
      }`,
    }));
    this.glow.renderOrder = 4;
    this.group.add(this.glow);
    // Skummet som viser hvor det slår ned, og vraket den kaster.
    this.danger = [];
    this.rings = [0, 1, 2].map(() => marker([0.72, 0.80, 0.78], [0.6, 0.2, 0.11]));
    this.group.add(...this.rings);
    this.rubble = { position: new THREE.Vector3(), radius: 4.5, hit: (at) => this.shatter(at) };
    this.gun = new SeaGun(game, this.group, { targets: () => (this.dead || !this.kraken.root.visible || this.attack.up < 0.5 ? [] : [...this.sores.filter((_, i) => this.limbs[i]), this.target, ...(this.attack.thrown ? [this.rubble] : [])]), puffs: this.spray, ground: () => LEVEL, load: ROCKETS, most: ROCKETS, onEmpty: () => game.say('More rockets\nare coming!', 2), onMiss: () => { this.dry++; } });
    this.gun.root.visible = false;
    this.supplies();
    this.warship = new Warship(this);
  }

  // Flåten ligger midt mellom to rader med vrak.
  float(before) {
    this.more(before - 60);
    const row = this.rows.find((r) => r.z < before);
    this.raftAt = { x: this.home.x + row.x, z: row.z - 12, near: false };
  }

  find(delta) {
    const { game, raft, gun } = this;
    if (gun.owned || this.dead) return;
    const { warship } = this;
    if (!this.raftAt) {
      if (warship.at) { if (warship.freed) { this.raftAt = { ...warship.at, near: false, deep: 1 }; this.roar = 0; game.say('All their ships are gone.', 2.5); } } // kassen flyter opp der skipet gikk ned
      else if (this.kraken.root.visible) this.float(Math.min(RAFT.first, this.z - 55));
      return;
    }
    const at = this.raftAt;
    if (at.deep === 1) for (let i = 0; i < 9; i++) this.spray.puff(at.x + (Math.random() - 0.5) * 3, 0.4, at.z + (Math.random() - 0.5) * 3, 2.4, 1.5, (Math.random() - 0.5) * 3, 4, 0);
    at.deep = Math.max(0, (at.deep ?? 0) - delta * 1.1);
    // Den driver mot deg, så du alltid får tak i den.
    if (at.z > this.z - (this.missed ? 60 : 30)) at.x += clamp(this.x - at.x, -1, 1) * Math.min(1, Math.abs(this.x - at.x)) * 4.5 * delta;
    raft.visible = this.raftRing.visible = true;
    raft.position.set(at.x, heightAt(at.x, at.z) * 0.8 + 0.1 - 2.6 * at.deep ** 2, at.z);
    raft.rotation.set(0.06 * Math.sin(this.time * 1.3), 0.4, 0.07 * Math.sin(this.time * 1.7));
    this.raftRing.position.set(at.x, raft.position.y + 0.4, at.z);
    gun.lie(v.set(at.x, raft.position.y + 0.85, at.z), 0.9);
    if (!at.near && at.z > this.z - 60 && !(this.roar > 0)) { at.near = true; game.say('Get the bazooka!', 3.5); }
    const reached = Math.abs(at.x - this.x) < RAFT.reach && Math.abs(at.z - this.z + 1) < 3.4;
    const grabbed = Object.values(game.hands()).some((h) => h.position.distanceTo(gun.root.position) < 0.9);
    if (reached || grabbed) {
      gun.take();
      raft.visible = this.raftRing.visible = false;
      this.sound.once('metall');
      game.shudder(0.9, 160);
      game.say(game.inVR ? 'Shoot the monster!\nPull the trigger.' : 'Shoot the monster!\nClick to fire', 5);
      this.attack.wait = 5;
    } else if (at.z > this.z + 6) { this.missed = true; this.float(this.z - RAFT.next); }
  }

  // Hvor mye hjelp du får, fra 0 til 1. Den kommer når du har sunket, bommer flere ganger på rad, har nesten ikke skrog igjen eller er sent ute.
  // Da varsler den lenger og hviler mer, og rakettene søker bedre. Klarer du deg godt, merker du ingenting til den.
  get ease() { return clamp(0.4 * this.sunk + 0.12 * this.dry + (this.hull < 3 ? 0.35 : 0) + (this.game.quest.left ? 0 : 0.3), 0, 1); }

  // Kassen med raketter: en grønn trekasse som duver i sjøen, med lys over.
  supplies() {
    const pile = new Pile();
    for (let i = 0; i < 3; i++) pile.tube([-0.42 + i * 0.42, 0.98, 0.42], [-0.42 + i * 0.42, 0.98, -0.38], 0.09, [0.62, 0.72, 0.42], 16);
    for (let i = 0; i < 3; i++) pile.add(new THREE.ConeGeometry(0.1, 0.26, 16).rotateX(-Math.PI / 2), new THREE.Matrix4().makeTranslation(-0.42 + i * 0.42, 0.98, -0.5), [1.3, 0.4, 0.2]);
    this.crate = new THREE.Group();
    this.crate.add(bunch(this.world.props, this.world.mats.things, [['vaapenkasse', [0, 0.02, 0], { size: 1.75 }], ['tonne', [-0.45, 0, 0.75], { tilt: 1.57, turn: 1.57, tint: 0.7 }], ['tonne', [-0.45, 0, -0.75], { tilt: 1.57, turn: 1.57, tint: 0.7 }]], 26), pile.mesh(this.world.mats.iron), pillar(new THREE.Color(LAMP)));
    this.crate.add(badges([[[0, 0.42, 0.46], 0.56], [[0, 0.42, -0.46], 0.56, Math.PI]]));
    this.crate.visible = false;
    this.group.add(this.crate);
    this.crateAt = null;
  }

  // Har du få raketter igjen, driver det en kasse mot deg. Den når alltid fram, uansett hvor du styrer.
  resupply(delta) {
    const { game, gun, crate } = this;
    if (!this.crateAt) {
      crate.visible = false;
      if (!gun.owned || this.dead || this.stage !== 'fart' || gun.load > 2) return;
      this.crateAt = { x: this.x + (this.side > 0 ? -4 : 4), z: this.z - (gun.load ? 40 : 20) };
      return;
    }
    const at = this.crateAt;
    const off = this.x - at.x;
    at.x += Math.sign(off) * Math.min(Math.abs(off), Math.max(2.5, Math.abs(off) * this.speed / Math.max(at.z - this.z > 0 ? 1 : this.z - at.z, 1)) * delta);
    crate.visible = true;
    crate.position.set(at.x, heightAt(at.x, at.z) * 0.8 - 0.05, at.z);
    crate.rotation.set(0.09 * Math.sin(this.time * 1.5), 0.3, 0.1 * Math.sin(this.time * 1.9));
    if (at.z < this.z - 2) return;
    gun.fill(ROCKETS);
    this.sound.once('metall');
    game.shudder(0.7, 140);
    this.crateAt = null;
  }

  get left() { return this.limbs.filter(Boolean).length; }

  get health() { return this.left + this.skull; }

  // Hvilken del av kampen du er i, se PARTS.
  get part() { return PARTS.findIndex((p) => this.left >= p.arms); }

  // Armen som er nærmest et sted.
  nearest(at, not = -1) {
    let best = -1;
    this.sores.forEach((s, i) => { if (this.limbs[i] && i !== not && (best < 0 || s.position.distanceTo(at) < this.sores[best].position.distanceTo(at))) best = i; });
    return best;
  }

  // Raketten traff, og armen ryker sammen med den ved siden av. Var den i ferd med å slå, blir det ikke noe av slaget.
  sever(i, at) {
    const { game, attack: a, kraken } = this;
    if (this.dead || !this.limbs[i]) return;
    if (this.aimed !== i) { this.shrug(at); return; }
    const was = this.part;
    // På de letteste gradene, og når du trenger hjelp, ryker den ved siden av også.
    const pair = [i, rules().tough <= 1 || this.ease > 0.5 ? this.nearest(at, i) : -1].filter((n) => n >= 0);
    // Treffet som får den til å dykke første gang, tar en arm til, så kampen ikke blir for lang (Peder 30.12.2026).
    if (pair.length === 1 && !was && this.left - 1 < PARTS[0].arms) pair.push(this.nearest(at, i));
    for (const n of pair) this.limbs[n] = false;
    this.dry = 0;
    this.hurt = 0.8;
    this.roar = 1.6;
    c.subVectors(at, this.monsterAt).setY(0).normalize().multiplyScalar(6);
    const spots = pair.map((n) => this.sores[n].position.clone());
    for (const n of pair) kraken.cut(n, c);
    for (const at of spots) for (let n = 0; n < 8; n++) this.spray.puff(at.x, at.y, at.z, 1.6, 1.3, (Math.random() - 0.5) * 9, 4 * Math.random(), (Math.random() - 0.5) * 9);
    setTimeout(() => { if (!this.gone) this.sound.from('plaskstor', [at.x, 0, at.z + 3], { level: 2, rate: 0.85, reach: 14 }); }, 1500);
    this.sound.from('blekkbrol', this.kraken.head.toArray(), { level: 2.8, rate: 1.1, reach: 26 });
    game.shudder(0.9, 260);
    if (a.kind && !a.done) this.rest(a, 1);
    if (this.part === was) { game.say(`${this.left} arms left`, 1.8); return; }
    // Den blir sintere, dykker og kommer opp på den andre siden. Du får litt av skroget tilbake.
    a.side *= -1;
    a.under = DIVE;
    a.wait = Math.max(a.wait, 3);
    this.roar = 2.4;
    this.hull = Math.min(HULL, this.hull + 2);
    this.boat.show(this.hull);
    if (!this.phoned) { this.ringing = CALLS; this.aloft ??= aloft(game); }
    game.say(this.left ? `${this.left} arms left` : 'Now the head!', 3);
  }

  // Armen den er i ferd med å slå med, eller -1. Bare den kan ryke.
  get aimed() { const { attack: a } = this; return a.users?.length && a.kind && !a.done && !a.thrown && a.time > OPEN ? a.users[0] : -1; }

  // Står munnen åpen? Bare da kan hodet skades.
  get gaping() { const { attack: a } = this; return (a.kind === 'syre' || a.kind === 'vifte') && !a.done && a.time > OPEN; }

  // Raketten prellet av. Den brøler bare, og Mango forteller hva som virker.
  shrug(at) {
    const { game } = this;
    this.roar = Math.max(this.roar ?? 0, 0.8);
    this.sound.from('skrogslag', at.toArray(), { level: 2, rate: 0.6, reach: 30 });
    if ((this.advised ?? -9) > this.time - 9) return;
    this.advised = this.time;
    game.say(this.left ? 'Too tough! Wait for\nthe glowing arm!' : 'Wait until it\nopens its mouth!', 3);
  }

  // Vraket den kastet, ble skutt i stykker i lufta.
  shatter(at) {
    if (!this.attack.thrown) return;
    for (let n = 0; n < 12; n++) this.spray.puff(at.x, at.y, at.z, 2.2, 1.2, (Math.random() - 0.5) * 12, 6 * Math.random() - 2, (Math.random() - 0.5) * 12);
    this.sound.from('skrogslag', at.toArray(), { level: 2.4, rate: 0.8, reach: 20 });
    this.game.shudder(0.8, 220);
    this.game.say('Great shot!', 1.6);
    this.dry = 0;
    this.rest(this.attack);
  }

  wound(at) {
    const { game, attack: a } = this;
    if (this.dead) return;
    if (this.left && this.gaping) {
      // Hodet tåler det så lenge den har armer, men den svelger syren.
      this.roar = 1.4;
      this.hurt = 0.6;
      this.dry = 0;
      this.sound.from('blekkbrol', at.toArray(), { level: 2.8, rate: 1.15, reach: 26 });
      game.say('You stopped it!', 1.8);
      this.rest(a, 0.4);
      return;
    }
    if (this.left || !this.gaping) { this.shrug(at); return; }
    this.skull--;
    this.hurt = 1;
    this.roar = 1.8;
    this.dry = 0;
    this.sound.from('blekkbrol', at.toArray(), { level: 3, rate: 1.05, reach: 26 });
    if (this.skull > 0) { if (a.kind && !a.done) this.rest(a, 0.6); game.say(this.skull === 1 ? 'One more!' : 'Hit!', 1.8); return; }
    this.rest(a);
    this.dead = { z: this.z, p: this.progress, time: 0 };
    // Rydd vei for det som kommer.
    for (const o of this.course) if (o.mesh.position.z < this.z - 45) o.mesh.removeFromParent();
    this.course = this.course.filter((o) => o.mesh.position.z >= this.z - 45);
    this.sound.once('jubel');
    game.shudder(1, 500);
    game.say('You sank it!', 4);
    if (!this.sunk) earn('bossjakt');
  }

  // Pip får kontakt mens monsteret er under. Kampen står så lenge, og monsteret kommer opp på den andre siden etterpå.
  phone() {
    const { game } = this;
    this.phoned = true;
    // Båten, monsteret og alt i sjøen er borte så lenge, men regnet og lynene er der også.
    const kept = [this.gale.rain, this.gale.heavy, this.gale.flying, this.bolts.group];
    const gone = [...this.group.children, this.boat.root].filter((o) => o.visible && !kept.includes(o));
    for (const o of gone) o.visible = false;
    game.carried = 0;
    this.engine?.set({ level: 0 });
    this.call = new PipCall(this, this.aloft, () => {
      this.call = null;
      game.quest.finale = this;
      for (const o of gone) o.visible = true;
      const a = this.attack;
      a.under = 1.6;
      a.wait = Math.max(a.wait, 6);
      this.back = 0.6; // lyset kommer tilbake
      this.ride(0);
      game.say('Hold on, Pip!\nSink this thing!', 3.5);
    });
  }

  get timed() { return !this.call && (this.stage === 'start' || (this.stage === 'fart' && !this.dead)); } // klokka går til blekkspruten er død

  get mood() {
    if (this.wave) return { tension: 1, hunted: this.stage === 'fart' };
    return { song: 'stormen', tension: this.stage === 'fart' ? 0.6 : 0.4, hunted: false }; // låta bærer hele turen, også når blekkspruten slår. Jakten kommer med bølgen
  }

  update(delta) {
    const { game } = this;
    if (game.light) return;
    if (this.call) { this.call.update(delta); return; }
    this.time += delta;
    if (this.back) { this.back = Math.max(0, this.back - delta); game.veil.material.opacity = this.back / 0.6; game.veil.visible = this.back > 0; }
    if (this.ringing && this.stage === 'fart' && !this.dead && this.kraken.root.visible && (this.ringing = Math.max(0, this.ringing - delta)) === 0) { this.phone(); return; }
    if (this.stage === 'om bord') {
      game.veil.material.opacity = 1 - smooth(this.time, 0.15, 0.8);
      if (this.time > 0.8) { game.veil.visible = false; this.stage = 'start'; }
    }
    if (this.stage === 'start') this.start(delta);
    if (this.stage === 'knust') this.squash();
    else if (this.chase && this.stage !== 'om bord') {
      this.chase.update(delta);
      if (this.stage === 'fart' && this.z < -115) { this.chase.dispose(); this.chase = null; }
    }
    if (this.stage === 'fart') { this.sail(delta); }
    if (this.stage === 'synker') { this.sink(delta); if (!this.game.quest.finale) return; }
    if (this.stage === 'velter') { this.capsize(delta); if (!this.game.quest.finale) return; }
    this.weather(delta);
    this.gun.fly(delta);
    this.ride(delta);
    this.clicked = false;
  }

  // --- Titanen rakk deg ---

  crushed() {
    const { game } = this;
    this.stage = 'knust';
    this.time = 0;
    game.shudder(1, 600);
    game.flat('sjokk', 0.8);
    game.write('Flattened!');
    game.veil.visible = true;
    game.veil.material.opacity = 1;
  }

  // Du mister et liv, og får litt bedre tid neste gang. Det du har gjort med motoren, beholder du.
  squash() {
    const { game } = this;
    game.words.visible = this.time > 0.3 && this.time < 2.4;
    if (this.time < 2.4) return;
    game.quest.lose();
    this.caught++;
    this.chase.caught = this.caught;
    this.chase.begin();
    this.told = 99;
    this.time = 0;
    this.stage = 'om bord';
  }

  // --- Å starte motoren ---

  // Der du tar i en del.
  knob(name) { return this.boat.parts[name].root.position.clone(); }

  spot(name) { return this.boat.body.localToWorld(this.knob(name)); }

  // Hånden tar tak i snora når den er nær nok, og holder til du trekker den godt unna. Svarer med hånden sett fra båten, eller null.
  grasp() {
    const { game } = this;
    const list = Object.entries(game.hands()).map(([side, h]) => ({ side, h, at: this.boat.body.worldToLocal(h.position.clone().addScaledVector(h.direction, 0.08)) }));
    let own = list.find((n) => n.side === this.grab);
    const root = this.boat.parts.cord.root.position;
    if (own && own.at.distanceTo(root) > SLIP) own = null;
    if (!own) {
      this.grab = null;
      own = list.sort((a, b) => a.at.distanceTo(root) - b.at.distanceTo(root))[0];
      if (!own || own.at.distanceTo(root) > TAKE) return null;
      this.grab = own.side;
      this.slack = own.at.clone().sub(root); // snora glir inn i hånden i stedet for å hoppe dit
      game.shudder(0.4, 40);
      this.sound.from('metall', this.spot('cord').toArray(), { level: 0.5, rate: 1.4, reach: 2 });
    }
    own.h.hold = 1;
    return own.at;
  }

  start(delta) {
    const { game, boat: model } = this;
    const step = STEPS[this.step];
    this.cough(delta);
    if (step.part === 'tank') { this.pour(delta, step.time); return; }
    const part = model.parts.cord;
    if (part.light) part.light.uniforms.uGlow.value = 0.3 + 0.2 * Math.sin(this.time * 5);
    this.told += delta;
    if (this.told > 9) { this.told = 0; game.say(game.inVR ? step.vr : step.screen, 5); }
    const hand = this.grasp();
    const held = game.keys.has('Space') || game.mouseDown;
    const press = !game.inVR && held && !this.pressed; // på skjerm er det nok å være i båten
    this.pressed = held;
    let done = false;
    const goal = c.copy(part.home);
    if (hand) goal.add(v.copy(hand).sub(this.slack.multiplyScalar(Math.exp(-delta * 7))).sub(part.home).clampLength(0, 0.6));
    // På skjerm går draget av seg selv: ut, og inn igjen.
    this.auto = Math.max(0, (this.auto ?? 0) - delta);
    if (press && !this.auto) this.auto = 0.55;
    if (this.auto > 0.25) goal.add(v.set(0.05, 0.1, 0.42));
    // Ingen har tatt i det: håndtaket rykker litt mot deg, to ganger, så du ser hva som skal dras.
    if (!hand && !this.auto) goal.add(v.set(0.01, 0.03, 0.09).multiplyScalar(Math.max(0, Math.sin(this.time * 9)) * (this.time % 2.2 < 0.7 ? 1 : 0)));
    part.root.position.lerp(goal, 1 - Math.exp(-delta * (hand ? 28 : 13)));
    const out = part.root.position.distanceTo(part.home);
    if (hand && this.slack.lengthSq() > 0.004) this.turned = out; // det er ikke et drag før den ligger i hånden
    // Du kan dra flere ganger uten å slippe. Snora må bare inn igjen imellom.
    this.turned = this.taut ? Math.min(this.turned ?? 0, out) : Math.max(this.turned ?? 0, out);
    if (this.taut && out > 0.13 && out - this.turned > LINE[0]) { this.taut = false; this.turned = out; done = this.tug(step); }
    else if (!this.taut && (this.turned - out > LINE[1] || out < 0.1)) { this.taut = true; this.turned = out; }
    model.cord();
    if (!done) return;
    this.told = 99;
    game.shudder(0.8, 120);
    if (!this.stall()) this.go();
  }

  // Første gang motoren fenger, dør den igjen, og i det samme hører titanen deg. Er den alt på vei, slipper du.
  stall() {
    const { chase } = this;
    if (this.stalled || !chase || chase.part !== 'inne' || this.caught) return false;
    this.stalled = true;
    this.tugs = 0;
    this.spin = 0;
    this.engine?.stop();
    this.engine = null;
    this.game.say('Oh no!\nThe engine died!', 2.5);
    this.sound.from('motorhost', [this.x, 1, this.z + 2.4], { level: 2, rate: 0.7, reach: 4 });
    this.exhaust(9);
    this.told = 5.6; // først hva som skjedde, så titanen, og så hva du skal gjøre
    chase.time = Math.max(chase.time, COMES.out + chase.extra * 0.4 - 1.4); // og nå kommer den
    return true;
  }

  // Motoren hoster etter hvert drag: røyken puffer, skroget skjelver og lampene blafrer, og så dør den ut igjen.
  cough(delta) {
    this.spin = Math.max(0, (this.spin ?? 0) - delta * (this.engine ? 0.15 : 0.9));
    const { spin, boat: { body } } = this;
    this.shiver = spin * 0.012 * Math.sin(this.time * 47);
    body.position.y = this.shiver;
    this.boat.flutter(!spin || this.engine ? 1 : 0.55 + 0.45 * Math.sin(this.time * 14));
    if (spin > 0.1 && Math.random() < delta * 16 * spin) this.exhaust(1);
  }

  exhaust(n) { for (let i = 0; i < n; i++) this.spray.puff(this.x + (Math.random() - 0.5) * 0.4, 0.75, this.z + 2.9, 0.7, 1.3, (Math.random() - 0.5) * 0.8, 0.6, 1.2 + Math.random()); }

  // Kannen tippes over tanken og heller av seg selv, mens du setter deg til rette.
  pour(delta, time) {
    const { canMesh } = this;
    if (!this.value) this.sound.once('bensin');
    this.value = Math.min(1, this.value + delta / time);
    const at = this.spot('tank');
    canMesh.visible = this.value < 1;
    canMesh.scale.setScalar(0.8);
    canMesh.position.set(at.x + 0.14, at.y + 0.08 + 0.12 * (1 - this.value), at.z - 0.12);
    canMesh.rotation.set(0, 0, 0.35 + 1.1 * Math.min(1, this.value * 3));
    if (this.value === 1) this.step = CORD;
  }

  // Et drag i snora. Motoren går litt lenger for hver gang, til den fenger.
  tug(step) {
    this.tugs = (this.tugs ?? 0) + 1;
    this.sound.once('startsnor');
    this.game.shudder(0.9, 160);
    const last = this.tugs >= (!this.stalled ? step.times : this.game.inVR ? step.again : step.easy) /* på skjerm er ett trykk nok */;
    this.spin = last ? 1 : 0.5 + 0.2 * this.tugs;
    setTimeout(() => { if (!this.gone) this.sound.from('motorhost', [this.x, 1, this.z + 2.4], { level: 1.6, rate: 0.8 + 0.12 * this.tugs, reach: 3 }); }, 160);
    this.exhaust(2);
    if (!last) return false;
    this.running();
    return true;
  }

  running() {
    this.engine ??= this.sound.hold('motor', [this.x, 1, this.z + 2.4], { reach: 3 });
    this.engine.set({ level: 0.7, rate: 0.75 });
  }

  // Motoren går. Gasspaken glir fram, og båten er på vei.
  go() {
    const { game } = this;
    for (const p of Object.values(this.boat.parts)) if (p.light) p.light.uniforms.uGlow.value = 0.08;
    this.canMesh.visible = false;
    this.canMesh.scale.setScalar(1);
    this.stage = 'fart';
    this.boat.body.position.y = 0;
    this.boat.parts.cord.root.position.copy(this.boat.parts.cord.home);
    this.boat.flutter(1);
    this.exhaust(6);
    this.chase?.flee();
    this.running();
    this.sound.atmos.place = 'storm';
    this.attack = { kind: null, wait: 5, side: 1, count: 0, up: 0 };
    game.say('Hold on, Kiki!', 2.5);
  }

  // --- Fart ---

  // Når den er død, styrer båten selv i rolige buer, så du kan se på det som skjer.
  drive(delta) {
    const goal = 5 * Math.sin(this.time * 0.22);
    this.turn += (0.6 * clamp((goal - this.side) / 4, -1, 1) - this.turn) * Math.min(1, delta * 2);
    this.boat.wheel.rotation.z = -this.turn * 0.9;
  }

  steer(delta) {
    const { game } = this;
    let want = 0;
    if (game.inVR) {
      for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'left' && Math.abs(s.gamepad?.axes[2] ?? 0) > 0.15) want = s.gamepad.axes[2];
      // Med bazookaen er det bare spaken, for da trenger du hendene.
      // Hendene på rattet: vinkelen de har dreid siden de tok tak. De må klemme, ellers dro en hånd som bare hvilte inntil rattet, båten til siden.
      const centre = this.boat.tilt.getWorldPosition(new THREE.Vector3());
      let sum = 0;
      let n = 0;
      this.hold ??= {};
      for (const [side, h] of Object.entries(game.hands())) {
        const p = h.position.clone().addScaledVector(h.direction, 0.05).sub(centre);
        const angle = Math.atan2(p.x, p.y * 0.8 - p.z * 0.6);
        if (this.gun.owned || !game.gripping[side] && !game.pulled[side] || p.length() > (this.hold[side] ? 0.6 : 0.42)) { this.hold[side] = null; continue; }
        const last = this.hold[side];
        if (last) { sum += Math.atan2(Math.sin(angle - last.angle), Math.cos(angle - last.angle)); n++; } else game.shudder(0.3, 30);
        this.hold[side] = { angle };
      }
      if (want) this.grip = 0; // spaken bestemmer, og rattet begynner på nytt fra midten
      else if (n) this.grip = clamp((this.grip ?? 0) + sum / n, -1.2, 1.2) * Math.exp(-delta * 0.15); // rattet vil alltid litt tilbake til midten
      else this.grip = (this.grip ?? 0) * Math.exp(-delta * 6);
      if (!want) want = Math.sign(this.grip) * clamp((Math.abs(this.grip) - 0.07) / 0.4, 0, 1);
    } else want = (game.keys.has('KeyD') || game.keys.has('ArrowRight') ? 1 : 0) - (game.keys.has('KeyA') || game.keys.has('ArrowLeft') ? 1 : 0);
    this.turn += (want - this.turn) * Math.min(1, delta * 4.5);
    this.boat.wheel.rotation.z = -this.turn * 0.9;
  }

  sail(delta) {
    const { game } = this;
    if (this.dead?.time > WAVE.after) this.tsunami(delta);
    if (this.wave) this.turn *= Math.exp(-delta * 2);
    else if (this.dead) this.drive(delta);
    else this.steer(delta);
    const { gas } = this.boat.parts;
    gas.root.rotation.x += (-0.65 - gas.root.rotation.x) * Math.min(1, delta * 4);
    this.speed += ((this.wave ? 5 : SPEED * (1 - 0.45 * this.warship.slow)) * (this.safe > SAFE - 0.5 ? 0.6 : 1) - this.speed) * Math.min(1, delta * 0.8);
    this.z -= this.speed * delta;
    const push = (this.knock ?? 0) * (1 - Math.exp(-delta * 7));
    this.knock = (this.knock ?? 0) - push;
    this.side = clamp(this.side + push + this.turn * STEER * smooth(this.speed, 1, 6) * delta, -SIDE, SIDE);
    // Ved brygga går det rett ut først.
    this.x = this.home.x + this.side * smooth(-this.z, 4, 20);
    this.safe = Math.max(0, this.safe - delta);
    this.rough = past(this.z, -10, -120);
    this.engine?.set({ rate: 0.8 + 0.6 * (this.speed / SPEED), at: [this.x, 1, this.z + 2.4], level: 0.75 });
    if (!this.warned && this.z < -14) { this.warned = true; game.say(game.inVR ? 'Grab the wheel!\nDodge the wrecks.' : 'A and D to steer.\nDodge the wrecks.', 5); }
    for (const o of this.course) {
      const { position: p } = o.mesh;
      o.mesh.visible = p.z < this.z + 25 && p.z > this.z - 130;
      if (!o.mesh.visible) continue;
      p.y = heightAt(p.x, p.z, 1) - 0.6;
      if (Math.random() < delta * 0.7 && p.z > this.z - 50) this.spray.puff(p.x + (Math.random() - 0.5) * 3, 0.4, p.z + 1.5, 2.6, 1.3, 0, 2.2, 0);
      if (o.hit || Math.abs(p.x - this.x) > o.r + 0.75 || Math.abs(p.z - this.z) > o.r + 1.9) continue;
      o.hit = true;
      this.knock = Math.sign(this.x - p.x || 1) * 1.6; // båten skyves unna, og ikke i ett rykk
      this.damage('skrogslag');
    }
    // Baugsprøyt.
    if (this.speed > 4 && Math.random() < delta * 9) { const s = Math.random() < 0.5 ? -1 : 1; this.spray.puff(this.x + s * 1.2, 0.2, this.z - 2.2, 1.1, 0.7, s * 2.4, 1.6, -this.speed * 0.5); }
    this.swells = (this.swells ?? 3) - delta;
    if (this.swells < 0) { this.swells = 3 + 3 * Math.random(); this.sound.from('bolge', [this.x + (Math.random() - 0.5) * 16, 0, this.z - 6], { level: 1.1 * this.rough + 0.3, rate: 0.8 + 0.3 * Math.random(), reach: 5 }); }
    if (!this.dead) this.more(this.z - 190);
    while (this.course[0]?.mesh.position.z > this.z + 40) this.course.shift().mesh.removeFromParent();
    this.monster(delta);
    this.find(delta);
    this.resupply(delta);
    if (this.dead?.time > 3 && this.gun.owned) { this.gun.sheathe(); this.gun.owned = false; } // tom, så hånden er ledig til rattet
    // Sjøen gjør det vanskelig å sikte. Det er bare løpet som svaier, aldri bildet.
    const shaky = 0.008 + 0.025 * this.progress + 0.05 * (this.jolt ?? 0);
    this.gun.sway = { x: shaky * (Math.sin(this.time * 1.9) + 0.5 * Math.sin(this.time * 4.3)), y: shaky * 0.8 * (Math.sin(this.time * 1.5 + 1) + 0.4 * Math.sin(this.time * 5.1)) };
    this.gun.help = HELP * (1.1 + 1.2 * this.ease);
    if (this.gun.carry(delta, game.hands(), game.camera, this.clicked)) Object.assign(this.gun.flying.at(-1), ROCKET);
  }

  // Når blekkspruten er borte, blir det stille, og så reiser havet seg. Bølgen kommer forfra og blir brattere og brattere.
  // Båten kjører opp forsiden til den står på høykant, leppa krummer seg over deg, båten tipper bakover, og bølgen sluker deg.
  // Bildet er i vater hele veien. Det er båten og vannet rundt deg som velter.
  tsunami(delta) {
    const { game, breaker } = this;
    if (!this.wave) {
      this.wave = { time: 0, gap: WAVE.far, climb: 0, fall: 0, seen: new Set() };
      this.rumble = this.sound.hold('fallvind', [this.x, 0, this.z - 60], { reach: 40 });
      this.under = new Drowning(game);
    }
    const w = this.wave;
    w.time += delta;
    const once = (name, when, what) => { if (when && !w.seen.has(name)) { w.seen.add(name); what(); } };
    const crash = (name, side, level, rate) => this.sound.from(name, [this.x + side, this.y + 12, this.z - 12], { level, rate, reach: 22 });
    // Fort mens den er langt unna, og så seigt når den suger båten til seg.
    if (w.gap > 0) w.gap = Math.max(0, w.gap - mix(17, 52, smooth(w.gap, 0, 170)) * delta);
    else if (w.climb < 1) w.climb = Math.min(1, w.climb + delta / WAVE.climb);
    else w.fall = Math.min(1, w.fall + delta / WAVE.fall);
    const high = WAVE.high * smooth(w.time, 0, 4.5);
    breaker.set(high, 0.5 * (1 - smooth(w.gap, 0, 150)) + 0.5 * w.climb ** 1.6 + 0.98 * w.fall ** 1.5, 1.7 - 0.6 * smooth(w.climb, 0.5, 1) - 0.5 * smooth(w.fall, 0, 0.5));
    if (w.gap > 0) breaker.place(this.x, this.z - w.gap);
    else {
      // Den henger igjen øverst, og så mister den taket, tipper og faller ut fra veggen.
      const s = WAVE.top * (1 - (1 - w.climb) ** 1.7);
      const on = breaker.at(s, w.on ??= {});
      const out = 7 * w.fall ** 2;
      breaker.place(this.x, this.z, on.z + out);
      // Nede ved foten går dønningen fortsatt, slik brott.js tegner den. Følger ikke båten med, havner du under vannet og ser rett gjennom sjøen.
      const swell = Math.max(...[-2.6, 0, 2.2].map((d) => swellHeight(this.x, this.z + d, air.uTime.value, [0.65, 0.5], wild.value))) * (1 - smooth(on.y / high, 0.02, 0.2));
      w.lift = w.lift === undefined ? swell : mix(w.lift, swell, Math.min(1, delta * 8));
      on.high = LEVEL + on.y + 0.25 + w.lift - 9 * w.fall ** 2.2;
      on.pitch = mix(0.04, on.steep, smooth(w.climb, 0, 0.12)) + 1.15 * smooth(w.fall, 0.1, 0.95);
    }
    this.rumble?.set({ level: 1.2 * smooth(w.time, 0, 4) + 1.8 * (1 - smooth(w.gap, 0, 200)), rate: 0.5 + 0.3 * w.climb, at: [this.x, 14, this.z - Math.max(6, w.gap * 0.5)] });
    this.engine?.set({ rate: 1.4 + 0.7 * w.climb - 1.2 * w.fall, level: 0.75 * (1 - w.fall), at: [this.x, this.y + 1, this.z + 2.4] });
    once('se', w.gap < 230, () => { this.bolts.wait = 0; });
    once('hold', w.gap < 95, () => game.say('HOLD ON!', 3));
    once('nær', w.gap < 60, () => { this.bolts.wait = 0; this.sound.once('titanbrol'); game.shudder(0.8, 900); });
    once('opp', w.climb > 0.02, () => crash('plaskstor', 0, 2, 0.8));
    once('høyt', w.climb > 0.6, () => { this.bolts.wait = 0; crash('bolge', -14, 3, 0.5); crash('bolge', 14, 3, 0.6); });
    once('tipper', w.fall > 0, () => { this.bolts.wait = 0; crash('titanbrol', 0, 2.4, 0.6); this.sound.once('skrogslag'); game.shudder(1, 700); });
    once('slår', w.fall > 0.5, () => { for (const s of [-10, 0, 10]) crash('plaskstor', s, 3, 0.6 + 0.02 * s); game.shudder(1, 1200); });
    this.tick = (this.tick ?? 0) - delta;
    if (this.tick < 0 && w.gap < 40) {
      this.tick = 0.07;
      game.shudder(0.25 + 0.6 * w.climb, 80);
      const s = Math.random() < 0.5 ? -1 : 1;
      this.spray.puff(this.x + s * (1.2 + 2.5 * Math.random()), this.y + 0.4 + 2 * w.climb * Math.random(), this.z - 2 * (1 - w.climb) - Math.random(), 1.5 + 1.6 * Math.random(), 0.9, s * 4, 3 - 5 * w.climb, 5);
    }
    this.under.swallow(smooth(w.fall, 0.3, 0.85));
    if (w.fall < 1) return;
    this.stage = 'velter';
    this.time = 0;
    game.shudder(1, 900);
  }

  // Du er inne i bølgen, og så stopper alt. Resten av havet er i dypnatt.js.
  capsize(delta) {
    const { game } = this;
    this.gun.sheathe();
    this.rumble?.set({ level: 3 * (1 - smooth(this.time, 0.6, 2.6)), rate: 0.4 });
    this.engine?.set({ level: 0 });
    this.under.update(delta);
    if (this.time < CHURNS) return;
    this.close();
    game.quest.finale = new DarkNight(game, () => {
      game.wrecked = true; // øya begynner med at du våkner ved vraket
      game.startTrip('kart', { to: 'oya' });
      Object.assign(game.trip, { plain: true, time: 0.4 });
      game.passage.hide();
      game.veil.visible = true;
      game.veil.material.opacity = 1;
    });
  }

  damage(sound) {
    if (this.safe > 0 || this.stage !== 'fart') return;
    const { game } = this;
    this.safe = SAFE * (1 + 0.6 * this.ease);
    this.hull--;
    this.boat.show(this.hull);
    this.sound.once(sound);
    game.shudder(1, 300);
    this.jolt = 1;
    for (let i = 0; i < 6; i++) this.spray.puff(this.x + (Math.random() - 0.5) * 3, 0.5, this.z - 2.5, 1.7, 0.9, (Math.random() - 0.5) * 5, 3, -this.speed * 0.6);
    if (this.hull > 0) { if (this.hull < 3) game.say(this.hull === 1 ? 'One more hit and you sink!' : '', 2); return; }
    this.stage = 'synker';
    this.sunk++;
    this.time = 0;
    game.write('The sea took you');
    this.sound.once('plaskstor');
  }

  // --- Blekkspruten ---

  monster(delta) {
    const { kraken, attack: a, game } = this;
    const { warship } = this;
    const { root } = kraken;
    if (!root.visible && !this.gun.owned && !warship.at) {
      const row = this.rows.find((r) => r.z < Math.min(RAFT.first, this.z - 150));
      if (row) warship.place(this.home.x + row.x, row.z - 12);
    }
    warship.update(delta);
    if (warship.at ? warship.time < 0 : this.z > -75 && !root.visible) return;
    if (!root.visible) {
      root.visible = true;
      this.sound.shine('stor', 24);
      Object.assign(a, { side: -1, across: -1, up: 0, wait: 6, kind: null });
      const [bx, bz, reach] = warship.at ? [warship.at.x, warship.at.z, 44] : [this.x - 20, this.z - 30, 26];
      this.sound.from('blekkbrol', [bx, 10, bz], { level: 3, reach });
      this.sound.from('armslag', [bx, 0, bz], { level: 2.4, reach: reach * 0.8 });
      game.shudder(0.8, 700);
      game.say('It attacks the navy!', 3);
      this.roar = 3;
    }
    // Den svømmer ved siden av båten, litt foran, så du ser den uten å snu deg.
    const end = Boolean(this.dead);
    if (end) this.dead.time += delta;
    if (end && !this.dead.down && this.dead.time > FALL[1]) this.crash();
    const sinking = end && this.dead.time > FALL[1] - 0.2;
    // Den kommer opp og går ned tungt, uten rykk i noen ende.
    const deep = depth.set(a.up, 0, 0);
    glide(deep, a.sink ??= new THREE.Vector3(), depth2.set(sinking || (a.under > 0 && a.under < DIVE - 1) ? 0 : 1, 0, 0), sinking ? 1.3 : 2.1, delta);
    a.under = Math.max(0, (a.under ?? 0) - delta);
    a.up = deep.x;
    this.hurt = Math.max(0, (this.hurt ?? 0) - delta);
    a.across += (a.side - a.across) * Math.min(1, delta * 0.55); // den svømmer rolig over, foran båten
    const at = v.set(this.home.x + this.side * 0.45 + a.across * 24 + (1.5 + 1.5 * this.part) * Math.sin(this.time * 0.8), 0, this.z - AWAY).clone();
    const held = warship.at ? warship.held : 0;
    if (held) { at.x = mix(at.x, warship.at.x + BEHIND.x, held); at.z = mix(at.z, warship.at.z + BEHIND.z, held); a.wait = Math.max(a.wait, 5); } // først skipet, så deg
    at.y = LEVEL - 27 * BIG * (1 - a.up) + (heightAt(at.x, at.z, 2) - LEVEL) * 0.7;
    if (!this.monsterAt || a.up < 0.12) this.monsterAt = at.clone();
    this.monsterAt.x += (at.x - this.monsterAt.x) * Math.min(1, delta * 1.5);
    this.recoil = (this.recoil ?? 0) + ((end ? 1 : this.hurt) - (this.recoil ?? 0)) * Math.min(1, delta * (this.hurt > 0.5 ? 8 : 2)); // treffet skyver den bakover
    this.monsterAt.y = at.y;
    this.monsterAt.z = at.z - 5 * this.recoil;
    const body = this.monsterAt;
    if (a.up < 0.95 && a.up > 0.05 && Math.random() < delta * 12) this.spray.puff(body.x + (Math.random() - 0.5) * 7 * BIG, 0.6, body.z + 3 * BIG, 4.5 * BIG, 1.9, 0, 4, 0);
    this.roar = Math.max(0, (this.roar ?? 0) - delta);

    a.wait -= delta * (game.quest.left ? 1 : 1.3) * (1 - 0.45 * this.ease); // er tiden ute, slår den litt oftere
    if (!this.gun.owned || !this.gun.load) a.wait = Math.max(a.wait, 1.5); // den venter til du har noe å skyte med
    if (!a.kind && a.wait < 0 && a.up > 0.9 && !end) this.begin(a, this.pick(a));
    this.pose(delta, body);
    if (a.kind) this.strike(delta, a);
    this.acid.update(delta, game.head);
    kraken.update(delta, { at: body, heading: Math.atan2(this.x - body.x, this.z - body.z), look: held ? depth2.copy(game.head).lerp(depth.set(warship.at.x, 3, warship.at.z), held) : game.head, mouth: end ? 1 - 0.6 * smooth(this.dead.time, 1.6, 3) : Math.max(Math.min(1, this.roar), this.left ? 0 : 0.55, a.gape ?? 0), hurt: Math.min(1, this.hurt * 1.6), dying: end ? smooth(this.dead.time, 0.7, 3) : 0, fall: end ? 1.45 * clamp((this.dead.time - FALL[0]) / (FALL[1] - FALL[0]), 0, 1) ** 2.4 : 0, arms: this.arms });
    this.drench.update(delta, { body, up: a.up * (1 - (end ? smooth(this.dead.time, 1.2, 3) : 0)), arms: this.arms, limbs: this.limbs, spray: this.spray, time: this.time });
    this.target.position.copy(kraken.head);
    this.target.position.y += 2.4 * BIG; // midt i munnen
    this.target.closed = !this.gaping && !end;
    const { aimed } = this;
    this.sores.forEach((s, i) => { kraken.spot(i, SORE, s.position); s.closed = i !== aimed; });
    this.raw = (this.raw ?? 1) + ((end ? 0 : 1) - (this.raw ?? 1)) * Math.min(1, delta * 5);
    // Armen som er på vei, lyser sterkest, med et rødt skinn rundt det såre stedet. Er armene borte, er det svelget som lyser.
    const [aim] = a.kind && !a.done && !a.thrown ? a.users : [];
    kraken.sore(this.raw, (i) => (i === aim ? 1.6 : 0.3));
    const lit = !end && (aim !== undefined || this.gaping);
    this.mouth = (this.mouth ?? 0) + ((lit ? 1 : 0) - (this.mouth ?? 0)) * Math.min(1, delta * (lit ? 3 : 8));
    this.glow.visible = this.mouth > 0.02;
    const { uMuch, uTint } = this.glow.material.uniforms;
    uMuch.value = this.mouth * (0.75 + 0.2 * Math.sin(this.time * (a.kind ? 9 : 5)));
    if (lit) uTint.value.set(...(aim === undefined ? [0.62, 0.85, 0.32] : [1, 0.26, 0.07]));
    const spot = aim === undefined ? this.target.position : this.sores[aim].position;
    if (lit) this.glow.position.copy(spot).addScaledVector(c.subVectors(game.head, spot).normalize(), (aim === undefined ? 3.2 : 1.6) * BIG);
    this.glow.scale.setScalar((lit && aim !== undefined ? 1.25 : 1.9) * BIG);
  }

  // Den treffer vannet så tungt at havet reiser seg. Tsunamien begynner her.
  crash() {
    const { game, monsterAt: { x, z } } = this;
    this.dead.down = true;
    for (let i = 0; i < 46; i++) {
      const back = 45 * Math.random();
      const side = (Math.random() - 0.5) * (14 + back * 0.6);
      this.spray.puff(x + side, 1 + 3 * Math.random(), z - 4 - back, 9 + 7 * Math.random(), 3 + 1.4 * Math.random(), side * 0.9, 16 + 20 * Math.random(), 3 * Math.random());
    }
    for (const [name, level, rate] of [['titantramp', 3, 0.5], ['plaskstor', 3, 0.5], ['skrogslag', 2.4, 0.5]]) this.sound.from(name, [x, 2, z - 20], { level, rate, reach: 60 });
    game.shudder(1, 1100);
    game.say('Its fall raised the sea!', 3);
  }

  // Angrepene trekkes fra en pose, så alle kommer, og aldri det samme to ganger på rad. Det første er alltid slaget ovenfra.
  pick(a) {
    const { kinds } = PARTS[this.part];
    if (!a.count) return kinds[0];
    a.bag = (a.bag ?? []).filter((k) => kinds.includes(k));
    if (!a.bag.length) a.bag = [...kinds].sort(() => Math.random() - 0.5);
    const at = Math.max(0, a.bag.findIndex((k) => k !== a.last));
    return a.bag.splice(at, 1)[0];
  }

  // Et nytt angrep. from er siden det kommer fra. Ligger du langt ute, kommer det derfra, så det alltid er plass å kjøre unna.
  begin(a, kind) {
    const { game } = this;
    a.count++;
    Object.assign(a, { kind, last: kind, time: 0, done: false, thrown: false, x: this.side });
    a.windup = PARTS[this.part].windup * rules().warning;
    a.lock = LOCK * rules().warning;
    a.from = Math.abs(this.side) > 5 ? Math.sign(this.side) : Math.random() < 0.5 ? -1 : 1;
    a.spits = kind === 'syre' ? (rules().tough < 1 ? 2 : 3) : 1;
    a.marks = [];
    const spits = kind === 'syre' || kind === 'vifte';
    const live = this.arms.map((_, i) => i).filter((i) => this.limbs[i]);
    const aim = kind === 'feie' ? (i) => -a.from * this.arms[i].tip.x : (i) => Math.abs(this.arms[i].tip.x - this.x);
    a.users = spits ? [] : live.sort((i, j) => aim(i) - aim(j)).slice(0, 1);
    this.sound.from(spits ? 'syre' : 'titanloft', [this.x + a.from * 8, 8, this.z - 8], { level: 1.8, reach: 9 });
    if (a.count === 1) game.say(game.inVR ? 'Shoot that arm, or dodge\nwith the left stick!' : 'Shoot that arm, or\ndodge with A and D!', 4);
  }

  // Der armene er når de ikke gjør noe: noen slår i vannet, og noen veiver i lufta.
  pose(delta, body) {
    const { attack: a } = this;
    const { left } = this;
    const face = Math.atan2(this.x - body.x, this.z - body.z);
    let n = -1;
    this.arms.forEach((arm, i) => {
      const cut = !this.limbs[i];
      if (!cut) n++;
      // Hver arm har sin egen takt, så de aldri beveger seg likt.
      const own = 0.8 + 0.09 * ((i * 5) % 8);
      // Armene den har igjen, fordeler seg i en vifte mot deg, så du alltid kan sikte på dem. Stumpene blir der de er.
      if (!cut) arm.turn = (left > 1 ? (n / (left - 1)) * 2 - 1 : -0.5 * a.side) * (left > 5 ? 2.1 : 1.5);
      const turn = face + arm.turn + 0.2 * Math.sin(this.time * 0.6 * own + i);
      let r = 11 + 3 * Math.sin(this.time * 0.8 * own + i * 1.7);
      let high = i % 3 ? 1 + 5 * Math.max(0, Math.sin(this.time * 0.9 * own + i * 2.1)) : 12 + 4 * Math.sin(this.time * 1.1 * own + i);
      let [pace, curl] = [2.6, i % 3 ? 0.35 : 1.5 + 0.7 * Math.sin(this.time * 0.7 * own + i)];
      if (this.dead) {
        // Først kaster den armene til værs. Så blir de slappe og faller i sjøen etter tur.
        const limp = smooth(this.dead.time, 1 + 0.12 * i, 2.1 + 0.12 * i);
        high = mix(16 + 5 * Math.sin(this.time * 4 + i * 2), -3, limp);
        r = mix(9, 14, limp);
        [pace, curl] = [mix(4.5, 2.2, limp), 2.4 * (1 - limp)];
      } else if (this.hurt || this.recoil > 0.3) {
        // Den krøller armene inn mot seg selv der det gjør vondt.
        high = 15 + 3 * Math.sin(this.time * 3 * own + i * 2);
        r = 5.5;
        [pace, curl] = [5, 2.6];
      }
      arm.want.set(body.x + Math.sin(turn) * r * BIG, body.y + high * BIG, body.z + Math.cos(turn) * r * BIG);
      if (!this.dead && !(this.hurt > 0) && !cut && left > 3 && Math.abs(n - (left - 1) / 2) < 1.1) {
        // De midterste armene holdes foran ansiktet som et skjold.
        const [tx, tz] = [this.x - body.x, this.z - body.z];
        const l = Math.hypot(tx, tz) || 1;
        const o = (n - (left - 1) / 2) * 3.8 * BIG;
        const out = 8 * BIG;
        arm.want.set(body.x + tx / l * out - tz / l * o, (this.kraken.head.y || body.y + 13 * BIG) + 3.4 * BIG - 3 * Math.abs(n - (left - 1) / 2) + 0.6 * Math.sin(this.time * 1.4 + i), body.z + tz / l * out + tx / l * o);
        [pace, curl] = [3.4, 1.1];
      }
      const grip = this.warship.arm(i, arm.want);
      if (grip) { ({ pace, curl } = grip); arm.power += (0.9 - arm.power) * Math.min(1, delta * 4); }
      if (a.kind && a.users.includes(i)) return;
      arm.power += (0.25 - arm.power) * Math.min(1, delta * 2);
      arm.spit = Math.max(0, arm.spit - delta * 2);
      arm.curl = curl;
      arm.whip = 0;
      if (arm.tip.distanceTo(body) > 45 * BIG) { arm.tip.copy(arm.want); arm.speed.set(0, 0, 0); }
      glide(arm.tip, arm.speed, arm.want, pace, delta);
    });
  }

  // Skummet ligger der det kommer til å slå ned. Du blir bare truffet hvis båten er inni det.
  warn(marks) {
    this.danger = marks;
    this.rings.forEach((ring, i) => {
      const m = marks[i];
      ring.visible = Boolean(m) && m.much > 0.02;
      if (!ring.visible) return;
      ring.position.set(this.home.x + m.x, LEVEL + 0.2, this.z + (m.back ?? -2));
      ring.scale.set(m.w * 2.3, 1, m.long);
      ring.material.uniforms.uMuch.value = m.much;
    });
  }

  strikes({ x, w }) { return Math.abs(this.side - x) < w; }

  strike(delta, a) {
    a.time += delta * (1 - 0.25 * this.ease);
    if (a.kind === 'slag') this.slam(delta, a);
    else if (a.kind === 'feie') this.sweep(delta, a);
    else if (a.kind === 'kast') this.hurl(delta, a);
    else this.spit(a);
  }

  // Slaget ovenfra. Det følger deg til LOCK sekunder før det faller.
  slam(delta, a) {
    const { time: t, windup: warn } = a;
    if (t < warn - a.lock) a.x = this.side;
    const x = this.home.x + a.x;
    const [hit, end] = [warn + 0.25, warn + 1.2];
    const arm = this.arms[a.users[0]];
    const zone = { x: a.x, w: WIDE.slag, long: 17, back: -5, much: a.done ? 0 : 0.4 * smooth(t, warn - a.lock - 0.9, warn - a.lock) + 0.6 * smooth(t, warn - a.lock, warn - a.lock + 0.2) };
    this.warn([zone]);
    // Armen løftes tungt og henger over deg mens den svaier. Så legger den seg bakover. Så kommer slaget innenfra og ut, og tuppen smeller ned sist.
    const lift = smooth(t, 0, 1.3);
    const back = smooth(t, warn - 0.9, warn);
    const low = b.set(x, this.y + 0.7, this.z - 1);
    if (t < warn) {
      glide(arm.tip, arm.speed, c.set(x + 2.5 * Math.sin(t * 1.3) * (1 - back), 16 + 3 * back + 1.2 * Math.sin(t * 1.9), this.z - 13 - 3 * back), t < 1.5 ? 3.2 : 4, delta);
      a.start = arm.tip.clone().sub(low);
    } else if (t < end - 0.55) {
      const fall = clamp((t - warn) / (hit - warn), 0, 1) ** 1.8;
      const over = c.set(0, 15, -3); // buen går fram over båten før den kommer ned
      arm.tip.copy(low).addScaledVector(a.start, (1 - fall) ** 2).addScaledVector(over, 2 * fall * (1 - fall));
      if (t > hit) arm.tip.y += 0.5 * Math.sin((t - hit) * 16) * Math.exp(-7 * (t - hit)); // den spretter så vidt på vannet
      arm.speed.set(0, 0, 0);
    } else glide(arm.tip, arm.speed, c.set(x + a.side * 3, LEVEL - 2, this.z - 15), 2.6, delta); // og sklir ned i sjøen igjen
    arm.power = t < warn ? lift : Math.max(0, 1 - (t - warn + 0.12) / 0.26);
    arm.whip = t < warn - 0.1 ? 0 : 1 - smooth(t, hit + 0.2, hit + 0.6);
    arm.curl = t < warn - 0.05 ? 2.6 * lift : t < hit ? -0.3 : 0;
    if (t >= hit && !a.done) {
      a.done = true;
      this.sound.from('armslag', [x, 0, this.z - 4], { level: 2.6, reach: 7 });
      this.game.shudder(0.7, 200);
      for (let i = 0; i < 16; i++) this.spray.puff(x + (Math.random() - 0.5) * 2, 0.3, this.z + 3 - i * 1.5, 2.8, 1.3, (Math.random() - 0.5) * 7, 5 + 3 * Math.random(), -this.speed * 0.5);
      if (this.strikes(zone)) this.damage('skrogslag');
    }
    if (t > end) this.rest(a);
  }

  // Armen feier lavt inn fra den ene siden og stopper midtveis. Kjør bort fra den.
  sweep(delta, a) {
    const { time: t, windup: warn, from: s } = a;
    if (t < warn - a.lock) a.x = this.side;
    const arm = this.arms[a.users[0]];
    const stop = a.x - s * WIDE.feie; // så langt når den
    const end = warn + 0.75;
    const wide = 9;
    this.warn([{ x: stop + s * wide, w: wide, long: 8, back: -3, much: a.done ? 0 : 0.4 * smooth(t, warn - a.lock - 0.9, warn - a.lock) + 0.6 * smooth(t, warn - a.lock, warn - a.lock + 0.2) }]);
    const back = smooth(t, warn - 0.8, warn);
    if (t < warn) {
      glide(arm.tip, arm.speed, c.set(this.home.x + a.x + s * (15 + 8 * back), this.y + 9 * (1 - back) + 2.2 + Math.sin(t * 2), this.z - 22 + 12 * back), 3.6, delta);
      a.start = arm.tip.x - this.home.x;
    } else if (t < end) {
      const k = ((t - warn) / (end - warn)) ** 1.5;
      const x = mix(a.start, stop, k);
      const was = arm.tip.x;
      arm.tip.set(this.home.x + x, mix(arm.tip.y, this.y + 1, Math.min(1, delta * 10)), mix(arm.tip.z, this.z - 2.8, Math.min(1, delta * 7)));
      arm.speed.set((arm.tip.x - was) / Math.max(delta, 0.001) * 0.3, 0, 0);
      if (Math.random() < delta * 40) this.spray.puff(arm.tip.x + s * 2, 0.4, arm.tip.z - 2, 2.6, 1.1, -s * 6, 4 * Math.random() + 2, 0);
      if (!a.done && s * (x - this.side) < 0.6) {
        a.done = true;
        this.sound.from('armslag', [this.x + s, 1, this.z - 3], { level: 2.6, reach: 7 });
        if (this.safe <= 0) this.knock = -s * 2.2; // den dytter båten foran seg
        this.damage('skrogslag');
      }
    } else {
      if (!a.done) { a.done = true; this.sound.from('armslag', [this.home.x + stop, 0, this.z - 4], { level: 2.2, reach: 8 }); this.game.shudder(0.4, 140); }
      if (t > end + 0.3) glide(arm.tip, arm.speed, c.set(this.home.x + a.x + s * 14, LEVEL - 3, this.z - 20), 2.6, delta);
      else arm.tip.set(this.home.x + stop, this.y + 1, this.z - 2.8);
    }
    arm.power = 0.1; // høy bue innerst, og den hadde kommet ovenfra
    arm.curl = t < warn - 0.3 ? 1.1 : 0.2;
    arm.whip = t < warn - 0.2 ? 0.2 : 1;
    if (t > end + 0.9) this.rest(a);
  }

  // Den fisker opp et vrak og kaster det på deg. Du kan skyte armen, vraket i lufta, eller kjøre unna.
  hurl(delta, a) {
    const { time: t, windup: warn, from: s } = a;
    const arm = this.arms[a.users[0]];
    const { position: p } = this.rubble;
    const land = warn + FLIGHT.kast;
    if (t < warn) a.x = this.side;
    const x = this.home.x + a.x;
    if (!a.wreck && t > 0.9) {
      const kind = Math.floor(Math.random() * 2);
      this.wrecks ??= [0, 1].map((i) => { const m = this.shapes[i].mesh.clone(); m.scale.setScalar(1.25); m.visible = false; this.group.add(m); return m; });
      a.wreck = this.wrecks[kind];
      a.wreck.visible = true;
      this.sound.from('plaskstor', arm.tip.toArray(), { level: 2.4, rate: 0.7, reach: 24 });
      for (let i = 0; i < 10; i++) this.spray.puff(arm.tip.x + (Math.random() - 0.5) * 8, 0.5, arm.tip.z, 4, 1.6, (Math.random() - 0.5) * 6, 8 * Math.random(), 2);
    }
    if (t < warn) {
      const swing = smooth(t, warn - 0.7, warn - 0.15);
      const cast = smooth(t, warn - 0.15, warn);
      if (t < 0.9) c.set(this.x + s * 11, LEVEL - 1.5, this.z - 42);
      else c.set(x + s * 8, 24 + 4 * swing - 3 * cast, this.z - 44 - 9 * swing + 20 * cast);
      glide(arm.tip, arm.speed, c, t < 0.9 ? 4.5 : 3.6, delta);
      p.copy(arm.tip);
      a.start = p.clone();
    } else {
      if (!a.thrown) { a.thrown = true; a.start.copy(p); this.sound.from('titanloft', p.toArray(), { level: 2.4, rate: 1.4, reach: 20 }); }
      const k = clamp((t - warn) / FLIGHT.kast, 0, 1);
      p.set(mix(a.start.x, x, k), mix(a.start.y, LEVEL + 0.5, k * k) + 9 * Math.sin(Math.PI * k), mix(a.start.z, this.z - 2.5, k));
      glide(arm.tip, arm.speed, c.set(x + s * 5, 6, this.z - 30), 3, delta);
    }
    const zone = { x: a.x, w: WIDE.kast, long: 9, back: -2.5, much: t < warn ? 0 : smooth(t, warn, warn + 0.15) };
    this.warn([zone]);
    if (a.wreck) { a.wreck.position.copy(p); a.wreck.rotation.set(0.6 + t * (a.thrown ? 2.6 : 0.4), 0.5 * t, 0.4 * Math.sin(t * 2)); }
    arm.power = t < warn ? smooth(t, 0, 1.2) : Math.max(0, 1 - (t - warn) / 0.3);
    arm.curl = t < warn ? 2.2 : 0;
    arm.whip = 0;
    if (t < land) return;
    a.done = true;
    for (let i = 0; i < 18; i++) this.spray.puff(x + (Math.random() - 0.5) * 5, 0.3, this.z - 2.5 + (Math.random() - 0.5) * 5, 3.4, 1.5, (Math.random() - 0.5) * 8, 5 + 6 * Math.random(), -this.speed * 0.5);
    this.sound.from('plaskstor', [x, 0, this.z - 3], { level: 2.8, reach: 8 });
    this.game.shudder(0.7, 240);
    if (this.strikes(zone)) this.damage('skrogslag');
    this.rest(a);
  }

  // Syre: enten klumper etter hverandre, der hver går dit du er når den slipper den, eller tre på en gang i en vifte med åpning imellom.
  spit(a) {
    const { time: t, windup: warn, marks } = a;
    const fan = a.kind === 'vifte';
    const all = fan ? 3 : a.spits;
    const wait = fan ? 0 : SPITS;
    const last = warn + wait * (all - 1) + FLIGHT.syre;
    a.gape = smooth(t, 0.2, warn * 0.8) * (1 - smooth(t, last - FLIGHT.syre + 0.2, last - FLIGHT.syre + 0.8));
    for (let i = 0; i < all; i++) {
      const at = warn + wait * i;
      if (t < at) continue;
      if (!marks[i]) {
        marks[i] = { x: this.side + (fan ? (i - 1) * 9 : 0), w: WIDE.syre, long: 6, back: -1.5, much: 0 };
        if (!fan || !i) this.sound.from('syre', this.target.position.toArray(), { level: 2.4, reach: 24 });
      }
      const m = marks[i];
      if (m.fell) continue;
      const k = (t - at) / FLIGHT.syre;
      m.much = smooth(k, 0, 0.12);
      const x = this.home.x + m.x;
      if (k < 1) { this.acid.fly(i, this.target.position, b.set(x, this.y + 0.7, this.z - 1.5), k); continue; }
      m.fell = true;
      m.much = 0;
      this.acid.burst(i);
      for (let n = 0; n < 5; n++) this.spray.puff(x + (Math.random() - 0.5) * 2, 0.4, this.z - 1 + (Math.random() - 0.5) * 2, 1.8, 1.4, 0, 2, 0);
      this.sound.from('syretreff', [x, 0.5, this.z - 1], { level: 1.6, reach: 4 });
      if (this.strikes(m)) this.damage('syretreff');
    }
    this.warn(marks);
    if (t >= last) a.done = true;
    if (t > last + 0.5) this.rest(a);
  }

  rest(a, more = 0) {
    a.kind = null;
    a.gape = 0;
    a.thrown = false;
    if (a.wreck) a.wreck.visible = false;
    a.wreck = null;
    this.warn([]);
    a.wait = PARTS[this.part].wait * rules().pause + more;
    if (this.monsterAt && Math.random() < 0.3) { this.roar = 1.6; this.sound.from('blekkbrol', [this.monsterAt.x, 12, this.monsterAt.z], { level: 2, rate: 1.1, reach: 18 }); }
    this.acid.clear();
  }

  // --- Vær, hode og båt ---

  weather(delta) {
    const part = past(this.z, ...NIGHT);
    this.city.front.update(delta, { much: 1 - part, near: 1, at: this });
    // Uværet blir verre og verre helt til du er framme. Bare bølgene legger seg inne ved land.
    const p = this.stage === 'fart' || this.stage === 'synker' || this.stage === 'velter' ? this.progress : 0;
    // Rett før tsunamien legger bølgene seg og lufta klarner, så du ser det som kommer.
    this.still = clamp((this.still ?? 0) + (this.dead?.time > WAVE.after - 2.5 ? delta / 3 : -1), 0, 1);
    const { still } = this;
    setMood('by', 'storm', part);
    if (this.chase?.dark) for (const c of [air.uSunny, air.uSoft]) c.value.multiplyScalar(1 - this.chase.dark);
    wild.value = mix(0.07, 0.5 + 1.1 * p, this.rough) * (1 - 0.75 * still);
    wet.value = part * mix(0.6, 1, p);
    this.gale.update(delta, { much: part, p, still, boat: this, out: this.stage === 'fart' && !this.wave });
    // Tåka tetner, men du skal fortsatt rekke å se det du må styre unna.
    air.uThick.value = (air.uThick.value + 0.013 * p * part) * (1 - 0.8 * still);
    for (const c of [air.uLow, air.uGlowing, air.uHigh]) c.value.multiplyScalar(1 - 0.4 * p * part * (1 - still)); // og himmelen mørkner
    // Der skyene sprekker, slår lyset gjennom. Når det klarner før den store bølgen, er det borte.
    air.uGlowing.value.lerp(BREAK.glow, 0.85 * air.uRainy.value);
    air.uSunny.value.lerp(BREAK.sun, air.uRainy.value * (1 - (this.chase?.dark ?? 0)));
    this.banks = (this.banks ?? 1) - delta * p * part;
    if (this.banks < 0 && this.stage === 'fart' && !still) {
      this.banks = 0.22;
      this.spray.puff(this.x + (Math.random() - 0.5) * 44, 1.5 + 2 * Math.random(), this.z - 28 - 30 * Math.random(), 9 + 5 * Math.random(), 4.5, 1.5, 0.2, 1);
    }
    this.bolts.update(delta, { every: mix(8, 2.3, p), strong: mix(0.22, this.wave ? 0.7 : 0.5, p), at: this, on: part > 0.5, far: this.wave ? 430 : 120 });
    const away = this.z < -120;
    if (away !== this.away) { this.away = away; for (const c of [...this.town, ...this.cityThings]) c.visible = !away; }
  }

  ride(delta) {
    const { game, boat: model } = this;
    boat.value.set(this.x, this.z, this.stage === 'start' || this.stage === 'om bord' ? 0 : smooth(-this.z, -4, 8), smooth(this.speed, 1, 7));
    // Båten følger den store dønningen nøyaktig, ellers blir den hengende igjen under vannet. De små bølgene er jevnet ut, så den glir over dem.
    const slow = heightAt(this.x, this.z, 1);
    const small = Math.max(heightAt(this.x, this.z), heightAt(this.x, this.z - 2.6) - 0.3, heightAt(this.x, this.z + 2.2) - 0.3) - slow; // baugen skal også være over
    this.bob = (this.bob ?? small) + (small - (this.bob ?? small)) * (delta ? Math.min(1, delta * 5) : 1);
    this.y = slow + this.bob;
    const on = this.wave?.on; // stedet på den store bølgen, når båten er på vei opp den
    if (on) this.y = on.high;
    const steep = heightAt(this.x, this.z - 4) - heightAt(this.x, this.z + 4);
    const pitch = on ? on.pitch : clamp(steep * 0.05, -0.05, 0.05);
    const roll = clamp((heightAt(this.x + 2, this.z) - heightAt(this.x - 2, this.z)) * 0.07, -0.05, 0.05);
    this.jolt = Math.max(0, (this.jolt ?? 0) - delta * 2.2);
    const down = this.stage === 'synker' ? smooth(this.time, 0, 1.6) * 0.9 : 0;
    model.root.position.set(this.x, this.y - down, this.z);
    const soft = Math.min(1, delta * (on ? 14 : 3) || 1);
    model.body.rotation.x += (pitch + 0.05 * this.jolt + 0.02 * smooth(this.speed, 0, 8) - model.body.rotation.x) * soft;
    model.body.rotation.z += (roll - this.turn * 0.05 - model.body.rotation.z) * soft;
    model.body.rotation.y += (-this.turn * 0.06 - model.body.rotation.y) * soft;
    model.cord();
    model.gauge((this.speed / SPEED) * 0.72 + (this.speed > 1 ? 0.012 * Math.sin(this.time * 17) : 0), this.step > 0 ? 0.9 - 0.7 * this.progress : 0.02);
    this.world.sea.mesh.visible = true;
    // Hodet: der setet er, og alltid i vater.
    const eye = v.copy(this.sat).applyEuler(game.body.rotation);
    // På den store bølgen sitter du fast i båten når den reiser seg, men du ser fortsatt rett fram.
    const [co, si] = on ? [Math.cos(model.body.rotation.x), Math.sin(model.body.rotation.x)] : [1, 0];
    const [up, back] = [SEAT.y * co - SEAT.z * si, SEAT.y * si + SEAT.z * co];
    game.body.position.set(this.x + SEAT.x - eye.x, this.y + up - down * 0.7 - eye.y, this.z + back - eye.z);
    game.low = game.body.position.y;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    model.root.updateMatrixWorld(true);
    hull.value.copy(model.body.matrixWorld).invert();
    // Hvor mye båten flytter deg nå. Det blir mørkt ytterst i synsfeltet når den svinger, løftes eller dyttes.
    const lift = delta && this.high !== undefined ? Math.abs(this.y - this.high) / delta : 0;
    this.high = this.y;
    game.carried = this.stage === 'start' || this.stage === 'om bord' ? 0 : clamp(Math.max(Math.abs(this.turn) * 0.6, smooth(lift, 1, 6), Math.abs(this.knock ?? 0), on ? 0.8 : 0), 0, 1);
    v.set(LANTERN[0], LANTERN[1] + 0.2, LANTERN[2]).applyMatrix4(model.body.matrixWorld).toArray(this.lantern.at);
    this.halos?.userData.follow(this.lantern.at, this.kraken.root.visible && this.attack?.up > 0.3 && !this.dead ? this.kraken : null, this.time);
  }

  // Båten går ned. Du mister et liv, og prøver stormen en gang til. Bazookaen beholder du, og armene du har skutt av, er borte.
  sink(delta) {
    const { game } = this;
    this.gun.sheathe();
    this.speed *= Math.exp(-delta * 1.5);
    this.z -= this.speed * delta;
    this.engine?.set({ level: 0.7 * (1 - smooth(this.time, 0, 0.8)) });
    game.veil.visible = true;
    game.veil.material.opacity = smooth(this.time, 0.5, 1.4);
    game.words.visible = this.time > 1.4 && this.time < 3.2;
    if (this.time < 3.2) return;
    game.quest.lose();
    this.sunk = true;
    this.restart();
  }

  restart() {
    this.chase?.dispose();
    this.chase = null;
    this.city.canMesh.visible = false;
    this.city.titan.hide();
    this.rest(this.attack);
    this.warship.reset();
    this.kraken.root.visible = false;
    this.drench.hide();
    this.monsterAt = null;
    this.missed = false;
    this.dead = this.raftAt = this.crateAt = null;
    if (this.ringing) this.ringing = 0.2; // sank du rett før Pip ringte, kommer det når monsteret er der igjen, mens det fortsatt er under
    this.gun.fill(ROCKETS);
    this.crate.visible = false;
    this.recoil = this.hurt = 0;
    this.glow.visible = false;
    this.mouth = 0;
    this.gun.clear();
    this.raft.visible = this.raftRing.visible = false;
    if (!this.gun.owned) this.gun.root.visible = false;
    this.sit();
    // Motoren går allerede, og du begynner et stykke ute.
    this.z = -40;
    this.speed = 5;
    this.stage = 'fart';
    this.time = 0;
    this.lay();
    this.boat.show(HULL);
    this.attack = { kind: null, wait: 5, side: 1, count: 0, up: 0 };
    this.game.words.visible = false;
    this.game.veil.visible = false;
    this.ride(0);
  }

  close() {
    this.dispose();
    this.game.quest.finale = null;
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    this.call?.dispose();
    this.aloft?.dispose();
    this.chase?.dispose();
    this.chase = null;
    this.bolts.dispose();
    this.gale.dispose();
    const { fires } = this.world;
    fires.fires = fires.fires.filter((f) => f !== this.lantern);
    fires.open = false;
    const { game } = this;
    removeEventListener('mousedown', this.click);
    this.engine?.stop();
    this.kraken.root.visible = false;
    this.kraken.root.removeFromParent();
    this.drench.dispose();
    this.group.traverse((o) => { if (o !== this.group) o.geometry?.dispose(); });
    this.group.removeFromParent();
    for (const c of [...this.town, ...this.cityThings]) c.visible = true;
    this.warship.dispose();
    this.boat.root.position.copy(this.home);
    game.carried = 0;
    this.under?.dispose();
    this.rumble?.stop();
    this.breaker.dispose();
    game.camera.far = this.near;
    game.camera.updateProjectionMatrix();
    boat.value.set(0, 0, 0, 0);
    wild.value = 0.07;
    wet.value = 0;
    air.uBolt.value = 0;
    if (game.sound) game.sound.atmos.place = undefined;
    setMood('by');
    this.city.titan.hide();
  }
}
