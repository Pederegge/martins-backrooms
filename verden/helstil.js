// Alt du har på deg som én stil: apen, fargene, hatten fra veggen og tingene fra butikken. Leirbålet og den store butikken lagrer og henter de samme stilene.
import { chosenApe } from '../monstre/valgt.js';
import { choose, figureOf } from './figurer.js';
import { HATS, chooseHat, chosenHat, open } from './hatter.js';
import { owns, putOn, worn } from './oppgaver.js';
import { restyle, styled } from './stil.js';
import { furOf } from './varer.js';

const GOODS = { shophat: 'hat', suit: 'suit', face: 'face', hands: 'hands', buddy: 'buddy', trail: 'trail', blade: 'blade', medal: 'medal' };

// hat er hatten fra veggen, og shophat den fra butikken. Man har bare én av dem på.
export const whole = () => ({ ape: chosenApe(), ...styled(), hat: chosenHat(), ...Object.fromEntries(Object.entries(GOODS).map(([key, slot]) => [key, worn()[slot] ?? null])) });

export const strip = (slot) => { if (worn()[slot]) putOn(worn()[slot], false); };

// Tar på en stil. Det som mangler i den, er fra før det kunne lagres, og blir som det er. Det du ikke eier, hoppes over.
export function putWhole(game, look) {
  if (look.ape && look.ape !== chosenApe() && figureOf(look.ape)) choose(game, look.ape);
  const fur = furOf(look.mark);
  if (fur && !owns(fur.id)) look = { ...look, mark: null };
  restyle(Object.fromEntries(['fur', 'mark', 'paint', 'head', 'role'].filter((key) => key in look).map((key) => [key, look[key]])));
  if ('hat' in look && (!look.hat || HATS.some((h) => h.kind === look.hat && open(h)))) chooseHat(look.hat);
  for (const [key, slot] of Object.entries(GOODS)) {
    if (!(key in look)) continue;
    if (!look[key]) strip(slot); else if (owns(look[key])) putOn(look[key]);
  }
}
