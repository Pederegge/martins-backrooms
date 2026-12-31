// Hvor titanen har plass i byen. Kartet regnes ut av de samme bitene som tegner husene, så det alltid stemmer med det du ser.
// Føttene settes der det er åpent rett opp, kroppen holder seg midt i gatene, og den går bare ned på huk der det er fritt foran den.
import * as THREE from 'three';

const BODY = 4.4;    // så langt fra midten når skuldrene og armene, i meter
const THIN = 3.3;    // og så lite kan den klare seg med der gata er trang
const LEGS = 2.2;    // og så langt når bena, nede ved bakken
const WAIST = 9;     // over denne høyden er det kroppen som må ha plass
const STEP = 3;      // så høye ting kan den gå over
const SOLE = 1.5;    // plassen rundt midten av en fot
const LOW = 0.9;     // så høyt kan det stikke opp under foten
const FIRST = 32;    // her begynner byen, i z

// Den høyeste biten av hus, dekk og vrak i hver kvadratmeter.
export function tallest(piles, wide, long) {
  const high = new Float32Array(wide * long).fill(-9);
  const put = (x, z, y) => {
    const [i, j] = [Math.floor(x), Math.floor(z)];
    if (i >= 0 && j >= 0 && i < wide && j < long) high[j * wide + i] = Math.max(high[j * wide + i], y);
  };
  for (const { position: p, index } of piles) {
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
      const top = Math.max(p[a + 1], p[b + 1], p[c + 1]);
      if (top < 0.3) continue;
      const [x0, x1, z0, z1] = [Math.min(p[a], p[b], p[c]), Math.max(p[a], p[b], p[c]), Math.min(p[a + 2], p[b + 2], p[c + 2]), Math.max(p[a + 2], p[b + 2], p[c + 2])];
      // En stor flate deles opp, så den ikke fyller hele firkanten rundt seg.
      if (Math.max(x1 - x0, z1 - z0) <= 1) {
        for (let z = Math.floor(z0); z <= z1; z++) for (let x = Math.floor(x0); x <= x1; x++) put(x, z, top);
        continue;
      }
      const n = Math.ceil(Math.max(x1 - x0, z1 - z0) / 0.6);
      for (let u = 0; u <= n; u++) for (let v = 0; v <= n - u; v++) {
        const [s, t] = [u / n, v / n];
        const mix = (k) => p[a + k] * (1 - s - t) + p[b + k] * s + p[c + k] * t;
        put(mix(0), mix(2), mix(1));
      }
    }
  }
  return high;
}

export class Roads {
  // first og last er hvor langs z den får være.
  constructor(high, wide, long, first = FIRST, last = long) {
    Object.assign(this, { high, wide, long, first, last });
    const n = wide * long;
    this.room = new Uint8Array(n);     // 1 der midten av kroppen kan være
    this.tight = new Float32Array(n);  // hvor trangt det er der, så den heller går midt i gata
    for (let z = first; z < last; z++) for (let x = 0; x < wide; x++) {
      const i = z * wide + x;
      const [cx, cz] = [x + 0.5, z + 0.5];
      if (this.most(cx, cz, LEGS) >= STEP || this.most(cx, cz, THIN) >= WAIST) continue;
      this.room[i] = 1;
      this.tight[i] = (this.most(cx, cz, BODY) >= WAIST ? 2.5 : 0) + (this.most(cx, cz, BODY + 1.6) >= WAIST ? 1.2 : 0) + (this.most(cx, cz, LEGS + 1.8) >= STEP ? 0.7 : 0);
    }
    // Bare den største sammenhengende delen teller, så den aldri blir stående innestengt.
    const seen = new Int32Array(n);
    let [best, mark] = [0, 0];
    this.size = 0;
    for (let i = 0; i < n; i++) {
      if (!this.room[i] || seen[i]) continue;
      const list = [i];
      seen[i] = ++mark;
      for (let k = 0; k < list.length; k++) for (const j of [list[k] - 1, list[k] + 1, list[k] - wide, list[k] + wide]) if (this.room[j] && !seen[j]) { seen[j] = mark; list.push(j); }
      if (list.length > this.size) [this.size, best] = [list.length, mark];
    }
    for (let i = 0; i < n; i++) if (seen[i] !== best) this.room[i] = 0;
  }

  at(x, z) { return x < 0 || z < 0 || x >= this.wide || z >= this.long ? 99 : this.high[Math.floor(z) * this.wide + Math.floor(x)]; }

  // Det høyeste som finnes så nær et sted. Utenfor byen er muren.
  most(x, z, r) {
    let top = -9;
    for (let j = Math.floor(z - r); j <= z + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) {
      if (Math.hypot(Math.max(i - x, x - i - 1, 0), Math.max(j - z, z - j - 1, 0)) > r) continue;
      top = Math.max(top, j < this.first || i < 0 || i >= this.wide || j >= this.long ? 99 : this.high[j * this.wide + i]);
    }
    return top;
  }

  fits(x, z) { return x >= 0 && z >= 0 && x < this.wide && z < this.long && this.room[Math.floor(z) * this.wide + Math.floor(x)] === 1; }

  // Nærmeste sted kroppen har plass. least er hvor nær målet den får lov å være.
  nearest(x, z, least = 0) {
    let [best, cost] = [null, Infinity];
    for (let j = this.first; j < this.last; j++) for (let i = 0; i < this.wide; i++) {
      if (!this.room[j * this.wide + i]) continue;
      const d = Math.hypot(i + 0.5 - x, j + 0.5 - z);
      const c = d < least ? least + (least - d) * 2 : d;
      if (c < cost) [best, cost] = [{ x: i + 0.5, z: j + 0.5 }, c];
    }
    return best;
  }

  // Veien fra a til b som en liste med steder, eller null.
  path(a, b) {
    const { wide, long, room, tight } = this;
    const [from, to] = [this.nearest(a.x, a.z), this.nearest(b.x, b.z)];
    if (!from || !to) return null;
    const cost = new Float32Array(wide * long).fill(Infinity);
    const back = new Int32Array(wide * long).fill(-1);
    const cell = (p) => Math.floor(p.z) * wide + Math.floor(p.x);
    const [start, end] = [cell(from), cell(to)];
    // Rutene ligger i bunker etter avstand, og den nærmeste bunken tas først.
    const heaps = [[start]];
    cost[start] = 0;
    for (let k = 0; k < heaps.length && cost[end] === Infinity; k++) for (const i of heaps[k] ?? []) {
      for (const [dx, dz, l] of [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.41], [1, -1, 1.41], [-1, 1, 1.41], [-1, -1, 1.41]]) {
        const j = i + dx + dz * wide;
        if (!room[j] || (l > 1 && !(room[i + dx] && room[i + dz * wide]))) continue;
        const c = cost[i] + l * (1 + tight[j]);
        if (c >= cost[j] - 0.001) continue;
        cost[j] = c;
        back[j] = i;
        (heaps[Math.floor(c * 2)] ??= []).push(j);
      }
    }
    if (cost[end] === Infinity) return null;
    const list = [];
    for (let i = end; i !== -1; i = back[i]) list.push({ x: (i % wide) + 0.5, z: Math.floor(i / wide) + 0.5 });
    return list.reverse();
  }

  // Stedet så langt framme på veien, og retningen der. Den kutter ikke hjørner den ikke har plass til.
  along(path, from, far) {
    let [k, left] = [0, far];
    let was = from;
    while (k < path.length - 1) {
      const l = Math.hypot(path[k].x - was.x, path[k].z - was.z);
      if (l > left) break;
      left -= l;
      was = path[k++];
    }
    for (; k > 1; k--) {
      const n = Math.ceil(Math.hypot(path[k].x - from.x, path[k].z - from.z));
      let free = true;
      for (let i = 1; i < n && free; i++) free = this.fits(from.x + (path[k].x - from.x) * i / n, from.z + (path[k].z - from.z) * i / n);
      if (free) break;
    }
    const [a, b] = [path[Math.max(0, k - 2)], path[Math.min(path.length - 1, k + 2)]];
    return { ...path[k], way: path.length > 1 ? Math.atan2(b.x - a.x, b.z - a.z) : Math.atan2(path[k].x - from.x, path[k].z - from.z) };
  }

  // Det høyeste på en rett strek.
  over(a, b) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 1.5) + 1;
    let top = -9;
    for (let i = 0; i <= n; i++) top = Math.max(top, this.at(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n));
    return top;
  }

  // Er det plass til en fot her? floor er høyden foten lander på.
  sole(x, z, floor, low = LOW) { return this.most(x, z, SOLE) < floor + low; }

  // Det nærmeste stedet en fot får plass, og null om det er for langt unna.
  foothold(x, z, floorAt, far = 2.4, test = null, low = LOW) {
    for (let r = 0; r <= far; r += 0.4) for (let i = 0; i < (r ? 10 : 1); i++) {
      const [px, pz] = [x + Math.sin(i * 0.628) * r, z + Math.cos(i * 0.628) * r];
      const floor = floorAt(px, pz);
      if (this.sole(px, pz, floor, low) && (!test || test(px, pz))) return new THREE.Vector3(px, floor, pz);
    }
    return null;
  }

  // Hvor den kan gå ned på huk og se inn til deg: der det er fritt fra kroppen og fram til ansiktet.
  peep(at, from) {
    if (this.most(at.x, at.z, 4) > 35) return null; // inntil bymuren er det ikke plass til armene
    let [best, cost] = [null, Infinity];
    for (let i = 0; i < 32; i++) for (const far of [9, 8, 10, 11]) {
      const a = (i / 32) * Math.PI * 2;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const [x, z] = [at.x + s * far, at.z + c * far];
      if (!this.fits(x, z)) continue;
      let free = true;
      for (let d = 5; d < far + 1 && free; d += 0.8) free = [-2.4, 0, 2.4].every((o) => this.at(at.x + s * d + c * o, at.z + c * d - s * o) < 2.4);
      if (!free) continue;
      const long = Math.hypot(x - from.x, z - from.z) + Math.abs(far - 9) * 2;
      if (long < cost) [best, cost] = [{ x, z, heading: Math.atan2(at.x - x, at.z - z) }, long];
    }
    return best;
  }
}
