// Vennene dine leder deg gjennom aperiket i starten: Kiki gir deg en klem ved pytten, Pip løper foran og ser seg tilbake,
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
const MEETS = 7;           // sekunder ved pytten før Kiki kommer, om du ikke er ferdig med bananen da
const HUGGED = 16;         // og så lenge venter vi på at klemmen er over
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
function boulder(y) {
  const g = new THREE.SphereGeometry(ROCK.r, 22, 16);
  const at = g.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < at.count; i++) {
    v.fromBufferAttribute(at, i).normalize();
    const lump = Math.sin(v.x * 4.1 + 1) * Math.sin(v.y * 3.7) * Math.sin(v.z * 4.6 + 2) + 0.5 * Math.sin(v.x * 9 + v.z * 7) * Math.sin(v.y * 8);
    v.multiplyScalar(ROCK.r * (1 + 0.13 * lump));
    at.setXYZ(i, v.x * 1.05, v.y * 0.86, v.z);
  }
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, solid('#7d7b68', { light: [0.62, 0.62, 0.4], shine: 0.15 }));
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
  constructor(game, { mates, cuddle, puddle, lessons, bane, group }) {
    Object.assign(this, { game, mates, cuddle, puddle, lessons, bane, time: 0, part: 'pytt', since: 0, last: -1 });
    cuddle.wait = Infinity; // hvem som gir deg en klem, og når, er bestemt her
    this.rock = boulder(bane.earthAt(ROCK.x, ROCK.z));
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

  // Kiki kommer bort til deg ved pytten og gir deg en klem. De andre holder seg litt bak henne.
  meet(delta) {
    const { game, game: { head }, mates, cuddle, puddle } = this;
    const kiki = this.who(KIKI);
    if (this.sent === undefined && (puddle.over || puddle.done || this.time > MEETS)) {
      this.sent = this.time;
      embrace(cuddle, kiki, () => { this.hugged = this.time; });
      kiki.cry('sjimp-glad', 1.2);
    }
    if (this.sent !== undefined && this.hugged === undefined && kiki.act?.name !== 'seek') { // du flyttet deg, så hun prøver igjen
      if (this.time - this.sent < HUGGED) kiki.begin('seek', { length: 14 });
    }
    if (this.sent !== undefined) this.face(delta, kiki);
    for (const m of mates) m.update(delta, head, m === kiki ? (this.sent === undefined ? { ...AWAITS[KIKI], act: 'hop' } : null) : { ...AWAITS[m.id], act: Math.sin(this.time * 0.8 + m.id) > 0.3 ? (m.id === BO ? 'beat' : 'hop') : 'sit' });
    const over = this.hugged !== undefined ? kiki.act?.name !== 'seek' : this.time - (this.sent ?? this.time) > HUGGED;
    if (!over) return;
    if (!puddle.done) puddle.over ||= 0.01; // resten av bananen får være
    Object.assign(this, { part: 'vei', since: 0 });
    this.who(PIP)?.cry('sjimp-rop', 1.3);
    this.who(KIKI)?.begin('tumble'); // og så en kollbøtte av bare glede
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

  // På skjerm ser du ned i pytten. Da løfter du blikket og ser på den som kommer.
  face(delta, m) {
    if (this.hugged === undefined || this.time - this.hugged < 2) this.see(delta, m);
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
