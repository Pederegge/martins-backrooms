import { THEMES } from './tema.js';

// Hjertepulsen i APEduction. Hvert slag spilles i det øyeblikket det trengs, så musikken kan følge faren.
// danger går fra 0 (hvile) til 1 (jakt). Pulsen stiger fort og roer seg sakte, som et ordentlig hjerte.
// Hvert slag og hver basstone finnes i flere ulike opptak: [navn, antall].
const TAKES = { lub: 8, dub: 6, bom: 2, tom: 4, 'bass-a': 4, 'bass-c': 3, 'bass-g': 2, 'bass-f': 3, 'bass-bb': 2, 'bass-e': 2, 'bass-d': 2, 'bass-fis': 2, 'pauke-a': 3, 'pauke-e': 3, tikk: 3, takk: 3, rist: 4, 'bongo-h': 4, 'bongo-l': 4, 'bongo-d': 4, conga: 4, tumba: 4, kjempe: 4 };
const EXTRA = { stokk: 4, kloss: 3, kasse: 3, kant: 3, gong: 2, spark: 3, smekk: 3, hatt: 4, brems: 3, jern: 3 }; // trommer som bare modusene har, se skins i THEMES
const KIT = /^(spark|smekk|hatt|brems|jern)\d/; // trommesettet i Golden Ape ligger som mp3
const PAD = 0.2;
// Faren har fire trinn: hvile, uro, fare og jakt. Tempoet er fast på hvert trinn og skifter på taktstreken, så takten aldri vakler.
// Et trinn begynner når faren går over up, og slutter når den faller under down.
export const STEPS = [{ tempo: 77 }, { tempo: 84, up: 0.2, down: 0.17 }, { tempo: 94, up: 0.5, down: 0.42 }, { tempo: 108, up: 0.8, down: 0.68 }, { tempo: 120, up: Infinity, down: Infinity }];
const HUNT = 3;
const RUSH = 4; // det siste minuttet på klokka. Det slås på med rush, uansett hvor stor faren er
const LOUD = [0.55, 0.52, 0.45, 0.62, 0.72]; // litt tilbakeholdt før jakten, så den slår til når den kommer
// Basslinjen: fire takter i sekstendeler. Hver tone har [sted, tone, lengde, styrke].
// Når alt er rolig spilles bare tonene med styrke 1, resten kommer når faren øker.
// Den dunker på samme tone og løfter seg så vidt på slutten av taktene, så den blir et teppe man slutter å legge merke til.
const THROB = [[0, 'a', 2.4, 1], [3, 'a', 0.9, 0.75], [4, 'a', 2.4, 0.9], [7, 'a', 0.9, 0.7], [8, 'a', 2.4, 1], [11, 'a', 0.9, 0.75]];
const LIFT = [...THROB, [12, 'c', 1.7, 1], [14, 'c', 1.4, 0.85]];
const STAY = [...THROB, [12, 'a', 2.4, 0.9], [15, 'a', 0.8, 0.7]];
const TURN = [...THROB, [12, 'c', 1.7, 1], [14, 'g', 1.7, 1]];
const bars = (...list) => list.flatMap((bar, i) => bar.map(([step, ...rest]) => [i * 16 + step, ...rest]));
const FALL = [...THROB.slice(0, 4), [8, 'g', 2.4, 1], [12, 'e', 2.4, 0.9]];
const OPEN = [[0, 'a', 5, 1], [8, 'a', 2.4, 0.9], [14, 'g', 1.4, 0.8]];
const LINES = [bars(LIFT, STAY, LIFT, TURN), bars(STAY, LIFT, STAY, FALL), bars(OPEN, STAY, OPEN, TURN), bars(OPEN, LIFT, STAY, OPEN)];

// Fare: bassen går opp et halvt trinn i tredje takt. Jakt: tre, tre, to, om og om igjen, med nye akkorder i hver takt.
const up = (bar, tone) => bar.map(([step, , ...rest]) => [step, tone, ...rest]);
const up4 = (tones) => tones.flatMap((tone, i) => up(STAY, tone).map(([step, ...rest]) => [i * 16 + step, ...rest]));
const DANGER = up4(['a', 'a', 'bb', 'a']);
const drive = (tones) => tones.flatMap((tone, i) => [0, 3, 6, 8, 11, 14].map((step) => [i * 16 + step, tone, step % 8 ? 1.7 : 2.3, step % 8 ? 0.85 : 1]));
const CHASE = [drive(['a', 'a', 'f', 'g']), drive(['a', 'c', 'bb', 'e']), drive(['a', 'a', 'a', 'g'])];
const CLIMB = [drive(['a', 'a', 'bb', 'a']), drive(['a', 'f', 'bb', 'e'])]; // det siste minuttet

// Flukten hjem. Bassen følger akkordene i heltetemaet: a moll, F, C, G og så F, G, a moll, E. Når jorda kommer, går det over i A dur.
const FLIGHT = [drive(['a', 'f', 'c', 'g']), drive(['f', 'g', 'a', 'e'])];
const long = (tones) => tones.flatMap((tone, i) => [[i * 16, tone, 7, 1], [i * 16 + 8, tone, 5, 0.8], [i * 16 + 14, tone, 1.6, 0.7]]);
const EARTH = [long(['a', 'd', 'fis', 'e']), long(['d', 'e', 'a', 'a'])];

// Lobbyen: a moll, F, C og G, én takt hver, med luft mellom tonene.
const root = (tone, lead) => [[0, tone, 3, 1], [6, tone, 1, 0.7], [8, tone, 2.4, 0.9], [11, tone, 0.9, 0.65], [14, lead, 1.6, 0.8]];
const rest = (tone, lead) => [[0, tone, 6, 1], [10, tone, 2.4, 0.75], [14, lead, 1.6, 0.7]];
const walk = (tone, lead) => [[0, tone, 2.4, 1], [4, tone, 1, 0.65], [7, tone, 0.9, 0.7], [8, tone, 2.4, 0.9], [12, lead, 1.4, 0.75], [14, lead, 1.4, 0.7]];
const LOBBY = [root, rest, walk].map((play) => bars(play('a', 'g'), play('f', 'g'), play('c', 'a'), play('g', 'g')));

// Hendene: [trommen, styrke, hvilken runde den kommer inn i, så én strek per takt]. Hver takt er seksten tegn, 1 til 9 er hvor hardt det slås.
// Bongoene kommer alltid sist, så musikken har noe å vokse med. bongo-d er den lyse med dempet slag.
const WALK = [['tumba', 0.3, 0, '5.....3...4.....', '5.....3...4..3..'], ['conga', 0.24, 1, '......4.....4.5.', '..3...4.....5...']];
const CREEP = [['tumba', 0.4, 0, '7.....4.6.....4.', '7.....4.6...4.5.'], ['conga', 0.34, 0, '...4....5..4..5.', '...4..5....4.565'], ['bongo-d', 0.3, 1, '5.3.4.3.5.3.4.34', '5.3.4.3.5.343.45']];
const RUN = [['kjempe', 0.5, 0, '9.......6..6....', '9.......6..6..8.'], ['tumba', 0.46, 0, '..5..6....5..67.', '..5..6....5.6.78'], ['conga', 0.42, 0, '6..7..6.6..7..6.', '6..7..6.6..7.676'], ['bongo-h', 0.42, 1, '7.547.547.547.54', '7.547.547.545678'], ['bongo-l', 0.42, 1, '...7..6....7..7.', '...7..6....76...']];
const STORM = [['kjempe', 0.7, 0, '9.....6.8..7..7.', '9.....6.8..7.789'], ['tumba', 0.5, 0, '..6..7..6.6..7.6', '..6..7..6.6.6789'], ['conga', 0.46, 0, '7.67.67.7.67.67.', '7.67.67.7.676767'], ['bongo-h', 0.5, 0, '8.568.568.568.56', '8.568.5678567899'], ['bongo-l', 0.5, 0, '...8..7....8..7.', '...8..7....8....'], ['rist', 0.3, 0, '6464646464646464']];
const HANDS = 1.35; // hvor høyt hendene spiller
const late = (hands, name, round) => hands.map(([drum, level, from, ...bars]) => [drum, level, drum.startsWith(name) ? round : from, ...bars]);

// Frasene er skrevet til basslinjen og i tempoet til trinnet sitt, så hver av dem hører hjemme på ett sted i de fire taktene: [navn, sted, styrke].
// Hver liste er én runde på fire takter, og rundene går på omgang. Har trinnet rare, trekkes rundene i tilfeldig rekkefølge uten å gjentas med det første.
// Hver åttende runde kommer da en fra rare. Der ligger fela og celloen, for strykerne blir man fort lei av.
export const SONGS = {
  spill: [
    { lines: LINES, hands: [['tumba', 0.22, 0, '5.....3.........', '5.....3.....3...'], ['conga', 0.2, 1, '................', '..........4.5...']], rounds: [
      [['mandolin2', 12, 0.5], ['pust1', 48, 0.4]],
      [['ro-klar1', 6, 0.42], ['mandolin1', 44, 0.45]],
      [['ro-mandolin4', 20, 0.48]],
      [['ro-munn', 22, 0.42]],
      [['ro-mandolin3', 12, 0.5], ['ro-klar2', 34, 0.4]],
    ], rare: [[['fele1', 22, 0.45]], [['fele2', 14, 0.42]], [['fele4', 6, 0.42], ['mandolin1', 44, 0.45]]] },
    { lines: LINES, hands: WALK, rounds: [
      [['uro-tre', 0, 0.42], ['uro-mandolin1', 44, 0.5]],
      [['uro-mandolin2', 12, 0.5], ['uro-varsel', 32, 0.43]],
      [['uro-tre', 0, 0.45]],
      [['uro-mandolin1', 12, 0.5]],
      [['uro-mandolin3', 0, 0.48]],
      [['uro-klar1', 0, 0.45], ['uro-mandolin2', 44, 0.4]],
      [['uro-munn1', 16, 0.42]],
      [['uro-klar1', 32, 0.42]],
    ], rare: [[['uro-fele1', 22, 0.45], ['uro-tre', 0, 0.36]], [['uro-tre', 0, 0.4], ['uro-fele3', 28, 0.42]]] },
    { line: DANGER, hands: CREEP, rounds: [
      [['fare-tre2', 0, 0.55], ['fare-plukk', 0, 0.36]],
      [['fare-tre2', 0, 0.55], ['fare-varsel', 0, 0.45]],
      [['fare-plukk', 0, 0.42]],
      [['fare-klar1', 0, 0.42], ['fare-klar1', 48, 0.3]],
      [['fare-tre2', 0, 0.45], ['fare-klar2', 0, 0.5]],
      [['fare-glass', 0, 0.4], ['fare-klar2', 48, 0.42]],
      [['fare-tre2', 0, 0.5], ['fare-stryk', 0, 0.34], ['fare-varsel', 0, 0.4]],
    ], rare: [[['fare-tre2', 0, 0.5], ['fare-plukk', 0, 0.3], ['fare-fele3', 28, 0.45]], [['fare-tre2', 0, 0.5], ['fare-fele1', 38, 0.45]]] },
    // Hornene hører til hver sin akkordrekke, så line sier hvilken runden går på. bare er en runde med bare trommer og bass.
    { line: CHASE, hands: RUN, mixed: true, rounds: [
      Object.assign([['jakt-stryk1', 0, 0.55], ['jakt-horn1', 0, 0.75], ['opptakt', 48, 0.4]], { line: 0 }),
      Object.assign([['jakt-horn2', 0, 0.85], ['opptakt', 48, 0.45]], { line: 1 }),
      Object.assign([['jakt-horn1', 0, 0.8], ['jakt-saks1', 32, 0.4], ['opptakt', 48, 0.4]], { line: 0 }),
      Object.assign([['jakt-stryk2', 0, 0.6], ['jakt-horn2', 0, 0.8], ['jakt-fele1', 54, 0.45], ['opptakt', 48, 0.5]], { line: 1 }),
      Object.assign([['jakt-bass1', 0, 0.8], ['jakt-stikk1', 32, 0.7], ['opptakt', 48, 0.4]], { line: 2 }),
      Object.assign([['jakt-stikk1', 0, 0.75], ['jakt-saks1', 32, 0.5]], { line: 2 }),
      Object.assign([['jakt-saks1', 0, 0.5], ['jakt-bass1', 32, 0.8]], { line: 2 }),
      Object.assign([['opptakt', 48, 0.5]], { line: 2, bare: true }),
    ] },
    // Åtte runder på åtte sekunder, og det kommer mer til hele veien. Rundene går ikke på omgang her. De to siste gjentas om det trengs.
    { line: CLIMB, hands: late(STORM, 'bongo', 3), climbs: true, rounds: [
      [['klokke', 0, 0.75], ['siste-stryk1', 0, 0.62], ['siste-opptakt', 48, 0.4]],
      [['klokke', 0, 0.6], ['siste-stryk2', 0, 0.62], ['siste-horn2', 0, 0.5], ['siste-opptakt', 48, 0.45]],
      [['klokke', 0, 0.65], ['siste-stryk1', 0, 0.62], ['siste-horn1', 0, 0.6], ['siste-opptakt', 48, 0.45]],
      [['klokke', 0, 0.65], ['siste-stryk2', 0, 0.62], ['siste-horn2', 0, 0.6], ['siste-opptakt', 48, 0.5]],
      [['klokke', 0, 0.7], ['siste-stryk1', 0, 0.62], ['siste-horn1', 0, 0.7], ['siste-opptakt', 48, 0.5]],
      [['klokke', 0, 0.7], ['siste-stryk2', 0, 0.62], ['siste-horn2', 0, 0.75], ['siste-fele2', 0, 0.4], ['siste-opptakt', 48, 0.55]],
      [['klokke', 0, 0.75], ['klokke', 32, 0.5], ['siste-stryk1', 0, 0.62], ['siste-horn1', 0, 0.8], ['siste-fele1', 0, 0.4], ['siste-opptakt', 48, 0.55]],
      [['klokke', 0, 0.75], ['klokke', 32, 0.55], ['siste-stryk2', 0, 0.62], ['siste-horn2', 0, 0.85], ['siste-fele2', 0, 0.4], ['siste-opptakt', 48, 0.6]],
    ] },
  ],
  // Heltetemaet kommer stille på celloene en sjelden gang, så det er kjent når det kommer for fullt på flukten hjem.
  lobby: [{ lines: LOBBY, calm: true, hands: [['tumba', 0.42, 0, '6.....3...4...3.', '6.....3...4..34.'], ['conga', 0.38, 1, '....5.......5.4.', '....5..3....5...'], ['bongo-l', 0.36, 2, '...4......4.....', '...4......4..34.']], rounds: [
      [['lobby-plukk3', 0, 0.63]],
      [['vibra2', 0, 0.63], ['munn1', 8, 0.54]],
      [['lobby-vibra3', 0, 0.75]],
      [['vibra1', 0, 0.63], ['plukk2', 0, 0.57]],
      [['lobby-plukk4', 0, 0.6], ['lobby-munn3', 0, 0.54]],
      [['lobby-vibra3', 0, 0.63], ['lobby-munn4', 32, 0.54]],
      [['vibra1', 0, 0.63], ['munn2', 24, 0.54], ['plukk1', 0, 0.48]],
    ], rare: [[['lobby-cello1', 0, 0.75], ['vibra1', 0, 0.6]], [['vibra2', 0, 0.63], ['plukk2', 0, 0.54], ['fele5', 58, 0.54]]] }],
  // Flukten har scener i stedet for trinn, og Finale i flukt.js bestemmer hvilken. like er trinnet den låner trommene fra.
  flukt: [
    { scene: 'start', like: 3, tempo: 108, loud: 0.62, crash: true, burst: true, hands: STORM, line: FLIGHT, rounds: [ // full fanfare fra dere løper mot skipet
      [['fly-bunn1', 0, 0.6], ['flukt-rop1', 0, 1], ['opptakt', 48, 0.4]],
      [['fly-bunn2', 0, 0.6], ['flukt-rop2', 0, 1], ['fly-aper2', 0, 0.4]],
      [['fly-bunn1', 0, 0.6], ['flukt-rop1', 0, 1], ['fly-aper1', 0, 0.4], ['opptakt', 48, 0.4]],
      [['fly-bunn2', 0, 0.65], ['flukt-rop2', 0, 1.05], ['fly-aper2', 0, 0.45]],
    ] },
    { scene: 'ut', like: 3, tempo: 108, loud: 0.62, hands: RUN.slice(0, 3), line: CHASE, rounds: [
      [['jakt-stryk2', 0, 0.5], ['ut-drag', 0, 1.1]], // draget er tolv slag, og så er du ute
    ] },
    { scene: 'fly', like: 3, tempo: 108, loud: 0.62, crash: true, burst: true, hands: [...RUN, ['rist', 0.26, 0, '6464646464646464']], line: FLIGHT, rounds: [
      [['fly-bunn1', 0, 0.55], ['fly-tema1', 0, 0.95], ['opptakt', 48, 0.35]],
      [['fly-bunn2', 0, 0.55], ['fly-tema2', 0, 1], ['fly-aper2', 0, 0.42]],
      [['fly-bunn1', 0, 0.45], ['fly-aper1', 0, 0.6], ['opptakt', 48, 0.35]], // her er det trommene og apene som bærer
      [['fly-bunn2', 0, 0.6], ['fly-tema2', 0, 1], ['fly-aper2', 0, 0.45]],
    ] },
    { scene: 'laast', like: 3, tempo: 108, loud: 0.62, hands: STORM, line: drive(['e', 'e', 'e', 'e']), rounds: [
      [['laas-stryk2', 0, 0.55], ['laas-horn', 0, 0.9], ['opptakt', 48, 0.5]],
    ] },
    { scene: 'hyper', like: 4, tempo: 120, loud: 0.72, crash: true, burst: true, hands: STORM, line: FLIGHT, rounds: [
      [['hyper-bunn1', 0, 0.6], ['hyper-tema1', 0, 1], ['hyper-aper1', 0, 0.5]],
      [['hyper-bunn2', 0, 0.6], ['hyper-tema2', 0, 1], ['hyper-aper2', 0, 0.5]],
    ] },
    { scene: 'jorda', like: 0, tempo: 84, loud: 0.6, crash: true, hands: [['kjempe', 0.62, 0, '8.......5.......'], ['tumba', 0.6, 0, '6..5..4.6..5..4.'], ['conga', 0.58, 0, '..4.5.4...4.5.45'], ['bongo-l', 0.52, 1, '....5..4....5.44'], ['rist', 0.2, 0, '6.4.6.4.6.4.6.4.']], line: EARTH, rounds: [
      [['hjem-bunn1', 0, 0.75], ['hjem-tema1', 0, 1], ['hjem-aper', 0, 0.35]],
      [['hjem-bunn2', 0, 0.75], ['hjem-tema2', 0, 1]],
    ] },
  ],
};
for (const [name, theme] of Object.entries(THEMES)) SONGS[name] = name === 'ettliv' || theme.story ? [...theme.parts, ...SONGS.spill.slice(theme.parts.length)] : theme.parts;
const SWING = 0.18; // annenhver sekstendel kommer litt sent
const offset = (step, beat, swing) => ((step % 4) + (step % 2 ? swing : 0)) * beat / 4; // fra hjerteslaget til tonen

const decoders = {};
// 32 kHz sparer en tredjedel av minnet i brillene. Frasene til flukten og lobbyen har ingenting over 10 kHz og klarer seg med mindre.
const rate = (name) => (/^(fly|hyper|hjem|laas|arena|duell|start|lobby|ro|glad|boss|mon|gjem|gang|ett|kokos|ting|jungel|leik|natt|savn|topp|ufo|tatt|lab|tenk|marsj|baal)-/.test(name) ? 22050 : 32000);
const files = new Map(); // det som er hentet, brukes om igjen på alle kartene

function fetchSound(name, type) {
  if (!files.has(name)) {
    const url = new URL(`./lyd/puls/${name}.${type}`, import.meta.url);
    files.set(name, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Fant ikke lyden ${name}`);
      return r.arrayBuffer();
    }).then((data) => (decoders[rate(name)] ??= new OfflineAudioContext(2, 1, rate(name))).decodeAudioData(data)));
    files.get(name).catch(() => files.delete(name));
  }
  return files.get(name);
}

// Alle frasene en del kan spille.
const phrasesOf = ({ rounds = [], rare = [], calls = [], answers = [], pads = [] }) => [...[...rounds, ...rare].flat(), ...calls, ...answers, ...pads].map(([name]) => name);

// Trommelagene og merkene i The Colosseum.
const warOf = (song) => { const { war } = THEMES[song] ?? {}; return war ? [...war.layers, war.last, war.floor, ...Object.values(war.marks)].map(([name]) => name) : []; };

export async function loadPulse(song) {
  const takes = Object.entries({ ...TAKES, ...Object.fromEntries((THEMES[song]?.skins ?? []).map((name) => [name, EXTRA[name]])) }).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => name + (i + 1)));
  const long = ['grunn', 'stot', ...(song === 'flukt' ? ['krasj', 'braak'] : []), ...SONGS[song].flatMap(phrasesOf), ...warOf(song)];
  const list = [...takes.map((name) => [name, KIT.test(name) ? 'mp3' : 'flac']), ...[...new Set(long)].map((name) => [name, 'mp3'])];
  // Bare hjertet i spillet og låten som skal spilles nå, blir liggende i minnet.
  const keep = new Set([...list.map(([name]) => name), ...SONGS.spill.flatMap(phrasesOf)]);
  for (const name of files.keys()) if (!keep.has(name)) files.delete(name);
  // Åtte om gangen, og tre forsøk på hver, så et dårlig nett ikke tar hele musikken.
  const sounds = {};
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let next = list.shift(); next; next = list.shift()) {
      const [name, type] = next;
      for (let tries = 1; !sounds[name]; tries++) {
        sounds[name] = await fetchSound(name, type).catch((error) => { if (tries === 3) throw error; });
        if (!sounds[name]) await new Promise((done) => { setTimeout(done, 700 * tries); });
      }
    }
  }));
  return sounds;
}

export class Pulse {
  // Faren settes i target, fra 0 til 1, og i flukten settes scenen i act. rush er hvor mange sekunder som er gått av det siste minuttet på klokka, ellers null. Lobbyen er alltid rolig.
  constructor(context, buffers, output, song = 'spill') {
    Object.assign(this, { context, buffers, song: SONGS[song], theme: THEMES[song] ?? {}, heat: 0, pitch: 1, used: {}, rush: null, clock: true, scene: SONGS[song].find(({ scene }) => scene), playing: new Set(), danger: 0, target: 0, step: 0, beat: 0, next: context.currentTime + 0.15, last: context.currentTime });
    this.out = context.createGain();
    this.out.gain.value = LOUD[0];
    const press = context.createDynamicsCompressor(); // holder jakten samlet
    press.threshold.value = -16;
    press.ratio.value = 3;
    press.attack.value = 0.012;
    press.release.value = 0.18;
    const roof = context.createDynamicsCompressor(); // og et tak, så ingenting sprekker
    roof.threshold.value = -5;
    roof.knee.value = 2;
    roof.ratio.value = 20;
    roof.attack.value = 0.002;
    roof.release.value = 0.12;
    this.end = context.createGain(); // kompressorene løfter alt litt, så det tas igjen her
    this.end.gain.value = 0.76;
    this.out.connect(press).connect(roof).connect(this.end).connect(output);
    this.skins = context.createGain(); // hendene går utenom den første kompressoren, så slagene slår igjennom
    this.skins.gain.value = HANDS;
    this.skins.connect(roof);
    this.heart = context.createBiquadFilter(); // langt unna er hjertet dumpt, i fare er det rett ved øret
    this.heart.type = 'lowpass';
    this.heart.frequency.value = 700;
    this.heart.connect(this.out);
    this.drone = context.createGain();
    this.drone.gain.value = 0;
    this.drone.connect(this.out);
    this.bed = context.createBufferSource();
    this.bed.buffer = buffers.grunn;
    this.bed.loop = true;
    this.bed.loopStart = PAD;
    this.bed.loopEnd = PAD + 16;
    this.bed.playbackRate.value = 2 ** ((this.theme.root ?? 0) / 12);
    this.bed.connect(this.drone);
    this.bed.start(this.next, PAD);
  }

  get tempo() {
    return (this.scene?.tempo ?? this.song[this.step]?.tempo ?? STEPS[this.step].tempo) * this.pitch;
  }

  hit(name, when, level, output = this.out, length = 0, rate = 1, from = 0) { // from er hvor i lyden den begynner, length kutter lyden etter så mange sekunder, med en kort uttoning
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = this.buffers[name];
    source.playbackRate.value = rate * this.pitch;
    gain.gain.setValueAtTime(level, when);
    source.connect(gain).connect(output);
    source.start(when, from);
    if (length) {
      gain.gain.setTargetAtTime(0, when + length, 0.025);
      source.stop(when + length + 0.2);
    }
    return { source, gain };
  }

  // Et slag av noen som spiller for hånd: et nytt opptak hver gang, litt ulik styrke og noen tusendeler for tidlig eller sent.
  play(name, when, level, output = this.out, length = 0, loose = 0.009, rate = 1) {
    const count = TAKES[name] ?? EXTRA[name];
    let take = 1 + Math.floor(Math.random() * (count - 1));
    if (take >= this.used[name]) take++;
    this.used[name] = take;
    const early = (Math.random() + Math.random() - 1) * loose;
    this.hit(name + take, Math.max(this.context.currentTime, when + early), level * (0.84 + 0.3 * Math.random()), output, length, rate);
  }

  phrase(name, when, level) {
    const voice = this.hit(name, when, level);
    this.playing.add(voice);
    voice.source.onended = () => this.playing.delete(voice);
  }

  // En bit av en sløyfe, akkurat så lang som den skal være i takten. Kommer det en bit til, ligger de kant i kant.
  loop([name, level], when, long) {
    const source = new AudioBufferSourceNode(this.context, { buffer: this.buffers[name], playbackRate: this.pitch });
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(0, when);
    gain.gain.linearRampToValueAtTime(level, when + 0.012);
    gain.gain.setValueAtTime(level, when + long);
    gain.gain.linearRampToValueAtTime(0, when + long + 0.012);
    source.connect(gain).connect(this.out);
    source.start(when, PAD);
    source.stop(when + long + 0.05);
    const voice = { source, gain };
    this.playing.add(voice);
    source.onended = () => this.playing.delete(voice);
  }

  // Et merke: slaget i det faller på takten. late er sekunder til slaget tidligst skal falle, når noe på skjermen bestemmer det.
  mark(name, late = 0) {
    const [file, level, lead] = this.theme.war?.marks[name] ?? [];
    if (!file) return;
    const now = this.context.currentTime + 0.02;
    let hit = this.next;
    if (late) hit = now + late; else while (hit - lead < now) hit += 60 / this.tempo;
    const skip = Math.max(0, now - (hit - lead)); // er det for kort tid, begynner det inne i opptakten
    const voice = this.hit(file, Math.max(now, hit - lead), level, this.out, 0, 1, skip);
    if (skip) { voice.gain.gain.setValueAtTime(0, now); voice.gain.gain.linearRampToValueAtTime(level, now + 0.08); }
  }

  // Et nytt trinn. Det som var i gang i det gamle tempoet, tones ut, og runden begynner forfra.
  move(step, at) {
    for (const { source, gain } of this.playing) {
      gain.gain.setTargetAtTime(0, at, step >= HUNT ? 0.06 : 0.3);
      source.stop(at + 2);
    }
    this.playing.clear();
    if (step > this.step && (!this.theme.mild || (this.theme.story && step >= HUNT))) this.hit('stot', at, [0, 0.2, 0.34, 0.6, 0.7][step]);
    this.out.gain.setTargetAtTime(LOUD[step], at, 0.05);
    this.step = step;
    // Kommer du ut igjen fra et trygt sted midt i det siste minuttet, begynner musikken der klokka er.
    this.beat = step === RUSH ? 16 * Math.min(SONGS.spill[RUSH].rounds.length - 2, Math.floor(this.rush * STEPS[RUSH].tempo / 60 / 16)) : 0;
    this.after = null;
    this.drawn = null; // et nytt trinn begynner på en ny runde
  }

  // Flukten går til en ny scene på neste slag.
  cut(scene, at) {
    this.scene = scene;
    this.move(scene.like, at);
    this.beat = 0;
    this.out.gain.setTargetAtTime(scene.loud, at, 0.05);
    if (scene.crash) this.hit('krasj', at, 0.5);
    if (scene.burst) this.hit('braak', at, 0.9);
  }

  // Tilbake til hvile med en gang, gjerne et annet sted i låten.
  calm(round = 0) {
    this.fresh = true; // et tema med opens begynner forfra
    this.after = null;
    this.danger = 0;
    if (this.scene) return;
    this.move(0, this.context.currentTime);
    this.beat = 16 * round;
    this.next = this.context.currentTime + 0.1;
  }

  // Kalles ofte. Legger ut alle slagene fram til until.
  plan(until) {
    // Har spillet stått stille, hopper vi over de tapte slagene i stedet for å spille alle på en gang.
    const lost = Math.ceil((this.context.currentTime - this.next) * this.tempo / 60);
    if (lost > 0) {
      this.beat += lost;
      this.next += lost * 60 / this.tempo;
    }
    while (this.next < until) {
      this.pulse(this.next);
      this.next += 60 / this.tempo;
    }
  }

  pulse(at) {
    const passed = at - this.last;
    this.last = at;
    const calm = this.song[0].calm;
    const target = calm ? 0 : this.target;
    // Opp går det fort, og aller fortest når noe jager deg. Ned går det sakte.
    this.danger += (target - this.danger) * (1 - Math.exp(-passed / (this.theme.leaps ? 0.05 : target >= 1 ? 0.45 : target > this.danger ? 1.3 : 6)));
    if (this.step === RUSH && this.rush === null) this.danger = target; // minuttet er over, så den slipper med en gang
    const d = this.danger;
    const reached = STEPS.reduce((step, { up, down }, i) => (i && d > (i <= this.step ? down : up) ? i : step), 0);
    const wanted = this.rush !== null && !calm ? RUSH : reached;
    if (this.scene) {
      if (this.act && this.act !== this.playingAct) this.cut(this.song.find(({ scene }) => scene === this.act), at);
      this.playingAct = this.act;
    } else
    // Opp skifter trinnene på taktstreken, og ned etter hver andre takt. Jakten og det siste minuttet venter ikke.
    // To trinn som deler samme del, går over i hverandre uten at temaet brytes.
    if (wanted !== this.step && !this.scene && this.song[wanted] && this.song[wanted] === this.song[this.step]) {
      this.step = wanted;
      this.out.gain.setTargetAtTime(LOUD[wanted], at, 0.3);
    }
    else if (wanted !== this.step && (wanted >= HUNT || this.step === RUSH || this.beat % (this.theme.leaps ? 1 : wanted > this.step ? 4 : 8) === 0)) this.move(wanted, at);

    const { step } = this;
    const n = this.beat++;
    const part = this.scene ?? this.song[Math.min(step, this.song.length - 1)];
    const { line, rounds = [], climbs, hands = [] } = part;
    let round = Math.floor(n / 16);
    const drawn = !this.scene && !climbs; // flukten og det siste minuttet er skrevet i rekkefølge, resten trekkes
    if (drawn && (n % 16 === 0 || !this.drawn)) {
      this.drawn = this.draw(part);
      this.bed.playbackRate.setTargetAtTime(this.pitch * 2 ** ((this.theme.root ?? 0) / 12), at, 0.3);
    }
    const beat = 60 / this.tempo;
    const swing = part.swing ?? (step >= HUNT || this.scene?.scene === 'jorda' ? 0 : SWING); // jakten går helt rett fram
    // Trommelagene i The Colosseum. Ett om gangen, og da viker resten.
    const { war } = this.theme;
    if (war && n % 16 === 0) { // hver fjerde runde er det bare hendene og bassen, så trommene ikke går i ring
      this.turns = step >= 2 ? (this.turns ?? 0) + 1 : 0;
      this.layer = step >= 2 && (this.turns % 4 || this.war === 'siste') ? this.war || 0 : 0;
    }
    const layer = war && step >= 2 ? this.layer : 0;
    if (layer === 'siste') { if (n % 8 === 0) this.loop(war.last, at, 8 * beat); }
    else if (layer && n % 16 === 0) this.phrase(war.layers[layer - 1][0], at, war.layers[layer - 1][1]);
    else if (war && step < 2 && n % 32 === 0) this.loop(war.floor, at, 32 * beat);
    this.skins.gain.setTargetAtTime(HANDS * (layer ? 0.4 : 1), at, 0.03);
    this.hands(drawn ? this.drawn.hands : hands, at, beat, n, swing, drawn);
    round = climbs && round >= rounds.length ? rounds.length - 2 + round % 2 : round % rounds.length;
    const near = [0, 0.3, 0.75, 1, 1][step];
    this.heart.frequency.setTargetAtTime(700 + 3300 * near, at, 0.4);
    this.drone.gain.setTargetAtTime(calm || step >= HUNT || this.theme.mild ? 0 : 0.16 + 0.1 * near, at, 0.6);
    if (step === RUSH && this.clock) this.tick(at, beat, n, round);

    const tones = drawn ? this.drawn.line : line[0][0] instanceof Array ? line[round % line.length] : line;
    this.drum(at, beat, n, calm, near, tones);
    const bass = this.scene?.scene === 'jorda' ? 0.6 : [0.36, 0.5, 0.6, 0.62, 0.66][step];
    for (const [place, tone, length, force] of tones) {
      if (Math.floor(place / 4) !== n % 16 || (step === 0 && force < 1 && !calm)) continue;
      this.play(`bass-${tone}`, at + offset(place, beat, swing), bass * force, this.out, length * beat / 4);
    }
    for (const [name, place, level] of drawn ? this.drawn.phrases : rounds[round]) {
      if (Math.floor(place / 4) === n % 16) this.phrase(name, at + offset(place, beat, swing), level * (layer ? 0.6 : 1));
    }
  }

  // En av dem i lista som ikke er brukt på en stund. Halvparten hviler alltid, så rekkefølgen aldri blir den samme.
  pick(list, key) {
    const old = (this.rested ??= {})[key] ?? [];
    const fresh = list.filter((one) => !old.includes(one));
    const picked = fresh[Math.floor(Math.random() * fresh.length)];
    this.rested[key] = [picked, ...old].slice(0, Math.floor(list.length / 2));
    return picked;
  }

  // Setter sammen neste runde på fire takter: bassen, trommene og frasene velges hver for seg.
  draw(part) {
    const { step } = this;
    const { line, lines, rounds, rare, grows = Boolean(part.calls), hands = [], calls, answers, pads = [], air = 0.12 } = part;
    this.count = (this.count ?? 0) + 1;
    this.pitch = 2 ** (-Math.round((this.theme.sinks ?? 0) * Math.max(0, this.heat)) / 12); // dypere for hver etasje
    // Med noen runders mellomrom trekker melodien pusten. Kompet blir liggende, ellers høres det ut som om musikken faller ut.
    this.breath = (this.breath ?? 3 + Math.floor(Math.random() * 3)) - 1;
    const second = this.after; // den andre halvdelen av et tema får ingen pust foran seg
    this.after = null;
    const opening = this.theme.opens && this.fresh !== false;
    this.fresh = false;
    const breathes = this.breath <= 0 && !second && !opening;
    if (breathes) this.breath = 3 + Math.floor(Math.random() * 3);
    let phrases = [];
    let bass = lines ? this.pick(lines, `bass${step}`) : line;
    if (calls) {
      // Et rop i de to første taktene og et svar i de to siste. Iblant kommer bare det ene, og iblant bytter de plass.
      const call = this.pick(calls, `rop${step}`);
      const answer = this.pick(answers.filter(([name]) => name !== call[0]), `svar${step}`);
      const luck = Math.random();
      if (breathes) phrases = pads.length || this.theme.hush ? [] : [[call[0], 0, call[1] * 0.7]];
      else phrases = luck < air ? [[answer[0], 0, answer[1]]] : luck < 2 * air ? [[call[0], 32, call[1]]] : [[call[0], 0, call[1]], [answer[0], 32, answer[1]]];
      if (pads.length && (breathes || Math.random() < 0.2 + 0.5 * this.heat)) { const pad = this.pick(pads, `teppe${step}`); phrases.push([pad[0], breathes ? 0 : 32, pad[1]]); }
    } else {
      const round = rare && this.count % 8 === 0 ? this.pick(rare, `sjelden${step}`) : opening ? rounds[0] : second ?? this.pick(rounds.filter((one) => !one.second), `runde${step}`);
      if (round.line !== undefined) bass = line[round.line];
      phrases = round.filter(([, , , from = 0]) => from <= Math.max(0, this.heat));
      // I hvile er det bare hjertet og bassen der det skal være stille (hush). Ellers står den første halvdelen av runden igjen, minst to stemmer, og der ligger kompet.
      if (breathes && (step < 2 || grows)) phrases = this.theme.hush ? [] : phrases.slice(0, Math.max(2, Math.ceil(phrases.length / 2)));
      if (phrases.length && round.then) this.after = rounds[round.then];
    }
    // Trommene kommer og går. Det er flere av dem jo lenger runden har kommet, og alle i en runde uten melodi.
    const all = hands.map((hand) => (grows ? [hand[0], hand[1], 0, ...hand.slice(3)] : hand));
    const base = this.theme.kit && step >= 2 ? 3 : 1; // stortromma, skarpen og hatten holder takten i et trommesett
    const most = grows ? Math.max(base, Math.round(all.length * (0.45 + 0.55 * Math.max(0, this.heat)) + Math.random() - 0.5)) : all.length;
    let some = breathes && step >= HUNT ? all : all.slice(0, most);
    if (some.length > base && some.length > 2 && !breathes && Math.random() < 0.35) {
      const out = base + Math.floor(Math.random() * (some.length - base));
      some = some.filter((_, i) => i !== out);
    }
    // Bassen hopper over noen av de lette tonene, ulikt hver gang.
    return { phrases, line: bass.filter(([, , , force]) => force >= 0.88 || Math.random() > (breathes ? 0.35 : 0.16)), hands: some, turn: Math.floor(Math.random() * 2) };
  }

  // Perkusjonen spilles slag for slag, så den aldri går i sløyfe. loose er sann når noen slag kan falle bort og andre komme til.
  hands(list, at, beat, n, swing, loose = false) {
    for (const [name, level, from, ...bars] of list) {
      if (n < from * 16) continue;
      const bar = bars[(Math.floor(n / 4) + (loose && n % 16 < 12 ? this.drawn.turn : 0)) % bars.length];
      for (let q = 0; q < 4; q++) {
        let force = Number(bar[(n % 4) * 4 + q]) || 0;
        if (loose && force && force < 7 && Math.random() < 0.08) force = 0;
        else if (loose && !force && q % 2 && Math.random() < 0.05) force = 2;
        if (force > 0) this.play(name, at + offset(q, beat, swing), level * force / 9, this.skins, 0, 0.012);
      }
    }
  }

  drum(at, beat, n, calm, near, tones) {
    const { step } = this;
    if (this.theme.kit && step < (this.theme.story ? HUNT : RUSH)) return; // temaet har sitt eget trommesett i hands
    if (this.scene?.crash || this.scene?.scene === 'laast') { // paukene følger akkordene
      const [, root] = tones.find(([place]) => place === (n % 16) * 4) ?? [];
      const pauke = n % 4 === 0 && { a: 'a', f: 'a', d: 'a', fis: 'a', e: 'e', c: 'e' }[root];
      if (pauke) for (const q of step < HUNT ? [0] : [0, 0.75, 1.5]) this.play(`pauke-${pauke}`, at + beat * q, 0.62 - 0.1 * q);
    }
    const weight = [1, 0.76, 0.9, 0.72][n % 4]; // første slag i takten er tyngst
    if (calm) {
      this.play('lub', at, 0.44 * weight, this.heart);
      this.play('dub', at + beat * 0.32, 0.2 * weight, this.heart, 0, 0.016);
      for (const half of [0, 0.5]) this.play('rist', at + beat * (half + (half ? 0.04 : 0)), half ? 0.1 : 0.05, this.out, 0, 0.012);
      return;
    }
    if (step < HUNT) {
      this.play('lub', at, (0.56 + 0.36 * near) * weight, this.heart);
      this.play('dub', at + beat * 0.32, (0.3 + 0.24 * near) * weight, this.heart, 0, 0.016);
      // Det største slaget kommer annenhver takt, i hver takt når noe er nær, og to ganger i takten når det er rett bak.
      if (n % [8, 4, 2][step] === 0) this.play('bom', at, 0.3 + 0.22 * near, this.heart);
      if (step === 2) {
        this.play('tom', at + beat / 2, n % 2 ? 0.34 : 0.18, this.out, 0, 0.014);
        if (n % 16 > 13) for (const q of [0.25, 0.75]) this.play('tom', at + beat * q, 0.3, this.out, 0, 0.012); // løper inn i neste runde
      }
      return;
    }
    // Jakten: hjertet slår på hver åttendel, og de tunge trommene går i tre, tre, to.
    this.play('lub', at, 0.68 * weight, this.heart, 0.26);
    this.play('lub', at + beat / 2, 0.42, this.heart, 0.2);
    this.play('dub', at + beat / 4, 0.26, this.heart, 0.14);
    this.play('dub', at + beat * 0.75, 0.3, this.heart, 0.14);
    if (n % 2 === 0 || step === RUSH) this.play('bom', at, n % 2 ? 0.34 : 0.55, this.heart);
    const [skin, shift] = this.theme.pauke ?? ['a', 0];
    const tuned = 2 ** (shift / 12);
    if (!this.scene && n % 4 === 0 && n % 16 < 8) this.play(`pauke-${skin}`, at, 0.55, this.out, 0, 0.009, tuned);
    if (n % 32 === 28) for (const q of [0, 0.75, 1.5, 2]) this.play(this.theme.pauke ? `pauke-${skin}` : 'pauke-e', at + beat * q, 0.5 + 0.06 * q, this.out, 0, 0.009, tuned);
    for (const place of (!this.scene && this.song[step]?.toms) || [3, 6, 11, 14]) if (Math.floor(place / 4) === n % 4) this.play('tom', at + (place % 4) * beat / 4, 0.46, this.out, 0, 0.008);
    if (n % 16 > 13) for (const q of [0, 1, 2, 3]) this.play('tom', at + q * beat / 4, 0.24 + 0.07 * q + (n % 2 ? 0.12 : 0), this.out, 0, 0.008);
  }

  // Klokka tikker høyt det siste minuttet: ett tikk i sekundet og et takk imellom, dobbelt så tett de siste seksten sekundene.
  tick(at, beat, n, round) {
    this.play(n % 2 ? 'takk' : 'tikk', at, 0.4 + 0.02 * round, this.out, 0, 0.002);
    if (round > 5) this.play('takk', at + beat / 2, 0.3, this.out, 0, 0.002);
  }

  stop() {
    for (const { gain } of [this.out, this.skins]) gain.setTargetAtTime(0, this.context.currentTime, 0.08);
    setTimeout(() => { this.bed.stop(); this.end.disconnect(); }, 600);
  }
}
