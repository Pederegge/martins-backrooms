// Det vennene mistet da de ble tatt. I gangene ligger tingene i rekkefølge mot porten, så du vet at du er på rett vei. Noen av dem har et minne i seg.
// Tingene er de samme som vennene har på seg når du finner dem igjen, se pynt.js og FRIENDS i apeliv.js.
import * as THREE from 'three';
import { CELL, cellIndex } from './bane.js';
import * as look from './flater.js';
import { STEADY } from './lys.js';
import { lying } from './pynt.js';
import { stepsFrom } from './steder.js';
import { Recall } from './minne.js';
import { HandMarks, along } from './haandmerker.js';
import { earn } from './laaser.js';

// Hvor langt på veien fra lobbyen til porten de ligger, fra 0 til 1.
const LEFT = {
  'martins-kart': [
    // Her er det bare Kiki. Skjerfet til Bo ligger i ruinbyen, så du leter etter én venn om gangen.
    { kind: 'flower', at: 0.2, text: "Another flower!\nKiki was here.", memory: true },
  ],
  // Lua til Pip ligger i gresset i sola, rett foran der du kommer ut. Brillene ligger på gulvet i et av husene. Etterpå lurer Mango på hvem du snakker med.
  bum: [{ kind: 'acorn', ahead: 2.2, text: "Pip's hat!\nPick it up.", memory: true, big: 1.7, near: 3, glow: 1.6 }, { kind: 'glasses', house: true, text: "Pip's glasses!", memory: true, after: 'Who are you talking to?' }],
  // Skjerfet til Bo ligger i støvet der du kommer ut, se filmen for ruinbyen i mellomfilm.js.
  ruinbyen: [{ kind: 'scarf', ahead: 1.8, text: "Bo's scarf!\nTake it with you.", memory: true, big: 1.5, near: 3, glow: 1.3 }],
};
const BIG = 1.35;   // litt større enn i virkeligheten, så de synes i mørket
const FOUND = 2.6;  // så nær må du være, i meter
const LOOKS = 0.88; // og så rett på må du se den, som cosinus av vinkelen, så ordene ikke kommer før du ser hva de handler om
const OWNS = { scarf: "Bo's scarf", acorn: "Pip's hat", flower: "Kiki's flower", glasses: "Pip's glasses" };
const FLIES = 0.7;    // sekunder fra bakken og inn til deg
const TOUCH = 0.42;  // og så nær må hånda være for at du tar den opp
const BESIDE = 0.95; // på skjermen holder det å stå ved den så lenge, i meter og sekunder
const UP = 3.4;     // og så langt over den. I havet svømmer du ofte høyt over bunnen
const PAUSE = 0.6;
const ECHO = [1.6, 11]; // etter minnet: sekunder før noen klapper, og hvor langt borte
const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]];

// Rutene fra start til goal, den korteste veien.
export function route(bane, start, goal) {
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
    if (!list || (!goal && !list.some((t) => t.house || t.ahead))) return;
    const [inside, along] = [list.some((t) => t.house) ? this.indoors() : [], goal ? route(bane, base, goal) : []];
    if (goal && bane.key === 'martins-kart') this.gate = goal;
    const free = ([x, y]) => (!bane.waterAt(x, y) || bane.sea) && !bane.holeAt(x, y) && !bane.cornerAt(x, y) && !bane.furniture?.crowded(0.5).has(cellIndex(x, y)) && !bane.things.some((t) => t.x === x && t.y === y);
    this.near = quest.visit || bane.arrival ? [] : list.filter((t) => t.ahead); // de legges ned når vi vet hvor du kommer ut, se settle
    for (const trace of list) {
      if (trace.ahead) continue;
      const way = trace.house ? inside : along;
      const cell = way.slice(Math.floor(way.length * (trace.at ?? 0))).find(free);
      if (!cell) continue;
      const mesh = lying(trace.kind, trace.big ?? BIG);
      const [x, z] = [(cell[0] + 0.5) * CELL, (cell[1] + 0.5) * CELL];
      mesh.position.set(x, bane.key === 'martins-kart' ? 0 : bane.groundAt(x, z) - (bane.waterAt(...cell) === 4 ? bane.deepAt(x, z) : 0), z);
      mesh.rotation.y = (trace.at ?? 0.1) * 40;
      this.traces.push({ ...trace, mesh, found: false });
    }
    // Et varmt skjær over hver av dem, så de fanger blikket på avstand.
    for (const trace of this.traces) this.shines(trace);
  }

  shines(trace) {
    const { glow = 1, mesh: { position: p } } = trace;
    trace.halo = look.billboards([{ place: [p.x, p.y + 0.22 * glow, p.z, 0], size: [1.5 * glow, 0.9 * glow], tint: [0.5, 0.3, 0.12, STEADY] }], look.halo());
  }

  // Legger ned det som skal ligge rett foran deg når du kommer. from er der du står, og forward er dit du ser.
  settle({ x, z, forward: f }) {
    const { game, bane, group } = this.quest;
    const turn = Math.atan2(f.x, f.z);
    for (const trace of this.near.splice(0)) {
      const spot = [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3].map((a) => ({ x: x + trace.ahead * Math.sin(turn + a), z: z + trace.ahead * Math.cos(turn + a) }))
        .find((p) => (bane.clearAt ? bane.clearAt(p.x, p.z, 0.3) : bane.isInside(p.x, p.z) && !bane.wallsBetween(x, z, p.x, p.z) && !bane.furniture?.touches(p.x, 0.1, p.z, 0.25)));
      if (!spot) continue;
      const mesh = lying(trace.kind, trace.big ?? BIG);
      mesh.position.set(spot.x, bane.groundAt(spot.x, spot.z), spot.z);
      mesh.rotation.y = turn + Math.PI + 0.3;
      const put = { ...trace, mesh, found: false };
      this.shines(put);
      this.traces.push(put);
      group.add(mesh, put.halo);
      game.cold = true;
    }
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
    for (const { mesh, halo } of this.traces) group.add(mesh, halo);
    if (this.gate) this.hands = new HandMarks(this.quest.game, group);
  }

  // Håndmerkene viser samme vei som Mango: til en del du mangler, så til bordet, og til porten når nøkkelen er klar.
  point() {
    const { quest: { game, bane, help, items, table, key } } = this;
    const left = items.filter((i) => i.kind === 'bit' && !i.taken);
    const now = key ? 'port' : left.map((i) => i.id).join() || 'bord';
    if (now === this.pointed) return;
    const { goals } = help;
    help.choose(goals);
    const at = key ? null : help.goal ?? table.position;
    const cell = ({ x, z }) => ({ x: Math.floor(x / CELL), y: Math.floor(z / CELL) });
    const way = route(bane, cell(game.head), at ? cell(at) : this.gate);
    if (!way.length) return; // du er i lufta eller oppe på noe. Prøv igjen
    this.pointed = now;
    this.hands.show(along(bane, way).filter((_, i) => i % 4 < 2)); // et par her og der er nok, for Mango viser også vei
  }

  // Ser du rett på den, og er det ingen vegg imellom?
  sees({ x, y, z }) {
    const { game } = this.quest;
    const { head, forward } = game;
    const to = new THREE.Vector3(x, y + 0.1, z).sub(head);
    const far = to.length();
    return to.dot(forward) > LOOKS * far && !game.bane.wallsBetween(head.x, head.z, x, z);
  }

  update(delta) {
    const { game } = this.quest;
    if (this.hands) { this.point(); if (!this.quest.way?.tells) this.hands.update(); }
    if (this.near?.length && !game.trip) this.settle({ x: game.head.x, z: game.head.z, forward: game.forward });
    this.fly(delta);
    if (this.echo > 0 && (this.echo -= delta) <= 0) this.far();
    for (const trace of this.traces) {
      const { position: p } = trace.mesh;
      if (trace.kept) continue;
      if (trace.found && this.taken(trace, delta)) {
        if (trace.memory) { this.remember(trace); return; }
        this.keep(trace);
        continue;
      }
      if (trace.found || Math.hypot(p.x - game.head.x, p.z - game.head.z) > (trace.near ?? FOUND) || Math.abs(p.y + 0.8 - game.head.y) > UP || !(this.sees(p) || Math.hypot(p.x - game.head.x, p.z - game.head.z) < 0.5)) continue;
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
    const seen = (p.x - head.x) * game.forward.x + (p.z - head.z) * game.forward.z > 0.3 * far; // ikke mens du ser en annen vei
    if (seen && game.keys.has('KeyE')) return true; // E tar den også, uten at du går helt bort
    trace.stood = far < BESIDE && (seen || far < 0.35) ? (trace.stood ?? 0) + delta : 0;
    return trace.stood > PAUSE;
  }

  // Du tar vare på den, til dere finnes igjen. Den flyr opp fra bakken og inn til deg.
  keep(trace) {
    const { quest } = this;
    const { game } = quest;
    trace.kept = true;
    trace.halo.visible = false;
    (quest.keeps ??= new Set()).add(trace.kind);
    this.flying = { trace, time: 0, from: trace.mesh.position.clone(), size: trace.mesh.scale.x };
    if (trace.kind === 'acorn') earn('ting'); // se LOCKS i laaser.js
    game.sound.once('bit');
    game.shudder?.(0.35, 90);
    game.say(`You keep\n${OWNS[trace.kind]}.`, 2.6);
  }

  fly(delta) {
    const { flying: f, quest: { game: { head } } } = this;
    if (!f) return;
    const t = Math.min(1, (f.time += delta) / FLIES);
    const { mesh } = f.trace;
    mesh.position.lerpVectors(f.from, new THREE.Vector3(head.x, head.y - 0.45, head.z), t * t);
    mesh.position.y += 0.35 * Math.sin(Math.PI * t);
    mesh.rotation.y += delta * 7;
    mesh.scale.setScalar(f.size * (1 - 0.8 * t));
    if (t < 1) return;
    mesh.visible = false;
    this.flying = null;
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
      this.keep(trace);
      if (trace.after) setTimeout(() => game.say(trace.after, 3), 3400);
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
