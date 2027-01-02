// Skjuler det som står bak vegger på Martins kart, så brillene slipper å tegne det. Hvilke ruter som ser hverandre, er regnet ut
// på forhånd av verktoy/sikt.cjs og ligger i rom/sikt.json. Mangler den, eller er kartet endret, tegnes alt som før.
import * as THREE from 'three';
import { CELL, LOBBY, SIZE } from './bane.js';
import { fingerprint } from './gulerom.js';
import { InView } from './innsyn.js';
import { Doorway } from './doerglimt.js';
import { sameJson } from './samme.js';

const TALL = 2;      // veggene i kjelleren stikker opp over de gule, så dem ser man fra så mange ruter lenger unna
const OFTEN = 0.15;  // sekunder mellom hver gang det sjekkes hvor løse ting er
const WIDEST = 40;   // det som dekker flere ruter enn dette, tegnes alltid

const GLOWS = 14;    // et skjær er bredere enn ruta det står i, så nærmere enn dette, i meter, tegnes det alltid

const DOOR = { x: 15, z: 16 }; // døra mellom lobbyen og de gule rommene
const INSIDE = 7 * SIZE + 7; // ruta i lobbyen rett innenfor døra

const box = new THREE.Box3();
const spot = new THREE.Vector3();
const home = new THREE.Vector3();

export async function loadSight(bane) {
  try {
    const [{ map, cells, seen }, near] = await Promise.all(['sikt', 'lobbysikt'].map((name) => sameJson(new URL(`./rom/${name}.json`, import.meta.url))));
    if (map !== fingerprint(bane)) return null;
    const unpack = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
    const bits = unpack(seen);
    const order = new Int16Array(SIZE * SIZE).fill(-1);
    cells.forEach((c, i) => { order[c] = i; });
    const sees = (from, to) => { const i = order[from] * cells.length + order[to]; return !(order[from] >= 0 && order[to] >= 0) || Boolean(bits[i >> 3] & (1 << (i & 7))); };
    // Det samme fra hver halve meter i lobbyen. Det som ikke står der, kan ses.
    const [fine, places, far] = [near.map === map && unpack(near.seen), ...[near.places, near.cells].map((list) => new Map(list.map((c, i) => [c, i])))];
    const clear = (x, z, to) => {
      const [p, o] = [places.get(Math.floor((z / CELL) * near.fine) * SIZE * near.fine + Math.floor((x / CELL) * near.fine)), far.get(to)];
      if (!fine || p === undefined || o === undefined) return true;
      const i = p * far.size + o;
      return Boolean(fine[i >> 3] & (1 << (i & 7)));
    };
    return { sees, clear, inside: (c) => order[c] >= 0, lobby: (c) => bane.floorAt(c % SIZE, Math.floor(c / SIZE)) === LOBBY };
  } catch (error) { console.error(error); return null; }
}

const cellOf = (x, z) => Math.floor(z / CELL) * SIZE + Math.floor(x / CELL);

function covered(x0, x1, z0, z1, grow = 0) {
  const out = [];
  for (let y = Math.max(0, Math.floor(z0 / CELL) - grow); y <= Math.min(SIZE - 1, Math.floor(z1 / CELL) + grow); y++) {
    for (let x = Math.max(0, Math.floor(x0 / CELL) - grow); x <= Math.min(SIZE - 1, Math.floor(x1 / CELL) + grow); x++) out.push(y * SIZE + x);
  }
  return out;
}

export class BehindWalls {
  // Det som hører til banen og lobbyen, står stille. Tingene i oppdraget kan bæres og flyttes.
  constructor(sight, world, quest, lobby) {
    this.sight = sight;
    this.quest = quest;
    this.lobby = lobby;
    this.at = -1;     // ruta vi regnet ut for sist
    this.wait = 0;
    this.fixed = [];
    this.door = new Doorway();
    // Det som henger over labyrinten, synes ikke fra lobbyen før du er nesten ved døra.
    this.above = world.children.filter((o) => o.userData.above);
    this.loose = []; // det du kan ta med deg, som banhammeren og lekene. De er merket med userData.loose
    for (const root of [...world.children.filter((g) => g !== quest), ...(lobby ? [lobby] : [])]) {
      root.updateMatrixWorld(true);
      root.traverse((o) => {
        if (!o.isMesh) return;
        const cells = this.cellsOf(o);
        if (!cells) return;
        let top = o;
        while (top && !top.userData.loose) top = top.parent;
        if (top) this.loose.push({ o, cells, from: new THREE.Vector3().setFromMatrixPosition(o.matrixWorld) });
        else this.fixed.push({ o, cells, known: this.nearest(cells) });
      });
    }
  }

  cellsOf(o) {
    if (o.userData.cells) return o.userData.cells;
    const { place } = o.geometry.attributes;
    if (place) return o.geometry.instanceCount === 1 ? covered(place.getX(0), place.getX(0), place.getZ(0), place.getZ(0), 1) : null;
    if (o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled) return null;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const cells = covered(box.min.x, box.max.x, box.min.z, box.max.z).filter((c) => this.sight.inside(c));
    return cells.length && cells.length <= WIDEST ? cells : null;
  }

  // Hjørner av en vegg kan ligge i ruter uten gulv. Dem vet vi ikke hvem som ser, og derfor tegnes de alltid ute i gangene.
  // I lobbyen er det for dyrt, for da blir hele labyrinten med. Der gjelder rutene rundt i stedet.
  nearest(cells) {
    const { inside } = this.sight;
    const out = new Set();
    for (const c of cells) {
      if (inside(c)) { out.add(c); continue; }
      const [x, y] = [c % SIZE, Math.floor(c / SIZE)];
      for (let j = Math.max(0, y - 1); j <= Math.min(SIZE - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(SIZE - 1, x + 1); i++) if (inside(j * SIZE + i)) out.add(j * SIZE + i);
    }
    return out.size ? [...out] : cells;
  }

  // Kalles rett før bildet tegnes. I lobbyen sjekkes hver ting for seg, og fra labyrinten ser man lobbyen bare gjennom døra.
  face(game) {
    if (this.at < 0 || !this.sight.lobby(this.at)) {
      this.view?.release(game);
      if (this.at >= 0 && this.lobby) this.door.narrow(game, [game.world.group, this.quest], this.sight.sees(this.at, INSIDE));
      return;
    }
    this.lens(game).head(game);
  }

  lens({ scene }) {
    if (!this.view) {
      const others = [];
      scene.traverse((o) => { if (o.isMesh) others.push(o); });
      this.view = new InView(this.sight, this.fixed, others);
    }
    return this.view;
  }

  // layers i stedet for visible, for tingene slår selv visible av og på.
  // waits er det ankomst.js holder på å gjøre klart.
  static show(o, on) { if (!o.userData.waits) o.layers.mask = on ? 1 : 0; }

  update(delta, head) {
    this.door.release();
    const here = cellOf(head.x, head.z);
    const near = !this.sight.lobby(here) || Math.hypot(head.x - DOOR.x, head.z - DOOR.z) < 6;
    for (const o of this.above) o.visible = near;
    this.wait -= delta;
    if (here === this.at && this.wait > 0) return;
    this.wait = OFTEN;
    const sees = (cells) => cells.some((c) => this.sight.sees(here, c));
    if (here !== this.at) {
      this.at = here;
      const lobby = this.sight.lobby(here);
      for (const { o, cells, known } of this.fixed) BehindWalls.show(o, sees(lobby ? known : cells));
    }
    // Er den tatt bort fra der den lå, sier de gamle rutene ingenting lenger.
    for (const { o, cells, from } of this.loose) {
      o.updateWorldMatrix(true, false);
      BehindWalls.show(o, home.setFromMatrixPosition(o.matrixWorld).distanceToSquared(from) > 0.01 || sees(cells));
    }
    for (const thing of this.quest.children) if (thing !== this.lobby) this.look(thing, head, sees);
  }

  // Rutene et stykke som er støpt sammen av flere, og ligger spredt på banen, står i. Er de ukjente, tegnes det alltid.
  spread(o) {
    if (o.isInstancedMesh || o.isSkinnedMesh || !o.frustumCulled || !o.geometry.attributes.position) return [-1];
    const cells = (o.userData.spread ??= reachOf(o.geometry, false, 1).filter((c) => this.sight.inside(c)));
    return cells.length ? cells : [-1];
  }

  look(thing, head, sees) {
    const { place } = thing.geometry?.attributes ?? {};
    if (place && thing.geometry.instanceCount !== 1) return;
    if (place) spot.set(place.getX(0), 0, place.getZ(0));
    else thing.getWorldPosition(spot);
    // En gruppe som ikke er flyttet, sier ingenting om hvor det i den står.
    if (!place && !spot.x && !spot.z) {
      if (thing.isMesh) BehindWalls.show(thing, sees(this.spread(thing)));
      for (const one of thing.children) this.look(one, head, sees);
      return;
    }
    const on = (place && Math.hypot(spot.x - head.x, spot.z - head.z) < GLOWS) || sees(covered(spot.x, spot.x, spot.z, spot.z, 1).filter((c) => this.sight.inside(c)).concat(cellOf(spot.x, spot.z)));
    thing.traverse((o) => { if (o.isMesh) BehindWalls.show(o, on); });
  }

  // Alt synes igjen.
  release(game) {
    this.door.release();
    this.view?.release(game);
    if (this.at < 0) return;
    this.at = -1;
    for (const { o } of [...this.fixed, ...this.loose]) BehindWalls.show(o, true);
    this.quest.traverse((o) => BehindWalls.show(o, true));
  }
}

// Rutene en form fra Blender dekker. Høye vegger regnes som synlige litt lenger unna.
export function reachOf(geometry, tall, grow = 0) {
  const p = geometry.attributes.position;
  const cells = new Set();
  for (let i = 0; i < p.count; i++) for (const c of covered(p.getX(i), p.getX(i), p.getZ(i), p.getZ(i), tall ? TALL : grow)) cells.add(c);
  return [...cells];
}
