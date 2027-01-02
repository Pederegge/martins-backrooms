// Alt som kan samles, side for side, og premiene. Vil man ha noe mer i boka, er det bare å legge til en linje her. Sperren (sperre/boka.cjs) sier fra når noe i spillet mangler.
// name står under bildet, og hint er hjelpen du får når du mangler det. have svarer med hvor mange du har, og of er hvor mange det finnes.
// Bildene ligger i bilder/bokbilder-25.webp og lages med verktoy/bokbilder.cjs. Mangler et bilde, står det et spørsmålstegn der til det er laget.
import { FRIENDS } from './apeliv.js';
import { PARTS } from './byggedeler.js';
import { BUILDING } from './bygging.js';
import { ADMIN } from './familie.js';
import { note, noted } from './funn.js';
import { HATS, open } from './hatter.js';
import { FEATS, LOCKS, earned } from './laaser.js';
import { PLACES, wayTo } from './lagret.js';
import { BOSSES, DUEL_NAME, ORDER } from './lett.js';
import { MEMORIES } from './minne.js';
import { foundIn } from './nuggets.js';
import { hasPlace, owns } from './oppgaver.js';
import { NUGGETS, WORLDS } from './skjult.js';
import { CUPS as STEPS, METALS, idsOf, shineOf, tierOf } from './pokaler.js';
import { topOf } from './toppliste.js';
import { CREW, GOODS, PACKS, PETSTUFF, SHELF, STORY } from './varer.js';
import { GOLD, goldFound } from './villfunn.js';
import { SKILLS } from '../monstre/evner.js';

const once = (id, name, hint, more = {}) => ({ id, name, hint, of: 1, have: () => Number(noted(id)), ...more });
// Det som ligger flere steder. Hver av dem skrives ned for seg, som skatt-perle-0. Kom du videre før boka fantes, har du dem alle.
const several = (id, of, name, hint, after) => {
  const each = Array.from({ length: of }, (_, i) => `${id}-${i}`);
  return { id, name, hint, of, each, have: () => (after && hasPlace(after) ? of : each.filter(noted).length) };
};
// Ting på samme side i boka har samme part, og den er overskriften. Uten part står navnet på fanen der.
const part = (title, items) => items.map((i) => ({ ...i, part: title }));

const FOES = [
  ['vanlig', 'The thin one', 'It walks the yellow rooms.'], ['liten', 'The creep', 'Small and fast. Try Gladiator.'], ['stor', 'The big one', 'It sees you from far away.'],
  ['sag', 'The saw', 'You hear it before you see it.'], ['kriger', 'The warrior', 'It waits in the arena.'], ['boddel', 'The executioner', 'He waits in the arena. Take his sword.'], ['mester', 'The champion', 'The last fight. Protect Pip.'], ['skjold', 'The shield', 'Block it. Then strike.'],
  ['kryper', 'The crawler', 'Fastest of them all.'], ['hornet', 'The horned', 'Break the bones it wears.'], ['spytter', 'The spitter', 'Hit its spit back.'],
  ['kjempe', 'The giant', 'It comes late in Gladiator.'], ['mutant', 'The mutant', 'It waves like a friend.'], ['sagmann', 'Sword-Saw', 'Gladiator, after wave 6.'], ['bueskytter', 'The bone archer', 'Hide behind a pillar. Gladiator, wave 6.'], ['pistolvakt', 'The plasma guard', 'It wears your shield down.'], ['lavakaster', 'The lava thrower', 'Keep moving. The shield will not help.'], ['rakettbamse', 'The rocket teddy', 'Hit the rocket back.'], ['ildmaker', 'The Fire Maker', 'Circle around the flames. Hit the tank.'],
  ['bamsejeger', 'The rotten teddy', 'It waves when the sun goes down.'], ['kopi', 'The mimic', 'It looks like your friend.'], ['vakt', 'The guard', 'Bonk one on the island.'], ['miniboss', 'The gunner', 'He shoots in the arena.'], ['aal', 'The deep eel', 'Take all the pearls. Then swim!', { wide: true }],
];
// Pokalen er din for alltid, også når runden faller ut av lista over de fem beste. De beste rundene fra før pokalene kom i tre trinn, teller også.
function cupsOf(key) {
  const steps = STEPS[key];
  const rows = topOf(key);
  const best = Math.max(0, ...steps.map(([, good], n) => (rows.some(good) || (!n && key === 'monsteret' && noted('pokal-gjemsel')) ? n + 1 : 0)));
  if (best > tierOf(key)) note(...idsOf(key).slice(0, best));
  return tierOf(key);
}
const CUPS = { gladiator: 'Gladiator', duell: DUEL_NAME, overlev: 'Build to survive', kokos: 'Coconut throw', mester: 'Championship', ting: 'Be a statue', monsteret: 'Be the monster', romning: 'Escape', uendelig: 'Endless halls', bossjakt: 'Boss rush', ettliv: 'One life', tennis: 'Treetop Tennis', brawl: 'Alley Apes', frukt: 'Hungry Bo', klatre: 'Kiki Up', loype: 'Vine Dash', loype2: 'Sky Dash' };
// One life er byttet ut med Sandbox. Den som kom hjem med ett liv, har pokalen sin fortsatt, og ingen andre blir bedt om å ta den.
const oneLife = () => noted('pokal-ettliv') || topOf('ettliv').some(STEPS.ettliv[0][1]);
const KEPT = { scarf: ["Bo's scarf", 'Look on the ground in the ruined city.'], flower: ["Kiki's flower", 'She lost it in the yellow rooms.'], glasses: ["Pip's glasses", 'Follow the path by the crooked houses.'], radio: ['The radio', 'Pip uses it on the island.'], door: ['The last memory', 'Set Kiki free in the arena.', { wide: true }] };
const SPOTS = { krone: ['Above the trees', 'Finish the story. Then climb the giant tree in the big jungle.'], tretopp: ['The treetops', 'Finish the story. Then look behind a wrong picture.'], klosser: ['The blocks', 'Finish the story. Then look behind a wrong picture.'], lava: ['The smelter', 'Finish the story. Then look on the spaceship.'], kjokken: ['The giant kitchen', 'Finish the story. Then look in the smallest crooked house.'], takene: ['The rooftops', 'Finish the story. Then climb to the top of the car park in the ruined city.'], maane: ['The moon', 'Finish the story. Then find the hidden room by the copies.'], jungel: ['The big jungle', 'The green light in the lobby.'] };
const ROOMS = { 'martins-kart': 'Yellow rooms', havet: 'The sea', bum: 'Crooked houses', ruinbyen: 'Ruined city', oya: 'The island', romskip: 'The spaceship', tretopp: 'The treetops', klosser: 'The blocks', lava: 'The smelter', kjokken: 'The giant kitchen', takene: 'The rooftops', maane: 'The moon' };
const ANIMALS = { kapybara: ['Capybara', 'Pet one by the lagoon.'], skilpadde: ['Turtle', 'Pet one on the sand.'], frosk: ['Frog', 'Sneak up on one by the water.'], noodle: ['Noodle', 'Pet him when he swims by.'] };
// Bildene av spillene er tatt inne i dem.
const GAMES = Object.entries(LOCKS).filter(([key]) => !['krone', 'garderobe'].includes(key)).map(([key, { name, hint }]) => ({ id: `spill-${key}`, name, hint: `${hint}.`, lock: key, wide: true, of: 1, have: () => Number(earned(key)) }));
const POWERS = Object.entries(SKILLS).map(([id, s]) => once(`evne-${id}`, s.name, 'Find its card. Then use it.'));

// Vennene som er i historien. Momo er på vei ut, og er derfor ikke med.
const PALS = FRIENDS.filter((f) => f.name !== 'Momo').map((f) => once(`venn-${f.name}`, f.name, `Bring ${f.name} home.`));

export const CHAPTERS = [
  { key: 'monstre', name: 'MONSTERS', colour: '#c8402f', items: [
    ...FOES.map(([kind, ...rest]) => once(`monster-${kind}`, ...rest)),
    ...part('BOSSES', BOSSES.order.map((b) => once(`monster-${b.kind}`, b.name, `Boss number ${BOSSES.order.indexOf(b) + 1} in Boss rush.`))),
  ] },
  { key: 'steder', name: 'PLACES', colour: '#2f7fb8', wide: true, items: [
    ...ORDER.filter((key) => PLACES[key]).map((key) => once(`sted-${key}`, PLACES[key], 'Play the story.', { have: () => Number(noted(`sted-${key}`) || hasPlace(key)) })),
    ...Object.entries(SPOTS).map(([key, [name, hint]]) => once(`sted-${key}`, name, hint)),
  ] },
  { key: 'gull', name: 'GOLD', colour: '#c98a12', items: [
    ...Object.keys(ROOMS).map((key) => ({ id: `gull-${key}`, name: ROOMS[key], hint: key in SPOTS ? 'Fill the treasure chest there. Finish the story first.' : 'Look high up and in dark corners.', icon: 'nugget', of: NUGGETS[key] ?? 0, have: () => foundIn(key) })),
    { id: 'gull-jungel', name: 'The big jungle', hint: 'Hidden all over the jungle.', icon: 'jungelgull', of: GOLD, have: goldFound },
    ...part('TREASURES', [
      several('skatt-bit', 4, 'The broken key', 'Four pieces in the yellow rooms.', 'havet'), several('skatt-perle', 5, 'The pearls', 'The deep eels sleep on them.', 'bum'),
      once('skatt-kjerne', 'The power core', 'Look in the crooked houses.', { have: () => Number(noted('skatt-kjerne') || hasPlace('ruinbyen')) }), several('skatt-nokkel', 3, 'The gate keys', 'One for each gate on the island.', 'kopiene'),
      several('skatt-celle', 2, 'Power cells', 'The pod on the spaceship needs them.'), once('skatt-kassett', 'The game tape', 'In a safe crooked house.'), once('skatt-gullnott', 'The golden coconut', 'Far out in the ruined city.'), once('skatt-etasje', 'The deep coconut', 'Endless halls hide one on every floor.', { icon: 'skatt-gullnott' }),
    ]),
  ] },
  { key: 'venner', name: 'FRIENDS', colour: '#d0568a', items: [
    ...PALS, { id: 'venn-max', name: 'Max', hint: 'Pick him in the treetops after the story.', of: 1, have: () => Number(owns('max')) },
    // Den som hentes i arenaen etterpå, teller også.
    once('venn-alle', 'All together', 'Bring every friend home.', { have: () => Number(noted('venn-alle') || PALS.every((p) => p.have())) }),
    ...[...MEMORIES.filter((kind) => KEPT[kind]), 'radio'].map((kind) => once(`minne-${kind}`, KEPT[kind]?.[0] ?? 'A memory', KEPT[kind]?.[1] ?? 'Something a friend has lost.', KEPT[kind]?.[2])),
  ] },
  { key: 'utstyr', name: 'GEAR', colour: '#5f6f86', items: [
    ...part('WEAPONS', [
      once('utstyr-sverd', 'The sword', 'Take it in the arena, or pull it out in Gladiator.'), once('utstyr-snurr', 'Spin attack', 'A sword with 2 parts.'), once('utstyr-lyn', 'Lightning', 'A sword with 4 parts.'),
      once('utstyr-pistol', 'The blaster', 'Take it in the arena.'), once('utstyr-ild', 'Fire ammo', 'Monsters drop it when you have the blaster. It keeps burning.'), once('utstyr-strom', 'Shock ammo', 'Monsters drop it when you have the blaster. It jumps to the next one.'), once('utstyr-syre', 'Acid ammo', 'Monsters drop it when you have the blaster. It eats armour.'), once('utstyr-bue', 'The bow', 'Sometimes it lies in the story.'), once('utstyr-bazooka', 'The bazooka', 'It is on the raft in the storm.'),
      once('utstyr-spyd', 'The spear', 'Warriors drop it.'), ...(ADMIN || noted('utstyr-hammer') ? [once('utstyr-hammer', 'Ban hammer', 'Walk through the mirror.')] : []), once('utstyr-ror', 'Iron pipe', 'It stands in the ruined city.'),
      once('utstyr-stein', 'The rock', 'Throw one in the ruined city.'), once('utstyr-kokos', 'The coconut', 'Throw one on the island.'), once('utstyr-klubbe', 'Stone club', BUILDING ? 'Hit a tree in the jungle.' : 'Hold it in Build to survive.'),
      once('utstyr-bambusbue', 'Leaf bow', 'Shoot it in Build to survive.'), once('utstyr-steinspyd', 'Stone spear', 'Pick it in Build to survive.'),
    ]),
    ...part('SHIELDS', [
      once('utstyr-skjold1', 'Wood shield', 'Gladiator, after wave 2.'), once('utstyr-skjold2', 'Iron shield', 'Gladiator, after wave 4.'), once('utstyr-skjold3', 'Steel shield', 'Gladiator, after wave 7.'),
      once('utstyr-skjold4', 'Holy shield', 'Gladiator, after wave 9.'), once('utstyr-busk', 'Leaf cover', 'Hide under it on the island.'),
    ]),
    ...part('POWERS', POWERS),
  ] },
  { key: 'jungel', name: 'JUNGLE', colour: '#2f8a4a', items: [
    ...part('ANIMALS', Object.entries(ANIMALS).map(([kind, [name, hint]]) => once(`dyr-${kind}`, name, hint))),
    ...part('BUILD', PARTS.filter((p) => !p.pack && (BUILDING || noted(`del-${p.kind}`))).map((p) => once(`del-${p.kind}`, p.name, p.need ? `Find ${p.need} golden coconuts. Then build it.` : 'Build it in the big jungle.'))),
  ] },
  { key: 'spill', name: 'GAMES', colour: '#b5562c', items: GAMES },
  { key: 'klar', name: 'CLOTHES', colour: '#8456c4', pale: true, items: [
    ...HATS.map((h) => ({ id: `hatt-${h.kind}`, name: `${h.kind[0].toUpperCase()}${h.kind.slice(1)} hat`, hint: `Find ${h.needs} gold nuggets.`, of: 1, have: () => Number(open(h)) })),
    ...SHELF.map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `${g.price} points in the shop.`, of: 1, have: () => Number(owns(g.id)) })),
    ...part('STORY PRIZES', STORY.map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `${wayTo(g)}.`, of: 1, have: () => Number(owns(g.id)) }))),
    ...part('FROM THE BASKET', CREW.map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `Fill ${g.crew === 1 ? 'the basket' : `${g.crew} baskets`} with friends, or with the apes.`, of: 1, have: () => Number(owns(g.id)) }))),
    ...part('TREASURE CHESTS', GOODS.filter((g) => g.chest).map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `Open the chest in ${WORLDS[g.chest]}.`, of: 1, have: () => Number(owns(g.id)) }))),
    ...part('FOR YOUR PET', PETSTUFF.map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: g.price ? `${g.price} points in the shop, when you have a pet.` : 'Your pet can find it in the big jungle.', of: 1, have: () => Number(owns(g.id)) }))),
    // Alt i pakkene fra butikken, med byggedelene.
    ...PACKS.flatMap((pack) => part(pack.name.toUpperCase(), [
      ...GOODS.filter((g) => g.pack === pack.id && !['hat', 'build'].includes(g.slot)).map((g) => ({ id: `ting-${g.id}`, name: g.name, hint: `${g.price} points in the shop.`, of: 1, have: () => Number(owns(g.id)) })),
      ...PARTS.filter((p) => p.pack === pack.id && (BUILDING || noted(`del-${p.kind}`))).map((p) => once(`del-${p.kind}`, p.name, 'Get the building parts in the shop. Then build it in the jungle.')),
    ])),
  ] },
  { key: 'pokaler', name: 'TROPHIES', colour: '#3f8f4f', items: [...Object.keys(STEPS).filter((key) => key !== 'ettliv' || oneLife()).map((key) => ({
    id: `pokal-${key}`, name: CUPS[key], icon: 'pokal', lock: key, of: STEPS[key].length, each: idsOf(key), have: () => cupsOf(key),
    get tier() { return shineOf(key); },
    get hint() { const n = Math.min(tierOf(key), STEPS[key].length - 1); return STEPS[key].length > 1 ? `${METALS[n].name}: ${STEPS[key][n][0]}.` : `${STEPS[key][n][0]}.`; },
  })), ...part('BADGES', Object.entries(FEATS).map(([key, { name, hint, icon }]) => once(`merke-${key}`, name, `${hint}.`, { icon })))] },
];

export const ALL = CHAPTERS.flatMap((c) => c.items);
export const TOTAL = ALL.reduce((n, i) => n + i.of, 0);
export const countOf = (chapter) => chapter.items.reduce((n, i) => n + Math.min(i.of, i.have()), 0);
export const sizeOf = (chapter) => chapter.items.reduce((n, i) => n + i.of, 0);
// Alt som kan skrives ned: tingene, og hver av dem det er flere av.
export const KNOWN = new Set(['pokal-ettliv', ...ALL.flatMap((i) => [i.id, ...(i.each ?? [])])]);
export const countAll = () => CHAPTERS.reduce((n, c) => n + countOf(c), 0);

// Premiene er tingene i varer.js med book. Er alt samlet, blir selve boka av gull.
export const PRIZES = GOODS.filter((g) => g.book).sort((a, b) => a.book - b.book);

// Bildene som trengs. Nuggetene deler ett bilde, og det gjør pokalene også.
export const ICONS = [...new Set([...ALL.map((i) => i.icon ?? i.id), ...PRIZES.map((p) => `ting-${p.id}`)])];
