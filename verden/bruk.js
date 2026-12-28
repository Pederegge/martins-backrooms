// Det man kan bruke av det man har bygget i jungelen. Man legger seg i hengekøya, setter seg ved bordet, åpner døra, ringer i klokka, tenner lykta og sklir på sklia.
// Med hendene tar man på tingen. Til å legge seg, sette seg og bytte på arbeidsbenken trykker man A, og da står det over den. På skjerm er alt F.
import * as THREE from 'three';
import { doorLeaf } from './byggedeler.js';
import { downhill } from './hytte.js';
import { nut } from './kokos.js';
import { play } from './oppgaver.js';
import { Pile } from './ruinlys.js';
import { Terrain } from './terreng.js';

const NEAR = 1.9;          // så nær må du være, i meter
const AIM = 0.8;           // og så rett på må du se. Dette er cosinus av vinkelen
const TOUCH = 0.3;         // så nær må hånden være
const FAST = 0.5;          // meter i sekundet før det blir et slag
const AGAIN = 0.45;        // sekunder før den samme tingen kan brukes igjen
const SWINGS = 1.75;       // så langt opp går døra, i radianer
const [PULL, DRAG, STOP, TOP] = [10, 0.12, 3.2, 8]; // på sklia: fart nedover, luftmotstand, bremsen på gulvet, og det raskeste
const ROLL = 0.55;         // sekunder i lufta før du ikke lenger sklir
const TRADE = [6, 3];      // på arbeidsbenken: så mye gir du, og så mye får du
const NAMES = ['bamboo', 'vine', 'stone'];
const TONES = [1, 1.125, 1.25, 1.5, 1.6875, 2];
const EYE = 0.62;          // øynene over det du sitter på

const { clamp } = THREE.MathUtils;
const V = (...a) => new THREE.Vector3(...a);
const UP = V(0, 1, 0);

// high er midten av det man tar på, og wide hvor langt ut det går. press er teksten når man må trykke for å bruke den.
const WAYS = {
  koye: { high: 0.7, press: 'rest', low: 0.42 },
  bord: { high: 0.5, press: 'sit', low: 0.34 },
  benk: { high: 0.85, press: 'trade' },
  dor: { high: 0.9, wide: 0.6 },
  klokke: { high: 1.2, wide: 0.3 },
  lykt: { high: 0.95, wide: 0.3 },
  tonne: { high: 0.7, wide: 0.35 },
  totem: { high: 1.3, wide: 0.5 },
  krystall: { high: 0.55, wide: 0.35 },
  banan: { high: 1.1, wide: 0.45 },
  konge: { high: 1.2, wide: 0.5 },
  // Fra pakkene i butikken.
  skattekiste: { high: 0.6, wide: 0.6 },
  skipsror: { high: 1, wide: 0.6 },
  kanon: { high: 0.6, wide: 0.6 },
  slikkepinne: { high: 1.4, wide: 0.5 },
  robotape: { high: 1.2, wide: 0.55 },
  plasmalampe: { high: 0.9, wide: 0.3 },
};

export class Use {
  constructor(chapter, hut) {
    const { game, bane } = chapter;
    Object.assign(this, { chapter, hut, game, bane, time: 0, near: null, resting: null, last: {}, used: new Map(), glide: new THREE.Vector2(), aloft: 0, doors: [] });
    const pile = new Pile();
    doorLeaf(pile);
    this.leaves = new THREE.Mesh(hut.copies(pile.geometry(), 40), hut.material);
    this.leaves.frustumCulled = false;
    chapter.group.add(this.leaves);
    this.tip = this.label();
    hut.changed = () => this.found();
    this.found();
  }

  // Et lite skilt over tingen, med knappen man trykker på.
  label() {
    const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 80 });
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const mesh = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false }));
    mesh.scale.set(0.4, 0.125, 1);
    mesh.renderOrder = 20;
    mesh.visible = false;
    this.chapter.group.add(mesh);
    return Object.assign(mesh, { map, pen: canvas.getContext('2d'), words: '' });
  }

  write(words) {
    const { tip } = this;
    if (tip.words === words) return;
    tip.words = words;
    const { pen } = tip;
    pen.clearRect(0, 0, 256, 80);
    pen.fillStyle = 'rgba(40, 22, 8, .86)';
    pen.beginPath();
    pen.roundRect(4, 4, 248, 72, 36);
    pen.fill();
    pen.fillStyle = '#ffcf4a';
    pen.beginPath();
    pen.arc(42, 40, 27, 0, 7);
    pen.fill();
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.font = '900 38px ui-rounded, system-ui, sans-serif';
    pen.fillStyle = '#3a2412';
    pen.fillText(this.game.inVR ? 'A' : 'F', 42, 42);
    pen.fillStyle = '#ffeec4';
    pen.font = '800 38px ui-rounded, system-ui, sans-serif';
    pen.fillText(words, 160, 42, 170);
    tip.map.needsUpdate = true;
  }

  // Noe er bygget eller revet.
  found() {
    this.doors = [...this.hut.parts.values()].filter((p) => p[0] === 'dor').slice(0, 40);
    this.things = [...this.hut.parts.values()].filter((p) => WAYS[p[0]]);
    if (this.resting && !this.things.includes(this.resting.part)) this.getUp();
    this.leaves.geometry.instanceCount = this.doors.length;
    this.leaves.visible = this.doors.length > 0;
    this.moved = true;
  }

  spot(part) { const [x, y, z] = part.pose.at; return V(x, y + WAYS[part[0]].high, z); }

  // --- Knappen ---

  // Svarer ja hvis det var noe å bruke der.
  press() {
    if (this.resting) { this.getUp(); return true; }
    if (!this.near) return false;
    this.act(this.near, 0.7);
    return true;
  }

  // Det du ser på og er nær nok til. I brillene gjelder det bare det som ikke brukes med hendene.
  look() {
    const { game } = this;
    let best = null;
    for (const p of this.things) {
      if (game.inVR && !WAYS[p[0]].press) continue;
      const at = this.spot(p);
      const flat = Math.hypot(at.x - game.head.x, at.z - game.head.z);
      if (flat > NEAR || Math.abs(at.y - game.head.y) > 1.5) continue;
      const straight = at.sub(game.head).normalize().dot(game.forward);
      if ((straight > AIM || flat < 0.7) && (!best || flat < best.flat)) best = { p, flat };
    }
    return best?.p ?? null;
  }

  // --- Det tingene gjør ---

  act(part, hard) {
    if (this.time - (this.used.get(part) ?? -9) < AGAIN) return;
    this.used.set(part, this.time);
    const { game, hut, chapter } = this;
    const [kind, i, j, k] = part;
    const at = this.spot(part);
    const sound = (name, level, rate, reach = 5) => game.sound?.from(name, at.toArray(), { level: level * (0.6 + 0.6 * hard), rate, reach });
    const cheer = (reach) => chapter.tag?.life.cheer(at, reach);
    const shake = () => { part.shaken = hut.time; };
    game.shudder?.(0.3 + 0.4 * hard, 60);
    if (kind !== 'dor') play('bruke', at);
    if (kind === 'koye' || kind === 'bord') this.rest(part);
    else if (kind === 'dor') { hut.turn(part, !part.open); sound('knirk', 0.7, part.open ? 1.25 : 1); } else if (kind === 'lykt') { hut.turn(part, !part.open); sound('knapp', 0.8, part.open ? 0.8 : 1.1, 3); } else if (kind === 'klokke') {
      shake();
      sound('metall', 1, 1.5, 12);
      this.later(0.02, () => sound('metall', 0.45, 3, 12));
      game.world.puffs?.ring(at.x, at.y, at.z, 0.5, { many: 5, size: 0.25, seconds: 0.7, up: 0.2 });
      cheer(40);
    } else if (kind === 'tonne') { shake(); sound('kroppsfall', 1, 1.35 + 0.25 * ((i + j + k) % 3)); } else if (kind === 'krystall') {
      shake();
      const root = TONES[(i * 2 + j * 3 + k) % TONES.length];
      sound('ping', 0.7, 0.8 * root, 8);
      this.later(0.12, () => sound('ping', 0.4, 1.2 * root, 8));
    } else if (kind === 'totem') { shake(); sound('sjimp-glad', 0.9, 0.7, 9); cheer(16); } else if (kind === 'konge') { shake(); sound('sjimp-rop', 1, 0.62, 14); game.shudder?.(0.9, 350); cheer(30); } else if (kind === 'banan') {
      shake();
      sound('nokkel', 0.8, 1, 8);
      for (const up of [0.2, 0.7]) game.world.puffs?.ring(at.x, at.y + up, at.z, 0.6, { many: 8, size: 0.25, seconds: 1.2, up: 0.9 });
      cheer(14);
    } else if (kind === 'benk') this.trade(sound, shake);
    else if (kind === 'skattekiste') {
      shake();
      for (const [n, rate] of [1, 1.26, 1.5].entries()) this.later(n * 0.09, () => sound('nokkel', 0.7, rate, 8));
      game.spark?.(at.clone().add(V(0, 0.2, 0)), 14);
    } else if (kind === 'skipsror') { shake(); sound('knirk', 0.9, 0.8, 7); } else if (kind === 'kanon') this.fire(part, sound, shake);
    else if (kind === 'slikkepinne') { shake(); for (const n of [0, 2, 4]) this.later(n * 0.05, () => sound('ping', 0.5, 1.6 * TONES[n], 7)); } else if (kind === 'robotape') {
      shake();
      for (const [n, rate] of [2.2, 3, 2.5, 3.6].entries()) this.later(n * 0.11, () => sound('ping', 0.45, rate * (n % 2 ? 1 : TONES[(i + j + k) % 4]), 8));
      cheer(14);
    } else if (kind === 'plasmalampe') { shake(); sound('feltav', 0.5, 1.6, 6); }
  }

  // Kanonen skyter en kokosnøtt i en bue. Den treffer ingen, det er bare moro.
  fire(part, sound, shake) {
    const { game } = this;
    shake();
    sound('kroppsfall', 1.3, 0.6, 18);
    this.later(0.02, () => sound('metall', 0.35, 0.7, 14));
    game.shudder?.(0.9, 180);
    const [x, y, z] = part.pose.at;
    const [ax, az] = [Math.sin(part.pose.turn), Math.cos(part.pose.turn)];
    const from = V(x + ax * 0.85, y + 0.74, z + az * 0.85);
    game.world.puffs?.ring(from.x, from.y, from.z, 0.2, { many: 9, size: 0.4, seconds: 0.9, up: 0.3 });
    if (!this.ball) { this.ball = new THREE.Mesh(nut(), this.hut.material); this.ball.frustumCulled = false; this.chapter.group.add(this.ball); }
    this.ball.visible = true;
    this.shot = { at: from, way: V(ax * 11, 6.5, az * 11) };
  }

  fly(delta) {
    const { shot, ball } = this;
    if (!shot) return;
    shot.way.y -= 9.8 * delta;
    shot.at.addScaledVector(shot.way, delta);
    const low = this.bane.groundAt(shot.at.x, shot.at.z);
    if (shot.at.y > low) return void ball.position.copy(shot.at);
    this.game.world.puffs?.ring(shot.at.x, low + 0.1, shot.at.z, 0.3, { many: 7, size: 0.35, seconds: 0.8, up: 0.4 });
    this.game.sound?.from('kokos', [shot.at.x, low, shot.at.z], { level: 1, rate: 0.8, reach: 9 });
    ball.visible = false;
    this.shot = null;
  }

  // Du gir seks av det du har mest av, og får tre av det du har minst av.
  trade(sound, shake) {
    const { stuff } = this.hut;
    const order = [0, 1, 2].sort((a, b) => stuff.stock[a] - stuff.stock[b]);
    const [least, most] = [order[0], order[2]];
    const cost = [0, 0, 0];
    cost[most] = TRADE[0];
    // På skjerm er F også byggetasten, så der spør benken først.
    const { game } = this, now = performance.now();
    if (!game.inVR && stuff.stock[most] - stuff.stock[least] >= TRADE[0] && !(now - this.asked < 5000)) {
      this.asked = now;
      game.say(`${TRADE[0]} ${NAMES[most]} for ${TRADE[1]} ${NAMES[least]}?\nPress F again.`, 4);
      return;
    }
    this.asked = undefined;
    if (stuff.stock[most] - stuff.stock[least] < TRADE[0] || !stuff.pay(cost)) { this.game.say('Nothing to trade yet.', 2.5); return; }
    const gift = [0, 0, 0];
    gift[least] = TRADE[1];
    stuff.give(gift);
    shake();
    sound('kokos', 0.9, 1.2);
    this.game.say(`${TRADE[0]} ${NAMES[most]} for ${TRADE[1]} ${NAMES[least]}`, 2.5);
  }

  // --- Å ligge og sitte ---

  rest(part) {
    const { game } = this;
    if (this.resting || game.trip || game.stuck) return;
    const [x, y, z] = part.pose.at;
    let [sx, sz] = [x, z];
    if (part[0] === 'bord') { // krakken som er nærmest
      const angles = [0, 1, 2, 3].map((n) => n * 1.571 + 0.785 - part.pose.turn);
      const [a] = angles.map((b) => [Math.hypot(x + Math.cos(b) * 0.78 - game.head.x, z + Math.sin(b) * 0.78 - game.head.z), b]).sort((m, n) => m[0] - n[0]);
      [sx, sz] = [x + Math.cos(a[1]) * 0.78, z + Math.sin(a[1]) * 0.78];
    }
    const flat = V(game.head.x - x, 0, game.head.z - z);
    if (flat.lengthSq() < 0.04) flat.set(Math.sin(part.pose.turn), 0, Math.cos(part.pose.turn));
    this.resting = { part, x: sx, y: y + WAYS[part[0]].low + EYE, z: sz, back: flat.normalize(), since: this.time, off: 0 };
    game.stuck = true;
    game.arms.letGo();
    game.arms.velocity.set(0, 0, 0);
    game.fallSpeed = 0;
    game.gliding = null;
    if (this.hut.on) this.hut.toggle(false);
    this.shift(sx, sz);
    game.low = this.resting.y - game.camera.position.y;
    game.sound?.from('knirk', part.pose.at, { level: 0.5, rate: 1.3, reach: 3 });
    if (!this.told) { this.told = true; game.say(game.inVR ? 'A: get up' : 'F: get up', 3); }
  }

  // Flytter deg så hodet er rett over dette stedet.
  shift(x, z) {
    const { game } = this;
    game.body.position.x += x - game.head.x;
    game.body.position.z += z - game.head.z;
    game.head.x = x;
    game.head.z = z;
  }

  getUp() {
    if (!this.resting) return;
    const { game } = this;
    const { part, x, z, back } = this.resting;
    this.resting = null;
    game.stuck = false;
    this.used.set(part, this.time);
    if (game.trip) return;
    const out = part[0] === 'bord' ? 0.5 : 0.95;
    this.shift(x + back.x * out, z + back.z * out);
    game.low = game.baseAt(game.head.x, game.head.z);
    game.sound?.from('knirk', part.pose.at, { level: 0.4, rate: 1.5, reach: 3 });
  }

  // Hengekøya gynger rolig, og du gynger med.
  lie(delta) {
    const { game, resting } = this;
    const { part } = resting;
    const went = this.time - resting.since;
    if (game.trip) { this.getUp(); return; }
    if (part[0] === 'koye') {
      const off = 0.11 * Math.min(1, went / 2) * Math.sin(went * 1.5);
      const [ax, az] = [Math.sin(part.pose.turn), Math.cos(part.pose.turn)];
      game.body.position.x += (off - resting.off) * ax;
      game.body.position.z += (off - resting.off) * az;
      resting.off = off;
      const { mesh, list } = this.hut.kinds.koye;
      const { place } = mesh.geometry.attributes;
      const n = list.indexOf(part);
      if (n >= 0) { place.setX(n, part.pose.at[0] + off * 0.6 * ax); place.setZ(n, part.pose.at[2] + off * 0.6 * az); place.needsUpdate = true; }
    }
    if (!game.inVR) game.low += (resting.y - game.camera.position.y - game.low) * Math.min(1, delta * 6);
    if (went < 0.6) return;
    const walks = game.inVR ? game.byStick || Math.hypot(game.head.x - resting.x, game.head.z - resting.z) > 1.1 : ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyV'].some((c) => game.keys.has(c));
    if (walks) this.getUp();
  }

  // --- Å skli ---

  slide(delta) {
    const { game, bane, glide } = this;
    const { head } = game;
    if (game.trip || game.slings?.hanging || game.arms.climbing || this.resting) { glide.set(0, 0); this.hush(); return; }
    const base = bane.groundAt(head.x, head.z);
    const over = game.low - game.baseAt(head.x, head.z);
    const chute = over < 0.3 && this.chute(head.x, head.z, base);
    if (!chute && glide.lengthSq() < 0.3) { glide.set(0, 0); this.hush(); return; }
    if (chute) {
      this.aloft = 0;
      const [dx, dz] = downhill(chute.part[4]);
      const grade = Math.abs(chute.h1 - chute.h0) / 2;
      const along = glide.x * dx + glide.y * dz;
      const next = clamp(along + (PULL * grade / Math.hypot(1, grade) - DRAG * along * Math.abs(along) * 0.3) * delta, 0.5, TOP);
      glide.set(dx * next, dz * next);
      // Kantene holder deg midt i.
      const [mx, mz] = [(chute.x0 + chute.x1) / 2, (chute.z0 + chute.z1) / 2];
      if (dx) glide.y += (mz - head.z) * 2.2; else glide.x += (mx - head.x) * 2.2;
    } else if (over < 0.3) glide.multiplyScalar(Math.max(0, 1 - (STOP * delta) / glide.length()));
    else {
      // Ut over kanten: resten er et vanlig svev.
      this.aloft += delta;
      if (this.aloft > ROLL || over > 0.8) {
        game.arms.velocity.set(glide.x, Math.min(0, game.arms.velocity.y), glide.y);
        game.arms.flung = glide.length();
        if (!game.inVR) { game.gliding = { x: glide.x, z: glide.y }; game.fallSpeed ||= 0.01; }
        glide.set(0, 0);
        this.hush();
        return;
      }
    }
    const to = game.collide(head.x + glide.x * delta, head.z + glide.y * delta);
    this.shift(to.x, to.z);
    const now = bane.groundAt(to.x, to.z);
    if (Math.abs(now - base) < 0.7 && over < 0.3) { game.low = game.baseAt(to.x, to.z); game.arms.velocity.set(0, 0, 0); game.fallSpeed = 0; }
    this.whoosh(glide.length() / TOP, delta);
  }

  // Sklia du står på, eller ingen.
  chute(x, z, h) {
    for (const p of this.bane.close(x, z)?.pieces ?? []) if (p.slide && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && Math.abs(Terrain.heightOf(p, x, z) - h) < 0.1) return p;
    return null;
  }

  whoosh(much, delta) {
    const { game } = this;
    const at = [game.head.x + game.forward.x * 0.6, game.head.y, game.head.z + game.forward.z * 0.6];
    this.wind ??= game.sound?.hold('susing', at, { reach: 3 });
    this.wind?.set({ level: 0.9 * much, rate: 0.8 + 0.5 * much, at });
    this.beat = (this.beat ?? 0) - delta;
    if (this.beat < 0) { this.beat = 0.09; game.shudder?.(0.08 + 0.2 * much, 35); }
  }

  hush() { this.wind?.stop(); this.wind = null; }

  // ---

  later(seconds, what) { (this.queue ??= []).push({ at: this.time + seconds, what }); }

  // Hendene som tar på noe. En hånd som bare hviler der, gjør ingenting.
  touch(delta) {
    const { game } = this;
    if (!game.inVR || this.resting || this.hut.on || game.trip) { this.last = {}; return; }
    const close = this.things.filter((p) => !WAYS[p[0]].press && Math.hypot(p.pose.at[0] - game.head.x, p.pose.at[2] - game.head.z) < 2.4);
    for (const [side, hand] of Object.entries(game.hands())) {
      if (!hand) continue;
      const palm = hand.position.clone().addScaledVector(hand.direction, 0.08);
      const own = palm.clone().sub(game.head); // farten sett fra kroppen, så det ikke er et slag når du går forbi
      const was = this.last[side];
      this.last[side] = own;
      const speed = was ? own.distanceTo(was) / Math.max(delta, 0.001) : 0;
      if (speed < FAST) continue;
      for (const p of close) if (this.reached(p, palm)) { this.act(p, Math.min(1, speed / 3)); break; }
    }
  }

  reached(part, palm) {
    const [x, y, z] = part.pose.at;
    const { high, wide } = WAYS[part[0]];
    const h = palm.y - y;
    if (part[0] !== 'dor') return Math.abs(h - high) < 0.6 && Math.hypot(palm.x - x, palm.z - z) < wide + TOUCH * 0.5;
    if (h < 0.1 || h > 1.9) return false;
    // Døra er en strek fra hengselet og ut, slik den står nå.
    const a = part.pose.turn + (part.swing ?? 0) * SWINGS;
    const [hx, hz] = [x - Math.cos(part.pose.turn) * 0.61, z + Math.sin(part.pose.turn) * 0.61];
    return Terrain.gap([hx, hz, hx + Math.cos(a) * 1.2, hz - Math.sin(a) * 1.2], palm.x, palm.z) < 0.16;
  }

  // Dørene går opp for apene også, og lukker seg etter dem.
  hinges(delta) {
    const { place, turn, tone } = this.leaves.geometry.attributes;
    const spin = new THREE.Quaternion();
    let any = this.moved;
    this.doors.forEach((p, n) => {
      const [x, y, z] = p.pose.at;
      const guest = !p.open && this.chapter.tag?.bots?.some((b) => Math.hypot(b.x - x, b.z - z) < 0.9 && Math.abs((b.head?.y ?? y + 0.8) - y - 0.8) < 1);
      const goal = p.open || guest ? 1 : 0;
      const was = p.swing ?? goal;
      p.swing = was + (goal - was) * (1 - Math.exp(-7 * delta));
      if (Math.abs(p.swing - goal) < 0.002) p.swing = goal;
      if (p.swing === was && !this.moved) return;
      any = true;
      spin.setFromAxisAngle(UP, p.pose.turn + p.swing * SWINGS);
      place.setXYZW(n, x - Math.cos(p.pose.turn) * 0.61, y, z + Math.sin(p.pose.turn) * 0.61, 1);
      turn.setXYZW(n, spin.x, spin.y, spin.z, spin.w);
      tone.setX(n, 1);
    });
    if (any) for (const a of [place, turn, tone]) a.needsUpdate = true;
    this.moved = false;
  }

  update(delta) {
    this.time += delta;
    const { game, hut, tip } = this;
    for (const q of this.queue ?? []) if (this.time >= q.at) { q.done = true; q.what(); }
    this.queue = this.queue?.filter((q) => !q.done);
    this.hinges(delta);
    this.touch(delta);
    this.fly(delta);
    if (this.resting) this.lie(delta); else this.slide(delta);
    this.near = this.resting || hut.on || game.trip ? null : this.look();
    const press = this.near && WAYS[this.near[0]].press;
    tip.visible = Boolean(press);
    if (!press) return;
    this.write(press);
    tip.position.copy(this.spot(this.near)).y += 0.42;
  }

  dispose() {
    if (this.resting) { this.resting = null; this.game.stuck = false; }
    this.hush();
    this.hut.changed = null;
    this.tip.map.dispose();
    this.tip.material.dispose();
  }
}
