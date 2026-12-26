// De korte filmene når du kommer til en ny bane. Apen spør om det du selv lurer på: hvor er vi, hvem har vennene mine, og hva må jeg gjøre nå?
// Hver film har én ting som forandrer seg mellom vennene, og ender med det du skal lete etter. Hver av dem vises én gang, og alle kan hoppes over.
import * as THREE from 'three';
import { CELL, SEA } from './bane.js';
import { PrisonShip } from './fangeskip.js';
import * as look from './flater.js';
import { Cuts } from './klipp.js';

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

const FILMS = {
  // Du mister sporet av Kiki, men hun lever.
  havet: [
    { long: 8.2, go(f) {
      const { game } = f;
      const { x, z } = game.head;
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
    { long: 4.2, go(f) { const { x, z } = f.game.head; f.stand(x, z, { x: x + 1, z: z + 10 }, 0.12); }, play(f) { if (f.at(0.8)) f.think('bum1', '“Sun! Am I home?”', 2.4); } },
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
  // Fire Bo, og bare én av dem er vennen din.
  kopiene: [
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
      const { x, z } = game.head;
      const mates = game.quest.friends?.mates ?? [];
      f.stand(x, z, { x: x + game.forward.x, z: z + game.forward.z }, -0.1);
      const { forward: a } = game;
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
    { long: 4.4, go(f) {
      const { pod } = f.game.quest;
      f.stand(...near(f.game.bane, pod.position, 11, 0.8), pod.position, -0.02);
    }, play(f) { if (f.at(0.8)) f.think('skip4', '“That ship can\ntake us home.”', 2.8); } },
  ],
};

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
    if (fakes) return Boolean(fakes.file);
    if (chapter?.rooms) return chapter.rooms.every((r) => r.booths.every((b) => b.ape));
    if (fight?.offering) return Boolean(fight.offering.kiki);
    return !friends?.ids?.length || friends.mates.length > 0;
  }

  dispose() { this.ship?.dispose(); super.dispose(); }
}
