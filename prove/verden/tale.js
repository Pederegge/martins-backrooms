// Prating med vennene i rommet. Den er på for dem over 13, og for yngre når en voksen har sagt ja, se alder.js. Den slås på på forsiden (tale-side.js) eller i menyene (talevalg.js).
// Lyden går gjennom rommet, så ingen ser hvor de andre er på nettet. Mellom venner spilles den av og blir borte, og ingenting tas opp eller lagres noe sted.
// På de åpne stedene har tjenesten det siste minuttet i minnet, og lagrer det bare når noen melder fra.
// Mikrofonen er bare i bruk når det er noen i rommet som kan høre den. De uten tale hører apelyder når de andre prater, og lager sine egne med hånden foran munnen.
import * as THREE from 'three';
import { friendsOpen } from './alder.js';
import * as nett from './nett.js';
import { block, blocked } from './sperret.js';
import { between, pick } from './smaatt.js';

const RATE = 48000;
const CODE = { codec: 'opus', sampleRate: RATE, numberOfChannels: 1 };
const BITS = 24000;           // bit i sekundet
const PIECE = 0.06;           // sekunder i hver pakke
const PAIR = 0xff;            // to pakker i én melding begynner slik, og så lengden av den første (2 byte). En lydpakke fra oss begynner aldri slik. Antall meldinger bruker av gratisdøgnet
const [QUIET, OVER] = [0.003, 3]; // svakeste lyd som er en stemme, og hvor mye sterkere enn støyen i rommet den må være
const [AIM, LIFT] = [0.08, 8];   // så sterk skal en stemme være, og så mye løfter vi høyst en svak mikrofon
const LOUD = 2;               // så mye høyere stemmene spilles av
const GIVE = [0.9, 0.6, 0.5]; // sekunder lydene og musikken viker etter siste ord, og så mye som er igjen av dem. Venner prater mye, så de viker mindre enn for Mango
const DUMB = 15;              // sekunder uten en eneste lyd før vi sier fra at mikrofonen er stille
const HOLD = 0.5;             // sekunder mikrofonen holdes åpen etter siste lyd
const [EACH, HEAP] = [20, 12]; // pakker i sekundet vi sender, og så mange på likt. Henger spillet mens du snakker, kommer resten av lyden samlet, og den er for gammel til å sendes
const BEFORE = 2;             // pakker fra rett før du begynte, så starten på ordet er med
const [WAIT, LATE] = [0.12, 0.45]; // så lenge venter vi med å spille av, og så langt etter kan vi bli
const VOICES = 6;             // så mange du ikke kjenner, hører du på likt på et åpent sted, de nærmeste først. Med flere er det bare støy
const PRESS = 0.7;            // så lenge må venstre stikke holdes inne for å slå mikrofonen av og på. Et kort trykk bytter våpen
const LEANS = 0.35;           // er stikka skjøvet lenger enn dette, går man, og da teller ikke trykket
const [LOUDEST, RISE, CREEP] = [0.02, 1.01, 1.002]; // så høyt kan støyen i rommet bli, og så fort går den opp når ingen snakker og når noen gjør det. Ellers stenger musikken ute stemmen
const DEAD = 4;               // sekunder uten lyd i det hele tatt før vi henter mikrofonen på nytt. Brillene kan ta den fra oss, for eksempel når de tas av eller menyen er oppe
const AGAIN = [1, 3, 10, 30]; // sekunder mellom forsøkene
const LINGER = 4;             // så lenge beholdes den når det bare er en overgang
const PATIENT = 12;           // sekunder vi venter på at brillene gir oss den
const MOUTH = 0.14;           // så nær munnen er hånden for et rop
const HUNG = [-0.17, -0.15, -0.5]; // hvor merket er foran øynene

export const voiceWorks = () => Boolean(globalThis.AudioEncoder && globalThis.AudioDecoder && globalThis.AudioWorkletNode && navigator.mediaDevices?.getUserMedia);
export const microphone = () => navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
// Ber om å få bruke mikrofonen, så den er klar. Svarer med det som er galt, eller ingenting. Inne i brillene kan ikke alltid spørsmålet vises, og da venter vi ikke for alltid.
const ASKS = 12000;
export async function askMicrophone() {
  const got = microphone().then((stream) => { stream.getTracks().forEach((t) => t.stop()); return ''; }, () => 'The browser did not allow the microphone.');
  const waited = new Promise((ok) => { setTimeout(ok, ASKS, 'Allow the microphone on the start page first.'); });
  return Promise.race([got, waited]);
}

// Merket for mikrofonen: på, i bruk, eller av med en strek over.
function drawMic(pen, state) {
  const colour = { on: '#cfe8d8', talking: '#5dff8f', off: '#ff6a5a', silent: '#ffb347' }[state];
  pen.clearRect(0, 0, 128, 128);
  pen.fillStyle = 'rgba(7, 8, 8, .6)';
  pen.beginPath(); pen.arc(64, 64, 60, 0, 7); pen.fill();
  Object.assign(pen, { strokeStyle: colour, fillStyle: colour, lineWidth: 8, lineCap: 'round' });
  if (state === 'talking') { pen.beginPath(); pen.arc(64, 64, 55, 0, 7); pen.stroke(); }
  pen.beginPath(); pen.roundRect(50, 26, 28, 46, 14); pen.fill();
  pen.beginPath(); pen.arc(64, 58, 25, 0.2, Math.PI - 0.2); pen.stroke();
  pen.beginPath(); pen.moveTo(64, 84); pen.lineTo(64, 98); pen.moveTo(50, 100); pen.lineTo(78, 100); pen.stroke();
  if (state === 'off') { pen.beginPath(); pen.moveTo(30, 98); pen.lineTo(98, 28); pen.stroke(); }
}

// Pakkene i en melding, én eller to.
function parted(data) {
  const all = new Uint8Array(data);
  if (all[0] !== PAIR || all.length < 5) return [data];
  const cut = 3 + (all[1] << 8) + all[2];
  return cut < all.length ? [data.slice(3, cut), data.slice(cut)] : [];
}

// Løfter stemmen, og runder av toppene så ingenting blir skarpt.
function lift(samples, gain) {
  if (gain <= 1) return samples;
  return samples.map((x) => Math.tanh(x * gain));
}

// Stemmen til en av de andre. Den kommer fra munnen til apen. Laget ditt høres overalt.
class Speaker {
  constructor(context) {
    Object.assign(this, { context, next: 0, level: 0, levels: [] });
    this.gain = new GainNode(context, { gain: LOUD });
    // Taket ligger før avstanden. Lå det etter, ble en som står langt unna, nesten like høy som en som står nær.
    this.roof = new DynamicsCompressorNode(context, { threshold: -10, ratio: 12, attack: 0.002 });
    this.gain.connect(this.roof);
    this.near = new PannerNode(context, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 1.6, rolloffFactor: 0.7 });
    // Laget høres like godt overalt. Er dere på samme sted, kommer stemmen fra riktig retning, men blir ikke svakere.
    this.mate = new PannerNode(context, { panningModel: 'equalpower', rolloffFactor: 0 });
    this.straight = new GainNode(context, { gain: 0.8 });
    this.far = new BiquadFilterNode(context, { type: 'bandpass', frequency: 1500, Q: 0.8 });
    this.near.connect(context.destination);
    for (const node of [this.far, this.mate, this.straight]) node.connect(context.destination);
    this.decoder = new AudioDecoder({ output: (sound) => this.play(sound), error: (error) => { console.warn(error); this.broken = true; } });
    this.decoder.configure(CODE);
  }

  hear(data) {
    if (this.broken) return;
    this.decoder.decode(new EncodedAudioChunk({ type: 'key', timestamp: 0, data }));
  }

  play(sound) {
    const { context } = this;
    const samples = new Float32Array(sound.numberOfFrames);
    sound.copyTo(samples, { planeIndex: 0, format: 'f32-planar' });
    sound.close();
    const now = context.currentTime;
    if (this.next < now) this.next = now + WAIT;
    if (this.next > now + LATE || !samples.length) return; // nettet hang, og vi hopper fram til det som sies nå
    const buffer = context.createBuffer(1, samples.length, RATE);
    buffer.copyToChannel(samples, 0);
    const source = new AudioBufferSourceNode(context, { buffer });
    source.connect(this.gain);
    source.start(this.next);
    this.levels.push([this.next, Math.sqrt(samples.reduce((a, x) => a + x * x, 0) / samples.length)]);
    this.next += buffer.duration;
  }

  update(delta, guest, mate) {
    const now = this.context.currentTime;
    let loud = 0;
    while (this.levels.length && this.levels[0][0] < now - PIECE) this.levels.shift();
    if (this.levels[0]?.[0] <= now) [[, loud]] = this.levels;
    this.level += (Math.min(1, loud * 7) - this.level) * Math.min(1, delta * 18);
    const here = Boolean(guest?.shown);
    const way = mate ? here ? this.mate : this.straight : here ? this.near : this.far;
    if (way !== this.way) {
      this.way = way;
      this.roof.disconnect();
      this.roof.connect(way);
    }
    if (here) for (const [axis, v] of [['X', guest.head.x], ['Y', guest.head.y - 0.1], ['Z', guest.head.z]]) way[`position${axis}`].value = v;
  }

  stop() {
    if (this.decoder.state !== 'closed') this.decoder.close();
    for (const node of [this.gain, this.roof, this.near, this.far, this.mate, this.straight]) node.disconnect();
  }
}

export class Voice {
  constructor(together) {
    Object.assign(this, { together, room: together.room, speakers: new Map(), loud: new Map(), muted: new Set(), on: true, open: 0, noise: 0.004, strength: AIM, sought: 0, kept: [], state: '', near: 0, rest: 0, stamp: 0, problem: '', fails: 0, dead: 0, alive: 0, idle: 0, held: 0 });
    const { room } = this;
    room.on('inne', () => { this.muted.clear(); this.again = 0; this.prove(); });
    room.on('sperr', (them) => { block(them); this.silence(them.seat); });
    room.on('lyd', (seat, data) => this.hear(seat, data));
    room.on('snakk', ({ seat, on }) => { if (on) this.loud.set(seat, 0); else this.loud.delete(seat); });
    room.on('borte', ({ seat }) => this.forget(seat));
    room.on('ut', () => this.close());
    room.hear('rop', (d, seat) => this.call(together.guests.get(seat), d?.n));
    addEventListener('keydown', (e) => { if (e.repeat || !room.inside || !together.game.running) return; if (e.code === 'KeyM') this.toggle(); if (e.code === 'KeyN') this.shout(); });
  }

  // Er det en voksen som har sagt ja, og har tjenesten åpnet?
  get able() { return this.room.inside && this.room.talk; }

  // Mikrofonen er på, men har ikke gitt noen lyd ennå. Ofte er det feil mikrofon, eller en som er skrudd ned.
  get silent() { return Boolean(this.mic) && this.on && this.sought > DUMB; }

  // Navnet på mikrofonen, slik nettleseren sier det.
  get micName() { return (this.mic?.stream.getAudioTracks()[0]?.label ?? '').replace(/^Default - |\s*\([^)]*\)/g, '').slice(0, 22) || 'the microphone'; }

  get talking() { return this.able && this.on && this.open > 0; }

  // Noen som kan høre oss.
  get heard() { return [...this.room.people.values()].some((p) => p.talk); }

  isLoud(seat) { return this.loud.has(seat) || (this.speakers.get(seat)?.level ?? 0) > 0.05; }

  // Viser rommet hvem vi er. Navnet er fra ordlistene, og det er bare med konto.
  async prove() {
    if (this.room.open) return; // der er det ingen konto, og de du har blokkert, er sagt fra om når du går inn
    const list = blocked();
    if (list.length) this.room.post({ t: 'sperret', list: list.map((b) => b.key) });
    const pass = await nett.pass();
    if (!pass || !this.room.inside) return;
    this.room.post({ t: 'bevis', b: pass });
  }

  toggle() {
    if (!this.able) return;
    this.on = !this.on;
    this.quiet();
    this.stamp++;
    const { game } = this.together;
    game.sound?.once('knapp');
    game.say?.(`Your microphone is ${this.on ? 'on' : 'off'}.${this.on ? '' : `\n${game.inVR ? 'Hold the left stick in' : 'Press M'} to turn it on.`}`, 3);
  }

  mute(seat, on = !this.muted.has(seat)) {
    if (on) this.muted.add(seat); else this.muted.delete(seat);
    this.room.post({ t: 'demp', seat, on });
    if (on) this.silence(seat);
    this.stamp++;
  }

  silence(seat) {
    this.muted.add(seat);
    this.speakers.get(seat)?.stop();
    this.speakers.delete(seat);
    this.loud.delete(seat);
  }

  forget(seat) {
    this.speakers.get(seat)?.stop();
    this.speakers.delete(seat);
    this.loud.delete(seat);
    this.muted.delete(seat);
  }

  // Snakker det nok av dem som er nærmere deg enn denne?
  drowned(seat) {
    const { guests } = this.together;
    if (!this.room.open || this.room.mate(seat) || this.speakers.size < VOICES) return false;
    const far = guests.get(seat)?.far ?? Infinity;
    let nearer = 0;
    for (const [s, { level }] of this.speakers) if (s !== seat && level > 0.05 && !this.room.mate(s) && (guests.get(s)?.far ?? Infinity) < far) nearer++;
    return nearer >= VOICES;
  }

  hear(seat, data) {
    const { context } = this.together.game;
    if (!this.able || this.muted.has(seat) || !context || this.drowned(seat)) return;
    let s = this.speakers.get(seat);
    if (s?.broken) { s.stop(); s = null; }
    if (!s) this.speakers.set(seat, s = new Speaker(context));
    for (const part of parted(data)) s.hear(part);
  }

  // --- Mikrofonen ---

  async start() {
    if (this.mic || this.starting || this.clock < (this.again ?? 0)) return;
    this.starting = true;
    let stream;
    let context;
    try {
      stream = await this.fetchMic();
      context = new AudioContext({ sampleRate: RATE });
      await context.audioWorklet.addModule(new URL('./tale-mikrofon.js', import.meta.url));
      const node = new AudioWorkletNode(context, 'mikrofon', { numberOfOutputs: 0 });
      const encoder = new AudioEncoder({ output: (chunk) => this.packed(chunk), error: (error) => { console.warn(error); this.retry(); } });
      encoder.configure({ ...CODE, bitrate: BITS, opus: { frameDuration: PIECE * 1e6 } });
      new MediaStreamAudioSourceNode(context, { mediaStream: stream }).connect(node);
      node.port.onmessage = ({ data }) => this.listen(data);
      this.mic = { stream, context, node, encoder, time: 0 };
      this.began = this.clock;
      this.problem = '';
      this.dead = 0;
      this.alive = this.clock;
      this.sought = 0;
      this.strength = AIM;
      context.resume();
    } catch (error) {
      console.warn(error);
      this.problem = 'NO MICROPHONE';
      this.again = this.clock + AGAIN[Math.min(this.fails++, AGAIN.length - 1)];
      stream?.getTracks().forEach((t) => t.stop());
      context?.close();
    } finally { this.starting = false; this.stamp++; }
    if (!this.wanted) this.close();
  }

  // Svarer ikke brillene, prøver vi igjen senere. Kommer den likevel, slippes den.
  fetchMic() {
    let late = false;
    return new Promise((ok, no) => {
      const wait = setTimeout(() => { late = true; no(new Error('mikrofonen kom ikke')); }, PATIENT * 1000);
      microphone().then((stream) => { clearTimeout(wait); if (late) stream.getTracks().forEach((t) => t.stop()); else ok(stream); }, (error) => { clearTimeout(wait); no(error); });
    });
  }

  // Har den sluttet å virke, hentes den på nytt.
  retry() {
    this.close();
    this.again = this.clock + AGAIN[Math.min(this.fails++, AGAIN.length - 1)];
  }

  check() {
    const { mic } = this;
    if (mic.context.state !== 'running' && mic.context.state !== 'closed') mic.context.resume().catch(() => {});
    if (mic.encoder.state !== 'configured' || mic.stream.getAudioTracks()[0]?.readyState === 'ended' || this.clock - this.alive > DEAD || this.dead > DEAD) this.retry();
    else if (!this.dead && this.fails && this.clock - this.began > 20) this.fails = 0;
  }

  // Slipper mikrofonen helt, så brillene viser at den ikke er i bruk.
  close() {
    this.quiet();
    const { mic } = this;
    this.mic = null;
    if (!mic) return;
    mic.node.port.onmessage = null;
    mic.stream.getTracks().forEach((t) => t.stop());
    if (mic.encoder.state !== 'closed') mic.encoder.close();
    mic.context.close();
  }

  quiet() {
    if (this.open > 0) this.room.post({ t: 'snakk', on: false });
    this.open = 0;
    this.first = null;
    this.kept.length = 0;
  }

  // 60 ms fra mikrofonen. Bare når noen snakker, sendes det noe.
  listen(samples) {
    const { mic } = this;
    this.alive = this.clock;
    this.dead = samples.some((x) => x !== 0) ? 0 : this.dead + PIECE;
    if (!mic || !this.wanted || mic.encoder.state !== 'configured') return;
    const level = Math.sqrt(samples.reduce((a, x) => a + x * x, 0) / samples.length);
    this.noise = Math.min(level < this.noise ? level + 0.5 * (this.noise - level) : this.noise * (this.open > 0 ? CREEP : RISE) + 1e-6, LOUDEST);
    const was = this.open > 0;
    if (level > Math.max(QUIET, this.noise * OVER)) { this.open = HOLD; this.sought = -Infinity; this.strength += (level - this.strength) * 0.1; } else this.open = Math.max(0, this.open - PIECE);
    if (this.open > 0 !== was) this.room.post({ t: 'snakk', on: !was });
    const sound = new AudioData({ format: 'f32-planar', sampleRate: RATE, numberOfFrames: samples.length, numberOfChannels: 1, timestamp: mic.time, data: lift(samples, Math.min(LIFT, AIM / this.strength)) });
    mic.time += PIECE * 1e6;
    mic.encoder.encode(sound);
    sound.close();
  }

  packed(chunk) {
    const data = new Uint8Array(chunk.byteLength);
    chunk.copyTo(data);
    this.kept.push(data);
    if (this.open > 0) { for (const d of this.kept) if (this.paced()) this.pass(d); this.kept.length = 0; } else this.pass(null);
    while (this.kept.length > BEFORE) this.kept.shift();
  }

  // På de åpne stedene går to og to pakker sammen. En venn kan ha en eldre utgave som ikke kjenner dem, så der går de hver for seg. Uten data sendes den som er igjen.
  pass(data) {
    const { first, room } = this;
    this.first = null;
    if (!first) { if (data && room.open) this.first = data; else if (data) room.voice(data); return; }
    if (!data) { room.voice(first); return; }
    const both = new Uint8Array(3 + first.length + data.length);
    both.set([PAIR, first.length >> 8, first.length & 255]);
    both.set(first, 3);
    both.set(data, 3 + first.length);
    room.voice(both);
  }

  // Er det plass til en pakke til? Tjenesten kaster ut den som sender for fort.
  paced(now = performance.now()) {
    this.spare = Math.min(HEAP, (this.spare ?? HEAP) + ((now - (this.last ?? now)) / 1000) * EACH);
    this.last = now;
    if (this.spare < 1) return false;
    this.spare--;
    return true;
  }

  // --- Apelyder for dem uten tale ---

  shout() {
    if (this.rest > 0 || this.room.alone) return;
    this.rest = 0.9;
    const n = Math.floor(Math.random() * 3);
    this.room.tell('rop', { n });
    this.together.game.sound?.once(['sjimp-rop', 'sjimp-glad', 'sjimp-klynk'][n]);
  }

  call(guest, n) {
    if (!guest?.shown || this.muted.has(guest.seat)) return;
    this.together.game.sound?.from(['sjimp-rop', 'sjimp-glad', 'sjimp-klynk'][n] ?? 'sjimp-rop', guest.head.toArray(), { level: 1, reach: 6 });
  }

  // Hånden foran munnen er et rop.
  gesture(delta) {
    const { game } = this.together;
    if (!game.inVR || game.trip) return;
    const mouth = game.head.clone().addScaledVector(game.forward, 0.08);
    mouth.y -= 0.1;
    const there = Object.values(game.hands()).some((h) => h.position.distanceTo(mouth) < MOUTH);
    this.near = there ? this.near + delta : 0;
    if (this.near > 0.18 && !this.called) { this.called = true; this.shout(); }
    if (!there) this.called = false;
  }

  // Stikka på venstre kontroller: hold den inne for å slå mikrofonen av og på. Et kort trykk bytter våpen og bruker evnen, og skal ikke røre mikrofonen.
  stick(delta) {
    let down = false;
    let leans = false;
    for (const s of this.together.game.renderer.xr.getSession?.()?.inputSources ?? []) {
      if (s.handedness !== 'left') continue;
      down = Boolean(s.gamepad?.buttons[3]?.pressed);
      leans = Math.hypot(s.gamepad?.axes[2] ?? 0, s.gamepad?.axes[3] ?? 0) > LEANS;
    }
    if (!down) { this.held = 0; return; }
    if (this.held === Infinity) return; // dette trykket er brukt
    this.held = leans ? 0 : this.held + delta;
    if (this.held < PRESS) return;
    this.held = Infinity;
    this.toggle();
  }

  // --- Hvert bilde ---

  get wanted() { return this.able && this.on && this.heard && voiceWorks() && friendsOpen() && Boolean(this.together.game.running || this.together.game.travelling); }

  update(delta) {
    const { together, room } = this;
    const { game } = together;
    this.clock = (this.clock ?? 0) + delta;
    this.rest -= delta;
    room.sayVoice();
    this.idle = this.wanted ? 0 : this.idle + delta;
    if (this.wanted && !this.mic) this.start(); else if (this.mic && (!(this.able && this.on && friendsOpen()) || this.idle > LINGER)) this.close(); else if (this.mic && this.wanted) this.check();
    if (this.mic && this.on) { const was = this.silent; this.sought += delta; if (this.silent !== was) this.stamp++; }
    if (this.able && game.inVR) this.stick(delta);
    if (room.inside && !this.able) this.gesture(delta);
    for (const [seat, s] of this.speakers) s.update(delta, together.guests.get(seat), room.mate(seat));
    this.giveWay();
    for (const [seat, left] of this.loud) {
      const guest = together.guests.get(seat);
      // Uten tale hører du at den prater, men ikke hva den sier.
      if (this.able || !guest?.shown || this.muted.has(seat)) continue;
      this.loud.set(seat, left - delta);
      if (left > delta) continue;
      this.loud.set(seat, between(0.35, 0.8));
      game.sound?.from(pick(['sjimp-glad', 'sjimp-klynk', 'sjimp-rop']), guest.head.toArray(), { level: 0.6, rate: between(1.1, 1.45), reach: 4 });
    }
    for (const [seat, guest] of together.guests) guest.speaks = this.isLoud(seat) ? Math.max(0.25, this.speakers.get(seat)?.level ?? 0.4 + 0.4 * Math.sin(this.clock * 19)) : 0;
    const { sound } = game;
    if (sound && [...together.guests.values()].some((g) => g.speaks)) sound.spoken = sound.context.currentTime + 0.7; // litt lenger enn ordene, så det ikke går opp og ned mellom dem
    this.badge();
  }

  // Musikken og lydene i spillet går ned mens noen snakker, litt mindre enn for Mango. Snakker Mango lenger, får det stå.
  giveWay() {
    const { sound } = this.together.game;
    if (!sound || ![...this.speakers.values()].some((s) => s.level > 0.05)) return;
    if ((sound.quiet ?? 0) < sound.context.currentTime + GIVE[0] / 2) sound.give(...GIVE);
  }

  badge() {
    const { camera } = this.together.game;
    const state = !this.able ? '' : !this.on || this.problem ? 'off' : this.talking ? 'talking' : this.silent ? 'silent' : 'on';
    if (state === this.state) return;
    this.state = state;
    if (!this.mark) {
      const canvas = Object.assign(document.createElement('canvas'), { width: 128, height: 128 });
      this.pen = canvas.getContext('2d');
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      this.mark = new THREE.Mesh(new THREE.PlaneGeometry(0.034, 0.034), new THREE.MeshBasicMaterial({ map, transparent: true, depthTest: false, fog: false }));
      this.mark.position.set(...HUNG);
      this.mark.renderOrder = 999;
      camera.add(this.mark);
    }
    this.mark.visible = Boolean(state);
    if (!state) return;
    drawMic(this.pen, state);
    this.mark.material.map.needsUpdate = true;
  }
}
