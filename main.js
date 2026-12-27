// Testrommet: sjekker at VR starter, at bildet går jevnt og at lyd har retning.
import * as THREE from 'three';

// Tall det er lett å endre på.
const SOUND_DISTANCE = 2.3; // hvor langt unna lyden er
const HIT_ANGLE = 35;      // hvor mange grader man kan bomme og likevel få riktig
const ROUNDS = 5;

const statusEl = document.getElementById('status');
const startButton = document.getElementById('start');

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);
const camera = new THREE.PerspectiveCamera(70, 1, 0.05, 30);
camera.position.set(0, 1.5, 0);
camera.rotation.order = 'YXZ';
scene.add(camera);

function resize() {
  if (renderer.xr.isPresenting) return;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);
resize();

// --- Rommet ---

// Formen, teksturene og lyset er laget ferdig på forhånd (se mappen tools).
// Brillene trenger bare å vise bildene, og da går det fort selv om det ser ekte ut.
const BRIGHTNESS = 1.25; // høyere tall gir lysere rom

const textureLoader = new THREE.TextureLoader();

async function loadTexture(name, repeat = true) {
  const texture = await textureLoader.loadAsync(`room/${name}.webp`);
  texture.colorSpace = THREE.SRGBColorSpace;
  if (repeat) texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = repeat ? 8 : 1;
  return texture;
}

async function buildRoom() {
  const [parts, wallpaper, carpet, ceiling, lamp, lightMap] = await Promise.all([
    fetch('room/room.json').then((r) => {
      if (!r.ok) throw new Error('fant ikke room.json');
      return r.json();
    }),
    loadTexture('wallpaper-leaf'),
    loadTexture('carpet'),
    loadTexture('ceiling'),
    loadTexture('lamp'),
    loadTexture('lightmap', false),
  ]);
  lightMap.channel = 1;
  // Three.js deler lysbildet på pi. Derfor ganger vi med pi her.
  const lit = { lightMap, lightMapIntensity: BRIGHTNESS * Math.PI };
  const materials = {
    wallpaper: new THREE.MeshBasicMaterial({ map: wallpaper, ...lit }),
    carpet: new THREE.MeshBasicMaterial({ map: carpet, ...lit }),
    ceiling: new THREE.MeshBasicMaterial({ map: ceiling, ...lit }),
    trim: new THREE.MeshBasicMaterial({ color: 0xb09a5c, ...lit }),
    lamp: new THREE.MeshBasicMaterial({ map: lamp, vertexColors: true }),
  };
  for (const [name, part] of Object.entries(parts)) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.position, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(part.uv, 2));
    geometry.setAttribute('uv1', new THREE.Float32BufferAttribute(part.uv1, 2));
    geometry.setIndex(part.index);
    if (part.power) {
      // Svake lamper skal også se svakere ut. Hver lampe har fire hjørner.
      const colours = part.power.flatMap((power) => Array(12).fill(0.75 + 0.35 * power));
      geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    }
    scene.add(new THREE.Mesh(geometry, materials[name]));
  }
}

// --- Skiltet på veggen ---

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const boardCanvas = document.createElement('canvas');
boardCanvas.width = 1024;
boardCanvas.height = 512;
const boardTexture = new THREE.CanvasTexture(boardCanvas);
boardTexture.colorSpace = THREE.SRGBColorSpace;
boardTexture.anisotropy = 8;
// Skiltet er en tynn plate. Kantene er mørkere enn forsiden, så den ser ut som en ting på veggen.
const edge = new THREE.MeshBasicMaterial({ color: 0x4a4226 });
const face = new THREE.MeshBasicMaterial({ map: boardTexture });
const board = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.9, 0.03), [edge, edge, edge, edge, face, edge]);
board.position.set(0, 1.5, -2.98);
scene.add(board);

// Myk skygge på tapetet bak skiltet.
const shadow = new THREE.Mesh(
  new THREE.PlaneGeometry(2.1, 1.2),
  new THREE.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    map: paint(256, 146, (g, w, h) => {
      g.filter = 'blur(9px)';
      g.fillStyle = 'rgba(20, 14, 2, 0.75)';
      g.fillRect(20, 20, w - 40, h - 40);
    }),
  }),
);
shadow.position.set(0, 1.46, -2.996);
scene.add(shadow);

let boardLines = ['', ''];
let fpsText = '';

const wornSign = paint(1024, 512, (g, w, h) => {
  g.fillStyle = '#b9ad84';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = Math.random() < 0.6 ? 'rgba(70, 52, 14, 0.07)' : 'rgba(255, 246, 208, 0.06)';
    g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 4, 1 + Math.random() * 3);
  }
  const grime = g.createRadialGradient(w / 2, h * 0.45, 160, w / 2, h * 0.5, 620);
  grime.addColorStop(0, 'rgba(60, 42, 8, 0)');
  grime.addColorStop(1, 'rgba(60, 42, 8, 0.6)');
  g.fillStyle = grime;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(38, 30, 12, 0.75)';
  g.lineWidth = 5;
  g.strokeRect(28, 28, w - 56, h - 56);
  for (const [x, y] of [[52, 52], [w - 52, 52], [52, h - 52], [w - 52, h - 52]]) {
    g.fillStyle = '#5d5436';
    g.beginPath();
    g.arc(x, y, 9, 0, Math.PI * 2);
    g.fill();
  }
}).image;

function drawBoard() {
  const g = boardCanvas.getContext('2d');
  g.drawImage(wornSign, 0, 0);
  g.textAlign = 'center';
  g.fillStyle = '#2a2210';
  g.font = 'bold 92px "Arial Narrow", "Roboto Condensed", sans-serif';
  g.fillText(boardLines[0], 512, 190);
  g.font = '46px "Arial Narrow", "Roboto Condensed", sans-serif';
  g.fillText(boardLines[1], 512, 290);
  g.fillStyle = '#5a4c26';
  g.font = '34px "Arial Narrow", "Roboto Condensed", sans-serif';
  g.fillText(fpsText, 512, 425);
  boardTexture.needsUpdate = true;
}

function say(title, text) {
  boardLines = [title, text];
  statusEl.textContent = `${title} ${text}`;
  drawBoard();
}

// --- Lyden ---

const listener = new THREE.AudioListener();
camera.add(listener);

// Et metallisk slag som gjentas. Laget med regning, så vi trenger ingen lydfil.
function makeClang(context) {
  const seconds = 1.1;
  const buffer = context.createBuffer(1, context.sampleRate * seconds, context.sampleRate);
  const data = buffer.getChannelData(0);
  const tones = [523, 1187, 1840, 2913, 4170];
  for (let i = 0; i < data.length; i++) {
    const t = i / context.sampleRate;
    let value = (Math.random() * 2 - 1) * Math.exp(-t * 60);
    tones.forEach((tone, n) => {
      value += Math.sin(2 * Math.PI * tone * t) * Math.exp(-t * (5 + n * 3)) * 0.3;
    });
    data[i] = value * 0.35;
  }
  return buffer;
}

const speaker = new THREE.Group();
const sound = new THREE.PositionalAudio(listener);
sound.setRefDistance(1.5);
sound.setLoop(true);
speaker.add(sound);
const marker = new THREE.Mesh(
  new THREE.SphereGeometry(0.16, 16, 12),
  new THREE.MeshBasicMaterial({ color: 0xffffff }),
);
marker.visible = false;
speaker.add(marker);
scene.add(speaker);

// --- Lytteprøven ---

let round = 0;
let hits = 0;
let phase = 'waiting'; // waiting, listening, answered, done

function placeSound() {
  // Første lyd er alltid rett til venstre. Resten kommer fra tilfeldige retninger.
  const angle = round === 1 ? -Math.PI / 2 : Math.random() * Math.PI * 2;
  speaker.position.set(Math.sin(angle) * SOUND_DISTANCE, 1.5, -Math.cos(angle) * SOUND_DISTANCE);
  speaker.updateMatrixWorld(true);
}

function nextRound() {
  round++;
  marker.visible = false;
  placeSound();
  if (!sound.buffer) sound.setBuffer(makeClang(listener.context));
  if (sound.isPlaying) sound.stop();
  sound.play();
  phase = 'listening';
  say(`Lyd ${round} av ${ROUNDS}`, 'Pek dit lyden kommer fra, og trykk.');
}

function restart() {
  round = 0;
  hits = 0;
  nextRound();
}

const toSound = new THREE.Vector3();

function answer(origin, direction) {
  toSound.copy(speaker.position).sub(origin).setY(0);
  const flat = direction.clone().setY(0);
  const miss = THREE.MathUtils.radToDeg(flat.angleTo(toSound));
  const correct = miss <= HIT_ANGLE;
  if (correct) hits++;
  marker.material.color.set(correct ? 0x4be36a : 0xff7a4d);
  marker.visible = true;
  sound.stop();
  if (round === ROUNDS) {
    phase = 'done';
    say(`${hits} av ${ROUNDS} riktige`, 'Trykk for å prøve igjen.');
  } else {
    phase = 'answered';
    say(correct ? 'Riktig!' : 'Ikke helt', 'Kula viser hvor lyden var. Trykk for neste.');
  }
}

function press(origin, direction) {
  if (phase === 'listening') answer(origin, direction);
  else if (phase === 'answered') nextRound();
  else if (phase === 'done') restart();
}

// --- Kontrollerne ---

const origin = new THREE.Vector3();
const direction = new THREE.Vector3();

for (const index of [0, 1]) {
  const controller = renderer.xr.getController(index);
  controller.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -2)]),
    new THREE.LineBasicMaterial({ color: 0xffffff }),
  ));
  controller.addEventListener('select', () => {
    origin.setFromMatrixPosition(controller.matrixWorld);
    direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
    press(origin, direction);
  });
  scene.add(controller);
}

// --- Uten briller: dra for å se rundt, klikk for å svare ---

let drag = null;
renderer.domElement.addEventListener('pointerdown', (e) => {
  drag = { x: e.clientX, y: e.clientY, moved: 0 };
});
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  camera.rotation.y += dx * 0.004;
  camera.rotation.x = THREE.MathUtils.clamp(camera.rotation.x + dy * 0.004, -1.3, 1.3);
  drag = { x: e.clientX, y: e.clientY, moved: drag.moved + Math.abs(dx) + Math.abs(dy) };
});
addEventListener('pointerup', () => {
  if (drag && drag.moved < 6 && !renderer.xr.isPresenting) {
    camera.getWorldPosition(origin);
    camera.getWorldDirection(direction);
    press(origin, direction);
  }
  drag = null;
});
addEventListener('pointercancel', () => { drag = null; });

// --- Start ---

let roomError = null;
await buildRoom().catch((error) => { roomError = error; });

const vrReady = await (navigator.xr?.isSessionSupported('immersive-vr') ?? Promise.resolve(false)).catch(() => false);

async function startVR() {
  const session = await navigator.xr.requestSession('immersive-vr', { requiredFeatures: ['local-floor'] });
  session.addEventListener('end', () => {
    if (sound.isPlaying) sound.stop();
    phase = 'waiting';
    startButton.disabled = false;
    camera.position.set(0, 1.5, 0);
    camera.rotation.set(0, 0, 0);
    resize();
    say('Du er ute av VR.', 'Trykk på knappen for å gå inn igjen.');
  });
  await renderer.xr.setSession(session);
}

startButton.addEventListener('click', async () => {
  startButton.disabled = true;
  try {
    listener.context.resume();
    if (vrReady) await startVR();
    restart();
  } catch (error) {
    say('VR startet ikke.', `Feilen var: ${error.message}`);
    startButton.disabled = false;
  }
});

if (roomError) {
  say('Rommet ble ikke lastet.', 'Last siden på nytt.');
  console.error(roomError);
} else if (vrReady) {
  say('VR er klart.', 'Ta på hodetelefoner hvis du har.');
  startButton.textContent = 'Gå inn i VR';
} else {
  say('Fant ingen VR-briller her.', 'Du kan prøve rommet på skjermen.');
  startButton.textContent = 'Prøv på skjermen';
}
startButton.disabled = roomError !== null;

let frames = 0;
let since = performance.now();
renderer.setAnimationLoop(() => {
  frames++;
  const now = performance.now();
  if (now - since >= 1000) {
    fpsText = `${Math.round((frames * 1000) / (now - since))} bilder i sekundet`;
    frames = 0;
    since = now;
    drawBoard();
  }
  renderer.render(scene, camera);
});
