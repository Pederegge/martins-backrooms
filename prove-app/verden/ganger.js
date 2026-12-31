// Lager ganger og rom som er nye hver gang: et stort gulv som deles opp av vegger med åpninger i.
// Nederst ligger et lite startrom med portalen hjem. Bak noen av forhengene er det plass til å gjemme seg.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { Bane, CELL, HEIGHT, SIZE, cellIndex, edgeIndex } from './bane.js';
import { stepsFrom } from './steder.js';

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // nord, øst, sør og vest
const SMALL = 3;      // rom som er mindre enn dette, deles ikke

const roll = (n) => Math.floor(Math.random() * n);
export const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

// Streken på den siden av ruta, som [liste, plass].
const line = (bane, x, y, side) => (side % 2 ? [bane.wallV, edgeIndex(x + (side === 1), y)] : [bane.wallH, edgeIndex(x, y + (side === 2))]);
const wall = (bane, x, y, side) => { const [list, i] = line(bane, x, y, side); return list[i]; };
const setWall = (bane, x, y, side, on) => { const [list, i] = line(bane, x, y, side); list[i] = on; };

// Kan man gå til alle rutene?
function whole(bane, start) {
  const steps = stepsFrom(bane, start);
  return bane.floor.every((f, i) => !f || steps[i] >= 0);
}

// Er noen ruter stengt inne, åpnes en vegg inn til dem, eller det graves en gang dit.
function mend(bane, start) {
  for (let steps = stepsFrom(bane, start); ; steps = stepsFrom(bane, start)) {
    const lost = [...bane.floor.keys()].filter((i) => bane.floor[i] && steps[i] < 0);
    if (!lost.length) return;
    const doors = lost.flatMap((i) => { const [x, y] = [i % SIZE, Math.floor(i / SIZE)]; return [0, 1, 2, 3].filter((s) => { const [a, b] = [x + SIDES[s][0], y + SIDES[s][1]]; return bane.floorAt(a, b) && steps[cellIndex(a, b)] >= 0; }).map((s) => [x, y, s]); });
    if (doors.length) setWall(bane, ...doors[roll(doors.length)], 0);
    else {
      const cell = (i) => [i % SIZE, Math.floor(i / SIZE)];
      const reached = [...bane.floor.keys()].filter((i) => steps[i] >= 0);
      const near = (i) => { const [x, y] = cell(i); return reached.map((j) => { const [a, b] = cell(j); return [Math.abs(a - x) + Math.abs(b - y), i, j]; }).sort((a, b) => a[0] - b[0])[0]; };
      const [, i, j] = lost.map(near).sort((a, b) => a[0] - b[0])[0];
      const [[x, y], [a, b]] = [cell(i), cell(j)];
      for (let k = x; k !== a; k += Math.sign(a - x)) bane.floor[cellIndex(k, y)] ||= bane.floor[i];
      for (let k = y; k !== b; k += Math.sign(b - y)) bane.floor[cellIndex(a, k)] ||= bane.floor[i];
    }
  }
}

// Formene gulvet kan ha. Hver av dem får { x0, y0, wide, high, middle, put, gone, divide }: put setter en vegg, gone tar bort gulvet, og divide deler opp et rom.
// Rutene rett foran startrommet er alltid der, se gone.
const SHAPES = {
  maze({ x0, y0, wide, high, divide }) { divide(x0, y0, wide, high); },

  // En stor hall med søyler, og noen vegger mellom dem.
  pillars({ x0, y0, wide, high, put, gone }) {
    const [sx, sy] = [roll(2), roll(2)];
    for (let y = y0 + 1 + sy; y < y0 + high - 1; y += 3) for (let x = x0 + 1 + sx; x < x0 + wide - 1; x += 3) {
      if (Math.random() < 0.85) gone(x, y);
      if (Math.random() < 0.4) for (const k of [1, 2]) put(x + k, y, 0);
      if (Math.random() < 0.4) for (const k of [1, 2]) put(x, y + k, 3);
    }
  },

  // Ganger i ring utenpå hverandre, med noe midt inne.
  rings({ x0, y0, wide, high, put, gone }) {
    for (let k = 2; Math.min(wide, high) - 2 * k > 2; k += 2 + roll(2)) {
      const [x, y, w, h] = [x0 + k, y0 + k, wide - 2 * k, high - 2 * k];
      const round = [...Array.from({ length: w }, (_, i) => [[x + i, y, 0], [x + i, y + h - 1, 2]]).flat(), ...Array.from({ length: h }, (_, i) => [[x, y + i, 3], [x + w - 1, y + i, 1]]).flat()];
      const doors = new Set(shuffled(round).slice(0, 4 + roll(3)));
      for (const c of round) if (!doors.has(c)) put(...c);
      // Her og der er ringen stengt, så du må innover eller utover.
      for (let n = roll(3); n > 0; n--) { const [i, side] = [x + 1 + roll(w - 2), roll(2)]; for (const j of [1, 2]) put(i, side ? y - j : y + h - 1 + j, 3); }
    }
    const [mx, my] = [x0 + Math.floor(wide / 2), y0 + Math.floor(high / 2)];
    if (Math.random() < 0.6) for (const [a, b] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) gone(mx + a, my + b);
  },

  // En bred hovedgang rett fram, én på tvers, og rom på begge sider.
  rooms({ x0, y0, wide, high, middle, put, divide }) {
    const [left, right, cross] = [middle - 1, middle + 1, y0 + 3 + roll(high - 7)]; // gangen er rutene fra og med left til right
    for (const [x, w, side] of [[x0, left - x0, 1], [right + 1, x0 + wide - right - 1, 3]]) for (const [from, to] of [[y0, cross], [cross + 2, y0 + high]]) {
      for (let y = from; y < to;) {
        const h = to - y < 5 ? to - y : 3 + roll(2);
        const door = y + roll(h);
        for (let j = y; j < y + h; j++) if (j !== door) put(side === 1 ? x + w - 1 : x, j, side);
        const through = Math.random() < 0.4 ? x + roll(w) : -1; // en dør rett til neste rom
        for (let i = x; i < x + w; i++) if (i !== through) { put(i, y, 0); if (y + h === to && to < y0 + high) put(i, y + h - 1, 2); }
        if (w > 5 && Math.random() < 0.75) divide(x, y, w, h);
        y += h;
      }
    }
  },

  // Hjørnene mangler, så gulvet blir et kryss, en L eller en T.
  cross({ x0, y0, wide, high, gone, divide }) {
    const missing = shuffled([[0, 0], [1, 0], [0, 1], [1, 1]]).slice(0, 2 + roll(3));
    divide(x0, y0, wide, high);
    for (const [right, down] of missing) {
      const [w, h] = [2 + roll(Math.floor(wide / 3)), 2 + roll(Math.floor(high / 3))];
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) gone(right ? x0 + wide - 1 - i : x0 + i, down ? y0 + high - 1 - j : y0 + j);
    }
  },

  // En åpen hall i midten med rett vei inn fra startrommet, og fire hjørner rundt den som henger sammen i ring. Hvert hjørne har to dører inn til hallen.
  // Hjørnene står i bane.wings, så de kan få hver sin farge, se wings i halls().
  quarters({ x0, y0, wide, high, middle, put, divide, bane }) {
    const [left, right, top, bottom] = [middle - 2, middle + 2, y0 + 4, y0 + high - 5]; // hallen er rutene fra og med left til right, og veien inn til den er tre ruter bred
    const [end, floor] = [x0 + wide, y0 + high];
    const hall = (x, y) => x >= left && x <= right && y >= top && y <= bottom;
    const lane = (x, y) => Math.abs(x - middle) < 2 && y > bottom;
    const wing = (x, y) => (hall(x, y) || lane(x, y) ? -1 : (y > top + 1 ? 2 : 0) + (x >= middle ? 1 : 0));
    // Veggene mellom hallen, hjørnene og hverandre, samlet etter hvem de skiller.
    const between = new Map();
    for (let y = y0; y < floor; y++) for (let x = x0; x < end; x++) for (const [side, a, b] of [[0, x, y - 1], [3, x - 1, y]]) {
      if (a < x0 || b < y0) continue;
      const pair = [wing(x, y), wing(a, b)].sort((m, n) => m - n);
      if (pair[0] === pair[1]) continue;
      const key = `${pair} ${lane(x, y) || lane(a, b) ? 'inn' : ''}`;
      between.set(key, [...(between.get(key) ?? []), [x, y, side]]);
    }
    for (const [key, list] of between) {
      // To dører langt fra hverandre, og veien inn fra start har én til hver side.
      const doors = new Set(); const first = roll(Math.max(1, Math.floor(list.length / 3)));
      doors.add(first); if (!key.endsWith('inn')) for (const i of [first + 1, list.length - 1 - roll(2)]) doors.add(i);
      list.forEach((c, i) => { if (!doors.has(i)) put(...c, true); });
    }
    divide(x0, y0, left - x0, top + 2 - y0); divide(right + 1, y0, end - right - 1, top + 2 - y0);
    divide(x0, top + 2, left - x0, floor - top - 2); divide(right + 1, top + 2, end - right - 1, floor - top - 2);
    bane.hall = { x: middle, y: Math.round((top + bottom) / 2), left, right, top, bottom };
    bane.wingAt = wing;
  },

  // Krokete rom uten rette linjer. Hjørnene er skrå.
  caves({ x0, y0, wide, high, gone, bane }) {
    let solid = new Set();
    const at = (x, y) => x < x0 || y < y0 || x >= x0 + wide || y >= y0 + high || solid.has(cellIndex(x, y));
    const cells = Array.from({ length: wide * high }, (_, i) => [x0 + i % wide, y0 + Math.floor(i / wide)]);
    for (const [x, y] of cells) if (Math.random() < 0.4) solid.add(cellIndex(x, y));
    for (let n = 0; n < 2; n++) solid = new Set(cells.filter(([x, y]) => { let near = 0; for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) if (at(x + a, y + b)) near++; return near >= 5; }).map(([x, y]) => cellIndex(x, y)));
    for (const [x, y] of cells) if (solid.has(cellIndex(x, y))) gone(x, y);
    bane.slanted = 0.85;
  },
};
export const shapes = Object.keys(SHAPES).filter((s) => s !== 'quarters'); // de som trekkes i Endless halls

// Der to sider på rad er utenfor gulvet, kan hjørnet skjæres av. share er hvor ofte.
const CUTS = [[3, 0], [0, 1], [1, 2], [2, 3]];
function slant(bane, share, keep) {
  for (let i = 0; i < bane.floor.length; i++) {
    const [x, y] = [i % SIZE, Math.floor(i / SIZE)];
    if (!bane.floor[i] || keep(x, y)) continue;
    const out = (s) => !bane.floorAt(x + SIDES[s][0], y + SIDES[s][1]);
    const fits = CUTS.findIndex(([a, b]) => out(a) && out(b) && [0, 1, 2, 3].every((s) => s === a || s === b || (!out(s) && !wall(bane, x, y, s))));
    if (fits >= 0 && Math.random() < share) bane.corner[i] = fits + 1;
  }
}

// wide og high er størrelsen på gulvet i ruter. nooks er antall gjemmesteder, solid hvor mange steder gulvet er borte,
// open hvor stor del av veggene som tas bort igjen, lamps hvor stor del av lampene som virker,
// apart hvor mange ruter det er mellom dem, og pools hvor mange dammer det er på gulvet.
// shape er en av SHAPES, og slanted hvor mange av hjørnene som er skrå. other er { style, colour } i den ene delen av gulvet, og wings { style, colour, lamps, flicker } for hvert av de fire hjørnene i quarters.
// flood setter en del av gulvet under vann, og secrets er hvor mange lukkede rom det er bak en falsk vegg. De står i bane.secrets, og bare du kan gå inn.
export function halls({ wide = 14, high = 14, style = 1, nooks = 6, solid = 3, open = 0.12, lamps = 0.75, flicker = 0.18, apart = 3, pools = 0, colour = 'varm', to = 'martins-kart', shape = 'maze', slanted = 0, other = null, wings = null, flood = false, secrets = 0 } = {}) {
  const bane = new Bane();
  const [x0, y0] = [Math.floor((SIZE - wide) / 2), Math.floor((SIZE - high - 3) / 2)];
  const middle = x0 + Math.floor(wide / 2);
  const low = y0 + high; // den første raden i startrommet
  const start = { x: middle, y: low + 1, turn: 0 };
  const room = (x, y, w, h) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) bane.floor[cellIndex(i, j)] = style; };
  room(x0, y0, wide, high);
  room(middle - 1, low, 3, 2);
  for (const x of [middle - 1, middle + 1]) bane.wallH[edgeIndex(x, low)] = 1;

  const walls = [];
  const divide = (x, y, w, h) => {
    if (Math.max(w, h) <= SMALL || (w * h < 14 && Math.random() < 0.6)) return;
    const across = w === h ? Math.random() < 0.5 : h > w; // veggen går vannrett når rommet er høyest
    const [long, deep] = across ? [w, h] : [h, w];
    if (deep < 2) return;
    const at = 1 + roll(deep - 1);
    const gaps = new Set();
    for (let n = 0; n <= Math.floor(long / 5); n++) { const g = roll(long); gaps.add(g); if (Math.random() < 0.35) gaps.add(g + 1); }
    for (let i = 0; i < long; i++) if (!gaps.has(i)) {
      const cell = across ? [x + i, y + at, 0] : [x + at, y + i, 3];
      setWall(bane, ...cell, 1);
      walls.push(cell);
    }
    if (across) { divide(x, y, w, at); divide(x, y + at, w, h - at); } else { divide(x, y, at, h); divide(x + at, y, w - at, h); }
  };
  const plan = { bane, x0, y0, wide, high, middle, divide };
  plan.put = (x, y, side, stays) => { if (bane.floorAt(x, y) && y < low && bane.floorAt(x + SIDES[side][0], y + SIDES[side][1])) { setWall(bane, x, y, side, 1); if (!stays) walls.push([x, y, side]); } };
  plan.gone = (x, y) => { if (Math.abs(x - middle) > 1 || y < low - 2) bane.floor[cellIndex(x, y)] = 0; };
  SHAPES[shape](plan);
  for (const w of shuffled(walls).slice(0, Math.floor(walls.length * open))) setWall(bane, ...w, 0);
  mend(bane, start);

  // Noen steder er det bare en tykk søyle i stedet for gulv.
  for (let n = 0, tries = 0; n < solid && tries < 40; tries++) {
    const [x, y] = [x0 + 1 + roll(wide - 2), y0 + 1 + roll(high - 3)];
    const i = cellIndex(x, y);
    if (!bane.floor[i] || bane.wingAt?.(x, y) === -1) continue; // hallen er åpen
    bane.floor[i] = 0;
    if (whole(bane, start)) n++;
    else bane.floor[i] = style;
  }

  if (other) {
    const [across, first] = [Math.random() < 0.5, Math.random() < 0.5];
    const line = across ? y0 + Math.floor(high * (0.35 + 0.3 * Math.random())) : x0 + Math.floor(wide * (0.35 + 0.3 * Math.random()));
    for (let y = y0; y < low; y++) for (let x = x0; x < x0 + wide; x++) if (bane.floorAt(x, y) && ((across ? y : x) < line) === (across || first)) bane.floor[cellIndex(x, y)] = other.style;
  }
  if (wings) for (let y = y0; y < low; y++) for (let x = x0; x < x0 + wide; x++) { const i = bane.wingAt(x, y); if (i >= 0 && bane.floorAt(x, y)) bane.floor[cellIndex(x, y)] = wings[i].style; }
  slant(bane, bane.slanted ?? slanted, (x, y) => y >= low || (Math.abs(x - middle) < 2 && y > low - 3));

  if (flood) {
    const [right, w, h] = [Math.random() < 0.5, Math.floor(wide * 0.6), Math.floor(high * 0.5)];
    for (let y = y0; y < y0 + h; y++) for (let x = 0; x < w; x++) { const i = cellIndex(right ? x0 + wide - 1 - x : x0 + x, y); if (bane.floor[i]) bane.water[i] = 1; }
  }
  for (let n = 0; n < pools; n++) {
    const [x, y, w, h] = [x0 + roll(wide - 3), y0 + roll(high - 5), 2 + roll(3), 2 + roll(2)];
    for (let j = y; j < Math.min(y + h, low - 2); j++) for (let i = x; i < Math.min(x + w, x0 + wide); i++) if (bane.floorAt(i, j)) bane.water[cellIndex(i, j)] = 1;
  }

  // Et gjemmested er en rute med vegg på tre sider og et forheng på den fjerde.
  const spots = [];
  const inside = [];
  for (let y = y0; y < y0 + high; y++) for (let x = x0; x < x0 + wide; x++) if (bane.floorAt(x, y)) inside.push([x, y]);

  // De lukkede rommene ligger utenfor gulvet, eller er blindveier som mures igjen med feil slags vegg.
  bane.secrets = [];
  for (const [x, y] of secrets ? shuffled(inside) : []) {
    if (bane.secrets.length >= secrets) break;
    if (bane.cornerAt(x, y) || Math.hypot(x - middle, y - low) < 5) continue;
    const side = shuffled([0, 1, 2, 3]).find((s) => {
      const [dx, dy] = SIDES[s];
      return [1, 2].every((k) => { const [a, b] = [x + dx * k, y + dy * k]; return a > 0 && b > 0 && a < SIZE - 1 && b < y0 + high && !bane.floorAt(a, b) && [[dy, dx], [-dy, -dx]].every(([c, d]) => !bane.floorAt(a + c, b + d)); }) && !bane.floorAt(x + dx * 3, y + dy * 3);
    });
    if (side === undefined) continue;
    const [dx, dy] = SIDES[side];
    const cells = [1, 2].map((k) => ({ x: x + dx * k, y: y + dy * k }));
    for (const c of cells) bane.floor[cellIndex(c.x, c.y)] = bane.floorAt(x, y);
    setWall(bane, x, y, side, 2);
    bane.secrets.push({ x, y, side, cells });
  }

  const cut = inside.filter(([x, y]) => bane.cornerAt(x, y)).map(([x, y]) => ({ x, y }));
  const flat = inside.filter(([x, y]) => !bane.cornerAt(x, y));
  inside.splice(0, inside.length, ...flat); // midt i en skrå rute står du inne i veggen
  const hid = new Set(bane.secrets.flatMap((s) => s.cells).map((c) => cellIndex(c.x, c.y)));
  // Rommene bak de falske veggene regnes ikke med her. Dit skal bare du.
  const joined = () => { const steps = stepsFrom(bane, start); return bane.floor.every((f, i) => !f || steps[i] >= 0 || hid.has(i)); };
  for (const [x, y] of shuffled(inside)) {
    if (spots.length >= nooks) break;
    if (Math.hypot(x - middle, y - low) < 4 || bane.wingAt?.(x, y) === -1 || spots.some((s) => Math.hypot(s.x - x, s.y - y) < 3)) continue;
    const ways = [0, 1, 2, 3].filter((side) => bane.floorAt(x + SIDES[side][0], y + SIDES[side][1]) && !wall(bane, x, y, side));
    if (!ways.length) continue;
    const side = ways[roll(ways.length)];
    const shut = ways.filter((s) => s !== side);
    if ([0, 1, 2, 3].some((s) => wall(bane, x, y, s) === 2)) continue;
    for (const s of shut) setWall(bane, x, y, s, 1);
    if (joined()) spots.push({ x, y, side });
    else for (const s of shut) setWall(bane, x, y, s, 0);
  }

  const taken = (x, y) => spots.some((s) => s.x === x && s.y === y);
  for (const [x, y] of inside) {
    if ((x - x0) % apart !== 1 || (y - y0) % apart !== 1 || taken(x, y)) continue;
    const wing = wings?.[bane.wingAt(x, y)];
    const works = Math.random() < (wing?.lamps ?? lamps);
    bane.things.push({ type: 'lampe', x, y, colour: wing?.colour ?? (other && bane.floorAt(x, y) === other.style ? other.colour : colour), mode: !works ? 'odelagt' : Math.random() < (wing?.flicker ?? flicker) ? 'flimrer' : 'lyser' });
  }
  bane.things.push({ type: 'lampe', x: middle, y: low, colour, mode: 'lyser' }, { type: 'start', ...start }, { type: 'portal', x: middle + 1, y: low + 1, colour: 'bla', turn: 3, to });
  const steps = stepsFrom(bane, start);
  // Hjørner og blindveier. Der sitter man også godt.
  const corners = inside.filter(([x, y]) => !taken(x, y) && [0, 1, 2, 3].filter((s) => bane.edge(s % 2 === 1, x + (s === 1), y + (s === 2))).length >= 2 && steps[cellIndex(x, y)] > 4).map(([x, y]) => ({ x, y }));
  Object.assign(bane, { spots, corners, cut, den: { x: middle, y: low }, inside: inside.filter(([x, y]) => !taken(x, y)).map(([x, y]) => ({ x, y, far: steps[cellIndex(x, y)] })) });
  return bane;
}

// Midten av ruta, i meter.
export const centre = ({ x, y }, up = 0) => new THREE.Vector3((x + 0.5) * CELL, up, (y + 0.5) * CELL);

// --- Forhengene ---

const FOLDS = 76;
const CLOTH = 2.25;  // så høyt er forhenget
let cloth = [];

// Halve forhenget, fra midten og ut til kanten. x går fra 0 til 1.
function drape(far = 0) {
  if (cloth[far]) return cloth[far];
  const g = new THREE.PlaneGeometry(1, CLOTH, far ? FOLDS / 2 : FOLDS, far ? 2 : 6).translate(0.5, CLOTH / 2 + 0.05, 0);
  const { position } = g.attributes;
  for (let i = 0; i < position.count; i++) {
    const [x, y] = [position.getX(i), position.getY(i) / CLOTH];
    position.setZ(i, (0.05 + 0.015 * y) * Math.sin(x * 26 + 0.7 * Math.sin(y * 3)) + 0.012 * Math.sin(x * 47 + 1.5 * Math.sin(y * 2.2)));
  }
  g.computeVertexNormals();
  cloth[far] = g;
  return g;
}

// Begge halvdelene ved siden av hverandre og trukket for, i ett. wide er bredden på hver av dem.
function closed(wide, far = 0) { // far er den med færre flater, for dem som henger langt unna
  const halves = [-1, 1].map((m) => {
    const g = drape(far).clone().applyMatrix4(new THREE.Matrix4().makeScale(-m * wide, 1, 1)).translate(m * (CELL / 2 - 0.02), 0, 0);
    // Flatene i flater.js regner normalen rett gjennom skalaen, så her må den også det. Ellers skifter stoffet lys idet noen går bort til det.
    const { normal } = drape(far).attributes;
    for (let i = 0; i < normal.count; i++) g.attributes.normal.setXYZ(i, -m * wide * normal.getX(i), normal.getY(i), normal.getZ(i));
    if (m > 0) for (let i = 0, { array } = g.index; i < array.length; i += 3) [array[i], array[i + 1]] = [array[i + 1], array[i]]; // speilvendt, så trekantene må snus
    return g;
  });
  return mergeGeometries(halves);
}

export class Curtains {
  constructor(bane, group, light = [0.34, 0.3, 0.22], slit = 0) { // slit er hvor stor sprekk det er mellom dem
    this.slit = slit;
    this.materials = ['#6d2a22', '#4b5038', '#5b4a2c'].map((c) => look.prop(c, { light, shine: 0.12, cloth: 0.06, side: THREE.DoubleSide }));
    const rod = look.prop('#6b6d6a', { light, shine: 1 });
    this.materials.push(rod);
    const [shut] = this.shut = [0, 1].map((far) => closed((CELL / 2 - 0.03) * (1 - slit), far));
    const bars = []; // stengene står stille, så alle tegnes i ett
    this.list = bane.spots.map((s, i) => {
      const holder = new THREE.Group();
      const [dx, dy] = SIDES[s.side];
      holder.position.copy(centre(s)).add(new THREE.Vector3(dx * (CELL / 2 - 0.02), 0, dy * (CELL / 2 - 0.02)));
      holder.rotation.y = s.side % 2 ? Math.PI / 2 : 0;
      const halves = [-1, 1].map((m) => {
        const mesh = new THREE.Mesh(drape(), this.materials[i % 3]);
        mesh.position.x = m * (CELL / 2 - 0.02);
        mesh.scale.x = -m * (CELL / 2 - 0.03) * (1 - slit);
        holder.add(mesh);
        return mesh;
      });
      // Henger det i ro, tegnes begge halvdelene i ett.
      const whole = new THREE.Mesh(shut, this.materials[i % 3]);
      whole.visible = false;
      holder.add(whole);
      holder.updateMatrix();
      bars.push(new THREE.CylinderGeometry(0.018, 0.018, CELL - 0.1, 8).rotateZ(Math.PI / 2).translate(0, Math.min(HEIGHT, CLOTH + 0.07), 0).applyMatrix4(holder.matrix));
      group.add(holder);
      return { ...s, holder, halves, whole, open: 0, middle: centre(s) };
    });
    if (!bars.length) return;
    this.bars = new THREE.Mesh(mergeGeometries(bars), rod);
    group.add(this.bars);
  }

  // Forhengene glir til side for den som går gjennom. who er steder i verden, som { x, z }, med deg først.
  update(delta, who, sound) {
    for (const c of this.list) {
      const { x, z } = c.holder.position;
      const away = Math.hypot(who[0].x - x, who[0].z - z);
      c.holder.visible = away < 24;
      c.whole.geometry = this.shut[away > 6 ? 1 : 0];
      // Den som er kommet innenfor, trenger ikke gå helt inn til veggen før forhenget faller for.
      const near = c.torn || who.some((w) => Math.hypot(w.x - x, w.z - z) < (this.at(w.x, w.z) === c ? 0.45 : 0.75));
      const before = c.open;
      c.open += ((near ? 1 : 0) - c.open) * Math.min(1, delta * (near ? 8 : 4));
      if (before < 0.1 && c.open >= 0.1) sound?.from('armslag', [x, 1.2, z], { level: 0.5, reach: 2 });
      const still = Math.abs(before - c.open) < 0.0005 && !c.shiver;
      c.whole.visible = still && 0.72 * c.open <= Math.max(this.slit, 0.002);
      for (const mesh of c.halves) mesh.visible = !c.whole.visible;
      if (still) continue;
      const wide = (CELL / 2 - 0.03) * (1 - Math.max(this.slit, 0.72 * c.open) - (c.shiver ?? 0));
      c.halves.forEach((mesh, i) => { mesh.scale.x = (i ? -1 : 1) * wide; });
    }
  }

  // Hvor mye lys det faller på dem, der 1 er vanlig.
  shade(much) {
    for (const m of this.materials) (m.userData.light ??= m.uniforms.uLight.value.clone(), m.uniforms.uLight.value.copy(m.userData.light).multiplyScalar(much));
  }

  // Forhenget rundt ruta dette stedet er i, eller ingenting.
  at(x, z) { return this.list.find((c) => c.x === Math.floor(x / CELL) && c.y === Math.floor(z / CELL)); }

  dispose() { for (const m of [...this.materials, ...this.shut ?? [], this.bars?.geometry]) m?.dispose(); }
}

// En flat rute av kraftfelt i åpningen til startrommet.
export class Gate {
  constructor(bane, group, colour = [1, 0.3, 0.16]) {
    this.bane = bane;
    this.material = look.field(colour, 0.4);
    const g = new THREE.PlaneGeometry(CELL, HEIGHT);
    const { uv } = g.attributes;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * CELL);
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.position.set((bane.den.x + 0.5) * CELL, HEIGHT / 2, bane.den.y * CELL);
    group.add(this.mesh);
    this.power = 0;
    this.mesh.visible = false;
  }

  set(shut) {
    this.shut = shut;
    const { bane } = this;
    bane.wallH[edgeIndex(bane.den.x, bane.den.y)] = shut ? 1 : 0;
    bane.freeze();
  }

  update(delta) {
    this.power += ((this.shut ? 1 : 0) - this.power) * Math.min(1, delta * 5);
    this.material.uniforms.uPower.value = this.power;
    this.mesh.visible = this.power > 0.02;
  }
}
