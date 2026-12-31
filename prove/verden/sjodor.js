// Den stengte porten på havbunnen: to gitterdører av gammel bronse mellom søylene, med et segl av fangarmer på midten.
// Over dem går en bue med en klo til hver perle. Tar du en perle, kommer den på plass og lyser. Er alle funnet, svinger dørene inn, og da ser du portalen.
import * as THREE from 'three';
import { mergeGeometries } from '../vendor/utils/BufferGeometryUtils.js';
import * as look from './flater.js';
import { rollC as roll } from './smaatt.js';

const [WIDE, HIGH] = [2.2, 4.15]; // hver dør, i meter
const SWING = 1.75;              // så langt de svinger opp, i radianer
const OPENS = 2.6;               // sekunder
const STOP = 0.55;               // så nær slipper du en stengt dør
const GONE = 40;                 // lenger unna er den borte i mørket, og tegnes ikke
const BOW = { r: 4.38, y: 0.32, half: 0.6, step: 0.232 }; // buen over dørene: radius, høyden på midten av sirkelen, hvor langt den går til hver side, og avstanden mellom perlene, i radianer
const SEAL = 2.05;               // så høyt sitter midten av seglet

const onBow = (turn, r = BOW.r) => [Math.sin(turn) * r, BOW.y + Math.cos(turn) * r];
const under = (x) => BOW.y + Math.sqrt((BOW.r - 0.55) ** 2 - x * x); // så høyt når dørene her

// made er lys, åpenhet, glatt og glød, se relic i dypet.js.
function made(g, how = [1, 1, 0, 0]) {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) if (!['position', 'normal'].includes(name)) out.deleteAttribute(name);
  out.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: out.attributes.position.count }, () => how).flat(), 4));
  return out;
}

// Et rør gjennom punktene, tykkest først. thick er tykkelsen i hver ende.
function pipe(points, thick, how, [long, round] = [10, 6]) {
  const curve = points.length > 2 ? new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))) : new THREE.LineCurve3(...points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, long, 1, round, false);
  const { position } = g.attributes, at = new THREE.Vector3(), mid = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    const t = Math.floor(i / (round + 1)) / long;
    curve.getPointAt(t, mid);
    at.fromBufferAttribute(position, i).sub(mid).multiplyScalar(thick[0] + (thick[1] - thick[0]) * t).add(mid);
    position.setXYZ(i, ...at);
  }
  return made(g, how);
}
const knob = (x, y, z, r, how) => made(new THREE.SphereGeometry(r, 7, 5).translate(x, y, z), how);

// Døra begynner i hengslene, og går mot midten. side er 1 for den venstre.
function leaf(side) {
  const parts = [];
  const X = (x) => side * x;
  const worn = [1.25, 1, 0, 0], dark = [0.6, 0.7, 0, 0];
  const top = (x) => under(WIDE - x) - 0.06;
  // Rammen, med hengsler
  parts.push(pipe([[X(0.1), 0, 0], [X(0.1), top(0.1), 0]], [0.12, 0.12], undefined, [1, 8]));
  parts.push(pipe([[X(WIDE - 0.1), 0, 0], [X(WIDE - 0.1), top(WIDE - 0.1), 0]], [0.09, 0.09], undefined, [1, 8]));
  parts.push(pipe([0.1, 0.8, 1.5, WIDE - 0.1].map((x) => [X(x), top(x), 0]), [0.1, 0.1]));
  for (const y of [0.16, 0.98]) parts.push(pipe([[X(0.1), y, 0], [X(WIDE - 0.1), y, 0]], [0.09, 0.09], worn, [1, 8]));
  for (const y of [0.55, 2.0, 3.15]) parts.push(made(new THREE.CylinderGeometry(0.19, 0.19, 0.3, 10).translate(X(0.1), y, 0), worn));
  // Platen nederst er bulket, og har nagler og rur
  const plate = new THREE.BoxGeometry(WIDE - 0.3, 0.76, 0.07, 6, 3, 1).translate(X(WIDE / 2), 0.57, 0);
  for (let i = 0, { position } = plate.attributes; i < position.count; i++) position.setZ(i, position.getZ(i) + 0.05 * Math.sin(position.getX(i) * 3.1 + 1) * Math.sin(position.getY(i) * 5.3));
  plate.computeVertexNormals();
  parts.push(made(plate, [0.75, 0.9, 0, 0]));
  for (let i = 0; i < 7; i++) for (const y of [0.29, 0.86]) parts.push(knob(X(0.3 + (i * (WIDE - 0.6)) / 6), y, 0.06, 0.045, worn));
  for (let i = 0; i < 16; i++) {
    const [x, y, r] = [0.25 + (WIDE - 0.5) * roll(i + 0.2 + side), 0.2 + 0.7 * roll(i + 0.6 + side) ** 1.6, 0.03 + 0.05 * roll(i + 0.4)];
    parts.push(made(new THREE.CylinderGeometry(r * 0.4, r, r * 1.3, 6).rotateX(Math.PI / 2).translate(X(x), y, 0.09), [1.6, 1, 0, 0]));
  }
  // Stengene. De stopper ved seglet.
  for (let i = 1; i < 7; i++) {
    const x = 0.1 + (i * (WIDE - 0.2)) / 7, reach = 1.12 ** 2 - (WIDE - x) ** 2;
    const gap = reach > 0 ? Math.sqrt(reach) : 0;
    for (const [from, to] of gap ? [[0.98, SEAL - gap], [SEAL + gap, top(x)]] : [[0.98, top(x)]]) if (to - from > 0.12) parts.push(pipe([[X(x), from, 0], [X(x), to, 0]], [0.05, 0.05], undefined, [1, 6]));
    parts.push(made(new THREE.ConeGeometry(0.06, 0.3, 6).rotateX(Math.PI / 2).translate(X(x), top(x), 0.2), worn));
  }
  // Seglet: halve ringer og fangarmer som krøller seg, med et halvt øye innerst. Det deler seg når dørene åpner seg.
  const ring = (r, thick, how) => pipe(Array.from({ length: 9 }, (_, i) => { const w = (i / 8) * Math.PI; return [X(WIDE - 0.02 - Math.sin(w) * r), SEAL + Math.cos(w) * r, 0]; }), [thick, thick], how, [18, 7]);
  parts.push(ring(1.08, 0.1, worn), ring(0.4, 0.07, worn));
  for (let i = 0; i < 4; i++) {
    const from = (i + 0.5) * (Math.PI / 4), way = i < 2 ? 1 : -1;
    parts.push(pipe(Array.from({ length: 9 }, (_, k) => {
      const t = k / 8, [mx, my] = [Math.sin(from) * 0.78, Math.cos(from) * 0.78], w = from + Math.PI + way * t * 7.4, r = 0.36 * (1 - 0.82 * t);
      return [X(WIDE - 0.02 - Math.max(0.03, mx + Math.sin(w) * r)), SEAL + my + Math.cos(w) * r, 0.03 + 0.05 * t];
    }), [0.095, 0.025], [1.15, 1, 0, 0], [22, 6]));
  }
  parts.push(made(new THREE.SphereGeometry(0.33, 10, 8, side > 0 ? Math.PI / 2 + Math.PI : Math.PI / 2, Math.PI).scale(1, 1, 0.5).translate(X(WIDE - 0.02), SEAL, 0), dark));
  return mergeGeometries(parts);
}

// Buen med en klo til hver perle.
function bow(turns) {
  const parts = [];
  const arc = (r, z, thick, how) => pipe(Array.from({ length: 9 }, (_, i) => [...onBow((i / 4 - 1) * BOW.half, r), z]), [thick, thick], how, [22, 7]);
  // Selve buen er en krum plate, tykkere på midten.
  const band = new THREE.BoxGeometry(2, 1, 0.3, 26, 2, 1);
  for (let i = 0, { position } = band.attributes; i < position.count; i++) {
    const [turn, r, z] = [position.getX(i) * BOW.half, BOW.r + position.getY(i) * 0.84, position.getZ(i)];
    position.setXYZ(i, ...onBow(turn, r), z * (1 + 0.5 * (1 - Math.abs(position.getY(i)) * 2)) + 0.02 * Math.sin(turn * 31 + r * 9));
  }
  band.computeVertexNormals();
  parts.push(made(band, [0.8, 0.95, 0, 0]));
  for (const z of [0.15, -0.15]) parts.push(arc(BOW.r + 0.44, z, 0.075, [1.2, 1, 0, 0]), arc(BOW.r - 0.44, z, 0.075, [1.2, 1, 0, 0]));
  for (const turn of turns) {
    const [x, y] = onBow(turn);
    for (const z of [1, -1]) {
      parts.push(made(new THREE.TorusGeometry(0.35, 0.065, 6, 15).translate(x, y, 0.23 * z), [1.3, 1, 0, 0]));
      parts.push(made(new THREE.CircleGeometry(0.33, 14).rotateY(z < 0 ? Math.PI : 0).translate(x, y, 0.235 * z), [0.12, 0.3, 0, 0]));
      // Fem klør som holder rundt perlen
      for (let k = 0; z > 0 && k < 5; k++) { // på baksiden er det nok med ringen
        const w = -turn + Math.PI / 2 + (k / 5) * Math.PI * 2, at = (r, out) => [x + Math.cos(w) * r, y + Math.sin(w) * r, out * z];
        parts.push(pipe([at(0.38, 0.2), at(0.39, 0.4), at(0.3, 0.53), at(0.17, 0.56)], [0.06, 0.012], [1.3, 1, 0, 0], [6, 5]));
      }
    }
  }
  for (let i = 0; i <= turns.length; i++) { // nagler mellom dem
    const turn = turns[0] + (i - 0.5) * BOW.step;
    for (const r of [-0.22, 0.22]) for (const z of [1, -1]) parts.push(knob(...onBow(turn, BOW.r + r), 0.2 * z, 0.06, [1.25, 1, 0, 0]));
  }
  return mergeGeometries(parts);
}

const MOST = 5; // så mange perler er det plass til

// Perlene i klørne, og lyset rundt dem. flat er 1 for lyset.
function gems(turns) {
  // Alle perlene tegnes før lyset. Ellers skjuler lyset rundt den ene en bit av den neste.
  const parts = [0, 1].flatMap((flat) => turns.map((turn, i) => {
    const out = (flat ? new THREE.PlaneGeometry(2, 2) : new THREE.SphereGeometry(1, 14, 10)).toNonIndexed();
    out.deleteAttribute('uv');
    out.setAttribute('own', new THREE.Float32BufferAttribute(Array.from({ length: out.attributes.position.count }, () => [...onBow(turn), i, flat]).flat(), 4));
    return out;
  }));
  const mesh = new THREE.Mesh(mergeGeometries(parts), new THREE.ShaderMaterial({
    uniforms: { ...look.shared, uLit: { value: Array(MOST).fill(0) }, uColour: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, uSeen: { value: 1 } },
    transparent: true, depthWrite: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: /* glsl */`
      attribute vec4 own; uniform float uLit[${MOST}]; uniform vec3 uColour[${MOST}];
      varying vec3 vWorld, vN, vTint; varying vec2 vAt; varying float vFlat, vLit;
      void main() {
        int i = int(own.z + 0.5); vLit = uLit[i]; vTint = uColour[i]; vFlat = own.w; vAt = position.xy;
        vec3 mid = (modelMatrix * vec4(own.xy, 0.0, 1.0)).xyz, to = normalize(cameraPosition - mid);
        float front = to.z < 0.0 ? -1.0 : 1.0; // perlen synes fra begge sider av porten
        mid.z += 0.33 * front;
        // Den spretter litt når den kommer på plass.
        float size = vLit * (1.0 + 0.5 * sin(vLit * 3.14159));
        vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), to)), up = cross(to, right);
        vWorld = own.w > 0.5 ? mid + (right * position.x + up * position.y) * 0.85 + to * 0.30 : mid + position * 0.27 * size;
        vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uSeen; uniform sampler2D uNoise; varying vec3 vWorld, vN, vTint; varying vec2 vAt; varying float vFlat, vLit;
      ${look.FINISH}
      void main() {
        if (vFlat > 0.5) {
          float r = length(vAt); if (r > 0.9) discard;
          float glow = pow(1.0 - r, 2.4) * (0.08 + 0.30 * vLit * (0.92 + 0.08 * sin(uTime * 1.3 + vWorld.x * 2.0)));
          gl_FragColor = vec4(vTint * glow * uSeen, 0.0);
        } else {
          // Perlemor: fargene glir etter hvor du ser den fra, og den lyser innenfra.
          vec3 n = normalize(vN), view = normalize(cameraPosition - vWorld); float facing = max(dot(n, view), 0.0);
          float swirl = texture2D(uNoise, n.xy * 0.35 + n.z * 0.2).r;
          vec3 pearl = 0.62 + 0.38 * cos(6.283 * (vec3(0.0, 0.33, 0.67) + 0.9 * facing + 0.7 * swirl));
          vec3 c = mix(vec3(0.85), pearl, 0.45) * (vTint * 0.75 + 0.16) * (0.35 + 0.65 * facing) + vTint * 0.45 * pow(facing, 3.0);
          c += vec3(0.9) * pow(max(dot(reflect(-view, n), normalize(vec3(-0.3, 0.9, 0.4))), 0.0), 40.0) + vTint * 0.5 * pow(1.0 - facing, 2.5);
          gl_FragColor = vec4(finish(c * uSeen), 1.0);
        }
        #include <colorspace_fragment>
      }`,
  }));
  mesh.renderOrder = 2;
  return mesh;
}

export class SeaDoor {
  // at er midten av porten på bunnen, material er det dørene er laget av, og colours er fargen på hver perle.
  constructor(at, material, colours) {
    this.at = at; // y er bunnen
    this.group = new THREE.Group();
    this.group.position.set(at.x, at.y, at.z - 0.6);
    this.leaves = [1, -1].map((side) => {
      const mesh = new THREE.Mesh(leaf(side), material);
      mesh.position.x = -side * WIDE;
      this.group.add(mesh);
      return mesh;
    });
    const turns = colours.map((_, i) => BOW.step * (i - (colours.length - 1) / 2));
    this.gems = gems(turns);
    this.group.add(new THREE.Mesh(bow(turns), material), this.gems);
    colours.forEach((c, i) => this.gems.material.uniforms.uColour.value[i].set(...c));
    this.sockets = colours.map(() => ({ lit: 0, goal: 0 }));
    this.swung = this.goal = 0;
    this.seen = 1;
    this.update(0);
  }

  // found er perlene du har.
  set(found, open, now = false) {
    this.sockets.forEach((s, i) => { s.goal = found.has(i) ? 1 : 0; });
    this.goal = open ? 1 : 0;
    if (now) { this.swung = this.goal; for (const s of this.sockets) s.lit = s.goal; }
    this.update(0);
  }

  get shut() { return this.swung < 0.5; }

  // head er der du er. Lysene synes ikke tvers over havet.
  update(delta, head) {
    if (head) this.group.visible = Math.hypot(head.x - this.at.x, head.y - this.at.y, head.z - this.at.z) < GONE;
    if (head) this.seen = 1 - THREE.MathUtils.smoothstep(Math.hypot(head.x - this.at.x, head.z - this.at.z), 14, 34);
    this.swung = this.goal ? Math.min(1, this.swung + delta / OPENS) : 0;
    const turn = SWING * THREE.MathUtils.smootherstep(this.swung, 0, 1);
    this.leaves[0].rotation.y = turn;
    this.leaves[1].rotation.y = -turn;
    const { uLit, uSeen } = this.gems.material.uniforms;
    uSeen.value = this.seen;
    this.sockets.forEach((s, i) => { s.lit += (s.goal - s.lit) * Math.min(1, delta * 1.5); uLit.value[i] = s.lit; });
  }

  // Hvor mye du må flyttes ut av en stengt dør, i z. 0 når du ikke er borti den.
  block({ x, y, z }) {
    const [dx, dz] = [x - this.at.x, z - this.group.position.z];
    if (!this.shut || Math.abs(dx) > WIDE || Math.abs(dz) >= STOP || y > this.at.y + HIGH + 1) return 0;
    return (dz < 0 ? -STOP : STOP) - dz;
  }
}
