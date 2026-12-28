// UFO-en kommer. Du ser det utenfra: de tre kommer løpende ned fra brua til bålet, og noe svært glir inn over trærne. Så ser du dem fra brua,
// bitte små under skipet. De står ved bålet hele tiden, og der er de når du er i paviljongen igjen. Da løper de mot deg, se toppen.js.
import * as THREE from 'three';
import { FRIENDS } from './apeliv.js';
import { FilmSound } from './filmspraak.js';
import { evenLight } from './helt.js';
import { Cuts } from './klipp.js';
import { keyed, portrait } from './naerbilde.js';

const FIRE = evenLight([0.26, 0.24, 0.26], [0.3, 0.32, 0.34], [0.14, 0.07, 0.02]);
const GREEN = evenLight([0.22, 0.34, 0.3], [0.3, 0.5, 0.42], [0.05, 0.06, 0.05]);
const RAY = keyed(2.6, [0.26, 0.5, 0.4], [0.2, 0.25, 0.25], [0.1, 0.24, 0.18]);
const [SEES, UPS] = [2.6, 3.3];      // sekunder: de ser den, og de rekker hendene i været
const ENDS = { x: 56, z: 48.6 };     // enden av brua, der de kommer fra
const COMES = 1.7;                   // sekunder før de er framme ved bålet
const mix = THREE.MathUtils.lerp;
const V = (...a) => new THREE.Vector3(...a);
const spot = ({ chimp }) => ({ x: chimp.x, y: chimp.ground + 0.8, z: chimp.z });
const smooth = THREE.MathUtils.smoothstep;
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // korteste vei rundt

// fires er der de sitter, hall er enden av brua, og floor høyden der man går.
const shots = (raid, { fires, floor, deck, near }) => {
  const over = (t, f, come) => {
    raid.ufo.update(t, { spot: raid.spot, ground: deck, come, beam: 0, head: f.game.head, up: raid.up });
    raid.chapter.top.update(f.delta);
  };
  const come = (t) => mix(0.35, 1, smooth(t, -1, 7)); // resten av veien fra fjellene
  const around = (f, light) => fires.map(([x, z], i) => f.hero({ x, z, y: deck, heading: Math.atan2(52.8 - x, 52.4 - z), who: FRIENDS[i], light, legs: true }));
  return [
    // Fra taket av skogen: noe lyser over fjellene, og så kommer det mot deg.
    { long: 5, still: true, go(f) {
      f.stand(57, 44, { x: 44, z: -60 }, 0.06);
      f.raise(deck + 11);
      f.flies({ speed: 1.6, rise: 0.5, turn: 2, bank: 1.5 });
      f.audio = new FilmSound(f.game.sound);
      f.game.sound.once('ufo');
    }, play(f, t, delta) {
      f.delta = delta;
      over(t, f, 0.04 + 0.5 * smooth(t, -0.5, 6.5));
      f.audio.update(delta, { drone: 0.5 * smooth(t, 0, 3), rise: 0.3 * smooth(t, 2, 5) });
      if (f.at(3.4)) f.game.shudder?.(0.2, 900);
    } },
    { long: 4.4, go(f) {
      f.pals = around(f, FIRE);
      f.stand(near.x, near.z, { x: 52.6, z: 50.6 }, 0.26);
      f.raise(deck + 1.15);
    }, play(f, t, delta) {
      f.delta = delta;
      over(t + 5, f, come(t));
      const ship = V(raid.spot.x, deck + 14, raid.spot.y);
      for (const [i, h] of f.pals.entries()) {
        if (!h) continue;
        const saw = t > SEES + 0.25 * i;
        const run = Math.min(1, (t + 0.6 - 0.25 * i) / COMES);
        Object.assign(h.chimp, { x: mix(ENDS.x, h.x, Math.max(0, run)), z: mix(ENDS.z, h.z, Math.max(0, run)) });
        if (run >= 1) h.chimp.heading = h.heading + turn(Math.atan2(56 - h.x, 42 - h.z) - h.heading) * smooth(t, COMES, SEES); // de ser tilbake mot brua
        else h.chimp.heading = Math.atan2(h.x - ENDS.x, h.z - ENDS.z);
        h.to = saw ? ship : V(56, deck + 3, 36);
        const shock = 0.12 * Math.exp(-(((t - SEES - 0.25 * i - 0.1) / 0.14) ** 2));
        h.pose(delta, { high: shock + 0.01 * Math.sin(t * 2 + i), moving: run < 1, mood: saw ? 'horror' : 'scared', hands: saw && t > UPS + 0.2 * i ? { L: h.at(0.34, 0.95, 0.2), R: h.at(-0.34, 0.95, 0.2) } : null });
      }
      if (f.at(SEES + 0.3) && f.pals[2]) f.hear('sjimp-skrik2', spot(f.pals[2]), 1.4, 14);
      f.audio.update(delta, { drone: 0.3 + 0.6 * smooth(t, 0, 5), rise: 0.7 * smooth(t, 1, 5.4), pulse: t > SEES ? 1.6 : 0 });
    } },
    // Kiki, med lyset fra skipet i ansiktet. Hun ser det, og så ser hun etter deg.
    portrait({ long: 2.6, far: [0.95], turn: 20, side: 0.12, who(f) {
      f.pals = around(f, RAY);
      for (const h of f.pals) if (h) h.chimp.heading = Math.atan2(56 - h.x, 42 - h.z);
      return f.pals[1];
    }, beats: [
      [0, { mood: 'scared', to: () => V(raid.spot.x, deck + 14, raid.spot.y) }],
      [0.8, { mood: 'horror' }],
      [1.4, { to: () => V(56, floor(38) + 1, 38) }],
      [1.6, { mood: 'brave' }],
    ], play(f, t, delta) {
      f.delta = delta;
      over(9.4 + t, f, come(t + 4.4));
      for (const h of f.pals) if (h && h !== f.star) { h.to = V(raid.spot.x, deck + 14, raid.spot.y); h.pose(delta, { mood: 'horror' }); }
      f.audio.update(delta, { drone: 0.9, rise: 0.7 * (1 - smooth(t, 1, 2.4)), pulse: 1.6 });
    }, end(f) { f.audio.dispose(); f.audio = null; } }),
    // Fra brua, der du er: skipet fyller hele himmelen over dem.
    { long: 3.4, go(f) {
      f.pals = around(f, GREEN);
      f.stand(56.4, 47, { x: 52.8, z: 52.6 }, 0.24);
      f.raise(floor(47) + 0.8);
    }, play(f, t, delta) {
      f.delta = delta;
      over(12 + t, f, 1);
      for (const [i, h] of f.pals.entries()) {
        if (!h) continue;
        const saw = t > 1.1 + 0.2 * i; // først skipet, og så deg
        h.chimp.heading = h.heading + turn(Math.atan2(56 - h.x, 42 - h.z) - h.heading);
        h.to = saw ? V(56, floor(38) + 1, 38) : V(raid.spot.x, deck + 14, raid.spot.y);
        const s = 0.5 + 0.5 * Math.sin(t * 7 + 2 * i);
        h.pose(delta, { high: 0.05 * s, mood: 'horror', hands: { L: h.at(0.36, 0.85 + 0.2 * s, 0.3), R: h.at(-0.36, 1.05 - 0.2 * s, 0.3) } });
      }
      if (f.at(0.2) && f.pals[1]) f.hear('sjimp-rop', spot(f.pals[1]), 1.4, 12);
      if (f.at(0.6)) f.think('“ACE! RUN!”', 1.8);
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

  dispose() { if (this.over) return; super.dispose(); this.audio?.dispose(); for (const o of this.hid) o.visible = true; }
}
