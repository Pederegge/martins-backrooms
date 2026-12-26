// De korte filmene når du kommer til en ny bane. Apen spør om det du selv lurer på: hvor er vi, hvem har vennene mine, og hva må jeg gjøre nå?
// Hver film har én ting som forandrer seg mellom vennene, og ender med det du skal lete etter. Hver av dem vises én gang, og alle kan hoppes over.
import * as THREE from 'three';
import { CELL, SEA } from './bane.js';
import { FRIENDS } from './apeliv.js';
import { PrisonShip } from './fangeskip.js';
import * as look from './flater.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keepsake } from './pynt.js';
import { note } from './funn.js';

const PATIENCE = 5; // så lenge ventes det på apene

const clear = (bane, x, z, from) => (bane.clearAt ? bane.clearAt(x, z, 0.35) : bane.isInside(x, z) && !bane.wallsBetween(x, z, from.x, from.z));

// Et sted å stå, så langt fra målet, der det ikke er noe i veien. want er veien det helst skal være fra.
function near(bane, at, far, want = 0) {
  for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.3, -2.3, 3.1]) for (const f of [far, far * 0.75, far * 0.5]) {
    const [x, z] = [at.x + Math.sin(want + turn) * f, at.z + Math.cos(want + turn) * f];
    if (clear(bane, x, z, at)) return [x, z];
  }
  return [at.x, at.z + far];
}
const smooth = THREE.MathUtils.smoothstep;
const middle = (t) => ({ x: (t.x + 0.5) * CELL, z: (t.y + 0.5) * CELL });
const gateOf = (bane) => middle(bane.things.find((t) => t.type === 'portal'));

// Kopiene stirrer på deg. Den ekte Bo ser en annen vei.
function sits(f, delta) {
  const { chapter } = f.game.quest;
  const [room] = chapter.rooms;
  room.group.visible = true;
  chapter.time += delta;
  for (const b of room.booths) chapter.sit(delta, room, b, {});
}

// Du tumler ut av portalen, sett utenfra. Er pals gitt, kommer de etter deg.
const comesOut = ({ long = 3.6, far = 3.6, high = 0.85, colour = 'gronn', pals = [], hum = 'portal' } = {}) => ({ long, go(f) {
  const { game } = f;
  const { x, z } = f.start;
  const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
  const [s, c] = [Math.sin(heading), Math.cos(heading)];
  const y = game.bane.groundAt(x, z);
  f.door = f.doorway({ x, z, y, colour });
  f.outs = [null, ...pals].map((id, i) => f.hero({ x: x + i * 0.85 * c, z: z - i * 0.85 * s, y, heading, who: FRIENDS[id] }));
  f.stand(...near(game.bane, { x, z }, far, heading + 0.45), { x: x + 0.8 * s, z: z + 0.8 * c }, -0.1);
  f.raise(y + high);
}, play(f, t, delta) {
  if (f.at(0.4)) f.hear('port', f.game.head, 0.8, 6);
  if (f.at(1.6)) f.hear('kroppsfall', f.game.head, 0.7, 5);
  f.door.open = smooth(t, 0, 0.5) * (1 - smooth(t, 1.9 + 0.4 * pals.length, 2.5 + 0.4 * pals.length));
  for (const [i, h] of f.outs.entries()) h?.tumble(delta, t - 0.45 * i);
} });

const MOON = evenLight([0.1, 0.15, 0.22], [0.3, 0.4, 0.52], [0.12, 0.16, 0.2]);

const FILMS = {
  // Du mister sporet av Kiki, men hun lever.
  havet: [
    // Alene i det mørke vannet.
    { long: 3.4, go(f) {
      const { x, z } = f.start;
      const y = f.game.bane.groundAt(x, z); // vannflaten
      f.stand(x + 0.7, z - 2.2, { x, z }, -0.05);
      f.raise(y + 0.42);
      f.me = f.hero({ x, z, y: y - 0.42, heading: Math.PI - 0.6, light: MOON });
    }, play(f, t, delta) {
      if (!f.me) return;
      f.me.to = new THREE.Vector3(f.me.x + 2 + 3 * Math.sin(t * 1.3), f.me.y + 1.8, f.me.z - 4);
      f.me.float(delta, t);
    } },
    { long: 8.2, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      f.stand(x, z, { x, z: z - 10 }, 0.2);
      f.raise(f.was.at.y + game.camera.position.y + 0.25);
      f.ship = new PrisonShip(game, game.scene, look.prop('#6b4632', { light: [0.6, 0.66, 0.68], glow: 0.25 }), { up: -12, near: 0.5, shine: [0.36, 0.06, 0.12] });
      f.ship.seen = true; // navnet hennes er det du som roper
    }, play(f, t, delta) {
      f.ship.update(delta);
      if (f.at(0.6)) f.think('havet1', '“Where am I?”', 1.8);
      if (f.at(3.6)) f.think('havet2', '“KIKI!”', 1.8);
      if (f.at(6.0)) f.think('havet3', '“I’m coming!”', 1.8);
    } },
    { long: 4.8, go(f) {
      f.ship.dispose();
      const { bane } = f.game;
      const at = gateOf(bane);
      f.stand(...near(bane, at, 6), at, 0.04);
      f.raise(bane.groundAt(at.x, at.z) - SEA + 1.4);
    }, play(f) { if (f.at(0.7)) f.think('havet4', '“The way to Kiki!\nIt needs 3 pearls.”', 3); } },
  ],
  // Du tror du er hjemme, og at du har funnet Pip. Ingen av delene er sant.
  bum: [
    comesOut({ colour: 'gronn' }),
    { long: 4.2, go(f) { const { x, z } = f.start; f.stand(x, z, { x: x + 1, z: z + 10 }, 0.12); }, play(f) { if (f.at(0.8)) f.think('bum1', '“Sun! Am I home?”', 2.4); } },
    { long: 11.2, go(f) {
      const { game } = f;
      const { fakes, traps, bane } = f.game.quest;
      for (const house of traps) for (const p of bane.glass ?? []) {
        const c = { x: (house.x + house.w / 2) * CELL, z: (house.y + house.h / 2) * CELL };
        const out = new THREE.Vector3().crossVectors(p.across, p.up);
        const [x, z] = [p.at.x + 2 * out.x, p.at.z + 2 * out.z];
        if (Math.abs(p.at.x - c.x) > house.w * CELL / 2 + 0.5 || Math.abs(p.at.z - c.z) > house.h * CELL / 2 + 0.5 || p.at.y > bane.groundAt(p.at.x, p.at.z) + 2.2 || !clear(bane, x, z, { x: p.at.x + out.x * 0.3, z: p.at.z + out.z * 0.3 })) continue;
        f.stand(x, z, p.at, 0.02);
        game.head.x = x; game.head.z = z;
        fakes.house = null;
        fakes.choose();
        if (fakes.house) return;
      }
    }, play(f, t, delta) {
      const { fakes } = f.game.quest;
      fakes.update(delta);
      // Den roper to ganger, helt likt. En venn hadde svart deg.
      if (f.at(3.6)) f.think('bum2', '“Pip? Is that you?”', 2.4);
      if (f.at(8.4)) f.think('bum3', '“My Pip\nwould answer me.”', 2.6);
    } },
  ],
  // Radioen Pip fikset i minnet ved brillene. Nå er det han som roper i den, og du vet hvor du skal.
  ruinbyen: [
    comesOut({ long: 3.4 }),
    { long: 9.4, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      const { forward: a } = f.start;
      const [rx, rz] = [x + 1.05 * a.x, z + 1.05 * a.z];
      const y = game.bane.groundAt(rx, rz);
      f.radio = keepsake('radio', 0.5);
      f.radio.position.set(rx, y, rz);
      f.radio.rotation.y = Math.atan2(-a.x, -a.z) + 0.3;
      game.world.group.add(f.radio);
      f.stand(x, z, { x: rx, z: rz }, -0.3);
      f.raise(y + 0.7);
      f.noise = game.sound.hold('skurr', [rx, y + 0.3, rz], { reach: 2 });
      f.noise.set({ level: 0.9 });
    }, play(f, t) {
      const { game, radio } = f;
      const talks = (t > 1.2 && t < 3.9) || (t > 4.3 && t < 7);
      radio.rotation.z = 0.04 * Math.sin(t * 31) * (talks ? 1 : 0.3);
      f.noise.set({ level: talks ? 0.3 : 0.9 });
      if (f.at(1.2)) { f.hear('husk-by1', radio.position, 1.7, 5); game.say('“Is anyone there?\nIt’s me, Pip!”', 2.7); }
      if (f.at(4.3)) { f.hear('husk-by2', radio.position, 1.7, 5); game.say('“I’m on an island.\nI’m scared.”', 2.7); }
      if (f.at(7.3)) { f.think('by3', '“Pip! I’m coming!”', 1.8); note('minne-radio'); } // til samleboka
    }, end(f) { f.noise?.stop(); f.radio?.removeFromParent(); } },
    { long: 4.6, go(f) {
      const { chapter } = f.game.quest;
      const boat = chapter.boat.root;
      boat.visible = true;
      const { x, z } = boat.position;
      f.stand(x + 2.2, z + 6.4, { x: x - 0.3, z }, -0.16);
      f.raise(1.9);
      f.isle = isle(x - 62, -190);
      f.game.world.group.add(f.isle);
    }, play(f, t) {
      f.isle.userData.lamp.material.opacity = 0.35 + 0.65 * Math.max(0, Math.sin(t * 4));
      if (f.at(1)) f.think('by4', '“I need a boat.”', 2.4);
    }, end(f) { f.isle?.removeFromParent(); } },
  ],
  // Fire Bo, og bare én av dem er vennen din.
  kopiene: [
    comesOut({ pals: [2], long: 4, colour: 'bla' }), // Pip er med deg nå
    // Først ser det ut som han sitter der helt alene.
    { long: 3.4, go(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      const { middle: c } = booths.find((b) => !b.real);
      f.stand(c.x, c.z + 2.9, c, -0.1);
    }, play(f, t, delta) {
      sits(f, delta);
      if (f.at(1.3)) f.think('kopi1', '“Bo?”', 1.6);
    } },
    { long: 6, go(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      const c = booths.reduce((s, b) => s.add(b.middle), new THREE.Vector3()).divideScalar(booths.length);
      f.stand(c.x, c.z + 7.4, c, -0.04);
    }, play(f, t, delta) {
      sits(f, delta);
      if (f.at(0.7)) f.think('kopi2', '“And Bo? And Bo?”', 2);
      if (f.at(3.2)) f.think('kopi3', '“Which one\nis my friend?”', 2.4);
    } },
  ],
  // Kiki er rett foran deg, og så drar de buret opp. Dere må slåss for henne.
  arena: [
    // Dere er dømt, og kastes ned sammen.
    { long: 3.6, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      const y = game.bane.groundAt(x, z);
      f.outs = [null, ...(game.quest.fight.friends?.ids ?? [])].map((id, i) => f.hero({ x: x + [0, 1.25, -1.05][i] * c - (i ? 0.4 : 0) * s, z: z - [0, 1.25, -1.05][i] * s - (i ? 0.4 : 0) * c, y, heading, who: FRIENDS[id] }));
      f.stand(...near(game.bane, { x, z }, 3.5, heading + 0.2), { x, z }, 0.06);
      f.raise(y + 0.7);
    }, play(f, t, delta) {
      for (const m of f.game.quest.fight.friends?.mates ?? []) m.chimp.root.visible = false; // de sitter klare til kampen
      for (const [i, h] of f.outs.entries()) {
        const when = t - 0.35 - 0.3 * i;
        h?.land(delta, when, 0.75);
        if (h && when > 1.4) h.to = new THREE.Vector3(h.x, h.y + 5, h.z).add(new THREE.Vector3(Math.sin(h.heading) * 6, 0, Math.cos(h.heading) * 6));
        if (f.at(1.1 + 0.3 * i) && h) f.hear('kroppsfall', h, 0.9, 6);
      }
    } },
    { long: 6.4, go(f) {
      const { offering } = f.game.quest.fight;
      offering.update(0.01);
      const { x, z } = offering.cage.position;
      f.stand(x, z + 3.3, { x, z }, 0.1);
      offering.act = 'vink';
      offering.acted = 0;
    }, play(f, t, delta) {
      const { offering } = f.game.quest.fight;
      offering.acted = 0;
      if (t < 1.9) offering.high = 0.7; // etterpå drar kjettingen den opp av seg selv
      offering.update(delta);
      if (f.at(0.5)) f.hear('rop-kiki', f.game.head, 1.2, 6);
      if (f.at(1.9)) f.think('havet2', '“KIKI!”', 1.6);
      if (f.at(3.9)) f.think('arena1', '“I will get you down!”', 2);
    } },
    { long: 3.4, go(f) {
      const at = middle(f.game.bane.things.find((t) => t.type === 'sverd'));
      f.stand(at.x + 0.3, at.z + 2.4, at, -0.12);
    }, play(f) { f.game.sword.root.visible = true; if (f.at(0.6)) f.think('arena2', '“A sword!”', 2.2); } },
  ],
  // Dere er sammen igjen, og nå skal dere hjem.
  romskip: [
    { long: 7.4, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      const mates = game.quest.friends?.mates ?? [];
      f.stand(x, z, { x: x + f.start.forward.x, z: z + f.start.forward.z }, -0.1);
      const { forward: a } = f.start;
      for (const [i, m] of mates.entries()) {
        const side = (i - (mates.length - 1) / 2) * 0.95;
        Object.assign(m.chimp, { x: x + 2 * a.x - side * a.z, z: z + 2 * a.z + side * a.x });
        m.chimp.ground = game.bane.groundAt(m.x, m.z);
        m.begin(i === 1 || mates.length < 2 ? 'hop' : 'beat', { length: 2.4 });
      }
    }, play(f, t, delta) {
      const { quest: { friends }, head } = f.game;
      const mates = friends?.mates ?? [];
      for (const m of mates) { m.chimp.root.visible = true; m.update(delta, head, m.act ? null : { x: m.x, z: m.z, act: 'sit' }); }
      if (f.at(2.5)) mates.at(mates.length > 1 ? 1 : 0)?.begin('seek'); // og en klem
      if (f.at(1.0)) { if (mates.length > 2) f.think('skip1', '“All of us!”', 2.2); else if (!mates.length) f.think('skip2', '“I am alone.”', 2.2); else f.think('skip3', '“We are not all here.”', 2.4); }
    } },
    // Ryggene deres, side om side, og skipet foran dere.
    { long: 5, go(f) {
      const { game } = f;
      const { pod, friends } = game.quest;
      const [x, z] = near(game.bane, pod.position, 11, 0.8);
      const way = Math.atan2(pod.position.x - x, pod.position.z - z);
      const [s, c] = [Math.sin(way), Math.cos(way)];
      for (const m of friends?.mates ?? []) m.chimp.root.visible = false;
      const row = [null, ...(friends?.ids ?? [])];
      f.outs = row.map((id, i) => { const side = (i - (row.length - 1) / 2) * 1.05; return f.hero({ x: x + 2.9 * s - side * c, z: z + 2.9 * c + side * s, heading: way, who: FRIENDS[id] }); });
      f.stand(x, z, pod.position, -0.02);
    }, play(f, t, delta) {
      for (const [i, h] of f.outs.entries()) {
        if (!h) continue;
        const next = f.outs[i ? 0 : 1];
        h.to = next && t > 2.4 && t < 4.2 ? next.at(0, 0.7, 0) : f.game.quest.pod.position; // dere ser på hverandre
        h.pose(delta, { mood: 'happy' });
      } if (f.at(0.8)) f.think('skip4', '“That ship can\ntake us home.”', 2.8);
    } },
  ],
};

// Øya langt ute, med et lys som blinker.
function isle(x, z) {
  const group = new THREE.Group();
  const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#5b5550', fog: false }));
  rock.scale.set(26, 7, 6);
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = c.getContext('2d');
  const glow = pen.createRadialGradient(32, 32, 1, 32, 32, 31);
  glow.addColorStop(0, '#fff'); glow.addColorStop(0.2, '#ffd08a'); glow.addColorStop(1, 'rgba(255,150,60,0)');
  pen.fillStyle = glow; pen.fillRect(0, 0, 64, 64);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  lamp.scale.setScalar(11);
  lamp.position.set(4, 9, 0);
  group.add(rock, lamp);
  group.position.set(x, -0.5, z);
  group.userData.lamp = lamp;
  return group;
}

export const hasFilm = (key) => key in FILMS;

export class Between extends Cuts {
  constructor(game, key, done) {
    super(game, FILMS[key], done, { clear: true });
    this.waited = 0;
  }

  get mood() { return { tension: 0.1, hunted: false }; }

  // Mørkt til apene er hentet.
  ready(delta) {
    const { fakes, chapter, fight, friends } = this.game.quest;
    this.waited += delta;
    if (this.waited > PATIENCE) return true;
    if (this.file === undefined) return false;
    if (fakes) return Boolean(fakes.file);
    if (chapter?.rooms) return chapter.rooms.every((r) => r.booths.every((b) => b.ape));
    if (fight?.offering) return Boolean(fight.offering.kiki);
    return !friends?.ids?.length || friends.mates.length > 0;
  }

  dispose() { this.ship?.dispose(); super.dispose(); }
}
