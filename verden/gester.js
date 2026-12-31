// Gester på en datamaskin. Tallene 1 til 9 gjør hver sin. V vinker og åpner hjulet (gestehjul.js), der musa, styreflaten eller tallene velger en annen gest. Vennene ser det på figuren din, også når du er et monster.
// Vennene får bare navnet på gesten, og regner ut hendene selv. Navnet går sammen med evnene, så rommet slipper det gjennom overalt.
import * as THREE from 'three';

export const SIGNS = [
  { id: 'wave', icon: '👋', name: 'Wave', long: 2.4 },
  { id: 'chest', icon: '🦍', name: 'Beat chest', long: 2.2 },
  { id: 'thumb', icon: '👍', name: 'Thumbs up', long: 2.2 },
  { id: 'five', icon: '✋', name: 'High five', long: 2.8 },
  { id: 'clap', icon: '👏', name: 'Clap', long: 2 },
  { id: 'itch', icon: '🐵', name: 'Ape scratch', long: 2.4 },
  { id: 'dab', icon: '😎', name: 'Dab', long: 1.7 },
  { id: 'heart', icon: '🫶', name: 'Heart', long: 2.6 },
  { id: 'point', icon: '👉', name: 'Point', long: 2.4 },
];
const MARK = 'gest:';
const CHOOSE = 5;            // så mange sekunder etter V tallene velger gest
const [IN, OUT] = [0.22, 0.3]; // sekunder armen bruker opp og ned
const [LEAST, MOST] = [18, 60]; // så langt må musa flyttes før hjulet velger, og så langt husker det
const HELD = 250;            // ms. Slipper du V etter dette, er det et valg
const TAKEN = 200;           // ms. Så lenge etter at en tavle så etter talltastene, er de tavlas
const [MEETS, FACES] = [1.9, 0.5]; // så nær må to være for en high five, i meter, og så rett mot hverandre
const PALMS = 0.45;          // og så nær hånden til en i briller må være hånden din
const AGAIN = 0.35;          // og mellom to gester
const BEAT = { clap: 0.36, chest: 0.27, itch: 9 }; // til kløingen kommer det bare ett rop
const OWN = { itch: { R: [0.12, -0.09, 0.3], L: [-0.12, 0.07, 0.3] }, chest: { R: [0.05, 0.09, 0.14], L: [-0.05, 0.09, 0.14] } }; // så langt flyttes hendene i ditt eget bilde: til siden, opp og fram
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
    if (id === 'five') {
      const push = smooth((t - 0.25) / 0.2); // opp, og så fram
      return { R: hand([0.2, 0.04, 0.34 + 0.16 * push], [0, 1, 0.1], [-1, 0, 0], { hold: 0 }) };
    }
    if (id === 'itch') {
      // Apeklø: den ene hånden på hodet, den andre under armen.
      const rub = Math.sin(t * 21);
      return { R: hand([0.13 + 0.03 * rub, 0.17, 0.12], [-0.9, -0.1, -0.2], [0, 0.3, 1], { hold: 0.45 }), L: hand([-0.12, -0.31 + 0.035 * rub, 0.13], [0.7, 0.7, -0.1], [0, 0.4, 1], { hold: 0.45 }) };
    }
    if (id === 'dab') return { R: hand([-0.14, -0.05, 0.27], [-0.9, 0.42, 0.1], [0.4, 0.9, 0], { hold: 0.15 }), L: hand([-0.62, 0.24, 0.2], [-0.88, 0.46, 0.1], [0.4, 0.9, 0], { hold: 0.05 }) };
    if (id === 'heart') {
      const beats = 0.012 * Math.sin(t * 9);
      const one = (m) => hand([m * (0.085 + beats), -0.1, 0.44], [-m * 0.5, 0.86, 0], [-m * 0.6, -0.8, 0], { hold: 0.42 });
      return { R: one(1), L: one(-1) };
    }
    if (id === 'clap') {
      const gap = 0.05 + 0.2 * Math.abs(Math.sin(phase * Math.PI));
      const one = (m) => hand([m * gap, -0.2, 0.42], [-m * 0.15, 0.7, 0.7], [0, 0.7, -0.7], { hold: 0 });
      return { R: one(1), L: one(-1) };
    }
    const one = (m, turn) => hand([m * 0.12, -0.31, 0.15 + 0.2 * Math.abs(Math.sin((phase + turn) * Math.PI / 2))], [-m, 0.25, 0.1], [0, 1, 0.1], { hold: 1 });
    return { R: one(1, 0), L: one(-1, 1) };
  }
}

export const signOf = (told) => (typeof told === 'string' && told.startsWith(MARK) ? told.slice(MARK.length) : null);
export const known = (id) => SIGNS.some((s) => s.id === id);

// Lyden av hendene, der de er.
export function clap(game, id, { x, y, z }) {
  if (id === 'clap') game.sound?.from('klapp', [x, y - 0.2, z], { level: 0.8, rate: 0.95 + 0.1 * Math.random(), reach: 3 });
  else if (id === 'itch') game.sound?.from('sjimp-glad', [x, y, z], { level: 0.45, rate: 0.98 + 0.12 * Math.random(), reach: 4 });
  else game.sound?.from('armslag', [x, y - 0.4, z], { level: 0.55, rate: 0.62 + 0.06 * Math.random(), reach: 3 });
}

export class Signs {
  constructor(game) { Object.assign(this, { game, now: null, slapped: 0, choosing: 0, rest: 0, wheel: false, picked: null, x: 0, y: 0 }); }

  // Har du noe viktigere å gjøre med hendene?
  get busy() {
    const { game } = this;
    const { chapter } = game.quest ?? {};
    const pressed = ['KeyX', 'KeyE', 'KeyR'].some((k) => game.keys.has(k));
    return Boolean(game.inVR || !game.running || game.light || game.seated || game.scare || game.travelling || (game.trip && !game.trip.free) || game.swims || pressed
      || game.sword?.swing > 0 || game.firing != null || game.loose?.held || game.launcher?.owned || game.slings?.held || chapter?.building || chapter?.box?.open || chapter?.bodiless || (game.keys.has('KeyV') && game.climbable));
  }

  // Hjulet er framme. Da velger musa eller styreflaten en gest i stedet for å snu deg.
  get open() { return this.wheel && this.choosing > 0; }

  // Tastene. Svarer ja når tasten er brukt opp.
  key(code, repeat = false) {
    if (code === 'KeyV') {
      if (repeat || this.busy) return true;
      Object.assign(this, { choosing: CHOOSE, wheel: true, picked: null, x: 0, y: 0, since: performance.now() });
      this.begin('wave');
      return true;
    }
    const n = /^(?:Digit|Numpad)([1-9])$/.exec(code)?.[1];
    if (!n || repeat || this.busy || !(this.choosing > 0 || this.direct)) return false;
    this.take(n - 1);
    return true;
  }

  // Virker tallene uten V først? I Gun Ape velger de våpen, og foran en tavle eller med kort å velge mellom er de opptatt.
  get direct() { const { bane, digitsAt = -Infinity } = this.game; return bane?.key !== 'duell' && performance.now() - digitsAt > TAKEN; }

  // Etter V virker tallene en stund, men hjulet går bort så du kan se deg rundt.
  take(i) {
    this.wheel = false;
    if (this.busy) return;
    if (!this.direct) this.choosing = CHOOSE;
    this.begin(SIGNS[i].id);
  }

  // Musa eller fingeren flyttet seg. Svarer ja når hjulet tok bevegelsen.
  steer(dx, dy) {
    if (!this.open) return false;
    this.x += dx;
    this.y += dy;
    const far = Math.hypot(this.x, this.y);
    if (far > MOST) { this.x *= MOST / far; this.y *= MOST / far; }
    if (far > LEAST) {
      const part = (2 * Math.PI) / SIGNS.length;
      this.picked = Math.round((Math.atan2(this.x, -this.y) + 2 * Math.PI) / part) % SIGNS.length;
      this.choosing = CHOOSE;
    }
    return true;
  }

  // Et klikk velger. Har du ikke pekt på noe, går hjulet bort, og klikket er et vanlig klikk.
  click() {
    if (!this.open) return false;
    if (this.picked === null) { this.wheel = false; return false; }
    this.take(this.picked);
    return true;
  }

  // Du kan også holde V, dra og slippe.
  lift(code) { if (code === 'KeyV' && this.open && this.picked !== null && performance.now() - this.since > HELD) this.take(this.picked); }

  begin(id) {
    if (this.rest > 0 && this.now?.id === id) return;
    this.rest = AGAIN;
    this.now = new Sign(id);
    this.tell(id);
  }

  tell(id) { const { room } = this.game.together; if (!room.alone) room.tell('evne', MARK + id); }

  // High five med en venn. Begge merker det hver for seg, så ingenting sendes. Minst én av dere holder hånden opp fra en tastatur.
  meet(delta) {
    const { game, now } = this;
    this.slapped = Math.max(0, this.slapped - delta);
    if (this.slapped || !game.together.guests?.size) return;
    const mine = now?.id === 'five' && now.time > 0.3 && now.time < now.long - OUT;
    for (const g of game.together.guests.values()) {
      if (!g.shown) continue;
      const theirs = g.sign?.id === 'five' && g.sign.time > 0.3 && g.sign.time < g.sign.long - OUT;
      if (!mine && !theirs) continue;
      const [x, z] = [g.head.x - game.head.x, g.head.z - game.head.z];
      const far = Math.hypot(x, z);
      const raised = mine ? now.palm : g.hands.R?.position;
      const real = Object.values((mine ? g.inVR && g.hands : game.inVR && game.hands()) || {});
      const both = mine && theirs && far < MEETS && x * game.forward.x + z * game.forward.z > FACES * far;
      if (!both && !(raised && real.some((h) => h && h.position.distanceTo(raised) < PALMS))) continue;
      this.slapped = 1;
      const at = raised ? raised.clone() : game.head.clone().lerp(g.head, 0.5);
      game.sound?.from('klapp-2', at.toArray(), { level: 1, rate: 0.95 + 0.12 * Math.random(), reach: 4 });
      game.spark?.(at, 8);
      game.shudder?.(0.8, 90);
      return;
    }
  }

  // Kalles i hvert bilde. Svarer med hendene dine, eller null.
  update(delta) {
    const { game } = this;
    this.choosing = Math.max(0, this.choosing - delta);
    this.rest = Math.max(0, this.rest - delta);
    this.meet(delta);
    if (this.busy) {
      this.choosing = 0;
      if (this.now) { this.now = null; this.tell('stop'); }
      return null;
    }
    if (!this.now) return null;
    const hands = this.now.hands(delta, game.head, game.forward, (id) => clap(game, id, game.head));
    const seen = OWN[this.now.id]; // du skal se hendene dine selv også
    if (seen) for (const [side, [x, y, z]] of Object.entries(seen)) hands[side].position.add(new THREE.Vector3(-game.forward.z, 0, game.forward.x).normalize().multiplyScalar(x)).addScaledVector(up, y).add(new THREE.Vector3(game.forward.x, 0, game.forward.z).normalize().multiplyScalar(z));
    this.now.palm = hands.R?.position;
    if (this.now.over) this.now = null;
    return hands;
  }
}
