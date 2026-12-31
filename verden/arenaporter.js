// Dørene i muren rundt arenaen. Vaktene og de andre levende kommer ut av dem, og de som ligger i sanden, kommer opp av den som før, se muster i jaktspill.js.
// Fem av dem er små, og én er stor. Den er til bossene. Bak hver dør er det en gang inn i mørket, og foran den et gitter som heises opp.
// Muren er ett stykke uten hull. Derfor tegnes den først, så viskes den ut i åpningen, og så tegnes gangen og den som kommer.
import * as THREE from 'three';
import * as look from './flater.js';

const [BIG, SMALL] = [{ half: 1.5, high: 2.6 }, { half: 0.82, high: 2.3 }]; // halve bredden og høyden på åpningen, i meter
// Hvor de er, som en åttedel av en runde fra sør. Ingen i sør, der du kommer inn, og ingen i nord, der maskinen til Pip kommer opp.
const PLACES = [[5, BIG], [3, SMALL], [2, SMALL], [6, SMALL], [1, SMALL], [7, SMALL]];
const ARCH = 0.45;              // så høy er buen øverst
const EDGE = 0.34;              // bredden på karmen
const [FRONT, BACK] = [0.2, 0.06]; // så langt stikker den ut av muren, og inn i den
const DEEP = 5.5;               // lengden på gangen
const GATE = 0.3;               // så langt inne henger gitteret
const [LIFTS, DROPS] = [0.8, 1.3]; // sekunder opp og ned
const CLOSE = 5;                // er du nærmere enn dette, kommer det ingen derfra
const AHEAD = 0.9;              // så langt til siden regnes som foran deg, i radianer
const RINGS = 8;

const V = (...a) => new THREE.Vector3(...a);

// Omrisset av åpningen, fra gulvet på den ene siden og over til den andre. more er hvor mye større det skal være.
function outline({ half, high }, more = 0) {
  const [w, h] = [half + more, high + more];
  const points = [[w, 0]];
  for (let i = 0; i <= 10; i++) { const a = (i / 10) * Math.PI; points.push([w * Math.cos(a), h - ARCH + ARCH * Math.sin(a)]); }
  points.push([-w, 0]);
  return points;
}
const shapeOf = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const indexed = (g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); return g; };
// uv sier hvilken dør det hører til, og hvor langt inne det er. Gitteret har tallet til døra pluss BARS, så det kan tegnes i ett med gangen.
const BARS = 10;
const tag = (g, door) => { const { position: p, uv } = g.attributes; for (let i = 0; i < p.count; i++) uv.setXY(i, door, Math.max(0, -p.getZ(i))); return g; };

// Karmen av stein, med sokler, kapiteler og en sluttstein. Den ser mot midten av arenaen, langs z.
function frame(size) {
  const { half, high } = size;
  const outer = shapeOf([[half + EDGE, 0], [half + EDGE, high - ARCH * 0.4], ...outline(size, EDGE).slice(2, -2), [-half - EDGE, high - ARCH * 0.4], [-half - EDGE, 0], ...outline(size).reverse()]);
  const parts = [new THREE.ExtrudeGeometry(outer, { depth: FRONT + BACK, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -BACK)];
  for (const s of [-1, 1]) {
    parts.push(new THREE.BoxGeometry(EDGE + 0.14, 0.34, FRONT + 0.14).translate(s * (half + EDGE / 2), 0.17, FRONT / 2 + 0.04));
    parts.push(new THREE.BoxGeometry(EDGE + 0.12, 0.14, FRONT + 0.12).translate(s * (half + EDGE / 2), high - ARCH - 0.02, FRONT / 2 + 0.04));
  }
  parts.push(new THREE.BoxGeometry(0.34, EDGE + 0.16, FRONT + 0.14).translate(0, high + EDGE / 2, FRONT / 2 + 0.04));
  return parts.map(indexed);
}

// Gangen innover: gulv, vegger og tak i ringer, og mørket innerst.
function tunnel(size) {
  const around = outline(size, 0.04);
  const closed = [...around, around[0]];
  const [position, normal, uv, index] = [[], [], [], []];
  for (let k = 0; k <= RINGS; k++) for (const [x, y] of closed) { position.push(x, y + 0.004, -DEEP * (k / RINGS) ** 1.4); normal.push(0, 1, 0); uv.push(0, 0); }
  const n = closed.length;
  for (let k = 0; k < RINGS; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; index.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
  const g = new THREE.BufferGeometry();
  for (const [name, list, wide] of [['position', position, 3], ['normal', normal, 3], ['uv', uv, 2]]) g.setAttribute(name, new THREE.Float32BufferAttribute(list, wide));
  g.setIndex(index);
  return [g, new THREE.ShapeGeometry(shapeOf(around)).translate(0, 0, -DEEP)];
}

// Gitteret, med spisser nederst.
function bars({ half, high }) {
  const parts = [];
  const n = Math.round((2 * half) / 0.27);
  for (let i = 0; i <= n; i++) {
    const x = -half + (2 * half * i) / n;
    parts.push(new THREE.BoxGeometry(0.055, high - 0.12, 0.055).translate(x, high / 2 + 0.06, -GATE), new THREE.ConeGeometry(0.04, 0.12, 4).rotateX(Math.PI).translate(x, 0.06, -GATE));
  }
  for (let y = 0.4; y < high; y += 0.5) parts.push(new THREE.BoxGeometry(2 * half, 0.07, 0.04).translate(0, y, -GATE));
  return parts;
}

// Åpningen i muren. Den skriver over det muren har tegnet, så alt bak den synes.
const hole = () => new THREE.ShaderMaterial({
  depthFunc: THREE.AlwaysDepth,
  vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
  fragmentShader: 'void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); }',
});

// Gangen og gitteret. Når døra går opp, tennes det en fakkel der inne, så du ser hvor den neste kommer fra.
const inside = (uOpen) => new THREE.ShaderMaterial({
  uniforms: { ...look.shared, uOpen }, side: THREE.DoubleSide, defines: { DOORS: PLACES.length },
  vertexShader: /* glsl */`
    uniform float uOpen[DOORS];
    varying vec3 vWorld, vN; varying float vDeep, vOpen, vIron;
    void main() {
      vIron = step(${BARS.toFixed(1)} - 0.5, uv.x);
      vOpen = uOpen[int(uv.x - vIron * ${BARS.toFixed(1)} + 0.5)]; vDeep = uv.y; vWorld = position; vN = normal;
      vec3 p = position;
      p.y += vIron * vOpen * 2.6;
      gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D uNoise;
    varying vec3 vWorld, vN; varying float vDeep, vOpen, vIron;
    ${look.FINISH}
    void main() {
      float grit = texture2D(uNoise, vec2(vWorld.x + vWorld.z, vWorld.y) * 0.5).r * 0.6 + texture2D(uNoise, vec2(vWorld.x - vWorld.z, vWorld.y) * 1.7).g * 0.4;
      float flame = 0.9 + 0.1 * sin(uTime * 9.0) * sin(uTime * 5.3 + 1.0);
      vec3 c;
      if (vIron > 0.5) {
        vec3 view = normalize(cameraPosition - vWorld);
        float rim = pow(1.0 - abs(dot(normalize(vN), view)), 2.0);
        c = vec3(0.075, 0.06, 0.05) * (0.5 + 1.2 * grit) + vec3(0.16, 0.09, 0.045) * rim * grit;
      } else {
        float torch = exp(-pow((vDeep - 2.0) / 1.5, 2.0)) * (0.12 + 0.88 * vOpen) * flame;
        c = vec3(0.34, 0.26, 0.18) * (0.35 + 1.1 * grit) * (0.34 * exp(-vDeep * 1.3) + vec3(1.15, 0.52, 0.2) * torch * smoothstep(2.9, 0.6, abs(vWorld.y - 1.5) + 0.6));
        c *= smoothstep(${DEEP.toFixed(1)}, 3.2, vDeep);
      }
      c = mix(c, uFogColour * 0.05, fogAmount(distance(vWorld, cameraPosition)));
      gl_FragColor = vec4(finish(c), 1.0);
      #include <colorspace_fragment>
    }`,
});

export class Doors {
  // middle er midten av arenaen, og flat og slant er hvor langt det er fra den til de rette og de skrå sidene.
  constructor(middle, flat, slant) {
    this.uOpen = { value: PLACES.map(() => 0) };
    this.list = PLACES.map(([eighth, size], i) => {
      const way = eighth * Math.PI / 4;
      const [s, c] = [Math.sin(way), Math.cos(way)];
      const far = eighth % 2 ? slant : flat;
      return { i, size, big: size === BIG, x: middle + far * s, z: middle + far * c, out: { x: s, z: c }, wait: 0, open: 0 };
    });
    const [stone, dark, gaps] = [[], [], []];
    for (const { i, size, x, z, out } of this.list) {
      const put = (list, all, more = 0) => { for (const g of all) list.push(tag(g, i + more).applyMatrix4(new THREE.Matrix4().makeRotationY(Math.atan2(-out.x, -out.z)).setPosition(x, 0, z))); };
      put(stone, frame(size));
      put(dark, tunnel(size));
      put(dark, bars(size), BARS);
      put(gaps, [new THREE.ShapeGeometry(shapeOf(outline(size, 0.04)))]);
    }
    this.frames = new THREE.Mesh(look.join(stone), look.prop('#8d7a5c', { light: [0.42, 0.3, 0.2], shine: 0.1 }));
    this.gap = new THREE.Mesh(look.join(gaps), hole());
    this.gap.renderOrder = -1;                  // rett etter muren, og før alt annet
    this.halls = new THREE.Mesh(look.join(dark), inside(this.uOpen));
    this.halls.frustumCulled = false;           // gitrene flytter seg
    this.meshes = [this.frames, this.gap, this.halls];
  }

  // Døra den neste kommer ut av. Den er foran deg når det går, og aldri like ved deg. big er til dem som ikke får plass i de små.
  pick({ x, z }, forward, big, vacant = () => true) {
    const flat = Math.hypot(forward.x, forward.z) || 1;
    const off = (d) => {
      const [dx, dz] = [d.x - x, d.z - z];
      return Math.acos(THREE.MathUtils.clamp((dx * forward.x + dz * forward.z) / (Math.hypot(dx, dz) * flat || 1), -1, 1));
    };
    const free = this.list.filter((d) => d.big === big && !(d.wait > 0) && Math.hypot(d.x - x, d.z - z) > CLOSE).sort((a, b) => off(a) - off(b));
    const seen = free.filter((d) => off(d) < AHEAD);
    const empty = seen.filter(vacant); // helst en der ingen står rett utenfor
    const ahead = empty.length ? empty : seen;
    return ahead.length ? ahead[Math.floor(Math.random() * ahead.length)] : free[0] ?? null;
  }

  // Heiser gitteret og holder det oppe så lenge.
  lift(door, seconds, sound) {
    door.wait = seconds;
    const at = [door.x, door.big ? 1.8 : 1.4, door.z];
    sound?.from('kjetting', at, { level: door.big ? 2 : 1.4, rate: door.big ? 0.75 : 1, reach: door.big ? 12 : 8 });
    sound?.from('knirk', at, { level: door.big ? 1.6 : 1, rate: door.big ? 0.5 : 0.8, reach: 9 });
  }

  // whole er sant så lenge muren står. Når den ryker, er det ingen ganger bak den.
  update(delta, whole) {
    for (const d of this.list) {
      d.wait -= delta;
      d.open = THREE.MathUtils.clamp(d.open + (d.wait > 0 ? delta / LIFTS : -delta / DROPS), 0, 1);
      this.uOpen.value[d.i] = d.open * d.open * (3 - 2 * d.open);
    }
    for (const m of this.meshes) m.visible = whole;
  }
}
