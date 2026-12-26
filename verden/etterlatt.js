// Det vennene mistet da de ble tatt. I gangene ligger tingene i rekkefølge mot porten, så du vet at du er på rett vei. Noen av dem har et minne i seg.
// Tingene er de samme som vennene har på seg når du finner dem igjen, se pynt.js og FRIENDS i apeliv.js.
import * as THREE from 'three';
import { CELL, SEA, cellIndex } from './bane.js';
import * as look from './flater.js';
import { STEADY } from './lys.js';
import { keepsake } from './pynt.js';
import { stepsFrom } from './steder.js';
import { Recall } from './minne.js';

// Hvor langt på veien fra lobbyen til porten de ligger, fra 0 til 1.
const LEFT = {
  'martins-kart': [
    { kind: 'scarf', at: 0.1, text: "Bo's scarf!", memory: true },
    { kind: 'acorn', at: 0.48, text: "Pip's little hat.\nI'm coming!" },
    { kind: 'beads', at: 0.92, text: "Momo's beads.\nThe gate is close." },
  ],
  // Blomsten ligger på havbunnen på vei mot porten, med et skjær du ser langt unna.
  havet: [{ kind: 'flower', at: 0.3, text: "Kiki's flower!", memory: true, big: 2.2, near: 3.2, touch: 0.75, glow: 4.5 }],
  // Brillene ligger på gulvet i et av husene. Etterpå lurer Mango på hvem du snakker med.
  bum: [{ kind: 'glasses', house: true, text: "Pip's glasses!", memory: true, after: 'Who are you talking to?' }],
};
const BIG = 1.35;   // litt større enn i virkeligheten, så de synes i mørket
const FOUND = 1.7;  // så nær må du være, i meter
const TOUCH = 0.42;  // og så nær må hånda være for at du tar den opp
const BESIDE = 0.95; // på skjermen holder det å stå ved den så lenge, i meter og sekunder
const UP = 3.4;     // og så langt over den. I havet svømmer du ofte høyt over bunnen
const PAUSE = 0.6;
const ECHO = [1.6, 11]; // etter minnet: sekunder før noen klapper, og hvor langt borte
const LAMP = 0.38;  // og bare så vidt lyst opp
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Skjerfet ligger ikke knyttet, men slengt utover gulvet i en bue, med striper og frynser i endene.
function looseScarf() {
  const [long, wide, rows, columns] = [0.62, 0.075, 34, 5];
  const position = [];
  const colour = [];
  const index = [];
  const tones = ['#9c3b28', '#c9a878', '#7d2c1f'].map((c) => new THREE.Color(c));
  for (let j = 0; j <= rows; j++) {
    const t = j / rows;
    const s = (t - 0.5) * long * 1.7;
    const [cx, cz, turn] = [s * 0.8, 0.13 * Math.sin(t * 5.2), Math.atan2(0.13 * 5.2 * Math.cos(t * 5.2), long * 1.36)];
    const end = t < 0.06 || t > 0.94;
    for (let i = 0; i <= columns; i++) {
      const u = i / columns - 0.5;
      const w = wide * (0.8 + 0.25 * Math.sin(t * 11)) * 2;
      const y = 0.012 + 0.028 * Math.abs(Math.sin(t * 9 + u * 5)) + (end ? -0.008 : 0.012 * Math.cos(u * 9 + t * 4));
      position.push(cx - Math.sin(turn) * u * w, Math.max(0.006, y), cz + Math.cos(turn) * u * w);
      const tone = end ? tones[i % 2 ? 1 : 0] : tones[Math.floor(t * 17) % 5 === 2 ? 1 : i === 0 || i === columns ? 2 : 0];
      colour.push(tone.r, tone.g, tone.b);
      if (i < columns && j < rows && !(end && i % 2)) {
        const k = j * (columns + 1) + i;
        index.push(k, k + 1, k + columns + 1, k + 1, k + columns + 2, k + columns + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function lying(kind, big = BIG) {
  const root = keepsake(kind, LAMP);
  const [mesh] = root.children;
  if (kind === 'scarf') { mesh.geometry = looseScarf(); mesh.position.y = 0; mesh.rotation.set(0, 0, 0); }
  if (kind === 'beads') { mesh.position.y = 0.075; mesh.rotation.x = -0.25; } // de henger lavere foran, og skal ikke ned i gulvet
  root.scale.setScalar(big);
  return root;
}

// Rutene fra start til goal, den korteste veien.
function route(bane, start, goal) {
  const steps = stepsFrom(bane, goal);
  const way = [];
  let [x, y] = [start.x, start.y];
  while (steps[cellIndex(x, y)] > 0) {
    way.push([x, y]);
    const next = SIDES.map(([dx, dy]) => [x + dx, y + dy, dx]).find(([a, b, dx]) => bane.floorAt(a, b) && steps[cellIndex(a, b)] === steps[cellIndex(x, y)] - 1 && !bane.edge(dx !== 0, Math.max(a, x), Math.max(b, y)));
    if (!next) break;
    [x, y] = next;
  }
  return way;
}

export class LeftBehind {
  constructor(quest, bane) {
    this.quest = quest;
    this.traces = [];
    const goal = bane.things.find((t) => t.type === 'portal' && t.locked);
    const base = bane.things.find((t) => t.type === (bane.key === 'martins-kart' ? 'base' : 'start')) ?? bane.start();
    const list = LEFT[bane.key];
    if (!list || (!goal && !list[0].house)) return;
    const way = list[0].house ? this.indoors() : route(bane, base, goal);
    const free = ([x, y]) => (!bane.waterAt(x, y) || bane.sea) && !bane.holeAt(x, y) && !bane.cornerAt(x, y) && !bane.furniture?.crowded(0.5).has(cellIndex(x, y)) && !bane.things.some((t) => t.x === x && t.y === y);
    for (const trace of list) {
      const cell = way.slice(Math.floor(way.length * (trace.at ?? 0))).find(free);
      if (!cell) continue;
      const mesh = lying(trace.kind, trace.big);
      const [x, z] = [(cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL];
      mesh.position.set(x, bane.key === 'martins-kart' ? 0 : bane.groundAt(x, z) - (bane.waterAt(...cell) === 4 ? SEA : 0), z);
      mesh.rotation.y = (trace.at ?? 0.1) * 40;
      this.traces.push({ ...trace, mesh, found: false });
    }
    // Et varmt skjær over hver av dem, så de fanger blikket på avstand.
    this.glow = look.billboards(this.traces.map(({ glow = 1, mesh: { position: p } }) => ({ place: [p.x, p.y + 0.22 * glow, p.z, 0], size: [1.5 * glow, 0.9 * glow], tint: [0.5, 0.3, 0.12, STEADY] })), look.halo());
  }

  // Rutene i et av husene, ikke i det med portalen.
  indoors() {
    const { houses, bane } = this.quest;
    const house = houses[Math.floor(Math.random() * houses.length)];
    if (!house) return [];
    const cells = [];
    for (let y = house.y; y < house.y + house.h; y++) for (let x = house.x; x < house.x + house.w; x++) if (bane.floorAt(x, y)) cells.push([x, y]);
    return cells.sort(() => Math.random() - 0.5);
  }

  // Tingene legges rett i gruppa til oppdraget, så det som er bak vegger, ikke tegnes.
  addTo(group) {
    for (const { mesh } of this.traces) group.add(mesh);
    if (this.glow) group.add(this.glow);
  }

  update(delta) {
    const { game } = this.quest;
    if (this.echo > 0 && (this.echo -= delta) <= 0) this.far();
    for (const trace of this.traces) {
      const { position: p } = trace.mesh;
      if (trace.memory && trace.found && this.taken(trace, delta)) { this.remember(trace); return; }
      if (trace.found || Math.hypot(p.x - game.head.x, p.z - game.head.z) > (trace.near ?? FOUND) || Math.abs(p.y + 0.8 - game.head.y) > UP) continue;
      trace.found = true;
      game.say(trace.text, 4);
      game.sound.from('sjimp-rop', [p.x, p.y + 0.5, p.z], { level: 0.35, rate: 1.15, reach: 2.5 }); // som et minne om dem
      game.shudder?.(0.25, 50);
    }
  }

  // Har du tatt den opp? Ikke mens noe jager deg.
  taken(trace, delta) {
    const { game } = this.quest;
    const { position: p } = trace.mesh;
    const { head } = game;
    const far = Math.hypot(p.x - head.x, p.z - head.z);
    if (far > 2.5 || head.y - p.y > UP || game.trip || game.scare || (game.hunters ?? []).some((h) => h.state === 'jager' && Math.hypot(h.x - head.x, h.z - head.z) < 14)) { trace.stood = 0; return false; }
    if (game.inVR) return Object.values(game.hands()).some((h) => Math.hypot(h.position.x - p.x, h.position.z - p.z) < (trace.touch ?? TOUCH) && h.position.y < p.y + 0.35);
    trace.stood = far < BESIDE ? (trace.stood ?? 0) + delta : 0;
    return trace.stood > PAUSE;
  }

  // Minnet, og så er du tilbake i gangen.
  remember(trace) {
    const { quest } = this;
    const { game } = quest;
    trace.memory = false;
    game.note.visible = false;
    game.shudder?.(0.4, 160);
    quest.finale = new Recall(game, trace.kind, () => {
      const { travelled } = game;
      if (game.bane.sea) game.travelled = false; // ellers falt du ned fra himmelen på nytt
      game.arrive(true);
      game.travelled = travelled;
      if (trace.after) setTimeout(() => game.say(trace.after, 3), 1400);
      else if (!game.bane.sea) this.echo = ECHO[0];
    });
  }

  // Langt borte klapper noen to ganger, der veien går videre. Så er det stille.
  far() {
    const { game } = this.quest;
    const next = this.traces.find((t) => !t.found)?.mesh.position ?? { x: game.head.x, z: game.head.z - 9 };
    const [dx, dz] = [next.x - game.head.x, next.z - game.head.z];
    const l = Math.hypot(dx, dz) || 1;
    const at = [game.head.x + (dx / l) * ECHO[1], 1, game.head.z + (dz / l) * ECHO[1]];
    for (const i of [0, 1]) setTimeout(() => game.sound?.from('klapp-2', at, { level: 1.5, rate: 0.9, reach: 4 }), 430 * i);
  }
}
