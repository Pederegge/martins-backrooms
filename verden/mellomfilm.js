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
import { loadGuards } from './vakter.js';
import { Figure } from '../monstre/figur.js';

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
      if (f.at(0.6)) f.think('Where are we?', 1.8);
      if (f.at(3.6)) f.think('They have Kiki!', 1.8);
      if (f.at(6.0)) f.think('Hold on, Kiki!\nWe are coming!', 1.8);
    } },
    { long: 4.8, go(f) {
      f.ship.dispose();
      const { bane } = f.game;
      const at = gateOf(bane);
      f.stand(...near(bane, at, 6), at, 0.04);
      f.raise(bane.groundAt(at.x, at.z) - SEA + 1.4);
    }, play(f) { if (f.at(0.7)) f.think('The way to Kiki!\nIt needs 3 pearls.', 3); } },
  ],
  // Du tror du er hjemme, og at du har funnet Pip. Ingen av delene er sant.
  bum: [
    comesOut({ colour: 'gronn' }),
    { long: 4.2, go(f) { const { x, z } = f.start; f.stand(x, z, { x: x + 1, z: z + 10 }, 0.12); }, play(f) { if (f.at(0.8)) f.think('Sun! Are we home?', 2.4); } },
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
      if (f.at(3.6)) f.think('Pip? Is that you?', 2.4);
      if (f.at(8.4)) f.think('Our Pip would\nanswer us.', 2.6);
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
      if (f.at(1.2)) { f.hear('apeop-pip', radio.position, 1, 4); game.say('“Is anyone there?\nIt’s me, Pip!”', 2.7); }
      if (f.at(4.3)) { game.say('“I’m on an island.\nI’m scared.”', 2.7); }
      if (f.at(7.3)) { f.think('Pip! We are coming!', 1.8); note('minne-radio'); } // til samleboka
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
      if (f.at(1)) f.think('We need a boat.', 2.4);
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
      if (f.at(1.3)) f.think('Bo?', 1.6);
    } },
    { long: 6, go(f) {
      const { booths } = f.game.quest.chapter.rooms[0];
      const c = booths.reduce((s, b) => s.add(b.middle), new THREE.Vector3()).divideScalar(booths.length);
      f.stand(c.x, c.z + 7.4, c, -0.04);
    }, play(f, t, delta) {
      sits(f, delta);
      if (f.at(0.7)) f.think('And Bo? And Bo?', 2);
      if (f.at(3.2)) f.think('Which one is\nour friend?', 2.4);
    } },
  ],
  // Kiki er rett foran deg, og så drar de buret opp. Dere må slåss for henne.
  arena: [
    // Vaktene driver dere inn, side om side, med spydene i ryggen.
    { long: 5.4, go(f) {
      const { game } = f;
      const { x, z } = f.start;
      const heading = Math.atan2(f.start.forward.x, f.start.forward.z);
      const [s, c] = [Math.sin(heading), Math.cos(heading)];
      const y = game.bane.groundAt(x, z);
      f.back = { x: x - 1.6 * s, z: z - 1.6 * c };
      f.way = [s, c];
      f.outs = [null, ...(game.quest.fight.friends?.ids ?? [])].map((id, i) => f.hero({ x: x + [0, 1.15, -1][i] * c - 1.6 * s, z: z - [0, 1.15, -1][i] * s - 1.6 * c, y, heading, who: FRIENDS[id] }));
      f.stand(...near(game.bane, { x, z }, 4.2, heading + 0.25), { x, z }, 0.04);
      f.raise(y + 0.75);
      f.guards = [];
      loadGuards().then(({ f: file }) => {
        if (!f.back) return;
        for (const side of [-1.7, 0.1, 1.8]) {
          const g = new Figure(file, game.figureLight, { own: true });
          g.uniforms.uSkin.value = 0.6;
          g.uniforms.uAura?.value.set(0.018, 0.014, 0.013);
          Object.assign(g, { x: f.back.x + side * c - 1.5 * s, z: f.back.z - side * s - 1.5 * c });
          g.root.rotation.y = heading;
          g.play('Gå');
          game.world.group.add(g.root);
          f.guards.push(g);
        }
      }).catch((error) => { console.error(error); });
    }, play(f, t, delta) {
      for (const m of f.game.quest.fight.friends?.mates ?? []) m.chimp.root.visible = false; // de sitter klare til kampen
      const [s, c] = f.way;
      const gone = 1.7 * Math.min(1, t / 3.2); // de går inn, og stopper i lyset
      const walks = t < 3.2;
      for (const [i, h] of f.outs.entries()) {
        if (!h) continue;
        Object.assign(h.chimp, { x: h.x + gone * s, z: h.z + gone * c });
        if (!walks) h.to = new THREE.Vector3(h.x + 8 * s + 5 * Math.sin(t * 1.4 + i), h.y + 4.5, h.z + 8 * c);
        h.pose(delta, { moving: walks, mood: walks ? 'scared' : i === 1 ? 'brave' : 'horror' });
      }
      for (const g of f.guards) {
        g.root.position.set(g.x + gone * s, f.game.bane.groundAt(g.x, g.z), g.z + gone * c);
        if (!walks) g.play('Stå');
        g.update(delta, f.game.head);
      }
      if (walks && Math.floor(t / 0.5) !== Math.floor((t - delta) / 0.5)) f.hear('steg', f.back, 0.9, 6);
      if (f.at(0.2)) f.hear('metall', f.back, 0.9, 7);
      if (f.at(3.3)) { f.game.world.arena?.react('stor'); f.game.shudder?.(0.5, 400); }
    }, end(f) { f.back = null; for (const g of f.guards ?? []) g.dispose(); f.guards = []; } },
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
      if (t < 1.9) offering.high = 1.8; // etterpå drar kjettingen den opp av seg selv
      offering.update(delta);
      if (f.at(0.5)) f.hear('apeop-kiki', f.game.head, 1.2, 6);
      if (f.at(1.9)) f.think('They have Kiki!', 1.6);
      if (f.at(3.9)) f.think('We will get you down!', 2);
    } },
    { long: 3.4, go(f) {
      const at = middle(f.game.bane.things.find((t) => t.type === 'sverd'));
      f.stand(at.x + 0.3, at.z + 2.4, at, -0.12);
    }, play(f) { f.game.sword.root.visible = true; if (f.at(0.6)) f.think('A sword!', 2.2); } },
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
      if (f.at(1.0)) { if (mates.length > 2) f.think('All of us!', 2.2); else if (!mates.length) f.think('It is just us two.', 2.2); else f.think('We are not all here.', 2.4); }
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
      } if (f.at(0.8)) f.think('That ship can\ntake us home.', 2.8);
    } },
  ],
};

// Øya langt ute, med et lys som blinker.
const DEEP = 16; // så langt ned i havet går den
function isle(x, z) {
  const group = new THREE.Group();
  // Land som går ned i havet. Foten må langt under vannet, ellers svever øya over horisonten som et romskip.
  const [stone, leaf] = ['#7d7269', '#5a5b4c'].map((color) => new THREE.MeshBasicMaterial({ color, fog: false }));
  const hill = (px, wide, tall) => {
    const rock = new THREE.Mesh(new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), stone);
    const p = rock.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = 1 + 0.07 * Math.sin(p.getX(i) * 11 + px) + 0.05 * Math.sin(p.getX(i) * 23 + 2 * px); p.setY(i, p.getY(i) * n); }
    rock.scale.set(wide, tall + DEEP, wide * 0.4);
    rock.position.set(px, -DEEP, 0);
    group.add(rock);
  };
  hill(-9, 26, 9); hill(8, 22, 14); hill(20, 17, 6);
  // Palmer, så du ser at det er en øy.
  for (const [px, y, tall, lean] of [[-22, 2, 7, -0.2], [-16, 5, 8, 0.12], [-6, 7, 6, -0.1], [18, 6, 8, 0.2], [24, 2, 6, -0.12]]) {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.4, tall, 5).translate(0, tall / 2, 0), stone);
    trunk.position.set(px, y, 3); trunk.rotation.z = lean;
    for (let i = 0; i < 7; i++) {
      const frond = new THREE.Mesh(new THREE.ConeGeometry(0.75, 4.2, 4).translate(0, 2.1, 0), leaf);
      frond.position.y = tall; frond.scale.z = 0.3; frond.rotation.z = -2.1 + i * 0.7;
      trunk.add(frond);
    }
    group.add(trunk);
  }
  const c = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = c.getContext('2d');
  const glow = pen.createRadialGradient(32, 32, 1, 32, 32, 31);
  glow.addColorStop(0, '#fff'); glow.addColorStop(0.2, '#ffd08a'); glow.addColorStop(1, 'rgba(255,150,60,0)');
  pen.fillStyle = glow; pen.fillRect(0, 0, 64, 64);
  const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  lamp.scale.setScalar(11);
  lamp.position.set(9, 13.5, 4);
  group.add(lamp);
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
