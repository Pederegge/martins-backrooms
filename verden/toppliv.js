// Livet på toppen av jungelen når historien ikke begynner: vennene dine bor i paviljongen, og den svære gongen henger der.
// Hit kommer du når du er ferdig med spillet. Først ser dere solnedgangen sammen, se fullsirkel.js, og så er toppen din.
// Slår du ordentlig på gongen, kommer UFO-en igjen, akkurat som i toppen.js, og så våkner du i lobbyen og historien begynner på nytt.
import { loadApes } from './ape.js';
import { FRIENDS } from './apeliv.js';
import { hush } from './fortell.js';
import { FullCircle } from './fullsirkel.js';
import { SEEN } from './intro.js';
import { answer } from './klapp.js';
import { Cuddle } from './kos.js';
import { wasHome } from './lagret.js';
import { Friend } from './leder.js';
import { gap } from './smaatt.js';
import { GONG } from './storgong.js';
import { PAVILION } from './toppbygg.js';
import { Summit, VIEW } from './toppen.js';
import { TOP } from './turvei.js';
import { outside } from './vakter.js';

const { x: X, z: Z, rx, rz, high: HIGH } = PAVILION;
const STAND = { x: 56, z: 28.4 };          // der du står når scenen er slutt, vendt mot sola og vennene dine
const EVENING = [4, 6];                    // og da er det fortsatt kveld
const [SITS, SHOWN] = [9, 60];             // sekunder de blir sittende først, og så langt unna tegnes de
const [ASKS, LIGHTLY] = [2.6, 6];          // så nær gongen får du vite hva den gjør, og sekundene mellom hver gang når du bare streifer den

const seen = () => { try { return Boolean(localStorage.getItem(SEEN)); } catch { return false; } };

export class TopLife {
  constructor(chapter) {
    const { game, top } = chapter;
    const { target } = game.journey ?? {};
    Object.assign(this, { chapter, game, top, mates: [], time: 0, sat: 0, light: -LIGHTLY, home: Boolean(target?.home) });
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
    const free = (x, z, m) => (this.chapter.story ? Math.abs(ground(x, z, m) - (m?.chimp?.ground ?? HIGH)) < 0.6 : Math.hypot((x - X) / rx, (z - Z) / rz) < 0.76 && Math.hypot(x - GONG.x, z - GONG.z) > 1.7); // i paviljongen, til UFO-en kommer
    const place = { home: { x: X - 0.6, z: Z, r: 3.4 }, pals: [], perches: [], ground, free };
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = this.who.map((who, i) => new Friend(file, outside, top.both, place, { x: VIEW[i][0], z: VIEW[i][1], heading: Math.PI, who, legs: !wasHome(), sound: game.sound }));
      for (const [i, m] of this.mates.entries()) m.chimp.ground = ground(...VIEW[i]);
      this.cuddle = new Cuddle(game, game.quest?.claps);
      game.cold = true;
    }).catch((error) => console.error(error)); // da er du alene
  }

  // Det er mørkt, og du er kommet hjem. Slutten spilles der dere satt da UFO-en kom.
  arrive() {
    const { game, top } = this;
    this.home = false;
    top.put(STAND.x, STAND.z, 0);
    game.trip = null;
    this.company();
    game.quest.finale = new FullCircle(game, this.chapter, () => {
      top.put(STAND.x, STAND.z, 0);
      top.jump(...EVENING);
      top.hold(false);
      game.travelled = false;
      game.arrive(true);
      this.sat = SITS;
    });
  }

  // Et streif på gongen gir bare en liten klang. Slår du ordentlig, begynner alt på nytt.
  struck(force) {
    const { game, chapter } = this;
    if (chapter.story || game.trip) return;
    if (force > 0.5) { chapter.story = new Encore(chapter, this); return; }
    if (this.time - this.light < LIGHTLY) return;
    this.light = this.time;
    game.say(game.inVR ? 'Hit it HARD and\nthe UFO comes back!' : 'Press F again and\nthe UFO comes back!', 3.5);
  }

  update(delta) {
    const { game, top, chapter } = this;
    this.time += delta;
    if (this.home) { this.arrive(); return; }
    if (game.quest.finale) { for (const m of this.mates) m.chimp.root.visible = false; return; }
    if (top.open) this.company();
    if (chapter.story) return;
    this.sat = Math.max(0, this.sat - delta);
    this.cuddle?.update(delta, this.mates);
    const { head } = game;
    for (const [i, m] of this.mates.entries()) {
      const { root } = m.chimp;
      root.visible = top.open && gap(m, head) < SHOWN;
      if (!root.visible) continue;
      const { home } = m.place;
      const far = gap(home, m);
      m.update(delta, head, this.sat > 0 ? { x: VIEW[i][0], z: VIEW[i][1], close: 0.4, speed: 2.5, act: 'sit' } : far > 5 || (m.coming && far > 3) ? { x: home.x, z: home.z, close: 2.5 } : null);
    }
    this.ask();
  }

  // Første gang du står ved gongen, får du vite hva den gjør.
  ask() {
    const { game, chapter: { gong } } = this;
    if (this.told || game.trip || !gong.near || Math.hypot(game.head.x - GONG.x, game.head.z - GONG.z) > ASKS) return;
    this.told = true;
    game.say('Hit the gong HARD to\nstart the story again.', 4);
    const kiki = this.mates.find((m) => m.who.name === 'Kiki');
    if (kiki && !kiki.busy) answer(kiki, { times: 1 });
  }

  leave() { this.gone = true; for (const m of this.mates.splice(0)) m.dispose(); }
}

// Gongen er slått på, og UFO-en kommer tilbake. Den ser ut som veien opp i oase.js for toppen.js, som gjør resten.
class Encore {
  constructor(chapter, life) {
    const { game } = chapter;
    Object.assign(this, { chapter, game, mates: life.mates, cuddle: life.cuddle, stop: TOP, flight: null, moving: null, pace: 0 });
    hush(game);
    for (const [i, m] of this.mates.entries()) { m.id ??= i; m.leg = TOP; m.chimp.root.visible = true; }
    this.summit = new Summit(chapter, this, { again: true });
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
    const { dark } = this.summit;
    if (dark > 0 || this.veiled) { game.veil.visible = dark > 0; game.veil.material.opacity = dark; this.veiled = dark > 0; }
  }

  // Historien begynner forfra, så du har ingenting med deg.
  go(more) {
    const { game } = this;
    this.over = true;
    this.chapter.empty();
    game.whisk({ to: 'martins-kart', dark: true, finds: true, ...more });
  }

  leave() { this.summit.quiet(); this.game.wordsAt = undefined; this.game.beckon = null; }
}
