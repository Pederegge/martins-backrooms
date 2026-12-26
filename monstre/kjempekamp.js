// Kjempen i Gladiator: en slektning av den i byen, så stor at du bare når føttene. Den reiser seg av sanden, tramper og slår hånden i bakken.
// Et merke viser hvor det kommer, i god tid. Hånden blir liggende litt, og da kan du slå den. Får den nok, faller den på kne, og du når ansiktet.
import * as THREE from 'three';
import * as look from '../verden/flater.js';
import { Rocks } from './stein.js';
import { makeTitan } from './titan.js';
import { wrap } from '../verden/smaatt.js';

const SIZE = 3.2;                 // åtte meter høy
const RISE = 4;                   // sekunder den bruker på å komme opp av sanden
const STEP = [1.25, 1.0];         // sekunder per skritt, først og når den er rasende
const STRIDE = 1.5;               // og så langt er skrittet, i meter
const TURN = 0.8;                 // hvor fort den snur seg, i radianer i sekundet
const WARN = [2.2, 1.7];          // sekunder fra du ser hvor det kommer, til det smeller
const WIDE = { fot: 1.35, hånd: 1.5 };
const FAR = 4.4;                  // så langt når hånden
const LIES = [3.6, 2.9];          // så lenge blir hånden liggende
const BEND = 0.72;                // hvor langt den bøyer seg når hånden slår i bakken
const SORE = 3;                   // så mange treff på hånden før den faller på kne
const ROOM = 12.5;               // så langt fra midten av arenaen går den, i meter
const KNEEL = 8;                  // og så lenge ligger den der
const HURTS = { fot: 0.3, hånd: 0.8, hode: 1.4, skudd: 0.35 }; // hvor mye hvert treff gjør
const MOST = 0.28;                // så mye av livet tar du høyst før den reiser seg igjen
const MERCY = 3;                  // sekunder du er i fred etter at den tok deg
const SIDES = ['L', 'R'];
const SORE_LIGHT = new THREE.Color(1, 0.72, 0.25);
const RED = new THREE.Color(1, 0.22, 0.08);
const PALE = new THREE.Color(1, 0.82, 0.45);

// Begge de store får det herfra. Lyset i arenaen: varmt fra ilden rundt, kaldt ovenfra, og en kant av lys så du ser den mot natta.
export const ARENA = {
  air: look.shared,
  DUSTY: /* glsl */`${look.FINISH}
    const vec3 uSunny = vec3(0.55, 0.36, 0.2), uSoft = vec3(0.10, 0.11, 0.15), uWay = vec3(0.55, 0.62, 0.56);
    const float uDim = 1.0, uBolt = 0.0;
    vec3 dusty(vec3 c, vec3 n, vec3 p) {
      vec3 eye = normalize(cameraPosition - p);
      float low = exp(-0.16 * max(p.y, 0.0));
      vec3 lit = vec3(0.16, 0.17, 0.22) * (0.6 + 0.4 * n.y) + vec3(0.74, 0.44, 0.22) * (0.35 + 0.65 * low) * (0.62 + 0.38 * dot(n, normalize(vec3(0.7, 0.1, 0.5))));
      lit += vec3(0.30, 0.22, 0.16) * pow(1.0 - max(dot(n, eye), 0.0), 3.0);
      return finish(c * lit * 0.8);
    }`,
};

const [spot, from] = Array.from({ length: 2 }, () => new THREE.Vector3());
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;

export class Colossus {
  static title = 'The titan';

  static async make(game) {
    const one = new Colossus(game);
    one.figure = await makeTitan(ARENA, SIZE);
    one.figure.root.visible = false;
    game.scene.add(one.figure.root);
    return one;
  }

  constructor(game) {
    this.game = game;
    this.rocks = new Rocks(game.scene, (o) => this.landed(o));
    this.feet = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.hand = { at: new THREE.Vector3(), side: 'R', much: 0, hold: 0, flat: true };
    this.eyes = PALE.clone();
    this.parts = { fot: {}, hånd: {}, hode: {} }; // det sverdet kan treffe
    this.state = 'borte';
  }

  get alive() { return !['borte', 'dør'].includes(this.state); }

  // Kommer opp av sanden på dette stedet, vendt mot deg.
  // home er midten av arenaen.
  begin(x, z, health, home) {
    const { game, feet } = this;
    this.home = home;
    this.boss = { name: 'titanen', kind: { title: 'The titan', tall: 2.5, size: SIZE, health }, root: this.figure.root, health, whole: health, fury: false };
    Object.assign(this, { x, z, state: 'opp', time: 0, sore: 0, step: 0, foot: 'L', roar: 0, mercy: 0, rest: 1.5, turns: 0, peek: null, dust: 0 });
    this.heading = Math.atan2(game.head.x - x, game.head.z - z);
    for (const side of SIDES) this.under(side, feet[side], x, z);
    this.deep = 9;
    this.hand.much = 0;
    game.huge = this;
    this.figure.root.visible = true;
    game.sound.from('sandbrudd', [x, 0.3, z], { level: 1.4, rate: 0.6, reach: 9 });
    game.world.arena?.react('stor');
  }

  // Reiser seg på den andre siden av arenaen for der du står. home er midten av den.
  rouse(health, home) {
    const { head } = this.game;
    const way = Math.atan2(home.x - head.x, home.z - head.z);
    this.begin(home.x + 5 * Math.sin(way), home.z + 5 * Math.cos(way), health, home);
  }

  get mad() { return this.boss.fury ? 1 : 0; }

  // Der en fot hører hjemme når kroppen står i (x, z).
  under(side, out, x = this.x, z = this.z) {
    const m = side === 'L' ? 0.15 * SIZE : -0.15 * SIZE;
    return out.set(x + Math.cos(this.heading) * m, 0, z - Math.sin(this.heading) * m);
  }

  update(delta) {
    const { game, boss } = this;
    if (this.state === 'borte') return;
    this.rocks.update(delta);
    this.time += delta;
    this.mercy -= delta;
    const { head } = game;
    const busy = Boolean(game.trip || game.scare);
    const gap = Math.hypot(head.x - this.x, head.z - this.z);
    const off = wrap(Math.atan2(head.x - this.x, head.z - this.z) - this.heading);
    let roar = 0;
    this[{ opp: 'rise', gå: 'walk', fot: 'stomp', hånd: 'slam', kne: 'kneel', brøl: 'bellow', dør: 'die' }[this.state]](delta, gap, off, busy);
    if (this.state === 'borte') return;
    if (this.state === 'brøl' || (this.state === 'opp' && this.time > RISE * 0.6) || (this.state === 'dør' && this.time < 2)) roar = 1;
    if (this.alive && this.state !== 'opp' && !busy) this.struck();
    this.eyes.lerp(this.state === 'kne' || this.hand.lies ? SORE_LIGHT : boss.fury ? RED : PALE, 1 - Math.exp(-5 * delta));
    const feet = { L: this.feet.L.clone(), R: this.feet.R.clone() };
    for (const s of SIDES) feet[s].y -= this.deep;
    this.figure.update(delta, { feet, heading: this.heading, look: head, roar, peek: this.peek, reach: this.hand.much > 0 ? this.hand : null, tint: this.eyes });
    boss.root = this.figure.root;
  }

  go(state) { this.state = state; this.time = 0; }

  rise(delta) {
    const t = Math.min(1, this.time / RISE);
    this.deep = 9 * (1 - smooth(t, 0, 1));
    this.cloud(delta);
    if (t < 1) return;
    this.deep = 0;
    this.go('brøl');
    this.game.sound.from('titanbrol', [this.x, 6, this.z], { level: 1.3, rate: 1.1, reach: 14 });
  }

  // Sand som spruter rundt den mens den går opp eller ned.
  cloud(delta) {
    this.game.shudder(0.25, 60);
    if ((this.dust -= delta) > 0) return;
    this.dust = 0.16;
    const a = Math.random() * 7;
    this.game.crowd.onDust({ x: this.x + 1.2 * Math.sin(a), z: this.z + 1.2 * Math.cos(a) }, 1.1);
  }

  bellow() {
    if (this.time > 1.6) this.go('gå');
  }

  walk(delta, gap, off, busy) {
    this.heading += Math.max(-TURN * delta, Math.min(TURN * delta, off));
    this.rest -= delta;
    const long = STEP[this.mad];
    // Ett skritt om gangen: foten løftes, og kroppen følger etter.
    if (!this.stepping) {
      if (this.rest <= 0 && !busy && gap < FAR && Math.abs(off) < 0.5) { this.strike(gap); return; }
      if (gap < 3.2 && Math.abs(off) < 0.6) return;
      this.foot = this.foot === 'L' ? 'R' : 'L';
      const far = Math.max(0, Math.min(STRIDE, gap - 3)) * Math.max(0, Math.cos(off));
      const [x, z] = this.inside(this.x + Math.sin(this.heading) * far, this.z + Math.cos(this.heading) * far);
      this.goal = { x, z, was: { x: this.x, z: this.z }, foot: this.feet[this.foot].clone() };
      this.stepping = delta;
      return;
    }
    this.stepping += delta;
    const t = Math.min(1, this.stepping / long);
    const { was, foot } = this.goal;
    const k = smooth(t, 0, 1);
    this.x = mix(was.x, this.goal.x, k);
    this.z = mix(was.z, this.goal.z, k);
    this.under(this.foot, spot, this.goal.x + (this.goal.x - was.x) * 0.5, this.goal.z + (this.goal.z - was.z) * 0.5);
    this.feet[this.foot].lerpVectors(foot, spot, k).y = 0.75 * Math.sin(Math.PI * t) ** 0.8;
    if (t < 1) return;
    this.feet[this.foot].y = 0;
    this.stepping = 0;
    this.thud(this.feet[this.foot], 0.5);
  }

  // Holder den unna veggene.
  inside(x, z) {
    const { home } = this;
    const away = Math.hypot(x - home.x, z - home.z);
    const k = Math.min(1, ROOM / Math.max(away, 0.01));
    return [home.x + (x - home.x) * k, home.z + (z - home.z) * k];
  }

  thud(at, much) {
    const { game } = this;
    const near = Math.max(0, 1 - Math.hypot(at.x - game.head.x, at.z - game.head.z) / 14);
    game.crowd.onDust(at, 0.7 + 0.7 * much);
    game.sound.from('titansteg', [at.x, 0.3, at.z], { level: 0.6 + 0.6 * much, rate: 1.25, reach: 8 });
    if (near > 0) game.shudder(Math.min(1, (0.3 + 0.7 * much) * near), 110);
  }

  // Velger annethvert: en fot når du er nær, ellers hånden. Merket ligger der du står nå.
  strike(gap) {
    const { head } = this.game;
    const what = gap < 3.4 && this.turns % 3 !== 1 ? 'fot' : 'hånd';
    this.turns++;
    const far = Math.min(gap, what === 'fot' ? 2.6 : FAR);
    const way = Math.atan2(head.x - this.x, head.z - this.z);
    this.aim = new THREE.Vector3(this.x + Math.sin(way) * far, 0, this.z + Math.cos(way) * far);
    const side = wrap(way - this.heading) > 0 ? 'L' : 'R';
    this.foot = side;
    this.lifted = this.feet[side].clone();
    Object.assign(this.hand, { side, lies: 0, much: 0 });
    this.warn = WARN[this.mad];
    this.hit = false;
    this.rocks.mark(this.aim.x, this.aim.z, WIDE[what], this.warn);
    this.game.sound.from('titanloft', [this.x, 5, this.z], { level: 1.2, rate: 1.2, reach: 10 });
    this.go(what);
  }

  stomp(delta) {
    const foot = this.feet[this.foot];
    const t = this.time / this.warn;
    if (t < 1) {
      // Opp og ut over deg, en stille stund, og så ned.
      const over = smooth(t, 0.05, 0.6);
      foot.lerpVectors(this.lifted, this.aim, over).y = 2.0 * smooth(t, 0, 0.55) * (1 - smooth(t, 0.86, 1) ** 2);
      return;
    }
    foot.copy(this.aim);
    if (this.time < this.warn + 1.5) return; // står på foten så lenge, og da når du den
    this.under(this.foot, spot);
    foot.lerp(spot, 1 - Math.exp(-6 * delta)).y = 0.3 * Math.min(1, foot.distanceTo(spot));
    if (this.time < this.warn + 2.3) return;
    foot.copy(this.under(this.foot, spot));
    this.back();
  }

  slam(delta) {
    const { hand, aim } = this;
    const t = this.time / this.warn;
    if (t < 1) {
      hand.much = smooth(t, 0, 0.35);
      const down = smooth(t, 0.84, 1) ** 2;
      from.set(mix(this.x, aim.x, 0.7), 0, mix(this.z, aim.z, 0.7));
      hand.at.lerpVectors(from, aim, down).y = 7 * (1 - down);
      this.peek = { at: aim, much: BEND * smooth(t, 0.72, 1) }; // den bøyer seg ned etter hånden
      return;
    }
    hand.at.copy(aim);
    const lies = LIES[this.mad];
    hand.lies = this.time < this.warn + lies;
    if (hand.lies) return;
    hand.much = 1 - smooth(this.time, this.warn + lies, this.warn + lies + 0.8);
    this.peek.much = BEND * hand.much;
    if (hand.much <= 0.01) this.back();
  }

  back() {
    Object.assign(this.hand, { much: 0, lies: false });
    this.peek = null;
    this.rest = this.mad ? 1.2 : 2;
    this.stepping = 0;
    this.go('gå');
  }

  // Merket ble fullt: foten eller hånden er nede.
  landed(o) {
    const { game } = this;
    if (!this.alive) return;
    this.thud(o, 1);
    game.world.arena?.react('stor');
    game.sound.from('titantramp', [o.x, 0.3, o.z], { level: 1.2, rate: 1.2, reach: 9 });
    const { head } = game;
    if (this.mercy > 0 || game.trip || game.scare || Math.hypot(head.x - o.x, head.z - o.z) > o.wide * 0.9) return;
    this.mercy = MERCY + 3;
    game.startTrip('hull', game.bane.start(), 'It got you!');
  }

  fall() {
    const { head } = this.game;
    const way = this.heading;
    this.sore = 0;
    this.rocks.clear();
    Object.assign(this.hand, { much: 0, lies: false });
    for (const s of SIDES) this.feet[s].y = 0;
    this.stepping = 0;
    this.kneels = new THREE.Vector3(this.x + Math.sin(way) * 4, Math.min(head.y, 1), this.z + Math.cos(way) * 4);
    this.peek = { at: this.kneels, much: 0 };
    this.had = this.boss.health;
    this.until = KNEEL;
    this.go('kne');
    this.game.sound.from('blekkbrol', [this.x, 3, this.z], { level: 1.1, rate: 0.9, reach: 12 });
    this.game.slow(0.4, 0.4);
    this.game.advise('titan', 'Hit its head!', 3);
  }

  kneel(delta) {
    this.peek.much = Math.min(smooth(this.time, 0, 0.9), 1 - smooth(this.time, this.until - 1.2, this.until));
    for (const s of SIDES) this.feet[s].lerp(this.under(s, spot), 1 - Math.exp(-3 * delta));
    if (this.time > 0.75 && !this.kneels.done) { this.kneels.done = true; this.thud(this.figure.head, 1); }
    if (this.time < this.until) return;
    this.back();
    if (!this.boss.fury && this.boss.health < this.boss.whole / 2) this.rage();
  }

  // Traff sverdet noe av det du når?
  struck() {
    const { game, parts, hand, figure } = this;
    const { sword } = game;
    if (!sword.swinging || game.striding) return;
    if (this.state === 'kne' && this.peek.much > 0.6) {
      const { x, y, z } = figure.head;
      const ahead = 0.18 * SIZE;
      if (sword.strikes(parts.hode, x + Math.sin(this.heading) * ahead, z + Math.cos(this.heading) * ahead, 0.1, y + 0.8, 0.8)) this.hurt('hode');
      return;
    }
    const palm = figure.hands[hand.side];
    if (hand.lies && sword.strikes(parts.hånd, palm.x, palm.z, 0, 1, 0.8)) { this.hurt('hånd'); return; }
    for (const s of SIDES) {
      const f = this.feet[s];
      if (f.y < 0.4 && sword.strikes(parts.fot, f.x, f.z, 0, 1.6, 0.5)) { this.hurt('fot'); return; }
    }
  }

  hurt(what, at = null, force = this.game.sword.force) {
    const { game, boss } = this;
    const big = what === 'hode';
    const where = at ?? game.sword.end.clone();
    if (!at) {
      game.marks.mark(big ? 'svakt' : what === 'fot' ? 'matt' : 'hardt', where, { big: 1.3 });
      game.glint(where, big ? 40 : 18);
      game.hitVoice(where)?.once(big ? 'lystreff' : 'slag', 1, undefined, big ? 0.9 : 0.7);
      game.shudder(Math.min(1, 0.6 + 0.2 * force), 100, 'R');
      if (big) game.slow(0.14, 0.3);
    }
    boss.health -= HURTS[what] * (at ? 1 : 1 + 0.5 * game.sword.power) * force;
    if (big && boss.health > 0 && this.had - boss.health > MOST * boss.whole) this.until = Math.min(this.until, this.time + 1.2);
    if (boss.health <= 0) { this.end(); return; }
    if (what === 'fot') game.advise('titanhånd', 'Dodge!\nThen hit its hand.', 3);
    if (what === 'hånd' && ++this.sore >= SORE) { this.fall(); return; }
    if (!boss.fury && boss.health < boss.whole / 2 && this.state !== 'kne') this.rage();
  }

  rage() {
    this.boss.fury = true;
    this.rocks.clear();
    for (const s of SIDES) this.feet[s].y = 0;
    this.back();
    this.go('brøl');
    this.game.sound.from('titanbrol', [this.x, 6, this.z], { level: 1.3, rate: 1.25, reach: 14 });
    this.game.world.arena?.react('stor');
  }

  // Et skudd. Det gjør litt overalt, og mer i ansiktet når den er på kne. Skuddet er borte etterpå.
  shot(a, b, bolt, passes) {
    if (!this.alive || this.state === 'opp') return false;
    const { head } = this.figure;
    const force = bolt.heavy ? 2.5 * bolt.heavy : 1;
    if (passes(a, b, head) < 0.75 + bolt.size) { this.hurt(this.state === 'kne' ? 'hode' : 'skudd', b, force * (this.state === 'kne' ? 0.6 : 1.6)); return true; }
    const y = Math.max(0.4, Math.min(head.y - 0.8, b.y));
    if (passes(a, b, spot.set(this.x, y, this.z)) > 0.7 + bolt.size) return false;
    this.hurt('skudd', b, force);
    return true;
  }

  end() {
    const { game } = this;
    this.rocks.clear();
    this.hand.much = 0;
    this.hand.lies = false;
    this.boss.health = 0;
    if (!this.peek) this.fall();
    this.go('dør');
    game.onFell?.({ health: 80 }, { x: this.x, y: 4, z: this.z });
    game.slow(0.7, 0.3);
    game.sound.from('titanbrol', [this.x, 4, this.z], { level: 1.4, rate: 0.75, reach: 14 });
    game.world.arena?.cheer(7);
  }

  // Den synker sammen og ned i sanden den kom fra.
  die(delta) {
    this.peek.much = Math.max(this.peek.much, smooth(this.time, 0, 1));
    if (this.time > 1.6) { this.deep = 9 * smooth(this.time, 1.6, 6) ; this.cloud(delta); }
    if (this.time > 6) this.clear();
  }

  clear() {
    this.state = 'borte';
    this.rocks.clear();
    this.peek = null;
    Object.assign(this.hand, { much: 0, lies: false });
    if (this.figure) this.figure.root.visible = false;
    if (this.game.huge === this) this.game.huge = null;
  }

  dispose() { this.clear(); this.figure?.dispose(); this.rocks.dispose(); }
}
