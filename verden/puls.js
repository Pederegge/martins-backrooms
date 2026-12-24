// Hjertepulsen i Chimps. Hvert slag spilles i det øyeblikket det trengs, så musikken kan følge faren.
// danger går fra 0 (hvile) til 1 (jakt). Pulsen stiger fort og roer seg sakte, som et ordentlig hjerte.
// Hvert slag og hver basstone finnes i flere ulike opptak: [navn, antall].
const TAKES = { lub: 8, dub: 6, bom: 2, tom: 4, 'bass-a': 4, 'bass-c': 3, 'bass-g': 2, 'bass-f': 3, 'bass-bb': 2, 'bass-e': 2, 'pauke-a': 3, 'pauke-e': 3, tikk: 3, takk: 3, rist: 4, metall: 4 };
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
const LINE = [LIFT, STAY, LIFT, TURN].flatMap((bar, i) => bar.map(([step, ...rest]) => [i * 16 + step, ...rest]));

// Fare: bassen går opp et halvt trinn i tredje takt. Jakt: tre, tre, to, om og om igjen, med nye akkorder i hver takt.
const up = (bar, tone) => bar.map(([step, , ...rest]) => [step, tone, ...rest]);
const DANGER = [STAY, STAY, up(STAY, 'bb'), STAY].flatMap((bar, i) => bar.map(([step, ...rest]) => [i * 16 + step, ...rest]));
const drive = (tones) => tones.flatMap((tone, i) => [0, 3, 6, 8, 11, 14].map((step) => [i * 16 + step, tone, step % 8 ? 1.7 : 2.3, step % 8 ? 0.85 : 1]));
const CHASE = [drive(['a', 'a', 'f', 'g']), drive(['a', 'c', 'bb', 'e'])];
const CLIMB = [drive(['a', 'a', 'bb', 'a']), drive(['a', 'f', 'bb', 'e'])]; // det siste minuttet

// Lobbyen: a moll, F, C og G, én takt hver, med luft mellom tonene.
const root = (tone, lead) => [[0, tone, 3, 1], [6, tone, 1, 0.7], [8, tone, 2.4, 0.9], [11, tone, 0.9, 0.65], [14, lead, 1.6, 0.8]];
const LOBBY = [root('a', 'g'), root('f', 'g'), root('c', 'a'), root('g', 'g')].flatMap((bar, i) => bar.map(([step, ...rest]) => [i * 16 + step, ...rest]));

// Frasene er skrevet til basslinjen og i tempoet til trinnet sitt, så hver av dem hører hjemme på ett sted i de fire taktene: [navn, sted, styrke].
// Hver liste er én runde på fire takter, og rundene går på omgang.
export const SONGS = {
  spill: [
    { line: LINE, rounds: [
      [['fele1', 22, 0.53]],
      [['mandolin2', 12, 0.5], ['pust1', 48, 0.4]],
      [['fele2', 14, 0.47]],
      [['fele4', 6, 0.45], ['mandolin1', 44, 0.45]],
    ] },
    { line: LINE, rounds: [
      [['uro-fele1', 22, 0.53], ['uro-tre', 0, 0.36], ['uro-mandolin1', 44, 0.5]],
      [['uro-mandolin2', 12, 0.5], ['uro-varsel', 32, 0.43]],
      [['uro-tre', 0, 0.4], ['uro-fele3', 28, 0.47]],
    ] },
    { line: DANGER, rounds: [
      [['fare-tre', 0, 0.5], ['fare-plukk', 0, 0.3], ['fare-fele3', 28, 0.5]],
      [['fare-tre', 0, 0.5], ['fare-stryk', 0, 0.4], ['fare-varsel', 0, 0.4], ['fare-fele1', 38, 0.5]],
    ] },
    { line: CHASE, rounds: [
      [['jakt-stryk1', 0, 0.9], ['jakt-horn1', 0, 0.62], ['opptakt', 48, 0.4]],
      [['jakt-stryk2', 0, 0.95], ['jakt-horn2', 0, 0.7], ['jakt-fele2', 0, 0.5], ['jakt-fele1', 54, 0.6], ['opptakt', 48, 0.5]],
    ] },
    // Åtte runder på åtte sekunder, og det kommer mer til hele veien. Rundene går ikke på omgang her. De to siste gjentas om det trengs.
    { line: CLIMB, climbs: true, rounds: [
      [['klokke', 0, 0.75], ['siste-stryk1', 0, 0.9], ['siste-opptakt', 48, 0.4]],
      [['klokke', 0, 0.6], ['siste-stryk2', 0, 0.9], ['siste-horn2', 0, 0.5], ['siste-opptakt', 48, 0.45]],
      [['klokke', 0, 0.65], ['siste-stryk1', 0, 0.95], ['siste-horn1', 0, 0.6], ['siste-opptakt', 48, 0.45]],
      [['klokke', 0, 0.65], ['siste-stryk2', 0, 0.95], ['siste-horn2', 0, 0.6], ['siste-fele1', 0, 0.35], ['siste-opptakt', 48, 0.5]],
      [['klokke', 0, 0.7], ['siste-stryk1', 0, 1], ['siste-horn1', 0, 0.7], ['siste-fele1', 0, 0.45], ['siste-opptakt', 48, 0.5]],
      [['klokke', 0, 0.7], ['siste-stryk2', 0, 1], ['siste-horn2', 0, 0.75], ['siste-fele2', 0, 0.5], ['siste-opptakt', 48, 0.55]],
      [['klokke', 0, 0.75], ['klokke', 32, 0.5], ['siste-stryk1', 0, 1], ['siste-horn1', 0, 0.8], ['siste-fele1', 0, 0.55], ['siste-opptakt', 48, 0.55]],
      [['klokke', 0, 0.75], ['klokke', 32, 0.55], ['siste-stryk2', 0, 1.05], ['siste-horn2', 0, 0.85], ['siste-fele2', 0, 0.65], ['siste-opptakt', 48, 0.6]],
    ] },
  ],
  lobby: [{ line: LOBBY, calm: true, rounds: [
      [['vibra1', 0, 0.4], ['plukk1', 0, 0.3]],
      [['vibra2', 0, 0.4], ['munn1', 8, 0.3]],
      [['vibra1', 0, 0.4], ['plukk2', 0, 0.34], ['fele5', 58, 0.34]],
      [['vibra2', 0, 0.4], ['munn2', 24, 0.3]],
    ] }],
};
const SWING = 0.18; // annenhver sekstendel kommer litt sent
const offset = (step, beat, swing) => ((step % 4) + (step % 2 ? swing : 0)) * beat / 4; // fra hjerteslaget til tonen

let decoder;
const files = new Map(); // det som er hentet, brukes om igjen på alle kartene

function fetchSound(name, type) {
  if (!files.has(name)) {
    const url = new URL(`./lyd/puls/${name}.${type}`, import.meta.url);
    files.set(name, fetch(url).then((r) => {
      if (!r.ok) throw new Error(`Fant ikke lyden ${name}`);
      return r.arrayBuffer();
    }).then((data) => (decoder ??= new OfflineAudioContext(2, 1, 32000)).decodeAudioData(data))); // 32 kHz sparer en tredjedel av minnet i brillene
    files.get(name).catch(() => files.delete(name));
  }
  return files.get(name);
}

export async function loadPulse(song) {
  const takes = Object.entries(TAKES).flatMap(([name, count]) => Array.from({ length: count }, (_, i) => name + (i + 1)));
  const long = ['grunn', 'stot', ...SONGS[song].flatMap(({ rounds }) => rounds.flat().map(([name]) => name))];
  const list = [...takes.map((name) => [name, name.startsWith('metall') ? 'mp3' : 'wav']), ...[...new Set(long)].map((name) => [name, 'mp3'])];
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
  // Faren settes i target, fra 0 til 1. rush er hvor mange sekunder som er gått av det siste minuttet på klokka, ellers null. Lobbyen er alltid rolig.
  constructor(context, buffers, output, song = 'spill') {
    Object.assign(this, { context, buffers, song: SONGS[song], used: {}, rush: null, clock: true, playing: new Set(), danger: 0, target: 0, step: 0, beat: 0, next: context.currentTime + 0.15, last: context.currentTime });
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
    this.bed.connect(this.drone);
    this.bed.start(this.next, PAD);
  }

  get tempo() {
    return STEPS[this.step].tempo;
  }

  hit(name, when, level, output = this.out, length = 0) { // length kutter lyden etter så mange sekunder, med en kort uttoning
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = this.buffers[name];
    gain.gain.setValueAtTime(level, when);
    source.connect(gain).connect(output);
    source.start(when);
    if (length) {
      gain.gain.setTargetAtTime(0, when + length, 0.025);
      source.stop(when + length + 0.2);
    }
    return { source, gain };
  }

  // Et slag av noen som spiller for hånd: et nytt opptak hver gang, litt ulik styrke og noen tusendeler for tidlig eller sent.
  play(name, when, level, output = this.out, length = 0, loose = 0.009) {
    const count = TAKES[name];
    let take = 1 + Math.floor(Math.random() * (count - 1));
    if (take >= this.used[name]) take++;
    this.used[name] = take;
    const early = (Math.random() + Math.random() - 1) * loose;
    this.hit(name + take, Math.max(this.context.currentTime, when + early), level * (0.84 + 0.3 * Math.random()), output, length);
  }

  phrase(name, when, level) {
    const voice = this.hit(name, when, level);
    this.playing.add(voice);
    voice.source.onended = () => this.playing.delete(voice);
  }

  // Et nytt trinn. Det som var i gang i det gamle tempoet, tones ut, og runden begynner forfra.
  move(step, at) {
    for (const { source, gain } of this.playing) {
      gain.gain.setTargetAtTime(0, at, step >= HUNT ? 0.06 : 0.3);
      source.stop(at + 2);
    }
    this.playing.clear();
    if (step > this.step) this.hit('stot', at, [0, 0.2, 0.34, 0.6, 0.7][step]);
    this.out.gain.setTargetAtTime(LOUD[step], at, 0.05);
    this.step = step;
    // Kommer du ut igjen fra et trygt sted midt i det siste minuttet, begynner musikken der klokka er.
    this.beat = step === RUSH ? 16 * Math.min(SONGS.spill[RUSH].rounds.length - 2, Math.floor(this.rush * STEPS[RUSH].tempo / 60 / 16)) : 0;
  }

  // Tilbake til hvile med en gang, gjerne et annet sted i låten.
  calm(round = 0) {
    this.danger = 0;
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
    this.danger += (target - this.danger) * (1 - Math.exp(-passed / (target >= 1 ? 0.45 : target > this.danger ? 1.3 : 6)));
    if (this.step === RUSH && this.rush === null) this.danger = target; // minuttet er over, så den slipper med en gang
    const d = this.danger;
    const reached = STEPS.reduce((step, { up, down }, i) => (i && d > (i <= this.step ? down : up) ? i : step), 0);
    const wanted = this.rush !== null && !calm ? RUSH : reached;
    // Opp skifter trinnene på taktstreken, og ned etter hver andre takt. Jakten og det siste minuttet venter ikke.
    if (wanted !== this.step && (wanted >= HUNT || this.step === RUSH || this.beat % (wanted > this.step ? 4 : 8) === 0)) this.move(wanted, at);

    const { step } = this;
    const beat = 60 / this.tempo;
    const n = this.beat++;
    const { line, rounds, climbs } = this.song[Math.min(step, this.song.length - 1)];
    let round = Math.floor(n / 16);
    round = climbs && round >= rounds.length ? rounds.length - 2 + round % 2 : round % rounds.length;
    const near = [0, 0.3, 0.75, 1, 1][step];
    const swing = step >= HUNT ? 0 : SWING; // jakten går helt rett fram
    this.heart.frequency.setTargetAtTime(700 + 3300 * near, at, 0.4);
    this.drone.gain.setTargetAtTime(calm || step >= HUNT ? 0 : 0.16 + 0.1 * near, at, 0.6);
    this.drum(at, beat, n, calm, near);
    if (step === RUSH && this.clock) this.tick(at, beat, n, round);

    const tones = line[0][0] instanceof Array ? line[round % line.length] : line;
    const bass = [0.36, 0.5, 0.6, 0.62, 0.66][step];
    for (const [place, tone, length, force] of tones) {
      if (Math.floor(place / 4) !== n % 16 || (step === 0 && force < 1 && !calm)) continue;
      this.play(`bass-${tone}`, at + offset(place, beat, swing), bass * force, this.out, length * beat / 4);
    }
    for (const [name, place, level] of rounds[round]) {
      if (Math.floor(place / 4) === n % 16) this.phrase(name, at + offset(place, beat, swing), level);
    }
    // Strøket metall, som et rop fra langt nede i en gang.
    if (step >= 2 && n % 8 === 6 && Math.random() < 0.8) this.play('metall', at + beat * Math.random(), step >= HUNT ? 0.34 : 0.3);
  }

  drum(at, beat, n, calm, near) {
    const { step } = this;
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
    if (n % 4 === 0 && n % 16 < 8) this.play('pauke-a', at, 0.55);
    if (n % 32 === 28) for (const q of [0, 0.75, 1.5, 2]) this.play('pauke-e', at + beat * q, 0.5 + 0.06 * q);
    for (const place of [3, 6, 11, 14]) if (Math.floor(place / 4) === n % 4) this.play('tom', at + (place % 4) * beat / 4, 0.46, this.out, 0, 0.008);
    if (n % 16 > 13) for (const q of [0, 1, 2, 3]) this.play('tom', at + q * beat / 4, 0.24 + 0.07 * q + (n % 2 ? 0.12 : 0), this.out, 0, 0.008);
  }

  // Klokka tikker høyt det siste minuttet: ett tikk i sekundet og et takk imellom, dobbelt så tett de siste seksten sekundene.
  tick(at, beat, n, round) {
    this.play(n % 2 ? 'takk' : 'tikk', at, 0.4 + 0.02 * round, this.out, 0, 0.002);
    if (round > 5) this.play('takk', at + beat / 2, 0.3, this.out, 0, 0.002);
  }

  stop() {
    this.out.gain.setTargetAtTime(0, this.context.currentTime, 0.08);
    setTimeout(() => { this.bed.stop(); this.end.disconnect(); }, 600);
  }
}
