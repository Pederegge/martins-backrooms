// En ape som er monster i Be the monster. Den går fra gjemmested til gjemmested, snuser, og løper etter den den ser.
// Kroppen er et vanlig monster fra monstre/monster.js. Her står bare hva det vil. Tallene kommer fra CATCH i lett.js.
import * as THREE from 'three';
import { shuffled } from './ganger.js';
import { gap } from './medspillere.js';

const FAR = 7;          // det lukter deg bare når det er så langt unna, så du rekker å flytte deg
const LIMIT = 0.3;      // så mye kan du røre deg mens det snuser
const START = 1;        // sekunder du har på å bli stående helt stille
const RIPS = 0.45;      // sekunder fra det drar forhenget til side til det tar deg
const TAKEN = 1.2;      // sekunder det står igjen etter at det tok en ape

const V = (...a) => new THREE.Vector3(...a);

const HEARS = 12; // sekunder

export class Seeker {
  // id er spilleren som er dette monsteret.
  constructor(chapter, monster, id) {
    Object.assign(this, { chapter, monster, id, game: chapter.game, bane: chapter.bane, search: null, smelled: null, stray: null, target: null, grace: 0, passed: 0, noise: 0, rip: null });
  }

  get hunter() { return this.monster.hunter; }
  get awake() { return this.monster.sunk < 0.4; }
  // Er det deg det løper etter?
  get after() { return this.hunter.state === 'jager' && !this.monster.prey; }

  // Graver seg opp av gulvet der apen sto.
  rise(kind, at) {
    const { monster, hunter, chapter: { plan } } = this;
    monster.rise(kind, at);
    Object.assign(hunter.choices, { walk: plan.walk, chase: plan.chase, stamina: plan.stamina, sight: plan.sight, memory: 2.5, breath: 7 });
    this.choose();
  }

  leave() {
    this.stopSearch();
    if (this.rip) this.rip.nook.torn = false;
    this.rip = null;
    this.monster.prey = null;
    this.monster.banish();
  }

  update(delta) {
    const { monster, hunter, chapter } = this;
    if (monster.sunk > 0) return;
    if (this.rip) { this.tear(delta); return; }
    this.watch();
    this.seek(delta);
    // Står du stille i mørket, må det litt nærmere for å se deg.
    hunter.choices.sight = chapter.plan.sight * (chapter.pace < 0.25 ? 0.7 : 1);
  }

  // --- Apene det ser ---

  watch() {
    const { monster, hunter, chapter } = this;
    const { prey } = monster;
    const { sight } = chapter.plan;
    if (prey) {
      const b = prey.mate;
      Object.assign(prey.at, { x: b.x, z: b.z, hidden: b.team || (b.safe && !b.spotted), running: b.pace > 1.8 });
      prey.eye.set(b.x, b.pal ? b.head.y : b.chimp.ground + 0.62 * b.size, b.z);
      const { head } = this.game;
      // Kommer du i veien, er det deg det går etter.
      const you = !chapter.unseen && gap(hunter, head) < Math.min(gap(hunter, b), sight * 0.8) && !this.bane.wallsBetween(hunter.x, hunter.z, head.x, head.z);
      if (hunter.state === 'jager' && !you && !b.team) return;
      monster.prey = null;
      b.spotted = false;
      if (!you) { hunter.goal = null; this.choose(); }
      return;
    }
    if (hunter.state !== 'lusker' || hunter.tired > 0 || hunter.wait > 0 || hunter.stun > 0) return;
    for (const b of chapter.pack.left) {
      if (b.safe) continue;
      hunter.choices.sight = sight * (b.pace < 0.3 ? 0.55 : 1);
      if (hunter.sees({ x: b.x, z: b.z, running: b.pace > 1.8 })) { this.chase(b); return; }
    }
  }

  chase(b) {
    const { monster, hunter, chapter } = this;
    this.stopSearch();
    monster.prey = { mate: b, at: { x: b.x, z: b.z, running: true, hidden: false, sheltered: false, lifted: false }, eye: V(b.x, 0.62, b.z), hit: () => { if (!b.pal || chapter.net.hits(this, b)) this.took(b); } };
    if (b.pal) b.struck = 0;
    Object.assign(hunter, { state: 'jager', lost: 0, stun: 0, goal: { x: b.x, z: b.z } });
    monster.voice.once('knurr', 1);
    if (!b.pal && b.state !== 'flykter') this.chapter.pack.bolt(b, { at: hunter, near: gap(hunter, b) });
  }

  took(b) {
    this.stopSearch();
    this.monster.prey = null;
    Object.assign(this.hunter, { state: 'lusker', goal: null, stun: TAKEN, chased: 0 });
    this.chapter.take(b.id, this.id);
    this.choose();
  }

  // --- Fra gjemmested til gjemmested ---

  seek(delta) {
    const { hunter, chapter } = this;
    const { plan } = chapter;
    // Du har vært her for lenge. Helt på slutten får du være i fred.
    const stale = !this.smelled && !this.search && chapter.hunt.clock > 8 && hunter.state !== 'jager' ? chapter.hideouts.find((c) => (c !== chapter.nook || chapter.unseen) && c.stay > plan.patience * (this.game.inVR ? 1 : 0.5) && gap(hunter, c.middle) > FAR) : null;
    if (stale) {
      this.smelled = this.target = stale;
      stale.stay = 0; // blir det distrahert, får du ny tid
      this.stray = null;
      this.grace = plan.grace;
      if (stale === chapter.nook) chapter.smells(this);
    }
    if (hunter.state === 'jager') { this.stopSearch(); this.smelled = null; return; }
    if (this.search) { this.sniff(delta); return; }
    // Det snuser i lufta før det kommer. Da rekker du å bytte sted.
    if (this.grace > 0) { this.grace -= delta; hunter.goal = null; hunter.stun = 0.12; return; }
    this.heard(delta);
    if (!this.target && !this.stray) this.choose();
    const goal = this.stray ?? this.target?.front;
    if (!goal) return;
    hunter.choices.walk = plan.walk * (this.smelled ? 1.1 : 1);
    if (gap(goal, hunter) > 0.35) {
      if (hunter.tired <= 0) hunter.goal = { x: goal.x, z: goal.z };
      return;
    }
    if (this.stray) { this.choose(); return; }
    this.search = { nook: this.target, time: 0, own: false, breath: 0 };
    this.noise = 0;
  }

  // På skjerm: løper du rundt i det åpne lenge nok, hører det deg og kommer dit.
  heard(delta) {
    const { chapter, game } = this;
    if (game.inVR || chapter.beast || chapter.unseen || this.smelled) { this.quiet = 0; return; }
    this.quiet = (this.quiet ?? 0) + delta;
    if (this.quiet < HEARS) return;
    this.quiet = 0;
    this.stray = { x: game.head.x, z: game.head.z };
  }

  sniff(delta) {
    const { game, monster, hunter, chapter, search } = this;
    const { plan } = chapter;
    const { nook } = search;
    search.time += delta;
    hunter.stun = 0.12; // det står stille, men ser deg ikke mens det snuser
    const turn = Math.atan2(-nook.out.x, -nook.out.z) - hunter.turn;
    hunter.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 5);
    nook.shiver = 0.025 * (1 + Math.sin(search.time * 9));
    search.breath -= delta;
    if (search.breath <= 0) { search.breath = 0.85; monster.voice.once('pustnær', 1, undefined, 1.25); }
    const own = nook === chapter.nook && chapter.unseen;
    const b = chapter.pack.behind(nook);
    if (b && !own && (chapter.pack.sniffed(b, delta, plan.sniff, search.time) || (b.pal && this.smelled === nook && search.time > 1.2))) { this.found(nook, b); return; }
    if (own && !search.own && this.smelled !== nook) chapter.sniffs();
    search.own = own;
    if (own) {
      if (search.time > START) this.noise = Math.max(0, this.noise + delta * (1.6 * Math.max(0, chapter.pace - 0.2) + 0.5 * Math.max(0, chapter.wave - 0.45) - 0.08));
      if (this.noise > LIMIT * 0.4 && !search.warned) { search.warned = true; game.shudder?.(0.5, 150); }
      if (this.noise > LIMIT || (this.smelled === nook && search.time > 1.2)) { this.found(nook); return; }
    } else if (!chapter.unseen && chapter.pace > 0.6 && gap(hunter, game.head) < plan.sight * 0.7 && !this.bane.wallsBetween(hunter.x, hunter.z, game.head.x, game.head.z)) {
      this.stopSearch(); // det hørte deg liste deg forbi
      return;
    }
    if (search.time > plan.sniff) { nook.visited = chapter.time; this.passed = own || b?.pal ? 0 : this.passed + 1; this.stopSearch(); this.choose(); }
  }

  stopSearch() {
    if (this.search) { this.search.nook.shiver = 0; this.hunter.stun = 0; }
    this.search = null;
  }

  // Det fant noen, og drar forhenget til side. Uten b er det deg.
  found(nook, b = null) {
    this.stopSearch();
    this.rip = { nook, b, time: 0 };
    nook.torn = true;
    this.game.sound.from('armslag', nook.holder.position.toArray(), { level: 1.4, reach: 4 });
  }

  tear(delta) {
    const { rip, monster, game } = this;
    this.hunter.stun = 0.12;
    if ((rip.time += delta) < RIPS) return;
    this.rip = null;
    rip.nook.torn = false;
    this.hunter.stun = 0;
    if (rip.b) { rip.b.spotted = true; this.chase(rip.b); } else game.startScare(monster);
  }

  // Det neste stedet det vil lete. Helst et det ikke har vært på en stund, og litt oftere der noen er.
  choose() {
    const { hunter, chapter } = this;
    const { plan, curtains, pack, hideouts, exposed } = chapter;
    this.smelled = null;
    // Etter noen steder er det alltid din tur, så ingen runde er stille.
    if (hideouts.length && this.passed >= plan.every) { this.stray = null; this.target = shuffled(hideouts)[0]; return; }
    // Står du bare et sted uten å gjemme deg, kommer det dit også.
    if (exposed.length && (this.passed >= plan.every || Math.random() < plan.open) && (this.stray = hunter.near(shuffled(exposed)[0], 0, 1.5))) { this.passed = 0; return; }
    // Iblant ser det i en krok, eller bare rundt seg.
    const r = Math.random();
    this.stray = r < 0.22 ? shuffled(pack.places.filter((p) => !p.nook))[0]?.at ?? null : r < 0.36 ? hunter.near(hunter, 3, 7) : null;
    const worth = (c) => (hideouts.includes(c) ? plan.nose : pack.behind(c) ? 3.4 : 1) * Math.min(1, (chapter.time - c.visited) / 40) * (0.4 + Math.random()) / (1 + gap(c.front, hunter) / 10)
      * (chapter.seekers.some((s) => s !== this && s.target === c) ? 0.2 : 1);
    this.target = curtains.list.map((c) => [worth(c), c]).sort((a, b) => b[0] - a[0])[0]?.[1] ?? null;
  }
}
