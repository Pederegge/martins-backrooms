// Spillet med monstre som jager deg, evner og en egen kropp. Bygger på Game i verden/spill.js.
import * as THREE from 'three';
import { Bow } from './bue.js';
import { CELL, cellIndex } from '../verden/bane.js';
import { EYES } from '../verden/spill.js';
import { Light } from '../verden/lys.js';
import { dropFigure, loadFigure } from './figur.js';
import { apeFile } from './valgt.js';
import { Cast } from '../verden/figurer.js';
import { PowerHelp } from '../verden/evnehjelp.js';
import { ClimbMarks } from '../verden/klatremerker.js';
import { KeyShow } from '../verden/knappvis.js';
import { Heave } from './dytt.js';
import { Coach } from '../verden/trener.js';
import { underlagAt } from '../verden/underlag.js';
import { Drops, SURFACE } from '../verden/vann.js';
import { Bracelet } from './armband.js';
import { SKILLS, Skills } from './evner.js';
import { PlayerBody } from './kropp.js';
import { inFront } from '../verden/forrest.js';
import { gripped, screenHands } from './skjermhender.js';
import { Disguise } from './forkledning.js';
import { Shadows } from './skygger.js';
import { Visitor } from './besoker.js';
import { KINDS, Monster } from './monster.js';
import { MOST_POWER, Sword } from './sverd.js';
import { Blaster } from './blaster.js';
import { Fright } from './stemme.js';
import { Eel } from './aal.js';
import { CASTING } from '../verden/kamp.js';
import { FIERCE, GENTLE, MONSTERS, TEAM } from '../verden/lett.js';
import { glowOf } from './rasende.js';
import { onLevel, rules } from '../verden/nivaa.js';
import { Crowd } from './flokk.js';
import { air, clearSpot, keepApart, others, reaches } from './avstand.js';
import { BOSS_FIGURES } from './bosser.js';
import { BossBar } from './livsmaaler.js';
import { Kite } from './ridderskjold.js';
import { Gunner } from './skytter.js';
import { Shooters } from './skyttere.js';
import { Ammo } from './ammo.js';
import { Charges } from './ladninger.js';
import { SwordPower } from './sverdkraft.js';
import { Effects } from './virkning.js';
import { Lurkers } from './husgjest.js';
import { Bears } from './bamser.js';
import { Finesse } from './finesse.js';
import { Guard, Lesson, Loose } from './duell.js';
import { Blows } from './slagkraft.js';
import { Marks } from './treff.js';
import { DARKEN, GLIMPSE } from './skrekkspill.js';
import { FightGame, MOST, PACKED } from './kampspill.js';
import { LITTLE } from './yngel.js';

const RED = 0.6;          // hvor rødt et monster i arenaen lyser rett før det slår
const FIGURES = { vanlig: './figurer/monster.glb', liten: './figurer/monster-liten.glb', stor: './figurer/monster-stor.glb', sag: './figurer/monster-sag.glb', kriger: './figurer/monster-kriger.glb', vakt: './figurer/vakt-2.glb', skjelett: './figurer/skjelett.glb', ildmaker: './figurer/ildmaker.glb', kjempe: './figurer/monster-kjempe.glb', kryper: './figurer/monster-kryper.glb', hornet: './figurer/monster-hornet.glb', spytter: './figurer/monster-spytter.glb', mutant: './figurer/mutant-2.glb', sagmann: './figurer/sagmann.glb', ...BOSS_FIGURES };
// Hvilken dør i arenaen kommer den ut av? Skjelettene og krypet kommer opp av sanden, og det gjør også bossene som ikke får plass i den store døra.
const BURIED = new Set(['vanlig', 'liten', 'kryper', 'hornet', 'bueskytter', 'lavakaster']);
const THROUGH = (kind) => {
  const { title, tall = 1, size = 1, girth = 0, health = 0 } = KINDS[kind] ?? {};
  if (BURIED.has(kind) || (title && (tall * size > 2.55 || girth > 1.45)) || !health) return null;
  return title || size > 1.35 ? 'stor' : 'liten';
};
const SPREAD = 1.6;       // så mye luft skal det helst være mellom den som kommer opp og de andre, i meter
const KEEN = 0.8;         // så mye fortere løper den som kom fra en dør, når den er langt unna deg
const COSTUMES = { ...FIGURES, titan: './figurer/titan-lett-2.glb', bamsejeger: './figurer/bamse-3.glb' }; // de du kan være
const GIANT = './figurer/romvesen-2.glb';
const GIANT_ARM = './figurer/romvesen-arm.glb';
// Hvilke monstre som er på hvert kart, der ikke kartet selv sier noe annet.
const CAST = { 'martins-kart': ['vanlig', 'sag', 'stor', 'liten', 'kryper', 'vanlig'], bum: ['vanlig', 'sag', 'liten'], romskip: ['sag', 'kryper', 'hornet'], gladiator: ['vanlig', 'liten', 'kryper'], bossjakt: ['vanlig', 'stor'], andre: ['vanlig', 'liten', 'sag'] };
const MOVES = ['./figurer/angrep.glb', './figurer/angrep-sag.glb']; // angrepene, for de vanlige og for den med saga
const EEL = { hav: './figurer/dypaal.glb', basseng: './figurer/aal.glb' };
const BEAR = './figurer/bamse-3.glb';
const FINDS = 7; // er en av de siste fiendene lenger unna enn dette, i meter, lyser den
const UP = new THREE.Vector3(0, 1, 0);
const GRIT = [2.2, 0.9]; // har du sverdet, tåler de så mange ganger mer, og litt til for hver del på sverdet
const SORE = 1.6;          // sekunder fra ålen stikker deg til den kan gjøre det igjen
const SHOVED = 4;          // så fort kroppen dens skyver deg unna, i meter i sekundet
const TOWERS = ['sandbox', 'monsteret', 'gladiator', 'bossjakt', 'uendelig']; // modusene der et høyt monster ser ut av sine egne øyne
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
  // Den store linja sier hva som tok deg. Under står det hvor mange liv du har igjen.
  const write = (below, big = 'It got you') => {
    pen.clearRect(0, 0, 1024, 256);
    pen.font = '700 130px ui-rounded, system-ui, sans-serif';
    const wide = pen.measureText(big).width;
    if (wide > 980) pen.font = `700 ${Math.floor(130 * 980 / wide)}px ui-rounded, system-ui, sans-serif`;
    pen.fillText(big, 512, below ? 88 : 128);
    pen.font = '500 62px ui-rounded, system-ui, sans-serif';
    pen.fillText(below, 512, 205);
    map.needsUpdate = true;
  };
  return { curtain, text, write, blackness: night };
}

const CORNER = 190; // punkter fra bunnen av skjermen. Knappene for lyd, prat og vinking ligger under

export class HuntGame extends FightGame {
  // Med unmarked: true kommer det et monster også på kart der ingen har satt det ut.
  constructor(container, { unmarked = false } = {}) {
    super(container);
    this.unmarked = unmarked;
    onLevel((now, before) => { this.relax(); this.quest?.graded(now.lives - before.lives); });
    Object.assign(this, makeCurtain());
    this.camera.add(this.curtain, this.text, this.blackness);
    this.scare = null;
    this.monsters = [];
    this.skills = new Skills();
    this.keyshow = new KeyShow(this); // knappen du skal bruke, på hånden din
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
    this.heave = new Heave(this);
    this.crowd.onHeave = (at, reach, far) => this.heave.from(at, reach, far);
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
    this.gunner = new Gunner(this.scene);
    this.shooters = new Shooters(this);
    this.crowd.placeOf = (m, player) => this.shooters.place(m, player);
    this.ammo = new Ammo(this.scene); // plasmaet fiendene slipper
    this.charges = new Charges(this); // ild, strøm og syre fra pistolen
    this.might = new SwordPower(this.scene); // ringen, lynet og bølgene fra sverdet
    addEventListener('mousedown', (e) => { if (e.button === (this.clickShoots ? 2 : 0)) this.bladeDown = document.pointerLockElement !== null; });
    addEventListener('mouseup', (e) => { if (e.button === 0 || e.button === 2) this.bladeDown = false; });
    this.targets = [];  // ting blasteren kan ødelegge: { position, radius, hit() }
    this.sparks = new Drops(this.scene, 90, [0.75, 0.3, 1], { lit: { value: 1.2 }, size: 0.018 });
    this.heads = [];    // hoder som går i oppløsning
    this.motes = new Drops(this.scene, 160, [0.6, 0.95, 0.9], { lit: { value: 1.1 }, size: 0.016 }); // lys som spruter der du treffer
    this.splinters = new Drops(this.scene, 70, [0.42, 0.33, 0.22], { lit: { value: 0.8 }, size: 0.045 });
    this.gold = new Drops(this.scene, 120, [1, 0.72, 0.25], { lit: { value: 1.3 }, size: 0.02 }); // lyset som spruter fra det svake punktet
    this.guard = new Guard();
    this.finesse = new Finesse(this.scene);
    this.loose = new Loose(this.scene);
    this.lesson = new Lesson(this.scene);
    this.marks = new Marks(this.scene);
    this.blows = new Blows(this);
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
    this.cast ??= new Cast(this);
    this.cast.before(bane.key, this.travelling?.target); // hvem du er der, se figurer.js
    const own = apeFile();
    const danger = bane.settings.danger ?? 0;
    const homes = bane.things.filter((t) => t.type === 'monster' && bane.floorAt(t.x, t.y) && t.kind !== 'aal').slice(0, MONSTERS[bane.key] ?? MOST);
    // Med venner i rommet er det plass til flere. De sover til vennene er her, se TEAM i verden/lett.js.
    // Og like mange til en Produsent på mobil, som kan slippe inn flere når spaken er oppe, se verden/tvarena.js.
    const crew = this.together?.tv?.able && bane.key === 'gladiator' ? TEAM.extra : Math.min(TEAM.extra, this.together?.room?.people.size ?? 0);
    const spare = (bane.spare ?? []).slice(0, crew);
    homes.push(...spare);
    const sea = bane.sea; // i havet er det bare ålen
    const cast = CAST[bane.key] ?? CAST.andre;
    const kindOf = (t, i) => t.kind ?? cast[i % cast.length];
    const fighting = far || danger >= 0.5 || bane.things.some((t) => t.type === 'sverd');
    // Bare figurene som trengs på dette kartet, blir hentet.
    const kinds = [...new Set(['vanlig', ...homes.map(kindOf), ...(bane.later ? cast : bane.key === 'arena' ? CASTING : fighting ? ['kriger', 'kjempe', 'sag', 'hornet'] : [])])].filter((k) => FIGURES[k]);
    const eel = Eel.kindFor(bane);
    const { travelling } = this;
    const bears = !bane.friendly && Bears.livesOn(bane);
    const visitor = Visitor.comesTo(bane) ? await Visitor.load() : null; // romvesenet som tar deg i historien
    const [player, giant, giantArm, eelFile, bearFile, ...figures] = await Promise.all([own, ...(far ? [GIANT, GIANT_ARM] : [null, null]), eel && EEL[eel], bears && BEAR, ...kinds.map((k) => FIGURES[k])].map((path) => path && loadFigure(path)));
    const files = Object.fromEntries(kinds.map((k, i) => [k, figures[i]]));
    this.moves = fighting ? await Promise.all(MOVES.map(loadFigure)) : null;
    if (this.travelling !== travelling) throw new Error('It took too long.'); // du er alt sendt tilbake
    const fresh = !travelling || Boolean(bane.single || travelling.target.resume);
    await super.open(bane);
    await this.breathe(travelling);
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
        this.kite.level = sword?.shield ?? 0;
      }
      this.resume = null;
    }
    this.targets.length = 0;
    this.loseBazooka();
    this.bow.reset();
    this.blaster.reset();
    this.queue.length = 0;
    this.arena = bane.things.some((t) => t.type === 'sverd');
    this.sword.open(bane);
    if (this.arena) this.readyBazooka(); // den kastes ned midt i kampen, og da skal den ikke bygges først
    const light = this.world.light ?? new Light(bane); // det samme lyset som i rommet, også ildfatene i arenaen
    const make = (more) => new Monster(files, light, bane, this.sound.master, this.context, { ...more, moves: this.moves, gentle: bane.gentle ?? GENTLE[bane.key], fierce: this.fierce });
    this.crowd.reset();
    this.effects.reset();
    this.monsters = homes.map((t, i) => make({ danger, home: t, kind: kindOf(t, i), place: i }));
    // Denne brukes når ingen har satt ut noe monster, og til prank-husene der.
    if (!this.monsters.length && !sea) this.monsters = [make({ unmarked: this.unmarked })];
    while (this.arena && this.monsters.length < PACKED + crew) this.monsters.push(make({ danger }));
    for (const m of this.monsters) { m.onArmour = (...how) => this.crack(...how); m.onFall = (o) => this.thud(o); m.onShield = (...how) => this.clang(...how); }
    // I arenaen tar de imot slagene med føttene, og sanden flytter seg der de setter dem.
    if (this.arena) for (const m of this.monsters) { m.footing = this.blows.react; m.onStep = (o, much) => this.world.arena?.crater(o.root.position.x, o.root.position.z, 0.45 * much * o.kind.size); }
    spare.forEach((_, i) => { const m = this.monsters.at(i - spare.length); m.spare = i + 1; m.banish(); m.sunk = 1; m.root.visible = false; });
    if (this.arena || bane.friendly) for (const m of this.monsters) { m.restart(0, 0); m.banish(); m.sunk = 1; }
    this.me = new PlayerBody(player, light);
    this.apePath = own;
    this.figureLight = light;
    this.scene.add(this.me.root, ...this.monsters.map((m) => m.root));
    this.giants = far ? new Shadows(giant, giantArm, light, bane, this.sound.master, this.context, {
      path: () => this.world?.path ?? [], onHit: (near) => { if (near > 0.05) this.shudder(near, 120 + 250 * near); },
      onAim: () => { if (!this.advised.has('hånd')) { this.advised.add('hånd'); this.say?.('Watch the shadows!\nKeep moving.', 5); } },
    }) : null;
    if (far) this.scene.add(this.giants.group);
    this.visitor = visitor && new Visitor(visitor, light);
    if (visitor) { this.visitor.warm(this.renderer); this.scene.add(this.visitor.group); }
    this.eel = eel ? new Eel(eelFile, eel, light, bane, this.sound.master, this.context) : null;
    if (eel) {
      this.eel.tame(this.fierce);
      this.eel.wait = this.eel.choices.first;
      this.scene.add(this.eel.root);
    }
    this.bears = bears ? new Bears(bearFile, light, bane, this.scene, this.sound.master, this.context, (...how) => this.shudder(...how), this.fierce) : null;
    if (this.bears) { this.monsters.push(...this.bears.hunters); this.scene.add(...this.bears.hunters.map((m) => m.root)); }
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
      // Hos bossene er det det siste monsteret som kan alle kroppene. De små bruker det sist. Noen av dem kommer også i små utgaver.
      const some = own && !LITTLE.has(kind) ? this.monsters.slice(-1) : this.monsters;
      for (const m of some) m.learn(kind, file, own);
      if (own) this.monsters.at(-1).boss = true;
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
    this.apePath = path;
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
    this.gunner.reset();
    this.shooters.reset();
    this.guard.reset();
    this.finesse.reset();
    this.kite.reset();
    this.ammo.clear();
    this.charges.clear();
    this.might.clear();
    this.loseBazooka();
    if (!this.travelling) this.loseBanner();
    this.lesson.on = 0;
    this.lesson.group.visible = false;
    for (const c of this.cores) c.mesh.visible = false;
    this.splinters.clear();
    for (const m of this.monsters) m.dispose();
    this.me?.dispose();
    this.dress(null);
    this.giants?.dispose();
    this.visitor?.dispose();
    this.visitor = null;
    for (const eel of this.eels) eel.dispose();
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
    if (this.quest?.chapter?.restart?.()) return;
    for (const eel of this.eels) eel.reset({ x, z });
    if (!this.arena) {
      for (const m of this.monsters) if (!m.twin) { m.grit = this.grit; m.restart(x, z, this.night); }
      this.bears?.reset();
      // Ruinbyen og øya har sine egne fiender, se verden/ruinkapittel.js. Der får ikke dette monsteret være med.
      // Spillmodusene i gangene har prowled, for der er det de vanlige monstrene som går rundt.
      if (this.bane.chapter && !this.bane.prowled) for (const m of this.monsters) { m.banish(); m.sunk = 1; }
      return;
    }
    if (this.mates) { this.mates.again(); return; } // vennene slåss videre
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
  resetSword({ owned, power, blaster = false, shield = 0 }) {
    this.kite.level = shield;
    this.ammo.clear();
    this.charges.clear();
    this.might.clear();
    this.launcher?.reset();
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
    this.sore = Math.max(0, (this.sore ?? 0) - delta);
    if (this.scare) return;
    let eel = null;
    for (const e of this.eels) if (e.update(delta, { head: this.head, look: this.forward, hidden: this.skills.active('usynlig') })) eel = e;
    if (!eel) return;
    if (this.skills.use('sjokk')) {
      this.flat('sjokk', 1);
      this.say?.('Shock! Get away!', 2.5);
      eel.hurt();
    } else this.startScare(eel, 'svelget');
  }

  // Den store ålen er fast. Er du borti den, svir det, og du blir dyttet ut til siden. Svarer ja når den dytter deg.
  shoved(at, r, delta) {
    this.push ??= at.clone().set(0, 0, 0);
    let [hit, eel] = [null, null];
    if (!this.scare && !this.light) for (const e of this.eels) {
      const h = e.touch(at, this.inVR ? r : r + 0.9); // på skjerm holdes øynene utenfor piggene også
      if (h && !(hit?.deep > h.deep)) [hit, eel] = [h, e];
    }
    if (hit) {
      at.addScaledVector(hit.away, Math.min(hit.deep, (this.inVR ? 1 : 2) * SHOVED * delta));
      if (!this.sore && !eel.mild && (this.inVR || hit.deep > 0.9)) this.sting(hit, eel);
    }
    if (!hit) at.addScaledVector(this.push, delta);
    this.push.multiplyScalar(Math.exp(-2.6 * delta));
    if (this.push.lengthSq() < 0.01) this.push.set(0, 0, 0);
    return Boolean(hit) || this.push.lengthSq() > 0;
  }

  // Bitt av den når den stuper, eller stukket av piggene. Det koster luft, men aldri et liv.
  sting({ away, front }, eel) {
    const bitten = front && eel.state === 'stuper';
    if (this.skills.use('sjokk')) {
      this.flat('sjokk', 1);
      this.say?.('Shock! Get away!', 2.5);
      eel.hurt();
      this.sore = SORE;
      return;
    }
    this.sore = bitten ? SORE : 2.5 * SORE; // kroppen er lang, og den som streifer den skal ikke stikkes hele veien
    this.push.copy(away).multiplyScalar(bitten ? 3.6 : 2.2);
    this.arms.velocity.multiplyScalar(0.3);
    this.flat(bitten ? 'glefs' : 'klask', bitten ? 1 : 0.7, bitten ? 0.8 : 1.2);
    this.shudder(bitten ? 1 : 0.7, bitten ? 420 : 220);
    this.quest?.dive?.sting(bitten, eel.angry);
    if (bitten) eel.sated();
  }

  // Hvor hissige monstrene er her, der 1 er vanlig.
  get fierce() { return rules().fierce * (this.bane.fierce ?? FIERCE[this.bane.key] ?? 1) * (this.quest?.eased.get(this.bane.key) ?? 1); }

  // Livene tok slutt, og banen er blitt litt lettere, eller du har byttet vanskelighetsgrad.
  relax() {
    for (const m of this.monsters) { m.fierce = this.fierce; m.harden(m.danger); }
    for (const eel of this.eels) eel.tame(this.fierce);
  }

  // Alle ålene på banen. this.eel er den med agnet, eller den lille i bassenget.
  get eels() { return this.eel ? [this.eel] : []; }

  // Hvor mye mer de tåler enn vanlig. Bossjakt og de andre modusene kan ha sitt eget tall.
  get grit() { return this.sword.owned ? this.quest?.chapter?.grit ?? (GRIT[0] + GRIT[1] * this.sword.power) * (this.quest?.chapter?.hardy ?? 1) : 1; }

  // Hvor farlig det er her, fra 0 til 1.
  get danger() { return Math.max(this.bane.settings.danger ?? 0, this.quest?.nearExit ?? 0); }

  // Henter opp neste fiende når det er plass, og gjør dem tøffere jo nærmere utgangen du er.
  muster(delta) {
    const { danger } = this;
    const entrance = this.arena ? this.quest?.chapter?.entrance : null; // porten er stengt til lyset er nede, se verden/entre.js
    if (entrance?.holding) return;
    this.pause = (this.pause ?? 0) - delta;
    if (this.pause > 0) return;
    this.pause = 0.8 * (this.quest?.chapter?.soon ?? 1); // én om gangen, så det ikke hakker
    for (const m of this.monsters) if (Math.abs(m.danger - danger) > 0.1) m.harden(danger);
    if (!this.queue.length || this.mates?.follows) return;
    if (this.arena && this.monsters.filter((m) => m.away <= 0).length >= (this.most ?? MOST)) return;
    // En boss trenger det monsteret som har kroppen dens, og de andre lar det helst stå.
    const figure = KINDS[this.queue[0]]?.figure ?? this.queue[0];
    const able = (this.mates?.company ? this.monsters.slice(0, this.mates.pool) : this.monsters).filter((m) => m.away === Infinity && m.sunk === 1);
    const free = KINDS[this.queue[0]]?.title && figure in BOSS_FIGURES ? able.find((m) => m.boss && m.figures[figure]) : able.find((m) => !m.boss) ?? able[0];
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
    // Helst der det ikke står noen fra før. Er det fullt overalt, kommer den likevel.
    const kind = KINDS[this.queue[0]] ?? KINDS.vanlig;
    const crowd = others(this.monsters, free);
    const lonely = gates.filter((t) => air(free.hunter.spot(t.x, t.y), kind, crowd) > SPREAD);
    if (lonely.length) gates.splice(0, Infinity, ...lonely);
    const gate = gates[Math.floor(Math.random() * gates.length)];
    // De levende kommer ut av dørene i muren. Med venner over nett kommer alle opp av sanden, for der flytter en annen på dem.
    const { doors } = this.world.arena ?? {};
    const kept = entrance?.kept(this.queue[0]) ?? null; // stedet lyskasterne alt peker på
    const wish = this.arena && !kept ? this.quest?.chapter?.booker?.landing?.(this.queue[0], free.hunter) ?? null : null; // stedet Produsenten pekte på, se verden/tvarena.js
    const by = this.arena && !wish && doors && !this.mates && this.nest?.kind !== this.queue[0] && THROUGH(this.queue[0]);
    const door = kept ? kept.door : by ? doors.pick(this.head, this.forward, by === 'stor', (d) => air(d, kind, crowd) > 1) : null;
    if (door) {
      if (!kept && entrance?.takes(this.queue[0], door)) { this.pause = 0; return; }
      free.grit = this.grit;
      free.rise(this.queue.shift(), door, true);
      doors.lift(door, free.enter(door) + 0.6, this.sound);
      free.hunter.choices.rush = Math.max(free.hunter.choices.rush ?? 0, KEEN); // det er langt bort til deg
      free.greeted = false;
      free.voice.once('knurr', 1);
      return;
    }
    const place = kept?.spot ?? wish ?? this.beside(free.hunter, kind, crowd) ?? (gate ? free.hunter.spot(gate.x, gate.y) : free.hunter.near(this.head, 3, 8));
    if (!place) return;
    const fits = reaches(free.hunter, place);
    const spot = kept?.spot ?? clearSpot(place, kind, crowd, (at) => fits(at) && Math.hypot(at.x - this.head.x, at.z - this.head.z) > 3);
    if (!kept && entrance?.takes(this.queue[0], null, spot)) { this.pause = 0; return; }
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

  // De små og livvaktene kommer opp rundt bossen sin, se yngel.js og bossjakt.js.
  beside(hunter, kind, crowd) {
    const { nest, head } = this;
    if (!nest || ![nest.kind, nest.guard].includes(this.queue[0])) return null;
    let best = null, most = -Infinity;
    for (let i = 0; i < 20; i++) {
      const [a, r] = [Math.random() * 2 * Math.PI, nest.ring[0] + Math.random() * (nest.ring[1] - nest.ring[0])];
      const at = { x: nest.x + Math.sin(a) * r, z: nest.z + Math.cos(a) * r };
      if (hunter.clear(at.x, at.z) && Math.hypot(at.x - head.x, at.z - head.z) > nest.near) {
        const free = air(at, kind, crowd);
        if (free > 0.5) return at;
        if (free > most) [best, most] = [at, free];
      }
    }
    return best;
  }

  // I en av spillmodusene er du monsteret selv.
  get disguised() { return Boolean(this.quest?.chapter?.disguised || this.quest?.chapter?.bodiless); }

  // Så mye høyere enn apen sine er øynene dine når du er et monster, i meter. I Gun Ape PvP er alle like høye, og i historien er banene laget for apen.
  get raised() {
    const { disguise, bane, quest } = this;
    if (!disguise || !bane || !(this.disguised || this.cast?.on) || !(quest?.lobby || TOWERS.includes(bane.key))) return 0;
    return disguise.lift;
  }

  // Gjør deg til et monster, eller til deg selv igjen når kind er null. Ellers gjelder det bare i lobbyen og bak speilet.
  // Filen med kroppen til et monster, eller null når det ikke finnes.
  costumeOf(kind) { const figure = (Object.hasOwn(KINDS, kind) && KINDS[kind].figure) || kind; return Object.hasOwn(COSTUMES, figure) ? COSTUMES[figure] : null; }

  async dress(kind) {
    this.disguise?.dispose();
    this.disguise = null;
    this.dressing = kind;
    const old = this.costume;
    const path = this.costume = kind ? this.costumeOf(kind) : null;
    if (old && old !== path) dropFigure(old, this.scene); // bare én om gangen, det er tungt å ha alle framme
    if (!kind) return;
    const { bane } = this;
    const file = await loadFigure(path);
    if (this.dressing !== kind || this.bane !== bane || !this.me) return; // du valgte noe annet imens
    this.disguise = new Disguise(file, KINDS[kind] ?? {}, this.figureLight, kind);
    this.scene.add(this.disguise.root);
  }

  step(delta) {
    super.step(delta);
    if (!this.me) return;
    const { trip, scare } = this;
    this.readvise();
    if (trip?.kind === 'slutt') for (const m of [...this.monsters, ...(this.eels ?? [])]) m.root.visible = false;
    const hands = this.hands();
    if (scare) this.playScare(delta);
    else if (this.light || trip) for (const m of this.monsters) { m.figure.update(0, this.head); m.features?.(); } // står som statuer
    else {
      this.muster(delta);
      this.fight(delta, hands);
      this.roll(delta);
      this.hunt(delta, hands);
      this.gunners(delta);
      if (this.arena) this.shooters.update(delta);
      this.glow(delta);
      this.dodge(delta);
      this.dive(delta);
      this.glimpse(delta);
      this.bears?.update(delta, { head: this.head, forward: this.forward, night: this.night, calm: Boolean(this.scare), hurried: Boolean(this.quest?.core) });
      if (this.bears?.dusk) this.world.dusk?.();
      this.lurkers?.update(delta, this.head, this.night > 0.5 && !this.scare ? this.quest?.traps ?? [] : []);
    }
    if (scare || trip) { this.quest?.chapter?.sheathe?.(delta); this.launcher?.hide(); this.banner?.hide(); }
    if (scare || trip) this.sword.root.visible = Boolean(this.sword.taken) && (trip?.kind === 'portal' || this.sword.filmed);
    if (scare || trip) this.blaster.root.visible = this.bow.root.visible = this.kite.group.visible = false;
    this.bar.update(delta, scare || trip || !this.arena ? null : this.huge?.boss ?? this.monsters.find((m) => m.kind.title && m.away <= 0 && m.sunk < 0.4) ?? null, this.head);
    if (scare || trip || this.light) this.takeAim(delta);
    this.skills.how = this.inVR ? 'A' : 'F'; // se pressUse
    if (!this.light) this.skills.update(delta);

    this.cast?.update(delta);
    const { body } = this.cast ?? {};
    const speed = this.skills.active('fart') ? 1.7 : this.quest?.chapter?.speed ?? body?.speed ?? 1;
    this.arms.spring = body?.jump ?? 1;
    this.arms.boost = speed;
    this.big += ((this.skills.active('armer') ? 2.1 : 1) - this.big) * Math.min(1, delta * 6);
    this.me.ghost(this.skills.active('usynlig'));
    this.me.figure.uniforms.uAura.value.set(0.20, 0.05, 0.008).multiplyScalar(this.effects.much.armer);
    this.me.root.visible = (trip?.kind !== 'slutt' || Boolean(trip.free) || Boolean(this.inVR && this.quest.finale?.hands)) && !this.quest?.chapter?.bodiless;
    this.me.pressing = this.inVR ? Object.fromEntries(['L', 'R'].filter((s) => this.arms.hands[s].touch).map((s) => [s, this.arms.hands[s].trunk || this.arms.hands[s].over ? 0.5 : 0.03])) : null;
    this.poke = Math.max(0, (this.poke ?? 0) - (this.light ? 0 : delta));
    if (!this.inVR) {
      const near = (root) => () => root.position.distanceTo(this.head) < 1.5; // det bøddelen holder, er ikke ditt
      for (const root of [this.me.root, this.disguise?.root]) if (root) inFront(root, this);
      for (const root of [this.sword.root, this.blaster.root]) inFront(root, this, near(root));
      for (const [root, on] of gripped(this)) inFront(root, this, on);
    }
    const signs = this.signs?.update(this.light ? 0 : delta) ?? null; // gester på skjerm
    this.me.update(this.light ? 0 : delta, { head: this.head, forward: this.forward, upward: crown.set(0, 1, 0).transformDirection(this.camera.matrixWorld), inVR: this.inVR, hands: this.quest?.fight?.headsman?.paws(hands) ?? signs ?? (this.slings?.hanging && !trip && !scare ? this.slings.grasped(hands) : this.inVR || scare || trip ? hands : { ...hands, ...screenHands(this, hands) }), big: this.big, swimming: this.swims && !trip && !scare, under: this.under, hang: !trip && !scare ? this.slings?.pull ?? null : null, floor: this.inVR && !this.swims && (!trip || trip.free) && !scare ? this.baseAt(this.head.x, this.head.z) + this.standing - EYES : null });
    if (this.inVR) this.kite.strap(this.me.forearm('L'), hands.L, this.camera, Math.sqrt(this.big));
    this.disguise?.update(this.light ? 0 : delta, { me: this.me, head: this.head, forward: this.forward, hands: this.quest?.chapter?.paws?.(hands) ?? hands, signs, on: !trip && !scare && (this.disguised || this.cast?.on) });
    if (this.disguise && !this.light) this.disguise.rev(this.sound);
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
    const [free, hunted] = [!scare && !trip && !this.light && !this.quest?.fight?.headsman?.staged, this.hunters.some((h) => h.state === 'jager')];
    this.coach ??= new Coach(this);
    this.coach.update(delta, free && !hunted);
    this.powers ??= new PowerHelp(this);
    this.powers.update(delta, free && !this.bane.bare && !this.quest?.chapter?.pressUse, hunted);
    this.prints ??= new ClimbMarks(this);
    this.prints.update(delta, !scare && (!trip || Boolean(trip.free)) && !this.quest?.chapter?.bodiless, this.coach.teaching);
    this.keyshow.update(delta, hands, Boolean(scare || trip && !trip.free || this.light));
    for (const [side, h] of Object.entries(hands)) this.fists[side] = h.position.clone().addScaledVector(h.direction, 0.35);
    for (const m of this.monsters) {
      m.voice.update(m.root.position, this.head, { present: m.root.visible && !this.light && !(scare && scare.time > scare.strike + DARKEN), chasing: m.hunter.state === 'jager' });
    }
  }

  // m har tatt deg. Svarer ja når det koster et liv.
  taken(m, name) {
    m.voice.bite();
    const { head } = this;
    if (this.skills.use('sjokk')) {
      m.shove(head.x, head.z, 2);
      m.hunter.stun = 6;
      m.shaking = true;
      m.voice.once('sjokk', 1);
      this.show('sjokk');
      this.spark(m.root.position.clone().setY(m.root.position.y + m.kind.size), 50);
      this.say?.('Shock! Get away!', 2.5);
      return false;
    }
    if (this.quest?.chapter?.caught?.(m)) return false; // Sandbox avgjør selv, se verden/sandkasse.js
    this.startScare(m, name);
    return true;
  }

  hunt(delta, hands) {
    this.heave.update(delta);
    this.webbed = Math.max(0, (this.webbed ?? 0) - delta);
    this.lag.left = Math.max(0, this.lag.left - delta);
    if (this.lag.left > 0) delta *= this.lag.much;
    const cell = [Math.floor(this.head.x / CELL), Math.floor(this.head.z / CELL)];
    const player = {
      x: this.head.x, z: this.head.z, running: this.me.speed > (this.inVR ? 2.2 : 2.7), // med armene i VR er man sjelden like rask som på skjermen
      hidden: this.skills.active('usynlig') || Boolean(this.quest?.chapter?.unseen), sheltered: Boolean(this.bane.sheltered?.(...cell)),
      guard: (m) => ((this.sword.owned && !this.laidDown) || this.kite.ready) && this.parry(m),
      brace: (m) => this.kite.meets(m.root.position, this.head) && this.halt(m),
      lifted: this.level - (this.bane.groundAt?.(this.head.x, this.head.z) ?? 0) > EYES + 0.2, // du er i lufta
    };
    if (this.skills.active('armer')) this.punch(delta, hands);
    if (this.arena) this.erupt(delta);
    let near = Infinity;
    // I arenaen og på romskipet angriper de etter tur, og aldri uten å gi lyd fra seg først.
    const fair = this.arena || this.danger >= 0.5;
    // De som går etter en av vennene dine, er ikke med i køen etter deg. Se verden/venner.js.
    if (fair) this.crowd.update(delta, this.monsters.some((m) => m.prey) ? this.monsters.filter((m) => !m.prey) : this.monsters, player, this.forward, this.bane);
    else { this.crowd.release(this.monsters); this.crowd.ripple(delta); }
    this.crowd.room(delta, this.monsters, player, this.forward);
    keepApart(delta, this.monsters, player);
    // På den første banen er det bare ett som jager om gangen.
    const turns = (this.bane.gentle ?? GENTLE[this.bane.key])?.turns;
    const first = turns && this.monsters.find((m) => m.hunter.state === 'jager' && !m.twin); // det som er etter en venn, holder ikke igjen de andre
    if (first) for (const m of this.monsters) if (m !== first) m.hunter.wait = Math.max(m.hunter.wait, turns);
    for (const m of this.monsters) {
      const before = m.hunter.state;
      m.frozen = this.skills.active('frys');
      const reached = m.hunt(delta, m.prey?.at ?? player, this.head, this.forward, this.night);
      if (m.twin) m.twin.play(delta);
      else if (m.prey && this.crowd.alone(delta, m, reached, m.prey.at, this.bane)) m.prey.hit();
      const grabs = m.attack?.how.clip === 'Spis' && m.figure.actions.Svelg; // det er slaget der den løfter deg opp og spiser deg
      const caught = m.prey ? false : fair ? this.crowd.strike(delta, m, reached, player) : this.crowd.alone(delta, m, reached, player, this.bane);
      if (m.hunter.state !== before) this.onState(m.hunter.state);
      // Skjæret rundt monsteret viser hvilken evne som virker på det.
      const see = this.skills.active('radar');
      const { uFront, uAura } = m.figure.uniforms;
      uFront.value = see ? 1 : 0;
      if (this.arena) m.figure.uniforms.uTorch.value = 1; // midt i arenaen er det langt til ilden, og her må du se hva de gjør
      const lost = this.finding && !m.prey && Math.hypot(m.hunter.x - player.x, m.hunter.z - player.z) > FINDS;
      if (lost) uFront.value = 1; // en av de siste, langt unna. Den lyser gjennom alt, så du slipper å lete
      if (m.frozen && m.hunter.stun > 0) uAura.value.set(0.03, 0.17, 0.24); // rim på dem som er frosset
      else if (m.hunter.fear > 0) uAura.value.set(0.16, 0.01, 0.01);
      else if (m.hunter.stun > 0 && m.shaking) uAura.value.set(0.015, 0.045, 0.10);
      else if (see) uAura.value.set(0.20, 0.06, 0.34);
      else if (lost) uAura.value.set(0.34, 0.2, 0.03);
      else if (m.tell > 0) {
        // Varselet før et slag. I arenaen i historien blir det helt rødt, og det vokser hele veien, så du rekker å gå unna.
        const { attack } = m;
        const red = (this.quest?.fight && !this.quest.single) || (!this.inVR && this.arena && m.kind.title) ? RED * Math.max(m.tell, attack && !attack.done ? 0.3 + 0.7 * Math.min(1, attack.time / attack.wind) : 0) : 0.19 * m.tell;
        uAura.value.set(red, 0.07 * red, 0);
      }
      else if (m.aura) uAura.value.set(...m.aura); // en mutasjon fra Produsenten, se verden/tvting.js
      else uAura.value.set(0.05, 0.08, 0).multiplyScalar(m.kind.spits ? m.full ?? 0 : 0); // spytteren lyser grønt rett før den spytter
      if (m.wild && !(m.hunter.stun > 0) && m.tip === null) glowOf(uAura.value, m.time); // en boss som nesten er slått, gløder i kanten
      if (m.hurt > 0) uAura.value.addScalar(0.3 * m.hurt * m.hurt); // et kort lysglimt i det du traff, så du ser at det satt
      if (m.due) this.rage(m);
      if (this.arena && m.greeted === false && m.sunk === 0 && m.away <= 0) this.greet(m);
      if (m.roar > 0) uAura.value.set(0.3, 0.03, 0);
      else if (m.poise === Infinity) m.poise = 5;
      if (m.hunter.stun <= 0) m.shaking = false;
      if (m.attack?.how.charge && m.kind.title && !m.prey && this.arena) this.advise('storm', 'It charges!\nJump to the side!', 3);
      else if (m.attack && !m.prey && this.sword.owned && this.arena) this.advise('blokk', this.inVR ? 'Sword sideways\nto block!' : 'Red glow?\nStep back!', 3);
      if (m.stepped) this.stepOf(m);
      if (m.hunter.state === 'jager' && !m.prey) near = Math.min(near, Math.hypot(m.hunter.x - player.x, m.hunter.z - player.z));
      if (!caught) continue;
      if (this.taken(m, grabs ? 'spist' : m.kind.chains ? 'sagene' : undefined)) return;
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
    if (m.voice.far > (m.voice.wild && !m.voice.hunts ? 7 : 14)) return;
    const [buffer, loud] = this.sound.underlag.one(underlagAt(this.bane, x, z));
    m.voice.play(buffer, (m.voice.wild ? 0.4 : 0.8) * loud * strong * size, undefined, 0.85 / Math.sqrt(size));
    const near = 1 - Math.hypot(x - this.head.x, z - this.head.z) / 8;
    if (size > 1.2 && near > 0) this.shudder(Math.min(0.39, 0.45 * near * (size - 0.7)), 55);
  }

  // Sanden spruter der noe graver seg opp, og det kjennes i hendene når det er nær.
  erupt(delta) {
    this.spray = (this.spray ?? 0) - delta;
    if (this.spray > 0) return;
    for (const m of this.monsters) {
      if (!m.root.visible || m.entry || m.away > 0 || m.tip !== null || m.sunk <= 0.03 || m.sunk >= 1) continue;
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

  // Skiltet med evnen din, nede til høyre på skjermen. I VR står det på skjermen i armbåndet i stedet.
  showPanel() {
    const { panel } = this.skills;
    if (this.inVR || this.light || this.scare || this.trip || this.bane.bare || !this.skills.owned.size) { panel.visible = false; return; }
    panel.scale.setScalar(2.8);
    const high = Math.tan(THREE.MathUtils.degToRad(this.camera.fov / 2));
    panel.position.set(high * this.camera.aspect - 0.25, (2 * high * CORNER) / innerHeight - high + (this.skills.owned.has('sjokk') ? 0.084 : 0), -1).applyMatrix4(this.camera.matrixWorld);
    panel.quaternion.setFromRotationMatrix(this.camera.matrixWorld);
  }
}
