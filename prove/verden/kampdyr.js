// Dyret ditt i kampen. Er det stort nok, slåss det sammen med deg i arenaen, og i Gladiator og Bossjakt tar det plassen til en av apene, akkurat som Max.
// Det slåss aldri bedre enn Max. Er det lenge siden det fikk mat, treffer det sjeldnere og hviler oftere, og setter seg ned innimellom. Det blir aldri sykt eller borte, og ingen maser om det. Regnet i petPower() i dyret.js.
// De som kan slåss, står i FORMS i dyret.js.
import { SmallPet, loadPet } from '../monstre/smaadyr.js';
import { DEEP, fighter, formOf, growth, nameOfPet, petAway, petMight, petPower, petWear, playPet, sizeOf } from './dyret.js';
import { dressPet, undressPet } from './dyrepynt.js';
import { Max, SKILL, beside, hasMax } from './max.js';
import { gap } from './smaatt.js';

const CAT = { call: 'katt-mjau', calls: 'katt-mjau', growl: 'katt-murr', cry: 'katt-klynk', pant: 'katt-maling', bite: 'katt-fres' };
const GRUFF = { call: 'max-knurr', calls: 'max-knurr', growl: 'max-knurr', cry: 'max-klynk', pant: 'max-pes', bite: 'katt-fres' }; // de som ikke mjauer
const VOICES = { katt: CAT, jaguar: CAT, panda: GRUFF, tapir: GRUFF, oegle: GRUFF, frosk: GRUFF, blekk: GRUFF };
// Fra trinn 3 har det stemmen til et rovdyr. rate gjør den dypere for hvert trinn.
const WILD = { call: 'rovdyr-knurr', calls: 'rovdyr-brol', growl: 'rovdyr-knurr', cry: 'katt-klynk', pant: 'katt-maling', bite: 'rovdyr-bitt' };
const PITCH = [1, 1, 0.82, 1.18, 0.95];
const BRISTLE = 1.3;         // så mye større det blir når det reiser bust
const TIRED = 0.8;           // slåss det dårligere enn dette, ser du at det er sultent
let told = false;            // tipset om mat kommer høyst én gang, til du laster siden på nytt

// Har du med en som slåss?
const maxComes = () => hasMax() && !petAway(); // er han på tur, er han ikke her
export const hasPartner = () => maxComes() || Boolean(fighter());
export async function callPartner(game, group, place, at) {
  const kind = maxComes() ? null : fighter();
  if (!kind) return FightMax.make(game, group, place, at);
  const form = formOf(kind);
  const file = await loadPet(kind, form);
  game.sound?.prepare?.(...new Set(Object.values(form > 2 ? WILD : VOICES[kind])));
  return new FightPet(game, place, file, kind, game.figureLight, group, { ...at, ground: place.ground(at.x, at.z), size: sizeOf(kind), form });
}

// Er det lenge siden det fikk mat, slåss det litt dårligere. Det gjelder alle, også Max.
const tended = (Body) => class extends Body {
  get skill() {
    const power = (this.power ??= petPower()) * (this.might ?? 1); // leses én gang, for det går ingen dager midt i en kamp
    const { force, hits, rest } = SKILL;
    return (this.skilled ??= { force, hits: hits * power, rest: rest.map((s) => s / power), health: this.power < TIRED ? 2 : SKILL.health });
  }
  get hungry() { return this.power < TIRED; }

  fight(delta, foes, keen) {
    if (this.hungry && !told) { told = true; this.game.say(`${this.name} fights better\nafter some fruit`, 3); }
    // Et sultent dyr setter seg ned og ser på deg mellom slagene, når ingen er i nærheten.
    if (this.hungry && !this.floored && !this.bout && this.wait > 0.8 && !foes.some((m) => gap(m.hunter, this) < 2.2) && gap(this.game.head, this) < 5) {
      this.wait -= delta;
      this.pace = 0;
      this.mood = 0.2;
      this.show(delta, { pose: 'sit', look: this.game.head });
      return;
    }
    super.fight(delta, foes, keen);
  }
};

class FightMax extends tended(Max) {
  constructor(...all) {
    super(...all);
    this.kind = 'max';
    dressPet(this, petWear());
  }

  dispose() { undressPet(this); super.dispose(); }
}

class FightPet extends tended(beside(SmallPet)) {
  constructor(...all) {
    super(...all);
    Object.assign(this, { calm: this.size, puffed: 0, might: petMight(this.kind), skilled: null, fine: 0.4 }); // i kamp er det mye annet å tegne, så pelsen tas bort nærmere enn ellers
    dressPet(this, petWear());
  }

  get voices() { return this.form > 2 ? WILD : VOICES[this.kind]; }
  say(what, level = 0.9, rate = 1) { super.say(what, level, rate * (what === 'cry' || what === 'pant' ? 1 - 0.1 * (this.form - 1) : PITCH[this.form]) * (DEEP[this.kind] ?? 1)); }
  get name() { return nameOfPet(this.kind); }
  get arm() { return 0.1 * (this.puffed ?? 0) + 0.7 * this.long; }
  get back() { return 0.27 * this.size; }
  get mouth() { return this.spot(0, 0.30 * this.size, 0.42 * this.size); }

  snap() { this.swipe = 0; this.paw = -this.paw; }
  woof() { if (this.form > 1) this.roar = 0; else this.jump(); }

  land(m) { this.fought = true; super.land(m); }

  // Dere slo bølgen sammen, og det vokser litt av det.
  cheer() {
    super.cheer();
    if (!this.fought) return;
    this.fought = false;
    this.jump();
    if (!playPet()) return;
    this.calm = sizeOf(this.kind);
    this.game.say(growth(), 3);
  }

  show(delta, how = {}) {
    this.puffed += ((how.angry ? 1 : 0) - this.puffed) * (1 - Math.exp(-5 * delta));
    this.size = this.calm * (1 + ((this.form > 1 ? 1.08 : BRISTLE) - 1) * this.puffed);
    const pose = how.pose === 'bow' ? 'stand' : how.pose;
    super.show(delta, { ...how, pose });
  }

  dispose() { undressPet(this); super.dispose(); }
}
