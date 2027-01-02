// Vennene dine leder deg gjennom aperiket i starten: Kiki stjeler bananen din ved pytten, Pip løper foran og ser seg tilbake,
// og Bo løfter bort steinen som ligger i veien. Du blir kjent med dem én om gangen, og hver av dem viser det den er god på.
// De gjør alt først, så du ser hvordan, og til slutt løper dere gjennom løvet og ut i den store jungelen, se oase.js.
import * as THREE from 'three';
import { SETS, leapAt } from './ape.js';
import { FRIENDS, Mate } from './apeliv.js';
import { tell } from './fortell.js';
import { CURTAIN, LOG } from './jungel.js';
import { solid } from './kosmos.js';
import { wear } from './pynt.js';
import { FACING, SOFT, SUN } from './sitteplass.js';
import { gap, roll } from './smaatt.js';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';

const [BO, KIKI, PIP] = [0, 1, 2];
const MEETS = 10;          // sekunder ved pytten før Kiki kommer, om du ikke har smakt på bananen da
const CHEWS = 0.7;         // sekunder fra den første biten til hun kommer
const GIVES_UP = 12;       // og så lenge prøver hun å nå deg
const [GRABS, FLEES, TASTES, SMACKS, LAST, TOSSES, ENOUGH] = [0.26, 0.95, 1.5, 2.75, 3.7, 4.3, 4.9]; // sekunder: hun har bananen, er på den andre siden av pytten, tar en bit, slår i vannet, spiser resten, kaster skallet, og er ferdig
const LEAP = 0.7;          // sekunder et sprang over stokken tar
const NEAR = 2.6;          // så nær løvet er du når Pip løper gjennom
const RUN = [2.6, 5.2];    // så fort løper de: når du står, og når du er på vei
const ROCK = { x: 31.1, z: 43, r: 0.62, top: 1.0 }; // steinen midt på stien
const BESIDE = [{ x: 29.75, z: 42.8, r: 0.42 }, { x: 32.5, z: 42.85, r: 0.46 }]; // og de som blir liggende, så ingen går utenom
const THROWN = { x: 26.6, z: 41.4 };              // og der Bo kaster den
const AWAITS = [{ x: 28.9, z: 46.4, close: 0.6 }, { x: 32.6, z: 47.6, close: 0.6 }, { x: 31.2, z: 44.7, close: 0.6 }]; // der de er mens du ser i pytten
const [TAKES, LIFTED, THROWS, LANDS] = [0.6, 1.3, 1.9, 2.6]; // sekunder: han får tak, den er over hodet, han kaster, og den lander
const PROUD = 1.8;         // sekunder Bo er stolt etterpå
const HANGS = [0.55, -0.75, 0.2, 0.6, 0.05]; // beina i lianen, se leapAt
const smooth = THREE.MathUtils.smoothstep;

// De vinker bare innimellom, og bare når du står stille. Ellers sitter de og ser seg rundt (Peder 27.12.2026: det var slitsomt når Kiki vinket hele tiden).
export const waves = (time, id = 0, pace = 0) => (pace < 0.6 && (time + 2 * id) % 6 < 1.6 ? 'beckon' : 'sit');

// En venn som også kan hoppe over ting og legge hånda på noe.
export class Friend extends Mate {
  // Over stokken i ett sprang. act.to er der den lander.
  leap(delta, act) {
    const { chimp } = this;
    act.from ??= { x: chimp.x, z: chimp.z };
    const t = Math.min(1, act.time / LEAP);
    chimp.x = act.from.x + (act.to.x - act.from.x) * t;
    chimp.z = act.from.z + (act.to.z - act.from.z) * t;
    act.high = 0.95 * Math.sin(Math.PI * t);
    this.turn(delta, act.to.x, act.to.z, 9);
    if (t >= 1) return null;
    const leap = leapAt(0.16 + 0.84 * t, act.form ??= []);
    const [out, up, ahead] = leap.slice(5);
    return { leap, look: this.eye, hands: { L: this.at(out, up, ahead), R: this.at(-out, up, ahead) } };
  }

  // Et sprang i lufta fra der den er til act.to, som { x, z, h }. act.arch er hvor høyt buen går, og act.need sekundene det tar. act.dips er sant når den svinger seg i en liane: da går det ned i en bue først.
  arc(delta, act) {
    const { chimp } = this;
    const from = act.from ??= { x: chimp.x, z: chimp.z, h: chimp.ground };
    const { to, dips } = act;
    act.held = true;
    act.need ??= dips ? 1.5 : 0.4 + 0.09 * gap(from, to) + 0.07 * Math.abs(to.h - from.h);
    const whole = Math.min(1, act.time / act.need);
    const t = dips ? whole : Math.max(0, (whole - SETS) / (1 - SETS)); // først tar den sats
    const k = dips ? smooth(t, 0, 1) : t;
    chimp.x = from.x + (to.x - from.x) * k;
    chimp.z = from.z + (to.z - from.z) * k;
    chimp.ground = from.h + (to.h - from.h) * k + (dips ? -0.9 : act.arch ?? 0.5 + 0.12 * Math.abs(to.h - from.h)) * 4 * t * (1 - t);
    act.clear?.(chimp); // til siden for deg, så ingen flyr gjennom hodet ditt
    const at = act.eyes ?? to; // spretter den på stedet, ser den på deg
    this.turn(delta, at.x, at.z, 12);
    if (whole === 1) { chimp.ground = to.h; return null; }
    if (dips) return { leap: HANGS, hands: { L: this.at(0.07, 1.25, 0.1), R: this.at(-0.07, 1.15, 0.1) } };
    const leap = leapAt(whole, act.form ??= []);
    const [out, up, ahead] = leap.slice(5);
    const wave = act.eyes ? 0.22 * Math.sin(act.time * 11) * smooth(whole, 0.2, 0.35) * (1 - smooth(whole, 0.75, 0.9)) : 0; // og vinker
    return { leap, mood: 'laugh', hands: { L: this.at(out, up, ahead), R: this.at(-out, up + (act.eyes ? 0.25 : 0) * smooth(whole, 0.2, 0.35) * (1 - smooth(whole, 0.75, 0.9)) + wave, ahead) } };
  }

  // Holder i lianen som går rett opp.
  ride(delta, act, eye) {
    const { chimp } = this;
    const from = act.from ??= { x: chimp.x, z: chimp.z, h: chimp.ground };
    act.held = true;
    const t = Math.min(1, act.time / act.need);
    const on = Math.min(1, act.time * 3);
    chimp.x = from.x + (act.to.x - from.x) * on;
    chimp.z = from.z + (act.to.z - from.z) * on;
    chimp.ground = from.h + (act.to.h - from.h) * smooth(t, 0, 1);
    chimp.heading += 1.2 * delta;
    if (t === 1) return null;
    return { look: eye, mood: 'laugh', hands: { L: this.at(0.07, 1.25, 0.08), R: this.at(-0.3 - 0.1 * Math.sin(act.time * 7), 0.9, 0.2) } };
  }

  // Kommer med åpne armer som om du skal få en klem, tar bananen din i stedet, hopper over pytten og spruter vann på deg.
  // act.puddle er pytten, act.onTake kalles når hun har den og act.onSplash når vannet kommer. Du flyttes aldri.
  snatch(delta, act, eye) {
    const { chimp } = this;
    const { puddle } = act;
    const { banana } = puddle;
    if (act.since === undefined) {
      if (act.time > GIVES_UP) return null;
      const near = gap(eye, chimp);
      this.turn(delta, eye.x, eye.z, 8);
      if (!this.walk(delta, eye, 2.6, 1.55)) { // nærmere slipper ingen til mens de går, se FACE i apeliv.js
        const open = 1 - smooth(near, 1.9, 3.2);
        return open > 0.05 ? { moving: true, look: eye, mood: 'happy', hands: { L: this.at(0.2 + 0.26 * open, 0.4 + 0.34 * open, 0.26), R: this.at(-0.2 - 0.26 * open, 0.4 + 0.34 * open, 0.26) } } : { moving: true, look: eye };
      }
      act.since = 0;
      act.length = Infinity;
      act.stood = { x: chimp.x, z: chimp.z };
      act.from = { x: eye.x + ((chimp.x - eye.x) * 1.02) / near, z: eye.z + ((chimp.z - eye.z) * 1.02) / near }; // ett steg inn for å nå den
      act.to = { x: puddle.at.x + 0.25, z: puddle.at.z - 0.95 };
    }
    act.held = true;
    const t = act.since += delta;
    const calm = this.at(0.26, 0.3, 0.22);
    if (t < GRABS) { // hånda er framme før du rekker å tenke
      const k = smooth(t, 0, GRABS);
      chimp.x = act.stood.x + (act.from.x - act.stood.x) * k;
      chimp.z = act.stood.z + (act.from.z - act.stood.z) * k;
      return { look: banana.position, mood: 'laugh', hands: { L: this.at(0.46 - 0.2 * k, 0.74 - 0.3 * k, 0.26), R: this.at(-0.46, 0.74, 0.26).lerp(banana.position, k) } };
    }
    if (!act.took) { act.took = true; puddle.take(); act.onTake?.(); }
    const fly = Math.min(1, (t - GRABS) / (FLEES - GRABS));
    chimp.x = act.from.x + (act.to.x - act.from.x) * fly;
    chimp.z = act.from.z + (act.to.z - act.from.z) * fly;
    chimp.ground = this.place.ground(chimp.x, chimp.z, this) + 0.7 * 4 * fly * (1 - fly);
    this.turn(delta, eye.x, eye.z, 12);
    const giggle = 0.02 * Math.abs(Math.sin(t * 13));
    const bite = Math.max(smooth(t, TASTES - 0.3, TASTES) * (1 - smooth(t, TASTES + 0.1, TASTES + 0.4)), smooth(t, LAST - 0.3, LAST) * (1 - smooth(t, LAST + 0.1, LAST + 0.4)));
    const back = smooth(t, TOSSES - 0.25, TOSSES) * (1 - smooth(t, TOSSES + 0.1, ENOUGH));
    const right = this.at(-0.34, 0.86 + giggle, 0.24).lerp(this.at(-0.05, 0.66, 0.3), bite).lerp(this.at(-0.3, 1.05, -0.12), back);
    if (t < TOSSES) {
      banana.position.copy(right).add(new THREE.Vector3(0.075 * Math.sin(chimp.heading), 0.1 - 0.05 * bite, 0.075 * Math.cos(chimp.heading))); // foran håndflaten, så du ser hva du mistet
      banana.scale.setScalar(1 + 0.35 * Math.min(1, fly * 2));
      banana.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(chimp.heading), 0, -Math.sin(chimp.heading)), -0.5 * bite);
      act.peel = null;
    } else { // skallet bak seg, uten å se
      const s = t - TOSSES;
      act.peel ??= banana.position.clone();
      const floor = this.place.ground(act.peel.x, act.peel.z, this) + 0.03;
      banana.position.set(act.peel.x - Math.sin(chimp.heading) * 1.5 * s, Math.max(floor, act.peel.y + 1.6 * s - 4.5 * s * s), act.peel.z - Math.cos(chimp.heading) * 1.5 * s);
      if (banana.position.y > floor) banana.rotation.x += 9 * delta;
    }
    if (t > TASTES && !act.bit) { act.bit = true; this.sound?.from('bit', [chimp.x, chimp.ground + 0.7, chimp.z], { level: 0.8, reach: 4 }); }
    if (t > LAST && !act.ate) { act.ate = true; puddle.finishOff(); this.sound?.from('bit', [chimp.x, chimp.ground + 0.7, chimp.z], { level: 0.8, rate: 0.9, reach: 4 }); }
    // Venstre hånd løftes, smeller i vannet og kommer opp igjen.
    const up = smooth(t, SMACKS - 0.55, SMACKS - 0.15) * (1 - smooth(t, SMACKS - 0.12, SMACKS));
    const down = smooth(t, SMACKS - 0.12, SMACKS) * (1 - smooth(t, SMACKS + 0.15, SMACKS + 0.6));
    const left = calm.lerp(this.at(0.3, 1.02, 0.25), up).lerp(new THREE.Vector3(puddle.at.x + 0.1, puddle.at.y + 0.03, puddle.at.z - 0.36), down);
    if (t > SMACKS && !act.wet) { act.wet = true; act.onSplash?.(); }
    if (t > ENOUGH) return null;
    return { look: bite > 0.5 ? banana.position : eye, mood: 'laugh', roll: 0.05 * Math.sin(t * 6), nod: new THREE.Vector3(0.3 * down, 0, 0), hands: { L: left, R: right } };
  }

  // Løfter en stein over hodet og kaster den bort. act.rock er steinen, og act.to der den lander.
  heave(delta, act, eye) {
    const { rock, to } = act;
    const t = act.time;
    this.turn(delta, ...(t < LIFTED ? [rock.position.x, rock.position.z] : [to.x, to.z]), 6);
    act.from ??= rock.position.clone();
    const up = this.at(0, 1.5, 0.1);
    if (t < TAKES) { // han går det siste steget inntil den
      const step = Math.min(1, delta * 7);
      this.chimp.x += (act.stand.x - this.chimp.x) * step;
      this.chimp.z += (act.stand.z - this.chimp.z) * step;
    }
    else if (t < THROWS) rock.position.lerpVectors(act.from, up, smooth(t, TAKES, LIFTED));
    else {
      act.left ??= rock.position.clone();
      const k = Math.min(1, (t - THROWS) / (LANDS - THROWS));
      rock.position.lerpVectors(act.left, to, k).y += 1.6 * Math.sin(Math.PI * k);
      rock.rotation.set(5 * k, 0, 3 * k);
      if (k >= 1 && !act.landed) { act.landed = true; act.onLand?.(); }
    }
    if (t > LANDS + 0.2) return null;
    const free = smooth(t, THROWS, THROWS + 0.25);
    const [sx, sz] = [Math.cos(this.chimp.heading), -Math.sin(this.chimp.heading)];
    const hand = (s) => new THREE.Vector3(rock.position.x + 0.5 * s * sx, rock.position.y - 0.1, rock.position.z + 0.5 * s * sz).lerp(this.at(s * 0.36, 0.95, 0.3), free).lerp(this.at(s * 0.2, 0.4, 0.2), 1 - smooth(t, 0, 0.4));
    return { look: t < THROWS ? rock.position : eye, mood: 'brave', hands: { L: hand(1), R: hand(-1) } };
  }

  // Legger hånda på act.at, og ser på deg innimellom.
  touch(delta, act, eye) {
    this.turn(delta, act.at.x, act.at.z, 6);
    const pat = 0.05 * Math.max(0, Math.sin(act.time * 7));
    const from = this.at(0, 0.5, 0);
    const far = Math.min(1, (0.72 * this.size) / Math.max(0.2, act.at.distanceTo(from)));
    const palm = from.lerp(act.at, far * (1 - pat));
    const [side, other] = this.at(0.2, 0.5, 0).distanceTo(act.at) < this.at(-0.2, 0.5, 0).distanceTo(act.at) ? ['L', 0.12] : ['R', -0.12];
    return { look: Math.sin(act.time * 1.3) > -0.2 ? eye : act.at, mood: 'happy', hands: { [side]: this.at(other, 0.35, 0.2).lerp(palm, smooth(act.time, 0, 0.4)) } };
  }

  // Sitter i saccosekken sin og ser på solnedgangen. Av og til ser den på deg eller den ved siden av. act.at er plassen.
  lounge(delta, act, eye) {
    const { chimp } = this;
    act.held = true;
    const go = Math.min(1, delta * 6);
    chimp.x += (act.at.x - chimp.x) * go;
    chimp.z += (act.at.z - chimp.z) * go;
    chimp.ground += (act.at.h + SOFT + 0.012 * Math.sin(1.5 * this.time) - chimp.ground) * go;
    act.wait = (act.wait ?? 3 + 2 * this.id) - delta;
    if (act.wait < 0) { act.glances = !act.glances; act.wait = act.glances ? 1.6 : 7 + 5 * Math.random(); }
    this.swing(delta, FACING, 5);
    const off = Math.atan2(eye.x - chimp.x, eye.z - chimp.z) - FACING;
    const seen = gap(eye, chimp) < 5 && Math.cos(off) > -0.3; // den vrir ikke hodet helt rundt
    return { look: act.glances && seen ? eye : new THREE.Vector3(chimp.x + 40 * SUN.x, chimp.ground + 5, chimp.z + 40 * SUN.z), mood: 'cosy' };
  }

  // Vinker deg med seg, med hele armen.
  beckon(delta, act, eye) {
    this.turn(delta, eye.x, eye.z, 6);
    act.high = 0.1 * Math.abs(Math.sin(act.time * 5.5));
    return { look: eye, mood: 'happy', hands: { L: this.at(0.36 + 0.12 * Math.sin(act.time * 8), 0.95, 0.12), R: this.at(-0.14, 0.4, 0.2) } };
  }
}

// Bare i åpningen. Pip har laptopen på ryggen, så du har sett den før den blir borte.
export const friends = (file, light, group, place, sound, spots) => FRIENDS.map((who) => {
  const m = Object.assign(new Friend(file, light, group, place, { x: spots[who.id][0], z: spots[who.id][1], heading: who.id, who, legs: true, sound }), { id: who.id });
  if (who.name === 'Pip') wear(m.chimp, 'laptop');
  return m;
});

// Den aller første gangen du møter en av dem, forteller Mango hvem det er, se fortell.js.
export function present(cuddle, m) {
  if (cuddle.known.has(m.id)) return;
  cuddle.known.add(m.id);
  tell(cuddle.game, ['bo', 'kiki', 'pip'][m.id], { mates: [m] });
}

// En stein med mose på toppen.
function boulder(y, stone) {
  const g = new THREE.SphereGeometry(ROCK.r, 34, 24);
  const at = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize();
    // Hugget av flater i alle retninger, så den får kanter og brudd. Hjørnene er litt slitt.
    let cut = 1.12;
    for (let k = 0; k < 15; k++) { const [up, a] = [1.9 * roll(k + 0.37) - 0.95, 6.28 * roll(k * 1.7 + 0.21)]; const r = Math.sqrt(1 - up * up); cut = Math.min(cut, (0.8 + 0.18 * roll(k * 2.3 + 0.6)) / Math.max(0.2, v.x * r * Math.cos(a) + v.y * up + v.z * r * Math.sin(a))); }
    const lump = Math.sin(v.x * 4.1 + 1) * Math.sin(v.y * 3.7) * Math.sin(v.z * 4.6 + 2) + 0.5 * Math.sin(v.x * 9 + v.z * 7) * Math.sin(v.y * 8);
    v.multiplyScalar(ROCK.r * (cut + 0.05 * lump) * 1.06);
    at.setXYZ(i, v.x * 1.05, v.y * 0.86, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, stone ?? solid('#7d7b68', { light: [0.62, 0.62, 0.4], shine: 0.15 }));
  m.position.set(ROCK.x, y + 0.42, ROCK.z);
  m.rotation.y = 6 * roll(3);
  return m;
}

// En klem som hører til fortellingen. Den gir ikke poeng, for da ville det stått oppå bildet.
export function embrace(cuddle, mate, then = null) {
  mate.onHug = (m) => { present(cuddle, m); cuddle.game.shudder?.(0.18, 500); then?.(m); };
  mate.begin('seek', { length: 14 });
}

export class Leaders {
  // mates er de tre vennene, cuddle det de gjør når du klapper dem, puddle pytten og lessons det du skal lære.
  constructor(game, { mates, cuddle, puddle, lessons, bane, group, stone }) {
    Object.assign(this, { game, mates, cuddle, puddle, lessons, bane, time: 0, part: 'pytt', since: 0, last: -1 });
    cuddle.wait = Infinity; // hvem som gir deg en klem, og når, er bestemt her
    this.rock = boulder(bane.earthAt(ROCK.x, ROCK.z), stone);
    group.add(this.rock);
    this.block = { ...ROCK, top: bane.earthAt(ROCK.x, ROCK.z) + ROCK.top };
    bane.trunks.push(this.block);
    // Etterpå går de gjennom åpningen der steinen lå, og leter ikke langs de andre.
    for (const m of mates) m.place.route = (who, goal) => (this.cleared && who.z > ROCK.z && goal.z < ROCK.z && Math.abs(who.x - ROCK.x) > 0.45 ? { x: ROCK.x, z: ROCK.z + 0.5 } : goal);
    group.add(new THREE.Mesh(mergeGeometries(BESIDE.map((s, i) => {
      const y = bane.earthAt(s.x, s.z);
      bane.trunks.push({ ...s, top: y + s.r * 1.4 });
      return this.rock.geometry.clone().scale(s.r / ROCK.r, s.r / ROCK.r, s.r / ROCK.r).rotateY(1 + 2 * i).translate(s.x, y + s.r * 0.6, s.z);
    })), this.rock.material));
  }

  get met() { return this.part !== 'pytt'; }

  who(id) { return this.mates.find((m) => m.id === id); }

  update(delta) {
    const { game: { head }, mates, cuddle, lessons } = this;
    this.time += delta;
    this.since += delta;
    cuddle.update(delta, mates);
    if (this.part === 'pytt') { this.meet(delta); return; }
    const { now } = lessons;
    if (now !== this.last) { this.last = now; this.cheer = now > 0 ? 1.1 : 0; if (now > 0) this.who(KIKI)?.cry('sjimp-glad', 1); }
    if (now >= 1 && !this.cleared) this.clear(delta);
    this.cheer = Math.max(0, this.cheer - delta);
    const quick = this.was ? gap(head, this.was) / Math.max(delta, 0.001) : 0;
    this.was = { x: head.x, z: head.z };
    this.pace = (this.pace ?? 0) + (quick - (this.pace ?? 0)) * Math.min(1, delta * 2);
    for (const m of mates) m.update(delta, head, this.lead(m, now));
  }

  // Du rekker én bit av bananen, og så kommer Kiki. De andre holder seg litt bak henne.
  meet(delta) {
    const { game, game: { head }, mates, cuddle, puddle } = this;
    const kiki = this.who(KIKI);
    if (puddle.bites && !puddle.saved) this.tasted = (this.tasted ?? 0) + delta;
    if (this.sent === undefined && (this.tasted > CHEWS || this.time > MEETS) && !puddle.over) {
      this.sent = this.time;
      puddle.saved = true; // resten er hennes
      kiki.begin('snatch', { length: Infinity, puddle, onTake: () => this.took(kiki), onSplash: () => this.splash() });
      kiki.cry('sjimp-glad', 1.2);
    }
    if (this.sent !== undefined) this.see(delta, kiki);
    const laughs = this.fun > 0;
    this.fun = Math.max(0, (this.fun ?? 0) - delta);
    for (const m of mates) m.update(delta, head, m === kiki ? (this.sent === undefined ? { ...AWAITS[KIKI], act: 'hop' } : null) : { ...AWAITS[m.id], act: laughs ? (m.id === BO ? 'beat' : 'hop') : 'sit' });
    if (this.sent === undefined ? !puddle.done : kiki.act?.name === 'snatch') return; // gikk du din vei, blir det ingen banan å ta
    present(cuddle, kiki);
    if (!puddle.done) puddle.over ||= 0.01;
    Object.assign(this, { part: 'vei', since: 0 });
    this.who(PIP)?.cry('sjimp-rop', 1.3);
  }

  took(kiki) {
    const { game, cuddle } = this;
    game.sound?.from('armslag', [kiki.x, 0.8, kiki.z], { level: 0.7, rate: 1.5, reach: 4 });
    game.shudder?.(0.6, 90);
    kiki.cry('sjimp-glad', 1.2);
    present(cuddle, kiki);
    this.fun = 6;
  }

  // Vannet kommer mot deg. Du kjenner det i hendene, og blikket får være i fred.
  splash() {
    const { game, puddle: { at, rings } } = this;
    const [dx, dz] = [game.head.x - at.x, game.head.z - at.z];
    const d = Math.hypot(dx, dz) || 1;
    rings.value.set(0.1, -0.4, 0);
    game.water?.spray?.burst(at.x + 0.1, at.y + 0.02, at.z - 0.3, 0.85, { x: (2.8 * dx) / d, z: (2.8 * dz) / d });
    game.sound?.from('plaskstor', [at.x, at.y, at.z], { level: 0.7, rate: 1.7, reach: 5 });
    game.shudder?.(0.45, 220);
    this.who(BO)?.cry('sjimp-rop', 1);
  }

  // Steinen ligger i veien. Bo tar seg av det.
  clear(delta) {
    const { bane, cuddle, game, lessons, rock } = this;
    const bo = this.who(BO);
    if (!bo) { this.cleared = true; return; }
    if (bo.act?.name === 'heave') {
      if (bo.act.time < THROWS) this.see(delta, bo); // så du ser hvem det er som presenteres
      const i = bane.trunks.indexOf(this.block);
      if (i >= 0 && bo.act.time > THROWS) bane.trunks.splice(i, 1); // først nå er det fritt
      return;
    }
    lessons.hold = true;
    if (gap(bo, ROCK) > 2.1 && this.since < 9) return;
    present(cuddle, bo);
    bo.cry('sjimp-rop', 1.2);
    bo.begin('heave', { length: 9, rock, stand: { x: ROCK.x + 0.5, z: ROCK.z - 0.9 }, to: new THREE.Vector3(THROWN.x, bane.earthAt(THROWN.x, THROWN.z) + 0.35, THROWN.z), onLand: () => {
      game.sound?.from('ras', [THROWN.x, 0.4, THROWN.z], { level: 0.8, rate: 1.2, reach: 6 });
      game.shudder?.(0.5, 200);
      lessons.hold = false;
      this.cleared = true;
      this.cheer = PROUD;
      this.proud = this.time + PROUD;
    } });
  }

  // Snur blikket rolig mot en av dem. I brillene ser du dit du vil.
  see(delta, m) {
    const { game: { camera, head, forward, inVR }, game } = this;
    if (inVR) return;
    const off = Math.atan2(-(m.x - head.x), -(m.z - head.z)) - Math.atan2(-forward.x, -forward.z);
    const quick = Math.min(1, delta * 2.6);
    camera.rotation.x += (-0.12 - camera.rotation.x) * quick;
    game.turnBody(Math.atan2(Math.sin(off), Math.cos(off)) * quick);
  }

  // Dit hver av dem skal nå.
  lead(m, now) {
    const { head } = this.game;
    const speed = RUN[0] + (RUN[1] - RUN[0]) * smooth(this.pace, 0.4, 3);
    if (['leap', 'heave', 'tumble'].includes(m.act?.name)) return null;
    if (now >= 1 && !this.cleared && m.id === BO) return { x: ROCK.x + 0.55, z: ROCK.z - 0.95, close: 0.25, speed: 3.6 };
    if (now >= 3) return this.through(m, speed);
    if (m.id === BO && this.time < this.proud) return { x: ROCK.x + 0.8, z: ROCK.z - 1.1, close: 0.6, speed: 3.6, act: 'beat' }; // han slår seg på brystet, så du ser ansiktet hans
    let at;
    let act = waves(this.time, m.id, this.pace);
    if (now === 0) at = [[ROCK.x + 0.6, ROCK.z - 1.0], [head.x + 1.7, Math.max(44.4, head.z - 1.6)], [30, 44.4]][m.id];
    else if (now === 1 && !this.cleared) at = [[32.9, 43.8], [head.x + 1.6, Math.max(44.6, head.z + 0.5)], [29.3, 42.4]][m.id]; // Kiki holder seg ved siden av deg, så du ser Bo
    else if (now === 1) at = [[33.2, LOG + 1.4], [head.x + 1.7, Math.max(LOG + 1.6, head.z - 1.7)], [29.8, Math.max(LOG + 1.5, head.z - 3.4)]][m.id];
    else { // Pip og Bo er over, og viser at det går. Kiki venter på deg.
      at = [[33, LOG - 2.2], [head.x + 1.5, Math.max(LOG + 1.2, head.z - 0.6)], [30, LOG - 1.9]][m.id];
      if (m.id === KIKI && head.z < LOG) at = [32.4, LOG - 1.6];
    }
    if (this.cheer > 0 && gap(m, head) < 6) act = m.id === BO ? 'beat' : 'hop';
    const goal = { x: THREE.MathUtils.clamp(at[0], 28, 34.4), z: at[1] };
    const jump = this.over(m, goal, speed);
    return m.act?.name === 'leap' ? null : jump ?? { ...goal, close: 0.5, speed, act };
  }

  // Er stokken mellom den og målet, tar den sats og hopper.
  over(m, at, speed) {
    const side = Math.sign(m.z - LOG);
    if (Math.sign(at.z - LOG) === side) return null;
    const from = { x: THREE.MathUtils.clamp(m.x, 28.4, 33.8), z: LOG + side * 1.2 };
    if (Math.abs(m.z - LOG) > 2.2) return { ...from, close: 0.15, speed };
    m.begin('leap', { length: LEAP + 0.05, to: { x: from.x, z: LOG - side * 1.2 } });
    m.cry('sjimp-glad', 0.9);
    return null;
  }

  // Gjennom løvet. Pip venter foran det og vinker til du er der. De andre er alt på den andre siden.
  through(m, speed) {
    const waits = m.id === PIP && this.game.head.z > CURTAIN + NEAR && this.since < 90;
    const at = { x: 31 + 1.2 * (m.id - 1), z: waits ? CURTAIN + 0.3 : CURTAIN - 2.6 };
    const jump = this.over(m, at, speed);
    if (jump || m.act?.name === 'leap') return jump;
    return { ...at, close: 0.4, speed: Math.max(speed, 3.6), act: waits ? waves(this.time) : 'hop' };
  }
}
