// Sjømonsteret fra stormen, i Gladiator og Boss rush. Det kommer opp av vannet midt i arenaen og blir stående der.
// Armene løftes og slår ned der merket er. De blir liggende litt, og da kan du hugge dem av ved det såre, lysende stedet.
// Mister det tre armer, synker det sammen, og hodet er der du når det. Når det reiser seg, har det armene igjen.
import * as THREE from 'three';
import { LAST, pauseOf, warningOf } from './rasende.js';
import { ARMS, SORE, glide, makeKraken } from './blekksprut.js';
import { ARENA, Colossus } from './kjempekamp.js';
import { wrap } from '../verden/smaatt.js';

const SMALL = 0.26;                // i stormen er det 24 meter. Her er det litt over seks
const DEPTH = 27;                  // så langt nede er det før det kommer, i sine egne mål
const [RISE, SINK] = [4, 6];       // sekunder opp, og ned igjen når det er slått
const [STANDS, SLUMPS] = [-2.5, -16.5]; // så høyt står kroppen, og så lavt når det synker sammen
const WARN = [2.4, 1.9];           // sekunder fra du ser hvor armen kommer, til den smeller
const WIDE = 1.25;                 // bredden på det som smeller, i meter
const LIES = [3.8, 3.1];           // så lenge blir armen liggende
const REST = [1.9, 1.2];           // og så lenge er det mellom hver gang
const REACH = 11.5;                // lenger når ikke armene, i meter
const CUTS = 2;                    // treff for å hugge av en arm
const LOST = 3;                    // så mange armer må ryke før det synker sammen
const DOWN = 8;                    // sekunder det ligger der
const MOST = 0.3;                  // så mye av livet tar du høyst mens det ligger
const SPITS = [9, 13];             // sekunder mellom hver gang det spytter
const HURTS = { arm: 0.8, hode: 1.4, skudd: 0.35 };
const THICK = 1.35;                // så nær midten kommer du ikke, i meter

const [at, spot, way] = Array.from({ length: 3 }, () => new THREE.Vector3());
const smooth = THREE.MathUtils.smoothstep;
const mix = THREE.MathUtils.lerp;
const near = (from, to, speed, delta) => mix(from, to, 1 - Math.exp(-speed * delta));

export class Deep extends Colossus {
  static title = 'The kraken';

  static async make(game) {
    const one = new Deep(game);
    one.figure = await makeKraken(ARENA);
    one.figure.root.visible = false;
    one.figure.root.scale.setScalar(SMALL);
    game.scene.add(one.figure.root);
    return one;
  }

  constructor(game) {
    super(game);
    this.eye = new THREE.Vector3();
    this.at = new THREE.Vector3();
    this.arms = Array.from({ length: ARMS }, (_, i) => ({ i, tip: new THREE.Vector3(), v: new THREE.Vector3(), goal: new THREE.Vector3(), power: 0, curl: 0, whip: 0, spit: 0, cuts: 0, gone: false, strike: null, key: {} }));
    this.skull = {};
  }

  // Det bor i vannet, så det kommer alltid opp midt i arenaen.
  rouse(health, home) {
    const { game, figure } = this;
    figure.root.position.set(home.x, 0, home.z);
    figure.root.visible = true;
    figure.whole();
    this.boss = { name: 'kraken', kind: { title: Deep.title, tall: 5.2, size: 1, health }, root: figure.root, health, whole: health, fury: false };
    // Den som får sitt eget spytt i retur, se impact i kampspill.js.
    this.who = { away: 0, hunter: { x: home.x, z: home.z }, root: { position: new THREE.Vector3(home.x, 3, home.z) }, kind: { size: 1.4 } };
    Object.assign(this, { x: home.x, z: home.z, home, state: 'opp', time: 0, rest: 1.2, lost: 0, high: -DEPTH, after: null, stung: null, mouth: 0, hurts: 0, dying: 0, mercy: 0, dust: 0, spits: 7 });
    this.heading = Math.atan2(game.head.x - home.x, game.head.z - home.z);
    for (const arm of this.arms) {
      Object.assign(arm, { cuts: 0, gone: false, strike: null, power: 0, curl: 0, whip: 0, spit: 0 });
      this.idle(arm, 0);
      arm.tip.copy(arm.goal).y = -DEPTH;
      arm.v.set(0, 0, 0);
    }
    game.huge = this;
    game.sound.from('blekkbrol', [home.x, 2, home.z], { level: 1.3, rate: 0.9, reach: 14 });
    game.sound.from('plaskstor', [home.x, 0.3, home.z], { level: 1.3, reach: 10 });
    game.world.arena?.react('stor');
  }

  get far() { return REACH; }

  // Det en venn når: den armen som ligger i sanden, eller hodet når det har sunket sammen. Se sting i kjempekamp.js.
  within(b) {
    if (this.state === 'nede') return this.time > 0.6 && this.time < this.until - 1 ? { what: 'hode', at: this.face } : null;
    if (this.state !== 'oppe') return null;
    const off = (p) => Math.hypot(p.x - b.x, p.z - b.z);
    let best = null;
    for (const arm of this.arms) {
      if (!arm.strike?.lies || arm.gone) continue;
      for (const t of [0.42, SORE, 0.6, 0.72, 0.84]) {
        const p = this.outward(this.figure.spot(arm.i, t, spot));
        if (p.y < 1.4 && (!best || off(p) < off(best.at))) best = { what: 'arm', at: p.clone(), arm };
      }
    }
    return best;
  }

  sting({ what, arm }, mate) {
    this.bite(what, mate, HURTS[what]);
    if (arm) arm.cuts = Math.max(arm.cuts, Math.min(CUTS - 1, arm.cuts + 0.34));
  }

  // Fra arenaen til dyrets egne mål, og tilbake.
  inward(p, out) { return out.set((p.x - this.x) / SMALL, p.y / SMALL, (p.z - this.z) / SMALL); }
  outward(p) { return p.multiplyScalar(SMALL).add(at.set(this.x, 0, this.z)); }

  // Der en arm som ikke gjør noe, svaier: ut til siden og opp.
  idle(arm, time) {
    const turn = this.heading + ((arm.i + 0.5) / ARMS) * Math.PI * 2 + 0.12 * Math.sin(time * 0.7 + arm.i);
    const far = 17 + 3 * Math.sin(time * 0.5 + arm.i * 1.9);
    arm.goal.set(Math.sin(turn) * far, 9 + (arm.i % 3) * 3 + 3 * Math.sin(time * 0.8 + arm.i * 2.3), Math.cos(turn) * far);
  }

  update(delta) {
    const { game, figure } = this;
    if (this.state === 'borte') return;
    this.rocks.update(delta);
    this.time += delta;
    this.mercy -= delta;
    const busy = Boolean(game.trip || game.scare);
    const { head } = game;
    const goal = this.prize;
    const off = wrap(Math.atan2(goal.x - this.x, goal.z - this.z) - this.heading);
    if (['oppe', 'opp'].includes(this.state)) this.heading += Math.max(-0.5 * delta, Math.min(0.5 * delta, off));
    this.hurts = Math.max(0, this.hurts - 2 * delta);
    for (const arm of this.arms) { this.idle(arm, this.clock = (this.clock ?? 0) + delta / ARMS); Object.assign(arm, { want: 0, coil: 0.35, fast: 0 }); }
    this[{ opp: 'rise', oppe: 'fight', nede: 'lie', brøl: 'bellow', dør: 'die' }[this.state]](delta, busy);
    if (this.state === 'borte') return;
    if (this.alive && this.state !== 'opp' && !busy) { this.struck(); this.fend(); }
    for (const arm of this.arms) {
      glide(arm.tip, arm.v, arm.goal, 3.2 + 12 * arm.fast, delta);
      arm.power = near(arm.power, arm.want, 5 + 12 * arm.fast, delta);
      arm.curl = arm.coil;
      arm.whip = arm.fast;
    }
    figure.sore(1, (i) => this.arms[i].strike?.lies); // bare den du kan nå, lyser
    figure.update(delta, { at: this.at.set(0, this.high, 0), heading: this.heading, look: this.inward(goal, this.eye), mouth: this.mouth, hurt: this.hurts, dying: this.dying, arms: this.arms });
    figure.root.updateMatrixWorld(true);
    this.face = this.outward(spot.copy(figure.head)).clone();
  }

  rise(delta) {
    const t = Math.min(1, this.time / RISE);
    this.high = mix(-DEPTH, STANDS, smooth(t, 0, 1));
    for (const arm of this.arms) arm.goal.y = mix(-DEPTH, arm.goal.y, smooth(t, 0.25, 1));
    this.splash(delta);
    if (t < 1) return;
    this.roar();
  }

  // Vannet koker rundt det mens det går opp eller ned.
  splash(delta) {
    const { game } = this;
    game.shudder(0.2, 60);
    if ((this.dust -= delta) > 0) return;
    this.dust = 0.12;
    const a = Math.random() * 7;
    at.set(this.x + 1.6 * Math.sin(a), 0.2, this.z + 1.6 * Math.cos(a));
    game.glint(at, 12, 2.4);
  }

  roar() {
    this.go('brøl');
    this.game.sound.from('blekkbrol', [this.x, 5, this.z], { level: 1.5, rate: this.boss.fury ? 1.1 : 0.95, reach: 14 });
    this.game.world.arena?.react('stor');
  }

  bellow(delta) {
    this.high = near(this.high, STANDS, 3, delta);
    this.mouth = near(this.mouth, 1, 8, delta);
    if (this.time > 1.7) this.go('oppe');
  }

  fight(delta, busy) {
    const { game } = this;
    this.high = near(this.high, STANDS, 2.5, delta);
    this.mouth = near(this.mouth, this.spitting ? 1 : 0.05, 6, delta);
    this.rest -= delta;
    this.spits -= delta;
    for (const arm of this.arms) if (arm.strike) this.swing(arm, delta);
    if (busy) return;
    const striking = this.arms.filter((o) => o.strike).length;
    if (this.rest <= 0 && striking < 1 + this.mad) { this.strike(); this.rest = (REST[this.mad] + (this.mad && striking === 0 ? -0.6 : 0)) * pauseOf(this.boss); }
    if (this.spitting) {
      this.spitting -= delta;
      if (this.spitting <= 0) { this.spitting = 0; this.spit(); }
    } else if (this.spits <= 0) {
      this.spitting = 0.9;
      this.spits = SPITS[0] + Math.random() * (SPITS[1] - SPITS[0]);
      game.sound.from('syre', [this.x, 4, this.z], { level: 1, reach: 8 });
    }
  }

  // Den armen som er nærmest deg, løftes. Merket ligger der du står nå.
  strike() {
    this.choose();
    const head = this.prize;
    const to = Math.atan2(head.x - this.x, head.z - this.z);
    const turn = (o) => Math.abs(wrap(Math.atan2(o.tip.x, o.tip.z) - to));
    const arm = this.arms.filter((o) => !o.gone && !o.strike).sort((a, b) => turn(a) - turn(b))[0];
    if (!arm) return;
    const far = Math.max(2.6, Math.min(REACH, Math.hypot(head.x - this.x, head.z - this.z)));
    const [x, z] = [this.x + Math.sin(to) * far, this.z + Math.cos(to) * far];
    const warn = WARN[this.mad] * warningOf(this.boss);
    arm.strike = { time: 0, warn, x, z, to, far, lies: false };
    this.rocks.mark(x, z, WIDE, warn);
    this.game.sound.from('titanloft', [x, 3, z], { level: 0.9, rate: 1.5, reach: 7 });
  }

  // Opp og bakover, en stille stund, og så ned som en pisk.
  swing(arm, delta) {
    const s = arm.strike;
    s.time += delta;
    const t = s.time / s.warn;
    // Tuppen går litt lenger ut enn merket, så det er det såre stedet du kan nå fra siden.
    const far = (s.far + 0.6) / SMALL;
    if (t < 0.86) {
      const back = 0.55 * smooth(t, 0, 0.6);
      arm.goal.set(Math.sin(s.to) * far * (1 - back), 27 * smooth(t, 0, 0.5) + 3, Math.cos(s.to) * far * (1 - back));
      Object.assign(arm, { want: 1, coil: 2.2 * smooth(t, 0.1, 0.6), fast: 0.2 });
      return;
    }
    if (s.time < s.warn + LIES[this.mad]) {
      arm.goal.set(Math.sin(s.to) * far, 1.2, Math.cos(s.to) * far);
      Object.assign(arm, { want: 0, coil: 0, fast: 1 });
      s.lies = t >= 1;
      return;
    }
    arm.strike = null;
  }

  spit() {
    const { game } = this;
    const { head } = game;
    const from = this.face.clone().add(way.set(Math.sin(this.heading), -0.3, Math.cos(this.heading)).multiplyScalar(1.1));
    way.copy(head).sub(from).normalize();
    const fan = this.mad ? 3 : 1;
    for (let i = 0; i < fan; i++) game.blaster.send(from, way.clone().applyAxisAngle(THREE.Object3D.DEFAULT_UP, (i - (fan - 1) / 2) * 0.3), false, 5, 0.2, 0, { who: this.who, spit: true });
  }

  // Ingen kan gå inn i det.
  fend(head = this.game.head, move = this.game.body.position) {
    const [dx, dz] = [head.x - this.x, head.z - this.z];
    const away = Math.hypot(dx, dz);
    if (away >= THICK || away < 0.01) return;
    move.x += dx * (THICK / away - 1);
    move.z += dz * (THICK / away - 1);
  }

  struck() {
    const { game } = this;
    const { sword } = game;
    this.open();
    if (!sword.swinging || game.striding) return;
    if (this.state === 'nede') {
      if (this.time > 0.6 && sword.strikes(this.skull, this.face.x, this.face.z, 0, this.face.y + 0.9, 1.15)) this.hurt('hode', null, this.force(this.skull));
      return;
    }
    for (const arm of this.arms) {
      if (!arm.strike?.lies || arm.gone) continue;
      // Hele den delen som ligger i sanden, teller.
      const hit = [0.42, SORE, 0.6, 0.72, 0.84, 0.95].some((t) => { this.outward(this.figure.spot(arm.i, t, spot)); return spot.y < 1.7 && sword.distance(spot) < 0.55 + (sword.swing > 0 ? 0.45 : 0); });
      if (hit) sword.strokes.touch();
      if (!hit || sword.hits.has(arm.key)) continue;
      sword.hit(arm.key);
      this.hurt('arm', null, this.force(arm), arm);
      return;
    }
  }

  // En strek av lys på det som kan kuttes nå: armene i sanden, eller hodet når det ligger nede.
  open() {
    const { game: { finesse } } = this;
    if (this.state === 'nede') { finesse.offer(this.skull, this.face.x, Math.min(1.6, this.face.y + 0.4), this.face.z, { open: this.time > 0.6, size: 2, health: 10 }); return; }
    for (const arm of this.arms) {
      if (!arm.strike?.lies || arm.gone) continue;
      this.outward(this.figure.spot(arm.i, SORE, spot));
      if (spot.y < 1.7) finesse.offer(arm, spot.x, spot.y + 0.1, spot.z, { size: 1.4, health: 10, stab: false });
    }
  }

  // Så hardt treffer sverdet. Følger det streken, gjør det mer.
  force(part) {
    const { game, game: { sword } } = this;
    return sword.force * sword.bite * (sword.clean && part.cut ? game.slice(part.cut, sword.end.clone()).much : 1);
  }

  hurt(what, where = null, force = this.game.sword.force * this.game.sword.bite, arm = null) {
    const { game, boss } = this;
    const big = what === 'hode';
    this.hurts = Math.min(1, this.hurts + (big ? 0.8 : 0.3));
    if (!where) {
      const tip = game.sword.end.clone();
      game.marks.mark(big ? 'svakt' : 'hardt', tip, { big: 1.3 });
      game.glint(tip, big ? 40 : 20);
      game.hitVoice(tip)?.once(big ? 'lystreff' : 'slag', 1, undefined, big ? 0.9 : 0.75);
      game.shudder(Math.min(1, 0.6 + 0.2 * force), 100, 'R');
      if (big) game.slow(0.14, 0.3);
    }
    boss.health -= HURTS[what] * (where ? 1 : 1 + 0.5 * game.sword.power) * force;
    if (big && this.had - boss.health > MOST * boss.whole) this.until = Math.min(this.until, this.time + 1);
    if (boss.health <= 0) { this.end(); return; }
    if (arm && ++arm.cuts >= CUTS) this.sever(arm);
    else if (arm) game.advise('kraken', 'Cut it off!', 2.5);
  }

  sever(arm) {
    const { game, figure } = this;
    arm.gone = true;
    arm.strike = null;
    this.outward(figure.spot(arm.i, SORE, spot));
    figure.cut(arm.i, way.set(spot.x - this.x, 0, spot.z - this.z).normalize().multiplyScalar(6).clone());
    game.slow(0.3, 0.3);
    game.sound.from('syretreff', [spot.x, 0.5, spot.z], { level: 1.2, rate: 0.8, reach: 7 });
    game.sound.from('blekkbrol', [this.x, 5, this.z], { level: 1, rate: 1.3, reach: 12 });
    game.world.arena?.react('felt');
    if (++this.lost >= LOST) this.slump();
  }

  slump() {
    const { game } = this;
    this.rocks.clear();
    for (const arm of this.arms) arm.strike = null;
    Object.assign(this, { lost: 0, had: this.boss.health, until: DOWN, spitting: 0 });
    this.go('nede');
    game.slow(0.4, 0.4);
    game.advise('titan', 'Hit its head!', 3);
  }

  lie(delta) {
    this.high = near(this.high, this.time < this.until - 1 ? SLUMPS : STANDS, 3.2, delta);
    this.mouth = near(this.mouth, 0.7, 4, delta);
    for (const arm of this.arms) { arm.goal.y = 0.8; arm.goal.multiplyScalar(1.1); arm.coil = 0; }
    this.splash(delta);
    if (this.time < this.until) return;
    // Armene vokser ut igjen under vann.
    this.figure.whole();
    for (const arm of this.arms) Object.assign(arm, { gone: false, cuts: 0 });
    this.rest = 1;
    if (!this.boss.fury && this.boss.health < this.boss.whole / 2) this.boss.fury = true;
    if (!this.boss.wild && this.boss.health < LAST * this.boss.whole) { this.boss.wild = true; this.game.say?.('Now it is furious!\nWatch out!', 2.5); }
    this.roar();
  }

  shot(a, b, bolt, passes) {
    if (!this.alive || this.state === 'opp' || !this.face) return false;
    const force = bolt.back ? 3 : bolt.kind === 'rakett' ? 3 : bolt.kind === 'spyd' ? 1.6 : bolt.heavy ? 1.2 * bolt.heavy : 0.35; // pistolen bare klør. Sverdet, spyd og raketter biter
    if (passes(a, b, this.face) < 1.1 + bolt.size) { this.hurt(this.state === 'nede' ? 'hode' : 'skudd', b, force * (this.state === 'nede' ? 0.6 : 1.6)); return true; }
    const y = Math.max(0.3, Math.min(this.face.y, b.y));
    if (passes(a, b, spot.set(this.x, y, this.z)) > 1 + bolt.size) return false;
    this.hurt('skudd', b, force);
    return true;
  }

  end() {
    const { game } = this;
    this.rocks.clear();
    for (const arm of this.arms) arm.strike = null;
    this.boss.health = 0;
    game.dropAmmo?.(this.face ?? new THREE.Vector3(this.x, 0, this.z), 3);
    this.go('dør');
    game.onFell?.({ health: 80, name: 'kraken' }, { x: this.x, y: 4, z: this.z });
    game.slow(0.7, 0.3);
    game.sound.from('blekkbrol', [this.x, 3, this.z], { level: 1.6, rate: 0.7, reach: 14 });
    game.world.arena?.cheer(7);
  }

  die(delta) {
    this.dying = smooth(this.time, 0, 2);
    this.mouth = near(this.mouth, 0.4, 2, delta);
    this.high = near(this.high, this.time < 1.8 ? STANDS : -DEPTH - 6, 0.9, delta);
    for (const arm of this.arms) { arm.goal.y = mix(0.5, -DEPTH, smooth(this.time, 1.8, SINK)); arm.coil = 0; }
    this.splash(delta);
    if (this.time > SINK) this.clear();
  }
}
