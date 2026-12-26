// Starten: du er en sjimpanse i jungelen, ser deg selv i en sølepytt og lærer å bevege deg. Tre venner leker rundt deg.
// Så kommer det en UFO. Den tar vennene først, og så deg.
import * as THREE from 'three';
import { Film } from './film.js';
import { LENGTH, Operation } from './inngrep.js';
import { Jungle, START, jungleMap, restJungle, roarAt } from './jungel.js';
import { load } from './lyd.js';
import { GLOWING, Space, earth, restSpace, shader } from './kosmos.js';
import { LOGO, logoTexture } from './logo.js';
import { Lessons } from './ovelser.js';
import { Puddle } from './pytt.js';
import { Bay } from './skiprom.js';
import { HIGH, Ufo } from './ufo.js';
import { FRIENDS, Mate } from './apeliv.js';
import { Cuddle } from './kos.js';
import { loadApes } from './ape.js';
import { wood } from './hjemkomst.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { apeFile } from '../monstre/valgt.js';
import { aim } from '../monstre/kropp.js';

const SEEN = 'chimps.intro-3'; // introen kan hoppes over når den er sett én gang. Får den nye scener, skal alle se dem
const HOLD = 1.5;       // så lenge må A, X eller Enter holdes inne for å hoppe over. Et trykk mens man leker, skal ikke gjøre det
const LONGEST = 129;    // sekunder før UFO-en kommer uansett
// Jakten, i sekunder etter at det begynner å mørkne.
const [COMES, OVER, BEAM, FAST] = [2.2, 8.5, 8, 17];
const [SLOW, QUICK] = [1.5, 5.5]; // farten til strålen. Du går i rundt 2,2, så du kan løpe fra den en stund
const [SNATCH, HELD] = [7, 1.2];  // farten til strålen når den går etter vennene dine, og sekundene den bruker på hver av dem
const LAST = 10;                  // sekunder etter BEAM er alle tatt uansett
const PLAY = [[29.4, 45.6], [32.8, 44.8], [31.3, 42.6], [33.9, 42.4]]; // der de sitter i starten, i meter
const [LIFT, RISEN] = [4.4, 8];  // sekunder du ser det selv, og hvor høyt du kommer, i meter
// Sett utenfra, i sekunder: apen går inn i skipet, strålen slukkes, og skipet skyter av gårde.
const [INSIDE, SHUT, GONE, SEEN_IT] = [6, 6.5, 7.6, 9.6];
const [ASIDE, ABOVE] = [11.5, 7.5]; // så langt unna og så høyt over bakken ser du det fra
// Ved vinduet, i sekunder.
const [LEAVE, WARP, OUT, NIGHT] = [9.5, 11, 17.5, 26];
const TITLE = 3; // navnet står i mørket. Kort, for etterpå skal man få spille

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const toward = new THREE.Vector3();
const both = (...names) => names.flatMap((name) => [`${name}L`, `${name}R`]);
const LEGS = both('Lår', 'Legg', 'Fot');
const LIMBS = [...LEGS, ...both('Overarm', 'Underarm')];

// Noe som speiler seg i vinduet. Det står bak deg.
const behind = () => shader({ uShow: { value: 0 } }, `uniform float uShow;
  void main() {
    vec2 p = vP.xy - vec2(0.25, 0.35);
    vec2 e = vec2(abs(p.x) - 0.34, p.y);
    e = mat2(0.94, -0.34, 0.34, 0.94) * vec2(e.x, e.y);
    float lid = smoothstep(1.0, 0.86, length(e / vec2(0.2, 0.105)));
    float slit = smoothstep(0.012, 0.03, abs(e.x) * (1.0 + 3.0 * abs(e.y)));
    float iris = 0.4 + 0.6 * texture2D(uNoise, vec2(atan(e.y, e.x) * 0.8, 0.3)).r;
    float head = smoothstep(1.0, 0.55, length((p + vec2(0.0, 0.12)) / vec2(0.85, 0.75)));
    gl_FragColor = vec4((vec3(1.0, 0.42, 0.1) * lid * slit * iris * 0.75 + vec3(0.008, 0.014, 0.014) * head) * uShow, 1.0);
    #include <colorspace_fragment>
  }`, GLOWING);

// Står noen mellom deg og skiltet, eller like ved siden av det?
function inFront(x, z, head, board) {
  const [dx, dz] = [board.x - head.x, board.z - head.z];
  const l = Math.hypot(dx, dz) || 1;
  const along = ((x - head.x) * dx + (z - head.z) * dz) / l;
  return along > -0.2 && along < l + 0.7 && Math.abs((x - head.x) * dz - (z - head.z) * dx) / l < 0.85;
}

export class Intro extends Film {
  constructor(game) {
    super(game, 700);
    this.part = 'lek'; // lek, jakt, opp, sett, vindu, benk og navn
    this.time = 0;
    this.done = new Set();
    this.music = 'jungel';
    this.skippable = Boolean(localStorage.getItem(SEEN));
    this.pressed = 0;   // hvor lenge knappen er holdt inne
    this.leaving = 0;
    // Lydene fra lobbyen skal ikke høres i jungelen.
    for (const e of game.sound.emitters) if (e.live) game.sound.close(e);
    this.emitters = game.sound.emitters;
    game.sound.emitters = [];
    for (const name of ['ufo', 'straale', 'straalejakt', 'ping', 'loft', 'avgang', 'pesing', 'verktoy', 'laser', 'skann', 'holo', 'varsel', 'servo', 'klikker', 'spenn', 'hyper', 'hjerte', 'hvisking', 'piping', 'bit', 'sjimp-rop', 'sjimp-skrik', 'sjimp-skrik2', 'sjimp-klynk', 'sjimp-klynk2', 'sjimp-vaakne', 'sjimp-glad']) load(game.context, name).catch(() => {});
    this.outdoors();
    this.window();
    this.operation = new Operation(game, this.group);
    this.title();
    game.sound.atmos.place = 'dag';
    game.sound.ground = 'gress';
    game.sound.underlag.ready(['gress', 'tre']);
    game.sound.prepare('vinger', 'papegoye');
    this.falls = game.sound.hold('foss', roarAt, { reach: 7 });
    this.falls.set({ level: 1.2 });
    if (game.me) game.me.legs = true; // beina er dine til de tar dem
    if (this.skippable) game.say(game.inVR ? 'Hold A to skip' : 'Hold Enter to skip', 4);
  }

  // Jungelen ligger der den er i verden, og du styrer deg selv i den.
  outdoors() {
    const { game } = this;
    this.home = game.bane;
    const bane = jungleMap();
    game.bane = this.bane = bane;
    bane.eyes = () => game.head.y;
    game.trip.free = true;
    game.place(START);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    this.world = new THREE.Group();
    game.scene.add(this.world);
    this.jungle = new Jungle(bane);
    this.world.add(this.jungle.group);
    this.ufo = new Ufo(this.world);
    this.lessons = new Lessons(game, bane, this.world);
    this.spot = new THREE.Vector2();
    // Armene dine får lyset fra jungelen, ikke fra kartet som ligger under.
    const u = this.jungle.uniforms;
    if (game.me) {
      this.usual = game.me.figure.light;
      game.me.figure.samples = null;
      game.me.figure.light = { at: (x, y, z, nx, ny) => {
        const lit = new Float32Array(10);
        const near = this.part === 'opp' || this.part === 'sett' ? 1 : u.uBeam.value * smooth(4, 1, Math.hypot(x - this.spot.x, z - this.spot.y));
        const day = 1 - u.uDusk.value;
        const inside = ['vindu', 'benk', 'navn'].includes(this.part) ? 0 : 1;
        lit.set([0.05, 0.08, 0.1].map((c, i) => c + inside * (day * [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) + near * [0.25, 0.8, 0.55][i] * (0.6 + 0.4 * ny))));
        return lit;
      } };
      this.double();
      this.puddle = new Puddle(game, bane, this.world, u, game.me.figure.light);
      this.company();
    }
  }

  // De fire vennene dine, slik de var før romvesenene kom.
  company() {
    this.mates = [];
    this.place = wood(this.bane, { x: 31, z: 44.5, r: 3.5 });
    const { light } = this.game.me.figure;
    loadApes().then((file) => {
      if (this.over) return;
      this.mates = FRIENDS.map((who) => { const { id } = who; return Object.assign(new Mate(file, light, this.world, this.place, { x: PLAY[id][0], z: PLAY[id][1], heading: id, who, legs: true, sound: this.game.sound }), { id }); });
      this.cuddle = new Cuddle(this.game);
      this.game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene i jungelen
  }

  // Mens du lærer å gå, leker de der du er.
  play(delta) {
    const { game: { head }, place } = this;
    if (!place) return;
    if (this.puddle?.done) Object.assign(place.home, { x: head.x, z: Math.max(17, head.z - 3), r: 4 });
    // Mens du velger på skiltet, holder de seg unna det, så ingen står foran knappene.
    const board = this.lessons?.choice && this.lessons.board.visible ? this.lessons.board.position : null;
    this.open ??= place.free;
    place.free = board ? (x, z) => this.open(x, z) && !inFront(x, z, head, board) : this.open;
    if (board) {
      for (const m of this.mates) {
        if (m.act?.name === 'seek') m.leave();
        const { chimp } = m;
        if (inFront(chimp.x, chimp.z, head, board)) { const side = (chimp.x - head.x) * (board.z - head.z) - (chimp.z - head.z) * (board.x - head.x) > 0 ? 1 : -1; const l = Math.hypot(board.x - head.x, board.z - head.z) || 1; chimp.x += (side * (board.z - head.z) / l) * 1.6 * delta; chimp.z -= (side * (board.x - head.x) / l) * 1.6 * delta; }
      }
    } else if (this.puddle?.done && this.mates.length) this.cuddle.update(delta, this.mates);
    for (const m of this.mates) {
      const far = Math.hypot(place.home.x - m.x, place.home.z - m.z);
      m.update(delta, head, far > 8 || (m.coming && far > 3) ? { ...place.home, close: 3 } : null);
    }
  }

  // De løper fra strålen. Den tar en om gangen, og svarer med den den er etter nå.
  flee(delta, t) {
    const { spot, game, mates = [] } = this;
    for (const m of [...mates]) {
      const { chimp } = m;
      if (m.risen !== undefined) {
        // Oppover i strålen, mens den spreller.
        m.risen += delta;
        chimp.ground += delta * (1 + 9 * m.risen);
        chimp.heading += delta * 3;
        const arm = (s) => m.at(0.34 * s, 0.9 + 0.35 * Math.sin(m.risen * 13 + s), 0.2);
        chimp.update(delta, game.head, { hands: { L: arm(1), R: arm(-1) }, mood: 'horror' });
        if (chimp.ground > HIGH) { mates.splice(mates.indexOf(m), 1); m.dispose(); }
        continue;
      }
      if (t < COMES) { m.update(delta, game.head, { x: m.x, z: m.z, act: 'sit' }); continue; }
      if (!m.flight || Math.hypot(m.flight.x - m.x, m.flight.z - m.z) < 0.6) m.flight = this.place.pals.length ? m.somewhere() : { x: m.x, z: m.z };
      if (!m.cried) { m.cried = true; m.cry('sjimp-skrik2', 1.2); }
      m.update(delta, game.head, { ...m.flight, close: 0.4, speed: 3 });
    }
    if (t < BEAM + 0.6) return null;
    const free = mates.filter((m) => m.risen === undefined);
    if (t > BEAM + LAST) for (const m of free) m.risen = 0;
    return free.sort((a, b) => Math.hypot(a.x - spot.x, a.z - spot.y) - Math.hypot(b.x - spot.x, b.z - spot.y))[0] ?? null;
  }

  // Apen sett utenfra, med hode og bein. Den lånes bare til klippet der den løftes opp.
  double() {
    const { light } = this.game.me ? this.game.me.figure : {};
    if (!light) return;
    loadFigure(apeFile()).then((file) => {
      if (this.over) return;
      this.ape = new Figure(file, light, { own: true });
      for (const m of this.ape.meshes) {
        m.visible = !m.name.startsWith('Stubb');
        m.material.transparent = true; // tegnes etter strålen, så den ikke drukner i lyset
        m.renderOrder = 5;
      }
      this.ape.root.scale.setScalar(2.1); // litt større enn ekte, så man ser hva som skjer
      this.ape.root.visible = false;
      const { bones } = this.ape;
      this.rest = new Map(LIMBS.filter((name) => bones[name]).map((name) => [name, bones[name].quaternion.clone()]));
      this.world.add(this.ape.root);
    }).catch(() => {});
  }

  // Inne i skipet står du ved et rundt vindu, og jorda blir borte.
  window() {
    this.room = new THREE.Group();
    this.group.add(this.room);
    this.space = new Space(this.room);
    this.space.galaxy.position.set(-60, 45, -330);
    this.space.galaxy.rotation.set(-0.95, 0.42, 0.2);
    this.space.sun.position.set(210, 60, -300);
    this.sun = new THREE.Vector3(-0.7, 0.45, 0.55).normalize();
    this.lightFrom = this.sun.clone();
    this.earth = earth(this.sun);
    this.room.add(this.earth);
    this.bay = new Bay(this.room, this.game.renderer);
    this.eyes = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4), behind());
    this.eyes.position.set(0, 0, -2.5);
    this.room.add(this.eyes);
    this.room.visible = false;
  }

  title() {
    const map = logoTexture();
    this.words = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8 / LOGO), new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0, depthTest: false, depthWrite: false }));
    this.words.position.set(0, 0.05, -2.6);
    this.words.renderOrder = 995;
    this.words.visible = false;
    this.group.add(this.words);
    this.wordsMap = map;
  }

  once(name, when) {
    const key = this.part + name + when;
    if (this.time < when || this.done.has(key)) return;
    this.done.add(key);
    this.game.sound.once(name);
  }

  // Armene dine synes helt til du ligger fast på benken.
  get hands() { return !['sett', 'benk', 'navn'].includes(this.part); }

  go(part) {
    this.part = part;
    this.time = 0;
  }

  // Det som er inne i skipet, bygges rundt hodet ditt der du er nå.
  gather() {
    const { game } = this;
    this.group.position.copy(game.head);
    this.group.rotation.y = Math.atan2(-game.forward.x, -game.forward.z);
    this.group.updateMatrixWorld(true);
    this.sun.copy(this.lightFrom).applyQuaternion(this.group.quaternion);
  }

  // A eller X i brillene, Enter på skjermen. Avtrekkerne og grepet brukes til å klatre, så de teller ikke.
  wantsOut(delta) {
    if (!this.skippable) return false;
    const { game } = this;
    const pads = game.inVR ? [...(game.renderer.xr.getSession()?.inputSources ?? [])].map((s) => s.gamepad).filter(Boolean) : [];
    const down = pads.some((p) => p.buttons[4]?.pressed) || game.keys.has('Enter');
    if (this.pressed < HOLD) this.pressed = down ? this.pressed + delta : 0;
    return this.pressed >= HOLD;
  }

  update(delta) {
    const { game } = this;
    if (game.light) return; // lyset er pause her også
    this.time += delta;
    this.dark = 0;
    this[this.part](delta, this.time);
    if (!this.game.running || this.over) return;
    if (this.wantsOut(delta)) this.leaving += delta;
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) this.finish();
  }

  finish() {
    if (this.over) return;
    this.over = true;
    localStorage.setItem(SEEN, '1');
    this.game.wake();
  }

  // Sol i jungelen. Du lærer å gå, skyve deg opp og klatre.
  lek(delta, t) {
    this.stand();
    this.puddle?.update(delta);
    if (this.puddle && !this.puddle.done) this.time = Math.min(t, 1.9); // øvelsene og klokka venter til du har sett deg selv
    else this.lessons.update(delta);
    this.play(delta);
    this.dark = 1 - smooth(t, 0, 1.8);
    this.steps(delta);
    if (t < LONGEST && !this.lessons.done) return;
    if (!this.lessons.done) this.lessons.now = Infinity;
    this.lessons.update(0);
    this.puddle?.finish();
    this.go('jakt');
  }

  // Hva står du på nå?
  stand() {
    const { bane, game: { head } } = this;
    bane.on = bane.trunks.find((t) => !t.tree && Math.hypot(head.x - t.x, head.z - t.z) < t.r + 0.1 && bane.above(t));
  }

  steps(delta) {
    const { head, inVR, arms } = this.game;
    if (this.before && !inVR && !arms.climbing) {
      this.walked = (this.walked ?? 0) + Math.min(0.4, Math.hypot(head.x - this.before.x, head.z - this.before.z));
      if (this.walked > 1.1) { this.walked = 0; this.game.sound.once('steg'); }
    }
    this.before = head.clone();
  }

  // Det mørkner brått. Skipet kommer over trærne, og strålen leter etter deg.
  jakt(delta, t) {
    this.stand();
    const { game, spot } = this;
    const u = this.jungle.uniforms;
    if (t < 0.1) { spot.set(game.head.x, game.head.z - 13); game.sound.atmos.place = null; } // alt som lever, blir stille på én gang
    this.once('vinger', 0.15);
    this.once('papegoye', 0.35);
    if (t > 1) { this.music = 'skog'; game.sound.atmos.place = 'natt'; }
    this.steps(delta);
    this.once('torden', 0.4);
    this.once('ufo', COMES - 1.4);
    this.once('straale', BEAM);
    this.once('sjimp-rop', BEAM + 1.4);
    this.listen(delta, t);
    u.uDusk.value = smooth(t, 0, 5);
    u.uFlee.value = smooth(t, 0, 9); // fuglene merker det først
    u.uGlow.value = smooth(t, COMES, OVER);
    u.uStorm.value = 0.85 * smooth(t, COMES, OVER);
    u.uBeam.value = smooth(t, BEAM, BEAM + 1);
    const prey = this.flee(delta, t);
    if (prey || this.holding > 0) {
      // Først vennene dine. Du ser hva strålen gjør, og rekker å komme deg et stykke unna.
      this.late = t - BEAM;
      if (this.holding > 0) this.holding -= delta;
      else {
        const way = new THREE.Vector2(prey.x, prey.z).sub(spot);
        const far = way.length();
        if (far > 0.01) spot.addScaledVector(way, Math.min(1, (SNATCH * delta) / far));
        if (far < 0.7) {
          prey.leave();
          prey.risen = 0;
          this.holding = HELD;
          prey.cry('sjimp-skrik', 1.8);
          game.sound.from('loft', [prey.x, 1, prey.z], { level: 1.2, reach: 8 });
        }
      }
    } else if (t > BEAM + 1) {
      if (!this.warned) { this.warned = true; game.say('RUN!', 3); } // nå er det deg den leter etter
      const gone = this.late ?? 0;
      const speed = SLOW + (QUICK - SLOW) * smooth(t, FAST + gone, FAST + gone + 5);
      const way = new THREE.Vector2(game.head.x, game.head.z).sub(spot);
      const far = way.length();
      if (far > 0.01) spot.addScaledVector(way, Math.min(1, (speed * delta) / far));
      this.pulse = (this.pulse ?? 0) - delta;
      if (this.pulse < 0) { this.pulse = mix(0.45, 1, Math.min(1, far / 12)); game.sound.once('hjerte'); }
      if (far < 1.1) {
        this.caught = game.body.position.clone();
        game.trip.free = false;
        game.arms.letGo();
        game.shudder?.(1, 400);
        game.sound.once('straale');
        game.sound.once('loft');
        game.sound.once('sjimp-skrik');
        game.noteLeft = 0;
        this.go('opp');
      }
    } else if (t < BEAM) spot.lerp(new THREE.Vector2(game.head.x, game.head.z - 13), Math.min(1, delta * 0.5));
    this.fly();
  }

  // Du hører hvor strålen er. Den dunker og hyler høyere og fortere jo nærmere den er, og skipet peiler etter deg.
  listen(delta, t) {
    const { game: { head, sound }, spot } = this;
    if (t < BEAM) return;
    const near = 1 - Math.min(1, Math.hypot(head.x - spot.x, head.z - spot.y) / 15);
    const at = [spot.x, head.y, spot.y];
    this.hum ??= sound.hold('straalejakt', at, { reach: 4 });
    this.hum.set({ level: smooth(t, BEAM, BEAM + 1) * (0.8 + 0.9 * near), rate: 0.8 + 0.75 * near ** 1.5, at });
    this.ping = (this.ping ?? 1.2) - delta;
    if (this.ping < 0) {
      this.ping = mix(2.3, 0.5, near);
      sound.from('ping', [spot.x, head.y + 6, spot.y], { level: 0.7 + 0.6 * near, rate: 0.85 + 0.4 * near, reach: 7 });
    }
    this.pant = (this.pant ?? 2) - delta;
    if (this.pant < 0) { this.pant = 7.5; sound.from('pesing', [head.x, head.y - 0.2, head.z], { level: 0.55, reach: 2 }); }
  }

  fly(away = 0) {
    const { spot } = this;
    const u = this.jungle.uniforms;
    u.uSpot.value.copy(spot);
    const t = this.part === 'jakt' ? this.time : 40 + this.time + (this.part === 'sett' ? LIFT : 0);
    this.ufo.update(t, { spot, ground: this.bane.earthAt(spot.x, spot.y), come: smooth(t, COMES, OVER), beam: u.uBeam.value, head: this.game.head, away });
  }

  // Strålen løfter deg opp mellom trærne.
  opp(delta, t) {
    const { game, spot, caught } = this;
    this.flee(delta, Infinity); // den siste vennen er kanskje fortsatt på vei opp
    game.body.position.y = caught.y + RISEN * Math.min(1, t / LIFT) ** 1.7;
    this.hum?.set({ level: 1.5, rate: 1.55 + 0.5 * (t / LIFT), at: [spot.x, game.head.y - 1, spot.y] });
    spot.lerp(new THREE.Vector2(game.head.x, game.head.z), Math.min(1, delta * 3));
    this.fly();
    if (game.me) { game.me.root.visible = true; this.kick(t, game.me.figure, LEGS); }
    this.dark = smooth(t, LIFT - 0.35, LIFT - 0.05);
    if (t < LIFT) return;
    this.from = game.head.clone();
    this.stepAside();
    this.go('sett');
  }

  // Finner et sted ved siden av der ingen stammer står i veien, og snur deg mot strålen.
  stepAside() {
    const { game, spot, bane } = this;
    const stems = [...bane.trunks.filter((t) => t.tree).map((t) => [t.x, t.z]), ...this.jungle.crowns];
    let best = -1;
    let place;
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const [x, z] = [spot.x + Math.sin(a) * ASIDE, spot.y + Math.cos(a) * ASIDE];
      let free = 9;
      for (const [tx, tz] of stems) {
        const k = Math.min(1.1, Math.max(0, ((tx - spot.x) * Math.sin(a) + (tz - spot.y) * Math.cos(a)) / ASIDE));
        free = Math.min(free, Math.hypot(spot.x + (x - spot.x) * k - tx, spot.y + (z - spot.y) * k - tz));
      }
      if (free > best) { best = free; place = [x, z]; }
    }
    const [x, z] = place;
    const want = Math.atan2(x - spot.x, z - spot.y);
    game.turnBody(want - Math.atan2(-game.forward.x, -game.forward.z));
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.body.position.add(new THREE.Vector3(x, bane.earthAt(spot.x, spot.y) + ABOVE, z).sub(game.head));
    if (!game.inVR) game.camera.rotation.x = -0.1;
  }

  // Utenfra: apen spreller oppover i strålen og blir borte i skipet. Så skyter skipet opp i natta.
  sett(delta, t) {
    const { game, spot, ape } = this;
    const u = this.jungle.uniforms;
    const floor = this.bane.earthAt(spot.x, spot.y);
    this.once('avgang', SHUT);
    if (t < INSIDE) this.hum?.set({ level: 1.6, rate: 1.7 + 0.1 * t, at: [spot.x, floor + ABOVE, spot.y] });
    else { this.hum?.stop(); this.hum = null; }
    const y = mix(floor + 3.5, floor + HIGH - 1.2, Math.min(1, t / INSIDE) ** 1.5);
    if (ape) {
      ape.root.visible = t < INSIDE;
      ape.play('Løp', { speed: 1.6 });
      ape.update(delta, game.head);
      ape.root.rotation.set(0.5 * Math.sin(t * 1.1) - 0.3, t * 0.9, 0.45 * Math.sin(t * 0.8 + 1), 'YXZ');
      ape.root.position.set(spot.x + 0.25 * Math.sin(t * 1.3), y, spot.y + 0.25 * Math.cos(t * 1.7));
      this.kick(t);
      this.cry('sjimp-skrik2', 0.3, 1.04);
      this.cry('sjimp-skrik', 3, 1);
    }
    if (!game.inVR) {
      const up = Math.atan2(Math.min(y, floor + HIGH - 5) - game.head.y, ASIDE);
      game.camera.rotation.x += (up * 0.85 - game.camera.rotation.x) * Math.min(1, delta * 2.5);
    }
    u.uBeam.value = 0.55 * (1 - smooth(t, INSIDE, SHUT));
    u.uGlow.value = 1 - smooth(t, GONE, GONE + 0.7);
    u.uStorm.value = 0.85 + 0.6 * smooth(t, SHUT, GONE) * (1 - smooth(t, GONE, SEEN_IT));
    this.fly(smooth(t, SHUT + 0.6, GONE + 1) ** 3);
    this.dark = Math.max(1 - smooth(t, 0, 0.5), smooth(t, SEEN_IT - 0.7, SEEN_IT));
    if (t < SEEN_IT) return;
    if (ape) ape.root.visible = false;
    if (!game.inVR) game.camera.rotation.x = 0;
    game.body.updateMatrixWorld(true);
    game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
    this.world.visible = false;
    game.sound.atmos.place = 'skip';
    game.sound.ground = null;
    this.falls.stop();
    this.music = 'romskip';
    this.gather();
    this.go('vindu');
  }

  // Apen skriker der den henger.
  cry(name, when, rate) {
    const key = `rop${when}`;
    if (this.time < when || this.done.has(key)) return;
    this.done.add(key);
    this.game.sound.from(name, this.ape.root.position.toArray(), { level: 1.1, rate, reach: 7 });
  }

  // Apen sparker og griper etter noe å holde i. Den tar i alt den kan, blir sliten et øyeblikk, og prøver igjen.
  // Knoklene settes fra hvilestillingen hver gang. Løpingen flytter ikke beina, så ellers ville vridningen lagt seg oppå seg selv.
  kick(t, { root, bones } = this.ape, parts = LIMBS) {
    const { rest } = this;
    if (!rest) return;
    for (const name of parts) if (rest.has(name)) bones[name].quaternion.copy(rest.get(name));
    root.updateWorldMatrix(true, true);
    // Retningene er målt fra apen: x er ut til siden, y er opp og z er framover.
    const point = (name, x, y, z) => { if (parts.includes(name) && rest.has(name)) aim(bones[name], toward.set(x, y, z).normalize().applyQuaternion(root.quaternion)); };
    const hard = 0.4 + 0.6 * smooth(Math.sin(t * 1.7 + 0.6), -0.5, 0.4);
    ['L', 'R'].forEach((side, i) => {
      const s = i ? -1 : 1;
      const w = t * 8 + i * Math.PI;
      const thigh = 0.55 + 0.75 * hard * Math.sin(w);           // 0 er rett ned, og 1,57 er rett fram
      const shin = thigh - 0.75 - 0.6 * hard * Math.cos(w);     // kneet bøyer seg bare bakover
      point(`Lår${side}`, s * 0.28, -Math.cos(thigh), Math.sin(thigh));
      point(`Legg${side}`, s * 0.12, -Math.cos(shin), Math.sin(shin));
      point(`Fot${side}`, s * 0.1, -Math.cos(shin + 0.9), Math.sin(shin + 0.9));
      const r = t * 5.6 + i * 2.4;
      const high = 0.35 + 0.8 * hard * Math.sin(r);
      point(`Overarm${side}`, s, high, 0.5 + 0.4 * Math.sin(t * 3.9 + i));
      point(`Underarm${side}`, s * 0.6, high + 0.7 + 0.5 * hard * Math.sin(r - 0.9), 0.7);
    });
  }

  // Jorda blir borte, stjernene strekker seg ut, og så er du langt inne i galaksen.
  vindu(delta, t) {
    this.room.visible = true;
    // Herfra styrer du ingenting, så nå kan alle hoppe over.
    if (t > 5.5 && !this.skippable) { this.skippable = true; this.game.say(this.game.inVR ? 'Hold A to skip' : 'Hold Enter to skip', 3.5); }
    this.once('hyper', WARP - 0.6);
    this.once('knapp', NIGHT - 1.4);
    const away = 1 - Math.exp(-t * 0.2);
    this.earth.visible = t < WARP + 1.2;
    const rip = t > WARP ? (t - WARP) ** 2 * 260 : 0;
    this.earth.position.set(mix(2, -9, away), mix(-34, 3, away), mix(-58, -150, away) - rip);
    this.earth.scale.setScalar(mix(38, 9, away));
    this.earth.rotation.set(0.5, -1.75 + t * 0.02, 0.12);
    const warp = smooth(t, WARP - 0.4, WARP + 1.6) * (1 - smooth(t, OUT - 0.8, OUT));
    this.speed = t < LEAVE ? -4 : warp > 0 ? mix(this.speed, -300, Math.min(1, delta * 1.4)) : mix(this.speed, -5, Math.min(1, delta * 2));
    // Hele skipet rister i superfarten.
    this.game.shake.update(delta, warp);
    this.room.position.set(0, 0, 0);
    this.game.shake.move(this.room, 0.014, 0.006);
    this.space.update(delta, { show: 1, warp, speed: this.speed, galaxy: t > OUT - 1 ? 1 : 0, sun: t > OUT - 1 ? 1 : 0 });
    // Lyset fra jorda, og så fra stjernene som strekker seg ut. Strømmen blir svakere mot slutten.
    const [near, late] = [this.earth.visible ? 1 - 0.75 * away : 0, smooth(t, NIGHT - 5, NIGHT - 2)];
    this.bay.update([0.05, 0.09, 0.13].map((c, i) => c + near * [0.42, 0.66, 0.9][i] + warp * [0.7, 0.9, 1.3][i] + 0.12 * (t > OUT ? [1.3, 0.8, 1.1][i] : 0)), 1 - 0.7 * late);
    // Noe står bak deg. Det synes i glasset, og kommer nærmere.
    const seen = Math.max(smooth(t, 6, 8.5) * (1 - smooth(t, LEAVE, WARP)), 1.3 * smooth(t, NIGHT - 4.5, NIGHT - 2));
    this.eyes.material.uniforms.uShow.value = seen;
    this.eyes.scale.setScalar(t > OUT ? 1 + 0.5 * smooth(t, NIGHT - 3, NIGHT) : 1);
    this.once('hvisking', NIGHT - 4);
    this.dark = Math.max(1 - smooth(t, 0.2, 1.8), smooth(t, NIGHT - 0.5, NIGHT - 0.1));
    if (t < NIGHT) return;
    this.room.visible = false;
    this.gather();
    this.music = 'uro';
    this.go('benk');
  }

  benk(delta, t) {
    this.operation.update(delta);
    this.dark = Math.max(this.operation.dark, smooth(t, LENGTH - 0.5, LENGTH - 0.1));
    this.time = this.operation.time;
    if (t < LENGTH) return;
    this.operation.root.visible = false;
    this.go('navn');
  }

  // Navnet står i mørket et øyeblikk, og så våkner du i lobbyen.
  navn(delta, t) {
    this.dark = 1;
    this.words.material.opacity = smooth(t, 0.2, 1) * (1 - smooth(t, TITLE - 0.7, TITLE - 0.1));
    this.words.visible = this.words.material.opacity > 0;
    if (t > TITLE) this.finish();
  }

  dispose() {
    const { game } = this;
    this.over = this.bay.over = true;
    this.operation.stop();
    this.hum?.stop();
    this.lessons.close();
    this.puddle?.dispose();
    for (const m of [...(this.mates ?? [])]) m.dispose();
    this.ape?.dispose();
    if (game.me) game.me.legs = false;
    this.wordsMap.dispose();
    this.falls.stop();
    if (game.sound) { game.sound.emitters = this.emitters; game.sound.atmos.place = undefined; game.sound.ground = null; }
    game.bane = this.home;
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.scene.remove(this.world);
    this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value.dispose();
    restJungle();
    restSpace();
    super.dispose();
  }
}
