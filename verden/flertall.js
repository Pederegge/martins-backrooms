// Mange andre på samme sted, som i den åpne lobbyen. De nærmeste er slik de alltid har vært. De lenger unna har færre flater og ingen strek,
// og kroppen regnes ut sjeldnere. De du ikke kan se, koster nesten ingenting. Er dere fire eller færre, gjelder ingenting av dette.
import * as THREE from 'three';

const FEW = 3;             // så mange andre er det ikke noe å spare på
const CLOSEST = 2;         // de aller nærmeste har alt på seg
const NAMED = 10;          // og så mange har navnet over hodet, for i en tett flokk dekker de hverandre
const INKED = 4;           // og bare så mange har strek rundt kroppen
const FULL = 6;            // de nærmeste, som regnes ut i hvert bilde
const LIGHT = [6, 7];      // meter. Lenger unna er figuren den lette. Den blir hel igjen litt nærmere
const PACKED = 4;          // og står mange tett, er de som ikke er blant de nærmeste, lette fra denne avstanden
const SKIMS = 9;           // de neste FULL regnes ut i annethvert bilde når de er nærmere enn dette, og resten i hvert fjerde
const BESIDE = 2.5;        // meter. Så nær regnes alle som synlige
const EDGE = 0.2;          // så langt ut til siden regnes noe som synlig. Brillene ser omtrent til 0.5
const GRID = 0.035;        // punkter i samme rute på så mange meter blir ett, i figurens egne mål
const SEAMS = 11;          // og bildet er delt i så mange ruter, så det ikke strekkes over sømmene
const LEAST = 700;         // trekanter. Er det færre, er det ikke noe å hente

const lite = new WeakMap();
const [way, eye] = [new THREE.Vector3(), new THREE.Vector3()];

// Den samme formen med færre trekanter. Punktene er de samme, og bare lista over trekantene er ny, så den tar nesten ingen plass.
// size er hvor stor ruta er. Punkter som hører til hver sin knokkel, hver sin del eller hvert sitt sted i bildet, slås ikke sammen.
export function lighter(geometry, size = GRID) {
  if (lite.has(geometry)) return lite.get(geometry);
  const { index, attributes: at } = geometry;
  const { position: p, skinIndex, skinWeight, part, uv } = at;
  let out = geometry;
  if ((index ?? p).count / 3 > LEAST && !geometry.isInstancedBufferGeometry && !geometry.groups.length) {
    const cells = new Map();
    const cell = new Int32Array(p.count);
    const sums = [];
    for (let i = 0; i < p.count; i++) {
      let bone = 0;
      if (skinIndex) { let most = -1; for (let k = 0; k < 4; k++) if (skinWeight.getComponent(i, k) > most) { most = skinWeight.getComponent(i, k); bone = skinIndex.getComponent(i, k); } }
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const key = `${Math.round(x / size)},${Math.round(y / size)},${Math.round(z / size)},${bone},${part ? part.getX(i) : 0},${uv ? `${Math.round(uv.getX(i) * SEAMS)},${Math.round(uv.getY(i) * SEAMS)}` : ''}`;
      let n = cells.get(key);
      if (n === undefined) { cells.set(key, n = sums.length); sums.push([0, 0, 0, 0, 0, Infinity]); }
      cell[i] = n;
      const s = sums[n];
      s[0] += x; s[1] += y; s[2] += z; s[3]++;
    }
    // Punktet nærmest midten av ruta står for alle der.
    for (let i = 0; i < p.count; i++) {
      const s = sums[cell[i]];
      const far = (p.getX(i) - s[0] / s[3]) ** 2 + (p.getY(i) - s[1] / s[3]) ** 2 + (p.getZ(i) - s[2] / s[3]) ** 2;
      if (far < s[5]) { s[5] = far; s[4] = i; }
    }
    const list = [];
    const known = new Set();
    for (let i = 0; i < (index ?? p).count; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => cell[index ? index.getX(i + k) : i + k]);
      if (a === b || b === c || a === c) continue;
      const low = Math.min(a, b, c);
      const turned = low === a ? `${a},${b},${c}` : low === b ? `${b},${c},${a}` : `${c},${a},${b}`; // den samme trekanten, uansett hvor den begynner
      if (known.has(turned)) continue;
      known.add(turned);
      list.push(sums[a][4], sums[b][4], sums[c][4]);
    }
    out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(at)) out.setAttribute(name, a);
    out.setIndex(list);
    out.boundingSphere = geometry.boundingSphere;
    out.boundingBox = geometry.boundingBox;
  }
  lite.set(geometry, out);
  return out;
}

// Hvor mye som er med på figuren: 0 er alt, 1 er uten streken rundt klærne, og 2 er den lette, uten det som ikke er på hodet.
export function lighten(body, less) {
  const on = less > 1;
  body.root.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.pynt && o.material.side === THREE.BackSide) { o.visible = less < 1; return; }
    if (o.userData.pynt && !o.name.startsWith('Hodet')) { o.visible = !on; return; }
    if (on) { o.userData.whole ??= o.geometry; o.geometry = lighter(o.geometry, o.name === 'Hodet pynt' ? GRID / 3 : GRID); } else if (o.userData.whole) { o.geometry = o.userData.whole; o.userData.whole = null; }
  });
}

// Sier til hver av de andre hvordan den skal vises i dette bildet: seen er om du kan se den, turn om kroppen skal regnes ut nå, less hvor mye som er med på den, inked om den kan ha strek, og named om navnet er over hodet.
export class Many {
  constructor(game) { Object.assign(this, { game, frame: 0 }); }

  sort(guests) {
    this.frame++;
    const few = guests.size <= FEW;
    const list = [];
    const { head, forward, quest } = this.game;
    const mirrored = !few && [quest?.lobby?.mirror, quest?.lobby?.wardrobe?.mirror].some((m) => m?.seen?.(this.game)); // speilet ser dem som er bak deg
    eye.copy(head);
    for (const g of guests.values()) {
      const far = g.far = way.copy(g.head).sub(eye).length();
      const seen = few || mirrored || far < BESIDE || way.dot(forward) / far > EDGE - 0.4 / far;
      g.fresh = seen && g.seen === false; // kommer den inn i bildet, skal den stå riktig med en gang
      g.seen = seen;
      if (seen) list.push(g);
    }
    if (!few) list.sort((a, b) => a.far - b.far);
    list.forEach((g, i) => {
      g.less = few ? 0 : g.far > (i < FULL ? LIGHT[g.less > 1 ? 0 : 1] : PACKED) ? 2 : i < CLOSEST ? 0 : 1;
      g.inked = few || i < INKED;
      g.named = few || i < NAMED;
      const each = few || i < FULL ? 1 : i < 2 * FULL && g.far < SKIMS ? 2 : 4;
      g.turn = g.fresh || (this.frame + g.seat) % each === 0;
    });
  }
}
