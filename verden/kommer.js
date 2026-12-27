// UFO-en kommer. Først ser du det utenfra: tre små aper rundt bålet, og noe svært som glir inn over trærne. Så løper de over brua, rett mot deg.
// Etterpå står du i paviljongen igjen, og de er på vei, se toppen.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { FilmSound } from './filmspraak.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';

const FIRE = evenLight([0.26, 0.24, 0.26], [0.3, 0.32, 0.34], [0.14, 0.07, 0.02]);
const GREEN = evenLight([0.22, 0.34, 0.3], [0.3, 0.5, 0.42], [0.05, 0.06, 0.05]);
const [SEES, UPS] = [2.3, 3.1];      // sekunder: de ser den, og de reiser seg
const RUN = 3.1;
const V = (...a) => new THREE.Vector3(...a);
const spot = ({ chimp }) => ({ x: chimp.x, y: chimp.ground + 0.8, z: chimp.z });
const smooth = THREE.MathUtils.smoothstep;

// fires er der de sitter, hall er enden av brua, og floor høyden der man går.
const shots = (raid, { fires, floor, deck, near }) => {
  const over = (t, f, come) => {
    raid.ufo.update(t, { spot: raid.spot, ground: deck, come, beam: 0, head: f.game.head, up: raid.up });
    raid.chapter.top.update(f.delta);
  };
  return [
    { long: 5.6, go(f) {
      f.audio = new FilmSound(f.game.sound);
      f.pals = fires.map(([x, z], i) => f.hero({ x, z, y: deck, heading: Math.atan2(52.8 - x, 52.4 - z), who: FRIENDS[i], light: FIRE, legs: true }));
      f.stand(near.x, near.z, { x: 54.5, z: 50 }, 0.16);
      f.raise(deck + 1.3);
    }, play(f, t, delta) {
      f.delta = delta;
      over(t + 0.6, f, smooth(t, -0.4, 5.2));
      const ship = V(raid.spot.x, deck + 14, raid.spot.y);
      for (const [i, h] of f.pals.entries()) {
        if (!h) continue;
        const saw = t > SEES + 0.25 * i;
        h.to = saw ? ship : V(52.8, deck + 0.4, 52.4);
        const shock = 0.12 * Math.exp(-(((t - SEES - 0.25 * i - 0.1) / 0.14) ** 2));
        h.pose(delta, { high: shock + 0.01 * Math.sin(t * 2 + i), mood: saw ? 'horror' : 'happy', hands: saw && t > UPS + 0.2 * i ? { L: h.at(0.34, 0.95, 0.2), R: h.at(-0.34, 0.95, 0.2) } : null });
      }
      if (f.at(0.1)) f.game.sound.once('ufo');
      if (f.at(SEES + 0.3) && f.pals[2]) f.hear('sjimp-skrik2', spot(f.pals[2]), 1.4, 14);
      if (f.at(3.4)) f.think('“ACE, RUN!”', 1.6);
      f.audio.update(delta, { drone: 0.3 + 0.6 * smooth(t, 0, 5), rise: 0.7 * smooth(t, 1, 5.4), pulse: t > SEES ? 1.6 : 0 });
    }, end(f) { f.audio.dispose(); } },
    { long: 3.4, go(f) {
      f.pals = [[-0.42, 47.4], [0.2, 45], [0.42, 46.4]].map(([side, z], i) => f.hero({ x: 56 + side, z, y: floor(z), heading: Math.PI, who: FRIENDS[i], light: GREEN, legs: true }));
      f.stand(56.25, 33.6, { x: 56, z: 44 }, 0.1);
      f.raise(floor(33.6) + 0.62);
    }, play(f, t, delta) {
      f.delta = delta;
      over(6.4 + t, f, 1);
      for (const [i, h] of f.pals.entries()) {
        if (!h) continue;
        h.chimp.z = h.z - RUN * [1, 0.94, 1.02][i] * t;
        h.y = floor(h.chimp.z);
        h.to = V(56, h.y + 0.8, 26);
        h.pose(delta, { moving: true, mood: 'horror' });
      }
      if (f.at(0.2) && f.pals[1]) f.hear('sjimp-rop', spot(f.pals[1]), 1.4, 12);
      for (const s of [0.3, 0.7, 1.1, 1.5, 1.9, 2.3, 2.7]) if (f.at(s)) { f.hear('steg', { x: 56, y: floor(38), z: 38 }, 0.9, 8); }
      if (f.at(1)) f.game.shudder?.(0.5, 1200);
    } },
  ];
};

export class ArriveFilm extends Cuts {
  constructor(raid, places, done) {
    const { game } = raid;
    super(game, shots(raid, places), done, { clear: true });
    this.hid = raid.mates.map((m) => m.chimp.root).filter((o) => o.visible);
    for (const o of this.hid) o.visible = false; // de er med i bildene i stedet
    game.sound.prepare('sjimp-skrik2', 'sjimp-rop', 'steg');
  }

  get mood() { return { tension: 0.6, hunted: false, theme: 'ufo' }; }

  dispose() { if (this.over) return; super.dispose(); for (const o of this.hid) o.visible = true; }
}
