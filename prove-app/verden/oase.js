// Starten av historien i den store jungelen: én tur sammen med vennene dine, fra stranda og helt opp på toppen av trærne.
// Du løper mot den første soppen, og så spretter dere over lagunen, svinger dere i lianen og spretter videre rundt kjempetreet uten stopp.
// Det er bare to ting du må gjøre selv: løpe til soppen og gripe lianen. Resten av veien bærer sprangene deg, så ingen kan gå feil.
// På veien ser du de andre apene som bor her, og alt de finner på, se turliv.js.
// Vennene er like foran og like bak deg i lufta. Blir du stående, venter de, roper, og Kiki kommer tilbake og henter deg.
// Stedene og de lyseblå prikkene står i turvei.js, og det som skjer på toppen, i toppen.js.
import * as THREE from 'three';
import { loadApes } from './ape.js';
import { TownFilm } from './byfilm.js';
import { has, tell, telling } from './fortell.js';
import { SkipHint } from './hopp.js';
import { Cuddle } from './kos.js';
import { friends, waves } from './leder.js';
import { gap } from './smaatt.js';
import { Butterfly } from './sommerfugl.js';
import { EYES } from './spill.js';
import { Summit } from './toppen.js';
import { outside } from './vakter.js';
import { chatter, readyVoices } from './venneprat.js';
import { TourHelp } from './turhjelp.js';
import { Commons } from './turliv.js';
import { HEARTH, RAFT, SHORE, STATIONS, STRAW, TOP, TOYS, UP, Way, YARD, arch, heightIn, hop } from './turvei.js';
import { VINES } from './villferd.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const FROM = [[69.6, 54.2], [65.4, 54.4], [67.9, 54.6]]; // der vennene er da
const SPREAD = [[1.1, -0.9], [-0.9, 0.9], [1, 1]]; // så de ikke står oppå hverandre der de venter
const AHEAD = [2, 1, 3];      // så mange steder foran deg vil hver av dem være
const LEAVES = [3.2, 4.4, 2.2]; // sekunder til de løper fra stranda. Pip først, og Kiki sist
const SWING = VINES.find((v) => v.tour);
const [WX, WZ] = SWING.way;   // veien den svinger
const KIKIS = 1.5;            // så langt til siden for deg står hun da
const HOLDS = 2.9;            // så langt fra festet holder Kiki den fram
const [KICK, FARTHEST, LONGEST] = [3.4, 2.3, 3]; // farten du får med når du griper, så langt forbi festet slipper du, og så lenge kan du henge
const [SHOUTS, FETCHES, ROUND] = [4, 8, 9]; // sekunder på samme sted før de roper, før Kiki kommer og henter deg, og så ofte gjør hun det igjen
const GRIPS = 5;              // så ofte får du vite hvordan du griper lianen
const [STUCK, IDLE] = [22, 20]; // og før du får hjelp videre, på plattformen og på stranda
const FELL = 1;               // sekunder du kan ligge i vannet før et sprett tar deg opp igjen
const [ROOM, HEIGHT] = [1.7, 2.2]; // så langt fra hodet ditt holder vennene seg i lufta, bortover og oppover
const HIGHEST = 7;            // høyere enn dette løftes du ikke i ett sprang
const [ASTRAY, TURNS] = [0.7, 1.05]; // så langt bort må du se, og så mye snus du da, i radianer
const SEES = 0.8;             // så mye drar det som skjer ved siden av veien, i blikket ditt på skjerm
const CITY = 6;               // på den siste soppen ved lagunen ser du byen, se byfilm.js
const STREAK = 0.05;          // så mye lysere blir lyden for hver sopp på rad
const MAIN_END = { x: 56, z: 49 }; // brua til paviljongen begynner her
const smooth = THREE.MathUtils.smoothstep;

export class Oasis {
  constructor(chapter) {
    const { game, bane, top: { both: group } } = chapter; // vennene synes både på bakken og på toppen
    Object.assign(this, { chapter, game, bane, group, mates: [], time: 0, since: 0, stop: SHORE, blinks: 0, pace: 0, told: new Set() });
    chapter.bounce.after = () => null;
    this.hint = new SkipHint(game, { later: 2, shown: 6 });
    game.sound?.prepare('sjimp-glad', 'sjimp-rop', 'sjimp-klynk2', 'sjimp-skrik', 'sjimp-skrik2', 'torden', 'stot', 'blader');
    readyVoices(game);
    this.way = new Way(group);
    this.guide = new TourHelp(chapter);
    this.commons = new Commons(chapter);
    this.butterfly = new Butterfly(game);
    this.company();
    this.mouse = (e) => { if (e.button === 0) this.clicks = e.type === 'mousedown'; }; // mange klikker for å gripe
    for (const name of ['mousedown', 'mouseup']) addEventListener(name, this.mouse);
  }

  get mood() {
    if (this.summit && this.summit.part !== 'trapp') return this.summit.mood;
    return { tension: this.stop ? 0.56 : 0.2, heat: this.stop ? 0.8 + 0.2 * smooth(this.stop, RAFT, UP) : 0.5, hunted: false, theme: 'jungel' };
  }

  who(id) { return this.mates.find((m) => m.id === id); }

  company() {
    const { game, group, bane } = this;
    const floor = (x, z, m) => bane.floorFor(x, z, (m?.chimp?.ground ?? 0.5) + 0.9);
    const free = (x, z, m) => {
      const h = m?.chimp?.ground ?? 0.5;
      if (Math.abs(floor(x, z, m) - h) > 0.6 || bane.earth(x, z) < -0.15 && h < 1) return false;
      return !(bane.close(x, z)?.trunks ?? []).some((t) => !t.stand && t.top > h + 0.3 && (t.low ?? -9) < h + 1 && Math.hypot(t.x - x, t.z - z) < t.r + 0.25);
    };
    this.place = { home: { x: 68.5, z: 54.6, r: 3 }, pals: [], perches: [], ground: floor, free };
    loadApes().then((file) => {
      if (this.gone) return;
      this.mates = friends(file, outside, group, this.place, game.sound, FROM);
      for (const m of this.mates) m.leg = SHORE;
      this.cuddle = new Cuddle(game, game.quest?.claps);
      this.cuddle.wait = Infinity;
      for (const id of [BO, KIKI, PIP]) this.cuddle.known.add(id); // du har møtt dem alt
      game.cold = true;
    }).catch((error) => console.error(error)); // da går du alene
  }

  // Så høyt du står.
  // I brillene ligger gulvet i stua lavere enn det apen står på, for spilleren er høyere enn apen. Derfor regnes det om her.
  get feet() { return this.game.low + this.taller; }
  get taller() { return (this.game.standing ?? EYES) - EYES; }

  get landed() { const { game } = this; return !game.slings?.hanging && game.low <= game.baseAt(game.head.x, game.head.z) + 0.08; }

  update(delta) {
    const { game } = this;
    this.time += delta;
    this.since += delta;
    if (this.over) return;
    if (game.me) game.me.legs = true; // beina er dine til de tar dem
    if (!game.trip) {
      const quick = this.was ? gap(game.head, this.was) / Math.max(delta, 0.001) : 0;
      this.was = { x: game.head.x, z: game.head.z };
      this.pace += (quick - this.pace) * Math.min(1, delta * 2);
      if (this.stop < TOP || this.flight) this.climb(delta);
    }
    this.way.update(this.time, this.flight || this.stop < TOP ? this.stop - (this.flight ? 1 : 0) : TOP, game.head, this.swing?.end, this.summit?.walk);
    this.cuddle?.update(delta, this.mates);
    if (this.summit) this.summit.update(delta);
    else for (const m of this.mates) m.update(delta, game.head, this.lead(m));
    this.butterfly.update(delta);
    this.commons.update(delta, this.stop);
    this.veil(delta);
  }

  // Turen fra stranda til toppen.
  climb(delta) {
    this.talk();
    this.fly(delta);
    if (this.flight) { this.game.beckon = null; return; }
    this.vine(delta);
    if (!this.flight) this.step(delta);
    if (!this.flight) this.help();
  }

  // Mango sier én ting om gangen, og vennene ler og roper.
  talk() {
    const { stop, time, since } = this;
    if (time > 0.8 && this.mates.length) this.say('folg');
    if (stop === SHORE && time > 4.5 && !telling(this.game)) this.say('sprett');
    if (stop === 2) this.say('oasen');
    if (stop === RAFT && !this.flight && since > 0.2) this.say('sving');
    for (const [at, name] of [[YARD, 'bygger'], [STRAW, 'ovelse'], [HEARTH, 'baalet'], [TOYS, 'lekene']]) if (stop === at) this.say(name);
  }

  say(name) {
    if (this.told.has(name) || !has(name)) return;
    this.told.add(name);
    tell(this.game, name, { mates: this.mates });
  }

  // Mango rett foran deg, på vei mot to, eller framme der hvis det er nærme.
  leads(to) {
    const { game: { head }, game } = this;
    const far = Math.max(0.1, gap(head, to));
    const k = Math.min(1, 3.2 / far);
    game.beckon = (this.lure ??= new THREE.Vector3()).set(head.x + (to.x - head.x) * k, k < 1 ? head.y + 0.05 : to.h + 0.9, head.z + (to.z - head.z) * k);
  }

  // Det blir mørkt når du flyttes, og når du hopper over.
  veil(delta) {
    const { game } = this;
    if ((!this.leaving && this.hint.update(delta)) || this.leaving) this.leaving = (this.leaving ?? 0) + delta;
    if (this.leaving > 0.6) { this.go({ bed: true }); return; }
    let dark = Math.max(this.summit?.dark ?? 0, Math.min(1, (this.leaving ?? 0) / 0.5));
    if (this.moving) {
      this.moving.time += delta;
      const { time, to } = this.moving;
      dark = Math.max(dark, smooth(time, 0, 0.35) * (1 - smooth(time, 0.6, 1)));
      if (time > 0.45 && !this.moving.done) { this.moving.done = true; this.put(to); this.since = 0; this.face(this.moving.see); this.moving.then?.(); this.game.say(this.moving.say ?? 'Here we are!', this.moving.say ? 3.2 : 2.2); }
      if (time > 1) this.moving = null;
    }
    if (this.clearing > 0) { this.clearing = Math.max(0, this.clearing - delta / 0.5); dark = Math.max(dark, this.clearing); } // det blir lyst etter filmen
    if (dark > 0 || this.veiled) { game.veil.visible = dark > 0; game.veil.material.opacity = dark; this.veiled = dark > 0; }
  }

  put(to) {
    const { game } = this;
    game.slings?.drop(false);
    game.arms.letGo();
    game.low = to.h - this.taller;
    game.body.position.x += to.x - game.head.x;
    game.body.position.z += to.z - game.head.z;
    game.body.position.y = game.low;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.fallSpeed = 0;
    game.gliding = null;
  }

  // Etterpå ser du mot det neste stedet, så du skjønner hvor du er.
  face(to) {
    const { game, game: { head, forward } } = this;
    if (!to) return;
    const off = Math.atan2(-(to.x - head.x), -(to.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)));
  }

  // --- Sprangene ---

  // Sender deg til sted nummer i. Kroppen følger buen helt til du er der, så du lander midt på uansett hvor du ser eller hva hendene gjør.
  launch(i, over) {
    const { game } = this;
    const to = STATIONS[i];
    const from = { x: game.head.x, z: game.head.z, h: this.feet };
    game.slings?.drop(false);
    game.arms.letGo();
    if (this.grabs) { this.grabs = false; game.keys.delete('KeyV'); }
    game.stuck = true;
    game.gliding = null;
    game.fallSpeed = 0;
    this.flight = { i, from, to, ...hop(from, to, over), t: 0, x: from.x, z: from.z };
    if (i > this.stop) this.row = STATIONS[this.stop].cap ? (this.row ?? 0) + 1 : 0;
    this.stop = i;
    this.since = 0;
    game.shudder?.(0.4, 80);
    game.sound?.from('armslag', game.head.toArray(), { level: 0.5, rate: 1.1, reach: 2 });
    if (i >= UP && !this.summit) this.summit = new Summit(this.chapter, this);
  }

  fly(delta) {
    const { game, flight } = this;
    if (!flight) return;
    flight.t = Math.min(flight.time, flight.t + delta);
    const { from, to, time, t } = flight;
    const k = t / time;
    const [x, z] = [from.x + (to.x - from.x) * k, from.z + (to.z - from.z) * k];
    game.body.position.x += x - flight.x;
    game.body.position.z += z - flight.z;
    Object.assign(flight, { x, z });
    game.low = heightIn(from, flight, t) - this.taller;
    game.body.position.y = game.low;
    game.body.updateMatrixWorld(true);
    game.head.setFromMatrixPosition(game.camera.matrixWorld);
    game.dragged = Math.max(game.dragged ?? 0, 0.55); // kanten av synsfeltet blir litt mørkere i fart
    this.look(delta);
    if (t < time) return;
    this.flight = null;
    game.stuck = false;
    game.arms.letGo();
    this.land(to);
  }

  // Du lander. Er det en sopp, går det rett videre.
  land(to) {
    const { game, row = 0, stop } = this;
    game.low = to.h - this.taller;
    this.since = this.shouts = 0;
    this.aim();
    const at = [to.x, to.h, to.z];
    if (to.cap) {
      this.way.hit(to, this.chapter.bounce);
      game.sound?.from('kroppsfall', at, { level: 0.8, rate: 1.4 + STREAK * row, reach: 3 });
      game.world.puffs?.ring(to.x, to.h + 0.05, to.z, 0.6, { many: 5, size: 0.35, seconds: 0.8, up: 0.4 });
      game.shudder?.(0.6, 90);
      this.cheer(stop);
      if (stop === CITY && !this.toured && this.commons.city.throng) { this.toured = true; this.visit(to); return; }
      this.launch(stop + 1);
      return;
    }
    game.sound?.from('kroppsfall', at, { level: 0.6, rate: 1.2, reach: 3 });
    game.shudder?.(0.4, 90);
  }

  // Et blikk på byen, og så spretter du videre fra den samme soppen.
  visit(to) {
    const { game } = this;
    game.stuck = true;
    game.quest.finale = new TownFilm(game, this.commons, this.stop, [...this.mates.map((m) => m.chimp.root), this.way.dots, this.way.rings], () => {
      game.trip = null;
      game.stuck = false;
      this.put(to);
      this.face(STATIONS[this.stop + 1]);
      this.clearing = 1;
      this.launch(this.stop + 1);
    });
  }

  // I brillene snur du deg selv. Men veien går i ring, så ser du langt bort fra den idet du lander, vrir det ene rykket deg inn mot den.
  aim() {
    const { game, game: { head, forward, inVR }, stop } = this;
    if (!inVR) return;
    const to = STATIONS[stop + 1] ?? MAIN_END;
    const off = Math.atan2(-(to.x - head.x), -(to.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    if (Math.abs(turn) > ASTRAY) game.turnBody(Math.sign(turn) * Math.min(TURNS, Math.abs(turn)));
  }

  // De som er nær deg, ler og jubler på veien.
  cheer(i) {
    const { game, mates } = this;
    if (i % 3 === 1) { chatter(game, 'deg', i % 2 ? 'latter' : 'jubel'); return; }
    const near = mates.filter((m) => gap(m, game.head) < 12);
    if (near.length) chatter(game, near[i % near.length], i % 2 ? 'jubel' : 'latter');
  }

  // På skjerm snus blikket mykt dit det bærer. I brillene ser du dit du vil.
  look(delta) {
    const { game, game: { head, forward, inVR }, flight, stop } = this;
    if (inVR) return;
    const next = STATIONS[stop + 1] ?? MAIN_END;
    const k = smooth(flight.t / flight.time, 0.4, 1);
    const [x, z] = [flight.to.x + (next.x - flight.to.x) * k, flight.to.z + (next.z - flight.to.z) * k];
    const { see } = flight.to;
    if (Math.hypot(x - head.x, z - head.z) < 0.8) return;
    const [a, b] = [Math.hypot(x - head.x, z - head.z), see ? Math.hypot(see.x - head.x, see.z - head.z) : 1];
    const part = see ? SEES : 0; // litt mot det som skjer ved siden av
    const off = Math.atan2(-((x - head.x) / a + (part * (see?.x - head.x || 0)) / b), -((z - head.z) / a + (part * (see?.z - head.z || 0)) / b)) - Math.atan2(-forward.x, -forward.z);
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 2.4));
  }

  // --- Der du står ---

  // Går du mot soppen, eller hopper, er du i gang. Havner du på en av soppene på en annen måte, går det også videre derfra.
  step(delta) {
    const { game, game: { head, keys, forward }, feet, stop } = this;
    const jumps = (game.arms.jumps ?? 0) + (game.jumps ?? 0);
    const hopped = jumps > (this.jumps ?? jumps);
    this.jumps = jumps;
    const on = STATIONS.findIndex((s, i) => i > SHORE && i < UP && (s.cap ? gap(head, s) < s.r + 0.2 : gap(head, s) < 2 && i > stop) && Math.abs(feet - s.h) < 0.35);
    if (on > SHORE && STATIONS[on].cap) { this.stop = on; this.land(STATIONS[on]); return; }
    if (on === RAFT) { this.stop = RAFT; this.since = 0; return; }
    const here = STATIONS[stop];
    this.fell = stop > SHORE && feet < here.h - 1.5 ? (this.fell ?? 0) + delta : 0;
    if (this.fell > FELL) { this.back(); return; }
    if (stop !== SHORE) return;
    const next = STATIONS[stop + 1];
    const far = gap(head, next);
    const eager = hopped || (game.inVR ? this.pace > 0.3 : keys.has('KeyW') || keys.has('KeyV'));
    const toward = ((next.x - head.x) * forward.x + (next.z - head.z) * forward.z) / (far || 1) > 0.4;
    if (far < next.r + 1 || (eager && toward && far < next.r + 2.4) || (hopped && toward && far < 6)) this.launch(stop + 1);
  }

  // Du falt i vannet. Et stort sprett tar deg opp igjen.
  back() {
    const here = STATIONS[this.stop];
    const { game } = this;
    this.fell = 0;
    if (here.h - this.feet > HIGHEST || gap(game.head, here) > 14) { this.moving = { time: 0, to: here, see: STATIONS[this.stop + 1] }; return; }
    game.sound?.from('plaskstor', game.head.toArray(), { level: 1, rate: 1.1, reach: 6 });
    chatter(game, 'deg', 'latter');
    this.launch(this.stop);
  }

  // Kiki holder lianen fram. Griper du, svinger du over, og slipper du før tiden, flyr du videre likevel.
  vine(delta) {
    const { game, game: { head, slings, inVR, keys }, stop, since } = this;
    if (!slings || stop !== RAFT) return;
    const swing = this.swing = slings.list[this.chapter.tied.indexOf(SWING)];
    if (slings.held?.sling === swing) {
      this.hung = (this.hung ?? 0) + delta;
      if (!inVR) { keys.add('KeyV'); this.grabs = true; }
      const past = (head.x - swing.top.x) * WX + (head.z - swing.top.z) * WZ;
      if (past > FARTHEST || this.hung > LONGEST) { this.hung = 0; this.launch(stop + 1, 0.6); }
      return;
    }
    if (this.hung) { this.hung = 0; this.launch(stop + 1, 0.6); return; }
    if (Math.abs(this.feet - STATIONS[RAFT].h) > 0.6) return;
    const out = new THREE.Vector3(-WX * HOLDS, 0, -WZ * HOLDS);
    out.y = -Math.sqrt(swing.long ** 2 - HOLDS ** 2);
    swing.end.lerp(out.add(swing.top), Math.min(1, delta * 5));
    swing.speed.set(0, 0, 0);
    swing.free = 0;
    let [side, hand] = [null, null];
    if (inVR) {
      const hands = game.hands();
      for (const s of ['L', 'R']) {
        game.keyshow?.need(game.graspKey(s), s);
        if (since > 0.4 && game.holding(s) && hands[s]) [side, hand] = [s, hands[s].position.clone()];
      }
    } else if (since > 0.4 && (keys.has('KeyW') || keys.has('KeyV') || this.clicks)) {
      [side, hand] = ['R', head.clone().add({ x: 0, y: 0.34, z: 0 })];
      keys.add('KeyV');
      this.grabs = true;
    }
    if (!side) return;
    this.hung = 0.001;
    slings.grab(side, { sling: swing, long: Math.min(swing.long, hand.distanceTo(swing.top)) }, hand);
    slings.held.speed.x += WX * KICK;
    slings.held.speed.z += WZ * KICK;
    chatter(game, 'deg', 'jubel');
  }

  // Blir du stående, roper de på deg. Så kommer Mango, og til slutt blir du hjulpet videre.
  help() {
    const { game, stop, since, mates } = this;
    if (this.moving || stop >= TOP) return;
    const late = since - (stop === SHORE ? LEAVES[KIKI] : 0);
    if (late > SHOUTS * ((this.shouts ??= 0) + 1)) {
      this.shouts++;
      const near = [...mates].sort((a, b) => gap(a, game.head) - gap(b, game.head));
      if (near.length) chatter(game, near[this.shouts % near.length], 'kom');
      if (this.shouts % 3 === 2 && stop === SHORE && !telling(game)) tell(game, this.shouts % 2 && has('folg') ? 'folg' : 'sprett', { mates });
    }
    if (late < 0) this.shouts = 0;
    if (late > SHOUTS) this.leads(stop === RAFT ? { x: SWING.x - WX * HOLDS, z: SWING.z - WZ * HOLDS, h: STATIONS[RAFT].h + 0.3 } : STATIONS[stop + 1]);
    else game.beckon = null;
    if (stop === RAFT && since > GRIPS * ((this.taught ??= 0) + 1) && !telling(game)) { this.taught++; game.say(game.inVR ? 'Reach for the vine\nand squeeze your pointer finger!' : 'Press SPACE\nto grab the vine!', 4); }
    if (stop === RAFT && since > STUCK) this.launch(stop + 1);
    else if (stop === SHORE && since > IDLE) { if (gap(game.head, STATIONS[1]) < 9) this.launch(1); else this.moving = { time: 0, to: STATIONS[1], see: STATIONS[2] }; }
  }

  // --- Vennene ---

  // Dit hver av dem skal nå. De spretter samtidig med deg, to foran og Kiki ved siden av, og venter der de er når du blir stående.
  lead(m) {
    const { stop, since, time, flight } = this;
    if (['arc', 'seek', 'tumble'].includes(m.act?.name)) return null;
    if (stop === SHORE && time < LEAVES[m.id]) return this.shore(m);
    let want = Math.min(TOP, stop + AHEAD[m.id]);
    if (stop === RAFT) want = stop + [1, 0, 2][m.id]; // Kiki holder lianen for deg
    const late = since - (stop === SHORE ? LEAVES[KIKI] : 0);
    const fetches = m.id === KIKI && !flight && stop === SHORE && late > FETCHES && (late - FETCHES) % ROUND < ROUND / 2;
    if (fetches) want = stop;
    const here = STATIONS[m.leg];
    if (m.leg !== want) {
      if (m.leg === SHORE && gap(m, STATIONS[1]) > 3.2) return { ...STATIONS[1], close: 2, speed: 5 }; // tilløpet
      this.leap(m, m.leg + Math.sign(want - m.leg));
      return null;
    }
    if (here.cap) { // spretter på stedet og vinker til du kommer
      if (this.mates.some((o) => o !== m && o.leg === m.leg && o.id > m.id)) return { x: m.x, z: m.z, act: 'hop' };
      m.begin('arc', { length: Infinity, to: { x: here.x, z: here.z, h: here.h }, need: 0.95, arch: 1.05, eyes: this.game.head, clear: (c) => this.clear(c, m) });
      return null;
    }
    if (m.leg === SHORE) { const { x, z } = this.game.head; const s = STATIONS[1]; const far = gap(this.game.head, s) || 1; const [dx, dz] = [(s.x - x) / far, (s.z - z) / far]; return { x: x + 1.7 * dx - 1.4 * dz, z: z + 1.7 * dz + 1.4 * dx, close: 0.5, speed: 5, act: waves(time, m.id, this.pace) }; } // ved siden av veien din, ikke i den
    if (m.leg === RAFT) return { x: here.x - WX * 0.5 - WZ * KIKIS, z: here.z - WZ * 0.5 + WX * KIKIS, close: 0.3, speed: 3, act: waves(time, 0, this.pace) }; // ved siden av lianen, så du ser den
    const [a, b] = SPREAD[m.id];
    return { x: here.x - 1.4 + a, z: here.z - 2 + b, close: 0.5, speed: 3, act: 'hop' };
  }

  // Er vennen på vei gjennom deg, viker den til sin side av veien din.
  clear(c, m) {
    const { game: { head }, stop, flight } = this;
    const near = (ROOM - gap(c, head)) * (1 - smooth(Math.abs(c.ground + 0.6 - head.y), HEIGHT * 0.5, HEIGHT));
    if (near <= 0) return;
    const [from, to] = flight ? [flight.from, flight.to] : [head, STATIONS[Math.min(TOP, stop + 1)]];
    const far = gap(from, to) || 1;
    const side = m.id === PIP ? -1 : 1;
    c.x += (side * near * (to.z - from.z)) / far;
    c.z -= (side * near * (to.x - from.x)) / far;
  }

  leap(m, i) {
    const to = STATIONS[i];
    const dips = STATIONS[m.leg].swing && i > m.leg;
    const [a, b] = to.cap ? [0, 0] : i === TOP ? [0.6 * (m.id - 1), 0] : i === SHORE ? [0, -2.2] : SPREAD[m.id];
    const spot = { x: to.x + a, z: to.z + b, h: to.h };
    const { time } = hop({ x: m.x, z: m.z, h: m.chimp.ground }, spot);
    m.leg = i;
    m.begin('arc', { length: Infinity, to: spot, dips, need: dips ? 1.9 : time, arch: arch(time), clear: (c) => this.clear(c, m) });
    if (dips) chatter(this.game, m, 'jubel');
  }

  // Mens dere møtes på stranda: Pip helt borte hos deg, og de to andre hopper av glede.
  shore(m) {
    if (m.id === PIP) {
      const { head, forward: f } = this.game;
      const far = Math.hypot(f.x, f.z) || 1;
      return { x: head.x + (1.8 * f.x - 0.8 * f.z) / far, z: head.z + (1.8 * f.z + 0.8 * f.x) / far, close: 0.3, speed: 4, act: waves(this.time) }; // litt til siden, så teksten ikke dekker ansiktet
    }
    const [x, z] = FROM[m.id];
    return { x, z, close: 0.5, speed: 3, act: m.id === BO ? 'beat' : 'hop' };
  }

  go(more) {
    this.over = true;
    this.game.quest.unmet = true;
    this.game.whisk({ to: 'martins-kart', dark: true, ...more });
  }

  leave() {
    this.gone = true;
    for (const name of ['mousedown', 'mouseup']) removeEventListener(name, this.mouse);
    this.summit?.quiet();
    if (this.grabs) this.game.keys.delete('KeyV');
    this.hint.dispose();
    this.way.dispose();
    this.commons.dispose();
    this.butterfly.dispose();
    if (this.flight) this.game.stuck = false;
    this.game.wordsAt = undefined;
    this.guide.dispose();
    this.game.beckon = null;
    for (const m of [...this.mates]) m.dispose();
    if (this.game.me) this.game.me.legs = false;
  }
}
