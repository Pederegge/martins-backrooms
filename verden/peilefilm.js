// Datamaskinen ved portalen på øya, filmen når Pip begynner å hacke den, og filmen når han er inne. Først må du holde vaktene unna mens han hacker, se holdut.js.
// Han låser opp de siste ringene av lys, finner cellene der Bo og Kiki sitter, ser at romvesenene kopierer Bo, og vrir portalen inn dit.
import { Laptop } from './laptop.js';
import * as THREE from 'three';
import * as look from './flater.js';
import { FRIENDS } from './apeliv.js';
import { FilmSound, glide } from './filmspraak.js';
import { Cuts } from './klipp.js';
import { facing, keyed, near, portrait } from './naerbilde.js';
import { keepsake } from './pynt.js';
import { outside } from './vakter.js';

const [BO, KIKI, PIP] = FRIENDS;
const CELLS = [[-0.42, BO, [0.1, 0.1, 0.34]], [0.5, KIKI, [0.42, 0.1, 0.24]]]; // hvor i bildet hver av dem står, hvem det er, og fargen på lyset, så du kjenner dem igjen
const SMALL = 0.78;
const BOX = 0.35;
const SCREEN = keyed(Math.PI / 2 - 0.3, [0.26, 0.5, 0.34], [0.17, 0.2, 0.26], [0.12, 0.13, 0.15]); // skjermen lyser på ham, og resten er natt
const BLUE = new THREE.Color(0.35, 0.95, 1);
const OPEN = new THREE.Color(0.3, 1.5, 0.6);
const RINGS = [[0.17, 1.9, 2.2], [0.25, -1.4, 0.9], [0.33, 1.1, 2]]; // radius, farten rundt, og når den låses i sitt bilde
const [CAUGHT, COMING] = [2.7, 1]; // sekunder ut i bildet: da blir skjermen rød, og da kommer vaktene ut av porten
const LASTS = 4;      // sekunder i det siste bildet
const RUNS = 2.9;     // meter i sekundet i filmen
const ENDS = [11, 13.5, 16, 18, 20.5]; // så mange meter unna er vaktene når filmen slutter. Der er de når kampen begynner også
const FAR = { x: 0, y: 0, z: 999 };
const smooth = THREE.MathUtils.smoothstep;
const V = (...a) => new THREE.Vector3(...a);

// En datamaskin på en stålpult: skjerm med tykk bak, tastatur og en antenne. Skjermen vender mot vest, der Pip står.
const [WIDE, TALL] = [256, 192]; // bildepunkter på skjermen
export class Console {
  constructor(group, at, y) {
    this.at = V(at[0], y, at[1]);
    this.group = new THREE.Group();
    this.group.position.copy(this.at);
    const steel = look.prop('#474c4c', { light: [0.6, 0.64, 0.66], shine: 0.7 });
    const box = (w, h, d, x, up, z, lean = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(lean).translate(x, up, z);
    this.group.add(new THREE.Mesh(look.join([
      box(0.62, 0.05, 0.96, 0, 0.66, 0), box(0.5, 0.54, 0.07, 0.03, 0.38, 0.38), box(0.5, 0.54, 0.07, 0.03, 0.38, -0.38), box(0.05, 0.3, 0.7, 0.2, 0.45, 0), box(0.66, 0.1, 1, 0, 0.06, 0),
      new THREE.CylinderGeometry(0.012, 0.018, 1.12, 8).translate(0.24, 1.2, -0.38), new THREE.SphereGeometry(0.17, 18, 8, 0, Math.PI * 2, 0, 0.9).rotateZ(-0.9).translate(0.2, 1.7, -0.38),
    ]), steel));
    this.canvas = Object.assign(document.createElement('canvas'), { width: WIDE, height: TALL });
    this.picture = new THREE.CanvasTexture(this.canvas);
    this.picture.colorSpace = THREE.SRGBColorSpace;
    // Laptopen til Pip står på pulten, og er koblet til antennen.
    this.laptop = new Laptop(this.picture, { wire: [-0.36, 0.1, -0.31], sag: -0.2 });
    this.laptop.group.position.set(-0.08, 0.69, 0);
    this.laptop.group.rotation.y = -Math.PI / 2;
    this.screen = this.laptop.screen;
    this.group.add(this.laptop.group);
    group.add(this.group);
    this.show();
  }

  set lit(on) { if (!on) this.show(); else if (!this.on) this.show({ title: 'HELLO' }); }

  // Det som står på skjermen. done er hvor langt han er kommet, fra 0 til 1. cut er rødt, for da er han stoppet. bos er de fire bildene av Bo.
  show({ title = '', done = null, cut = false, bos = false } = {}) {
    const key = [title, done === null ? '' : Math.floor(done * 100), cut, bos].join();
    if (key === this.shown) return;
    this.shown = key;
    this.on = Boolean(title || bos);
    const pen = this.canvas.getContext('2d');
    const ink = cut ? '#ff5b3c' : '#7dffa0';
    pen.fillStyle = this.on ? (cut ? '#2a0a06' : '#04200f') : '#0a0f0d';
    pen.fillRect(0, 0, WIDE, TALL);
    pen.fillStyle = pen.strokeStyle = ink;
    pen.textAlign = 'center';
    pen.font = 'bold 34px monospace';
    if (title) pen.fillText(title, WIDE / 2, bos ? 36 : 62);
    if (done !== null) {
      pen.lineWidth = 5;
      pen.strokeRect(24, 88, WIDE - 48, 36);
      pen.fillRect(31, 95, (WIDE - 62) * done, 22);
      pen.fillText(`${Math.floor(done * 100)}%`, WIDE / 2, 164);
    }
    if (bos) for (let i = 0; i < 4; i++) face(pen, 34 + i * 63, 112);
    pen.fillStyle = 'rgba(0,0,0,0.25)';
    for (let y = 0; y < TALL; y += 4) pen.fillRect(0, y, WIDE, 1);
    this.picture.needsUpdate = true;
  }

  // Der den ene og den andre hånda hans er på tastene, 0 eller 1.
  grip(n) { return this.group.localToWorld(V(-0.12, 0.76, n ? 0.11 : -0.11)); }
}

// Bo på skjermen: store skuldre, skjerf og et surt fjes.
function face(pen, x, y) {
  pen.beginPath(); pen.arc(x, y, 19, 0, 7); pen.fill();
  pen.beginPath(); pen.ellipse(x, y + 46, 28, 24, 0, Math.PI, 0); pen.fill();
  pen.fillStyle = '#04200f';
  for (const s of [-1, 1]) { pen.beginPath(); pen.arc(x + s * 7, y - 2, 4, 0, 7); pen.fill(); }
  pen.fillRect(x - 7, y + 8, 14, 3);
  pen.fillRect(x - 22, y + 24, 44, 5);
  pen.fillStyle = '#7dffa0';
}

// Tre ringer av lys foran skjermen, hver med en åpning. Når åpningene står rett over hverandre, er det åpent.
class Lock {
  constructor(parent, at, eye) {
    this.group = new THREE.Group();
    this.group.position.copy(at);
    this.group.lookAt(eye);
    this.rings = RINGS.map(([r]) => {
      const parts = [new THREE.TorusGeometry(r, 0.012, 6, 48, 5.5).rotateZ(Math.PI / 2 + 0.39)];
      for (let i = 1; i < 12; i++) parts.push(new THREE.BoxGeometry(0.01, 0.035, 0.01).translate(0, r + 0.03, 0).rotateZ((i * Math.PI) / 6));
      const m = new THREE.Mesh(look.join(parts), new THREE.MeshBasicMaterial({ color: BLUE, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
      m.renderOrder = 7;
      this.group.add(m);
      return m;
    });
    parent.add(this.group);
  }

  // Ring nummer i, så mange sekunder før eller etter at den låses. much er hvor synlig den er.
  turn(i, left, much = 1) {
    const { rotation, material } = this.rings[i];
    rotation.z = left > 0 ? RINGS[i][1] * left * (0.5 + 0.5 * Math.min(1, left)) : 0;
    material.color.copy(left > 0 ? BLUE : OPEN).multiplyScalar(1 + (left > 0 ? 0 : 1.6 * Math.exp(6 * left)));
    material.opacity = much;
  }

  dispose() { this.group.removeFromParent(); for (const m of this.rings) { m.geometry.dispose(); m.material.dispose(); } }
}

// Pip ved pulten, med radioen koblet til. lift er høyden på kassen han står på. Uten den er han for lav til at du ser ansiktet over tastene.
function hacks(f, lift = 0) {
  const { at } = f.desk;
  if (lift) {
    f.box = new THREE.Mesh(new THREE.BoxGeometry(0.6, lift, 0.62), look.prop('#6d5436', { light: [0.6, 0.64, 0.66] }));
    f.box.position.set(at.x - 0.66, at.y + lift / 2, at.z);
    f.stage.add(f.box);
  }
  f.pip = f.hero({ x: at.x - 0.6, z: at.z, y: at.y + lift, heading: Math.PI / 2, who: PIP, ...(lift && { light: SCREEN }) });
  const back = lift ? -1 : 1; // radioen står på den siden du ikke ser fra
  f.radio = keepsake('radio', 0.7);
  f.radio.position.set(at.x - 0.12, at.y + 0.02, at.z + 0.42 * back);
  f.radio.rotation.y = 0.5;
  const from = V(at.x - 0.05, at.y + 0.2, at.z + 0.42 * back);
  const to = V(at.x + 0.05, at.y + 0.7, at.z + 0.24 * back);
  f.cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(from, V(at.x + 0.2, at.y + 0.3, at.z + 0.6 * back), to), 14, 0.012, 6), new THREE.MeshBasicMaterial({ color: '#7a2f1c' }));
  f.stage.add(f.radio, f.cord);
}

function types(f, t, delta, more = {}) {
  if (!f.pip) return;
  // Hendene ligger over tastene med fingrene framover og litt ned, og det er de som hopper.
  const over = f.pip.at(0, 0, 1).sub(f.pip.at(0, 0, 0)).setY(-0.5).normalize();
  const tap = (s) => Object.assign(f.desk.grip(s > 0 ? 0 : 1).addScaledVector(over, -0.09).add(V(0, 0.01 + 0.05 * Math.max(0, Math.sin(t * 13 + 1.6 * s)), 0)), { way: over });
  f.pip.to = f.desk.at.clone().setY(f.desk.at.y + 1.1);
  f.pip.pose(delta, { mood: 'brave', hands: { L: tap(1), R: tap(-1) }, ...more });
  f.tick = (f.tick ?? 0) - delta;
  if (f.tick < 0) { f.tick = 0.1 + 0.1 * Math.random(); f.hear('knapp', f.desk.at, 0.45, 4); }
}

function unplug(f) { f.box?.removeFromParent(); f.box?.geometry.dispose(); f.box = null; f.radio?.removeFromParent(); f.cord?.removeFromParent(); f.cord?.geometry.dispose(); f.cord?.material.dispose(); f.lock?.dispose(); f.radio = f.cord = f.lock = null; }

// En ring går i lås.
function locks(f, i, more = 1) {
  f.hear('spak', f.desk.at, 1.2, 5);
  f.game.spark?.(f.desk.at.clone().setY(f.desk.at.y + 0.85), 10 + 8 * i);
  f.game.shudder?.(0.35 * more, 110);
}

const SHOTS = [
  // De to siste. Så blir det stille.
  { long: 3.6, go(f) {
    const { at } = f.desk;
    hacks(f);
    f.stand(at.x - 0.12, at.z + 1.4, { x: at.x - 0.42, z: at.z }, 0.02);
    f.raise(at.y + 1.02);
    f.lock = new Lock(f.stage, V(at.x - 0.02, at.y + 1.22, at.z), f.game.head);
  }, play(f, t, delta) {
    const done = t > RINGS[2][2];
    f.tones = done ? {} : { drone: 1, rise: 0.8, pulse: 3 };
    types(f, t, delta, done ? { mood: 'laugh', hands: { L: f.pip?.at(0.32, 0.95, 0.12), R: f.pip?.at(-0.32, 0.95, 0.12) } } : {});
    RINGS.forEach(([, , when], i) => f.lock.turn(i, i ? when - t : -9));
    f.desk.show({ title: done ? 'OPEN' : 'LOCKED', done: Math.min(1, 0.9 + t / 20) });
    for (const i of [1, 2]) if (f.at(RINGS[i][2])) locks(f, i, 2);
    if (f.at(RINGS[2][2])) f.tone.still(1.5);
    if (f.at(2.3)) f.think('“I’m in.”', 1.2);
  }, end: unplug },
  // Bildet i portalen: to celler et sted dere aldri har vært.
  { long: 4.8, go(f) {
    const { portal } = f;
    f.shows();
    f.stand(portal.x - 0.1, portal.z + 2.7, portal, 0);
    f.raise(f.floor + 0.72);
    f.moves(0, 0, 0.23);
  }, play(f, t, delta) {
    const much = smooth(t, 0.3, 0.9);
    f.tones = { drone: 0.4 };
    if (f.at(0.3)) f.hear('holo', f.portal, 1, 5);
    if (t > 0.3) f.game.world.door.visible = true;
    f.picture(much * (1 - 0.25 * Number(Math.sin(t * 31) > 0.93)));
    f.game.world.tunePortal(1 - 0.3 * much);
    for (const [i, a] of f.apes.entries()) {
      const sway = 0.03 * Math.sin(t * 2.1 + i * 2);
      if (!a) continue;
      // Bo ser bort på henne først, og så ser hun på ham.
      const other = f.apes[1 - i];
      if (other && t > (i ? 3 : 2.2)) a.to = other.at(0, 0.7, 0);
      a.pose(delta, { mood: i ? (t > 3.3 ? 'happy' : 'sad') : t > 2.5 ? 'brave' : 'sad', roll: sway, hands: { L: a.at(0.2, 0.2 + sway, 0.3), R: a.at(-0.2, 0.18 - sway, 0.3) } });
    }
    if (f.at(1.4)) f.hear('sjimp-klynk2', f.portal, 1, 4);
    if (f.at(1.8)) f.think('“Kiki! Bo!\nThey are locked up.”', 2.7);
  }, end(f) { f.bars?.removeFromParent(); f.bars?.geometry.dispose(); f.bars?.material.dispose(); f.bars = null; f.apes = []; } },
  // Over skulderen hans. På skjermen er det fire av Bo. Nå vet du hvorfor det er kopier der dere skal.
  { long: 3.7, go(f) {
    const { at } = f.desk;
    hacks(f);
    f.stand(at.x - 0.95, at.z + 0.66, { x: at.x, z: at.z + 0.02 }, -0.12);
    f.raise(at.y + 1.12);
    f.desk.show({ title: 'COPY x4', bos: true });
  }, play(f, t, delta) {
    f.tones = { drone: 0.5, pulse: 1 };
    types(f, t, delta, { mood: 'scared', hands: { L: f.pip?.at(0.2, 0.5, 0.2), R: f.pip?.at(-0.2, 0.5, 0.2) } });
    if (f.at(0.7)) f.think('“They make copies\nof Bo! Look!”', 2.7);
  }, end: unplug },
  // Og så ansiktet hans. Først er det ille, og så ser han på deg.
  portrait({ long: 3.9, far: [1, 0.8], turn: -46, who(f) { hacks(f, BOX); return f.pip; }, beats: [
    [0, { mood: 'scared', to: (f) => f.desk.at.clone().setY(f.desk.at.y + 1) }],
    [1.2, { mood: 'sad' }],
    [2.2, { to: (f) => f.star.at(2, 1.5, 1.6) }],
    [2.5, { mood: 'brave' }],
  ], play(f) {
    f.tones = { drone: 0.5, pulse: 1 };
  }, end: unplug }),
  // To små aper foran en dør av lys.
  { long: 5.4, go(f) {
    const { portal } = f;
    f.pip = f.hero({ x: portal.x - 0.55, z: portal.z + 1.7, heading: Math.PI, who: PIP });
    f.me = f.hero({ x: portal.x + 0.15, z: portal.z + 1.8, heading: Math.PI });
    f.stand(portal.x + 0.5, portal.z + 5.2, portal, 0.03);
    f.raise(f.ground(portal.x, portal.z + 5) + 0.75);
  }, play(f, t, delta) {
    if (f.at(0.6)) f.think('“They make more of him.\nBut for what?”', 2.2);
    if (f.at(2.6)) { f.aim(); f.tone.brass(0.9); f.game.sound.once('gjennom'); }
    f.tones = { drone: 0.6 * smooth(t, 2.6, 3.6) };
    for (const h of [f.pip, f.me]) if (h) { h.to = V(f.portal.x, f.floor + 0.9, f.portal.z); h.pose(delta, { high: 0.012 * Math.sin(t * 2 + h.x), mood: 'brave' }); }
    if (f.at(3.1)) f.think('“Come on!\nWe break in!”', 2.2);
  } },
];

// Pip begynner på hackingen, og så går alarmen.
const START = [
  // Tett på ham ved pulten. Skjermen er det eneste som lyser. Midt i det blir den rød.
  { long: 4.4, lens: 50, go(f) {
    hacks(f, BOX);
    if (f.pip) near(f, f.pip, 4.4, { far: [1, 0.84], turn: -46, high: 0.06 });
  }, play(f, t, delta) {
    const caught = t > CAUGHT;
    f.tones = caught ? {} : { drone: 0.7, rise: 0.5 * smooth(t, 1, CAUGHT), pulse: 1.5 };
    if (caught && f.pip) { f.pip.to = t > CAUGHT + 0.5 ? facing(f, f.pip, f.gate.clone().setY(f.gate.y + 1.5)) : f.desk.at.clone().setY(f.desk.at.y + 1.1); f.pip.pose(delta, { mood: 'horror', hands: { L: f.pip.at(0.34, 0.45, 0.2), R: f.pip.at(-0.34, 0.45, 0.2) } }); } else types(f, t, delta, { mood: t > 1.5 ? 'happy' : 'brave' });
    f.pip?.chimp.figure.uniforms.uAura.value.set(...(caught ? [0.07, 0.008, 0.004] : [0, 0, 0]));
    f.desk.show(caught ? { title: 'ALARM!', cut: true } : { title: 'HACKING', done: 0.03 * smooth(t, 0.6, CAUGHT) });
    if (f.at(0.6)) f.think('“I can hack this!”', 1.7);
    if (f.at(CAUGHT)) { f.hear('alarm', f.desk.at, 1.1, 6); f.game.shudder?.(0.6, 200); f.tone.still(1.6); f.game.world.door.visible = false; } // portalen slukner, og Pip må få den på igjen
  }, end: unplug },
  // Porten langt der borte. Først er det helt stille. Så kommer de ut, én etter én, rett mot deg.
  { long: 4.6, still: true, go(f) {
    const { gate, game: { bane } } = f;
    f.stand(gate.x + 0.2, gate.z + 6.2, gate, 0.05);
    f.raise(bane.groundAt(gate.x + 0.2, gate.z + 6.2) + 0.7);
    for (const [i, g] of f.crew.entries()) {
      g.reset();
      Object.assign(g, { x: gate.x + [0.3, -0.8, 1, -0.2, 0.6][i % 5], z: gate.z - 2 - 1.1 * i, heading: 0 });
      g.y = bane.groundAt(g.x, g.z);
      g.figure.play('Jakt', { speed: 0.85 });
      g.place(0);
    }
  }, play(f, t, delta) {
    const { crew, gate } = f;
    glide(f, V(0, 0, -1), delta, 0.06);
    f.tones = t > COMING ? { drone: 1, pulse: 3 } : {};
    if (f.at(COMING)) { f.tone.brass(1); f.hear('horn', gate, 2, 14); f.game.shudder?.(0.8, 300); }
    if (t < COMING - 0.4) return;
    for (const [i, g] of crew.entries()) {
      // Rett gjennom porten, og så forbi deg på hver sin side.
      const to = g.z < gate.z ? { x: g.x, z: gate.z + 1 } : { x: gate.x + [1.7, -1.7, 2.8, -2.6, 2.2][i % 5], z: gate.z + 8 };
      const far = Math.max(0.1, Math.hypot(to.x - g.x, to.z - g.z));
      const long = Math.min(far, RUNS * delta);
      g.time += delta;
      g.heading = Math.atan2(to.x - g.x, to.z - g.z);
      g.x += (to.x - g.x) * (long / far);
      g.z += (to.z - g.z) * (long / far);
      g.place(delta);
    }
    if (f.at(COMING + 0.7) && crew[0]) crew[0].voice.once('knurr', 1, undefined, 1.25);
  }, end: away },
  // Ace tar nøttesprøyta opp av kassen. Pip hamrer på tastene bak ham.
  { long: 3.4, lens: 52, go(f) {
    aims(f, -0.72);
    hacks(f);
    const eye = f.spot(-1.15, 1.25);
    f.stand(eye.x, eye.z, f.spot(0, -0.4), 0.04);
    f.raise(f.siege.lying.position.y + 0.35);
    f.moves(0.1, 0.04, 0.1);
  }, play(f, t, delta) {
    const { me, siege: { gat, lying } } = f;
    const take = smooth(t, 0.7, 1.05);
    const up = smooth(t, 1.2, 1.9);
    f.tones = { drone: 0.8, rise: 0.5 * up };
    types(f, t, delta, { mood: 'scared' });
    lying.visible = f.siege.halo.visible = t < 1.2;
    gat.root.visible = !lying.visible;
    if (!me) return;
    if (t < 1.2) {
      me.to = lying.position;
      me.pose(delta, { nod: null, high: -0.05 * take, mood: 'brave', hands: { R: me.at(-0.3, 0.5, 0.2).lerp(lying.position, take), L: me.at(0.3, 0.5, 0.2).lerp(lying.position.clone().addScaledVector(f.ahead, 0.25), take) } });
    } else holds(f, delta, { up, look: up > 0.8 ? f.gate.clone().setY(f.gate.y + 1.5) : null });
    if (f.at(0.2)) f.think('“Take my nut gun!”', 1.7);
    if (f.at(1.2)) { f.hear('metall', lying.position, 1, 5); f.game.shudder?.(0.7, 160); }
  } },
  // Tett på: han sveiver, løpene går rundt, og han ser seg om. Der. Og der. Slik lærer du hva hånda skal gjøre.
  { long: 4.6, lens: 50, go(f) {
    aims(f, -0.72);
    const eye = f.spot(-1, 0.7);
    f.stand(eye.x, eye.z, f.spot(0.05, -0.6), 0.02);
    f.raise(f.floorAt + 0.86);
    f.moves(-0.06, 0, 0.05);
  }, play(f, t, delta) {
    const spin = 1.3 * smooth(t, 0.3, 1) * (1 - smooth(t, 2.2, 2.7)) + 1.1 * smooth(t, 3.6, 4);
    const side = t < 2.3 ? 0 : t < 3 ? 1 : t < 3.8 ? -1 : 0;
    f.tones = { drone: 1, pulse: 3 };
    f.siege.gat.root.visible = true;
    f.siege.lying.visible = f.siege.halo.visible = false;
    holds(f, delta, { spin, shoots: t > 1 && t < 2.1, look: side ? f.spot(-4 * side, 3).setY(f.floorAt + 0.8) : null, mood: side ? 'scared' : 'brave' });
    if (f.at(0.3)) f.think('“Turn the crank!”', 1.7);
    for (const s of [2.25, 2.95]) if (f.at(s)) f.hear(s < 2.5 ? 'plaskstor' : 'horn', f.spot(s < 2.5 ? -8 : 8, 6), 1.6, 12);
    if (f.at(2.9)) f.think('“They are\neverywhere!”', 1.6);
  } },
  // Bak ham på høyden. De kommer løpende over stranden, og de er der fortsatt når du får styre selv.
  { long: LASTS, lens: 40, go(f) {
    aims(f, -0.6);
    const eye = f.spot(1.1, -2.6);
    f.stand(eye.x, eye.z, f.spot(0.6, 9), -0.05);
    f.raise(f.floorAt + 1.3);
    f.moves(0, 0.08, 0.2);
    for (const g of f.crew) {
      g.reset();
      g.figure.play('Jakt', { speed: 0.85 });
    }
    closes(f, 0, 0);
  }, play(f, t, delta) {
    f.tones = { drone: 1, pulse: 4 };
    f.siege.gat.root.visible = true;
    f.siege.lying.visible = f.siege.halo.visible = false;
    if (f.at(0.2)) { f.tone.brass(1); f.game.shudder?.(0.6, 300); }
    closes(f, t, delta);
    const near = f.crew[t < 1.6 ? 0 : t < 2.7 ? 1 : 2];
    holds(f, delta, { spin: 1.4 * smooth(t, 0.4, 1), look: near ? V(near.x, near.y + 1.2, near.z) : null });
    if (f.at(1.6)) f.think('Protect Pip!', 1.8);
  }, end: away },
];

// Vaktene på vei fram i det siste bildet, på den veien de går i kampen.
function closes(f, t, delta) {
  for (const [i, g] of f.crew.entries()) {
    const far = ENDS[i] + RUNS * (LASTS - t);
    const [at, to] = [f.siege.trek(far), f.siege.trek(far - 1)];
    const aside = [0, 0.9, -0.8, 0.4, -0.5][i];
    g.time += delta;
    g.heading = Math.atan2(to.x - at.x, to.z - at.z);
    Object.assign(g, { x: at.x + aside * Math.cos(g.heading), z: at.z - aside * Math.sin(g.heading) });
    g.y = f.game.bane.groundAt(g.x, g.z);
    g.place(delta);
    g.figure.uniforms?.uAura?.value.set(0.075, 0.018, 0.008); // rødt i kanten, som i kampen, ellers er de bare svarte mot stranden
  }
}

// Vaktene er borte igjen til kampen begynner.
function away(f) { for (const g of f.crew) { g.reset(); g.state = 'borte'; g.root.visible = false; } }

// Ace ved kassen, vendt mot porten. behind er hvor langt foran kassen han står, i meter, og er minus når han er bak.
// f.spot gir et sted målt fra kassen: så mye til høyre for ham, og så mye fram.
function aims(f, behind) {
  const { siege: { lying: { position: at } }, gate } = f;
  const w = Math.atan2(gate.x - at.x, gate.z - at.z);
  const [s, c] = [Math.sin(w), Math.cos(w)];
  f.ahead = V(s, 0, c);
  f.spot = (right, ahead) => V(at.x + ahead * s - right * c, at.y, at.z + ahead * c + right * s);
  const { x, z } = f.spot(0, behind);
  f.floorAt = f.ground(x, z);
  f.me = f.hero({ x, z, heading: w });
}

// Han har nøttesprøyta i hendene. spin er runder i sekundet på sveiven, og up er hvor langt han har løftet den.
function holds(f, delta, { up = 1, spin = 0, look = null, shoots = false, mood = 'brave' } = {}) {
  const { me, siege: { gat } } = f;
  if (!me) return;
  const { root, crank, drum, flash } = gat;
  f.round = (f.round ?? 0) + spin * Math.PI * 2 * delta;
  root.position.copy(me.at(-0.17, 0.26 + 0.12 * up, 0.3)).addScaledVector(f.ahead, -0.02 * (shoots ? Math.abs(Math.sin(f.round * 3)) : 0));
  const way = f.ahead.clone().setY(-0.35 + 0.45 * up);
  root.up.set(0, 1, 0);
  root.lookAt(root.position.clone().sub(way));
  crank.rotation.x = -f.round; // framover
  drum.rotation.z = -f.round;
  root.updateMatrixWorld(true);
  const shot = Math.floor((f.round * 3) / Math.PI);
  if (shoots && shot !== f.fired) { f.fired = shot; f.hear('nottskudd', root.position, 0.7, 6); f.lit = 0.05; }
  f.lit = (f.lit ?? 0) - delta;
  flash.visible = f.lit > 0;
  me.to = look ?? root.position.clone().addScaledVector(way, 3);
  me.pose(delta, { mood, high: 0.008 * Math.sin(f.t * 2), hands: {
    R: me.chimp.fist('R', root.position, way.clone().normalize(), V(0, 1, 0)),
    L: me.chimp.fist('L', gat.knob(V(), -f.round), way.clone().normalize(), V(1, 0, 0).applyQuaternion(root.quaternion)),
  } });
}

// Det de to filmene ved pulten har felles. De ekte figurene er ute av bildet så lenge.
class DeskFilm extends Cuts {
  constructor(game, island, shots, done) {
    super(game, shots, done, { clear: true });
    Object.assign(this, { island, desk: island.console });
    this.tone = new FilmSound(game.sound);
    this.stage = new THREE.Group();
    game.world.group.add(this.stage);
    game.sound.prepare?.('spak', 'holo', 'sjimp-klynk2', 'knapp', 'horn', 'gjennom', 'alarm');
    this.hid = [...island.friends.mates.map((m) => m.chimp.root), ...island.guards.flatMap((g) => [g.root, g.fan.mesh])].filter((o) => o.visible);
  }

  get mood() { return { tension: 0.25, hunted: false }; }

  ground(x, z) { return Math.max(0, this.game.bane.groundAt(x, z)); } // ute i vannkanten står kameraet over vannet

  arrive() {
    if (!this.shot) { this.island.sheathe(); for (const o of this.hid) o.visible = false; this.desk.group.visible = true; }
    super.arrive();
  }

  play(delta) {
    super.play(delta);
    this.tone.update(delta, this.tones);
  }

  dispose() {
    if (this.over) return;
    super.dispose();
    this.tone.dispose();
    this.stage.removeFromParent();
    for (const o of this.hid) o.visible = true;
  }
}

export class HackFilm extends DeskFilm {
  // siege er kampen som begynner etterpå. De som løper i filmen, er de du møter der.
  constructor(game, island, siege, done) {
    super(game, island, START, done);
    Object.assign(this, { siege, gate: V(siege.gate.x, game.bane.groundAt(siege.gate.x, siege.gate.z), siege.gate.z) });
    if (siege.radio?.visible) this.hid.push(siege.radio); // filmen har sin egen, på den andre siden av pulten
  }

  get crew() { return this.siege.crew.slice(0, this.siege.runners); } // de som kommer først. Resten er ikke på vei ennå

  get mood() { return { tension: 0.8, hunted: false }; }

  play(delta) {
    this.island.doors(delta, FAR); // lampene over portene blinker videre
    super.play(delta);
  }

  finish() {
    this.game.world.door.visible = false;
    // Nøttesprøyta er tilbake slik den var, også når du hopper over filmen.
    const { gat, lying, halo } = this.siege;
    lying.visible = halo.visible = !gat.owned;
    gat.root.visible = gat.flash.visible = false;
    gat.crank.rotation.x = gat.at;
    this.siege.meets(ENDS.slice(0, this.siege.runners));
    super.finish();
  }
}

export class AimFilm extends DeskFilm {
  // portal er midten av portalen på bakken.
  constructor(game, island, portal, done) {
    super(game, island, SHOTS, done);
    Object.assign(this, { portal, floor: portal.y + 0.42, apes: [] });
  }

  // Bo og Kiki bak gitteret.
  shows() {
    const { portal, floor: y } = this;
    this.apes = CELLS.map(([x, who, light]) => {
      const ape = this.hero({ x: portal.x + x, z: portal.z + 0.3, y, who, light: outside });
      ape?.chimp.figure.uniforms.uAura.value.set(...light);
      if (ape) ape.to = V(portal.x, y + 0.6, portal.z + 6);
      if (ape && who === KIKI) ape.chimp.worn.visible = false; // blomsten har hun mistet på veien
      return ape;
    });
    const bars = [];
    for (let i = 0; i <= 12; i++) bars.push(new THREE.CylinderGeometry(0.011, 0.011, 1.3, 6).translate(-1.02 + 0.17 * i, 0.65, 0));
    for (const h of [0, 1.3]) bars.push(new THREE.BoxGeometry(2.1, 0.03, 0.03).translate(0, h, 0));
    this.bars = new THREE.Mesh(look.join(bars), new THREE.MeshBasicMaterial({ color: BLUE.clone().multiplyScalar(0.55), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    this.bars.position.set(portal.x, y - 0.03, portal.z + 0.62);
    this.bars.renderOrder = 6;
    this.stage.add(this.bars);
    this.picture(0);
  }

  // Bildet av cellene, fra 0 til 1.
  picture(much) {
    this.bars.visible = much > 0.02;
    this.bars.material.opacity = much;
    for (const [i, a] of this.apes.entries()) a?.chimp.root.scale.setScalar(CELLS[i][1].size * SMALL * Math.max(0.01, much));
  }

  // Portalen er stilt inn. Det skjer også når du hopper over filmen.
  aim() {
    if (this.aimed) return;
    this.aimed = true;
    this.game.world.door.visible = true;
    this.game.unlock();
    this.game.shudder(0.7, 260);
  }

  finish() {
    if (!this.over) this.aim();
    super.finish();
  }
}
