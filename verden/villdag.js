// Det som skjer i den store jungelen: soppene som spretter, basen du bygger, bananene du finner, og dagen som går over i natt.
import { CELL } from './bane.js';
import { Secret } from './hemmelig.js';
import { PARTS } from './byggedeler.js';
import { Use } from './bruk.js';
import { Course } from './egenloype.js';
import { Hut } from './hytte.js';
import { earn } from './laaser.js';
import { did } from './oppgaver.js';
import { air } from './ruinlys.js';
import { Bounce } from './sprett.js';
import { Tag } from './sisten.js';
import { Slings } from './slenge.js';
import { Bananas } from './villfunn.js';
import { BANANAS, MUSHROOMS, ROPES } from './villmark.js';
import { Nightfall } from './villnatt.js';
import { Critters } from './villdyr.js';
import { Oasis } from './oase.js';
import { Race } from './villlop.js';
import { CAPS, LANDS, VINES } from './villloype.js';
import * as FERD from './villferd.js';
import { Plunge } from './villstup.js';
import { Gathering, Stuff } from './villsanking.js';
import { Plank } from './villskilt.js';
import { Stump } from './villstubbe.js';
import { night } from './villstoff.js';

export class Wilderness extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    const lines = bane.race ? [...ROPES, ...VINES, ...FERD.VINES] : ROPES; // de nye veiene i trærne er bare her, ikke i de andre modusene
    super(quest, { hello: '', nuggets: [], slings: { list: lines, ...bane.vines } });
    this.tied = lines;
    this.hello = 'The jungle is yours!\nPlay, climb and build.';
    this.up = bane.things.find((t) => t.to === 'krone');
    if (this.up) this.up.low = bane.topAt((this.up.x + 0.5) * CELL, (this.up.y + 0.5) * CELL);
    this.night = new Nightfall(this);
    this.bananas = new Bananas(this, (many) => this.foundBanana(many));
    this.stuff = new Stuff();
    this.hut = new Hut(this, this.bananas, this.stuff);
    this.use = new Use(this, this.hut);
    this.course = new Course(this, this.hut);
    this.gathering = new Gathering(this, this.stuff);
    this.stuff.onChange = () => { if (this.hut.on) this.hut.drawBoard(); };
    this.hang(this.hut.swings);
    this.relamp();
    this.bounce = new Bounce(this.game, bane, {
      targets: this.springs,
      hit: ({ x, z }) => {
        const { mushrooms, course, ferd } = bane.scenery;
        for (const [list, seen] of [[MUSHROOMS, mushrooms], [CAPS, course?.caps], [FERD.CAPS, ferd]]) { const i = list.findIndex(([a, b]) => a === x && b === z); if (i >= 0) seen?.hit(i, air.uTime.value); }
      },
      reach: true,
      after: (spring) => this.race.after(spring, this.bounce.targets),
    });
    this.first = Boolean(this.game.journey?.target.first); // historien begynner her, se oase.js
    this.stump = new Stump(this); // før apene, så de vet at den står der
    this.tag = new Tag(this);
    this.critters = new Critters(this);
    this.race = new Race(this);
    this.plunge = new Plunge(this);
    this.plank = new Plank(this.game, this.group);
    if (this.first) { this.story = new Oasis(this); this.hello = ''; this.tag.gate.locked = true; }
  }

  // Glad om dagen, fortere når dere leker, og en vuggevise om natten. Kommer UFO-en, er det faren fra historien som tar over.
  get mood() {
    if (this.story) return this.story.mood;
    if (this.stump?.on) return { tension: 0.8, hunted: false, theme: 'spill' };
    const play = Math.max(this.tag?.heat ?? 0, this.race?.heat ?? 0);
    this.asleep = night.value > (this.asleep ? 0.4 : 0.6);
    return { tension: play ? 0.52 + 0.08 * play : 0, heat: 0.5 + 0.5 * play, hunted: false, theme: this.asleep && !play ? 'jungelnatt' : 'jungel' };
  }

  get lines() { return this.tag?.lines ?? this.race?.lines ?? this.course?.lines ?? ['Golden coconuts', `${this.bananas?.size ?? 0} of ${BANANAS.length}`]; }

  // Huskene i basen er tau som alle andre, så tauene lages på nytt når det kommer en til.
  hang(swings) {
    if (!this.hut) return;
    const { slings } = this;
    slings.drop(false);
    slings.dispose();
    for (const m of [slings.mesh, slings.grips]) { m?.removeFromParent(); m?.geometry.dispose(); }
    this.game.slings = this.slings = new Slings(this.game, this.group, [...this.tied, ...swings], this.bane.vines);
  }

  // Alt man kan sprette på: soppene som vokser her, og det man har bygget.
  get springs() { return [...[...this.bane.all].filter((t) => t.bounce), ...(this.bane.race ? [...LANDS, ...FERD.LANDS] : []), ...this.hut.springs]; }

  relamp() { if (this.hut) this.night.relamp(this.hut.lights); }

  foundBanana(many) {
    const part = PARTS.find((p) => p.need === many);
    this.game.say(many === BANANAS.length ? 'Every golden coconut!' : part ? `Coconut ${many} of ${BANANAS.length}\nYou can build: ${part.name}!` : `Coconut ${many} of ${BANANAS.length}`, 3.5);
    if (part && this.hut.on) this.hut.drawBoard();
    this.tag.life.cheer(this.game.head, 14);
    this.quest.refresh();
  }

  // Porten hjem er stengt mens dere leker.
  get shut() { return this.stump.on ? '' : 'Hit the drum to stop the game.'; }

  // --- Knappene ---

  pressUse() {
    if (this.story) return;
    if (this.use.resting) { this.use.press(); return; }
    if (this.stump.on || this.stump.prints.click()) return;
    if (this.race.on && !this.race.done) this.race.stop('Race stopped.');
    else if (this.race.near) this.race.strike(this.race.near);
    else if (this.hut.on) this.hut.toggle();
    else if (this.night.near) this.night.strike();
    else if (this.tag.near) this.tag.beat();
    else if (!this.use.press()) this.hut.toggle();
  }

  relit() { this.tag?.relit(); }

  // Noe er bygget, revet eller hogd, så apene må finne nye veier der.
  rebuilt(x, z) {
    if (this.bounce) this.bounce.stale = true;
    const [i, j] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    this.tag?.ways.forget(i - 1, j - 1, i + 1, j + 1);
  }

  // De som ser på, blir glade av og til.
  built(part, fine) {
    const [x, , z] = part.pose.at;
    did('bygd');
    if (this.hut.treehouse) earn('overlev');
    if (fine || Math.random() < 0.35) this.tag.life.cheer({ x, z });
  }

  // Mens tavla er framme, er avtrekkerne til å bygge med.
  get building() { return this.hut.on; }

  pressNext() { if (this.story) return true; if (this.hut.on) this.hut.spin(); return this.hut.on; }

  pressSwing() { return Boolean(this.story) || this.hut.place() || this.gathering.click(); }

  pressFire() { return Boolean(this.story) || this.hut.remove(); }

  armed(delta, hands, camera) {
    if (this.story) return;
    let down = false;
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed);
    if (down && !this.down) this.hut.place();
    this.down = down;
    this.gathering.carry(delta, hands, camera, this.hut.on);
    this.hut.update(delta, hands, camera, down);
  }

  update(delta) {
    const { game, bane } = this;
    // Portalen til stedet over tretoppene står høyt oppe. Fra bakken under den kommer du ikke gjennom.
    if (this.up && !game.trip) this.up.type = game.head.y > this.up.low && !this.tag.on ? 'portal' : 'stengt';
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    super.update(delta);
    if (this.bounce.stale) Object.assign(this.bounce, { stale: false, targets: this.springs });
    this.bounce.update(delta);
    if (this.story) { this.night.update(delta); this.critters.update(delta); this.story.update(delta); return; } // bygging og leker venter til historien er spilt
    this.use.update(delta);
    this.course.update(delta);
    this.night.update(delta);
    this.bananas.update(delta);
    this.gathering.update(delta);
    this.tag.update(delta);
    this.stump.update(delta);
    this.critters.update(delta);
    this.race.update(delta);
    this.plunge.update(delta);
    this.plank.update(delta, { lines: this.lines, keep: Boolean(this.race.lines), news: this.tag.lines || (this.course.lines && !this.race.lines) ? `${this.lines[0]}${this.tag.lines ? ` ${parseInt(this.lines[1], 10)}` : ''}` : `${this.bananas.size}` });
  }

  leave() {
    this.bane.tick = null;
    this.story?.leave();
    this.bounce.leave();
    this.stump.leave();
    this.critters.dispose();
    this.race.dispose();
    this.plunge.leave();
    this.plank.dispose();
    this.tag.dispose();
    this.night.leave();
    this.use.dispose();
    this.hut.dispose();
    this.gathering.dispose();
    super.leave();
  }
}
