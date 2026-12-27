// Veien på turen i starten av historien: fra stranda over lagunen, i lianen inn til klippen, og på sopp etter sopp rundt kjempetreet, helt opp gjennom løvet.
// Her står stedene, sprangene mellom dem, soppene som bare er her på turen, og de lyseblå prikkene som viser hvor du skal. Se oase.js.
import * as THREE from 'three';
import { air } from './ruinlys.js';
import { gap } from './smaatt.js';
import { DECKS } from './toppkart.js';
import { Mushrooms } from './villbygg.js';
import { ARRIVE, CAPS, NESTS } from './villferd.js';
import { ground } from './villmark.js';

const GRAVITY = 9.8;
const SWIFT = 6.6;       // fortere bortover enn dette går ingen sprang
const OVER = 0.9;        // så høyt over der du lander er du på det høyeste
const STEM = 0.7;        // så høy er stilken på soppene i trappa
const [BLUE, PALE] = ['#4cc4ff', '#a5dcf5']; // det neste spranget, og de etter det
const [DOTS, SHOWS] = [13, 3]; // prikker i hvert sprang, og hvor mange sprang framover du ser
const SAND = 0.5;            // så stor del av tilløpet går langs sanden
const V = (...a) => new THREE.Vector3(...a);

const cap = (x, z) => { const [, , r, h] = CAPS.find(([a, b]) => a === x && b === z); return { x, z, r, h, cap: true }; };
// Disse står på utkikken og på avsatsene i trappa, og er borte når turen er over.
const GUESTS = [[59.2, 56.2, 1.05, 22.4], [53, 54, 0.8, 25.4], [60.6, 54, 0.8, 28.4], [60.6, 61.5, 0.8, 30.8]];
const { lagune: L } = NESTS;

// Stedene i rekkefølge. cap er en sopp som sender deg rett videre. På de andre stedene står du til du vil videre. swing er lianen.
export const STATIONS = [
  { x: ARRIVE.x, z: ARRIVE.z, h: ground.at(ARRIVE.x, ARRIVE.z) },
  cap(67.4, 51.6), cap(69.4, 45.2), cap(64.4, 39.6),
  { x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2, h: L.h0, swing: true },
  cap(42.6, 44.6), cap(46, 50.4), cap(51, 54.4),
  cap(49, 58.3), cap(49.2, 64.4), cap(55.2, 67), cap(62, 65.2), cap(65.2, 60.4),
  ...GUESTS.map(([x, z, r, h]) => ({ x, z, r, h, cap: true })),
  { x: 52.6, z: 61, h: DECKS[1][4] },
];
export const [SHORE, RAFT, UP, TOP] = [0, 4, 13, STATIONS.length - 1]; // stranda, plattformen i vannet, utkikken og toppen

// Et sprang fra ett sted til et annet: farten opp, og sekundene det tar. over er hvor høyt over det høyeste av dem det går.
export function hop(from, to, over = OVER) {
  const rise = to.h - from.h;
  let up = Math.sqrt(2 * GRAVITY * (Math.max(0, rise) + over));
  let time = (up + Math.sqrt(up * up - 2 * GRAVITY * rise)) / GRAVITY;
  if (gap(from, to) / time > SWIFT) { time = gap(from, to) / SWIFT; up = rise / time + (GRAVITY * time) / 2; }
  return { up, time };
}
// Hvor høyt du er i spranget etter t sekunder, og hvor mye buen løfter seg over den rette linja.
export const heightIn = (from, { up }, t) => from.h + up * t - (GRAVITY * t * t) / 2;
export const arch = (time) => (GRAVITY * time * time) / 8;

export class Way {
  constructor(group) {
    const list = GUESTS.map(([x, z, r]) => [x, z, r, STEM]);
    this.guests = new Mushrooms(list, 0, new THREE.Sphere(V(57, 27, 57), 9), 18);
    const { place } = this.guests.mesh.geometry.attributes;
    GUESTS.forEach(([, , , h], i) => place.setY(i, h - STEM));
    const glow = (geometry, many, opacity) => {
      const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false, opacity }), many);
      mesh.frustumCulled = false;
      return mesh;
    };
    this.dots = glow(new THREE.OctahedronGeometry(0.08, 0), DOTS * SHOWS, 0.9);
    this.rings = glow(new THREE.TorusGeometry(1, 0.05, 6, 32).rotateX(Math.PI / 2), SHOWS, 0.85);
    this.meshes = [this.guests.mesh, this.dots, this.rings];
    group.add(...this.meshes);
    this.legs = STATIONS.slice(1).map((to, i) => { const from = STATIONS[i]; return { from, to, swing: from.swing, ...hop(from, to) }; });
  }

  // Stedet på veien i sprang nummer i, der k går fra 0 til 1.
  point(i, k, into) {
    const { from, to, time, swing } = this.legs[i];
    if (!i && k < SAND) return into.set(from.x + (to.x - from.x) * k, from.h + 0.35, from.z + (to.z - from.z) * k); // først bortover sanden
    if (!i) { const t = (k - SAND) / (1 - SAND); return into.set(from.x + (to.x - from.x) * k, from.h + 0.35 + (to.h - from.h) * t + 2.6 * t * (1 - t), from.z + (to.z - from.z) * k); }
    const lift = swing ? 1.3 - 0.7 * Math.sin(Math.PI * k) : 0.5 + arch(time) * 4 * k * (1 - k);
    return into.set(from.x + (to.x - from.x) * k, from.h + (to.h - from.h) * k + lift, from.z + (to.z - from.z) * k);
  }

  // Til fots over dekkene, som en rad med prikker fra det første punktet til det siste.
  walk(points, time, head) {
    const [m, p, tint] = [new THREE.Matrix4(), V(), new THREE.Color(BLUE)];
    let [n, far] = [0, 0.5];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]];
      const long = gap(a, b);
      for (; far < long && n < DOTS * SHOWS; far++) {
        const k = far / long;
        p.set(a.x + (b.x - a.x) * k, a.h + (b.h - a.h) * k + 0.45, a.z + (b.z - a.z) * k);
        const near = Math.min(1, Math.max(0, (Math.hypot(p.x - head.x, p.z - head.z) - 0.9) / 0.8));
        const big = near * 0.75 * (1 + 0.9 * Math.max(0, Math.sin(0.55 * n - time * 6)) ** 3); // lyset løper dit du skal
        this.dots.setMatrixAt(n, m.makeScale(big, big, big).setPosition(p));
        this.dots.setColorAt(n++, tint);
      }
      far -= long;
    }
    return n;
  }

  // at er stedet du er på vei fra, og vine er enden av lianen. Lyset løper langs veien mot det neste stedet.
  update(time, at, head, vine, walk = null) {
    const [m, p, tint] = [new THREE.Matrix4(), V(), new THREE.Color()];
    let n = 0;
    for (let s = 0; s < SHOWS; s++) {
      const leg = this.legs[at + s];
      if (!leg) break;
      for (let i = 0; i < DOTS; i++) {
        const k = (i + 0.5 + ((time * 1.6) % 1)) / (DOTS + 0.5);
        this.point(at + s, Math.min(1, k), p);
        const near = Math.min(1, Math.max(0, (p.distanceTo(head) - 0.9) / 0.8)); // aldri rett i øynene
        const big = near * (1 + 0.7 * Math.max(0, Math.sin(6.28 * (i / DOTS - time * 1.1))) ** 3);
        this.dots.setMatrixAt(n, m.makeScale(big, big, big).setPosition(p));
        this.dots.setColorAt(n++, tint.set(s ? PALE : BLUE));
      }
      const { to } = leg;
      if (leg.swing && !s) { // rundt lianen, der du skal gripe
        this.rings.setMatrixAt(s, m.makeScale(0.3, 1, 0.3).setPosition(vine.x, vine.y + 0.5 + 0.12 * Math.sin(time * 5), vine.z));
        this.rings.setColorAt(s, tint.set(BLUE));
        this.rings.count = 1;
        continue;
      }
      const r = (to.r ?? 1.2) * (1.12 + 0.1 * Math.sin(time * 5));
      this.rings.setMatrixAt(s, m.makeScale(r, 1.4, r).setPosition(to.x, to.h + (to.cap ? -0.12 : 0.12), to.z));
      this.rings.setColorAt(s, tint.set(s ? PALE : BLUE));
      this.rings.count = s + 1;
    }
    this.rings.visible = n > 0;
    if (!n && walk) n = this.walk(walk, time, head);
    this.dots.count = n;
    this.dots.visible = n > 0;
    for (const mesh of [this.dots, this.rings]) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
  }

  // Soppen gir etter når noen lander på den. bounce er de som står i jungelen fra før.
  hit(station, bounce) {
    const i = GUESTS.findIndex(([x, z]) => x === station.x && z === station.z);
    if (i >= 0) this.guests.hit(i, air.uTime.value);
    else bounce.hit(station);
  }

  dispose() { for (const m of this.meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } }
}
