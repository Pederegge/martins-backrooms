// Ristingen når du går gjennom en portal eller reiser i superfart. Det er det rundt deg som rister, aldri hodet ditt,
// for da blir man kvalm i brillene. Kontrollerne dirrer i takt, og det rumler dypt.
import { speakers } from './lydbryter.js';

const PULSE = 0.09;   // sekunder mellom hver gang kontrollerne får et nytt støt
const LOUD = 0.55;    // rumlingen på sitt høyeste

export class Shake {
  constructor(game) {
    this.game = game;
    this.time = 0;
    this.wait = 0;
    this.x = this.y = this.z = this.roll = 0; // fra -1 til 1
  }

  // strong er fra 0 til 1. Kalles for hvert bilde så lenge det rister.
  update(delta, strong) {
    this.time += delta;
    const t = this.time;
    const wave = (a, b, c) => strong * (0.5 * Math.sin(t * a) + 0.3 * Math.sin(t * b + 1.7) + 0.2 * Math.sin(t * c + 4.1));
    this.x = wave(47, 71, 103);
    this.y = wave(53, 83, 97);
    this.z = wave(41, 67, 89);
    this.roll = wave(37, 61, 79);
    if (strong < 0.02) return;
    this.rumble(strong);
    this.wait -= delta;
    if (this.wait > 0) return;
    this.wait = PULSE;
    this.game.shudder?.(Math.min(1, strong * (0.6 + 0.4 * Math.random())), PULSE * 1000 + 40);
  }

  // Flytter og vrir noe litt fra der det egentlig står. much er i meter, og turn i radianer.
  move(thing, much, turn) {
    thing.position.x += this.x * much;
    thing.position.y += this.y * much;
    thing.position.z += this.z * much * 0.5;
    thing.rotation.x = this.y * turn * 0.6;
    thing.rotation.z = this.roll * turn;
  }

  // Dyp støy som svinger. Den dør ut av seg selv når ingen holder den oppe, også mens det nye kartet bygges.
  rumble(strong) {
    const { context } = this.game;
    if (!context) return;
    this.sound ??= this.engine(context);
    const { gain } = this.sound;
    const now = context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(LOUD * strong, now, 0.08);
    gain.setTargetAtTime(0, now + 0.5, 0.35);
  }

  engine(context) {
    const long = context.sampleRate * 4;
    const buffer = context.createBuffer(1, long, context.sampleRate);
    const data = buffer.getChannelData(0);
    // Brun støy. Den dras mot null til slutt, så sløyfa ikke klikker.
    let v = 0;
    for (let i = 0; i < long; i++) {
      v = 0.996 * v + 0.06 * (Math.random() * 2 - 1);
      const s = i / context.sampleRate;
      data[i] = v * (0.75 + 0.25 * Math.sin(s * Math.PI * 14)) * Math.min(1, i / 400, (long - i) / 400);
    }
    const noise = new AudioBufferSourceNode(context, { buffer, loop: true });
    const low = new BiquadFilterNode(context, { type: 'lowpass', frequency: 190 });
    const out = new GainNode(context, { gain: 0 });
    noise.connect(low).connect(out).connect(speakers(context));
    noise.start();
    return { gain: out.gain, noise, out };
  }

  stop() {
    this.sound?.noise.stop();
    this.sound?.out.disconnect();
    this.sound = null;
  }
}
