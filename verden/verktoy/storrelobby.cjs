// Gjør stua i lobbyen åtte meter lengre, uten å regne ut lyset i de gule gangene i Blender på nytt.
//     node verden/verktoy/storrelobby.cjs        (kjøres én gang, fra gulerom-2.glb til gulerom-3.glb)
//     node verden/verktoy/sikt.cjs --lyset-gjelder && node verden/verktoy/filer.cjs        (rett etterpå)
// Det lille gule rommet bak den falske veggen forsvinner. Minnekortet som lå der, ligger nå i kroken i de gule gangene rett utenfor.
// Lager du gangene på nytt med gulerom.py, trengs ikke denne.
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const [SIZE, EDGES, LOBBY] = [32, 33, '9'];
const NEW = { x: [11, 14], y: [4, 7] };                    // rutene som blir til stue
const GONE = { x: [21.9, 28.05], z: [7.9, 16.02] };        // og det i modellen som sto der, i meter
const FALSE = { x: [21.9, 24.1], z: [16.02, 16.2] };       // baksiden av den falske veggen. Den blir en vanlig vegg

const map = `${ROOT}/rom/martins-kart.json`;
const plan = JSON.parse(fs.readFileSync(map, 'utf8'));
const [floor, wallV, wallH] = ['floor', 'wallV', 'wallH'].map((k) => [...plan[k]]);
if (floor[NEW.y[0] * SIZE + NEW.x[1]] === LOBBY) throw new Error('Stua er alt utvidet');
for (let y = NEW.y[0]; y <= NEW.y[1]; y++) {
  for (let x = NEW.x[0]; x <= NEW.x[1]; x++) floor[y * SIZE + x] = LOBBY;
  wallV[y * EDGES + NEW.x[0]] = '0';
}
// Mot de gule gangene er det vegg. Mot hallen er det en åpning i den siste ruta.
for (let x = NEW.x[0]; x <= NEW.x[1]; x++) {
  wallH[(NEW.y[1] + 1) * EDGES + x] = '1';
  wallH[NEW.y[0] * EDGES + x] = x < NEW.x[1] ? '1' : '0';
}
// Lagrede turer husker tingene etter nummer, så ingen av dem tas bort.
const at = (type, x, y) => plan.things.find((t) => t.type === type && t.x === x && t.y === y);
Object.assign(at('evne', 13, 4), { x: 12, y: 8 });
Object.assign(at('lampe', 12, 4), { colour: 'varm', mode: 'lyser' });
Object.assign(at('oyne', 11, 5), { type: 'lampe', x: 11, y: 7, colour: 'hvit', mode: 'lyser' });
Object.assign(plan, { floor: floor.join(''), wallV: wallV.join(''), wallH: wallH.join('') });
fs.writeFileSync(map, JSON.stringify(plan));

const inside = ({ x, z }, a, b) => a > x[0] && a < x[1] && b > z[0] && b < z[1];
const list = `${ROOT}/rom/gulerom.json`;
const rooms = JSON.parse(fs.readFileSync(list, 'utf8'));
rooms.boxes = rooms.boxes.filter((b) => !inside(GONE, b.x, b.z));
fs.writeFileSync(list, JSON.stringify(rooms));

const file = fs.readFileSync(`${ROOT}/modeller/gulerom-2.glb`);
const long = file.readUInt32LE(12);
const json = JSON.parse(file.subarray(20, 20 + long));
let bin = Buffer.from(file.subarray(28 + long));
const PARTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const TYPES = { 5121: [1, 'UInt8'], 5123: [2, 'UInt16LE'], 5125: [4, 'UInt32LE'], 5126: [4, 'FloatLE'] };
function rows(i) {
  const a = json.accessors[i], v = json.bufferViews[a.bufferView], [size, kind] = TYPES[a.componentType], n = PARTS[a.type];
  const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
  return Array.from({ length: a.count }, (_, k) => Array.from({ length: n }, (__, c) => bin[`read${kind}`](from + k * (v.byteStride ?? n * size) + c * size)));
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
const middle = (spots, tri, c) => tri.reduce((sum, i) => sum + spots[i][c], 0) / 3;
let wall = null;
let extra = null;
for (const mesh of json.meshes) for (const part of mesh.primitives) {
  const name = json.materials[part.material].name;
  const spots = rows(part.attributes.POSITION);
  const index = rows(part.indices).flat();
  const kept = [];
  const moved = [];
  for (let i = 0; i < index.length; i += 3) {
    const tri = index.slice(i, i + 3);
    const [x, z] = [middle(spots, tri, 0), middle(spots, tri, 2)];
    if (name === 'feil' && inside(FALSE, x, z)) moved.push(tri);
    else if (!inside(GONE, x, z)) kept.push(tri);
  }
  if (name === 'vegg') wall = part;
  if (moved.length) extra = { moved, all: Object.fromEntries(Object.entries(part.attributes).map(([k, i]) => [k, rows(i)])) };
  const gone = index.length / 3 - kept.length;
  if (!gone) continue;
  replace(part.indices, kept.flat());
  console.log(mesh.name, name, 'tatt bort', gone, 'flyttet', moved.length);
}
if (extra) {
  const count = json.accessors[wall.attributes.POSITION].count;
  for (const [k, i] of Object.entries(wall.attributes)) replace(i, [...rows(i), ...extra.moved.flat().map((n) => extra.all[k][n])].flat());
  replace(wall.indices, [...rows(wall.indices).flat(), ...extra.moved.flat().map((_, n) => count + n)]);
}
json.buffers[0].byteLength = bin.length;
let head = Buffer.from(JSON.stringify(json));
head = Buffer.concat([head, Buffer.alloc((4 - (head.length % 4)) % 4, 32)]);
const start = Buffer.alloc(20);
start.write('glTF');
[2, 28 + head.length + bin.length, head.length].forEach((v, i) => start.writeUInt32LE(v, 4 + i * 4));
start.write('JSON', 16);
const next = Buffer.alloc(8);
next.writeUInt32LE(bin.length, 0);
next.write('BIN\0', 4);
fs.writeFileSync(`${ROOT}/modeller/gulerom-3.glb`, Buffer.concat([start, head, next, bin]));
