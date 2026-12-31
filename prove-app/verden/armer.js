// Å gå med armene. Du har ikke bein, så hendene drar deg fram.
// En hånd som er nær gulvet eller en vegg, har tak. Drar du den bakover, går kroppen fram.
// Hånden holdes aldri fast i spillet: den er alltid der armen din peker, men stopper foran vegger og gulv.
import * as THREE from 'three';
import { Bane, CELL, HEIGHT } from './bane.js';

const NEAR = 0.07;        // så tykk er hånden, i meter
const STEP = 0.05;        // så tett sjekkes veien fra hodet til hånden
const LONG = 1.65;        // armene i spillet er så mye lengre enn dine egne. Da slipper du å bøye deg
const SHOULDER = 0.2;     // så langt under øynene er skuldrene
const TOUCH = 0.26;       // så nær gulvet må hånden være for å få tak
const SLIP = 0.32;        // og så høyt må den løftes for å slippe
export const GRAVITY = 9.8;
export const FALLS = 20;   // raskere enn dette faller du aldri, i meter i sekundet
const HELD = 1.2;         // høyere opp enn dette senker ikke armene deg ned igjen
const EDGE = 0.25;        // er bakken så mye lavere enn der du satte hendene, har du gått ut over en kant
const PULL = 1.4;         // så mye lenger kroppen går enn hånden drar
const RHYTHM = 0.35;      // så mye mer gir hvert tak når du har fått opp farten
const PULLED = 0.14;      // så langt må din egen hånd dra før taket teller med i rytmen, i meter
const GAIN = 0.34;        // så mye øker rytmen for hvert tak. Tre tak på rad gir full fart
const BRISK = [0.6, 1.7];  // rolige tak bygger ikke fart, så du fortsatt kan gå forsiktig
const REST = 1.1;         // sekunder uten nytt tak før rytmen går tapt
const ROLL = [6, 1.35];   // så fort mister du farten når du bare glir: etter ett rolig drag, og når du har fått opp rytmen
const LULL = [0.55, 0.8];   // sekunder uten nytt tak før du bremser, også når du hadde rytmen inne
const STOPS = 32;         // så fort stopper du når armene ikke er på vei til et nytt tak. Ingen glid (Peder og Martin 28.12.2026)
const COAST = 0.05;       // så lenge etter at en hånd svingte fram, regnes du for å være på vei videre, i sekunder
const LANDS = 32;         // så fort stopper du når du lander fra et hopp, en sopp eller et tau og ikke drar deg videre
const LANDING = [0.12, 0.25]; // så lenge må du ha vært i lufta for at det er en landing, og så lenge bremser den, i sekunder
const SWINGS = 0.7;       // så fort svinger en hånd som skal fram til neste tak, i meter i sekundet
const NIGH = 0.6;         // så nær bakken er du fortsatt på den når du verken hopper eller faller fra en kant, i meter
const DIPS = 0.3;         // så mye følger du bakken ned uten å falle
const DOWNHILL = 3;       // og så fort, i meter i sekundet
const BRAKE = 14;         // og når en hånd holdes i ro mot bakken
const PLANTED = 0.1;      // så lenge må den ha vært i ro, i sekunder
const DRAGS = [5, 1];     // så mye holder en hånd igjen når den drar saktere enn du glir: uten og med rytmen inne
const STILL = 0.5;        // saktere enn dette holder hånden igjen, i meter i sekundet
const BACK = 0.15;        // så lite dytter du deg bakover når hånden skal fram igjen
const PRESSED = [0.12, 0.22]; // holder du hånden så nær gulvet mens den går fram, er det fordi du vil rygge, og da virker taket helt
const SHOVED = [0.05, 0.15]; // så langt må din egen hånd ha skjøvet først, når du står og når du er i fart framover. Da teller ikke det at hånden lander eller løftes
const FLOW = 0.8;         // så lenge etter et tak framover regnes du for å være på vei fram, i sekunder. Da er en hånd som når veggen foran deg, ikke et skyv
const LEVEL = 0.6;        // går hånden brattere enn dette, er den på vei ned til gulvet eller opp fra det
const UNDER = 0.05;       // drar den ene hånden mens den andre skyver, bestemmer den som er så mye lavere
const BACKING = 0.6;      // så lenge etter et slikt skyv regnes du for å rygge, i sekunder
const SIDE = 0.6;         // det samme til siden
const WALL = 0.35;        // og når du dytter rett mot en vegg
const WATER = 1.14;       // så mye av et langt svømmetak som blir til fart
const SWIM = 3.3;         // det raskeste du svømmer, i meter i sekundet
const TAKE = [0.08, 0.22]; // så langt må din egen hånd dra før taket begynner å virke, og før det virker helt. Kort hundesvømming gir mindre
const PADDLE = 0.3;        // så mye av farten du likevel får av små plask
const PRESS = [0.03, 0.12]; // det samme når du skyver hendene ned for å stige
const SCOOP = 0.35;       // så mye av bevegelsen nedover som også driver deg fram
const SWEEP = 0.7;        // så mye av bevegelsen ut til siden som teller i et brysttak
const GLIDE = [0.4, 4.5];  // så fort mister du farten i vannet: mellom to tak, og når du har sluttet å svømme
const DONE = [0.1, 0.45]; // så lenge etter et tak begynner vannet å bremse, og så lenge til det bremser helt, i sekunder. En hånd på vei fram til neste tak teller som svømming
const TURNS = 9;          // så fort svinger farten i vannet dit du ser
const REACHING = 0.4;     // så fort går hånden da, i meter i sekundet
const DRIFT = [0.9, 0.3];  // så fort flyter du opp når du ikke gjør noe: i et basseng, og i havet
export const AFLOAT = 0.22; // så høyt over kanten er øynene når du flyter
const SINK = 0.1;         // så langt kan hånden presses ned før den løfter kroppen
const RISE = 2.4;         // så fort kan armene løfte deg, og
const LOWER = 1.6;        // så rolig kommer du ned igjen, i meter i sekundet
const REACH = 0.12;       // så langt fra barken kan hånden være og fortsatt ha tak i en stamme
const LOOSE = 0.3;        // og så langt ut må den før den slipper
const CLIMB = 5;          // det raskeste du drar deg opp en stamme
const FLING = 3.4;        // og farten du har med deg når du slipper
const FIRM = 45;          // så stivt sitter hånden fast. Lavere gjør skjelvingen mindre, men da henger kroppen etter
const LEASH = 0.12;       // stopper noe kroppen, flytter taket seg med når hånden er så langt unna, i meter
const FASTEST = 4.4;      // meter i sekundet, før du har fått opp rytmen
const FASTEST_BACK = 2.6; // og bakover, der du ikke ser hvor du skal
const FLYING = 1.2;       // og så mye fortere går det med full rytme
const LEAST = 0.12;       // saktere enn dette er bare skjelving på hånden
const WILD = 14;          // fortere enn dette er brillene som har mistet kontrolleren et øyeblikk
const LEAP = 2.6;         // så fort må begge hendene dyttes ned for at du skal hoppe
const EACH = 0.9;         // og så fort må hver av dem. Ellers hoppet du når en hånd slo hardt i bakken mens du løp
const LEDGE = 0.35;       // så høyt over føttene er noe en kant og ikke gulv, i meter
const HIGHEST = 3.9;      // farten oppover i det høyeste hoppet
const PRESSED_UP = 4.3;   // og når du hopper med knappen. Det blir 94 cm
const SURFACING = [1.9, 3.2]; // under vann stiger du med den, og i vannflaten kommer du opp på kanten

const v = new THREE.Vector3();
const front = new THREE.Vector3();
const course = new THREE.Vector3();
const CLIFF = [0, 0];
const smooth = THREE.MathUtils.smoothstep;

// Hvor høyt er gulvet, bunnen av bassenget eller bakken her?
export function groundOf(bane, x, z) {
  return (bane.groundAt?.(x, z) ?? 0) - (bane.abyss ? bane.deepAt(x, z) : bane.depthAt(Math.floor(x / CELL), Math.floor(z / CELL)));
}

const ceilingOf = (bane, x, z) => bane.ceilingAt?.(x, z) ?? HEIGHT;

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

// Stammen hånden er inntil, eller null. bane.trunks er loddrette stammer: { x, z, r, top }, i meter.
export function trunkAt(bane, x, y, z, reach = REACH) {
  if (!bane.trunks) return null;
  return bane.trunks.find((t) => y < t.top && y > (t.low ?? -Infinity) && Math.hypot(x - t.x, z - t.z) < t.r + NEAR + reach) ?? null;
}

// Stopper hånden mot barken. Svarer med stammen den møtte. over er stammen hånden alt ligger oppå, og der blir den når du presser.
export function stopAtTrunk(bane, head, at, over = null) {
  let met = null;
  for (const t of bane.trunks ?? []) {
    const wide = t.r + NEAR;
    if (over && (t === over || (t.log && over.log)) && Math.hypot(at.x - t.x, at.z - t.z) < wide) { at.y = Math.max(at.y, t.top + 0.02); continue; }
    const [hx, hz] = [head.x - t.x, head.z - t.z];
    const [dx, dz] = [at.x - head.x, at.z - head.z];
    const c = hx * hx + hz * hz - wide * wide;
    if (c <= 0) continue; // du står oppå den
    const a = dx * dx + dz * dz;
    const b = hx * dx + hz * dz;
    const under = b * b - a * c;
    if (a < 1e-6 || under < 0) continue;
    const k = (-b - Math.sqrt(under)) / a;
    if (k < 0 || k > 1) continue;
    if (at.y >= t.top - 0.02) {
      // Over kanten: hånden legger seg oppå.
      if (Math.hypot(at.x - t.x, at.z - t.z) < wide) at.y = Math.max(at.y, t.top + 0.02);
      continue;
    }
    at.x = head.x + dx * k;
    at.z = head.z + dz * k;
    met = t;
  }
  return met;
}

// Hånden i spillet er lenger unna skulderen enn din egen. Begge er sett fra stuegulvet.
export function stretch(palm, eyes) {
  return new THREE.Vector3(
    eyes.x + (palm.x - eyes.x) * LONG,
    eyes.y - SHOULDER + (palm.y - eyes.y + SHOULDER) * LONG,
    eyes.z + (palm.z - eyes.z) * LONG,
  );
}

// Veien du svømmer: dit du ser. Ligger du i vannflaten og ser omtrent rett fram, blir du der. Ser du ned, dukker du.
export function nose(look, onTop, out) {
  out.copy(look);
  if (onTop ? look.y > -0.4 : Math.abs(look.y) < 0.12) out.y = 0;
  return out.lengthSq() > 1e-6 ? out.normalize() : out.set(0, 0, -1);
}

// Flytter hånden til denne siden av veggen og over gulvet, så at blir endret. Svarer med veggen den møtte, eller null.
export function stopAt(bane, head, at) {
  const dx = at.x - head.x;
  const dz = at.z - head.z;
  const steps = Math.ceil(Math.hypot(dx, dz) / STEP);
  // Bassengkanten er en vegg for den som er under vann.
  const meets = (x, z, t) => wallAt(bane, x, z) ?? (groundOf(bane, x, z) > head.y + 0.05 || bane.solidAt?.(x, head.y + (at.y - head.y) * t, z) ? CLIFF : null);
  let wall = null;
  for (let i = 1; i <= steps && !wall; i++) {
    wall = meets(head.x + (dx * i) / steps, head.z + (dz * i) / steps, i / steps);
    if (!wall) continue;
    let low = (i - 1) / steps;
    let high = i / steps;
    for (let k = 0; k < 4; k++) {
      const mid = (low + high) / 2;
      if (meets(head.x + dx * mid, head.z + dz * mid, mid)) high = mid;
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
    this.pull = 1; // hvor hardt du dras ned. Månehoppet i Sandbox er lavere
    this.spring = 1; // hvor høyt figuren du er, hopper, se figurer.js
    this.reset();
  }

  reset() {
    this.velocity.set(0, 0, 0);
    this.flung = 0;       // farten du slengte deg ut i lufta med, til du lander
    this.hands = { L: { touch: false, speed: new THREE.Vector3() }, R: { touch: false, speed: new THREE.Vector3() } };
    this.facing = null; // veien kroppen vender, sett fra stuegulvet
    this.touching = false;
    this.perch = 0;       // høyden du sto i sist
    this.propped = false; // kroppen hviler på armene
    this.climbing = false; // du holder deg fast i noe
    this.blocked = false;  // noe stoppet kroppen mens du holdt deg fast
    this.lead = null;      // hånden som bestemmer når du holder deg fast
    this.groping = 0;      // så lenge du har prøvd å klatre uten å klemme, i sekunder
    this.idle = 9;        // sekunder siden sist svømmetak
    this.rested = 9;      // og siden armene sluttet å svømme
    this.paddling = 0;    // så lenge du har hundesvømt, i sekunder
    this.rhythm = 0;      // 0 til 1. Bygges opp av tak på rad, og gjør at du går fortere og fortere
    this.coast = 0;       // over 0 når en hånd er på vei fram til neste tak
    this.airborne = false; // du hoppet og har ikke landet
    this.aloft = 0;       // sekunder siden du sist sto på noe
    this.landing = 0;     // over 0 når du nettopp har landet
    this.rested = 9;      // sekunder siden sist tak
    this.working = 0;     // så lenge du har dratt deg fram uten å få opp farten
    this.backing = 0;     // over 0 når du rygger, i sekunder
    this.pulling = 0;     // og når du nettopp har dratt deg framover
    this.hit = 0; // hvor hardt en hånd nettopp traff noe, til lyden
  }

  letGo() {
    this.backing = this.pulling = 0;
    for (const h of Object.values(this.hands)) { h.touch = h.hung = h.near = h.back = false; h.trunk = h.over = null; h.last = null; h.speed.set(0, 0, 0); }
    this.velocity.set(0, 0, 0);
    this.rhythm = 0;
    this.touching = false;
    this.propped = false;
    this.climbing = false;
    this.hit = 0;
  }

  // Hånden har nettopp truffet noe. force er hvor hardt, fra 0 til 1.
  met(hand) {
    hand.fresh = true;
    hand.shoved = 0;
    hand.force = 0.3 + Math.min(0.7, hand.speed.length() / 7);
    this.hit = Math.max(this.hit, hand.force);
  }

  // Et tak til på rad. Hånden må ha dratt litt, og den må fram igjen før den teller på nytt.
  beat(hand, speed, delta) {
    if (speed > LEAST) hand.dragged = (hand.dragged ?? 0) + (speed / LONG) * delta;
    else if (speed < -LEAST) hand.dragged = hand.counted = 0;
    if (hand.counted || !(hand.dragged > PULLED)) return;
    hand.counted = 1;
    this.rhythm = Math.min(1, this.rhythm + GAIN * smooth(speed, ...BRISK));
    this.rested = 0;
  }

  // palms er { L, R } med hendene sett fra stuegulvet, og eyes er øynene. matrix og turn sier hvor stuegulvet er i spillet.
  // look er veien du ser. low er høyden på stuegulvet i spillet, og standing er høyden øynene dine pleier å ha over det.
  // squeeze er { L, R }: om knappen som holder hånden fast, er inne. jump er sant når du nettopp trykket på hoppeknappen.
  // base er der low er når du står på bakken rett under deg. surface er høyden på vannflaten når du svømmer, ellers null. Svarer med hvor langt kroppen skal flyttes.
  update(delta, bane, { palms, eyes, matrix, turn, head, look, low, standing, surface = null, busy = false, grounded, base = low, squeeze = {}, jump = false }) {
    Object.assign(this, { jump, deep: Boolean(bane.sea) });
    const swimming = surface !== null;
    const above = low + standing - (surface ?? 0) - AFLOAT; // over 0 er du oppe av vannet
    nose(look, above > -0.3, course);
    // Kroppen snur seg etter blikket, men saktere. Da kan du se deg over skulderen mens du flykter.
    const wanted = Math.atan2(look.x, look.z) - turn;
    this.facing ??= wanted;
    const off = wanted - this.facing;
    if (Math.abs(look.y) < 0.92) this.facing += Math.atan2(Math.sin(off), Math.cos(off)) * Math.min(1, delta * 1.2);
    front.set(Math.sin(this.facing + turn), 0, Math.cos(this.facing + turn));

    let ahead = 0;
    let aside = 0;
    let down = 0;
    let pressing = 0;
    let pushes = 0;
    let retreat = 0;
    const moves = [];
    this.backing = Math.max(0, this.backing - delta);
    this.pulling = Math.max(0, this.pulling - delta);
    let grips = 0;
    let stroke = 0;
    let haul = 0;
    let raw = 0;
    const lifts = [];
    let support = -Infinity;
    const holds = [];
    this.hit = 0;
    this.rested += delta;
    if (this.rested > REST) this.rhythm = Math.max(0, this.rhythm - delta * 1.2);
    let still = 0;
    this.coast = Math.max(0, this.coast - delta);
    if (grounded && this.velocity.y <= 0.01) this.airborne = false;
    let dragging = false;
    for (const side of ['L', 'R']) {
      const hand = this.hands[side];
      const palm = palms[side];
      hand.fresh = false;
      hand.wall = false;
      if (!palm) { hand.last = null; hand.touch = false; hand.trunk = null; hand.wet = hand.hung = hand.near = false; hand.pulled = hand.pressed = 0; hand.speed.set(0, 0, 0); continue; }
      const long = stretch(palm, eyes);
      // Farten til hånden, sett fra hodet.
      const from = long.clone().sub(eyes);
      if (hand.last) {
        v.subVectors(from, hand.last).divideScalar(delta).applyAxisAngle(THREE.Object3D.DEFAULT_UP, turn);
        if (v.length() > WILD) v.set(0, 0, 0);
        hand.speed.lerp(v, 0.6);
        if (hand.speed.dot(front) > SWINGS) this.coast = COAST;
      }
      hand.last = from;
      const at = long.applyMatrix4(matrix);
      const { y } = at;
      const grip = Boolean(squeeze[side]);
      const nailed = grip && squeeze[side] !== 'finger'; // pekefingeren holder ikke i gulvet du går på, bare i det som er høyere enn føttene
      const reached = (hand.raw ??= new THREE.Vector3()).copy(at); // der hånden ville vært uten vegger
      if (!grip) hand.hung = false;
      if (hand.hung) { // den slipper ikke før knappen slippes
        hand.touch = hand.near = true;
        hand.wet = false;
        hand.held += delta;
        holds.push(hand);
        grips++;
        continue;
      }
      const wall = stopAt(bane, head, at);
      const met = stopAtTrunk(bane, head, at, hand.over);
      // En hånd som klemmer, får tak i stammer, husvegger og kanter uansett hvor lavt den er. Ellers legger den seg bare inntil.
      const trunk = met ?? trunkAt(bane, at.x, at.y, at.z, grip || hand.trunk ? LOOSE : REACH) ?? (grip || y > head.y - 0.3 ? bane.holdAt?.(at.x, at.y, at.z, grip || Boolean(hand.trunk)) ?? null : null);
      hand.near = Boolean(trunk);
      if (trunk) {
        hand.over = null;
        if (!hand.trunk) { hand.held = 0; this.met(hand); }
        hand.trunk = trunk;
        hand.held += delta;
        hand.touch = true;
        if (grip) { this.hang(hand, reached); holds.push(hand); grips++; continue; }
        if (y > head.y - 0.3 && hand.speed.y < -0.5) this.groping += delta;
        if (!swimming) { grips++; continue; }
      }
      if (!trunk) hand.trunk = null;
      // Toppen av en stamme er som gulv for hendene.
      const stump = bane.trunks?.find((t) => (y > t.top - 0.3 || t === hand.over || (t.log && hand.over?.log)) && Math.hypot(at.x - t.x, at.z - t.z) < t.r + NEAR) ?? null;
      hand.over = stump;
      const ground = stump ? Math.max(stump.top, groundOf(bane, at.x, at.z)) : groundOf(bane, at.x, at.z);
      const wet = swimming && y < surface && y > ground;
      hand.wet = wet;
      // Kanten av vannet. Den kan du alltid holde i og dra deg opp på.
      const rim = swimming && !wet && y - ground < SLIP && ground > surface - 0.4;
      hand.near ||= rim;
      const touch = Boolean(wall) || y - ground < (hand.touch ? SLIP : TOUCH);
      hand.held = touch ? (hand.held ?? 0) + delta : 0;
      // Presser du hånden ned i bakken, løfter den kroppen like mye. Det regnes fra høyden du pleier å ha, så du fortsatt kan dukke.
      if (touch && hand.held > 0.08) support = Math.max(support, ground + SHOULDER + (eyes.y - SHOULDER - palm.y) * LONG - standing - SINK);
      if (!wet) { hand.pulled = hand.pressed = 0; if (swimming) lifts.push(0); }
      if (wet && !wall) {
        const pull = this.take(delta, hand, side);
        if (pull.power === 1 && !hand.full) hand.fresh = true; // et lite rykk når taket sitter
        hand.full = pull.power === 1;
        stroke = Math.max(stroke, pull.speed);
        raw = Math.max(raw, pull.raw);
        lifts.push(pull.lift);
        if (!touch) { hand.touch = false; continue; }
      }
      hand.wall = Boolean(wall);
      if (swimming && touch) hand.near = true;
      if (touch && !hand.touch) this.met(hand);
      hand.touch = touch;
      if (!touch) continue;
      grips++;
      // Klemmer du mot bakken eller kanten, sitter hånden fast, og kroppen går dit du drar eller skyver.
      if ((nailed || (grip && (swimming || ground - low > LEDGE))) && (!wall || (swimming && wall === CLIFF))) { this.hang(hand, reached); holds.push(hand); continue; }
      const gain = PULL * this.boost * (1 + RHYTHM * this.rhythm);
      hand.calm = Math.hypot(hand.speed.x, hand.speed.z) < STILL ? (hand.calm ?? 0) + delta : 0;
      if (hand.calm > PLANTED && hand.held > PLANTED) still++;
      else if (hand.held > PLANTED) dragging = true;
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
      this.beat(hand, f / gain, delta);
      const s = v.x * front.z - v.z * front.x;
      // Skyver du framover med hånden mot gulvet eller veggen foran deg, rygger du. En hånd som bare er på vei fram til neste tak, er litt høyere.
      const firm = swimming ? 0 : wall ? Number(!this.pulling && wall[0] * front.x + wall[1] * front.z > 0.5) : 1 - smooth(y - ground, ...PRESSED);
      hand.shoved = f < -LEAST && firm > 0.5 && Math.abs(hand.speed.y) < LEVEL * Math.hypot(hand.speed.x, hand.speed.z) ? (hand.shoved ?? 0) + Math.min(0.03, (-f / gain / LONG) * delta) : 0;
      moves.push({ hand, f, firm, y: wall ? -1 : y - ground });
      if (Math.abs(s) > Math.abs(aside)) aside = s;
      if (wall && swimming) haul = Math.max(haul, -hand.speed.y);
      if (hand.speed.y < 0 && !wall) down += -hand.speed.y / 2;
      if (hand.speed.y < -EACH && !wall) pressing++;
    }
    // Hvilken vei vil du? Mens du rygger, teller ikke hånden som er på vei tilbake til neste skyv.
    const quick = this.velocity.x * front.x + this.velocity.z * front.z > 0.3;
    const shoves = moves.filter((m) => m.hand.shoved > SHOVED[Number(quick || this.pulling > 0)]);
    const pulls = moves.filter((m) => m.f > 0 && !(m.hand.back && this.backing > 0));
    const [shove, drag] = [shoves, pulls].map((list) => list.sort((a, b) => a.y - b.y)[0]);
    if (shove && (!drag || this.backing > 0 || shove.y < drag.y - UNDER)) {
      retreat = Math.max(-FASTEST_BACK, Math.min(...shoves.map((m) => m.f * m.firm)));
      for (const m of shoves) m.hand.back = true;
    } else for (const m of pulls) { ahead = Math.max(ahead, m.f); m.hand.back = false; }
    if (ahead > 0.4) this.pulling = FLOW;
    if (!ahead) pushes = Math.min(0, ...moves.map((m) => m.f));
    this.touching = grips > 0;
    this.working = ahead > 0.4 && this.rhythm < 0.9 ? this.working + delta : this.rhythm >= 0.9 ? 0 : this.working;
    if (this.climb(delta, holds)) return this.move;

    const glide = this.velocity;
    const leap = !swimming && (grounded || this.propped) && (jump || (pressing === 2 && grips === 2 && down > LEAP));
    // Armene bærer deg så lenge du ikke er på vei opp i et hopp.
    const prop = support > low - 0.02 && glide.y <= 0 && !leap;
    // Mye bevegelse og lite fart er hundesvømming.
    if (!swimming || stroke > 1.3) this.paddling = 0;
    else if (raw > 0.7) this.paddling += delta;
    if (swimming && !grips) this.swim(delta, stroke, lifts.length ? Math.min(...lifts) : 0, above, busy);
    else {
      if (grounded || prop || this.propped) this.flung = 0;
      // Over en dump eller nedover en bakke er du et øyeblikk like over bakken. Du er like fullt på den.
      const over = low - base;
      const follows = !grounded && !prop && !this.propped && !swimming && !this.airborne && !this.flung && glide.y <= 0 && over < DIPS;
      const stands = grounded || prop || this.propped || (!swimming && !this.airborne && !this.flung && glide.y <= 0 && over < NIGH);
      this.landing = stands && this.aloft > LANDING[0] ? LANDING[1] : Math.max(0, this.landing - delta);
      this.aloft = stands ? 0 : this.aloft + delta;
      // Har du nettopp sluppet et tau, flyr du videre med den farten.
      const top = Math.max(this.flung, this.boost > 1 ? Math.max(FASTEST * this.boost, this.boost < 1.5 ? FASTEST + FLYING * this.rhythm : 0) : FASTEST + FLYING * this.rhythm); // superfarten er rask nok fra før
      let f = glide.x * front.x + glide.z * front.z;
      let s = glide.x * front.z - glide.z * front.x;
      // Hånden som drar mest, bestemmer. Drar du saktere enn du alt glir, glir du videre.
      // Farten holder bare så lenge armene er på vei til et nytt tak. Løfter du hendene eller lar dem henge, stopper du.
      const roll = this.landing && !this.coast ? LANDS : this.coast ? THREE.MathUtils.lerp(ROLL[0], ROLL[1], smooth(this.rhythm, 0.1, 0.6) * (1 - smooth(this.rested, ...LULL))) : STOPS;
      const holding = dragging && ahead < f ? THREE.MathUtils.lerp(...DRAGS, this.rhythm) : 0;
      const slow = Math.exp(-(!stands ? 0 : still && !(ahead > f * 0.5) ? BRAKE : roll + holding) * delta);
      f = ahead > Math.max(f, LEAST) ? ahead : f * slow;
      s = Math.abs(aside * SIDE) > Math.max(Math.abs(s), LEAST) ? aside * SIDE : s * slow * slow;
      if (ahead === 0 && pushes * BACK < f - 0.05 && f < 0.3) f = Math.min(f, pushes * BACK);
      // Et ordentlig skyv bakover. Er du i fart framover, bremser det først, og fortest når begge hendene er med.
      if (retreat < Math.min(f, 0) && ahead === 0) f = quick ? f + (retreat - f) * Math.min(1, delta * (shoves.length === 2 ? 9 : 5)) : retreat;
      if (retreat < 0 && f < 0) this.backing = BACKING;
      glide.x = front.x * f + front.z * s;
      glide.z = front.z * f - front.x * s;
      const fast = Math.hypot(glide.x, glide.z);
      if (fast > top) { glide.x *= top / fast; glide.z *= top / fast; }
      if (leap) {
        glide.y = (jump ? PRESSED_UP : Math.min(HIGHEST, down * 0.9)) * Math.sqrt(this.boost * this.spring);
        this.leapt = this.airborne = true;
        this.jumps = (this.jumps ?? 0) + 1; // telles i oppgaver.js
        this.propped = false;
      } else if (swimming && jump) this.surge(above);
      else if (swimming && above < 0.05) glide.y = Math.max(glide.y * Math.exp(-2.5 * delta), Math.min(2, haul)); // vannet bærer deg også når du holder i noe
      else if (follows) glide.y = -Math.min(DOWNHILL, over / delta);
      else if (!grounded || glide.y > 0) glide.y = Math.max(-FALLS, glide.y - GRAVITY * this.pull * delta);
    }
    this.move.copy(glide).multiplyScalar(delta);
    // Armene senker deg bare rolig ned igjen dit de løftet deg fra. Ut over en kant er det ingenting som holder deg, og da faller du.
    if (grounded) this.perch = base;
    else if (this.propped && !prop && (base < this.perch - EDGE || low - base > HELD)) this.propped = false;
    if (prop) {
      glide.y = 0;
      this.propped = true;
      this.move.y = Math.min(RISE * delta, (support - low) * Math.min(1, delta * 10));
    } else if (this.propped && !swimming) {
      if (grounded) this.propped = false;
      else {
        glide.y = Math.max(-LOWER, glide.y);
        this.move.y = Math.max(glide.y * delta, support - low);
      }
    } else if (swimming) this.propped = false;
    return this.move;
  }

  // Ett svømmetak med én hånd. Kraften vokser med hvor langt hånden har dratt, så lange tak i crawl og bryst gir fart, og små plask gjør ikke det.
  take(delta, hand, side) {
    const back = -Math.min(hand.speed.dot(course), hand.speed.dot(front));
    // I bryst går hendene også ut til siden. Det teller så lenge de ikke er på vei fram.
    const out = (hand.speed.x * front.z - hand.speed.z * front.x) * (side === 'L' ? 1 : -1);
    const raw = back + (back > -0.2 ? SWEEP * Math.max(0, out) + SCOOP * Math.max(0, -hand.speed.y) : 0);
    const down = -hand.speed.y > Math.hypot(hand.speed.x, hand.speed.z) ? -hand.speed.y : 0;
    this.beat(hand, raw, delta);
    // Hånden må fram igjen før et nytt tak begynner. Holder du den i ro, glemmes taket sakte.
    const count = (was, speed) => (speed > LEAST ? was + (speed / LONG) * delta : Math.max(0, was - (0.25 + 2 * Math.max(0, -speed)) * delta));
    hand.pulled = count(hand.pulled ?? 0, raw);
    hand.pressed = count(hand.pressed ?? 0, down || hand.speed.y * -1);
    const power = smooth(hand.pulled, ...TAKE);
    const gain = PULL * WATER * this.boost * (1 + RHYTHM * this.rhythm);
    return { power, raw, speed: raw * gain * (PADDLE + (1 - PADDLE) * power), lift: down * gain * smooth(hand.pressed, ...PRESS) };
  }

  // Hånden får fast tak der den er.
  hang(hand, at) {
    hand.hung = true;
    hand.anchor = (hand.anchor ?? new THREE.Vector3()).copy(at);
    if (!hand.fresh) this.met(hand);
    this.lead = hand;
    this.groping = 0;
    if (hand.near) this.everHeld = true;
  }

  // Holder du deg fast, står hånden stille og kroppen flytter seg i stedet, alle veier. Svarer nei når du ikke holder i noe.
  climb(delta, holds) {
    const glide = this.velocity;
    const was = this.climbing;
    this.climbing = holds.length > 0;
    if (!this.climbing) {
      this.lead = null;
      if (was) { glide.clampLength(0, FLING); this.flung = Math.hypot(glide.x, glide.z); }
      return false;
    }
    if (!was) { this.rhythm = 0; this.flung = 0; }
    // Den siste hånden som tok tak, bestemmer. Den andre blir med og kan slippe når som helst.
    if (!holds.includes(this.lead)) { this.lead = holds[0]; this.lead.anchor.copy(this.lead.raw); }
    for (const h of holds) if (h !== this.lead) h.anchor.copy(h.raw);
    const { anchor, raw } = this.lead;
    this.move.copy(anchor).sub(raw);
    const flat = Math.hypot(this.move.x, this.move.z);
    if (this.blocked && flat > LEASH) { this.move.x *= LEASH / flat; this.move.z *= LEASH / flat; }
    if (this.blocked && Math.abs(this.move.y) > LEASH) this.move.y = Math.sign(this.move.y) * LEASH;
    if (this.blocked) anchor.copy(raw).add(this.move);
    this.move.multiplyScalar(1 - Math.exp(-FIRM * delta)).clampLength(0, CLIMB * Math.sqrt(this.boost) * delta);
    glide.lerp(v.copy(this.move).divideScalar(delta), 1 - Math.exp(-18 * delta));
    this.propped = false;
    return true;
  }

  // Svømming. Et tak bakover sender deg dit du ser, også nedover, og skyver du begge hendene ned, stiger du.
  // Gjør du ingenting, flyter du rolig opp.
  swim(delta, stroke, lift, above, busy) {
    const glide = this.velocity;
    if (above > 0.05) { // du er i lufta på vei ned i vannet
      glide.y = Math.max(-FALLS, glide.y - GRAVITY * delta);
      return;
    }
    const top = SWIM * this.boost;
    let along = glide.dot(course);
    const before = glide.length();
    glide.addScaledVector(course, -along).multiplyScalar(Math.exp(-TURNS * delta));
    // Snur du deg mens du svømmer, blir farten med rundt.
    if (this.rested < DONE[0] && along > 0) along += (before - along) * (1 - Math.exp(-TURNS * delta));
    along *= Math.exp(-THREE.MathUtils.lerp(...GLIDE, smooth(this.rested, ...DONE)) * delta);
    const pulls = stroke > Math.max(along, 3 * LEAST);
    if (pulls) along = Math.min(top, along + (stroke - along) * Math.min(1, delta * 14));
    glide.addScaledVector(course, along);
    if (this.jump) this.surge(above);
    const up = course.y > -0.2 && lift > 0.6;
    if (up) glide.y = Math.max(glide.y, Math.min(2, lift * 0.9));
    this.idle = pulls || up || busy ? 0 : this.idle + delta;
    const reaching = this.idle < 1 && Object.values(this.hands).some((h) => h.wet && h.speed.dot(course) > REACHING);
    this.rested = pulls || reaching ? 0 : this.rested + delta;
    if (this.idle > 0.5) glide.y += (DRIFT[Number(this.deep)] - glide.y) * (1 - Math.exp(-1.5 * delta));
  }

  // Hoppeknappen i vannet.
  surge(above) {
    this.velocity.y = SURFACING[above > -0.2 && !this.deep ? 1 : 0];
    this.leapt = true;
    this.idle = 0;
  }

  // Kroppen ligger på bakken.
  rest() { this.velocity.y = Math.max(0, this.velocity.y); }
}
