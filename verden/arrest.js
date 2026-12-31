// Arrestasjonen i kopiverdenen, se kikirom.js. Alarmen går, taket rives av, kjempene ser ned på dere, og vakter med spyd stormer inn fra to kanter og stiller seg i ring rundt deg, Bo og Pip.
// Bo stiller seg foran deg, og Pip tar deg i hånda. Så smekker det lås rundt håndleddene dine, ringen strammes, og de driver dere inn i arenaen.
import { formOf } from '../monstre/livsform.js';
import * as THREE from 'three';
import { fetchReel } from './kino.js';
import { Figure, loadFigure } from '../monstre/figur.js';
import { mist, shade } from '../monstre/skygger.js';
import { loadGuards } from './vakter.js';
import { GuardGun } from './vaktpistol.js';

// Når det skjer, i sekunder etter at du prøvde å slippe henne ut.
const ALARM = 0.2;
const TORN = 2.6;       // taket rives av
const STORM = 1.5;      // vaktene kommer inn
const CUFFS = 9.2;
export const PUSH = 10.6;      // ringen strammes, og de driver dere av gårde
const GONE = 13.2;      // det blir mørkt, og du er i arenaen
const ROSE = 2.6;       // sekunder kjempene bruker på å reise seg
const SIZE = 6.5;
const FAR = 14;         // meter fra deg til kjempene
const HIGH = 0.5;       // midten av kroppen, over gulvet
const DEEP = 18;
const WIDE = 15;        // så langt ut rives taket av, i meter
const AROUND = [0.62, -0.7, 2.7]; // der de står, målt fra veien du ser

const [CLOSE, MARCH] = [2.7, 2.9];     // så nær deg kommer de, og farten, i meter i sekundet
const POINTS = [0.66, 0.05];             // hvor i støtet de står og holder spydet, i sekunder
const TIGHT = 1.9;                      // og så nær når ringen strammes

const [WARNS, GLOWS] = [6.6, 1.1]; // et varselskudd går over hodet ditt når de har stilt seg opp, og så lenge lades det. Da vet du hva pistolene er før arenaen (Peder 31.12.2026)
const REACH = 0.6;      // så langt inn i slaget er hånda lengst framme, i sekunder

const WRIST = 0.12;     // fra håndflaten til håndleddet

const ahead = new THREE.Vector3();
const smooth = THREE.MathUtils.smoothstep;
const GIANT = './figurer/romvesen-2.glb';
export const prepare = () => { loadGuards().catch(() => {}); return loadFigure(GIANT); }; // hentes når banen åpner, så det ikke hakker når de kommer

// De store som ser ned på dere: bare skygger med øyne, og dis bak. Brukes også når illusjonen er brutt, se illusjonsfilm.js.
export class Giants {
  constructor(parent, game, count) {
    Object.assign(this, { game, time: 0, all: [] });
    this.group = new THREE.Group();
    parent.add(this.group);
    this.uniforms = { uTime: { value: 0 }, uFloor: { value: 0 } };
    this.skins = { body: shade(this.uniforms, { near: 0.55 }), eyes: shade(this.uniforms, { glow: 1.6 }) };
    prepare().then((file) => { if (!this.gone) for (let i = 0; i < count; i++) this.cast(file); }).catch((error) => { console.error(error); }); // uten dem går resten som det skal
  }

  cast(file) {
    const figure = new Figure(file, this.game.figureLight, { own: true });
    for (const m of figure.meshes) { m.material.dispose(); m.material = m.name.startsWith('Øyne') ? this.skins.eyes : this.skins.body; }
    figure.root.visible = false;
    const back = mist();
    back.visible = false;
    this.group.add(figure.root, back);
    this.all.push({ figure, back });
  }

  show() { this.shown = true; }

  // how(i) svarer på hvor hver av dem er: x, z og y, size, lean er hvor mye den bøyer seg inn, to det den ser på, og reach hvor langt den strekker hånda, fra 0 til 1.
  update(delta, how) {
    this.time += delta;
    this.uniforms.uTime.value = this.time;
    const { head, bane } = this.game;
    this.all.forEach(({ figure, back }, i) => {
      const { root } = figure;
      const { x, z, y, size, lean, to, up = 1, reach = 0 } = how(i);
      const floor = this.uniforms.uFloor.value = bane.groundAt(to.x, to.z);
      root.visible = back.visible = true;
      root.scale.setScalar(size);
      root.position.set(x, y + 0.25 * Math.sin(this.time * 0.6 + i * 2), z);
      root.rotation.set(lean, Math.atan2(to.x - x, to.z - z), 0.05 * Math.sin(this.time * 0.4 + i), 'YXZ');
      if (reach > 0) { figure.play('Angrep', { once: true, fade: 0.6, speed: 0 }); figure.now.time = REACH * reach; } else figure.play('Stå', { speed: 0.35 });
      figure.move(delta);
      const a = Math.atan2(x - to.x, z - to.z);
      back.position.set(x + Math.sin(a) * 8, floor + 9, z + Math.cos(a) * 8);
      back.scale.set(34, 32, 1);
      back.lookAt(head.x, floor + 9, head.z);
      back.material.uniforms.uShow.value = up;
      back.material.uniforms.uTime.value = this.time;
    });
  }

  dispose() {
    this.gone = true;
    for (const { figure, back } of this.all) { figure.dispose(); back.geometry.dispose(); back.material.dispose(); }
    for (const m of Object.values(this.skins)) m.dispose();
    this.group.removeFromParent();
  }
}

export class Arrest {
  // doors er stedene vaktene kommer inn, og around er hvor i ringen de skal stå, målt i radianer. free(x, z) svarer på om det er plass der.
  constructor(quest, { doors, free = () => true }) {
    this.quest = quest;
    this.time = 0;
    this.group = new THREE.Group();
    quest.group.add(this.group);
    this.giants = new Giants(this.group, quest.game, AROUND.length);
    this.guards = [];
    Object.assign(this, { doors, free });
    fetchReel('arena-2'); // filmen når dere føres inn
    quest.game.sound.score?.heart('innmarsj'); // marsjen lastes mens alarmen går
    loadGuards().then(({ f }) => { if (!this.gone) this.enlist(f); }).catch((error) => { console.error(error); });
    const steel = new THREE.MeshBasicMaterial({ color: '#8dffd2' });
    this.cuffs = { L: null, R: null };
    for (const side of ['L', 'R']) {
      const m = this.cuffs[side] = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.011, 8, 24), steel);
      m.visible = false;
      this.group.add(m);
    }
  }

  enlist(file) {
    const { game } = this.quest;
    this.doors.forEach((door, d) => door.around.forEach((a, i) => {
      const figure = new Figure(file, game.figureLight, { own: true, form: formOf('vakt') });
      figure.uniforms.uSkin.value = 0.6;
      figure.uniforms.uAura?.value.set(0.022, 0.016, 0.015); // så du ser mer enn omrisset av dem i mørket
      figure.root.visible = false;
      this.group.add(figure.root);
      this.guards.push({ figure, a, wait: door.wait + 0.45 * i, x: door.x, z: door.z, in: door.to, turn: Math.PI });
      // Annenhver har plasmapistol i stedet for spyd.
      if (i % 2 === d % 2) this.armed(this.guards.at(-1));
    }));
  }

  armed(g) {
    const { game, bane } = this.quest;
    g.gun = new GuardGun({ game, bane, figure: g.figure, root: g.figure.root, up: true, y: 0, get heading() { return g.turn; } }, this.group);
    g.gun.arm(true);
  }

  // De sikter på dere hele tiden, og den første av dem skyter én gang over hodet ditt.
  aims(g, delta) {
    const { game } = this.quest;
    const { gun } = g;
    if (!g.figure.root.visible) return;
    const first = this.guards.find((o) => o.gun) === g;
    const loads = first ? smooth(this.time, WARNS - GLOWS, WARNS) * (this.time < WARNS ? 1 : 0) : 0;
    gun.to.set(game.head.x, game.head.y + (first ? 0.75 * smooth(this.time, WARNS - GLOWS, WARNS - 0.4) * (1 - smooth(this.time, WARNS + 0.4, WARNS + 1)) : -0.1), game.head.z);
    gun.stands = g.there || loads ? 1 : 0;
    gun.aims = 1.25 * loads;
    gun.hold(delta);
    if (!first || !this.now(WARNS, delta)) return;
    const { root } = gun.model;
    const from = new THREE.Vector3(0, 0.02, -0.3).applyMatrix4(root.matrixWorld);
    game.spark(from, 10);
    game.blaster?.send(from, gun.to.clone().sub(from), false, 6, 0.2, 0, { ghost: true });
    game.flat?.('plasma', 0.7);
    game.shudder?.(0.7, 160);
    game.say('Blasters! Hands up!', 2.2);
  }

  // Et sted i ringen, eller nærmere hvis det står en vegg der.
  spot(a, r) {
    const { x, z } = this.quest.game.head;
    for (let far = r; far > 1.2; far -= 0.2) { const at = { x: x + far * Math.sin(a), z: z + far * Math.cos(a) }; if (this.free(at.x, at.z)) return at; }
    return { x: x + 1.2 * Math.sin(a), z: z + 1.2 * Math.cos(a) };
  }

  // De løper inn dørene og stiller seg i ring rundt dere, med spydene mot dere.
  storm(delta) {
    const { game, bane } = this.quest;
    for (const g of this.guards) {
      const { figure } = g;
      if (this.time < STORM + g.wait) continue;
      if (!figure.root.visible) { figure.root.visible = true; figure.play('Jakt', { speed: MARCH / 3.1 }); }
      // Først inn døra, og så rundt til plassen sin.
      if (g.in && Math.hypot(g.in.x - g.x, g.in.z - g.z) < 0.4) g.in = null;
      const tight = this.time > PUSH;
      const { head } = game;
      const now = Math.atan2(g.x - head.x, g.z - head.z);
      const off = Math.atan2(Math.sin(g.a - now), Math.cos(g.a - now));
      const goal = g.in ?? this.spot(Math.abs(off) > 0.7 ? now + 0.7 * Math.sign(off) : g.a, tight ? TIGHT : CLOSE); // rundt deg, aldri tvers gjennom
      const [dx, dz] = [goal.x - g.x, goal.z - g.z];
      const far = Math.hypot(dx, dz);
      const there = !g.in && Math.abs(off) < 0.3 && far < (g.there ? 0.5 : 0.15);
      if (!there && g.there) { g.there = false; figure.play('Jakt', { fade: 0.2, speed: 0.6 }); }
      if (there && !g.there) { g.there = true; if (g.gun) figure.play('Stå', { fade: 0.3 }); else figure.play('Angrep', { once: true, fade: 0.3, speed: 0 }); game.shudder?.(0.25, 80); game.sound.from('metall', [g.x, 1, g.z], { level: 0.7, rate: 1.3, reach: 5 }); }
      const want = there ? Math.atan2(game.head.x - g.x, game.head.z - g.z) : Math.atan2(dx, dz);
      g.turn += Math.atan2(Math.sin(want - g.turn), Math.cos(want - g.turn)) * Math.min(1, delta * 7);
      if (!there) {
        const go = Math.min(far, (tight ? 1.2 : MARCH) * delta);
        g.x += (dx / far) * go;
        g.z += (dz / far) * go;
        g.step = (g.step ?? 0) - delta;
        if (g.step < 0) { g.step = 0.34; game.sound.from('steg', [g.x, 0.2, g.z], { level: 0.9, rate: 0.75, reach: 6 }); }
      }
      figure.root.position.set(g.x, bane.groundAt(g.x, g.z), g.z);
      figure.root.rotation.y = g.turn;
      if (g.there && !g.gun) figure.now.time = POINTS[0] + POINTS[1] * Math.sin(this.time * 5 + g.a); // spydet er senket mot dere, og det rykker i det
      figure.update(delta, game.head);
      if (g.gun) this.aims(g, delta);
    }
  }

  // Bo stiller seg foran deg, mot den nærmeste vakten, og Pip tar deg i hånda.
  pals() {
    const { game, friends } = this.quest;
    if (!friends || this.posted) return;
    this.posted = true;
    const palm = () => game.hands().L?.position ?? new THREE.Vector3(game.head.x, game.head.y - 0.5, game.head.z);
    const way = this.from.way;
    const mid = this.doors.reduce((s, d) => ({ x: s.x + d.x / this.doors.length, z: s.z + d.z / this.doors.length }), { x: 0, z: 0 });
    const meet = Math.atan2(mid.x - this.from.x, mid.z - this.from.z); // dit de kommer fra
    friends.post = (mate) => {
      const { x, z } = game.head;
      if (mate.id === 2) return { x: x + 0.95 * Math.sin(way + 0.75), z: z + 0.95 * Math.cos(way + 0.75), close: 0.5, act: 'hold', more: { hand: palm, mood: 'scared' }, speed: 3.2 };
      return { x: x + 1.25 * Math.sin(meet), z: z + 1.25 * Math.cos(meet), act: 'shield', more: { from: { x: x + 9 * Math.sin(meet), y: 1.2, z: z + 9 * Math.cos(meet) } }, speed: 3.2 };
    };
  }

  // Skjer dette i dette bildet?
  now(at, delta) { return this.time >= at && this.time - delta < at; }

  update(delta) {
    const { quest: { game, bane } } = this;
    this.time += delta;
    const { x, z } = game.head;
    const floor = bane.groundAt(x, z);
    if (this.now(ALARM, delta)) {
      this.from = { x, z, way: Math.atan2(game.forward.x, game.forward.z) };
      game.relock(new Set());
      game.world.setAlarm(true);
      game.sound.once('alarm');
      game.flat?.('dyp', 1);
      game.shudder?.(0.6, 900);
    }
    if (this.time > ALARM) this.rise(delta, floor);
    if (this.now(TORN, delta)) {
      game.world.fittings?.tear({ x, z }, WIDE);
      game.sound.once('ras');
      game.flat?.('uhyre', 0.9);
      game.shudder?.(1, 900);
    }
    if (this.now(CUFFS, delta)) {
      game.trip = { kind: 'holdt', time: 0, speed: 0 }; // herfra kan du bare se
      game.sound.once('metall');
      game.shudder?.(1, 300);
      game.say('Under arrest!', 1.3);
    }
    this.hold();
    if (this.time > STORM + 0.5) this.pals();
    if (this.time > STORM) this.storm(delta);
    if (this.now(PUSH, delta)) { game.say('“MOVE! To the arena!”', 2.6); game.sound.once('horn'); game.shudder?.(0.8, 300); }
    if (this.time > GONE && !game.trip?.target) game.whisk({ to: 'arena', dark: true, marched: true });
    // De siste sekundene blir det mørkt.
    if (this.time > GONE - 0.6 && game.trip && !game.trip.target) { game.veil.visible = true; game.veil.material.opacity = smooth(this.time, GONE - 0.6, GONE - 0.05); }
  }

  // Kjempene reiser seg utenfor og bøyer seg inn over veggen.
  rise(delta, floor) {
    const { head } = this.quest.game;
    this.giants.update(delta, (i) => {
      const up = smooth(this.time - ALARM - 0.35 * i, 0, ROSE);
      const a = this.from.way + AROUND[i];
      return { x: this.from.x + Math.sin(a) * (FAR + 2 * i), z: this.from.z + Math.cos(a) * (FAR + 2 * i), y: floor + HIGH - DEEP * (1 - up), size: SIZE, lean: 0.45 + 0.12 * smooth(this.time, CUFFS, GONE), to: head, up };
    });
  }

  // Låsene sitter på håndleddene.
  hold() {
    if (this.time < CUFFS) return;
    const hands = this.quest.game.hands();
    const snap = 1 + 1.6 * (1 - smooth(this.time, CUFFS, CUFFS + 0.18));
    for (const [side, m] of Object.entries(this.cuffs)) {
      const h = hands[side];
      m.visible = Boolean(h);
      if (!h) continue;
      m.position.copy(h.position).addScaledVector(h.direction, -WRIST);
      m.lookAt(ahead.copy(m.position).add(h.direction));
      m.scale.setScalar(snap);
    }
  }

  dispose() {
    this.gone = true;
    for (const { figure, gun } of this.guards) { gun?.dispose(); figure.dispose(); }
    this.giants.dispose();
    for (const m of Object.values(this.cuffs)) { m.geometry.dispose(); m.material.dispose(); }
    this.group.removeFromParent();
  }
}
