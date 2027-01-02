// Titanen i Gladiator og Boss rush, seksten meter høy. Den reiser seg av sanden, og du når bare føttene.
// Den tramper, feier med armen, griper etter deg og vennene dine, og kaster stein når du holder deg unna. Et merke viser hvor det kommer.
// Baksiden av anklene gløder. Slår du dem nok, velter den fram på hendene, og da når du nakken. Skudd gjør nesten ingenting, unntatt i øynene.
import * as THREE from 'three';
import { LAST, pauseOf, rushOf, warningOf } from './rasende.js';
import * as look from '../verden/flater.js';
import { wrap } from '../verden/smaatt.js';
import { Taken } from './grep.js';
import { Rocks } from './stein.js';
import { makeTitan } from './titan.js';

const SIZE = 6;                   // figuren er 2,6 meter høy i Blender
const DEPTH = 17;                 // så langt nede i sanden er den før den kommer
const RISE = 5;                   // sekunder den bruker på å komme opp
const STEP = [1.5, 1.15];         // sekunder per skritt, først og når den er rasende
const STRIDE = 2.8;               // og så langt er skrittet, i meter
const TURN = 0.6;                 // hvor fort den snur seg, i radianer i sekundet
const WARN = { fot: [2.0, 1.55], feie: [2.1, 1.65], grip: [2.2, 1.75], stein: [1.5, 1.2] }; // sekunder fra du ser hvor det kommer, til det smeller
const WIDE = { fot: 2.1, feie: 1.5, grip: 1.7, stein: 1.0 };
const FAR = 8.4;                  // så langt når hånden, i meter
const NEAR = 3.6;                 // nærmere enn dette tramper den helst
const SWEEP = [1.25, 0.85];       // hvor bredt til hver side den feier, i radianer, og hvor mange sekunder det tar
const LIES = [2.6, 2.0];          // så lenge blir hånden liggende etter at den slo
const BEND = 0.5;                 // hvor langt den bøyer seg når hånden er i bakken
const TENDONS = [4, 5];           // så mange treff på anklene før den velter
const ROOM = 10;                  // så langt fra midten av arenaen går den, i meter
const DOWN = 8.5;                 // sekunder den ligger der
const FALLS = 1.1;                // og så lenge bruker den på å velte
const THICK = 0.8;                // så nær midten av leggen kommer du, i meter
const HURTS = { ankel: 0.5, hånd: 0.4, nakke: 2.3, øye: 0.5, skudd: 0.05 }; // hvor mye hvert treff gjør
const SHARP = { spyd: 1.2, rakett: 3 }; // hvor mye det som ikke er vanlige skudd, gjør
const MOST = 0.27;                // så mye av livet tar du høyst før den reiser seg igjen
const MERCY = 3;                  // sekunder du er i fred etter at den tok deg
const BLOWS = 2;                  // så mange slag må til for å komme løs når den holder deg
const MEAL = { first: 14, every: [20, 30], comes: 1.4, up: 1.1, holds: 9, saves: 2 }; // når den tar en av vennene dine. saves er treffene som får den til å slippe
const FRIENDS = { force: 0.5, cut: 0.34, least: 0.06 }; // hva vennene dine gjør: hvor hardt de slår, hvor mye det teller mot å velte den, og livet de aldri tar
const LURED = [0.25, 0.6];        // så ofte går den etter en venn som er nær, og etter en som nettopp slo den
const SIDES = ['L', 'R'];
const RED = new THREE.Color(1, 0.22, 0.08);
const PALE = new THREE.Color(1, 0.82, 0.45);
const SORE_LIGHT = new THREE.Color(1, 0.72, 0.25);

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

const [spot, from, way] = Array.from({ length: 3 }, () => new THREE.Vector3());
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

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
    this.glow = new THREE.Vector3(); // anklene og nakken
    this.parts = { ankel: {}, hånd: {}, nakke: {} }; // det sverdet kan treffe
    this.heels = { L: {}, R: {} };                  // og hver ankel for seg, der streken av lys er
    this.state = 'borte';
  }

  get alive() { return !['borte', 'dør'].includes(this.state); }

  get mad() { return this.boss.fury ? 1 : 0; }

  // Kommer opp av sanden på dette stedet, vendt mot deg.
  // home er midten av arenaen.
  begin(x, z, health, home) {
    const { game, feet } = this;
    this.boss = { name: 'titanen', kind: { title: Colossus.title, tall: 2.5, size: SIZE, health }, root: this.figure.root, health, whole: health, fury: false };
    Object.assign(this, { home, x, z, state: 'opp', time: 0, cuts: 0, falls: 0, foot: 'L', mercy: 0, rest: 1.2, turns: 0, peek: null, dust: 0, stepping: 0, meal: null, taken: null, hungry: MEAL.first, after: null, stung: null });
    this.heading = Math.atan2(game.head.x - x, game.head.z - z);
    for (const side of SIDES) this.under(side, feet[side], x, z);
    this.deep = DEPTH;
    Object.assign(this.hand, { much: 0, hold: 0, flat: true, lies: false });
    game.huge = this;
    this.figure.root.visible = true;
    game.sound.from('sandbrudd', [x, 0.3, z], { level: 1.5, rate: 0.5, reach: 12 });
    game.world.arena?.react('stor');
  }

  // Reiser seg på den andre siden av arenaen for der du står. home er midten av den.
  rouse(health, home) {
    const { head } = this.game;
    const turn = Math.atan2(home.x - head.x, home.z - head.z);
    this.begin(home.x + 6 * Math.sin(turn), home.z + 6 * Math.cos(turn), health, home);
  }

  // Der en fot hører hjemme når kroppen står i (x, z).
  under(side, out, x = this.x, z = this.z) {
    const m = side === 'L' ? 0.17 * SIZE : -0.17 * SIZE;
    return out.set(x + Math.cos(this.heading) * m, 0, z - Math.sin(this.heading) * m);
  }

  update(delta) {
    const { game, boss } = this;
    if (this.state === 'borte') return;
    this.rocks.update(delta);
    this.time += delta;
    this.mercy -= delta;
    if (this.taken) { this.holdYou(delta); return; }
    const { head } = game;
    const busy = Boolean(game.trip || game.scare);
    const goal = this.prize;
    const gap = flat(goal, this);
    const off = wrap(Math.atan2(goal.x - this.x, goal.z - this.z) - this.heading);
    this[{ opp: 'rise', gå: 'walk', fot: 'stomp', feie: 'sweep', grip: 'grasp', stein: 'throw', venn: 'feast', ned: 'lie', brøl: 'bellow', dør: 'die' }[this.state]](delta, gap, off, busy);
    if (this.state === 'borte') return;
    const roar = this.state === 'brøl' || (this.state === 'opp' && this.time > RISE * 0.6) || (this.state === 'dør' && this.time < 2) ? 1 : this.meal ? 0.5 : 0;
    if (this.alive && this.state !== 'opp' && !busy) { this.struck(); this.fend(); }
    this.eyes.lerp(this.state === 'ned' ? SORE_LIGHT : boss.fury ? RED : PALE, 1 - Math.exp(-5 * delta));
    // Anklene gløder når de er til å nå, og sterkere for hvert treff. Nakken når den ligger.
    const heels = ['gå', 'fot', 'feie', 'grip', 'stein', 'venn'].includes(this.state) ? 0.45 + 0.55 * this.cuts / TENDONS[this.mad] : 0;
    const k = 1 - Math.exp(-6 * delta);
    this.glow.x = mix(this.glow.x, this.feet.L.y < 0.3 ? heels : 0, k);
    this.glow.y = mix(this.glow.y, this.feet.R.y < 0.3 ? heels : 0, k);
    this.glow.z = mix(this.glow.z, this.state === 'ned' ? 1 : 0, k);
    const feet = { L: this.feet.L.clone(), R: this.feet.R.clone() };
    for (const s of SIDES) feet[s].y -= this.deep;
    this.figure.update(delta, { feet, heading: this.heading, look: goal, roar, peek: this.peek, reach: this.hand.much > 0 ? this.hand : null, tint: this.eyes, sore: this.glow });
    if (this.meal) this.carry();
  }

  go(state) { this.state = state; this.time = 0; }

  get team() { return this.game.quest.chapter?.team; }

  // Den den går etter nå: du, eller en av vennene dine.
  get prize() {
    const { after } = this;
    return after && !after.floored && !after.hunter && flat(after, this) < this.far ? after.head : this.game.head;
  }

  get far() { return FAR + 1; }

  // Velger på nytt etter hvert slag. Den som nettopp slo den, får den lettest oppmerksomheten til.
  choose() {
    const { stung } = this;
    const near = (this.team?.bots ?? []).filter((b) => !b.floored && !b.hunter && flat(b, this) < this.far - 1);
    const mate = near.includes(stung) ? stung : near[Math.floor(Math.random() * near.length)];
    this.after = mate && Math.random() < LURED[mate === stung ? 1 : 0] ? mate : null;
    this.stung = null;
  }

  // Det en venn som står der, kan slå på: { what, at }. Ingenting når alt er for høyt oppe.
  within(b) {
    if (this.state === 'ned') return this.shook && this.time < this.until - 1 ? { what: 'nakke', at: this.figure.neck } : null;
    if (!this.alive || this.state === 'opp') return null;
    const foot = SIDES.map((s) => this.feet[s]).filter((f) => f.y < 0.4).sort((x, y) => flat(x, b) - flat(y, b))[0];
    return foot ? { what: 'ankel', at: foot } : null;
  }

  // En av vennene traff. De hjelper til, men det er du som velter den, og du som slår den.
  sting({ what }, mate) {
    this.bite(what, mate);
    if (what !== 'ankel') return;
    if (this.meal) this.catch.blows += 0.5;
    else this.cuts = Math.max(this.cuts, Math.min(TENDONS[this.mad] - 1, this.cuts + FRIENDS.cut));
  }

  bite(what, mate, much = HURTS[what]) {
    const { boss } = this;
    this.stung = mate;
    boss.health = Math.max(Math.min(boss.health, FRIENDS.least * boss.whole), boss.health - much * FRIENDS.force);
  }

  voice(rate = 1, level = 1.4) { this.game.sound.from('titanbrol', [this.x, 9, this.z], { level, rate, reach: 18 }); }

  rise(delta) {
    const t = Math.min(1, this.time / RISE);
    this.deep = DEPTH * (1 - smooth(t, 0, 1));
    this.cloud(delta);
    if (t < 1) return;
    this.deep = 0;
    this.roar(0.95);
  }

  roar(rate) {
    this.go('brøl');
    this.voice(rate);
    this.game.shudder(0.7, 900);
    this.game.world.arena?.react('stor');
  }

  // Sand som spruter rundt den mens den går opp eller ned.
  cloud(delta) {
    this.game.shudder(0.25, 60);
    if ((this.dust -= delta) > 0) return;
    this.dust = 0.12;
    const a = Math.random() * 7;
    this.game.crowd.onDust({ x: this.x + 2 * Math.sin(a), z: this.z + 2 * Math.cos(a) }, 1.4);
  }

  bellow() {
    if (this.time > 1.6) { this.choose(); this.go('gå'); }
  }

  walk(delta, gap, off, busy) {
    this.heading += Math.max(-TURN * delta, Math.min(TURN * delta, off));
    this.rest -= delta;
    this.hungry -= delta;
    // Ett skritt om gangen: foten løftes, og kroppen følger etter.
    if (!this.stepping) {
      if (!busy && this.rest <= 0) {
        if (this.hungry <= 0 && this.prey()) return;
        if (gap < FAR + 0.6 && (Math.abs(off) < 0.7 || gap < NEAR)) { this.strike(gap); return; }
        if (gap >= FAR + 0.6 && this.rest < -2.5) { this.hurl(); return; } // du holder deg unna
      }
      if (gap < NEAR && Math.abs(off) < 0.6) return;
      this.foot = this.foot === 'L' ? 'R' : 'L';
      const far = Math.max(0, Math.min(STRIDE, gap - 4)) * Math.max(0, Math.cos(off));
      const [x, z] = this.inside(this.x + Math.sin(this.heading) * far, this.z + Math.cos(this.heading) * far);
      this.goal = { x, z, was: { x: this.x, z: this.z }, foot: this.feet[this.foot].clone() };
      this.stepping = delta;
      return;
    }
    this.stepping += delta;
    const t = Math.min(1, this.stepping * rushOf(this.boss) / STEP[this.mad]);
    const { was, foot } = this.goal;
    const k = smooth(t, 0, 1);
    this.x = mix(was.x, this.goal.x, k);
    this.z = mix(was.z, this.goal.z, k);
    this.under(this.foot, spot, this.goal.x + (this.goal.x - was.x) * 0.5, this.goal.z + (this.goal.z - was.z) * 0.5);
    this.feet[this.foot].lerpVectors(foot, spot, k).y = 1.3 * Math.sin(Math.PI * t) ** 0.8;
    if (t < 1) return;
    this.feet[this.foot].y = 0;
    this.stepping = 0;
    this.thud(this.feet[this.foot], 0.6);
  }

  // Holder den unna veggene.
  inside(x, z) {
    const { home } = this;
    const k = Math.min(1, ROOM / Math.max(Math.hypot(x - home.x, z - home.z), 0.01));
    return [home.x + (x - home.x) * k, home.z + (z - home.z) * k];
  }

  thud(at, much) {
    const { game } = this;
    const near = Math.max(0, 1 - flat(at, game.head) / 18);
    game.crowd.onDust(at, 1 + 0.9 * much);
    game.sound.from('titansteg', [at.x, 0.3, at.z], { level: 0.7 + 0.7 * much, rate: 1.0, reach: 12 });
    if (near > 0) game.shudder(Math.min(1, (0.35 + 0.75 * much) * near), 140);
  }

  // Er du ved føttene, tramper den. Ellers feier den og griper annenhver gang. Merket ligger der du står nå.
  strike(gap) {
    const head = this.prize;
    this.turns++;
    const what = gap < NEAR ? (this.turns % 3 ? 'fot' : 'grip') : this.turns % 2 ? 'feie' : 'grip';
    const far = Math.max(1.2, Math.min(gap, what === 'fot' ? 4 : FAR));
    const to = Math.atan2(head.x - this.x, head.z - this.z);
    this.aim = new THREE.Vector3(this.x + Math.sin(to) * far, 0, this.z + Math.cos(to) * far);
    const side = wrap(to - this.heading) > 0 ? 'L' : 'R';
    this.warn = WARN[what][this.mad] * warningOf(this.boss);
    this.arc = { to, far: Math.max(3, far), sign: side === 'L' ? -1 : 1, hit: false };
    if (what === 'fot') { this.foot = side; this.lifted = this.feet[side].clone(); }
    Object.assign(this.hand, { side, lies: false, much: 0, hold: 0, flat: true });
    if (what === 'feie') {
      // En rad med merker, i den rekkefølgen hånden kommer. Hopp over den, løp ut, eller løp inn mellom beina.
      for (let i = 0; i < 6; i++) {
        const [x, z] = this.along(i / 5);
        const o = this.rocks.mark(x, z, WIDE.feie, this.warn + SWEEP[1] * i / 5);
        if (o) o.swept = true;
      }
      this.game.advise('titanfeie', 'Jump over it!', 2.5);
    } else this.rocks.mark(this.aim.x, this.aim.z, WIDE[what], this.warn);
    this.game.sound.from('titanloft', [this.x, 8, this.z], { level: 1.3, rate: what === 'feie' ? 0.8 : 1, reach: 14 });
    this.go(what);
  }

  // Der hånden er når den har feid så langt, fra 0 til 1.
  along(t) {
    const { to, far, sign } = this.arc;
    const a = to + sign * mix(-SWEEP[0], SWEEP[0], t);
    return [this.x + Math.sin(a) * far, this.z + Math.cos(a) * far];
  }

  stomp(delta) {
    const foot = this.feet[this.foot];
    const t = this.time / this.warn;
    if (t < 1) {
      // Opp og ut over deg, en stille stund, og så ned.
      foot.lerpVectors(this.lifted, this.aim, smooth(t, 0.05, 0.6)).y = 3.4 * smooth(t, 0, 0.55) * (1 - smooth(t, 0.86, 1) ** 2);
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

  // Armen bak og ut til siden, og så langs bakken.
  sweep() {
    const { hand, game, arc } = this;
    const t = this.time / this.warn;
    if (t < 1) {
      const [x, z] = this.along(-0.08);
      hand.much = smooth(t, 0, 0.35);
      hand.at.set(x, mix(5.5, 0.5, smooth(t, 0.72, 1)), z);
      this.peek = { at: this.aim, much: BEND * smooth(t, 0.5, 1) };
      return;
    }
    const k = Math.min(1, (this.time - this.warn) / SWEEP[1]);
    const [x, z] = this.along(k);
    hand.at.set(x, 0.45 + 2.5 * smooth(k, 0.92, 1), z);
    if (k < 1) {
      game.crowd.onDust({ x, z }, 0.8);
      this.team?.smashed(hand.at, WIDE.feie, arc);
      if (!arc.hit && this.open && flat(hand.at, game.head) < WIDE.feie && !this.jumps) { arc.hit = true; this.take(false); return; }
      return;
    }
    this.lower(this.warn + SWEEP[1]);
  }

  // Er du i lufta?
  get jumps() { const { head, bane, level } = this.game; return level - (bane.groundAt?.(head.x, head.z) ?? 0) > 1.85; }

  // Kan den ta deg nå?
  get open() { return this.mercy <= 0 && !this.game.trip && !this.game.scare; }

  // Hånden kommer ned over deg. Står du der, blir du tatt. Ellers blir den liggende litt.
  grasp() {
    const { hand, aim } = this;
    const t = this.time / this.warn;
    if (t < 1) {
      hand.much = smooth(t, 0, 0.35);
      hand.flat = false;
      const down = smooth(t, 0.84, 1) ** 2;
      from.set(mix(this.x, aim.x, 0.7), 0, mix(this.z, aim.z, 0.7));
      hand.at.lerpVectors(from, aim, down).y = 9 * (1 - down) + 0.2;
      this.peek = { at: aim, much: BEND * smooth(t, 0.72, 1) }; // den bøyer seg ned etter hånden
      return;
    }
    hand.at.copy(aim).y = 0.2;
    hand.hold = smooth(this.time, this.warn, this.warn + 0.4);
    hand.lies = this.time < this.warn + LIES[this.mad];
    if (!hand.lies) this.lower(this.warn + LIES[this.mad]);
  }

  // Hånden tilbake til siden.
  lower(since) {
    const { hand } = this;
    hand.much = 1 - smooth(this.time, since, since + 0.8);
    if (this.peek) this.peek.much = BEND * hand.much;
    if (hand.much <= 0.01) this.back();
  }

  back() {
    Object.assign(this.hand, { much: 0, lies: false, hold: 0 });
    this.peek = null;
    this.rest = (this.mad ? 0.9 : 1.6) * pauseOf(this.boss);
    this.choose();
    this.stepping = 0;
    this.go('gå');
  }

  // Du står langt unna. Den slår neven i bakken, og så regner det stein.
  hurl() {
    const { head } = this.game;
    this.warn = WARN.stein[this.mad] * warningOf(this.boss);
    const to = this.heading;
    this.aim = new THREE.Vector3(this.x + Math.sin(to) * 4.5, 0, this.z + Math.cos(to) * 4.5);
    Object.assign(this.hand, { side: 'R', lies: false, much: 0, hold: 1, flat: false });
    for (let i = 0; i < 5 + 2 * this.mad; i++) {
      const [a, far] = [Math.random() * 7, i % 3 ? 1.4 + 2.4 * Math.random() : 0];
      this.rocks.mark(head.x + Math.sin(a) * far, head.z + Math.cos(a) * far, WIDE.stein, this.warn + 0.8 + i * 0.28, 0, true);
    }
    this.voice(1.2, 1);
    this.go('stein');
  }

  throw() {
    const { hand, aim } = this;
    const t = this.time / this.warn;
    hand.much = smooth(t, 0, 0.4);
    hand.at.copy(aim).y = 8 * (1 - smooth(t, 0.8, 1) ** 2);
    this.peek = { at: aim, much: 0.35 * smooth(t, 0.7, 1) };
    if (t < 1) return;
    if (!hand.lies) { hand.lies = true; this.thud(aim, 1); this.game.world.arena?.react('stor'); }
    if (this.time > this.warn + 2.2) this.back();
  }

  // Merket ble fullt: foten, hånden eller steinen er nede.
  landed(o) {
    const { game } = this;
    if (!this.alive) return;
    if (o.swept) return; // hånden selv avgjør, se sweep
    if (o.rock) { game.crowd.onDust(o, 0.9); game.sound.from('titansteg', [o.x, 0.3, o.z], { level: 0.6, rate: 1.5, reach: 7 }); } else {
      this.thud(o, 1.2);
      game.world.arena?.react('stor');
      game.sound.from('titantramp', [o.x, 0.3, o.z], { level: 1.3, rate: 1, reach: 12 });
    }
    this.team?.smashed(o, o.wide * 0.9);
    if (!this.open || flat(game.head, o) > o.wide * 0.9) return;
    this.take(this.state === 'grip' && !o.rock);
  }

  // Den fikk tak i deg. Med hånden løfter den deg opp foran ansiktet, og da kan du slå deg løs. Ellers er det slutt med en gang.
  take(up) {
    const { game } = this;
    this.mercy = MERCY + 3;
    if (!up || !game.sword.owned) { game.startTrip('hull', game.bane.start(), 'It got you!'); return; }
    this.rocks.clear();
    this.taken = new Taken(game, this.figure, { feet: this.feet, heading: this.heading, side: this.hand.side, much: 1, peek: BEND, scale: SIZE / 10, blows: BLOWS });
    this.taken.onBlow = (left) => {
      const at = game.sword.end.clone();
      game.marks.mark(left ? 'hardt' : 'svakt', at, { big: 1.4 });
      game.glint(at, 40);
      game.hitVoice(at)?.once('lystreff', 1);
      game.shudder(1, 160);
      this.boss.health = Math.max(1, this.boss.health - 1);
    };
    game.say('Hit it!\nBreak free!', 5);
  }

  holdYou(delta) {
    const { game, taken } = this;
    for (const m of game.monsters) if (m.attack) game.crowd.leave(m, 1); // ingen andre slår mens den holder deg
    if (!taken.update(delta)) return;
    taken.close();
    this.taken = null;
    this.mercy = MERCY;
    this.back();
    if (!taken.free) { game.startTrip('hull', game.bane.start(), 'It ate you!'); return; }
    game.noteLeft = 0;
    this.rest = 3;
    game.world.arena?.cheer(5);
    this.voice(1.15);
  }

  // Er en av vennene dine nær nok? Da tar den den, og du får den løs ved å slå anklene.
  prey() {
    const { game, team } = this;
    this.hungry = 4;
    const mate = team?.bots.filter((b) => !b.floored && !b.hunter).map((b) => [b, flat(b, this)]).filter(([, d]) => d > 2 && d < FAR + 1).sort((a, b) => a[1] - b[1])[0]?.[0];
    if (!mate) return false;
    const to = Math.atan2(mate.x - this.x, mate.z - this.z);
    if (Math.abs(wrap(to - this.heading)) > 1.3) return false;
    Object.assign(this.hand, { side: wrap(to - this.heading) > 0 ? 'L' : 'R', lies: false, much: 0, hold: 0, flat: false });
    this.catch = { mate, blows: 0 };
    game.sound.from('titanloft', [this.x, 8, this.z], { level: 1.2, rate: 1.1, reach: 14 });
    this.go('venn');
    return true;
  }

  feast(delta) {
    const { hand, game } = this;
    const { mate } = this.catch;
    const { comes, up, holds, saves } = MEAL;
    const t = this.time;
    if (!this.meal) {
      hand.much = smooth(t, 0, comes * 0.5);
      const down = smooth(t, comes * 0.5, comes);
      hand.at.set(mate.x, 7 * (1 - down) + 0.4, mate.z);
      this.peek = { at: spot.set(mate.x, 0, mate.z).clone(), much: BEND * smooth(t, comes * 0.4, comes) };
      if (t < comes) return;
      if (mate.floored || mate.hunter || flat(mate, this) > FAR + 2) { this.back(); return; }
      this.meal = { mate, from: hand.at.clone(), time: 0 };
      this.catch.blows = 0;
      mate.forget();
      mate.hunter = this.boss;
      mate.stop('fallen', up + holds + 1);
      mate.cry('sjimp-skrik', 1.5);
      game.world.arena?.react('stor');
      game.say(`Save ${mate.name}!\nHit its feet!`, 3.5);
      return;
    }
    const { meal } = this;
    meal.time += delta;
    hand.hold = 1;
    // Opp foran ansiktet, og så nærmere og nærmere munnen.
    const { head } = this.figure;
    const close = smooth(meal.time, up + 2, up + holds);
    way.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    from.copy(head).addScaledVector(way, SIZE * (0.62 - 0.3 * close)).y -= SIZE * 0.1;
    from.y += 0.12 * Math.sin(meal.time * 9);
    hand.at.lerpVectors(meal.from, from, smooth(meal.time, 0, up));
    this.peek.much = BEND * (1 - smooth(meal.time, 0, up));
    if ((this.growl = (this.growl ?? 0) - delta) < 0) { this.growl = 2; mate.cry('sjimp-klynk', 1.2); }
    if (this.catch.blows >= saves) { this.drop(true); this.voice(1.3); this.back(); return; }
    if (meal.time < up + holds) return;
    this.drop(false);
    this.back();
  }

  // Apen følger neven.
  carry() {
    const { mate } = this.meal;
    const at = this.figure.hands[this.hand.side];
    Object.assign(mate.chimp, { x: at.x, z: at.z });
    mate.chimp.root.position.set(at.x, at.y - 0.35, at.z);
    if (mate.sword) mate.sword.visible = false;
  }

  // Slipper vennen. Uten hjelp får den en tygg, og må hjelpes opp.
  drop(saved) {
    const { game, meal } = this;
    if (!meal) return;
    const { mate } = meal;
    this.meal = null;
    this.hungry = MEAL.every[0] + Math.random() * (MEAL.every[1] - MEAL.every[0]);
    if (mate.hunter === this.boss) mate.hunter = null;
    mate.leave();
    const team = game.quest.chapter?.team;
    for (let i = 0; i < 16; i++) {
      const a = this.heading + (i % 2 ? 1 : -1) * 0.4 * Math.ceil(i / 2);
      const [x, z] = [this.x + Math.sin(a) * 4.5, this.z + Math.cos(a) * 4.5];
      if (!team?.free(x, z)) continue;
      Object.assign(mate.chimp, { x, z });
      break;
    }
    mate.pause = 0;
    if (saved) {
      mate.stop('hop', 1.2);
      mate.cry('sjimp-glad', 1.2);
      game.say(`${mate.name} is free!`, 2);
      game.world.arena?.react('felt');
      return;
    }
    game.hitVoice?.(this.figure.head)?.once('knas', 1, undefined, 0.5);
    Object.assign(mate, { health: 0, floored: true, helped: 0 });
    mate.cry('sjimp-skrik2', 1.2);
    game.say(`Yuck! It spat out ${mate.name}.\nGo and help.`, 3.5);
  }

  // Beina gir etter. Den velter fram på hendene, og hodet havner foran føttene.
  fall() {
    const { game } = this;
    this.drop(true);
    this.cuts = 0;
    this.falls++;
    this.rocks.clear();
    Object.assign(this.hand, { much: 0, lies: false, hold: 0 });
    for (const s of SIDES) this.feet[s].y = 0;
    this.stepping = 0;
    const far = SIZE * 1.45;
    // Den vrir seg i fallet hvis hodet ellers ville havnet i veggen.
    const inside = (a) => Math.hypot(this.x + Math.sin(a) * far - this.home.x, this.z + Math.cos(a) * far - this.home.z) < ROOM + 1.5;
    this.tumble = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7].map((i) => this.heading + i * 0.42).find(inside) ?? this.heading;
    this.lands = new THREE.Vector3(this.x + Math.sin(this.tumble) * far, 0.6, this.z + Math.cos(this.tumble) * far);
    this.peek = { at: this.lands, much: this.peek?.much ?? 0, low: 0.09 };
    this.sunk = this.peek.much;
    this.shook = false;
    this.had = this.boss.health;
    this.until = DOWN;
    this.go('ned');
    this.voice(0.8, 1.2);
    game.slow(0.5, 0.35);
    game.world.arena?.cheer(5);
    game.advise('titannakke', 'Hit its neck!', 3.5);
  }

  lie(delta) {
    const t = this.time;
    this.heading += (this.tumble - this.heading) * (1 - Math.exp(-4 * delta));
    this.peek.much = Math.min(mix(this.sunk, 1, smooth(t, 0, FALLS) ** 1.6), 1 - smooth(t, this.until - 1.3, this.until));
    for (const s of SIDES) this.feet[s].lerp(this.under(s, spot), 1 - Math.exp(-3 * delta));
    if (t > FALLS && !this.shook) {
      this.shook = true;
      this.thud(this.figure.head, 1.4);
      for (const s of SIDES) this.thud(this.figure.hands[s], 1);
      this.game.sound.from('titantramp', [this.lands.x, 0.3, this.lands.z], { level: 1.4, rate: 0.8, reach: 14 });
    }
    if (t < this.until) return;
    this.back();
    if (!this.boss.fury && this.boss.health < this.boss.whole / 2) this.boss.fury = true;
    if (!this.boss.wild && this.boss.health < LAST * this.boss.whole) { this.boss.wild = true; this.game.say?.('Now it is furious!\nWatch out!', 2.5); }
    this.roar(this.boss.fury ? 1.2 : 1);
  }

  // Du kan ikke gå inn i leggene, eller i hodet når det ligger foran deg. Det kan ikke vennene heller. move er det som flyttes.
  fend(head = this.game.head, move = this.game.body.position) {
    const push = (o, wide) => {
      const away = flat(head, o);
      if (away >= wide || away < 0.01) return;
      const [x, z] = [(head.x - o.x) * (wide / away - 1), (head.z - o.z) * (wide / away - 1)];
      move.x += x;
      move.z += z;
    };
    if (this.state === 'ned') { if (this.shook) { push(this.figure.head, 1.3); push(this.figure.neck, 0.9); } return; }
    way.set(Math.sin(this.heading), 0, Math.cos(this.heading));
    for (const s of SIDES) if (this.feet[s].y < 1.2) { push(this.feet[s], THICK); push(spot.copy(this.feet[s]).addScaledVector(way, 0.8), THICK); }
  }

  // Traff sverdet noe av det du når?
  struck() {
    const { game, parts, hand, figure } = this;
    const { sword } = game;
    this.showMarks();
    if (!sword.swinging || game.striding) return;
    if (this.state === 'ned') {
      const { neck } = figure;
      if (this.time > FALLS && this.peek.much > 0.6 && sword.strikes(parts.nakke, neck.x, neck.z, 0.2, neck.y + 0.4, 1.15)) this.hurt('nakke', null, this.force(parts.nakke));
      return;
    }
    for (const s of SIDES) {
      const f = this.feet[s];
      if (f.y < 0.4 && sword.strikes(parts.ankel, f.x, f.z, 0, 2.2, 0.95)) { this.hurt('ankel', null, this.force(this.heels[s])); return; }
    }
    const palm = figure.hands[hand.side];
    if (hand.lies && sword.strikes(parts.hånd, palm.x, palm.z, 0, 1.4, 1.2)) this.hurt('hånd', null, this.force(parts.hånd));
  }

  // En strek av lys der den kan kuttes nå: i ankelen, i hånden som ligger, eller i nakken.
  showMarks() {
    const { game: { finesse }, parts, hand, figure } = this;
    const show = (part, { x, z }, y, open) => finesse.offer(part, x, y, z, { open, size: 2, health: 10 });
    if (this.state === 'ned') { show(parts.nakke, figure.neck, Math.min(1.5, figure.neck.y + 0.2), this.time > FALLS && this.peek.much > 0.6); return; }
    for (const s of SIDES) { const f = this.feet[s]; show(this.heels[s], f, 0.85, f.y < 0.4); }
    if (hand.lies) show(parts.hånd, figure.hands[hand.side], 0.7, true);
  }

  // Så hardt treffer sverdet. Følger det streken, gjør det mer.
  force(part) {
    const { game, game: { sword } } = this;
    return sword.force * sword.bite * (sword.clean && part.cut ? game.slice(part.cut, sword.end.clone()).much : 1);
  }

  hurt(what, at = null, force = this.game.sword.force * this.game.sword.bite) {
    const { game, boss } = this;
    const big = what === 'nakke';
    const where = at ?? game.sword.end.clone();
    if (!at) {
      game.marks.mark(big ? 'svakt' : 'hardt', where, { big: big ? 1.8 : 1.3 });
      game.glint(where, big ? 60 : 22);
      game.hitVoice(where)?.once(big ? 'lystreff' : 'slag', 1, undefined, big ? 0.8 : 0.6);
      game.shudder(Math.min(1, 0.6 + 0.2 * force), 120, 'R');
      if (big) game.slow(0.16, 0.3);
    } else if (what === 'øye') { game.marks.mark('treff', where, { big: 1.4 }); game.glint(where, 30); }
    boss.health -= HURTS[what] * (at ? 1 : 1 + 0.5 * game.sword.power) * force;
    if (big && boss.health > 0 && this.had - boss.health > MOST * boss.whole) this.until = Math.min(this.until, this.time + 1.4);
    if (boss.health <= 0) { this.end(); return; }
    if (this.meal && what !== 'skudd') this.catch.blows++;
    if (what !== 'ankel') return;
    game.advise('titanankel', 'Keep hitting its heels!', 2.5);
    if (++this.cuts >= TENDONS[this.mad]) this.fall();
  }

  // Et skudd preller av huden. I øynene kjennes det, og da slipper den det den holder.
  // Spyd og raketter går inn, se bolt.kind.
  shot(a, b, bolt, passes) {
    if (!this.alive || this.state === 'opp' || this.taken) return false;
    const { head, neck } = this.figure;
    const sharp = bolt.kind in SHARP;
    const force = SHARP[bolt.kind] ?? (bolt.heavy ? 1 + bolt.heavy : 1);
    const down = this.state === 'ned';
    if (down && passes(a, b, neck) < 1 + bolt.size) { this.hurt('nakke', b, force * (sharp ? 0.5 : 0.12)); return true; }
    if (passes(a, b, head) < 0.13 * SIZE + bolt.size) { this.hurt('øye', b, force); return true; }
    const y = Math.max(0.4, Math.min(head.y - 1, b.y));
    if (down || passes(a, b, spot.set(this.x, y, this.z)) > 0.2 * SIZE + bolt.size) return false;
    // Et spyd eller en rakett i leggen teller som et slag mot ankelen.
    if (sharp && b.y < 3.2) this.hurt('ankel', b, force); else this.hurt('skudd', b, sharp ? force * 12 : force);
    return true;
  }

  end() {
    const { game } = this;
    if (this.state !== 'ned') { this.fall(); }
    this.drop(true);
    this.rocks.clear();
    Object.assign(this.hand, { much: 0, lies: false });
    this.boss.health = 0;
    this.game.dropAmmo?.(this.figure.neck.clone().setY(0), 3);
    this.go('dør');
    game.onFell?.({ health: 80, name: 'titan' }, { x: this.x, y: 4, z: this.z });
    game.slow(0.8, 0.25);
    this.voice(0.65, 1.6);
    game.world.arena?.cheer(8);
  }

  // Den synker sammen og ned i sanden den kom fra.
  die(delta) {
    this.peek.much = Math.max(this.peek.much, smooth(this.time, 0, FALLS));
    if (this.time > 2.2) { this.deep = 9 * smooth(this.time, 2.2, 7); this.cloud(delta); }
    if (this.time > 7) this.clear();
  }

  clear() {
    if (this.taken) { this.taken.close(); this.taken = null; }
    this.drop?.(true);
    this.state = 'borte';
    this.rocks.clear();
    this.peek = null;
    Object.assign(this.hand, { much: 0, lies: false });
    if (this.figure) this.figure.root.visible = false;
    if (this.game.huge === this) this.game.huge = null;
  }

  dispose() { this.clear(); this.figure?.dispose(); this.rocks.dispose(); }
}
