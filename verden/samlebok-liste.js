// Alt som kan samles, side for side, og premiene. Vil man ha noe mer i boka, er det bare å legge til en linje her.
// name står under bildet, og hint er hjelpen du får når du mangler det. have svarer med hvor mange du har, og of er hvor mange det finnes.
// Bildene ligger i bilder/bokbilder.webp og lages med verktoy/bokbilder.cjs. Mangler et bilde, står det et spørsmålstegn der til det er laget.
import { FRIENDS } from './apeliv.js';
import { note, noted } from './funn.js';
import { HATS, open } from './hatter.js';
import { PLACES } from './lagret.js';
import { BOSSES, ORDER } from './lett.js';
import { MEMORIES } from './minne.js';
import { foundIn } from './nuggets.js';
import { hasPlace, owns } from './oppgaver.js';
import { NUGGETS } from './skjult.js';
import { topOf } from './toppliste.js';
import { GOODS } from './varer.js';
import { GOLD, goldFound } from './villfunn.js';
import { SKILLS } from '../monstre/evner.js';

const once = (id, name, hint, more = {}) => ({ id, name, hint, of: 1, have: () => Number(noted(id)), ...more });

const FOES = [
  ['vanlig', 'The thin one', 'It walks the yellow rooms.'], ['liten', 'The creep', 'Small and fast. Try Gladiator.'], ['stor', 'The big one', 'It sees you from far away.'],
  ['sag', 'The saw', 'You hear it before you see it.'], ['kriger', 'The warrior', 'It waits in the arena.'], ['skjold', 'The shield', 'Block it. Then strike.'],
  ['kryper', 'The crawler', 'Fastest of them all.'], ['hornet', 'The horned', 'Break the bones it wears.'], ['spytter', 'The spitter', 'Hit its spit back.'],
  ['kjempe', 'The giant', 'It comes late in Gladiator.'], ['mutant', 'The mutant', 'It waves like a friend.'], ['sagmann', 'Saw monster', 'Gladiator, after wave 6.'],
  ['kopi', 'The mimic', 'It looks like your friend.'],
];
const TROPHIES = {
  gladiator: ['Reach wave 5', (r) => r.wave >= 5], duell: ['Get 5 bonks in one round', (r) => r.score >= 5], overlev: ['Survive 3 nights', (r) => r.night >= 3],
  kokos: ['Hit 20 targets in one round', (r) => r.hits >= 20], ting: ['Get 60 points', (r) => r.score >= 60], monsteret: ['Catch 5 apes', (r) => r.caught >= 5],
  uendelig: ['Reach floor 4', (r) => r.floor >= 4], bossjakt: ['Beat 5 bosses in one run', (r) => r.beaten >= 5], gjemsel: ['Reach night 3', (r) => r.night >= 3],
  ettliv: ['Get home with one life', (r) => r.time > 0], tennis: ['Win a match on the TV', (r) => r.wins > 0], brawl: ['Win a fight on the TV', (r) => r.wins > 0],
};
const CUPS = { gladiator: 'Gladiator', duell: 'Golden Ape', overlev: 'Build to survive', kokos: 'Coconut throw', ting: 'Be a thing', monsteret: 'Be the monster', uendelig: 'Endless halls', bossjakt: 'Boss rush', gjemsel: 'Hide and seek', ettliv: 'One life', tennis: 'Treetop Tennis', brawl: 'Alley Apes' };
const KEPT = { scarf: ["Bo's scarf", 'He lost it in the yellow rooms.'], flower: ["Kiki's flower", 'Look for it in the sea.'], glasses: ["Pip's glasses", 'Look in the crooked houses.'], radio: ['The radio', 'Someone left it on a boat.'] };
const SPOTS = { tretopp: ['The treetops', 'A gold portal behind a wrong picture.'], klosser: ['The blocks', 'A gold portal behind a wrong picture.'], lava: ['The smelter', 'A gold portal on the spaceship.'], jungel: ['The big jungle', 'The green light in the lobby.'] };
const ROOMS = { 'martins-kart': 'Yellow rooms', havet: 'The sea', bum: 'Crooked houses', ruinbyen: 'Ruined city', oya: 'The island', romskip: 'The spaceship', tretopp: 'The treetops', klosser: 'The blocks', lava: 'The smelter' };
const POWERS = Object.entries(SKILLS).map(([id, s]) => once(`evne-${id}`, s.name, 'Find its card. Then use it.'));

// Vennene som er i historien. Momo er på vei ut, og er derfor ikke med.
const PALS = FRIENDS.filter((f) => f.name !== 'Momo').map((f) => once(`venn-${f.name}`, f.name, `Bring ${f.name} home.`));

export const CHAPTERS = [
  { key: 'monstre', name: 'MONSTERS', does: 'BEAT THEM', colour: '#c8402f', items: [
    ...FOES.map(([kind, name, hint]) => once(`monster-${kind}`, name, hint)),
    ...BOSSES.order.map((b) => once(`monster-${b.kind}`, b.name, `Boss number ${BOSSES.order.indexOf(b) + 1} in Boss rush.`, { boss: true })),
  ] },
  { key: 'steder', name: 'PLACES', does: 'FIND THEM', colour: '#2f7fb8', wide: true, items: [
    ...ORDER.filter((key) => PLACES[key]).map((key) => once(`sted-${key}`, PLACES[key], 'Play the story.', { have: () => Number(noted(`sted-${key}`) || hasPlace(key)) })),
    ...Object.entries(SPOTS).map(([key, [name, hint]]) => once(`sted-${key}`, name, hint)),
  ] },
  { key: 'gull', name: 'GOLD', does: 'LOOK UP HIGH', colour: '#c98a12', items: [
    ...Object.keys(ROOMS).map((key) => ({ id: `gull-${key}`, name: ROOMS[key], hint: key in SPOTS ? 'A secret world. Climb high.' : 'Look high up and in dark corners.', icon: 'nugget', of: NUGGETS[key] ?? 0, have: () => foundIn(key) })),
    { id: 'gull-jungel', name: 'The big jungle', hint: 'Hidden all over the jungle.', icon: 'jungelgull', of: GOLD, have: goldFound },
  ] },
  { key: 'utstyr', name: 'GEAR', does: 'USE IT ONCE', colour: '#5f6f86', items: [
    once('utstyr-sverd', 'The sword', 'Pull it out in Gladiator.'), once('utstyr-snurr', 'Spin attack', 'A sword with 2 parts.'), once('utstyr-lyn', 'Lightning', 'A sword with 4 parts.'),
    once('utstyr-pistol', 'The blaster', 'Take it in the arena.'), once('utstyr-skjold1', 'Wood shield', 'Gladiator, after wave 1.'), once('utstyr-skjold2', 'Iron shield', 'Gladiator, after wave 3.'),
    once('utstyr-skjold3', 'Steel shield', 'Gladiator, after wave 6.'), once('utstyr-skjold4', 'Holy shield', 'Gladiator, after wave 9.'), once('utstyr-bue', 'The bow', 'Sometimes it lies in the story.'),
    once('utstyr-bazooka', 'The bazooka', 'It is on the boat in the storm.'), once('utstyr-spyd', 'The spear', 'Warriors drop it.'), once('utstyr-hammer', 'Ban hammer', 'Walk through the mirror.'),
    ...POWERS,
  ] },
  { key: 'venner', name: 'FRIENDS', does: 'NOBODY GETS LEFT', colour: '#d0568a', items: [
    ...PALS, { id: 'venn-max', name: 'Max', hint: 'He waits in the lobby.', of: 1, have: () => Number(owns('max')) },
    // Den som hentes i arenaen etterpå, teller også.
    once('venn-alle', 'All together', 'Bring every friend home.', { have: () => Number(noted('venn-alle') || PALS.every((p) => p.have())) }),
    ...MEMORIES.map((kind) => once(`minne-${kind}`, KEPT[kind]?.[0] ?? 'A memory', KEPT[kind]?.[1] ?? 'Something a friend has lost.')),
  ] },
  { key: 'klar', name: 'CLOTHES', does: 'WEAR THEM', colour: '#8456c4', pale: true, items: [
    ...HATS.map((h) => ({ id: `hatt-${h.kind}`, name: `${h.kind[0].toUpperCase()}${h.kind.slice(1)} hat`, hint: `Find ${h.needs} gold nuggets.`, of: 1, have: () => Number(open(h)) })),
    ...GOODS.filter((g) => g.price && g.slot !== 'dog').map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `${g.price} points in the shop.`, of: 1, have: () => Number(owns(g.id)) })),
  ] },
  { key: 'pokaler', name: 'TROPHIES', does: 'WIN THEM', colour: '#3f8f4f', items: Object.entries(TROPHIES).map(([key, [hint, good]]) => once(`pokal-${key}`, CUPS[key], `${hint}.`, {
    // Pokalen er din for alltid, også når runden faller ut av lista over de fem beste.
    icon: 'pokal', lock: key, have: () => Number(noted(`pokal-${key}`) || (topOf(key).some(good) && (note(`pokal-${key}`), true))),
  })) },
];

export const ALL = CHAPTERS.flatMap((c) => c.items);
export const TOTAL = ALL.reduce((n, i) => n + i.of, 0);
export const countOf = (chapter) => chapter.items.reduce((n, i) => n + Math.min(i.of, i.have()), 0);
export const sizeOf = (chapter) => chapter.items.reduce((n, i) => n + i.of, 0);
export const countAll = () => CHAPTERS.reduce((n, c) => n + countOf(c), 0);

// Premiene er tingene i varer.js med book. Er alt samlet, blir selve boka av gull.
export const PRIZES = GOODS.filter((g) => g.book).sort((a, b) => a.book - b.book);

// Bildene som trengs. Nuggetene deler ett bilde, og det gjør pokalene også.
export const ICONS = [...new Set([...ALL.map((i) => i.icon ?? i.id), ...PRIZES.map((p) => `ting-${p.id}`)])];
