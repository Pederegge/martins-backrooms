// Formene og tegningene til oppdragene i den store jungelen. Alt som er med i et oppdrag, er ett tegnekall til sammen, og alt som lyser eller svever er ett til.
// Er du ikke i nærheten av noe av det, koster det ingenting.
import * as THREE from 'three';
import { CLAY, CLOTH, DUSTY, FRUIT, METAL, Pile, STRAW, air } from './ruinlys.js';

const { cos, sin, PI } = Math;
const SEEN = 46; // lenger unna enn dette tegnes de ikke, i meter
const V = (...a) => new THREE.Vector3(...a);
const [WOOD, PALE, DARK] = [[1.3, 0.95, 0.6], [2.1, 1.5, 0.88], [0.8, 0.6, 0.42]];
const [CREAM, RED, GOLD, TEAL, BLUE, PINK, LIME] = [[3.1, 2.6, 1.9], [3, 0.75, 0.42], [3.1, 1.75, 0.35], [0.4, 1.7, 1.75], [0.5, 1.4, 3.1], [3.1, 1, 1.6], [1.3, 2.3, 0.5]];

// --- Tingene ---

// Alle tingene i oppdraget i ett kall. put() flytter en av dem, og bare de som er flyttet regnes ut på nytt.
export class Props {
  constructor(group, material) {
    this.items = [];
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), material);
    this.mesh.name = 'tingene i oppdraget';
    this.mesh.frustumCulled = this.mesh.visible = false;
    group.add(this.mesh);
    this.pose = new THREE.Matrix4();
    this.quat = new THREE.Quaternion();
    this.euler = new THREE.Euler(0, 0, 0, 'YXZ');
    this.point = V();
  }

  add(pile) {
    const item = { pile, at: V(), turn: new THREE.Quaternion(), size: 0, drawn: -1, moved: true };
    this.items.push(item);
    this.stale = true;
    return item;
  }

  put(item, { x, y, z }, { yaw = 0, pitch = 0, roll = 0, turn = null, size = 1 } = {}) {
    item.at.set(x, y, z);
    if (turn) item.turn.copy(turn); else item.turn.setFromEuler(this.euler.set(pitch, yaw, roll));
    item.size = size;
    item.moved = true;
    return item;
  }

  hide(item) { if (item.size) { item.size = 0; item.moved = true; } }

  clear() { this.items.length = 0; this.stale = false; this.mesh.visible = false; }

  build() {
    this.stale = false;
    const all = { position: [], normal: [], uv: [], tint: [], index: [] };
    for (const item of this.items) {
      const { pile } = item;
      item.from = all.position.length / 3;
      for (const key of ['position', 'normal', 'uv', 'tint']) for (const v of pile[key]) all[key].push(v);
      for (const i of pile.index) all.index.push(i + item.from);
      Object.assign(item, { moved: true, drawn: -1 });
    }
    this.mesh.geometry.dispose();
    const g = this.mesh.geometry = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['tint', 3]]) g.setAttribute(name, new THREE.Float32BufferAttribute(all[name], size));
    for (const name of ['position', 'normal']) g.attributes[name].setUsage(THREE.DynamicDrawUsage);
    g.setIndex(all.index);
  }

  update(head) {
    if (this.stale) this.build();
    let [near, changed] = [false, false];
    for (const item of this.items) {
      const size = item.size && item.at.distanceTo(head) < SEEN ? item.size : 0;
      near ||= size > 0;
      if (size === item.drawn && (!item.moved || !size)) continue;
      this.lay(item, size);
      changed = true;
    }
    this.mesh.visible = near;
    if (changed) for (const name of ['position', 'normal']) this.mesh.geometry.attributes[name].needsUpdate = true;
  }

  lay(item, size) {
    const { position, normal } = item.pile;
    const { position: to, normal: ways } = this.mesh.geometry.attributes;
    const { point } = this;
    for (let i = 0; i < position.length; i += 3) {
      const k = item.from * 3 + i;
      point.set(position[i], position[i + 1], position[i + 2]).multiplyScalar(size).applyQuaternion(item.turn).add(item.at).toArray(to.array, k);
      point.set(normal[i], normal[i + 1], normal[i + 2]).applyQuaternion(item.turn).toArray(ways.array, k);
    }
    Object.assign(item, { drawn: size, moved: false });
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); }
}

// --- Det som lyser og svever ---

const [ACROSS, DOWN, CELL] = [8, 4, 128];
const MOST = 260;
export const PIC = { glow: 0, party: 13, foot: 14, note: 15, sun: 16, moon: 17, fruit: 18, fish: 19, star: 20, ring: 21, tick: 22, crumb: 23, flame: 24, bubble: 25, paw: 26, print: 27, bit: 28 };
export const SIGNS = [PIC.sun, PIC.moon, PIC.fruit, PIC.fish];

const uniforms = () => ({ ...air, uPics: { value: null } });

// Små bilder og lys, tegnet på nytt hvert bilde fra det oppdraget ber om med dot(). Bildene har egen kant, og med add = 1 legges de oppå som lys.
export class Dots {
  constructor(group) {
    const g = new THREE.InstancedBufferGeometry();
    const plane = new THREE.PlaneGeometry(1, 1);
    g.index = plane.index;
    g.setAttribute('position', plane.attributes.position);
    this.spot = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);  // sted og størrelse
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);  // bilde, hvor tett, hvor mye som er lys, og vinkel
    this.tint = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);  // farge, og hvordan den ligger: 0 mot deg, 1 på veggen, 2 på bakken
    for (const [name, a] of [['spot', this.spot], ['look', this.look], ['tint', this.tint]]) { a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a); }
    g.instanceCount = this.n = 0;
    this.map = null;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: uniforms(), transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: /* glsl */`
        attribute vec4 spot, look, tint; varying vec2 vUv, vIn; varying vec4 vLook; varying vec3 vTint, vP;
        void main() {
          vec3 view = spot.xyz - cameraPosition; float d = length(view); view /= max(d, 0.001);
          vec3 right = normalize(cross(view, vec3(0.0, 1.0, 0.0)) + 1e-5), up = cross(right, view);
          float s = sin(look.w), c = cos(look.w);
          vec2 p = position.xy;
          if (tint.w > 1.5) { right = vec3(c, 0.0, -s); up = vec3(-s, 0.0, -c); }
          else if (tint.w > 0.5) { right = vec3(c, 0.0, -s); up = vec3(0.0, 1.0, 0.0); }
          else p = mat2(c, s, -s, c) * p;
          vP = spot.xyz + (right * p.x + up * p.y) * spot.w;
          vIn = position.xy + 0.5;
          float cell = look.x;
          vUv = (vec2(mod(cell, ${ACROSS}.0), ${DOWN - 1}.0 - floor(cell / ${ACROSS}.0)) + 0.01 + vIn * 0.98) / vec2(${ACROSS}.0, ${DOWN}.0);
          vLook = look; vTint = tint.rgb;
          gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0);
          if (look.z > 0.5) { vec4 front = projectionMatrix * viewMatrix * vec4(vP - view * min(0.3, d * 0.3), 1.0); gl_Position.z = front.z / front.w * gl_Position.w; }
        }`,
      fragmentShader: /* glsl */`
        uniform sampler2D uPics; varying vec2 vUv, vIn; varying vec4 vLook; varying vec3 vTint, vP;
        ${DUSTY}
        void main() {
          vec4 c = texture2D(uPics, vUv);
          if (c.a < 0.004) discard;
          c.rgb /= c.a;
          float d = distance(vP, cameraPosition), far = exp(-pow(d * uThick, 1.35));
          float a = c.a * vLook.y * smoothstep(0.12, 0.4, d);
          vec3 lit = c.rgb * vTint;
          lit = mix(airAt((vP - cameraPosition) / d), lit, vLook.z > 0.5 ? 1.0 : 0.45 + 0.55 * far) * uDim;
          gl_FragColor = vec4(lit, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLook.z));
        }`,
    }));
    this.mesh.frustumCulled = this.mesh.visible = false;
    this.mesh.renderOrder = 14;
    this.mesh.name = 'lysene i oppdraget';
    group.add(this.mesh);
  }

  begin() { this.n = 0; }

  dot(x, y, z, size, pic = PIC.glow, { tint = [1, 1, 1], alpha = 1, add = 0, turn = 0, lies = 0 } = {}) {
    if (this.n >= MOST || !(size > 0) || !(alpha > 0.004)) return;
    const i = this.n++;
    this.spot.setXYZW(i, x, y, z, size);
    this.look.setXYZW(i, pic, alpha, add, turn);
    this.tint.setXYZW(i, ...tint, lies);
  }

  glow(x, y, z, size, tint = [1, 0.75, 0.3], alpha = 0.8) { this.dot(x, y, z, size, PIC.glow, { tint, alpha, add: 1 }); }

  end() {
    const { mesh, n } = this;
    mesh.visible = n > 0;
    if (!n) return;
    if (!this.map) mesh.material.uniforms.uPics.value = this.map = pictures();
    mesh.geometry.instanceCount = n;
    for (const a of [this.spot, this.look, this.tint]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
  }

  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.map?.dispose(); }
}

// --- Tegningene ---

const INK = '#3b2210';
// Alle bildene i ett ark. De er tegnet med samme brune strek som skiltene i jungelen.
export function sheet() {
  const canvas = Object.assign(document.createElement('canvas'), { width: ACROSS * CELL, height: DOWN * CELL });
  const pen = canvas.getContext('2d');
  Object.assign(pen, { lineJoin: 'round', lineCap: 'round' });
  const cell = (i, f) => { pen.save(); pen.translate((i % ACROSS + 0.5) * CELL, (Math.floor(i / ACROSS) + 0.5) * CELL); f(pen); pen.restore(); };
  cell(PIC.glow, () => { const g = pen.createRadialGradient(0, 0, 0, 0, 0, 62); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,.72)'); g.addColorStop(0.4, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(-64, -64, 128, 128); });
  ICONS.forEach((draw, i) => cell(1 + i, () => { cloud(pen); pen.translate(0, -6); draw(pen); }));
  cell(PIC.foot, () => { pen.fillStyle = '#4a2c14'; oval(pen, 0, 14, 20, 30); pen.fill(); for (let i = 0; i < 4; i++) { oval(pen, -17 + i * 11, -30 + 4 * Math.abs(i - 1.3), 6.5, 9); pen.fill(); } oval(pen, 28, 0, 7, 12, 0.7); pen.fill(); });
  const carved = (f) => () => { pen.shadowColor = 'rgba(255,255,255,.9)'; pen.shadowBlur = 12; pen.strokeStyle = pen.fillStyle = '#fff'; pen.lineWidth = 9; f(); };
  cell(PIC.note, carved(() => { oval(pen, -14, 26, 15, 11, -0.4); pen.fill(); line(pen, [0, 24], [0, -36], [26, -22], [26, -4]); pen.stroke(); }));
  cell(PIC.sun, carved(() => { oval(pen, 0, 0, 18, 18); pen.stroke(); for (let i = 0; i < 8; i++) { const a = i * PI / 4; line(pen, [cos(a) * 32, sin(a) * 32], [cos(a) * 46, sin(a) * 46]); pen.stroke(); } }));
  cell(PIC.moon, carved(() => { pen.beginPath(); pen.arc(0, 0, 38, 0.6, 5.68); pen.arc(18, 0, 26, 5.1, 1.18, true); pen.closePath(); pen.stroke(); }));
  cell(PIC.fruit, carved(() => { banana(pen, 1); pen.stroke(); }));
  cell(PIC.fish, carved(() => { oval(pen, -6, 0, 32, 20); pen.stroke(); line(pen, [26, 0], [46, -18], [46, 18], [26, 0]); pen.stroke(); oval(pen, -20, -4, 3, 3); pen.fill(); }));
  cell(PIC.star, () => { pen.fillStyle = '#fff'; pen.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 9 : 54; pen.lineTo(cos(i * PI / 4) * r, sin(i * PI / 4) * r); } pen.fill(); });
  cell(PIC.ring, () => { pen.strokeStyle = '#fff'; pen.lineWidth = 7; oval(pen, 0, 0, 50, 50); pen.stroke(); });
  cell(PIC.tick, () => { for (const [w, c] of [[30, INK], [16, '#8ee04a']]) { pen.lineWidth = w; pen.strokeStyle = c; line(pen, [-32, 2], [-8, 28], [36, -28]); pen.stroke(); } });
  cell(PIC.crumb, () => { for (let i = 0; i < 9; i++) { pen.fillStyle = i % 3 ? '#d79a4e' : '#fff0d2'; oval(pen, 40 * cos(i * 2.4) * (0.3 + 0.08 * i), 36 * sin(i * 2.4) * (0.3 + 0.08 * i), 5 + i % 4 * 2, 5 + i % 3 * 2); pen.fill(); } });
  cell(PIC.flame, () => { for (const [k, c] of [[1, 'rgba(255,255,255,.55)'], [0.66, 'rgba(255,255,255,.8)'], [0.36, '#fff']]) { pen.fillStyle = c; pen.beginPath(); pen.moveTo(0, 56 - 100 * k); pen.bezierCurveTo(34 * k, 10, 36 * k, 40, 0, 56); pen.bezierCurveTo(-36 * k, 40, -34 * k, 16, 0, 56 - 100 * k); pen.fill(); } });
  cell(PIC.bubble, () => { pen.strokeStyle = 'rgba(255,255,255,.9)'; pen.lineWidth = 5; oval(pen, 0, 0, 44, 44); pen.stroke(); pen.fillStyle = 'rgba(255,255,255,.14)'; pen.fill(); pen.fillStyle = '#fff'; oval(pen, -16, -18, 9, 6, -0.7); pen.fill(); });
  const paw = () => { oval(pen, 0, 14, 21, 17); pen.fill(); for (const [x, y, t] of [[-27, -8, -0.4], [-10, -25, -0.1], [10, -25, 0.1], [27, -8, 0.4]]) { oval(pen, x, y, 8.5, 12, t); pen.fill(); } };
  cell(PIC.paw, () => { cloud(pen); pen.translate(0, -8); pen.fillStyle = '#e8713a'; paw(); });
  cell(PIC.print, () => { pen.scale(1.5, 1.5); pen.fillStyle = '#3d2412'; paw(); });
  cell(PIC.bit, () => { pen.fillStyle = '#fff'; pen.fillRect(-22, -40, 44, 80); });
  return canvas;
}

function pictures() {
  const map = new THREE.CanvasTexture(sheet());
  map.colorSpace = THREE.SRGBColorSpace;
  map.premultiplyAlpha = true;
  map.anisotropy = 2;
  return map;
}

// Ett bilde fra arket på en annen tavle.
export function stamp(pen, from, i, x, y, size) { pen.drawImage(from, (i % ACROSS) * CELL, Math.floor(i / ACROSS) * CELL, CELL, CELL, x - size / 2, y - size / 2, size, size); }

function oval(pen, x, y, a, b, turn = 0) { pen.beginPath(); pen.ellipse(x, y, a, b, turn, 0, 2 * PI); }
function line(pen, ...points) { pen.beginPath(); for (const [x, y] of points) pen.lineTo(x, y); }
function banana(pen, k) { pen.beginPath(); pen.moveTo(-34 * k, -18 * k); pen.quadraticCurveTo(-18 * k, 24 * k, 34 * k, 14 * k); pen.quadraticCurveTo(36 * k, 26 * k, 22 * k, 30 * k); pen.quadraticCurveTo(-34 * k, 38 * k, -44 * k, -12 * k); pen.closePath(); }
const inked = (pen, fill, wide = 5) => { pen.fillStyle = fill; pen.fill(); pen.lineWidth = wide; pen.strokeStyle = INK; pen.stroke(); };

// Tankeboblen som henger over den som trenger hjelp.
function cloud(pen) {
  const blobs = [[0, -8, 48, 42], [-28, -2, 26, 28], [28, -2, 26, 28], [0, 14, 38, 26]];
  for (const [grow, c] of [[6, INK], [0, '#fff3d6']]) { pen.fillStyle = c; for (const [x, y, a, b] of blobs) { oval(pen, x, y, a + grow, b + grow); pen.fill(); } }
  oval(pen, 4, 52, 8, 6); inked(pen, '#fff3d6', 4);
}

const ICONS = [
  (p) => { for (const x of [-14, 0, 14]) { p.lineWidth = 5; p.strokeStyle = '#c98f4b'; p.beginPath(); p.moveTo(x, -10); p.bezierCurveTo(x - 8, -18, x + 8, -24, x, -34); p.stroke(); } p.beginPath(); p.arc(0, 0, 32, 0, PI); p.closePath(); inked(p, '#c4552d'); oval(p, 0, 0, 32, 7); inked(p, '#ffb63d'); },
  (p) => { line(p, [-34, 22], [-34, -14], [-17, 2], [0, -26], [17, 2], [34, -14], [34, 22]); p.closePath(); inked(p, '#ffc53a'); for (const [x, c] of [[-18, '#e8452e'], [0, '#3fa9e8'], [18, '#e8452e']]) { oval(p, x, 12, 5, 5); inked(p, c, 3); } },
  (p) => { line(p, [-9, -32], [-9, -14], [-28, 22], [28, 22], [9, -14], [9, -32]); p.closePath(); inked(p, '#dff4f2'); line(p, [-19, 4], [-28, 22], [28, 22], [19, 4]); p.closePath(); inked(p, '#b44fd8'); for (const [x, y, r] of [[-6, 12, 4], [8, 8, 5], [2, -6, 3]]) { oval(p, x, y, r, r); p.fillStyle = '#ffd9ff'; p.fill(); } },
  (p) => { p.beginPath(); p.moveTo(0, 26); for (let i = 0; i <= 6; i++) { const a = PI + (i / 6) * PI; p.lineTo(cos(a) * (36 + 3 * (i % 2)), sin(a) * (34 + 3 * (i % 2)) + 6); } p.closePath(); inked(p, '#ff9db4'); p.lineWidth = 3; for (let i = 1; i < 6; i++) { const a = PI + (i / 6) * PI; line(p, [0, 24], [cos(a) * 32, sin(a) * 30 + 6]); p.stroke(); } oval(p, 0, 14, 12, 12); inked(p, '#ffffff', 4); },
  (p) => { p.lineWidth = 7; p.strokeStyle = INK; line(p, [-14, 20], [-14, -24], [22, -30], [22, 12]); p.stroke(); for (const [x, y, c] of [[-23, 20, '#3fa9e8'], [13, 13, '#e8452e']]) { oval(p, x, y, 12, 9, -0.3); inked(p, c); } },
  (p) => { p.beginPath(); p.moveTo(0, -38); p.bezierCurveTo(30, -8, 26, 14, 0, 16); p.bezierCurveTo(-26, 14, -26, -4, 0, -38); inked(p, '#ff8a1f'); p.beginPath(); p.moveTo(0, -14); p.bezierCurveTo(12, 0, 10, 12, 0, 13); p.bezierCurveTo(-10, 12, -12, 2, 0, -14); p.fillStyle = '#ffe36a'; p.fill(); line(p, [-28, 14], [28, 14], [16, 28], [-16, 28]); p.closePath(); inked(p, '#9a9a90'); },
  (p) => { for (const s of [-1, 1]) { oval(p, s * 28, -2, 11, 13); inked(p, '#d9a06a'); } oval(p, 0, -4, 28, 28); inked(p, '#5a3a22'); oval(p, 0, 2, 20, 18); p.fillStyle = '#e8b880'; p.fill(); for (const s of [-1, 1]) { oval(p, s * 8, -3, 4.5, 6); p.fillStyle = INK; p.fill(); oval(p, s * 8 + 1.5, -5, 1.6, 2); p.fillStyle = '#fff'; p.fill(); } p.lineWidth = 4; p.strokeStyle = INK; p.beginPath(); p.arc(0, 6, 7, 0.3, PI - 0.3); p.stroke(); },
  (p) => { line(p, [14, 12], [32, 30]); p.lineWidth = 13; p.strokeStyle = INK; p.stroke(); p.lineWidth = 6; p.strokeStyle = '#c98f4b'; p.stroke(); oval(p, -6, -8, 25, 25); inked(p, '#cdeef2', 6); oval(p, -6, -4, 8, 12); p.fillStyle = '#4a2c14'; p.fill(); for (let i = 0; i < 3; i++) { oval(p, -14 + i * 8, -20, 3.4, 4.4); p.fill(); } },
  (p) => { p.lineWidth = 5; p.strokeStyle = INK; p.beginPath(); p.arc(0, -24, 10, PI, 0); p.stroke(); oval(p, 0, 2, 25, 24); inked(p, '#ffb63d'); p.lineWidth = 3; for (const x of [-12, 0, 12]) { p.beginPath(); p.ellipse(0, 2, Math.abs(x) || 0.1, 24, 0, x < 0 ? PI / 2 : -PI / 2, x < 0 ? 1.5 * PI : PI / 2); p.stroke(); } for (const y of [-22, 26]) { line(p, [-13, y], [13, y]); p.lineWidth = 8; p.stroke(); } },
  (p) => { p.beginPath(); p.rect(-34, -28, 68, 52); inked(p, '#c98f4b', 6); p.beginPath(); p.rect(-26, -20, 52, 36); inked(p, '#a9e0f0', 3); line(p, [-26, 16], [-10, -4], [2, 8], [12, -2], [26, 16]); p.closePath(); p.fillStyle = '#3f9a45'; p.fill(); oval(p, 14, -11, 5, 5); p.fillStyle = '#ffd23a'; p.fill(); },
  (p) => { line(p, [0, -36], [24, -8], [0, 24], [-24, -8]); p.closePath(); inked(p, '#e8452e'); line(p, [0, -36], [24, -8], [0, -8]); p.closePath(); p.fillStyle = '#ffd23a'; p.fill(); line(p, [0, 24], [-24, -8], [0, -8]); p.closePath(); p.fill(); p.lineWidth = 4; p.strokeStyle = INK; line(p, [0, -36], [0, 24]); p.stroke(); line(p, [-24, -8], [24, -8]); p.stroke(); p.beginPath(); p.moveTo(0, 24); p.bezierCurveTo(16, 30, 4, 36, 24, 34); p.stroke(); },
  (p) => { banana(p, 0.9); inked(p, '#ffd23a'); oval(p, 14, -14, 15, 15); inked(p, '#e8452e'); line(p, [14, -28], [20, -38]); p.stroke(); },
  (p) => { line(p, [-24, 24], [0, -36], [24, 24]); p.closePath(); inked(p, '#ff5fa0'); for (const [x, y] of [[-8, 8], [8, 14], [1, -10]]) { oval(p, x, y, 5, 5); p.fillStyle = '#ffe36a'; p.fill(); } oval(p, 0, -36, 6, 6); inked(p, '#ffe36a', 4); },
];

// --- Formene ---

const at = (x, y, z, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().makeScale(sx, sy, sz).setPosition(x, y, z);
const ball = (p, r, [x, y, z], tint, scale = [1, 1, 1], d = 2) => p.add(new THREE.IcosahedronGeometry(r, d), at(x, y, z, ...scale), tint, 0.3);

export const SHAPES = {
  // Skålen med suppe: dreid leire med stripe, og noe godt som flyter.
  soup() {
    const all = new Pile();
    const clay = all.as(CLAY);
    clay.add(new THREE.LatheGeometry([[0.001, 0], [0.07, 0], [0.075, 0.012], [0.12, 0.05], [0.142, 0.1], [0.146, 0.125], [0.134, 0.127], [0.128, 0.105]].map(([r, y]) => new THREE.Vector2(r, y)), 22), at(0, 0, 0), RED);
    clay.add(new THREE.TorusGeometry(0.141, 0.007, 5, 22).rotateX(PI / 2), at(0, 0.088, 0), CREAM, 0.3);
    all.as(FRUIT).add(new THREE.CircleGeometry(0.131, 20).rotateX(-PI / 2), at(0, 0.11, 0), [3.4, 1.5, 0.25], 0.3);
    for (let i = 0; i < 7; i++) ball(all.as(FRUIT), 0.018, [0.085 * cos(i * 2.4) * (0.4 + 0.1 * i), 0.114, 0.085 * sin(i * 2.4) * (0.4 + 0.1 * i)], [LIME, RED, CREAM][i % 3], [1, 0.6, 1], 1);
    return all;
  },

  // Boblesopp, månelilje, krystallmose, honning, fjær og solbær.
  cap() { const p = new Pile(); p.as(FRUIT).rod([0, 0, 0], [0, 0.13, 0], 0.024, CREAM, 8); p.as(FRUIT).add(new THREE.SphereGeometry(0.1, 16, 7, 0, 6.2832, 0, 1.6), at(0, 0.11, 0, 1, 0.8, 1), [0.9, 1.1, 3.6], 0.3); for (let i = 0; i < 6; i++) ball(p, 0.014, [0.068 * cos(i), 0.165, 0.068 * sin(i)], CREAM, [1, 0.6, 1], 1); return p; },
  lily() { const p = new Pile(); for (let i = 0; i < 7; i++) { const a = i * 0.9; const [c, s] = [cos(a), sin(a)]; p.as(CLOTH).quad([0.02 * c, 0.05, 0.02 * s], [0.07 * c - 0.035 * s, 0.1, 0.07 * s + 0.035 * c], [0.14 * c, 0.13, 0.14 * s], [0.07 * c + 0.035 * s, 0.1, 0.07 * s - 0.035 * c], i % 2 ? CREAM : [2.6, 2.1, 3.2]); } ball(p, 0.028, [0, 0.085, 0], GOLD, [1, 1, 1], 1); p.rod([0, 0, 0], [0, 0.08, 0], 0.01, LIME, 5); return p; },
  crystal() { const p = new Pile(); for (let i = 0; i < 5; i++) { const a = i * 1.3; p.add(new THREE.ConeGeometry(0.028, 0.14 + 0.05 * (i % 3), 5), new THREE.Matrix4().makeRotationZ(0.35 * cos(a)).multiply(new THREE.Matrix4().makeRotationX(0.35 * sin(a))).setPosition(0.04 * cos(a), 0.07, 0.04 * sin(a)), [0.6, 3, 3.2], 0.3); } return p; },
  honey() { const p = new Pile(); p.as(CLAY).add(new THREE.LatheGeometry([[0.001, 0], [0.055, 0], [0.085, 0.05], [0.08, 0.1], [0.055, 0.13], [0.06, 0.145]].map(([r, y]) => new THREE.Vector2(r, y)), 16), at(0, 0, 0), WOOD); ball(p.as(FRUIT), 0.055, [0, 0.135, 0], GOLD, [1, 0.45, 1]); return p; },
  feather() { const p = new Pile(); for (let i = 0; i < 9; i++) { const y = 0.02 + i * 0.026, w = 0.042 * sin((i + 1) / 10 * PI) + 0.008; for (const s of [-1, 1]) p.as(CLOTH).quad([0, y, 0], [s * w, y + 0.022, 0.004], [s * w * 0.9, y + 0.046, 0.004], [0, y + 0.026, 0], [TEAL, BLUE, TEAL][i % 3]); } p.rod([0, -0.03, 0], [0, 0.26, 0], 0.004, CREAM, 4); return p; },
  berries() { const p = new Pile(); for (let i = 0; i < 9; i++) ball(p.as(FRUIT), 0.03, [0.05 * cos(i * 2.4), 0.03 + 0.018 * i, 0.05 * sin(i * 2.4)], i % 3 ? [3.2, 0.5, 0.7] : PINK, [1, 1, 1], 1); p.rod([0, 0.1, 0], [0.02, 0.24, 0], 0.008, LIME, 5); return p; },
  // Skjellet er to halvdeler, så det kan åpne seg.
  clam(top) {
    const p = new Pile().as(CLAY);
    const g = new THREE.SphereGeometry(0.34, 18, 6, 0, 2 * PI, 0, PI / 2);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const [x, y, z] = [q.getX(i), q.getY(i), q.getZ(i)]; const a = Math.atan2(z, x); const k = 1 + 0.07 * cos(a * 9); q.setXYZ(i, x * k, y * 0.55 * (1 + 0.05 * cos(a * 9)), z * k); }
    g.computeVertexNormals();
    const turn = top ? at(0, 0, 0.3) : new THREE.Matrix4().makeRotationX(PI).setPosition(0, 0, 0.3);
    p.add(g, turn, top ? [2.6, 1.3, 1.7] : [2, 1.05, 1.45], 0.3);
    p.add(new THREE.CircleGeometry(0.31, 18).rotateX(top ? PI / 2 : -PI / 2), at(0, top ? -0.004 : 0.004, 0.3), [3, 2.4, 2.6], 0.3);
    return p;
  },
  // Det dyret snuser fram: sløyfa, bjella, kortet, og til slutt gaven med lokk.
  bow() { const p = new Pile(); const c = p.as(CLOTH); for (const s of [-1, 1]) { for (const z of [-0.012, 0.012]) c.quad([0, 0.06, z], [s * 0.1, 0.115, z * 2], [s * 0.115, 0.055, z * 2.4], [s * 0.095, 0.005, z * 2], PINK); p.rod([0, 0.055, 0], [s * 0.075, -0.075, 0.01], 0.012, PINK, 5); } ball(c, 0.027, [0, 0.06, 0], RED, [1, 1.1, 1]); return p; },
  bell() { const p = new Pile(); ball(p.as(METAL), 0.062, [0, 0.06, 0], GOLD, [1, 0.96, 1], 3); p.as(METAL).add(new THREE.TorusGeometry(0.0625, 0.006, 6, 24).rotateX(PI / 2), at(0, 0.058, 0), PALE, 0.3); p.as(METAL).add(new THREE.TorusGeometry(0.017, 0.005, 6, 12), at(0, 0.132, 0), GOLD, 0.3); p.box([0, 0.014, 0], [0.07, 0.014, 0.012], { tint: DARK }); return p; },
  card() { const p = new Pile(); const c = p.as(CLOTH); c.box([0, 0.06, 0], [0.17, 0.12, 0.008], { tint: CREAM, skew: 0.02 }); for (const z of [-0.006, 0.006]) { ball(c, 0.022, [0, 0.048, z], RED, [1.1, 0.9, 0.2]); for (const x of [-0.033, -0.012, 0.012, 0.033]) ball(c, 0.01, [x, 0.079 - 8 * x * x, z], RED, [1, 1.2, 0.3]); } return p; },
  gift() {
    const p = new Pile(), c = p.as(CLOTH);
    c.box([0, 0.13, 0], [0.3, 0.25, 0.3], { tint: TEAL, skew: 0.012 });
    c.box([0, 0.13, 0], [0.066, 0.254, 0.31], { tint: GOLD, skew: 0.01 });
    c.box([0, 0.13, 0], [0.31, 0.254, 0.066], { tint: GOLD, skew: 0.01 });
    c.box([0, 0.254, 0], [0.265, 0.012, 0.265], { tint: [0.22, 0.13, 0.08] }); // mørkt nedi, når lokket er av
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (const y of [0.07, 0.19]) for (const [dx, dz] of [[x * 0.09, z * 0.152], [x * 0.152, z * 0.09]]) ball(c, 0.017, [dx, y, dz], CREAM, dx === x * 0.152 ? [0.25, 1, 1] : [1, 1, 0.25], 1);
    return p;
  },
  lid() {
    const p = new Pile(), c = p.as(CLOTH);
    c.box([0, 0.02, 0], [0.33, 0.055, 0.33], { tint: TEAL, skew: 0.012 });
    c.box([0, 0.022, 0], [0.068, 0.057, 0.336], { tint: GOLD, skew: 0.01 });
    c.box([0, 0.022, 0], [0.336, 0.057, 0.068], { tint: GOLD, skew: 0.01 });
    const b = p.as(FRUIT);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.78, [x, z] = [cos(a), sin(a)]; b.tube([0, 0.055, 0], [x * 0.06, 0.12, z * 0.06], 0.024, RED); b.tube([x * 0.06, 0.12, z * 0.06], [x * 0.115, 0.075, z * 0.115], 0.028, RED); b.tube([x * 0.115, 0.075, z * 0.115], [0, 0.055, 0], 0.022, RED); }
    ball(b, 0.03, [0, 0.07, 0], GOLD, [1, 0.8, 1]);
    return p;
  },
  pearl() { const p = new Pile(); ball(p.as(METAL), 0.1, [0, 0, 0], [3.4, 3.1, 3.3], [1, 1, 1], 3); return p; },
  // Sporene etter kaken, og det noen mistet.
  cake() { const p = new Pile(); p.as(CLAY).add(new THREE.CylinderGeometry(0.2, 0.17, 0.02, 22), at(0, 0.01, 0), CREAM, 0.3); p.as(FRUIT).add(new THREE.CylinderGeometry(0.15, 0.15, 0.1, 18, 1, false, 0.4, 1.1), at(0, 0.07, 0), [2.4, 1.3, 0.6], 0.3); p.as(FRUIT).add(new THREE.CylinderGeometry(0.152, 0.152, 0.02, 18, 1, false, 0.4, 1.1), at(0, 0.125, 0), PINK, 0.3); ball(p.as(FRUIT), 0.022, [0.09, 0.15, 0.08], RED); for (let i = 0; i < 12; i++) ball(p.as(FRUIT), 0.012, [0.13 * cos(i * 2.4), 0.026, 0.13 * sin(i * 2.4)], i % 2 ? [2.4, 1.3, 0.6] : PINK, [1, 0.7, 1], 0); return p; },
  tuft(tint) { const p = new Pile(); for (let i = 0; i < 14; i++) { const a = i * 2.4, r = 0.03 + 0.006 * i; p.as(STRAW).rod([0.02 * cos(a), 0, 0.02 * sin(a)], [r * cos(a), 0.12 + 0.03 * (i % 3), r * sin(a)], 0.011, tint.map((c) => c * (0.8 + 0.07 * (i % 5))), 4); } return p; },
  stick() { const p = new Pile(); for (const s of [-1, 1]) { p.rod([-0.17, 0.03, s * 0.05], [0.15, 0.03, s * 0.09], 0.012, PALE, 7); ball(p, 0.03, [-0.17, 0.03, s * 0.05], RED, [1.3, 1, 1]); } return p; },
  hook() { const p = new Pile(); p.rod([-0.25, 0.02, 0], [0.12, 0.03, 0.05], 0.011, PALE, 6); ball(p, 0.04, [0.18, 0.05, 0], RED); ball(p, 0.03, [0.18, 0.085, 0], CREAM); p.add(new THREE.TorusGeometry(0.03, 0.005, 4, 10, 4.2), at(0.27, 0.03, 0), [2, 2, 2], 0.3); return p; },
  toy() { const p = new Pile(); for (const [i, c] of [RED, BLUE, GOLD].entries()) ball(p.as(CLOTH), 0.055, [0.085 * cos(i * 2.1), 0.055, 0.085 * sin(i * 2.1)], c); return p; },
  log() { const p = new Pile(); ball(p.as(CLOTH), 0.13, [0, 0.13, 0], RED, [1, 1, 1], 2); p.as(CLOTH).add(new THREE.TorusGeometry(0.131, 0.016, 5, 20), at(0, 0.13, 0), CREAM, 0.3); return p; },
  // Lykten til bruene: papir i ribber med tre oppe og nede. lit er samme lykt med lys i.
  lantern(lit) {
    const p = new Pile();
    p.as(CLOTH).add(new THREE.LatheGeometry([[0.07, 0], [0.14, 0.06], [0.165, 0.15], [0.14, 0.24], [0.07, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 12), at(0, 0, 0), lit ? [7, 4.2, 1.2] : [1.1, 1.05, 0.95]);
    for (const y of [-0.015, 0.3]) p.add(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 12), at(0, y, 0), DARK, 0.3);
    for (let i = 0; i < 6; i++) { const a = i * PI / 3; const pts = [[0.075, 0], [0.146, 0.06], [0.171, 0.15], [0.146, 0.24], [0.075, 0.3]]; for (let k = 1; k < 5; k++) p.rod([pts[k - 1][0] * cos(a), pts[k - 1][1], pts[k - 1][0] * sin(a)], [pts[k][0] * cos(a), pts[k][1], pts[k][0] * sin(a)], 0.005, WOOD, 3); }
    p.rod([0, 0.3, 0], [0, 0.62, 0], 0.008, [0.8, 1, 0.5], 4);
    p.rod([0, -0.03, 0], [0, -0.16, 0], 0.012, RED, 5);
    return p;
  },
  // Rammen rundt bildet du leter etter. Selve bildet er for seg.
  frame() {
    const p = new Pile();
    for (const s of [-1, 1]) { p.box([0, s * 0.113, 0], [0.36, 0.026, 0.024], { tint: PALE, skew: 0.05, seed: s }); p.box([s * 0.167, 0, 0], [0.026, 0.25, 0.024], { tint: WOOD, skew: 0.05, seed: 3 + s }); }
    for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let i = 0; i < 3; i++) p.rod([x * 0.167 - 0.022, y * 0.113 - 0.014 + 0.012 * i, 0.015], [x * 0.167 + 0.022, y * 0.113 - 0.006 + 0.012 * i, 0.015], 0.004, [0.8, 1, 0.5], 4);
    p.box([0, 0, -0.012], [0.32, 0.21, 0.004], { tint: DARK });
    return p;
  },
  // Dragen: fire felt av stoff på et kors av bambus, med hale.
  kite() {
    const p = new Pile();
    const [top, right, low, left, mid] = [[0, 0.62, 0], [0.5, 0.12, -0.05], [0, -0.62, 0], [-0.5, 0.12, -0.05], [0, 0.12, 0.05]];
    for (const [a, b, tint] of [[top, left, RED], [left, low, GOLD], [low, right, RED], [right, top, GOLD]]) { const m = [0, 1, 2].map((k) => (a[k] + b[k]) / 2); p.as(CLOTH).quad(mid, a, m, b, tint); }
    p.rod(top, low, 0.012, PALE, 6);
    p.rod(left, mid, 0.01, PALE, 6);
    p.rod(mid, right, 0.01, PALE, 6);
    let was = low;
    for (let i = 1; i < 9; i++) { const now = [0.09 * sin(i * 1.2), -0.62 - 0.12 * i, 0.05 * cos(i)]; p.rod(was, now, 0.004, CREAM, 3); if (i % 2) for (const s of [-1, 1]) p.as(CLOTH).quad(now, [now[0] + s * 0.07, now[1] + 0.03, now[2]], [now[0] + s * 0.07, now[1] - 0.03, now[2]], now, [TEAL, PINK, LIME, BLUE][(i >> 1) % 4]); was = now; }
    return p;
  },
  fruit(kind) {
    const p = new Pile();
    const f = p.as(FRUIT);
    if (kind === 0) { ball(f, 0.13, [0, 0, 0], RED, [1, 0.94, 1]); p.rod([0, 0.11, 0], [0.02, 0.19, 0], 0.01, DARK, 5); p.quad([0.01, 0.15, 0], [0.09, 0.19, 0.03], [0.13, 0.17, 0], [0.07, 0.14, -0.03], LIME); }
    if (kind === 1) { ball(f, 0.12, [0, 0, 0], GOLD, [0.9, 1.25, 0.9]); for (let i = 0; i < 8; i++) { const a = i * 0.8; p.rod([0.03 * cos(a), 0.13, 0.03 * sin(a)], [0.09 * cos(a), 0.27 - 0.02 * (i % 2), 0.09 * sin(a)], 0.014, LIME, 4); } }
    if (kind === 2) { let was = null; for (let i = 0; i <= 8; i++) { const a = -1.1 + i * 0.275; const now = [0.17 * sin(a), 0.1 - 0.17 * cos(a), 0]; if (was) f.tube(was, now, 0.02 + 0.022 * sin(i / 9 * PI), GOLD, 9, 0.02 + 0.022 * sin((i + 1) / 9 * PI)); was = now; } }
    return p;
  },
};

export const pulse = (t, fast = 3) => 0.5 + 0.5 * sin(t * fast);
