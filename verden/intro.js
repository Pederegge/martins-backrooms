// Starten: du er en sjimpanse i jungelen, ser deg selv i en sølepytt, og Kiki kommer og gir deg en klem. Så leder de tre vennene dine deg
// gjennom løvet og ut i den store jungelen, se leder.js. Der går turen videre opp til toppen av trærne, se oase.js og toppen.js, og der tar UFO-en dere.
// Så fortsetter filmen her, ved vinduet inne i skipet.
import * as THREE from 'three';
import { Film, padsDown } from './film.js';
import { SkipHint } from './hopp.js';
import { LENGTH, Operation } from './inngrep.js';
import { Jungle, LOG, START, STUMP, jungleMap, restJungle, roarAt, wood } from './jungel.js';
import { freeMango, isNew, playsFirst, swapTrips, wasHome } from './lagret.js';
import { HealthNote, cleared } from './helsevarsel.js';
import { load } from './lyd.js';
import { GLOWING, Space, earth, restSpace, shader } from './kosmos.js';
import { Leaders, friends } from './leder.js';
import { Lessons } from './ovelser.js';
import { Puddle } from './pytt.js';
import { StartMenu } from './startmeny.js';
import { Title } from './tittel.js';
import { Bay } from './skiprom.js';
import { HIGH, Ufo } from './ufo.js';
import { Cuddle } from './kos.js';
import { loadApes } from './ape.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { faceOf } from '../monstre/liv.js';
import { apeFile, chosenApe } from '../monstre/valgt.js';
import { aim } from '../monstre/kropp.js';

export const SEEN = 'chimps.intro-3'; // introen kan hoppes over når den er sett én gang. Får den nye scener, skal alle se dem
const LONGEST = 150;    // sekunder før du er gjennom løvet uansett
const ASTRAY = 0.9;     // så langt bort fra startmenyen må du se før den kommer etter, i radianer
const ALONE = 4;        // sekunder etter pytten før du går uten vennene, hvis de ikke er kommet
const PLAY = [[29.1, 46.4], [33.1, 48.4], [30.9, 45.8]]; // der de leker i starten, i meter. Kiki er nærmest
// Sett utenfra, i sekunder: apen går inn i skipet, strålen slukkes, og skipet skyter av gårde.
const [INSIDE, SHUT, GONE, SEEN_IT] = [4.6, 5.1, 6.1, 7.6];
const [ASIDE, ABOVE] = [11.5, 7.5]; // så langt unna og så høyt over bakken ser du det fra
// Ved vinduet, i sekunder.
const [LEAVE, WARP, OUT, NIGHT] = [2.8, 3.6, 7, 10];
const PATIENCE = 6; // så lenge venter vi i svart på rommene om bord

const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const toward = new THREE.Vector3();
const both = (...names) => names.flatMap((name) => [`${name}L`, `${name}R`]);
const LIMBS = both('Lår', 'Legg', 'Fot', 'Overarm', 'Underarm');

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

const BUILDS = 8; // så mange sekunder venter bladene høyst på den store jungelen
const BIG = { to: 'jungel', dark: true, first: true };

export class Intro extends Film {
  // from er 'lek' når spillet begynner, 'sett' når UFO-en har tatt deg fra stubben i den store jungelen, og 'vindu' når du alt er i skipet.
  constructor(game, from = 'lek') {
    super(game, 700);
    this.part = from; // lek, og så sett, vindu og benk
    this.again = from !== 'lek' && Boolean(game.quest?.finds); // etter gongen på slutten har de alt tatt beina, så du fraktes bare
    this.time = 0;
    this.done = new Set();
    this.music = 'jungel';
    this.skippable = Boolean(localStorage.getItem(SEEN));
    this.exit = 'lobby'; // dit du kommer når det blir mørkt
    this.leaving = 0;
    // Lydene fra lobbyen skal ikke høres i jungelen.
    for (const e of game.sound.emitters) if (e.live) game.sound.close(e);
    this.emitters = game.sound.emitters;
    game.sound.emitters = [];
    for (const name of ['ufo', 'straale', 'straalejakt', 'ping', 'loft', 'avgang', 'pesing', 'verktoy', 'laser', 'skann', 'holo', 'varsel', 'servo', 'spenn', 'hyper', 'hvisking', 'piping', 'bit', 'sjimp-rop', 'sjimp-skrik', 'sjimp-skrik2', 'sjimp-klynk', 'sjimp-klynk2', 'sjimp-vaakne', 'sjimp-glad']) load(game.context, name).catch(() => {});
    this.outdoors();
    if (from === 'lek') {
      const fresh = isNew() && !this.skippable;
      this.lessons = new Lessons(game, this.bane, this.world);
      this.hint = new SkipHint(game, { later: fresh ? 4 : 1, shown: fresh ? 40 : 6 });
      this.company();
      game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
      this.titled = new Title(game, this.group);
      this.titled.root.visible = cleared();
      this.choices = cleared() ? this.menu() : new HealthNote(game, this.group);
      this.gather();
      game.trip.free = false;
    } else {
      this.window();
      if (!this.again) this.operation = new Operation(game, this.group);
      if (from === 'sett') this.night();
      this.hint = new SkipHint(game, { later: 1, shown: 8 });
    }
    game.sound.atmos.place = from === 'lek' ? 'dag' : 'natt';
    game.sound.ground = 'gress';
    game.sound.underlag.ready(['gress', 'tre']);
    game.sound.prepare('vinger-2', 'papegoye', 'plaskstor', 'armslag');
    this.falls = game.sound.hold('foss', roarAt, { reach: 7 });
    this.falls.set({ level: 1.2 });
    if (from === 'vindu') this.aboard();
    if (game.me) game.me.legs = !this.again; // beina er dine til de tar dem
  }

  // Jungelen ligger der den er i verden, og du styrer deg selv i den.
  outdoors() {
    const { game } = this;
    this.home = game.bane;
    this.under = game.world; // kartet under kan ellers miste strømmen, og da blir vennene svarte her
    if (this.under) this.under.steady = true;
    const bane = jungleMap({ tree: this.part === 'lek' });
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
    this.spot = new THREE.Vector2(STUMP.x, STUMP.z);
    // Armene dine får lyset fra jungelen, ikke fra kartet som ligger under.
    const u = this.jungle.uniforms;
    if (game.me) {
      this.usual = game.me.figure.light;
      game.me.figure.samples = null;
      game.me.figure.light = { at: (x, y, z, nx, ny) => {
        const lit = new Float32Array(10);
        const near = this.part === 'sett' ? 1 : 0;
        const day = 1 - u.uDusk.value;
        const inside = ['vindu', 'benk'].includes(this.part) ? 0 : 1;
        lit.set([0.05, 0.08, 0.1].map((c, i) => c + inside * (day * [0.5, 0.42, 0.26][i] * (0.55 + 0.45 * ny) + near * [0.25, 0.8, 0.55][i] * (0.6 + 0.4 * ny))));
        return lit;
      } };
    }
  }

  // Pytten, og de tre vennene dine slik de var før romvesenene kom.
  company() {
    this.mates = [];
    if (!this.game.me) return;
    this.puddle = new Puddle(this.game, this.bane, this.world, this.jungle.uniforms, this.game.me.figure.light);
    this.place = wood(this.bane, { x: 31, z: 45.6, r: 2.6 });
    const { light } = this.game.me.figure;
    loadApes().then((file) => {
      if (this.over) return;
      this.place.perches = []; // de skal være der du er, og ikke oppe i et tre
      this.mates = friends(file, light, this.world, this.place, this.game.sound, PLAY);
      this.cuddle = new Cuddle(this.game);
      this.game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene i jungelen
  }

  // De tre vennene leder deg.
  play(delta) {
    const { game, place, lessons, puddle } = this;
    if (!place) return;
    if (!this.mates.length) return;
    this.leaders ??= new Leaders(game, { mates: this.mates, cuddle: this.cuddle, puddle, lessons, bane: this.bane, group: this.world, stone: this.jungle.stone() });
    this.leaders.update(delta);
  }

  // Slik er jungelen når strålen har deg.
  night() {
    const { game, jungle: { uniforms: u }, spot } = this;
    this.ufo = new Ufo(this.world);
    this.double();
    this.music = 'skog';
    for (const name of ['uDusk', 'uFlee', 'uGlow']) u[name].value = 1;
    game.trip.free = false;
    game.arms.letGo();
    this.hum = game.sound.hold('straalejakt', [spot.x, ABOVE, spot.y], { reach: 4 });
    game.forward.set(0, 0, -1).transformDirection(game.camera.matrixWorld);
    this.stepAside();
  }

  // Apen sett utenfra, med hode og bein. Den lånes bare til klippet der den løftes opp.
  double() {
    const { light } = this.game.me ? this.game.me.figure : {};
    if (!light) return;
    loadFigure(apeFile()).then((file) => {
      if (this.over) return;
      this.ape = new Figure(file, light, { own: true });
      faceOf(this.ape, chosenApe());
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

  // Dekker logoen og menyen alt? Da tegnes ikke jungelen, og den og lobbyen gjøres klare imens, se bakmenyen.js.
  get covered() { return Boolean(this.titled) && this.titled.parts === Infinity; }

  // Hvor du skal etterpå. Den store jungelen er stor, så den lages mens du leker, se paaforhand.js.
  get next() { return this.part === 'lek' && !this.onward && !(this.leaving && this.exit === 'lobby') ? BIG : null; }

  // Er det bestemt at du skal dit? Før det gjøres lobbyen klar først.
  get chosen() { return !this.titled || this.begins || !this.covered; }

  // Er filmen et annet sted enn i lobbyen? Da gjøres lobbyen klar mens du ser på.
  get distant() { return this.part !== 'lek'; }

  // Ved vinduet i skipet er jungelen laget, men den vises ikke.
  get unseen() { return this.world.visible ? [] : [this.world]; }

  menu() { return new StartMenu(this.game, this.group, { played: this.skippable, hurry: () => this.titled.skip(), pick: (what, trip) => this.pick(what, trip) }); }

  // Helsevarselet, bare aller første gang. Logoen begynner når det er lukket.
  warns(delta) {
    this.world.visible = false;
    this.follow(delta);
    this.choices.update(delta);
    if (this.choices.open) return;
    this.choices.dispose();
    this.choices = this.menu();
    this.titled.root.visible = true;
    this.loose = false; // knappen som lukket varselet, skal ikke hoppe over logoen
  }

  // Logoen først, og så menyen ved siden av den. Når du har valgt en ny tur, glir bladene til side, og du er ved pytten.
  opens(delta) {
    if (this.choices instanceof HealthNote) { this.warns(delta); return; }
    const { game, titled, choices } = this;
    if (this.begins && (game.behind?.soon() ?? true)) {
      this.built = (this.built ?? 0) + delta; // den store jungelen bygges bak bladene, der hakkene ikke merkes
      if (game.beforehand?.built || this.built > BUILDS) { this.begins = false; titled.go(); }
    }
    this.world.visible = !this.covered;
    const down = padsDown(game); // knappen som startet spillet, kan være nede ennå
    if (down && this.loose) titled.skip();
    if (!down) this.loose = true;
    titled.update(delta);
    if (titled.asks && !choices.open && !this.onward && !this.begins) choices.show();
    this.follow(delta);
    choices.update();
    if (this.onward) this.leaving += delta;
    game.veil.visible = this.leaving > 0;
    game.veil.material.opacity = Math.min(1, this.leaving / 0.4);
    if (this.leaving <= 0.5 && !titled.over) return;
    if (this.indoors && game.waitsBehind()) return;
    choices.dispose();
    this.choices = null;
    if (this.onward) { this.onward(); return; }
    titled.dispose();
    this.titled = null;
    this.bright = true;
    game.trip.free = true;
  }

  // Snur du deg bort fra menyen i brillene, kommer den og logoen etter til de er foran deg igjen.
  follow(delta) {
    const { game: { inVR, head, forward }, group, choices } = this;
    if (!inVR || !choices.open) return;
    const { PI } = Math;
    const off = THREE.MathUtils.euclideanModulo(Math.atan2(-forward.x, -forward.z) - group.rotation.y + PI, 2 * PI) - PI;
    if (Math.abs(off) > ASTRAY) this.turning = true;
    if (Math.abs(off) < 0.05) this.turning = false;
    if (this.turning) group.rotation.y += off * Math.min(1, 5 * delta);
    if (group.position.distanceTo(head) > 0.4) this.moving = true;
    if (this.moving) group.position.lerp(head, Math.min(1, 5 * delta));
    if (group.position.distanceTo(head) < 0.05) this.moving = false;
    group.updateMatrixWorld(true);
  }

  // Det du valgte i startmenyen. what er 'new', 'lobby', 'jungle', 'continue' eller 'other', og trip turen du tar opp igjen.
  pick(what, trip) {
    const { game } = this;
    if (!game.inVR) game.lock(); // musa var fri i menyen
    if (what === 'new') { this.begins = true; return; } // bladene glir til side når jungelen er klar
    if (trip) freeMango(); // er du forbi den første banen, slapp du den ut den gangen
    if (trip || wasHome() || playsFirst()) game.quest.way?.release(); // Mango er med deg fra før. Buret er bare for den som begynner historien forfra
    if (what === 'other') swapTrips();
    const go = trip ? () => this.leave({ to: trip.map, dark: true, again: true, resume: trip }) : what === 'jungle' ? () => this.roam() : () => this.finish();
    this.onward = go;
    this.indoors = !trip && what !== 'jungle'; // til lobbyen, som ligger her
    game.sound.once('blader');
  }

  once(name, when) {
    const key = this.part + name + when;
    if (this.time < when || this.done.has(key)) return;
    this.done.add(key);
    this.game.sound.once(name);
  }

  // Armene dine synes helt til du ligger fast på benken.
  get hands() { return !['sett', 'benk'].includes(this.part); }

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
    this.sun?.copy(this.lightFrom).applyQuaternion(this.group.quaternion);
  }

  update(delta) {
    const { game } = this;
    if (game.light) return; // lyset er pause her også
    if (this.titled) { this.opens(delta); return; }
    this.time += delta;
    this.dark = 0;
    this[this.part](delta, this.time);
    if (!this.game.running || this.over) return;
    if (!this.leaving && this.hint.update(delta)) { this.hint.mesh.visible = false; game.sound.once('knapp'); this.exit = 'lobby'; this.leaving = delta; }
    else if (this.leaving) this.leaving += delta;
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) { if (this.exit === 'top') this.rise(); else this.finish(); }
  }

  finish() {
    if (this.over || this.game.waitsBehind()) return;
    this.over = true;
    localStorage.setItem(SEEN, '1');
    // Valgte du lobbyen i startmenyen, står du på gulvet med en gang. Ellers våkner du på bordet.
    const then = () => (this.indoors ? this.game.up() : this.game.wake());
    if (!this.game.quest.discover(then)) then();
  }

  // Ut i den store jungelen.
  roam() { this.leave({ to: 'jungel', dark: true }); }

  // Gjennom løvet og ut ved oasen i den store jungelen.
  rise() { this.leave({ ...BIG }); }

  leave(target) {
    if (this.over) return;
    this.over = true;
    this.game.quest.unmet = true;
    this.game.whisk(target);
  }

  // Sol i jungelen. Du ser deg selv i pytten og får en klem, og så løper, hopper og klatrer du sammen med vennene dine.
  lek(delta, t) {
    this.stand();
    const { lessons, puddle } = this;
    const met = !puddle || (puddle.done && (this.leaders?.met ?? this.waited > ALONE)); // vennene kan være trege å laste
    if (puddle?.done) this.waited = (this.waited ?? 0) + delta;
    puddle?.update(delta);
    if (!met) this.time = Math.min(t, 1.9); // klokka venter til du har sett deg selv
    if (met) this.space();
    if (met) lessons.update(delta);
    this.play(delta);
    this.dark = this.bright ? 0 : 1 - smooth(t, 0, 1.8);
    this.vault(delta);
    this.steps(delta);
    if (this.leaving || (t < LONGEST && !lessons.done)) return;
    this.exit = 'top';
    this.game.sound.once('blader');
    this.leaving = delta;
  }

  // Mellomrom hopper her, akkurat som V. Det er det alle prøver først, og du har ikke noe sverd å svinge ennå.
  space() {
    const { keys } = this.game;
    if (keys.has('Space')) { keys.add('KeyV'); this.spaced = true; } else if (this.spaced) { keys.delete('KeyV'); this.spaced = false; }
  }

  // Løper du mot stokken over stien, hopper du over den av deg selv. Nye spillere så ikke at de skulle hoppe.
  vault(delta) {
    const { game } = this;
    const { head, keys, inVR } = game;
    this.vaulted = Math.max(0, (this.vaulted ?? 0) - delta);
    if (this.sprung && this.vaulted < 0.6) { keys.delete('KeyV'); this.sprung = false; }
    const at = head.z - LOG;
    const speed = this.before ? (this.before.z - head.z) / Math.max(delta, 0.001) : 0;
    const eager = inVR ? speed > 0.4 : keys.has('KeyW') && game.forward.z < -0.4;
    if (this.vaulted || !eager || at < 0.3 || at > 1.5) return;
    this.vaulted = 1;
    if (inVR) game.pressJump(); else { keys.add('KeyV'); this.sprung = true; }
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

  fly(away = 0) {
    const { spot } = this;
    const u = this.jungle.uniforms;
    u.uSpot.value.copy(spot);
    this.ufo.update(40 + this.time, { spot, ground: this.bane.earthAt(spot.x, spot.y), come: 1, beam: u.uBeam.value, head: this.game.head, away });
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
      this.cry('sjimp-klynk2', 2.6, 1);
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
    this.aboard();
  }

  // Inn i skipet, til vinduet. Jungelen er borte.
  aboard() {
    const { game } = this;
    game.trip.free = false;
    game.arms.letGo();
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
  kick(t) {
    const { rest, ape: { root, bones } } = this;
    for (const name of LIMBS) if (rest.has(name)) bones[name].quaternion.copy(rest.get(name));
    root.updateWorldMatrix(true, true);
    // Retningene er målt fra apen: x er ut til siden, y er opp og z er framover.
    const point = (name, x, y, z) => { if (rest.has(name)) aim(bones[name], toward.set(x, y, z).normalize().applyQuaternion(root.quaternion)); };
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

  // Det er svart til begge rommene og apen er klare. Da er resten av filmen uten stopp.
  boards(delta) {
    this.dark = 1;
    this.time = 0;
    this.waits = (this.waits ?? 0) + delta;
    if (!(this.bay.ready && (this.again || this.operation.file)) && this.waits < PATIENCE) return false;
    this.operation?.rig();
    this.game.cold = true;
    this.boarded = true;
    return false;
  }

  // Jorda blir borte, stjernene strekker seg ut, og så er du langt inne i galaksen.
  vindu(delta, t) {
    if (!this.boarded && !this.boards(delta)) return;
    this.room.visible = true;
    this.once('hyper', WARP - 0.6);
    this.once('knapp', NIGHT - 1.4);
    const away = 1 - Math.exp(-t * 0.2);
    this.earth.visible = t < WARP + 0.75;
    const rip = t > WARP ? (t - WARP) ** 2 * 260 : 0;
    this.earth.position.set(mix(2, -12, away), mix(-38, -20, away), mix(-62, -92, away) - rip); // den fyller vinduet helt til stjernene strekker seg
    this.earth.scale.setScalar(mix(42, 40, away));
    this.earth.rotation.set(0.5, -1.75 + t * 0.02, 0.12);
    const warp = smooth(t, WARP - 0.4, WARP + 1.6) * (1 - smooth(t, OUT - 0.8, OUT));
    this.speed = t < LEAVE ? -4 : warp > 0 ? mix(this.speed, -300, Math.min(1, delta * 1.4)) : mix(this.speed, -5, Math.min(1, delta * 2));
    // Hele skipet rister i superfarten.
    this.game.shake.update(delta, warp);
    this.room.position.set(0, 0, 0);
    this.game.shake.move(this.room, 0.014, 0.006);
    this.space.update(delta, { show: 1, warp, speed: this.speed, galaxy: t > OUT - 1 ? 1 : 0, sun: t > OUT - 1 ? 1 : 0 });
    // Lyset fra jorda, og så fra stjernene som strekker seg ut. Strømmen blir svakere mot slutten.
    const [near, late] = [this.earth.visible ? 1 - 0.75 * away : 0, smooth(t, NIGHT - 3, NIGHT - 1)];
    this.bay.update([0.05, 0.09, 0.13].map((c, i) => c + near * [0.42, 0.66, 0.9][i] + warp * [0.7, 0.9, 1.3][i] + 0.12 * (t > OUT ? [1.3, 0.8, 1.1][i] : 0)), 1 - 0.7 * late);
    // Noe står bak deg. Det synes i glasset, og kommer nærmere.
    const seen = this.again ? 0 : 0.8 * smooth(t, NIGHT - 2.4, NIGHT - 1.2);
    this.eyes.material.uniforms.uShow.value = seen;
    if (!this.again) this.once('hvisking', NIGHT - 2.4);
    this.dark = Math.max(1 - smooth(t, 0.2, 1.8), smooth(t, NIGHT - 0.5, NIGHT - 0.1));
    if (t < NIGHT) return;
    this.room.visible = false;
    if (this.again) { this.finish(); return; }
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
    this.finish();
  }

  dispose() {
    const { game } = this;
    this.over = true;
    if (this.spaced) game.keys.delete('KeyV');
    if (this.bay) this.bay.over = true;
    this.operation?.stop();
    this.hum?.stop();
    this.choices?.dispose();
    this.hint?.dispose();
    this.puddle?.dispose();
    this.lessons?.clear();
    for (const m of [...(this.mates ?? [])]) m.dispose();
    this.ape?.dispose();
    if (game.me) game.me.legs = false;
    this.titled?.dispose();
    this.falls.stop();
    if (game.sound) { game.sound.emitters = this.emitters; game.sound.atmos.place = undefined; game.sound.ground = null; }
    game.bane = this.home;
    if (this.under) this.under.steady = false;
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.scene.remove(this.world);
    this.world.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    this.jungle.uniforms.uShade.value.dispose();
    restJungle();
    restSpace();
    super.dispose();
  }
}
