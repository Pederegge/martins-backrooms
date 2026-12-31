// Hendene på skjerm: apen holder i sverdet og blasteren du ser foran deg, så de ikke svever i lufta.
// I brillene er det omvendt, der følger våpenet hånden.
import * as THREE from 'three';
import { fistAt } from './kropp.js';

const TILT = 0.95;   // så mye bladet peker opp fra hånden, se sverd.js
const LEAN = 0.3;    // så mye pistolgrepet heller, se blaster.js
export const POKE = 0.4; // sekunder et slag med neven synes
const ARM = 1.5;     // lenger unna enn dette holder du det ikke selv
const REST = [0.31, -0.33, -0.54]; // til siden, ned og fram fra øynene
const ONE = new THREE.Vector3(1, 1, 1);
const GRIP = 0.055;  // fra hjaltet til midten av grepet

const way = (root, x, y, z) => new THREE.Vector3(x, y, z).applyQuaternion(root.quaternion);

// Hånden som passer rundt noe som alt står der det skal. off er fra midten av tingen til neven.
function around(side, root, fingers, thumb, direction, up, off) {
  const hand = { position: new THREE.Vector3(), direction, up, fingers, thumb, hold: 1 };
  const fist = fistAt(side, hand, fingers, thumb, root.scale.x, new THREE.Vector3()); // så langt neven er fra håndleddet
  hand.position.copy(root.position).add(off).sub(fist);
  return hand;
}

// Svarer med hendene slik kropp.js vil ha dem, og bare for det som synes.
// Hender som ikke holder i noe, henger nederst i bildet, så du ser at du har noen. Svømmer eller klatrer du, gjør armene sitt eget.
function resting(side, camera, { big = 1, swims, arms }, busy) {
  if (busy || swims || arms?.climbing || big > 1.3) return null;
  const [right, up, back] = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i));
  const s = side === 'R' ? 1 : -1, bob = 0.012 * Math.sin(1.7 * performance.now() / 1000 + s);
  const fingers = back.negate().addScaledVector(up, 0.35).addScaledVector(right, -0.25 * s).normalize();
  const thumb = right.clone().multiplyScalar(-s).addScaledVector(up, 0.8);
  thumb.addScaledVector(fingers, -thumb.dot(fingers)).normalize();
  const hand = around(side, { position: new THREE.Vector3(REST[0] * s, REST[1] + bob, REST[2]).applyMatrix4(camera.matrixWorld), scale: ONE }, fingers, thumb, fingers, thumb, new THREE.Vector3());
  hand.hold = 0.55;
  return hand;
}

export function screenHands(game, base = {}) {
  const { sword, blaster, carried, racket, club, poke, camera } = game;
  const hands = {};
  const off = blaster?.root.visible && game.gunHand === 'R' ? 'L' : 'R'; // har høyre hånd pistolen, er det den venstre som slår og kaster
  const m = off === 'R' ? 1 : -1;
  // Sverdet kan også stå hos noen andre, som bøddelen, og da skal ikke armen din strekke seg etter det.
  const yours = (root) => root.position.distanceTo(new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)) < ARM;
  if (sword?.root.visible && !sword.stone && yours(sword.root)) {
    const { root } = sword;
    const [thumb, fingers] = [way(root, 0, 1, 0), way(root, 0, 0, -1)];
    const direction = fingers.clone().multiplyScalar(Math.sin(TILT)).addScaledVector(thumb, Math.cos(TILT));
    const up = thumb.clone().multiplyScalar(Math.sin(TILT)).addScaledVector(fingers, -Math.cos(TILT));
    hands.R = around('R', root, fingers, thumb, direction, up, thumb.clone().multiplyScalar(-GRIP * root.scale.x));
  }
  // Buen, også den i Build to survive: venstre neve rundt grepet, og høyre på strengen mens du trekker.
  const bow = [game.bow, game.quest?.chapter?.archery?.bow].find((b) => b?.owned && b.root.visible);
  if (bow && !hands.R && !hands.L) {
    const { root } = bow;
    const [thumb, fingers] = [way(root, 0, 1, 0), way(root, 0, 0, -1)];
    hands.L = around('L', root, fingers, thumb, fingers, thumb, new THREE.Vector3());
    if (bow.draw > 0) hands.R = around('R', { position: bow.nock(new THREE.Vector3()), scale: root.scale }, fingers, thumb, fingers, thumb, new THREE.Vector3());
  }
  // Nøttekanonen: høyre neve rundt grepet bak, og venstre på sveiven. Den følger knotten rundt. Se maskingevaer.js.
  const { chapter } = game.quest ?? {};
  const gat = [chapter?.siege?.gat, chapter?.arms?.gat, chapter?.gat].find((g) => g?.owned && g.root.visible);
  if (gat && !hands.R && yours(gat.root)) {
    const { root } = gat;
    const [fingers, thumb] = [way(root, 0, 0, -1), way(root, 0, 1, 0)];
    hands.R = around('R', root, fingers, thumb, fingers, thumb, new THREE.Vector3());
    const across = way(root, 1, 0, 0);
    hands.L = around('L', { position: gat.knob(new THREE.Vector3()), scale: ONE }, fingers, across, fingers, across, new THREE.Vector3());
  }
  if (!hands.R && racket?.visible && racket.parent) {
    // Bordtennisracketen: bladet er utover z, og håndflaten ligger langs flata. Se bordtennis.js.
    const root = { position: racket.getWorldPosition(new THREE.Vector3()), quaternion: racket.getWorldQuaternion(new THREE.Quaternion()), scale: ONE };
    if (yours(root)) {
      const [thumb, fingers] = [way(root, 0, 0, 1), way(root, 0, 1, 0)];
      if (fingers.dot(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2)) > 0) fingers.negate();
      hands.R = around('R', root, fingers, thumb, fingers, thumb, thumb.clone().multiplyScalar(-0.01));
    }
  }
  if (!hands.R && club) {
    // Kølla til gongen: neven rundt skaftet, med tommelen mot hodet på den. Se gongkolle.js.
    const thumb = club.way;
    const fingers = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).negate().addScaledVector(new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), -0.7);
    fingers.addScaledVector(thumb, -fingers.dot(thumb)).normalize();
    hands.R = around('R', { position: club.at, scale: ONE }, fingers, thumb, fingers, thumb, new THREE.Vector3());
  }
  if (!hands[off] && carried?.visible && carried.parent) {
    // En nøtt eller noe annet rundt: hånden ligger under, med håndflaten opp.
    const [right, up, back] = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i));
    const fingers = back.negate().addScaledVector(right, -0.45 * m).normalize();
    const thumb = right.clone().multiplyScalar(m).addScaledVector(fingers, -m * right.dot(fingers)).normalize();
    const hand = around(off, { position: carried.position, scale: ONE }, fingers, thumb, fingers, thumb, up.multiplyScalar(-0.075));
    hand.hold = 0.35;
    hands[off] = hand;
  }
  if (!hands[off] && game.stroke) {
    // Du klapper dyret: hånda går fra der den hang og bort til pelsen. Se dyrevenn.js.
    const { at, fingers, thumb, on } = game.stroke;
    const across = thumb.clone().multiplyScalar(m).addScaledVector(fingers, -m * thumb.dot(fingers)).normalize();
    const hand = around(off, { position: at, scale: ONE }, fingers, across, fingers, across, new THREE.Vector3());
    const rest = resting(off, camera, game, false);
    if (rest) { hand.position.lerpVectors(rest.position, hand.position, on); for (const way of ['fingers', 'thumb']) hand[way] = rest[way].clone().lerp(hand[way], on).normalize(); hand.direction = hand.fingers; hand.up = hand.thumb; }
    hand.hold = 0.12 + 0.4 * (1 - on);
    hands[off] = hand;
  }
  if (!hands[off] && poke > 0) {
    // Et slag med bare neven.
    const out = Math.sin(Math.PI * Math.min(1, poke / POKE));
    const [right, up, back] = [0, 1, 2].map((i) => new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, i));
    const fingers = back.negate();
    const at = new THREE.Vector3(m * (0.34 - 0.22 * out), -0.36 + 0.16 * out, -0.42 - 0.38 * out).applyMatrix4(camera.matrixWorld);
    hands[off] = around(off, { position: at, scale: ONE }, fingers, right.multiplyScalar(-m).addScaledVector(up, 0.6).normalize(), fingers, up, new THREE.Vector3());
  }
  if (blaster?.root.visible && yours(blaster.root)) {
    const { root } = blaster;
    const [direction, up] = [way(root, 0, 0, -1), way(root, 0, 1, 0)];
    const thumb = up.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(direction, Math.sin(LEAN));
    const fingers = direction.clone().multiplyScalar(Math.cos(LEAN)).addScaledVector(up, -Math.sin(LEAN));
    const side = off === 'R' ? 'L' : 'R';
    hands[side] = around(side, root, fingers, thumb, direction, up, up.clone().multiplyScalar(-0.042 * root.scale.x).addScaledVector(direction, -0.028 * root.scale.x));
  }
  for (const side of ['L', 'R']) { const h = resting(side, camera, game, hands[side] || base[side]); if (h) hands[side] = h; }
  return hands;
}
