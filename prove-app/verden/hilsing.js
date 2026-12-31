// Det du gjør mot Pip, Bo og Kiki på toppen: vinker, slår deg på brystet, holder opp hånda for en high five, gir dem noe, setter deg, eller bare ser på dem.
// Her merkes det, og så sies det til den som bestemmer hva vennene gjør, se vennedag.js. Hva de husker om deg, står i vennskap.js.
import * as THREE from 'three';
import { ask, follows } from './flokk.js';
import { between, gap } from './smaatt.js';
import { bond, lately, memory, shared, slaps } from './vennskap.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const YES = [['Snacks first?', 'hei'], ['Try to keep up!', 'jubel'], ['You need a brain.', 'jubel']]; // når du ber dem bli med
const BYE = [['More food for me.', 'hei'], ['Bye, slowpoke!', 'kom'], ['Good luck. Ha.', 'hei']];
const FIVE = 1.45;           // så nær må du stå for å slå i hånda, i meter
const SEES = 13;             // og så langt unna ser de at du vinker
const LOOKS = 1.1;           // sekunder du ser på en før den ser tilbake
const VISITS = [55, 95];     // sekunder mellom hver gang en av dem finner på noe med deg
const HUGS = 0.12;           // og så ofte er det en klem
const GREETS = 45;           // så lenge må du ha vært borte før de hilser igjen
const TEASES = [0.1, 0.4, 0]; // så ofte trekker hver av dem hånda unna. Det er mest Kiki
const SITS = 7;              // sekunder dere sitter sammen før den sier noe
const V = (...a) => new THREE.Vector3(...a);

export class Hello {
  constructor(day) {
    Object.assign(this, { day, game: day.game, time: 0, stare: null, hands: { L: {}, R: {} }, sign: null, gone: 99, hug: between(...VISITS) * 0.6, still: 0, rest: 0, sat: null, forced: [0, 0, 0], beats: [] });
  }

  // Ber vennen om noe. Den som bestemmer, gjør det, og er det en annen, får den en melding.
  want(i, w, g = {}) {
    const { day } = this;
    if (day.leads) this.grant(i, w, g, day.mine);
    else day.play.tell('vil', { i, w, g, til: 0 });
  }

  // Verten: noen vil noe med en av vennene.
  grant(i, w, g, seat) {
    const { day } = this;
    const m = day.mates[i];
    if (!m || !day.leads) return;
    const who = seat;
    if (w === 'vink') day.respond(m, i === BO ? 'chill' : 'wave', { long: 2.3, who });
    else if (w === 'tull') { if (!m.wanted && !m.item) day.visits(m, seat); }
    else if (w === 'bryst') day.respond(m, i === BO ? 'beat' : i === KIKI ? 'hop' : 'nods', { long: 2, who });
    else if (w === 'tommel') day.respond(m, 'nods', { long: 1.5, who });
    else if (w === 'klapp') day.respond(m, 'clap', { long: 2.6, args: { times: 3 }, who });
    else if (w === 'fem') day.respond(m, 'five', { long: 6.5, args: { times: Math.min(3, Math.max(1, g.times | 0)), tease: g.tease ? 1 : 0 }, who });
    else if (w === 'klem') day.respond(m, 'seek', { long: 14, who });
    else if (w === 'skvett') day.respond(m, i === PIP ? 'startle' : 'peek', { long: 1.7, args: { x: g.x, y: g.y, z: g.z } });
    else if (w === 'tok') day.took(m, seat);
    else if (w === 'fikk') this.got(m, g, who);
    else if (w === 'sitter') { if (!m.wanted) { m.wanted = true; day.start([m], day.joins(m, seat, Number.isInteger(g.n) ? g.n : null)); } }
  }

  // Den fikk noe av deg. Alle liker det på sin måte: brent smaker bare Bo, og Kiki elsker lykter.
  got(m, { kind, form }, who) {
    const { day } = this;
    if (m.item) day.drop(m);
    const scared = day.scripts.find((s) => s.cast.includes(m));
    if (scared) day.stop(m);
    if (kind === 'lykt') { day.give(m, 'lykt'); day.respond(m, 'lamp', { long: 8, who, then: () => day.drop(m) }); return; }
    day.give(m, kind, form);
    const sour = kind === 'pinne' && form !== 2 && !(m.id === BO && form === 3) && form !== 1;
    day.respond(m, kind === 'pinne' ? 'munch' : 'sip', { long: kind === 'pinne' ? 3.2 : 2.8, args: { sour: sour ? 1 : 0 }, who, then: () => { day.drop(m); if (!sour) day.respond(m, m.id === BO ? 'beat' : m.id === KIKI ? 'tumble' : 'hop', { long: m.id === KIKI ? 0.95 : 1.8, who }); } });
  }

  // Du ber den bli med deg, eller bli her. Den følger etter deg, og med gjennom portalen, se flokk.js.
  team(m) {
    const on = !follows(m.id);
    ask(m.id, on);
    this.day.say(m, ...(on ? YES : BYE)[m.id]);
    this.want(m.id, on ? 'bryst' : 'vink');
    this.game.shudder?.(0.4, 60);
    if (on && !this.told) { this.told = true; this.game.say(`${m.who.name} follows you.
Also through portals.`, 3.5); }
  }

  // Noe dere gjorde sammen, til neste gang.
  did(m, what, last = null) { shared(m.id, what, last); }

  // --- High five ---

  // Hånda til vennen er oppe. Slår du i den, smeller det.
  // asks er sant når det var vennen som rakte opp hånda. Da må du svare, også på skjerm.
  fives(m, seat, asks = 0) {
    const { day, game } = this;
    const mine = seat === day.mine;
    return {
      touch: (at, far) => {
        if (!mine) { if (!this.forced[m.id]) return false; this.forced[m.id]--; return true; }
        if (asks && this.time - (this.yes ?? -9) < 1) return true; // med knappen
        if (!game.inVR) return !asks;
        const side = ['L', 'R'].find((s) => game.hands()[s]?.position.distanceTo(at) < far + 0.05);
        if (side) this.side = side;
        return Boolean(side);
      },
      onFool: () => { if (mine) day.play.tell('slag', { i: m.id }); day.laugh(m); if (mine) day.say(m, 'Too slow!', 'jubel'); },
      onHit: (at, n) => {
        game.sound?.from('klapp-2', at.toArray(), { level: 1, rate: 0.92 + 0.09 * n, reach: 4 });
        game.spark?.(at, 8);
        if (!mine) return;
        game.shudder?.(0.8, 80, this.side ?? 'R');
        day.play.tell('slag', { i: m.id });
      },
      onDone: () => {
        m.cry('sjimp-glad', 0.9);
        if (!mine) return;
        const was = slaps(m.id);
        this.did(m, 'fives');
        if (slaps(m.id) > was) game.say(`New handshake\nwith ${m.who.name}!`, 2.5);
      },
    };
  }

  // Er noen nær nok til at hånda di er ment for den?
  facing(far, wide = 0.75) {
    const { head, forward } = this.game;
    const flat = Math.hypot(forward.x, forward.z) || 1;
    let best = null;
    for (const m of this.day.mates) {
      const d = gap(m, head);
      if (d > far || Math.abs(m.chimp.ground - head.y) > 2.6 || !m.chimp.root.visible) continue;
      const straight = ((m.x - head.x) * forward.x + (m.z - head.z) * forward.z) / (d * flat || 1);
      if (straight > wide && (!best || d < best.d)) best = { m, d };
    }
    return best?.m ?? null;
  }

  five(m) {
    if (m.act?.name === 'five') this.yes = this.time;
    if (this.rest > 0 || m.act?.name === 'five') return;
    this.rest = 3;
    this.want(m.id, 'fem', { times: slaps(m.id), tease: bond(m.id).fives > 1 && Math.random() < TEASES[m.id] });
  }

  wave() {
    if (this.rest > 0) return;
    this.rest = 2;
    const { head } = this.game;
    const list = this.day.mates.filter((m) => gap(m, head) < SEES && m.chimp.root.visible).sort((a, b) => gap(a, head) - gap(b, head)).slice(0, 2);
    for (const m of list) this.want(m.id, 'vink');
  }

  // Gestene på tastaturet.
  signed(id) {
    const near = this.facing(FIVE + 0.5);
    if (id === 'wave' || id === 'five') { if (near) this.five(near); else this.wave(); return; }
    const w = { chest: 'bryst', thumb: 'tommel', clap: 'klapp' }[id];
    if (!w) return;
    const { head } = this.game;
    for (const m of this.day.mates) if (gap(m, head) < 7) this.want(m.id, w);
  }

  // Hendene i brillene: opp og stille nær en venn er en high five, opp og fram og tilbake er å vinke, og begge mot brystet er å slå seg på det.
  feel(delta) {
    const { game, day } = this;
    const { head, forward } = game;
    const hands = game.hands();
    const chest = head.clone().add(V(0.1 * forward.x, -0.46, 0.1 * forward.z));
    for (const side of ['L', 'R']) {
      const h = hands[side]?.position;
      const s = this.hands[side];
      if (!h || day.play.held[side] || game.arms?.climbing) { s.up = 0; s.was = null; continue; }
      const own = h.clone().sub(head);
      const across = own.x * -forward.z + own.z * forward.x;
      const up = own.y > -0.1;
      s.up = up ? (s.up ?? 0) + delta : 0;
      if (own.y < -0.24) s.ready = true; // hånda må ned igjen før neste
      if (up && s.was !== null && s.was !== undefined) {
        const speed = (across - s.was) / Math.max(delta, 0.004);
        const way = speed > 0.35 ? 1 : speed < -0.35 ? -1 : 0;
        if (way && way !== s.way) { s.way = way; (s.turns ??= []).push(this.time); }
        s.turns = (s.turns ?? []).filter((t) => this.time - t < 1.3);
        if (s.turns.length > 3) { s.turns = []; s.up = 0; this.wave(); }
      }
      s.was = across;
      if (s.ready && s.up > 0.28 && (s.turns?.length ?? 0) < 2) { const m = this.facing(FIVE, 0.6); if (m && h.distanceTo(m.at(0, 0.85, 0)) > 0.4) { s.ready = false; this.five(m); } }
      const far = h.distanceTo(chest);
      if (far > 0.42) s.out = true;
      if (s.out && far < 0.3) { s.out = false; this.beats.push({ side, at: this.time }); }
    }
    this.beats = this.beats.filter((b) => this.time - b.at < 2);
    if (this.beats.length > 3 && new Set(this.beats.map((b) => b.side)).size === 2) { this.beats = []; this.signed('chest'); }
  }

  // --- Å gi ---

  // Den du ser på mens du holder noe, på skjerm.
  get taker() { return this.day.play.held.R ? this.facing(2, 0.86) : null; }

  give(side, m) {
    const { day } = this;
    const { play } = day;
    const t = play.held[side];
    if (!t || (m.item && m.react)) return false;
    const form = t.kind === 'pinne' ? play.shapeOf(t) : t.kind === 'kopp' ? (t.left > 0 ? t.taste : 3) : 0;
    if ((t.kind === 'pinne' && (form === 4 || form === 0)) || (t.kind === 'kopp' && form === 3)) return false; // det er ingenting igjen, eller det er rått
    play.held[side] = null;
    t.mesh?.removeFromParent();
    play.show();
    this.game.shudder?.(0.35, 60, side);
    this.want(m.id, 'fikk', { kind: t.kind, form });
    this.did(m, 'gifts', t.kind === 'pinne' && form === 2 ? 'That marshmallow. Mmm.' : null);
    return true;
  }

  // I brillene holder du det opp til munnen dens.
  feed() {
    const { day } = this;
    for (const side of ['L', 'R']) {
      const t = day.play.held[side];
      if (!t || day.play.time - t.since < 1) continue;
      const at = t.kind === 'pinne' ? t.at.clone().addScaledVector(day.play.palm(side)?.way ?? V(), 0.58) : t.at;
      for (const m of day.mates) if ((!m.react || ['five', 'wave'].includes(m.react.a)) && at.distanceTo(m.at(0, 0.6, 0.24)) < 0.24 + (t.kind === 'lykt' ? 0.15 : 0)) { this.give(side, m); break; }
    }
  }

  // Du tok det den rakte fram.
  take(m) {
    const { day } = this;
    m.took = day.time;
    if (!day.leads) { day.drop(m); if (m.act?.name === 'offer') m.act.given = true; }
    this.want(m.id, 'tok');
    this.did(m, 'gifts');
  }

  // Kiki tok marshmallowen din. Er den en annens, får den vite det.
  lose(seat, side) {
    const { day } = this;
    if (seat !== day.mine) { day.play.tell('mistet', { til: seat, s: side }); return; }
    const t = day.play.held[side];
    if (!t) return;
    day.play.held[side] = null;
    t.mesh?.removeFromParent();
    this.game.shudder?.(0.5, 90, side);
    day.play.show();
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, day } = this;
    const { head } = game;
    this.time += delta;
    this.rest -= delta;
    if (!day.top.open || day.play.on === false) { this.gone += delta; return; }
    if (this.gone > GREETS && day.mates.some((m) => gap(m, head) < SEES)) this.greet();
    if (day.mates.some((m) => gap(m, head) < 20)) this.gone = 0; else this.gone += delta;
    if (game.inVR) { this.feel(delta); this.feed(); } else {
      const { now } = game.signs ?? {};
      if (now && now !== this.sign) this.signed(now.id);
      this.sign = now ?? null;
    }
    // Ser du på en, ser den tilbake.
    const seen = this.facing(6, 0.965);
    if (seen !== this.stare?.m) this.stare = seen ? { m: seen, for: 0 } : null;
    if (this.stare && (this.stare.for += delta) > LOOKS) { this.stare.for = -5; seen.glance = 1.6; }
    this.together(delta);
    // Står du stille, finner den du ser på, på noe med deg.
    const moved = this.was ? gap(head, this.was) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    this.still = moved > 0.5 ? 0 : this.still + delta;
    this.hug -= delta;
    if (this.hug < 0 && this.still > 3 && !day.play.resting && !day.play.held.L && !day.play.held.R) {
      const m = this.facing(4.5, 0.6);
      if (m && !m.react && !m.wanted && !m.item && day.scripts.every((s) => !s.cast.includes(m) || s.cast.length === 1)) { this.hug = between(...VISITS); this.want(m.id, Math.random() < HUGS ? 'klem' : 'tull'); }
    }
  }

  greet() {
    const { day, game: { head } } = this;
    this.gone = 0;
    day.ignored = 0;
    const list = day.mates.filter((m) => gap(m, head) < SEES).sort((a, b) => gap(a, head) - gap(b, head));
    for (const m of list.slice(0, 2)) this.want(m.id, 'vink');
    const words = list.map((m) => [m, lately(m.id)]).find(([, w]) => w);
    if (words) this.later = { at: this.time + 1.2, m: words[0], text: words[1] };
  }

  // Dere sitter ved siden av hverandre. Etter en stund sier den noe den husker.
  together(delta) {
    const { day } = this;
    if (this.later && this.time > this.later.at) { day.say(this.later.m, this.later.text, 'hei'); this.later = null; }
    const { resting } = day.play;
    if (!resting) { this.sat = null; return; }
    if (this.sat?.s !== resting.s) this.sat = { s: resting.s, for: 0, with: 0 };
    const { sat } = this;
    sat.for += delta;
    if (sat.for > 3 && !sat.asked) {
      sat.asked = true;
      const n = this.seatNear(resting.s);
      const m = [...day.mates].filter((o) => !o.wanted && !o.react).sort((a, b) => gap(a, resting.s) - gap(b, resting.s))[0];
      if (m && n !== undefined && !day.mates.some((o) => gap(o, resting.s) < 2)) this.want(m.id, 'sitter', { n });
    }
    const beside = day.mates.find((m) => ['settle', 'lounge', 'snooze'].includes(m.act?.name) && gap(m, resting.s) < 4.2);
    sat.with = beside ? sat.with + delta : 0;
    if (beside && sat.with > SITS && !sat.said) { sat.said = true; this.did(beside, 'sits'); if (beside.act.name !== 'snooze') day.say(beside, memory(beside.id), 'undring'); }
  }

  // Det ledige setet nærmest ditt. null er sekken dens egen, i paviljongen.
  seatNear(s) {
    const { day } = this;
    if (s.z < 32 && Math.abs(s.x - 55.5) < 3) return null;
    const free = day.seats.map((o, n) => ({ n, d: gap(o, s), o })).filter(({ d, o }) => d > 0.4 && d < 5 && Math.abs(o.y - s.y) < 1 && !day.play.taken(o) && day.mates.every((m) => gap(m, o) > 0.6)).sort((a, b) => a.d - b.d);
    return free[0]?.n;
  }
}
