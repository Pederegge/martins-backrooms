// Pip hacker datamaskinen ved portalen, og du holder vaktene unna. De kommer gjennom de to portene og opp av sjøen på hver side, og vil opp på høyden og ha ham vekk fra tastene.
// Pip har bygget en nøttesprøyte som ligger ved pulten, se maskingevaer.js. Kokosnøtter virker også.
// Når de fram til ham, står hackingen stille et øyeblikk, men det han har klart, mister han aldri. Det koster ikke liv.
// Når han er inne, tar filmen i peilefilm.js over.
import * as THREE from 'three';
import * as look from './flater.js';
import { note } from './funn.js';
import { Gatling, acorn, whole } from './maskingevaer.js';
import { rules } from './nivaa.js';
import { keepsake } from './pynt.js';
import { talk } from './venneprat.js';
import { Pile, grit } from './ruinlys.js';
import { LINES } from './oya.js';
import { gap } from './smaatt.js';
import { streaks } from './striper.js';
import { GUARD, Guard, loadGuards } from './vakter.js';

const LONG = 54;           // sekunder han trenger når ingen forstyrrer
// Flokkene: når den kommer, i sekunder han har jobbet, hvor fra (se places), hvor mange den er, og hvor mange flere på LEGEND.
// Peder 31.12.2026: to og to var for lett. Nå kommer de i store flokker og tett etter hverandre, men de har lang vei, og et bluss viser hver ny retning. Halvveis river de ned gjerdet og kommer på bred front.
const [WEST, EAST, SEA, SEA2, FRONT] = [0, 1, 2, 3, 4];
const WAVES = [[0.3, WEST, 4, 1], [7, SEA, 3, 1], [12, EAST, 4, 1], [18, SEA2, 3, 1], [25, FRONT, 6, 2], [32.5, WEST, 3, 1], [35, SEA, 3, 1], [40, FRONT, 5, 2], [42.5, EAST, 3, 1]];
const APART = 0.5;         // sekunder mellom hver av dem i en flokk
const INSIDE = LINES[1];   // muren inne i leiren. De løper ut gjennom portene der, så gjennom gjerdet og bort til høyden
const SEAS = [{ from: [1.5, 45.5], to: [12.6, 47.2] }, { from: [62.8, 42.6], to: [47.3, 44.8] }]; // der de kommer ut av havet og går i land, til venstre og høyre for høyden. Til høyre må de helt forbi buskene, for ellers står de fast der
const DEEP = 1.1;          // så langt under bunnen begynner de, så hodet er under vann, i meter
const [CREW, MORE] = [8, 2]; // så mange av dem kan være der på en gang, og så mange til på LEGEND
const FINE = 2;            // så mange av dem, de nærmeste, tegnes fint. Resten har færre trekanter, og langt ute har de ingen skygge
const ROOMY = 0.95;        // så langt holder de seg fra hverandre, i meter
const PLAIN = 11;          // meter
const SPREAD = [24.5, 28.5, 31, 34.5, 37.5, 40.5]; // hvor i gjerdet de kommer over når det ligger nede
const LIES = 3.4;          // sekunder en som er slått ut, blir liggende. Så er han klar til å komme igjen
const FLARE = { up: 9, rise: 0.9, last: 5.5, big: 5, core: 0.7 }; // det røde nødblusset over stedet de kommer fra: hvor høyt det går, sekunder opp, sekunder i alt, og hvor store gløden og kjernen er
const GLOW = { light: [0.075, 0.018, 0.008], from: 5, full: 16 }; // rødt lys i kanten av vaktene, så du ser dem mot den mørke stranden. Det kommer med avstanden, i meter, for tett på ser du dem godt nok
const HURRY = 1.25;        // de løper litt fortere enn vaktene ellers, for veien er lang
const GUN = { x: 0.7, z: -2.1, near: 1.05, hand: 0.42 }; // hvor nøttesprøyta ligger, målt fra pulten, og så nær må du være for å ta den
const STANDS = [[0.2, 1.1], [0.2, 1.4], [0.9, 1.2], [1.4, -0.5]]; // hvor du står når kampen begynner, målt fra nøttesprøyta: så langt bak, og så langt til høyre. Den første plassen som er ledig. Her er portalen bak deg, og du ser begge portene og sjøen
const PEAS = { many: 40, speed: 26, far: 34, hits: 3, wide: 0.72, stops: 0.22 }; // nøttene i lufta, farten, hvor langt de går, hvor mange en vakt tåler på medium, og så lenge stopper hver av dem den
const CHIPS = { many: 70, each: 6, last: 18, lasts: 0.8 }; // bitene når en nøtt knekker: på det meste, per treff, når vakten går i bakken, og sekunder de varer
const [BACK, PAST] = [3, 1.3]; // så langt bak porten begynner de, og så langt på denne siden er de gjennom, i meter
const YOURS = 3.4;         // står du så nær en vakt, går den på deg i stedet
const AGAIN = 7;           // sekunder uten et skudd før du får høre hvordan den virker en gang til
const CUT = 3.2;           // så lenge er han satt ut når de når ham
const RESTS = 6;           // og så lenge etterpå får han være i fred
const NUTS = [[1.9, -1.9], [2.6, -2.6], [-0.5, -2], [-0.9, -1.3], [1.5, -3]]; // kokosnøtter rundt pulten
const NEARS = 3;           // så nær deg eller Pip går den rett på. Lenger unna er den for langt nede i bakken til å se dere
const PATIENCE = 7;        // så lenge ventes det på at han kommer fram til pulten
const SAYS = [[0.02, 'I got my laptop back!', 'jubel'], [0.33, 'Their password... 1234?', 'undring'], [0.53, 'It WAS 1234!', 'jubel'], [0.9, 'In! I am a genius.', 'kom']];
const CALLS = ['They are back!', 'The other gate!', 'From the sea!', 'The sea! Other side!', 'The fence!\nThey broke it!'];
const AGAINST = 'More of them!'; // når gjerdet alt ligger nede // det Pip roper når en ny flokk kommer, etter hvor den kommer fra

const BACKSTAGE = 24;      // alt i leiren nord for denne streken er bak en mur
const behind = new THREE.Box3();
const spot = new THREE.Matrix4();
const [turned, size, AHEAD] = [new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(0, 0, 1)];

export class Siege {
  // island er kapittelet, line er strekningen med porten de kommer gjennom, og done kalles når han er inne.
  constructor(island, line, done) {
    const { game, bane, console: desk, friends, throwing } = island;
    Object.assign(this, { island, game, bane, desk, friends, done, work: 0, cut: 0, waited: 0, sent: 0, said: 0, hurt: 0, crew: [] });
    [this.pip] = friends.mates;
    const { more, tough } = rules();
    this.hits = Math.round(PEAS.hits * tough);
    this.comes = WAVES.flatMap(([when, from, many, extra]) => Array.from({ length: many + (more ? extra : 0) }, (_, i) => ({ when: when + APART * i, from, first: !i }))).sort((p, q) => p.when - q.when);
    const [a, b] = [...line.gaps].sort((p, q) => Math.abs((q[0] + q[1]) / 2 - desk.at.x) - Math.abs((p[0] + p[1]) / 2 - desk.at.x))[0]; // den lengst borte, så du har tid og plass
    this.gate = { x: (a + b) / 2, z: line.z + PAST };
    const [c, d] = line.gaps.find((g) => g[0] !== a);
    // Den samme siden av leiren inne ved muren, og så porten i gjerdet på veien.
    const through = (x) => {
      const [p, q] = [...INSIDE.gaps].sort((m, n) => Math.abs((m[0] + m[1]) / 2 - x) - Math.abs((n[0] + n[1]) / 2 - x))[0];
      const at = (p + q) / 2;
      return { from: [at, INSIDE.z - BACK], to: [at, INSIDE.z + PAST], by: { x, z: line.z + PAST }, wide: 0.6 };
    };
    this.places = [through(this.gate.x), through((c + d) / 2), ...SEAS.map((s) => ({ ...s, wet: true })), { ...through(this.gate.x), broad: true }];
    // Det som er bak murene, ser du ikke herfra. Da tegnes det ikke heller.
    this.away = island.group.children.filter((o) => o.visible && behind.setFromObject(o).max.z < BACKSTAGE && !behind.isEmpty());
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    const at = (x, z) => new THREE.Vector3(x, bane.groundAt(x, z), z);
    this.nuts = NUTS.map(([dx, dz]) => at(desk.at.x + dx, desk.at.z + dz)).filter((p) => bane.clearAt(p.x, p.z, 0.2)).map((p) => p.setY(p.y + 0.09));
    for (const p of this.nuts) { const m = throwing.make(); m.position.copy(p); this.group.add(m); }
    throwing.spots.push(...this.nuts);
    this.radio = keepsake('radio', 0.7);
    this.radio.position.set(desk.at.x - 0.1, desk.at.y + 0.69, desk.at.z + 0.42);
    this.radio.rotation.y = -Math.PI / 2;
    this.radio.scale.setScalar(0.7);
    this.group.add(this.radio);
    this.arm();
    note('minne-radio');
    friends.stay = null;
    friends.post = () => ({ x: desk.at.x - 0.55, z: desk.at.z, act: 'unpick', more: { at: desk.at.clone().setY(desk.at.y + 0.8), faces: desk.at, keys: [desk.grip(0), desk.grip(1)] }, speed: 3.4 });
    game.sound.prepare?.('holo', 'horn', 'knapp', 'kroppsfall', 'plaskstor', 'nottreff', 'nottreff-2', 'nottreff-3');
    loadGuards().then((file) => {
      if (this.gone) return;
      for (let i = 0; i < CREW + (more ? MORE : 0); i++) {
        const x = this.gate.x + ((i % 3) - 1) * 0.9;
        const z = line.z - BACK;
        const g = new Guard(file, game, bane, this.group, { x, y: bane.groundAt(x, z), z }, { round: 0 });
        Object.assign(g, { hungry: true, state: 'borte' });
        g.sign.removeFromParent(); // at de er ute etter dere, vet du
        g.root.visible = false;
        this.crew.push(g);
      }
      game.cold = true;
    }).catch(console.error);
  }

  // Nøttesprøyta ligger på en kasse ved pulten til du tar den. Nøttene den skyter, er alle i ett.
  arm() {
    const { game, desk, group, bane, island: { world } } = this;
    const [x, z] = [desk.at.x + GUN.x, desk.at.z + GUN.z];
    const y = bane.groundAt(x, z);
    const pile = new Pile();
    whole(pile);
    this.look = grit(world.mats.boards.uniforms.uMap.value, { pale: 0.95, bright: 2.6, side: THREE.FrontSide }); // samme trevirke som ellers på øya, men lysere
    this.lying = pile.mesh(this.look);
    this.lying.position.set(x, y + 0.5, z);
    this.lying.rotation.set(0.12, Math.PI / 2 - 0.5, 0);
    const box = new Pile();
    box.box([x, y + 0.2, z], [0.42, 0.42, 0.75], { tint: [0.8, 0.6, 0.42], skew: 0.05, seed: 3 });
    this.halo = look.billboards([{ place: [x, y + 0.6, z, 0], size: [2.2, 1.9], tint: [0.8, 0.48, 0.1, 0] }], look.halo());
    group.add(this.lying, box.mesh(world.mats.boards), this.halo);
    this.peas = [];
    const { nut, trail, chip } = acorn();
    const many = (shape, count, more) => {
      const m = new THREE.InstancedMesh(shape, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, ...more }), count);
      Object.assign(m, { frustumCulled: false, count: 0, visible: false });
      group.add(m);
      return m;
    };
    this.flock = [many(nut, PEAS.many), many(trail, PEAS.many, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })];
    this.flock[1].renderOrder = 6;
    this.chips = many(chip, CHIPS.many, { side: THREE.DoubleSide });
    this.bits = [];
    // Den går aldri tom her. Det er varmen som sier når du må vente.
    this.gat = new Gatling({
      game, group, me: { gatling: 1 }, law: { carry: { gatling: { most: 1 } } }, match: { spend: () => true }, puffs: world.puffs,
      wall: () => false, quiet: () => this.quiet, fire: (from, way) => { if (this.peas.length < PEAS.many) this.peas.push({ at: from.clone(), way: way.clone(), gone: 0 }); this.shot = true; },
    }, this.look);
  }

  // Et rødt nødbluss går opp der de kommer, så du vet hvor du skal se før de er framme.
  fires(x, z) {
    const { game } = this;
    if (!this.flare) {
      const at = [0, 0, 0];
      this.flare = streaks([{ at, size: [FLARE.big, FLARE.big], tint: [0.9, 0.1, 0.04], round: true }, { at, size: [FLARE.core, FLARE.core], tint: [3, 1.6, 1.2], round: true }, { at, size: [0.3, 0.02], tint: [0.9, 0.14, 0.07] }]);
      this.group.add(this.flare);
    }
    Object.assign(this.flare, { visible: true, from: { x, y: Math.max(0, this.bane.groundAt(x, z)) + 2, z }, time: 0, smoke: 0 });
    game.sound.from('horn', [x, 2, z], { level: 1.2, reach: 22 });
    game.sound.from('bazooka', [x, 3, z], { level: 0.7, rate: 1.7, reach: 22 });
  }

  // Det går fort opp, henger og daler sakte, og dør ut.
  burns(delta) {
    const { flare } = this;
    if (!flare?.visible) return;
    const t = (flare.time += delta);
    if (t > FLARE.last) { flare.visible = false; return; }
    const up = 1 - (1 - Math.min(1, t / FLARE.rise)) ** 2;
    const { x, y, z } = flare.from;
    const at = [x + 0.25 * Math.sin(t * 1.3), y + FLARE.up * up - 0.5 * Math.max(0, t - FLARE.rise), z];
    const much = Math.min(1, t * 4) * THREE.MathUtils.smoothstep(FLARE.last - t, 0, 1.2) * (1 + 0.06 * Math.sin(t * 17));
    flare.position.set(...at);
    flare.material.uniforms.uDim.value = much;
    if ((flare.smoke -= delta) < 0 && t < 2) { flare.smoke = 0.09; this.island.world.puffs.puff(...at, 0.5, 1.4, 0, -0.3, 0); }
  }

  // Tar du den, sitter den i høyre hånd til Pip er ferdig.
  grabs(delta) {
    const { game, lying, gat } = this;
    if (gat.owned) {
      if (!this.shot && (this.puzzled += delta) > AGAIN) this.teach();
      return;
    }
    const at = lying.position;
    const near = Math.hypot(at.x - game.head.x, at.z - game.head.z) < GUN.near || Object.values(game.hands()).some((h) => h.position.distanceTo(at) < GUN.hand);
    if (!near || this.island.throwing.held.R) return;
    this.take();
    this.teach();
  }

  take() {
    const { game, lying, gat } = this;
    lying.visible = this.halo.visible = false;
    gat.put(true);
    this.island.throwing.busy = 'R';
    game.shudder(0.8, 160, 'R');
  }

  // Hvordan den virker. Du hører det igjen til du har skutt.
  teach() {
    this.puzzled = 0;
    this.game.say(this.game.inVR ? 'Turn the crank\nwith your left hand!' : 'Hold click to shoot!', 4);
  }

  // Nøttene i lufta. En vakt som blir truffet, stopper et øyeblikk, og etter noen treff går den i bakken.
  fly(delta) {
    const { game, peas, flock, bane } = this;
    for (const p of [...peas]) {
      const from = p.at.clone();
      p.at.addScaledVector(p.way, PEAS.speed * delta);
      p.gone += PEAS.speed * delta;
      const line = p.at.clone().sub(from);
      const hit = this.crew.find((g) => {
        if (!g.up) return false;
        const k = THREE.MathUtils.clamp(g.position.clone().sub(from).dot(line) / Math.max(1e-6, line.lengthSq()), 0, 1);
        const at = from.clone().addScaledVector(line, k);
        return Math.hypot(at.x - g.x, at.z - g.z) < PEAS.wide && Math.abs(at.y - g.position.y) < 1.25;
      });
      if (hit) this.struck(hit, p);
      const low = p.at.y < bane.groundAt(p.at.x, p.at.z) + 0.03;
      if (low && !hit) { this.island.world.puffs.puff(p.at.x, p.at.y + 0.05, p.at.z, 0.3, 0.6, 0, 0.9, 0); if (Math.random() < 0.4) game.sound.from('stot', p.at.toArray(), { level: 0.25, rate: 1.7 + 0.4 * Math.random(), reach: 4 }); }
      if (hit || low || p.gone > PEAS.far) peas.splice(peas.indexOf(p), 1);
    }
    for (const [i, p] of peas.entries()) {
      turned.setFromUnitVectors(AHEAD, p.way);
      const big = 1 + Math.min(1, p.gone / 9); // litt større der ute, så du ser dem hele veien
      spot.compose(p.at, turned, size.setScalar(big));
      flock[0].setMatrixAt(i, spot);
      flock[1].setMatrixAt(i, spot.compose(p.at, turned, size.set(big, big, Math.min(1.5, p.gone))));
    }
    for (const m of flock) { m.count = peas.length; m.visible = peas.length > 0; m.instanceMatrix.needsUpdate = true; }
    this.scatter(delta);
  }

  // Bitene faller og blir borte.
  scatter(delta) {
    const { chips } = this;
    this.bits = this.bits.filter((b) => (b.left -= delta) > 0);
    for (const [i, b] of this.bits.entries()) {
      b.go.y -= 9 * delta;
      b.at.addScaledVector(b.go, delta);
      turned.setFromAxisAngle(b.axis, b.left * 14);
      chips.setMatrixAt(i, spot.compose(b.at, turned, size.setScalar(Math.min(1, b.left * 4) * b.big)));
    }
    Object.assign(chips, { count: this.bits.length, visible: this.bits.length > 0 });
    chips.instanceMatrix.needsUpdate = true;
  }

  struck(g, p) {
    const { game } = this;
    g.dents = (g.dents ?? 0) + 1;
    g.stops = PEAS.stops;
    const last = g.dents >= this.hits;
    for (let i = 0; i < (last ? CHIPS.last : CHIPS.each) && this.bits.length < CHIPS.many; i++) { // nøtta går i biter
      const any = () => Math.random() - 0.5;
      const go = new THREE.Vector3(any() * 4, 1 + 2.5 * Math.random(), any() * 4).addScaledVector(p.way, -1.5);
      this.bits.push({ at: p.at.clone(), go, axis: new THREE.Vector3(any(), any(), any()).normalize(), left: CHIPS.lasts * (0.6 + 0.4 * Math.random()), big: 0.7 + Math.random() });
    }
    this.island.world.puffs.puff(p.at.x, p.at.y, p.at.z, last ? 0.5 : 0.22, 0.5, 0, 0.6, 0);
    game.sound.from('nottreff', p.at.toArray(), { level: last ? 1.5 : 1, rate: (last ? 0.8 : 0.95) + 0.12 * Math.random(), reach: 9 });
    game.struck?.(this.hits - g.dents, this.hits);
    if (last) g.hit({ x: p.way.x * 9, z: p.way.z * 9 });
  }

  // Siktet er bare der når det er noe å skyte på. Peker du på Pip eller laptopen, er det borte.
  get quiet() {
    const { desk: { at }, pip, game: { head } } = this;
    const { root } = this.gat;
    const way = AHEAD.set(0, 0, -1).applyQuaternion(root.quaternion);
    const off = [at, pip].some((p) => { const [x, z] = [p.x - head.x, p.z - head.z]; const far = Math.hypot(x, z); return far < 6 && (x * way.x + z * way.z) / Math.max(0.01, far * Math.hypot(way.x, way.z)) > 0.88; });
    AHEAD.set(0, 0, 1);
    return off || !this.crew.some((g) => g.up);
  }

  // De går ikke inn i hverandre når mange er framme samtidig.
  parts(delta) {
    const up = this.crew.filter((g) => g.up && !g.enters);
    for (const [i, a] of up.entries()) for (const b of up.slice(i + 1)) {
      const [x, z] = [b.x - a.x, b.z - a.z];
      const far = Math.hypot(x, z) || 0.01;
      if (far > ROOMY) continue;
      const push = Math.min(0.5 * (ROOMY - far), 1.2 * delta) / far;
      for (const [g, s] of [[a, -1], [b, 1]]) { const at = [g.x + s * x * push, g.z + s * z * push]; if (this.bane.clearAt(...at, 0.3)) [g.x, g.z] = at; }
    }
  }

  // De nærmeste tegnes fint, og resten grovt.
  dresses() {
    const { game: { head } } = this;
    const order = this.crew.filter((g) => g.state !== 'borte').sort((a, b) => gap(a, head) - gap(b, head));
    for (const [i, g] of order.entries()) { g.coarse = i >= FINE; if (gap(g, head) > PLAIN) g.shadow.mesh.visible = false; }
    for (const o of this.away) o.visible = false;
  }

  // De du kan treffe nå.
  get targets() { return this.crew.filter((g) => g.up); }

  get lines() { return this.working ? ['Pip hacks', `${Math.floor((100 * this.work) / LONG)}%`] : ['Protect', 'Pip']; }

  update(delta) {
    const { game, desk, pip } = this;
    if (this.over) return;
    this.waited += delta;
    this.working ||= pip.act?.name === 'unpick' || this.waited > PATIENCE;
    this.cut = Math.max(0, this.cut - delta);
    this.hurt = Math.max(0, this.hurt - delta);
    this.rest = Math.max(0, (this.rest ?? 0) - delta);
    if (this.working && !this.cut) {
      this.work += delta;
      this.tick = (this.tick ?? 0) - delta;
      if (this.tick < 0) { this.tick = 0.1 + 0.12 * Math.random(); game.sound.from('knapp', desk.at.toArray(), { level: 0.35, rate: 1.2 + 0.3 * Math.random(), reach: 4 }); }
      const next = SAYS[this.said];
      if (next && this.work / LONG > next[0]) { this.said++; talk(game, pip, next[1], next[2]); }
      if (!this.told && this.work > 1.2) { this.told = true; if (!this.gat.owned) game.say('Take the nut gun!\nProtect Pip!', 4); }
      if (this.work > (this.comes[this.sent]?.when ?? Infinity)) this.send();
    }
    desk.show(this.working ? { title: this.cut ? 'STOPPED' : 'HACKING', done: Math.min(1, this.work / LONG), cut: this.cut > 0 } : {});
    this.grabs(delta);
    this.burns(delta);
    this.fly(delta);
    for (const g of this.crew) {
      this.move(delta, g);
      g.figure.uniforms?.uAura?.value.set(...GLOW.light).multiplyScalar(THREE.MathUtils.smoothstep(gap(g, game.head), GLOW.from, GLOW.full));
    }
    this.dresses();
    this.parts(delta);
    this.island.topples(delta);
    if (this.work < LONG) return;
    this.over = true;
    this.done();
  }

  // Setter deg ved kassen, med nøttesprøyta i hånden og ansiktet mot porten de første kommer ut av. Kalles i mørket etter filmen, for ellers kan du stå bak portalen eller med ryggen til dem.
  faces() {
    const { places: [{ to, by }], lying: { position: gun }, bane, game: { body, head, forward, camera, inVR } } = this;
    const [x, z] = [(to[0] + by.x) / 2 - gun.x, (to[1] + by.z) / 2 - gun.z]; // midt i veien de løper
    const far = Math.hypot(x, z);
    for (const [back, right] of STANDS) {
      const at = { x: gun.x - (x / far) * back - (z / far) * right, z: gun.z - (z / far) * back + (x / far) * right };
      if (!bane.clearAt(at.x, at.z, 0.3)) continue;
      body.position.x += at.x - head.x;
      body.position.z += at.z - head.z;
      break;
    }
    const turn = Math.atan2(-x, -z) - Math.atan2(-forward.x, -forward.z);
    if (inVR) this.game.turnBody(turn); else camera.rotation.y += turn;
    const { held } = this.island.throwing; // hadde du en kokosnøtt i den hånden, er den borte nå
    held.R?.removeFromParent();
    held.R = null;
    this.take();
    this.puzzled = AGAIN - 1; // like etter at det er lyst
  }

  // En til er på vei. Er alle opptatt, venter den. Et bluss og et horn viser hvor flokken kommer fra.
  send() {
    const { game } = this;
    const g = this.crew.find((o) => o.state === 'borte');
    if (!g) return;
    const { from, first } = this.comes[this.sent];
    const place = this.places[from];
    const { from: [x, z], to: [a, b], wide = 0, wet, broad } = place;
    const by = broad ? { x: SPREAD[this.sent % SPREAD.length], z: place.by.z } : place.by ?? null;
    const aside = wide * ((this.sent % 3) - 1);
    this.sent++;
    g.home = { x: x + aside, y: this.bane.groundAt(x + aside, z), z };
    g.reset();
    Object.assign(g, { state: 'jager', heading: Math.atan2(a - x, b - z), dents: 0, stops: 0, step: null, enters: { x: a + aside, z: b }, deep: wet ? DEEP : 0, wades: wet, by });
    if (first) {
      this.fires(x, z);
      if (this.sent > 1) talk(game, this.pip, broad && this.island.broken ? AGAINST : CALLS[from], 'redd');
      if (broad) this.island.breaks();
    }
    if (wet) { game.sound.from('plaskstor', [x, 0.3, z], { level: 1.6, rate: 0.8, reach: 14 }); this.island.world.puffs.puff(x, 0.1, z, 1.4, 1.2, 0, 1.4, 0); }
    g.figure.play('Jakt', { speed: 0.8 });
    this.island.aims();
  }

  // Den første flokken er alt på vei når filmen slutter, der filmen slapp dem, se peilefilm.js. Før var stranden tom når du fikk se den selv (Peder 31.12.2026).
  get runners() { return this.comes.filter((c) => !c.from && c.when < WAVES[1][0]).length; }

  // Et sted på veien deres, så mange meter før de er framme ved nøttesprøyta.
  trek(far) {
    const { places: [{ from, to, by }], lying: { position: gun } } = this;
    const way = [gun, by, { x: to[0], z: to[1] }, { x: from[0], z: from[1] }];
    for (let i = 1; i < way.length; i++) {
      const long = gap(way[i - 1], way[i]);
      if (far <= long || i === way.length - 1) { const k = Math.min(1, far / long); return { x: way[i - 1].x + (way[i].x - way[i - 1].x) * k, z: way[i - 1].z + (way[i].z - way[i - 1].z) * k, leg: i }; }
      far -= long;
    }
    return null;
  }

  // Slipper dem løs, så mange meter unna hver av dem er.
  meets(fars) {
    for (const far of fars) {
      const g = this.crew.find((o) => o.state === 'borte');
      if (!g) return;
      this.send();
      const { x, z, leg } = this.trek(far);
      Object.assign(g, { x, z, y: this.bane.groundAt(x, z), enters: leg > 2 ? g.enters : null, by: leg > 1 ? g.by : null });
      g.place(0);
    }
  }

  move(delta, g) {
    const { game, pip } = this;
    if (g.state === 'borte') return;
    if (g.state === 'nede' && g.time > LIES) g.time = Math.max(g.time, GUARD.gone - GUARD.sinks);
    if (g.state === 'hjem') g.state = 'jager'; // de gir seg ikke
    const quick = delta * rules().fierce * HURRY;
    if (g.up && g.stops > 0) { g.stops -= delta; g.place(delta); return; } // den fikk en nøtt i brystet
    if (g.up && g.enters) { // gjennom porten eller opp av vannet først
      g.time += delta;
      if (g.wades) { // ute i vannet er det ingenting å støte borti, og ingen vei å finne
        const far = gap(g, g.enters);
        const step = Math.min(1, (GUARD.run * quick) / Math.max(far, 0.01));
        Object.assign(g, { x: g.x + (g.enters.x - g.x) * step, z: g.z + (g.enters.z - g.z) * step });
      } else g.go(quick, g.enters, GUARD.run);
      if (gap(g, g.enters) < 0.3) g.enters = null;
      g.deep = Math.max(0, g.deep - delta * 1.5);
      g.place(delta);
      g.root.position.y -= g.deep;
      return;
    }
    // Den går rundt husene, trærne og kassene. Kommer den fra leiren, skal den først gjennom porten i gjerdet.
    if (g.by && gap(g, g.by) < 1.2) g.by = g.step = null;
    const to = g.by ?? pip;
    if (g.up && g.state === 'jager' && gap(g, pip) > NEARS && gap(g, game.head) > NEARS) {
      const { ways } = this.island;
      g.time += delta;
      g.asks = (g.asks ?? 0) - delta;
      if (g.asks < 0 || !g.step || gap(g, g.step) < 0.2) { g.asks = 0.3; g.field = ways.to(to.x, to.z, g.field); g.step = ways.next(g, to, g.field); }
      g.go(quick, g.step, GUARD.run);
      g.place(delta);
      return;
    }
    const you = gap(g, game.head) < YOURS && !this.hurt;
    const goal = you ? game.head : { x: pip.x, y: pip.chimp.ground + 1.2, z: pip.z };
    if (g.update(quick, goal) !== 'tatt') return;
    // De skubber bare. Vakta står og brøler etterpå, så du rekker å ta den.
    g.state = 'brøl';
    g.time = -1;
    if (you) {
      this.hurt = 3;
      game.shudder?.(1, 300);
      game.flat('sjokk', 0.6);
      return;
    }
    if (this.rest > 0) return;
    this.cut = CUT;
    this.rest = CUT + RESTS;
    game.sound.from('kroppsfall', [pip.x, 0.5, pip.z], { level: 1.1, reach: 6 });
    talk(game, pip, 'Get them away!', 'redd');
  }

  dispose() {
    if (this.gone) return;
    this.gone = true;
    const { friends, island: { throwing } } = this;
    for (const g of this.crew) g.dispose();
    for (const o of this.away) o.visible = true;
    this.gat.put(false);
    this.gat.dispose();
    throwing.busy = null;
    for (const m of [...this.flock, this.chips]) { m.dispose(); m.geometry.dispose(); m.material.dispose(); }
    this.look.dispose();
    this.flare?.geometry.dispose();
    this.flare?.material.dispose();
    for (const p of this.nuts) throwing.spots.splice(throwing.spots.indexOf(p), 1);
    friends.post = null;
    this.group.removeFromParent(); // kokosnøttene deler form med de andre på øya
  }
}
