// Et slåsspill sett fra siden: to apekatter, to knapper og et spesialslag når måleren er full nok. Best av tre runder.
// Som i tennis.js går alt i faste skritt og styres bare av knappene og frøet.
import { C, H, Pixels, W, blend, dice, drawApe, widthOf } from './piksler.js';
import { cheer, idle, leap, run, sulk } from './aper.js';
import { head } from './tennis.js';

const STEP = 1 / 60;
const GROUND = 168;
const SIZE = 1.22;
const EDGE = [20, W - 20];
const APART = 21;            // så nær hverandre kan de stå
const PULL = 520;
const ROUND = 45;            // sekunder
const COST = 50;             // så mye av måleren et spesialslag bruker

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// speed er farten, power hvor hardt de slår, og tough hvor mye de tåler.
export const FIGHTERS = [
  { name: 'RIKO', move: 'BOOMERANG', speed: 78, power: 1, tough: 1.02, special: 'bue', looks: { hat: 'band', gloves: true }, colours: ['#2a0f0c', '#ee7a2a', '#ffb254', '#a8461c', '#ffdcae', '#e0a070', '#3a78d8', '#24428f'] },
  { name: 'BRICK', move: 'QUAKE', speed: 58, power: 1.08, tough: 1.02, special: 'skjelv', looks: { hat: 'cap', build: 1.2, vest: true }, colours: ['#0e1020', '#6f7590', '#a4abc4', '#444a66', '#e8d4c0', '#b89c8c', '#ffcf3a', '#b87818'] },
  { name: 'MIRA', move: 'LIGHTNING', speed: 86, power: 1, tough: 1.06, special: 'lyn', looks: { hat: 'goggles' }, colours: ['#180c30', '#7a50d8', '#b48cff', '#4a2c9c', '#f8dcd0', '#e0a0a0', '#2fd0c0', '#1a8478'] },
  { name: 'OTIS', move: 'COCONUT', speed: 64, power: 1.02, tough: 1, special: 'nott', looks: { hat: 'beard', vest: true }, colours: ['#1a100c', '#8a5a34', '#b88450', '#573422', '#f0cfa0', '#c08c60', '#2b9a55', '#1a5a3c'] },
];

// Tidene er i seksti deler av et sekund: før slaget treffer, så lenge det kan treffe, og til den er klar igjen.
const MOVES = {
  slag: { wait: 5, live: 4, rest: 9, reach: 25, harm: 6, push: 70, stun: 15, up: [22, 52] },
  spark: { wait: 9, live: 5, rest: 14, reach: 34, harm: 9, push: 120, stun: 19, up: [14, 50] },
  hake: { wait: 7, live: 6, rest: 20, reach: 23, harm: 11, push: 90, stun: 20, up: [18, 78], fells: true },
  feie: { wait: 8, live: 5, rest: 18, reach: 33, harm: 7, push: 60, stun: 18, up: [0, 14], fells: true },
  flyspark: { wait: 4, live: 24, rest: 4, reach: 27, harm: 8, push: 120, stun: 20, up: [-26, 44] },
};
const SPECIALS = { bue: { wait: 14, rest: 20 }, skjelv: { wait: 20, rest: 24 }, lyn: { wait: 12, rest: 22 }, nott: { wait: 16, rest: 18 } };

export class Brawl {
  static title = 'ALLEY APES';
  static help = ['A PUNCH', 'B KICK', 'A+B SPECIAL'];

  constructor({ seed = 1, sides, say = () => {}, picks = null }) {
    Object.assign(this, { sides, say, random: dice(seed), time: 0, over: null, wins: [0, 0], round: 0, bits: [], shots: [], shake: 0, freeze: 0, shout: null, clean: 0, longest: 0 });
    this.stage = Math.floor(this.random() * 2);
    this.choice = [0, 1].map((side) => ({ at: picks?.[side] ?? (side ? 3 : 0), done: Boolean(picks), was: {} }));
    this.state = 'pick';
    this.wait = 0;
  }

  dress(screen) { this.screen = screen; this.paint(); }

  paint() { this.choice.forEach((c, i) => this.screen?.dress(i, FIGHTERS[c.at].colours)); }

  begin() {
    this.round++;
    this.state = 'ready';
    this.wait = 0;
    this.left = ROUND;
    this.shots = [];
    const meter = this.men?.map((m) => m.meter) ?? [0, 0];
    this.men = this.choice.map((c, side) => ({ side, kind: FIGHTERS[c.at], x: side ? 178 : 78, y: 0, vx: 0, vy: 0, way: side ? -1 : 1, hp: 100, shown: 100, meter: meter[side], act: 'stand', t: 0, far: 0, was: {}, combo: 0, hitAt: -9, safe: 0, flash: 0 }));
    this.say('round', { round: this.round });
  }

  step(pads) {
    this.time += STEP;
    this.shake = Math.max(0, this.shake - STEP);
    this.bits = this.bits.filter((b) => { b.left -= STEP; b.x += b.vx * STEP; b.y += b.vy * STEP; b.vy -= 260 * STEP; return b.left > 0; });
    if (this.shout && (this.shout.left -= STEP) <= 0) this.shout = null;
    this.wait += STEP;
    if (this.state === 'pick') { this.pick(pads); return; }
    if (this.state === 'ready') {
      for (const [i, m] of this.men.entries()) m.was = { ...pads[i] };
      if (this.wait > 1.9) { this.state = 'fight'; this.yell('FIGHT!', C.gold, 0.7); this.say('fight'); }
      return;
    }
    if (this.freeze > 0) { this.freeze--; return; }
    if (this.state === 'fight' && (this.left -= STEP) <= 0) this.stop(this.men[0].hp === this.men[1].hp ? -1 : this.men[0].hp > this.men[1].hp ? 0 : 1, 'TIME UP');
    // Når noen er slått ut, går alt sakte en liten stund.
    if (this.state === 'ko' && this.wait < 1 && Math.floor(this.time * 60) % 3) return;
    const [a, b] = this.men;
    for (const m of this.men) this.move(m, m.side ? a : b, this.state === 'fight' ? pads[m.side] ?? {} : {});
    this.apart(a, b);
    for (const m of this.men) this.strike(m, m.side ? a : b);
    this.fly();
    for (const m of this.men) { m.shown += clamp(m.hp - m.shown, -40 * STEP, 0); m.flash = Math.max(0, m.flash - 1); m.safe = Math.max(0, m.safe - STEP); }
    if (this.state === 'ko' && this.wait > 3) {
      if (Math.max(...this.wins) >= 2) { this.over ??= this.wins[0] > this.wins[1] ? 0 : 1; this.state = 'over'; this.wait = 0; this.say('win', { side: this.over }); } else this.begin();
    }
  }

  // --- Før kampen ---

  pick(pads) {
    this.choice.forEach((c, i) => {
      const pad = pads[i] ?? {};
      const go = Math.abs(pad.x ?? 0) > 0.5 ? Math.sign(pad.x) : 0;
      if (!c.done && go && go !== c.was.go) { c.at = (c.at + go + FIGHTERS.length) % FIGHTERS.length; this.paint(); this.say('move'); }
      if (!c.done && (pad.a || pad.c) && !c.was.a) { c.done = true; this.say('choose'); }
      c.was = { go, a: pad.a || pad.c };
    });
    if (!this.choice.every((c) => c.done)) this.ready = 0;
    else if ((this.ready = (this.ready ?? 0) + STEP) > 0.8) this.begin();
  }

  // --- Slåssingen ---

  busy(m) { return !['stand', 'walk', 'duck'].includes(m.act); }

  to(m, act, more) { Object.assign(m, { act, t: 0, landed: false, thrown: false }, more); }

  move(m, foe, pad) {
    m.t++;
    const edge = (k) => Boolean(pad[k]) && !m.was[k];
    const pressed = { a: edge('a'), b: edge('b'), c: edge('c') };
    // Knappene trykkes sjelden helt likt, så den første venter et øyeblikk på den andre.
    if (pressed.a) m.aAt = this.time;
    if (pressed.b) m.bAt = this.time;
    const both = (pressed.a || pressed.b) && Math.abs((m.aAt ?? -9) - (m.bAt ?? -99)) < 0.09;
    m.was = { a: pad.a, b: pad.b, c: pad.c };
    m.meter = Math.min(100, m.meter + 1.6 * STEP);
    const x = pad.x ?? 0;
    const y = pad.y ?? 0;
    const down = y < -0.5;
    const aloft = m.y > 0;
    m.guard = !aloft && !this.busy(m) && x * m.way < -0.3;
    const early = MOVES[m.act] && m.t < 6;                 // et slag som nettopp er begynt, kan bli til spesialslaget
    const chain = MOVES[m.act] && m.landed && m.t > MOVES[m.act].wait + 2 && !MOVES[m.act].fells && m.act !== 'flyspark';
    if ((pressed.c || both) && m.meter >= COST && !aloft && (!this.busy(m) || early || chain)) {
      m.meter -= COST;
      this.to(m, 'special');
      this.yell(m.kind.move, C.sky, 0.7, m.x, 70);
      this.say('charge', { side: m.side });
    } else if ((!this.busy(m) || chain) && (pressed.a || pressed.b)) {
      if (!chain) m.chain = 0;
      m.chain++;
      if (m.chain < 5) { this.to(m, down ? (pressed.a ? 'hake' : 'feie') : pressed.a ? 'slag' : 'spark', { hand: !m.hand }); this.say('swing', { side: m.side }); }
    } else if (m.act === 'jump' && (pressed.a || pressed.b)) { this.to(m, 'flyspark'); this.say('swing', { side: m.side }); } else if (!this.busy(m)) {
      if (y > 0.5 && !aloft) { m.vy = 214; m.vx = x * m.kind.speed * 1.25; this.to(m, 'jump'); m.y = 0.1; this.say('jump', { side: m.side }); } else {
        m.act = down ? 'duck' : Math.abs(x) > 0.3 ? 'walk' : 'stand';
        m.vx = m.act === 'walk' ? x * m.kind.speed * (x * m.way < 0 ? 0.78 : 1) : 0;
      }
    }
    if (!this.busy(m) || m.act === 'jump') { const way = Math.sign(foe.x - m.x) || m.way; if (!m.y) m.way = way; }
    const now = MOVES[m.act];
    if (now && m.act !== 'flyspark') { m.vx *= 0.8; if (m.t > now.wait + now.live + now.rest) this.to(m, 'stand'); }
    if (m.act === 'special') this.special(m, foe);
    if (m.act === 'hurt') { m.vx *= 0.9; if (m.t > m.stun) this.to(m, 'stand'); }
    if (m.act === 'block') { m.vx *= 0.86; if (m.t > 13) this.to(m, 'stand'); }
    if (m.act === 'down' && m.y <= 0 && m.t > 8) { m.vx *= 0.85; if (m.t > 52 && m.hp > 0) this.to(m, 'rise'); }
    if (m.act === 'rise') { m.vx = 0; m.safe = 0.5; if (m.t > 16) this.to(m, 'stand'); }
    if (m.y > 0 || m.vy > 0) {
      m.vy -= PULL * STEP;
      m.y += m.vy * STEP;
      if (m.y <= 0) {
        m.y = 0;
        if (m.act === 'down') { this.dust(m.x, 6); this.say('thud'); if (m.vy < -120) { m.vy = 70; m.y = 0.1; } else m.vy = 0; } else { m.vy = 0; this.to(m, 'stand'); }
      }
    }
    m.x = clamp(m.x + m.vx * STEP, ...EDGE);
    m.far += Math.abs(m.vx) * STEP;
  }

  special(m, foe) {
    const s = SPECIALS[m.kind.special];
    const { special } = m.kind;
    if (special !== 'lyn' || m.t < s.wait) m.vx = 0;
    if (m.t === s.wait) {
      const base = { side: m.side, x: m.x + m.way * 20, y: 38, way: m.way, t: 0, kind: special, harm: 15 * m.kind.power };
      this.say(special, { side: m.side });
      if (special === 'bue') this.shots.push({ ...base, vx: m.way * 205, vy: 0 });
      if (special === 'nott') this.shots.push({ ...base, y: 48, vx: m.way * 150, vy: 60 });
      if (special === 'skjelv') { this.shake = 0.35; this.shots.push({ ...base, y: 7, vx: m.way * 175, vy: 0 }); this.dust(m.x + m.way * 14, 12); }
      if (special === 'lyn') { m.vx = m.way * 330; m.thrown = true; }
    }
    if (special === 'lyn' && m.t >= s.wait) {
      if (m.t < s.wait + 16) {
        if (m.t % 2) this.bits.push({ x: m.x - m.way * 12, y: 14 + this.random() * 36, vx: 0, vy: 40, left: 0.2, colour: C.sky });
        if (!m.landed && Math.abs(foe.x - m.x) < 28 && foe.y < 50 && this.harm(m, foe, { harm: 15, push: 170, stun: 22, fells: true })) m.landed = true;
      } else m.vx *= 0.7;
    }
    if (m.t > s.wait + s.rest) this.to(m, 'stand');
  }

  apart(a, b) {
    const gap = b.x - a.x;
    if (Math.abs(gap) >= APART || Math.abs(a.y - b.y) > 42 || [a, b].some((m) => m.act === 'down')) return;
    const push = ((APART - Math.abs(gap)) / 2) * (Math.sign(gap) || 1);
    a.x = clamp(a.x - push, ...EDGE);
    b.x = clamp(b.x + push, ...EDGE);
    if (Math.abs(b.x - a.x) < APART - 1) { if (a.x <= EDGE[0] || a.x >= EDGE[1]) b.x = a.x + APART * Math.sign(b.x - a.x || 1); else a.x = b.x - APART * Math.sign(b.x - a.x || 1); }
  }

  strike(m, foe) {
    const now = MOVES[m.act];
    if (!now || m.landed || m.t < now.wait || m.t > now.wait + now.live) return;
    const ahead = (foe.x - m.x) * m.way;
    if (ahead < -8 || ahead > now.reach + 11) return;
    const [low, high] = [m.y + now.up[0], m.y + now.up[1]];
    const top = foe.y + (foe.act === 'duck' || foe.act === 'feie' ? 34 : 56);
    if (high < foe.y || low > top) return;
    if (this.harm(m, foe, now)) m.landed = true;
  }

  // Et slag treffer. Svarer nei når det ikke er noen å treffe.
  harm(m, foe, { harm, push, stun, fells }, at = null) {
    if (foe.safe > 0 || foe.act === 'down' || foe.act === 'rise' || foe.hp <= 0) return false;
    const way = at ? at.way : m.way;
    const [x, y] = at ? [at.x, at.y] : [foe.x - way * 9, Math.max(12, m.y + 36)];
    if (foe.guard || foe.act === 'block') {
      this.to(foe, 'block', { vx: way * push * 1.1 });
      foe.hp = Math.max(1, foe.hp - (fells && harm > 12 ? 2 : 0));
      foe.meter = Math.min(100, foe.meter + 6);
      this.spark(x, y, 6, C.sky);
      this.freeze = 3;
      this.say('guard', { side: foe.side });
      return true;
    }
    const much = (harm * (at ? 1 : m.kind.power)) / foe.kind.tough * (this.time - m.hitAt < 0.75 ? 0.85 : 1);
    m.combo = this.time - m.hitAt < 0.75 ? m.combo + 1 : 1;
    m.hitAt = this.time;
    this.longest = Math.max(this.longest, m.combo);
    if (m.combo > 1) this.yell(`${m.combo} HITS!`, C.gold, 0.8, m.side ? W - 42 : 42, 52);
    foe.hp = Math.max(0, foe.hp - much);
    foe.flash = 4;
    foe.meter = Math.min(100, foe.meter + 9);
    m.meter = Math.min(100, m.meter + (at || m.act === 'special' ? 2 : 13));
    const out = foe.hp <= 0;
    if (fells || out || foe.y > 0) { this.to(foe, 'down', { vx: way * push * (out ? 1.1 : 0.75), vy: out ? 190 : 140 }); foe.y = Math.max(foe.y, 0.1); } else this.to(foe, 'hurt', { vx: way * push, stun });
    foe.way = -way;
    this.spark(x, y, much > 8 ? 12 : 7, much > 8 ? C.gold : C.white);
    this.freeze = out ? 12 : much > 8 ? 6 : 4;
    this.shake = Math.max(this.shake, much > 8 ? 0.2 : 0.08);
    this.say(much > 8 ? 'heavy' : 'light', { side: foe.side });
    if (out) this.stop(m.side, 'K.O.');
    return true;
  }

  // Det som flyr: bumerangen, kokosnøtta og bølgen i gulvet.
  fly() {
    this.shots = this.shots.filter((s) => {
      s.t += STEP;
      const owner = this.men[s.side];
      const foe = this.men[1 - s.side];
      if (s.kind === 'bue') { s.vx -= s.way * 330 * STEP; s.y = 38 + 9 * Math.sin(s.t * 5); if (s.t > 0.6 && Math.abs(s.x - owner.x) < 12) return false; }
      if (s.kind === 'nott') { s.vy -= 340 * STEP; s.y += s.vy * STEP; if (s.y < 6) { if (s.bounced) return false; s.y = 6; s.vy = 150; s.bounced = true; this.dust(s.x, 3); this.say('thud'); } }
      if (s.kind === 'skjelv') this.bits.push({ x: s.x + (this.random() - 0.5) * 10, y: 4, vx: 0, vy: 60 + this.random() * 60, left: 0.25, colour: this.random() < 0.5 ? C.sand : C.amber });
      s.x += s.vx * STEP;
      const way = Math.sign(s.vx);
      if (!s.hit && Math.abs(s.x - foe.x) < 15 && s.y > foe.y - 4 && s.y < foe.y + (foe.act === 'duck' ? 32 : 58) && this.harm(owner, foe, { harm: s.harm, push: 130, stun: 22, fells: true }, { x: s.x, y: s.y, way })) { s.hit = true; if (s.kind !== 'bue') return false; }
      return s.x > -20 && s.x < W + 20 && s.t < 3;
    });
  }

  stop(side, words) {
    if (this.state !== 'fight') return;
    this.state = 'ko';
    this.wait = 0;
    if (side >= 0) this.wins[side]++;
    if (side >= 0 && this.men[side].hp > 99) this.clean = 1;
    this.winner = side;
    this.yell(words, C.red, 2.6, W / 2, 74, 4);
    this.say('ko', { side });
  }

  // Det en seier er verdt: runder, det du hadde igjen av liv, og det lengste angrepet.
  worth(side) { return this.wins[side] * 200 + Math.round(this.men[side].hp) * 3 + this.longest * 25; }

  yell(words, colour, left, x = W / 2, y = 74, size = y === 74 ? 3 : 1) { const half = widthOf(words, size) / 2 + 3; this.shout = { words, colour, left, x: clamp(x, half, W - half), y, size }; }

  spark(x, y, n, colour) { this.flashes = { x, y, left: 0.12, colour, until: this.time + 0.1 }; for (let i = 0; i < n; i++) { const a = this.random() * 6.28; const v = 60 + this.random() * 110; this.bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, left: 0.15 + this.random() * 0.2, colour }); } }

  dust(x, n) { for (let i = 0; i < n; i++) this.bits.push({ x, y: 2, vx: (this.random() - 0.5) * 130, vy: 20 + this.random() * 40, left: 0.3, colour: C.grey }); }

  // --- Boten ---

  think(side, memory, skill, random = Math.random) {
    const pad = { x: 0, y: 0, a: false, b: false, c: false };
    memory.time = (memory.time ?? 0) + STEP;
    if (this.state === 'pick') {
      const c = this.choice[side];
      memory.want ??= Math.floor(random() * FIGHTERS.length);
      const pulse = Math.floor(memory.time * 5) % 2;
      if (memory.time < 0.6 || c.done || !pulse) return pad;
      if (c.at !== memory.want) pad.x = 1; else if (memory.time > 1.6) pad.a = true;
      return pad;
    }
    if (this.state !== 'fight') return pad;
    const [m, foe] = [this.men[side], this.men[1 - side]];
    const gap = Math.abs(foe.x - m.x);
    const now = memory.time;
    // Ser den et slag komme, eller noe som flyr, blokkerer den hvis den rekker å skjønne det.
    const danger = (MOVES[foe.act] && foe.t < MOVES[foe.act].wait + MOVES[foe.act].live && gap < 48) || (foe.act === 'special' && gap < 90) || this.shots.some((s) => s.side !== side && Math.abs(s.x - m.x) < 60 && Math.sign(s.vx) === Math.sign(m.x - s.x));
    if (danger && !memory.seen) { memory.seen = now; memory.guard = random() < 0.12 + 0.62 * skill; memory.after = 0.2 - 0.14 * skill; }
    if (!danger) memory.seen = 0;
    if (danger && memory.guard && now - memory.seen > memory.after) { pad.x = -m.way; memory.next = now + 0.12; return pad; }
    if (now > (memory.next ?? 0)) {
      memory.next = now + 0.5 - 0.3 * skill + random() * 0.3;
      memory.tap = now;
      const r = random();
      const ready = m.meter >= COST && random() < 0.2 + 0.4 * skill;
      if (foe.act === 'down' || foe.act === 'rise') memory.plan = r < 0.5 ? 'back' : 'wait';
      else if (ready && (gap > 60 || m.kind.special === 'lyn') && foe.y < 10) memory.plan = 'special';
      else if (gap > 110) memory.plan = r < 0.82 ? 'near' : r < 0.92 ? 'leap' : 'wait';
      else if (gap > 42) memory.plan = r < 0.55 ? 'near' : r < 0.72 ? 'leap' : r < 0.88 ? 'wait' : 'back';
      else memory.plan = foe.y > 14 ? 'hook' : r < 0.36 ? 'punch' : r < 0.6 ? 'kick' : r < 0.72 ? 'sweep' : r < 0.8 ? 'hook' : r < 0.9 ? 'back' : 'wait';
    }
    const since = now - memory.tap;
    const tap = since < 0.05;
    switch (memory.plan) {
      case 'near': pad.x = gap > 34 ? m.way : 0; break;
      case 'back': pad.x = -m.way; break;
      case 'leap': pad.x = m.way; pad.y = tap ? 1 : 0; if (m.vy < -10 && gap < 46) pad.b = Math.floor(since * 20) % 2 === 0; break;
      case 'punch': pad.a = Math.floor(since * 60) % 16 < 4 && since < 0.2 + 0.5 * skill; break; // flere slag på rad når den er flink
      case 'kick': pad.b = tap; break;
      case 'sweep': pad.y = -1; pad.b = since > 0.04 && since < 0.1; break;
      case 'hook': pad.y = -1; pad.a = since > 0.04 && since < 0.1; break;
      case 'special': pad.c = tap; break;
      default:
    }
    return pad;
  }

  // --- Bildet ---

  draw(screen) {
    if (this.state === 'pick') { this.drawPick(screen); return; }
    stages[this.stage] ??= STAGES[this.stage]();
    screen.stamp(stages[this.stage]);
    const { time } = this;
    screen.dx = this.shake ? Math.round(3 * Math.sin(time * 80)) : 0;
    screen.dy = this.shake ? Math.round(2 * Math.sin(time * 67)) : 0;
    const loud = this.state !== 'fight';
    for (let i = 0; i < 13; i++) head(screen, 10 + i * 20, 139 + (i % 2) * 4 - Math.abs(Math.sin(time * (loud ? 9 : 4) + i * 1.7)) * (loud ? 5 : 2), WATCHERS[i % WATCHERS.length], Math.sign(this.men[0].x - 10 - i * 20));
    screen.rect(0, 149, W, 3, C.ink);
    screen.rect(0, 147, W, 2, this.stage ? C.moss : C.steel);
    for (const m of this.men) screen.rect(m.x - 15 + m.y * 0.1, GROUND + 1, 30 - m.y * 0.2, 3, this.stage ? C.deep : C.ink);
    // Den som slår, tegnes foran.
    const order = MOVES[this.men[0].act] || this.men[0].act === 'special' ? [1, 0] : [0, 1];
    for (const i of order) {
      const m = this.men[i];
      if (m.safe > 0 && Math.floor(time * 20) % 2) continue;
      const jolt = this.freeze && m.flash ? Math.round(Math.sin(time * 200) * 2) : 0;
      drawApe(screen, i, m.x + jolt, GROUND + 3 - m.y, m.way, this.pose(m), m.kind.looks, { size: SIZE, flash: m.flash > 2 ? C.white : 0, spin: m.act === 'down' ? (m.y > 0 ? Math.min(1.45, m.t * 0.09) : 1.5) : 0 });
    }
    for (const s of this.shots) this.drawShot(screen, s);
    for (const b of this.bits) screen.rect(b.x - 1, GROUND - b.y, 2, 2, b.colour);
    const { flashes } = this;
    if (flashes?.until > time) for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4; const r = i % 2 ? 7 : 12; screen.line(flashes.x, GROUND - flashes.y, flashes.x + Math.cos(a) * r, GROUND - flashes.y + Math.sin(a) * r, i % 2 ? C.white : flashes.colour); }
    screen.dx = screen.dy = 0;
    this.bars(screen);
    if (this.state === 'ready') {
      const last = this.wins[0] && this.wins[1];
      if (this.wait > 0.2) screen.text(last ? 'LAST ROUND' : `ROUND ${this.round}`, W / 2, 74, C.white, { size: 3, align: 'center', shadow: C.ink });
    }
    const { shout } = this;
    if (shout) screen.text(shout.words, shout.x, shout.y, shout.colour, { size: shout.size, align: 'center', shadow: C.ink });
  }

  bars(screen) {
    screen.rect(W / 2 - 13, 4, 26, 19, C.ink);
    screen.text(String(Math.ceil(Math.max(0, this.left))).padStart(2, '0'), W / 2 + 1, 7, this.left < 10 ? C.red : C.white, { size: 2, align: 'center' });
    for (const m of this.men) {
      const flip = (x, w) => (m.side ? W - x - w : x);
      screen.rect(flip(4, 108), 4, 108, 10, C.ink);
      screen.rect(flip(6, 104), 6, 104, 6, C.wine);
      const w = Math.round(m.shown * 1.04);
      const n = Math.round(m.hp * 1.04);
      screen.rect(flip(6 + 104 - w, w), 6, w, 6, C.cream);
      screen.rect(flip(6 + 104 - n, n), 6, n, 6, m.hp < 25 ? C.red : C.gold);
      if (n) screen.rect(flip(6 + 104 - n, n), 6, n, 1, C.cream);
      const name = this.sides[m.side].name === 'YOU' ? `${m.kind.name} - YOU` : `${m.kind.name} - ${this.sides[m.side].name}`;
      screen.text(name, m.side ? W - 5 : 5, 17, C.white, { align: m.side ? 'right' : 'left', shadow: C.ink });
      for (let i = 0; i < 2; i++) screen.disc(flip(104 - i * 9, 0), 20, 3, i < this.wins[m.side] ? C.gold : C.slate);
      const full = m.meter >= COST;
      screen.rect(flip(4, 62), H - 11, 62, 7, C.ink);
      screen.rect(flip(5, Math.round(m.meter * 0.6)), H - 10, Math.round(m.meter * 0.6), 5, full ? (this.time % 0.4 < 0.2 ? C.sky : C.white) : C.blue);
      screen.rect(flip(35, 1), H - 10, 1, 5, C.ink);
    }
  }

  drawShot(screen, s) {
    const y = GROUND - s.y;
    if (s.kind === 'nott') { screen.disc(s.x, y, 7, C.ink); screen.disc(s.x, y, 6, C.bark); screen.disc(s.x - 1, y - 1, 4, C.brown); const a = s.t * 14; screen.disc(s.x + Math.cos(a) * 3, y + Math.sin(a) * 3, 1.4, C.ink); } else if (s.kind === 'bue') {
      const a = s.t * 22;
      for (let i = -6; i <= 6; i++) { const b = a + i * 0.17; const [px, py] = [s.x + Math.cos(b) * 9 - Math.cos(a) * 5, y + Math.sin(b) * 9 - Math.sin(a) * 5]; screen.disc(px, py, 3, C.ink); }
      for (let i = -6; i <= 6; i++) { const b = a + i * 0.17; const [px, py] = [s.x + Math.cos(b) * 9 - Math.cos(a) * 5, y + Math.sin(b) * 9 - Math.sin(a) * 5]; screen.disc(px, py, 2, Math.abs(i) > 5 ? C.brown : C.gold); }
    } else for (let i = 0; i < 4; i++) { const h = 20 - i * 4; screen.rect(s.x - s.way * i * 7 - 3, GROUND + 3 - h, 6, h, [C.cream, C.sand, C.amber, C.rust][i]); }
  }

  pose(m) {
    const { time } = this;
    const t = m.t;
    const stand = { ...idle(time * 1.2 + m.side * 2), handF: [15, 29 + Math.sin(time * 6)], handB: [11, 25 - Math.sin(time * 6)], face: 'angry' };
    const duck = { ...stand, hip: [-1, 8], chest: [2, 17], head: [5, 28], handF: [15, 20], handB: [12, 16], footF: [8, 1], footB: [-8, 1] };
    if (this.state === 'ko' || this.state === 'over') {
      if (this.winner === m.side && m.y <= 0 && this.wait > 0.8) return cheer(time);
      if (m.hp > 0 && this.winner === 1 - m.side) return sulk(time);
    }
    // Slår fram og trekker tilbake. hit er stillingen når det treffer.
    const go = (hit, move, from = stand) => {
      const out = { ...stand, ...hit };
      if (t <= move.wait) return blend(from, out, (t / move.wait) ** 2);
      const back = clamp((t - move.wait - move.live) / move.rest, 0, 1);
      return { ...blend(out, stand, back), face: 'angry' };
    };
    switch (m.act) {
      case 'walk': { const w = m.vx * m.way > 0 ? 1 : -1; return { ...run(m.far * 0.13, w), handF: [15, 29], handB: [11, 25], face: 'angry' }; }
      case 'duck': return duck;
      case 'jump': return { ...leap(m.vy), face: 'angry' };
      case 'slag': return go({ chest: [6, 26], head: [7, 38], [m.hand ? 'handF' : 'handB']: [27, 34], [m.hand ? 'handB' : 'handF']: [4, 27], footF: [9, 1] }, MOVES.slag);
      case 'spark': return go({ hip: [2, 17], chest: [-3, 28], head: [-3, 40], footF: [30, 31], footB: [-3, 1], handF: [3, 25], handB: [-10, 28] }, MOVES.spark);
      case 'hake': return go({ hip: [3, 19], chest: [5, 31], head: [4, 42], handF: [12, 56], handB: [8, 24], footF: [7, 3], footB: [-5, 1] }, MOVES.hake, duck);
      case 'feie': return go({ hip: [-3, 7], chest: [-8, 15], head: [-8, 26], footF: [29, 2], footB: [-6, 1], handF: [-2, 12], handB: [-15, 3] }, MOVES.feie, duck);
      case 'flyspark': return { hip: [0, 20], chest: [-3, 31], head: [-2, 43], footF: [20, 6], footB: [-3, 14], handF: [8, 34], handB: [-12, 36], face: 'angry', tail: 2 };
      case 'block': return { ...stand, chest: [-1, 25], head: [-1, 36], handF: [11, 38], handB: [9, 31], hip: [-2, 13] };
      case 'hurt': return { ...stand, hip: [1, 14], chest: [-5, 26], head: [-9, 36], handF: [4, 20], handB: [-10, 19], face: 'hurt' };
      case 'down': return { hip: [0, 14], chest: [0, 26], head: [0, 38], handF: [6, 38], handB: [-7, 36], footF: [5, 2], footB: [-4, 1], face: m.y > 0 ? 'hurt' : 'out' };
      case 'rise': return blend(sulk(time), stand, clamp(t / 16, 0, 1));
      case 'special': {
        const s = SPECIALS[m.kind.special];
        const wind = { ...stand, chest: [-3, 26], head: [-2, 38], handF: [-8, 36], handB: [-9, 30], hip: [-2, 13] };
        const let1 = { bue: { ...stand, chest: [7, 27], head: [8, 38], handF: [26, 32], handB: [2, 24] }, nott: { ...stand, chest: [6, 27], head: [7, 39], handF: [22, 42], handB: [18, 38] }, skjelv: { ...duck, chest: [7, 17], head: [10, 27], handF: [18, 2], handB: [14, 2] }, lyn: { ...stand, hip: [-4, 15], chest: [8, 22], head: [15, 31], handF: [28, 27], handB: [26, 22], footF: [-12, 6], footB: [-18, 9] } }[m.kind.special];
        const up = m.kind.special === 'skjelv' ? { ...wind, handF: [6, 54], handB: [2, 54], head: [0, 40] } : wind;
        if (t < s.wait - 3) return blend(stand, up, Math.min(1, t / (s.wait - 6)));
        if (t < s.wait + 12) return blend(up, let1, clamp((t - s.wait + 3) / 4, 0, 1));
        return blend(let1, stand, clamp((t - s.wait - 12) / 10, 0, 1));
      }
      default: return stand;
    }
  }

  // Der du velger hvem du er.
  drawPick(screen) {
    screen.clear(C.ink);
    for (let y = 0; y < H; y += 8) screen.rect(0, y + ((this.time * 12) % 8), W, 3, C.night);
    screen.text('PICK YOUR APE', W / 2, 12, C.gold, { size: 2, align: 'center', shadow: C.wine });
    this.choice.forEach((c, i) => {
      const f = FIGHTERS[c.at];
      const x = i ? 196 : 60;
      screen.rect(x - 48, 38, 96, 92, C.dusk);
      screen.dither(x - 48, 38, 96, 92, C.plum, (_, v) => v);
      screen.frame(x - 48, 38, 96, 92, c.done ? C.gold : C.grey);
      const p = c.done ? cheer(this.time) : { ...idle(this.time * 1.2 + i), handF: [15, 29], handB: [11, 25], face: 'angry' };
      drawApe(screen, i, x, 126, i ? -1 : 1, p, f.looks, { size: 1.3 });
      screen.text(this.sides[i].name, x, 42, C.white, { align: 'center', shadow: C.ink });
      screen.text(f.name, x, 135, C.white, { size: 2, align: 'center', shadow: C.wine });
      screen.text(f.move, x, 152, C.sky, { align: 'center' });
    });
    screen.text('VS', W / 2, 78, C.red, { size: 2, align: 'center', shadow: C.black });
    FIGHTERS.forEach((f, i) => {
      const x = W / 2 - 45 + i * 30;
      const on = this.choice.map((c) => c.at === i);
      screen.rect(x - 12, 164, 24, 22, C.slate);
      head(screen, x, 175, HEADS[i]);
      if (on[0]) screen.frame(x - 13, 163, 26, 24, this.sides[0].human && this.time % 0.3 < 0.1 ? C.white : C.gold);
      if (on[1]) screen.frame(x - 11, 165, 22, 20, C.sky);
    });
  }
}

const HEADS = [[C.coral, C.cream], [C.steel, C.cream], [C.dusk, C.cream], [C.brown, C.sand]];
const WATCHERS = [[C.brown, C.sand], [C.slate, C.grey], [C.navy, C.cream], [C.bark, C.clay], [C.dusk, C.peach]];
const stages = [];

const STAGES = [
  // Et tak i byen om natten.
  function roof() {
    const s = new Pixels();
    const r = dice(21);
    [C.ink, C.night, C.dusk, C.plum].forEach((c, i) => { s.rect(0, i * 34, W, 35, c); if (i) s.dither(0, i * 34 - 16, W, 18, c, (_, v) => v); });
    for (let i = 0; i < 60; i++) s.dot(r() * W, r() * 70, r() < 0.3 ? C.white : C.grey);
    s.disc(58, 46, 17, C.cream);
    s.disc(65, 42, 15, C.ink);
    for (const [c, lit, low, n, seed] of [[C.dusk, C.plum, 74, 15, 4], [C.night, C.gold, 96, 11, 8]]) {
      const b = dice(seed);
      for (let i = 0; i < n; i++) {
        const w = 14 + b() * 16;
        const x = (i / n) * W + b() * 6 - 6;
        const y = low - b() * 34 + 8;
        s.rect(x, y, w, H, c);
        if (b() < 0.4) s.rect(x + w / 2, y - 9, 1, 9, c);
        for (let v = y + 4; v < 136; v += 6) for (let u = x + 3; u < x + w - 3; u += 5) if (b() < 0.42) s.rect(u, v, 2, 3, lit);
      }
    }
    // Lysskiltene.
    s.rect(18, 88, 46, 20, C.ink); s.frame(18, 88, 46, 20, C.rose); s.text('BANANA', 41, 95, C.gold, { align: 'center' });
    s.rect(196, 80, 38, 20, C.ink); s.frame(196, 80, 38, 20, C.teal); s.text('NOVA', 215, 87, C.sky, { align: 'center' });
    // Vanntanken.
    s.rect(120, 78, 26, 26, C.bark); for (let k = 0; k < 26; k += 5) s.rect(120 + k, 78, 1, 26, C.ink); s.rect(118, 75, 30, 4, C.rust); for (const x of [121, 143]) s.rect(x, 104, 2, 34, C.ink);
    s.rect(0, 152, W, H, C.slate);
    s.rect(0, 152, W, 2, C.steel);
    for (let y = 158, k = 0; y < H; y += 9, k++) { s.rect(0, y, W, 1, C.night); for (let x = (k % 2) * 16; x < W; x += 32) s.rect(x, y, 1, 9, C.night); }
    s.dither(0, 176, W, 16, C.ink, (_, v) => v * 0.8);
    return s.data;
  },
  // En gammel tempelplass i jungelen.
  function temple() {
    const s = new Pixels();
    const r = dice(33);
    [C.sky, C.sky, C.cream].forEach((c, i) => { s.rect(0, i * 38, W, 60, c); if (i > 1) s.dither(0, i * 38 - 30, W, 32, c, (_, v) => v); });
    s.disc(200, 36, 14, C.white);
    for (const [x, y] of [[40, 30], [118, 22], [168, 52]]) for (let k = 0; k < 4; k++) s.disc(x + k * 9, y + (k % 2) * 3, 7 - Math.abs(k - 1.5), C.white);
    for (let x = 0; x < W; x += 8) s.disc(x, 96 + 5 * Math.sin(x * 0.07) + r() * 5, 10, C.teal);
    // Trappetempelet.
    for (let k = 0; k < 6; k++) { const w = 130 - k * 20; s.rect(W / 2 - w / 2, 126 - k * 13, w, 14, k % 2 ? C.sand : C.clay); s.rect(W / 2 - w / 2, 126 - k * 13, w, 2, C.cream); for (let x = 0; x < w; x += 13) s.rect(W / 2 - w / 2 + x, 128 - k * 13, 1, 11, C.rust); }
    s.rect(W / 2 - 11, 72, 22, 68, C.amber); for (let y = 74; y < 140; y += 5) s.rect(W / 2 - 11, y, 22, 1, C.rust);
    s.rect(W / 2 - 16, 44, 32, 17, C.clay); s.rect(W / 2 - 19, 41, 38, 4, C.sand); s.rect(W / 2 - 5, 49, 10, 12, C.ink);
    for (let i = 0; i < 60; i++) { const left = i % 2; s.disc((left ? 0 : W) + (r() - 0.5) * 84, 66 + r() * 80, 7 + r() * 7, [C.deep, C.moss, C.moss, C.leaf][i % 4]); }
    for (const x of [6, 238]) { s.rect(x, 30, 12, 120, C.bark); s.rect(x + 3, 30, 2, 120, C.brown); }
    for (let i = 0; i < 40; i++) { const left = i % 2; s.disc((left ? 8 : W - 8) + (r() - 0.5) * 90, 8 + r() * 26, 6 + r() * 7, [C.deep, C.moss, C.leaf][i % 3]); }
    s.rect(0, 152, W, H, C.sand);
    for (let y = 156, k = 0; y < H; y += 12, k++) { s.rect(0, y, W, 1, C.clay); for (let x = (k % 2) * 20; x < W; x += 40) s.rect(x, y, 1, 12, C.clay); }
    for (let i = 0; i < 26; i++) s.disc(r() * W, 154 + r() * 38, 1.5, C.leaf);
    s.dither(0, 178, W, 14, C.clay, (_, v) => v * 0.8);
    return s.data;
  },
];
