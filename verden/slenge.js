// Tau, lianer og ringer man kan slenge seg i. Hold inne knappen på siden av kontrolleren for å gripe, og slipp for å fly videre.
// På skjerm griper man med mellomrom eller E: et kort trykk henger til neste trykk, og holder du inne, slipper du når du løfter fingeren. Kroppen henger i hånden som en pendel, og du får fart dit du ser.
import * as THREE from 'three';
import { fistAt } from '../monstre/kropp.js';
import * as look from './flater.js';

const GRAVITY = 9.8;
const REACH = 0.34;        // så nær tauet må hånden være for å få tak, i meter
const NEARLY = 0.8;        // og så nær på skjerm
const SOON = 0.4;          // og så langt utenfor det igjen sier skjermen hvilken tast du griper med
const TAPS = 0.3;          // sekunder. Slipper du tasten så fort etter grepet, henger du til neste trykk
const EARLY = 0.35;        // sekunder. Et trykk så mye før lianen er innen rekkevidde, teller likevel
const LEARNT = 10;         // så mange grep trenger man hjelpen på skjermen
const EAGER = 1.05;        // lianene i en rekke får du tak i så langt unna, for der svinger den neste mot deg
const COMES = 2.4;         // og så fort gjør den det
const PASSED = 1.2;        // så lenge kommer ikke den du slapp, deg i møte igjen, i sekunder
const EDGE = 0.4;          // så langt fra kanten av et dekk du er på vei opp på, går du rett opp, i meter
const APART = [3.4, 8.2];  // henger to lianer så langt fra hverandre, kan du svinge fra den ene til den andre
const AHEAD = [0.72, 0.9]; // så rett mot den må du se, når du henger i en og når du ikke gjør det
const GRIP = 5.2;          // så langt nede henger du best i dem, og hånden glir rolig dit
const CARRY = [3.4, 4.8];  // farten du har med deg over i den neste, minst og mest
const PUMP = 2.8;          // så mye fart du får dit du ser, i meter i sekundet for hvert sekund
const HOIST = 1.4;         // farten når et tau med hoist drar deg opp, i meter i sekundet
const HIGHEST = 0.5;       // så høyt opp svinger du av deg selv, som en del av lengden på tauet
const DRAG = 0.1;          // så mye av farten du mister i lufta
const FLING = 1.12;        // farten du har med deg når du slipper
const HOP = 1.3;           // og det lille ekstra oppover
const TRAILS = 0.05;      // så langt slenger kroppen etter, i meter for hver meter i sekundet
const SPRING = [60, 5.5]; // hvor stiv den er, og hvor fort den faller til ro
const BENDS = 0.22;       // så mye lengre er armen enn den må der svingen snur, så albuen bøyer seg
const WRIST = 0.16;       // så mye vipper håndleddet da, i radianer
const LOOSENS = 0.2;      // og så mye løsner fingrene
const LATE = 0.2;          // slipper du så mye for sent, i sekunder, får du likevel den beste farten du hadde
const PULL = 0.55;         // så mye av rykket i armen som blir med når du slipper
const SWIFT = 8;           // fortere enn dette slenger du deg aldri
const AGAIN = 0.35;        // sekunder før den samme hånden kan ta det samme tauet igjen
const SETTLE = 2.5;        // sekunder før et tau du slapp, henger som før
const RAIL = 4.6;          // farten på en ring som går langs en skinne
const SPIN = 1.95;         // så fort går tauene som snurrer på det meste, i radianer i sekundet. Det er en runde på drøyt tre sekunder
const WIND_UP = 0.42;      // og så mye fortere går det for hvert sekund du henger i dem
const TILT = 1.0;          // så langt ut står tauene da, i radianer
const HURLED = 11;         // farten du kan ha når du slipper et av dem
const TIP = 2.4;           // så nær må du være før du får vite hvordan man griper
const HAND = [0.42, 0.34]; // på skjerm: så langt foran og over øynene er hånden

// Slik henger lianene. Hver er delt i ledd som henger litt etter, så den bøyer seg når den svinger og smeller etter når du slipper.
const JOINTS = 11;
const STIFF = [170, 75];   // så hardt dras leddene tilbake dit de skal, øverst og ytterst
const LAG = 4.5;           // og så mye bremser lufta dem
const TAUT = 210;          // stykket mellom festet og hånden din er strammere
const WAVE = 14;           // så fort går en bølge langs stykket du henger i, i meter i sekundet. Saktere gir mer buk i svingen
const AIR = [0.7, 0.16];  // og så mye bremser lufta en liane som får bevege seg fritt: jevnt, og mer jo fortere den går
const SNAPS = 14;          // så fort smekker lianen inn i hånden når du griper, i meter i sekundet
const ARCS = 0.86;         // hvor mye den kan bøye seg på et sted. 1 er helt stiv
const MEETS = 34;          // så ivrig svinger den neste i rekka mot deg
const RECOILS = 3.2;       // og så hardt spretter den opp når du slipper
const SLENDER = 0.52;      // så tynne er lianene i forhold til tauene, så neven når rundt
const DETAIL = 20;         // nærmere enn dette tegnes de med blader og tvinnet bark, i meter
const GONE = 40;           // og lianene i den store jungelen tegnes ikke lenger unna enn dette
const CHAINS = 16;         // kjettingene inne i gangene og på romskipet henger bak vegger, og tegnes ikke lenger unna enn dette
const TIPS = 28;           // tuppene er så små at de ikke synes lenger unna enn dette
const CLOSE = 9;           // men aldri flere enn så mange

const WIND = 'orevind';      // sløyfa som brukes til lufta forbi ørene

const clamp = THREE.MathUtils.clamp;
const smooth = THREE.MathUtils.smoothstep;
const hand = new THREE.Vector3();
const spot = new THREE.Vector3();
const out = new THREE.Vector3();
const move = new THREE.Vector3();
const flat = new THREE.Vector3();
const side = new THREE.Vector3();
const lean = new THREE.Vector3();
let known = false; // du har fått det til én gang

// En kjetting av ordentlige ledd, annethvert på tvers. Den er én høy langs y, og bredden er 1, så den bøyer seg som tauet.
function chain(count = 56) {
  const links = [];
  for (let i = 0; i < count; i++) {
    const link = new THREE.TorusGeometry(1, 0.32, 5, 9);
    const at = link.attributes.position;
    for (let k = 0; k < at.count; k++) at.setY(k, (i + 0.5 + at.getY(k) * 0.5) / count);
    if (i % 2) link.rotateY(Math.PI / 2);
    links.push(link);
  }
  return look.join(links);
}

// Lufta forbi ørene når du slenger deg. Den stiger med farten og dør ut når du lander.
class Rush {
  update(game, delta, speed, side) {
    const { sound } = game;
    const much = smooth(speed, 2.2, SWIFT);
    this.level = (this.level ?? 0) + (much - (this.level ?? 0)) * Math.min(1, delta * (much > (this.level ?? 0) ? 6 : 3.5));
    // Et svakt sus i hånden du henger i, sterkest nederst i svingen der det går fortest.
    this.beat = (this.beat ?? 0) - delta;
    if (side && much > 0.1 && this.beat < 0) { this.beat = 0.07; game.shudder?.(0.05 + 0.22 * much * much, 30, side); }
    if (!sound) return;
    if (this.sound !== sound) { this.held?.stop(); this.held = null; this.sound = sound; }
    if (this.level < 0.02) { if (this.held && (this.quiet = (this.quiet ?? 0) + delta) > 2) { this.held.stop(); this.held = null; } if (this.held) this.held.set({ level: 0 }); return; }
    this.quiet = 0;
    const ahead = [game.head.x + game.forward.x * 0.7, game.head.y + 0.1, game.head.z + game.forward.z * 0.7];
    this.held ??= sound.hold(WIND, ahead, { reach: 3 });
    this.held.set({ level: 0.75 * this.level ** 1.4, rate: 0.85 + 0.35 * this.level, at: ahead });
  }

  stop() { this.held?.stop(); this.held = null; }
}

// Barken er to strenger tvunnet om hverandre. Bladene er små ruter med spissen ned, og leaf er [ut fra barken, til siden, nedover, 1].
function vine(sides, rows, leaves) {
  const [position, leaf, index] = [[], [], []];
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    position.push(Math.cos(a), 1 - j / rows, Math.sin(a));
    leaf.push(0, 0, 0, 0);
    if (i < sides && j < rows) { const k = j * (sides + 1) + i; index.push(k, k + sides + 1, k + 1, k + 1, k + sides + 1, k + sides + 2); }
  }
  for (let n = 0; n < leaves; n++) {
    const a = n * 2.4;
    const size = 0.7 + 0.5 * ((n * 0.618) % 1);
    const first = position.length / 3;
    for (const [far, side, down] of [[0, 0, 0], [0.45, -0.24, 0.06], [0.5, 0, 0.16], [0.45, 0.24, 0.06], [1.15, 0, 0.6]]) {
      position.push(Math.cos(a), 1 - (n + 0.6) / (leaves + 0.6), Math.sin(a));
      leaf.push(far * size, side * size, down * size, 1);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3, first + 1, first + 4, first + 2, first + 2, first + 4, first + 3); // brettet langs midten
  }
  const g = new THREE.BufferGeometry().setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('leaf', new THREE.Float32BufferAttribute(leaf, 4));
  return g;
}

// Tuppen på en liane: en liten krøll med tre blader, i stedet for en knute.
export function curl() {
  const path = new THREE.CatmullRomCurve3([[0, 0.05, 0], [0, -0.05, 0], [0.035, -0.11, 0.01], [0.085, -0.1, 0.02], [0.085, -0.055, 0.025], [0.05, -0.05, 0.03]].map((p) => new THREE.Vector3(...p)));
  const stem = new THREE.TubeGeometry(path, 12, 0.014, 5).toNonIndexed();
  const [at, normal, uv, tint] = [[...stem.attributes.position.array], [...stem.attributes.normal.array], [...stem.attributes.uv.array].map((v) => v * 0.3), []];
  for (let i = 0; i < at.length; i += 3) tint.push(0.5, 0.72, 0.34);
  for (let n = 0; n < 3; n++) {
    const [c, s] = [Math.cos(n * 2.1 + 0.4), Math.sin(n * 2.1 + 0.4)];
    const [a, b, d, e] = [[0, 0, 0], [0.07, -0.02, -0.04], [0.07, -0.02, 0.04], [0.15, -0.09, 0]].map(([x, y, z]) => [x * c - z * s, y, x * s + z * c]);
    for (const p of [a, b, d, d, b, e]) { at.push(...p); normal.push(0, 1, 0); uv.push(p[0], p[2]); tint.push(...LEAF); }
  }
  const g = new THREE.BufferGeometry();
  for (const [name, list, size] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['tint', tint, 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, size));
  return g.setIndex([...Array(at.length / 3).keys()]);
}

const LEAF = [0.62, 1.5, 0.3];

// Tauene tegnes i én omgang, som myke buer gjennom leddene sine.
function ropes(material, count, base, { links = false } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  for (const [name, a] of Object.entries(base.attributes)) if (name !== 'uv') g.setAttribute(name, a);
  for (const name of [...Array.from({ length: JOINTS }, (_, i) => `j${i}`), 'kind']) g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage));
  g.instanceCount = 0;
  // Materialene inne og ute heter det samme på hver sin måte.
  const inside = Boolean(material.uniforms.uColour);
  const [names, give] = inside
    ? ['varying vec3 vNormal2, vWorld, vAt, vOwn;', 'vNormal2 = vOwn = vN; vWorld = vP; vAt = vec3(position.x * 0.1, far, position.z * 0.1);']
    : ['varying vec3 vN, vP, vTint; varying vec2 vUv;', 'vTint = colour; vUv = vec2(ang * 0.08, far * 0.8);'];
  material.vertexShader = /* glsl */`
    attribute vec4 ${Array.from({ length: JOINTS }, (_, i) => `j${i}`).join(', ')}, kind; ${links ? '' : 'attribute vec4 leaf;'} ${names}
    void main() {
      ${inside ? 'vec3 vN, vP;' : ''}
      vec4 J[${JOINTS}] = vec4[${JOINTS}](${Array.from({ length: JOINTS }, (_, i) => `j${i}`).join(', ')});
      float s = (1.0 - position.y) * ${(JOINTS - 1).toFixed(1)}; // 0 ved festet
      int i = int(min(s, ${(JOINTS - 2).toFixed(1)}));
      float f = s - float(i), far = mix(J[i].w, J[i + 1].w, f), ang = atan(position.z, position.x);
      vec3 b = J[i].xyz, c = J[i + 1].xyz;
      vec3 a = i > 0 ? J[i - 1].xyz : 2.0 * b - c, d = i < ${JOINTS - 2} ? J[i + 2].xyz : 2.0 * c - b;
      // Leddene står ikke like tett, så buen måles etter lengden mellom dem.
      float ab = max(length(b - a), 0.001), bc = max(length(c - b), 0.001), cd = max(length(d - c), 0.001);
      vec3 mb = mix((b - a) / ab, (c - b) / bc, ab / (ab + bc)) * bc, mc = mix((c - b) / bc, (d - c) / cd, bc / (bc + cd)) * bc;
      float f2 = f * f, f3 = f2 * f;
      vec3 mid = (2.0 * f3 - 3.0 * f2 + 1.0) * b + (f3 - 2.0 * f2 + f) * mb + (3.0 * f2 - 2.0 * f3) * c + (f3 - f2) * mc;
      vec3 way = normalize((6.0 * f2 - 6.0 * f) * (b - c) + (3.0 * f2 - 4.0 * f + 1.0) * mb + (3.0 * f2 - 2.0 * f) * mc + vec3(0.0, -0.0001, 0.0));
      vec3 u = normalize(cross(way, vec3(0.31, 0.02, 0.95))), w = cross(way, u);
      vec3 colour = vec3(1.0);
      vN = u * position.x + w * position.z;
      ${links ? 'vP = mid + vN * kind.x; vN = u * normal.x + w * normal.z - way * normal.y;' : /* glsl */`
      float twist = cos(ang * 2.0 - far * 17.0 - kind.y), green = kind.z * (0.7 + 0.3 * sin(far * 1.9 + kind.y * 3.0));
      vP = mid + vN * kind.x * (1.0 + 0.24 * twist + 0.1 * sin(far * 9.0 + kind.y));
      vN = normalize(vN + 0.5 * sin(ang * 2.0 - far * 17.0 - kind.y) * cross(way, vN));
      colour = mix(vec3(1.0), vec3(0.56, 1.05, 0.32), green) * (1.12 + 0.34 * twist);
      if (leaf.w > 0.5) {
        // Bladene helt inntil øynene trekker seg sammen, så du ser ut.
        float size = 0.17 * kind.z * smoothstep(0.35, 1.2, distance(mid, cameraPosition));
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), vN) + vec3(0.001, 0.0, 0.0));
        vP = mid + vN * (kind.x + leaf.x * size) + side * leaf.y * size - vec3(0.0, leaf.z * size, 0.0);
        vN = normalize(vN * 0.5 + vec3(0.0, 0.9, 0.0));
        colour = vec3(${LEAF.join(', ')}) * (1.0 + 0.5 * leaf.x + 1.2 * abs(leaf.y));
      }`}
      ${give}
      gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
    }`;
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  return mesh;
}

// Kjettingen og ringen inne i gangene og på romskipet, i det samme lyset som tingene der.
export function indoors(light = [0.42, 0.44, 0.42]) {
  const material = look.prop('#9a938a', { light, shine: 0.9 });
  material.vertexShader = /* glsl */`
    attribute vec4 place, turn; varying vec3 vNormal2, vWorld, vAt, vOwn;
    vec3 spin(vec3 p) { return p + 2.0 * cross(turn.xyz, cross(turn.xyz, p) + turn.w * p); }
    void main() {
      vAt = position; vOwn = normal; vNormal2 = spin(normal); vWorld = spin(position) + place.xyz;
      gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
    }`;
  return { links: true, rope: look.prop('#8a8078', { light, shine: 0.9 }), grip: { geometry: new THREE.TorusGeometry(0.13, 0.028, 8, 18).translate(0, -0.1, 0), material } };
}

// Masta tauene snurrer rundt. Den får fart når noen henger i et av tauene, og stanser rolig igjen med et tau inn mot brygga.
class Wheel {
  constructor({ many }) { Object.assign(this, { many, angle: Math.PI, speed: 0 }); }

  update(delta, ridden) {
    if (ridden) this.speed = Math.min(SPIN, this.speed + WIND_UP * delta);
    else {
      this.speed *= Math.exp(-0.45 * delta);
      const part = (Math.PI * 2) / this.many;
      const off = ((((this.angle - Math.PI) % part) + part) % part);
      if (this.speed < 0.3) this.speed = off < 0.02 || off > part - 0.02 ? 0 : Math.max(0.08, Math.min(0.3, (part - off) * 0.6));
    }
    this.angle += this.speed * delta;
  }

  // Hvor skrått tauene står. De løfter seg mykt når farten kommer.
  get tilt() { return TILT * smooth(this.speed, 0.15, SPIN); }
}

export class Slings {
  // list er tauene: { x, y, z, long, wide, way, phase, thick, rail }. x, y og z er festet, og long er lengden, alt i meter.
  // wide er hvor langt til hver side det svinger av seg selv, way er veien som [x, z], og phase når på runden det begynner.
  // rail er stedet festet går til når noen henger i det, som [x, y, z], og toss er farten du får med deg når du slipper der.
  // lift og land er en liane som drar deg opp til et dekk og setter deg av, og carry er farten. lean er hvor langt ut til siden tauet henger klart.
  // line er nummeret i en rekke lianer man svinger seg langs, med ett tall hoppet over der det er noe å lande på imellom. meet er hvor langt den neste svinger ut for å møte deg, og land er stedet du kommer til når du slipper: { x, z, top }.
  // wheel er en mast tauene snurrer rundt: { arm, many }, og turn er hvor på runden. Med arm er det selve armen, og den holder man ikke i.
  // hoist er hvor langt tauet drar deg opp når du griper det fra bakken, i meter, og pump er farten du får dit du ser, i stedet for den vanlige.
  // rope er materialet på tauene, links gjør dem til kjettinger, og leafy er hvor grønne og bladrike de er, fra 0 til 1. grip er det man holder i nederst: { geometry, material }.
  constructor(game, group, list, { rope, grip = null, links = false, leafy = 0, grabbed = null, lands = null }) {
    this.game = game;
    this.links = links;
    this.grabbed = grabbed; // det som drysser når du griper, kalles med stedet og tauet
    this.rush = new Rush();
    this.time = 0;
    this.up = new THREE.Vector3();
    this.soft = { at: new THREE.Vector3(), speed: new THREE.Vector3(), loose: 0 };
    this.held = null;     // det du henger i nå: { sling, side, long, speed }
    this.hands = { L: {}, R: {} };
    this.list = list.map((s) => ({
      wide: 0, way: [0, 1], phase: 0, thick: 0.035, ...s,
      home: new THREE.Vector3(s.x, s.y, s.z), top: new THREE.Vector3(s.x, s.y, s.z), end: new THREE.Vector3(s.x, s.y - s.long, s.z), speed: new THREE.Vector3(), free: SETTLE, gone: 0,
      ...(s.rail && { rail: new THREE.Vector3(...s.rail) }),
    }));
    this.wheels = new Map();
    for (const s of this.list) if (s.wheel && !this.wheels.has(s.wheel)) this.wheels.set(s.wheel, new Wheel(s.wheel));
    this.list.forEach((s, i) => {
      s.joints = Array.from({ length: JOINTS }, () => ({ at: new THREE.Vector3(), speed: new THREE.Vector3(), was: new THREE.Vector3(), down: 0 }));
      s.seed = i * 2.17;
      if (leafy && !s.arm) s.thick *= SLENDER;
      s.leafy = s.arm || s.rail || s.wheel || s.lean ? 0.35 * leafy * Number(!s.arm) : leafy;
    });
    // Lianene som henger slik at du kan svinge fra den ene til den andre. lands er stedene du kan slippe deg ned på: { x0, x1, z0, z1, h0 }.
    this.lands = lands;
    this.next = null;     // den du er på vei til nå, som svinger deg i møte
    if (lands) for (const s of this.list) s.others = this.chains(s) ? this.list.filter((o) => o !== s && this.chains(o) && Math.abs(o.y - s.y) < 2.8 && flat.set(o.x - s.x, 0, o.z - s.z).length() < APART[1] && flat.length() > APART[0]) : [];
    const count = this.list.length;
    this.near = ropes(rope, count, links ? chain() : vine(6, 40, leafy ? 40 : 0), { links });
    this.far = links ? null : ropes(rope, count, vine(4, 10, 0)); // langt unna holder det med en enkel strek
    this.mesh = new THREE.Group().add(this.near);
    if (this.far) this.mesh.add(this.far);
    group.add(this.mesh);
    if (grip) {
      const g = new THREE.InstancedBufferGeometry();
      g.index = grip.geometry.index;
      for (const [name, a] of Object.entries(grip.geometry.attributes)) g.setAttribute(name, a);
      g.setAttribute('place', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4));
      g.setAttribute('turn', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length * 4), 4));
      g.setAttribute('tone', new THREE.InstancedBufferAttribute(new Float32Array(this.list.length).fill(1), 1));
      g.instanceCount = this.list.length;
      this.grips = new THREE.Mesh(g, grip.material);
      this.grips.frustumCulled = false;
      group.add(this.grips);
    }
    this.draw();
  }

  get hanging() { return Boolean(this.held); }

  // Veien opp langs tauet du henger i.
  // up er veien tauet går oppover, sway er hvor langt kroppen henger etter, og loose er 1 der svingen snur og 0 der den er raskest.
  get pull() { return this.held && this.knee ? { up: this.up.copy(this.held.sling.top).sub(this.knee).normalize(), speed: this.held.speed, sway: this.soft.at, loose: this.soft.loose, side: this.held.side } : null; }

  // Det myke i kroppen: en fjær som slenger etter farten, og litt forbi når den snur.
  give() {
    const { soft: sway, held } = this;
    const passed = clamp(this.time - (sway.time ?? this.time), 0, 0.1);
    sway.time = this.time;
    if (sway.held !== held) { sway.held = held; sway.at.set(0, 0, 0); sway.speed.set(0, 0, 0); sway.loose = 0; }
    const steps = Math.ceil(passed / 0.014);
    for (let k = 0; k < steps; k++) {
      const d = passed / steps;
      sway.speed.addScaledVector(spot.copy(held.speed).multiplyScalar(-TRAILS).sub(sway.at), SPRING[0] * d).multiplyScalar(Math.exp(-SPRING[1] * d));
      sway.at.addScaledVector(sway.speed, d);
    }
    sway.at.clampLength(0, 0.45);
    sway.loose += (1 - smooth(held.speed.length(), 0.6, 4) - sway.loose) * (1 - Math.exp(-6 * passed));
  }

  // Der enden på tauet er når ingen holder i det.
  rest(s, into) {
    if (s.wheel) { const { tilt } = this.wheels.get(s.wheel); return this.spoke(s, s.arm ? 0 : Math.sin(tilt) * s.long, s.arm ? 0.3 : Math.cos(tilt) * s.long, into); }
    if (s.lean) return into.set(s.top.x + s.lean[0], s.top.y - Math.sqrt(s.long * s.long - s.lean[0] ** 2 - s.lean[1] ** 2), s.top.z + s.lean[1]);
    const off = s.wide * Math.sin(this.time * Math.sqrt(GRAVITY / s.long) + s.phase);
    return into.set(s.top.x + s.way[0] * off, s.top.y - Math.sqrt(Math.max(0, s.long * s.long - off * off)), s.top.z + s.way[1] * off);
  }

  // Et sted på et av tauene som snurrer: så langt utenfor armen det er festet i, og så langt under den.
  spoke(s, out, down, into) {
    const a = this.wheels.get(s.wheel).angle + s.turn;
    const far = s.wheel.arm + out;
    return into.set(s.home.x + Math.cos(a) * far, s.home.y - down, s.home.z + Math.sin(a) * far);
  }

  // Tauene lever sitt eget liv når ingen holder i dem.
  sway(delta) {
    this.time += delta;
    if (this.lands) this.choose();
    for (const [key, wheel] of this.wheels) wheel.update(delta, this.held?.sling.wheel === key);
    for (const s of this.list) {
      if (s.wheel && !s.arm) this.spoke(s, 0, 0.3, s.top);
      if (this.held?.sling === s) continue;
      if (s.rail) s.top.lerp(s.home, s.gone > 1.5 ? 1 - Math.exp(-1.6 * delta) : 0);
      s.gone += delta;
      if (s.others) s.near = (s.near ?? 0) + (Number(this.next === s) - (s.near ?? 0)) * (1 - Math.exp(-COMES * delta));
      if (s.lively && this.hangs(s)) continue; // den henger av seg selv, i dangle()
      this.rest(s, spot);
      if (s.free >= SETTLE || s.arm) { s.end.copy(spot); continue; }
      s.free += delta;
      s.speed.y -= GRAVITY * delta;
      s.speed.multiplyScalar(Math.exp(-0.7 * delta));
      s.end.addScaledVector(s.speed, delta);
      out.copy(s.end).sub(s.top);
      if (out.length() > s.long) {
        out.normalize();
        s.end.copy(s.top).addScaledVector(out, s.long);
        s.speed.addScaledVector(out, -Math.max(0, s.speed.dot(out)));
      }
      s.end.lerp(spot, smooth(s.free, 0.4, SETTLE));
    }
  }

  // Kan denne være med i en rekke?
  chains(s) { return this.hangs(s) && !s.rail && s.long > 4; }

  // Velger den neste lianen: den du ser mot. Den svinger deg i møte, enten du henger i en annen, er i lufta eller strekker hånden ut etter den.
  choose() {
    const { held, game, next: was } = this;
    const { head, forward } = game;
    this.next = null;
    const from = held ? held.sling : head;
    const level = Math.hypot(forward.x, forward.z);
    if (level < 0.3 || (held && !held.sling.others?.length)) return;
    const falls = !game.inVR || game.arms.flung;
    const hands = game.inVR && !held && !falls ? game.hands() : null;
    if (hands && !['L', 'R'].some((k) => hands[k]?.position.y > head.y - 0.05)) return;
    let best = 0;
    for (const s of held ? held.sling.others : this.list) {
      if (!held && (!s.others || !this.chains(s) || head.y > s.y - 2.2 || head.y < s.y - s.long - 0.9)) continue;
      const [x, z] = [s.x - from.x, s.z - from.z];
      const far = Math.hypot(x, z);
      if (!held && (far < 0.9 || far > 6.5 || (this.let?.sling === s && this.time - this.let.done < PASSED))) continue;
      const along = (x * forward.x + z * forward.z) / (far * level);
      const worth = along - 0.02 * far + (s === was ? 0.12 : 0);
      if (along < (held ? AHEAD[0] : AHEAD[1]) || worth <= best) continue;
      best = worth;
      this.next = s;
      (s.to ??= [0, 0]).splice(0, 2, x / far, z / far);
      s.meet = held ? clamp(far - 3.4, 0, 3.2) : clamp(far - 0.6, 0, 2.8);
    }
  }


  // På vei fram mot den neste i rekka. Da er den ledige hånden ute etter den, og ikke lianen du alt henger i.
  onward() {
    const { held, next } = this;
    return Boolean(held && next) && held.speed.x * next.to[0] + held.speed.z * next.to[1] > 0.5;
  }


  // Så langt unna får hånden tak i denne. Det er bare den neste som kommer deg i møte.
  // På skjerm ser du ikke hånden før den griper, så der holder det å være nær nok.
  reach(s) { return s === this.next ? EAGER : this.game.inVR ? REACH : NEARLY; }

  // Tauet hånden er inntil, og hvor langt nede på det.
  find(at, but = null, more = 0) {
    let best = null;
    for (const s of this.list) {
      if (s === but || s.arm) continue;
      if (s.lively && this.hangs(s)) {
        const reach = this.reach(s) + more;
        for (let i = 1; i < JOINTS; i++) {
          const [a, b] = [s.joints[i - 1], s.joints[i]];
          out.copy(b.at).sub(a.at);
          const t = clamp(spot.copy(at).sub(a.at).dot(out) / Math.max(1e-6, out.lengthSq()), i === 1 ? 0.6 : 0, 1);
          const far = spot.copy(a.at).addScaledVector(out, t).distanceTo(at);
          if (far < reach && far < (best?.far ?? Infinity)) best = { sling: s, far, long: a.down + t * (b.down - a.down) };
        }
        continue;
      }
      out.copy(s.end).sub(s.top);
      const long = out.length();
      const down = clamp(spot.copy(at).sub(s.top).dot(out) / (long * long), 0.12, 1);
      const far = spot.copy(s.top).addScaledVector(out, down).distanceTo(at);
      if (far < this.reach(s) + more && far < (best?.far ?? Infinity)) best = { sling: s, far, long: down * long };
    }
    return best;
  }

  // Hendene og om de griper, akkurat nå.
  *grasping() {
    const { game } = this;
    if (game.inVR) {
      const hands = game.hands();
      for (const side of ['L', 'R']) yield [side, hands[side]?.position ?? null, game.holding(side)];
      return;
    }
    const level = Math.hypot(game.forward.x, game.forward.z) || 1;
    hand.copy(game.head);
    hand.x += (game.forward.x / level) * HAND[0];
    hand.z += (game.forward.z / level) * HAND[0];
    hand.y += HAND[1];
    yield ['R', hand, this.clings()];
  }

  // E er også slag, kast og mat. Den griper bare når du er i lufta eller ikke har sverd, og ikke holder noe annet.
  get handy() { const { game } = this; return !game.loose?.held && (game.gait.airborne || !(game.sword?.owned && game.sword.root.visible)); }

  // Skal hånden holde på skjerm? Et kort trykk henger til neste trykk. Holder du tasten inne, slipper du når du løfter fingeren.
  clings() {
    const { game: { keys }, held, time } = this;
    const down = keys.has('KeyV') || keys.has('Grab') || (keys.has('KeyE') && this.handy);
    const fresh = down && !this.was;
    this.was = down;
    if (!held) {
      this.latched = false;
      if (fresh) this.wants = time + EARLY;
      return down || time < (this.wants ?? 0);
    }
    this.wants = 0;
    if (this.latched) return !fresh;
    if (!down && held.gone < TAPS) this.latched = true;
    return down || this.latched;
  }

  // Tar lianen E-trykket, i stedet for sverdet eller det du kan kaste?
  claims() {
    if (this.game.inVR || this.quiet) return false;
    if (this.held) return this.latched && this.handy;
    return this.handy && Boolean(this.offer);
  }

  // Det skjermen skal si om tasten akkurat nå, se skjermsikte.js.
  get advice() {
    if (this.quiet || this.game.inVR || (this.grabs ?? 0) > LEARNT) return null;
    if (this.held) return this.held.gone < 0.7 ? null : this.latched ? 'Press to fly' : 'Let go to fly';
    return this.offer ? 'Grab' : null;
  }

  // Svarer med hvor kroppen skal flyttes, eller null når du ikke henger i noe.
  update(delta, still) {
    const { game } = this;
    const { velocity, flung } = game.arms;
    this.rush.update(game, delta, still ? 0 : this.held ? this.held.speed.length() : flung ? Math.hypot(velocity.x, velocity.y, velocity.z) : 0, this.held?.side);
    this.quiet = still;
    if (still) { this.drop(false); this.offer = null; return null; }
    this.sway(delta);
    if (this.goal) this.rise();
    let active = null;
    for (const [side, at, grips] of this.grasping()) {
      const h = this.hands[side];
      h.wait = Math.max(0, (h.wait ?? 0) - delta);
      if (!at || !grips) {
        if (this.held?.side === side) { this.other(side); }
        h.sling = null;
        h.at = null;
        continue;
      }
      if (!h.sling) {
        const found = this.find(at, h.wait > 0 ? h.last : this.onward() ? this.held.sling : null);
        if (found) this.grab(side, found, at);
      }
      if (this.held?.side === side) active = at.clone();
    }
    if (!game.inVR) this.offer = this.held ? null : this.find(hand, this.hands.R.wait > 0 ? this.hands.R.last : null, SOON);
    if (!this.held || !active) { this.hint(); return null; }
    return this.swing(delta, active);
  }

  grab(side, { sling, long }, at) {
    const { game } = this;
    const h = this.hands[side];
    Object.assign(h, { sling, last: sling, long });
    const speed = this.held?.speed ?? new THREE.Vector3(game.arms.velocity.x, game.inVR ? game.arms.velocity.y : -(game.fallSpeed || 0), game.arms.velocity.z);
    if (!this.held && !game.inVR && game.gliding) { speed.x += game.gliding.x; speed.z += game.gliding.z; }
    if (!this.held && !game.inVR) { const k = game.gliding ? 0.5 : 1; speed.x += k * game.gait.x; speed.z += k * game.gait.z; } // løper du inn i et tau, svinger det
    if (this.held && this.held.sling !== sling) this.leave(this.held.sling);
    this.held = { sling, side, long: Math.max(0.2, Math.min(long, sling.long)), speed: speed.clampLength(0, SWIFT), arm: new THREE.Vector3(), from: at.clone().sub(game.head), gone: 0 };
    this.grabs = (this.grabs ?? 0) + 1;
    this.held.deep = sling === this.next;
    if (this.held.deep) this.carry(at);
    known = true;
    const hard = smooth(speed.length(), 1, SWIFT); // jo fortere du kommer, jo hardere rykker det
    game.sound?.from(this.links ? 'kjetting' : 'liane-grep', at.toArray(), this.links ? { level: 0.45 + 0.4 * hard, rate: 1.15, reach: 2 } : { level: 0.75 + 0.45 * hard, rate: 0.93 + 0.14 * Math.random(), reach: 2 });
    this.grabbed?.(at, sling, hard);
    game.shudder?.(0.45 + 0.4 * hard, 45 + 60 * hard, side);
  }

  // I en rekke går farten videre inn i den nye lianen, i stedet for å bli borte i rykket.
  carry(at) {
    const { game, held, held: { sling, speed } } = this;
    const [x, z] = sling.to; // veien du kom
    if (speed.x * x + speed.z * z < -0.5 || game.forward.x * x + game.forward.z * z < 0.2) return;
    out.copy(at).sub(sling.top);
    held.long = clamp(out.length(), 0.2, sling.long);
    out.normalize();
    const along = x * out.x + z * out.z;
    const fast = clamp(speed.length(), ...CARRY);
    speed.set(x, 0, z).addScaledVector(out, -along).normalize().multiplyScalar(fast);
  }

  // Slipper du med fart mot en grein eller et dekk, og ingen liane er nærmere, bærer farten akkurat fram dit.
  toward(reach) {
    const { game, game: { head, forward }, let: { speed } } = this;
    const level = Math.hypot(forward.x, forward.z);
    if (level < 0.3) return false;
    const [fx, fz] = [forward.x / level, forward.z / level];
    if (speed.x * fx + speed.z * fz < 0.8) return false;
    const base = game.baseAt(head.x, head.z) - game.bane.groundAt(head.x, head.z); // øynene er ikke alltid like høyt over beina
    const most = Math.max(6.4, 1.1 * speed.length()); // så fort oppover kan farten din snus
    const above = Math.min(3.6, (most * most) / (2 * GRAVITY) - 0.3);
    let [best, land] = [0, null];
    for (const p of this.lands) {
      const inner = (lo, hi, at) => clamp(at, Math.min(lo + 0.5, (lo + hi) / 2), Math.max(hi - 0.5, (lo + hi) / 2));
      const [x, z] = [inner(p.x0, p.x1, head.x + fx * 0.8), inner(p.z0, p.z1, head.z + fz * 0.8)];
      const [dx, dz] = [x - head.x, z - head.z];
      const far = Math.hypot(dx, dz);
      const rise = p.h0 + base - game.low;
      if (far > reach || far < 0.2 || rise > above || rise < -5) continue;
      const along = (dx * fx + dz * fz) / far;
      const worth = along - 0.03 * far + 0.06 * rise; // helst det høyeste
      if (along > (far < 1.8 ? 0.3 : 0.86) && worth > best) [best, land] = [worth, { dx, dz, far, rise, h: p.h0 + base }];
    }
    if (!land) return false;
    const { dx, dz, far, rise } = land;
    const up = clamp(speed.y, Math.sqrt(2 * GRAVITY * Math.max(0.25, rise + 0.45)), most);
    const time = (up + Math.sqrt(Math.max(0, up * up - 2 * GRAVITY * rise))) / GRAVITY;
    const fast = Math.min(6.5, far / time);
    speed.set((dx / far) * fast, up, (dz / far) * fast);
    game.homing = true;
    this.goal = { x: head.x + dx, z: head.z + dz, h: land.h, top: land.h - base, back: false };
    return true;
  }

  // Er du lavere enn dekket du er på vei til, går du rett opp langs kanten og så inn over det, så hodet aldri tar i undersiden.
  rise() {
    const { game, game: { head, arms: { velocity } }, goal } = this;
    if (!game.homing || this.held || (game.inVR && !game.arms.flung)) { this.goal = null; return; }
    if (game.low < goal.h - 1.5 && (game.inVR ? velocity.y : -game.fallSpeed) < 0) { this.goal = null; game.homing = false; return; } // du bommet, og faller som ellers
    if (game.low > goal.h) { if (goal.back) this.goal = null; else return; }
    const under = (more) => game.low < goal.h && this.lands.some((p) => Math.abs(p.h0 - goal.top) < 0.3 && head.x > p.x0 - more && head.x < p.x1 + more && head.z > p.z0 - more && head.z < p.z1 + more);
    const [stop, back] = [under(EDGE), under(0.15)];
    if (!stop && !goal.back) return;
    goal.back = true;
    const [x, z] = [goal.x - head.x, goal.z - head.z];
    const far = Math.hypot(x, z) || 1;
    const up = game.inVR ? velocity.y : -game.fallSpeed;
    const fast = back ? -3 : stop ? 0 : clamp((far * GRAVITY) / (2 * Math.max(up, 0.6)), 1.5, 5);
    const way = game.inVR ? velocity : game.gliding;
    // Slapp du under selve dekket, ut fra det først og så opp.
    if (game.inVR && back) { velocity.y = Math.min(velocity.y, 0.6); goal.low = true; } else if (goal.low) { velocity.y = Math.sqrt(2 * GRAVITY * Math.max(0.2, goal.h - game.low + 0.45)); goal.low = false; }
    if (way) { way.x = (x / far) * fast; way.z = (z / far) * fast; }
  }


  // Tauet du slapp, svinger videre av seg selv.
  leave(sling) {
    sling.speed.copy(this.held.speed).multiplyScalar(0.7);
    sling.free = 0;
    sling.gone = 0;
    if (!sling.lively || !this.hangs(sling)) return;
    // Tyngden din er borte, så lianen spretter opp og bukter seg.
    const hold = this.held.long / sling.long;
    flat.copy(sling.top).sub(sling.end).normalize();
    side.set(flat.z, 0, -flat.x).normalize();
    sling.joints.forEach(({ speed, down }) => { const t = down / sling.long; speed.addScaledVector(flat, RECOILS * Math.min(1, t / hold)).addScaledVector(side, RECOILS * 0.4 * Math.sin(t * 7)); });
  }

  // Den ene hånden slapp. Holder den andre fortsatt i noe, henger du i den.
  other(side) {
    const rest = side === 'L' ? 'R' : 'L';
    const h = this.hands[rest];
    this.hands[side].wait = AGAIN;
    if (h.sling && this.game.inVR && this.game.holding(rest)) {
      const at = this.game.hands()[rest]?.position;
      if (at) {
        if (h.sling !== this.held.sling && this.find(at)?.sling !== h.sling) { this.drop(); return; } // den er for langt unna nå
        if (h.sling !== this.held.sling) this.leave(this.held.sling);
        Object.assign(this.held, { sling: h.sling, side: rest, long: h.long, from: at.clone().sub(this.game.head) });
        return;
      }
    }
    this.drop();
  }

  // Slipper, og flyr videre med farten du hadde.
  drop(flying = true) {
    if (!this.held) return;
    const { game, held } = this;
    const near = this.onward() ? Math.hypot(this.next.x - game.head.x, this.next.z - game.head.z) : 7.5; // er du på vei til en liane, må stedet du kan stå, være nærmere enn den
    this.leave(held.sling);
    this.hands[held.side].wait = AGAIN;
    this.hands.L.sling = this.hands.R.sling = null;
    this.held = null;
    if (!flying) return;
    const { speed, arm } = held;
    this.grabbed?.(this.knee ?? game.head, held.sling, 0.3 * smooth(speed.length(), 1, SWIFT));
    if (!held.sling.rail && !held.sling.wheel) {
      const worth = (v) => v.x * game.forward.x + v.z * game.forward.z + 0.5 * v.y;
      for (const { v } of held.past ?? []) if (worth(v) > worth(speed)) speed.copy(v);
    }
    if (held.sling.rail) speed.clampLength(0, held.sling.lift ? 0.8 : 3); // en taubane slipper deg av rolig
    this.let = Object.assign(held, { done: this.time });
    const aimed = this.lands && !held.sling.rail && !held.sling.wheel && this.toward(near);
    if (!aimed) speed.multiplyScalar(FLING).addScaledVector(arm.clampLength(0, 3), -PULL);
    if (held.sling.toss) { speed.x += held.sling.toss[0]; speed.z += held.sling.toss[1]; } // og inn over dekket øverst
    if (!aimed) speed.y += HOP;
    speed.clampLength(0, held.sling.wheel ? HURLED : SWIFT);
    game.arms.velocity.copy(speed);
    game.arms.flung = Math.hypot(speed.x, speed.z);
    if (!game.inVR) { game.gliding = { x: speed.x, z: speed.z }; game.fallSpeed = -speed.y || -0.01; }
    if (this.links) game.sound?.from('armslag', game.head.toArray(), { level: 0.5, rate: 0.8, reach: 2 });
    else game.sound?.from('liane-slipp', game.head.toArray(), { level: 0.7 + 0.4 * Math.min(1, speed.length() / SWIFT), rate: 0.93 + 0.14 * Math.random(), reach: 2 });
    game.shudder?.(0.3, 60, held.side);
  }

  swing(delta, at) {
    const { game, held } = this;
    const { sling, speed } = held;
    held.gone += delta;
    // Hvor fort din egen hånd går, sett fra hodet. Et rykk i det du slipper, blir med deg ut i lufta.
    out.copy(at).sub(game.head);
    held.arm.lerp(spot.copy(out).sub(held.from).divideScalar(Math.max(delta, 0.001)).clampLength(0, 6), 0.3);
    held.from.copy(out);
    if (!game.inVR) held.long = clamp(held.long + (game.keys.has('KeyC') - (game.keys.has('ShiftLeft') || game.keys.has('ShiftRight'))) * 1.2 * delta, 0.3, sling.long);
    if (held.deep && held.long < Math.min(GRIP, 0.8 * sling.long) && at.distanceTo(sling.top) > 0.96 * held.long) held.long += 1.2 * delta;
    // Noen tau drar deg litt opp når du griper, så beina slipper bakken.
    if (sling.hoist && (held.hoisted ?? 0) < sling.hoist) {
      const up = Math.min(sling.hoist - (held.hoisted ?? 0), HOIST * delta);
      held.hoisted = (held.hoisted ?? 0) + up;
      held.long = Math.max(0.3, held.long - up);
    }
    if (sling.wheel) return this.whirl(delta, at);
    if (sling.rail) {
      out.copy(sling.rail).sub(sling.top);
      // En løfteliane setter deg av selv når den er oppe.
      if (sling.land && out.length() < 0.05 && (held.up = (held.up ?? 0) + delta) > 0.25) { this.drop(); return null; }
      const step = Math.min(out.length(), (sling.carry ?? RAIL) * Math.min(1, held.gone * 1.4) * delta);
      if (step > 0.0001) sling.top.addScaledVector(out.normalize(), step);
    }
    // Du får fart dit du ser, så lenge du er på vei den veien. Bakover går det av seg selv.
    flat.set(game.forward.x, 0, game.forward.z).normalize();
    const lift = (held.long - (sling.top.y - at.y)) / held.long;
    if (!sling.rail && speed.dot(flat) > -0.25 && lift < HIGHEST) speed.addScaledVector(flat, (sling.pump ?? PUMP) * delta);
    speed.y -= GRAVITY * delta;
    speed.multiplyScalar(Math.exp(-(sling.rail ? 1.4 : DRAG) * delta));
    // Hånden kan ikke komme lenger fra festet enn tauet rekker.
    spot.copy(at).addScaledVector(speed, delta);
    out.copy(spot).sub(sling.top);
    if (out.length() > held.long) {
      out.normalize();
      spot.copy(sling.top).addScaledVector(out, held.long);
      speed.addScaledVector(out, -Math.max(0, speed.dot(out)));
    }
    // I bunnen av svingen strammes lianen.
    if (held.falling && speed.y > 0 && speed.length() > 3 && !sling.rail && !this.links && this.time - (this.creaked ?? -9) > 1.2) {
      this.creaked = this.time;
      game.sound?.from('liane-stram', at.toArray(), { level: 0.4 + 0.6 * Math.min(1, speed.length() / SWIFT), rate: 0.9 + 0.2 * Math.random(), reach: 2 });
    }
    held.falling = speed.y < -0.5 || held.falling && speed.y < 0;
    move.copy(spot).sub(at).clampLength(0, (SWIFT + 4) * delta);
    this.knee = spot.clone();
    held.past = [...(held.past ?? []).filter((o) => this.time - o.at < LATE), { at: this.time, v: speed.clone() }];
    return move;
  }

  // Rundt og rundt. Kroppen følger tauet, men du snus aldri selv, for det er det man blir kvalm av.
  whirl(delta, at) {
    const { held, held: { sling, speed } } = this;
    const { tilt, speed: turning } = this.wheels.get(sling.wheel);
    const [out_, down] = [Math.sin(tilt) * held.long, 0.3 + Math.cos(tilt) * held.long];
    this.spoke(sling, out_, down, spot);
    this.knee = spot.clone();
    // Hånden din er sjelden akkurat der tauet er når du griper. Det siste stykket glir på plass.
    held.slip ??= at.clone().sub(spot);
    held.slip.multiplyScalar(Math.exp(-3 * delta));
    move.copy(spot).add(held.slip).sub(at).clampLength(0, 20 * delta);
    // Farten du flyr av gårde med når du slipper: rett fram i ringen, og litt opp.
    const a = this.wheels.get(sling.wheel).angle + sling.turn;
    const fast = turning * (sling.wheel.arm + out_);
    speed.set(-Math.sin(a) * fast, 0.25 * fast, Math.cos(a) * fast);
    this.spoke(sling, Math.sin(tilt) * sling.long, 0.3 + Math.cos(tilt) * sling.long, sling.end);
    return move;
  }

  // Du traff noe. Da stopper svingen den veien.
  bump(x, z) {
    if (!this.held || this.held.sling.wheel) return;
    if (x) this.held.speed.x *= -0.2;
    if (z) this.held.speed.z *= -0.2;
  }

  // Beina dine tok i bakken. Da faller du ikke mer.
  land() { if (this.held) this.held.speed.y = Math.max(0, this.held.speed.y); }

  // Første gang du kommer bort til et tau, får du vite hvordan man griper. På skjerm står det i advice.
  hint() {
    const { game } = this;
    if (!game.inVR || known || this.tips >= 2 || this.told > this.time || game.note.visible || game.quest?.help?.lead || game.quest?.chapter?.cards?.open || game.feeling?.hunted) return;
    if (!this.list.some((s) => Math.hypot(s.end.x - game.head.x, s.end.z - game.head.z) < TIP && Math.abs(s.end.y - game.head.y) < 2.5)) return;
    this.told = this.time + 14;
    this.tips = (this.tips ?? 0) + 1;
    game.say(`${game.armed('R') ? 'Hold the side button' : 'Squeeze your pointer finger'}\nto grab. Let go to fly!`, 5);
  }

  // Lianer og løse tau henger i seg selv. Det som er stivt eller drives av noe, følger festet sitt.
  hangs(s) { return !(this.links || s.arm || s.wheel || s.lean); }

  // Et tau med tyngde i hele lengden, ett lite steg fram i tid. Over hånden er det stramt og bølger, under henger det fritt.
  dangle(s, delta) {
    const { joints, long } = s;
    const mine = this.held?.sling === s && this.knee;
    const part = mine ? clamp(this.held.long / long, 0.05, 1) : 0;
    const grip = mine ? clamp(Math.round(part * (JOINTS - 1)), 1, JOINTS - 1) : 0; // leddet hånden din holder i
    const below = JOINTS - 1 - grip;
    const gap = (i) => (i <= grip ? (long * part) / grip : (long * (1 - part)) / below);
    const tight = mine ? smooth(this.knee.distanceTo(s.top) / (long * part), 0.86, 0.98) : 0;
    joints[0].at.copy(s.top);
    joints[0].down = 0;
    const comes = mine || !s.to ? 0 : MEETS * (s.near ?? 0);
    const deep = clamp(s.y - this.game.head.y - 0.3, 2, long); // så langt nede på lianen er hånden din
    if (!mine) this.rest(s, lean).sub(s.top).divideScalar(Math.max(0.5, -lean.y)); // en liane som skal et sted, blir dratt dit i hele lengden
    for (let i = 1; i < JOINTS; i++) {
      const { at, speed, was } = joints[i];
      joints[i].down = joints[i - 1].down + gap(i);
      was.copy(at);
      if (mine && i === grip) { at.add(flat.copy(this.knee).sub(at).clampLength(0, this.held.gone > 0.3 ? 99 : SNAPS * delta)); continue; }
      flat.set(0, -GRAVITY, 0);
      if (i < grip) flat.addScaledVector(side.copy(joints[i - 1].at).add(joints[i + 1].at).addScaledVector(at, -2), tight * Math.min(3000, (WAVE / gap(i)) ** 2));
      if (!mine && comes < 0.1) { flat.x += GRAVITY * lean.x; flat.z += GRAVITY * lean.z; }
      if (comes > 0.1) { // den neste i rekka blir dratt mot hånden din der hånden er, og resten under henger løst
        const at_ = joints[i].down / deep;
        const pull = comes * (at_ < 1 ? at_ * at_ : Math.max(0, 1 - 1.6 * (at_ - 1)) ** 2);
        const far = s.meet * Math.min(1, at_);
        flat.x += pull * (s.top.x - s.to[0] * far - at.x);
        flat.z += pull * (s.top.z - s.to[1] * far - at.z);
      }
      // Et lite drag i lufta, som går nedover lianen.
      const wind = 0.4 * s.leafy * Math.sin(this.time * 1.3 + s.seed - i * 0.5);
      flat.x += wind;
      flat.z += 0.7 * wind;
      speed.addScaledVector(flat, delta).multiplyScalar(Math.exp(-(AIR[0] + AIR[1] * speed.length() + (i < grip ? 1.6 : 0)) * delta));
      at.addScaledVector(speed, delta);
    }
    // Tauet strekker seg ikke. Den stramme delen får bukte seg litt.
    for (let n = 0; n < 7; n++) {
      for (let i = 1; i < JOINTS; i++) {
        const [a, b] = [joints[i - 1].at, joints[i].at];
        const far = flat.copy(b).sub(a).length() || 1e-6;
        const over = far - gap(i) * (i <= grip ? 1.012 : 1);
        if (over <= 0 && (i <= grip || over > -0.15 * gap(i))) continue;
        flat.multiplyScalar(over / far);
        const [up, down] = [i > 1 && i - 1 !== grip, i !== grip];
        if (up) a.addScaledVector(flat, down ? 0.5 : 1);
        if (down) b.addScaledVector(flat, up ? -0.5 : -1);
      }
      // En liane er seigere enn et tau. Den bøyer seg i en bue, og brekker ikke i en knekk.
      for (let i = 1; i < JOINTS - 1; i++) {
        const [a, b] = [joints[i - 1].at, joints[i + 1].at];
        const far = flat.copy(b).sub(a).length() || 1e-6;
        const least = ARCS * (gap(i) + gap(i + 1));
        if (far < least) {
          flat.multiplyScalar((least - far) / far);
          const [up, down] = [i > 1 && i - 1 !== grip, i + 1 !== grip];
          if (up) a.addScaledVector(flat, down ? -0.06 : -0.1);
          if (down) b.addScaledVector(flat, up ? 0.06 : 0.1);
        }
        if (i > grip) joints[i].at.addScaledVector(flat.copy(a).add(b).multiplyScalar(0.5).sub(joints[i].at), 0.012);
      }
    }
    for (let i = 1; i < JOINTS; i++) {
      const { at, speed, was } = joints[i];
      speed.copy(at).sub(was).divideScalar(delta).clampLength(0, 22);
      if (!(at.x < Infinity)) { this.straight(s); return; }
    }
    s.end.copy(joints[JOINTS - 1].at);
  }

  // Leddene i ett tau, ett lite steg fram i tid.
  bend(s, delta) {
    if (this.hangs(s)) { this.dangle(s, delta / 2); this.dangle(s, delta / 2); return; }
    const { joints, long } = s;
    const mine = this.held?.sling === s && this.knee;
    const part = mine ? clamp(this.held.long / long, 0.05, 1) : 1;
    const grip = mine ? clamp(Math.round(part * (JOINTS - 1)), 1, JOINTS - 1) : JOINTS - 1; // leddet hånden din holder i
    const free = JOINTS - 1 - grip;
    joints[0].at.copy(s.top);
    joints[0].down = 0;
    const foot = mine ? this.knee : s.end;
    out.copy(foot).sub(s.top).normalize();
    for (let i = 1; i < JOINTS; i++) {
      const { at, speed } = joints[i];
      const tail = i > grip;
      joints[i].down = tail ? long * (part + ((1 - part) * (i - grip)) / free) : (long * part * i) / grip;
      if (mine && i === grip) { speed.copy(foot).sub(at).divideScalar(Math.max(delta, 0.001)).clampLength(0, 12); at.copy(foot); continue; }
      if (tail) {
        // Under hånden henger det fritt, og fortsetter først i samme retning som over.
        const gap = joints[i].down - joints[i - 1].down;
        speed.y -= GRAVITY * delta;
        if (i === grip + 1) speed.addScaledVector(flat.copy(foot).addScaledVector(out, gap).sub(at), 45 * delta);
        speed.multiplyScalar(Math.exp(-1.3 * delta));
        at.addScaledVector(speed, delta);
        flat.copy(at).sub(joints[i - 1].at);
        const off = flat.length() || 1;
        flat.divideScalar(off);
        at.addScaledVector(flat, gap - off);
        speed.addScaledVector(flat, -speed.dot(flat)).addScaledVector(flat, joints[i - 1].speed.dot(flat));
        continue;
      }
      flat.copy(s.top).lerp(foot, i / grip).sub(at);
      if (s.arm) { at.add(flat); continue; }
      const pull = mine ? TAUT : STIFF[0] + (STIFF[1] - STIFF[0]) * (i / grip);
      speed.addScaledVector(flat, pull * delta).multiplyScalar(Math.exp(-LAG * delta));
      if (!mine) speed.x += Math.sin(this.time * 1.9 + s.seed + i * 0.7) * 0.5 * s.leafy * delta; // et lite drag i lufta
      at.addScaledVector(speed, delta);
      if (at.distanceToSquared(s.top) > 1.1 * long * long || !(at.x < Infinity)) { at.add(flat); speed.set(0, 0, 0); }
    }
    if (mine) s.end.copy(joints[JOINTS - 1].at);
  }

  // Rett ned fra festet til enden, for tau som er langt unna.
  straight(s) { s.joints.forEach((o, i) => { const t = i / (JOINTS - 1); o.at.copy(s.top).lerp(s.end, t); o.speed.set(0, 0, 0); o.down = s.long * t; }); }

  draw() {
    const { head } = this.game;
    const passed = clamp(this.time - (this.drawn ?? this.time), 0, 0.1);
    this.drawn = this.time;
    const steps = Math.ceil(passed / 0.014);
    for (const s of this.list) s.off = this.held?.sling === s ? 0 : Math.hypot(s.end.x - head.x, s.end.z - head.z);
    const close = new Set(this.far ? this.list.filter((s) => { return s.off < DETAIL; }).sort((a, b) => a.off - b.off).slice(0, CLOSE) : this.list);
    const many = new Map([[this.near, 0], [this.far, 0]]);
    let held = 0;
    for (const s of this.list) {
      if (s.off > GONE && this.lands && !s.rail && !s.wheel) continue;
      if (this.links && s.off > CHAINS) { s.lively = false; continue; }
      if (!close.has(s)) { s.lively = false; this.straight(s); }
      else if (!s.lively) { s.lively = true; this.straight(s); }
      else for (let k = 0; k < steps; k++) this.bend(s, passed / steps);
      const mesh = close.has(s) ? this.near : this.far;
      const n = many.get(mesh);
      many.set(mesh, n + 1);
      const { attributes } = mesh.geometry;
      s.joints.forEach(({ at, down }, k) => attributes[`j${k}`].setXYZW(n, at.x, at.y, at.z, down));
      attributes.kind.setXYZW(n, s.thick, s.seed, s.leafy, s.long);
      if (!this.grips || s.off > TIPS) continue;
      const i = held++;
      const { place, turn } = this.grips.geometry.attributes;
      const [last, over] = [s.joints[JOINTS - 1].at, s.joints[JOINTS - 2].at];
      const q = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, out.copy(over).sub(last).lengthSq() > 1e-4 ? out.normalize() : out.set(0, 1, 0));
      place.setXYZW(i, last.x, last.y, last.z, 1);
      turn.setXYZW(i, q.x, q.y, q.z, q.w);
    }
    for (const [mesh, n] of many) {
      if (!mesh) continue;
      mesh.geometry.instanceCount = n;
      mesh.visible = n > 0;
      for (const [name, a] of Object.entries(mesh.geometry.attributes)) if (name === 'kind' || /^j\d+$/.test(name)) a.needsUpdate = true;
    }
    if (this.grips) this.grips.geometry.instanceCount = held;
    if (this.grips) for (const name of ['place', 'turn']) this.grips.geometry.attributes[name].needsUpdate = true;
  }

  // Hendene som holder i et tau, slik kroppen din skal ha dem: neven rundt tauet, og albuen ut til siden så armen ikke dekker synet.
  grasped(hands) {
    const { held, game } = this;
    if (!held || !this.knee) return hands;
    this.give();
    const { at: sway, loose } = this.soft;
    const shown = { ...hands };
    for (const side of ['L', 'R']) {
      const [hand_, sling] = [hands[side], this.hands[side].sling];
      if (!hand_ || sling !== held.sling) continue; // den andre hånden har sluppet lianen du kom fra
      const part = clamp(this.hands[side].long / sling.long, 0.05, 1) * sling.long;
      const k = sling.joints.findIndex((o, i) => i > 0 && o.down >= part - 0.01);
      if (k < 1) continue;
      const [over, under] = [sling.joints[k - 1], sling.joints[k]];
      const along = new THREE.Vector3().copy(over.at).sub(under.at).normalize();
      const at = side === held.side ? this.knee : spot.copy(over.at).lerp(under.at, clamp((part - over.down) / Math.max(under.down - over.down, 0.01), 0, 1)).clone();
      // Fingrene går rundt på tvers, innover foran deg.
      const inward = side === 'R' ? 1 : -1;
      const fingers = new THREE.Vector3(game.forward.x + game.forward.z * inward * 0.9, 0, game.forward.z - game.forward.x * inward * 0.9);
      fingers.addScaledVector(along, -fingers.dot(along)).normalize();
      // Håndleddet gir etter: neven vipper litt på tauet, og grepet løsner litt der svingen snur.
      const roll = sway.x * -game.forward.z + sway.z * game.forward.x;
      fingers.applyAxisAngle(along, 0.9 * roll - 0.15 * loose * inward);
      along.applyAxisAngle(fingers, 1.1 * roll + WRIST * inward * (0.4 + loose));
      const now = { ...hand_, direction: fingers, fingers, thumb: along, up: along, hold: 1 - LOOSENS * loose, slack: 1.13 + BENDS * loose, elbow: new THREE.Vector3(-game.forward.z * inward * 0.8, -0.9, game.forward.x * inward * 0.8).addScaledVector(sway, 2.2) };
      now.position = hand_.position.clone().add(out.copy(at).sub(fistAt(side, hand_, fingers, along, game.big ?? 1, new THREE.Vector3())));
      shown[side] = now;
    }
    return shown;
  }

  // Tar tauene ut av banen.
  clear() {
    this.dispose();
    for (const m of [this.near, this.far, this.grips]) m?.geometry.dispose();
    for (const m of [this.mesh, this.grips]) m?.removeFromParent();
  }

  dispose() { this.rush.stop(); if (this.game.slings === this) this.game.slings = null; }
}

