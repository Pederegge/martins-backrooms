// Når historien er ferdig, lar vennene dine deg velge et dyr på toppen av jungelen (Peder 29.12.2026). Dyrene sitter på en stokk i paviljongen og hilser når du kommer.
// Rør ved ett av dem, så blir det glad. Hold hånda der litt til, så er det ditt. På skjermen klikker du to ganger.
// De andre bor her videre, så du kan komme tilbake og bytte. Dyret ditt vokser og husker hvor mye det har spist, også om du bytter.
import * as THREE from 'three';
import { PETS, choosePet, formOf, freedTiny, nameOfPet, petKind, petPicked, sizeOf } from './dyret.js';
import { Hearts, aims, loadKind, plainPet } from './dyrevenn.js';
import { Pile } from './ruinlys.js';
import { between, gap, pick, roll } from './smaatt.js';
import { bubbleAt } from './venneprat.js';
import { PAVILION } from './toppbygg.js';

const { high: FLOOR } = PAVILION;
const [CX, CZ, ROUND, FROM, TO] = [55.7, 24.4, 2.95, 0.02, 1.46]; // stokken: midten av buen, hvor stor den er, og fra hvilken til hvilken vinkel
const DOG = [1.72, 2.75];     // Max er for stor til stokken. Han sitter på gulvet ved enden av den: vinkelen og hvor langt fra midten
const TALL = 0.27;           // så høyt sitter de
const [WAITS, NEXT] = [7, 0.35]; // sekunder på toppen før de kommer, og mellom hver av dem
const HOLD = 1.1;            // så lenge må hånda ligge på det før det er ditt
const [TOUCH, NEAR] = [0.24, 15];
const V = (...a) => new THREE.Vector3(...a);
const { sin, cos, min, max } = Math;
const at = (a, r = ROUND) => ({ x: CX + r * sin(a), z: CZ + r * cos(a) });

// En krum stokk med mose på toppen og to steiner under.
function log() {
  const [wood, moss] = [new Pile(), new Pile()];
  const curve = new THREE.CatmullRomCurve3([-0.14, 0, 0.25, 0.5, 0.75, 1, 1.12].map((k) => { const p = at(FROM + (TO - FROM) * k, ROUND + 0.05 * sin(k * 9)); return V(p.x, FLOOR + 0.13 + 0.012 * sin(k * 14), p.z); }));
  const g = new THREE.TubeGeometry(curve, 46, 0.135, 14);
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const first = wood.tint.length;
  for (let i = 0; i < pos.count; i++) { const k = 0.012 * sin(i * 2.4) + 0.008 * sin(i * 0.37); pos.setXYZ(i, pos.getX(i) + nor.getX(i) * k, pos.getY(i) + nor.getY(i) * k * (nor.getY(i) > 0.7 ? 0.2 : 1), pos.getZ(i) + nor.getZ(i) * k); }
  const { uv } = g.attributes;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 0.85, uv.getX(i) * 3.4); // årene følger stokken
  wood.add(g, new THREE.Matrix4(), [1, 1, 1]);
  for (let i = 0; i < pos.count; i++) { // mørk under, og grønn av mose ovenpå
    const up = nor.getY(i);
    const m = THREE.MathUtils.smoothstep(up + 0.25 * sin(i * 0.9), 0.35, 0.95);
    const k = 0.5 + 0.5 * THREE.MathUtils.smoothstep(up, -0.9, 0.3);
    [[0.95, 0.5], [0.62, 0.95], [0.36, 0.26]].forEach(([w, n], c) => { wood.tint[first + i * 3 + c] = (w + (n - w) * m) * k; });
  }
  for (const [u, face] of [[0, -1], [1, 1]]) { // årringer i endene
    const p = curve.getPointAt(u);
    const t = curve.getTangentAt(u).multiplyScalar(face);
    for (const [r, c, out] of [[0.138, [0.6, 0.38, 0.22], 0.004], [0.112, [1.7, 1.25, 0.74], 0.008], [0.075, [1.25, 0.85, 0.46], 0.011], [0.04, [1.6, 1.15, 0.66], 0.014]]) wood.rod(p.toArray(), p.clone().addScaledVector(t, out).toArray(), r, c, 16);
  }
  for (let i = 0; i < 5; i++) { // små sopper i siden
    const p = at(FROM + (TO - FROM) * (0.08 + 0.21 * i), ROUND - 0.13);
    const y = FLOOR + 0.12 + 0.05 * roll(i * 7);
    moss.add(new THREE.SphereGeometry(0.03 + 0.014 * roll(i), 12, 6, 0, 6.3, 0, 1.6).scale(1, 0.55, 1), new THREE.Matrix4().makeTranslation(p.x, y, p.z), [2.6, 0.7, 0.35], 0.3);
  }
  for (const s of moss.tint.keys()) wood.tint.push(moss.tint[s]);
  const k = wood.position.length / 3;
  wood.position.push(...moss.position);
  wood.normal.push(...moss.normal);
  wood.uv.push(...moss.uv);
  wood.index.push(...moss.index.map((i) => i + k));
  return wood.geometry();
}

export class PetChoice {
  constructor(life) {
    const { game, top } = life;
    Object.assign(this, { life, game, top, group: new THREE.Group(), pets: [], time: 0, wait: petPicked() ? 1 : WAITS, state: 'venter', hold: 0 });
    this.log = new THREE.Mesh(log(), top.look.mats.wood);
    this.log.visible = false;
    this.group.add(this.log);
    top.group.add(this.group);
    this.hearts = new Hearts(this.group);
    this.click = (e) => { if (e.button === 0 && document.pointerLockElement) this.clicked = true; };
    addEventListener('mousedown', this.click);
  }

  get close() { const { head } = this.game; return this.top.open && gap(head, { x: CX, z: CZ }) < NEAR && head.y > FLOOR - 2; }

  load() {
    this.state = 'henter';
    Promise.all(PETS.map((p) => loadKind(p.pet, undefined, formOf(p.pet)))).then((files) => {
      if (this.gone) return;
      const { game } = this;
      const row = PETS.filter((p) => p.pet !== 'max');
      this.pets = [...row, ...PETS.filter((p) => p.pet === 'max')].map((good, i) => {
        const { pet: kind } = good;
        const dog = kind === 'max';
        const a = dog ? DOG[0] : TO + (FROM - TO) * (i / (row.length - 1));
        const { x, z } = at(a, dog ? DOG[1] : ROUND);
        const p = plainPet(files[PETS.indexOf(good)], kind, game.figureLight, this.group, { x, z, heading: a + Math.PI, ground: dog ? FLOOR : FLOOR + TALL, size: 0.02, form: formOf(kind) });
        return Object.assign(p, { place: { x, z, a }, comes: i * NEXT, grown: 0, mood: 0.5, trick: between(3, 9), petted: 0 });
      });
      game.cold = true;
      this.state = 'her';
      this.time = 0;
      this.log.visible = true;
      this.fresh = !petPicked();
    }).catch((error) => { console.error(error); this.state = 'borte'; });
  }

  // En av vennene som ikke er opptatt. Er dere flere, sier bare den ene spilleren sine venner det.
  friend() {
    const { mates, day } = this.life;
    return day?.host === false ? null : mates.find((m) => m.who.name === 'Kiki' && !m.busy) ?? mates.find((m) => !m.busy) ?? null;
  }

  speak(text, what) { const m = this.friend(); if (m) this.life.day?.say(m, text, what); }

  update(delta) {
    const here = this.close && !this.game.trip;
    this.group.visible = here;
    this.hearts.update(delta);
    if (!here) { this.clicked = false; return; }
    if (this.state === 'venter') { if ((this.wait -= delta) < 0) this.load(); return; }
    if (this.state !== 'her') return;
    const was = this.time;
    this.time += delta;
    const at = (t) => was < t && this.time >= t;
    if (this.fresh) {
      if (at(0.6)) this.speak('Look who came!', 'jubel');
      if (at(2.4) && freedTiny()) this.pets.find((p) => p.kind === 'klone')?.wave(); // den du slapp ut, kjenner deg igjen
      if (at(1.4)) { const m = this.friend(); if (m) this.life.day?.respond(m, 'point', { long: 2.6, args: { x: this.pets[2].x, y: FLOOR + 0.6, z: this.pets[2].z } }); }
      if (at(4)) this.speak('Pick a friend!', 'kom');
      if (at(6.5)) this.game.say(this.game.inVR ? 'Hold your hand on\nthe one you like.' : 'Click the one\nyou like.', 5);
    }
    this.touch(delta);
    for (const p of this.pets) this.live(p, delta);
  }

  // Hvilket dyr rører du ved?
  touch(delta) {
    const { game } = this;
    const mine = petKind();
    const free = this.pets.filter((p) => p.kind !== mine && p.grown > 0.9);
    let on = null;
    if (game.inVR) {
      for (const [side, h] of Object.entries(game.hands())) for (const p of free) {
        const far = min(h.position.distanceTo(p.crown), h.position.distanceTo(p.spot(0, 0.2, 0)));
        if (far < TOUCH && (!on || far < on.far)) on = { p, far, side };
      }
    } else {
      const p = free.filter((o) => gap(o, game.head) < 3.4 && aims(game, o.spot(0, 0.24, 0.05), 0.27)).sort((a, b) => gap(a, game.head) - gap(b, game.head))[0];
      if (p) on = { p, side: null, looks: true };
      this.seen = p ?? null;
    }
    const click = this.clicked;
    this.clicked = false;
    if (on?.looks && click) {
      if (this.first === on.p && this.time - this.firstAt < 6) { this.choose(on.p); return; }
      Object.assign(this, { first: on.p, firstAt: this.time });
      this.pat(on.p);
      return;
    }
    if (on?.looks) return;
    if (!on) { this.on = null; this.hold = 0; return; }
    if (this.on !== on.p) { this.on = on.p; this.hold = 0; this.pat(on.p); }
    on.p.petted = 0.5;
    this.hold += delta;
    if ((this.buzz = (this.buzz ?? 0) - delta) < 0) { this.buzz = 0.13; game.shudder?.(0.1 + 0.3 * min(1, this.hold / HOLD), 60, on.side); }
    if (this.hold > HOLD) this.choose(on.p);
  }

  // Det første du merker, er at det liker deg, og hva det heter.
  pat(p) {
    p.petted = 1.4;
    this.hearts.burst(p.crown);
    bubbleAt(p.root, nameOfPet(p.kind), 2.4, [0, 0, 0]);
    this.game.sound?.from('ping', [p.x, p.ground + 0.3, p.z], { level: 0.3, rate: 1.4, reach: 3 });
  }

  choose(p) {
    const { game, life } = this;
    const before = petPicked();
    choosePet(p.kind);
    Object.assign(this, { on: null, hold: 0, first: null, fresh: false });
    // Det hopper ned og blir med, se PetsAlong i dyrevenn.js.
    if (life.chapter.pets) life.chapter.pets.from = { x: p.x, z: p.z, ground: p.ground, heading: p.heading };
    p.grown = 0;
    this.hearts.burst(p.crown);
    game.sound?.once('jubel');
    game.shudder?.(0.8, 260);
    game.say(`${nameOfPet(p.kind)} is your friend!`, 4);
    for (const o of this.pets) if (o !== p) { o.mood = 1; o.trick = between(0.1, 0.9); }
    if (before) return;
    for (const m of life.mates) if (!m.busy) life.day?.respond(m, 'clap', { long: 2.6, args: { times: 5 } });
    this.speak('It likes you!', 'jubel');
  }

  live(p, delta) {
    const { game } = this;
    const { head } = game;
    const mine = p.kind === petKind();
    p.root.visible = !mine;
    if (mine) { p.shadow.mesh.visible = false; p.grown = 0; return; }
    if (this.time < p.comes) { p.root.visible = p.shadow.mesh.visible = false; return; }
    if (!p.grown) { game.world.puffs?.ring(p.x, p.ground + 0.1, p.z, 0.2, { many: 5, size: 0.3, seconds: 0.7, up: 0.5 }); game.sound?.from('nottdunk', [p.x, p.ground, p.z], { level: 0.25, rate: 1.5, reach: 4 }); p.jump(); }
    p.grown = min(1, p.grown + delta * 2.6);
    p.size = min(sizeOf(p.kind), 1.25) * // de store må få plass på stokken
       (p.grown < 1 ? 0.1 + 0.9 * (p.grown + 0.25 * sin(Math.PI * p.grown)) : 1);
    p.petted = max(0, p.petted - delta);
    const far = gap(p, head);
    const liked = p.petted > 0 || this.seen === p;
    p.mood += ((liked ? 1 : far < 4 ? 0.7 : 0.4) - p.mood) * min(1, delta * 3);
    if ((p.trick -= delta) < 0) { p.trick = between(4, 11); if (far < 7) pick([() => p.jump(), () => p.jump(), () => p.shiver()])(); }
    // De snur seg mot deg så langt stokken tillater.
    const off = THREE.MathUtils.clamp(Math.atan2(sin(Math.atan2(head.x - p.x, head.z - p.z) - p.place.a - Math.PI), cos(Math.atan2(head.x - p.x, head.z - p.z) - p.place.a - Math.PI)), -0.7, 0.7);
    p.heading += (p.place.a + Math.PI + (far < 8 ? off : 0) - p.heading) * min(1, delta * 2.5);
    p.update(delta, head, { pose: p.hop < 0.8 ? 'stand' : 'sit', look: far < 9 ? head : null, happy: p.mood, hands: far < 3 ? p.copy?.(game) : null, closed: p.petted > 0 && sin(p.time * 0.9) > -0.2, tilt: liked ? 0.26 * sin(p.time * 1.6) : 0.2 * max(0, sin(p.time * 0.5 + p.place.a * 5) - 0.6) });
  }

  leave() {
    this.gone = true;
    removeEventListener('mousedown', this.click);
    for (const p of this.pets) p.dispose();
    this.pets = [];
    this.hearts.dispose();
    this.log.geometry.dispose();
    this.group.removeFromParent();
  }
}
