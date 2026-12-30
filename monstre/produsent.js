// Produsenten: romvesenet som styrer showet, en rasende filmmogul fra 80-tallet i slekt med de store romvesenene, med tentakler, bukseseler og mørkelilla silkeskjorte.
// Sigaren er aldri tent, og vises bare når smoke er satt: aldersgrensen i butikkene kan bli høyere av tobakk.
// I dette spillet ser man bare armen på lenet og alle TV-ene den følger med på, se Suite. Resten av figuren spares.
// Figuren lages av verktoy/lag_produsent.py og stolen av verktoy/lag_produsentstol.py. Bevegelsene heter Stå, Ramme, Klapp, Pek, Rop, Raseri og Sitt.
import * as THREE from 'three';
import { FINISH, shared } from '../verden/flater.js';
import { Figure, litMaterial, loadFigure } from './figur.js';
import { formOf } from './livsform.js';

const FILE = './figurer/produsent.glb', CHAIR = './figurer/produsentstol.glb';
const HIDE = new URL('../verden/bilder/skinn-stol.webp', import.meta.url).href;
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

// Tonet glass fra 80-tallet: mørkt øverst, nesten klart nederst, og et skrått gjenskinn. Øynene lyser gjennom.
function lens() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const g = canvas.getContext('2d'), tone = g.createLinearGradient(0, 0, 0, 128);
  tone.addColorStop(0, 'rgba(20,9,4,0.62)'); tone.addColorStop(0.45, 'rgba(58,28,10,0.20)'); tone.addColorStop(1, 'rgba(110,62,22,0.08)');
  g.fillStyle = tone; g.fillRect(0, 0, 128, 128);
  g.fillStyle = 'rgba(210,230,240,0.11)';
  for (const [x, w] of [[74, 15], [96, 5]]) { g.beginPath(); g.moveTo(x + 22, 0); g.lineTo(x + 22 + w, 0); g.lineTo(x - 30 + w, 128); g.lineTo(x - 30, 128); g.fill(); }
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
}

// Et opptak som går av seg selv og følger klokka i klippet.
async function live(url) {
  const film = document.createElement('video');
  // Hele filen hentes først. Da kan den stilles på et hvilket som helst sekund, også der tjeneren ikke gir ut deler av en fil.
  const src = await fetch(url).then((r) => (r.ok ? r.blob() : null)).then((b) => (b ? URL.createObjectURL(b) : url)).catch(() => url);
  Object.assign(film, { src, muted: true, loop: true, playsInline: true, preload: 'auto' });
  const map = new THREE.VideoTexture(film);
  Object.assign(map, { colorSpace: THREE.SRGBColorSpace, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4 });
  const wrap = (t) => (film.duration ? t % film.duration : t);
  // Går det fortere eller saktere enn klippet, stilles det bare når det er tydelig feil, så det aldri hakker.
  map.follow = (t) => { if (film.paused) film.play().catch(() => {}); if (Math.abs(film.currentTime - wrap(t)) > 0.5) film.currentTime = wrap(t); };
  map.seek = (t) => new Promise((done) => {
    film.pause();
    const ready = () => { map.needsUpdate = true; done(); };
    if (Math.abs(film.currentTime - wrap(t)) < 0.001) { ready(); return; }
    film.addEventListener('seeked', ready, { once: true });
    film.currentTime = wrap(t);
  });
  map.end = () => { film.pause(); film.removeAttribute('src'); film.load(); URL.revokeObjectURL(src); map.dispose(); };
  return new Promise((done) => { film.addEventListener('loadeddata', () => done(map), { once: true }); film.addEventListener('error', () => done(map), { once: true }); film.load(); });
}

// Fett hår: gjenskinnet ligger som et bånd tvers over strøkene og følger blikket ditt, i stedet for å være en rund flekk.
function greased(from, uniforms, root) {
  const m = litMaterial(from, uniforms), compile = m.onBeforeCompile;
  m.onBeforeCompile = (shader, ...rest) => {
    compile(shader, ...rest);
    shader.uniforms.uTurned = { value: root.matrixWorld };
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform mat4 uTurned;').replace('sheen += keyed;', `sheen += keyed;
        {
          vec3 combed = normalize(cross(wN, normalize(uTurned[0].xyz)) + 0.0001), eye_ = -normalize(vView);
          float fine_ = 0.55 + 0.9 * texture2D(uNoise, vec2(vSpot.x * 21.0, vSpot.z * 1.3)).r;
          for (int i = 0; i < 2; i++) {
            float along_ = dot(combed, normalize(normalize(uKeyAt[i] - cameraPosition - vView) + eye_));
            sheen += uKey[i] * fine_ * (0.30 * pow(max(1.0 - along_ * along_, 0.0), 60.0) + 0.07 * pow(max(1.0 - along_ * along_, 0.0), 9.0)) * step(0.0, dot(wN, eye_));
          }
          float over_ = dot(combed, normalize(vec3(0.0, 1.0, 0.0) + eye_)); // lyset i taket
          sheen += uSix[2] * fine_ * fine_ * 0.20 * pow(max(1.0 - over_ * over_, 0.0), 220.0) * smoothstep(-0.2, 0.5, wN.y);
        }`);
  };
  m.customProgramCacheKey = () => 'fett hår';
  return m;
}

export class Producer {
  static load() { return loadFigure(FILE); }

  constructor(file, light, { smoke = null } = {}) {
    this.figure = new Figure(file, light, { own: true, wet: 0.35, form: formOf('produsent') });
    this.root = this.figure.root;
    this.figure.uniforms.uDried.value = 0;
    // smoke: 'hånd', 'munn' eller null.
    for (const m of this.figure.meshes) if (m.name.startsWith('Sigar')) m.visible = m.name === { hånd: 'Sigar', munn: 'SigarMunn' }[smoke];
    for (const m of this.figure.meshes) {
      // Klær og gull skal ikke ha hudens folder og fukt, ellers ser silke ut som kjøtt.
      if (['Dress', 'Gull', 'Glass', 'GlassRam'].includes(m.name)) m.material = litMaterial(m.userData.original, { ...this.figure.uniforms, uSkin: { value: 0 }, uWet: { value: m.name === 'Dress' ? 0.10 : 0.6 } });
      if (m.name === 'Sveis') m.material = greased(m.userData.original, { ...this.figure.uniforms, uSkin: { value: 0 }, uWet: { value: 0.45 } }, this.root);
      if (m.name === 'GlassBrille') { m.material = lens(); m.renderOrder = 2; }
    }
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

const ARM = /^(Underarm|Hånd|Finger\d)R\d?$/;
const [FAR, CURVE] = [2.9, 5.2];             // meter fra stolen til veggen, og hvor rund veggen er
const [WIDE, HIGH, GAP] = [0.86, 0.484, 0.045]; // én skjerm
const [ACROSS, UP] = [8, 5];
// Når pekefingeren slår i lenet i Sitt, i sekunder, og hvor hardt. Rolig tapping, ett hardt slag til slutt. Så graver klørne seg ned i skinnet.
export const TAPS = [[78, 0.35], [92, 0.35], [106, 0.4], [134, 0.5], [148, 0.5], [162, 0.6], [190, 1]].map(([frame, hard]) => [frame / 24, hard]);
export const CLENCH = 210 / 24;
const spot = new THREE.Vector3(), way = new THREE.Vector3();

// Hvor mye av lyset hvert punkt får. Bare den høyre hånden er i lyset. Resten av den som sitter der, er en svart form mot skjermene.
function shade(mesh) {
  const { attributes: { position: p, skinIndex, skinWeight } } = mesh.geometry, c = new Float32Array(p.count * 3);
  const mine = new Set(mesh.skeleton.bones.flatMap((b, i) => (ARM.test(b.name.normalize('NFC')) ? [i] : [])));
  for (let i = 0; i < p.count; i++) {
    let held = 0;
    for (let k = 0; k < 4; k++) if (mine.has(skinIndex.getComponent(i, k))) held += skinWeight.getComponent(i, k);
    c.fill(held * (1 - smooth(p.getY(i), 0.80, 1.06)), 3 * i, 3 * i + 3);
  }
  mesh.geometry = mesh.geometry.clone();
  mesh.geometry.setAttribute('color', new THREE.BufferAttribute(c, 3));
}

// Skinnet på stolen: porer og rynker fra et ekte stykke skinn, lagt på fra tre sider så det aldri strekkes. Rød og grønn er retningen, blå er lyst og mørkt.
function leatherLook(material, map, name) {
  const compile = material.onBeforeCompile;
  material.onBeforeCompile = (shader, ...rest) => {
    compile(shader, ...rest);
    shader.uniforms.uHide = { value: map };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFlat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlat = normal;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uHide; varying vec3 vFlat;').replace('// STOFF', `
      vec3 side_ = pow(abs(normalize(vFlat)), vec3(4.0)); side_ /= side_.x + side_.y + side_.z;
      vec3 hx = texture2D(uHide, vSpot.zy * 3.1).rgb, hy = texture2D(uHide, vSpot.xz * 3.1).rgb, hz = texture2D(uHide, vSpot.xy * 3.1).rgb;
      vec3 bump = side_.x * vec3(0.0, hx.g - 0.5, hx.r - 0.5) + side_.y * vec3(hy.r - 0.5, 0.0, hy.g - 0.5) + side_.z * vec3(hz.r - 0.5, hz.g - 0.5, 0.0);
      float tone_ = side_.x * hx.b + side_.y * hy.b + side_.z * hz.b;
      wN = normalize(wN + 2.6 * bump);
      { vec3 sq = wN * wN; six = sq.x * (wN.x > 0.0 ? uSix[0] : uSix[1]) + sq.y * (wN.y > 0.0 ? uSix[2] : uSix[3]) + sq.z * (wN.z > 0.0 ? uSix[4] : uSix[5]); }
      outgoingLight *= 0.45 + 1.1 * tone_;`);
  };
  material.customProgramCacheKey = () => `skinn ${name}`;
  material.needsUpdate = true;
}

const PICTURE = /* glsl */`
  uniform sampler2D uReel, uNoise, uLoop; uniform float uPower, uCutAt, uRest, uBlur, uHome, uLeft; uniform vec2 uBig;
  // Et bilde fra samlingen. Det glir sakte, så det ser ut som et kamera som følger noen.
  vec3 feed(float pick, vec2 at, float seed, float soft) {
    vec2 slide = 0.045 * vec2(sin(uTime * 0.23 + seed * 5.0), cos(uTime * 0.19 + seed * 3.0));
    at = clamp((at - 0.5) * (0.88 + 0.03 * sin(uTime * 0.11 + seed)) + 0.5 + slide, 0.012, 0.988);
    vec2 cell = vec2(mod(pick, 4.0), 2.0 - floor(pick / 4.0));
    if (uBlur < 0.01) return texture2D(uReel, (cell + at) / vec2(4.0, 3.0), soft).rgb;
    // Ute av fokus: sju prøver i en ring av et bilde som alt er grovt, i stedet for å gjøre hele bildet uskarpt etterpå.
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 7; i++) { float a = 0.9 * float(i); vec2 o = i == 0 ? vec2(0.0) : vec2(cos(a), 1.7 * sin(a)) * 0.050 * uBlur; sum += textureLod(uReel, (cell + clamp(at + o, 0.03, 0.97)) / vec2(4.0, 3.0), max(soft, 5.0 * sqrt(uBlur))).rgb; }
    return sum / 7.0;
  }
  // Apene hjemme i solnedgangen, direkte: et opptak som går.
  vec3 film(vec2 at, float soft) { vec3 c = textureLod(uLoop, at, soft).rgb; return c * (c * (c * 0.305306 + 0.682171) + 0.012523); } // video kommer uten omregning til lineært lys
  vec3 alive(vec2 at, float soft) {
    at = clamp(at, 0.006, 0.994);
    if (uBlur < 0.01) return film(at, soft);
    vec3 sum = vec3(0.0);
    for (int i = 0; i < 7; i++) { float a = 0.9 * float(i); vec2 o = i == 0 ? vec2(0.0) : vec2(cos(a), 1.7 * sin(a)) * 0.050 * uBlur; sum += film(clamp(at + o, 0.03, 0.97), max(soft, 5.0 * sqrt(uBlur))); }
    return sum / 7.0;
  }
  float turnOf(float seed) { return floor(uTime / (6.0 + 5.0 * fract(seed * 7.13)) + seed * 9.0); }
  vec3 shown(vec2 at, float seed, float first, float big, float soft) {
    float home = step(fract(seed * 11.7), uHome); // alle skjermene går over til det samme bildet, én etter én
    float pick = floor((big + home > 0.5 ? uBig.x : mod(floor(first + 0.5) + 5.0 * turnOf(seed) + 0.25, 12.0)) + 0.1);
    vec3 c = big + home > 0.5 && uBig.x < 0.5 ? alive(at, max(soft, big > 0.5 ? 0.0 : 1.0)) : feed(pick, at, seed, soft);
    c = c * c * 0.55 + c * 1.05;
    float grey = dot(c, vec3(0.3, 0.55, 0.15));
    c = mix(vec3(grey) * vec3(0.72, 0.98, 1.10), c, big + home > 0.5 ? 1.0 : step(0.30, fract(seed * 3.7)) * 0.75 + 0.15);
    // Når bildet skiftes, kommer det nye inn fra svart på et halvt sekund.
    float since = big + home > 0.5 ? uTime - uCutAt : fract(uTime / (6.0 + 5.0 * fract(seed * 7.13)) + seed * 9.0) * 8.0;
    return c * smoothstep(0.0, 0.45, since) * (big > 0.5 ? 1.0 : mix(uRest, 1.0, home * 0.55) * smoothstep(-0.02, 0.05, uLeft - fract(seed * 5.31)));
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
        float near = min(edge.x, edge.y), glass = smoothstep(0.013 - 0.013 * uBlur, 0.016 + 0.075 * uBlur, near) * vFront;
        vec2 in_ = clamp((vAt * size - 0.014) / (size - 0.028), 0.0, 1.0), q = in_ * (1.0 - in_);
        float far = distance(cameraPosition, vWorld);
        vec3 c = shown(in_, vKind.x, vKind.z, vKind.y, 0.0);
        // Linjene i bildet ses bare på nært hold.
        c *= 1.0 - 0.22 * (1.0 - uBlur) * smoothstep(3.0, 1.0, far) * (0.5 + 0.5 * sin(m.y * 1500.0));
        c *= 0.55 + 0.45 * smoothstep(0.0, 0.16, q.x * q.y * 6.0);
        // Rødt merke oppe i hjørnet på dem som sendes nå.
        vec2 dot_ = m - vec2(0.045, size.y - 0.045);
        c = mix(c, vec3(1.0, 0.03, 0.02) * (0.55 + 0.45 * sin(uTime * 2.6)), smoothstep(0.012 + 0.02 * uBlur, 0.009 - 0.009 * uBlur, length(dot_)) * (1.0 - 0.5 * uBlur) * max(vKind.y, step(0.72, fract(vKind.x * 5.3))));
        vec3 frame = vec3(0.010, 0.011, 0.013) + 0.05 * vec3(0.5, 0.7, 0.9) * smoothstep(0.0025, 0.0, abs(near - 0.004)) * vFront;
        c = mix(frame * (1.0 - 0.7 * uBlur), c * 1.25 * uPower + 0.002, glass);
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
        c += vec3(0.034, 0.017, 0.013) * lit * uPower * (0.7 + 0.6 * wear);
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

// Skumringen i rommet: en svak glød fra den store skjermen i dis. Ett tegnekall.
function dusk(own) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.6), new THREE.ShaderMaterial({
    uniforms: own, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vAt; void main() { vAt = (uv - 0.5) * vec2(7.0, 4.6); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uPower, uTime; uniform sampler2D uNoise; varying vec2 vAt;
      void main() {
        vec2 out_ = max(abs(vAt) - vec2(0.75, 0.38), 0.0);
        float haze = 0.65 + 0.7 * texture2D(uNoise, vAt * 0.10 + vec2(uTime * 0.006, uTime * 0.003)).r;
        float a = exp(-1.9 * length(out_)) * haze * smoothstep(3.4, 1.6, abs(vAt.x)) * smoothstep(2.25, 1.1, abs(vAt.y));
        gl_FragColor = vec4(vec3(0.120, 0.050, 0.030) * a * uPower, 1.0);
      }`,
  }));
  mesh.position.set(0, 0.42 + 3 * (HIGH + GAP), FAR - 0.32);
  mesh.name = 'Skumringen';
  mesh.renderOrder = 1;
  return mesh;
}

// Klippet: kameraet står tett på den store skjermen og tracker rolig bakover, på høyre side av stolen, til hånden kommer inn i bildet. Da skifter fokus til den.
// Alt er målt fra stolen, som står i null og ser mot +Z. Høyre side er minus x. lens er grader på skjerm, og focus er meter fra kameraet.
export const LONG = 11.2;                         // hele klippet, i sekunder
export const HAND = [-0.50, 0.955, 0.42];          // knokene på den høyre hånden
const [FROM, BACK] = [[-0.50, 1.40, 1.00], [-0.84, 1.04, -0.14]], [SEEN, LAST] = [[0.02, 1.80, 2.85], [-0.02, 0.98, 2.85]];
export function framed(t) {
  // Den er alt i fart i første bilde, og bruker lang tid på å stoppe når hånden er på plass.
  const go = 1 - (1 - Math.min(1, t / 9.6)) ** 1.6;
  const at = FROM.map((v, i) => v + (BACK[i] - v) * go), to = SEEN.map((v, i) => v + (LAST[i] - v) * go);
  const far = (p) => Math.hypot(...p.map((v, i) => v - at[i])), on = smooth(t, 5.4, 6.8);
  return { at, to, lens: 34, focus: far(SEEN) + (far(HAND) - far(SEEN)) * on };
}
// I brillene går den samme veien, men uten at blikket vippes.
export const STILL = { eye: BACK, ahead: [BACK[0] + 0.55, BACK[1], 2.10] };

// Raseriet i hånden: to raske, små svingninger oppå bevegelsen, ulike for hver finger.
const SHAKES = /^(Underarm|Hånd|Finger\d)R\d?$/;
function tremble(bones, t, much) {
  for (const [i, b] of bones.entries()) {
    const own = (b.userData.calm ??= { base: b.quaternion.clone(), set: null });
    if (!own.set || !b.quaternion.equals(own.set)) own.base.copy(b.quaternion);
    const small = b.name.startsWith('Finger') ? 0.8 : 0.22, a = much * small * (0.020 * Math.sin(t * 58 + i * 1.9) + 0.013 * Math.sin(t * 87 + i * 3.1) * Math.sin(t * 3.7 + i));
    b.quaternion.copy(own.base).multiply(turn.setFromAxisAngle(i % 2 ? SIDE : ACROSS_, a));
    own.set = (own.set ?? new THREE.Quaternion()).copy(b.quaternion);
  }
}
const turn = new THREE.Quaternion(), SIDE = new THREE.Vector3(1, 0, 0), ACROSS_ = new THREE.Vector3(0, 0, 1);

// Stolen sett bakfra foran veggen av TV-er. Apene er kommet hjem, og hånden på armlenet dirrer av raseri.
// Bilde nummer 0 står på den store skjermen fra start. Spilles én gang, og er svart når den er ferdig (LONG).
// Alt er innenfor 6,5 meter fra stolen, og veggen er 7,3 meter bred og 3,1 meter høy.
export class Suite {
  // urls er bildene på de små skjermene, og film er opptaket av apene.
  static load(urls, film) {
    const hide = new THREE.TextureLoader().loadAsync(HIDE).then((map) => { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8; return map; });
    return Promise.all([Producer.load(), loadFigure(CHAIR), reel(urls), live(film), hide]);
  }

  // free: true er til klippebordet. Da er alt i lyset hele tiden, skjermene er skarpe og ingenting skjules, så kameraet kan stå hvor som helst.
  constructor([file, chair, map, loop, hide], { onTap, onClench, free = false } = {}) {
    this.free = free;
    this.group = new THREE.Group();
    this.power = 1;    // 0 er alle skjermene av
    this.time = 0;
    Object.assign(this, { onTap, onClench, was: 0 }); // til lyden: onTap får hvor hardt fingeren slår
    this.big = 0;
    this.own = { uReel: { value: map }, uLoop: { value: loop }, uPower: { value: 1 }, uRest: { value: 0.3 }, uBlur: { value: 0 }, uHome: { value: 0 }, uLeft: { value: 1.1 }, uCutAt: { value: -9 }, uBig: { value: new THREE.Vector2() }, uHere: { value: new THREE.Matrix4() }, ...Object.fromEntries(UNIFORMS.map((k) => [k, shared[k]])) };
    // Alt lys i rommet kommer fra solnedgangen på skjermen. Det som vender bort fra den, er nesten svart, med litt blått.
    const light = { at: (x, y, z, nx, ny, nz) => {
      way.set(0, 0.34, 1).transformDirection(this.group.matrixWorld);
      const to = Math.max(0, nx * way.x + ny * way.y + nz * way.z) ** 2.2, a = this.lit;
      const s = new Array(10).fill(0);
      [[0.60, 0.006], [0.24, 0.006], [0.10, 0.016]].forEach(([c, shade], i) => { s[i] = a * (c * to + shade); });
      return s;
    } };
    this.lit = 0.25;
    this.producer = new Producer(file, light);
    for (const m of this.producer.figure.meshes) {
      if (/^(Sigar|GlassBrille|Lykt)/.test(m.name)) { m.visible = false; continue; }
      shade(m);
      m.material.vertexColors = true;
      const compile = m.material.onBeforeCompile; // også gjenskinnet skal bort der det er mørkt
      m.material.onBeforeCompile = (shader, ...rest) => { compile(shader, ...rest); shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= vColor.r;\n#include <opaque_fragment>'); };
      m.material.customProgramCacheKey = () => `arm ${m.name}`;
      m.material.needsUpdate = true;
    }
    this.chair = new Figure(chair, light, { own: true, wet: 0.5 });
    this.chair.uniforms.uDried.value = 0;
    this.chair.uniforms.uSkin.value = 0;
    for (const m of this.chair.meshes) if (/^(Skinn|Lene)/.test(m.name)) leatherLook(m.material, hide, m.name);
    this.group.add(this.producer.root, this.chair.root, screens(this.own), floor(this.own), dusk(this.own));
    this.producer.play('Sitt', { fade: 0, once: true, speed: 0 });
  }

  // Skifter bildet på den store skjermen.
  cut(pick = (this.big + 5) % (COLS * ROWS)) { this.big = pick; this.own.uBig.value.x = pick; this.own.uCutAt.value = shared.uTime.value; }

  // Stiller hele scenen på et bestemt sekund, også bakover. Løftet er innfridd når bildet av apene er framme.
  seek(t) {
    this.time = t;
    this.going = true;
    this.producer.play('Sitt', { fade: 0, once: true });
    const { figure } = this.producer;
    figure.now.time = Math.min(t, figure.now.getClip().duration - 0.001);
    figure.fresh = true;
    return this.own.uLoop.value.seek(t);
  }

  update(delta, eye) {
    const { figure } = this.producer, t = this.time += delta;
    if (delta > 0) this.own.uLoop.value.follow(t);
    if (!this.going) { this.going = true; this.producer.play('Sitt', { fade: 0, once: true }); }
    // Hånden kommer fram av mørket mens skjermen glir ut av fokus. Alle skjermene viser at de er hjemme, og så slukker de, én etter én.
    const { free } = this, on = free ? 1 : smooth(t, 5.4, 6.8), out = free || t < LONG - 0.35 ? 1 : 0;
    this.lit = (0.10 + 0.90 * on) * this.power * out;
    this.own.uBlur.value = free ? 0 : on;
    this.own.uHome.value = 1.01 * smooth(t, 4.0, 6.2);
    this.own.uLeft.value = 1.1 - 1.2 * smooth(t, 8.2, LONG - 0.4);
    this.producer.root.visible = this.chair.root.visible = Boolean(out);
    this.own.uPower.value = this.power * out * (free ? 1 : 1 - 0.35 * on);
    this.group.updateMatrixWorld();
    this.own.uHere.value.copy(this.group.matrixWorld).invert();
    this.group.getWorldPosition(spot);
    for (const f of [figure, this.chair]) {
      f.spot ??= new THREE.Vector3();
      f.spot.copy(spot);
      f.uniforms.uLampAt.value.set(0, 1.9, FAR - 0.5).applyMatrix4(this.group.matrixWorld);
      f.uniforms.uLamp.value.set(1.0, 0.50, 0.24).multiplyScalar(1.5 * this.lit);
    }
    this.producer.update(delta, eye);
    this.nerves ??= figure.meshes[0].skeleton.bones.filter((b) => SHAKES.test(b.name.normalize('NFC')));
    this.producer.root.position.y = 0.011 + 0.012 * smooth(t, 8.7, 10.6);      // hånden stiger litt når den spenner seg, så klørne ikke går gjennom skinnet
    tremble(this.nerves, t, 0.2 * smooth(t, 4.0, 5.6) + 0.8 * smooth(t, 8.1, 10.4));
    this.chair.update(delta, eye);
    const at = this.going ? figure.now?.time ?? 0 : 0;
    for (const [when, hard] of TAPS) if (this.was < when && at >= when) this.onTap?.(hard);
    if (this.was < CLENCH && at >= CLENCH) this.onClench?.();
    this.was = at;
  }

  dispose() {
    this.producer.dispose();
    this.chair.dispose();
    for (const o of [...this.group.children]) { o.geometry?.dispose(); o.material?.dispose(); }
    this.own.uReel.value?.dispose();
    this.own.uLoop.value?.end();
    this.group.removeFromParent();
  }
}
