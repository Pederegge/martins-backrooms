// Finner taket for hva Quest-nettleseren rekker å tegne, for å velge teknikk til butikkene. Er ikke en del av spillet.
// Hver del blir tyngre trinn for trinn, og stopper når brillene ikke lenger rekker 72 bilder i sekundet.
import * as THREE from 'three';

const SETTLE = 1;     // sekunder før vi måler
const MEASURE = 2.5;  // sekunder vi måler
const RATE = 72;
const LATE = 1.45;    // samme grense som i verden/skarphet.js
const ALLOWED = 0.06;
const STORE = 'martins-backrooms.teknikkprove';

// Tallene gjelder for ett øye. Brillene tegner alt to ganger.
const PARTS = [
  { key: 'T', name: 'Ting', unit: 'tegnekall per øye', steps: [100, 200, 300, 450, 600, 800, 1000], build: things },
  { key: 'F', name: 'Former', unit: 'millioner trekanter per øye', per: 1000, steps: [250, 500, 750, 1000, 1500, 2000, 3000], build: shapes },
  { key: 'O', name: 'Overflater', unit: 'lag over hele synsfeltet', steps: [1, 2, 3, 4, 6, 8, 10], build: layers },
];

const button = document.getElementById('start');
const message = document.getElementById('message');
const result = document.getElementById('result');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
document.body.append(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x14120b);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 60);
scene.add(camera, new THREE.HemisphereLight(0xfff1c8, 0x3a3320, 1.4));
const sun = new THREE.DirectionalLight(0xffffff, 1.5);
sun.position.set(2, 5, 3);
scene.add(sun);
const floor = new THREE.GridHelper(20, 20, 0x8a7a40, 0x4b4530);
scene.add(floor);

// --- Tavla foran deg ---

const canvas = Object.assign(document.createElement('canvas'), { width: 1024, height: 640 });
const pen = canvas.getContext('2d');
const map = new THREE.CanvasTexture(canvas);
map.colorSpace = THREE.SRGBColorSpace;
const board = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), new THREE.MeshBasicMaterial({ map, depthTest: false }));
board.position.set(0, 1.4, -1.9);
board.renderOrder = 1000;
scene.add(board);

function write(lines) {
  pen.fillStyle = '#1b190f';
  pen.fillRect(0, 0, 1024, 640);
  pen.fillStyle = '#f6eecb';
  pen.textAlign = 'center';
  lines.forEach((line, i) => {
    pen.font = `${i ? 400 : 700} ${i ? 44 : 60}px system-ui, sans-serif`;
    pen.fillText(line, 512, 130 + i * 84, 960);
  });
  map.needsUpdate = true;
}

// --- Bildene som brukes i materialene ---

function noise(size, paint) {
  const data = new Uint8Array(size * size * 4);
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < size * size; i++) data.set(paint(random), i * 4);
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}
const colour = noise(1024, (r) => { const v = 120 + r() * 90; return [v, v * 0.9, v * 0.6, 255]; });
colour.colorSpace = THREE.SRGBColorSpace;
const bumps = noise(1024, (r) => [118 + r() * 20, 118 + r() * 20, 250, 255]);
const rough = noise(1024, (r) => [255, 120 + r() * 100, 0, 255]);
const material = (more) => new THREE.MeshStandardMaterial({ map: colour, normalMap: bumps, roughnessMap: rough, ...more });

// --- De tre delene. Hver gir en gruppe med akkurat så mye som trinnet sier. ---

// Alle ting har sitt eget kall, og materialene veksler slik de gjør i et spill.
function things(count) {
  const group = new THREE.Group();
  const shape = new THREE.BoxGeometry(0.16, 0.16, 0.16);
  const looks = Array.from({ length: 12 }, (_, i) => material({ color: new THREE.Color().setHSL(i / 12, 0.4, 0.6) }));
  for (let i = 0; i < count; i++) {
    const thing = new THREE.Mesh(shape, looks[i % looks.length]);
    const angle = i * 2.39996;
    const up = -0.7 + 1.5 * ((i + 0.5) / count);
    const flat = Math.sqrt(Math.max(0, 1 - up * up));
    thing.position.set(Math.cos(angle) * flat * 5, 1.5 + up * 5, Math.sin(angle) * flat * 5);
    thing.rotation.set(i, i * 2, 0);
    thing.frustumCulled = false; // så antallet er det samme hvor du enn ser
    group.add(thing);
  }
  group.userData.own = [shape, ...looks];
  return group;
}

// Tette kuler i få kall, spredt rundt deg.
function shapes(thousands) {
  const group = new THREE.Group();
  const count = 20;
  const side = Math.round(Math.sqrt((thousands * 1000) / count / 2));
  const shape = new THREE.SphereGeometry(0.55, side, side);
  const look = new THREE.MeshLambertMaterial({ color: 0xc8b46a });
  for (let i = 0; i < count; i++) {
    const thing = new THREE.Mesh(shape, look);
    const angle = (i / count) * Math.PI * 2;
    thing.position.set(Math.cos(angle) * 5, 0.8 + (i % 3) * 1.2, Math.sin(angle) * 5);
    thing.frustumCulled = false;
    group.add(thing);
  }
  group.userData.own = [shape, look];
  return group;
}

// Vanlig, moderne overflate med ruhet og dybde, lagt utenpå hverandre fra innerst til ytterst.
// Det bakerste tegnes først, så ingen lag kan hoppes over.
function layers(count) {
  const group = new THREE.Group();
  const own = [];
  for (let i = 0; i < count; i++) {
    const shape = new THREE.SphereGeometry(9 - i * 0.4, 32, 24);
    const look = material({ side: THREE.BackSide });
    const layer = new THREE.Mesh(shape, look);
    layer.position.y = 1.5;
    layer.renderOrder = i;
    layer.frustumCulled = false;
    group.add(layer);
    own.push(shape, look);
  }
  group.userData.own = own;
  return group;
}

// --- Selve målingen ---

let run = null;

function begin(session) {
  run = { session, part: 0, step: 0, time: 0, last: 0, rows: PARTS.map((part) => ({ key: part.key, best: 0, steps: [] })), group: null };
  load();
}

function load() {
  const part = PARTS[run.part];
  clear();
  run.group = part.build(part.steps[run.step]);
  scene.add(run.group);
  Object.assign(run, { time: 0, count: 0, late: 0, sum: 0, work: 0 });
  write([`Del ${run.part + 1} av ${PARTS.length}: ${part.name}`, `Trinn ${run.step + 1}`, '', 'Se rolig fram']);
}

function clear() {
  if (!run.group) return;
  scene.remove(run.group);
  for (const thing of run.group.userData.own) thing.dispose();
  run.group = null;
}

function stepDone() {
  const part = PARTS[run.part];
  const row = run.rows[run.part];
  const fps = run.count / run.sum;
  const calls = renderer.info.render.calls;
  row.steps.push({ size: part.steps[run.step], fps: +fps.toFixed(1), late: +(run.late / run.count).toFixed(3), work: +(run.work / run.count).toFixed(2), calls, triangles: renderer.info.render.triangles });
  const held = run.late <= run.count * ALLOWED && fps > run.rate * 0.95;
  if (held) row.best = part.steps[run.step];
  if (held && run.step + 1 < part.steps.length) run.step++;
  else {
    row.top = held; // klarte alt vi hadde
    run.part++;
    run.step = 0;
  }
  if (run.part < PARTS.length) load();
  else finish();
}

function finish() {
  clear();
  run.done = true;
  const code = run.rows.map((row) => `${row.key}${row.best}${row.top ? '+' : ''}`).join(' ');
  const gl = renderer.getContext();
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const layer = run.session.renderState.layers?.[0] ?? run.session.renderState.baseLayer;
  const answer = {
    code, rate: run.rate, rows: run.rows, when: new Date().toISOString(), agent: navigator.userAgent,
    gpu: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '', width: layer?.textureWidth ?? layer?.framebufferWidth ?? 0, multiview: Boolean(gl.getExtension('OCULUS_multiview') || gl.getExtension('OVR_multiview2')),
  };
  try { localStorage.setItem(STORE, JSON.stringify(answer)); } catch { /* da står det bare på siden nå */ }
  write(['Ferdig', code, '', 'Ta bilde av siden etterpå.', 'Trykk på avtrekkeren for å gå ut.']);
  show(answer);
  run.session.addEventListener('select', () => run.session.end());
}

function show({ code, rate, rows, when, gpu, agent, width, multiview }) {
  const work = rows[0].steps.map((s) => `${s.size}: ${s.work} ms`).join(', ');
  const browser = agent.match(/OculusBrowser\/[\d.]+|Chrome\/[\d.]+/)?.[0] ?? '';
  result.textContent = `Svar: ${code}\n${PARTS.map((part, i) => `${part.name}: ${String(rows[i].best / (part.per ?? 1)).replace('.', ',')}${rows[i].top ? ' eller mer' : ''} ${part.unit}`).join('\n')}\nRegnetid: ${work}\n${rate} bilder i sekundet, ${width} bred, ${gpu}, ${browser}, multiview ${multiview ? 'ja' : 'nei'}\n${new Date(when).toLocaleString('nb-NO')}`;
}

renderer.setAnimationLoop((now) => {
  if (!renderer.xr.isPresenting || !run) return;
  const gap = now - run.last;
  run.last = now;
  const start = performance.now();
  renderer.render(scene, camera);
  const work = performance.now() - start;
  // Tar man av brillene midt i, venter målingen.
  if (run.done || run.session.visibilityState !== 'visible' || gap > 500) return;
  run.time += gap / 1000;
  if (run.time < SETTLE) return;
  run.count++;
  run.sum += gap / 1000;
  run.work += work;
  if (gap > (1000 / run.rate) * LATE) run.late++;
  if (run.sum >= MEASURE) stepDone();
});

button.addEventListener('click', async () => {
  button.disabled = true;
  message.textContent = '';
  try {
    const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
    session.addEventListener('end', () => {
      if (run && !run.done) { clear(); message.textContent = 'Prøven ble avbrutt. Trykk Start for å prøve igjen.'; }
      run = null;
      button.disabled = false;
    });
    renderer.xr.setFoveation(0.8); // som spillet på vanlig skarphet
    await renderer.xr.setSession(session);
    await session.updateTargetFrameRate?.(RATE).catch(() => {});
    begin(session);
    run.rate = RATE;
  } catch (error) {
    message.textContent = `VR startet ikke: ${error.message}`;
    button.disabled = false;
  }
});

const ready = await navigator.xr?.isSessionSupported('immersive-vr').catch(() => false);
button.disabled = !ready;
button.textContent = ready ? 'Start' : 'Åpne siden i brillene';
try {
  const before = JSON.parse(localStorage.getItem(STORE));
  if (before) show(before);
} catch { /* ingen svar fra før */ }
