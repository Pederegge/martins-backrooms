// Toppen av trærne i starten av historien. Vennene dine tar deg med opp trappa gjennom løvet, og hodet ditt kommer opp over hele jungelen i solnedgang.
// Dere går over brua til paviljongen og er sammen der et øyeblikk. Så løper de ned til bålet for å lage mat, og da kommer UFO-en.
// Etterpå vil de at du skal slå på den svære gongen, se storgong.js. Det er den UFO-en hører.
// De løper mot deg over brua, og du ser dem bli tatt en for en, før strålen kommer etter deg. Til slutt ser du deg selv utenfra, se hentet.js.
// Dekkene står i toppkart.js, døgnet og lyset i topp.js, og hva UFO-en gjør i ufojakt.js.
import * as THREE from 'three';
import { tell, hush, telling } from './fortell.js';
import { seenTaken } from './hentet.js';
import { embrace, waves } from './leder.js';
import { fetchReel } from './kino.js';
import { ArriveFilm } from './kommer.js';
import { seatOf } from './sitteplass.js';
import { gap } from './smaatt.js';
import { GONG } from './storgong.js';
import { MAIN } from './toppkart.js';
import { TOP as LAST } from './turvei.js';
import { Raid } from './ufojakt.js';
import { ViewFilm } from './utsikt.js';
import { chatter } from './venneprat.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const [, FOOT, DECK, HIGH] = [0, 22, MAIN.h1, MAIN.h0];
const step = (DECK - FOOT) / 4;
// Trappa rundt stammen, hjørne for hjørne, og så over dekket og brua til paviljongen.
const WAY = [
  { x: 53, z: 60.6, h: FOOT }, { x: 53, z: 54, h: FOOT + step }, { x: 60.6, z: 54, h: FOOT + 2 * step }, { x: 60.6, z: 61.5, h: FOOT + 3 * step }, { x: 52.8, z: 61.5, h: DECK },
  { x: 52.8, z: 56, h: DECK }, { x: 56, z: 50, h: DECK }, { x: 56, z: 41, h: (DECK + HIGH) / 2 }, { x: 56, z: 31, h: HIGH }, { x: 56, z: 27, h: HIGH },
];
const [TOP, BRIDGE, HALL] = [4, 6, 9];   // stedene over: oppe på dekket, foran brua, og i paviljongen
export const VIEW = [[54.2, 24.8], [57.9, 24.6], [57, 22.9]]; // der de står i paviljongen
const CAMPFIRE = [[53.4, 51.9], [51.7, 51.2], [53.6, 53.9]]; // og rundt bålet
const RUN = [3, 5.4];
const [LOOKS, HUG, LONGEST] = [6, 4.5, 22]; // sekunder i paviljongen før klemmen, så lenge dere har sammen etterpå, og så lenge det varer uansett
const SETTLES = 1.5;                     // sekunder før de setter seg
const ROUND = [[56.9, 23.4], [60.6, 26], [57, 21.6]]; // der de står rundt gongen: Bo og Pip til venstre, og Kiki til høyre
const [ASKS, BOHITS, SWINGS] = [6.5, 24, 1.1]; // så ofte de lokker deg til gongen, når Bo gjør det selv, og sekundene han bruker på slaget
const [STILL, LIGHT, ASK, RUNS] = [3.4, 5.6, 6.9, 8.6]; // sekunder etter slaget: alt blir stille, det svarer langt borte, vennene spør hva det var, og så løper de. Se gongkall.js
const ASIDE = [[49.6, 60.4], [55.6, 60.2], [50, 58.4]]; // der de venter mens du ser utsikten for første gang
const LOOKING = 3.6;                     // sekunder
const CALLS = { x: 56, z: MAIN.z0 - 0.5 }; // Kiki stopper her ved brua og vinker, så du ser hvor de løp
const [LOST, DROPPED] = [DECK - 4, 1.5];  // er du lavere enn dette så mange sekunder, har du falt ned og flyttes opp igjen
const FAR = { x: 45, z: -80 };            // der svaret kom fra
const EVENING = [4, 0];                  // solnedgangen, se HOURS i toppdogn.js
const [DARK, FAST] = [7, 90];           // og så fort det blir mørkt når den kommer
const [CALLED, FLEES] = [3.2, 3.6];      // sekunder etter at den kommer: vennene roper, og løper mot deg
const SEEN = 3.7;                        // så langt er den kommet når du har sett den utenfra
const EDGE = MAIN.z0 - 1.2;              // lenger ut enn hit kommer du ikke i vinden
const CLEAR = 32.8;                      // her er det bare himmel over deg
const [TURNS, PATIENT] = [5.4, 7];       // fra da av skal du se mot brua, og så lenge venter den på at du snur deg
const HANGS = 12;                        // så mye lavere enn ellers henger skipet, så du ser det fra paviljongen
const CATCHES = { x: 56, y: 37.5 };      // og her ser du deg selv i strålen utenfra
const REACHES = [1.8, 4.2, 6.4];         // så langt fra enden av brua står den første, den andre og den tredje. Den første tas, rett foran deg, og så løper den neste fram
const [WAITS, SPENDS] = [11.5, 4];     // så lenge venter strålen på at de er framme, og så lenge har dere til å se på hverandre
const [REACHING, LIFTS] = [2.8, 0.55];    // sekundene en venn strekker seg mot deg, og farten opp imens
const LOWER = -0.68;                      // og så lavt henger det Mango sier imens
const NEAREST = MAIN.z0 - 1.9;           // de løper av brua og nesten inn til deg
const STAGE = MAIN.z0 - 4.6;               // lenger inne i paviljongen enn dette ser du dem dårlig
const [HELPS, STUCK] = [8, 25];
const [FRONT, SIDE, SHOWN] = [3, 1.3, 3]; // så langt foran deg og til siden for deg går Kiki, og sekundene før Mango gjør det samme
const AIM = 1.1;                         // så fort du hjelpes inn mot midten av brua på skjerm, i meter i sekundet
const smooth = THREE.MathUtils.smoothstep;
// Høyden på brua og dekkene i hver ende av den.
const floorAt = (z) => HIGH + (DECK - HIGH) * THREE.MathUtils.clamp((z - MAIN.z0) / (MAIN.z1 - MAIN.z0), 0, 1);

export class Summit extends Raid {
  // story er veien opp hit, se oase.js. mates er de samme vennene.
  // again er sant når du er ferdig med spillet og slår på gongen en gang til. Da er dere her alt, og den er slått på.
  constructor(chapter, story, { again = false } = {}) {
    const { game, bane, top } = chapter;
    super(game, top.both, { low: HIGH, floor: (x, z) => Math.max(bane.floorFor(x, z, 60), DECK - 3) });
    Object.assign(this, { again, chapter, bane, story, mates: story.mates, part: 'trapp', time: 0, since: 0, at: -1 });
    for (const m of this.mates) m.up = 0;
    if (again) { this.seen = true; this.part = 'gong'; this.ship(); this.rung(); return; }
    bane.raise({ ax: 53.9, az: 54, bx: 53.9, bz: 60.4, lo: FOOT - 0.5, hi: FOOT + 1.6 }); // så du går opp trappa og ikke inn under den
    chapter.gong.easy = true;
    chapter.gong.onHit = () => this.rung();
    top.jump(...EVENING);
    top.hold(true);
    game.sound?.score?.heart?.('tretopp');
  }

  get up() { return DECK - HANGS; }

  get mood() {
    if (this.on) return this.stolen ? { tension: 1, hunted: false, theme: 'tatt' } : { tension: 0.6 * smooth(this.taken, 0, 6), hunted: false, theme: 'ufo' };
    if (!this.chapter.top.out) return { tension: 0.56, heat: 0.8, hunted: false, theme: 'jungel' };
    return { tension: 0, heat: this.part === 'sammen' ? 0 : 1, hunted: false, theme: 'tretopp' };
  }

  // Veien du skal gå over dekket og brua, til merkene i turvei.js.
  get walk() { return this.part === 'bru' ? WAY.slice(Math.max(TOP, this.at), HALL) : null; }

  who(id) { return this.mates.find((m) => m.id === id); }

  next(part) {
    if (this.on) { super.next(part); return; }
    Object.assign(this, { part, since: 0, helped: 0 });
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    if (this.again) game.wordsAt = LOWER; // vennene står rett foran deg, og teksten skal ikke dekke dem
    if (this.on) { this.take(delta); if (this.carried && !this.over) { this.over = true; this.spot.copy(CATCHES); seenTaken(this, floorAt(CATCHES.y), () => this.story.go({ film: 'vindu' })); } return; }
    if (game.trip) return;
    this.since += delta;
    this.fallen(delta);
    this.follow();
    if (this.chapter.top.out && !this.seen) this.emerge();
    this.guide(delta);
    this[this.part](delta);
    if (!this.on) for (const m of [...this.mates]) m.update(delta, game.head, this.lead(m));
  }

  // Hodet ditt er over løvet for første gang.
  emerge() {
    const { game } = this;
    this.seen = true;
    tell(game, 'topp', { mates: this.mates });
    game.shudder?.(0.25, 300);
  }

  // Falt du ned i jungelen, er du oppe igjen etter et øyeblikk.
  fallen(delta) {
    const { game, story, part, at } = this;
    if (part === 'trapp' || story.moving || story.flight) { this.low = 0; return; }
    this.low = game.head.y < LOST ? (this.low ?? 0) + delta : 0;
    if (this.low < DROPPED) return;
    if (this.again) { this.low = 0; this.chapter.top.put(WAY[HALL].x, WAY[HALL].z, 0); return; }
    const i = part === 'bru' ? Math.max(TOP, at) : HALL;
    story.moving = { time: 0, to: WAY[i], see: WAY[i + 1] ?? GONG };
    Object.assign(this, { low: 0, stood: this.time });
  }

  // Hvor langt på veien du er kommet.
  follow() {
    if (this.part === 'trapp') return;
    const { game: { head, low } } = this;
    for (let i = WAY.length - 1; i > this.at; i--) {
      if (gap(head, WAY[i]) > (i ? 2.2 : 1.1) || Math.abs(low - WAY[i].h) > 1.3) continue;
      Object.assign(this, { at: i, stood: this.time });
      this.helped = 0;
      break;
    }
    const waited = this.time - (this.stood ??= this.time);
    if (this.part !== 'bru' || this.at >= HALL) return;
    if (waited > HELPS * ((this.helped ?? 0) + 1) && (this.told ?? 0) < 2 && !telling(this.game)) { this.helped = (this.helped ?? 0) + 1; this.told = (this.told ?? 0) + 1; const m = this.who(PIP); if (m) chatter(this.game, m, 'kom'); this.game.say('Over the bridge!', 3); }
    if (waited > STUCK && !this.story.moving) { this.story.moving = { time: 0, to: WAY[this.at + 1], see: WAY[Math.min(HALL, this.at + 2)] }; this.stood = this.time; }
  }

  // Ligger neste trapp utenfor det du ser, flyr Mango inn i kanten av bildet og drar blikket ditt rundt.
  greet(to) {
    const { game, game: { head, forward } } = this;
    const facing = Math.atan2(forward.x, forward.z);
    const off = Math.atan2(to.x - head.x, to.z - head.z) - facing;
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(turn) < 0.5 || gap(head, to) < 0.6) return;
    const at = facing + Math.sign(turn) * 0.38;
    game.beckon = (this.lure ??= new THREE.Vector3()).set(head.x + 1.7 * Math.sin(at), head.y - 0.1, head.z + 1.7 * Math.cos(at));
  }

  // Mango flyr foran når du blir stående, og på skjerm hjelpes du inn på brua når du er på vei mot den.
  guide(delta) {
    const { game, game: { head, forward, inVR }, story, part, at, time } = this;
    const on = part === 'bru' && at < HALL;
    if (on && time - this.stood > SHOWN && !story.moving) { story.leads(WAY[at + 1]); this.greet(WAY[at + 1]); } else game.beckon = null;
    const off = 56 - head.x;
    if (part !== 'bru' || inVR || story.pace < 0.5 || forward.z > -0.4 || head.z < MAIN.z1 - 0.5 || head.z > MAIN.z1 + 4.5 || Math.abs(off) > 4) return;
    game.body.position.x += Math.sign(off) * Math.min(Math.abs(off), AIM * delta);
    game.body.updateMatrixWorld(true);
    head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  // Sprettene opp gjennom løvet styres av oase.js. Så går dere over brua til paviljongen.
  trapp() { const { story } = this; if (story.stop === LAST && !story.flight) { Object.assign(this, { at: TOP, stood: this.time }); this.next('bru'); } }

  bru() {
    const { head } = this.game;
    if (head.z < MAIN.z0 - 2.8 && Math.abs(this.game.head.y - 0.75 - HIGH) < 1.5) { this.next('sammen'); this.ship(); this.views(); }
  }

  // Du ser hele jungelen, og deg selv i den, og så står du der igjen.
  views() {
    const { game, chapter: { top }, mates } = this;
    for (const m of mates) m.leave();
    game.quest.finale = new ViewFilm(game, top, mates, () => {
      for (const m of mates) Object.assign(m.chimp, { ...seatOf(m), ground: HIGH });
      game.trip = null;
      game.arrive(true);
    });
  }

  // Dere er sammen og ser utover. Så er det Pip som gir deg en klem.
  sammen() {
    const { game, story: { cuddle }, since } = this;
    const pip = this.who(PIP);
    if (this.mates.some((m) => m.chimp.ground < DECK - 4) && since > 3) for (const m of this.mates) if (m.chimp.ground < DECK - 4) this.fetch(m);
    if (since > LOOKS && !this.sent && telling(game) !== 'topp') { this.sent = since; if (pip) embrace(cuddle, pip, () => { this.hugged ??= this.since; tell(game, 'klem', { mates: this.mates }); }); }
    if (this.sent && this.hugged === undefined && since > this.sent + 9) { this.hugged = since; tell(game, 'klem', { mates: this.mates }); }
    if (since < LONGEST && !(this.hugged !== undefined && since > this.hugged + HUG)) return;
    pip?.leave();
    this.next('gong');
  }

  // Alle vil at du skal slå på gongen. Venter du lenge, slår Bo på den selv.
  gong(delta) {
    const { game, chapter: { gong }, story } = this;
    gong.wanted = this.bo === undefined;
    this.asked = (this.asked ?? 0.4) - delta;
    if (this.asked <= 0 && this.bo === undefined) {
      const n = this.asks = (this.asks ?? 0) + 1;
      this.asked = ASKS;
      const m = this.who([KIKI, BO, PIP][(n - 1) % 3]);
      if (m) { chatter(game, m, n % 2 ? 'latter' : 'kom'); m.leave(); }
      game.say(['The big gong!\nHit it!', 'Hit the gong!', 'Come on! Hit it!', 'Bo wants to do it!'][Math.min(n - 1, 3)], 3.2);
    }
    if (this.since > 3) { story.leads({ x: GONG.x - 0.8, z: GONG.z + 1.2, h: GONG.h + 1.2 }); this.greet(GONG); }
    if (this.since < BOHITS) return;
    const bo = this.who(BO);
    this.bo = (this.bo ?? -delta) + delta;
    if (this.bo > SWINGS || !bo) gong.hit(1, bo ?? 'vinden');
  }

  // Noen slo på gongen. Vennene jubler, men så blir det helt stille, og noe langt borte svarer.
  rung() {
    if (this.on || !['sammen', 'gong'].includes(this.part)) return;
    const { game, chapter: { gong } } = this;
    gong.wanted = false;
    game.beckon = null;
    for (const m of this.mates) m.leave();
    hush(game);
    this.next('svar');
    const kiki = this.who(KIKI);
    if (kiki) chatter(game, kiki, 'latter');
  }

  svar() {
    const { game, since, chapter: { top } } = this;
    if (since > LIGHT && !this.answered) { this.answered = true; top.hold(false); top.rush(DARK, FAST / 3); }
    if (since > ASK && !this.wonders) { this.wonders = true; game.say(this.again ? 'Here we go again!' : 'What was that?', this.again ? 3 : 2); const pip = this.who(PIP); if (pip) chatter(game, pip, 'hjelp'); }
    if (since < RUNS) return;
    this.next('mat');
    if (!this.again) game.say('Run!', 2);
  }

  // De løper over brua og ned til bålet. Når de er nesten nede, kommer den.
  mat(delta) {
    const down = this.mates.every((m) => m.id === KIKI || m.z > MAIN.z1 - 3);
    this.look(delta, { x: CALLS.x, y: HIGH + 1, z: CALLS.z });
    this.greet(CALLS);
    const kiki = this.who(KIKI);
    if (kiki) this.light(kiki, 1.6 * smooth(this.since, 0, 1));
    if (!this.chapter.gong.answered) return;
    if ((down && this.since > 2.5) || this.since > 7 || this.game.head.z > EDGE + 2) this.begin();
  }

  // Dit hver av dem skal nå.
  lead(m) {
    const { part, at, story, since } = this;
    if (['seek', 'arc'].includes(m.act?.name)) return null;
    if (part === 'gong') {
      const [x, z] = ROUND[m.id];
      if (m.id === BO && this.bo !== undefined) return { x: GONG.x - 0.5, z: GONG.z + 0.75, close: 0.3, speed: 5, act: 'reach', more: { from: { x: GONG.x, z: GONG.z, y: GONG.h + 2 }, to: { x: GONG.x, y: GONG.h + 1.5, z: GONG.z } } };
      return { x, z, close: 0.35, speed: 3.6, act: Math.sin(this.time * 1.1 + 2 * m.id) > 0.2 ? 'beckon' : 'hop' };
    }
    if (part === 'svar') {
      if (since < STILL) return { x: m.x, z: m.z, act: 'hop' };
      return { x: m.x, z: m.z, act: since < LIGHT ? 'sit' : 'reach', more: { from: { x: FAR.x, z: FAR.z, y: HIGH + 30 }, to: { x: FAR.x, y: HIGH + 1, z: FAR.z } } };
    }
    if (part === 'mat') {
      if (since < 0.35 * m.id) return { x: m.x, z: m.z, act: 'cower' };
      if (m.id === KIKI && Math.abs(m.z - CALLS.z) < 0.8 && Math.abs(m.x - CALLS.x) < 1) return { x: m.x, z: m.z, act: 'beckon' };
      return this.down(m, m.id === KIKI ? [CALLS.x, CALLS.z] : CAMPFIRE[m.id], 5.2);
    }
    const speed = RUN[0] + (RUN[1] - RUN[0]) * smooth(story.pace, 0.4, 3);
    if (part === 'sammen' && since > SETTLES) { const at = seatOf(m); return { ...at, close: 0.5, speed: 3.4, act: 'lounge', more: { at: { ...at, h: HIGH } } }; } // i saccosekkene, og din er ledig
    if (part === 'sammen') { const [x, z] = VIEW[m.id]; return { x, z, close: 0.4, speed: 3.4, act: 'hop' }; }
    if (m.leg < LAST || part === 'trapp') return story.lead(m); // på vei opp ennå
    m.up = Math.max(m.up, TOP);
    if (this.since < LOOKING) { const [x, z] = ASIDE[m.id]; return { x, z, close: 0.4, speed: 4.4, act: 'hop' }; }
    if (m.id === KIKI && at < BRIDGE - 1 && gap(m, this.game.head) < 9 && Math.abs(m.chimp.ground - this.game.low) < 5) return this.first(m, speed);
    const ahead = at >= BRIDGE - 1 ? HALL : at + (m.id === KIKI ? 1 : 2); // brua er smal, så de løper over før deg og venter på den andre siden
    const goal = WAY[Math.min(m.up, ahead)];
    if (m.up <= ahead && gap(m, goal) < 1) { if (m.up < HALL) m.up++; else return { x: VIEW[m.id][0], z: VIEW[m.id][1], close: 0.4, speed: 3.4, act: waves(this.time, m.id, story.pace) }; }
    if (m.up > ahead) return { x: m.x, z: m.z, act: waves(this.time, m.id, story.pace) };
    return { x: goal.x + 0.35 * (m.id - 1), z: goal.z, close: 0.5, speed: Math.max(speed, gap(m, this.game.head) < 3 ? 4.4 : 3.2) };
  }

  // Kiki går foran deg bort til brua, litt til siden, så hun ikke sperrer veien. Hun vinker bare når du stopper.
  first(m, speed) {
    const { head } = this.game;
    const to = WAY[Math.min(HALL, this.at + 1)];
    const far = gap(head, to);
    const k = Math.min(1, FRONT / Math.max(far, 0.1));
    const [dx, dz] = [(to.x - head.x) / Math.max(far, 0.1), (to.z - head.z) / Math.max(far, 0.1)];
    const spot = { x: head.x + (to.x - head.x) * k + SIDE * dz, z: Math.max(MAIN.z1 + 0.6, head.z + (to.z - head.z) * k - SIDE * dx) };
    m.up = Math.max(m.up, Math.min(HALL, this.at + 1));
    return { ...spot, close: 0.5, speed: Math.max(speed, 4.2), act: waves(this.time, 0, this.story.pace) };
  }

  // Henger en igjen langt nede, kommer den opp trappa bak deg, der du ikke ser det.
  fetch(m) {
    m.leave();
    Object.assign(m.chimp, { x: 56, z: MAIN.z1 - 4, ground: floorAt(MAIN.z1 - 4) });
    m.up = HALL - 1;
  }

  // Ned til bålet eller opp igjen over brua: først til midten av den, så de ikke leter langs rekkverket. Står du i veien, hopper de over deg.
  down(m, [x, z], speed, more = {}) {
    const { head } = this.game;
    const on = Math.sign(z - m.z);
    if (gap(m, head) < 2 && (head.z - m.z) * on > 0.3 && Math.abs(z - m.z) > 3.5 && Math.abs(m.x - head.x) < 1.4) {
      const hall = head.z < MAIN.z0 - 2; // inne i paviljongen er det plass til siden, på brua er det ikke
      const to = { x: (hall ? head.x : 56) + 0.3 * (m.id - 1), z: head.z + 1.9 * on };
      m.begin('arc', { length: Infinity, to: { ...to, h: floorAt(to.z) } });
      return null;
    }
    if (m.z < MAIN.z0 && z > MAIN.z0 && Math.abs(m.x - 56) > 0.5) return { x: 56, z: MAIN.z0 - 0.7, close: 0.2, speed };
    if (m.z > MAIN.z1 && z < MAIN.z1 && Math.abs(m.x - 56) > 0.5) return { x: 56, z: MAIN.z1 + 0.9, close: 0.2, speed };
    return { x, z, close: 0.4, speed, ...more };
  }

  begin() {
    if (!this.again) fetchReel('hentet');
    const { game, chapter: { top } } = this;
    this.edge = Math.max(EDGE, game.head.z + 0.6);
    this.nearest = NEAREST;
    this.start();
    this.chapter.gong.hush();
    this.spot.set(56, 54);
    top.hold(false);
    if (!this.answered) top.rush(DARK, FAST); // etter gongen er det alt på vei til å bli mørkt
    hush(game);
    if (!this.again) tell(game, 'ufo', { mates: this.mates }); // andre gangen vet alle hva det er
    game.sound?.once('torden');
    game.sound?.from('vinger', [game.head.x + 5, game.head.y + 4, game.head.z - 5], { reach: 8 });
    if (!this.again) this.arrives();
  }

  // Du ser den komme utenfra, og så er du tilbake der du sto, med vennene på vei mot deg.
  arrives() {
    const { game } = this;
    this.ufo.ufo.visible = true;
    game.quest.finale = new ArriveFilm(this, { fires: CAMPFIRE, floor: floorAt, deck: DECK, near: { x: 48, z: 58.5 } }, () => {
      this.taken = SEEN;
      for (const m of this.mates) { const [x, z] = CAMPFIRE[m.id]; Object.assign(m.chimp, { x, z, ground: DECK }); }
      game.trip = null;
      game.arrive(true);
    });
  }

  // Den kommer rett over bålet, og ikke bak deg.
  comes(delta) {
    const { game, taken } = this;
    if (taken > TURNS && !this.watching) {
      // I brillene kan du stå og se utover når den kommer. Da venter den til du har snudd deg.
      this.watching = !game.inVR || game.forward.z > 0.35 * Math.hypot(game.forward.x, game.forward.z);
      // Mango flyr inn i kanten av bildet og drar blikket med seg. Står du likevel og ser feil vei, snus du i et blunk, så ingen går glipp av det.
      if (this.watching) this.game.beckon = null; else this.greet({ x: 56, z: 46 });
      if (!this.watching && taken > TURNS + PATIENT) { this.game.turnBody(Math.PI - Math.atan2(-this.game.forward.x, -this.game.forward.z)); this.watching = true; this.game.beckon = null; }
      if (!this.watching && !this.called && taken > TURNS + 0.6) { this.called = true; game.say('Behind you!', 2.5); const kiki = this.who(KIKI); if (kiki) chatter(game, kiki, 'hjelp'); }
    }
    if (taken < 7.2 || (!this.watching && taken < 7.2 + PATIENT)) return;
    if (taken < WAITS && this.mates.some((m) => !m.flight || gap(m, m.flight) > 0.9)) { this.toward({ x: 56, z: 46 }, 1.6, delta); return; }
    this.game.sound?.once('straale');
    this.game.shudder?.(0.5, 200);
    super.next('snatches');
  }

  // Vennene ser den, og så løper de mot deg.
  escape(delta) {
    const { taken, mates, game } = this;
    if (taken < FLEES) {
      for (const m of mates) { const [x, z] = CAMPFIRE[m.id]; m.update(delta, game.head, taken < 1.5 && m.id !== KIKI ? this.down(m, [x, z], 5) : { x: m.x, z: m.z, act: 'cower' }); }
      if (taken > CALLED && !this.cried) { this.cried = true; const pip = this.who(PIP); if (pip) chatter(game, pip, 'hjelp'); }
      return null;
    }
    this.nearest = Math.max(this.nearest, Math.min(game.head.z + 1.4, this.edge)); // de vil helt bort til deg
    const row = mates.filter((m) => m.risen === undefined).sort((a, b) => a.id - b.id);
    for (const [n, m] of row.entries()) {
      this.light(m, Math.max(m.id === KIKI ? 1.2 : 0, 0.55 * smooth(taken, 7.2, 8.4))); // Kiki sitter nærmest og skal synes hele tiden
      if (m.act?.name === 'arc') continue;
      m.flight = this.down(m, [56 + 0.4 * (m.id - 1), this.nearest + REACHES[n]], 5.6 - 0.5 * n, { act: ['shield', 'cower', 'reach'][m.id], more: { from: { x: this.spot.x, z: this.spot.y, y: m.chimp.ground + 5 }, to: game.head } }) ?? m.flight;
    }
    super.escape(delta);
    return row.find((m) => m.risen === undefined) ?? null;
  }

  refuge(m) { return m.flight; }

  // Bo er mørk og trenger lys fra din side. De to andre er lyse, og blir ellers helt hvite.
  light(m, much) { super.light(m, much * (m.id === BO ? 0.85 : 0.25)); }

  // Først henger de i lyset og strekker seg mot deg, så går det fort.
  rise(m, delta) {
    const { chimp, risen } = m;
    const { head } = this.game;
    const gone = Math.max(0, risen - REACHING);
    chimp.ground += delta * (LIFTS + 11 * gone);
    const off = Math.atan2(head.x - chimp.x, head.z - chimp.z) - chimp.heading;
    chimp.heading += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 6);
    const arm = (s) => m.at(0.46 * s, 0.72 + 0.07 * Math.sin(risen * 9 + 2 * s), 0.5);
    chimp.update(delta, head, { hands: { L: arm(1), R: arm(-1) }, mood: 'horror' });
  }

  get spends() { return SPENDS; }

  get last() { return 5 * SPENDS; }

  // Den som er kommet nærmest deg tas, og hver gang ser du på den som er igjen.
  snatches(delta, prey) {
    const before = this.mates.filter((m) => m.risen !== undefined).length;
    super.snatches(delta, prey);
    if (this.mates.filter((m) => m.risen !== undefined).length > before) {
      this.stolen = (this.stolen ?? 0) + 1;
      hush(this.game);
      chatter(this.game, prey, 'hjelp');
      const text = `${prey.who.name}!`;
      if (this.game.mate) this.game.mate.must = text;
      this.game.say(text, 1.4);
    }
  }

  // Vinden fra skipet holder deg igjen.
  stumble(delta) {
    const { game } = this;
    if (game.head.z > this.edge && this.phase !== 'hunts' && this.phase !== 'lifts' && !game.trip) {
      const back = Math.min(game.head.z - this.edge, 4 * delta);
      game.body.position.z -= back;
      game.body.updateMatrixWorld(true);
      game.head.setFromMatrixPosition(game.camera.matrixWorld);
      this.gust = (this.gust ?? 0) - delta;
      if (this.gust < 0) { this.gust = 1.4; game.shudder?.(0.5, 200); game.sound?.from('susing', [game.head.x, game.head.y, game.head.z + 2], { level: 1.2, reach: 5 }); this.chapter.top.look.bits.burst({ x: game.head.x, y: game.head.y - 0.4, z: game.head.z + 1.2 }, 16, 0.8, 1.2); }
    }
    // På skjerm trekkes du ut mot brua, så du ser hvem det er. I brillene flyttes du aldri uten at du vil det selv.
    const far = STAGE - game.head.z;
    if (!game.inVR && far > 0 && !game.trip && ['comes', 'snatches'].includes(this.phase)) {
      game.body.position.z += Math.min(far, 1.4 * delta);
      game.body.position.x += Math.max(-1, Math.min(1, 56 - game.head.x)) * Math.min(1, delta);
      game.body.updateMatrixWorld(true);
      game.head.setFromMatrixPosition(game.camera.matrixWorld);
    }
    super.stumble(delta);
  }

  // Taket på paviljongen er over deg, så strålen drar deg ut på brua før det går rett opp.
  draw(delta) {
    const { game } = this;
    const want = CLEAR - game.head.z;
    if (want > 0) game.body.position.z += Math.min(want, 3.6 * delta);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  take(delta) {
    super.take(delta);
    if (this.game.trip) return;
    const { spot, phase, mates } = this;
    this.game.wordsAt = this.again || phase === 'snatches' ? LOWER : undefined; // Mango skal ikke stå foran den som blir tatt
    const risen = mates.filter((m) => m.risen !== undefined && m.risen < REACHING + 0.7).sort((a, b) => a.risen - b.risen)[0]; // den siste som ble tatt
    if (phase === 'comes') this.look(delta, { x: 56, y: DECK + 3 + 7 * smooth(this.taken, 3, 7) * (1 - smooth(this.taken, 7.2, 8)), z: 50 });
    else if (risen) this.look(delta, { x: risen.x, y: Math.min(risen.chimp.ground + 0.6, HIGH + 2.4), z: risen.z });
    else if (phase === 'snatches') this.look(delta, { x: spot.x, y: DECK + 3, z: spot.y });
  }

  // På skjerm snus blikket mykt mot det som skjer. I brillene er det lyden som viser vei.
  look(delta, at) {
    const { game: { camera, head, forward, inVR }, game } = this;
    if (inVR) return;
    const off = Math.atan2(-(at.x - head.x), -(at.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    const quick = Math.min(1, delta * 2.6);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * quick);
    const up = Math.atan2(at.y - head.y, Math.hypot(at.x - head.x, at.z - head.z));
    camera.rotation.x += (THREE.MathUtils.clamp(up, -0.6, 0.75) - camera.rotation.x) * quick;
  }
}
