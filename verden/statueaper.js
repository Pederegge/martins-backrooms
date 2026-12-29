// Apene i Be a statue. De som er statuer, klarer ikke å stå helt stille: de blunker, klør seg, snur hodet og skjelver når noen er nær.
// Vaktene går rundt, stiller seg foran statuene og prøver å få dem til å røre seg. De tar deg bare når de har sett at du flyttet på deg.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import { CELL } from './bane.js';
import { Paths } from './finsti.js';
import { newSeed, same } from './froe.js';
import { centre } from './ganger.js';
import { hatOff, putHat } from './hatter.js';
import { STATUES } from './lett.js';
import * as look from './flater.js';
import { Bot, PLAYERS, Squad } from './medspillere.js';
import { COMPASS, between, clamp, gap, pick, shuffled, wrap } from './smaatt.js';

const KNOCK = 0.55;      // sekunder fra de løfter hånda til de dunker
const LAUGH = 2.4;       // sekunder de ler når de har tatt noen
const FRONT = 0.78;      // så nær står vakten når den ser noen i ansiktet
const LATELY = 0.9;      // rørte du deg for så få sekunder siden, tar den deg
const FACES = 0.98;      // så nær ansiktet ditt kommer den, og litt til for de store
const SIGHT = 11;        // så langt ser vakten at noen går
const TELLS = [5, 9];    // sekunder mellom hver gang en ape ikke klarer å stå stille
const PALE = 0.8;        // hvor grå de er når de går i måneskinnet
const V = (...a) => new THREE.Vector3(...a);
const smooth = THREE.MathUtils.smoothstep;

class Ape extends Bot {
  // Løfter hånda og dunker. act.to er stedet, og act.then det som skjer når den treffer.
  knock(delta, act) {
    this.turn(delta, act.to.x, act.to.z, 9);
    const t = act.time / KNOCK;
    const up = t < 0.7 ? smooth(t, 0, 0.7) : 1 - smooth(t, 0.7, 1);
    if (t >= 1 && !act.done) { act.done = true; act.then(); }
    return { look: act.to, hands: { R: this.at(-0.1, 0.5 + 0.5 * up, 0.24 + 0.24 * (1 - up)) } };
  }

  // Hendene foran øynene mens det er mørkt.
  count(delta, act) {
    return { look: null, nod: V(0.12 + 0.04 * Math.sin(act.time * 5), 0, 0), hands: { L: this.at(0.085, 0.72, 0.27), R: this.at(-0.085, 0.72, 0.27) } };
  }

  // Ler så den rister.
  giggle(delta, act, eye) {
    if (!act.said) { act.said = true; this.cry('sjimp-glad', 1.1); }
    if (act.to) this.turn(delta, act.to.x, act.to.z, 6);
    const shake = 0.03 * Math.sin(act.time * 17);
    return { look: act.to ?? eye, nod: V(0.12 + shake, 0, 0), hands: { L: this.at(0.16, 0.36 + shake, 0.2), R: this.at(-0.16, 0.36 - shake, 0.2) } };
  }

  // Ser noen rett i ansiktet og prøver å få dem til å røre seg. way er måten: stirre, vinke, skremme eller snuse.
  inspect(delta, act) {
    this.turn(delta, act.to.x, act.to.z, 5);
    const t = act.time;
    const on = smooth(t, 0.3, 0.7) * (1 - smooth(t, act.length - 0.4, act.length));
    if (act.way === 'wave') return { look: act.to, roll: 0.12 * Math.sin(t * 2), hands: { R: this.at(-0.05 + 0.2 * Math.sin(t * 8) * on, 0.5 + 0.28 * on, 0.4) } };
    if (act.way === 'boo') {
      const jump = smooth(t, 1.3, 1.42) * (1 - smooth(t, 2.1, 2.5));
      if (t > 1.3 && !act.said) { act.said = true; this.cry('sjimp-skrik', 1.1); }
      return { look: act.to, nod: V(-0.15 * jump, 0, 0), hands: { L: this.at(0.26, 0.4 + 0.5 * jump, 0.2 + 0.16 * jump), R: this.at(-0.26, 0.4 + 0.5 * jump, 0.2 + 0.16 * jump) } };
    }
    if (act.way === 'sniff') return { look: act.to, nod: V(0.05 + 0.07 * Math.sin(t * 9), 0.4 * Math.sin(t * 1.5), 0), hands: {} };
    return { look: act.to, roll: 0.34 * Math.sin(t * 1.4) * on, hands: { R: this.at(-0.06, 0.55, 0.22) } }; // hånda på haka
  }

  // Står den som en statue?
  get posing() { return Boolean(this.thing); }

  face() { return this.act?.name === 'giggle' ? 'laugh' : this.act?.name === 'inspect' ? 'busy' : super.face(); }
}

// Lykta vakten bærer: messing rundt et varmt lys, og en lyspøl på gulvet når det er mørkt.
class Lantern {
  constructor(group) {
    this.root = new THREE.Group();
    const brass = look.prop('#b98a3a', { shine: 0.9, light: [0.7, 0.55, 0.3] });
    const at = (r, y) => new THREE.Vector2(r, y);
    this.frame = new THREE.Mesh(new THREE.LatheGeometry([at(0, 0), at(0.052, 0), at(0.056, 0.012), at(0.04, 0.022), at(0.038, 0.024)], 14), brass);
    const top = new THREE.Mesh(new THREE.LatheGeometry([at(0.05, 0.118), at(0.052, 0.126), at(0.03, 0.146), at(0.014, 0.156), at(0.012, 0.17), at(0, 0.172)], 14), brass);
    this.glass = new THREE.Mesh(new THREE.LatheGeometry([at(0.034, 0.024), at(0.044, 0.05), at(0.045, 0.09), at(0.036, 0.12)], 14), look.prop('#ff9d3c', { glow: 0.85, shine: 0.3 }));
    const bars = mergeGeometries([0, 1, 2, 3].map((i) => new THREE.CylinderGeometry(0.0035, 0.0035, 0.104, 6).translate(0.05 * Math.cos(i * Math.PI / 2 + 0.6), 0.07, 0.05 * Math.sin(i * Math.PI / 2 + 0.6))));
    const ring = new THREE.TorusGeometry(0.03, 0.004, 6, 18).translate(0, 0.198, 0);
    this.root.add(new THREE.Mesh(mergeGeometries([this.frame.geometry, top.geometry, bars, ring]), brass), this.glass);
    this.pool = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uLevels: look.shared.uLevels },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec4 uLevels; varying vec2 vUv; void main() { float r = length(vUv * 2.0 - 1.0); gl_FragColor = vec4(vec3(1.0, 0.58, 0.22) * 0.34 * pow(max(1.0 - r, 0.0), 2.0) * (1.0 - uLevels.x), 1.0); }',
    }));
    this.pool.renderOrder = 2;
    group.add(this.root, this.pool);
  }

  show(bot) {
    const palm = bot?.chimp.figure.bones.HåndL;
    this.root.visible = Boolean(palm) && bot.chimp.root.visible;
    this.pool.visible = this.root.visible && look.shared.uLevels.value.x < 0.9;
    if (!palm) return;
    palm.getWorldPosition(this.root.position);
    this.root.position.y -= 0.2;
    this.root.rotation.z = 0.12 * Math.sin(bot.time * 3.1);
    this.pool.position.set(this.root.position.x, 0.02, this.root.position.z);
  }

  dispose() { for (const m of [this.root, this.pool]) m.removeFromParent(); this.root.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); this.pool.geometry.dispose(); this.pool.material.dispose(); }
}

export class Keepers extends Squad {
  constructor(chapter) {
    const { game, bane, group } = chapter;
    super(game, group, { count: STATUES.apes, door: centre(bane.den), Kind: Ape });
    Object.assign(this, { chapter, statues: chapter.statues, checked: new Set(), lamps: [new Lantern(group), new Lantern(group)] });
    this.sizes = Object.fromEntries(PLAYERS.map((p) => [p.ape, p.size]));
    this.rooms = bane.inside.map((c) => centre(c));
    this.paths = new Paths(bane);
    this.place.room = FACES;
    this.post = { x: bane.middle.x, z: bane.middle.z - 8.2 };
  }

  // Veien rundt både vegger og statuer, regnet ut et par ganger i sekundet.
  route(bot, goal) {
    const way = (bot.way ??= {});
    if (way.until > this.clock && gap(way.goal, goal) < 0.5 && gap(way.to, bot) > 0.15) return way.to;
    Object.assign(way, { until: this.clock + between(0.25, 0.45), goal: { x: goal.x, z: goal.z }, to: this.paths.next(bot, goal) ?? goal });
    return way.to;
  }

  get seekers() { return this.bots.filter((b) => b.role === 'seek'); }
  get hiders() { return this.bots.filter((b) => b.role === 'hide'); }
  get walkers() { return this.bots.filter((b) => !b.thing && b.chimp.root.visible).map((b) => ({ x: b.x, z: b.z, big: 0.42 * b.size })); }

  // Alle som er med, må være her før første runde.
  gather() {
    while (this.waiting?.length) this.admit();
    return this.bots.length;
  }

  blank(b) { b.leave(); b.forget(); Object.assign(b, { thing: null, plan: null, chase: null, found: false, secret: false, mimics: null, target: null, tour: null, pause: 0, tell: null }); this.dress(b, false); b.chimp.root.visible = true; }

  // En annen leder. Apene står klare til det den sier.
  idle() {
    this.clear();
    this.checked = new Set();
    for (const b of this.bots) { this.blank(b); b.role = null; }
  }

  // Den som ledet, er borte. Nå tenker de her, og går videre der de er.
  awake() {
    for (const b of this.bots) {
      b.leave();
      b.forget();
      Object.assign(b, { role: b.role ?? 'seek', target: null, tour: null, chase: null, pause: 0, wait: between(0.2, 1), hush: between(...TELLS), mimics: null });
    }
  }

  // Statuene har flyttet på seg. Veiene rundt dem regnes ut på nytt.
  clear() { this.statues.obstruct(); this.paths.chart(); }

  // Den settes ned et nytt sted, og hendene blir med.
  land(b, { x, z, turn = b.chimp.heading }) {
    Object.assign(b.chimp, { x, z, heading: turn });
    for (const arm of b.chimp.own) arm.foot = null;
    b.way = null;
  }

  // Vakten har flosshatt og er i sine vanlige farger. De som skal være statuer, er grå også når de går.
  dress(b, guard) {
    b.chimp.figure.uniforms.uPale.value = guard || b.role === 'seek' ? 0 : PALE;
    if (guard === Boolean(b.hat)) return;
    if (guard) b.hat = putHat(b.chimp.figure, b.chimp.root, 'top'); else { hatOff(b.hat); b.hat = null; }
  }

  // En ny runde. guards er hvor mange av dem som er vakter.
  begin(guards) {
    this.paths.chart();
    this.checked = new Set();
    const order = shuffled(this.bots);
    order.sort((a, b) => (a.sought ?? 0) - (b.sought ?? 0)); // de samme skal ikke være vakt hver gang
    order.forEach((b, i) => {
      b.role = i < guards ? 'seek' : 'hide';
      this.blank(b);
      Object.assign(b, { wait: between(0.1, 1.2), hush: between(...TELLS) });
      this.dress(b, b.role === 'seek');
      if (b.role === 'seek') {
        b.sought = (b.sought ?? 0) + 1;
        this.land(b, { x: this.post.x + (i - (guards - 1) / 2) * 1.1, z: this.post.z, turn: Math.PI });
        return;
      }
      if (this.chapter.role === 'seek') { this.settle(b); return; } // du ser dem ikke ennå
      this.land(b, this.spawn());
    });
  }

  // Et ledig sted å stå. near er stedet den er nå.
  nook(b, near = null) {
    const taken = this.hiders.filter((o) => o !== b && o.plan).map((o) => o.plan);
    const all = this.statues.vacant.filter((s) => taken.every((t) => gap(t, s) > 1) && gap(s, this.game.head) > 1.1);
    const close = near ? all.filter((s) => gap(s, near) < 7) : all;
    return pick(close.length ? close : all) ?? null;
  }

  // Den blir til stein. no er tallet posituren kommer fra, så den er lik hos vennene dine.
  become(b, { x, z, turn }, no = newSeed()) {
    const { statues } = this;
    if (b.thing) statues.remove(b.thing);
    b.no = no;
    const pose = same(no, () => statues.random([], b.who.ape));
    b.thing = statues.add(b.who.ape, { x, z, turn, pose, fake: b, size: b.size });
    b.leave();
    b.secret = true;
    b.chimp.root.visible = false;
    this.land(b, { x, z, turn });
    Object.assign(b, { tell: null, plan: { x, z, turn }, hush: between(...TELLS) });
  }

  // Rett til et nytt sted, når ingen kan se det.
  settle(b) { this.become(b, this.nook(b, b.thing) ?? b.thing ?? { x: b.x, z: b.z, turn: 0 }); }

  // Den er funnet, og blir med på å lete.
  pop(b, by) {
    const { thing } = b;
    if (!thing) return;
    this.statues.remove(thing);
    this.clear();
    this.chapter.puff(thing, 1);
    b.secret = false;
    b.chimp.root.visible = true;
    this.land(b, thing);
    Object.assign(b, { thing: null, plan: null, role: 'seek', found: true, target: null, tour: null, tell: null });
    this.dress(b, false);
    this.game.sound.from('sjimp-skrik2', [b.x, 0.9, b.z], { level: 0.9, rate: b.rate + 0.15, reach: 5 });
    b.stop(Math.random() < 0.5 ? 'giggle' : 'shrug', between(1.4, 2.2), by ? { to: V(by.x, 0.7, by.z) } : {});
  }

  // Lyset kommer. De som ikke rakk fram, blir stående der de er.
  freeze() {
    for (const b of this.hiders) if (!b.thing) this.become(b, { x: b.x, z: b.z, turn: b.chimp.heading });
    this.clear();
    const { chapter } = this;
    this.seekers.forEach((b, k) => {
      b.leave();
      Object.assign(b, { wait: between(0.6, 1.2), target: null, chase: null });
      // Runden den går. De som spiller, får besøk hver gang lyset er på, men de vet ikke når.
      const people = [...(chapter.plan.you === 'hide' && chapter.thing ? [chapter.thing] : []), ...chapter.net.hidden];
      const others = [];
      const left = shuffled(this.statues.list.filter((t) => !people.includes(t)));
      let at = b;
      while (others.length < 7 && left.length) { // den tar dem som står nær hverandre
        const t = left.reduce((p, q) => (gap(q, at) < gap(p, at) ? q : p), left[0]);
        left.splice(left.indexOf(t), 1);
        if (gap(t, at) > 0.9) { others.push(t); at = t; }
      }
      people.forEach((t, i) => { if ((i + k) % Math.max(1, this.seekers.length) === 0 || Math.random() < 0.35) others.splice(Math.floor(Math.random() * 2.4), 0, t); });
      b.tour = others;
    });
  }

  // Lyset går. De som er statuer, går et annet sted eller bytter positur, og vaktene holder seg for øynene.
  stir() {
    const blind = this.chapter.role === 'seek';
    for (const b of this.seekers) { b.leave(); Object.assign(b, { target: null, chase: null, pause: 0 }); }
    for (const b of this.hiders) {
      const goes = Math.random() < 0.7;
      if (blind) { if (goes) this.settle(b); else this.become(b, b.thing); this.pads(b); continue; }
      const { thing } = b;
      if (!thing) continue;
      this.statues.remove(thing);
      Object.assign(b, { thing: null, secret: false, plan: goes ? this.nook(b, thing) : { x: thing.x, z: thing.z, turn: thing.turn }, wait: between(0, 0.9) });
      this.land(b, thing);
      b.chimp.root.visible = true;
    }
  }

  // Skrittene du hører når du er vakt i mørket. De kommer fra der den er på vei.
  pads(b) {
    const { x, z } = b.plan;
    for (let i = 0; i < 4; i++) setTimeout(() => { if (!this.gone) this.game.sound.from('steg', [x + between(-0.4, 0.4), 0.1, z + between(-0.4, 0.4)], { level: 0.8, rate: 1.4 + 0.2 * Math.random(), reach: 5 }); }, 500 + between(0, 900) + i * 230);
  }

  update(delta) {
    super.update(delta);
    const { head } = this.game;
    const { net } = this.chapter;
    if (net.follows) {
      if (net.rows.size) this.follow([...net.rows.keys()]);
      for (const b of [...this.bots]) net.puppet(b, delta);
    } else for (const b of this.bots) {
      if (b.thing) { this.hold(b, delta); b.label(head); b.time += delta; continue; }
      const wish = b.role === 'seek' ? this.seek(b, delta) : this.hide(b, delta);
      if (b.thing) continue; // ble stein nå
      b.update(delta, head, wish ?? { x: b.x, z: b.z });
      this.show(b);
    }
    const guards = this.bots.filter((b) => b.hat);
    this.lamps.forEach((l, i) => l.show(guards[i]));
  }

  // Den tegnes bare når du kan se den.
  show(b) {
    const { head } = this.game;
    const far = gap(b, head);
    b.chimp.root.visible = far < 3 || !this.bane.wallsBetween(head.x, head.z, b.x, b.z) || COMPASS.some(([dx, dz]) => !this.bane.wallsBetween(head.x, head.z, b.x + 0.6 * dx, b.z + 0.6 * dz));
    b.inked(far < 5);
  }

  // --- De som er statuer ---

  // På vei i mørket.
  hide(b, delta) {
    if (b.pause > 0) return null;
    if (this.chapter.state === 'ferdig' || this.chapter.state === 'slutt') return { x: b.x, z: b.z, act: this.chapter.happy ? 'sit' : 'hop' };
    if ((b.wait -= delta) > 0) return { x: b.x, z: b.z, act: 'search' };
    b.plan ??= this.nook(b);
    const { plan } = b;
    if (!plan) return { x: b.x, z: b.z, act: 'cower' };
    if (gap(b, plan) < 0.3) { this.become(b, plan); return null; }
    return { x: plan.x, z: plan.z, close: 0.2, speed: b.who.speed };
  }

  // Hvor nær en vakt er.
  near(t) { return Math.min(99, ...this.seekers.map((s) => gap(s, t)), ...this.chapter.net.seekers.map((p) => gap(p, t)), ...(this.chapter.role === 'seek' ? [gap(this.game.head, t)] : [])); }

  // En ape som er stein. Den holder ikke helt ut.
  hold(b, delta) {
    const { thing: t } = b;
    const { chapter } = this;
    const sly = chapter.plan.sly ?? 0.5;
    if (!chapter.watched) { t.tilt = t.open = 0; b.tell = null; return; }
    const near = this.near(t);
    const fear = clamp(1.2 - near / 2.4, 0, 1) * (1.1 - b.who.nerve) * (1 - 0.6 * sly);
    b.shake = (b.shake ?? 0) + (fear - (b.shake ?? 0)) * Math.min(1, delta * 3);
    t.tilt = 0.022 * b.shake * Math.sin(b.time * 31);
    if (b.tell) { this.tell(b, t, delta); return; }
    if ((b.hush -= delta) > 0) return;
    b.hush = between(...TELLS) * (0.8 + 0.7 * sly) * (1.25 - 0.5 * b.who.restless);
    const kind = pick(['peek', 'peek', 'turn', 'scratch']);
    b.tell = { kind, time: 0, long: (kind === 'peek' ? 1.5 : 1.25) * (1.25 - 0.5 * sly), side: Math.random() < 0.5 ? 'L' : 'R' };
    if (Math.random() < 0.55) this.game.sound.from(pick(['sjimp-klynk', 'sjimp-klynk2']), [t.x, 0.7, t.z], { level: 0.9, rate: b.rate + 0.35, reach: 3 });
  }

  // Den blunker med ekte øyne, snur hodet etter deg, eller klør seg.
  tell(b, t, delta) {
    const { tell } = b;
    tell.time += delta;
    const k = clamp(tell.time / tell.long, 0, 1);
    const on = smooth(k, 0, 0.3) * (1 - smooth(k, 0.7, 1));
    if (tell.kind === 'peek') t.open = on;
    else {
      const pose = structuredClone(t.pose);
      if (tell.kind === 'turn') {
        const { head } = this.game;
        const want = clamp(wrap(Math.atan2(head.x - t.x, head.z - t.z) - t.turn), -0.7, 0.7) || 0.3;
        new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), want * on).multiply(new THREE.Quaternion().fromArray(pose.h, 3)).toArray(pose.h, 3);
        // Kroppen følger hodet i støpingen, så hendene må snu med.
      } else {
        const hand = pose[tell.side];
        const s = tell.side === 'L' ? 1 : -1;
        const goal = [pose.h[0] + s * 0.13, pose.h[1] + 0.05 + 0.02 * Math.sin(tell.time * 26), pose.h[2] + 0.04];
        for (let i = 0; i < 3; i++) hand[i] += (goal[i] - hand[i]) * on;
        const way = V().fromArray(hand, 3).lerp(V(-s * 0.4, 0.9, 0.1), on).normalize();
        way.toArray(hand, 3);
      }
      if (t.seen) this.statues.make(t, pose);
    }
    if (k < 1) return;
    b.tell = null;
    t.open = 0;
    this.statues.repose(t, t.pose);
  }

  // --- Vaktene ---

  // Rører denne seg? Det er en av dere.
  glides(t) { return t.fake === 'you' ? this.chapter.gliding : Boolean(t.fake?.gliding); }
  lately(t) { return this.glides(t) || (t.fake === 'you' ? this.chapter.moved : t.fake?.moved ?? 9) < LATELY; }
  isPerson(t) { return t.fake === 'you' || Boolean(t.fake?.friend); }

  // Så nær en statue stiller vakten seg. Dere får litt mer plass, for ansiktet kommer tett på i brillene.
  stands(b, t) { return this.isPerson(t) ? Math.max(FRONT, FACES + b.chimp.build.room + 0.14) : FRONT; }

  // De av dere som er statuer nå.
  get people() {
    const { chapter } = this;
    return [...(chapter.plan.you === 'hide' && chapter.safe <= 0 && chapter.thing ? [chapter.thing] : []), ...chapter.net.hidden];
  }

  seek(b, delta) {
    const { chapter } = this;
    if (b.pause > 0) { this.stares(b); return null; }
    if (chapter.state === 'gjem' || (chapter.state === 'leter' && !chapter.lit)) return { x: b.x, z: b.z, act: 'count' };
    if (chapter.state !== 'leter') return { x: b.x, z: b.z, act: chapter.happy ? 'hop' : 'sit' };
    if ((b.wait -= delta) > 0) return { x: b.x, z: b.z, act: 'search' };
    if (chapter.role === 'seek' && chapter.kind === 'seek') return this.follows(b);
    const { people } = this;
    // En statue som går! Den som ser det, kommer bort.
    if (!b.found) for (const t of people) {
      if (!b.notices(t, this.glides(t) && b.sees(t, SIGHT), delta, 1 / chapter.plan.sharp)) continue;
      if (!b.chase) { b.cry('sjimp-rop', 1.2); }
      b.chase = { of: t, until: this.clock + 5 };
    }
    if (b.chase) {
      const { of: t, until } = b.chase;
      if (!people.includes(t) || this.clock > until) { b.chase = null; b.stop('shrug', 0.8); return null; }
      if (gap(b, t) < this.stands(b, t) + 0.12 && !this.bane.wallsBetween(b.x, b.z, t.x, t.z)) {
        b.chase = null;
        if (this.lately(t)) this.strike(b, t); else this.study(b, t, between(3, 4));
        return null;
      }
      return { x: t.x, z: t.z, close: this.stands(b, t), speed: chapter.plan.run * (b.who.speed / 2.35), look: V(t.x, 0.7, t.z) };
    }
    // Ellers går den runden sin.
    const { list } = this.statues;
    if (b.target && !list.includes(b.target)) b.target = null;
    if (!b.target) {
      if (!b.tour?.length) b.tour = shuffled(list.filter((t) => gap(t, b) < 12)).slice(0, 6);
      b.target = b.tour.shift() ?? null;
      b.tries = 11;
      if (!b.target) return { x: b.x, z: b.z, act: 'search' };
    }
    const { target: t } = b;
    if ((b.tries -= delta) < 0) { b.target = null; return null; }
    // Kommer den ikke nærmere, ser den på statuen derfra den er, eller går til den neste.
    const far = gap(b, t);
    if (b.best?.of !== t || far < b.best.far - 0.08) b.best = { of: t, far, time: 0 };
    else if ((b.best.time += delta) > 1.6) { b.best = b.target = null; if (far < 1.9 && !this.bane.wallsBetween(b.x, b.z, t.x, t.z)) this.study(b, t, 2); return null; }
    const near = this.stands(b, t);
    const front = { x: t.x + Math.sin(t.turn) * near, z: t.z + Math.cos(t.turn) * near };
    const goal = this.statues.room(front.x, front.z, 0.2) ? front : t;
    if (gap(b, t) < near + 0.2 && (!this.isPerson(t) || goal === t || gap(b, front) < 0.45 || b.best?.time > 0.4) && !this.bane.wallsBetween(b.x, b.z, t.x, t.z)) { b.target = null; this.study(b, t, this.isPerson(t) ? between(2.6, 3.8) : between(1.3, 2.2)); return null; }
    return { x: goal.x, z: goal.z, close: goal === t ? near : 0.15, speed: 1.9 + 0.4 * b.who.restless, look: V(t.x, 0.7, t.z) };
  }

  // Når du er vakt, går de du har funnet, sammen med deg og ser på statuene.
  follows(b) {
    const { head } = this.game;
    if (gap(b, head) > 3.2) return { x: head.x, z: head.z, close: 2.2, speed: 1.8 };
    return { x: b.x, z: b.z, act: 'search' };
  }

  // Stiller seg foran en statue og ser på den.
  study(b, t, seconds) {
    const way = pick(this.isPerson(t) || Math.random() < 0.5 ? ['stare', 'wave', 'boo', 'sniff'] : ['stare', 'sniff']);
    b.facing = t;
    b.stop('inspect', seconds, { to: V(t.x, 0.75 * t.size, t.z), way });
  }

  // Mens den ser på noen: rører du deg nå, er du tatt.
  stares(b) {
    const { act, facing: t } = b;
    if (act?.name !== 'inspect' || !t) return;
    if (!this.statues.list.includes(t)) { b.facing = null; return; }
    if (this.isPerson(t)) { if (act.time > 0.35 && this.people.includes(t) && this.glides(t)) this.strike(b, t); return; }
    if (act.time < act.length - 0.15 || act.judged) return;
    act.judged = true;
    // Den gjetter iblant, både riktig og feil.
    if (t.fake ? Math.random() < 0.3 : Math.random() < 0.12 && !this.checked.has(t)) this.strike(b, t);
  }

  strike(b, t) {
    b.facing = null;
    b.stop('knock', KNOCK + 0.1, { to: V(t.x, 0.7 * t.size, t.z), then: () => this.hit(b, t) });
  }

  // Hånda traff.
  hit(b, t) {
    const { chapter } = this;
    if (!this.statues.list.includes(t) || !chapter.watched) { b.stop('shrug', 0.9); return; }
    if (gap(b, t) > this.stands(b, t) + 0.6) { b.stop('oops', 1, { to: V(t.x, 0.6, t.z) }); return; } // den rakk å stikke av
    if (t.fake === 'you') { chapter.caught(b); return; }
    if (t.fake?.friend) { if (!t.fake.safe) { chapter.net.catches(t.fake); t.fake.safe = true; this.laugh(t); b.pause = 0; b.stop('giggle', 2.6, { to: V(t.x, 0.7, t.z) }); } return; }
    if (t.fake) { chapter.found(t.fake, b); b.stop('giggle', 1.4, { to: V(t.x, 0.6, t.z) }); return; }
    this.checked.add(t);
    this.game.sound.from('stot', [t.x, 0.7, t.z], { level: 0.5, rate: 1.7, reach: 4 });
    b.stop('oops', between(1, 1.5), { to: V(t.x, 0.6, t.z) });
  }

  // Alle vaktene ler en stund, og du får tid til å finne en ny positur.
  laugh(at) {
    for (const b of this.seekers) {
      b.chase = b.target = b.facing = null;
      b.forget();
      if (gap(b, at) < 12) b.stop('giggle', LAUGH + between(0, 0.5), { to: V(at.x, 0.7, at.z) });
    }
  }

  // En av dem som er funnet, peker mot en som ikke er det.
  hint() {
    const { head } = this.game;
    const t = this.hiders.map((o) => o.thing).filter(Boolean).sort((p, q) => gap(p, head) - gap(q, head))[0];
    const b = this.seekers.find((o) => gap(o, head) < 9 && o.pause <= 0);
    if (t && b) b.stop('point', 1.6, { to: V(t.x, 0.5, t.z) });
    return t ?? null;
  }

  dispose() {
    for (const b of this.bots) if (b.hat) hatOff(b.hat);
    for (const l of this.lamps) l.dispose();
    super.dispose();
  }
}

export { CELL };
