// Det som skjer på øya. Vennen din sitter i et bur innerst i leiren, bak tre låste porter. Du sniker deg fra mur til mur og stjeler nøkkelkortene fra beltet på vaktene,
// mens vaktene går rundene sine og lyskasterne sveiper. Når buret går opp, går alarmen, og dere må flykte tilbake til portalen på stranden.
// Blir du oppdaget, kommer de nærmeste. Holder du deg skjult lenge nok, gir de seg og går tilbake.
// Blir du tatt, mister du et liv og begynner i begynnelsen av den delen av leiren du var kommet til. Er det siste livet brukt, får du nye og begynner på stranden,
// men portene du har åpnet og kortene du har funnet, beholder du. En kokosnøtt feller en vakt, og den kan knuse lyskasterne.
import * as THREE from 'three';
import * as look from './flater.js';
import { PipFilm } from './gjensyn.js';
import { CELL } from './bane.js';
import { CONSOLE, FENCES, FRONT, GATEWAY, GRASS, LAMPS, LINES, PALMS, ROUTES, ground } from './oya.js';
import { Cage } from './bur.js';
import { ShoreFilm } from './strandfilm.js';
import { pillar } from './strom.js';
import { Friends } from './venner.js';
import { answer } from './klapp.js';
import { feat } from './laaser.js';
import { keepsake } from './pynt.js';
import { Throwing } from './kast.js';
import { Radar, Ways, behindWall, leafBush } from './leir.js';
import { EASE, EASIEST, GUARDS, HUNT, KEYHELP, LIVES, RELIEF, SEEN } from './lett.js';
import { level, livesOf, rules } from './nivaa.js';
import { Siege } from './holdut.js';
import { LaptopTheft } from './laptoptyveri.js';
import { AimFilm, Console, HackFilm } from './peilefilm.js';
import { talk } from './venneprat.js';
import { Gates, STRAP, TALL, strap } from './porter.js';
import { beat } from './ror.js';
import { Pile } from './ruinlys.js';
import { hull } from './baat.js';
import { Shards } from './skaar.js';
import { CaughtFilm } from './tattfilm.js';
import { Eye, Lamp, SIGHT, Watch, behind, clear } from './snik.js';
import { Lightning } from './uvaer.js';
import { loadGuards, outside } from './vakter.js';

const LOOSE = [[29.5, 49], [35, 46.5], [21, 43.6], [29.4, 37], [37, 32.6], [46.4, 36], [24.2, 31.4], [29.4, 24.6], [45.8, 24], [31.7, 18.4], [41.5, 18.8]]; // kokosnøtter på bakken
// I hver mur er det bare den ene porten som har strøm, og den som har kortet, går lengst unna den. For hver mur står rundene i ROUTES,
// først når porten til venstre har strøm, og så når den til høyre har det. Den på stranden holder seg på sin side, se SIDES.
const BEARERS = [[5, 5], [1, 0], [3, 2]];
const SIDES = [[[33.5, 43.7], [44.6, 43.8], [50.6, 46], [44.6, 43.8]], [[31, 43.6], [20.4, 43.5], [14, 45.8], [20.4, 43.5]]];
// Kortet henger i beltet bak på høyre hofte. at er stedet på beltet, målt fra hofteknokkelen, turn er veien det vender, tall er hvor langt ned det henger, lean følger skjørtet utover, og big er hvor stort det er.
const BELT = { at: new THREE.Vector3(-0.07, 0.085, -0.163), turn: Math.PI + 0.4, lean: 0.21, big: 0.78 };
const TURNED = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), BELT.turn);
const STEAL = { hand: 0.34, body: 0.95, screen: 1.55 };    // så nær må hånden din være, eller hodet ditt i brillene og på skjerm
const SCREENED = 6;      // nærmere enn dette tegnes en vakt alltid
const FALLS_OFF = 1.5;                                     // sekunder etter at en vakt er slått ut, ligger kortet på bakken
const FALLS = 0.75;                      // sekunder gjerdet bruker på å velte
const [hung, swung] = [new THREE.Vector3(), new THREE.Quaternion()];
// Der du begynner igjen når du er tatt: under hvilken z det gjelder, og ruta. På flukten begynner du der du var kommet til på vei ut.
const BACK = [[19, { x: 7, y: 11 }], [29, { x: 24, y: 16 }]];
const OUT = [[20, { x: 14, y: 5 }], [30, { x: 7, y: 11 }], [99, { x: 24, y: 16 }]];
const AWAY = 3.5;                      // så mange sekunder får du løpe på flukten før noen kommer etter
const KINDER = 0.35;                   // for hver gang du er tatt, bruker de så mye lenger tid på å se deg
const ADVICE = { after: 4.5, most: 2 };  // så mange sekunder etter at alarmen går, forteller Mango hva du kan gjøre, og så mange ganger
const OUTSIDE = 2.2;                   // så langt utenfor porten, i meter
const OUTSIDER = 5;                    // vakten som går utenfor gjerdet, i ROUTES
const DARK = 0.3;                      // så langt inn i reisen er det mørkt, se DARKNESS i spill.js
const GRACE = 9;                       // så lenge ser ingen deg etter at du er tatt, så du rekker å se deg om
const AHEAD = 6;                       // så nær må du være før vennen din løper videre
const CALM = 4;                        // så nær portalen begynner filmen, i meter
const QUIET = 15;                      // sekunder mellom hver gang du hører at du blir sett
const CRASH = 16;                      // og en lyskaster som knuses
const EARS = 9;                        // så langt unna hører en vakt noe som faller
const BUSH = [30.6, 50.4];             // busken av blader på stranden
const LEAPS = 6.5;                     // så nær porten må du være før vennen din hopper gjennom den
const SHIVER = { fast: 41, much: 0.013, sobs: [5, 9], looks: 3.4 }; // hvor fort og hvor mye Pip skjelver i buret, sekunder mellom hvert klynk, og hvor ofte han kikker opp
const LANTERN = [1, 0.66, 0.3];      // lyset over buret, så du ser fra stranden hvor vennen din er
const CLAPS = 22;                      // så langt unna hører Pip at du klapper
const CLOSE = 7;                       // og så nær må du være før du får vite at du kan
const [ON, ALONE, LEFT] = [0.27, 10, 6]; // så nær ansiktet hans må brillene være, sekunder før han tar dem selv, og så langt bort kan du gå
const LIFTS = [0.3, 1.1];               // sekundene du bruker på å ta dem opp fra bakken
const [PEEKS, STEPS] = [0.8, 1.7];     // sekunder før han tør, og så lang tid tar det ut av buret
const JUMPS = 0.75;                    // sekunder i lufta inn i portalen
const DUCK = [0.2, 0.12];              // så mye må du dukke i brillene før bladene er over deg, og før de er av igjen

const clamp = THREE.MathUtils.clamp;

export class Island {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, world: game.world, time: 0, guards: [], level: 0, alarm: false, wire: 0 });
    this.far = game.camera.far;
    game.camera.far = 320;
    game.camera.updateProjectionMatrix();
    bane.eyes = () => game.aloft;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.film = !quest.visit; // først ser du Pip i buret
    this.hello = 'Free Pip!\nStay out of the light.';
    this.usual = game.me?.figure.light;
    if (game.me) { game.me.figure.light = outside; game.me.figure.samples = null; }
    this.bolts = new Lightning(this.group, game.sound);
    this.eye = new Eye(game);
    // Hvor godt du er gjemt for noen så langt unna, fra 0 til 1. Busken er bare en busk så lenge den står stille.
    this.veiled = (head, far) => {
      if (this.covered && far > 0.45) return this.still > 0.35 ? 1 : far > 6 ? 1 : 0.5;
      return far > 1.7 && head.y - ground.at(head.x, head.z) < 1.05 && GRASS.some(([x, z, r]) => Math.hypot(head.x - x, head.z - z) < r) ? 1 : 0;
    };
    this.hidden = (head) => this.veiled(head, 5) >= 1;
    this.known = { x: 0, z: 0 };
    this.lost = 0;
    this.lamps = LAMPS.map((l) => new Lamp(this.group, ground.at, l));
    for (const l of this.lamps) l.update(0, { x: 0, y: 0, z: 999 }, { bane, hidden: this.hidden }); // strålene skal peke riktig vei i filmen også
    this.shards = new Shards(this.group, { floor: ground.at, size: 1.8, lasts: 1.8 });
    game.sound.prepare('lampeknus', 'kokos', 'kast');
    this.radar = new Radar(bane.walls, SIGHT);
    quest.panel.add(this.radar.mesh);
    this.leaves();
    this.nuts();
    this.locks();
    this.jail();
    this.theft = new LaptopTheft(this);
    this.console.laptop.group.visible = false; // den har vaktene tatt, se laptoptyveri.js
    this.after = this.hello;
    if (this.film) this.hello = '';
    if (game.wrecked) this.wake();
    loadGuards().then((file) => {
      if (this.gone) return;
      const wires = FENCES.flatMap(({ z, gaps }) => [0, ...gaps.flat(), bane.wide * CELL].reduce((out, x, i, all) => (i % 2 || x === FRONT[0] ? out : [...out, [x, z, all[i + 1], z]]), []));
      const ways = new Ways(bane, bane.wide * CELL, bane.long * CELL, wires, ROUTES[0][0]);
      this.ways = ways;
      ways.shut(this.front = [FRONT[0], FENCES[0].z, FRONT[1], FENCES[0].z]); // den delen av gjerdet kan velte
      for (const l of this.gates) for (const w of l.walls) if (!l.free) ways.shut(w);
      this.company(ways);
      this.guards = this.rounds.slice(0, GUARDS).map((route) => new Watch(file, game, bane, this.group, route, { ground: ground.at, veiled: this.veiled, ways }));
      game.cold = true;
      this.aims();
      this.hangs();
    }).catch((error) => { console.error(error); for (const k of this.keyring) this.lays(k); });
  }

  // Du våkner på stranden ved siden av båten, som er slått i stykker.
  wake() {
    const { game } = this;
    const [px, pz] = [this.bane.first.x * CELL + 1, this.bane.first.y * CELL + 1];
    const { mats } = this.world;
    const broken = new Pile();
    hull(broken);
    const wreck = broken.mesh(mats.iron); // båten din, på siden og halvt begravd
    wreck.position.set(px - 4.6, ground.at(px - 4.6, pz - 1.5) + 0.35, pz - 1.5);
    wreck.rotation.set(0.1, 0.9, 0.85);
    const planks = new Pile();
    for (let i = 0; i < 9; i++) {
      const [a, b] = [px + 5.5 * Math.sin(i * 2.4), pz + 2.6 * Math.cos(i * 1.7)];
      if (Math.hypot(a - px, b - pz) < 1) continue;
      planks.box([a, ground.at(a, b) + 0.05, b], [0.2, 0.05, 1 + 0.6 * Math.sin(i * 5) ** 2], { turn: new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(0.12 * Math.sin(i * 3), i * 1.9, 0.1)), tint: [0.62, 0.5, 0.4], skew: 0.05, seed: i });
    }
    this.group.add(wreck, planks.mesh(mats.iron));
    for (const t of [-1.4, 0, 1.4]) this.bane.trunks.push({ x: px - 4.6 + Math.sin(0.9) * t, z: pz - 1.5 + Math.cos(0.9) * t, r: 0.6, top: wreck.position.y + 1.6 });
    game.wrecked = false;
    this.waking = 0;
  }

  // Først filmen, se strandfilm.js. Når den er ferdig, ligger du under bladene, og vet hva du skal.
  show() {
    const { game, quest } = this;
    const wrecked = this.waking != null;
    this.waking = null;
    quest.finale = new ShoreFilm(game, this, [...(wrecked ? ['lids'] : []), 'washed', 'camp', 'hides', 'passes', 'gate', 'robs', 'vows', 'cage', 'key'], () => {
      this.owned = true; // bladene tok du med deg
      this.shine.visible = this.bush.visible = false;
      this.hello = this.after;
      game.arrive(true);
      game.say(this.after, 5);
      this.tip = 6.5;
    });
  }

  // Kokosnøttene henger i en krans under bladene, og noen har falt ned.
  nuts() {
    const { game, bane } = this;
    const shell = look.prop('#33241a', { light: [0.6, 0.58, 0.56], shine: 0.2 });
    const nut = new THREE.SphereGeometry(0.115, 14, 10).scale(1, 1.12, 1);
    const [spots, all] = [[], []];
    const hang = (at) => {
      spots.push(at);
      all.push(nut.clone().translate(at.x, at.y, at.z));
    };
    for (const [i, [x, z, h]] of PALMS.entries()) for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + i;
      hang(new THREE.Vector3(x + Math.sin(a) * 0.36, ground.at(x, z) + h - 0.08, z + Math.cos(a) * 0.36));
    }
    for (const [x, z] of LOOSE) hang(new THREE.Vector3(x, ground.at(x, z) + 0.09, z));
    this.group.add(new THREE.Mesh(look.join(all), shell)); // alle i ett, for de tar aldri slutt
    this.group.add(look.billboards([
      ...PALMS.map(([x, z, h]) => ({ place: [x, ground.at(x, z) + h, z, 0], size: [1.9, 1.9], tint: [0.2, 0.145, 0.07, 0] })),
      ...LOOSE.map(([x, z]) => ({ place: [x, ground.at(x, z) + 0.15, z, 0], size: [0.9, 0.9], tint: [0.2, 0.145, 0.07, 0] })),
    ], look.halo()));
    this.throwing = new Throwing(game, this.group, {
      make: () => new THREE.Mesh(nut, shell), spots, floor: (x, z, eyes) => bane.floorFor(x, z, eyes), sound: 'kokos',
      onLand: (at) => { this.world.puffs.puff(at.x, at.y + 0.05, at.z, 0.6, 0.8, 0, 0.6, 0); this.noise(at); },
    });
  }

  // Busken av store blader. Den ligger på stranden, og når du har den, holder du den over deg så lenge du dukker.
  leaves() {
    this.bush = leafBush(this.world.mats.leaf);
    const [x, z] = BUSH;
    this.bush.position.set(x, ground.at(x, z), z);
    this.bush.rotation.set(0, 0.5, 0);
    this.group.add(this.bush);
    this.shine = new THREE.Group();
    this.shine.add(look.billboards([{ place: [x, ground.at(x, z) + 0.5, z, 0], size: [2.6, 2.2], tint: [0.55, 0.4, 0.14, 0] }], look.halo()));
    this.group.add(this.shine);
    Object.assign(this, { owned: false, covered: false, still: 0, lid: 0, was: null });
  }

  // Dukker du, kommer bladene ned over deg. Står du stille, ser ingen forskjell på dem og de andre buskene.
  hide(delta, head) {
    const { game, bush } = this;
    if (!this.owned) {
      if (Math.hypot(head.x - BUSH[0], head.z - BUSH[1]) > 1.15) return;
      this.owned = true;
      this.shine.visible = false;
      game.sound.once('bit');
      game.say(game.inVR ? 'Duck to hide\nunder the leaves!' : 'Hold C to hide\nunder the leaves!', 5);
    }
    const low = game.inVR ? (game.standing ?? 0) - game.camera.position.y : game.keys.has('KeyC') ? 1 : 0;
    const covered = !game.trip && low > DUCK[this.covered ? 1 : 0] && head.y - ground.at(head.x, head.z) < 1;
    const speed = this.was ? Math.hypot(head.x - this.was.x, head.z - this.was.z) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    this.still = speed < 0.22 ? this.still + delta : 0;
    if (covered) game.ducking = 0.3; // spillet skal ikke tro at du er blitt lavere
    if (covered !== this.covered) {
      this.covered = covered;
      this.still = 0;
      game.sound.from('blader', [head.x, head.y, head.z], { level: 0.9 });
      if (covered) bush.rotation.set(0, Math.atan2(-game.forward.x, -game.forward.z), 0);
    }
    this.lid += ((covered ? 1 : 0) - this.lid) * Math.min(1, delta * 14);
    bush.visible = this.lid > 0.04;
    // De kommer ovenfra, så de aldri går gjennom ansiktet ditt.
    bush.position.set(head.x, ground.at(head.x, head.z) + 1.1 * (1 - this.lid) + (speed > 0.22 && covered ? 0.05 : 0), head.z);
  }

  // Tre murer med låste porter, og et kort til hver. Porten med strøm er en annen hver gang.
  locks() {
    const { game, bane } = this;
    const lives = LINES.map(() => Math.floor(Math.random() * 2));
    this.rounds = [...ROUTES];
    this.rounds[OUTSIDER] = SIDES[lives[0]];
    this.gates = LINES.map((line, n) => new Gates(game, this.group, this.world.mats.iron, ground.at, line, { live: lives[n], n }));
    for (const g of this.gates) bane.walls.push(...g.walls);
    this.keyring = BEARERS.map((routes, i) => {
      const n = routes[lives[i]];
      const [x, z] = this.rounds[n][0];
      const item = this.quest.addItem('nokkel', new THREE.Vector3(x, ground.at(x, z) + 0.55, z), i);
      item.stowed = !(item.mesh.visible = item.halo.visible = false); // den vises når vakten som har den, er der
      return Object.assign(item, { bearer: n, big: item.mesh.scale.x, wide: item.halo, on: null });
    });
    this.console = new Console(this.group, CONSOLE, ground.at(...CONSOLE));
  }

  has(i) { return Boolean(this.keyring[i]?.taken); }

  // En vakt som er helt bak en mur, tegnes ikke. Prøven går litt utenfor kroppen og spydet, så den er der før du ser den rundt hjørnet.
  screens(head) {
    for (const g of this.guards) {
      const far = Math.hypot(g.x - head.x, g.z - head.z);
      const [x, z] = far > SCREENED ? [(g.z - head.z) / far, (head.x - g.x) / far] : [0, 0];
      const hidden = far > SCREENED && [-1.3, -0.65, 0, 0.65, 1.3].every((w) => behindWall(this.bane.walls, head, { x: g.x + x * w, y: g.y + 2.3, z: g.z + z * w }));
      g.root.visible = g.state !== 'borte' && !hidden;
    }
  }

  // --- Kortene på vaktene ---

  // Hvert kort får vakten sin. Der henger det i en rem i beltet bak.
  hangs() {
    for (const k of this.keyring) {
      if (k.taken) continue;
      k.on = this.guards[k.bearer] ?? this.guards[0];
      k.wide.visible = false;
      this.quest.group.add(k.strap = strap());
      k.mesh.scale.setScalar(BELT.big);
    }
  }

  // Vakten er slått ut, og kortet ligger på bakken ved siden av den. Der kan alle ta det.
  lays(k, at = k.home) {
    this.loose(k);
    k.on = null;
    k.stowed = false;
    k.mesh.rotation.set(-1.42, Math.random() * 6, 0.06, 'YXZ'); // flatt på sanden
    k.lies = true;
    k.mesh.scale.setScalar(k.big);
    const [x, z] = [at.x, at.z];
    const y = ground.at(x, z) + 0.05;
    this.quest.move(k, x, y, z);
    k.halo.position.y = y + 0.1 - k.halo.geometry.attributes.place.getY(0);
  }

  // Kortet er tatt eller mistet, og remmen er ikke der lenger.
  loose(k) {
    k.strap?.removeFromParent();
    k.strap?.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    k.strap = null;
  }

  // Kortene følger vaktene, og du kan ta dem når du står bak ryggen på dem. I en film er det ingen som tar dem.
  belts(delta, head, film = false) {
    const { game } = this;
    const hands = Object.entries(game.hands());
    const { caught, after, slow, stands } = KEYHELP[level()];
    const wanted = this.keyring[this.gates.findIndex((q) => !q.open)];
    if (!film && wanted?.on && !this.alarm) this.sought = (this.sought ?? 0) + delta;
    for (const k of this.keyring) {
      const { on: g } = k;
      if (!g || k.taken) continue;
      Object.assign(g, { slow, stands });
      // Går det ikke, mister vakten det selv. Den går videre, og kortet ligger igjen.
      if (!film && k === wanted && g.state === 'vakt' && g.going && ((this.missed ?? 0) >= caught || this.sought > after)) {
        this.lays(k, { x: g.x, z: g.z });
        Object.assign(g, { slow: 1, stands: 1 });
        game.sound.from('metall', k.home.toArray(), { level: 0.7, rate: 2.2, reach: 9 });
        game.say('He dropped the card!\nGet it!', 4);
        continue;
      }
      if (g.state === 'borte' || (g.state === 'nede' && g.time > FALLS_OFF)) { this.lays(k, { x: g.x, z: g.z }); game.sound.from('metall', k.home.toArray(), { level: 0.5, rate: 2.2, reach: 4 }); continue; }
      const { mesh, home, strap: held } = k;
      const { Hofte: hip } = g.figure.bones;
      // Løkka sitter på beltet og følger hofta. Kortet henger rett ned fra den, ligger mot skjørtet og svinger litt når han går.
      hip.updateWorldMatrix(true, false);
      hip.localToWorld(home.copy(BELT.at));
      k.swing = (k.swing ?? 0) + delta * (g.going ? 7 : 1.6);
      const sway = (g.going ? 0.13 : 0.02) * Math.sin(k.swing);
      const out = BELT.lean + (g.going ? 0.05 + 0.05 * Math.sin(k.swing * 2) : 0);
      held.position.copy(home);
      held.quaternion.copy(hip.getWorldQuaternion(swung)).multiply(TURNED);
      mesh.rotation.set(-out, held.rotation.setFromQuaternion(held.quaternion, 'YXZ').y, sway, 'YXZ');
      mesh.position.copy(home).addScaledVector(hung.set(0, -1, 0).applyEuler(mesh.rotation), STRAP + (mesh.scale.x * TALL) / 2).add(hung.set(0, 0, 0.008).applyEuler(mesh.rotation));
      home.copy(mesh.position);
      const away = Math.hypot(home.x - head.x, home.z - head.z);
      mesh.visible = g.root.visible && away < 24;
      held.visible = mesh.visible && away < 9;
      if (film || g.state === 'nede' || g.mad || !behind(g, head)) continue;
      const far = Math.hypot(home.x - head.x, home.z - head.z);
      const [side, hand] = hands.sort((a, b) => a[1].position.distanceTo(home) - b[1].position.distanceTo(home))[0] ?? [];
      if (!(far < (game.inVR ? STEAL.body : STEAL.screen)) && !(hand && hand.position.distanceTo(home) < STEAL.hand)) {
        if (far < 4.5 && !this.creeps && !this.alarm) { this.creeps = true; game.say('Sneak up behind him.\nTake the card!', 3.5); }
        continue;
      }
      this.loose(k);
      k.on = null;
      Object.assign(g, { slow: 1, stands: 1 });
      this.quest.fetch(k, side ?? null);
      game.sound.once('bit');
      game.shudder(0.6, 120, side);
      g.robbed = 0;
      this.holds = side;
      this.take(k.id, true);
    }
  }

  // I brillene drar du kortet gjennom leseren selv. Uten går det av seg selv når du står der. Den andre porten i muren er uten strøm.
  doors(delta, head) {
    const { game, bane, ways } = this;
    this.barred = Math.max(0, (this.barred ?? 0) - delta);
    for (const [i, g] of this.gates.entries()) {
      const { live } = g;
      if (live.open || !live.near(head)) live.hides();
      else if (this.has(i)) this.swipes(delta, live);
      else if (!this.barred && !this.alarm) { this.barred = 25; game.say('Locked.\nA guard has the card.', 3); }
      const dead = !this.barred && !this.alarm && g.dead(head);
      if (dead) {
        this.barred = 12;
        game.sound.from('knapp', dead.slot.toArray(), { level: 0.8, rate: 0.6, reach: 4 });
        game.say('No power here.\nTry the other gate!', 3.5);
      }
      for (const w of g.update(delta, this.fleeing && !this.unlocked)) { bane.walls.splice(bane.walls.indexOf(w), 1); ways?.unshut(w); }
    }
  }

  swipes(delta, gate) {
    const { game } = this;
    const from = ([side, h]) => h.position.distanceTo(gate.slot) - (side === this.holds ? 0.25 : 0); // det bytter ikke hånd uten grunn
    const [near] = game.inVR ? Object.entries(game.hands()).sort((a, b) => from(a) - from(b)) : [];
    if (!near) { gate.unlock(); return; }
    this.holds = near[0];
    if (!this.swiped) { this.swiped = true; game.say('Swipe the card!', 3); }
    if (gate.swipe(delta, near[1])) gate.unlock(true, true);
  }

  // --- Vennen din ---

  jail() {
    const { x, z } = this.bane.cage;
    this.cage = new Cage(this.game, this.group, this.world.mats.iron, { ...this.bane.cage, y: ground.at(x, z) - 0.03 });
    this.signal = pillar(new THREE.Color(...LANTERN));
    this.signal.position.set(x, ground.at(x, z) - 0.9, z); // stripa begynner en meter over der den står
    this.signal.frustumCulled = false;
    this.group.add(this.signal);
  }

  // Den venter i buret til du slipper den ut. Så følger den etter deg, klatrer i palmene og holder seg unna vaktene.
  company(ways) {
    const { quest, bane } = this;
    const { x, z } = bane.cage;
    this.friends = quest.friends = new Friends(quest, { 2: [x, z] }, {
      home: { x, z, r: 2.6 }, ids: [2], ways, light: outside, perches: PALMS.map(([px, pz, h]) => ({ x: px, z: pz, r: 0.3, top: h - 0.6 })),
    });
    this.friends.caged = true;
    this.friends.scares = () => this.guards.filter((g) => g.up);
  }

  meet(delta) {
    const { game, cage, friends } = this;
    const [mate] = friends?.mates ?? [];
    const { head } = game;
    this.signal.material.uniforms.uMuch.value = 1 + this.quest.help.much;
    if (cage.update(delta, mate, this.alarm && !this.quest.help.on)) {
      friends.caged = false;
      this.signal.visible = false;
      this.steps(mate);
    }
    if (this.stepping) return;
    if (this.fitting) { this.give(delta, mate); return; }
    if (friends?.caged && mate) { this.call(mate); this.shivers(mate); }
    if (!mate || friends.caged || this.leapt) return;
    // Den løper foran deg gjennom portene og ned til portalen, og venter på deg underveis.
    const gate = this.portal;
    friends.stay = this.unlocked ? { x: gate.x, z: gate.z + 1.4 } : this.ahead(mate, head);
    friends.place.home.r = 1;
    if (!this.unlocked) return;
    const there = Math.hypot(mate.x - gate.x, mate.z - gate.z);
    if (there > 2.6 || Math.hypot(head.x - gate.x, head.z - gate.z) > LEAPS) return;
    this.leapt = true;
    mate.leave();
    this.leaps(mate, gate);
  }

  // Han titter ut mens døra svinger opp, og går ut på egne bein. Stengene er ikke i veien for ham, for veien er rett ut.
  steps(mate) {
    const { game, cage } = this;
    const { chimp } = mate;
    const from = { x: chimp.x, z: chimp.z };
    let time = 0;
    this.stepping = true;
    mate.leave();
    mate.cry('sjimp-glad', 1.4);
    mate.led = (delta) => {
      time += delta;
      const go = THREE.MathUtils.smoothstep(time, PEEKS, PEEKS + STEPS);
      const { x, z } = cage.front;
      Object.assign(chimp, { x: THREE.MathUtils.lerp(from.x, x, go), z: THREE.MathUtils.lerp(from.z, z, go) });
      chimp.ground += (ground.at(chimp.x, chimp.z) - chimp.ground) * Math.min(1, delta * 12);
      mate.turn(delta, x + Math.sin(cage.heading), z + Math.cos(cage.heading), 5);
      chimp.update(delta, game.head, { moving: go > 0.02 && go < 0.98, look: game.head, roll: 0.12 * Math.sin(time * 5) * (1 - go), mood: 'happy' });
      if (go < 1) return;
      mate.led = null;
      this.stepping = false;
      this.fit(mate);
    };
  }

  // Inn i portalen, i ett hopp, så du ser hvor han ble av.
  leaps(mate, gate) {
    const { game, friends } = this;
    const { chimp } = mate;
    const from = { x: chimp.x, y: chimp.ground, z: chimp.z };
    let time = 0;
    mate.cry('sjimp-glad', 1.4);
    mate.led = (delta) => {
      const t = Math.min(1, (time += delta) / JUMPS);
      Object.assign(chimp, { x: THREE.MathUtils.lerp(from.x, gate.x, t), z: THREE.MathUtils.lerp(from.z, gate.z, t), ground: THREE.MathUtils.lerp(from.y, gate.y + 0.5, t) + 0.55 * Math.sin(Math.PI * t) });
      mate.turn(delta, gate.x, gate.z, 14);
      chimp.update(delta, game.head, { hands: { L: mate.at(0.25, 1, 0.25), R: mate.at(-0.25, 1, 0.25) }, mood: 'laugh' });
      chimp.root.scale.setScalar(mate.size * (1 - 0.8 * THREE.MathUtils.smoothstep(t, 0.65, 1)));
      if (t < 1) return;
      mate.led = null;
      chimp.root.visible = false;
      friends.mates.length = 0;
      this.left = mate;
      game.sound.from('gjennom', [gate.x, 1.2, gate.z], { level: 0.9, rate: 1.3, reach: 5 });
      game.spark?.(new THREE.Vector3(gate.x, gate.y + 1.1, gate.z), 30);
    };
  }

  // Han sitter sammenkrøpet i buret, holder rundt seg selv og skjelver. Av og til klynker han, og kikker opp på deg når du er nær.
  shivers(mate) {
    if (mate.led || mate.act?.name === 'clap') return;
    const { game, friends } = this;
    const { chimp } = mate;
    let time = 0;
    let sob = 1.5;
    mate.led = (delta) => {
      if (!friends.caged || mate.act?.name === 'clap') { mate.led = null; return; }
      time += delta;
      const { head } = game;
      const far = Math.hypot(head.x - mate.x, head.z - mate.z);
      if ((sob -= delta) < 0) {
        sob = THREE.MathUtils.lerp(...SHIVER.sobs, Math.random());
        if (far < 16 && !game.note.visible) mate.cry('sjimp-klynk2', 0.9);
      }
      const seen = chimp.root.visible = friends.seen(mate);
      if (!seen) return;
      const up = far < 9 && time % SHIVER.looks < 1.3; // han kikker opp, og ned igjen
      const shake = SHIVER.much * Math.sin(time * SHIVER.fast) * (0.6 + 0.4 * Math.sin(time * 1.3));
      if (far < 12) mate.turn(delta, head.x, head.z, 2.5);
      this.bow = (this.bow ?? 0.4) + ((up ? -0.1 : 0.42) - (this.bow ?? 0.4)) * Math.min(1, delta * 5);
      const hug = (s) => mate.at(-s * 0.13 + shake, 0.5 + 0.4 * shake * s, 0.2); // hendene ligger i kryss over brystet
      chimp.update(delta, head, { nod: new THREE.Vector3(this.bow + shake, 1.6 * shake, 0.06), roll: 2.4 * shake, mood: up ? 'scared' : 'sad', hands: { L: hug(1), R: hug(-1) } });
      this.blind(mate);
    };
  }

  // Klapper du to ganger, svarer han med ett lite klapp. Det tar litt tid før han tør.
  call(mate) {
    const { game, quest: { claps } } = this;
    this.blind(mate);
    const far = Math.hypot(mate.x - game.head.x, mate.z - game.head.z);
    if (claps.twice && far < CLAPS && !this.alarm) {
      answer(mate, { wait: 1.3 });
      Object.assign(mate.act, { far: 9, loud: 1.4 });
      this.knows ??= false;
    } else if (!claps.ever && !this.hinted && far < CLOSE && !this.alarm && !game.note.visible) {
      this.hinted = true;
      game.say(game.inVR ? 'Clap twice.' : 'Clap twice. (K)', 3);
    }
    if (this.knows === false && mate.act?.name === 'clap' && mate.act.done) { this.knows = true; talk(game, mate, 'Is it really you?', 'undring'); }
  }

  // Brillene hans er det du som har.
  blind(mate) {
    if (this.seeing || !mate) return;
    if (mate.also) mate.also.visible = false;
  }

  // Han er ute og ser ingenting. Du holder brillene, og setter dem på ham. Er vaktene alt på vei, tar han dem selv i farten.
  fit(mate) {
    const { game, friends } = this;
    if (this.alarm || !mate.also) { this.see(mate); mate.begin('hop'); this.flee(); return; }
    const { x, z } = this.cage.front;
    friends.post = () => ({ x, z, act: 'grope' });
    const mesh = keepsake('glasses', 0.9);
    this.group.add(mesh);
    const { keeps } = this.quest;
    const mine = keeps?.has('glasses');
    this.fitting = { mesh, time: 0, hugged: 0, lay: mine ? null : new THREE.Vector3(x + 0.5, this.bane.groundAt(x + 0.5, z) + 0.06, z + 0.3) }; // fant du dem aldri, ligger de på bakken utenfor buret
    talk(game, mate, 'I had a plan, you know!', 'jubel');
    if (mine) game.say('Give Pip\nhis glasses!', 4);
    else game.say('His glasses are here,\non the ground!', 4);
  }

  give(delta, mate) {
    const { game, friends, fitting: f } = this;
    const { head } = game;
    f.time += delta;
    const face = mate.chimp.figure.bones.Hode.getWorldPosition(new THREE.Vector3());
    face.y += 0.13 * mate.size;
    const [side, hand] = Object.entries(game.inVR ? game.hands() : {}).sort((a, b) => a[1].position.distanceTo(face) - b[1].position.distanceTo(face))[0] ?? [];
    const far = Math.hypot(mate.x - head.x, mate.z - head.z);
    const turn = Math.atan2(head.x - face.x, head.z - face.z);
    if (hand) f.mesh.position.copy(hand.position).addScaledVector(hand.direction, 0.09);
    const go = hand ? 1 : THREE.MathUtils.smoothstep(f.near ?? 0, 0.5, 1.2); // på skjermen går de dit selv
    if (!hand) f.mesh.position.set(0.1, -0.2, -0.6).applyMatrix4(game.camera.matrixWorld).lerp(face, go);
    f.mesh.scale.setScalar(mate.size * (0.45 + 0.55 * go));
    if (f.lay && f.time < LIFTS[1]) f.mesh.position.lerpVectors(f.lay, f.mesh.position.clone(), THREE.MathUtils.smoothstep(f.time, ...LIFTS)); // du tar dem opp
    f.mesh.rotation.y = turn;
    f.near = far < 2.2 && !(f.lay && f.time < LIFTS[1]) ? (f.near ?? 0) + delta : 0;
    const there = hand ? hand.position.distanceTo(face) < ON + 0.09 : f.near > 1.2;
    if (!there && f.time < ALONE && far < LEFT && !this.alarm) return;
    this.see(mate);
    f.mesh.removeFromParent();
    friends.post = null;
    friends.stay = { ...this.cage.front };
    friends.place.home.r = 1;
    this.fitting = null;
    if (this.alarm) { this.flee(); return; }
    if (there) game.shudder(0.45, 90, side);
    game.sound.from('knapp', face.toArray(), { level: 0.6, rate: 1.5, reach: 3 });
    // Han ser at det er deg, dere klemmer, og så sier han det han vet. Så går alarmen, se gjensyn.js.
    const { x, z, heading } = this.bane.cage;
    const { front } = this.cage;
    const clear = { x: front.x + 1.2 * Math.sin(heading), z: front.z + 1.2 * Math.cos(heading) }; // et par skritt unna gitteret
    this.quest.game.outfit?.pops?.clear();
    this.quest.finale = new PipFilm(game, { spot: clear, avoid: { x, z, r: 1.5 }, from: { x: head.x, z: head.z }, mates: friends.mates, laptop: this.theft.got }, () => { game.arrive(true); this.flee(); });
  }

  see(mate) { this.seeing = true; if (mate.also) mate.also.visible = true; }

  // Så mange meter er det å løpe fra buret til portalen, med omveier. Klokka kortes etter det.
  get run() { return 80; }

  // Midten av portalen, på bakken.
  get portal() {
    const [x, z] = [(GATEWAY.x + 0.5) * CELL, (GATEWAY.y + 0.5) * CELL];
    return this.spot ??= new THREE.Vector3(x, ground.at(x, z), z);
  }

  // Det neste stedet på veien ut: rett bak hver port, og så pulten ved portalen.
  ahead(mate, head) {
    this.stops ??= [...LINES.map((l) => l.z).reverse(), null];
    const { way } = this.theft;
    if (way) return way; // først inn etter laptopen
    const [z] = this.stops;
    if (z === null) return { x: CONSOLE[0] - 0.7, z: CONSOLE[1] + 0.2 };
    if (this.turn?.z !== z + 1.6) {
      const [a, b] = [...LINES.find((l) => l.z === z).gaps].sort((p, q) => Math.abs((p[0] + p[1]) / 2 - mate.x) - Math.abs((q[0] + q[1]) / 2 - mate.x))[0];
      this.turn = { x: (a + b) / 2, z: z + 1.6 };
    }
    const there = Math.hypot(mate.x - this.turn.x, mate.z - this.turn.z) < 2.5 && Math.hypot(mate.x - head.x, mate.z - head.z) < AHEAD;
    if (there || head.z > z + 1) this.stops.shift();
    return this.turn;
  }

  // Buret er åpent, og nå vet alle det. Alle portene slår opp, og sirenen går til dere er ute.
  flee() {
    this.fleeing = true;
    for (const g of this.gates) g.unlock(false);
    const words = this.theft.got ? 'RUN to the beach!' : 'Grab the laptop!\nThen RUN!';
    this.raise(words);
    if (!this.alarm) this.game.say(words, 3.5); // alle vaktene ligger nede
  }

  // Dere er framme. Først en kort film der Pip begynner og alarmen går. Så hacker han mens du holder vaktene unna, se holdut.js.
  defend() {
    this.theft.put();
    this.console.laptop.group.visible = true;
    this.calm(true);
    for (const g of this.guards) g.root.visible = false;
    this.eye.update(1, 0, false);
    this.siege = new Siege(this, LINES[0], () => { this.siege.dispose(); this.siege = null; this.arrive(); });
    this.quest.game.outfit?.pops?.clear();
    this.quest.finale = new HackFilm(this.game, this, this.siege, () => { this.siege.faces(); this.game.arrive(true); this.aims(); });
    this.aims();
  }

  // Vaktene river ned gjerdet foran høyden. Etterpå er det åpen strand fra leiren og bort til dere.
  breaks() {
    const { game, bane, front } = this;
    if (!front || this.broken) return;
    this.broken = 0.001;
    const z = FENCES[0].z;
    for (let x = FRONT[0] / CELL; x < FRONT[1] / CELL; x++) bane.shut.delete(`h ${x} ${z / CELL}`);
    this.ways.unshut(front);
    const x = (FRONT[0] + FRONT[1]) / 2;
    for (const [name, level, rate] of [['piggtraad', 2.4, 0.7], ['stalbrak', 1.5, 0.8], ['kroppsfall', 2, 0.6]]) game.sound.from(name, [x, 1, z], { level, rate, reach: 22 });
    game.shudder?.(1, 420);
    game.sound.punch?.(0.7);
  }

  // Det går over ende og spretter litt når det treffer sanden.
  topples(delta) {
    if (!this.broken || this.broken > 1.6) return;
    const was = this.broken;
    this.broken += delta;
    const t = this.broken / FALLS;
    this.world.falls(t < 1 ? t ** 2.4 : 1 - 0.05 * Math.abs(Math.sin((t - 1) * 9)) * Math.exp(-(t - 1) * 5));
    if (was < FALLS && this.broken >= FALLS) for (let x = FRONT[0] + 1; x < FRONT[1]; x += 2) this.world.puffs.puff(x, ground.at(x, FENCES[0].z + 2) + 0.15, FENCES[0].z + 1.8, 1, 1.6, 0, 0.5, 0.7);
  }

  // Han er inne. Vennen din vet hvor de andre er, og stiller inn portalen.
  arrive() {
    const { game } = this;
    for (const g of this.guards) g.root.visible = g.state !== 'borte';
    this.quest.game.outfit?.pops?.clear();
    this.quest.finale = new AimFilm(game, this, this.portal, () => {
      this.unlocked = true;
      for (const g of this.guards) if (g.up) g.reset(Math.floor(Math.random() * g.route.length));
      game.arrive(true);
      game.say('Into the portal!', 4);
    });
  }

  // stolen er sant når du tok den fra beltet på en vakt.
  take(i, stolen = false) {
    this.missed = this.sought = 0;
    this.game.mate.queue = this.game.mate.queue.filter((m) => !/guard has|Sneak up/.test(m.text)); // rådet kommer ikke etter at du har klart det
    this.game.sound.from('ping', this.keyring[i].home.toArray(), { level: 0.5, rate: 1.8, reach: 3 });
    this.game.say(stolen ? (i ? 'You stole it!' : 'You stole the card!\nFind the lit gate.') : i ? 'Another card!' : 'A key card!\nFind the lit gate.', 3.5);
  }

  get found() { return Boolean(this.cage.freed); }

  // Det neste kortet, så porten det passer til, og til slutt buret.
  get wanted() {
    const { cage } = this;
    this.door ??= new THREE.Vector3(cage.front.x, ground.at(cage.front.x, cage.front.z) + 0.8, cage.front.z);
    const i = this.gates.findIndex((g) => !g.open);
    if (i < 0) return cage.freed ? [] : [this.door];
    return this.has(i) ? this.gates[i].goals : [this.keyring[i].home];
  }

  // Hvor mye som er gjort, der flukten er den siste fjerdedelen.
  get done() {
    if (this.cage.freed) return this.unlocked ? 1 : 0.8;
    return this.gates.reduce((sum, g, i) => sum + (this.has(i) ? 1 : 0) + (g.open ? 1 : 0), 0) / 8;
  }

  // Noe bråker. Vaktene i nærheten går dit og ser etter.
  noise(at, far = EARS) { if (!this.alarm) for (const g of this.guards) if (g.up && Math.hypot(g.x - at.x, g.z - at.z) < far) g.hear(at); }

  // Nøttesprøyta du har mens Pip hacker.
  get arms() { return this.siege?.gat ? this.siege : null; }

  get burden() { return this.siege?.gat.burden ?? 1; }

  // Har du sverdet med, virker det på vaktene her også.
  armed(delta, hands, camera) {
    if (this.siege && !this.quest.finale) this.siege.gat.carry(delta, hands, camera);
    if (this.game.sword?.owned && beat(this.game, this.game.sword, this.siege?.targets ?? this.guards)) this.aims();
  }

  // Skjermen er mørk, eller noe annet tar over bildet.
  sheathe() {
    this.eye.mesh.visible = false;
    this.siege?.gat.sheathe();
    this.bush.visible = this.quest.finale?.leaves ?? !this.owned;
    if (this.back && this.game.trip?.moved) this.restart();
  }

  aims() {
    const { game } = this;
    this.throwing.targets = this.siege?.targets ?? [...this.guards.filter((g) => g.up), ...this.lamps.filter((l) => !l.broken).map((l) => l.target(game.forward, (lamp, speed) => this.smash(lamp, speed)))];
  }

  // En lyskaster er knust. Det er mørkt der resten av banen, men de som er i nærheten, går bort for å se hva som skjedde.
  smash(lamp, speed) {
    const { game, group } = this;
    const { top } = lamp;
    this.shards.burst(top, speed, [0.6, 0.6]);
    game.sound.from('lampeknus', top.toArray(), { level: 2.2, rate: 0.8, reach: 10 });
    game.sound.from('metall', top.toArray(), { level: 0.8, rate: 0.7, reach: 8 });
    game.shudder(0.5, 120);
    this.noise({ x: top.x, z: top.z + 1.2 }, CRASH);
    this.dark = true;
    const left = this.lamps.filter((l) => !l.broken).length;
    game.say(left ? 'Lights out!' : 'All the towers\nare dark!', 2.5);
  }

  // Traff du en av dem som kom mot Pip?
  felled() { if (this.throwing.targets.some((g) => g.up === false)) this.aims(); }

  // Det porten sier når den er stengt.
  get shut() { return this.found ? '' : 'Free Pip first!'; }

  get lines() {
    if (this.unlocked) return ['The portal', 'is open'];
    if (this.siege) return this.siege.lines;
    if (this.theft.wanted) return ['Get Pip’s', 'laptop'];
    if (this.fleeing) return this.alarm && this.lost < 1 ? ['They saw', 'you! RUN'] : ['Get to', 'the beach'];
    if (this.alarm) return this.lost > 1 ? ['Searching', 'HIDE!'] : ['They saw', 'you! RUN'];
    if (this.fitting) return ['Give Pip', 'his glasses'];
    const left = this.gates.filter((g) => !g.open).length;
    return left ? ['Gates', `${this.gates.length - left} of ${this.gates.length}`] : ['Free', 'Pip'];
  }

  get mood() { return { tension: this.alarm || this.siege ? 1 : this.fleeing && !this.unlocked ? 0.85 : 0.35 + 0.6 * this.level, hunted: this.alarm && this.lost < 3 }; }

  update(delta) {
    const { game, throwing } = this;
    const { head } = game;
    if (this.film) { this.film = false; this.show(); return; }
    this.time += delta;
    this.bolts.update(delta, { every: 14, strong: 0.26, at: head, ahead: 0 });
    if (this.quest.late && !this.alarm) this.raise(); // tiden er ute, og alle leter etter deg
    if (!this.siege && this.tip > 0 && (this.tip -= delta) <= 0) game.say(game.inVR ? 'Duck to hide\nunder the leaves!' : 'Hold C to hide\nunder the leaves!', 5);
    this.doors(delta, head);
    this.belts(delta, head);
    this.console.group.visible = Math.hypot(head.x - CONSOLE[0], head.z - CONSOLE[1]) < 24;
    if (this.fleeing && !this.unlocked && !this.back && Math.hypot(head.x - this.portal.x, head.z - this.portal.z) < CALM && this.friends?.mates.length && !this.siege) this.defend();
    // Kortene langt unna er bak murene uansett, så de tegnes ikke.
    for (const i of this.quest.items) if (!i.taken && !i.flying && !i.on && !i.stowed) i.mesh.visible = i.halo.visible = Math.hypot(i.home.x - head.x, i.home.z - head.z) < 17;
    this.world.fires.listen(game.sound, head);
    if (this.siege) { this.siege.update(delta); throwing.update(delta); this.felled(); return; }
    this.watch(delta, head);
    this.meet(delta);
    this.theft.update(delta);
    throwing.update(delta);
  }

  watch(delta, head) {
    const { game, throwing } = this;
    this.hide(delta, head);
    const blind = Boolean(game.skills?.active('usynlig'));
    const nowhere = { x: 0, y: 0, z: 999 };
    this.grace = Math.max(0, (this.grace ?? 0) - delta);
    const you = blind || this.grace ? nowhere : head;
    const late = this.quest.late && !blind;
    if (this.alarm) {
      if (late) this.lost = 0;
      // De ser hvilken vei du løper, så de følger med et øyeblikk etter at du er borte.
      if (this.lost < 0.8 && !this.hidden(head)) { this.known.x = head.x; this.known.z = head.z; }
    }
    const { known, lost, alarm } = this;
    let much = 0;
    let saw = null;
    for (const l of this.lamps) much = Math.max(much, l.update(delta, you, { bane: this.bane, hidden: this.hidden, alarm, known }));
    if (this.fleeing && !this.emptied) { this.emptied = true; this.guards[OUTSIDER]?.leaves(); this.aims(); } // stranden er tom når dere kommer ned igjen
    // Bare de to nærmeste løper etter. Resten blir på rundene sine og passer på.
    // På flukten er det bare de bak deg som løper, så ingen sperrer porten du er på vei mot. Du får et forsprang også.
    if (this.fleeing) this.ran = (this.ran ?? 0) + delta;
    const away = this.fleeing && this.ran < AWAY;
    // En låst port holder dem ute også.
    const near = alarm && !away ? this.guards.filter((g) => g.up && (!this.fleeing || g.z < known.z + 1) && this.ways.linked(g, known)).sort((a, b) => Math.hypot(a.x - known.x, a.z - known.z) - Math.hypot(b.x - known.x, b.z - known.z)).slice(0, 2) : [];
    for (const g of this.guards) {
      if (g.state === 'borte' && !g.off && g.rested > RELIEF && !alarm) this.relieve(g, head);
      if (g.update(delta, you, { alarm, chase: near.includes(g), known, lost }) === 'tatt') {
        if (game.skills?.use?.('sjokk')) { g.hit({ x: g.x - head.x, z: g.z - head.z }); game.say('Your Shock Skin\ngot him!', 3.5); g.zapped = 1; game.spark(g.position, 50); game.shudder(1, 260); game.sound.from('stromstot', g.position.toArray(), { level: 1.2, reach: 6 }); continue; }
        this.taken('A guard got you!');
        return;
      }
      if (g.zapped > 0) { g.zapped = Math.max(0, g.zapped - 0.7 * delta); g.figure.uniforms.uAura.value.set(0.12, 0.42, 1).multiplyScalar(g.zapped * (0.75 + 0.25 * Math.sin(g.zapped * 60))); } // huden din ga ham støt
      if (g.strength > much) { much = g.strength; saw = g; }
    }
    this.screens(head);
    this.radar.update(delta, head, game.forward, this.guards, { alarm });
    this.shards.update(delta);
    if (this.dark) { this.dark = false; this.aims(); }
    if (throwing.targets.some((g) => g.up === false)) {
      this.aims();
      const left = this.guards.filter((g) => g.up).length;
      if (!left) { this.calm(); game.say('All guards are down!', 4); feat('vakter'); }
    }

    // Piggtråden rasler når du kommer borti den.
    this.wire = Math.max(0, this.wire - delta);
    if (!this.wire && head.y - ground.at(head.x, head.z) < 1.6) for (const f of FENCES) {
      if (Math.abs(head.z - f.z) > 0.42 || f.gaps.some(([a, b]) => head.x > a && head.x < b) || (this.broken && head.x > FRONT[0] && head.x < FRONT[1])) continue;
      this.wire = 2.6;
      game.sound.from('piggtraad', [head.x, ground.at(head.x, f.z) + 0.7, f.z], { level: 1.8, reach: 3 });
      game.shudder(0.6, 160);
      this.noise({ x: head.x, z: f.z }, 12);
      if (!this.stung) { this.stung = true; game.say('They heard that!', 3.5); }
    }

    if (!this.alarm) {
      const before = this.level;
      this.level = clamp(this.level + (much ? much * SEEN * rules().seen * 0.75 / (1 + KINDER * Math.min(4, this.caught ?? 0)) : -0.45) * delta, 0, 1);
      // Halvveis oppdaget: den som ser deg, går bort for å sjekke.
      if (saw && before < 0.45 && this.level >= 0.45) saw.hear(head);
      if (before < 0.12 && this.level >= 0.12) { game.shudder(0.35, 80); if (this.time - (this.heard ?? -99) > QUIET) { this.heard = this.time; game.sound.once('spenn'); } if (!this.spotted) { this.spotted = true; game.say('Get behind a wall!', 4); } }
      if (this.level >= 1) this.raise();
    } else {
      this.lost = much ? 0 : this.lost + delta;
      this.level = clamp(1 - (this.lost - 1) / HUNT, 0, 1);
      if (this.lost > HUNT + 1) this.escaped();
      this.advise(delta);
    }
    this.eye.update(delta, this.level, this.alarm);
    if (!this.aim && this.time > 10.5 && !this.alarm && !this.found) { this.aim = true; if (!this.has(0)) game.say('A guard has the key card.\nSneak up behind him!', 4.5); }
    if (!this.told && this.time > 18 && !this.alarm && !this.found) { this.told = true; game.say(game.inVR ? 'Throw coconuts at\nguards and lights!' : 'Click to throw coconuts\nat guards and lights', 5); }
  }

  // Oppdaget. Sirenen går, og de nærmeste kommer.
  raise(words = 'RUN!') {
    const { game } = this;
    this.alarm = true;
    this.ringing = 0;
    this.level = 1;
    this.lost = 0;
    this.known.x = game.head.x;
    this.known.z = game.head.z;
    if (!this.guards.some((g) => g.up)) { this.calm(); return; }
    this.siren ??= game.sound.hold('sirene', [32, 6, 30], { reach: 30 });
    this.siren.set({ level: 0.5 });
    game.sound.from('horn', [32, 6, 30], { level: 1.6, reach: 20 });
    game.shudder(1, 400);
    game.say(words, 3.5);
  }

  // De første gangene alarmen går, sier Mango hva du kan gjøre med det.
  advise(delta) {
    if (this.fleeing || this.advised >= ADVICE.most) return;
    this.ringing = (this.ringing ?? 0) + delta;
    if (this.ringing < ADVICE.after) return;
    this.advised = (this.advised ?? 0) + 1;
    this.ringing = -Infinity; // én gang per alarm
    this.game.say('Climb a tree! Find coconuts\nand throw them!', 4);
  }

  // Ingen har sett deg på en stund, og de gir seg.
  escaped() {
    this.calm();
    for (const g of this.guards) if (g.mad) g.relax();
    this.game.say(this.fleeing ? 'You lost them!\nKeep going!' : 'You lost them!', 3);
  }

  // En ny vakt tar over runden, og kommer fra det hjørnet som er lengst unna deg. Ser du det, venter den.
  relieve(g, head) {
    const far = ([x, z]) => Math.hypot(x - head.x, z - head.z);
    const from = g.route.reduce((best, p, i) => (far(p) > far(g.route[best]) ? i : best), 0);
    const [x, z] = g.route[from];
    if (far([x, z]) < 9 || (far([x, z]) < 26 && clear(this.bane, { x, y: ground.at(x, z) + 1.2, z }, head))) return;
    g.reset(from);
    this.aims();
  }

  // Der du begynner igjen: ved den siste porten du åpnet, eller i den delen av leiren du var kommet til.
  get begin() {
    const { head } = this.game;
    const last = this.gates.filter((g) => g.open).at(-1);
    if (last && !this.fleeing) {
      const at = last.goals.reduce((a, b) => (b.distanceTo(head) < a.distanceTo(head) ? b : a));
      return { x: at.x / CELL - 0.5, y: (at.z + OUTSIDE) / CELL - 0.5 };
    }
    return (this.fleeing ? OUT : BACK).find(([z]) => head.z < z)?.[1] ?? this.bane.start();
  }

  calm(still = !this.fleeing || this.unlocked || Boolean(this.gone)) {
    this.alarm = false;
    this.level = 0;
    if (!still) { this.siren?.set({ level: 0.3 }); return; } // på flukten går den til dere er ute
    this.siren?.stop();
    this.siren = null;
  }

  // Tatt. Det blir mørkt et øyeblikk, og så er du et stykke tilbake, med ett liv mindre.
  taken(why) {
    const { game } = this;
    this.caught = (this.caught ?? 0) + 1;
    this.missed = (this.missed ?? 0) + 1; // siden forrige nøkkel
    this.throwing.drop();
    game.shudder(1, 500);
    game.flat('sjokk', 0.9);
    this.siren?.set({ level: 0.15 });
    const goal = { turn: 0, ...(this.last ? this.bane.start() : this.begin), again: true, dark: true };
    const hide = [...this.guards.flatMap((g) => [g.root, g.fan.mesh]), ...(this.friends?.mates ?? []).map((m) => m.chimp.root)];
    // Porten ligger mot nord, så du kastes sørover.
    this.quest.finale = new CaughtFilm(game, { there: { x: (goal.x + 0.5) * CELL, z: (goal.y + 0.5) * CELL }, out: 0, short: this.caught > 1, hide }, () => {
      this.back = why;
      game.startTrip('tatt', goal);
      game.trip.time = DARK;
    });
  }

  restart() {
    const why = this.back;
    this.back = null;
    this.calm();
    if (why && this.pay(why)) return;
    this.wire = 1;
    this.was = null;
    this.grace = GRACE;
    for (const g of this.guards) if (g.up) g.reset(Math.floor(Math.random() * g.route.length)); // aldri helt likt som sist
    for (const l of this.lamps) l.reset();
    this.aims();
    if (this.friends && !this.friends.caged) this.friends.gather(this.game.head);
  }

  // Var det siste livet?
  get last() { return !this.quest.single && !this.fleeing && this.quest.lives <= 1; }

  // Det koster et liv å bli tatt. Svarer ja når banen er satt i gang igjen av det.
  pay(why) {
    const { game, quest } = this;
    if (quest.lives > 1 || quest.single) { quest.lose(false, why); return true; }
    const { key } = this.bane;
    quest.lives = livesOf(LIVES);
    quest.eased.set(key, Math.max(EASIEST, (quest.eased.get(key) ?? 1) * EASE));
    quest.extend();
    quest.refresh();
    game.say(`${why}\n${quest.lives} new lives.`, 5);
    return false;
  }

  // Banen begynner på nytt, for eksempel etter et fall.
  reset() {
    this.throwing.drop();
    this.restart();
    if (this.unlocked) this.game.unlock();
  }

  leave() {
    const { game } = this;
    this.gone = true;
    this.calm();
    this.bolts.dispose();
    this.eye.dispose();
    this.cage.dispose();
    this.theft.dispose();
    this.siege?.dispose();
    this.left?.dispose();
    this.throwing.dispose();
    this.radar.dispose();
    for (const l of this.lamps) l.dispose();
    for (const g of this.guards) g.dispose();
    if (this.usual && game.me) { game.me.figure.light = this.usual; game.me.figure.samples = null; }
    game.camera.far = this.far;
    game.camera.updateProjectionMatrix();
  }
}
