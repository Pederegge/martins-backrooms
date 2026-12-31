// De små som kommer opp av sanden rundt bossene mens dere slåss. De er samme skapning som bossen der det går, bare små, og ett slag er nok.
// Hvem som får hvem, og hvor ofte, står som brood hos bossene i BOSSES i verden/lett.js.
import { KINDS } from './monster.js';

const SMALL = { health: 1, own: true, hold: 0.95, // hold: de er små, men skal ikke stå helt oppi ansiktet ditt
  choices: { walk: 1.6, chase: 2.0, sight: 30, memory: 30, reach: 0.9 } };
const GROWS = 0.6; // når bossen er rasende, kommer de så mye oftere
const NEAR = 2.4;   // nærmere deg enn dette kommer ingen opp, i meter
const RING = [1.2, 2.6]; // så langt fra bossen kommer de opp, i meter

Object.assign(KINDS, {
  smaastein: { ...SMALL, figure: 'golem', size: 0.52, pitch: 1.1, glow: { Glød: [1, 0.42, 0.07] }, tricks: ['smaahogg', 'smaahopp'], stride: { Gå: 0.7, Løp: 1.8 } },
  smaabamse: { ...SMALL, figure: 'bamse', size: 1.05, pitch: 1.5, tint: { Kropp: [1.25, 0.62, 0.22], Råtten: [1.35, 1.15, 0.95] }, glow: { RåttenØyne: [1.6, 0.12, 0.05] }, rots: { wait: 0.2, long: 1.5 }, tricks: ['smaaklem', 'smaasprett'], stride: { Gå: 0.5, Løp: 0.6 } },
  smaaedderkopp: { ...SMALL, figure: 'edderkopp', size: 0.6, pitch: 1.7, tricks: ['smaahogg', 'smaahopp'], stride: { Gå: 0.9, Løp: 2.8 } },
  smaaorm: { ...SMALL, figure: 'orm', size: 0.55, pitch: 1.2, droop: 0.75, tricks: ['smaahogg', 'smaagrav'], stride: { Gå: 0.9, Løp: 1.7 } },
  smaakrabbe: { ...SMALL, figure: 'krabbe', shell: true, size: 0.44, pitch: 1.6, tint: { Kropp: [0.5, 0.5, 0.5], Panser: [0.5, 0.5, 0.5] }, glow: { Glød: [0.35, 1.0, 0.85] }, tricks: ['smaahogg', 'smaaloep'], stride: { Gå: 0.8, Løp: 2.2 } },
  smaaflaggermus: { ...SMALL, figure: 'flaggermus', hold: 1.35, size: 0.38, pitch: 1.9, tint: { Kropp: [0.42, 0.22, 0.24] }, glow: { Glød: [0.95, 1.0, 0.25] }, tricks: ['smaahogg', 'smaastup'], stride: { Gå: 1.4, Løp: 2.6 } },
});

export const LITTLE = new Set(['golem', 'bamse', 'edderkopp', 'orm', 'krabbe', 'flaggermus']); // kroppene alle monstrene må kunne, og ikke bare det ene som er boss

export class Brood {
  constructor(game) { this.game = game; this.stop(); }

  // how er { kind, first, every, most }: hvem de er, sekunder før de første, sekunder mellom hver gang, hvor mange som kan være oppe samtidig, og spare: hvor mange som kan stå igjen når de neste kommer.
  begin(how) { Object.assign(this, { how: how ?? null, wait: how?.first ?? 0, told: false }); this.game.nest = null; }

  stop() { this.how = null; this.game.nest = null; }

  // boss er der de kommer opp: { x, z, angry }. Uten en boss kommer ingen.
  update(delta, boss) {
    const { how, game } = this;
    if (!how || !boss) return;
    if (game.nest) Object.assign(game.nest, { x: boss.x, z: boss.z });
    const up = game.monsters.filter((m) => m.name === how.kind && m.away <= 0).length + game.queue.filter((k) => k === how.kind).length;
    // Tiden går først når de forrige er slått, så du får en pause. Er dere flere, kan det stå igjen en for hver venn.
    if (up > (how.spare ?? 0)) return;
    this.wait -= delta;
    if (this.wait > 0 || game.trip || game.scare) return;
    this.wait = how.every * (boss.angry ? GROWS : 1);
    game.nest = { kind: how.kind, x: boss.x, z: boss.z, near: NEAR, ring: [boss.wide + RING[0], boss.wide + RING[1]] };
    game.queue.push(...Array(how.most - up).fill(how.kind));
    game.crowd.onDust({ x: boss.x, z: boss.z }, 2);
    game.flat('hyl3', 0.5);
    if (!this.told) { this.told = true; game.say('Little ones!', 2); }
  }
}
