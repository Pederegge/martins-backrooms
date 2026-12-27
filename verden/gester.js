// Gester på en datamaskin. V vinker, og rett etterpå velger tallene en annen gest. Vennene ser det på figuren din, også når du er et monster.
// Vennene får bare navnet på gesten, og regner ut hendene selv. Navnet går sammen med evnene, så rommet slipper det gjennom overalt.
import * as THREE from 'three';

export const SIGNS = [
  { id: 'wave', name: 'Wave', long: 2.4 },
  { id: 'point', name: 'Point', long: 2.4 },
  { id: 'thumb', name: 'Thumbs up', long: 2.2 },
  { id: 'clap', name: 'Clap', long: 2 },
  { id: 'chest', name: 'Beat chest', long: 2.2 },
];
const MARK = 'gest:';
const CHOOSE = 5;            // så mange sekunder etter V tallene velger gest
const [IN, OUT] = [0.22, 0.3]; // sekunder armen bruker opp og ned
const AGAIN = 0.35;          // og mellom to gester
const BEAT = { clap: 0.36, chest: 0.27 };
const up = new THREE.Vector3(0, 1, 0);
const smooth = (t) => { const x = THREE.MathUtils.clamp(t, 0, 1); return x * x * (3 - 2 * x); };

// En gest som er i gang, hos deg selv eller hos en venn.
export class Sign {
  constructor(id) { Object.assign(this, { ...SIGNS.find((s) => s.id === id), time: 0, beats: 0 }); }

  get over() { return this.time >= this.long; }

  // Armen går ned med en gang.
  stop() { this.time = Math.max(this.time, this.long - OUT); }

  // Hendene akkurat nå, og on fra 0 til 1 for hvor langt armen er kommet. hit kalles når hendene treffer.
  hands(delta, head, forward, hit) {
    this.time += delta;
    const { id, time: t } = this;
    const on = Math.min(smooth(t / IN), smooth((this.long - t) / OUT));
    const flat = new THREE.Vector3(forward.x, 0, forward.z).normalize();
    const right = new THREE.Vector3(-flat.z, 0, flat.x);
    const way = (x, y, z) => new THREE.Vector3().addScaledVector(right, x).addScaledVector(up, y).addScaledVector(flat, z);
    const hand = (at, direction, thumb, more) => ({ position: way(...at).add(head), direction: way(...direction).normalize(), up: way(...thumb).normalize(), on, ...more });
    const beat = BEAT[id];
    if (beat && t > IN && t < this.long - OUT && Math.floor((t - IN) / beat) >= this.beats) { this.beats++; hit?.(id); }
    const phase = beat ? Math.max(0, t - IN) / beat : 0;
    if (id === 'wave') {
      const lean = 0.5 * Math.sin(t * 11);
      return { R: hand([0.36 + 0.16 * lean, 0.1, 0.36], [Math.sin(lean), Math.cos(lean), 0.1], [-Math.cos(lean), Math.sin(lean), 0], { hold: 0 }) };
    }
    if (id === 'point') {
      const ahead = forward.clone().normalize();
      const thumb = up.clone().addScaledVector(ahead, -ahead.y).normalize();
      return { R: { position: head.clone().add(way(0.2, -0.16, 0)).addScaledVector(ahead, 0.55 + 0.03 * Math.sin(t * 7)), direction: ahead, up: thumb, on, hold: 0 } };
    }
    if (id === 'thumb') return { R: hand([0.3, -0.2 + 0.02 * Math.sin(t * 6), 0.5], [-0.35, 0, 1], [0, 1, 0], { hold: 1, thumbs: true }) };
    if (id === 'clap') {
      const gap = 0.05 + 0.2 * Math.abs(Math.sin(phase * Math.PI));
      const one = (m) => hand([m * gap, -0.2, 0.42], [-m * 0.15, 0.7, 0.7], [0, 0.7, -0.7], { hold: 0 });
      return { R: one(1), L: one(-1) };
    }
    const one = (m, turn) => hand([m * 0.13, -0.36, 0.15 + 0.2 * Math.abs(Math.sin((phase + turn) * Math.PI / 2))], [-m, 0.25, 0.1], [0, 1, 0.1], { hold: 1 });
    return { R: one(1, 0), L: one(-1, 1) };
  }
}

export const signOf = (told) => (typeof told === 'string' && told.startsWith(MARK) ? told.slice(MARK.length) : null);
export const known = (id) => SIGNS.some((s) => s.id === id);

// Lyden av hendene, der de er.
export function clap(game, id, { x, y, z }) {
  if (id === 'clap') game.sound?.from('klapp', [x, y - 0.2, z], { level: 0.8, rate: 0.95 + 0.1 * Math.random(), reach: 3 });
  else game.sound?.from('armslag', [x, y - 0.4, z], { level: 0.55, rate: 0.62 + 0.06 * Math.random(), reach: 3 });
}

export class Signs {
  constructor(game) { Object.assign(this, { game, now: null, choosing: 0, rest: 0 }); }

  // Har du noe viktigere å gjøre med hendene?
  get busy() {
    const { game } = this;
    const { chapter } = game.quest ?? {};
    const pressed = ['KeyX', 'KeyE', 'KeyR'].some((k) => game.keys.has(k));
    return Boolean(game.inVR || !game.running || game.light || game.seated || game.scare || game.travelling || (game.trip && !game.trip.free) || game.swims || pressed
      || game.sword?.swing > 0 || game.firing != null || game.loose?.held || game.launcher?.owned || game.slings?.held || chapter?.building || chapter?.bodiless || (game.keys.has('KeyV') && game.climbable));
  }

  // Tastene. Svarer ja når tasten er brukt opp.
  key(code) {
    if (code === 'KeyV') {
      if (this.busy) return true;
      this.choosing = CHOOSE;
      this.begin('wave');
      return true;
    }
    const n = this.choosing > 0 && !this.busy ? /^Digit([1-5])$/.exec(code)?.[1] : null;
    if (!n) return false;
    this.choosing = CHOOSE;
    this.begin(SIGNS[n - 1].id);
    return true;
  }

  begin(id) {
    if (this.rest > 0 && this.now?.id === id) return;
    this.rest = AGAIN;
    this.now = new Sign(id);
    this.tell(id);
  }

  tell(id) { const { room } = this.game.together; if (!room.alone) room.tell('evne', MARK + id); }

  // Kalles i hvert bilde. Svarer med hendene dine, eller null.
  update(delta) {
    const { game } = this;
    this.choosing = Math.max(0, this.choosing - delta);
    this.rest = Math.max(0, this.rest - delta);
    if (this.busy) {
      this.choosing = 0;
      if (this.now) { this.now = null; this.tell('stop'); }
      return null;
    }
    if (!this.now) return null;
    const hands = this.now.hands(delta, game.head, game.forward, (id) => clap(game, id, game.head));
    if (this.now.over) this.now = null;
    return hands;
  }
}
