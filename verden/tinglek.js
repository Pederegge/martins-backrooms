// Be a thing: du og fem aper bytter på å gjøre dere til ting og å lete etter dem. En omgang er fire runder, se DISGUISES i lett.js.
// Som ting får du poeng for hvert sekund du står stille, og flere jo nærmere de som leter er. Når du leter, koster det tid å dunke i noe som bare er en ting.
// Tingene står i ting.js, og apene i tingaper.js.
import * as THREE from 'three';
import { Gate, halls } from './ganger.js';
import { HOUSE } from './bane.js';
import { DISGUISES as D } from './lett.js';
import { beat, clock, giveBack, setAside } from './moduser.js';
import { signing } from './navn.js';
import { KINDS, Things } from './ting.js';
import { Pretenders } from './tingaper.js';
import { enter, leaderOf, openList } from './toppliste.js';

const REACH = 3.4;       // så langt unna kan du peke på en ting for å bli den
const KNOCKS = 2.3;      // og så nær må du være for å dunke i en
const GLIDE = 0.34;      // så langt kan du lene deg før tingen flytter seg
const SAFE = 3.2;        // sekunder de lar deg være etter at du ble funnet
const TAUNT = 5;         // sekunder mellom hver gang du kan lage lyd
const WAITS = 14;        // så lenge venter vi på apene før første runde
const OVER = 10;         // sekunder resultatet står før en ny omgang
const BRIGHT = 1.75;     // hvor lyst det er i huset, der 1 er vanlig
const QUIET = 16;        // sekunder uten funn før en av apene gir deg et hint

const V = (...a) => new THREE.Vector3(...a);
const wrap = (x) => Math.atan2(Math.sin(x), Math.cos(x));
const clamp = THREE.MathUtils.clamp;

export async function map() {
  const bane = halls({ wide: 11, high: 10, style: HOUSE, nooks: 0, solid: 0, open: 0.3, lamps: 1, flicker: 0, apart: 2, colour: 'varm' });
  Object.assign(bane, { name: 'Be a thing', key: 'ting' });
  bane.settings = { ...bane.settings, darkness: 0, fog: 0.02, fogColour: 'gul', music: '', surprises: 0, danger: 0 };
  bane.chapter = (quest) => new BeAThing(quest);
  return bane;
}

export class BeAThing {
  constructor(quest) {
    this.quest = quest;
    const { game, bane } = quest;
    Object.assign(this, { game, bane, state: 'venter', wait: 0, time: 0, round: 0, score: 0, hearts: D.hearts, thing: null, safe: 0, taunted: 0, gliding: false, earned: 0, plan: D.rounds[0], last: null, held: {} });
    setAside(quest);
    openList('ting');
    this.group = new THREE.Group();
    game.world.group.add(this.group);
    this.gate = new Gate(bane, this.group, [1, 0.62, 0.2]);
    this.gate.set(false);
    this.start = { ...bane.den, y: bane.den.y + 1, turn: 0 };
    this.things = new Things(this.group, bane, () => game.figureLight);
    this.apes = new Pretenders(this);
    this.things.load().then(() => { game.cold = true; }).catch((error) => { console.warn(error); this.broken = true; });
    this.click = (e) => { if (e.button === 0) this.clicked = true; };
    addEventListener('mousedown', this.click);
    game.sound.prepare('ping', 'horn', 'jubel', 'gjennom', 'stot', 'kast', 'port', 'knapp', 'kokos', 'alarm', 'bit');
  }

  get hello() { return 'Turn into a thing.\nFool the others!'; }

  // Er du en ting, ser verken du eller andre apen din. Se jaktspill.js.
  get bodiless() { return Boolean(this.thing); }

  get below() { return this.plan.you === 'hide' && this.state !== 'slutt' ? `${'♥'.repeat(this.hearts)} ${Math.floor(this.score)}` : `${Math.floor(this.score)} points`; }

  get lines() {
    if (this.state === 'venter') return ['Be a thing', '...'];
    if (this.state === 'slutt') return ['Score', String(Math.floor(this.score))];
    const time = clock(Math.max(0, Math.ceil(this.wait)));
    if (this.plan.you === 'seek') return [this.state === 'gjem' ? 'They hide' : `${this.apes.hiders.length} left`, time];
    return [!this.thing ? 'Hide!' : this.gliding ? 'Moving!' : this.fit < 0.3 ? 'Blends in' : this.fit < 0.6 ? 'A bit odd' : 'Stands out', time];
  }

  get mood() {
    const { head } = this.game;
    if (this.state !== 'leter') return { tension: 0.15, hunted: false, heat: 0 };
    const heat = Math.min(1, this.round / 4 + (this.wait < 20 ? 0.35 : 0));
    if (this.plan.you === 'seek') return { tension: this.wait < 20 ? 0.8 : 0.4, hunted: false, heat };
    const near = Math.min(99, ...this.apes.seekers.map((b) => Math.hypot(b.x - head.x, b.z - head.z)));
    return { tension: clamp(1.1 - near / 10, 0.25, 0.95), hunted: this.apes.seekers.some((b) => b.chase), heat };
  }

  // --- Rundene ---

  match() {
    Object.assign(this, { score: 0, round: 0, last: null });
    this.begin(0);
  }

  begin(round) {
    const { game, apes, things } = this;
    this.round = round;
    this.plan = D.rounds[round];
    const seek = this.plan.you === 'seek';
    this.shed();
    Object.assign(this, { state: 'gjem', wait: this.plan.head, hearts: D.hearts, safe: 0, taunted: 0, quiet: 0, happy: false, aim: null, caughtAt: null });
    things.furnish();
    apes.gather(); // de som ble hentet etter at vi begynte
    apes.begin(seek ? Math.max(0, apes.bots.length - this.plan.hiders) : this.plan.seekers);
    this.gate.set(seek);
    game.cold = true;
    game.say(seek ? 'They hide.\nThen you find them!' : `Round ${round + 1}\nPoint at a thing. ${game.inVR ? 'Pull the trigger.' : 'Click.'}`, 5);
  }

  go() {
    const { game, plan } = this;
    Object.assign(this, { state: 'leter', wait: plan.time, quiet: 0 });
    game.sound.once('horn');
    if (plan.you === 'seek') {
      this.gate.set(false);
      game.sound.from('port', this.gate.mesh.position.toArray(), { level: 0.7, reach: 6 });
      game.say(`Find the fakes!\n${game.inVR ? 'Trigger' : 'Click'} to knock.`, 4);
    } else game.say(this.thing ? `They are coming!\n${game.inVR ? 'A' : 'F'} to tease them.` : 'They are coming!\nHide!', 3.5);
  }

  // Runden er slutt. won er om det gikk din vei.
  finish(won, words) {
    const { game } = this;
    this.state = 'ferdig';
    this.wait = 4.5;
    this.happy = !won;
    game.sound.once(won ? 'jubel' : 'horn');
    game.say(`${words}\n${Math.floor(this.score)} points`, 4.2);
  }

  next() {
    if (this.round + 1 < D.rounds.length) { this.travel(this.round + 1); return; }
    const { game } = this;
    const score = Math.floor(this.score);
    const record = beat('ting', { score });
    this.last = { score, record, place: enter('ting', { score }) };
    Object.assign(this, { state: 'slutt', wait: OVER, happy: true });
    this.shed();
    game.sound.once('jubel');
    const first = leaderOf('ting');
    game.say(`${this.last.place === 1 ? 'The best ever!' : first ? `${first.who} leads with ${first.text}.` : 'Good game!'}\n${score} points`, 6);
  }

  // Bildet blir mørkt, og du står i startrommet igjen. sheathe kalles mens det er mørkt.
  travel(round) {
    this.state = 'hjem';
    this.coming = round;
    this.game.startTrip('hjem', { ...this.start, again: true });
  }

  sheathe() {
    if (this.coming === undefined || this.coming === null || !this.game.trip?.moved) return;
    const round = this.coming;
    this.coming = null;
    if (round) this.begin(round); else this.match();
  }

  update(delta) {
    const { game, apes, things } = this;
    this.time += delta;
    this.gate.update(delta);
    game.world.setDim(1 - BRIGHT);
    game.glimt = 60; // ingen falske skremsler her
    if (this.state === 'venter') {
      const here = apes.gather();
      if (things.ready && here && (here >= D.apes || apes.fetched || this.time > WAITS)) this.match();
      else if (this.broken || (this.time > WAITS * 3 && !here)) { if (!this.alone) { this.alone = true; game.say('No chimps came.\nTry again later.', 6); } }
      return;
    }
    if (this.state !== 'hjem' && !(this.state === 'slutt' && signing())) this.wait -= delta;
    this.safe = Math.max(0, this.safe - delta);
    this.taunted = Math.max(0, this.taunted - delta);
    this.follow(delta);
    this.point(delta);
    if (this.state === 'gjem') {
      if (this.wait < 4 && Math.ceil(this.wait) < Math.ceil(this.wait + delta) && this.wait > 0) game.flat('klikk', 0.5);
      if (this.wait <= 0) this.go();
    } else if (this.state === 'leter') this.play(delta);
    else if (this.state === 'ferdig' && this.wait <= 0) this.next();
    else if (this.state === 'slutt' && this.wait <= 0) this.travel(0);
    apes.update(delta);
    things.update(delta);
    this.badge(delta);
  }

  play(delta) {
    const { game, plan, apes } = this;
    if (this.wait < 10 && Math.ceil(this.wait) < Math.ceil(this.wait + delta) && this.wait > 0) game.flat('klikk', 0.4);
    if (plan.you === 'hide') {
      if (this.thing && !this.gliding) {
        const near = this.nearest;
        this.score += delta * (D.still + (near < D.close[0] ? D.close[1] : near < D.near[0] ? D.near[1] : 0));
      }
      if (this.wait <= 0) { this.score += D.lasted; this.finish(true, `You fooled them! +${D.lasted}`); }
      return;
    }
    if (!apes.hiders.length) { const extra = Math.max(0, Math.round(this.wait)); this.score += extra; this.finish(true, `You found them all! +${extra}`); return; }
    if (this.wait <= 0) { const n = apes.hiders.length; for (const b of apes.hiders) apes.pop(b, game.head); this.finish(false, `${n} fooled you!`); return; }
    this.quiet += delta;
    if (this.quiet > QUIET) {
      this.quiet = QUIET - 8;
      const t = apes.hint();
      if (t) { game.sound.from('sjimp-klynk2', [t.x, 0.5, t.z], { level: 1.5, rate: 1.5, reach: 7 }); t.squash = 0.12; }
    }
  }

  // Hvor nær den nærmeste som leter er.
  get nearest() {
    const { head } = this.game;
    return Math.min(99, ...this.apes.seekers.map((b) => Math.hypot(b.x - head.x, b.z - head.z)));
  }

  // --- Å være en ting ---

  become(kind) {
    const { game, things } = this;
    const { head, forward } = game;
    const turn = this.thing?.turn ?? Math.atan2(forward.x, forward.z);
    if (this.thing) things.remove(this.thing);
    this.thing = things.add(kind, head.x, head.z, turn, { fake: 'you' });
    this.puff(this.thing, 0.7);
    game.shudder?.(0.6, 110);
    this.lined = false;
    this.told ??= {};
    if (!this.told.thing) { this.told.thing = true; game.say(`You are a ${KINDS[kind].name}!\nBack to a wall. Stand still.`, 4); } else game.say(`You are a ${KINDS[kind].name}!`, 1.6);
    this.line();
  }

  shed() {
    if (this.thing) this.things.remove(this.thing);
    this.thing = null;
    this.gliding = false;
  }

  // Er du nær en vegg, stiller tingen seg pent inntil den, så du slipper å treffe på centimeteren.
  line() {
    const { thing: t, things } = this;
    let best = null;
    for (const p of things.places()) {
      if (p.off) continue;
      const along = (t.x - p.wall[0]) * -p.out[1] + (t.z - p.wall[1]) * p.out[0];
      const away = (t.x - p.wall[0]) * p.out[0] + (t.z - p.wall[1]) * p.out[1];
      if (Math.abs(along) > 1 || away < 0 || away > 0.95) continue;
      if (!best || away < best.away) best = { p, along, away };
    }
    t.goal = null;
    if (!best) return;
    const { p, along } = best;
    const off = t.deep / 2 + 0.07;
    t.goal = { x: p.wall[0] - p.out[1] * along + p.out[0] * off, z: p.wall[1] + p.out[0] * along + p.out[1] * off, turn: p.turn };
  }

  // Tingen følger etter deg når du går, og blir stående når du står.
  follow(delta) {
    const { thing: t, game } = this;
    if (!t) { this.gliding = false; this.fit = 1; return; }
    const { head, forward } = game;
    this.eye ??= head.clone();
    const pace = Math.hypot(head.x - this.eye.x, head.z - this.eye.z) / Math.max(delta, 0.001);
    this.eye.copy(head);
    this.pace = THREE.MathUtils.lerp(this.pace ?? 0, pace > 12 ? 0 : pace, Math.min(1, delta * 9));
    const off = Math.hypot(head.x - (t.goal?.x ?? t.x), head.z - (t.goal?.z ?? t.z));
    if (off > (this.gliding ? 0.12 : t.goal ? 0.75 : GLIDE) && this.pace > 0.18) {
      if (!this.gliding) t.goal = null;
      this.gliding = true;
      this.rest = 0;
    } else if (this.gliding && (this.rest = (this.rest ?? 0) + delta) > 0.25) { this.gliding = false; this.line(); }
    const k = Math.min(1, delta * 9);
    if (this.gliding) {
      t.x += (head.x - t.x) * k;
      t.z += (head.z - t.z) * k;
      t.turn += wrap(Math.atan2(forward.x, forward.z) - t.turn) * Math.min(1, delta * 4);
      this.hop = (this.hop ?? 0) + delta * 3.4 * Math.min(1.6, this.pace);
      const was = t.hop;
      t.hop = 0.05 * Math.abs(Math.sin(this.hop * Math.PI));
      if (was > 0.012 && t.hop <= 0.012) game.sound.from('kokos', [t.x, 0.1, t.z], { level: 0.3, rate: 0.8, reach: 2 });
    } else {
      t.hop = Math.max(0, t.hop - delta * 0.6);
      if (t.goal) { const s = Math.min(1, delta * 7); t.x += (t.goal.x - t.x) * s; t.z += (t.goal.z - t.z) * s; t.turn += wrap(t.goal.turn - t.turn) * s; }
    }
    this.measure = (this.measure ?? 0) - delta;
    if (this.measure <= 0) { this.measure = 0.3; this.fit = this.things.odd(t); }
  }

  // Det du peker på lyser litt. Avtrekkeren eller et klikk gjør noe med det.
  point(delta) {
    const { game, things, plan } = this;
    const { clicked } = this;
    this.clicked = false;
    for (const t of things.list) t.glow = Math.max(0, t.glow - delta * 4);
    const hide = plan.you === 'hide';
    if (game.trip || signing() || !(hide ? ['gjem', 'leter'] : ['leter']).includes(this.state)) return;
    const hands = game.inVR ? Object.entries(game.hands()) : [['mus', { position: game.head, direction: game.forward }]];
    const pressed = {};
    for (const s of game.renderer.xr.getSession?.()?.inputSources ?? []) { const side = { left: 'L', right: 'R' }[s.handedness]; if (side) pressed[side] = Boolean(s.gamepad?.buttons[0]?.pressed); }
    for (const [side, { position, direction }] of hands) {
      const t = things.aimed(position, direction, hide ? REACH : KNOCKS, this.thing);
      const now = side === 'mus' ? clicked : pressed[side] && !this.held[side];
      this.held[side] = pressed[side];
      // I brillene kan du også slå på tingen med hånda.
      const last = (this.was ??= {})[side];
      const speed = last && game.inVR ? position.distanceTo(last) / Math.max(delta, 0.001) : 0;
      this.was[side] = position.clone();
      const slapped = !hide && speed > 1.3 && speed < 12 ? things.list.find((o) => position.y < o.y + o.high + 0.12 && Math.hypot(position.x - o.x, position.z - o.z) < 0.12 + 0.5 * Math.min(o.wide, o.deep)) : null;
      const at = slapped ?? t;
      if (!at) {
        if (now && !hide && things.aimed(position, direction, 6, this.thing)) game.say('Get closer!', 1);
        continue;
      }
      at.glow = Math.max(at.glow, 0.45);
      if (!now && !slapped) continue;
      if (hide) { if (at.kind !== this.thing?.kind) this.become(at.kind); } else this.knock(at, side);
      break;
    }
  }

  // Du dunker i noe. Er det en ape, hopper den fram. Er det bare en ting, mister du litt tid.
  knock(t, side) {
    const { game, apes } = this;
    if (this.time < (this.rested ?? 0)) return;
    this.rested = this.time + 0.45;
    game.shudder?.(0.7, 80, side === 'mus' ? undefined : side);
    if (t.fake) { this.found(t.fake, null); return; }
    game.sound.from('stot', [t.x, 0.5, t.z], { level: 0.8, rate: 1.25, reach: 4 });
    t.glow = 1.2;
    apes.checked.add(t);
    this.wait -= D.wrong;
    game.say(`Just a ${KINDS[t.kind].name}. -${D.wrong} s`, 1.4);
  }

  // En ape ble funnet. by er den som fant den, og ingen når det var deg.
  found(b, by) {
    const { game, apes } = this;
    const { thing } = b;
    if (!thing) return;
    apes.pop(b, by ?? game.head);
    game.sound.from('gjennom', [b.x, 0.8, b.z], { level: 0.9, rate: 1.5, reach: 5 });
    if (this.plan.you === 'hide') { game.say(`${by.name} found ${b.name}!`, 2); return; }
    this.quiet = 0;
    const n = apes.hiders.length;
    if (by) { game.say(`${by.name} found ${b.name}.\n${n} left`, 2); return; }
    this.score += D.find;
    game.sound.once('ping');
    game.say(`${b.name}! +${D.find}\n${n} left`, 2);
  }

  // Noen fant deg. Du mister et hjerte og får et forsprang, og kan gjøre deg til noe annet.
  caught(b) {
    const { game, apes } = this;
    if (this.state !== 'leter' || this.safe > 0) return;
    this.hearts--;
    const { head } = game;
    if (this.thing) this.puff(this.thing, 1);
    this.shed();
    this.safe = SAFE;
    game.sound.once('bit');
    game.shudder?.(1, 250);
    apes.laugh(head);
    b.pause = 0;
    b.stop('giggle', 2.6, { to: head.clone() });
    if (this.hearts > 0) game.say(`${b.name} found you!\nRun and hide again.`, 2.8);
    else this.finish(false, `${b.name} got you!`);
  }

  // Lag lyd og ert dem. Tør du det når de er nær, får du poeng.
  pressUse() {
    const { game, apes, thing } = this;
    if (this.state !== 'leter' || this.plan.you !== 'hide' || !thing) return;
    if (this.taunted > 0) { game.flat('klikk', 0.4); return; }
    this.taunted = TAUNT;
    const near = this.nearest;
    game.sound.from(Math.random() < 0.5 ? 'sjimp-klynk2' : 'sjimp-glad', [thing.x, 0.5, thing.z], { level: 1.2, rate: 1.55, reach: 6 });
    thing.squash = 0.16;
    for (const b of apes.seekers) if (Math.hypot(b.x - thing.x, b.z - thing.z) < 12) apes.hears(b, thing, 0.5);
    if (near < D.daring) { this.score += D.dare; game.sound.once('ping'); game.say(`Tease! +${D.dare}`, 1.2); } else game.say('Too far away.', 1.2);
  }

  puff(t, much) {
    const { game } = this;
    game.spark?.(V(t.x, t.y + t.high * 0.6, t.z), Math.round(24 * much));
    game.sound.from('kast', [t.x, 0.6, t.z], { level: 0.7 * much + 0.2, rate: 0.8, reach: 4 });
  }

  // En liten utgave av det du er, over venstre håndledd eller nede i hjørnet.
  badge(delta) {
    const { game, thing, things } = this;
    if (this.mini && this.mini.userData.kind !== thing?.kind) { this.mini.removeFromParent(); this.mini = null; }
    if (!thing) return;
    if (!this.mini) {
      this.mini = new THREE.Mesh(things.meshes[thing.kind].geometry, things.material);
      this.mini.userData.kind = thing.kind;
      this.group.add(this.mini);
    }
    const { mini } = this;
    const s = KINDS[thing.kind].size * 0.11 / Math.max(thing.high, thing.wide);
    mini.scale.setScalar(s);
    const hand = game.inVR ? game.hands().L : null;
    if (hand) mini.position.copy(hand.position).y += 0.09;
    else mini.position.set(0.36, -0.27, -0.7).applyMatrix4(game.camera.matrixWorld);
    mini.rotation.y = this.time * 0.9;
    mini.visible = !game.trip;
  }

  // Ingen monstre her.
  lose() { return false; }

  reset() {}

  leave() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    const score = Math.floor(this.score);
    if (this.state !== 'slutt' && score > 0) { beat('ting', { score }); enter('ting', { score }); }
    this.apes.dispose();
    this.things.dispose();
    giveBack(this.quest);
  }
}
