// Publikum i Gladiator husker deg. De heier når du er modig og bytter på slagene, og buer når du gjemmer deg. Er de på din side, kaster de ned hjelp.
// Tallet er det samme som Produsenten ser på mobilen (heat i seertall.js). Uten Produsent regnes det ut her, med de samme reglene.
import * as THREE from 'three';
import { ArenaRatings } from './seertall.js';
import { GIFT } from './lysbaand.js';
import { RED, SUN } from './tavlestil.js';

const SAVED = 'apeduction.publikum';
const [COLD, KNOWN] = [30, 0.35];   // så varme er de første gang, og så mye av det du fikk til sist, husker de
const FAIR = -0.34;                // uten Produsent er det ingen som gjør kampen jevnere, så da teller mest hvordan du slåss
const LAST = 3;                    // et slag er nytt når det ikke er blant de tre siste
const [FRESH, USED, SAME] = [2.6, 0.7, -1.2]; // poeng for et nytt slag, ett de har sett, og det samme for tredje gang på rad
const COMBO = 3;                   // så mange nye på rad er en kombo
const [IDLE, FAR, HIDES] = [8, 5.2, 3]; // sekunder uten å gjøre noe, meter til den nærmeste, og sekunder før de buer
const AGAIN = 9;                   // og før de buer på nytt
const [EVERY, LIFE] = [2, 4];      // høyst én gave på så mange bølger, og høyst ett liv på så mange
const SPENT = 12;                  // det koster av stemningen
const FLIES = 1.1;                 // sekunder gaven er i lufta
const REST = 2.6;                  // sekunder mellom hver ting båndet sier

export class Favour {
  constructor(chapter) {
    Object.assign(this, { chapter, game: chapter.game, clock: 0, flying: [] });
    this.begin();
  }

  // En ny kamp. De som så deg sist, husker det.
  begin() {
    let fame = 0;
    try { fame = THREE.MathUtils.clamp(Number(JSON.parse(localStorage.getItem(SAVED))?.f) || 0, 0, 100); } catch { /* da er du ny for dem */ }
    this.own = new ArenaRatings({ first: COLD + KNOWN * fame });
    Object.assign(this, { fame, moves: [], fresh: 0, idle: 0, hides: 0, booed: 0, gave: -9, lived: -9, top: 0, news: null, told: -9, met: false, heard: null });
  }

  // Tallene som gjelder nå. De regnes ut hos den som har Produsenten, og ellers her.
  get ratings() { const { show } = this.chapter.booker ?? {}; return show?.mine && show.ratings ? show.ratings : this.own; }
  get heat() { return this.chapter.net.follows && this.ratings === this.own && this.heard !== null ? this.heard : this.ratings.heat; }
  get booing() { return this.booed > 0; }

  // Husker det til neste gang.
  keep() {
    if (!this.top) return;
    try { localStorage.setItem(SAVED, JSON.stringify({ f: Math.round(0.5 * this.fame + 0.5 * this.top) })); } catch { /* da glemmer de deg */ }
  }

  // Det båndet sier en liten stund.
  tell(words, tone = null, seconds = 2) {
    if (this.clock - this.told < REST) return false;
    this.told = this.clock;
    this.news = { words, tone, left: seconds };
    return true;
  }

  gain(points, words = null) {
    const { ratings } = this;
    const much = points > 0 ? points * ratings.room : points;
    ratings.pool += much;
    if (points > 0) ratings.quiet = 0;
    if (words && ratings !== this.own) ratings.says(words, 0);
  }

  // Du traff, stakk, skjøt eller parerte. move er hva slags slag det var, og bold er at det var noe ekstra.
  struck(move, bold = 0) {
    this.idle = 0;
    this.hides = 0;
    if (this.chapter.state !== 'slag') return;
    const { moves } = this;
    const fresh = !moves.slice(-LAST).includes(move);
    const worn = moves.length > 1 && moves.slice(-2).every((o) => o === move);
    moves.push(move);
    if (moves.length > 8) moves.shift();
    this.fresh = fresh ? this.fresh + 1 : 0;
    this.gain((fresh ? FRESH : worn ? SAME : USED) + bold);
    if (this.fresh >= COMBO && this.tell('NICE MOVES!', SUN)) {
      this.fresh = 0;
      this.gain(5, 'They keep changing it up!');
      this.game.world.arena?.react('felt');
    } else if (worn && moves.slice(-5).length === 5 && moves.slice(-5).every((o) => o === move)) this.tell('TRY A NEW MOVE');
  }

  look() {
    const { chapter, game } = this;
    const foes = game.monsters.filter((m) => m.away <= 0 && m.root.visible && m.sunk < 0.5).map((m) => ({ id: game.monsters.indexOf(m), x: m.hunter.x, z: m.hunter.z, hunts: true, hurt: false, pay: 1, swing: Boolean(m.attack) || m.aims > 0, open: m.opened > 0, strain: null }));
    if (chapter.huge?.alive) foes.push({ id: 'stor', ...(chapter.huge.root?.position ?? game.head), hunts: true, hurt: false, pay: 1.3 });
    return { live: chapter.state === 'slag' && !game.scare && !game.trip, ads: false, state: chapter.state, lives: game.quest.lives, floor: chapter.wave, time: chapter.time, over: false, boss: Boolean(chapter.chief), apes: [game.head], foes };
  }

  update(delta) {
    const { chapter, game } = this;
    this.clock += delta;
    this.booed = Math.max(0, this.booed - delta);
    if (this.news && (this.news.left -= delta) <= 0) this.news = null;
    const look = this.look();
    if (this.ratings === this.own) {
      this.own.even = Math.max(FAIR, Math.min(-FAIR, this.own.even));
      if (Math.abs(this.own.even) < -FAIR) this.own.even = FAIR;
      this.own.watch(delta, look);
    }
    const fighting = look.live && look.foes.length > 0;
    if (fighting && !chapter.entrance?.holding) this.hiding(delta, look);
    if (look.live) this.top = Math.max(this.top, this.heat);
    if (!this.met && chapter.wave === 1 && chapter.state === 'slag' && chapter.time > 3) {
      this.met = true;
      if (this.fame > 30 && this.tell('THEY REMEMBER YOU!', SUN, 3)) chapter.cheer(3);
    }
    if (fighting && this.ready && this.heat >= GIFT) this.give();
    this.fly(delta);
  }

  hiding(delta, { foes }) {
    const { game } = this;
    this.idle += delta;
    const near = Math.min(...foes.map((f) => Math.hypot(f.x - game.head.x, f.z - game.head.z)));
    this.hides = this.idle > IDLE && near > FAR ? this.hides + delta : Math.max(0, this.hides - delta);
    if (this.hides < HIDES) return;
    this.hides = HIDES - AGAIN;
    this.told = -9;
    this.booed = 3;
    this.tell('STOP HIDING!', RED, 2.4);
    this.gain(-7, 'Booo! They are hiding!');
    game.world.arena?.react('tapt');
  }

  // Kan de kaste noe nå?
  get ready() { return this.chapter.wave - this.gave >= EVERY && this.chapter.wave > 1; }

  give() {
    const { chapter, game } = this;
    const { net, wave } = chapter;
    const life = game.quest.lives <= 2 && wave - this.lived >= LIFE && !net.follows; // livene er felles, så bare den som leder, får dem
    const id = life ? undefined : chapter.newSkill();
    if (!life && !id) { this.gave = wave; return; } // du har alt de kan gi
    const { middle } = chapter.band;
    // Det lander et par meter foran deg, og aldri i vannet eller inne i muren.
    const to = new THREE.Vector3(game.forward.x, 0, game.forward.z).normalize();
    const at = new THREE.Vector3(game.head.x, 0, game.head.z).addScaledVector(to, 2.1);
    const out = new THREE.Vector3(at.x - middle, 0, at.z - middle);
    out.setLength(THREE.MathUtils.clamp(out.length(), 3.4, 12));
    at.set(middle + out.x, 0, middle + out.z);
    at.y = game.bane.groundAt(at.x, at.z) + 0.6;
    const from = new THREE.Vector3(middle + 1.18 * out.x * 13.5 / out.length(), 4.6, middle + 1.18 * out.z * 13.5 / out.length());
    const item = game.quest.addItem(life ? 'liv' : 'evne', at, id);
    if (!item) return;
    item.gift = true;
    this.gave = wave;
    if (life) this.lived = wave;
    this.flying.push({ item, from, at, time: 0 });
    if (this.ratings === this.own) this.own.pool -= SPENT;
    this.told = -9;
    this.tell(life ? 'A LIFE FROM THE CROWD!' : 'A GIFT FROM THE CROWD!', SUN, 3);
    chapter.cheer(4);
    game.sound?.from('kast', from.toArray(), { level: 1, reach: 14 });
  }

  fly(delta) {
    for (const f of [...this.flying]) {
      f.time = Math.min(1, f.time + delta / FLIES);
      const { mesh, halo } = f.item;
      if (f.item.taken) { this.flying.splice(this.flying.indexOf(f), 1); continue; }
      f.item.home.lerpVectors(f.from, f.at, f.time).y += 2.4 * Math.sin(Math.PI * f.time);
      mesh.position.copy(f.item.home);
      halo.visible = f.time === 1;
      if (f.time < 1) continue;
      this.flying.splice(this.flying.indexOf(f), 1);
      this.game.world.arena?.crater(f.at.x, f.at.z, 0.35);
      this.game.sound?.from('ping', f.at.toArray(), { level: 1, reach: 8 });
    }
  }
}
