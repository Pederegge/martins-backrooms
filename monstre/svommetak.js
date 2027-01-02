// Armene til apen når du svømmer på skjerm: crawl i vannflaten, brysttak under vann, og rolige tak til siden når du ligger i ro.
// I brillene er det dine egne hender som svømmer, se take() i verden/armer.js.
import * as THREE from 'three';

const { lerp: mix, clamp } = THREE.MathUtils;

// Hvert steg: når i taket, hvor hånden er (ut til siden, opp og fram fra øynene, i meter), og hvor fingrene peker.
// Hele taket holder seg der du ser det: hånden legges i foran deg, drar under brystet, og kommer fram igjen med høy albue.
const CRAWL = [
  [0.00, [0.15, -0.16, 0.80], [-0.08, -0.20, 1.00]],  // strakt fram, på vei ned i vannet
  [0.12, [0.17, -0.25, 0.78], [-0.05, -0.45, 0.90]],  // glir og får tak
  [0.28, [0.20, -0.46, 0.56], [-0.15, -1.00, 0.35]],  // albuen blir høy, og hånden peker ned
  [0.44, [0.13, -0.56, 0.22], [-0.25, -1.00, 0.00]],  // drar inn under brystet
  [0.58, [0.26, -0.46, -0.10], [0.05, -0.80, -0.60]], // skyver ferdig ved hoften
  [0.70, [0.36, -0.16, 0.10], [-0.05, -0.90, 0.35]],  // albuen først opp av vannet
  [0.85, [0.27, 0.02, 0.50], [-0.15, -0.45, 0.90]],   // slapp hånd over vannet
];
const BREAST = [
  [0.00, [0.06, -0.25, 0.84], [0.00, -0.05, 1.00]],   // glir med armene strakt og hendene samlet
  [0.20, [0.08, -0.25, 0.83], [0.15, -0.05, 1.00]],
  [0.34, [0.33, -0.23, 0.74], [0.55, -0.20, 0.85]],   // håndflatene ut, og armene åpner seg
  [0.47, [0.50, -0.28, 0.56], [0.45, -0.75, 0.60]],   // helt ut, og hendene peker ned
  [0.58, [0.34, -0.38, 0.42], [-0.35, -0.70, 0.65]],  // feier inn under brystet
  [0.68, [0.10, -0.30, 0.42], [-0.35, 0.15, 0.95]],   // samlet under haka
  [0.84, [0.05, -0.25, 0.66], [0.00, 0.05, 1.00]],    // skyter fram igjen
];
const BEAT = { crawl: 1.5, breast: 1.75, tread: 2.6 }; // sekunder per tak
const FLUTTER = 3;    // så mange spark har beina per armtak i crawl, på hvert bein
const LIES = { tread: 0.3, crawl: 0.72, breast: 0.95 }; // hvor langt fram kroppen ligger, i radianer. I flaten er øynene over vannet, så der må hoftene ned i det
const TRAILS = 0.95;  // så langt strekkes lårene bakover når du svømmer
const ROLLS = 0.2;    // og så mye den ruller fra side til side i crawl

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
    this.lie = this.roll = 0; // hvor langt fram kroppen ligger, og hvor mye den ruller
    this.legs = { L: [0, 0], R: [0, 0] }; // lår og kne, i radianer
    this.at = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.to = { L: new THREE.Vector3(), R: new THREE.Vector3() };
    this.v = new THREE.Vector3();
  }

  // speed er farten i meter i sekundet. pitch er hvor mye du ser opp eller ned, i radianer.
  update(delta, { swimming, under, speed, pitch = 0 }) {
    this.dips = null;
    this.on = clamp(this.on + (swimming ? delta * 3.5 : -delta * 5), 0, 1);
    if (!this.on) { this.surge = 1; this.lie = this.roll = 0; for (const l of Object.values(this.legs)) l.fill(0); return false; }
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
    this.kick(pitch);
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

  // Kroppen ligger framover, og beina hjelper så vidt til: små spark i crawl, og ett rolig froskespark i brysttaket mens armene skyter fram.
  kick(pitch) {
    const { on, much, deep, time, legs } = this;
    const ease = on * on * (3 - 2 * on);
    this.lie = ease * clamp(mix(LIES.tread, mix(LIES.crawl, LIES.breast, deep), much) - pitch * 0.8, 0, 1.5);
    this.roll = ease * much * (1 - deep) * ROLLS * Math.sin(time * 2 * Math.PI - 0.5);
    const draws = bump(time, 0.46, 0.70, 0.90); // knærne trekkes opp, og så sparker han
    for (const [side, m] of [['L', 1], ['R', -1]]) {
      const w = Math.sin(time * 2 * Math.PI * FLUTTER + (m > 0 ? 0 : Math.PI));
      const idle = Math.sin(time * 2 * Math.PI + (m > 0 ? 0 : Math.PI));
      legs[side][0] = ease * mix(0.30 + 0.16 * idle, mix(0.2 * w, 0.95 * draws, deep) - TRAILS, much);
      legs[side][1] = ease * mix(0.45 - 0.16 * idle, mix(0.16 + 0.14 * w, 0.10 + 1.15 * draws, deep), much);
    }
  }
}

// Fra 0 opp til 1 og ned igjen: når den begynner, er på topp og er ferdig.
function bump(t, from, top, to) { return THREE.MathUtils.smoothstep(t, from, top) * (1 - THREE.MathUtils.smoothstep(t, top, to)); }
