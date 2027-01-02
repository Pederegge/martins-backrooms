import { GRASS, LOBBY, SAND, SHIP } from './bane.js';

// Rommet rundt lydene. En gang av betong, en hangar og en mark klinger ulikt, og det er det øret bruker til å kjenne at rommet er ekte.
// Etterklangen regnes ut for hvert slags sted. Det er bare ett av stedene i gang om gangen, for brillene har ikke mye å gå på.

// long er sekunder til den er borte, dark hvor fort det lyse forsvinner i hertz, wait pusterommet før den begynner, og much styrken.
// slaps er tydelige ekko: [sekunder, styrke].
const PLACES = {
  bygg: { long: 0.8, dark: 2600, wait: 0.008, much: 0.3 },
  lobby: { long: 0.7, dark: 3600, wait: 0.006, much: 0.24 },
  skip: { long: 1.3, dark: 3400, wait: 0.012, much: 0.34, slaps: [[0.031, 0.5], [0.057, 0.35]] },
  hav: { long: 1.5, dark: 700, wait: 0.02, much: 0.5 },
  arena: { long: 1.4, dark: 2200, wait: 0.03, much: 0.26, slaps: [[0.09, 0.5], [0.15, 0.3]] },
  by: { long: 1.2, dark: 1900, wait: 0.05, much: 0.2, slaps: [[0.13, 0.6], [0.21, 0.35]] },
  ute: { long: 0.6, dark: 1500, wait: 0.05, much: 0.08, slaps: [[0.16, 0.4]] },
  oy: { long: 0.6, dark: 1500, wait: 0.05, much: 0.07, slaps: [[0.18, 0.4]] },
  hus: { long: 0.45, dark: 2400, wait: 0.004, much: 0.3 },
  gang: { long: 0.65, dark: 3200, wait: 0.007, much: 0.27, slaps: [[0.034, 0.5], [0.068, 0.35], [0.102, 0.22]] },
  tre: { long: 0.9, dark: 1700, wait: 0.06, much: 0.1, slaps: [[0.2, 0.35], [0.31, 0.2]] },
  dag: { long: 0.9, dark: 1700, wait: 0.06, much: 0.1, slaps: [[0.2, 0.35], [0.31, 0.2]] },
  jungelnatt: { long: 1.1, dark: 1400, wait: 0.06, much: 0.13, slaps: [[0.22, 0.35], [0.34, 0.2]] },
  lek: { long: 0.35, dark: 3000, wait: 0.02, much: 0.07 },
  smelte: { long: 1.9, dark: 1500, wait: 0.03, much: 0.34, slaps: [[0.07, 0.5], [0.12, 0.35]] },
  storm: { long: 0.5, dark: 1200, wait: 0.03, much: 0.07 },
};
const LIKE = { celle: 'skip', hall: 'bygg' }; // steder i atmos.js som låner klangen til et annet
const FADE = 0.12; // sekunder det tar å skru den ned før et bytte
const made = new Map();

function impulse(context, name) {
  if (made.has(name)) return made.get(name);
  const { long, dark, wait, slaps = [] } = PLACES[name];
  const rate = context.sampleRate;
  const n = Math.ceil((wait + long) * rate);
  const buffer = context.createBuffer(2, n, rate);
  for (let c = 0; c < 2; c++) {
    const data = buffer.getChannelData(c);
    const from = Math.floor(wait * rate);
    let low = 0;
    for (let i = from; i < n; i++) {
      const t = (i - from) / rate;
      // Det lyse dør ut før det mørke, slik det gjør i et ekte rom.
      const a = 1 - Math.exp((-2 * Math.PI * dark * (0.35 + 0.65 * Math.exp((-3 * t) / long))) / rate);
      low += a * (Math.random() * 2 - 1 - low);
      data[i] = low * Math.exp((-6.9 * t) / long) * Math.min(1, t * 200 + 0.2);
    }
    for (const [at, much] of slaps) {
      const k = Math.floor((at * (c ? 1.06 : 0.97)) * rate);
      for (let i = 0; i < 90 && k + i < n; i++) data[k + i] += much * Math.exp(-i / 22) * (Math.random() * 1.2 - 0.3);
    }
  }
  made.set(name, buffer);
  return buffer;
}

// Stedene som finnes på et kart. De regnes ut mens kartet lastes, for det ville hakket om det skjedde mens du spiller.
function placesOn(bane) {
  if (bane.key === 'ruinbyen') return ['by', 'storm'];
  if (['jungel', 'overlev'].includes(bane.key) || bane.wilds) return ['dag', 'jungelnatt'];
  if (bane.air) return [bane.air];
  if (bane.sea) return ['hav'];
  const names = new Set({ 'martins-kart': ['skip', 'dag'], romskip: ['dag'] }[bane.key] ?? []); // fra filmene på begynnelsen og slutten
  if (bane.floor.includes(LOBBY)) names.add('lobby');
  if (bane.floor.includes(SAND)) names.add('arena');
  if (bane.floor.includes(GRASS)) names.add('ute').add('hus');
  else {
    if (bane.floor.includes(SHIP)) names.add('skip');
    names.add(bane.key === 'uendelig' ? 'gang' : 'bygg');
  }
  return [...names];
}

export class Klang {
  // Alt som sendes til this.in, kommer ut igjen i out.
  constructor(context, out, bane) {
    this.context = context;
    this.bane = bane;
    this.in = context.createGain();
    this.wet = context.createGain();
    this.wet.gain.value = 0;
    this.wet.connect(out);
    this.halls = new Map();
    this.name = null;
    this.swap = 0;
    for (const name of placesOn(bane)) if (PLACES[name]) this.hall(name);
  }

  // Hvert sted har sin egen, for å bytte innhold i den ene ville hakket hver gang du går inn og ut av vannet.
  // De som ikke får noe inn, står stille.
  hall(name) {
    let hall = this.halls.get(name);
    if (!hall) {
      hall = new ConvolverNode(this.context, { buffer: impulse(this.context, name) });
      hall.connect(this.wet);
      this.halls.set(name, hall);
    }
    return hall;
  }

  // name er stedet slik atmos.js kaller det. Er det ukjent, er det helt tørt.
  update(delta, name, at = null) {
    if (name === 'eng') name = 'ute';
    if (name === 'ute' && at && this.bane.roofAt(Math.floor(at.x / 2), Math.floor(at.z / 2))) name = 'hus';
    if (name === 'bygg' && this.bane.key === 'uendelig') name = 'gang';
    name = LIKE[name] ?? name;
    if (this.swap > 0) {
      this.swap -= delta;
      if (this.swap > 0) return;
      this.in.disconnect();
      const place = PLACES[this.name];
      if (!place) return;
      this.in.connect(this.hall(this.name));
      this.wet.gain.setTargetAtTime(place.much, this.context.currentTime, 0.15);
      return;
    }
    if (name === this.name) return;
    this.name = name;
    this.swap = FADE * 2.5;
    this.wet.gain.setTargetAtTime(0, this.context.currentTime, FADE / 2);
  }

  stop() { this.in.disconnect(); this.wet.disconnect(); }
}
