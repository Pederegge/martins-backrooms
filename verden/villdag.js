// Det som skjer i den store jungelen: soppene som spretter, basen du bygger, bananene du finner, og dagen som går over i natt.
import { CELL } from './bane.js';
import { Secret } from './hemmelig.js';
import { PARTS } from './byggedeler.js';
import { BUILDING } from './bygging.js';
import { Use } from './bruk.js';
import { Course } from './egenloype.js';
import { Hut } from './hytte.js';
import { CampMirror } from './leirspeil.js';
import { earn } from './laaser.js';
import { did, play } from './oppgaver.js';
import { air } from './ruinlys.js';
import { Bounce } from './sprett.js';
import { Tag } from './sisten.js';
import { Slings } from './slenge.js';
import { Bananas } from './villfunn.js';
import { BANANAS, CAMP, FORT, GLADE, LAGOON, MUSHROOMS, ROPES, lagoonAt, STORE } from './villmark.js';
import { Nightfall } from './villnatt.js';
import { BigGong } from './storgong.js';
import { Critters } from './villdyr.js';
import { Oasis } from './oase.js';
import { Race } from './villlop.js';
import { outline, thin } from './grovt.js';
import { CAPS, LANDS, VINES } from './villloype.js';
import { ROPES as HIGH } from './toppkart.js';
import * as FERD from './villferd.js';
import { Plunge } from './villstup.js';
import { Rides } from './rutsje.js';
import { Swingway } from './svingtur.js';
import { Gathering, Stuff } from './villsanking.js';
import { ShopGate } from './villbutikk.js';
import { Plank } from './villskilt.js';
import { giveBack, isMode, setAside } from './moduser.js';
import { Treetop } from './topp.js';
import { TopPlay } from './toppleker.js';
import { CampPlay } from './leirkos.js';
import { Fort } from './villborg.js';
import { RAFT, STRAW, TOYS, UP } from './turvei.js';
import { TopFolk } from './toppfolk.js';
import { TopLife } from './toppliv.js';
import { FirstSteps } from './nykommer.js';
import { FIRES, Village } from './landsby.js';
import { ForestFolk } from './skogfolk.js';
import { Trifles } from './smaadeler.js';
import { JoinIn } from './bli-med.js';
import { Favours } from './oppdragjungel.js';
import { PetFood } from './dyremat.js';
import { PetsAlong } from './dyrevenn.js';
import { buildNooks } from './skogrom.js';
import { buildTemple } from './tempelplass.js';
import { TopGate } from './toppport.js';
import { night } from './villstoff.js';

const [HURRY, EASY] = [11, 0.3]; // fra denne farten nedover, i meter i sekundet, er tyngden bare så stor del av det vanlige
const FLOATY = 0.42; // drikken fra legen gjør deg lett som et blad
const BUILT = 5; // så mange deler må du sette opp før det gir poeng for å bygge i dag

export class Wilderness extends Secret {
  constructor(quest) {
    const { bane } = quest;
    bane.trunks = [];
    const first = Boolean(quest.game.journey?.target.first); // historien begynner her, se oase.js
    const lines = bane.race ? [...ROPES, ...VINES, ...FERD.VINES, ...HIGH].filter((s) => !first || !s.toy) : ROPES; // de nye veiene i trærne er bare her, ikke i de andre modusene
    super(quest, { hello: '', nuggets: [], slings: { list: lines, ...bane.vines } });
    this.tied = lines;
    this.hello = 'The jungle is yours!\nPlay, climb and explore.';
    this.night = new Nightfall(this);
    this.top = new Treetop(this);
    this.top.share(this.slings.mesh, this.slings.grips);
    this.bananas = new Bananas(this, (many) => this.foundBanana(many));
    this.stuff = new Stuff(BUILDING ? {} : { kept: false });
    this.hut = new Hut(this, this.bananas, this.stuff, BUILDING ? {} : { kept: false, first: [] }); // den lagrede basen røres ikke
    this.use = new Use(this, this.hut);
    this.course = new Course(this, this.hut);
    this.gathering = new Gathering(this, this.stuff, { idle: !BUILDING }); // bambusen og steinene står der uansett
    this.stuff.onChange = () => { if (this.hut.on) this.hut.drawBoard(); };
    this.hang(this.hut.swings);
    this.relamp();
    this.bounce = new Bounce(this.game, bane, {
      targets: this.springs,
      hit: ({ x, z }) => {
        const { mushrooms, course, ferd } = bane.scenery;
        for (const [list, seen] of [[MUSHROOMS, mushrooms], [CAPS, course?.caps], [FERD.CAPS, ferd]]) { const i = list.findIndex(([a, b]) => a === x && b === z); if (i >= 0) seen?.hit(i, air.uTime.value); }
        this.favours?.active?.bounced?.(x, z);
      },
      reach: true,
      after: (spring) => { play('sprett', this.game.head); return this.race.after(spring, this.bounce.targets); },
    });
    this.gong = new BigGong(this);
    this.first = first;
    // Sverd, skjold, blaster og evner blir igjen utenfor jungelen. Du får dem tilbake når du drar, men ikke når historien er ferdig.
    if (!isMode(bane.key)) setAside(quest);
    if (this.game.journey?.target.home) { this.empty(); this.hello = ''; }
    this.topgate = new TopGate(this);
    if (bane.race && !first && FirstSteps.due) this.steps = new FirstSteps(this);
    if (!this.first) this.life = new TopLife(this);
    if (bane.race && !first) this.topfolk = new TopFolk(this);
    this.play = new TopPlay(this);
    this.tag = new Tag(this);
    this.critters = new Critters(this);
    // Husene på byggeplassen og dyrene i lagunen hviler når du er langt unna.
    bane.rests.add(this.hut.group, GLADE.x + GLADE.n, GLADE.z + GLADE.n, 43);
    for (const m of [this.critters.mesh, this.critters.fish]) bane.rests.add(m, LAGOON.x, LAGOON.z, 52);
    this.race = new Race(this);
    this.plunge = new Plunge(this);
    if (!this.first && bane.race) this.style = new CampMirror(this.game, this.group, bane); // bare i jungelen selv, ikke i modusene som spilles her
    if (bane.race && !first && ShopGate.open) this.gate = new ShopGate(this.game, this.group, bane);
    if (bane.race && !first) { this.rides = new Rides(this); this.swingway = new Swingway(this); }
    if (bane.race && !first) Object.assign(this, { camp: new CampPlay(this), fort: new Fort(this), village: new Village(this), folk: new ForestFolk(this), join: new JoinIn(this) });
    if (this.join) this.favours = new Favours(this); // tolv aper som trenger hjelp før festen
    if (this.join) { this.food = new PetFood(this); this.pets = new PetsAlong(this.game, this.top.both, this.tag.ways, { food: () => this.food.offer() }); }
    if (bane.race) { buildNooks(this); buildTemple(this); }
    if (this.village) this.trifles = new Trifles([...bane.rests.list.map((r) => r.object).filter((m) => /^(bark|wood) \d \d$/.test(m.name)), ...this.village.group.children.filter((m) => m.isMesh && m.position.lengthSq() === 0)]);
    if (first) for (const r of bane.rests.list) if (r.low < Infinity) r.low = -Infinity; // på turen er kameraet andre steder enn hodet ditt, så da hviler ikke skogen
    // Det lille i leiren synes ikke fra landsbyen og tempelet.
    for (const [m, at = m?.position] of [[this.night.gong, CAMP], [this.night.disc, CAMP], [this.tag.drum, CAMP], [this.style?.root, CAMP], [this.gate?.root, STORE], ...(this.fort?.boards ?? []).map((b) => [b, FORT])]) if (m) bane.rests.add(m, at.x, at.z, 32);
    this.plank = new Plank(this.game, this.top.both);
    if (this.first) { this.story = new Oasis(this); this.hello = ''; this.tag.gate.locked = true; this.spare(); }
  }

  // Det du hadde med deg da du kom, er brukt opp.
  empty() { const { aside } = this.quest; if (aside) Object.assign(aside, { sword: { owned: false, power: 0, blaster: false, shield: 0 }, skills: [], waiting: [] }); }

  // Mens historien begynner, er det ingenting å samle, bygge eller leke med. Da er det borte, så brillene får tid til turen.
  // Rutsjebanen og husken ved lagunen vises der de synes, se toys().
  spare() {
    const { bananas, gathering, hut, race, tag, bane, night: { gong } } = this;
    for (const m of [bananas.mesh, bananas.shine, ...gathering.kinds.map((k) => k.mesh ?? k), hut.group, race.group, tag.drum, gong]) if (m?.isObject3D) m.visible = false;
    for (const p of FERD.STANDS) if (p.toy) bane.lay(p, true);
    for (const t of [...bane.all]) if (t.toy) bane.plant(t, true); // og ingenting å gå på eller holde i der de står
  }

  // Langs byggeplassen, og der dere spretter rundt kjempetreet, er det mest å tegne, og lekene står bak trærne. Der hviler de.
  toys() {
    const { bane: { scenery: { toys } }, story: { stop } } = this;
    if (toys) toys.group.visible = stop <= RAFT + 1 || (stop > STRAW && stop <= TOYS + 1) || stop >= UP - 1;
  }

  // Glad om dagen, fortere når dere leker, og en vuggevise om natten. Kommer UFO-en, er det faren fra historien som tar over.
  get mood() {
    if (this.story) return this.story.mood;
    if (this.top?.open) return this.top.mood;
    const play = Math.max(this.tag?.heat ?? 0, this.race?.heat ?? 0);
    this.asleep = night.value > (this.asleep ? 0.4 : 0.6);
    // Ved lagunen er det en egen låt, og den gir seg ikke før du er et godt stykke unna.
    const { x, z } = this.game.head;
    this.ashore = lagoonAt(x, z) < (this.ashore ? 1.9 : 1.45);
    const song = play || this.race?.on ? null : this.asleep ? 'krone' : this.ashore ? 'lagunen' : 'skogen';
    return { song, tension: play ? 0.52 + 0.08 * play : 0, heat: 0.5 + 0.5 * play, hunted: false, race: this.race?.song ?? null, theme: this.asleep && !play ? 'jungelnatt' : 'jungel' };
  }

  // Øvelsen du er midt i, til pausemenyen: { name, stop }, eller null.
  get running() {
    if (this.race?.on) return { name: 'THE RACE', stop: () => this.race.stop('Stopped. Hit the gong\nto try again.') };
    if (this.course?.on) return { name: 'THE RACE', stop: () => this.course.stop() };
    if (this.tag?.on) return { name: 'THE GAME', stop: () => this.tag.finish(null) };
    return this.favours?.running ?? null;
  }

  get beacon() { return this.race?.beacon ?? null; }

  get builds() { return BUILDING; } // tastelinja viser ikke Build når byggingen er skjult

  get lines() { return this.top?.open ? this.top.lines : this.tag?.lines ?? this.race?.lines ?? this.course?.lines ?? this.favours?.lines ?? ['Golden coconuts', `${this.bananas?.size ?? 0} of ${BANANAS.length}`]; }

  // Huskene i basen er tau som alle andre, så tauene lages på nytt når det kommer en til.
  hang(swings) {
    if (!this.hut) return;
    const { slings } = this;
    const first = Boolean(this.game.journey?.target.first); // i åpningen fører turen deg, se oase.js
    slings.drop(false);
    slings.clear();
    this.game.slings = this.slings = new Slings(this.game, this.group, [...this.tied, ...swings], { ...this.bane.vines, ...(first && { lands: null }) });
    this.top.share(this.slings.mesh, this.slings.grips);
  }

  // Alt man kan sprette på: soppene som vokser her, og det man har bygget.
  get springs() { return [...[...this.bane.all].filter((t) => t.bounce), ...(this.bane.race ? [...LANDS, ...FERD.LANDS] : []), ...this.hut.springs]; }

  relamp() { if (this.hut) this.night.relamp([...this.hut.lights, ...(this.bane.race && !this.game.journey?.target.first ? FIRES : [])]); }

  foundBanana(many) {
    const part = BUILDING && PARTS.find((p) => p.need === many);
    this.game.say(many === BANANAS.length ? 'Every golden coconut!' : part ? `Coconut ${many} of ${BANANAS.length}\nYou can build: ${part.name}!` : `Coconut ${many} of ${BANANAS.length}`, 3.5);
    if (part && this.hut.on) this.hut.drawBoard();
    this.tag.life.cheer(this.game.head, 14);
    this.quest.refresh();
  }

  // Porten hjem er stengt mens dere leker.
  get shut() { return this.tag.net.on ? 'Stop the game\nin the menu first.' : 'Hit the drum to stop the game.'; }

  // --- Knappene ---

  // Evnen din når du er et monster, for A er opptatt.
  pressSwap() { return this.game.cast.roar(); }

  pressUse() {
    if (this.gong.press()) return;
    if (this.story) return;
    if (this.top.open) { if (!this.play.press()) this.top.press(); return; }
    if (this.use.resting) { this.use.press(); return; }
    for (const place of [this.camp, this.village?.play]) if (place?.resting) { place.press(); return; }
    if (this.favours?.press()) return;
    if (this.race.on && !this.race.done) this.race.stop('Race stopped.');
    else if (this.race.near) this.race.strike(this.race.near);
    else if (this.hut.on) this.hut.toggle();
    else if (this.night.near) this.night.strike();
    else if (this.tag.near) this.tag.beat();
    else if (!this.use.press() && !this.camp?.press() && !this.village?.play.press() && !this.fort?.press() && BUILDING) this.hut.toggle();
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
    if ((this.raised = (this.raised ?? 0) + 1) === BUILT) play('bygge', { x, y: part.pose.at[1], z });
    if (this.hut.treehouse) earn('overlev');
    if (fine || Math.random() < 0.35) this.tag.life.cheer({ x, z });
  }

  // Mens tavla er framme, er avtrekkerne til å bygge med.
  get building() { return this.hut.on; }

  pressNext() { if (this.busy) return false; if (this.hut.on) this.hut.spin(); return this.hut.on; }

  // På skjerm slår klikket på det du ser på: en gong eller tromma til leken.
  rings() {
    const { game } = this;
    if (game.inVR || this.busy || this.hut.on) return false;
    const run = this.race.near;
    if (run) { this.race.strike(run); return true; }
    if (this.night.near) { this.night.strike(); return true; }
    if (this.tag.near) { this.tag.beat(); return true; }
    return false;
  }

  pressSwing() { if (this.pets?.aimed) return true; if (this.gong.press(true)) return true; if (!this.top.open && this.rings()) return true; if (this.top.open && !this.story) return this.play.click(); if (this.village?.play.click()) return true; if (this.camp?.click()) return true; if (!this.busy && this.join?.push()) return true; return this.busy ? false : this.hut.place() || this.gathering.click(); }

  pressFire() { return this.busy ? false : this.hut.remove(); }

  // Slår du på gongen etter historien, er det vennene du skal se på, så Mango er ikke med.
  get alone() { return Boolean(this.story?.again); }

  // Her bygges det ikke: på toppen, og mens historien begynner.
  get busy() { return this.top.open || Boolean(this.story); }

  armed(delta, hands, camera) {
    if (this.busy) return;
    let down = false;
    for (const s of this.game.renderer.xr.getSession?.()?.inputSources ?? []) if (s.handedness === 'right') down = Boolean(s.gamepad?.buttons[0]?.pressed);
    if (down && !this.down) this.hut.place();
    this.down = down;
    this.gathering.carry(delta, hands, camera, this.hut.on);
    this.hut.update(delta, hands, camera, down);
  }

  update(delta) {
    const { game, bane } = this;
    bane.gather(game.head.x, game.head.z, game.inVR ? undefined : game.head.y);
    this.soften();
    super.update(delta);
    this.top.update(delta);
    this.play.update(delta);
    this.topgate.update(delta);
    this.gong.update(delta);
    this.life?.update(delta);
    this.topfolk?.update(delta, this.top.open && !game.quest.finale && (!this.story || Boolean(this.story.again)));
    this.pets?.update(delta, !this.story && !game.quest.finale);
    if (!this.story?.flight) this.plunge.update(delta);
    this.rides?.update(delta);
    this.swingway?.update(delta);
    if (this.story) { // bygging og leker venter til historien har begynt
      if (!this.top.open) { this.bounce.update(delta); this.night.update(delta); this.critters.update(delta); }
      this.story.update(delta);
      if (this.first) this.toys();
      return;
    }
    this.plank.update(delta, this.top.open ? { lines: this.lines, news: 'top' } : { lines: this.lines, keep: Boolean(this.race.lines), news: this.tag.lines || (this.course.lines && !this.race.lines) ? `${this.lines[0]}${this.tag.lines ? ` ${parseInt(this.lines[1], 10)}` : ''}` : this.favours?.news ?? `${this.bananas.size}` });
    if (this.top.open) { if (this.hut.on) this.hut.toggle(); this.tag.net.away(); return; } // det som skjer på bakken, venter til du er nede igjen
    if (this.bounce.stale) Object.assign(this.bounce, { stale: false, targets: this.springs });
    this.bounce.update(delta);
    this.use.update(delta);
    this.course.update(delta);
    this.night.update(delta);
    this.bananas.update(delta);
    this.gathering.update(delta);
    this.tag.update(delta);
    outline(game.me?.figure);
    thin(this.tag.bots.map((b) => b.chimp), game.head);
    this.critters.update(delta);
    this.race.update(delta);
    this.style?.update(delta);
    this.gate?.update();
    this.steps?.update(delta);
    this.camp?.update(delta);
    this.village?.update(delta);
    this.trifles?.update(this.game.head);
    this.folk?.update(delta, !this.top?.open);
    this.join?.update(delta);
    this.favours?.update(delta);
    this.food?.update(delta);
    this.fort?.update(delta);
  }

  // Det er langt ned fra trærne. Når farten er blitt stor, øker den saktere, så et langt fall er snillere for magen.
  // Er du på vei til en sopp eller et dekk, faller du som vanlig, ellers bommer du. Det gjør du også i et stup mot lagunen.
  soften() {
    const { game } = this;
    if (!game.arms) return;
    const fast = game.inVR ? -game.arms.velocity.y : game.fallSpeed || 0;
    game.arms.pull = this.favours?.light ? FLOATY : fast > HURRY && !game.homing && !this.story && lagoonAt(game.head.x, game.head.z) > 1 ? EASY : 1;
  }

  leave() {
    this.bane.tick = null;
    if (this.game.arms) this.game.arms.pull = 1;
    if (!isMode(this.bane.key)) giveBack(this.quest);
    this.story?.leave();
    this.gong.dispose();
    this.play.leave();
    this.camp?.leave();
    this.village?.leave();
    this.favours?.leave();
    this.join?.leave();
    this.pets?.dispose();
    this.food?.dispose();
    this.folk?.leave();
    this.fort?.dispose();
    this.topgate.leave();
    this.steps?.leave();
    this.top.leave();
    this.bounce.leave();
    this.life?.leave();
    this.topfolk?.leave();
    this.critters.dispose();
    this.race.dispose();
    this.style?.dispose();
    this.gate?.dispose();
    this.plunge.leave();
    this.rides?.stop();
    this.plank.dispose();
    this.tag.dispose();
    this.night.leave();
    this.use.dispose();
    this.hut.dispose();
    this.gathering.dispose();
    super.leave();
  }
}
