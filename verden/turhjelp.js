// Hjelpen på turen opp i starten av historien: de bruene på toppen som ikke er med på turen, er stengt med greiner.
// Da er det bare én vei å gå, og den er lett å se. Når UFO-en kommer, bryter vennene seg gjennom greinene mot vest. Se oase.js og toppen.js.
import * as THREE from 'three';
import { Pile } from './ruinlys.js';
import { rollB as roll } from './smaatt.js';
import { DECKS, MAIN, STAIRS } from './toppkart.js';
import { bush } from './villbygg.js';
import { TOWER } from './villferd.js';

const TALL = 1.5;   // så høyt når greinene, i meter
// Der de andre bruene og stupeplanken begynner, fra midtdekket og paviljongen: [x0, z0, x1, z1, høyden].
const [CAMP, HALL] = [DECKS[1][4], DECKS[4][4]];
const SHUT = [
  [48.2, 57, 48.2, 59, CAMP], [63.8, 57, 63.8, 59, CAMP], [55, 64.8, 57, 64.8, CAMP],
  [48.2, 25, 48.2, 27, HALL], [63.8, 22, 63.8, 24, HALL], [63.8, 28, 63.8, 30.2, HALL],
];

const WEST = 3; // den vennene bryter seg gjennom

export class TourHelp {
  constructor({ bane, top }) {
    const { mats } = bane.scenery;
    const [rest, west] = [[new Pile(), new Pile()], [new Pile(), new Pile()]];
    for (const [n, [ax, az, bx, bz, h]] of SHUT.entries()) {
      const [wood, green] = n === WEST ? west : rest;
      const wall = { ax, az, bx, bz, lo: h - 0.5, hi: h + TALL };
      bane.raise(wall);
      if (n === WEST) this.open = () => { if (!this.gate) return; bane.raise(wall, true); for (const m of this.gate) m.visible = false; this.gate = null; };
      // To greiner i kryss, og løv og blomster foran.
      for (const [a, b] of [[0.15, 1.35], [1.35, 0.15]]) wood.rod([ax, h + a, az], [bx, h + b, bz], 0.06, [1.3, 1, 0.7], 7);
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7;
        bush(green, [ax + (bx - ax) * t, h + 0.15 + 0.9 * roll(n * 7 + i), az + (bz - az) * t], 0.8, 4, 8100 + n * 40 + i * 5, 1, i % 3 ? [0.9, 1.05, 0.55] : [1.3, 1.1, 1]);
      }
    }
    // Vennene står på den andre siden av kløfta. Her løper du ikke rett mot dem, men bort til brua.
    const [x0, x1, z0, , h] = DECKS[1];
    for (const [ax, bx] of [[x0, MAIN.x0], [MAIN.x1, x1]]) bane.raise({ ax, az: z0, bx, bz: z0, lo: h - 0.4, hi: h + 2.4 });
    // På denne turen hopper du ikke utfor trappa ved et uhell. Rekkverket er høyere enn det ser ut.
    for (const s of STAIRS) {
      const many = s.landing ? 1 : 4;
      const [x, z] = [s.x0 < TOWER.x && s.x1 < TOWER.x ? s.x0 : s.x1, s.z0 < TOWER.z && s.z1 < TOWER.z ? s.z0 : s.z1];
      for (let i = 0; i < many; i++) {
        const at = (a, b, k) => a + ((b - a) * (i + k)) / many;
        const [h, g] = [at(s.h0, s.h1, 0), at(s.h0, s.h1, 1)];
        const [lo, hi] = [Math.min(h, g) - 0.4, Math.max(h, g) + 2.4];
        if (s.landing || s.along === 'z') bane.raise({ ax: x, az: at(s.z0, s.z1, 0), bx: x, bz: at(s.z0, s.z1, 1), lo, hi });
        if (s.landing || s.along === 'x') bane.raise({ ax: at(s.x0, s.x1, 0), az: z, bx: at(s.x0, s.x1, 1), bz: z, lo, hi });
      }
    }
    const made = ([wood, green]) => [wood.mesh(mats.wood), green.mesh(mats.leaf)];
    this.gate = made(west);
    this.meshes = [...made(rest), ...this.gate];
    top.both.add(...this.meshes);
  }

  dispose() {
    for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); }
  }
}
