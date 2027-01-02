// Arenaen: tribuner i en åttekant rundt sanden, ildfat på søylene, og hundrevis av romvesener som ser på.
import * as THREE from 'three';
import { CELL, HEIGHT, SAND } from './bane.js';
import { FIRE, STEADY } from './lys.js';
import * as look from './flater.js';
import { BAYS, TORCH, gallery, glows } from './galleri.js';
import { Mason, Side, boulder, grain, sandstone, sheltered } from './arenastein.js';
import { Crowd } from './publikum.js';
import { Stands } from './tribunelyd.js';
import { CRATER, Tracks } from './sand.js';
import { CastShadows } from './kastskygge.js';
import { LIGHT, RICH } from './svake.js';
import { Spotlights } from './lyskaster.js';
import { Illusion, clearing, crumbling } from './illusjon.js';
import { roll } from './smaatt.js';
import { Furniture } from './moebler.js';
import { Doors } from './arenaporter.js';
import { FALLEN, STATUES, carve, monuments, plan, spear, standard } from './monumenter.js';

const MIDDLE = 16.5 * CELL;
const FLAT = 15;                 // fra midten til de rette sidene, i meter
const SLANT = 20 / Math.SQRT2;   // og til de skrå
const [ROWS, DEEP, RISE] = [7, 1.15, 0.72];
const BACK = ROWS * DEEP;        // så langt ut går benkene
const TOP = HEIGHT + ROWS * RISE;
const WALL = TOP + 5;            // høyden på muren bak dem
// Hvordan publikum svarer. Et større svar går foran et mindre. cheer og boo er sekunder, og rest er hvor lenge det er til neste. Lydene står i publikum.js.
const REACTIONS = {
  hei: { size: 0, rest: 1.4 },             // et godt treff
  stor: { size: 1, rest: 1.4 },            // en parering eller et stort slag
  gisp: { size: 1, rest: 1.6 },            // noen ble skadet, eller noe stort er på vei
  falt: { size: 3, rest: 3 },              // du ble tatt, men har liv igjen
  felt: { size: 2, cheer: 2.4, rest: 2.2 },// noe falt
  tapt: { size: 3, boo: 4.5, rest: 5 },    // du ble tatt
  vunnet: { size: 4, cheer: 7, rest: 5 },  // bølgen er slått
};
const PLACE = 0.98;              // bredden på en sitteplass
const THIN = 0.72;               // så stor del av tilskuerne er borte i de mørkeste radene
const SEAT = 3;                  // benken skjermen henger over

// 0 er senator, 1 soldat, 2 hette og 3 patrisier.
const kindOf = (r) => (r < 0.36 ? 0 : r < 0.66 ? 1 : r < 0.88 ? 2 : 3);

// Hjørnene i åttekanten, d meter utenfor kanten av sanden.
function ring(d) {
  const a = FLAT + d;
  const b = (SLANT + d) * Math.SQRT2 - a;
  return [[a, b], [b, a], [-b, a], [-a, b], [-a, -b], [-b, -a], [b, -a], [a, -b]].map(([x, z]) => [MIDDLE + x, MIDDLE + z]);
}

// Punkter langs åttekanten. Alle ringene får like mange, så de kan sys sammen.
const STEPS = 9;
function along(d, steps = STEPS) {
  const corners = ring(d);
  const out = [];
  for (let i = 0; i < 8; i++) {
    const [p, q] = [corners[i], corners[(i + 1) % 8]];
    const m = [p[0] + q[0] - 2 * MIDDLE, p[1] + q[1] - 2 * MIDDLE];
    const far = Math.hypot(...m);
    const inward = [-m[0] / far, -m[1] / far];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let j = 0; j <= steps; j++) out.push({ x: p[0] + ((q[0] - p[0]) * j) / steps, z: p[1] + ((q[1] - p[1]) * j) / steps, u: (length * j) / steps, side: i, inward });
  }
  return out;
}

// Hvor langt det er herfra til muren rundt sanden, i meter. Under null er inne i muren.
export function toWall(x, z) {
  const [a, b] = [Math.abs(x - MIDDLE), Math.abs(z - MIDDLE)];
  return Math.min(FLAT - a, FLAT - b, SLANT - (a + b) / Math.SQRT2);
}

// Holder et sted minst r meter fra muren. at er noe med x og z. Svarer ja når det måtte flyttes.
export function fence(at, r) {
  const [x, z] = [at.x - MIDDLE, at.z - MIDDLE];
  if (toWall(at.x, at.z) >= r) return false;
  const edge = FLAT - r;
  let [a, b] = [Math.min(Math.abs(x), edge), Math.min(Math.abs(z), edge)];
  const over = (a + b - (SLANT - r) * Math.SQRT2) / 2;
  if (over > 0) { a -= over; b -= over; }
  at.x = MIDDLE + (x < 0 ? -a : a);
  at.z = MIDDLE + (z < 0 ? -b : b);
  return true;
}

// Søylene med ildfat, ett i hvert hjørne. y er høyden på fatet.
const COLUMNS = ring(-0.55).map(([x, z]) => ({ x, z, y: 3.5 }));

// Søylene er faste. De står så tett i krokene at de som jager deg, ikke kan ha dem i veien.
// Steinen i vannet stikker bare tjue centimeter opp, så den går man over. Var den fast, ble man stående mot den midt i kampen.
export function furnishArena(bane) {
  bane.furniture = new Furniture(COLUMNS.map(({ x, z, y }) => ({ x, z, turn: Math.atan2(MIDDLE - x, MIDDLE - z), wide: 0.56, deep: 0.56, high: y, slim: true })));
  bane.solidAt = (x, y, z) => bane.furniture.touches(x, y, z);
}

// Fire brukne søyler på sanden i Gladiator og Boss rush. Midten er åpen, og det er fire meter å gå på mellom dem og muren.
// De stopper skudd, spyd og slag, og en boss som stormer rett i en, blir stående svimmel (crash i angrep.js). Hver har sin form, så du vet hvor du er.
// De står der fire ruter møtes, så midten av rutene er fri for dem som jager. drums er høyden på hver stein, og lean hvor skjev den øverste er.
const RUINS = [
  { x: -9, z: -7, drums: [0.85, 0.8, 0.75], lean: 0.05 }, { x: 9, z: -7, drums: [0.85, 0.6], lean: 0.2, fallen: 1 },
  { x: -9, z: 7, drums: [0.8, 0.7], lean: -0.16, fallen: -1 }, { x: 9, z: 7, drums: [0.8, 0.75, 0.55], lean: 0.12 },
].map((r) => ({ ...r, x: MIDDLE + r.x, z: MIDDLE + r.z }));
const [THICK, PLINTH] = [0.52, 0.22];

export function ruin(bane) {
  bane.ruins = RUINS;
  const boxes = RUINS.map(({ x, z, drums }) => ({ x, z, turn: x + z, cos: Math.cos(x + z), sin: Math.sin(x + z), wide: 2 * THICK, deep: 2 * THICK, high: PLINTH + drums.reduce((a, b) => a + b, 0) }));
  bane.furniture.add(boxes);
  const { wallsBetween } = bane;
  bane.wallsBetween = function (ax, az, bx, bz, ...more) {
    return wallsBetween.call(this, ax, az, bx, bz, ...more) + boxes.reduce((n, b) => n + (Furniture.crosses(b, ax, az, bx, bz) ? 1 : 0), 0);
  };
}

// En stein i en søyle: riller hele veien rundt, avrundede kanter, og ujevn øverst der den er brukket.
function drum(high, seed, broken) {
  const [ROUND, TALL] = [48, 7];
  const g = new THREE.CylinderGeometry(1, 1, high, ROUND, TALL).toNonIndexed(); // hakkene i rillene skal være skarpe
  const { position: p, uv } = g.attributes;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
    const a = Math.atan2(z, x), far = Math.hypot(x, z), up = y / high + 0.5;
    const edge = Math.min(up, 1 - up) * high;
    const chip = Math.max(0, roll(Math.round(a * 5) * 3.7 + Math.round(up * 3) * 11 + seed) - 0.8) * 0.3;
    const r = far * THICK * (1 - 0.055 * Math.abs(Math.sin(a * 8)) - chip) - (far > 0.5 ? 0.05 * Math.max(0, 1 - edge / 0.07) : 0);
    const rough = broken && up > 0.5 ? (up - 0.5) * 2 * (0.17 * Math.sin(a + seed) + 0.05 * Math.sin(a * 3 + seed * 3) + 0.03 * Math.sin(a * 7 + seed)) * far : 0;
    p.setXYZ(i, Math.cos(a) * r, y + rough, Math.sin(a) * r);
    uv.setXY(i, far > 0.98 && edge > 0.001 ? a * THICK / 2 : x / 3, far > 0.98 ? y / 2 : z / 3);
  }
  g.computeVertexNormals();
  return g;
}

function ruins(parts, material, glow) {
  const put = (g) => {
    const { position: p, normal: n, uv } = g.attributes;
    const part = parts.get(material, Math.floor(p.getX(0) / CELL), Math.floor(p.getZ(0) / CELL));
    const first = part.position.length / 3;
    for (let i = 0; i < p.count; i++) {
      const [at, way] = [[p.getX(i), p.getY(i), p.getZ(i)], [n.getX(i), n.getY(i), n.getZ(i)]];
      parts.point(part, at, [uv.getX(i), uv.getY(i)], glow(...at.map((c, k) => c + way[k] * 0.15), ...way), 0.55 + 0.45 * Math.min(1, Math.max(0, at[1]) / 0.6));
      part.index.push(first + i);
    }
  };
  for (const [k, { x, z, drums, lean, fallen }] of RUINS.entries()) {
    put(new THREE.BoxGeometry(1.24, PLINTH, 1.24, 4, 1, 4).toNonIndexed().rotateY(x + z).translate(x, PLINTH / 2, z));
    let y = PLINTH;
    drums.forEach((high, i) => {
      const last = i === drums.length - 1;
      put(drum(high, k * 9 + i, last).rotateZ(last ? lean : 0).rotateY(k * 2 + i * 0.35).translate(x + (last ? lean * 0.3 : 0), y + high / 2 - 0.01, z));
      y += high;
    });
    // Toppen som falt av, ligger halvt nede i sanden ved foten.
    if (fallen) put(drum(0.7, k + 40, true).rotateX(Math.PI / 2 + 0.12).rotateY(0.5 * fallen).translate(x + 0.15, 0.2, z - Math.sign(z - MIDDLE) * -1.02));
  }
}

// Midten av de fire skrå sidene. Der står kolossene, og hver har et stort ildkar foran seg på benkene.
const SLANTS = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map((q) => ({ x: MIDDLE, z: MIDDLE, inward: q.map((c) => c / Math.SQRT2) }));
const PANS = (STATUES ? SLANTS : []).map(({ inward: [a, b] }) => ({ x: MIDDLE - a * (SLANT + 5.35), z: MIDDLE - b * (SLANT + 5.35), y: TOP - 1.05 }));
// Er dette stedet i veien for en koloss, et ildkar eller masken over porten? row er benken, og aside hvor langt fra midten av siden.
const taken = ([a, b], row, aside) => Math.abs(a * b) > 0.1 && (row >= 5 && aside < 2.1 || row >= 3 && aside < 1.5 || a > 0 && b > 0 && row <= 2 && aside < 4.1);

// Publikum i felt: åtte lommer av ildlys, og svart imellom. Lommene ligger ved de fire store ildkarene og annethvert ildfat. Svarer 1 midt i en lomme og 0 i mørket.
const POCKETS = [...SLANTS.map(({ inward: [a, b] }) => ({ x: MIDDLE - a * (SLANT + 4.2), z: MIDDLE - b * (SLANT + 4.2), wide: 4.9 })), ...ring(1.6).filter((c, i) => i % 2 === 0).map(([x, z]) => ({ x, z, wide: 3.9 }))];
const pocket = (x, z) => POCKETS.reduce((most, p) => Math.max(most, THREE.MathUtils.smoothstep(1 - Math.hypot(x - p.x, z - p.z) / p.wide, 0, 0.5)), 0);
// Seks grupper som står med standarder og spyd. side er siden i åttekanten, t hvor langt bort på den, og row benken de bakerste står på.
const GROUPS = [{ side: 3, t: 0.28, row: 6, many: 8 }, { side: 4, t: 0.3, row: 6, many: 7 }, { side: 6, t: 0.7, row: 6, many: 8 }, { side: 7, t: 0.28, row: 6, many: 6 }, { side: 1, t: 0.28, row: 6, many: 7 }, { side: 2, t: 0.28, row: 6, many: 5 }];
const WORN = RICH ? 18 : STEPS;               // så mange biter er forkanten av en benk delt i

export class Arena {
  constructor(bane, light) {
    Object.assign(bane, { fence, toWall }); // fiendene holder seg på sanden, se keepOut i monster.js
    this.light = light;
    // Et ildfat på hver søyle. De lyser opp både sanden og benkene.
    this.bowls = COLUMNS;
    this.ruined = Boolean(bane.ruins);
    for (const b of this.bowls) light.sources.push({ x: b.x, y: b.y + 0.3, z: b.z, rgb: [1, 1, 1], group: FIRE, power: 11, key: 3.4, down: null, corners: [[0, 0]] }); // key: figurene får mer av det enn sanden, så de synes mot mørket
    this.bowls.forEach((b, i) => look.shared.uBowls.value[i].set(b.x, b.y + 0.4, b.z));
    this.doors = bane.key === 'bossjakt' ? null : new Doors(MIDDLE, FLAT, SLANT); // i Boss rush er bildet tungt nok fra før, og der kommer alle opp av sanden
    // Kanten av bassenget: midten av hver side, og veien inn mot vannet.
    const wet = (x, y) => bane.waterAt(x, y) > 0, sides = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    this.shore = [];
    for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) if (wet(x, y)) for (const [a, b] of sides) if (!wet(x + a, y + b)) this.shore.push([(x + 0.5 + a / 2) * CELL, (y + 0.5 + b / 2) * CELL, -a, -b]);
    this.tracks = new Tracks(MIDDLE, 2 * FLAT + 4);
    for (const { x, z } of bane.ruins ?? []) this.tracks.stamp(CRATER, x, z, x + z, 1.25); // sanden har lagt seg opp rundt søylene
    // Lyskasterne henger på muren bak benkene, på hver sin side.
    this.spotlights = new Spotlights(light, MIDDLE, [[-1, 0.42], [1, -0.42]].map(([a, b]) => [MIDDLE + a * (FLAT + BACK - 0.9), WALL - 0.7, MIDDLE + b * FLAT]));
    if (RICH) this.cast = new CastShadows(MIDDLE, 2 * FLAT + 4, this.bowls, this.spotlights.lamps, (bane.ruins ?? []).map(({ x, z, drums }) => ({ x, z, high: drums.reduce((a, b) => a + b, PLINTH), thick: THICK })),
      [...this.bowls.map((b) => ({ x: b.x, y: b.y + 0.55, z: b.z, w: 1 })), ...[0, 1, 2, 3].map((i) => ({ x: 0, z: 0, w: 0, ...PANS[i], ...(PANS[i] && { y: PANS[i].y + 1.3, w: 1.3 }) })), ...this.spotlights.lamps.map(({ x, y, z }) => ({ x, y, z, w: 1.1 }))]);
    if (this.cast) this.cast.mouth = this.doors?.list.find((d) => d.big) && { ...this.doors.list.find((d) => d.big), half: this.doors.list.find((d) => d.big).size.half };
    // Kaldt skjær fra vannet i midten.
    light.sources.push({ x: MIDDLE, y: 1.6, z: MIDDLE, rgb: [0.62, 0.82, 1], group: STEADY, power: 3.2, down: null, corners: [[0, 0]] });
  }

  // Lyset på benkene. Veggen foran skygger ikke, for ildfatene henger over den.
  glow(x, y, z, nx, ny, nz) {
    const out = new Float32Array(10);
    out.set([0.05, 0.07, 0.085].map((c) => c * (0.7 + 0.5 * ny)));
    for (const b of this.bowls) {
      const d = [b.x - x, b.y + 0.6 - y, b.z - z];
      const far = Math.hypot(...d);
      const facing = 0.25 + 0.75 * Math.max(0, (d[0] * nx + d[1] * ny + d[2] * nz) / far);
      out[9] += (7 * facing * Math.max(0, 1 - far / 22) ** 2) / (far * far * 0.6 + 3);
    }
    if (y > HEIGHT + 0.6) for (const b of PANS) { // ildkarene lyser bare på benkene og muren rundt seg
      const d = [b.x - x, b.y + 1.1 - y, b.z - z];
      const far = Math.hypot(...d);
      out[9] += (9 * (0.25 + 0.75 * Math.max(0, (d[0] * nx + d[1] * ny + d[2] * nz) / far)) * Math.max(0, 1 - far / 6) ** 2) / (far * far * 0.6 + 3);
    }
    return out;
  }

  // Det publikum gjør når noe skjer på sanden: lyden, hvor høyt, hvor lenge de jubler eller buer, og hvor lenge til neste gang.
  react(what) {
    // Skjer det flere ting i det samme bildet, svarer de bare på det største.
    if (!this.wish || REACTIONS[what].size > REACTIONS[this.wish].size) this.wish = what;
  }

  reply(what) {
    const { size, cheer = 0, boo = 0, rest } = REACTIONS[what];
    if (this.illusion.uBreak.value > 0 || (this.rest > 0 && size <= this.said)) return;
    Object.assign(this, { rest, said: size });
    if (cheer) this.loud = Math.max(this.loud ?? 0, cheer);
    if (boo) { this.cross = boo; this.loud = 0; }
    this.voices?.answer(what);
  }

  // Alt som går på sanden, setter spor, og publikum mumler mens de venter.
  follow(game, delta) {
    const { tracks } = this;
    this.shine = Math.max(0, Math.min(1, (this.shine ?? 0) + (this.illusion.uBreak.value > 0 ? -delta : delta * 0.5))); // de tennes rolig, og slukner når illusjonen faller
    this.spotlights.update(delta, game, this.shine);
    if (this.sound !== game.sound) {
      this.sound = game.sound;
      this.sound?.prepare('sandbrudd');
      this.voices = this.sound ? this.sound.crowd = new Stands(this.sound, [-1, 1].map((s) => [MIDDLE + s * (FLAT + 3), HEIGHT + 2, MIDDLE - 3 * s])) : null;
    }
    this.voices?.update(delta, { gone: this.illusion.uBreak.value > 0, still: this.still > 0, loud: this.loud > 0, fever: this.fever });
    const dry = (x, z) => Math.abs(game.bane.groundAt(x, z)) < 0.05;
    const { body, head } = game;
    if (Math.abs(body.position.y) < 0.35 && dry(head.x, head.z)) tracks.walk('deg', head.x, head.z, { size: 0.9 });
    for (const m of game.monsters) {
      const { x, z } = m.root.position;
      if (!m.root.visible || m.away === Infinity && m.tip === null) { tracks.forget(m); continue; }
      if (m.sunk > 0.05 || !dry(x, z)) continue;
      if (m.tip === null) tracks.walk(m, x, z, { size: m.kind.size, stride: 0.6, drags: !m.kind.shoots && m.kind.size < 1.2 });
      else if (!m.marked) { m.marked = true; tracks.stamp(CRATER, x, z, m.hunter.turn, 0.6 * m.kind.size, 0.9 * m.kind.size); }
      if (m.tip === null) m.marked = false;
    }
    for (const f of game.quest?.fight?.friends?.left ?? []) if (!f.aloft && dry(f.x, f.z)) tracks.walk(f, f.x, f.z, { size: 0.75 * f.size });
    tracks.render(game.renderer);
    this.cast?.update(delta, game);
    if (this.cast?.mouth && STATUES) {
      const { mouth } = this.cast, on = look.shared.uRich.value * (this.illusion.uBreak.value > 0 ? 0 : 1);
      look.shared.uMoonlight.value.set(0.052, 0.398, -0.916, on);
      look.shared.uBlaze.value.set(mouth.x + mouth.out.x * 2, 1.7, mouth.z + mouth.out.z * 2, on * look.shared.uLevels.value.w);
    }
    if (this.cast) for (const { figure } of game.monsters) if (figure?.uniforms?.uRim) figure.uniforms.uRim.value = 1.6 + 3.2 * look.shared.uRich.value; // en lysere kant, så de skiller seg fra den mørke muren
  }

  crater(x, z, wide) { this.tracks.stamp(CRATER, x, z, x * 7, wide); }

  // Veien mot ilden for den som sitter her, og hvor sterkt den lyser.
  firelight(x, y, z) {
    const way = new THREE.Vector3(0, 0.02, 0);
    for (const b of this.bowls) {
      const d = new THREE.Vector3(b.x - x, b.y + 0.6 - y, b.z - z);
      const far = d.length();
      way.addScaledVector(d, Math.max(0, 1 - far / 22) ** 2 / (far * far * 0.6 + 3) / far);
    }
    for (const b of PANS) {
      const d = new THREE.Vector3(b.x - x, b.y + 1.1 - y, b.z - z), far = d.length();
      way.addScaledVector(d, 1.3 * Math.max(0, 1 - far / 6) ** 2 / (far * far * 0.6 + 3) / far);
    }
    way.normalize();
    way.y += 0.1; // og litt fra faklene høyere oppe
    // I mørket kommer det bare et svakt lys bakfra, fra buegangen, og styrken er nesten null.
    const lit = pocket(x, z), far = Math.hypot(x - MIDDLE, z - MIDDLE);
    way.normalize().lerp(new THREE.Vector3((x - MIDDLE) / far, 0.9, (z - MIDDLE) / far).normalize(), 1 - lit).normalize();
    return [...way.toArray(), 0.03 + lit * (1.2 + 2.2 * this.glow(x, y, z, 0, 0.3, 0)[9])];
  }

  // Benkene: mørke, med slitt og ujevn forkant.
  benches(parts, stone) {
    const ring_ = (d) => along(d, WORN);
    // Hvor mye som er slått av kanten her: innover og nedover. Hjørnene er hele, så sidene møtes.
    const chip = (k, i) => {
      if (i % (WORN + 1) % WORN === 0) return [0, 0];
      const r = roll(k * 311 + i * 1.7);
      return r > 0.72 ? [0.12 + 0.5 * (r - 0.72), 0.1 + 0.45 * (r - 0.72)] : [0.07 * r, 0.05 * r];
    };
    const strip = (p, q, ends, normal) => {
      for (let i = 0; i < p.length - 1; i++) {
        if (p[i].side !== p[i + 1].side) continue;
        const part = parts.get(stone, Math.min(31, Math.max(0, p[i].x / CELL)), Math.min(31, Math.max(0, p[i].z / CELL)));
        const ids = [[p, i, 0], [p, i + 1, 0], [q, i + 1, 1], [q, i, 1]].map(([line, j, end]) => {
          const { x, z, u, inward: [ix, iz] } = line[j], { y, v, shade, out = 0 } = ends[end](j);
          const light = this.glow(x + ix * 0.05, y, z + iz * 0.05, ix * normal[0], normal[1], iz * normal[0]), lit = pocket(x, z);
          for (let c = 0; c < 9; c++) light[c] *= 0.3 + 0.3 * lit;
          light[9] = light[9] * (0.05 + 0.75 * lit) + 0.4 * lit * lit;
          return parts.point(part, [x - ix * out, y, z - iz * out], [u / 2.7, v / 2.7], light, shade);
        });
        part.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
      }
    };
    for (let k = 0; k < ROWS; k++) {
      const y = HEIGHT + k * RISE, front = ring_(k * DEEP), worn = (j) => 0.75 + 0.5 * roll(k * 57 + j * 2.3);
      if (k) strip(front, front, [() => ({ y: y - RISE, v: 0, shade: 0.3 }), (j) => { const [out, down] = chip(k, j); return { y: y - down, v: RISE - down, out, shade: worn(j) }; }], [1, 0]);
      strip(k ? front : ring_(0.3), ring_((k + 1) * DEEP), [(j) => { const [out, down] = k ? chip(k, j) : [0, 0]; return { y: y - down, v: out, out, shade: worn(j) }; }, () => ({ y, v: DEEP, shade: 0.4 })], [0, 1]);
    }
  }

  // Gruppene som står med standarder og spyd. Folkene tegnes med de andre, og det de holder, er en del av kolossformen.
  banners() {
    const folk = [], poles = [], spots = [];
    for (const [g, { side, t, row, many }] of GROUPS.entries()) for (let i = 0; i < many; i++) {
      const k = row - i % 2, n = g * 37 + i, corners = ring(k * DEEP + 0.5), [p, q] = [corners[side], corners[(side + 1) % 8]];
      const along_ = [q[0] - p[0], q[1] - p[1]], length = Math.hypot(...along_), m = [2 * MIDDLE - p[0] - q[0], 2 * MIDDLE - p[1] - q[1]], inward = m.map((c) => c / Math.hypot(...m));
      const s = t * length + (i - (many - 1) / 2) * 0.62 + 0.16 * (roll(n) - 0.5);
      const [x, z] = [0, 1].map((c) => p[c] + along_[c] / length * s), y = HEIGHT + k * RISE, fire = this.firelight(x, y + 1.2, z);
      spots.push([x, z]);
      folk.push({ place: [x, y, z, roll(n + 0.3)], turn: Math.atan2(...inward) + 0.3 * (roll(n + 0.5) - 0.5), stand: 1, size: 1.2 + 0.16 * roll(n + 0.9), kind: roll(n + 0.7) < 0.35 ? 1 : 2, fire, keep: true });
      // Stanga står ved siden av den som holder den, og litt på skrå.
      const [hx, hz] = [0, 1].map((c) => [x, z][c] + inward[c] * 0.34 + along_[c] / length * 0.3), high = 3.1 + 0.8 * roll(n + 0.2), flag = i === 1 || i === 5 && !LIGHT;
      poles.push({ parts: flag ? standard(0.3 * high + 2.8, g + i) : spear(high, n), x: hx, y, z: hz, inward, size: 1, lit: pocket(x, z) });
    }
    return { folk, poles, spots };
  }

  // Kantsteinen rundt vannet, og stein som har rast ned langs muren. Alt er lavt nok til å gå over, eller ligger helt inntil veggen.
  masonry(list, push, at) {
    // Kanten av vannet i rette strekk. Steinene er mellom en halv og to meter lange. To mangler, og tre har sklidd ut i vannet.
    const runs = new Map();
    for (const [x, z, ix, iz] of this.shore) { const key = ix ? `x${x}${ix}` : `z${z}${iz}`; runs.set(key, [...runs.get(key) ?? [], [x, z, ix, iz]]); }
    const SIZES = [0.5, 1.95, 0.85, 1.35, 2, 0.6, 1.3, 0.9], [LOST, SLID] = [[6, 34], [19, 26, 31]];
    let n = 0;
    for (const run of runs.values()) {
      const [, , ix, iz] = run[0], along_ = run.map(([x, z]) => (ix ? z : x)).sort((a, b) => a - b), line = ix ? run[0][0] : run[0][1];
      for (let i = 0; i < along_.length;) { // naboer hører sammen
        let j = i; while (along_[j + 1] - along_[j] < CELL + 0.1) j++;
        const [from, to] = [along_[i] - CELL / 2 - 0.16, along_[j] + CELL / 2 + 0.16];
        for (let t = from; t < to - 0.25; n++) {
          let long = Math.min(SIZES[n % SIZES.length] * (0.92 + 0.16 * roll(n * 3.3)), to - t); if (to - t - long < 0.45) long = to - t;
          const mid = t + long / 2, slid = SLID.includes(n), s = roll(n * 7.1), deep = 0.5 + 0.24 * s;
          t += long + 0.03 + 0.05 * s;
          if (LOST.includes(n)) continue;
          const out = slid ? 0.68 : -0.1 + 0.12 * (roll(n * 2.9) - 0.5), high = (slid ? 0.36 : 0.22) + 0.16 * s;
          const [x, z] = ix ? [line + ix * out, mid] : [mid, line + iz * out], a = slid ? 0.34 * Math.sign(roll(n * 5.3) - 0.5) : 0.1 * (roll(n * 5.3) - 0.5);
          push(list, boulder(n * 5 + 1, long, high, deep, 0.035), at(x, slid ? -0.1 : 0.02, z, [ix * Math.cos(a) - iz * Math.sin(a), ix * Math.sin(a) + iz * Math.cos(a)], slid ? 0.3 : 0.05 * (roll(n * 9.1) - 0.5)));
        }
        i = j + 1;
      }
    }
    const wall = along(-0.28);
    for (let i = 0; i < wall.length; i++) for (let k = 0; k < 2; k++) {
      const n = i * 2 + k + 0.7;
      if (roll(n * 1.9) > 0.42 || i % (STEPS + 1) === STEPS || Math.abs(i % (STEPS + 1) - STEPS / 2) < 1.6) continue; // dørene står midt på sidene
      const s = 0.16 + 0.26 * roll(n * 3.3) ** 2, { x, z, inward } = wall[i];
      push(list, boulder(n * 11, s * 1.5, s, s * 1.2), at(x + inward[0] * 0.16 * roll(n * 5) + inward[1] * k * 0.42, s * 0.36, z + inward[1] * 0.16 * roll(n * 5) - inward[0] * k * 0.42, [roll(n) - 0.5, roll(n + 3) - 0.5], 0.5 * (roll(n * 7) - 0.5)));
    }
  }

  // Muren rundt sanden. Den flate som banen kom med, byttes ut med blokker, karmer og masken, i den samme samlingen.
  wall(parts, set, stone) {
    const part = parts.get(stone, 0, 0), { position: p, index } = part, kept = [];
    const old = (i) => p[i * 3 + 1] > -0.01 && p[i * 3 + 1] < HEIGHT + 0.01 && Math.abs(toWall(p[i * 3], p[i * 3 + 2])) < 0.02;
    for (let i = 0; i < index.length; i += 3) if (![0, 1, 2].every((j) => old(index[i + j]))) kept.push(index[i], index[i + 1], index[i + 2]);
    part.index = kept;
    const shape = { middle: MIDDLE, flat: FLAT, slant: SLANT }, mason = new Mason(parts, part, this.light);
    const sides = this.sides = Array.from({ length: 8 }, (_, k) => new Side(k, shape)), GATE = 5;
    for (const side of sides) {
      const gates = this.doors?.gates(side.k, STATUES) ?? [];
      const masked = STATUES && side.k === GATE;
      // Bak fanene, masken og den falne buen er muren jevnere, så ingenting stikker gjennom. Under buen er det mørkt.
      const calm = (a, y) => {
        const corner = masked ? a + side.half : STATUES && side.k === GATE + 1 ? side.half - a : 99; // hvor langt det er til hjørnet der buen ligger
        if (corner < 3.2) return Math.hypot(corner, y - FALLEN.top + FALLEN.round) < FALLEN.round ? 2.6 : 1;
        return Math.abs(Math.abs(a) - 0.46 * side.half) < 0.6 || masked && Math.abs(a) < 2.9 ? 1 : 0;
      };
      mason.wall(side, masked && !gates.length ? [{ half: 1.5, high: 2.6, wide: 0.9 }] : gates, calm);
      for (const gate of gates) if (gate.frame) mason.frame(side, gate, gate.frame);
      if (masked && !gates.length) for (let row = 0; row < 3; row++) for (let i = 0; i < 4; i++) { // i Boss rush er det ingen dør, og munnen er murt igjen
        if (!row && !i) for (const x of [-1.7, 0]) mason.face(side, [[x, -0.1, -0.25], [x + 1.7, -0.1, -0.25], [x + 1.7, HEIGHT, -0.25], [x, HEIGHT, -0.25]], 0.25);
        const [a, b] = [i, i + 1].map((c) => Math.max(-1.66, Math.min(1.66, (c - 2 + (row % 2 ? 0.5 : 0)) * 0.9)));
        if (b - a > 0.1) mason.block(side, [[a, row * 0.9 - (row ? 0 : 0.1)], [b, row * 0.9 - (row ? 0 : 0.1)], [b, row * 0.9 + 0.9], [a, row * 0.9 + 0.9]], -0.1 - 0.05 * ((i * 7 + row * 3) % 3), { foot: -0.24, tone: 0.7 });
      }
    }
    if (STATUES) carve(mason, set.monuments, sides[GATE], sides[GATE + 1], PANS.map((b) => ({ ...b, y: b.y + 1.1, power: 26, reach: 17 })));
    if (!this.doors) return;
    const spare = new parts.constructor(this.light, parts.block), fill = new Mason(spare, spare.get(stone, 0, 0), this.light);
    this.doors.plug((k, half, high) => {
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const [a, b] = [i, i + 1].map((c) => (c / 2 - 1) * half), [low, top] = [j, j + 1].map((c) => c / 4 * high);
        fill.face(sides[k], [[a, low, 0], [b, low, 0], [b, top, 0], [a, top, 0]]);
      }
    });
    this.doors.filled = spare.meshes(set)[0];
    this.doors.filled.visible = false;
  }

  build(parts, set, flames) {
    parts.base = 0;
    const sheet = (material, a, b, ya, yb, normal, v0, v1, shadeA = 1, shadeB = 1) => {
      const [p, q] = [along(a), along(b)];
      for (let i = 0; i < p.length - 1; i++) {
        if (p[i].side !== p[i + 1].side) continue;
        const { x, z } = p[i];
        const part = parts.get(material, Math.min(31, Math.max(0, x / CELL)), Math.min(31, Math.max(0, z / CELL)));
        const [ix, iz] = p[i].inward;
        const n = [ix * normal[0], normal[1], iz * normal[0]];
        const ids = [[p[i], ya, v0, shadeA], [p[i + 1], ya, v0, shadeA], [q[i + 1], yb, v1, shadeB], [q[i], yb, v1, shadeB]].map(([at, y, v, shade]) => parts.point(part, [at.x, y, at.z], [at.u / 2.7, v / 2.7], this.glow(at.x + ix * 0.05, y, at.z + iz * 0.05, ...n), shade));
        if (normal[1] >= 0 && normal[0] >= 0) part.index.push(ids[0], ids[1], ids[2], ids[0], ids[2], ids[3]);
        else part.index.push(ids[0], ids[2], ids[1], ids[0], ids[3], ids[2]);
      }
    };
    const stone = `wall${SAND}`;
    // Brystningen nederst, benkene, og undersiden som er taket i gangene.
    sheet(stone, 0, 0, HEIGHT, HEIGHT + 0.55, [1, 0], 0, 0.55);
    sheet(stone, 0, 0.3, HEIGHT + 0.55, HEIGHT + 0.55, [0, 1], 0, 0.3);
    sheet(stone, 0, BACK, HEIGHT, HEIGHT, [0, -1], 0, BACK, 0.4, 0.15);
    this.benches(parts, stone);
    sheet(stone, BACK, BACK, TOP - RISE, WALL, [1, 0], 0, WALL - TOP + RISE, 0.6, 0.55);
    sheet(stone, BACK, BACK + 1.2, WALL, WALL, [0, 1], 0, 1.2);
    sheet(stone, BACK + 0.05, BACK + 0.05, HEIGHT - 0.1, WALL, [-1, 0], 0, WALL - HEIGHT, 0.25, 0.5); // og utsiden, som du ser fra rommet du kommer fra

    this.wall(parts, set, stone);
    set[stone].uniforms.uRelief.value = 0.75; // blokkene har ekte kanter nå, så kornene i steinen trenger ikke være så dype

    const meshes = [];
    const push = (list, geometry, matrix) => { geometry.applyMatrix4(matrix); list.push(geometry); };
    const place = new THREE.Object3D();
    const at = (x, y, z, inward, tilt = 0) => {
      place.position.set(x, y, z);
      place.rotation.set(0, Math.atan2(inward[0], inward[1]), 0);
      place.rotateX(tilt);
      place.updateMatrix();
      return place.matrix;
    };
    // Buegangen i muren bakerst, se galleri.js. Det brenner en fakkel på annenhver pilar, og noen har stilt seg i åpningene.
    const corners = ring(BACK);
    const bays = [];
    const fires = [];
    const guests = [];
    const cloth = [];
    for (let i = 0; i < 8; i++) {
      const [p, q] = [corners[i], corners[(i + 1) % 8]];
      const m = [MIDDLE - (p[0] + q[0]) / 2, MIDDLE - (p[1] + q[1]) / 2];
      const inward = m.map((c) => c / Math.hypot(...m));
      const half = Math.hypot(q[0] - p[0], q[1] - p[1]) / BAYS / 2;
      const way = (q[0] - p[0]) * inward[1] - (q[1] - p[1]) * inward[0] > 0 ? 1 : -1; // høyre er mot q når du ser utover
      const lit = (k) => k === 1 || k === BAYS - 1;
      for (let k = 0; k < BAYS; k++) {
        const t = (k + 0.5) / BAYS;
        // Bak gruppene med standarder brenner det alltid en lampe i buegangen, så de står som omriss mot den.
        const held = STATUES && GROUPS.some((g) => g.side === i && Math.floor(g.t * BAYS) === k);
        let seed = roll(i * BAYS + k + 0.3);
        while (held && !glows(seed)) seed = roll(seed * 77 + 1);
        const [x, z] = [0, 1].map((c) => p[c] + (q[c] - p[c]) * t);
        const next = [lit(k), lit(k + 1)];
        bays.push({ x, y: TOP, z, inward, half, seed, torches: way > 0 ? next : next.reverse(), pan: STATUES && Math.abs(inward[0] * inward[1]) > 0.1 ? (2 - k) * 2 * half * way : 99 });
        const warm = next.some(Boolean) ? 1 : 0.55;
        if (seed > 0.4 && !held && !(STATUES && k === 2 && Math.abs(inward[0] * inward[1]) > 0.1)) guests.push({ place: [x + inward[0] * 0.2, TOP + 0.4, z + inward[1] * 0.2, roll(seed * 90)], turn: Math.atan2(...inward), stand: 1, size: 1.05, kind: kindOf(roll(seed * 31)), fire: [inward[0] * 0.5, 0.75, inward[1] * 0.5, warm * 0.3] });
        if (!lit(k + 1)) continue;
        const [fx, fz] = [0, 1].map((c) => p[c] + (q[c] - p[c]) * ((k + 1) / BAYS));
        fires.push({ place: [fx + inward[0] * TORCH.out, TOP + TORCH.up + 0.22, fz + inward[1] * TORCH.out, roll(fx)], size: [0.55, 0.85] });
      }
      // Lange faner ned langs veggen rundt sanden. De henger under gesimsen.
      const [f, g] = [ring(-0.13)[i], ring(-0.13)[(i + 1) % 8]];
      for (const t of [0.27, 0.73]) push(cloth, new THREE.PlaneGeometry(1, 2, 4, 9), at(f[0] + (g[0] - f[0]) * t, 1.45, f[1] + (g[1] - f[1]) * t, inward));
    }
    const cloths = look.join(cloth);
    this.fires = fires; // de tegnes sammen med ilden i skålene, se kindle
    for (const [i, b] of PANS.entries()) fires.push({ place: [b.x, b.y + 1.05, b.z, roll(i + 0.4)], size: [2.1, 2.7] });
    meshes.push(new THREE.Mesh(cloths, banner()));

    if (this.ruined) ruins(parts, stone, (...at) => {
      const lit = this.glow(...at); // de står midt på sanden, langt fra ilden, og får mer lys så de synes mot de mørke portene
      return lit.map((c, i) => c * (i === 9 ? 2.7 : 1.5));
    });

    // Søylene med ildfat.
    const pillars = [];
    const irons = [];
    this.masonry(pillars, push, at);
    for (const b of this.bowls) {
      const inward = [MIDDLE - b.x, MIDDLE - b.z];
      // Trommer av stein oppå hverandre, litt skjevt, med fot og kapitél.
      const tall = b.y - 0.35, drums = Math.max(2, Math.round((tall - 0.62) / 0.95)), each = (tall - 0.62) / drums;
      for (let i = 0; i < drums; i++) {
        const [r0, r1] = [0.325 - 0.055 * i / drums, 0.325 - 0.055 * (i + 1) / drums], n = b.x * 3 + b.z + i;
        push(pillars, grain(new THREE.LatheGeometry([[r0 - 0.025, 0], [r0, 0.03], [r1, each - 0.03], [r1 - 0.025, each]].map((q) => new THREE.Vector2(...q)), 8), i + Math.floor(roll(n) * 4), 2), at(b.x + 0.022 * (roll(n) - 0.5), 0.34 + i * each, b.z + 0.022 * (roll(n + 9) - 0.5), [roll(n + 4) - 0.5, roll(n + 6) - 0.5]));
      }
      push(pillars, boulder(b.x * 7 + b.z, 0.94, 0.17, 0.94, 0.02), at(b.x, 0.08, b.z, inward));
      push(pillars, grain(new THREE.LatheGeometry([[0.44, 0.15], [0.45, 0.2], [0.42, 0.25], [0.36, 0.27], [0.38, 0.31], [0.32, 0.35]].map((q) => new THREE.Vector2(...q)), 9), 1, 2.6), at(b.x, 0, b.z, inward));
      push(pillars, grain(new THREE.LatheGeometry([[0.26, 0], [0.31, 0.04], [0.28, 0.08], [0.38, 0.19], [0.44, 0.2], [0.44, 0.29], [0.2, 0.3]].map((q) => new THREE.Vector2(...q)), 9), 1, 2.6), at(b.x, tall - 0.29, b.z, inward));
      push(irons, new THREE.CylinderGeometry(0.5, 0.2, 0.35, 10), at(b.x, b.y - 0.18, b.z, inward));
      flames.push({ place: [b.x, b.y + 0.55, b.z, roll(b.x)], size: [1.35, 1.7] });
    }
    const stones = pillars.reduce((n, g) => n + g.attributes.position.count, 0);
    meshes.push(new THREE.Mesh(sheltered(look.join([...pillars, ...irons]), stones), sandstone(set[stone].uniforms.uMap.value)));

    // Steinen sverdet står i, midt i vannet.
    const rock = new THREE.DodecahedronGeometry(0.62, 1);
    const spots = rock.attributes.position;
    for (let i = 0; i < spots.count; i++) {
      const k = 0.78 + 0.4 * roll(Math.round(spots.getX(i) * 50) + Math.round(spots.getY(i) * 50) * 3 + Math.round(spots.getZ(i) * 50) * 7);
      spots.setXYZ(i, spots.getX(i) * k, spots.getY(i) * k * 0.62, spots.getZ(i) * k);
    }
    look.soften(rock);
    this.rock = new THREE.Mesh(rock, look.prop('#4d4a46', { light: [0.3, 0.33, 0.36], shine: 0.12 }));
    this.rock.position.set(MIDDLE, -0.2, MIDDLE);
    meshes.push(this.rock);

    // Tilskuerne sitter på kanten av benkene med føttene på den under. Nederst sitter noen oppå brystningen, og andre står bak den.
    const people = [], { folk, poles, spots: held } = this.banners();
    for (let k = 0; k < ROWS; k++) {
      for (let side = 0; side < 8; side++) {
        const corners = ring(k * DEEP + 0.2);
        const [p, q] = [corners[side], corners[(side + 1) % 8]];
        const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const seats = Math.floor((length - 0.9) / PLACE);
        const m = [2 * MIDDLE - p[0] - q[0], 2 * MIDDLE - p[1] - q[1]].map((c) => c / 2);
        const inward = m.map((c) => c / Math.hypot(...m));
        for (let i = 0; i < seats; i++) {
          const n = k * 400 + side * 50 + i;
          // De sitter i klynger, med tomme plasser imellom.
          if (roll(n + 0.1) > 0.36 + 0.2 * pocket(...[0, 1].map((c) => p[c] + (q[c] - p[c]) * (i + 0.5) / seats)) + 0.42 * roll(Math.floor(i / 4) + side * 7 + k * 61 + 0.6)) continue;
          const t = (0.45 + (i + 0.5) * ((length - 0.9) / seats) + 0.16 * (roll(n + 0.4) - 0.5)) / length;
          const back = k ? 0 : roll(n + 0.8) < 0.45 ? -0.06 : 0.5;
          const [x, z] = [0, 1].map((c) => p[c] + (q[c] - p[c]) * t - inward[c] * back);
          if (STATUES && taken(inward, k, Math.abs(t - 0.5) * length)) continue;
          if (Math.abs(x - MIDDLE) < 2.9 && z < MIDDLE && k <= SEAT + 2) continue; // her henger skjermen
          const y = HEIGHT + k * RISE + (k ? 0 : back > 0 ? 0 : 0.55);
          if (STATUES && held.some((b) => Math.hypot(b[0] - x, b[1] - z) < 0.75)) continue; // her står en gruppe
          if (k > 2 && pocket(x, z) < 0.1 && roll(n + 0.77) < THIN) continue; // langt oppe i mørket er det færre
          const s = roll(n + 0.23);
          people.push({ place: [x, y, z, s], turn: Math.atan2(inward[0], inward[1]) + 0.5 * (roll(n + 0.5) - 0.5), stand: back > 0 ? 1 : 0, size: 1.12 + 0.24 * roll(n + 0.9), kind: kindOf(roll(n + 0.65)), fire: this.firelight(x, y + 0.8, z) });
        }
      }
    }
    this.people = new Crowd(set.crowd, [...people, ...guests, ...(STATUES ? folk : [])]);
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), look.sky({ ribs: !STATUES }));
    sky.frustumCulled = false;
    sky.renderOrder = 10;
    meshes.push(this.people.group, sky);
    const spot = new THREE.Vector3(MIDDLE, HEIGHT + SEAT * RISE, MIDDLE - FLAT - (SEAT + 0.5) * DEEP);
    this.illusion = new Illusion(spot, MIDDLE, along(0.3).map(({ x, z }) => [x, z]), sky, [this.people.group, ...meshes.filter((m) => m.geometry === cloths)]);
    const arcade = gallery(bays, set[stone].uniforms.uMap.value, this.illusion.uBreak);
    this.illusion.fallers.push(arcade);
    meshes.push(arcade);
    this.people.material.uniforms.uBreak = this.illusion.uBreak;
    const giants = STATUES && monuments(set.monuments, [...poles, ...plan({
      sides: SLANTS, top: TOP, wall: WALL, slant: SLANT, back: BACK,
      corners: ring(BACK + 0.45).map(([x, z]) => { const far = Math.hypot(MIDDLE - x, MIDDLE - z); return { x, z, inward: [(MIDDLE - x) / far, (MIDDLE - z) / far] }; }),
    })], {
      pans: PANS.map((b) => ({ ...b, y: b.y + 1.1, power: 26, reach: 17 })), bowls: this.bowls.map((b) => ({ ...b, y: b.y + 0.6, power: 12, reach: 14 })),
      lamps: this.spotlights.lamps, stone: set[stone].uniforms.uMap.value, uBreak: this.illusion.uBreak, light: this.light, middle: MIDDLE,
    });
    if (giants) { this.illusion.fallers.push(giants); meshes.push(giants); }
    meshes.push(this.illusion.group, this.spotlights.group, ...(this.doors ? [...this.doors.meshes, this.doors.filled] : []));
    return meshes;
  }

  // walls er flatene av stein. De byttes med noen som kan løse seg opp.
  // floors er sanden, og tiles er bildet av gulvet som egentlig er der.
  prepare(walls, material, floors, sand, tiles) {
    const falling = crumbling(material, this.illusion.uBreak);
    if (this.doors) this.doors.filled.material = falling; // muren i døråpningene synes først når den ryker
    const clean = clearing(sand, tiles, this.illusion.uSand, this.illusion.spot);
    this.illusion.swap = (torn, bare) => {
      for (const m of walls) m.material = torn ? falling : material;
      for (const m of floors) m.material = bare ? clean : sand;
    };
    // Den må være klar i skjermkortet før den trengs, så det ikke hakker akkurat da.
    const ready = new THREE.Mesh(walls[0].geometry, falling);
    const floor = new THREE.Mesh(floors[0].geometry, clean);
    ready.visible = floor.visible = false;
    this.illusion.group.add(ready, floor);
  }

  // All ilden i ett kall. Faklene ligger sist, så de kan slukkes for seg selv.
  kindle(flames, material) {
    this.all = flames.length + this.fires.length;
    return this.flames = look.billboards([...flames, ...this.fires], material);
  }

  // Tilskuerne reiser seg og jubler en stund.
  cheer(seconds = 4) { this.loud = seconds; }

  // Målene lysbåndet trenger.
  get shape() { return { middle: MIDDLE, flat: FLAT, slant: SLANT }; }

  // De blir helt stille en stund, rett før noe kommer. fever er hvor mye de liker deg, fra 0 til 1, og da sitter de aldri helt i ro. Se gunst.js.
  hush(seconds) { this.still = seconds; this.loud = 0; }

  update(delta, eye) {
    if (this.wish) { this.reply(this.wish); this.wish = null; }
    this.illusion.update(delta);
    this.doors?.update(delta, this.illusion.uBreak.value === 0);
    const burns = this.illusion.uBreak.value < 0.12; // faklene slukner først, ilden i skålene brenner videre
    this.flames.geometry.instanceCount = burns ? this.all : this.all - this.fires.length;
    this.loud = Math.max(0, (this.loud ?? 0) - delta);
    this.rest = Math.max(0, (this.rest ?? 0) - delta);
    this.cross = Math.max(0, (this.cross ?? 0) - delta);
    // Gnistene over tønnene er for små til å se på avstand.
    if (this.sparks && eye) this.sparks.visible = this.barrels.some((b) => Math.hypot(b[0] - eye.x, b[1] - eye.z) < 7);
    if (this.coals && eye) this.coals.visible = this.barrels.some((b) => Math.hypot(b[0] - eye.x, b[1] - eye.z) < 3); // glørne ligger nede i tønna, så man må stå over dem
    this.still = Math.max(0, (this.still ?? 0) - delta);
    this.people.update(delta, this.loud > 0 ? 1 : this.still > 0 ? 0 : 0.55 * Math.max(0, (this.fever ?? 0) - 0.3), this.cross > 0, eye);
  }
}

// Røde faner med et øye på.
function banner() {
  return new THREE.ShaderMaterial({
    uniforms: look.shared, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld, vN;
      ${look.WIND}
      void main() {
        vUv = uv;
        // Faste folder øverst, og vind som løfter duken nederst. Den går aldri inn i veggen.
        vec3 blown = wind(position, 1.0 - uv.y);
        float fold = 0.02 * sin(uv.x * 19.0 + uv.y * 2.0);
        vec3 p = position + normal * (0.05 + fold + max(0.24 * blown.x, -0.02 - fold));
        vN = normalize(normal - vec3(normal.z, 0.0, -normal.x) * (0.24 * blown.y + 0.38 * cos(uv.x * 19.0 + uv.y * 2.0)) - vec3(0.0, 0.24 * blown.z, 0.0));
        vWorld = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying vec2 vUv; varying vec3 vWorld, vN; uniform sampler2D uNoise; uniform vec4 uLevels;
      ${look.FINISH}
      void main() {
        vec2 p = vUv * 2.0 - 1.0;
        if (vUv.y < 0.14 * abs(p.x) + 0.05 * texture2D(uNoise, vUv * vec2(2.0, 0.1)).r) discard;
        vec2 e = vec2(p.x, (vUv.y - 0.62) * 4.6);
        float shape = abs(e.y) - 0.42 * (1.0 - e.x * e.x * 1.7);
        float eye = smoothstep(0.05, 0.0, abs(shape)) + smoothstep(0.2, 0.15, abs(length(e) - 0.1)) * step(shape, 0.0);
        float edge = smoothstep(0.86, 0.9, abs(p.x)) * smoothstep(0.98, 0.94, abs(p.x));
        // Ildfatene lyser ovenfra og fra siden, og silken har en glans som vandrer når den beveger seg.
        vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld), fire = normalize(vec3(view.x, 1.1, view.z));
        float fold = 0.3 + 0.85 * max(dot(n, fire), 0.0);
        float silk = pow(max(dot(n, normalize(fire + view)), 0.0), 14.0);
        float weave = 0.85 + 0.3 * texture2D(uNoise, vUv * vec2(6.0, 14.0)).g;
        vec3 c = mix(vec3(0.2, 0.014, 0.01), vec3(0.5, 0.33, 0.09), min(1.0, eye + edge)) * fold * weave * (0.35 + 0.75 * vUv.y);
        c += vec3(0.5, 0.2, 0.08) * silk * 0.22 * uLevels.w * (1.0 + 2.0 * min(1.0, eye + edge));
        gl_FragColor = vec4(finish(mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)))), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
