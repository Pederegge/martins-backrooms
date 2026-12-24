// Å gå med armene. Du har ikke bein, så hendene drar deg fram.
// En hånd som er nær gulvet eller en vegg, har tak. Drar du den bakover, går kroppen fram.
// Hånden holdes aldri fast i spillet: den er alltid der armen din peker, men stopper foran vegger og gulv.
import * as THREE from 'three';
import { Bane, CELL, HEIGHT } from './bane.js';

const NEAR = 0.07;        // så tykk er hånden, i meter
const STEP = 0.05;        // så tett sjekkes veien fra hodet til hånden
const LONG = 1.65;        // armene i spillet er så mye lengre enn dine egne. Da slipper du å bøye deg
const SHOULDER = 0.2;     // så langt under øynene er skuldrene
const TOUCH = 0.18;       // så nær gulvet må hånden være for å få tak
const SLIP = 0.26;        // og så høyt må den løftes for å slippe
const GRAVITY = 9.8;
const PULL = 1.1;         // så mye lenger kroppen går enn hånden drar
const BACK = 0.15;        // så lite dytter du deg bakover når hånden skal fram igjen
const SIDE = 0.6;         // det samme til siden
const WALL = 0.35;        // og når du dytter rett mot en vegg
const WATER = 0.55;       // så mye av et svømmetak som blir til fart
const FASTEST = 3.6;      // meter i sekundet
const LEAST = 0.12;       // saktere enn dette er bare skjelving på hånden
const WILD = 14;          // fortere enn dette er brillene som har mistet kontrolleren et øyeblikk
const LEAP = 2.6;         // så fort må begge hendene dyttes ned for at du skal hoppe
const HIGHEST = 3.4;      // farten oppover i det høyeste hoppet

const v = new THREE.Vector3();
const front = new THREE.Vector3();

// Hvor høyt er gulvet, bunnen av bassenget eller bakken her?
export function groundOf(bane, x, z) {
  return (bane.groundAt?.(x, z) ?? 0) - bane.depthAt(Math.floor(x / CELL), Math.floor(z / CELL));
}

export const ceilingOf = (bane, x, z) => bane.ceilingAt?.(x, z) ?? HEIGHT;

// Er det vegg her? Svarer med retningen inn i den, eller null. De hemmelige veggene kan du gå gjennom.
export function wallAt(bane, x, z) {
  const cx = Math.floor(x / CELL);
  const cz = Math.floor(z / CELL);
  const u = x - cx * CELL;
  const t = z - cz * CELL;
  const wall = (kind) => kind === 1 || kind === 3;
  if (u < NEAR && wall(bane.edge(true, cx, cz))) return [-1, 0];
  if (u > CELL - NEAR && wall(bane.edge(true, cx + 1, cz))) return [1, 0];
  if (t < NEAR && wall(bane.edge(false, cx, cz))) return [0, -1];
  if (t > CELL - NEAR && wall(bane.edge(false, cx, cz + 1))) return [0, 1];
  const corner = bane.cornerAt(cx, cz);
  if (corner && Bane.fromCorner(corner, u, t) < NEAR) {
    const s = Math.SQRT1_2;
    return [[-s, -s], [s, -s], [s, s], [-s, s]][corner - 1];
  }
  return null;
}

// Hånden i spillet er lenger unna skulderen enn din egen. Begge er sett fra stuegulvet.
export function stretch(palm, eyes) {
  return new THREE.Vector3(
    eyes.x + (palm.x - eyes.x) * LONG,
    eyes.y - SHOULDER + (palm.y - eyes.y + SHOULDER) * LONG,
    eyes.z + (palm.z - eyes.z) * LONG,
  );
}

// Flytter hånden til denne siden av veggen og over gulvet, så at blir endret. Svarer med veggen den møtte, eller null.
export function stopAt(bane, head, at) {
  const dx = at.x - head.x;
  const dz = at.z - head.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / STEP);
  let wall = null;
  for (let i = 1; i <= steps && !wall; i++) {
    wall = wallAt(bane, head.x + (dx * i) / steps, head.z + (dz * i) / steps);
    if (!wall) continue;
    let low = (i - 1) / steps;
    let high = i / steps;
    for (let k = 0; k < 4; k++) {
      const mid = (low + high) / 2;
      if (wallAt(bane, head.x + dx * mid, head.z + dz * mid)) high = mid;
      else low = mid;
    }
    at.x = head.x + dx * low;
    at.z = head.z + dz * low;
  }
  // Der hånden har tak, tegnes den helt nede på gulvet.
  const ground = groundOf(bane, at.x, at.z);
  const above = at.y - ground;
  if (above < 2 * TOUCH) at.y = ground + Math.max(0.02, 2 * (above - TOUCH));
  at.y = Math.min(at.y, ceilingOf(bane, at.x, at.z));
  return wall;
}

export class Arms {
  constructor() {
    this.velocity = new THREE.Vector3();
    this.move = new THREE.Vector3();
    this.boost = 1;
    this.reset();
  }

  reset() {
    this.velocity.set(0, 0, 0);
    this.hands = { L: { touch: false, speed: new THREE.Vector3() }, R: { touch: false, speed: new THREE.Vector3() } };
    this.facing = null; // veien kroppen vender, sett fra stuegulvet
    this.touching = false;
    this.hit = 0; // hvor hardt en hånd nettopp traff noe, til lyden
  }

  letGo() {
    for (const h of Object.values(this.hands)) { h.touch = false; h.last = null; h.speed.set(0, 0, 0); }
    this.velocity.set(0, 0, 0);
    this.touching = false;
    this.hit = 0;
  }

  // palms er { L, R } med hendene sett fra stuegulvet, og eyes er øynene. matrix og turn sier hvor stuegulvet er i spillet.
  // look er veien du ser. Svarer med hvor langt kroppen skal flyttes.
  update(delta, bane, { palms, eyes, matrix, turn, head, look, swimming, grounded }) {
    // Kroppen snur seg etter blikket, men saktere. Da kan du se deg over skulderen mens du flykter.
    const wanted = Math.atan2(look.x, look.z) - turn;
    this.facing ??= wanted;
    const off = wanted - this.facing;
    if (Math.abs(look.y) < 0.92) this.facing += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 1.2);
    front.set(Math.sin(this.facing + turn), 0, Math.cos(this.facing + turn));

    let ahead = 0;
    let aside = 0;
    let down = 0;
    let pushes = 0;
    let grips = 0;
    this.hit = 0;
    for (const side of ['L', 'R']) {
      const hand = this.hands[side];
      const palm = palms[side];
      hand.fresh = false;
      if (!palm) { hand.last = null; hand.touch = false; hand.speed.set(0, 0, 0); continue; }
      const long = stretch(palm, eyes);
      // Farten til hånden, sett fra hodet.
      const from = long.clone().sub(eyes);
      if (hand.last) {
        v.subVectors(from, hand.last).divideScalar(delta).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
        if (v.length() > WILD) v.set(0, 0, 0);
        hand.speed.lerp(v, 0.6);
      }
      hand.last = from;
      const at = long.applyMatrix4(matrix);
      const { y } = at;
      const wall = stopAt(bane, head, at);
      const above = y - groundOf(bane, at.x, at.z);
      const wet = swimming && y < 0;
      const touch = Boolean(wall) || wet || above < (hand.touch ? SLIP : TOUCH);
      if (touch && !hand.touch) {
        hand.fresh = !wet;
        if (hand.fresh) this.hit = Math.max(this.hit, 0.3 + Math.min(0.7, hand.speed.length() / 7));
      }
      hand.touch = touch;
      if (!touch) continue;
      grips++;
      const gain = PULL * this.boost * (wet ? WATER : 1);
      v.copy(hand.speed).multiplyScalar(-gain);
      v.y = 0;
      if (wall) {
        const into = -(v.x * wall[0] + v.z * wall[1]);
        // Dytter du mot veggen, skyver den deg litt bort. Drar du hånden ut av den, skjer det ingenting.
        const keep = into > 0 ? 1 - WALL : 1;
        v.x += wall[0] * into * keep;
        v.z += wall[1] * into * keep;
      }
      const f = v.dot(front);
      const s = v.x * front.z - v.z * front.x;
      ahead = Math.max(ahead, f);
      if (f < 0 && ahead === 0) pushes = Math.min(pushes, f);
      if (Math.abs(s) > Math.abs(aside)) aside = s;
      if (hand.speed.y < 0 && !wall && !wet) down += -hand.speed.y / 2;
    }
    this.touching = grips > 0;

    const top = (swimming ? 1.6 : FASTEST) * this.boost;
    const glide = this.velocity;
    let f = glide.x * front.x + glide.z * front.z;
    let s = glide.x * front.z - glide.z * front.x;
    // Hånden som drar mest, bestemmer. Drar du saktere enn du alt glir, glir du videre.
    const slow = Math.exp(-(swimming ? 1.3 : !grounded ? 0 : grips ? 3 : 1.8) * delta);
    f = ahead > Math.max(f, LEAST) ? ahead : f * slow;
    s = Math.abs(aside * SIDE) > Math.max(Math.abs(s), LEAST) ? aside * SIDE : s * slow * slow;
    if (ahead === 0 && pushes * BACK < f - 0.05 && f < 0.3) f = Math.min(f, pushes * BACK);
    glide.x = front.x * f + front.z * s;
    glide.z = front.z * f - front.x * s;
    const fast = Math.hypot(glide.x, glide.z);
    if (fast > top) { glide.x *= top / fast; glide.z *= top / fast; }

    if (swimming) glide.y = 0;
    else if (grounded && grips === 2 && down > LEAP) glide.y = Math.min(HIGHEST, down * 0.9) * Math.sqrt(this.boost);
    else if (!grounded || glide.y > 0) glide.y = Math.max(-9, glide.y - GRAVITY * delta);
    return this.move.copy(glide).multiplyScalar(delta);
  }

  // Kroppen ligger på bakken.
  rest() { this.velocity.y = Math.max(0, this.velocity.y); }
}
