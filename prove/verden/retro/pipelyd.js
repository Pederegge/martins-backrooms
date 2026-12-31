// Lyden fra TV-en i stua i lobbyen. Alt lages av fire enkle stemmer, slik de gamle konsollene gjorde: to firkanter, en trekant og sus.
// Den kommer fra TV-en, så den blir svakere når du går bort. Melodiene er våre egne.
const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const pitch = (n) => { const [, name, sharp, octave] = n.match(/([A-G])(#?)(\d)/); return 440 * 2 ** ((NOTE[name] + (sharp ? 1 : 0) - 9 + (octave - 4) * 12) / 12); };

// En melodi er rader av toner på en sekstendel hver. En strek holder tonen, og et punktum er stille.
const TUNES = {
  tennis: { step: 0.118, lead: [
    'G4 - . E4 G4 - A4 - C5 - . A4 G4 - . .', 'E4 - . D4 E4 - G4 - D4 - - - . . . .', 'G4 - . E4 G4 - A4 - C5 - . D5 E5 - . .', 'D5 - C5 - A4 - B4 - C5 - - - . . . .',
    'A4 - . C5 A4 - G4 - F4 - . A4 C5 - . .', 'G4 - . B4 G4 - E4 - C4 - - - E4 - G4 -', 'F4 - . A4 D5 - C5 - A4 - . F4 G4 - . .', 'G4 - A4 - B4 - D5 - C5 - - - . . . .'],
  bass: ['C3 . . C3 . . G2 . C3 . . C3 . . E3 .', 'A2 . . A2 . . E3 . G2 . . G2 . . D3 .', 'C3 . . C3 . . G2 . A2 . . A2 . . E3 .', 'F2 . . F2 . . G2 . C3 . . G2 . . C3 .',
    'F2 . . F2 . . C3 . F2 . . F2 . . A2 .', 'E2 . . E2 . . B2 . A2 . . A2 . . E3 .', 'D3 . . D3 . . A2 . F2 . . F2 . . G2 .', 'G2 . . G2 . . D3 . C3 . . G2 . . C3 .'], drum: 'x.h.o.hxx.h.o.h.' },
  brawl: { step: 0.1, lead: [
    'E4 . E4 G4 - . E4 . A4 - G4 - E4 - D4 -', 'E4 . E4 G4 - . B4 . A4 - G4 - B4 - - -', 'C5 . C5 B4 - . A4 . B4 - A4 - G4 - E4 -', 'F#4 - G4 - A4 - F#4 - B4 - - - . . . .',
    'E5 - - D5 - - B4 - D5 - - B4 - - A4 -', 'G4 - A4 - B4 - D5 - E5 - - - . . . .', 'C5 - - B4 - - A4 - G4 - A4 - B4 - G4 -', 'A4 - F#4 - D#4 - F#4 - E4 - - - . . . .'],
  bass: ['E2 E2 . E2 E2 . E2 E3 E2 E2 . E2 D2 . D3 .', 'E2 E2 . E2 E2 . E2 E3 G2 G2 . G2 A2 . B2 .', 'C3 C3 . C3 C3 . C3 C2 G2 G2 . G2 G2 . B2 .', 'D3 D3 . D3 D3 . D3 D2 B2 B2 . B2 B2 . D#3 .',
    'E2 E2 . E2 E2 . E2 E3 G2 G2 . G2 G2 . G3 .', 'A2 A2 . A2 A2 . A2 A3 E2 E2 . E2 E2 . E3 .', 'C3 C3 . C3 C3 . C3 C2 G2 G2 . G2 G2 . G3 .', 'B2 B2 . B2 B2 . B2 B2 E2 E2 . E2 E2 . E3 .'], drum: 'x.hho.h.x.hxo.hh' },
  // Spillemaskinen: den ene er lett og gyngende, så man får tenke, og den andre er på vei oppover hele tiden.
  frukt: { step: 0.125, lead: [
    'A4 - . F4 . . C5 - . . A4 - G4 - . .', 'A#4 - . G4 . . D5 - - - C5 - . . . .', 'A4 - . F4 . . D5 - . . C5 - A4 - . .', 'G4 - A4 - A#4 - G4 - F4 - - - . . . .',
    'D5 - . C5 . . A#4 - . . D5 - F5 - . .', 'C5 - . A4 . . F4 - . . A4 - C5 - . .', 'A#4 - . A4 . . G4 - . . D4 - E4 - . .', 'G4 - . A4 . . G4 - F4 - - - . . . .'],
  bass: ['F2 . . F3 . . C3 . F2 . . F3 . . C3 .', 'G2 . . G3 . . D3 . C3 . . C3 . . E3 .', 'F2 . . F3 . . C3 . D3 . . D3 . . A2 .', 'G2 . . G2 . . C3 . F2 . . C3 . . F2 .',
    'A#2 . . A#2 . . F3 . A#2 . . A#2 . . D3 .', 'F2 . . F3 . . C3 . A2 . . A2 . . C3 .', 'G2 . . G2 . . D3 . C3 . . C3 . . G2 .', 'C3 . . E3 . . C3 . F2 . . C3 . . F2 .'], drum: 'x..h..o.x..h.ho.' },
  klatre: { step: 0.107, lead: [
    'D4 . F4 . A4 - . G4 . F4 G4 - A4 - . .', 'D4 . F4 . A4 - . C5 . A4 G4 - F4 - . .', 'E4 . G4 . A#4 - . A4 . G4 A4 - C5 - . .', 'D5 - . C5 A4 - G4 - A4 - - - . . . .',
    'F4 . A4 . C5 - . D5 . C5 A4 - C5 - . .', 'G4 . A#4 . D5 - . E5 . D5 C5 - A#4 - . .', 'A4 . C5 . F5 - . E5 . D5 C5 - A4 - . .', 'G4 - A4 - C5 - E4 - D4 - - - . . . .'],
  bass: ['D2 . D3 . D2 . D3 . D2 . D3 . C3 . C3 .', 'D2 . D3 . D2 . D3 . A#2 . A#2 . C3 . C3 .', 'E2 . E3 . E2 . E3 . F2 . F3 . F2 . F3 .', 'G2 . G3 . A2 . A3 . D2 . D3 . A2 . D3 .',
    'F2 . F3 . F2 . F3 . F2 . F3 . A2 . A2 .', 'G2 . G3 . G2 . G3 . C3 . C3 . C3 . E3 .', 'F2 . F3 . F2 . F3 . A2 . A3 . A2 . A3 .', 'G2 . G3 . A2 . A3 . D2 . D3 . A2 . D3 .'], drum: 'x.hhx.hhx.hhx.oh' },
};

// Lydene i spillene: [bølge, fra, til, lengde, styrke, forsinkelse]. Bølgen er pulse, thin, triangle eller noise.
const UP = (...notes) => notes.map((n, i) => ['pulse', pitch(n), pitch(n), 0.11, 0.5, i * 0.09]);
const EFFECTS = {
  move: [['pulse', 440, 440, 0.04, 0.35, 0]], choose: UP('C5', 'G5'), join: UP('C4', 'E4', 'G4', 'C5'), start: UP('G4', 'C5', 'E5'),
  hit: [['pulse', 520, 700, 0.07, 0.5, 0]], lob: [['pulse', 330, 660, 0.14, 0.45, 0]], smash: [['noise', 3000, 600, 0.16, 0.7, 0], ['pulse', 900, 300, 0.14, 0.5, 0]],
  bounce: [['triangle', 260, 170, 0.06, 0.7, 0]], net: [['noise', 900, 300, 0.12, 0.4, 0]], swing: [['noise', 2400, 1200, 0.05, 0.16, 0]], jump: [['thin', 220, 480, 0.12, 0.25, 0]],
  point: UP('E5', 'G5', 'C6'), win: UP('C5', 'E5', 'G5', 'E5', 'G5', 'C6'), round: UP('A4', 'A4'), fight: [['pulse', 330, 880, 0.3, 0.5, 0]],
  light: [['noise', 1800, 500, 0.08, 0.6, 0], ['pulse', 240, 120, 0.07, 0.4, 0]], heavy: [['noise', 1200, 200, 0.2, 0.9, 0], ['triangle', 180, 50, 0.2, 1, 0]],
  guard: [['thin', 1200, 900, 0.05, 0.4, 0], ['noise', 4000, 2500, 0.05, 0.25, 0]], thud: [['triangle', 110, 45, 0.14, 0.9, 0]], charge: [['thin', 300, 1500, 0.2, 0.35, 0]],
  // Fruktene plopper som bobler, og høyere for hver gang det går av seg selv etter hverandre.
  ...Object.fromEntries([1, 2, 3, 4, 5].map((k) => [`frukt${k}`, [0, 1, 2].map((i) => ['triangle', 150 + k * 45 + i * 60, 300 + k * 80 + i * 110, 0.07, 0.9, i * 0.055])])),
  tukan: [['pulse', 900, 1300, 0.08, 0.4, 0], ['pulse', 850, 1250, 0.08, 0.4, 0.13], ['noise', 1500, 3500, 0.35, 0.3, 0.1]], fluer: [['triangle', 1050, 1400, 0.06, 0.6, 0]], tick: [['thin', 620, 560, 0.05, 0.35, 0]],
  bue: [['thin', 700, 500, 0.3, 0.3, 0]], nott: [['pulse', 500, 200, 0.16, 0.4, 0]], skjelv: [['noise', 500, 80, 0.5, 1, 0], ['triangle', 90, 35, 0.45, 1, 0]], lyn: [['thin', 1800, 200, 0.24, 0.45, 0], ['noise', 5000, 1500, 0.2, 0.4, 0]],
  ko: [['noise', 1500, 100, 0.5, 1, 0], ['pulse', 600, 60, 0.6, 0.6, 0]],
};
const [LOUD, SONG] = [0.34, 0.15];
const REACH = 1.8;
const AHEAD = 0.3;        // sekunder musikken legges i kø på forhånd

export class Pipes {
  constructor(at) { this.at = at; this.beat = 0; this.next = 0; }

  // Byttes lyden i spillet ut, lages alt på nytt i den nye.
  plug(sound) {
    if (this.sound === sound) return Boolean(this.out);
    this.sound = sound;
    this.out = this.way = null;
    if (!sound?.context || sound.context.state === 'closed') return false;
    const { context } = sound;
    this.way = sound.way(this.at, REACH);
    this.out = new GainNode(context, { gain: 1 });
    // En liten TV-høyttaler har verken dyp bass eller skarp diskant.
    this.out.connect(new BiquadFilterNode(context, { type: 'highpass', frequency: 90 })).connect(new BiquadFilterNode(context, { type: 'lowpass', frequency: 6200 })).connect(this.way);
    const wave = (duty) => { const n = 24; const real = new Float32Array(n); for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty); return context.createPeriodicWave(real, new Float32Array(n)); };
    this.waves = { pulse: wave(0.25), thin: wave(0.125) };
    this.hiss = context.createBuffer(1, context.sampleRate / 2, context.sampleRate);
    const data = this.hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.next = 0;
    return true;
  }

  tone([kind, from, to, long, level, wait], when, loud) {
    const { context } = this.sound;
    const at = when + wait;
    const gain = new GainNode(context, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level * loud, at + 0.004);
    gain.gain.setValueAtTime(level * loud, at + long * 0.5);
    gain.gain.linearRampToValueAtTime(0, at + long);
    let source;
    if (kind === 'noise') {
      source = new AudioBufferSourceNode(context, { buffer: this.hiss, loop: true });
      const filter = new BiquadFilterNode(context, { type: 'bandpass', frequency: from, Q: 0.7 });
      filter.frequency.setValueAtTime(from, at);
      filter.frequency.exponentialRampToValueAtTime(to, at + long);
      source.connect(filter).connect(gain);
    } else {
      source = new OscillatorNode(context, kind === 'triangle' ? { type: 'triangle' } : { type: 'custom', periodicWave: this.waves[kind] });
      source.frequency.setValueAtTime(from, at);
      if (to !== from) source.frequency.exponentialRampToValueAtTime(to, at + long);
      source.connect(gain);
    }
    gain.connect(this.out);
    source.start(at);
    source.stop(at + long + 0.02);
    source.onended = () => gain.disconnect();
  }

  play(name) {
    if (!this.out || this.sound.stopped) return;
    for (const e of EFFECTS[name] ?? []) this.tone(e, this.sound.context.currentTime, LOUD);
  }

  // Kalles i hvert bilde. name er melodien som skal gå, eller null.
  sing(name) {
    if (!this.out || this.sound.stopped) return;
    if (name !== this.name) { this.name = name; this.beat = 0; this.next = 0; }
    if (!name) return;
    const tune = TUNES[name];
    const now = this.sound.context.currentTime;
    if (this.next < now) this.next = now + 0.05;
    while (this.next < now + AHEAD) {
      const { beat, next } = this;
      const bar = Math.floor(beat / 16) % tune.lead.length;
      const k = beat % 16;
      const cell = (rows, kind, level, sure) => {
        const row = rows[bar].split(' ');
        if ('.-'.includes(row[k])) return;
        let n = 1;
        while (row[k + n] === '-') n++;
        const f = pitch(row[k]);
        this.tone([kind, f, f, tune.step * (sure ?? n * 0.92), level, 0], next, SONG);
      };
      cell(tune.lead, 'pulse', 0.6);
      cell(tune.bass, 'triangle', 1, 0.9);
      const hit = tune.drum[k];
      if (hit === 'x') this.tone(['triangle', 150, 45, 0.09, 1.1, 0], next, SONG);
      if (hit === 'o') this.tone(['noise', 1800, 900, 0.09, 0.7, 0], next, SONG);
      if (hit === 'h') this.tone(['noise', 7000, 6000, 0.03, 0.3, 0], next, SONG);
      this.beat++;
      this.next += tune.step;
    }
  }

  dispose() { this.way?.disconnect(); this.out = this.way = null; }
}
