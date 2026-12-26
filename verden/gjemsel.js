// Gjemsel: det er mørkt, du har ingen våpen, og ett monster leter etter deg. Hold deg skjult til tiden er ute.
// Lyset er på mens du finner et sted. Bak et forheng ser det deg ikke, men det snuser, og da må du stå stille.
// Blir du for lenge på ett sted, lukter det hvor du er, og du må flytte deg. Tallene står som NIGHTS i lett.js.
// Tre medspillere gjemmer seg sammen med deg, og det leter etter dem også, se gjemmere.js.
import * as THREE from 'three';
import { CELL } from './bane.js';
import { Curtains, halls, shuffled } from './ganger.js';
import { Hiders } from './gjemmere.js';
import { NIGHTS } from './lett.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { enter, openList } from './toppliste.js';

const [BRIGHT, DARK] = [1.7, 0.48]; // hvor lyst det er mellom lampene før natta og når de er slukket, der 1 er vanlig
const SLIT = 0.09;      // sprekken midt i forhenget, som du kan kikke ut gjennom
const STANDS = 0.6;     // så langt utenfor forhenget står det når det snuser
const CLOSED = 0.35;    // er forhenget mer åpent enn dette, synes du
const FAR = 7;          // det lukter deg bare når det er så langt unna, så du rekker å flytte deg
const LIMIT = 0.3;      // så mye kan du røre deg mens det snuser
const START = 1;        // sekunder du har på å bli stående helt stille
const RIPS = 0.45;      // sekunder fra det drar forhenget til side til det tar deg

const clamp = THREE.MathUtils.clamp;

export function nightOf(n) {
  const { nights, more } = NIGHTS;
  const extra = Math.max(0, n - nights.length);
  const last = nights[Math.min(n, nights.length) - 1];
  return { ...last, time: Math.min(more.most, last.time + more.time * extra) };
}

export async function map() {
  const bane = halls({ wide: 13, high: 12, style: 3, nooks: 8, solid: 3, open: 0.16, lamps: 1, flicker: 0, colour: 'hvit' });
  const at = bane.inside.reduce((a, b) => (b.far > a.far ? b : a));
  bane.things.push({ type: 'monster', kind: 'vanlig', x: at.x, y: at.y });
  Object.assign(bane, { name: 'Hide and seek', key: 'gjemsel', later: true, gentle: { calm: 0, closer: 0.5 } });
  bane.settings = { ...bane.settings, darkness: 0.1, fog: 0.12, fogColour: 'bla', music: '', surprises: 0, danger: 0 };
  bane.chapter = (quest) => new HideAndSeek(quest);
  return bane;
}

export class HideAndSeek {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, time: 0, dark: 0, noise: 0, taught: 0, hands: {}, eye: null });
    setAside(quest);
    openList('gjemsel');
    this.lasted = 0; // sekunder du har holdt deg skjult
    quest.lives = NIGHTS.lives;
    this.before = quest.reached;
    quest.reached = null;
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.curtains = new Curtains(bane, this.group, [0.3, 0.3, 0.32], SLIT);
    for (const c of this.curtains.list) {
      const out = c.holder.position.clone().sub(c.middle).normalize();
      Object.assign(c, { out, front: c.holder.position.clone().addScaledVector(out, STANDS), stay: 0, visited: -99 });
    }
    game.sound.prepare('alarm', 'ping', 'knirk');
    this.pals = new Hiders(this);
    this.begin(1);
  }

  get hello() { return this.before ? `You got to night ${this.before}.\nTry again!` : 'Find a place to hide.\nThe lights go out soon.'; }

  get monster() { return this.game.monsters[0]; }

  // Er det deg det er etter?
  get hunted() { return this.monster.hunter.state === 'jager' && !this.monster.prey; }

  get lines() {
    if (this.state === 'lys') return ['Hide!', clock(Math.ceil(this.wait))];
    const what = this.smelled && this.smelled === this.nook ? 'Move!' : this.search?.own ? 'Hold still' : this.unseen ? 'Hidden' : 'Not hidden';
    return [what, clock(Math.ceil(this.wait))];
  }

  get mood() {
    if (this.state === 'lys') return { tension: 0.15, hunted: false, heat: 0 };
    const { hunter } = this.monster;
    const { head } = this.game;
    return { tension: clamp(1 - Math.hypot(hunter.x - head.x, hunter.z - head.z) / 12, 0.25, 0.9), hunted: this.hunted, heat: Math.min(1, (this.night - 1) / 5) };
  }

  // Lyset er på, og du leter etter et sted. Monsteret er ikke her ennå.
  begin(night) {
    this.night = night;
    this.plan = nightOf(night);
    Object.assign(this, { state: 'lys', wait: this.plan.head, search: null, passed: 0, smelled: null, grace: 0, unseen: false, spotted: false, rip: null, noise: 0 });
    for (const c of this.curtains.list) Object.assign(c, { stay: 0, visited: -99, shiver: 0, torn: false });
    this.monster?.banish();
    this.pals.begin();
  }

  // Lyset går, og langt borte graver det seg opp.
  lightsOut() {
    const { game, monster, plan } = this;
    Object.assign(this, { state: 'natt', wait: plan.time });
    const { hunter } = monster;
    const spot = hunter.near(game.head, 7, 11) ?? hunter.near(game.head, 4, 40) ?? hunter.lair;
    monster.rise(plan.kind, spot);
    Object.assign(hunter.choices, { walk: plan.walk, chase: plan.chase, stamina: plan.stamina, memory: 2.5, breath: 8 });
    game.sound.once('feltav');
    game.say('Hide!', 2.5);
    this.choose();
  }

  // Du klarte natta. Lyset kommer tilbake.
  survive() {
    const { game } = this;
    beat('gjemsel', { night: this.night });
    game.sound.once('liv');
    this.pals.survive();
    this.begin(this.night + 1);
    game.say(`You made it!\nNight ${this.night}`, 4);
  }

  update(delta) {
    const { game } = this;
    this.time += delta;
    game.glimt = 60; // ingen falske skremsler her
    if (this.over) {
      this.over = false;
      this.quest.reached = this.night;
      game.startTrip('kart', { ...this.bane.den, to: 'gjemsel', turn: 0 });
      return;
    }
    const goal = this.state === 'natt' ? 1 : 0;
    this.dark += clamp(goal - this.dark, -delta / 1.2, delta / 1.2);
    game.world.setPower((1 - this.dark) ** 2);
    game.world.setDim(1 - THREE.MathUtils.lerp(BRIGHT, DARK, this.dark));
    this.curtains.shade(THREE.MathUtils.lerp(1.3, 0.28, this.dark));
    this.wait -= delta;
    if (this.state === 'natt') this.lasted += delta;
    this.feel(delta);
    const { monster } = this;
    const chasing = this.state === 'natt' && monster.hunter.state === 'jager';
    this.curtains.update(delta, [game.head, ...this.pals.walkers, ...(chasing ? [monster.hunter] : [])], game.sound);
    this.pals.update(delta);
    if (this.state === 'lys') {
      if (this.wait < 5 && Math.ceil(this.wait) < Math.ceil(this.wait + delta)) game.flat('klikk', 0.5);
      if (this.wait <= 0) this.lightsOut();
      return;
    }
    if (this.wait <= 0 && !this.rip) { this.survive(); return; }
    if (this.rip) this.tear(delta);
    else this.seek(delta);
  }

  // Er du skjult, og hvor mye rører du deg?
  feel(delta) {
    const { game } = this;
    const { head } = game;
    const nook = this.curtains.at(head.x, head.z) ?? null;
    const { hunter } = this.monster;
    // Så det deg gå inn, hjelper ikke forhenget.
    if (nook !== this.nook) this.spotted = Boolean(nook) && this.state === 'natt' && this.hunted && hunter.lost < 1;
    if (!this.hunted) this.spotted = false;
    this.nook = nook;
    this.unseen = Boolean(nook) && nook.open < CLOSED && !this.spotted;
    for (const c of this.curtains.list) c.stay = Math.max(0, c.stay + (c === nook && this.state === 'natt' ? delta : -delta));
    let moved = this.eye ? head.distanceTo(this.eye) / Math.max(delta, 0.001) : 0;
    this.eye = (this.eye ?? new THREE.Vector3()).copy(head);
    if (moved > 12) moved = 0; // du ble flyttet
    this.pace = THREE.MathUtils.lerp(this.pace ?? 0, moved, Math.min(1, delta * 8));
    let waved = 0;
    for (const [side, { position }] of Object.entries(game.hands())) {
      const last = (this.hands[side] ??= position.clone());
      waved = Math.max(waved, position.distanceTo(last) / Math.max(delta, 0.001));
      last.copy(position);
    }
    this.wave = THREE.MathUtils.lerp(this.wave ?? 0, Math.min(waved, 6), Math.min(1, delta * 8));
    // Står du stille i mørket, må det litt nærmere for å se deg.
    hunter.choices.sight = this.plan.sight * (this.pace < 0.25 ? 0.75 : 1);
  }

  // Det går fra gjemmested til gjemmested og snuser.
  seek(delta) {
    const { game, monster, plan, nook } = this;
    const { hunter } = monster;
    // Du har vært her for lenge. Helt på slutten av natta får du være i fred.
    if (nook && this.unseen && !this.smelled && !this.search && this.wait > 8 && nook.stay > plan.patience && Math.hypot(hunter.x - game.head.x, hunter.z - game.head.z) > FAR) {
      this.smelled = this.target = nook;
      this.stray = null;
      this.grace = plan.grace;
      game.sound.from('pust', [hunter.x, 1.6, hunter.z], { level: 1.6, reach: 8 });
      game.shudder?.(0.4, 200);
      game.say('It smells you.\nMove!', 4);
    }
    if (hunter.state === 'jager') { this.stopSearch(); this.smelled = null; return; }
    if (monster.sunk > 0) return;
    if (this.search) { this.sniff(delta); return; }
    // Det snuser i lufta før det kommer. Da rekker du å bytte sted, og det ser deg ikke imens.
    if (this.grace > 0) { this.grace -= delta; hunter.goal = null; hunter.stun = 0.12; return; }
    const goal = this.stray ?? this.target.front;
    hunter.choices.walk = plan.walk * (this.smelled ? 1.1 : 1);
    if (Math.hypot(goal.x - hunter.x, goal.z - hunter.z) > 0.35) {
      if (hunter.tired <= 0) hunter.goal = { x: goal.x, z: goal.z };
      return;
    }
    if (this.stray) { this.choose(); return; }
    this.search = { nook: this.target, time: 0, own: false, breath: 0 };
    this.noise = 0;
  }

  sniff(delta) {
    const { game, monster, plan, search } = this;
    const { hunter } = monster;
    const { nook } = search;
    search.time += delta;
    hunter.stun = 0.12; // det står stille, men ser deg ikke mens det snuser
    const turn = Math.atan2(-nook.out.x, -nook.out.z) - hunter.turn;
    hunter.turn += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, delta * 5);
    nook.shiver = 0.025 * (1 + Math.sin(search.time * 9));
    search.breath -= delta;
    if (search.breath <= 0) { search.breath = 0.85; monster.voice.once('pustnær', 1, undefined, 1.25); }
    const own = nook === this.nook;
    const pal = this.pals.behind(nook);
    if (pal && !own && this.pals.sniffed(pal, delta, plan.sniff)) { this.found(nook, pal); return; }
    if (own && !search.own && this.smelled !== nook && this.taught < 3) { this.taught++; game.say('Hold still!', 2.5); }
    search.own = own;
    if (own) {
      if (search.time > START) this.noise = Math.max(0, this.noise + delta * (1.6 * Math.max(0, this.pace - 0.2) + 0.5 * Math.max(0, this.wave - 0.45) - 0.08));
      if (this.noise > LIMIT * 0.4 && !search.warned) { search.warned = true; game.shudder?.(0.5, 150); }
      if (this.noise > LIMIT || (this.smelled === nook && search.time > 1.2)) { this.found(nook); return; }
    } else if (!this.unseen && this.pace > 0.6 && Math.hypot(hunter.x - game.head.x, hunter.z - game.head.z) < plan.sight * 0.7 && !this.bane.wallsBetween(hunter.x, hunter.z, game.head.x, game.head.z)) {
      this.stopSearch(); // det hørte deg liste deg forbi
      return;
    }
    if (search.time > plan.sniff) { nook.visited = this.time; this.passed = own ? 0 : this.passed + 1; this.stopSearch(); this.choose(); }
  }

  stopSearch() {
    if (this.search) { this.search.nook.shiver = 0; this.monster.hunter.stun = 0; }
    this.search = null;
  }

  // Det fant deg, og drar forhenget til side.
  found(nook, pal = null) {
    this.stopSearch();
    this.rip = { nook, pal, time: 0 };
    nook.torn = true;
    this.game.sound.from('armslag', nook.holder.position.toArray(), { level: 1.4, reach: 4 });
  }

  tear(delta) {
    const { rip, monster, game } = this;
    monster.hunter.stun = 0.12;
    if ((rip.time += delta) < RIPS) return;
    this.rip = null;
    rip.nook.torn = false;
    monster.hunter.stun = 0;
    if (rip.pal) this.pals.flush(rip.pal);
    else game.startScare(monster);
  }

  // Det neste stedet det vil lete. Helst et det ikke har vært på en stund, og litt oftere der du er.
  choose() {
    const { monster, plan, nook } = this;
    const { hunter } = monster;
    this.smelled = null;
    // Etter noen steder er det alltid din tur, så ingen natt er stille.
    if (nook && this.passed >= plan.every) { this.stray = null; this.target = nook; return; }
    // Står du bare et sted uten å gjemme deg, kommer det dit også.
    if (!nook && (this.passed >= plan.every || Math.random() < plan.open) && (this.stray = hunter.near(this.game.head, 0, 1.5))) { this.passed = 0; return; }
    this.stray = Math.random() < 0.25 ? hunter.near(hunter, 3, 7) : null;
    const worth = (c) => (c === nook ? plan.nose : this.pals.smells(c)) * Math.min(1, (this.time - c.visited) / 40) * (0.4 + Math.random()) / (1 + Math.hypot(c.front.x - hunter.x, c.front.z - hunter.z) / 10);
    this.target = shuffled(this.curtains.list).map((c) => [worth(c), c]).sort((a, b) => b[0] - a[0])[0][1];
  }

  // Det tok deg. Samme natt en gang til, så lenge du har liv igjen.
  lose() {
    const { quest } = this;
    quest.lives--;
    if (quest.lives > 0) this.begin(this.night);
    else this.over = true;
  }

  reset() {}

  leave() {
    // Den siste natta er den du ikke klarte, eller gikk fra.
    if (this.lasted > 5) enter('gjemsel', { night: this.night, time: this.lasted });
    this.pals.dispose();
    this.curtains.dispose();
    giveBack(this.quest);
  }
}
