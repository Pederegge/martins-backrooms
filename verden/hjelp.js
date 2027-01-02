// Hjelpen når tiden er ute. Små lys driver den veien det du mangler ligger, og det lyser over det.
// Først er det så svakt at du kan overse det, og så blir det tydeligere for hvert minutt. Det varer til du er ferdig med banen,
// også når du har mistet et liv og fått ny tid.
// Står du helt fast mens du fortsatt har tid, flyr Mango foran deg dit du skal, og de samme lysene ligger mellom dere. Den hjelper alltid, den lurer deg aldri.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { footing, stepsFrom } from './steder.js';
import { pillar } from './strom.js';
import { clear } from './snik.js';
import { cleared, wasHome } from './lagret.js';
import { nextTo } from './veiviser.js';
import { isBonus } from './skjult.js';
import { setting } from './innstillinger.js';

const MANY = 7;             // små lys. De skal så vidt vise retningen, ikke være en sti
const [NEAR, LONG] = [0.9, 7.5]; // så langt foran deg begynner de, og så langt følger de veien
const PACE = 1.25;          // meter i sekundet
const GROWS = 70;           // sekunder til hjelpen er på det tydeligste
const FAINT = 0.3;          // og så tydelig er den i begynnelsen
const [DRIFTS, RESTS] = [6, 9]; // så mange sekunder driver lysene forbi, og så lenge er det mørkt imellom
const SOFT = 0.7;           // så sterke er lysene langs veien når tiden er ute. Når Mango viser vei, er de litt sterkere
const WORDS = 5.5;          // sekunder til du får vite hva lysene er
const [STUCK, AGAIN] = [40, 25]; // så mange sekunder uten å finne noe før Mango hjelper, og til den gjør det igjen
const FIRST = 7;            // og så fort kommer den på den aller første banen, til en som aldri har spilt
const [ASIDE, TURNS, BESIDE] = [0.75, 0.62, 2]; // ser du en annen vei enn dit du skal, i radianer, kommer den fram så langt til siden for det du ser på, og så nær
const HARD = 18;            // og så lenge når du har mistet flere liv på banen, eller er helt ny i spillet
const CALLED = 9;           // i arenaen vet du hva du skal ta, men ikke hvor det er, så der kommer den fort
const ABOARD = 3;           // på romskipet haster det, og der flyr den foran nesten hele tiden
const LOOKS = { havet: 50, oya: 50, kopiene: 50, ruinbyen: 60 }; // her skal du få lete selv først, så lenge
const [KNOWN, KNOWN_HARD, GLANCE] = [120, 60, 10]; // har du klart banen før, må du stå fast så lenge, eller så lenge når du har mistet flere liv, og da viser den vei så kort
const LABYRINTH = 60;       // i gangene ser alt likt ut, så der hjelper den før det også når du har klart banen før
const [SETS, STROLLS, FETCHES] = [0.12, 110, 3]; // ved husene får du lete til sola har begynt å gå ned, eller så lenge der den aldri går ned. Først leder den deg til brillene, etter så mange sekunder
const AFTER_ONE = 40;       // har du funnet én del i ruinbyen, har du sett deg om, og da får du hjelp til den neste litt før
const [ASKS, DECLINED] = [8, 45]; // Mango spør om du vil ha hjelp, venter så lenge på svar, og spør ikke igjen før etter så lenge (Peder 31.12)
const [NODS, NOD_TIME] = [0.16, 1.1]; // et nikk i brillene: så langt ned og opp igjen, i radianer, på så kort tid
const [EYED, MEETS] = [1.4, 0.95]; // ser du på Mango på skulderen så lenge, i sekunder, og så rett, spør den også
const [LOST, LOOKED, RESTED] = [7, 2.5, 25]; // står du stille så lenge og ser deg rundt så mye, i radianer, leter du. Så lenge til den ser etter det igjen
const THINKS = ['oya', 'kopiene']; // her står du stille fordi du gjemmer deg eller tenker
const [AWAY, CALLS] = [4, 14];     // så lenge har du sett en annen vei før Mango roper på deg, og så ofte
const NEWEACH = ['ruinbyen']; // her ligger delene nye steder hver gang, så Mango viser vei også når du har klart banen før
const SOON = 6;             // etter at du har mistet et liv
const [SHOWN, CLEAR, MOST] = [22, 0.6, 150]; // så lenge viser den vei når du ikke følger etter, så tydelig, og så lenge når du gjør det
const [FRONT, OVER] = [4.2, 0.5]; // så langt foran deg flyr Mango, og så høyt over tingen når du er framme
const ABOVE = 1.7;          // og over en perle
const [LEADS, SITS] = [22, 14]; // når tiden er ute: så lenge flyr den foran, og så lenge hviler den imellom
const GASP = 20;            // sekunder med luft igjen når Mango svømmer til boblene
const [WARNS, WAITS] = [30, 15]; // så sjelden sier Mango at et monster står i veien, og så lenge venter den
const SKIM = -2.5;          // så høyt oppe svømmer den over noe stort
const WELL = -11;           // så dypt i boblene peker den, i meter
const FOUND = 1.6;          // er du så nær, viser de ikke lenger vei
const [WARM, GREEN] = [[1, 0.72, 0.3], [0.3, 1, 0.55]];

const smooth = THREE.MathUtils.smoothstep;
const ahead = new THREE.Vector3();

// Runde, myke lys som alltid vender mot deg. place.w er hvor sterkt hvert av dem lyser.
export const sparks = () => new THREE.ShaderMaterial({
  uniforms: look.shared, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `${look.BILLBOARD}
    void main() {
      vUv = uv; vTint = vec4(tint.rgb * place.w, 1.0);
      gl_Position = place.w > 0.002 ? projectionMatrix * viewMatrix * vec4(facing(place.xyz, position.xy * size, false), 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
      vTint.a = smoothstep(0.25, 0.9, vDist);
    }`,
  fragmentShader: /* glsl */`
    varying vec2 vUv; varying vec4 vTint;
    void main() {
      float g = max(0.0, 1.0 - 2.0 * distance(vUv, vec2(0.5)));
      gl_FragColor = vec4(vTint.rgb * (g * g * g * 0.55 + 1.6 * smoothstep(0.72, 0.92, g)) * vTint.a, 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Help {
  constructor(quest) {
    Object.assign(this, { quest, game: quest.game, bane: quest.bane, on: false, time: 0, goal: null, path: [], clock: 0, beams: new Map(), still: 0, asks: 0, strolled: 0, known: cleared(quest.bane.key) && !NEWEACH.includes(quest.bane.key) && !isBonus(quest.bane.key), left: 0, led: 0, flow: 0, hinted: false, lead: null });
  }

  // Hvor tydelig hjelpen er nå, fra 0 til 1.
  get much() {
    if (this.on) return FAINT + (1 - FAINT) * smooth(this.time, 0, GROWS);
    return CLEAR * smooth(this.left, 0, 1.5) * smooth(SHOWN - this.left, 0, 1.5);
  }

  // Dit du skal gå nå, mens lysene er framme. Mango ser den veien.
  get ahead() { return this.goal && this.much > 0.1 ? this.path[0] ?? this.goal : null; }

  // Brillene til Pip ligger på stien, og er det første du skal ha ved husene. Går du inn i et hus i stedet, slipper du å bli ledet tilbake.
  get fetch() {
    const { quest } = this;
    if (!quest.clues || quest.core || quest.visit || quest.visited?.size) return null;
    return quest.traces?.traces.find((t) => t.kind === 'glasses' && !t.kept) ?? null;
  }

  // Ved husene er det du som skal finne ut hvilket hus det er. Mango viser det ikke før sola går ned.
  get early() {
    const { quest, game } = this;
    return !this.called && !this.wanted && Boolean(quest.clues) && !quest.core && !this.fetch && (game.world?.low ?? 0) < SETS && this.strolled < STROLLS;
  }

  // Du ber om hjelp med N, eller takker ja når Mango spør. Viser den vei alt, slutter den.
  call() {
    const { quest, game } = this;
    if (!game.running || game.trip || quest.finale || game.seated) return;
    if (game.pad?.active && !this.asking) return; // på kontrolleren er det den samme knappen som skjuler linja med tastene
    if (this.left > 1) { Object.assign(this, { left: 0.4, still: 0, called: false }); return; }
    if (!this.goals.length) return;
    if (this.asking) Object.assign(game, { noteLeft: 0 }).note.visible = false; // spørsmålet er besvart
    Object.assign(this, { called: true, asking: 0, still: Infinity });
  }

  // Skal Mango vise vei nå, eller må den spørre først? Er det om liv og luft, spør den ikke. must er når det haster, eller når det er en del av historien.
  may(delta, vital, must) {
    const { game } = this;
    const how = setting('help');
    if (this.called || vital || how === 2) return true;
    if (!how) return false;
    if (must) return true;
    if (game.feeling?.hunted && !this.quest.dive) return false; // ikke spør mens du løper
    if (!this.asking) {
      const text = game.inVR ? 'Need help?\nNod your head!' : 'Need help?\nPress N.';
      Object.assign(this, { asking: ASKS, nod: null });
      if (game.mate) game.mate.must = text;
      game.say(text, ASKS);
      return false;
    }
    this.asking -= delta;
    if (this.asking <= 0) Object.assign(this, { asking: 0, still: -DECLINED });
    return false;
  }

  // Et nikk er ned og opp igjen. Å se ned på gulvet og bli der er ikke et svar.
  nods(delta) {
    const { game } = this;
    if (!game.inVR) return;
    const pitch = Math.asin(THREE.MathUtils.clamp(game.forward.y, -1, 1));
    if (!this.asking) {
      // Ser du på den der den sitter, vil du den noe.
      const { mate } = game;
      const looks = mate?.group.visible && !mate.out && !mate.away && !this.left && setting('help') < 2 && !game.note.visible && !game.trip && !this.quest.finale && !game.feeling?.hunted
        && ahead.copy(mate.group.position).sub(game.head).normalize().dot(game.forward) > MEETS;
      this.eyed = looks ? (this.eyed ?? 0) + delta : 0;
      if (this.eyed > EYED && this.goals.length) { this.eyed = -20; this.wanted = true; this.still = Infinity; }
      return;
    }
    const n = this.nod ??= { top: pitch, low: pitch, time: 0 };
    n.time += delta;
    if (pitch < n.low) n.low = pitch;
    if (n.top - n.low < NODS) { if (pitch > n.top || n.time > NOD_TIME) Object.assign(n, { top: pitch, low: pitch, time: 0 }); return; }
    if (n.time > NOD_TIME) { this.nod = null; return; }
    if (pitch - n.low > NODS * 0.7) this.call();
  }

  // Du skal videre nå, og veien er ny. Mango flyr foran med en gang.
  show() { if (!this.known) Object.assign(this, { still: Infinity, onward: true }); }

  // Er du nesten tom for luft?
  get gasping() { return Boolean(this.quest.dive && this.game.under && this.quest.dive.air < GASP); }

  // Stedene der det ligger noe du mangler. Banene med et eget kapittel vet det selv.
  get goals() {
    const { quest, bane } = this;
    const { chapter, dive, clues } = quest;
    if (this.gasping) return dive.springs.map(([x, z]) => new THREE.Vector3(x, WELL, z));
    const gates = () => bane.things.filter((t) => t.type === 'portal' && !isBonus(t.to) && (t.locked || (quest.core && !quest.table))).map((t) => new THREE.Vector3((t.x + 0.5) * CELL, bane.groundAt((t.x + 0.5) * CELL, (t.y + 0.5) * CELL) + 0.9, (t.y + 0.5) * CELL));
    if (chapter?.siege) return []; // da skal du passe på Pip
    if (chapter?.refuge) return [chapter.refuge]; // titanen jager deg, og da er det bare taket som gjelder
    if (chapter) return chapter.found ? gates() : chapter.wanted ?? [];
    const stone = quest.fight?.state === 'sverd' && this.game.sword?.stone;
    if (stone) return [stone.clone().setY(stone.y + 0.8)];
    if (quest.fight) return quest.fight.wanted ?? [];
    if (quest.needs) {
      const cells = quest.items.filter((i) => i.kind === 'celle' && !i.taken);
      return cells.length ? cells.map((i) => i.home) : quest.pod ? [quest.beside(quest.pod.position).setY(1)] : [];
    }
    if (dive) {
      if (quest.unlocked) return [new THREE.Vector3(dive.gate.at[0], WELL, dive.gate.at[1])];
      return dive.next ? [dive.next.home] : [];
    }
    if (quest.table) {
      if (quest.key) return gates();
      const left = quest.items.filter((i) => i.kind === 'bit' && !i.taken);
      return left.length ? left.map((i) => i.home) : [quest.table.position.clone().setY(0.9)];
    }
    if (clues) {
      if (this.fetch) return [this.fetch.mesh.position];
      if (quest.core) return gates();
      const core = quest.items.find((i) => i.kind === 'kjerne' && !i.taken);
      return [core ? core.home : quest.middle(clues.house, 0.7)];
    }
    return [];
  }

  update(delta) {
    const { quest, game } = this;
    this.nods(delta);
    if (quest.flight) { this.lead = quest.finale || game.trip ? null : quest.flight.guide(); return; } // under jakten på romskipet flyr den foran hele tiden, også opp sjaktene
    if (!this.on) {
      if (!quest.timed || quest.fight || quest.needs || quest.left) { this.nudge(delta); return; } // i arenaen er det ingenting å lete etter, og på romskipet viser Mango vei hele tiden
      if (!this.called && setting('help') < 2) { // tiden er ute. Da spør den med en gang, og så med mellomrom
        if (!this.late) Object.assign(this, { late: true, still: Infinity });
        this.nudge(delta);
        return;
      }
      this.on = true;
      this.left = 0;
    }
    this.time += delta;
    this.flow += delta;
    this.clock += delta;
    this.mesh ??= this.make();
    const goals = this.goals;
    this.shine(goals.filter((g) => g !== quest.chapter?.door)); // buret på øya har sitt eget lys
    this.choose(goals);
    this.drift();
    this.fly(this.goal && this.time % (LEADS + SITS) < LEADS);
    this.hail(delta);
    if (!this.goal) return;
    if (!this.told && this.time > WORDS && !game.note.visible) { this.told = true; game.say('Follow me!', 2.5); }
  }

  // Teller hvor lenge det er siden du fant noe eller gikk inn i et nytt hus. Tar det for lang tid, viser Mango vei en liten stund.
  nudge(delta) {
    const { quest, game } = this;
    const { goals } = this;
    const { fetch } = this;
    if (quest.clues && !game.trip && !quest.finale) this.strolled += delta;
    const found = `${goals.length},${quest.visited?.size},${Boolean(fetch)}`;
    if (found !== this.found) Object.assign(this, { found, still: this.still === Infinity ? Infinity : 0, left: Math.min(this.left, 1) });
    const { gasping, early } = this;
    const flees = Boolean(quest.chapter?.refuge);
    if (this.flees && !flees) Object.assign(this, { left: 0, still: this.rested }); // du er under taket
    if (flees && !this.flees) this.rested = this.still;
    this.flees = flees;
    if (flees && !this.left && !this.known) this.still = Infinity;
    const hunted = game.feeling?.hunted && !quest.dive; // i havet er det alltid noe etter deg
    const guides = Boolean(quest.table) || Boolean(quest.needs) || (quest.bane.key === 'kopiene' && this.asks > 0); // i ganger der alt ser likt ut, og på romskipet, flyr Mango foran deg også når du løper for livet
    const fled = Boolean(quest.seized?.flees); // vakten løper med Kiki, og ingenting jager deg
    const scared = hunted && !fled && !flees && (!guides || this.barred());
    if (hunted && guides && !this.known && !this.left && goals.length && !quest.seized?.leads) this.still = Infinity;
    if (gasping && !this.left) this.still = Infinity;
    if (quest.dive?.ready && !this.woke) { this.woke = true; this.still = Infinity; } // porten er åpen, og du skal dit
    const lost = this.lost(delta) && !this.left && goals.length > 0 && !early && (this.known || this.still >= (LOOKS[quest.bane.key] ?? 0)); // der du skal lete selv først, hjelper det ikke å stå stille
    if (lost) this.still = Infinity;
    const urgent = Boolean(quest.dive && quest.unlocked);
    const always = urgent || (quest.needs && !this.known) ? ABOARD : 0; // her er Mango nesten aldri borte
    const sooner = fetch ? FETCHES : quest.clues ? STUCK : quest.table && wasHome() ? (game.mate?.struggling ? HARD : LABYRINTH) : quest.chapter?.power?.found ? AFTER_ONE : 0;
    const waits = this.asking ? -Infinity : always || sooner || (this.known ? (game.mate?.struggling ? KNOWN_HARD : KNOWN) : (quest.fight ? (quest.fight.state === 'sverd' ? 1 : CALLED) : quest.table && !wasHome() && !quest.carried.size ? FIRST : !this.asks || game.mate?.struggling || (quest.table && !wasHome()) ? Math.max(HARD, (LOOKS[quest.bane.key] ?? 0) * (game.mate?.struggling ? 0.4 : 1)) : LOOKS[quest.bane.key] ?? STUCK));
    if (quest.lives < this.lives && !this.known) this.still = Math.max(this.still, waits - SOON); // du begynner forfra et annet sted, og trenger veien igjen
    this.lives = quest.lives;
    if ((quest.way && !quest.way.done) || quest.chapter?.arrival || quest.seized?.leads || quest.gates?.open) Object.assign(this, { still: 0, left: Math.min(this.left, 0.5) }); // du er ikke kommet ut av lobbyen ennå, ser på lastebilen, eller velger ved en portal
    else if (goals.length && (!scared || NEWEACH.includes(quest.bane.key)) && !game.asleep) this.still += delta;
    if (early) { Object.assign(this, { still: 0, left: Math.min(this.left, 0.5), waited: true }); if (!this.left) { this.lead = null; return; } }
    else if (this.waited) Object.assign(this, { still: quest.core ? STUCK - 10 : Infinity, waited: false }); // sola går ned, eller du har funnet kjernen
    if (!this.left) {
      this.lead = null;
      if (this.asking && scared) this.asking = 0;
      if (this.still < waits || scared || (game.note.visible && !this.asking && !this.called && !gasping && !fled && !flees && !always && !fetch)) return; // haster det, viser den vei også mens den forteller
      if (!this.may(delta, gasping || flees, always || fled || fetch || quest.fight || this.onward || quest.chapter?.adviceFor)) return;
      Object.assign(this, { called: false, wanted: false, onward: false, asking: 0 });
      this.choose(goals);
      this.still = this.known || always ? 0 : waits - Math.min(AGAIN, waits + SHOWN);
      if (!this.goal || this.goal.distanceTo(game.head) < (flees ? 0.5 : FOUND + 1)) return; // du står ved det allerede
      Object.assign(this, { left: this.known && !lost && !urgent && !sooner ? GLANCE : SHOWN, led: 0, off: 0, near: Infinity, hinted: this.hinted || !fetch });
      if (setting('help') < 2) this.still = Math.min(this.still, waits - DECLINED); // følger du ikke etter, spør den ikke igjen med en gang
      const tip = quest.chapter?.adviceFor?.(this.goal); // i bonusverdenene sier den hva du skal gjøre der
      if (tip) game.say(tip, 4); else if (flees) game.mate?.chirp(); else if ((this.asks++ && !lost) || game.note.visible) game.mate?.chirp(); else game.say('Follow me!', 2.5);
    }
    this.left = Math.max(0, this.left - delta);
    this.led += delta;
    this.flow += delta;
    this.clock += delta;
    this.mesh ??= this.make();
    if (goals.length) this.choose(goals); else this.goal = null;
    this.drift();
    // Kommer du nærmere, blir den med deg videre.
    if (this.far < this.near - 0.5 && this.led < MOST) Object.assign(this, { near: this.far, left: Math.max(this.left, (this.known ? GLANCE : SHOWN) * 0.7) });
    this.fly(!scared && this.left > 0 && !this.wary(delta));
    this.hail(delta);
    this.shine(this.left && this.goal !== quest.chapter?.door ? goals.filter((g) => this.goal && g.distanceTo(this.goal) < 0.1) : []);
    if (!this.left) this.mesh.visible = false;
  }

  // Står du stille og ser deg rundt, vet du ikke hvor du skal.
  lost(delta) {
    const { quest, game: { head, forward, note, trip, light, asleep } } = this;
    const facing = Math.atan2(forward.x, forward.z);
    const turn = facing - (this.faced ?? facing);
    this.faced = facing;
    this.stood ??= head.clone();
    if (note.visible || trip || light || asleep || quest.finale || this.left || THINKS.includes(quest.bane.key) || head.distanceTo(this.stood) > (quest.dive ? 3 : 1.5)) {
      this.stood.copy(head);
      Object.assign(this, { rests: Math.min(this.rests ?? 0, 0), turned: 0 });
      return false;
    }
    this.rests = (this.rests ?? 0) + delta;
    if (this.rests > 0) this.turned += Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
    if (this.rests < LOST || (this.turned < LOOKED && this.rests < 2 * LOST)) return false;
    this.rests = -RESTED;
    return true;
  }

  // Flyr Mango foran, og du ser en helt annen vei, roper den så du finner den igjen.
  hail(delta) {
    const { game, lead } = this;
    this.hailed = Math.max(0, (this.hailed ?? 0) - delta);
    this.off = lead && this.aside ? (this.off ?? 0) + delta : 0;
    if (this.off < AWAY || this.hailed || game.note.visible) return;
    Object.assign(this, { hailed: CALLS, off: 0 });
    if ((this.calls = (this.calls ?? -1) + 1) % 4) game.mate?.chirp(); else game.say('Over here!', 2); // ord bare hver fjerde gang, så det ikke blir mas
  }

  // Er det som jager deg, mellom deg og dit du skal? Da nytter det ikke å fly foran.
  barred() {
    const { game: { hunters, head }, path } = this;
    return (hunters ?? []).some((h) => h.state === 'jager' && path.slice(0, 4).some((p) => Math.hypot(p.x - h.x, p.z - h.z) < Math.min(2.5, Math.hypot(p.x - head.x, p.z - head.z))));
  }

  // Står det et monster i veien, venter Mango på skulderen din litt, i stedet for å lede deg rett i det.
  wary(delta) {
    const { quest, game, path } = this;
    this.warned = Math.max(0, (this.warned ?? 0) - delta);
    if (!quest.table) return false;
    // Er det alt etter deg, er det for sent å vente.
    const near = (game.monsters ?? []).map((m) => m.hunter).filter((h) => !['ute', 'borte', 'jager'].includes(h.state) && Math.hypot(h.x - game.head.x, h.z - game.head.z) < 12
      && path.slice(0, 5).some((p) => Math.hypot(p.x - h.x, p.z - h.z) < 3));
    const there = near.length > 0;
    if (there && !this.warned && !near.every((h) => h.wait > 0)) {
      Object.assign(this, { warned: WARNS, holds: true });
      // Er du ny, går det sin vei mens du venter, så rådet virker.
      if (!wasHome() && !quest.single) for (const h of near) h.leave(game.head, WAITS);
      game.say('Wait!\nMonster ahead.', 3);
    }
    if (this.holds && (!there || this.warned <= WARNS - WAITS)) { this.holds = false; if (!there) game.say('It is gone.\nCome on!', 2.5); }
    return there && this.warned > WARNS - WAITS;
  }

  // Der Mango skal være når den flyr foran: så langt fram langs veien som du kan se, og over tingen når du er nesten framme.
  fly(on) {
    const { game: { head }, bane, goal, path } = this;
    if (!on || !goal) { this.lead = null; return; }
    const up = head.y - bane.groundAt(head.x, head.z);
    const spot = this.lead ??= new THREE.Vector3();
    const ways = this.quest.chapter?.ways;
    let left = FRONT;
    let from = head;
    spot.copy(head);
    for (const p of path) {
      const long = Math.hypot(p.x - from.x, p.z - from.z, this.open ? p.y - from.y : 0);
      const steps = Math.max(1, Math.ceil(Math.min(long, left) / 0.4));
      for (let i = 1; i <= steps; i++) {
        const t = Math.min(1, (Math.min(long, left) * i) / steps / (long || 1));
        ahead.lerpVectors(from, p, t);
        ahead.y = this.open ? ahead.y : bane.groundAt(ahead.x, ahead.z) + up - 0.12;
        // Etter den første svingen må det også gå an å gå rett dit, ellers drar den deg inn i siden på brygga.
        if (!this.sees(ahead) || (from !== head && ways && !ways.straight(head.x, head.z, ahead.x, ahead.z))) { this.greet(); return; }
        spot.copy(ahead);
      }
      left -= long;
      if (left <= 0) break;
      from = p;
    }
    if (this.quest.dive && !this.gasping && goal.distanceTo(head) < FRONT + 2) spot.set(goal.x, goal.y + ABOVE, goal.z); // da skjuler den ikke perlen
    else if (goal.distanceTo(spot) < 0.9) spot.set(goal.x, goal.y + OVER, goal.z);
    this.skirt();
    this.greet();
  }

  // Står det noe stort i veien, flyr Mango rundt det på den siden der du får plass, i stedet for over.
  skirt() {
    const { game: { head }, bane, lead } = this;
    if (this.open || !bane.furniture || bane.furniture.clear(head.x, head.z, lead.x, lead.z, 0.3)) return;
    const near = Math.min(1, 3.4 / Math.hypot(lead.x - head.x, lead.z - head.z)); // veien rundt letes bare fram så langt, og Mango kan være lenger foran
    const way = bane.furniture.way(bane, head, { x: head.x + (lead.x - head.x) * near, z: head.z + (lead.z - head.z) * near }, 0.5, 0.36);
    if (!way) return;
    const [dx, dz] = [way.x - head.x, way.z - head.z];
    const far = Math.max(1.3, Math.hypot(dx, dz)) / (Math.hypot(dx, dz) || 1);
    lead.set(head.x + dx * far, lead.y, head.z + dz * far);
  }

  // Er veien bak deg, flyr Mango inn i kanten av det du ser. Snur du deg mot den, flytter den seg videre, og slik drar den deg rundt.
  greet() {
    const { game: { head, forward }, lead } = this;
    const [dx, dz] = [lead.x - head.x, lead.z - head.z];
    this.aside = false;
    if (Math.hypot(dx, dz) < 0.6) return;
    const facing = Math.atan2(forward.x, forward.z);
    const off = Math.atan2(dx, dz) - facing;
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(turn) < ASIDE) return;
    this.aside = true;
    const at = facing + Math.sign(turn) * TURNS;
    for (const far of [BESIDE, BESIDE * 0.55]) {
      ahead.set(head.x + Math.sin(at) * far, head.y - 0.12, head.z + Math.cos(at) * far);
      if (this.sees(ahead)) { lead.copy(ahead); return; }
    }
  }

  sees(p) {
    const { game: { head }, bane, quest } = this;
    if (quest.chapter?.ways) return clear(bane, head, p);
    return this.open || !bane.wallsBetween(head.x, head.z, p.x, p.z);
  }

  // Alt som mangler, får en stripe av lys opp i lufta der det er åpent over. Byen og havet har slike fra før.
  shine(goals) {
    const { quest, bane, beams, much } = this;
    if (quest.bane.key !== 'oya' && !quest.clues) return;
    for (const [n, beam] of beams) if (n >= goals.length) { beam.removeFromParent(); beams.delete(n); }
    for (const [n, g] of goals.entries()) {
      if (!beams.has(n)) {
        const beam = pillar(new THREE.Color(...GREEN));
        beam.frustumCulled = false;
        beams.set(n, beam);
        quest.group.add(beam);
      }
      beams.get(n).position.set(g.x, bane.groundAt(g.x, g.z) - 0.9, g.z); // nøklene på øya flytter seg med vaktene
      beams.get(n).material.uniforms.uMuch.value = 1.3 * much;
    }
  }

  // Det nærmeste, målt slik du må gå. Lysene bytter ikke mål før det er funnet.
  choose(goals) {
    const { game, bane, quest } = this;
    const { head } = game;
    const at = { x: Math.floor(head.x / CELL), y: Math.floor(head.z / CELL) };
    const same = this.goal && goals.find((g) => g.distanceTo(this.goal) < 0.1);
    const cell = `${Math.floor(head.x)},${Math.floor(head.z)}`;
    if (same && this.cell === cell && this.clock < 2) return;
    this.clock = 0;
    this.cell = cell;
    const open = this.open = Boolean(quest.dive || (quest.chapter && !quest.chapter.ways && bane.key !== 'kopiene'));
    let best = null;
    for (const goal of same ? [same] : goals) {
      const way = open ? { far: goal.distanceTo(head), path: quest.dive ? this.over(goal) : [goal] } : quest.chapter?.ways ? this.around(quest.chapter.ways, goal) : this.through(at, goal);
      if (way && (!best || way.far < best.far)) best = { ...way, goal };
    }
    this.goal = best?.goal ?? (goals.length ? null : undefined);
    this.path = best?.path ?? [];
    this.far = best?.far ?? Infinity;
  }

  // Ligger hvalen, hodet eller vraket i veien, svømmer Mango over.
  over(goal) {
    const { game: { head }, bane: { massive } } = this;
    const clear = (a, b) => !massive || massive.sees(a, b);
    if (clear(head, goal)) return [goal];
    const above = new THREE.Vector3(goal.x, SKIM, goal.z);
    return clear(head, above) ? [above, goal] : [new THREE.Vector3(head.x, SKIM, head.z), above, goal];
  }

  // Veien gjennom rutene på kartet.
  through(at, goal) {
    const { bane } = this;
    const [x, y] = [Math.floor(goal.x / CELL), Math.floor(goal.z / CELL)];
    const steps = stepsFrom(bane, { x, y });
    const from = footing(bane, steps, this.game.head);
    if (!from) return null;
    const far = steps[cellIndex(from.x, from.y)];
    const path = from.x === at.x && from.y === at.y ? [] : [new THREE.Vector3((from.x + 0.5) * CELL, 0, (from.y + 0.5) * CELL)];
    let last = -1;
    for (let here = from; path.length < 6 && steps[cellIndex(here.x, here.y)] > 0;) {
      const open = nextTo(bane, steps, here);
      here = open.find((n) => n.turn === last) ?? open[0];
      if (!here) break;
      last = here.turn;
      path.push(steps[cellIndex(here.x, here.y)] ? new THREE.Vector3((here.x + 0.5) * CELL, 0, (here.y + 0.5) * CELL) : goal);
    }
    return { far: far * CELL, path: path.length ? path : [goal] };
  }

  // Veien rundt murene på øya, der kartet ikke har ruter.
  around(ways, goal) {
    const { head } = this.game;
    this.fields ??= new Map();
    const field = ways.to(goal.x, goal.z, this.fields.get(goal)); // regnes bare ut på nytt når en port har åpnet seg
    this.fields.set(goal, field);
    const from = ways.cell(head.x, head.z);
    if (from < 0 || field.far[from] < 0) return { far: 500 + goal.distanceTo(head), path: [goal] };
    const path = [];
    for (let here = head; path.length < 5;) {
      const next = ways.next(here, goal, field);
      if (next === goal || Math.hypot(next.x - here.x, next.z - here.z) < 0.1) break;
      path.push(new THREE.Vector3(next.x, 0, next.z));
      here = next;
    }
    return { far: field.far[from], path: [...path, goal] };
  }

  make() {
    const lights = Array.from({ length: MANY }, (_, i) => ({ place: [0, 0, 0, 0], size: i % 3 ? [0.08, 0.08] : [0.13, 0.13], tint: [...WARM, 0] }));
    const mesh = look.billboards([...lights, { place: [0, 0, 0, 0], size: [1.5, 1.5], tint: [...GREEN.map((c) => c * 0.7), 0] }], sparks()); // den siste er skinnet rundt selve tingen
    this.quest.group.add(mesh);
    return mesh;
  }

  // Flytter lysene langs veien, fra like foran deg og framover.
  drift() {
    const { game: { head }, bane, mesh, goal, path, flow: time, much } = this;
    const { place } = mesh.geometry.attributes;
    mesh.visible = Boolean(goal);
    if (!goal) return;
    const points = [head, ...path];
    const spans = path.map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z, this.open ? p.y - points[i].y : 0));
    const whole = spans.reduce((a, b) => a + b, 0);
    const run = Math.min(LONG, whole);
    const passing = this.on ? smooth(DRIFTS - (time % (DRIFTS + RESTS)), 0, 1.5) * smooth(time % (DRIFTS + RESTS), 0, 1.5) : 1;
    const shown = (this.on ? SOFT : this.quest.table ? 0.5 : 1.2) * passing * much * smooth(head.distanceTo(goal), FOUND, FOUND + 1.4);
    const up = head.y - bane.groundAt(head.x, head.z);
    for (let i = 0; i < MANY; i++) {
      const part = (i / MANY + (time * PACE) / LONG + 0.03 * Math.sin(i * 5)) % 1;
      let s = Math.min(NEAR, run * 0.4) + part * Math.max(0.3, run - NEAR);
      let k = 0;
      while (k < spans.length - 1 && s > spans[k]) s -= spans[k++];
      const t = spans[k] ? Math.min(1, s / spans[k]) : 1;
      const [a, b] = [points[k], points[k + 1]];
      const [x, z] = [a.x + (b.x - a.x) * t + 0.22 * Math.sin(time * 1.1 + i * 2.4), a.z + (b.z - a.z) * t + 0.22 * Math.cos(time * 0.9 + i * 1.7)];
      const y = (this.open ? a.y + (b.y - a.y) * t : bane.groundAt(x, z) + up) - 0.28 + 0.2 * Math.sin(time * 1.4 + i * 1.3);
      place.setXYZW(i, x, y, z, shown * Math.sin(Math.PI * part) * (0.75 + 0.25 * Math.sin(time * 3 + i * 2.1)));
    }
    place.setXYZW(MANY, goal.x, goal.y, goal.z, 0.7 * much * (0.7 + 0.2 * Math.sin(time * 1.8)));
    place.needsUpdate = true;
  }
}
