// Flytter døra mellom lobbyen og de gule gangene fra rute 5 til rute 7 på kartet, uten å regne ut lyset i Blender på nytt.
//     node verden/verktoy/flyttdor.cjs        (kjøres én gang, fra gulerom.glb til gulerom-2.glb)
// Veggen som sto i rute 7 flyttes til rute 5 med lyset sitt, og møblene som sto foran den blir med. Lager du gangene på nytt med gulerom.py, trengs ikke denne.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [CELL, EDGES, FROM, TO, ROW] = [2, 33, 5, 7, 8];
const WALL = [15.9, 16.2];                                 // veggen ligger her, i meter (z)
const [OLD, NEW] = [[11.9, 13.94], [15.98, 22.1]];          // det som står igjen av de lange listene, på hver side av den nye døra
// Møblene: [midten nå, halve størrelsen], og hvor langt de flyttes.
const MOVES = [
  { at: [14.3, 16.42], half: [0.69, 0.29], by: [-3.35, 0] },
  { at: [15.3, 16.45], half: [0.4, 0.45], by: [-4.75, 0.95] },
  { at: [15.576, 17.114], half: [0.45, 0.5], by: [-4.05, 0.2] },
  { at: [13.15, 16.438], half: [0.2, 0.26], by: [0, 0] },
  { at: [12.95, 17.05], half: [0.25, 0.25], by: [0, 0] },
];

const map = `${ROOT}/rom/martins-kart.json`;
const plan = JSON.parse(fs.readFileSync(map, 'utf8'));
const walls = [...plan.wallH];
if (walls[ROW * EDGES + FROM] !== '0' || walls[ROW * EDGES + TO] !== '1') throw new Error('Døra er alt flyttet');
walls[ROW * EDGES + FROM] = '1';
walls[ROW * EDGES + TO] = '0';
fs.writeFileSync(map, fs.readFileSync(map, 'utf8').replace(plan.wallH, walls.join('')));

const list = `${ROOT}/rom/gulerom.json`;
const rooms = JSON.parse(fs.readFileSync(list, 'utf8'));
for (const m of MOVES) for (const b of rooms.boxes) if (b.x === m.at[0] && b.z === m.at[1]) { b.x = +(b.x + m.by[0]).toFixed(3); b.z = +(b.z + m.by[1]).toFixed(3); }
fs.writeFileSync(list, JSON.stringify(rooms));

const file = fs.readFileSync(`${ROOT}/modeller/gulerom.glb`);
const long = file.readUInt32LE(12);
const json = JSON.parse(file.subarray(20, 20 + long));
let bin = Buffer.from(file.subarray(28 + long));
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { 5123: [2, 'UInt16LE'], 5125: [4, 'UInt32LE'], 5126: [4, 'FloatLE'] };
function reach(i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], [size, kind] = TYPES[a.componentType], n = PARTS[a.type];
  const at = (k, c) => (v.byteOffset ?? 0) + (a.byteOffset ?? 0) + k * (v.byteStride ?? n * size) + c * size;
  return { a, n, get: (k, c = 0) => bin[`read${kind}`](at(k, c)), set: (k, c, value) => bin[`write${kind}`](value, at(k, c)) };
}
// Legger nye tall bakerst i fila, og lar formen bruke dem i stedet.
function replace(i, values) {
  const a = json.accessors[i], [size, kind] = TYPES[a.componentType];
  const out = Buffer.alloc(Math.ceil((values.length * size) / 4) * 4);
  values.forEach((v, k) => out[`write${kind}`](v, k * size));
  json.bufferViews.push({ buffer: 0, byteOffset: bin.length, byteLength: values.length * size });
  bin = Buffer.concat([bin, out]);
  delete a.byteOffset;
  Object.assign(a, { bufferView: json.bufferViews.length - 1, count: values.length / PARTS[a.type] });
}

for (const mesh of json.meshes) for (const part of mesh.primitives) {
  const name = json.materials[part.material].name;
  const place = reach(part.attributes.POSITION);
  if (name === 'vegg' || name === 'list') {
    const index = reach(part.indices);
    const keys = Object.values(part.attributes);
    const all = keys.map((k) => { const r = reach(k); return Array.from({ length: r.a.count }, (_, i) => Array.from({ length: r.n }, (__, c) => r.get(i, c))); });
    const [spots] = [all[keys.indexOf(part.attributes.POSITION)]];
    const tris = Array.from({ length: index.a.count / 3 }, (_, t) => [0, 1, 2].map((k) => index.get(t * 3 + k)));
    const kept = [];
    const moved = new Set();
    let [walked, cut] = [0, 0];
    for (const tri of tris) {
      const q = tri.map((i) => spots[i]);
      const xs = q.map((p) => p[0]);
      const here = q.every((p) => p[2] > WALL[0] && p[2] < WALL[1]);
      if (here && Math.min(...xs) > 13.9 && Math.max(...xs) < 16) { tri.forEach((i) => moved.add(i)); walked++; }
      if (!here || Math.min(...xs) !== Math.min(...xs.filter((x) => x < 12)) || Math.max(...xs) < 20) { kept.push(tri); continue; }
      // En lang list går tvers over den nye døra. Den deles i to.
      cut++;
      for (const ends of [OLD, NEW]) kept.push(tri.map((i) => {
        const x = spots[i][0] < 17 ? ends[0] : ends[1];
        const lows = tri.filter((k) => spots[k][0] < 17), highs = tri.filter((k) => spots[k][0] >= 17);
        const other = (spots[i][0] < 17 ? highs : lows).sort((a, b) => Math.hypot(spots[a][1] - spots[i][1], spots[a][2] - spots[i][2]) - Math.hypot(spots[b][1] - spots[i][1], spots[b][2] - spots[i][2]))[0];
        const t = (x - spots[i][0]) / (spots[other][0] - spots[i][0]);
        all.forEach((values, a) => values.push(values[i].map((v, c) => (keys[a] === part.attributes.POSITION ? (c ? v : x) : v + (values[other][c] - v) * t))));
        return spots.length - 1;
      }));
    }
    for (const i of moved) spots[i][0] -= (TO - FROM) * CELL;
    keys.forEach((k, a) => replace(k, all[a].flat()));
    replace(part.indices, kept.flat());
    console.log(name, 'flyttet', walked, 'delt', cut);
  } else if (name.startsWith('m')) {
    // Hver løse del hører til møbelet den er nærmest.
    const n = place.a.count;
    const root = [...Array(n).keys()];
    const find = (i) => { while (root[i] !== i) i = root[i] = root[root[i]]; return i; };
    const same = new Map();
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => place.get(i, c).toFixed(3)).join(); if (same.has(k)) root[find(i)] = find(same.get(k)); else same.set(k, i); }
    const index = reach(part.indices);
    for (let t = 0; t < index.a.count; t += 3) for (const k of [1, 2]) root[find(index.get(t + k))] = find(index.get(t));
    const loose = new Map();
    for (let i = 0; i < n; i++) { const r = find(i); if (!loose.has(r)) loose.set(r, []); loose.get(r).push(i); }
    const count = MOVES.map(() => 0);
    for (const points of loose.values()) {
      const [x, z] = [0, 2].map((c) => { const v = points.map((i) => place.get(i, c)); return (Math.min(...v) + Math.max(...v)) / 2; });
      const far = MOVES.map((m) => Math.max(Math.abs(x - m.at[0]) / m.half[0], Math.abs(z - m.at[1]) / m.half[1]));
      const best = far.indexOf(Math.min(...far));
      if (far[best] > 1.15 || points.some((i) => place.get(i, 1) < -1)) continue;
      count[best] += points.length;
      for (const i of points) { place.set(i, 0, place.get(i, 0) + MOVES[best].by[0]); place.set(i, 2, place.get(i, 2) + MOVES[best].by[1]); }
    }
    if (count.some(Boolean)) console.log(mesh.name, count.join(' '));
  } else continue;
  const now = reach(part.attributes.POSITION);
  for (const [side, pick] of [['min', Math.min], ['max', Math.max]]) now.a[side] = [0, 1, 2].map((c) => { let v = now.get(0, c); for (let i = 1; i < now.a.count; i++) v = pick(v, now.get(i, c)); return v; });
}
json.buffers[0].byteLength = bin.length;
let head = Buffer.from(JSON.stringify(json));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const start = Buffer.alloc(20);
start.write('glTF');
[2, 28 + head.length + bin.length, head.length].forEach((v, i) => start.writeUInt32LE(v, 4 + i * 4));
start.write('JSON', 16);
const middle = Buffer.alloc(8);
middle.writeUInt32LE(bin.length, 0);
middle.write('BIN\0', 4);
fs.writeFileSync(`${ROOT}/modeller/gulerom-2.glb`, Buffer.concat([start, head, middle, bin]));
