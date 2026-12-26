// Spillet med monstre som jager deg, evner og en egen kropp. Bygger på Game i verden/spill.js.
import * as THREE from 'three';
import { BANG, Bow, bowMesh } from './bue.js';
import { ApeVoice } from '../verden/apelyd.js';
import { CELL, HEIGHT, cellIndex } from '../verden/bane.js';
import { EYES, Game } from '../verden/spill.js';
import { Light } from '../verden/lys.js';
import { dropFigure, loadFigure, looseHead } from './figur.js';
import { apeFile } from './valgt.js';
import { Coach } from '../verden/trener.js';
import { underlagAt } from '../verden/underlag.js';
import { Drops, SURFACE } from '../verden/vann.js';
import { Bracelet } from './armband.js';
import { SKILLS, Skills } from './evner.js';
import { PlayerBody } from './kropp.js';
import { Disguise } from './forkledning.js';
import { Shadows } from './skygger.js';
import { KINDS, Monster } from './monster.js';
import { MOST_POWER, Sword } from './sverd.js';
import { BLAST, Blaster, blasterMesh, passes } from './blaster.js';
import { BITES, SCARES, pick } from './skremsel.js';
import { clutch, meet, seize } from './tak.js';
import { Fright } from './stemme.js';
import { Eel } from './aal.js';
import { CASTING } from '../verden/kamp.js';
import { FIERCE, GENTLE, MONSTERS } from '../verden/lett.js';
import { Crowd } from './flokk.js';
import { BOSS_FIGURES } from './bosser.js';
import { BossBar } from './livsmaaler.js';
import { Kite } from './ridderskjold.js';
import { Effects } from './virkning.js';
import { Lurkers } from './husgjest.js';
import { Bears } from './bamser.js';
import { Core, Guard, LATE, Lesson, Loose, OPEN, WEAK, WIDE, hitsWeapon, weaponOf } from './duell.js';
import { Marks, wayOf } from './treff.js';

const FIGURES = { vanlig: './figurer/monster.glb', liten: './figurer/monster-liten.glb', stor: './figurer/monster-stor.glb', sag: './figurer/monster-sag.glb', kriger: './figurer/monster-kriger.glb', kjempe: './figurer/monster-kjempe.glb', kryper: './figurer/monster-kryper.glb', hornet: './figurer/monster-hornet.glb', spytter: './figurer/monster-spytter.glb', mutant: './figurer/mutant-2.glb', sagmann: './figurer/sagmann.glb', ...BOSS_FIGURES };
const COSTUMES = { ...FIGURES, vakt: './figurer/vakt-lett.glb', titan: './figurer/titan-lett.glb' }; // de du kan være
const GIANT = './figurer/romvesen-2.glb';
const GIANT_ARM = './figurer/romvesen-arm.glb';
// Hvilke monstre som er på hvert kart, der ikke kartet selv sier noe annet.
const CAST = { 'martins-kart': ['vanlig', 'sag', 'stor'], bum: ['vanlig', 'sag', 'liten'], romskip: ['sag', 'kryper', 'hornet'], gladiator: ['vanlig', 'liten', 'kryper'], bossjakt: ['vanlig', 'stor'], gjemsel: ['vanlig', 'kryper', 'hornet'], andre: ['vanlig', 'liten', 'sag'] };
const MOVES = ['./figurer/angrep.glb', './figurer/angrep-sag.glb']; // angrepene, for de vanlige og for den med saga
const EEL = { hav: './figurer/dypaal.glb', basseng: './figurer/aal.glb' };
const BEAR = './figurer/bamse.glb';
const UP = new THREE.Vector3(0, 1, 0);
const MOST = 3; // så mange monstre kan være i rommet samtidig, ellers hakker det i brillene
const PACKED = 4; // i arenaen kan det være én til
const GRIT = [2.2, 0.9]; // har du sverdet, tåler de så mange ganger mer, og litt til for hver del på sverdet
const HUM = [0.09, 0.7];  // hvor høyt sverdet freser i ro og midt i et slag
const CLONK = 1.5; // sekunder mellom hver gang sverdet lager lyd mot en vegg
const STRIDE = 0.7; // så lenge etter at sverdhånden var i bakken, regnes den som et skritt og ikke et slag

// Etter at det har bitt, i sekunder. Bildet blir mørkt og lyst igjen én gang.
const DARKEN = 1.30;    // det begynner å bli mørkt
const DARK = 1.55;      // helt svart
const BACK = 3.4;       // du våkner i basen
const LIT = 4.3;        // lyset er tilbake

const AIM = 0.045; // så mye ved siden av kan siktet ligge og likevel hjelpe deg, i radianer
const SORE = 1.6;          // sekunder fra ålen stikker deg til den kan gjøre det igjen
const SHOVED = 4;          // så fort kroppen dens skyver deg unna, i meter i sekundet
const GLIMPSE = [55, 130]; // sekunder mellom glimtene

const smooth = THREE.MathUtils.smoothstep;
const DISSOLVE = 1.5; // så lenge er et hode som løsner, på vei bort i lys
const v = new THREE.Vector3();
const toward = new THREE.Vector3();
const mouth = new THREE.Vector3();
const crown = new THREE.Vector3(); // veien issen din peker

// Mørket som lukker seg rundt synsfeltet, og teksten etterpå. Sitter fast foran øynene.
function makeCurtain() {
  const curtain = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 16), new THREE.ShaderMaterial({
    uniforms: { uShut: { value: 0 }, uInk: { value: 0 } },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uShut, uInk; varying vec3 vDir;
      float rand(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
      float cloud(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(rand(i), rand(i + vec2(1, 0)), f.x), mix(rand(i + vec2(0, 1)), rand(i + 1.0), f.x), f.y); }
      void main() {
        float edge = 1.0 - (normalize(vDir).z * -0.5 + 0.5); // 0 rett fram, 1 bak
        float dark = smoothstep(0.0, 0.35, edge * 0.7 + uShut * 1.4 - 0.7);
        dark = max(dark, smoothstep(0.75, 1.0, uShut));
        float alpha = dark * min(1.0, uShut * 4.0);
        // Mørket kryper inn fra kantene og renner nedover.
        vec2 at = vDir.xy / 0.4;
        float drop = cloud(at * 7.0) * 0.6 + cloud(at * vec2(19.0, 6.0) + vec2(0.0, uInk * 1.5)) * 0.4;
        float ink = smoothstep(0.0, 0.10, drop + 0.75 * length(at) - 1.12 + 0.42 * uInk) * step(0.01, uInk) * step(vDir.z, 0.0);
        vec3 c = mix(vec3(0.012, 0.016, 0.022) * (0.35 + 0.9 * drop), vec3(0.0), alpha);
        gl_FragColor = vec4(c, max(alpha, ink * 0.94));
      }`,
    side: THREE.BackSide, transparent: true, depthTest: false, depthWrite: false,
  }));
  curtain.renderOrder = 1000;
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const pen = canvas.getContext('2d');
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = '#c9b98a';
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  const text = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.25), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
  text.position.z = -1.5;
  text.renderOrder = 1001;
  // Et helt svart rom rundt deg. Bare monsteret tegnes foran det.
  const night = new THREE.Mesh(new THREE.SphereGeometry(0.5, 12, 8), new THREE.MeshBasicMaterial({ color: 0, side: THREE.BackSide, depthFunc: THREE.AlwaysDepth }));
  night.renderOrder = 900;
  curtain.visible = text.visible = night.visible = false;
  // Den store linja er alltid den samme. Under står det hvor mange liv du har igjen.
  const write = (below) => {
    pen.clearRect(0, 0, 1024, 256);
    pen.font = '700 130px ui-rounded, system-ui, sans-serif';
    pen.fillText('It got you', 512, below ? 88 : 128);
    pen.font = '500 62px ui-rounded, system-ui, sans-serif';
    pen.fillText(below, 512, 205);
    map.needsUpdate = true;
  };
  return { curtain, text, write, blackness: night };
}

// Blasteren som ligger og venter på bakken.
export const blasterItem = () => blasterMesh().root;

// Og buen, til banene som gjemmer den. Hent den med game.gainBow().
export const bowItem = () => bowMesh().root;

// Hvert høydepunkt i kampen har sin egen vibrasjon: [styrke, millisekunder, pause etterpå].
const JOLTS = {
  parade: [[1, 40, 25], [1, 70]],
  lystreff: [[1, 130, 20], [0.35, 70, 20], [0.35, 70]],
  avvæpnet: [[1, 90, 60], [0.6, 60, 70], [0.35, 40]],
  nådestøt: [[0.35, 140], [1, 320]],
  bossfall: [[1, 260, 60], [0.8, 220, 50], [0.5, 200]],
  brøl: [[0.35, 160], [0.6, 260], [0.35, 240]],
};

export class HuntGame extends Game {
  // Med unmarked: true kommer det et monster også på kart der ingen har satt det ut.
  constructor(container, { unmarked = false } = {}) {
    super(container);
    this.unmarked = unmarked;
    Object.assign(this, makeCurtain());
    this.camera.add(this.curtain, this.text, this.blackness);
    this.scare = null;
    this.monsters = [];
    this.skills = new Skills();
    this.bracelet = new Bracelet();
    this.sword = new Sword();
    this.queue = [];    // fiendene i bølgen som ikke har kommet opp ennå
    this.arena = false; // på et kart med sverd kommer fiendene bare i bølger
    this.blaster = new Blaster(this.scene);
    this.blaster.onSound = (what) => this.blasterSound(what);
    this.bow = new Bow(this.scene, {
      onSound: (name, volume, pitch) => this.sound?.from(name, this.head.toArray(), { level: volume, rate: pitch }),
      onBang: (at) => this.explode(at),
    });
    this.effects = new Effects(this.scene, () => this.context);
    this.crowd = new Crowd(this.scene, (at, rock) => {
      const near = Math.max(0, 1 - Math.hypot(at.x - this.head.x, at.z - this.head.z) / 7);
      if (near) this.shudder(near, 260);
      const floor = this.bane.groundAt?.(at.x, at.z) ?? 0;
      this.splinters.burst(34, floor, (d) => {
        const w = Math.random() * 2 * Math.PI;
        d.at.set(at.x + Math.cos(w) * 0.3, floor + 0.05, at.z + Math.sin(w) * 0.3);
        d.speed.set(Math.cos(w) * 3, 1.5 + 3 * Math.random(), Math.sin(w) * 3);
      });
      if (!rock) return;
      this.sound?.from('sandbrudd', [at.x, 0.3, at.z], { level: 1.1, rate: 1.3, reach: 5 });
      this.world?.arena?.crater(at.x, at.z, at.wide);
    });
    this.crowd.onDust = (at, wide) => {
      this.world?.arena?.crater(at.x, at.z, wide);
      const floor = this.bane.groundAt?.(at.x, at.z) ?? 0;
      this.splinters.burst(6, floor, (d) => {
        d.at.set(at.x + (Math.random() - 0.5) * 0.6, floor + 0.05, at.z + (Math.random() - 0.5) * 0.6);
        d.speed.set((Math.random() - 0.5) * 2, 1.5 + 2 * Math.random(), (Math.random() - 0.5) * 2);
      });
    };
    // Skudd i vifte, rett mot deg og til sidene.
    this.crowd.onShoot = (m, { fan, spread = 0, speed, size, plasma }) => {
      const { Munn, Hode, Bryst } = m.figure.bones;
      const from = (Munn ?? Hode ?? Bryst).getWorldPosition(new THREE.Vector3());
      const way = (m.prey?.eye ?? this.head).clone().sub(from).normalize();
      from.addScaledVector(way, 0.25 * m.kind.size);
      for (let i = 0; i < fan; i++) this.blaster.send(from, way.clone().applyAxisAngle(UP, (i - (fan - 1) / 2) * spread), false, speed, size, 0, { who: m, spit: !plasma });
      m.voice.once(plasma ? 'plasma' : 'spytt', 1, undefined, plasma ? 0.7 : 0.8);
    };
    this.bar = new BossBar(this.scene);
    this.kite = new Kite(this.scene);
    this.targets = [];  // ting blasteren kan ødelegge: { position, radius, hit() }
    this.sparks = new Drops(this.scene, 90, [0.75, 0.3, 1], { lit: { value: 1.2 }, size: 0.018 });
    this.heads = [];    // hoder som går i oppløsning
    this.motes = new Drops(this.scene, 160, [0.6, 0.95, 0.9], { lit: { value: 1.1 }, size: 0.016 }); // lys som spruter der du treffer
    this.splinters = new Drops(this.scene, 70, [0.42, 0.33, 0.22], { lit: { value: 0.8 }, size: 0.045 });
    this.gold = new Drops(this.scene, 120, [1, 0.72, 0.25], { lit: { value: 1.3 }, size: 0.02 }); // lyset som spruter fra det svake punktet
    this.guard = new Guard();
    this.loose = new Loose(this.scene);
    this.lesson = new Lesson(this.scene);
    this.marks = new Marks(this.scene);
    this.embers = new Drops(this.scene, 70, [1, 0.3, 0.06], { lit: { value: 1.4 }, size: 0.032 }); // gnistene som stiger av en rasende boss
    this.lag = { left: 0, much: 1 }; // et kort øyeblikk der monstrene går saktere
    this.cores = [];
    this.advised = new Set(); // rådene du har fått om kampen
    this.scene.add(this.skills.panel, this.bracelet.root, this.bracelet.loose, this.sword.root);
    this.onState = () => {};
    this.onDeath = () => {};
  }

  // Monstrene slik musikken og resten av spillet ser dem: x, z og state.
  get hunters() { return this.monsters.filter((m) => m.sunk < 1).map((m) => m.hunter).filter((h) => h.state !== 'borte'); }

  // Hvor mørkt det er ute, fra 0 om dagen til 1 om natta. På kart uten dag er det alltid natt.
  get night() { return this.world?.night ?? 1; }

  async open(bane) {
    const far = bane.things.some((t) => t.type === 'romvesen');
    const danger = bane.settings.danger ?? 0;
    const homes = bane.things.filter((t) => t.type === 'monster' && bane.floorAt(t.x, t.y) && t.kind !== 'aal').slice(0, MONSTERS[bane.key] ?? MOST);
    const sea = bane.sea; // i havet er det bare ålen
    const cast = CAST[bane.key] ?? CAST.andre;
    const kindOf = (t, i) => t.kind ?? cast[i % cast.length];
    const fighting = far || danger >= 0.5 || bane.things.some((t) => t.type === 'sverd');
    // Bare figurene som trengs på dette kartet, blir hentet.
    const kinds = [...new Set(['vanlig', ...homes.map(kindOf), ...(bane.later ? cast : bane.key === 'arena' ? CASTING : fighting ? ['kriger', 'kjempe', 'sag', 'hornet'] : [])])].filter((k) => FIGURES[k]);
    const eel = Eel.kindFor(bane);
    const { travelling } = this;
    const bears = Bears.livesOn(bane);
    const [player, giant, giantArm, eelFile, bearFile, ...figures] = await Promise.all([apeFile(), ...(far ? [GIANT, GIANT_ARM] : [null, null]), eel && EEL[eel], bears && BEAR, ...kinds.map((k) => FIGURES[k])].map((path) => path && loadFigure(path)));
    const files = Object.fromEntries(kinds.map((k, i) => [k, figures[i]]));
    this.moves = fighting ? await Promise.all(MOVES.map(loadFigure)) : null;
    if (this.travelling !== travelling) throw new Error('It took too long.'); // du er alt sendt tilbake
    const fresh = !travelling || Boolean(bane.single);
    await super.open(bane);
    if (fresh) {
      this.loseSkills();
      this.loseSword();
      // Du fortsetter der du slapp, med det du hadde.
      if (this.resume) {
        const has = (id) => Object.hasOwn(SKILLS, id);
        this.keepSkills(this.resume.skills.filter(has), this.resume.waiting.filter(has));
        const { sword } = this.resume;
        if (sword) Object.assign(this.sword, { owned: sword.owned, power: Math.min(MOST_POWER, sword.power) });
        this.blaster.owned = Boolean(sword?.blaster);
      }
      this.resume = null;
    }
    this.targets.length = 0;
    this.bow.reset();
    this.blaster.reset();
    this.queue.length = 0;
    this.arena = bane.things.some((t) => t.type === 'sverd');
    this.sword.open(bane);
    const light = this.world.light ?? new Light(bane); // det samme lyset som i rommet, også ildfatene i arenaen
    const make = (more) => new Monster(files, light, bane, this.sound.master, this.context, { ...more, moves: this.moves, gentle: bane.gentle ?? GENTLE[bane.key], fierce: this.fierce });
    this.crowd.reset();
    this.effects.reset();
    this.monsters = homes.map((t, i) => make({ danger, home: t, kind: kindOf(t, i), place: i }));
    // Denne brukes når ingen har satt ut noe monster, og til prank-husene der.
    if (!this.monsters.length && !sea) this.monsters = [make({ unmarked: this.unmarked })];
    while (this.arena && this.monsters.length < PACKED) this.monsters.push(make({ danger }));
    for (const m of this.monsters) { m.onArmour = (...how) => this.crack(...how); m.onFall = (o) => this.thud(o); m.onShield = (...how) => this.clang(...how); }
    if (this.arena) for (const m of this.monsters) { m.restart(0, 0); m.banish(); m.sunk = 1; }
    this.me = new PlayerBody(player, light);
    this.figureLight = light;
    this.scene.add(this.me.root, ...this.monsters.map((m) => m.root));
    this.giants = far ? new Shadows(giant, giantArm, light, bane, this.sound.master, this.context, {
      path: () => this.world?.path ?? [], onHit: (near) => { if (near > 0.05) this.shudder(near, 120 + 250 * near); },
      onAim: () => { if (!this.advised.has('hånd')) { this.advised.add('hånd'); this.say?.('Watch the shadows!\nKeep moving.', 5); } },
    }) : null;
    if (far) this.scene.add(this.giants.group);
    this.eel = eel ? new Eel(eelFile, eel, light, bane, this.sound.master, this.context) : null;
    if (eel) {
      this.eel.tame(this.fierce);
      this.eel.wait = this.eel.choices.first;
      this.scene.add(this.eel.root);
    }
    this.bears = bears ? new Bears(bearFile, light, bane, this.scene, this.sound.master, this.context, (...how) => this.shudder(...how)) : null;
    this.lurkers = bears ? new Lurkers(files.vanlig, light, bane, this.scene, this.sound) : null;
    this.heart = 0;
    this.glimt = GLIMPSE[0] * (0.6 + 0.8 * Math.random());
    this.fright ??= new Fright(this.context);
    this.big = 1;
    this.fists = {};
    const start = bane.start();
    this.restart((start.x + 0.5) * CELL, (start.y + 0.5) * CELL);
  }

  // Henter det som trengs for å komme i gang på et kart, mens man fortsatt er i menyen.
  static prepare(key) { return Promise.all([apeFile(), ...CAST[key].map((k) => FIGURES[k])].map(loadFigure)); }

  // Henter ett slag til mens man spiller. Svarer med noe som lærer monstrene det, når det passer at bildet stopper et øyeblikk.
  // Kroppene som bare er bosser, er det nok at ett av dem kan.
  async recruit(kind) {
    const file = await loadFigure(FIGURES[kind]);
    const own = kind in BOSS_FIGURES;
    return () => {
      // Hos bossene er det det siste monsteret som kan alle kroppene. De små bruker det sist.
      const some = own ? this.monsters.slice(-1) : this.monsters;
      for (const m of some) { m.learn(kind, file, own); m.boss ||= own; }
      some[0]?.figures[kind].root.traverse((o) => { if (o.material?.map) this.renderer.initTexture(o.material.map); });
    };
  }

  // Bytter kroppen din med den apen som er valgt nå. Svarer sant når den er på plass.
  async changeApe() {
    const { bane } = this;
    const path = apeFile();
    const file = await loadFigure(path);
    if (path !== apeFile() || this.bane !== bane || !this.me) return false; // du valgte noe annet imens
    const old = this.me;
    const me = new PlayerBody(file, old.figure.light);
    me.legs = old.legs;
    Object.assign(me, { turn: old.turn, last: old.last, speed: old.speed });
    me.root.visible = old.root.visible;
    this.me = me;
    this.scene.add(me.root);
    old.dispose();
    // Bildene til den forrige tar plass på skjermkortet. De lastes opp igjen hvis du velger den på nytt.
    for (const { geometry, material } of old.figure.meshes) { geometry.dispose(); material.map?.dispose(); }
    return true;
  }

  // Kroppen har et eget utseende når du er usynlig. Det gjøres klart på forhånd, så det ikke hakker når du bruker evnen.
  rehearse() {
    if (!this.me) return;
    const { faint } = this.me;
    this.me.ghost(true);
    this.renderer.compile(this.me.root, this.camera, this.scene);
    this.me.ghost(Boolean(faint));
  }

  close() {
    this.endScare();
    for (const h of [...this.heads]) this.drop(h);
    this.motes.clear();
    this.gold.clear();
    this.embers.clear();
    this.marks.clear();
    this.lag.left = 0;
    this.loose.clear();
    this.guard.reset();
    this.kite.reset();
    this.lesson.on = 0;
    this.lesson.group.visible = false;
    for (const c of this.cores) c.mesh.visible = false;
    this.splinters.clear();
    for (const m of this.monsters) m.dispose();
    this.me?.dispose();
    this.dress(null);
    this.giants?.dispose();
    this.eel?.dispose();
    this.bears?.dispose();
    this.lurkers?.dispose();
    this.lurkers = null;
    this.giants = this.eel = this.bears = null;
    this.monsters = [];
    this.me = null;
    this.skills.panel.visible = this.bracelet.root.visible = this.bracelet.loose.visible = this.sword.root.visible = this.blaster.root.visible = false;
    this.blaster.reset();
    super.close();
  }

  place(start) {
    super.place(start);
    this.me?.reset();
    // Falt du i et hull, begynner jakten på nytt.
    if (this.trip?.kind === 'hull') this.restart((start.x + 0.5) * CELL, (start.y + 0.5) * CELL);
  }

  // Portaler og hull virker ikke mens et monster har tak i deg.
  startTrip(kind, target, ...why) {
    if (!this.scare) super.startTrip(kind, target, ...why);
  }

  // Monstrene går tilbake til plassene sine, og du får litt fred.
  restart(x, z) {
    this.eel?.reset({ x, z });
    this.bears?.reset();
    if (!this.arena) {
      for (const m of this.monsters) { m.grit = this.grit; m.restart(x, z, this.night); }
      // Ruinbyen og øya har sine egne fiender, se verden/ruinkapittel.js. Der får ikke dette monsteret være med.
      // Spillmodusene i gangene har prowled, for der er det de vanlige monstrene som går rundt.
      if (this.bane.chapter && !this.bane.prowled) for (const m of this.monsters) { m.banish(); m.sunk = 1; }
      return;
    }
    // I arenaen går de som er igjen, ned i bakken og bak i køen. Så kommer de opp på nytt.
    this.queue.push(...this.monsters.filter((m) => m.away <= 0).map((m) => m.name));
    this.bury();
    this.pause = 3;
  }

  // Alle fiendene er borte med én gang.
  bury() {
    for (const m of this.monsters) {
      m.settle();
      m.banish();
      m.sunk = 1;
      m.show();
    }
  }

  // Tømmer arenaen, så kampen kan begynne på nytt.
  clearFoes() {
    this.queue.length = 0;
    if (this.arena) this.bury();
  }

  // Sverdet slik det var da du kom til banen. Var det ikke ditt ennå, står det i vannet igjen.
  resetSword({ owned, power, blaster = false }) {
    this.bow.reset();
    this.blaster.owned = blaster;
    this.blaster.reset();
    this.sword.owned = owned;
    this.sword.power = power;
    this.sword.open(this.bane);
  }

  // Lyset er pause, men det har en pris: hver gang det kommer på, står monstrene én meter nærmere.
  setLight(on) {
    if (this.scare && on) return;
    super.setLight(on);
    if (!on || this.trip) return;
    for (const m of this.monsters) {
      if (m.root.visible && m.hunter.approach({ x: this.head.x, z: this.head.z })) m.show();
    }
  }

  // --- Evnene ---

  // Spilleren fant et minnekort. Evnen virker når kortet er satt inn i armbåndet. Uten navn blir det den neste i rekka.
  gainSkill(id) {
    const got = this.skills.pick(id, this.bracelet.waiting);
    if (got) this.bracelet.give(got);
    else this.skills.refresh();
    this.flat('evne', 0.4);
    if (!got) this.say?.('Powers ready!', 4);
    else if (this.inVR) this.say?.(`${SKILLS[got].name}\nPut it in your bracelet.`, 5);
    return got;
  }

  // Evnene du hadde da du kom til banen. Kortene som ikke var satt inn, ligger i hånden igjen.
  keepSkills(owned, waiting) {
    for (const id of owned) if (!this.skills.owned.has(id)) this.skills.earn(id);
    this.skills.keep(owned);
    this.bracelet.clear();
    for (const id of waiting) this.bracelet.give(id);
  }

  loseSkills() {
    this.skills.clear();
    this.bracelet.clear();
  }

  // Armbåndet følger høyre arm, og kortet du har funnet, ligger i venstre hånd.
  wearBracelet(delta, hands) {
    const { bracelet, skills } = this;
    const visible = !this.scare && !this.trip;
    bracelet.loose.visible = visible;
    const id = bracelet.update(this.light ? 0 : delta, {
      arm: this.inVR && hands.R && this.me.root.visible ? this.me.forearm() : null,
      hand: this.inVR ? hands.L : null, camera: this.camera, skills, visible,
    });
    if (!id) return;
    skills.earn(id);
    this.flat('evne', 0.9);
    this.say?.(`${SKILLS[id].name}!\n${SKILLS[id].about}`, 5);
  }

  pressNext() {
    if (this.quest?.chapter?.pressNext?.()) return; // når du bygger, er det noe annet du blar i
    this.skills.next();
  }

  pressUse() {
    if (this.light || this.scare || this.trip) return;
    if (this.quest?.chapter?.pressUse) { this.quest.chapter.pressUse(); return; }
    const id = this.skills.use();
    if (!id) return;
    this.flat('evne', 0.5);
    this.show(id);
    const near = this.monsters.filter((m) => m.root.visible && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 12);
    if (id === 'brol') {
      this.flat('hyl2', 0.8);
      for (const m of near) m.hunter.fear = 7;
      if (this.eel?.near < 14) this.eel.hurt();
    }
    if (id === 'frys') for (const m of near) this.sparkle(m);
    if (id === 'frys') for (const m of this.monsters) m.hunter.stun = Math.max(m.hunter.stun, SKILLS.frys.time);
    if (id === 'frys' && this.eel) this.eel.stun = SKILLS.frys.time;
    if (id === 'usynlig') for (const m of this.monsters) { m.hunter.state = m.hunter.state === 'borte' ? 'borte' : 'lusker'; m.hunter.goal = null; }
  }

  // Rim som løsner fra det som fryser.
  sparkle(m) {
    this.sparks.burst(10, this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0, (d) => {
      d.at.copy(m.root.position).add(v.set(Math.random() - 0.5, 0.4 + 1.4 * Math.random(), Math.random() - 0.5).multiplyScalar(m.kind.size));
      d.speed.set(Math.random() - 0.5, 0.6 * Math.random(), Math.random() - 0.5);
    });
  }

  // Viser og lar deg høre at en evne virker.
  show(id) { this.effects.start(id, v.copy(this.head).setY(this.bane.groundAt?.(this.head.x, this.head.z) ?? 0), this.sound.master); }

  // Hendene i VR, til å plukke opp ting med.
  grips() { return Object.values(this.hands()); }

  // Stemmen til noen på kartet. I havet er det bare ålen som har en.
  get voice() { return (this.monsters[0] ?? this.eel)?.voice; }

  // En lyd midt i hodet, uten retning.
  flat(name, volume, pitch = 1) { const { voice } = this; voice?.once(name, volume, voice.output, pitch); }

  // Apen sier fra om hvordan den har det, når det er plass til det.
  voicing(delta) {
    this.mouth ??= new ApeVoice(this);
    this.mouth.update(delta, !this.scare && !this.trip && !this.light && !this.arena && !this.under && !this.disguised && !this.quest.opening && !this.quest.finale && !(this.sound?.shining > 0.7));
  }

  // Kjempearmene: treffer en neve et monster, flyr det bakover. På skjermen slår du det som er rett foran deg.
  punch(delta, hands) {
    const hit = (m, x, z) => {
      if (m.hunter.stun > 1) return;
      m.shove(x, z, 4);
      m.hunter.stun = 4;
      m.shaking = false;
      m.hunter.state = 'lusker';
      m.voice.once('slag', 1);
      this.shudder(1, 160);
      this.splinters.burst(24, this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0, (d) => {
        d.at.copy(m.root.position).setY(m.root.position.y + m.kind.size);
        d.speed.set(m.hunter.x - x, 0, m.hunter.z - z).normalize().multiplyScalar(5).add(v.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(4));
      });
    };
    for (const m of this.monsters) {
      if (!m.root.visible) continue;
      const { x, z } = m.hunter;
      const high = m.root.position.y + 2 * m.kind.size;
      if (this.inVR) {
        for (const [side, h] of Object.entries(hands)) {
          const before = this.fists[side];
          const reach = h.position.clone().addScaledVector(h.direction, 0.35);
          const speed = before ? reach.distanceTo(before) / delta : 0;
          if (speed > 2 && reach.y < high && Math.hypot(reach.x - x, reach.z - z) < 0.75 * m.kind.size) hit(m, this.head.x, this.head.z);
        }
      } else if (Math.hypot(x - this.head.x, z - this.head.z) < 1.9 && (x - this.head.x) * this.forward.x + (z - this.head.z) * this.forward.z > 0) hit(m, this.head.x, this.head.z);
    }
  }

  // --- Sverdet og bølgene ---

  get swordPower() { return this.sword.power; }

  gainSword() {
    this.sword.owned = true;
    this.sword.stone = null;
  }

  // En del til sverdet. Det blir lengre, slår hardere og får ett lyn til.
  // Sverdet freser så vidt når det er i ro, og bruser opp når det svinges. Jo flere deler, jo dypere. Hvert treff har sin egen utladning.
  hum(delta, sword) {
    const { sound } = this;
    const on = Boolean(sound && sword.owned && sword.root.visible && sword.end && !sword.dead && !this.bow.owned && !this.scare && !this.trip);
    if (this.fizz && (!on || this.fizz.sound !== sound)) { this.fizz.loop.stop(); this.fizz = null; }
    if (sword.struck) {
      sword.struck = false;
      if (on) this.hitVoice(sword.end)?.once('etreff', Math.min(1, 0.6 + 0.08 * sword.power + 0.2 * (sword.force - 1)), undefined, 1.08 - 0.05 * sword.power);
    }
    if (!on) return;
    this.fizz ??= { sound, loop: sound.hold('energi', sword.end.toArray(), { reach: 0.8 }), heat: 0 };
    const { fizz } = this;
    const heat = this.striding ? 0 : THREE.MathUtils.clamp(sword.swing > 0 ? 1 : sword.speed / 7, 0, 1);
    fizz.heat += (heat - fizz.heat) * Math.min(1, delta * (heat > fizz.heat ? 18 : 5));
    fizz.loop.set({ level: HUM[0] + (HUM[1] - HUM[0]) * fizz.heat ** 1.5, rate: (1 - 0.05 * sword.power) * (1 + 0.45 * fizz.heat), at: sword.end.toArray() });
  }

  gainSwordPart() {
    const { sword } = this;
    sword.power = Math.min(MOST_POWER, sword.power + 1);
    sword.flash = 1;
    this.flat('etenn', 0.9, 1 - 0.05 * sword.power);
    this.say?.(sword.power < MOST_POWER ? this.bane.key === 'gladiator' ? `Sword ${sword.power} of ${MOST_POWER}` : 'Stronger sword!' : 'The sword is complete!', 4);
  }

  loseSword() {
    this.sword.lose();
    this.bow.reset();
    this.blaster.owned = false;
    this.blaster.reset();
  }

  // Blasteren minibossen slapp. Den sitter på venstre hånd, og man kan fortsatt gå med den.
  gainBlaster() {
    this.blaster.owned = true;
    this.flat('evne', 0.8);
    this.say?.(this.inVR ? 'Left trigger to shoot.\nHold to charge.' : 'Right click to shoot.\nHold to charge.', 5);
  }

  // Buen med sprengpiler. Så lenge du har den, er sverdet og blasteren borte.
  gainBow() {
    this.bow.gain();
    this.flat('evne', 0.8);
    this.say?.(this.inVR ? 'Grab the string: right trigger.\nPull, aim, let go!' : 'Hold right click to pull.\nLet go to shoot!', 5);
  }

  // Avtrekkeren på høyre hånd.
  get pinching() {
    for (const s of this.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') return Boolean(s.gamepad?.buttons[0]?.pressed || s.gamepad?.buttons[1]?.pressed);
    return false;
  }

  // Buen i hendene, og pilene i lufta.
  archery(delta, hands) {
    const { bow } = this;
    if (bow.owned || bow.tossed > 0) {
      const was = bow.gripped;
      const before = bow.draw;
      const shot = bow.carry(delta, this.inVR ? { hands, pulls: this.pinching, big: Math.sqrt(this.big), targets: this.aims() } : { camera: this.camera, targets: this.aims() });
      if (shot?.empty) this.say?.('Empty!', 2);
      else if (shot) this.shudder(1, 90);
      else if (bow.gripped) {
        if (before < 0.97 && bow.draw >= 0.97) { this.shudder(0.9, 45); this.hitVoice(bow.root.position)?.once('klikk', 0.5, undefined, 1.3); } // helt trukket
        // Strengen knirker i hendene mens du trekker.
        this.creak = (this.creak ?? 0) + Math.abs(bow.draw - before);
        if (!was || this.creak > 0.07) { this.creak = 0; this.shudder(0.2 + 0.5 * bow.draw, 30); }
      }
    }
    bow.fly(delta, (from, to) => this.arrowHits(from, to));
  }

  arrowHits(from, to) {
    for (const { position, radius } of this.aims()) if (passes(from, to, position) < radius + 0.12) return position.clone().lerp(to, 0.4);
    const floor = this.bane.groundAt?.(to.x, to.z) ?? 0;
    if (to.y < floor + 0.05) return to.clone().setY(floor + 0.15);
    // Smale steg, så den ikke går gjennom vegger.
    if (to.y < floor + HEIGHT && this.bane.wallsBetween(from.x, from.z, to.x, to.z)) return from.clone();
    return null;
  }

  // Alle som står nær, får kjenne det. Du selv blir ikke skadet.
  explode(at) {
    this.sound?.from('eksplosjon', at.toArray(), { level: 2.4, reach: 7 });
    const near = 1 - Math.min(1, at.distanceTo(this.head) / 14);
    this.shudder(0.35 + 0.65 * near, 320);
    this.spark(at, 40);
    for (const t of [...this.targets]) if (t.position.distanceTo(at) < t.radius + 1) t.hit?.(3);
    if (this.eel?.root.visible && this.eel.middle.distanceTo(at) < BANG + this.eel.kind.size) this.eel.hurt();
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const gap = Math.max(0, Math.hypot(m.hunter.x - at.x, m.hunter.z - at.z) - 0.4 * m.kind.size);
      if (gap > BANG) continue;
      m.voice.once('sjokk', 0.5);
      if (m.strike(at.x, at.z, this.boltPower(m), 5 * (1 - 0.6 * gap / BANG), 1.6)) this.fell(m, new THREE.Vector3(m.hunter.x - at.x, 0.4, m.hunter.z - at.z).normalize());
    }
  }

  // Avtrekkeren på venstre hånd, eller høyre museknapp. Et trykk skyter. Holder du inne, lader den til et stort skudd.
  pressFire() {
    if (this.loose.held || this.quest?.chapter?.pressFire?.()) return;
    if (this.bow.owned) { this.bow.holding = !this.inVR && !this.light && !this.scare && !this.trip; return; }
    if (this.light || this.scare || this.trip) return;
    if (this.dazed > 0) { if (this.blaster.owned) this.flat('klikk', 0.5); return; }
    this.fired(this.blaster.fire(this.aim));
  }

  releaseFire() {
    if (this.bow.owned) { this.bow.holding = false; return; }
    this.chargeSound?.stop();
    this.chargeSound = null;
    if (this.light || this.scare || this.trip || this.dazed > 0) { this.blaster.holding = false; return; }
    this.fired(this.blaster.release(this.aim));
  }

  // På skjermen går skuddet dit du ser. Ligger siktet på en fiende, går det rett mot den.
  get aim() { return this.prey?.clone() ?? (this.inVR ? null : this.head.clone().addScaledVector(this.forward, 14)); }

  // Finner hva siktet ligger på, og flytter ringen dit.
  takeAim(delta) {
    const { blaster, bow } = this;
    // Med buen kommer siktet først når du har trukket strengen.
    const drawn = bow.owned && bow.root.visible && bow.draw > 0.25;
    const on = (drawn || blaster.root.visible) && !this.scare && !this.trip && !this.light;
    this.prey = null;
    if (!on) { blaster.sight.update(delta, { on }); return; }
    const [from, way] = [new THREE.Vector3(), new THREE.Vector3()];
    if (drawn) { bow.root.getWorldPosition(from); way.copy(bow.way); } else blaster.barrel(from, way);
    if (!this.inVR) way.copy(this.head).addScaledVector(this.forward, 14).sub(from).normalize();
    // Veien fram til første vegg eller gulvet.
    let far = 0;
    const at = from.clone();
    for (; far < 26; far += 0.25) {
      const [x, z] = [at.x, at.z];
      at.addScaledVector(way, 0.25);
      if (at.y < (this.bane.groundAt?.(at.x, at.z) ?? 0) || (at.y < HEIGHT && this.bane.wallsBetween(x, z, at.x, at.z))) break;
    }
    let best = AIM;
    for (const { position, radius } of this.aims()) {
      const to = v.copy(position).sub(from);
      const along = to.dot(way);
      if (along < 0.3 || along > far + radius) continue;
      const off = Math.max(0, Math.sqrt(Math.max(0, to.lengthSq() - along * along)) - radius) / along;
      if (off < best) { best = off; this.prey = position.clone(); }
    }
    if (this.prey) {
      // Rett på kroppen treffer skuddet der du peker. Like ved siden av hjelper siktet deg det siste stykket.
      const along = v.copy(this.prey).sub(from).dot(way);
      const point = from.clone().addScaledVector(way, along);
      if (best === 0) this.prey.copy(point);
      far = from.distanceTo(this.prey);
      way.copy(this.prey).sub(from).normalize();
    }
    blaster.sight.update(delta, { on, from, way, far: Math.max(0.6, far - 0.05), locked: Boolean(this.prey), eyes: this.head, charge: drawn ? bow.draw : blaster.charge, hot: drawn ? 0 : blaster.hot, beam: this.inVR });
  }

  // Alt det går an å sikte på: fiender, ålen og ting som kan ødelegges.
  aims() {
    const list = this.targets.map(({ position, radius }) => ({ position, radius }));
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const { x, z } = m.hunter;
      if (m.opened > 0) list.push({ position: m.weak.clone(), radius: 0.2 * m.kind.size });
      for (const y of [0.6, 1.2]) list.push({ position: new THREE.Vector3(x, m.root.position.y + y * m.kind.size, z), radius: 0.33 * m.kind.size });
    }
    if (this.eel?.root.visible) list.push({ position: this.eel.middle.clone(), radius: 0.6 * this.eel.kind.size });
    return list;
  }

  fired(how) {
    if (!how) return;
    this.flat(how === 'stor' ? 'plasmastor' : 'plasma', how === 'stor' ? 0.9 : 0.6, 0.95 + 0.1 * Math.random());
    this.shudder(1, how === 'stor' ? 320 : 130, 'L');
  }

  // Blasteren lader, blir varm eller er klar igjen.
  async blasterSound(what) {
    if (what !== 'lad') { this.flat(what === 'damp' ? 'damp' : 'klikk', what === 'damp' ? 0.7 : 0.5); return; }
    this.chargeSound?.stop();
    const sound = await this.voice?.once('lad', 0.55, this.voice.output, 1);
    if (this.blaster.holding) this.chargeSound = sound;
    else sound?.stop();
  }

  // Kulene som er i lufta, dine og minibossens.
  shoot(delta, hands) {
    const { blaster, sword } = this;
    const hand = this.inVR && !this.bow.owned && !this.loose.held ? hands.L : null;
    this.archery(delta, hands);
    blaster.carry(delta, hand, this.inVR || this.bow.owned || this.loose.held ? null : this.camera, Math.sqrt(this.big));
    this.shieldUp(delta, hands);
    this.takeAim(delta);
    if (blaster.charge > 0.1) {
      this.tremble = (this.tremble ?? 0) - delta;
      if (this.tremble < 0) { this.tremble = 0.09; this.shudder(0.12 + 0.35 * blaster.charge, 60, 'L'); }
    }
    // Et klikk når skuddet er stort nok, og et til når det er så stort det kan bli.
    for (const [full, pitch] of [[0.56, 1.1], [1, 1.5]]) if ((this.charged ?? 0) < full && blaster.charge >= full) { this.shudder(0.9, 45, 'L'); this.flat('klikk', 0.45, pitch); }
    this.charged = blaster.charge;
    this.sparks.fly(delta);
    this.gold.fly(delta);
    this.smoulder(delta);
    this.embers.fly(delta);
    this.marks.update(delta);
    this.loose.update(delta);
    this.handleLoose(delta, hands);
    this.splinters.fly(delta);
    for (const m of this.monsters) {
      if (!m.kind.shoots || !m.root.visible || m.sunk > 0 || m.away > 0 || m.hunter.stun > 0) continue;
      const gap = Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z);
      const { spits } = m.kind;
      // Spytteren venter mens en annen er i ferd med å slå, og mens du er svimmel.
      if (spits && (this.dazed > 0 || this.monsters.some((o) => o.windup > 0))) continue;
      const before = m.reload;
      m.reload -= delta;
      if (spits) {
        if (before > 0.7 && m.reload <= 0.7) m.voice.once('sug', 1, undefined, 1.5); // den trekker pusten først
        m.full = THREE.MathUtils.clamp(1 - m.reload / 0.7, 0, 1);
        if (m.full > 0) m.hunter.turn = Math.atan2(this.head.x - m.hunter.x, this.head.z - m.hunter.z);
      }
      if (m.reload > 0 || gap < 2.5 || this.bane.wallsBetween(m.hunter.x, m.hunter.z, this.head.x, this.head.z)) continue;
      // En rasende boss skyter tre på rad.
      m.salvo = m.fury && !spits ? ((m.salvo ?? 0) + 1) % 3 : 0;
      m.reload = spits ? 4.6 + Math.random() * 2 : m.salvo ? 0.55 : 3.4;
      if (spits) {
        m.full = 0;
        const mouth = (m.figure.bones.Munn ?? m.figure.bones.Hode).getWorldPosition(new THREE.Vector3());
        blaster.send(mouth, this.head.clone().sub(mouth), false, 4.2, 0.17, 0, { who: m, spit: true });
        m.voice.once('spytt', 1);
        continue;
      }
      const from = (m.figure.bones.HåndL ?? m.figure.bones.Hode).getWorldPosition(new THREE.Vector3());
      blaster.send(from, this.head.clone().sub(from), false, undefined, undefined, 0, { who: m });
      m.voice.once('plasma', 1, undefined, 0.55);
    }
    blaster.fly(delta, this.bane, (bolt, from, wall) => this.impact(bolt, from, wall));
  }

  // Ridderskjoldet er på armen din så lenge du er i arenaen og har sverdet.
  shieldUp(delta, hands) {
    const { kite, inVR } = this;
    kite.owned = Boolean(this.arena) && this.sword.owned && !this.bow.owned && !this.disguised;
    kite.worn = inVR; // på armen, og ikke styrt med en knapp
    kite.update(delta, inVR ? hands.L : null, this.camera, this.keys.has('KeyX'), Math.sqrt(this.big));
    if (kite.owned && !inVR) this.advise('skjold', 'Hold X for the shield.', 3);
  }

  // Noe traff skjoldet.
  shielded(at) {
    const { kite } = this;
    this.spark(at, 18);
    this.marks.mark('blokkert', at);
    this.hitVoice(at)?.once('dunk', 0.95, undefined, 1.1);
    this.shudder(1, 120, 'L');
    if (!kite.spend()) return;
    this.flat('damp', 0.5);
    this.advise('sliten', 'Shield is tired!', 2);
  }

  impact(bolt, from, wall) {
    const { at } = bolt;
    if (bolt.mine || bolt.back) {
      for (const t of this.targets) if (passes(from, at, t.position) < t.radius + bolt.size) { this.spark(at, 40); t.hit?.(bolt.heavy ? 3 : 1); return true; }
      if (this.eel?.root.visible && passes(from, at, this.eel.middle) < 0.75 * this.eel.kind.size + bolt.size) { this.spark(at, 30); this.eel.hurt(); return true; }
      if (this.huge?.shot(from, at, bolt, passes)) { this.spark(at, 30); return true; }
      for (const m of this.monsters) {
        if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
        const { x, z } = m.hunter;
        const middle = v.set(x, THREE.MathUtils.clamp(at.y, m.root.position.y + 0.1, m.root.position.y + 1.7 * m.kind.size), z);
        if (passes(from, at, middle) > 0.4 * m.kind.size + bolt.size) continue;
        this.spark(at, 25);
        m.voice.once('sjokk', 0.4);
        this.sizzle(m.voice, bolt);
        // En kule du har slått tilbake, gjør mye mer enn et vanlig skudd. Den store gjør mest, og tar dem som står rundt også.
        const force = bolt.back ? 3 : bolt.heavy ? 3.2 * bolt.heavy : 1.2;
        if (this.wound(m, this.boltPower(m), force, bolt.back || bolt.heavy ? 1.5 : 0.35, (p, r) => passes(from, at.clone().addScaledVector(bolt.way, m.kind.size), p) < 0.6 * r + bolt.size)) this.fell(m, bolt.way);
        if (bolt.heavy) this.blastAround(at, m);
        return true;
      }
    } else {
      if (this.sword.swinging && this.sword.distance(at) < 0.4 + bolt.size) {
        // Slått tilbake med sverdet, rett mot den som skjøt.
        const boss = bolt.who?.away <= 0 ? bolt.who : null;
        bolt.back = true;
        bolt.speed = 11;
        if (boss) bolt.way.set(boss.hunter.x, boss.root.position.y + boss.kind.size, boss.hunter.z).sub(at).normalize();
        else bolt.way.negate();
        this.flat('sjokk', 0.8);
        this.shudder(1, 120);
        this.sword.flash = 1;
        return false;
      }
      if (this.kite.stops(from, at, passes, bolt.size)) { this.shielded(at.clone()); return true; }
      if (passes(from, at, this.head) < 0.3) {
        // Du får støt. Det tar ikke liv, men sverdet og blasteren er døde et lite øyeblikk.
        this.spark(at, 40);
        this.flat(bolt.spit ? 'spytt' : 'sjokk', 0.9);
        this.shudder(1, bolt.spit ? 250 : 400);
        this.dazed = bolt.spit ? 0.9 : 1.6;
        return true;
      }
    }
    if (wall) {
      this.spark(from, bolt.heavy ? 40 : 14);
      if (bolt.mine) {
        this.sizzle(this.hitVoice(from), bolt);
        if (bolt.heavy) this.blastAround(from);
      }
    }
    return false;
  }

  sizzle(voice, bolt) { voice?.once(bolt.heavy ? 'plasmasmell' : 'plasmatreff', bolt.heavy ? 1 : 0.8, bolt.heavy ? voice.output : undefined, 1); }

  // Lyden av et treff i en vegg kommer fra veggen. Er den langt unna, er den svakere.
  hitVoice(at) {
    const { context } = this;
    this.strikeAt ??= new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 2.5 });
    if (this.strikeOut !== this.sound.master) { this.strikeAt.disconnect(); this.strikeAt.connect(this.sound.master); this.strikeOut = this.sound.master; }
    this.strikeAt.positionX.value = at.x; this.strikeAt.positionY.value = at.y; this.strikeAt.positionZ.value = at.z;
    const { voice } = this;
    return voice && { output: voice.output, once: (name, volume, output, pitch) => voice.once(name, volume, output ?? this.strikeAt, pitch) };
  }

  // Den store kulen sprenges, og alle som står nær, får kjenne det.
  blastAround(at, but = null) {
    this.shudder(1, 200);
    for (const m of this.monsters) {
      if (m === but || !m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const gap = Math.hypot(m.hunter.x - at.x, m.hunter.z - at.z);
      if (gap < BLAST && m.strike(at.x, at.z, this.boltPower(m), 1.6 * (1 - 0.5 * gap / BLAST), 1)) this.fell(m, new THREE.Vector3(m.hunter.x - at.x, 0.2, m.hunter.z - at.z).normalize());
    }
  }

  spark(at, count) {
    this.sparks.burst(count, this.bane.groundAt?.(at.x, at.z) ?? 0, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).multiplyScalar(5);
    });
  }

  // Monsteret er slått.
  // Panseret til hornet får et slag. Når det ryker, spruter det bein til alle kanter.
  crack(m, gone) {
    const at = m.root.position.clone().setY(m.root.position.y + 1.1 * m.kind.size);
    m.voice.once('knas', gone ? 1 : 0.5, undefined, gone ? 0.7 : 1.3);
    if (gone) m.voice.once('hyl3', 0.6, undefined, 0.6);
    this.shudder(1, gone ? 220 : 70);
    this.splinters.burst(gone ? 60 : 12, this.bane.groundAt?.(at.x, at.z) ?? 0, (d) => {
      d.at.copy(at).add(v.set(Math.random() - 0.5, Math.random() * 0.6 - 0.3, Math.random() - 0.5));
      d.speed.set(Math.random() - 0.5, 0.3 + 0.7 * Math.random(), Math.random() - 0.5).multiplyScalar(gone ? 5 : 2.5);
    });
  }

  // Skjoldet får et slag, og til slutt går det i stykker.
  clang(m, gone) {
    const { x, y, z } = m.guard.group.getWorldPosition(new THREE.Vector3());
    m.voice.once('eparade', gone ? 1 : 0.7, undefined, gone ? 0.65 : 0.85 + 0.15 * Math.random()); // strøm mot skjold, og ingen klang som henger igjen
    m.voice.once('knas', gone ? 1 : 0.35, undefined, gone ? 0.9 : 1.5);
    this.shudder(1, gone ? 200 : 60);
    if (!gone && !this.toldShield) { this.toldShield = true; this.say?.('Break the shield!', 2.5); }
    this.splinters.burst(gone ? 45 : 8, this.bane.groundAt?.(x, z) ?? 0, (d) => {
      d.at.set(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.6, z + (Math.random() - 0.5) * 0.5);
      d.speed.set(Math.random() - 0.5, 0.3 + 0.7 * Math.random(), Math.random() - 0.5).multiplyScalar(gone ? 5 : 2.5);
    });
  }

  fell(m, way = null) {
    if (m.shield > 0) { m.shield = 0; this.clang(m, true); }
    m.roar = 0;
    if (m.kind.health >= 10) this.finale(m);
    if (this.arena) this.scatter(m);
    // Den siste i bølgen faller i sakte film.
    if (this.arena && m.kind.health < 10 && !this.queue.length && !this.monsters.some((o) => o !== m && o.away <= 0 && o.root.visible)) {
      this.slow(0.6, 0.35);
      this.marks.mark('slått', v.copy(m.root.position).setY(m.root.position.y + 0.8 * m.kind.size), { big: 1.5 * Math.sqrt(m.kind.size) });
      this.hitVoice(m.root.position)?.once('nådestøt', 1, undefined, 1);
      this.jolt('nådestøt');
    }
    this.world?.arena?.react('felt');
    if (way) this.behead(m, way);
    m.topple(way ?? v.set(m.hunter.x - this.head.x, 0, m.hunter.z - this.head.z).normalize());
    m.voice.once('hyl3', 0.5);
    m.banish(this.arena ? Infinity : 30 - 20 * m.danger);
  }

  // Kroppen treffer bakken.
  thud(m) {
    const { x, y, z } = m.root.position;
    const { size } = m.kind;
    this.sound?.from('kroppsfall', [x, y + 0.2, z], { level: 0.9 + 0.5 * size, rate: 1.15 - 0.2 * size, reach: 3 });
    const near = 1 - Math.min(1, Math.hypot(x - this.head.x, z - this.head.z) / 7);
    if (near > 0) this.shudder(0.25 + 0.5 * near, 140);
  }

  // Sverdet skraper mot en vegg. Gulvet gir ingen lyd, for det er bladet borti hele tiden når du går med armene.
  scrape(delta) {
    const { sword, bane, head } = this;
    this.scraped = (this.scraped ?? 0) - delta;
    if (this.scraped > 0 || !this.inVR || !sword.swinging || this.under || this.striding) return;
    const { from, end } = sword;
    let last = from;
    for (let i = 1; i <= 6; i++) {
      const at = from.clone().lerp(end, i / 6);
      const floor = bane.groundAt?.(at.x, at.z) ?? 0;
      const wall = at.y < floor + HEIGHT && (bane.wallsBetween(head.x, head.z, at.x, at.z) > 0 || bane.walled?.(at.x, at.z, 0.06));
      if (!wall) { last = at; if (at.y <= floor) return; continue; }
      this.scraped = CLONK;
      this.spark(last, 9);
      this.hitVoice(last)?.once('eparade', 0.3, undefined, 1.3 + 0.2 * Math.random());
      this.shudder(0.7, 45, 'R');
      return;
    }
  }

  // Tastene som bare gjelder kampen.
  press(code) { if (code === 'KeyT') this.pressed = true; }

  // På skjermen slår du med museknappen eller mellomrom.
  pressSwing() { if (this.quest?.chapter?.pressSwing?.()) return; if (!this.bow.owned && !this.light && !this.scare && !this.trip) this.sword.slash(); }

  // Slipper fiender opp av bakken. kinds er slagene som er med, og de brukes etter tur. Høyst tre er oppe samtidig.
  // most er hvor mange som kan være oppe samtidig.
  wave(count, kinds = ['vanlig'], most = MOST) {
    this.most = most;
    this.bury();
    this.arena = true;
    this.queue = Array.from({ length: count }, (_, i) => kinds[i % kinds.length]);
    this.flat('hyl3', 0.4);
  }

  // Hvor mange fiender som er igjen i bølgen.
  get foes() { return this.queue.length + (this.arena ? this.monsters.filter((m) => m.away <= 0).length : 0); }

  // Og hvilke slag de er. Bossen er med til den er slått.
  get foesLeft() { return [...this.monsters.filter((m) => m.away <= 0).map((m) => m.name), ...this.queue]; }

  fight(delta, hands) {
    const { sofa } = this.quest?.lobby ?? {};
    sofa?.carry(delta, hands, !this.scare && !this.trip && this.quest.lobby.where() === 'lobby');
    if (this.seated) return;
    const { sword } = this;
    const dazed = this.dazed ?? 0;
    this.dazed = Math.max(0, dazed - delta);
    sword.dead = this.dazed > 0;
    const was = sword.end?.clone(); // der tuppen var i forrige bilde
    if (dazed > 0 && !this.dazed && (sword.owned || this.blaster.owned)) { sword.flash = 1; this.flat('etenn', 0.45, 1.15); this.shudder(0.4, 60); } // klar igjen
    this.shoot(delta, hands);
    const hand = this.inVR && !this.bow.owned ? hands.R : null;
    if (sword.pull(delta, this.inVR ? hands : null, this.head) === 'opp') {
      this.gainSword();
      this.flat('etenn', 1);
      this.show('sjokk');
      this.say?.(this.inVR ? 'Swing it hard!' : 'Click to swing', 5);
    }
    const { lobby } = this.quest ?? {};
    lobby?.hammer?.carry(delta, hands, this.camera, !this.scare && !this.trip && lobby.where() !== 'ute');
    lobby?.toys?.carry(delta, hands, this.camera, !this.scare && !this.trip && lobby.where() === 'lobby');
    if (sword.stone) return;
    sword.carry(delta, hand, (this.inVR && !hand) || this.bow.owned ? null : this.camera, Math.sqrt(this.big));
    this.quest?.chapter?.armed?.(delta, hands, this.camera);
    this.hum(delta, sword);
    this.marks.trail.update(delta, sword.root.visible && sword.swinging && !this.striding && !sword.dead, sword.root.visible ? sword.from : null, sword.end, sword.force);
    if (!sword.owned || this.bow.owned || this.dazed > 0) return;
    // Går du med armene, går sverdet fram og tilbake for hvert skritt. Det skal ikke høres som et slag.
    this.planted = this.inVR && this.arms.hands.R.touch ? STRIDE : Math.max(0, (this.planted ?? 0) - delta);
    // Står det noen rett foran deg, og hånden ikke er i bakken akkurat nå, er det likevel et slag.
    const met = this.monsters.some((m) => m.root.visible && m.away <= 0 && m.sunk < 0.6 && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 1.4 + 1.2 * m.kind.size);
    this.striding = this.planted > 0 && !(met && !this.arms.hands.R.touch);
    // Jo hardere du svinger, jo mer suser det.
    if (sword.swinging && !this.whoosh && !this.striding) this.hitVoice(sword.end)?.once('esving', 0.95 + 0.45 * (sword.force - 1), undefined, 1.12 - 0.12 * (sword.force - 1) - 0.04 * sword.power + 0.1 * Math.random());
    if (sword.swinging && !this.whoosh && !this.striding) this.sidestep();
    this.scrape(delta);
    this.guard.update(delta, sword, this.forward);
    this.brace(sword);
    const foe = this.inVR && this.arena && this.monsters.find((m) => m.attack && !m.attack.done && !m.prey && m.away <= 0);
    this.lesson.update(delta, { foe: foe ? foe.hunter : null, head: this.head, across: this.guard.across });
    this.whoosh = sword.swinging && (this.whoosh || !this.striding);
    if (sword.swinging && this.eel?.root.visible && !this.eel.fear && Math.min(sword.distance(this.eel.middle), sword.distance(this.eel.snout)) < 0.7 * this.eel.kind.size) {
      this.eel.hurt();
      this.flat('slag', 0.9);
      this.shudder(0.9, 120, 'R');
      this.glint(sword.end, 20);
    }
    for (const m of this.monsters) {
      if (!m.root.visible || m.sunk > 0.6 || m.away > 0) continue;
      const { x, z } = m.hunter;
      const low = m.root.position.y;
      if (!sword.strikes(m, x, z, low + 0.1, low + 1.6 * m.kind.size, 0.42 * m.kind.size)) continue;
      const blocked = m.blocks(this.head.x, this.head.z);
      if (!blocked) m.voice.once('slag', 0.8);
      const at = sword.contact(x, z, low + 0.1, low + 1.6 * m.kind.size);
      const hard = sword.force > 1.35;
      const dull = blocked || m.armour > 0 || m.roar > 0;
      if (dull) this.spark(at, 22);
      else this.glint(at, hard ? 26 : 14);
      if (dull || !(m.opened > 0)) this.marks.mark(dull ? 'matt' : hard ? 'hardt' : 'treff', at, { way: wayOf(sword, was), big: Math.sqrt(m.kind.size) });
      this.shudder(Math.min(1, 0.55 + 0.25 * sword.force), 90, 'R');
      // Treffer du i hodehøyde, gjør det mer vondt. Er det nok til å felle det, ryker hodet.
      const neck = m.figure.bones.Hode?.getWorldPosition(v).clone();
      const high = neck && (sword.swing > 0 || sword.distance(neck) < 0.45 * m.kind.size);
      // Treffer du det akkurat når det skal til å slå, mister det balansen. De tunge slagene lar seg ikke alltid stoppe slik.
      const { attack } = m;
      const counter = !blocked && attack?.locked && !attack.done && !attack.spent && !(attack.how.heavy && this.crowd.pace.steady > 0);
      const loose = !blocked && hitsWeapon(m, sword);
      const lit = m.opened > 0;
      const dead = this.wound(m, sword.power, sword.force * (high && !lit ? 1.4 : 1), undefined, (p, r) => sword.distance(p) < r + (sword.swing > 0 ? 0.35 : 0));
      if (!dead && !dull && hard) m.stall = Math.max(m.stall, 0.09); // et hardt slag biter seg fast et øyeblikk
      if (counter && !dead) this.throwOff(m);
      if (loose || counter) this.disarm(m);
      if (dead) this.fell(m, high && !lit ? sword.way : null);
    }
  }

  // --- Duellen: balanse, svake punkter og våpen. Tallene står i duell.js ---

  // Alt som treffer et monster, går hit. near sier om det traff et punkt. Svarer ja når det har fått nok.
  wound(m, power, force, dizzy, near) {
    const { x, z } = this.head;
    const soaked = m.armour > 0 || m.blocks(x, z);
    const weak = !soaked && m.opened > 0 && near(m.weak, WIDE * m.kind.size);
    const dead = m.strike(x, z, power, force * (weak ? WEAK : 1), dizzy);
    if (weak) {
      m.opened = 0;
      m.shove(x, z, 1.3);
      m.stall = 0.13; // alt står stille et lite øyeblikk
      this.slow(0.16, 0.25);
      this.marks.mark('svakt', m.weak, { big: Math.sqrt(m.kind.size) });
      this.shine(m.weak, 46);
      if (!dead) this.hitVoice(m.weak)?.once('lystreff', 1, undefined, 1);
      this.jolt('lystreff', 'R');
    } else if (!dead && soaked) {
      if (!(m.armour > 0) && !(m.shield > 0)) this.throwOff(m); // panseret eller skjoldet røk
    } else if (!dead && !(m.opened > 0)) {
      m.brushed = force <= 2;
      m.poise -= (dizzy === undefined ? 1 : force > 2 ? 2 : 0.35) / (this.crowd.pace.firm ?? 1);
      if (m.poise <= 0) this.throwOff(m);
    }
    return dead;
  }

  // Skudd og piler følger med når sverdet blir sterkere, for da tåler fiendene mer. Bossene tåler alltid det samme.
  boltPower(m) { return m.kind.health < 10 && this.sword.owned ? 0.6 * this.sword.power : 0; }

  // Det mister balansen, og lyset i brystet kommer fram.
  throwOff(m, seconds = OPEN) {
    this.crowd.stop(m);
    m.expose((m.kind.health >= 10 ? 0.8 : 1) * seconds / Math.sqrt(this.crowd.pace.firm ?? 1));
    m.voice.once('hyl3', 0.35, undefined, 1.3 * m.kind.pitch);
    this.advise('lys', 'Hit the light!', 2.5);
  }

  // Slaget er framme. Tar sverdet det imot?
  parry(m) {
    const { sword, guard } = this;
    const how = guard.meets(m, sword, this.head, this.forward);
    if (how !== 'parert' && this.kite.meets(m.root.position, this.head)) {
      // Skjoldet tar det. Den som slo, spretter litt tilbake.
      this.shielded(this.kite.middle.clone());
      if (m.attack?.goes) return true; // det hogger videre
      m.shove(this.head.x, this.head.z, 0.7);
      m.hunter.stun = Math.max(m.hunter.stun, 0.6);
      m.shaking = true;
      return true;
    }
    if (!how) return false;
    const at = sword.from.clone().lerp(sword.end, 0.6);
    const clean = how === 'parert';
    this.spark(at, clean ? 34 : 16);
    this.marks.mark(clean ? 'parert' : 'blokkert', at);
    if (clean) this.slow(0.3, 0.22);
    this.hitVoice(at)?.once(clean ? 'parade' : 'dunk', clean ? 0.6 : 0.6, undefined, clean ? 1 : 1.25);
    this.hitVoice(at)?.once('eparade', clean ? 0.9 : 0.55, undefined, clean ? 1 : 0.8);
    if (clean) this.jolt('parade', 'R');
    else this.shudder(1, 110, 'R');
    if (this.guard.across && this.lesson.learn()) this.say?.('Great block!', 2);
    sword.flash = 1;
    if (!clean && m.attack?.goes) return true; // det hogger videre, og sverdet slukner ikke av det
    m.shove(this.head.x, this.head.z, clean ? 0.5 : 0.8);
    if (!clean && m.attack?.how.flurry) this.throwOff(m, LATE); // du tok imot alle hoggene, og nå er det din tur
    else if (clean) {
      this.world?.arena?.react('stor');
      this.throwOff(m);
      this.disarm(m);
    } else {
      m.hunter.stun = Math.max(m.hunter.stun, 0.6);
      m.shaking = true;
      // Tar du imot mange på rad, slukner sverdet et øyeblikk.
      if (guard.spend()) { this.dazed = 1.2; this.flat('damp', 0.5); }
    }
    return true;
  }

  // Våpenet ryker ut av hånden på det.
  disarm(m) {
    if (!m.armed) return;
    const way = new THREE.Vector3(m.hunter.x - this.head.x, 0, m.hunter.z - this.head.z);
    const grip = m.figure.bones[weaponOf(m).bone]?.getWorldPosition(new THREE.Vector3());
    if (grip) { this.marks.mark('slått', grip); this.spark(grip, 26); }
    this.slow(0.35, 0.3);
    this.loose.take(m, way, this.bane, (at) => this.sound?.from('metall', at.toArray(), { level: 0.3, rate: 1.3, reach: 2 }));
    m.arm(false);
    if (m.attack) this.crowd.stop(m);
    this.hitVoice(grip ?? m.weak)?.once('avvæpnet', 0.9, undefined, 1);
    this.jolt('avvæpnet', 'R');
    this.advise('våpen', 'Disarmed!', 2);
  }

  // Bossen har fått nok. Lyset slår ut av den til alle kanter.
  finale(m) {
    this.slow(0.9, 0.3);
    const heart = new THREE.Vector3(m.root.position.x, m.root.position.y + 0.8 * m.kind.size, m.root.position.z);
    this.marks.mark('falt', heart);
    this.marks.mark('svakt', heart, { big: 1.6 * Math.sqrt(m.kind.size) });
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 3 * m.kind.size, 6);
    for (let i = 0; i < 4; i++) this.shine(v.copy(m.root.position).setY(m.root.position.y + (0.35 + 0.4 * i) * m.kind.size).clone(), 30);
    m.voice.once('bossfall', 1.2, m.voice.output, 1);
    this.jolt('bossfall');
  }

  // Faller en av de store, mister de små motet og løper.
  scatter(fallen) {
    if (fallen.kind.health < 2) return;
    for (const m of this.monsters) {
      if (m === fallen || m.kind.health > 1 || m.away > 0 || m.sunk > 0 || m.hunter.stun > 0) continue;
      this.crowd.stop(m);
      m.hunter.fear = 2.2 + Math.random();
      m.voice.once('hyl2', 0.5, undefined, 1.5);
    }
  }

  // De små og raske hopper unna når du svinger. Ikke hver gang, og aldri midt i et angrep.
  sidestep() {
    for (const m of this.monsters) {
      if (m.kind.health > 1 || m.attack || m.away > 0 || m.sunk > 0 || m.hunter.stun > 0 || !m.root.visible) continue;
      const { hunter } = m;
      const [dx, dz] = [hunter.x - this.head.x, hunter.z - this.head.z];
      const far = Math.hypot(dx, dz) || 1;
      if (far > 2.6 || this.arena === false || m.time - (m.hopped ?? -9) < 3 || Math.random() < 0.5) continue;
      const side = Math.random() < 0.5 ? 1 : -1;
      for (const s of [side, -side]) {
        const [x, z] = [hunter.x + (-dz / far) * s * 1.1 + (dx / far) * 0.3, hunter.z + (dx / far) * s * 1.1 + (dz / far) * 0.3];
        if (!hunter.clear(x, z)) continue;
        m.slip.x += hunter.x - x;
        m.slip.z += hunter.z - z;
        Object.assign(hunter, { x, z, spotted: null });
        m.hopped = m.time;
        m.voice.once('negler', 0.6, undefined, 1.4);
        break;
      }
    }
  }

  // En boss reiser seg og brøler mot deg før den går til angrep, så du får sett hvem du har foran deg.
  greet(m) {
    m.greeted = true;
    if (m.kind.health < 10) return;
    this.crowd.stop(m);
    m.roar = 1.3;
    m.hunter.stun = Math.max(m.hunter.stun, m.roar);
    m.voice.once('uhyre', 1, undefined, 0.8 * m.kind.pitch + 0.3);
    this.jolt('brøl');
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 1.8 * m.kind.size, 4); // bare støv. Den skader ikke
  }

  // En boss har halvparten igjen. Den reiser seg og brøler, og etterpå slåss den hardere og på en ny måte.
  rage(m) {
    m.due = false;
    this.crowd.stop(m);
    m.opened = 0;
    m.roar = 1.9;
    m.hunter.stun = Math.max(m.hunter.stun, m.roar);
    m.poise = Infinity; // teller på nytt når brølet er over
    m.shaking = true;
    this.marks.mark('brøl', new THREE.Vector3(m.hunter.x, m.root.position.y + 1.1 * m.kind.size, m.hunter.z), { big: Math.sqrt(m.kind.size) });
    m.nth = m.kind.set?.length ?? 0;
    m.trick = m.kind.second ?? null; // det nye slaget kommer først, så du ser det med en gang
    m.voice.once('uhyre', 1.2, undefined, 1.1 * m.kind.pitch + 0.3);
    m.voice.once('hyl3', 0.7, undefined, 0.8);
    this.jolt('brøl');
    this.world.arena?.cheer(5);
    this.crowd.slam({ x: m.hunter.x, z: m.hunter.z }, 2.2 * m.kind.size, 5); // bare støv og en bølge. Den skader ikke
    const { pace } = this.crowd;
    const again = pace.angry; // har du mistet et liv underveis, blir den ikke enda raskere
    if (!again) Object.assign(pace, { angry: true, pause: 0.7 * pace.pause, windup: 0.92 * pace.windup });
    const calls = again ? [] : m.kind.calls ?? [];
    const free = calls.filter((k) => m.figures[k]);
    if (free.length) { this.queue.push(...free); this.most = Math.min(PACKED, (this.most ?? 1) + free.length); }
    this.say?.('Now it is angry!', 2.5);
  }

  // Spydet eller saga som ligger på bakken: venstre hånd tar det opp og kaster det. På skjermen trykker du T.
  handleLoose(delta, hands) {
    const { loose } = this;
    for (const m of this.monsters) m.fetch = !m.armed && m.away <= 0 && m.hunter.stun <= 0 ? loose.wanted(m) : null;
    if (!loose.things.length) { loose.gripped = this.gripping.L; this.pressed = false; return; }
    const alive = this.monsters.filter((m) => m.root.visible && m.sunk < 0.5 && m.away <= 0);
    const what = loose.handle(delta, {
      hand: this.inVR ? hands.L : null, grip: this.gripping.L, press: this.pressed && !this.bow.owned, camera: this.camera, head: this.head, forward: this.forward,
      targets: alive.filter((m) => !this.bane.wallsBetween(this.head.x, this.head.z, m.hunter.x, m.hunter.z)).map((m) => (m.opened > 0 ? m.weak.clone() : new THREE.Vector3(m.hunter.x, m.root.position.y + 0.8 * m.kind.size, m.hunter.z))),
    });
    this.pressed = false;
    if (what === 'tatt') { this.shudder(0.7, 90, 'L'); this.flat('klikk', 0.5, 0.8); this.advise('kast', this.inVR ? 'Throw it!' : 'T: throw it!', 2.5); }
    if (what === 'kastet') { this.flat('sving', 0.8, 0.8); this.shudder(0.8, 120, 'L'); }
    loose.fly(delta, (from, to) => {
      for (const m of alive) {
        const y = THREE.MathUtils.clamp(to.y, m.root.position.y + 0.1, m.root.position.y + 1.7 * m.kind.size);
        if (passes(from, to, v.set(m.hunter.x, y, m.hunter.z).clone()) > 0.45 * m.kind.size) continue;
        this.spark(to, 30);
        this.marks.mark('hardt', to, { way: v.copy(to).sub(from).normalize(), big: 1.3 * Math.sqrt(m.kind.size) });
        this.slow(0.14, 0.25);
        m.voice.once('slag', 1);
        this.shudder(1, 200);
        // Et kast slår ut av balanse det det ikke feller, også et skjold.
        if (this.wound(m, this.boltPower(m), 3.4, 1.2, () => true)) this.fell(m, null);
        else if (!(m.opened > 0) && !(m.roar > 0)) this.throwOff(m);
        return true;
      }
      return false;
    });
  }

  // Monstrene går saktere et lite øyeblikk, så du rekker å se hva du fikk til. Resten av rommet og du selv går som før.
  slow(seconds, much) { if (seconds > this.lag.left) Object.assign(this.lag, { left: seconds, much }); }

  // Bladet lyser når det er på tvers og et slag er på vei mot deg. Da vet du at det holder.
  brace(sword) {
    const due = this.guard.across && this.monsters.some((m) => m.attack && !m.attack.done && !m.prey && m.away <= 0 && Math.hypot(m.hunter.x - this.head.x, m.hunter.z - this.head.z) < 4);
    if (due) sword.flash = Math.max(sword.flash, 0.5);
    if (due && !this.braced) this.shudder(0.3, 40, 'R');
    this.braced = due;
  }

  // Gnistene som stiger av en boss som er rasende, og skinnet på våpen du kan ta opp.
  smoulder(delta) {
    this.puff = (this.puff ?? 0) - delta;
    const puff = this.puff <= 0;
    if (puff) this.puff = 0.07;
    for (const m of this.monsters) {
      if (!puff || !m.fury || m.away > 0 || m.sunk > 0 || m.tip !== null || !m.root.visible) continue;
      const { size } = m.kind;
      const floor = this.bane.groundAt?.(m.hunter.x, m.hunter.z) ?? 0;
      this.embers.burst(m.roar > 0 ? 6 : 2, floor, (d) => {
        const w = Math.random() * 2 * Math.PI;
        d.at.set(m.hunter.x + Math.cos(w) * 0.3 * size, floor + (0.5 + Math.random()) * size, m.hunter.z + Math.sin(w) * 0.3 * size);
        d.speed.set(Math.cos(w) * 0.6, 2.4 + 1.6 * Math.random(), Math.sin(w) * 0.6);
      });
    }
    this.pulse = ((this.pulse ?? 0) + delta) % 1.6;
    for (const t of this.loose.things) if (t.down && t !== this.loose.held && !t.thrown) this.marks.gleam(t.hold.position, 0.5 + 0.5 * Math.sin(this.pulse / 1.6 * 2 * Math.PI));
  }

  shine(at, count) {
    this.gold.burst(count, (this.bane.groundAt?.(at.x, at.z) ?? 0) + 0.01, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, Math.random() - 0.1, Math.random() - 0.5).multiplyScalar(4.5);
    });
  }

  // Et råd du får bare én gang.
  advise(id, text, seconds) {
    if (this.advised.has(id)) return;
    this.advised.add(id);
    this.say?.(text, seconds);
  }

  // Lyset i brystet på dem som er åpne, når du har noe å treffe det med.
  glow(delta) {
    const armed = this.sword.owned || this.blaster.owned;
    this.monsters.forEach((m, i) => {
      if (!this.cores[i]) this.cores.push(new Core(this.scene));
      const on = armed && m.opened > 0 && m.sunk === 0 && m.away <= 0 && m.tip === null && m.root.visible;
      this.cores[i].update(delta, on ? m.opened / m.wide : 0, m.weak, m.kind.size);
    });
    for (let i = this.monsters.length; i < this.cores.length; i++) this.cores[i].mesh.visible = false;
  }

  glint(at, count, up = 1.2) {
    const floor = this.bane.groundAt?.(at.x, at.z) ?? 0;
    this.motes.burst(count, floor + 0.01, (d) => {
      d.at.copy(at);
      d.speed.set(Math.random() - 0.5, up * (0.4 + Math.random()), Math.random() - 0.5).multiplyScalar(1.6);
    });
  }

  // Hodet løsner den veien sverdet gikk, stiger og går i oppløsning i lys. Kroppen synker ned i bakken.
  behead(monster, way) {
    const head = looseHead(monster.figure);
    if (!head) return;
    monster.figure.uniforms.uCut.value = 1;
    this.fright ??= new Fright(this.context);
    this.fright.play('evne', 0.5, 0, 1.3);
    const push = way.clone().setY(0);
    if (push.lengthSq() < 0.5) push.copy(this.forward).setY(0);
    head.userData.speed = push.normalize().multiplyScalar(1.3).setY(1.1);
    head.userData.turn = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize();
    head.userData.age = 0;
    head.userData.size = 0.14 * monster.kind.size;
    this.scene.add(head, ...head.userData.meshes);
    this.heads.push(head);
    this.glint(head.position, 70, 2.6);
  }

  roll(delta) {
    this.motes.fly(delta);
    for (const head of [...this.heads]) {
      const { speed, turn, size, fade } = head.userData;
      const age = head.userData.age += delta;
      speed.multiplyScalar(Math.exp(-delta * 1.6));
      const { x, z } = head.position;
      head.position.addScaledVector(speed, delta);
      if (this.bane.wallsBetween(x, z, head.position.x, head.position.z)) { head.position.x = x; head.position.z = z; speed.x = speed.z = 0; }
      head.rotateOnWorldAxis(turn, 1.6 * delta);
      fade.value = smooth(age, 0.1, DISSOLVE);
      if (Math.random() < delta * 60 * (1 - age / DISSOLVE)) this.glint(v.copy(head.position).add(toward.set(Math.random() - 0.5, Math.random() + 0.3, Math.random() - 0.5).multiplyScalar(size * 2.4)), 1, 0.8);
      if (age > DISSOLVE) this.drop(head);
    }
  }

  drop(head) {
    this.heads = this.heads.filter((h) => h !== head);
    for (const m of head.userData.meshes) { m.geometry.dispose(); m.material.dispose(); m.skeleton.dispose(); m.removeFromParent(); }
    head.removeFromParent();
  }

  // De store romvesenene griper etter deg. Du kan dukke, hoppe, flytte deg eller slå hånden vekk.
  // Svømmer du, lar de deg være, for i vannet rekker du ikke å flytte deg.
  dodge(delta) {
    const { giants } = this;
    if (!giants || this.scare) return;
    const cell = [Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL)];
    const what = giants.update(delta, {
      head: this.head, look: this.forward, floor: this.low + this.standing - EYES - Math.max(0, this.low - this.baseAt(this.head.x, this.head.z)),
      danger: this.danger, hidden: this.skills.active('usynlig') || Boolean(this.bane.sheltered?.(...cell)) || this.bane.waterAt(...cell) > 1, sword: this.sword.owned ? this.sword : null,
    });
    giants.light(delta, this.head);
    // De andre lar deg også være til du har kommet i gang.
    if (!giants.from.left) for (const m of this.monsters) m.hunter.wait = Math.max(m.hunter.wait, 4);
    if (what === 'slått') this.flat('sjokk', 0.8);
    if (what === 'tatt') this.startScare(giants, 'fanget');
  }

  // Ålen i vannet.
  dive(delta) {
    const { eel } = this;
    this.sore = Math.max(0, (this.sore ?? 0) - delta);
    if (!eel || this.scare || !eel.update(delta, { head: this.head, look: this.forward, hidden: this.skills.active('usynlig') })) return;
    if (this.skills.use('sjokk')) {
      this.flat('sjokk', 1);
      this.say?.('Shock! Get away!', 2.5);
      eel.hurt();
    } else this.startScare(eel, 'svelget');
  }

  // Den store ålen er fast. Er du borti den, svir det, og du blir dyttet ut til siden. Svarer ja når den dytter deg.
  shoved(at, r, delta) {
    const { eel } = this;
    this.push ??= at.clone().set(0, 0, 0);
    const hit = eel?.big && !this.scare && !this.light ? eel.touch(at, r) : null;
    if (hit) {
      at.addScaledVector(hit.away, Math.min(hit.deep, SHOVED * delta));
      if (!this.sore) this.sting(hit);
    }
    if (!hit) at.addScaledVector(this.push, delta);
    this.push.multiplyScalar(Math.exp(-2.6 * delta));
    if (this.push.lengthSq() < 0.01) this.push.set(0, 0, 0);
    return Boolean(hit) || this.push.lengthSq() > 0;
  }

  // Bitt av den når den stuper, eller stukket av piggene. Det koster luft, men aldri et liv.
  sting({ away, front }) {
    const { eel } = this;
    const bitten = front && eel.state === 'stuper';
    if (this.skills.use('sjokk')) {
      this.flat('sjokk', 1);
      this.say?.('Shock! Get away!', 2.5);
      eel.hurt();
      this.sore = SORE;
      return;
    }
    this.sore = SORE;
    this.push.copy(away).multiplyScalar(bitten ? 3.6 : 2.2);
    this.arms.velocity.multiplyScalar(0.3);
    this.flat(bitten ? 'glefs' : 'klask', bitten ? 1 : 0.7, bitten ? 0.8 : 1.2);
    this.shudder(bitten ? 1 : 0.7, bitten ? 420 : 220);
    this.quest?.dive?.sting(bitten);
    if (bitten) eel.sated();
  }

  // Hvor hissige monstrene er her, der 1 er vanlig.
  get fierce() { return (this.bane.fierce ?? FIERCE[this.bane.key] ?? 1) * (this.quest?.eased.get(this.bane.key) ?? 1); }

  // Livene tok slutt, og banen er blitt litt lettere.
  relax() {
    for (const m of this.monsters) { m.fierce = this.fierce; m.harden(m.danger); }
    this.eel?.tame(this.fierce);
  }

  // Hvor mye mer de tåler enn vanlig. Bossjakt og de andre modusene kan ha sitt eget tall.
  get grit() { return this.sword.owned ? this.quest?.chapter?.grit ?? GRIT[0] + GRIT[1] * this.sword.power : 1; }

  // Hvor farlig det er her, fra 0 til 1.
  get danger() { return Math.max(this.bane.settings.danger ?? 0, this.quest?.nearExit ?? 0); }

  // Henter opp neste fiende når det er plass, og gjør dem tøffere jo nærmere utgangen du er.
  muster(delta) {
    const { danger } = this;
    this.pause = (this.pause ?? 0) - delta;
    if (this.pause > 0) return;
    this.pause = 0.8; // én om gangen, så det ikke hakker
    for (const m of this.monsters) if (Math.abs(m.danger - danger) > 0.1) m.harden(danger);
    if (!this.queue.length) return;
    if (this.arena && this.monsters.filter((m) => m.away <= 0).length >= (this.most ?? MOST)) return;
    // En boss trenger det monsteret som har kroppen dens, og de andre lar det helst stå.
    const figure = KINDS[this.queue[0]]?.figure ?? this.queue[0];
    const able = this.monsters.filter((m) => m.away === Infinity && m.sunk === 1);
    const free = figure in BOSS_FIGURES ? able.find((m) => m.figures[figure]) : able.find((m) => !m.boss) ?? able[0];
    if (!free) return;
    // Bare plasser det går an å komme til deg fra.
    const steps = free.hunter.distances(Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL));
    const gates = this.bane.things.filter((t) => t.type === 'monster' && steps[cellIndex(t.x, t.y)] >= 0
      && Math.hypot((t.x + 0.5) * CELL - this.head.x, (t.y + 0.5) * CELL - this.head.z) > 4);
    // I arenaen kommer de alltid opp et sted du ser, og et stykke unna. Ser du bort, velges stedet nærmest dit du ser.
    if (this.arena) {
      const off = (t) => {
        const [x, z] = [(t.x + 0.5) * CELL - this.head.x, (t.y + 0.5) * CELL - this.head.z];
        const far = Math.hypot(x, z);
        return Math.acos(Math.min(1, Math.max(-1, (x * this.forward.x + z * this.forward.z) / (far * Math.hypot(this.forward.x, this.forward.z) || 1)))) + (far < 7 ? 1 : 0);
      };
      gates.sort((a, b) => off(a) - off(b));
      const ahead = gates.filter((t) => off(t) < 0.9);
      gates.splice(Math.max(1, ahead.length));
    }
    const gate = gates[Math.floor(Math.random() * gates.length)];
    const spot = gate ? free.hunter.spot(gate.x, gate.y) : free.hunter.near(this.head, 3, 8);
    if (!spot) return;
    free.grit = this.grit;
    free.rise(this.queue.shift(), spot, true);
    free.greeted = false;
    // Du hører hvor det kommer opp.
    if (this.arena) {
      this.sound?.from('kjetting', [spot.x, 0.6, spot.z], { level: 1.2, reach: 6 });
      this.sound?.from('sandbrudd', [spot.x, 0.3, spot.z], { level: 1.6, rate: 1.1 - 0.15 * free.kind.size, reach: 6 });
      this.world.arena?.crater(spot.x, spot.z, 0.95 * free.kind.size);
    }
  }

  // I en av spillmodusene er du monsteret selv.
  get disguised() { return Boolean(this.quest?.chapter?.disguised || this.quest?.chapter?.bodiless); }

  // Gjør deg til et monster, eller til deg selv igjen når kind er null. Ellers gjelder det bare i lobbyen og bak speilet.
  async dress(kind) {
    this.disguise?.dispose();
    this.disguise = null;
    this.dressing = kind;
    const old = this.costume;
    const path = this.costume = kind ? COSTUMES[KINDS[kind]?.figure ?? kind] : null;
    if (old && old !== path) dropFigure(old, this.scene); // bare én om gangen, det er tungt å ha alle framme
    if (!kind) return;
    const { bane } = this;
    const file = await loadFigure(path);
    if (this.dressing !== kind || this.bane !== bane || !this.me) return; // du valgte noe annet imens
    this.disguise = new Disguise(file, KINDS[kind] ?? {}, this.figureLight);
    this.scene.add(this.disguise.root);
  }

  // --- Jumpscarene ---

  // Prank-huset: noe er der inne, og du blir spist. Om dagen er det bare snille ting, så da skjer det ingenting.
  ambush(x = this.head.x, z = this.head.z) {
    if (this.night < 0.5) return false;
    const m = this.monsters.find((o) => o.root.visible && !o.sunk) ?? this.monsters[0];
    if (!m || this.scare) return false;
    m.hunter.x = x;
    m.hunter.z = z;
    m.away = 0;
    m.sunk = 0;
    m.show();
    this.startScare(m, Math.random() < 0.7 ? 'slukt' : pick(this.lastScare));
    return true;
  }

  endScare() {
    this.world?.setDim(0);
    this.curtain.visible = this.text.visible = false;
    if (!this.scare) return;
    const { monster } = this.scare;
    this.scare = null;
    this.stuck = false;
    this.fright.hush();
    this.blackness.visible = false;
    this.curtain.material.uniforms.uInk.value = 0;
    this.inFront(monster, 0);
    monster.figure.uniforms.uUnder.value = 0;
    this.silence(false);
    monster.shape();
    monster.root.rotation.set(0, 0, 0);
    monster.figure.uniforms.uFront.value = 0;
    this.giants?.reset();
    if (monster === this.eel) monster.reset(this.head);
  }

  // Et glimt av et ansikt når du minst venter det. Ikke mens noe jager deg, for da er du alt på vakt.
  glimpse(delta) {
    const { monsters, night, forward } = this;
    const [x, z] = [Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL)];
    const before = this.looked ?? forward.clone();
    const turned = before.angleTo(forward) / Math.max(delta, 0.001);
    this.looked = before.copy(forward);
    if (this.arena || this.giants || this.disguised || this.quest?.finale || !monsters.length || night < 0.7 || this.bane.sheltered?.(x, z)) return;
    if (monsters.some((m) => m.hunter.state === 'jager' && m.sunk === 0)) { this.glimt = Math.max(this.glimt, 12); return; }
    this.glimt -= delta;
    // Helst akkurat idet du snur deg for å se etter noe.
    if (this.glimt > 0 || (turned < 1.6 && this.glimt > -25)) return;
    this.glimt = GLIMPSE[0] + Math.random() * (GLIMPSE[1] - GLIMPSE[0]);
    const m = monsters.reduce((a, b) => (Math.hypot(b.hunter.x - this.head.x, b.hunter.z - this.head.z) > Math.hypot(a.hunter.x - this.head.x, a.hunter.z - this.head.z) ? b : a));
    this.startScare(m, 'glimt');
  }

  endGlimpse() {
    const { monster, kept } = this.scare;
    this.endScare();
    monster.sunk = kept;
    monster.show();
    for (const m of this.monsters) m.root.visible = true;
  }

  // Alt annet enn jumpscaren blir stille.
  silence(on) {
    if (!this.sound) return;
    const { currentTime } = this.context;
    for (const { gain } of [this.sound.master, this.sound.music]) {
      gain.cancelScheduledValues(currentTime);
      gain.setTargetAtTime(on ? 0 : 0.9, currentTime, on ? 0.015 : 0.5);
    }
  }

  inFront(monster, order) { monster.root.traverse((o) => { o.renderOrder = order; }); }

  // Et dunk i kontrollerne. strong går fra 0 til 1, og side er 'L' eller 'R' når det bare er den ene.
  // Et høydepunkt i kampen, i hendene. name står i JOLTS.
  jolt(name, side = null) {
    let after = 0;
    for (const [strong, milliseconds, pause = 0] of JOLTS[name]) {
      if (after) setTimeout(() => this.shudder(strong, milliseconds, side), after);
      else this.shudder(strong, milliseconds, side);
      after += milliseconds + pause;
    }
  }

  // Et slag kjennes som et slag når det begynner hardt og dør ut, så de lange deles i tre. De svake er jevne.
  shudder(strong, milliseconds, side = null) {
    const now = performance.now();
    // Musikken gir plass til et hardt slag, men ikke når det rister hele tiden.
    if (strong >= 0.75 && now - (this.shook ?? -1e3) > 300) this.sound?.punch?.(strong);
    this.shook = now;
    this.felt ??= {};
    for (const { gamepad, handedness } of this.renderer.xr.getSession?.()?.inputSources ?? []) {
      const hand = handedness === 'left' ? 'L' : 'R';
      const motor = gamepad?.hapticActuators?.[0];
      if ((side && side !== hand) || !motor?.pulse) continue;
      const felt = this.felt[hand];
      if (felt && felt.until > now && felt.strong > strong) continue; // et svakt støt avbryter aldri et hardt
      for (const timer of felt?.timers ?? []) clearTimeout(timer);
      const mine = this.felt[hand] = { strong, until: now + Math.min(milliseconds, 60), timers: [] };
      if (strong < 0.4 || milliseconds < 85) { motor.pulse(strong, milliseconds); continue; }
      const first = Math.min(55, milliseconds * 0.45);
      const rest = milliseconds * 1.15 - first;
      motor.pulse(Math.min(1, strong * 1.15), first);
      mine.timers.push(setTimeout(() => motor.pulse(strong * 0.6, rest * 0.45), first), setTimeout(() => motor.pulse(strong * 0.3, rest * 0.55), first + rest * 0.45));
    }
  }

  // Hvor mange meter er det til nærmeste vegg den veien? Høyst seks.
  roomAhead(dir) {
    for (let d = 0.5; d < 6; d += 0.25) {
      const [x, z] = [this.head.x + dir.x * d, this.head.z + dir.z * d];
      if (this.bane.wallsBetween(this.head.x, this.head.z, x, z) || !this.bane.isInside(x, z)) return d - 0.25;
    }
    return 6;
  }

  startScare(monster = this.monsters[0], name = pick(this.lastScare, monster && monster.name)) {
    if (this.scare || this.trip || this.light || !monster) return;
    this.lastScare = name;
    for (const c of this.cores) c.mesh.visible = false;
    this.marks.clear(); // ellers blir merket fra et slag hengende foran ansiktet
    if (this.loose.held) this.loose.drop(this.loose.held);
    const from = (monster.snout ?? monster.root.position).clone();
    const flat = v.copy(this.forward).setY(0);
    // På skjermen snus blikket mot monsteret. I VR snur vi aldri hodet for deg. Da kommer monsteret dit du ser.
    if (!this.inVR || flat.lengthSq() < 0.05) flat.set(from.x - this.head.x, 0, from.z - this.head.z);
    if (flat.lengthSq() < 0.001) flat.set(0, 0, 1);
    flat.normalize();
    this.scare = { ...SCARES[name], name, monster, time: 0, from, dir: flat.clone(), kept: monster.sunk, yaw: this.camera.rotation.y, pitch: this.camera.rotation.x, moved: false, cue: 0, bites: 0, wait: Math.random() * (SCARES[name].hold ?? 0), room: this.roomAhead(flat) };
    this.fright ??= new Fright(this.context);
    this.silence(true);
    this.inFront(monster, 901);
    const lives = this.quest?.lives;
    this.write(lives === undefined ? '' : lives > 1 ? `${lives - 1} ${lives > 2 ? 'lives' : 'life'} left` : 'No lives left');
    this.stuck = true;
    this.arms.letGo();
    monster.settle?.();
    if (monster.shadow) monster.shadow.mesh.visible = false;
    for (const m of monster.figure.meshes) m.visible = true;
    // Under angrepet tegnes monsteret foran veggene, så det aldri forsvinner inn i en vegg du står inntil.
    monster.sunk = 0;
    monster.figure.uniforms.uFront.value = 1;
    monster.figure.uniforms.uAura.value.set(0, 0, 0);
    // De andre blir borte så lenge.
    for (const m of this.monsters) if (m !== monster) m.root.visible = false;
    if (this.giants) for (const o of this.giants.group.children) o.visible = o === monster.root;
    if (this.eel && this.eel !== monster) this.eel.root.visible = false;
    this.noteLeft = 0; // beskjeden skal ikke stå foran ansiktet dets
    this.onState('jumpscare');
  }

  step(delta) {
    super.step(delta);
    if (!this.me) return;
    const { trip, scare } = this;
    if (trip?.kind === 'slutt') for (const m of this.monsters) m.root.visible = false;
    const hands = this.hands();
    if (scare) this.playScare(delta);
    else if (this.light || trip) for (const m of this.monsters) { m.figure.update(0, this.head); m.features?.(); } // står som statuer
    else {
      this.muster(delta);
      this.fight(delta, hands);
      this.roll(delta);
      this.hunt(delta, hands);
      this.glow(delta);
      this.dodge(delta);
      this.dive(delta);
      this.glimpse(delta);
      this.bears?.update(delta, { head: this.head, forward: this.forward, night: this.night, calm: Boolean(this.scare) });
      this.lurkers?.update(delta, this.head, this.night > 0.5 && !this.scare ? this.quest?.traps ?? [] : []);
    }
    if (scare || trip) this.quest?.chapter?.sheathe?.();
    if (scare || trip) this.sword.root.visible = this.blaster.root.visible = this.bow.root.visible = this.kite.group.visible = false;
    this.bar.update(delta, scare || trip || !this.arena ? null : this.huge?.boss ?? this.monsters.find((m) => m.kind.title && m.away <= 0 && m.sunk < 0.4) ?? null, this.head);
    if (scare || trip || this.light) this.takeAim(delta);
    if (!this.light) this.skills.update(delta);

    const speed = this.skills.active('fart') ? 1.7 : this.quest?.chapter?.speed ?? 1;
    this.arms.boost = speed;
    this.big += ((this.skills.active('armer') ? 2.1 : 1) - this.big) * Math.min(1, delta * 6);
    this.me.ghost(this.skills.active('usynlig'));
    this.me.figure.uniforms.uAura.value.set(0.20, 0.05, 0.008).multiplyScalar(this.effects.much.armer);
    this.me.root.visible = (trip?.kind !== 'slutt' || Boolean(trip.free) || Boolean(this.inVR && this.quest.finale?.hands)) && !this.quest?.chapter?.bodiless;
    this.me.pressing = this.inVR ? Object.fromEntries(['L', 'R'].filter((s) => this.arms.hands[s].touch).map((s) => [s, this.arms.hands[s].trunk || this.arms.hands[s].over ? 0.5 : 0.03])) : null;
    this.me.update(this.light ? 0 : delta, { head: this.head, forward: this.forward, upward: crown.set(0, 1, 0).transformDirection(this.camera.matrixWorld), inVR: this.inVR, hands, big: this.big, swimming: this.swims && !trip && !scare, under: this.under, floor: this.inVR && !this.swims && (!trip || trip.free) && !scare ? this.baseAt(this.head.x, this.head.z) + this.standing - EYES : null });
    this.disguise?.update(this.light ? 0 : delta, { me: this.me, head: this.head, forward: this.forward, hands: this.quest?.chapter?.paws?.(hands) ?? hands, on: !trip && !scare && (this.disguised || ['lobby', 'bak'].includes(this.quest?.lobby?.where())) });
    this.effects.update(this.light ? 0 : delta, { skills: this.skills, head: this.head, forward: this.forward, floor: this.bane.groundAt?.(this.head.x, this.head.z) ?? 0, inVR: this.inVR, plunge: this.rushing, output: this.sound?.master, calm: Boolean(scare || trip || this.light) });
    this.wearBracelet(delta, hands);
    this.showPanel();
    const { dips } = this.me.strokes;
    if (dips) {
      const palm = this.me.figure.bones[`Hånd${dips}`].getWorldPosition(new THREE.Vector3());
      this.water.splash(this, palm.x, (this.bane.groundAt?.(palm.x, palm.z) ?? 0) + SURFACE, palm.z, 0.15);
    }
    if (this.inVR && this.arms.paddling > 3.5 && (this.told ?? 0) < 3) {
      this.told = (this.told ?? 0) + 1;
      this.arms.paddling = -12; // så lenge går det før du får høre det igjen
      this.say?.('Long strokes!', 4);
    }
    this.coach ??= new Coach(this);
    this.coach.update(delta, !scare && !trip && !this.light && !this.hunters.some((h) => h.state === 'jager'));
    for (const [side, h] of Object.entries(hands)) this.fists[side] = h.position.clone().addScaledVector(h.direction, 0.35);
    for (const m of this.monsters) {
      m.voice.update(m.root.position, this.head, { present: m.root.visible && !this.light && !(scare && scare.time > scare.strike + DARKEN), chasing: m.hunter.state === 'jager' });
    }
  }

  hunt(delta, hands) {
    this.lag.left = Math.max(0, this.lag.left - delta);
    if (this.lag.left > 0) delta *= this.lag.much;
    const cell = [Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL)];
    const player = {
      x: this.head.x, z: this.head.z, running: this.me.speed > 2.7,
      hidden: this.skills.active('usynlig') || Boolean(this.quest?.chapter?.unseen), sheltered: Boolean(this.bane.sheltered?.(...cell)),
      guard: (m) => this.sword.owned && !this.bow.owned && this.parry(m),
      lifted: this.head.y - (this.bane.groundAt?.(this.head.x, this.head.z) ?? 0) > EYES + 0.2, // du er i lufta
    };
    if (this.skills.active('armer')) this.punch(delta, hands);
    if (this.arena) this.erupt(delta);
    let near = Infinity;
    // I arenaen og på romskipet angriper de etter tur, og aldri uten å gi lyd fra seg først.
    const fair = this.arena || this.danger >= 0.5;
    // De som går etter en av vennene dine, er ikke med i køen etter deg. Se verden/venner.js.
    if (fair) this.crowd.update(delta, this.monsters.some((m) => m.prey) ? this.monsters.filter((m) => !m.prey) : this.monsters, player, this.forward, this.bane);
    else { this.crowd.release(this.monsters); this.crowd.ripple(delta); }
    // På den første banen er det bare ett som jager om gangen.
    const turns = (this.bane.gentle ?? GENTLE[this.bane.key])?.turns;
    const first = turns && this.monsters.find((m) => m.hunter.state === 'jager');
    if (first) for (const m of this.monsters) if (m !== first) m.hunter.wait = Math.max(m.hunter.wait, turns);
    for (const m of this.monsters) {
      const before = m.hunter.state;
      m.frozen = this.skills.active('frys');
      const reached = m.hunt(delta, m.prey?.at ?? player, this.head, this.forward, this.night);
      if (m.prey && this.crowd.alone(delta, m, reached, m.prey.at, this.bane)) m.prey.hit();
      const grabs = m.attack?.how.clip === 'Spis' && m.figure.actions.Svelg; // det er slaget der den løfter deg opp og spiser deg
      const caught = m.prey ? false : fair ? this.crowd.strike(delta, m, reached, player) : this.crowd.alone(delta, m, reached, player, this.bane);
      if (m.hunter.state !== before) this.onState(m.hunter.state);
      // Skjæret rundt monsteret viser hvilken evne som virker på det.
      const see = this.skills.active('radar');
      const { uFront, uAura } = m.figure.uniforms;
      uFront.value = see ? 1 : 0;
      if (this.arena) m.figure.uniforms.uTorch.value = 1; // midt i arenaen er det langt til ilden, og her må du se hva de gjør
      if (m.frozen && m.hunter.stun > 0) uAura.value.set(0.03, 0.17, 0.24); // rim på dem som er frosset
      else if (m.hunter.fear > 0) uAura.value.set(0.16, 0.01, 0.01);
      else if (m.hunter.stun > 0 && m.shaking) uAura.value.set(0.015, 0.045, 0.10);
      else if (see) uAura.value.set(0.20, 0.06, 0.34);
      else if (m.tell > 0) uAura.value.set(0.19 * m.tell, 0.013 * m.tell, 0); // varselet før et slag
      else uAura.value.set(0.05, 0.08, 0).multiplyScalar(m.kind.spits ? m.full ?? 0 : 0); // spytteren lyser grønt rett før den spytter
      if (m.hurt > 0) uAura.value.addScalar(0.07 * m.hurt * m.hurt); // et kort lysglimt i det du traff
      if (m.due) this.rage(m);
      if (this.arena && m.greeted === false && m.sunk === 0 && m.away <= 0) this.greet(m);
      if (m.roar > 0) uAura.value.set(0.3, 0.03, 0);
      else if (m.poise === Infinity) m.poise = 5;
      if (m.hunter.stun <= 0) m.shaking = false;
      if (m.attack && !m.prey && this.sword.owned && this.arena) this.advise('blokk', this.inVR ? 'Sword sideways\nto block!' : 'Swing as it strikes!', 3);
      if (m.stepped) this.stepOf(m);
      if (m.hunter.state === 'jager' && !m.prey) near = Math.min(near, Math.hypot(m.hunter.x - player.x, m.hunter.z - player.z));
      if (!caught) continue;
      if (this.skills.use('sjokk')) {
        m.shove(player.x, player.z, 2);
        m.hunter.stun = 6;
        m.shaking = true;
        m.voice.once('sjokk', 1);
        this.show('sjokk');
        this.spark(m.root.position.clone().setY(m.root.position.y + m.kind.size), 50);
        this.say?.('Shock! Get away!', 2.5);
        continue;
      }
      this.startScare(m, grabs ? 'spist' : m.kind.chains ? 'sagene' : undefined);
      return;
    }
    if (this.eel && !this.eel.big && ['lurer', 'sikter', 'stuper'].includes(this.eel.state)) near = Math.min(near, this.eel.near);
    // Hjertet slår fortere jo nærmere det som jager deg er.
    this.heart -= delta;
    if (near < 9 && this.heart <= 0) {
      this.heart = THREE.MathUtils.mapLinear(near, 0, 9, 0.42, 1);
      this.flat('hjerte', THREE.MathUtils.mapLinear(near, 0, 9, 0.75, 0.25));
      this.shudder(THREE.MathUtils.mapLinear(near, 0, 9, 0.38, 0.14), 45); // det kjennes i hendene også
    }
  }

  // Et monster satte ned en fot. Du hører hva det går på, og de tunge kjennes i hendene når de er nær.
  stepOf(m) {
    const { x, z } = m.hunter;
    const { size } = m.kind;
    const strong = m.stepped;
    m.stepped = 0;
    if (m.voice.far > 14) return;
    const [buffer, loud] = this.sound.underlag.one(underlagAt(this.bane, x, z));
    m.voice.play(buffer, 0.8 * loud * strong * size, undefined, 0.85 / Math.sqrt(size));
    const near = 1 - Math.hypot(x - this.head.x, z - this.head.z) / 8;
    if (size > 1.2 && near > 0) this.shudder(Math.min(0.39, 0.45 * near * (size - 0.7)), 55);
  }

  // Sanden spruter der noe graver seg opp, og det kjennes i hendene når det er nær.
  erupt(delta) {
    this.spray = (this.spray ?? 0) - delta;
    if (this.spray > 0) return;
    for (const m of this.monsters) {
      if (!m.root.visible || m.away > 0 || m.tip !== null || m.sunk <= 0.03 || m.sunk >= 1) continue;
      this.spray = 0.09;
      const { size } = m.kind;
      const turn = Math.random() * 2 * Math.PI;
      const at = new THREE.Vector3(m.hunter.x + Math.cos(turn) * 0.35 * size, 0, m.hunter.z + Math.sin(turn) * 0.35 * size);
      at.y = (this.bane.groundAt?.(at.x, at.z) ?? 0) + 0.05;
      this.traces?.touch(this.world, this.bane, 'L', at, at, 0.5 + 0.5 * m.sunk, { mark: false });
      const close = 1 - Math.hypot(at.x - this.head.x, at.z - this.head.z) / 12;
      if (close > 0) this.shudder(0.55 * close * m.sunk, 80);
    }
  }

  playScare(delta) {
    const s = this.scare;
    const { monster } = s;
    const { root, figure } = monster;
    // Like før det smeller, står alt stille litt. Hvor lenge er ulikt fra gang til gang.
    if (s.wait > 0 && s.time > s.strike - 0.12) s.wait -= delta;
    else s.time += delta;
    const t = s.time;
    const u = t - s.strike; // tiden siden det grep tak
    while (s.before?.[s.cue] && t >= s.before[s.cue][0]) {
      const [, name, ...how] = s.before[s.cue++];
      if (name) this.fright.play(name, ...how);
      else this.fright.hush();
    }
    if (u >= 0 && !s.struck) {
      s.struck = true;
      figure.play(s.clip ?? 'Angrep', { once: true, fade: s.clip ? 0.12 : 0.03 });
      this.fright.play('smell', 1);
      this.fright.play(s.scream, 1, 0, (monster.kind.pitch ?? 1) ** 0.4);
      this.shudder(1, 600);
    }
    if (u >= BITES[s.bites] && !s.calm) {
      if (s.bites > 0) { this.fright.play('knas', 1); this.shudder(1, 160); }
      s.bites++;
    }
    this.curtain.material.uniforms.uInk.value = s.calm ? 0 : 0.5 * smooth(u, 0.60, 0.68) + 0.5 * smooth(u, 1.1, 1.3);
    if (s.harmless && u > s.harmless) { this.endGlimpse(); return; }
    if (u < BACK) {
      const p = s.path(t, u, s.room);
      const { gap, up = 0, around = 0, roll = 0, size = 1, rush = 1, dim = 0, floor = null, lift = 0, move = 'Stå', speed = 1, lit = 1 } = p;
      figure.uniforms.uTorch.value = u < 0 ? lit * 1.2 : lit * 3.2;
      figure.uniforms.uUnder.value = 1;
      this.blackness.visible = u >= 0 || Boolean(p.black);
      if (u < 0) figure.play(move, { speed, fade: 0.1 });
      // Så lenge det står på gulvet, kan gulvet og veggene skjule det.
      figure.uniforms.uFront.value = u >= 0 || ((floor === null || lift > 0.5) && p.front !== false) ? 1 : 0;
      this.world.setDim(dim);
      root.visible = !p.hidden;
      root.scale.setScalar((monster.kind.loom ?? monster.kind.size) * size);
      const angle = Math.atan2(s.dir.x, s.dir.z) + around * Math.PI;
      const [dx, dz] = [Math.sin(angle), Math.cos(angle)];
      root.rotation.set(0, angle + Math.PI, roll * Math.PI);
      monster.time += delta;
      monster.figure.update(delta, this.head);
      monster.features?.();
      monster.saw?.(delta, true);
      monster.bite?.(t, u);
      // Uansett hvor høyt du er, kommer munnen rett mot øynene dine.
      root.updateWorldMatrix(true, true);
      (figure.bones.Munn ?? figure.bones.Hode).getWorldPosition(v);
      const back = meet(figure, v, mouth.set(dx, 0, dz), u); // først ser det deg inn i øynene
      v.sub(root.position);
      const x = this.head.x + dx * (gap + back) - v.x;
      const face = this.head.y + up - v.y;
      const y = floor === null ? face : THREE.MathUtils.lerp(this.low + this.standing - EYES + floor, face, lift);
      const z = this.head.z + dz * (gap + back) - v.z;
      root.position.set(THREE.MathUtils.lerp(s.from.x, x, rush), THREE.MathUtils.lerp(s.from.y, y, rush), THREE.MathUtils.lerp(s.from.z, z, rush));
      // Det rykker og rister mens det har tak i deg. Du selv står stille, ellers blir man kvalm i brillene.
      if (u > 0) {
        const wild = s.calm ? 0.3 : 1 - 0.6 * smooth(u, 0.2, 0.5) + 0.9 * smooth(u, 0.55, 0.62) - 0.7 * smooth(u, 0.7, 0.95) + 0.8 * smooth(u, 1.03, 1.12);
        root.position.x += 0.022 * wild * Math.sin(t * 61) * Math.sin(t * 17);
        root.position.y += 0.026 * wild * Math.sin(t * 73);
        root.rotation.z += 0.022 * wild * Math.sin(t * 47);
      }
      if (s.held && u > 0.7 && !s.eaten) { s.eaten = true; this.shudder(1, 260); } // gapet lukker seg rundt deg
      if (s.held) clutch(monster, this.head, mouth.set(dx, 0, dz), t);
      else if (u > 0) seize(monster, this.head, mouth.set(dx, 0, dz), u);
      if (!this.inVR) {
        const want = Math.atan2(-s.dir.x, -s.dir.z);
        const off = Math.atan2(Math.sin(want - s.yaw), Math.cos(want - s.yaw));
        const near = smooth(t, 0, 0.25);
        this.camera.rotation.y = s.yaw + off * near;
        this.camera.rotation.x = s.pitch * (1 - near);
      }
    } else if (!s.moved) {
      s.moved = true;
      root.visible = this.blackness.visible = false;
      this.curtain.material.uniforms.uInk.value = 0;
      this.world.setDim(0);
      // Du mister nøkkelbitene og evnene.
      if (this.quest) this.quest.lose(true);
      else this.loseSkills();
      this.onDeath();
      this.world.arena?.react('tapt');
      this.place(this.bane.start());
      this.body.position.y = this.low;
      this.body.updateMatrixWorld(true);
      this.head.setFromMatrixPosition(this.camera.matrixWorld);
    }
    const shut = u < BACK ? smooth(u, DARKEN, DARK) : 1 - smooth(u, BACK, LIT);
    this.curtain.visible = shut > 0 || this.curtain.material.uniforms.uInk.value > 0;
    this.curtain.material.uniforms.uShut.value = shut;
    this.text.visible = u > DARK && u < BACK;
    this.text.material.opacity = smooth(u, DARK, DARK + 0.4) * (1 - smooth(u, BACK - 0.3, BACK));
    if (u >= LIT) {
      this.endScare();
      this.restart(this.head.x, this.head.z);
    }
  }

  // Skiltet med evnen din, nede til høyre på skjermen. I VR står det på skjermen i armbåndet i stedet.
  showPanel() {
    const { panel } = this.skills;
    if (this.inVR || this.scare || this.trip || !this.skills.owned.size) { panel.visible = false; return; }
    panel.scale.setScalar(4);
    const high = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    panel.position.set(high * this.camera.aspect - 0.36, 0.17 - high, -1).applyMatrix4(this.camera.matrixWorld);
    panel.quaternion.setFromRotationMatrix(this.camera.matrixWorld);
  }
}
