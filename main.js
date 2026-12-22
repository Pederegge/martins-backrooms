// Testrommet: sjekker at VR starter, at bildet går jevnt og at lyd har retning.
import * as THREE from 'three';

// Tall det er lett å endre på.
const ROOM = 6;            // rommets bredde og lengde i meter
const HEIGHT = 2.7;        // takhøyde i meter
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

function paint(width, height, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  draw(canvas.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function tiled(texture, x, y) {
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(x, y);
  texture.anisotropy = 4;
  return texture;
}

const wallpaper = tiled(paint(128, 128, (g, w, h) => {
  g.fillStyle = '#d2b955';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#c4aa48';
  for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 12, h);
  g.strokeStyle = '#ab9139';
  g.lineWidth = 3;
  for (let x = 22; x < w; x += 32) {
    for (let y = 8; y < h; y += 32) {
      g.beginPath();
      g.moveTo(x - 5, y + 6);
      g.lineTo(x, y);
      g.lineTo(x + 5, y + 6);
      g.stroke();
    }
  }
}), ROOM, HEIGHT);

const carpet = tiled(paint(128, 128, (g, w, h) => {
  g.fillStyle = '#9a8748';
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = Math.random() < 0.5 ? '#8b7940' : '#a89453';
    g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
  }
}), ROOM, ROOM);

const ceilingTiles = tiled(paint(128, 128, (g, w, h) => {
  g.fillStyle = '#d9d0a4';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = '#a89f78';
  g.lineWidth = 5;
  g.strokeRect(0, 0, w, h);
}), ROOM, ROOM);

function plane(width, height, texture, position, rotation) {
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height, 12, 12),
    new THREE.MeshLambertMaterial({ map: texture }),
  );
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  scene.add(mesh);
}

const half = ROOM / 2;
const quarter = Math.PI / 2;
plane(ROOM, ROOM, carpet, [0, 0, 0], [-quarter, 0, 0]);
plane(ROOM, ROOM, ceilingTiles, [0, HEIGHT, 0], [quarter, 0, 0]);
plane(ROOM, HEIGHT, wallpaper, [0, HEIGHT / 2, -half], [0, 0, 0]);
plane(ROOM, HEIGHT, wallpaper, [0, HEIGHT / 2, half], [0, Math.PI, 0]);
plane(ROOM, HEIGHT, wallpaper, [-half, HEIGHT / 2, 0], [0, quarter, 0]);
plane(ROOM, HEIGHT, wallpaper, [half, HEIGHT / 2, 0], [0, -quarter, 0]);

const lamp = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 0.04, 0.6),
  new THREE.MeshBasicMaterial({ color: 0xfffbe0 }),
);
lamp.position.set(0, HEIGHT - 0.03, 0);
scene.add(lamp);
const light = new THREE.PointLight(0xfff0b8, 14, 0, 1.6);
light.position.set(0, HEIGHT - 0.4, 0);
scene.add(light, new THREE.HemisphereLight(0xfff3c4, 0x6b5c2c, 0.9));

// --- Tavla på veggen ---

const boardCanvas = document.createElement('canvas');
boardCanvas.width = 1024;
boardCanvas.height = 512;
const boardTexture = new THREE.CanvasTexture(boardCanvas);
boardTexture.colorSpace = THREE.SRGBColorSpace;
const board = new THREE.Mesh(
  new THREE.PlaneGeometry(2.4, 1.2),
  new THREE.MeshBasicMaterial({ map: boardTexture }),
);
board.position.set(0, 1.5, -half + 0.03);
scene.add(board);

let boardLines = ['', ''];
let fpsText = '';

function drawBoard() {
  const g = boardCanvas.getContext('2d');
  g.fillStyle = '#24200f';
  g.fillRect(0, 0, 1024, 512);
  g.textAlign = 'center';
  g.fillStyle = '#ffe98a';
  g.font = 'bold 84px sans-serif';
  g.fillText(boardLines[0], 512, 170);
  g.fillStyle = '#ffffff';
  g.font = '50px sans-serif';
  g.fillText(boardLines[1], 512, 290);
  g.fillStyle = '#b8ad7c';
  g.font = '38px sans-serif';
  g.fillText(fpsText, 512, 440);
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

if (vrReady) {
  say('VR er klart.', 'Ta på hodetelefoner hvis du har.');
  startButton.textContent = 'Gå inn i VR';
} else {
  say('Fant ingen VR-briller her.', 'Du kan prøve rommet på skjermen.');
  startButton.textContent = 'Prøv på skjermen';
}
startButton.disabled = false;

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
