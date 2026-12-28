// Livet på toppen av jungelen når historien ikke begynner: vennene dine bor i paviljongen, og den svære gongen henger der.
// Hva de gjør hele dagen, står i vennedag.js. Hit kommer du når du er ferdig med spillet. Først ser dere solnedgangen sammen, se fullsirkel.js, og så er toppen din.
// Slår du ordentlig på gongen, kommer UFO-en igjen, akkurat som i toppen.js, og så våkner du i lobbyen og historien begynner på nytt.
import { loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import { hush } from './fortell.js';
import { askAll } from './flokk.js';
import { FullCircle } from './fullsirkel.js';
import { HomeFilm } from './hjemtur.js';
import { SkipHint } from './hopp.js';
import { SEEN } from './intro.js';
import { answer } from './klapp.js';
import { Cuddle } from './kos.js';
import { cageMango, wasHome } from './lagret.js';
import { Tour } from './rundtur.js';
import { FACING, MIDDLE, SUN, seatOf, spot } from './sitteplass.js';
import { gap } from './smaatt.js';
import { GONG } from './storgong.js';
import { PAVILION } from './toppbygg.js';
import { Summit } from './toppen.js';
import { TOP } from './turvei.js';
import { outside } from './vakter.js';
import { Day } from './vennedag.js';
import { Buddy } from './vennevaner.js';

const { x: X, z: Z, rx, rz, high: HIGH } = PAVILION;
const TURN = -Math.atan2(-SUN.x, -SUN.z) / (Math.PI / 2); // du overtar der du satt, mellom Kiki og Bo, og ser mot sola
const EVENING = [4, 6];                    // og da er det fortsatt kveld
const ASKS = 2.6;          // så nær gongen klapper Kiki, i meter

const seen = () => { try { return Boolean(localStorage.getItem(SEEN)); } catch { return false; } };

export class TopLife {
  constructor(chapter) {
    const { game, top } = chapter;
    const { target } = game.journey ?? {};
    Object.assign(this, { chapter, game, top, mates: [], time: 0, home: Boolean(target?.home) });
    // Har UFO-en tatt dem, er de borte til du har hentet dem hjem.
    this.who = !seen() || wasHome() ? FRIENDS : [];
    chapter.gong.onHit = (force) => this.struck(force);
  }

  // Vennene dine. De mistet beina som deg.
  company() {
    if (this.asked) return;
    this.asked = true;
    const { game, top, chapter: { bane } } = this;
    const ground = (x, z, m) => bane.floorFor(x, z, (m?.chimp?.ground ?? HIGH) + 0.9);
    const free = (x, z, m) => (this.chapter.story ? Math.abs(ground(x, z, m) - (m?.chimp?.ground ?? HIGH)) < 0.6 : (Math.hypot((x - X) / rx, (z - Z) / rz) < 0.76 || (z > 19.6 && z < 23 && Math.abs(x - X) < 2)) && Math.hypot(x - GONG.x, z - GONG.z) > 1.7); // i paviljongen, til UFO-en kommer
    const place = { home: { x: X - 0.6, z: Z, r: 3.4 }, pals: [], perches: [], ground, free };
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = this.who.map((who) => new Buddy(file, outside, top.both, place, { ...seatOf({ who }), heading: FACING, who, legs: !wasHome(), sound: game.sound }));
      for (const [i, m] of this.mates.entries()) Object.assign(m, { id: i }).chimp.ground = HIGH;
      this.cuddle = new Cuddle(game, game.quest?.claps);
      this.cuddle.wait = Infinity; // de blir sittende. Klapper du, svarer de
      game.cold = true;
      if (this.mates.length === 3) this.day = new Day(this, { settled: Boolean(this.ended) });
    }).catch((error) => console.error(error)); // da er du alene
  }

  // Det er mørkt, og du er kommet hjem. Slutten spilles der dere satt da UFO-en kom.
  arrive() {
    const { game, top } = this;
    this.home = false;
    const { x, z } = spot(0, 0.1);
    top.put(x, z, TURN);
    game.trip = null;
    this.company();
    // Først kommer dere hjem og klatrer opp, så slutten, så viser Mango hva som er åpnet, og så er toppen din.
    const { quest } = game;
    this.ended = true;
    const mine = () => {
      quest.finale = null;
      top.put(x, z, TURN);
      top.jump(...EVENING);
      top.hold(false);
      game.travelled = false;
      game.arrive(true);
    };
    const shows = () => { quest.finale = new Tour(game, this.chapter, mine); };
    const ends = () => { quest.finale = new FullCircle(game, this.chapter, shows); };
    quest.finale = new HomeFilm(game, this.chapter, ends);
  }

  // Et streif på gongen gir bare en liten klang. Slår du ordentlig, begynner alt på nytt.
  struck(force) {
    const { game, chapter } = this;
    if (chapter.story || game.trip) return;
    if (force <= 0.5) { this.day?.hello.want(2, 'skvett', { x: GONG.x, y: GONG.h + 1.5, z: GONG.z }); return; }
    this.day?.end();
    this.day?.leave();
    this.day = null;
    chapter.story = new Encore(chapter, this);
  }

  update(delta) {
    const { game, top, chapter } = this;
    this.time += delta;
    if (this.home) { this.arrive(); return; }
    if (game.quest.finale) { for (const m of this.mates) m.chimp.root.visible = false; return; }
    if (top.open) this.company();
    if (chapter.story) return;
    this.cuddle?.update(delta, this.mates);
    if (top.open) this.day?.update(delta); else for (const m of this.mates) m.chimp.root.visible = false;
    this.ask();
  }

  // Første gang du står ved gongen, klapper Kiki. Ingen sier hva den gjør, det finner du ut selv (Peder 27.12.2026).
  ask() {
    const { game, chapter: { gong } } = this;
    if (this.told || game.trip || !gong.near || Math.hypot(game.head.x - GONG.x, game.head.z - GONG.z) > ASKS) return;
    this.told = true;
    const kiki = this.mates.find((m) => m.who.name === 'Kiki');
    if (kiki && !kiki.busy && gap(kiki, GONG) < 9) answer(kiki, { times: 1 });
  }

  leave() { this.gone = true; this.day?.leave(); this.day = null; for (const m of this.mates.splice(0)) m.dispose(); }
}

const DARKENS = 0.6; // sekunder fra du hopper over til turen går videre

// Gongen er slått på, og UFO-en kommer tilbake. Den ser ut som veien opp i oase.js for toppen.js, som gjør resten.
export class Encore {
  constructor(chapter, life) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, mates: life.mates, cuddle: life.cuddle, stop: TOP, flight: null, moving: null, pace: 0 });
    hush(game);
    for (const [i, m] of this.mates.entries()) { m.id ??= i; m.leg = TOP; m.chimp.root.visible = true; }
    this.summit = new Summit(chapter, this, { again: true });
    this.hint = new SkipHint(game, { later: 7, shown: 12, what: '' }); // du har sett dette før. Teksten kommer når det har svart, og knappen virker hele tiden
  }

  get mood() { return this.summit.mood; }

  lead(m) { return { x: m.x, z: m.z, act: 'beckon' }; }

  leads() {}

  update(delta) {
    if (this.over) return;
    const { game } = this;
    this.cuddle?.update(delta, this.mates);
    this.summit.update(delta);
    if (this.over) return;
    if (this.leaving === undefined && this.hint.update(delta)) this.leaving = 0;
    if (this.leaving !== undefined && (this.leaving += delta) > DARKENS) { this.go({ bed: true }); return; }
    const dark = Math.max(this.summit.dark, Math.min(1, (this.leaving ?? 0) / (DARKENS - 0.1)));
    if (dark > 0 || this.veiled) { game.veil.visible = dark > 0; game.veil.material.opacity = dark; this.veiled = dark > 0; }
  }

  // Historien begynner forfra, så du har ingenting med deg.
  go(more) {
    const { game } = this;
    this.over = true;
    if (this.hint) this.hint.mesh.visible = false;
    this.chapter.empty();
    askAll([]); // vennene blir tatt
    cageMango(); // og Mango sitter i buret igjen, og du ser Kiki bli tatt
    game.quest.keeps = null;
    game.whisk({ to: 'martins-kart', dark: true, finds: true, ...more });
  }

  leave() { this.hint.dispose(); this.summit.quiet(); this.game.wordsAt = undefined; this.game.beckon = null; }
}
