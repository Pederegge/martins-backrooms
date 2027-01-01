// Armene til apen når du svømmer på skjerm: crawl i vannflaten, brysttak under vann, og rolige tak til siden når du ligger i ro.
// I brillene er det dine egne hender som svømmer, se take() i verden/armer.js.
import * as THREE from 'three';

const { lerp: mix, clamp } = THREE.MathUtils;

// Hvert steg: når i taket, hvor hånden er (ut til siden, opp og fram fra øynene, i meter), og hvor fingrene peker.
const CRAWL = [
  [0.00, [0.15, -0.20, 0.74], [-0.10, -0.25, 1.00]],  // strakt fram, på vei ned i vannet
  [0.14, [0.16, -0.36, 0.66], [-0.05, -0.75, 0.70]],  // hånden får tak
  [0.34, [0.13, -0.60, 0.30], [-0.10, -1.00, 0.15]],  // drar under kroppen
  [0.52, [0.27, -0.66, -0.12], [0.00, -0.80, -0.60]], // skyver ferdig ved hoften
  [0.66, [0.42, -0.32, -0.08], [0.15, -0.90, -0.10]], // albuen opp av vannet
  [0.82, [0.36, -0.04, 0.32], [0.00, -0.50, 0.80]],   // over vannet og fram igjen
];
const BREAST = [
  [0.00, [0.07, -0.22, 0.78], [0.10, -0.05, 1.00]],   // glir med armene strakt fram
  [0.22, [0.09, -0.23, 0.77], [0.25, -0.10, 1.00]],
  [0.44, [0.52, -0.30, 0.46], [0.75, -0.35, 0.60]],   // ut til siden
  [0.60, [0.34, -0.50, 0.20], [0.10, -0.90, 0.50]],   // bakover og inn
  [0.70, [0.13, -0.44, 0.24], [-0.35, 0.10, 0.90]],   // samlet foran brystet
  [0.86, [0.07, -0.26, 0.60], [0.00, 0.00, 1.00]],    // skyter fram igjen
];
const BEAT = { crawl: 1.25, breast: 1.45, tread: 2.6 }; // sekunder per tak

// En myk kurve gjennom stegene.
function along(steps, t, k, out) {
  let i = steps.length - 1;
  while (steps[i][0] > t) i--;
  const n = steps.length;
  const [a, b, c, d] = [-1, 0, 1, 2].map((j) => steps[(i + j + n) % n]);
  const end = i === n - 1 ? 1 : c[0];
  const u = (t - b[0]) / (end - b[0]);
  for (let j = 0; j < 3; j++) {
    const [p0, p1, p2, p3] = [a[k][j], b[k][j], c[k][j], d[k][j]];
    out.setComponent(j, 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u));
  }
  return out;
}

export class Strokes {
  constructor() {
    this.time = 0;    // hvor langt ut i taket, fra 0 til 1
    this.much = 0;    // 0 er i ro, 1 er full fart
    this.deep = 0;    // 0 er crawl, 1 er brysttak
    this.on = 0;      // glir inn og ut av vanlig stilling
    this.surge = 1;
    this.dips = null; // hånden som nettopp gikk i vannet
    this.at = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.to = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.v = new THREE.Vector3();
  }

  // speed er farten i meter i sekundet. pitch er hvor mye du ser opp eller ned, i radianer.
  update(delta, { swimming, under, speed, pitch = 0 }) {
    this.dips = null;
    this.on = clamp(this.on + (swimming ? delta * 3.5 : -delta * 5), 0, 1);
    if (!this.on) { this.surge = 1; return false; }
    this.much += ((swimming && speed > 0.3 ? 1 : 0) - this.much) * Math.min(1, delta * 5);
    this.deep += ((under ? 1 : 0) - this.deep) * Math.min(1, delta * 4);
    const beat = mix(BEAT.tread, mix(BEAT.crawl, BEAT.breast, this.deep), this.much);
    const before = this.time;
    this.time = (this.time + (delta / beat) * mix(1, clamp(speed / 1.4, 0.8, 1.6), this.much)) % 1;
    if (this.much > 0.6 && this.deep < 0.4) {
      if (this.time < before) this.dips = 'L';
      else if (before < 0.5 && this.time >= 0.5) this.dips = 'R';
    }
    // Farten kommer i rykk: mest mens armene drar.
    const pull = mix(0.10 * Math.cos(this.time * 4 * Math.PI - 1.9), 0.38 * Math.cos((this.time - 0.52) * 2 * Math.PI), this.deep);
    this.surge = 1 + this.much * pull;
    for (const [side, m] of [['L', 1], ['R', -1]]) {
      const { v } = this;
      const half = (this.time + (m > 0 ? 0 : 0.5)) % 1;
      const w = this.time * 2 * Math.PI;
      for (const [k, out, still] of [[1, this.at[side], [0.40 + 0.12 * Math.sin(w), -0.46 + 0.04 * Math.cos(2 * w), 0.34 + 0.06 * Math.cos(w)]], [2, this.to[side], [0.5, -0.45, 0.8]]]) {
        along(CRAWL, half, k, out).lerp(along(BREAST, this.time, k, v), this.deep);
        out.lerp(v.set(...still), 1 - this.much);
        out.x *= m;
        if (k === 1) out.y += 0.2;
        // Takene følger blikket når du dykker eller stiger.
        const [y, z] = [out.y, out.z];
        out.y = y * Math.cos(pitch) + z * Math.sin(pitch) - (k === 1 ? 0.2 : 0);
        out.z = z * Math.cos(pitch) - y * Math.sin(pitch);
      }
      this.to[side].normalize();
    }
    return true;
  }
}
