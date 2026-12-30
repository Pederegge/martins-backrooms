// Produsenten: romvesenet som styrer showet, en Hollywood-produsent, stor og slem, i åpen silkeskjorte og med sigar.
// Sigaren er aldri tent, og vises bare når smoke er satt: aldersgrensen i butikkene kan bli høyere av tobakk.
// I dette spillet ser man bare armen på lenet og alle TV-ene den følger med på, se Suite. Resten av figuren spares.
// Figuren lages av verktoy/lag_produsent.py og stolen av verktoy/lag_produsentstol.py. Bevegelsene heter Stå, Ramme, Klapp, Pek, Rop og Sitt.
import * as THREE from 'three';
import { FINISH, shared } from '../verden/flater.js';
import { Figure, loadFigure } from './figur.js';
import { formOf } from './livsform.js';

const FILE = './figurer/produsent.glb', CHAIR = './figurer/produsentstol.glb';
const PULSE = 2.4; // sekunder mellom hvert blink i øreproppen. Rolig, langt under tre i sekundet
const COLS = 4, ROWS = 3; // bildene i reel()
const smooth = THREE.MathUtils.smoothstep;
const UNIFORMS = ['uFog', 'uTime', 'uFogColour', 'uShade', 'uGrade', 'uDeep', 'uBlast', 'uNoise', 'uDrift', 'uDriftAt', 'uBeyond', 'uBeyondAt', 'uVivid', 'uPunch', 'uToneLow', 'uToneHigh', 'uFine'];

// Alle bildene samlet i ett, så hele skjermveggen er ett tegnekall.
export async function reel(urls) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048; canvas.height = 864;
  const g = canvas.getContext('2d'), [w, h] = [canvas.width / COLS, canvas.height / ROWS];
  await Promise.all(urls.slice(0, COLS * ROWS).map(async (url, i) => {
    const image = new Image();
    image.src = url;
    await image.decode();
    const cut = Math.min(image.width / w, image.height / h);
    g.drawImage(image, (image.width - w * cut) / 2, (image.height - h * cut) / 2, w * cut, h * cut, (i % COLS) * w, Math.floor(i / COLS) * h, w, h);
  }));
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}

export class Producer {
  static load() { return loadFigure(FILE); }

  constructor(file, light, { smoke = null } = {}) {
    this.figure = new Figure(file, light, { own: true, wet: 0.35, form: formOf('produsent') });
    this.root = this.figure.root;
    this.figure.uniforms.uDried.value = 0;
    // smoke: 'hånd', 'munn' eller null.
    for (const m of this.figure.meshes) if (m.name.startsWith('Sigar')) m.visible = m.name === { hånd: 'Sigar', munn: 'SigarMunn' }[smoke];
    this.bulb = this.figure.meshes.find((m) => m.name === 'Lykt');
    this.time = 0;
    this.live = 1;   // styrken på det røde lyset
    this.play('Stå');
  }

  play(name, options) { this.figure.play(name, { fade: 0.4, once: !['Stå', 'Klapp', 'Sitt'].includes(name), ...options }); }

  update(delta, eye) {
    this.time += delta;
    this.figure.update(delta, eye);
    // Lyset tennes fort og dør ut sakte, som en glødetråd.
    const beat = (this.time % PULSE) / PULSE;
    const glow = this.glow = this.live * (0.12 + 0.88 * smooth(beat, 0, 0.12) * (1 - smooth(beat, 0.42, 0.85)));
    this.bulb?.material.userData.glow?.set(0.12 + 0.75 * glow, 0.002 + 0.012 * glow, 0.002 + 0.008 * glow);
  }

  dispose() { this.figure.dispose(); }
}

// --- Stolen, armen og veggen av TV-er ---

const ARM = /^(Overarm|Underarm|Hånd|Finger\d)L\d?$/;
const [FAR, CURVE] = [2.9, 5.2];             // meter fra stolen til veggen, og hvor rund veggen er
const [WIDE, HIGH, GAP] = [0.86, 0.484, 0.045]; // én skjerm
const [ACROSS, UP] = [8, 5];
// Når fingrene treffer lenet i Sitt, i sekunder, og hvor hardt. Tre raske rekker, tre langsomme slag, og så knytter neven seg.
export const TAPS = [...[6, 19, 32].flatMap((go) => [4, 6, 8].map((k) => [(go + k) / 24, 0.6])), ...[58, 72, 86].map((go) => [(go + 10) / 24, 1])];
export const CLENCH = 124 / 24;
const spot = new THREE.Vector3(), way = new THREE.Vector3();

// Bare trekantene som følger den ene armen. Resten av figuren finnes ikke i bildet, så ingen kan gå rundt og se den.
function only(mesh, wanted) {
  const { index, attributes: { skinIndex, skinWeight } } = mesh.geometry;
  const mine = new Set(mesh.skeleton.bones.flatMap((b, i) => (wanted.test(b.name.normalize('NFC')) ? [i] : [])));
  const held = (i) => { let sum = 0; for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(i, k))) sum += skinWeight.getComponent(i, k); return sum > 0.5; };
  const list = [];
  for (let i = 0; i < index.count; i += 3) { const t = [0, 1, 2].map((k) => index.getX(i + k)); if (t.every(held)) list.push(...t); }
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.setIndex(list);
  mesh.visible = list.length > 0 && !mesh.name.startsWith('Sigar');
}

const PICTURE = /* glsl */`
  uniform sampler2D uReel, uNoise; uniform float uPower, uCutAt; uniform vec2 uBig;
  // Et bilde fra samlingen. Det glir sakte, så det ser ut som et kamera som følger noen.
  vec3 feed(float pick, vec2 at, float seed, float soft) {
    vec2 slide = 0.045 * vec2(sin(uTime * 0.23 + seed * 5.0), cos(uTime * 0.19 + seed * 3.0));
    at = clamp((at - 0.5) * (0.88 + 0.03 * sin(uTime * 0.11 + seed)) + 0.5 + slide, 0.012, 0.988);
    return texture2D(uReel, (vec2(mod(pick, 4.0), 2.0 - floor(pick / 4.0)) + at) / vec2(4.0, 3.0), soft).rgb;
  }
  float turnOf(float seed) { return floor(uTime / (6.0 + 5.0 * fract(seed * 7.13)) + seed * 9.0); }
  vec3 shown(vec2 at, float seed, float first, float big, float soft) {
    float pick = floor((big > 0.5 ? uBig.x : mod(floor(first + 0.5) + 5.0 * turnOf(seed) + 0.25, 12.0)) + 0.1);
    vec3 c = feed(pick, at, seed, soft);
    c = c * c * 0.55 + c * 1.05;
    float grey = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(vec3(grey) * vec3(0.72, 0.98, 1.10), c, big > 0.5 ? 1.0 : step(0.30, fract(seed * 3.7)) * 0.75 + 0.15);
    // Når bildet skiftes, kommer det nye inn fra svart på et halvt sekund.
    float since = big > 0.5 ? uTime - uCutAt : fract(uTime / (6.0 + 5.0 * fract(seed * 7.13)) + seed * 9.0) * 8.0;
    return c * smoothstep(0.0, 0.45, since);
  }`;

function screens(own) {
  const box = new THREE.BoxGeometry(1, 1, 0.09);
  const list = [], [wide, high] = [WIDE + GAP, HIGH + GAP];
  for (let y = 0; y < UP; y++) for (let x = 0; x < ACROSS; x++) {
    if (x >= 3 && x <= 4 && y >= 2 && y <= 3) continue; // her er den store
    list.push([(x - (ACROSS - 1) / 2) * wide, 0.42 + (y + 0.5) * high, WIDE, HIGH, 0, (x * 5 + y * 7) % 12, x + y * ACROSS]);
  }
  list.push([0, 0.42 + 3 * high, 2 * WIDE + GAP, 2 * HIGH + GAP, 1, 0, 0]);
  const mesh = new THREE.InstancedMesh(box, new THREE.ShaderMaterial({
    uniforms: own,
    vertexShader: `attribute vec3 kind; varying vec2 vAt; varying vec3 vWorld, vKind; varying float vFront;
      void main() { vAt = uv; vKind = kind; vFront = step(0.5, -normal.z); vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.0); vWorld = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${FINISH}
      ${PICTURE}
      varying vec2 vAt; varying vec3 vWorld, vKind; varying float vFront;
      void main() {
        vec2 size = vKind.y > 0.5 ? vec2(1.765, 1.013) : vec2(0.86, 0.484), m = vAt * size, edge = min(m, size - m);
        float near = min(edge.x, edge.y), glass = smoothstep(0.013, 0.016, near) * vFront;
        vec2 in_ = clamp((vAt * size - 0.014) / (size - 0.028), 0.0, 1.0), q = in_ * (1.0 - in_);
        float far = distance(cameraPosition, vWorld);
        vec3 c = shown(in_, vKind.x, vKind.z, vKind.y, 0.0);
        // Linjene i bildet ses bare på nært hold.
        c *= 1.0 - 0.22 * smoothstep(3.0, 1.0, far) * (0.5 + 0.5 * sin(m.y * 1500.0));
        c *= 0.55 + 0.45 * smoothstep(0.0, 0.16, q.x * q.y * 6.0);
        // Rødt merke oppe i hjørnet på dem som sendes nå.
        vec2 dot_ = m - vec2(0.045, size.y - 0.045);
        c = mix(c, vec3(1.0, 0.03, 0.02) * (0.55 + 0.45 * sin(uTime * 2.6)), smoothstep(0.012, 0.009, length(dot_)) * max(vKind.y, step(0.72, fract(vKind.x * 5.3))));
        vec3 frame = vec3(0.010, 0.011, 0.013) + 0.05 * vec3(0.5, 0.7, 0.9) * smoothstep(0.0025, 0.0, abs(near - 0.004)) * vFront;
        c = mix(frame, c * 1.25 * uPower + 0.004, glass);
        // Gjenskinn fra rommet skrått over glasset.
        c += 0.012 * glass * smoothstep(0.35, 0.8, in_.x * 0.6 + in_.y * 0.7);
        gl_FragColor = vec4(finish(mix(c, uFogColour, 0.5 * fogAmount(far))), 1.0);
      }`,
  }), list.length);
  const o = new THREE.Object3D(), kind = [];
  list.forEach(([x, y, w, h, big, first, cell], i) => {
    const a = x / CURVE;
    o.position.set(Math.sin(a) * CURVE, y, FAR - CURVE + Math.cos(a) * CURVE - (big ? 0.05 : 0));
    o.rotation.set(0, a, 0);
    o.scale.set(w, h, 1);
    o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
    const n = Math.sin((cell + 1) * 78.233) * 43758.5453;
    kind.push(n - Math.floor(n), big, first);
  });
  box.setAttribute('kind', new THREE.InstancedBufferAttribute(new Float32Array(kind), 3));
  mesh.frustumCulled = false;
  mesh.name = 'TV-veggen';
  return mesh;
}

// Blankt, mørkt gulv. Skjermene speiles i det, regnet ut i stedet for tegnet på nytt.
function floor(own) {
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(6.5, 48).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: own,
    vertexShader: 'varying vec3 vWorld, vLocal, vEye; uniform mat4 uHere; void main() { vLocal = position; vec4 p = modelMatrix * vec4(position, 1.0); vWorld = p.xyz; vEye = (uHere * vec4(cameraPosition, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `${FINISH}
      ${PICTURE}
      varying vec3 vWorld, vLocal, vEye;
      void main() {
        vec3 ray = normalize(vLocal - vEye); ray.y = -ray.y;
        float wear = texture2D(uNoise, vLocal.xz * 0.7).r, fine = texture2D(uNoise, vLocal.xz * 6.0).g;
        ray.x += (fine - 0.5) * 0.02; ray.y += (wear - 0.5) * 0.015;
        // Veggen er rund. To steg er nok til å treffe den.
        float z = ${FAR.toFixed(2)}, t = 0.0; vec3 hit = vLocal;
        for (int i = 0; i < 3; i++) { t = (z - vLocal.z) / max(ray.z, 0.02); hit = vLocal + ray * t; z = ${(FAR - CURVE).toFixed(2)} + sqrt(max(0.5, ${(CURVE * CURVE).toFixed(2)} - hit.x * hit.x)); }
        float along_ = asin(clamp(hit.x / ${CURVE.toFixed(2)}, -0.99, 0.99)) * ${CURVE.toFixed(2)};
        vec2 cell = vec2(along_ / ${(WIDE + GAP).toFixed(3)} + ${(ACROSS / 2).toFixed(1)}, (hit.y - 0.42) / ${(HIGH + GAP).toFixed(3)}), id = floor(cell), in_ = fract(cell);
        float on = step(0.0, id.x) * step(id.x, ${ACROSS - 1}.0) * step(0.0, id.y) * step(id.y, ${UP - 1}.0) * step(0.02, ray.z);
        float big = step(3.0, id.x) * step(id.x, 4.0) * step(2.0, id.y) * step(id.y, 3.0);
        if (big > 0.5) in_ = (cell - vec2(3.0, 2.0)) * 0.5;
        float seed = fract(sin((id.x + id.y * 8.0 + 1.0) * 78.233) * 43758.5453);
        vec2 gap = smoothstep(vec2(0.0), vec2(0.10), in_) * smoothstep(vec2(0.0), vec2(0.10), 1.0 - in_);
        vec3 c = shown(vec2(1.0 - in_.x, in_.y), seed, mod(id.x * 5.0 + id.y * 7.0, 12.0), big, 3.0) * gap.x * gap.y * on * uPower;
        float bounce = 0.13 + 0.85 * pow(1.0 - max(dot(normalize(vEye - vLocal), vec3(0.0, 1.0, 0.0)), 0.0), 3.0);
        c *= bounce * (0.55 + 0.6 * wear) * exp(-0.10 * t);
        // Lyset fra veggen på gulvet, og skyggen under stolen.
        float lit = exp(-0.55 * (${FAR.toFixed(2)} - vLocal.z)) * exp(-0.06 * vLocal.x * vLocal.x);
        c += vec3(0.020, 0.030, 0.040) * lit * uPower * (0.7 + 0.6 * wear);
        float under = length(vLocal.xz * vec2(1.0, 0.8) + vec2(0.0, 0.22));
        c *= 0.25 + 0.75 * smoothstep(0.28, 0.80, under);
        c *= smoothstep(6.4, 3.8, length(vLocal.xz));
        float far = distance(cameraPosition, vWorld);
        gl_FragColor = vec4(finish(mix(c, uFogColour, 0.5 * fogAmount(far))), 1.0);
      }`,
  }));
  mesh.name = 'Gulvet';
  return mesh;
}

// Stolen sett bakfra foran veggen av TV-er. Apene er kommet hjem, og fingrene tapper irritert på armlenet.
// Bilde nummer 0 står på den store skjermen fra start. Spilles én gang, rundt sju sekunder.
// Står i null og ser mot +Z. Alt er innenfor 6,5 meter fra stolen, og veggen er 7,3 meter bred og 3,1 meter høy.
export class Suite {
  static load(urls) { return Promise.all([Producer.load(), loadFigure(CHAIR), reel(urls)]); }

  constructor([file, chair, map], { onTap, onClench } = {}) {
    this.group = new THREE.Group();
    this.power = 1;    // 0 er alle skjermene av
    Object.assign(this, { onTap, onClench, was: -1 }); // til lyden: onTap får hvor hardt fingeren slår
    this.big = 0;
    this.own = { uReel: { value: map }, uPower: { value: 1 }, uCutAt: { value: -9 }, uBig: { value: new THREE.Vector2() }, uHere: { value: new THREE.Matrix4() }, ...Object.fromEntries(UNIFORMS.map((k) => [k, shared[k]])) };
    // Alt lys i rommet kommer fra skjermene.
    const light = { at: (x, y, z, nx, ny, nz) => {
      way.set(0, 0.12, 1).transformDirection(this.group.matrixWorld);
      const to = Math.max(0, nx * way.x + ny * way.y + nz * way.z), a = this.power;
      const s = new Array(10).fill(0);
      [0.34, 0.50, 0.62].forEach((c, i) => { s[i] = a * (c * (0.95 * to ** 1.3 + 0.075) + (ny > 0.5 ? 0.05 : 0)); });
      return s;
    } };
    this.producer = new Producer(file, light);
    for (const m of this.producer.figure.meshes) only(m, ARM);
    this.chair = new Figure(chair, light, { own: true, wet: 0.5 });
    this.chair.uniforms.uDried.value = 0;
    this.chair.uniforms.uSkin.value = 0;
    this.group.add(this.producer.root, this.chair.root, screens(this.own), floor(this.own));
    this.producer.play('Sitt', { fade: 0, once: true });
  }

  // Skifter bildet på den store skjermen.
  cut(pick = (this.big + 5) % (COLS * ROWS)) { this.big = pick; this.own.uBig.value.x = pick; this.own.uCutAt.value = shared.uTime.value; }

  update(delta, eye) {
    const { figure } = this.producer;
    this.own.uPower.value = this.power;
    this.group.updateMatrixWorld();
    this.own.uHere.value.copy(this.group.matrixWorld).invert();
    this.group.getWorldPosition(spot);
    for (const f of [figure, this.chair]) {
      f.spot ??= new THREE.Vector3();
      f.spot.copy(spot);
      f.uniforms.uLampAt.value.set(0, 1.9, FAR - 0.5).applyMatrix4(this.group.matrixWorld);
      f.uniforms.uLamp.value.set(0.55, 0.80, 1.0).multiplyScalar(1.5 * this.power);
    }
    this.producer.update(delta, eye);
    this.chair.update(delta, eye);
    const at = figure.now?.time ?? 0;
    for (const [when, hard] of TAPS) if (this.was < when && at >= when) this.onTap?.(hard);
    if (this.was < CLENCH && at >= CLENCH) this.onClench?.();
    this.was = at;
  }

  dispose() {
    this.producer.dispose();
    this.chair.dispose();
    for (const o of [...this.group.children]) { o.geometry?.dispose(); o.material?.dispose(); }
    this.own.uReel.value?.dispose();
    this.group.removeFromParent();
  }
}
