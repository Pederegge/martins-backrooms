// Stubben i den store jungelen, der vennene dine holder til. Du kan leke her så lenge du vil. Klatrer du opp på den, kommer UFO-en.
// Hva den gjør, står i ufojakt.js. Den første gangen skjer det på utsiktspunktet over trekronene i stedet, se utsikt.js.
// Har du sett det før, er vennene borte, og da vil den bare ha deg.
import { loadApes } from './ape.js';
import { FRIENDS, Mate } from './apeliv.js';
import { gang, wasHome } from './lagret.js';
import { Stone } from './steinen.js';
import { heldSkip } from './film.js';
import { HandPrints, addStub } from './gjormehender.js';
import { sign } from './hemmelig.js';
import { SEEN } from './intro.js';
import { answer } from './klapp.js';
import { Cuddle } from './kos.js';
import { gap, outlined } from './medspillere.js';
import { Pile } from './ruinlys.js';
import { Raid } from './ufojakt.js';
import { outside } from './vakter.js';
import { ground } from './villmark.js';

export const STUMP = { x: 72, z: 78.4, r: 0.62, tall: 3.2 };
const POST = { x: 70.6, z: 79.7, turn: 0.87 }; // skiltet står ved siden av, så det ikke er i veien når du klatrer
const HIDE = 9;                                // så langt unna stubben løper vennene dine
const TELLS = 14;                              // sekunder i jungelen før du får vite om stubben den første gangen
const SHOWS = { near: 3.2, after: 5, again: 22, most: 3 }; // Kiki klapper for deg når du har vært så nær i så mange sekunder
const REST = { x: 73.9, z: 76.6 };             // steinen for dem som ikke kom hjem
const HOME = { x: 74.6, z: 81.6, r: 3.6 };     // der vennene leker
const [SEEN_AT, LINED] = [60, 2.2];             // lenger unna tegnes vennene ikke, og så nær har de strek rundt seg

export class Stump extends Raid {
  // first er sant når du kommer rett fra starten av spillet.
  constructor(chapter, first = false) {
    const { game, bane, group } = chapter;
    super(game, group, { floor: (x, z) => ground.at(x, z), low: ground.at(STUMP.x, STUMP.z) });
    Object.assign(this, { chapter, bane, first, time: 0 });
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

  haze(much) { this.chapter.night.haze(much); }

  build(group) {
    const { x, z, r, tall } = STUMP;
    const { bark } = this.bane.scenery.mats;
    const trunk = new Pile();
    addStub(trunk, { x, y: this.low, z, r, tall });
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

  begin() {
    const { game, chapter } = this;
    this.start();
    this.skippable = Boolean(localStorage.getItem(SEEN));
    if (chapter.hut.on) chapter.hut.toggle();
    chapter.tag.gate.locked = true;
    chapter.tag.panic = (b, delta) => this.flee(b, delta);
    chapter.night.fall();
    for (const m of this.mates) m.place.home.r = 7;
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
    const dark = Math.max(this.dark, Math.min(1, this.leaving / 0.5));
    game.veil.visible = dark > 0;
    game.veil.material.opacity = dark;
    if (this.leaving > 0.6) this.go({ bed: true }); else if (this.carried) this.go({ film: 'sett' });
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

  go(more) {
    this.over = true;
    this.quiet();
    this.chapter.night.haze(0);
    this.chapter.night.jump(0); // neste gang du kommer hit, er det dag igjen
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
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
