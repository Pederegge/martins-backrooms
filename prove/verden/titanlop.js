// Løpet til titanen. Den er 26 meter, så hvert steg er langt og tungt, og begge føttene er i lufta et øyeblikk mellom hvert nedslag.
// Alle fotsporene er bestemt på forhånd, der foten får plass på bakken. En fot som står, flytter seg aldri.
import * as THREE from 'three';

const LONG = 10.4;          // meter fra et nedslag til det neste i fullt løp
const BEAT = 0.72;          // sekunder mellom dem
const SHORT = [7.4, 4.6, 2.2]; // de siste stegene, når den stanser
const WIDE = 1.35;          // så langt til siden for midten av kroppen føttene lander
const HIP = [12.25, 0.45];  // hoften over bakken i snitt, og hvor mye den går opp og ned
const LIFT = 4.6;           // så høyt går foten når den svinges fram
const DOWN = [0.34, 0.45];  // en fot står fra så lenge før hoften er over den, til så lenge etter, i steg
const { lerp: mix, smoothstep: smooth, clamp } = THREE.MathUtils;

export class Run {
  // way er stedene midten av kroppen går gjennom, { x, z }, og stops er sant når den skal stanse der veien slutter.
  // roads finner plass til foten, og onLand(sted) kalles når den treffer bakken.
  constructor({ way, stops = false, roads, topAt, onLand = () => {} }) {
    Object.assign(this, { topAt, onLand, stops });
    const curve = new THREE.CatmullRomCurve3(way.map(({ x, z }) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    this.curve = curve;
    this.whole = curve.getLength();
    const gaps = [];
    const tail = stops ? SHORT : [];
    const steady = this.whole - tail.reduce((sum, l) => sum + l, 0);
    const many = Math.max(1, Math.round(steady / LONG));
    for (let i = 0; i < many; i++) gaps.push(steady / many);
    gaps.push(...tail);
    // Hvor langt hoften er kommet når den er over hvert fotspor.
    this.far = [0];
    for (const l of gaps) this.far.push(this.far.at(-1) + l);
    this.gaps = gaps;
    this.last = gaps.length;
    this.prints = this.far.map((far, n) => this.print(far, n, roads));
    this.phase = 0.05;
    this.landed = 0;
    this.feet = { L: this.prints[0].clone(), R: this.prints[0].clone() };
    this.tilt = { L: 0, R: 0 };
    this.hip = new THREE.Vector3();
    this.pose = { much: 1, hip: this.hip, tilt: this.tilt };
    this.place();
  }

  get done() { return this.phase >= this.end; }

  // Stanser den, blir den stående med vekten mellom de to siste sporene.
  get end() { return this.stops ? this.last - 0.5 : this.last - 0.4; }

  middle(far) {
    const u = clamp(far / this.whole, 0, 1);
    const at = this.curve.getPointAt(u);
    const way = this.curve.getTangentAt(u);
    if (far < 0) at.addScaledVector(way, far);
    if (far > this.whole) at.addScaledVector(way, far - this.whole);
    return { at, way };
  }

  print(far, n, roads) {
    const { at, way } = this.middle(far);
    const s = n % 2 ? -WIDE : WIDE; // partall er venstre fot
    const [x, z] = [at.x + way.z * s, at.z - way.x * s];
    return roads?.foothold(x, z, this.topAt, 2.6) ?? new THREE.Vector3(x, this.topAt(x, z), z);
  }

  gap(n) { return this.gaps[clamp(n, 0, this.gaps.length - 1)]; }

  // Hvor langt hoften er kommet. Farten endrer seg mykt når stegene blir kortere.
  gone(phase) {
    const n = clamp(Math.floor(phase), 0, this.last - 1);
    const t = phase - n;
    const [a, b, c] = [this.gap(n - 1), this.gap(n), this.gap(n + 1)];
    if (t < 0 || t > 1) return this.far[n] + b * t;
    const [from, to] = [(a + b) / 2, (b + c) / 2];
    const [t2, t3] = [t * t, t * t * t];
    return this.far[n] + (t3 - 2 * t2 + t) * from + (3 * t2 - 2 * t3) * b + (t3 - t2) * to;
  }

  // Korte steg går den, og da står foten lenger.
  slow(n) { return 1 - smooth(this.gap(n), 3, 8); }

  update(delta) {
    const slow = this.stops ? smooth(this.phase, this.last - 3.2, this.last - 0.6) : 0;
    this.phase = Math.min(this.end, this.phase + delta / (BEAT * (1 + 0.55 * slow)));
    this.pose.much = 1 - 0.75 * slow;
    while (this.landed < this.last && this.phase > this.landed + 1 - DOWN[0] - 0.2 * this.slow(this.landed)) { this.landed++; this.onLand(this.prints[this.landed], this.landed); }
    this.place();
  }

  place() {
    const { phase } = this;
    const { at, way } = this.middle(this.gone(phase));
    this.heading = Math.atan2(way.x, way.z);
    // Lavest rett etter nedslaget, når benet tar imot vekten, og høyest i svevet.
    const ground = mix(...[0, 1].map((k) => this.prints[clamp(Math.floor(phase) + k, 0, this.last)].y), phase - Math.floor(phase));
    this.hip.copy(at).setY(ground + HIP[0] - HIP[1] * Math.cos((phase + 0.06) * Math.PI * 2));
    const now = Math.floor(phase + DOWN[0]);
    for (const [side, odd] of [['L', 0], ['R', 1]]) this.foot(side, now % 2 === odd ? now : now - 1);
  }

  // n er det siste sporet foten satte.
  foot(side, n) {
    const [foot, { phase }] = [this.feet[side], this];
    const [from, to] = [this.spot(n), this.spot(n + 2)];
    const up = n + DOWN[1] + 0.3 * this.slow(n);
    const down = n + 2 - DOWN[0] - 0.2 * this.slow(n + 1);
    if (phase <= up || n + 2 > this.last) {
      foot.copy(from);
      const early = smooth(phase, n - DOWN[0], n - DOWN[0] + 0.12);
      this.tilt[side] = n + 2 > this.last && this.stops ? 0 : -0.22 * (1 - early) + 0.8 * smooth(phase, n + 0.12, up); // hælen løftes før tærne slipper
      return;
    }
    const t = clamp((phase - up) / (down - up), 0, 1);
    const s = t * t * (3 - 2 * t);
    foot.lerpVectors(from, to, s);
    // Hælen slås opp bak, og så føres kneet fram.
    foot.y = mix(from.y, to.y, s) + LIFT * (1 - 0.6 * this.slow(n)) * Math.sin(Math.PI * t ** 0.78) ** 1.2;
    this.tilt[side] = mix(mix(0.8, 1.15, smooth(t, 0, 0.2)), -0.22, smooth(t, 0.25, 0.9));
  }

  spot(n) {
    if (n >= 0 && n <= this.last) return this.prints[n];
    const { at, way } = this.middle(n < 0 ? n * this.gap(0) : this.whole + (n - this.last) * this.gap(this.last));
    const s = n % 2 ? -WIDE : WIDE;
    return at.set(at.x + way.z * s, 0, at.z - way.x * s).setY(this.topAt(at.x, at.z));
  }
}
