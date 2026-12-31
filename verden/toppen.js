// Toppen av trærne i starten av historien. Vennene dine tar deg med opp trappa gjennom løvet, og hodet ditt kommer opp over hele jungelen i solnedgang.
// Dere går over brua til paviljongen og er sammen der et øyeblikk. Så løper de ned til bålet for å lage mat, og da kommer UFO-en.
// Så blir det mørkt et øyeblikk, og der står den svære gongen, som ikke var der før. De går bort og lurer på den, Bo pirker borti den, og Pip finner kølla og gir den til deg.
// Du slår, se storgong.js. Det er den UFO-en hører, men det er det ingen som sier.
// De løper mot deg over brua og roper, og så prøver dere å stikke av sammen, ned den lange brua mot vest. Strålen er rett bak dere,
// og du ser dem bli tatt en for en foran deg, før den kommer etter deg. Til slutt ser du deg selv utenfra, se hentet.js.
// Dekkene står i toppkart.js, døgnet og lyset i topp.js, og hva UFO-en gjør i ufojakt.js.
import * as THREE from 'three';
import { tell, hush, telling } from './fortell.js';
import { seenTaken } from './hentet.js';
import { embrace, waves } from './leder.js';
import { ArriveFilm } from './kommer.js';
import { FACING, MIDDLE as PLACE, seatOf } from './sitteplass.js';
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
const [ASKS, BOHITS, SWINGS] = [6.5, 20, 1.1]; // så ofte de lokker deg til gongen, når Bo gjør det selv etter at du fikk kølla, og sekundene han bruker på slaget
const [WHAT, POKES, SHOCK, FINDS] = [3.2, 5.2, 1, 7.4]; // sekunder de har sett på den: Bo spør, han pirker borti den, så lenge skvetter de, og Pip finner kølla
const [FETCHED, OFFERS, HANDED] = [3.5, 2.6, 7]; // så lenge leter Pip høyst, og så lenge holder Pip den fram før den havner i hånden din, på skjerm og i brillene
const TOOK = 12;                         // og så lenge går det høyst fra Pip fant den, uansett hvor du er
const ASLANT = 0.3;                      // så langt til siden for gongen, i radianer
const ARM = 1.75;                        // så nær deg stopper Pip, og så kommer Pip det siste skrittet mens kølla holdes fram
const LOST_IT = 0.4;                     // sekunder etter klemmen: da blir det mørkt, og gongen står der når det blir lyst
const V = (...a) => new THREE.Vector3(...a);
const PEG = { x: GONG.x - 1.5 * Math.cos(GONG.turn) + 0.75 * Math.sin(GONG.turn), z: GONG.z + 1.5 * Math.sin(GONG.turn) + 0.75 * Math.cos(GONG.turn) }; // foran kroken der kølla henger
const BEFORE = { x: GONG.x + 2.5 * Math.sin(GONG.turn), z: GONG.z + 2.5 * Math.cos(GONG.turn), h: GONG.h }; // foran den, med plass til å slå
const [STILL, LIGHT, ASK, RUNS] = [3.4, 5.6, 6.9, 8.6]; // sekunder etter slaget: alt blir stille, det svarer langt borte, vennene spør hva det var, og så løper de. Se gongkall.js
const ASIDE = [[49.6, 60.4], [55.6, 60.2], [50, 58.4]]; // der de venter mens du ser utsikten for første gang
const LOOKING = 3.6;                     // sekunder
const CALLS = { x: 56, z: MAIN.z0 - 0.5 }; // Kiki stopper her ved brua og vinker, så du ser hvor de løp
const DROPS = DECK - 1;                 // og faller du mens den er her, tar den deg i lufta
const [LOST, DROPPED] = [DECK - 4, 1.5];  // er du lavere enn dette så mange sekunder, har du falt ned og flyttes opp igjen
const FAR = { x: 45, z: -80 };            // der svaret kom fra
const EVENING = [4, 0];                  // solnedgangen, se HOURS i toppdogn.js
const [DARK, FAST] = [7, 90];           // og så fort det blir mørkt når den kommer
const SEEN = 3.7;                        // så langt er den kommet når du har sett den utenfra
const EDGE = MAIN.z0 - 1.2;              // lenger ut enn hit kommer du ikke i vinden
const CLEAR = 32.8;                      // her er det bare himmel over deg
const TURNS = 5;                         // så lenge ser du på skipet, og så ser du dit dere skal løpe
const HANGS = 12;                        // så mye lavere enn ellers henger skipet, så du ser det fra paviljongen
const CATCHES = { x: 56, y: 37.5 };      // og her ser du deg selv i strålen utenfra
// Veien dere flykter: fra brua gjennom paviljongen, ned den lange brua mot vest, over dekket der og videre ned til det neste.
const FLIGHT = [[56, 38], [55.8, 31.5], [50.5, 26.6], [47.6, 26], [30.2, 26], [26, 29], [25, 33.4], [25, 52.6], [25, 58]].map(([x, z]) => ({ x, z }));
FLIGHT.forEach((p, i) => { p.far = i ? FLIGHT[i - 1].far + gap(p, FLIGHT[i - 1]) : 0; });
const BRINK = FLIGHT[3].far;             // her begynner brua ned
const AHEADS = [7.4, 5.8, 4.4];            // så langt foran deg løper Bo, Kiki og Pip. Den fremste tas først, så du ser det, og Pip til slutt
const GUSTS = 3.6;                       // nærmere lyset enn dette kommer du ikke mens det holder en av dem
const [SPRINT, CHASE] = [8, 6.2];        // så fort løper de, og så fort kommer strålen etter, i meter i sekundet
const BACK = 7;                          // og så langt bak deg er den til den slår til
const LEADS = 5;                          // så langt foran deg er Bo før den slår til
const PATIENT = 8.6;                     // står du og ser feil vei så lenge, snus du dit vennene er
const [CLIMBS, WAITS, SPENDS] = [4, 11, 1.15]; // så langt må du ha løpt før den slår til, så lenge venter den likevel, og så lenge har dere til å se på hverandre
const [REACHING, LIFTS] = [0.75, 0.8];    // sekundene en venn strekker seg mot deg, og farten opp imens
const DRAGS = 2.2;                       // på skjerm bæres du framover så fort om du ikke løper selv
const LOWER = -0.68;                      // og så lavt henger det Mango sier imens
const [HELPS, STUCK] = [8, 25];
const [FRONT, SIDE, SHOWN] = [3, 1.3, 3]; // så langt foran deg og til siden for deg går Kiki, og sekundene før Mango gjør det samme
const AIM = 1.1;                         // så fort du hjelpes inn mot midten av brua på skjerm, i meter i sekundet
const smooth = THREE.MathUtils.smoothstep;
// Høyden på brua og dekkene i hver ende av den.
const floorAt = (z) => HIGH + (DECK - HIGH) * THREE.MathUtils.clamp((z - MAIN.z0) / (MAIN.z1 - MAIN.z0), 0, 1);

export class Summit extends Raid {
  // story er veien opp hit, se oase.js. mates er de samme vennene.
  constructor(chapter, story) {
    const { game, bane, top } = chapter;
    super(game, top.both, { low: HIGH, floor: (x, z) => Math.max(bane.floorFor(x, z, 60), DECK - 3) });
    Object.assign(this, { chapter, bane, story, mates: story.mates, part: 'trapp', time: 0, since: 0, at: -1 });
    for (const m of this.mates) m.up = 0;
    bane.raise({ ax: 53.9, az: 54, bx: 53.9, bz: 60.4, lo: FOOT - 0.5, hi: FOOT + 1.6 }); // så du går opp trappa og ikke inn under den
    chapter.gong.easy = true;
    chapter.gong.show(false); // den kommer mens det er mørkt, se gong()
    chapter.gong.onHit = (force) => { if (force > 0.5) this.rung(); };
    top.jump(...EVENING);
    top.hold(true);
    for (const theme of ['tretopp', 'ufo']) game.sound?.score?.heart?.(theme);
  }

  get up() { return DECK - HANGS; }

  get mood() {
    if (this.on) return this.stolen ? { tension: 1, hunted: false, theme: 'tatt' } : { tension: 0.6 * smooth(this.taken, 0, 6), hunted: false, theme: 'ufo' };
    if (['svar', 'mat'].includes(this.part)) return { tension: 0, hunted: false, theme: 'ufo' }; // fra slaget på gongen, så det aldri er helt stille før den kommer
    if (!this.chapter.top.out) return { tension: 0.56, heat: 0.8, hunted: false, theme: 'jungel' };
    return { tension: 0, heat: this.part === 'sammen' ? 0 : 1, hunted: false, theme: 'tretopp' };
  }

  // Veien du skal gå over dekket og brua, til merkene i turvei.js.
  // Når dere stikker av, viser de veien ned brua.
  get walk() {
    if (this.on) return this.ran === undefined || !['comes', 'snatches'].includes(this.phase) || this.game.trip ? null : [2, 5, 9, 13, 17].map((d) => { const p = this.point(this.ran + d); return { ...p, h: this.floor(p.x, p.z) }; });
    return this.part === 'bru' ? WAY.slice(Math.max(TOP, this.at), HALL) : null;
  }

  // Stedet så mange meter ut på veien dere flykter.
  point(far) {
    const i = Math.max(1, FLIGHT.findIndex((p) => p.far >= far));
    const [a, b] = far >= FLIGHT.at(-1).far ? [FLIGHT.at(-1), FLIGHT.at(-1)] : [FLIGHT[i - 1], FLIGHT[i]];
    const k = a === b ? 0 : Math.max(0, (far - a.far) / (b.far - a.far));
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k };
  }

  // Og hvor langt ut på den dette er.
  along(at) {
    let [best, far] = [0, Infinity];
    for (let i = 1; i < FLIGHT.length; i++) {
      const [a, b] = [FLIGHT[i - 1], FLIGHT[i]];
      const long = b.far - a.far;
      const k = THREE.MathUtils.clamp(((at.x - a.x) * (b.x - a.x) + (at.z - a.z) * (b.z - a.z)) / long ** 2, 0, 1);
      const d = Math.hypot(a.x + (b.x - a.x) * k - at.x, a.z + (b.z - a.z) * k - at.z);
      if (d < far - 0.01) [best, far] = [a.far + k * long, d];
    }
    return best;
  }

  who(id) { return this.mates.find((m) => m.id === id); }

  next(part) {
    if (this.on) { super.next(part); return; }
    Object.assign(this, { part, since: 0, helped: 0 });
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    if (this.on) { this.take(delta); if (this.carried && !this.over) { this.over = true; this.spot.copy(CATCHES); seenTaken(this, floorAt(CATCHES.y), () => this.story.go({ film: 'vindu', marched: true })); } return; }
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
      for (const m of mates) Object.assign(m.chimp, { ...seatOf(m), ground: HIGH, heading: FACING });
      top.put(PLACE.x, PLACE.z, 2 - (FACING * 2) / Math.PI); // alle sitter der de satt i det siste bildet, også du
      this.since = SETTLES + 0.01;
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

  // Det første de sier om den.
  notice() {
    const kiki = this.who(KIKI);
    this.wonders = 0;
    if (kiki) chatter(this.game, kiki, 'undring');
  }

  // Gongen var der ikke før. De går bort og lurer på den, og så får du kølla av Pip. Venter du lenge etter det, slår Bo på den selv.
  gong(delta) {
    const { game, chapter: { gong }, story } = this;
    const { mallet } = gong;
    // Det blir mørkt et øyeblikk, og så står du foran den. Sto den der hele tiden, gikk du forbi den, så på utsikten og gikk tilbake (Peder 31.12.2026).
    if (this.since > LOST_IT && !this.shown) {
      this.shown = true;
      story.moving = { time: 0, to: BEFORE, see: GONG, say: "That wasn't here\nbefore!", then: () => {
        gong.show(true);
        gong.hit(0.12, 'vinden'); // så vidt en summing, så man skjønner at det er noe med den
        for (const m of this.mates) { const [x, z] = ROUND[m.id]; Object.assign(m.chimp, { x: x + 0.5, z: z + 0.9, ground: GONG.h }); m.leave(); }
        this.notice();
      } };
    }
    if (this.since > 3) { story.leads({ x: GONG.x - 0.8, z: GONG.z + 1.2, h: GONG.h + 1.2 }); this.greet(GONG); }
    if (this.wonders === undefined || story.moving) return;
    const was = this.wonders;
    this.wonders += delta;
    const now = (t) => was < t && this.wonders >= t;
    const bo = this.who(BO);
    if (mallet.held) this.mine ??= 0;
    if (this.mine === undefined) {
      if (now(WHAT)) { game.say('What is it?', 2.2, 'bo'); if (bo) chatter(game, bo, 'undring'); }
      if (now(POKES)) gong.hit(0.3, bo ?? 'vinden');
      if (now(POKES + SHOCK)) { const kiki = this.who(KIKI); if (kiki) chatter(game, kiki, 'latter'); }
      if (this.wonders > FINDS) this.bring(delta);
      return;
    }
    this.mine += delta;
    gong.offered = false;
    gong.wanted = this.bo === undefined;
    this.asked = (this.asked ?? 1) - delta;
    if (this.asked <= 0 && this.bo === undefined) {
      const n = this.asks = (this.asks ?? 0) + 1;
      this.asked = ASKS;
      const m = this.who([BO, KIKI, PIP][(n - 1) % 3]);
      if (m) { chatter(game, m, n % 2 ? 'latter' : 'kom'); m.leave(); }
      game.say(...[['Hit it!', 2.4, 'bo'], ['Go on, Ace!\nHit it!', 2.8, 'kiki'], ['Bo wants to do it!', 2.8, 'pip']][Math.min(n - 1, 2)]);
    }
    if (this.mine < BOHITS) return;
    this.bo = (this.bo ?? -delta) + delta;
    if (this.bo > SWINGS || !bo) gong.hit(1, bo ?? 'vinden');
  }

  // Pip henter kølla på kroken, går bort til deg og holder den fram.
  bring(delta) {
    const { game, chapter: { gong } } = this;
    const { mallet } = gong;
    const pip = this.who(PIP);
    this.looked = (this.looked ?? 0) + delta;
    if (this.looked > TOOK || !pip) { mallet.take(); return; }
    if (mallet.state === 'krok') {
      if (gap(pip, PEG) < 0.55 || this.looked > FETCHED) mallet.carry(() => this.carries(pip));
      return;
    }
    if (pip.act?.name !== 'offer') return;
    this.shows = (this.shows ?? 0) + delta;
    if (this.shows > 0.4 && !gong.offered) { gong.offered = true; game.say('Here. You do it.', 2.8, 'pip'); chatter(game, pip, 'kom'); }
    if (!gong.offered) return;
    const { inVR } = game;
    const hands = inVR ? Object.entries(game.hands()).filter(([, h]) => h) : [];
    const near = hands.find(([, h]) => mallet.reaches(h));
    if (near) mallet.take(near[0]);
    else if (this.shows > (inVR ? HANDED : OFFERS)) mallet.take(hands.some(([side]) => side === 'R') || !hands.length ? 'R' : hands[0][0]);
  }

  // Pip har den i beltet på ryggen på veien, for hendene trengs til å gå på. Så tar Pip den fram, litt på skrå så den ikke dekker ansiktet.
  carries(pip) {
    const slant = (out, ahead) => pip.at(-out, 1, ahead).sub(pip.at(0, 0, 0)).normalize();
    const belt = { at: pip.at(0.1, 0.34, -0.2), way: slant(0.45, -0.3) };
    const { act } = pip;
    if (act?.name !== 'offer' || !act.palm) return belt;
    const k = smooth(act.time, 0.1, 0.5);
    const way = act.stick = belt.way.lerp(slant(0.3, 0.1), k).normalize(); // og hånda lukker seg rundt den, se offer i apeliv.js
    return { at: belt.at.lerp(act.palm, k), way };
  }

  // Hva hver av dem gjør mens de lurer på den.
  wonder(m) {
    const [x, z] = ROUND[m.id];
    const { wonders: t = 0, chapter: { gong: { mallet } } } = this;
    const stays = { x, z, close: 0.35, speed: 3.6 };
    const at = V(GONG.x, GONG.h + 1.5, GONG.z);
    if (t > POKES && t < POKES + SHOCK) return { x: m.x, z: m.z, act: 'cower' };
    if (m.id === BO && t > WHAT + 0.4 && t <= POKES) return { x: GONG.x - 0.62, z: GONG.z + 0.8, close: 0.3, speed: 2.6, act: 'wonder', more: { at, touch: true } };
    if (m.id === PIP && t > FINDS) {
      if (mallet.state === 'krok') return { ...PEG, close: 0.3, speed: 3.4, act: 'wonder', more: { at: V(PEG.x + 0.1, GONG.h + 1.2, PEG.z), touch: true } };
      const { head } = this.game;
      // Mellom deg og gongen, litt til siden, så du ser begge. Står du helt inntil den, kommer Pip rett bort.
      const to = Math.atan2(m.x - head.x, m.z - head.z);
      const off = to - Math.atan2(GONG.x - head.x, GONG.z - head.z);
      const way = gap(head, GONG) > 2.2 ? to - off + ASLANT * Math.sign(Math.sin(off)) : to;
      return { x: head.x + Math.sin(way) * ARM, z: head.z + Math.cos(way) * ARM, close: 0.3, slack: 0.5, speed: 3.2, act: 'offer' };
    }
    return { ...stays, act: 'wonder', more: { at } };
  }

  // Noen slo på gongen. Vennene jubler, men så blir det helt stille, og noe langt borte svarer.
  rung() {
    if (this.on || !['sammen', 'gong'].includes(this.part)) return;
    const { game, chapter: { gong } } = this;
    gong.wanted = gong.offered = false;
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
    if (since > ASK && !this.heard) { this.heard = true; game.say('What was that?', 2); const pip = this.who(PIP); if (pip) chatter(game, pip, 'hjelp'); }
    if (since < RUNS) return;
    this.next('mat');
    this.chapter.gong.mallet.drop();
    game.say('Run!', 2);
  }

  // De løper over brua og ned til bålet. Når de er nesten nede, kommer den.
  mat(delta) {
    const down = this.mates.every((m) => m.z > MAIN.z1 - 3);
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
      if (this.mine === undefined) return this.wonder(m);
      if (m.id === BO && this.bo !== undefined) return { x: GONG.x - 0.5, z: GONG.z + 0.75, close: 0.3, speed: 5, act: 'reach', more: { from: { x: GONG.x, z: GONG.z, y: GONG.h + 2 }, to: { x: GONG.x, y: GONG.h + 1.5, z: GONG.z } } };
      return { x, z, close: 0.35, speed: 3.6, act: Math.sin(this.time * 1.1 + 2 * m.id) > 0.2 ? 'beckon' : 'hop' };
    }
    if (part === 'svar') {
      if (since < STILL) return { x: m.x, z: m.z, act: 'hop' };
      return { x: m.x, z: m.z, act: since < LIGHT ? 'sit' : 'reach', more: { from: { x: FAR.x, z: FAR.z, y: HIGH + 30 }, to: { x: FAR.x, y: HIGH + 1, z: FAR.z } } };
    }
    if (part === 'mat') {
      if (since < 0.35 * m.id) return { x: m.x, z: m.z, act: 'cower' };
      return this.down(m, CAMPFIRE[m.id], 5.2);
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
    const { game, chapter: { top } } = this;
    this.chapter.gong.show(true);
    this.edge = Math.max(EDGE, game.head.z + 0.6);
    this.start();
    this.chapter.gong.hush();
    this.spot.set(56, 54);
    top.hold(false);
    if (!this.answered) top.rush(DARK, FAST); // etter gongen er det alt på vei til å bli mørkt
    hush(game);
    tell(game, 'ufo', { mates: this.mates });
    game.sound?.once('torden');
    game.sound?.from('vinger-2', [game.head.x + 5, game.head.y + 4, game.head.z - 5], { reach: 8 });
    this.arrives();
  }

  // Du ser den komme utenfra, og så er du tilbake der du sto, med vennene på vei mot deg.
  arrives() {
    const { game } = this;
    this.ufo.ufo.visible = true;
    game.quest.finale = new ArriveFilm(this, { fires: CAMPFIRE, floor: floorAt, deck: DECK, near: { x: 57.6, z: 56.4 } }, () => {
      this.taken = SEEN;
      for (const m of this.mates) { const [x, z] = CAMPFIRE[m.id]; Object.assign(m.chimp, { x, z, ground: floorAt(z) }); } // der filmen slapp dem
      game.trip = null;
      game.arrive(true);
    });
  }

  // Den kommer over bålet, og vennene løper forbi deg og ned brua mot vest. Den følger etter, og slår til når du er på vei.
  comes(delta) {
    const { game, taken } = this;
    this.ran = this.along(game.head);
    this.began ??= this.ran;
    if (taken > TURNS - 0.8 && !this.called) { this.called = true; game.say('This way! RUN!', 2.4, 'kiki'); const kiki = this.who(KIKI); if (kiki) chatter(game, kiki, 'hjelp'); }
    if (taken > TURNS && taken < TURNS + 3) this.greet(this.point(BRINK));
    else game.beckon = null;
    if (taken > PATIENT && !this.faced) {
      this.faced = true;
      const { head, forward } = game;
      const to = this.point(this.ran + 6);
      const off = Math.atan2(-(to.x - head.x), -(to.z - head.z)) - Math.atan2(-forward.x, -forward.z);
      if (game.inVR && this.quick < 0.5 && Math.cos(off) < 0.4) game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)));
    }
    const behind = this.point(this.ran - BACK);
    if (taken > SEEN + 0.6) this.toward(this.ran < BACK ? { x: 56, z: 44 } : behind, CHASE, delta);
    const bo = this.who(BO);
    if (bo && taken < WAITS && this.along(bo) < this.ran + LEADS) return; // de må være forbi deg, så du ser det
    if (taken < 7.6 || (taken < WAITS && this.ran - Math.max(this.began, BRINK - 3) < CLIMBS)) return;
    game.beckon = null;
    game.sound?.once('straale');
    game.shudder?.(0.5, 200);
    super.next('snatches');
  }

  // De løper foran deg hele veien. Blir du stående, stopper de og roper på deg.
  escape(delta) {
    const { taken, mates, game } = this;
    this.ran = this.along(game.head);
    if (taken > SEEN && !this.cried) { this.cried = true; const pip = this.who(PIP); if (pip) chatter(game, pip, 'hjelp'); }
    if (!this.broken && [...mates, game.head].some((m) => this.along(m) > BRINK - 1.6)) { // rett gjennom greinene som stengte brua
      this.broken = true;
      this.story.guide.open();
      const at = new THREE.Vector3(FLIGHT[3].x, HIGH + 0.7, FLIGHT[3].z);
      for (let i = 0; i < 3; i++) this.chapter.top.look.bits.burst({ x: at.x, y: at.y - 0.3 + 0.4 * i, z: at.z }, 16, 0.9, 1.3);
      game.sound?.from('blader', at.toArray(), { level: 1.6, reach: 8 });
      game.sound?.from('stot', at.toArray(), { level: 0.8, reach: 6 });
    }
    const row = mates.filter((m) => m.risen === undefined).sort((a, b) => a.id - b.id);
    const end = FLIGHT.at(-1).far;
    const held = this.phase === 'snatches' && this.holding > 0;
    for (const [n, m] of row.entries()) {
      this.light(m, Math.max(m.id === KIKI ? 1.2 : 0.3, 0.55 * smooth(taken, 7.2, 8.4)));
      if (m.z > MAIN.z1 - 0.3) { m.flight = this.down(m, [56, 38], SPRINT); continue; } // fra bålet og opp på brua
      const at = this.along(m);
      const goal = held && n === 0 ? at : Math.min(end - 1.4 * m.id, this.ran + AHEADS[m.id]);
      const prey = this.phase === 'snatches' && !n;
      const waits = held || (Math.abs(goal - at) < 0.7 && this.quick < 1.2);
      const [a, b] = [this.point(waits ? at : Math.min(Math.max(goal, at + 0.05), at + 1.8)), this.point(at + 2.2)];
      const wide = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const side = [0, 0.4, -0.45][m.id]; // ved siden av hverandre, så du ser fram
      m.flight = waits || (prey && gap(m, { x: this.spot.x, z: this.spot.y }) < 3)
        ? { x: m.x, z: m.z, act: held ? 'cower' : prey ? ['shield', 'reach', 'reach'][m.id] : 'beckon', more: { from: { x: this.spot.x, z: this.spot.y, y: m.chimp.ground + 5 }, to: game.head } }
        : { x: a.x + (side * (b.z - a.z)) / wide, z: a.z - (side * (b.x - a.x)) / wide, close: 0.2, speed: Math.min(SPRINT, 3.4 + 2 * Math.max(0, goal - at)), act: 'beckon' };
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

  get last() { return 7 * SPENDS; }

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
    // Så fort går det bortover veien akkurat nå.
    const [now, was] = [this.ran ?? 0, this.went ?? this.ran ?? 0];
    if (delta > 0) this.quick = (this.quick ?? 0) + ((now - was) / delta - (this.quick ?? 0)) * Math.min(1, delta * 4);
    this.went = now;
    // På skjerm bæres du med nedover, så du ser at dere stikker av. I brillene flyttes du aldri uten at du vil det selv.
    const free = !(this.holding > 0);
    if (!game.inVR && !game.trip && this.taken > TURNS && free && ['comes', 'snatches'].includes(this.phase) && now < FLIGHT.at(-1).far - 8) {
      const p = this.point(now + 1.2);
      const far = Math.hypot(p.x - game.head.x, p.z - game.head.z) || 1;
      game.body.position.x += ((p.x - game.head.x) / far) * DRAGS * delta;
      game.body.position.z += ((p.z - game.head.z) / far) * DRAGS * delta;
      game.body.updateMatrixWorld(true);
      game.head.setFromMatrixPosition(game.camera.matrixWorld);
    }
    // Lyset blåser deg tilbake mens det holder en av dem.
    const near = Math.hypot(game.head.x - this.spot.x, game.head.z - this.spot.y);
    if (!game.trip && this.phase === 'snatches' && this.holding > 0 && near < GUSTS && near > 0.05) {
      const push = Math.min(GUSTS - near, 5 * delta);
      const to = game.collide(game.head.x + ((game.head.x - this.spot.x) / near) * push, game.head.z + ((game.head.z - this.spot.y) / near) * push);
      game.body.position.x += to.x - game.head.x;
      game.body.position.z += to.z - game.head.z;
      game.body.updateMatrixWorld(true);
      game.head.setFromMatrixPosition(game.camera.matrixWorld);
    }
    // Hopper du over kanten, tar den deg i fallet.
    if (!game.trip && game.head.y < DROPS && this.phase !== 'lifts') this.catch();
    super.stumble(delta);
  }

  // Taket på paviljongen er over deg, så strålen drar deg ut på brua før det går rett opp.
  draw(delta) {
    const { game } = this;
    const want = Math.abs(game.head.x - 56) < 8.6 ? CLEAR - game.head.z : 0; // ute på brua er det bare himmel
    if (want > 0) game.body.position.z += Math.min(want, 3.6 * delta);
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
  }

  take(delta) {
    super.take(delta);
    if (this.game.trip) return;
    const { spot, phase, mates } = this;
    this.game.wordsAt = phase === 'snatches' ? LOWER : undefined; // Mango skal ikke stå foran den som blir tatt
    const risen = mates.filter((m) => m.risen !== undefined && m.risen < REACHING + 0.7).sort((a, b) => a.risen - b.risen)[0]; // den siste som ble tatt
    const next = this.point((this.ran ?? 0) + 5);
    const ahead = { x: next.x, y: this.floor(next.x, next.z) + 0.7, z: next.z };
    if (phase === 'comes' && this.taken > TURNS) this.look(delta, ahead);
    else if (phase === 'comes') this.look(delta, { x: 56, y: DECK + 3 + 7 * smooth(this.taken, 3, 7) * (1 - smooth(this.taken, 7.2, 8)), z: 50 });
    else if (risen) this.look(delta, { x: risen.x, y: Math.min(risen.chimp.ground + 0.6, HIGH + 2.4), z: risen.z });
    else if (phase === 'snatches') this.look(delta, ahead);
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
