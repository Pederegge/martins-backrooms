// Den datastyrte apen i Build to survive, når Produsenten spiller alene. Den tar tyvene først, skyter dem som er langt ute, slår dem som er nær, drar i stokkene og henter skrapjern.
// Alt den gjør, går gjennom de samme knappene som en som spiller på skjerm. Se tvalene.js.
import { BENCH, LANES } from './borg.js';
import { GEAR } from './borgliste.js';
import { gap } from './smaatt.js';

// aim er hvor skjevt den sikter i radianer, draws sekunder fra den har siktet til den slipper, rest sekunder mellom slagene, bold hvor nær et monster må være før den legger bort buen, sees sekunder før den merker at noen stjeler, poses sekunder den jubler etter noen av dem den tar. De skal trenge hjelp: uten bygg taper de, og med gode bygg vinner dere.
const SKILLS = {
  pip: { speed: 3.1, aim: 0.09, draws: 0.9, rest: 2.3, bold: 4.2, sees: 5, dodge: 0.55, poses: 0.4 },
  bo: { speed: 2.4, aim: 0.2, draws: 1.3, rest: 1.7, bold: 9, sees: 6, dodge: 0.08, poses: 0.9 },
  kiki: { speed: 3.5, aim: 0.14, draws: 0.7, rest: 1.9, bold: 6, sees: 4, dodge: 0.25, poses: 1.5 },
};
const HIT = 1.75;       // så nær går den for å slå
const SHOT = 15;        // så langt skyter den
const POST = 9;         // så langt ut på stien står den og venter
const LOG = 1.6;        // så nær porten må de være når stokken slippes
const SPARE = 40;       // så mye skrapjern lar den ligge igjen til Produsenten når den kjøper noe til seg selv
const BUILT = 3;        // og så mye må Produsenten ha bygd først
const BEFORE = 1.1;     // sekunder den tror en pil er på vei
const SAYS = {
  pip: { start: 'So many of them. So few of me!', wave: ['Here they come. HERE THEY COME!', 'Is it too late to go home?'], thief: ['Hey! Put that down! Please!', 'THIEF! Somebody! Oh. Me.'], log: ['Mind your heads! Sorry!'], drum: ['I hit it! Was that right?'], buy: 'A sharper one. Is it safe to hold?', built: ['You built that for me?', 'Nice! Can I hide behind it?'] },
  bo: { start: 'Bo guard coconuts. Bo not eat them. Maybe one.', wave: ['Bo ready. Bo always ready.', 'Come closer. Bo lazy.'], thief: ['That is BO coconut!', 'Nobody steal snacks from Bo!'], log: ['Log go down. Bonk.'], drum: ['Boom boom!'], buy: 'Big sharp thing. Bo like.', built: ['Bo like new toy.', 'Is it food? No? Okay.'] },
  kiki: { start: 'A nest to save, and a crowd! Perfect.', wave: ['Places, everyone!', 'And... action!'], thief: ['Cut! That is a PROP!', 'Bring that back, you amateur!'], log: ['Special effects!'], drum: ['Drum roll, please!'], buy: 'A new prop! It suits me.', built: ['Love the new set!', 'Now THAT is a stage!'] },
};
const said = new WeakMap(); // det den sa sist, sier den ikke rett etterpå
const pick = (list) => { const free = list.filter((o) => o !== said.get(list)); const o = (free.length ? free : list)[Math.floor(Math.random() * (free.length || 1))]; said.set(list, o); return o; };
const facing = (x, z) => Math.atan2(-x, -z);
const bent = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Guard {
  // says(ord, slag) er det apen sier høyt.
  constructor(game, figure, says) {
    Object.assign(this, { game, figure, says, skill: SKILLS[figure] ?? SKILLS.kiki, words: SAYS[figure] ?? SAYS.kiki });
    this.clear();
  }

  clear() { Object.assign(this, { trail: [], goal: null, think: 0, rest: 0, aimed: 0, side: 1, dodging: 0, roll: 0, idle: 0, spot: null, stuck: 0, last: null, state: '', robbed: 0, skew: 0, felled: 0, poses: 0, since: 0 }); }

  get chapter() { return this.game.quest.chapter; }

  // Runden begynner rett på: den som styrer, trenger ikke leksjonene, og apen kan både bue og klubbe.
  begins(wait) {
    const { chapter } = this;
    this.clear();
    chapter.first = null;
    chapter.taught = true;
    chapter.heed(null);
    chapter.left = wait;
    chapter.archery.known = true;
  }

  built() { this.says(pick(this.words.built)); }

  // --- Å gå ---

  // Snur seg mot et punkt, og svarer hvor skjevt den står.
  turns(x, z, delta, quick = 6) {
    const { head, body, forward } = this.game;
    const off = bent(facing(x - head.x, z - head.z) - facing(forward.x, forward.z));
    body.rotation.y += off * Math.min(1, delta * quick);
    return Math.abs(off);
  }

  step(x, z, far) {
    const { body, head } = this.game;
    const long = Math.hypot(x, z) || 1;
    const { ways } = this.chapter.horde;
    const at = { x: head.x, z: head.z };
    const h = this.feet;
    // Er det noe i veien, glir den langs det.
    for (const [dx, dz] of [[x / long, z / long], [x / long, 0], [0, z / long]]) if (ways.open(at.x + dx * (far + 0.25), at.z + dz * (far + 0.25), ways.floor(at.x + dx * (far + 0.25), at.z + dz * (far + 0.25), h))) { body.position.x += dx * far; body.position.z += dz * far; return true; }
    return false;
  }

  get feet() { const { game } = this; return game.bane.floorFor?.(game.head.x, game.head.z, game.head.y - 0.6) ?? 0; }

  // Går mot et sted. Er det ikke fritt fram, finner den en vei rundt.
  walks(to, near, delta, look = true, pace = 1) {
    const { head } = this.game;
    const { horde } = this.chapter;
    const far = gap(to, head);
    if (far <= near) { this.trail = []; return true; }
    const me = { x: head.x, z: head.z, h: this.feet };
    if ((this.think -= delta) < 0 || !this.goal || gap(this.goal, to) > 2.5) {
      this.think = 0.5;
      this.goal = { x: to.x, z: to.z };
      const end = { x: to.x, z: to.z, h: horde.ways.floor(to.x, to.z, horde.bane.earth(to.x, to.z)) };
      this.trail = horde.ways.clear(me, end) ? [] : horde.ways.find(me, end).filter((s) => s.how === 'go').map((s) => s.to);
    }
    while (this.trail.length && gap(this.trail[0], head) < 0.7) this.trail.shift();
    const next = this.trail[0] ?? to;
    const moved = this.step(next.x - head.x, next.z - head.z, Math.min(this.skill.speed * pace * delta, far - near + 0.02));
    if (look) this.turns(next.x, next.z, delta, 5);
    // Står den fast, tar den et skritt til siden og tenker på nytt.
    this.stuck = moved && this.last && gap(this.last, head) > 0.004 ? 0 : this.stuck + delta;
    this.last = { x: head.x, z: head.z };
    if (this.stuck > 0.7) { this.stuck = 0; this.think = 0; this.side = -this.side; this.dodging = 0.4; }
    return false;
  }

  // --- Å slåss ---

  get foes() { const { head } = this.game; return this.chapter.horde.foes.filter((f) => f.there).map((f) => ({ f, far: gap(f, head) })).sort((a, b) => a.far - b.far); }

  // Hvem den tar nå: den som er helt inntil, så tyven, så den som er nærmest reiret.
  target(foes) {
    const close = foes.find((o) => o.far < 2.6 && o.f.angry);
    if (close) return close;
    const thief = foes.filter((o) => o.f.loot && this.since > this.skill.sees).sort((a, b) => b.f.out - a.f.out)[0];
    if (thief) return thief;
    return foes.slice().sort((a, b) => a.f.out + 0.35 * a.far - b.f.out - 0.35 * b.far)[0] ?? null;
  }

  arms(bow) { const { archery } = this.chapter; if (archery.drawn !== bow && archery.bow.draw < 0.05) archery.swap(); return archery.drawn === bow; }

  swings(off, far, f) {
    const { chapter } = this;
    if (this.rest > 0 || off > 0.35 || far > HIT + 0.4 + 0.3 * f.size) return;
    if (!this.arms(false)) return;
    chapter.pressSwing();
    this.rest = 0.38 + this.skill.rest * (0.7 + 0.6 * Math.random());
  }

  // Buen: sikter litt foran, og slipper når den er trukket og står riktig.
  shoots(o, delta) {
    const { game, chapter, skill } = this;
    const { bow } = chapter.archery;
    if (!this.arms(true)) return;
    const { f, far } = o;
    const ahead = (far / 30) * BEFORE;
    const [x, z] = [f.x + f.pace.x * ahead, f.z + f.pace.z * ahead];
    const off = this.turns(x, z, delta, 7);
    this.nods(Math.atan2(f.h + 0.85 * f.size - game.head.y, far) + 0.004 * far + this.skew);
    if (!bow.holding) { if (this.rest <= 0) { bow.holding = true; this.aimed = 0; this.skew = (Math.random() - 0.5) * 2 * skill.aim; } return; }
    this.aimed += delta;
    if (bow.draw > 0.95 && off < 0.05 && this.aimed > skill.draws) { bow.holding = false; this.rest = 1.4 + 1.2 * Math.random(); }
    if (this.aimed > 4) { bow.holding = false; this.rest = 0.5; }
  }

  nods(to) { const { rotation } = this.game.camera; rotation.x += (Math.max(-0.7, Math.min(0.7, to)) - rotation.x) * 0.25; }

  // Stokken i porten. Den slipper den når noen er rett under, og helst på kjempen.
  drops(foes) {
    const { chapter, game } = this;
    for (const l of chapter.defence.logs) {
      if (l.state !== 'klar') continue;
      const [x, z] = l.lane.pull;
      const under = foes.filter(({ f }) => !f.loot && LANES[f.lane] === l.lane && Math.abs(f.out - l.lane.gate) < LOG);
      if (!under.length || (under.length < 2 && !under[0].f.breed.boss && under[0].f.full < 6)) continue;
      if (Math.hypot(x - game.head.x, z - game.head.z) > 4.5) continue;
      if (chapter.defence.pull(l)) this.says(pick(this.words.log));
      return;
    }
  }

  // Tromma er verdt turen når mange er på vei og ingen er nær.
  drum(foes, delta) {
    const { defence } = this.chapter;
    const s = defence.slots.find((o) => o.kind === 'drum');
    if (!s || s.wait > 0 || foes.length < 3 || (foes[0]?.far ?? 99) < 6 || !defence.slots.some((o) => o.kind && GEAR[o.kind].every)) return false;
    if (gap(s, this.game.head) > 12) return false;
    if (this.walks(s, 1.5, delta) && this.rest <= 0) { if (defence.helped(defence.slots.indexOf(s))) this.says(pick(this.words.drum)); this.rest = 0.6; }
    return true;
  }

  // Er det penger igjen når bølgen begynner, blir klubba eller buen bedre. Produsenten skal alltid ha nok til neste bygg.
  buys() {
    const { chapter } = this;
    if (chapter.defence.slots.filter((s) => s.kind).length < BUILT) return;
    const card = chapter.tools().filter((c) => c.can && c.key !== 'fire' && chapter.bananas - c.price >= SPARE).sort((a, b) => a.level - b.level)[0];
    if (card) { chapter.forge(card); this.says(this.words.buy); }
  }

  fetches(foes, delta) {
    const list = this.chapter.net ? this.game.together.tv.studio?.drops?.list ?? [] : [];
    const o = list.slice().sort((a, b) => gap(a, this.game.head) - gap(b, this.game.head))[0];
    if (!o || (foes.length && gap(o, this.game.head) > 7)) return false;
    this.walks(o, 0.5, delta);
    return true;
  }

  // --- Hvert bilde ---

  update(delta) {
    const { game, chapter, skill } = this;
    if (chapter.over || chapter.after || game.trip) { chapter.archery.bow.holding = false; return; }
    this.rest -= delta;
    const foes = this.foes;
    if (chapter.state !== this.state) {
      this.state = chapter.state;
      if (this.state === 'bølge') { this.buys(); this.says(pick(this.words.wave)); }
    }
    if (chapter.horde.loot > this.robbed) this.says(pick(this.words.thief));
    this.robbed = chapter.horde.loot;
    this.since = this.robbed ? this.since + delta : 0;
    this.drops(foes);
    // Har den slått ned en og ingen er helt inntil, snurrer den for publikum.
    const felled = chapter.horde.felled ?? 0;
    if (felled > this.felled && foes.every((q) => q.far > 2.6) && Math.random() < 0.35) this.poses = skill.poses;
    this.felled = felled;
    if ((this.poses -= delta) > 0) { chapter.archery.bow.holding = false; game.body.rotation.y += delta * 5; return; }
    const o = this.target(foes);
    if (!o) { this.arms(false); this.nods(0); if (!this.fetches(foes, delta)) this.waits(delta); return; }
    const { f, far } = o;
    const { head } = game;
    // Viker den for et slag? Den bestemmer seg to ganger i sekundet.
    if ((this.roll -= delta) < 0) { this.roll = 0.5; if (foes.some((q) => q.far < 2.8 && q.f.act?.player) && Math.random() < skill.dodge) { this.dodging = 0.45; this.side = Math.random() < 0.5 ? -1 : 1; } }
    if ((this.dodging -= delta) > 0) { const [dx, dz] = [(f.x - head.x) / (far || 1), (f.z - head.z) / (far || 1)]; this.turns(f.x, f.z, delta); this.step(-dx * 0.7 + dz * this.side, -dz * 0.7 - dx * this.side, skill.speed * 1.1 * delta); return; }
    const near = foes[0].far;
    if (near > skill.bold && far < SHOT && chapter.horde.ways.clear({ x: head.x, z: head.z, h: this.feet }, { x: f.x, z: f.z, h: f.h })) { this.shoots(o, delta); return; }
    chapter.archery.bow.holding = false;
    if (near > 6 && !f.loot && this.drum(foes, delta)) return;
    if (near > 6 && !f.loot && f.out > 16 && this.fetches(foes, delta)) return;
    // Ut til den, men ikke lenger ut enn den rekker hjem igjen, om det ikke er en tyv.
    if (!f.loot && f.out > 26) { this.arms(false); this.waits(delta, f.lane); return; }
    this.arms(false);
    const off = far < 4 ? this.turns(f.x, f.z, delta, 8) : 9;
    this.nods(far < 4 ? Math.atan2(f.h + 0.9 * f.size - head.y, Math.max(1, far)) : 0);
    this.walks(f, HIT, delta, far >= 4);
    this.swings(off, far, f);
  }

  // Mellom bølgene går den ut til den stien flest kommer på, og ser utover. Har den god tid, rusler den litt rundt.
  waits(delta, lane = null) {
    const { chapter, game } = this;
    const tide = (chapter.tide ?? []).map((c) => Object.values(c ?? {}).reduce((n, k) => n + k, 0));
    const n = lane ?? Math.max(0, tide.indexOf(Math.max(...tide, 0)));
    const soon = chapter.state !== 'pause' || chapter.left < 8;
    if ((this.idle -= delta) < 0 || !this.spot || (soon && this.spot.lane !== n)) {
      this.idle = 4 + 4 * Math.random();
      const on = soon ? n : Math.floor(Math.random() * LANES.length);
      const s = soon ? POST : 4 + 8 * Math.random();
      const at = Math.random() < 0.25 && !soon ? { x: BENCH.x + 1.6, z: BENCH.z } : LANES[on].at(s);
      this.spot = { x: at.x, z: at.z, lane: on };
    }
    if (!this.walks(this.spot, 0.6, delta, true, soon ? 1 : 0.5)) return;
    const out = LANES[this.spot.lane].at(POST + 12);
    this.turns(out.x, out.z, delta, 2.5);
  }
}
