// Stubben i den store jungelen, der vennene dine holder til. Du kan leke her så lenge du vil. Klatrer du opp på den, kommer UFO-en.
// Strålen er på vei mot deg, men noen dytter deg ut av den. Den tar vennene dine, og så deg, og så begynner historien.
// Har du sett det før, er vennene borte, og da vil den bare ha deg.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { FRIENDS, Mate } from './apeliv.js';
import { gang, wasHome } from './lagret.js';
import { Stone } from './steinen.js';
import { heldSkip } from './film.js';
import { HandPrints } from './gjormehender.js';
import { sign } from './hemmelig.js';
import { SEEN } from './intro.js';
import { trunkShape } from './jungel.js';
import { answer } from './klapp.js';
import { Cuddle } from './kos.js';
import { GLOWING, loadSpace, shader } from './kosmos.js';
import { load } from './lyd.js';
import { gap, outlined } from './medspillere.js';
import { Pile } from './ruinlys.js';
import { Shout } from './rop.js';
import { HIGH, Ufo } from './ufo.js';
import { outside } from './vakter.js';
import { ground } from './villmark.js';

export const STUMP = { x: 72, z: 78.4, r: 0.62, tall: 3.2 };
const POST = { x: 70.6, z: 79.7, turn: 0.87 }; // skiltet står ved siden av, så det ikke er i veien når du klatrer
const SHINE = 4.2;                             // så stor er lysflekken på bakken, i meter
const HIDE = 9;                                // så langt unna stubben løper vennene dine
const TELLS = 14;                              // sekunder i jungelen før du får vite om stubben den første gangen
const SHOWS = { near: 3.2, after: 5, again: 22, most: 3 }; // Kiki klapper for deg når du har vært så nær i så mange sekunder
const REST = { x: 73.9, z: 76.6 };             // steinen for dem som ikke kom hjem
const HOME = { x: 74.6, z: 81.6, r: 3.6 };     // der vennene leker
const [COMES, OVER, BEAM] = [1.6, 7, 7.2];     // sekunder etter at du er oppe: skipet kommer, det er framme, og strålen slås på
const [HOLDS, LIFT] = [2.2, 4.4];              // sekunder strålen står på deg før du løftes, og så til det er mørkt
const [BEHIND, NEARS] = [9, 3.4];              // strålen begynner så langt bak deg, og kommer mot deg så fort, i meter og meter i sekundet
const [PUSH, PUSHED] = [5.2, 0.55];            // farten når du dyttes, og sekundene det varer
const [SNATCH, HELD] = [7, 1.2];               // farten til strålen når den går etter vennene, og sekundene den bruker på hver av dem
const LAST = 10;                               // sekunder etter dyttet er alle tatt uansett
const [SLOW, QUICK, TIRES] = [1.5, 5.5, 7];    // så fort jakter den på deg, og sekundene før den er raskest
const RISEN = 8;                               // så høyt kommer du, i meter
const [SEEN_AT, LINED] = [60, 2.2];             // lenger unna tegnes vennene ikke, og så nær har de strek rundt seg

const smooth = THREE.MathUtils.smoothstep;

export class Stump {
  // first er sant når du kommer rett fra starten av spillet.
  constructor(chapter, first = false) {
    const { game, bane, group } = chapter;
    Object.assign(this, { chapter, game, bane, first, time: 0, taken: null, held: 0, leaving: 0, mates: [], phase: 'comes', spot: new THREE.Vector2(STUMP.x, STUMP.z) });
    this.low = ground.at(STUMP.x, STUMP.z);
    this.top = this.low + STUMP.tall;
    bane.plant({ x: STUMP.x, z: STUMP.z, r: STUMP.r, top: this.top, stand: true });
    this.build(group);
    // Etterpå bor de som kom hjem, her, og steinen ligger her for de andre.
    const { lost } = gang();
    if (first || !localStorage.getItem(SEEN)) this.company(group, FRIENDS);
    else if (wasHome()) {
      this.company(group, FRIENDS.filter((f) => !lost.includes(f.id)));
      if (lost.length) this.stone = new Stone(game, group, { ...REST, y: ground.at(REST.x, REST.z) }, lost.map((id) => FRIENDS[id]), game.quest.claps);
      this.rescued = FRIENDS[game.journey?.target.rescued];
      this.whole = !lost.length;
    }
  }

  // Vennene dine, slik de var før romvesenene kom.
  company(group, who) {
    if (!who.length) return;
    this.friends = true;
    const { game, chapter } = this;
    const place = { home: { ...HOME }, pals: [], perches: [], ground: (x, z, m) => chapter.tag.ground(x, z, m), free: (x, z, m) => Math.hypot(x - STUMP.x, z - STUMP.z) > STUMP.r + 0.5 && chapter.tag.free(x, z, m) };
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = who.map((who, i) => new Mate(file, outside, group, place, { x: HOME.x + 1.8 * Math.sin(i * 1.7), z: HOME.z + 1.8 * Math.cos(i * 1.7), heading: i * 2, who, legs: true, sound: game.sound }));
      this.cuddle = new Cuddle(game, game.quest?.claps);
      this.cuddle.quiet = () => chapter.tag.on;
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene
  }

  get on() { return this.taken !== null; }

  build(group) {
    const { x, z, r, tall } = STUMP;
    const { bark } = this.bane.scenery.mats;
    const trunk = new Pile();
    trunk.add(trunkShape({ x, y: this.low, z, r, tall, sides: 30, rows: 10, roots: 0.4, seed: 0.37, broken: 1 }), new THREE.Matrix4(), [0.95, 0.88, 0.78]);
    const at = (y) => new THREE.Matrix4().makeTranslation(x, this.top + y, z);
    trunk.add(new THREE.CylinderGeometry(r * 1.03, r * 1.03, 0.04, 28), at(-0.02), [1.7, 1.35, 0.9], 0.6);
    for (const k of [0.2, 0.42, 0.62, 0.8, 0.95]) trunk.add(new THREE.TorusGeometry(r * k, 0.007, 4, 30).rotateX(Math.PI / 2), at(0.001), [0.6, 0.42, 0.26]);
    const post = [POST.x, ground.at(POST.x, POST.z), POST.z];
    trunk.rod([post[0], post[1] - 0.2, post[2]], [post[0], post[1] + 1.95, post[2]], 0.055, [0.6, 0.48, 0.36], 8);
    const board = sign(['CLIMB THE', 'STUMP TO START', 'THE STORY'], { wide: 1.25, high: 0.68, ink: '#9dffd0' });
    board.position.set(post[0], post[1] + 1.62, post[2]);
    board.rotation.y = POST.turn;
    board.translateZ(0.08);
    const stem = trunk.mesh(bark);
    group.add(stem, board);
    this.prints = new HandPrints(this.game, group, stem, { x, y: this.low, z, turn: 0.65 }); // vendt mot der du begynner
  }

  // UFO-en lages først når du går bort til stubben, så den er klar når du er oppe.
  ship() {
    const { group } = this.chapter;
    this.game.sound?.score?.heart('spill'); // hentes nå, så musikken er klar når den kommer
    this.ufo = new Ufo(group);
    this.shine = new THREE.Mesh(new THREE.PlaneGeometry(2 * SHINE, 2 * SHINE, 10, 10).rotateX(-Math.PI / 2), shader({ uBeam: { value: 0 } }, `uniform float uBeam; void main() {
      float r = length(vUv * 2.0 - 1.0);
      gl_FragColor = vec4(vec3(0.2, 0.9, 0.58) * (0.5 * smoothstep(0.62, 0.42, r) + 0.35 * pow(max(1.0 - r, 0.0), 1.6)) * uBeam, 1.0);
      #include <colorspace_fragment>
    }`, { ...GLOWING, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.shine.frustumCulled = false;
    this.shine.renderOrder = 3;
    this.shine.visible = false;
    group.add(this.shine);
    this.game.cold = true;
  }

  // Lysflekken følger bakken.
  lay(beam) {
    const { shine, spot } = this;
    shine.visible = beam > 0;
    if (!beam) return;
    const at = shine.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) at.setY(i, ground.at(spot.x + at.getX(i), spot.y + at.getZ(i)) + 0.04);
    at.needsUpdate = true;
    shine.position.set(spot.x, 0, spot.y);
    shine.material.uniforms.uBeam.value = beam;
  }

  begin() {
    const { game, chapter } = this;
    this.taken = 0;
    this.skippable = Boolean(localStorage.getItem(SEEN));
    if (chapter.hut.on) chapter.hut.toggle();
    chapter.tag.gate.locked = true;
    chapter.tag.panic = (b, delta) => this.flee(b, delta);
    chapter.night.fall();
    this.phase = 'comes';
    for (const m of this.mates) { m.leave(); m.place.home.r = 7; }
    for (const name of ['ufo', 'ping', 'hjerte', 'sjimp-rop', 'straale', 'straalejakt', 'loft', 'avgang', 'hyper', 'sjimp-skrik', 'sjimp-skrik2']) load(game.context, name).catch(() => {});
    loadSpace(game.renderer);
    game.sound?.once('torden');
    game.sound?.from('vinger', [game.head.x + 5, game.head.y + 4, game.head.z - 5], { reach: 8 });
    if (this.skippable) game.say(game.inVR ? 'Hold A to skip' : 'Hold Enter to skip', 3);
  }

  // Vennene dine løper og gjemmer seg.
  flee(b, delta) {
    if (b.tied) return null;
    if (!b.hide) {
      const far = gap(b, STUMP) || 1;
      const away = Math.max(HIDE, far);
      b.hide = { x: STUMP.x + ((b.x - STUMP.x) / far) * away, z: STUMP.z + ((b.z - STUMP.z) / far) * away };
      for (let i = 0; i < 8 && !this.chapter.tag.free(b.hide.x, b.hide.z); i++) b.hide = { x: STUMP.x + HIDE * Math.sin(i), z: STUMP.z + HIDE * Math.cos(i) };
      b.hide.h = ground.at(b.hide.x, b.hide.z);
      this.chapter.tag.life.drop(b);
      if (far < 25) b.cry('sjimp-skrik2', 1.3);
    }
    if (gap(b, b.hide) < 0.9) return { x: b.x, z: b.z, act: 'cower' };
    return this.chapter.tag.go(b, delta, b.hide, 3);
  }

  update(delta) {
    const { game, chapter } = this;
    const { head } = game;
    this.time += delta;
    this.prints.update(chapter.night.dark);
    if (!this.on && this.mates.length) this.play(delta);
    if (this.first) {
      if (game.me) game.me.legs = true; // beina er dine til de tar dem
      if (this.time > TELLS && !this.told && !this.on && !chapter.tag.on) { this.told = true; game.say('Climb the stump\nto start the story.', 5); }
    }
    if (!this.on && !game.trip) {
      if (this.rescued && this.time > 2.5) { game.say(this.whole ? 'All four of us.\nHome.' : `${this.rescued.name} is home.`, 5); this.rescued = null; }
      const who = !chapter.tag.on && this.stone?.update(delta);
      if (who) { this.chapter.night.jump(0); game.whisk({ to: 'henting', dark: true, friend: who.id }); return; }
    }
    if (!this.on) {
      if (!this.ufo && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < 5) this.ship();
      if (!chapter.tag.on && !game.trip && head.y > this.top + 0.6 && Math.hypot(head.x - STUMP.x, head.z - STUMP.z) < STUMP.r + 0.75) this.begin();
      return;
    }
    if (this.over) { if (!game.trip) this.calm(); return; } // turen gikk ikke
    this.take(delta);
    if (this.skippable && heldSkip(this, delta)) this.leaving += delta;
    const up = this.lifted ?? 0;
    const dark = Math.max(smooth(up, LIFT - 0.5, LIFT - 0.1), Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) this.go({ bed: true }); else if (up > LIFT) this.go({ film: 'sett' });
  }

  // De leker ved stubben, og kommer bort til deg når du er der.
  play(delta) {
    const { head } = this.game;
    this.cuddle.update(delta, this.mates);
    for (const m of this.mates) {
      const { home } = m.place;
      const far = gap(home, m);
      m.chimp.root.visible = gap(m, head) < SEEN_AT;
      outlined(m, gap(m, head) < LINED);
      m.update(delta, head, far > 7 || (m.coming && far > 3) ? { ...home, close: 3 } : null);
    }
    this.clapping(delta);
  }

  // Kiki klapper to ganger for å vise leken. Har du klart det selv, trenger hun ikke det mer.
  clapping(delta) {
    const { game, game: { head }, cuddle, chapter } = this;
    const kiki = this.mates.find((m) => m.who.name === 'Kiki');
    if (!kiki || cuddle.claps.ever || (this.shown ?? 0) >= SHOWS.most || chapter.tag.on || chapter.hut.on) return;
    if (gap(kiki, head) > SHOWS.near || kiki.busy || game.note?.visible) return;
    this.beside = (this.beside ?? SHOWS.again - SHOWS.after) + delta;
    if (this.beside < SHOWS.again) return;
    this.beside = 0;
    this.shown = (this.shown ?? 0) + 1;
    answer(kiki, { times: 2 });
    game.say(game.inVR ? 'Clap twice!' : 'Press K to clap!', 3.5);
  }

  // Vennene løper fra strålen, og den tar en om gangen. Svarer med den den er etter nå.
  escape(delta) {
    const { game: { head }, spot, mates } = this;
    for (const m of [...mates]) {
      const { chimp } = m;
      if (m.risen !== undefined) {
        // Oppover i strålen, mens den spreller.
        m.risen += delta;
        chimp.ground += delta * (1 + 9 * m.risen);
        chimp.heading += delta * 3;
        const arm = (s) => m.at(0.34 * s, 0.9 + 0.35 * Math.sin(m.risen * 13 + s), 0.2);
        chimp.update(delta, head, { hands: { L: arm(1), R: arm(-1) }, mood: 'horror' });
        if (chimp.ground > this.low + HIGH) { mates.splice(mates.indexOf(m), 1); m.dispose(); }
        continue;
      }
      if (this.taken < COMES) { m.update(delta, head, { x: m.x, z: m.z, act: 'sit' }); continue; }
      if (!m.flight || gap(m.flight, m) < 0.6) m.flight = m.somewhere();
      if (!m.cried) { m.cried = true; m.cry('sjimp-skrik2', 1.2); }
      m.update(delta, head, { ...m.flight, close: 0.4, speed: 3 });
    }
    const free = mates.filter((m) => m.risen === undefined);
    if (this.phase === 'snatches' && this.since > LAST) for (const m of free) m.risen = 0;
    return free.sort((a, b) => gap(a, { x: spot.x, z: spot.y }) - gap(b, { x: spot.x, z: spot.y }))[0] ?? null;
  }

  next(phase) { this.phase = phase; this.since = 0; }

  // Strålen flytter seg mot et sted. Svarer med hvor langt det var igjen.
  toward(at, speed, delta) {
    const way = new THREE.Vector2(at.x, at.z).sub(this.spot);
    const far = way.length();
    if (far > 0.01) this.spot.addScaledVector(way, Math.min(1, (speed * delta) / far));
    return far;
  }

  take(delta) {
    const { game } = this;
    const { head, sound } = game;
    const before = this.taken;
    const t = this.taken += delta;
    this.since = (this.since ?? 0) + delta;
    if (before <= 0.3 && t > 0.3) sound?.once('ufo');
    const prey = this.escape(delta);
    this[this.phase](delta, prey);
    this.stumble(delta);
    const beam = smooth(t, BEAM, BEAM + 0.8);
    this.ufo.update(t, { spot: this.spot, ground: ground.at(this.spot.x, this.spot.y), come: smooth(t, COMES, OVER), beam, head });
    this.lay(beam);
    this.chapter.night.haze(0.35 * smooth(t, COMES, OVER) + 0.65 * beam);
    if (beam) this.listen(beam);
    const lit = beam * smooth(3, 1, Math.hypot(head.x - this.spot.x, head.z - this.spot.y));
    game.me?.figure.uniforms.uAura.value.set(0.05 * lit, 0.24 * lit, 0.15 * lit);
  }

  // Skipet er på vei. Er vennene her, begynner strålen bak deg.
  comes(delta, prey) {
    const { game: { head, forward, sound }, spot } = this;
    const back = prey ? BEHIND / (Math.hypot(forward.x, forward.z) || 1) : 0;
    if (this.taken < OVER - 1.5) spot.set(head.x - forward.x * back, head.z - forward.z * back);
    else if (!prey) this.toward(head, 9, delta);
    if (this.taken < BEAM) return;
    sound?.once('straale');
    this.game.shudder?.(0.5, 200);
    this.next(prey ? 'nears' : 'holds');
  }

  // Den er på vei mot deg. Rett før den når fram, dytter noen deg bort.
  nears(delta) {
    const { game, spot, mates } = this;
    if (this.toward(game.head, NEARS + 0.8 * this.since, delta) > 1.5 && this.since < 7) return;
    const away = new THREE.Vector2(game.head.x, game.head.z).sub(spot);
    if (away.length() < 0.1) away.set(game.forward.x, game.forward.z);
    this.shove = { way: away.normalize(), left: PUSHED };
    game.slings?.drop(false);
    game.arms.letGo();
    game.sound?.once('stot');
    for (const side of ['L', 'R']) game.shudder?.(1, 260, side);
    const kiki = mates.find((m) => m.who.name === 'Kiki') ?? mates[0];
    if (kiki) { kiki.cry('sjimp-rop', 2.2); this.shout(kiki); }
    this.next('snatches');
  }

  // Du flyttes fort, men kort, og stopper mot det som er fast.
  stumble(delta) {
    const { game, shove } = this;
    if (!shove || shove.left <= 0 || game.trip) return;
    const speed = PUSH * (shove.left / PUSHED);
    shove.left -= delta;
    const { head, body } = game;
    const fixed = game.collide(head.x + shove.way.x * speed * delta, head.z + shove.way.y * speed * delta);
    body.position.x += fixed.x - head.x;
    body.position.z += fixed.z - head.z;
    body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Ropet står over den som roper.
  shout(m) {
    this.call = new Shout(m.chimp.root, 1.25 / m.size);
  }

  hush() {
    if (!this.call) return;
    this.call.dispose();
    this.call = null;
  }

  snatches(delta, prey) {
    if (this.since > 3) this.hush();
    if (this.holding > 0) { this.holding -= delta; return; }
    if (!prey) { this.next('hunts'); return; }
    if (this.toward(prey, SNATCH, delta) > 0.7) return;
    prey.leave();
    prey.risen = 0;
    this.holding = HELD;
    prey.cry('sjimp-skrik', 1.8);
    this.game.sound?.from('loft', [prey.x, prey.chimp.ground + 1, prey.z], { level: 1.2, reach: 8 });
  }

  // Nå er det deg den leter etter.
  hunts(delta) {
    const far = this.toward(this.game.head, SLOW + (QUICK - SLOW) * smooth(this.since, 0, TIRES), delta);
    this.pulse = (this.pulse ?? 0) - delta;
    if (this.pulse < 0) { this.pulse = THREE.MathUtils.lerp(0.45, 1, Math.min(1, far / 12)); this.game.sound?.once('hjerte'); }
    if (far < 1.1) this.catch();
  }

  // Den står på deg, og så løftes du.
  holds(delta) {
    this.toward(this.game.head, 6, delta);
    if (this.since > HOLDS) this.catch();
  }

  catch() {
    const { game } = this;
    game.trip = { kind: 'holdt', time: 0, speed: 0 }; // herfra kan du bare se
    game.slings?.drop(false);
    game.arms.letGo();
    game.sound?.once('loft');
    game.sound?.once('sjimp-skrik');
    game.shudder?.(1, 400);
    this.from = game.low;
    this.lifted = 0;
    this.next('lifts');
  }

  lifts(delta) {
    const { game } = this;
    this.lifted += delta;
    this.toward(game.head, 6, delta);
    game.low = this.from + RISEN * Math.min(1, this.lifted / LIFT) ** 1.7;
    game.body.position.y = game.low;
  }

  // Du hører hvor strålen er. Den dunker og hyler høyere og fortere jo nærmere den er.
  listen(beam) {
    const { game: { head, sound }, spot } = this;
    const near = 1 - Math.min(1, Math.hypot(head.x - spot.x, head.z - spot.y) / 15);
    const at = [spot.x, head.y - (this.lifted ? 1 : 0), spot.y];
    this.hum ??= sound?.hold('straalejakt', at, { reach: 4 });
    this.hum?.set({ level: beam * (0.8 + 0.7 * near), rate: 0.8 + 0.75 * near ** 1.5 + 0.1 * (this.lifted ?? 0), at });
  }

  go(more) {
    this.over = true;
    this.quiet();
    this.chapter.night.haze(0);
    this.chapter.night.jump(0); // neste gang du kommer hit, er det dag igjen
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
  }

  quiet() {
    this.hush();
    this.hum?.stop();
    this.hum = null;
    this.game.me?.figure.uniforms.uAura.value.set(0, 0, 0);
  }

  // Alt er som før igjen.
  calm() {
    const { tag } = this.chapter;
    Object.assign(this, { taken: null, over: false, held: 0, leaving: 0, from: undefined, lifted: undefined, shove: null, holding: 0 });
    tag.gate.locked = false;
    tag.panic = null;
    this.chapter.night.haze(0);
    for (const b of tag.bots) b.hide = null;
    this.ufo.show(false);
    this.shine.visible = false;
  }

  leave() {
    this.gone = true;
    this.quiet();
    for (const m of [...this.mates]) m.dispose();
    this.prints.dispose();
    this.stone?.dispose();
    if (this.first && this.game.me) this.game.me.legs = false;
  }
}
